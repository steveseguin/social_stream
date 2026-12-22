'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const html = fs.readFileSync(path.join(__dirname, '../sources/websocket/youtube.html'), 'utf8');

function section(start, end) {
    const first = html.indexOf(start);
    const last = html.indexOf(end, first);
    assert(first >= 0 && last > first);
    return html.slice(first, last);
}

function fixture(fallback) {
    const status = { textContent: '' };
    const timers = [];
    let polls = 0;
    const context = vm.createContext({
        console, Date,
        document: { getElementById: id => id === 'poll-time' ? status : { setAttribute() {} } },
        liveChatId: 'fixture-chat', liveChatConnectionGeneration: 0, waitingForChatAfter503: false, fetchTimeout: null,
        liveChatStreamActive: false, liveChatStreamAbortController: null,
        liveChatPollingFallbackActive: fallback, isPageVisible: true, waitingForChatAfter503: false,
        setTrackedTimeout(callback, delay) { timers.push({ callback, delay }); return timers.length; },
        clearTimeout() {},
        startLiveChatPolling() { polls++; return true; },
        updatePollSpinner(delay) { status.textContent = `polling ${delay / 1000}s`; },
        youtubeRecommendedInterval: 5000, lastPollingTime: Date.now(), lastSuccessfulPollTime: 0,
        settings: {}, youtubeAutoBan: undefined,
        normalizeLiveChatMessageItem: item => item, currentStream: null, videoId: null,
        initialBacklogProcessing: false, nextPageToken: null, LIVE_CHAT_MAX_RESULTS: 500,
        consecutiveMaxMessages: 0, consecutiveEmptyPolls: 0, quickPollCount: 0, slowerPollingMode: false,
        QUIET_CHAT_IDLE_THRESHOLD: 6, QUIET_CHAT_IDLE_INTERVAL_MS: 30000,
        QUIET_CHAT_BACKOFF_THRESHOLD: 3, QUIET_CHAT_BACKOFF_INTERVAL_MS: 10000, QUIET_CHAT_MIN_INTERVAL_MS: 5000
    });
    vm.runInContext(
        section('function getLiveChatConnection(', 'async function handleLiveChatStreamPayload(')
        + section('function updateLiveChatStreamIndicator(', 'function scheduleLiveChatPolling(')
        + section('async function startLiveChatStream(', 'async function startLiveChatPolling(')
        + section('async function processLiveChatResponseData(', 'function normalizeYouTubeSignInTargetValue('), context);
    return { context, status, timers, polls: () => polls };
}

test('Successful fallback polling keeps its polling label and schedules another poll', async () => {
    const { context, status, timers, polls } = fixture(true);
    await context.processLiveChatResponseData({ items: [], pollingIntervalMillis: 8000 }, { scheduleNextPoll: true });
    assert.equal(status.textContent, 'polling 8s');
    assert.equal(timers.length, 1);
    assert.equal(timers[0].delay, 8000);
    await timers[0].callback();
    assert.equal(polls(), 1, 'The existing fallback dispatch must remain polling');
});

test('Actual streaming retries still show reconnecting and avoid duplicate timers', () => {
    const { context, status, timers } = fixture(false);
    context.scheduleLiveChatStreamReconnect(2000);
    assert.equal(status.textContent, 'reconnecting');
    context.scheduleLiveChatStreamReconnect(2000);
    assert.equal(timers.length, 1);
});

function apiStatusFixture(originalFetch) {
    const events = [];
    const location = { href: 'https://example.test/sources/websocket/youtube.html' };
    const context = vm.createContext({
        URL, Date, location, window: { fetch: originalFetch },
        notifyYouTubeWssStatus(...args) { events.push(args); },
        liveChatConnectionGeneration: 0, liveChatId: 'fixture-chat', waitingForChatAfter503: false
    });
    vm.runInContext(section('(function watchYouTubeApi() {', 'function reportOutboundChatFailure('), context);
    return { context, fetch: context.window.fetch, events };
}

const apiUrl = 'https://www.googleapis.com/youtube/v3/liveChat/messages';

test('Optional asset errors do not change YouTube connection status and still reach the caller', async () => {
    const error = new TypeError('asset request failed');
    const input = new Request('https://example.test/sources/websocket/custom_emotes.json');
    const { fetch, events } = apiStatusFixture(async request => {
        if (request === input) throw error;
        if (request === 'emotes.json') return new Response('', { status: 500 });
        return new Response('{}');
    });
    await assert.rejects(fetch(input), thrown => thrown === error);
    assert.equal((await fetch('emotes.json')).status, 500);
    assert.equal((await fetch(apiUrl)).status, 200);
    assert.deepEqual(events, []);
});

test('YouTube API aborts remain recoverable and a later API success reports recovery', async () => {
    const error = new DOMException('aborted', 'AbortError');
    let failed = false;
    const { fetch, events } = apiStatusFixture(async () => {
        if (!failed) { failed = true; throw error; }
        return new Response('{}');
    });
    await assert.rejects(fetch(new Request(apiUrl)), thrown => thrown === error);
    assert.equal(events.length, 1);
    assert.equal(events[0][0], 'error');
    assert.equal(events[0][2].recoverable, true);
    assert.equal(events[0][2].code, 'youtube_fetch_abort');
    await fetch('custom_emotes.json');
    assert.equal(events.length, 1, 'An asset success is not API recovery');
    await fetch(apiUrl);
    assert.deepEqual(events[1], ['connected', 'YouTube API recovered']);
});

test('YouTube API HTTP errors and the chat reader’s 503 handling remain distinct', async () => {
    let response = Response.json({ error: { message: 'Backend unavailable' } }, { status: 503 });
    const { fetch, events } = apiStatusFixture(async () => response);
    assert.equal(await fetch(apiUrl), response);
    assert.deepEqual(events, []);
    response = Response.json({ error: { message: 'Quota exceeded', errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 });
    assert.equal(await fetch(apiUrl), response);
    assert.deepEqual(events, [['error', 'Quota exceeded (quotaExceeded)', undefined]]);
    assert.equal((await response.json()).error.message, 'Quota exceeded', 'The observer must leave the response body readable');
});

test('Aborts from a previous YouTube connection generation do not change status', async () => {
    let reject;
    const { context, fetch, events } = apiStatusFixture(() => new Promise((_, fn) => { reject = fn; }));
    const result = fetch(apiUrl);
    context.liveChatConnectionGeneration++;
    reject(new DOMException('aborted', 'AbortError'));
    await assert.rejects(result, { name: 'AbortError' });
    assert.deepEqual(events, []);
});
