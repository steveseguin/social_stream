'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '..', 'lite/plugins/youtubePlugin.js'), 'utf8')
    .replace(/^import .*;\s*$/gm, '')
    .replace('export class YoutubePlugin', 'class YoutubePlugin');

function deferred() {
    let resolve;
    const promise = new Promise(r => { resolve = r; });
    return { promise, resolve };
}
const item = { id: 'fixture-subscription', snippet: { publishedAt: '2026-01-01T12:00:00Z' }, subscriberSnippet: { title: 'Synthetic subscriber', channelId: 'fixture-channel' } };
function ok() { return { ok: true, status: 200, json: async () => ({ items: [item] }) }; }
function forbidden() { return { ok: false, status: 403, json: async () => ({ error: { errors: [{ reason: 'subscriptionForbidden' }] } }) }; }

function fixture() {
    const saved = new Map();
    const timers = new Map();
    let nextTimer = 1;
    const effects = { published: [], logs: [], stored: [] };
    const storage = {
        get: (key, fallback) => saved.has(key) ? saved.get(key) : fallback,
        set: (key, value) => { saved.set(key, value); effects.stored.push([key, value]); },
        remove: key => saved.delete(key)
    };
    const window = {
        setTimeout: (callback, delay) => {
            const id = nextTimer++;
            timers.set(id, { callback, delay });
            return id;
        },
        clearTimeout: id => timers.delete(id)
    };
    class BasePlugin {
        constructor() { this.state = 'connected'; }
        log(...args) { effects.logs.push(args); }
        debugLog(...args) { effects.logs.push(args); }
        publish(message) { effects.published.push(message); }
    }
    const YoutubePlugin = new Function('BasePlugin', 'storage', 'window', 'clearTimeout', source + '\nreturn YoutubePlugin;')(
        BasePlugin, storage, window, window.clearTimeout
    );
    const p = new YoutubePlugin({});
    p.token = { accessToken: 'synthetic-token', refreshToken: 'synthetic-refresh', expiresAt: Date.now() + 300000 };
    function restart({ switchToken = false } = {}) {
        p.disable();
        p.state = 'connected';
        if (switchToken) p.token = { ...p.token, accessToken: 'new-synthetic-token' };
        p.startSubscriberWatcher();
        return p.subscriberPollTimer;
    }
    function runTimer(id) {
        assert.ok(timers.has(id));
        const { callback } = timers.get(id);
        timers.delete(id);
        return callback();
    }
    return { p, timers, effects, restart, runTimer };
}

function assertNoSubscriberSideEffects(f) {
    assert.equal(f.effects.published.length, 0);
    assert.equal(f.effects.stored.length, 0);
    assert.equal(f.p.seenSubscriberKeys.size, 0);
    assert.equal(f.p.lastSubscriberTimestamp, 0);
    assert.equal(f.p.subscriberFeatureUnavailable, false);
    assert.equal(f.p.subscriberErrorNotified, false);
}

test('late successful response after disconnect cannot publish or save a subscriber', async () => {
    const f = fixture();
    const gate = deferred();
    f.p.fetchYouTube = () => gate.promise;
    const pending = f.p.pollRecentSubscribers();
    f.p.disable();
    f.p.state = 'idle';
    gate.resolve(ok());
    await pending;
    assertNoSubscriberSideEffects(f);
});

test('late successful JSON body after same-account reconnect cannot publish into the new session', async () => {
    const f = fixture();
    const entered = deferred(), body = deferred();
    f.p.fetchYouTube = async () => ({ ok: true, status: 200, json: () => { entered.resolve(); return body.promise; } });
    const pending = f.p.pollRecentSubscribers();
    await entered.promise;
    const newTimer = f.restart();
    body.resolve({ items: [item] });
    await pending;
    assertNoSubscriberSideEffects(f);
    assert.ok(f.timers.has(newTimer));
});

test('late forbidden response after account switch cannot disable the new watcher', async () => {
    const f = fixture();
    const gate = deferred();
    f.p.fetchYouTube = () => gate.promise;
    const pending = f.p.pollRecentSubscribers();
    const newTimer = f.restart({ switchToken: true });
    gate.resolve(forbidden());
    await pending;
    assertNoSubscriberSideEffects(f);
    assert.equal(f.p.subscriberPollTimer, newTimer);
    assert.ok(f.timers.has(newTimer));
});

test('late forbidden JSON body after reconnect cannot disable the new watcher', async () => {
    const f = fixture();
    const entered = deferred(), body = deferred();
    f.p.fetchYouTube = async () => ({ ok: false, status: 403, json: () => { entered.resolve(); return body.promise; } });
    const pending = f.p.pollRecentSubscribers();
    await entered.promise;
    const newTimer = f.restart();
    body.resolve({ error: { errors: [{ reason: 'subscriptionForbidden' }] } });
    await pending;
    assertNoSubscriberSideEffects(f);
    assert.equal(f.p.subscriberPollTimer, newTimer);
    assert.ok(f.timers.has(newTimer));
});

test('in-flight old timer cannot replace the new immediate poll with a delayed poll', async () => {
    const f = fixture();
    const gate = deferred();
    f.p.fetchYouTube = () => gate.promise;
    f.p.startSubscriberWatcher();
    const pending = f.runTimer(f.p.subscriberPollTimer);
    const newTimer = f.restart();
    gate.resolve({ ok: true, status: 200, json: async () => ({ items: [] }) });
    await pending;
    assert.equal(f.p.subscriberPollTimer, newTimer);
    assert.equal(f.timers.size, 1);
    assert.equal(f.timers.get(newTimer).delay, 0);
});

test('a watcher restart alone invalidates an old pending request', async () => {
    const f = fixture();
    const gate = deferred();
    f.p.fetchYouTube = () => gate.promise;
    f.p.startSubscriberWatcher();
    const pending = f.runTimer(f.p.subscriberPollTimer);
    f.p.startSubscriberWatcher();
    const newTimer = f.p.subscriberPollTimer;
    gate.resolve(ok());
    await pending;
    assertNoSubscriberSideEffects(f);
    assert.equal(f.p.subscriberPollTimer, newTimer);
});

test('current successful subscriber response still emits and persists once', async () => {
    const f = fixture();
    f.p.fetchYouTube = async (_url, options) => {
        assert.equal(options.optional, true);
        return ok();
    };
    await f.p.pollRecentSubscribers();
    await f.p.pollRecentSubscribers();
    assert.equal(f.effects.published.length, 1);
    assert.equal(f.effects.published[0].event, 'followed');
    assert.equal(f.effects.stored.length, 1);
    assert.equal(f.p.seenSubscriberKeys.size, 1);
});

test('current forbidden response still disables subscriber polling only', async () => {
    const f = fixture();
    f.p.fetchYouTube = async () => forbidden();
    f.p.startSubscriberWatcher();
    await f.runTimer(f.p.subscriberPollTimer);
    assert.equal(f.p.subscriberFeatureUnavailable, true);
    assert.equal(f.p.subscriberErrorNotified, true);
    assert.equal(f.timers.size, 0);
    assert.equal(f.p.state, 'connected');
    assert.equal(f.p.token.requiresSignIn, undefined);
});

test('current scheduler still polls now and schedules the usual interval', async () => {
    const f = fixture();
    f.p.fetchYouTube = async () => ok();
    f.p.startSubscriberWatcher();
    const first = f.p.subscriberPollTimer;
    assert.equal(f.timers.get(first).delay, 0);
    await f.runTimer(first);
    assert.equal(f.effects.published.length, 1);
    assert.equal(f.timers.get(f.p.subscriberPollTimer).delay, 120000);
});

test('current optional 401 does not disable the watcher or sign in again', async () => {
    const f = fixture();
    f.p.fetchYouTube = async () => ({ ok: false, status: 401, json: async () => ({}) });
    await assert.rejects(f.p.pollRecentSubscribers(), { status: 401 });
    assertNoSubscriberSideEffects(f);
    assert.equal(f.p.state, 'connected');
    assert.equal(f.p.token.requiresSignIn, undefined);
});
