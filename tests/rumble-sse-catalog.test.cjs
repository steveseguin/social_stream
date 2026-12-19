'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const original = fs.readFileSync(path.join(__dirname, '../sources/websocket/rumble.js'), 'utf8');
const bootstrap = original.lastIndexOf("    if (document.readyState === 'loading') {");
assert.ok(bootstrap > 0);
const source = original.slice(0, bootstrap) + `
    log = () => {};
    fetchSseBatch = mockBatch;
    processSseMessages = (messages, streamId, event, seedOnly) => {
        for (const msg of messages) {
            record({msg, streamId, seedOnly,
                text: buildRumbleChatMessage(msg.text, streamId).chatmessage});
        }
        return {forwarded: !seedOnly, seeded: seedOnly};
    };
    window.fixture = { state, syncSseForStream, stopSseLoop };
})();`;
const catalog = file => '{name:"r+toast",is_subs_only:false,position:0,file:"https://example.com/' + file + '.gif"}';

function fixture(transport = 'direct') {
    const catalogRequests = [], batches = [], delivered = [];
    const timers = new Map(), window = {};
    let id = 0, now = 100000;
    let aborts = 0;
    const request = (url, signal) => new Promise((resolve, reject) => {
        catalogRequests.push({url, finish: file => {
            const html = catalog(file);
            resolve({ok: true, html, text: async () => html});
        }});
        if (signal) signal.addEventListener('abort', () => {
            aborts++;
            reject(new Error('aborted'));
        });
    });
    if (transport === 'electron') window.ninjafy = { fetchRumbleHtml: url => request(url) };
    const chrome = transport === 'extension' ? {runtime: {
        id: 'fixture',
        sendMessage(_id, envelope, callback) {
            assert.equal(envelope.data.cmd, 'rumbleFetchHtml');
            request(envelope.data.url).then(callback);
        }
    }} : undefined;
    const context = vm.createContext({
        window, chrome, URL, URLSearchParams, AbortController,
        Date: class extends Date { static now() { return now; } },
        setTimeout(fn, delay) {
            timers.set(++id, { fn, at: now + delay });
            return id;
        },
        clearTimeout(key) { timers.delete(key); },
        record(msg) { delivered.push(msg); },
        async mockBatch(chatId, includeInit) {
            batches.push({chatId, includeInit});
            const msg = {id: batches.length, text: ':r+toast:'};
            const events = includeInit ? [{type: 'init', data: {messages: [{id: 0, text: 'history'}]}}] : [];
            events.push({type: 'messages', data: {messages: [msg]}});
            return {events, serverTime: now};
        },
        fetch(url, options) {
            assert.equal(transport, 'direct');
            return request(url, options.signal);
        }
    });
    vm.runInContext(source, context);
    const { state, syncSseForStream, stopSseLoop } = window.fixture;
    state.active = true;
    state.cfg.useSse = true;
    state.cfg.replayHistory = false;
    async function advance(ms) {
        now += ms;
        for (const [key, timer] of [...timers]) {
            if (timer.at > now || !timers.delete(key)) continue;
            timer.fn();
        }
        for (let i = 0; i < 25; i++) await Promise.resolve();
    }
    return { state, syncSseForStream, stopSseLoop, catalogRequests, batches, delivered, advance, aborts: () => aborts };
}

test('Rumble chat and initial-history handling continue while the emote catalog waits', async () => {
    const f = fixture();
    f.syncSseForStream({id: '123'});
    await f.advance(0);
    assert.deepEqual(f.delivered.map(x => [x.msg.id, x.seedOnly, x.text]),
        [[0, true, 'history'], [1, false, ':r+toast:']]);
    await f.advance(250);
    assert.deepEqual(f.batches.map(x => x.includeInit), [true, false]);
    assert.equal(f.delivered.at(-1).msg.id, 2);
    assert.equal(f.catalogRequests.length, 1);
    f.catalogRequests[0].finish('toast');
    await f.advance(0);
    assert.equal(f.delivered.length, 3, 'a catalog reply must not republish prior messages');
    await f.advance(250);
    assert.match(f.delivered.at(-1).text, /example\.com\/toast\.gif/);
    assert.deepEqual(f.delivered.map(x => x.msg.id), [0, 1, 2, 3]);
});

test('a late old-stream catalog never decorates current-stream messages', async () => {
    const f = fixture();
    f.syncSseForStream({id: '123'});
    await f.advance(0);
    f.syncSseForStream({id: '456'});
    await f.advance(0);
    assert.equal(f.catalogRequests.length, 2);
    f.catalogRequests[0].finish('stale');
    await f.advance(0);
    await f.advance(250);
    assert.equal(f.delivered.at(-1).streamId, '456');
    assert.equal(f.delivered.at(-1).text, ':r+toast:');
    f.catalogRequests[1].finish('current');
    await f.advance(0);
    await f.advance(250);
    assert.match(f.delivered.at(-1).text, /example\.com\/current\.gif/);
    assert.ok(f.delivered.every(x => !x.text.includes('stale.gif')));
});

for (const transport of ['direct', 'electron', 'extension']) {
    test(transport + ': chat keeps moving through timeout and cooldown', async () => {
        const f = fixture(transport);
        f.syncSseForStream({id: '123'});
        await f.advance(0);
        for (let i = 0; i < 39; i++) await f.advance(250);
        assert.equal(f.batches.length, 40);
        assert.equal(f.delivered.length, 41); // 40 live, one seeded
        assert.equal(f.catalogRequests.length, 1);
        assert.equal(f.state.sseEmoteCatalogRetryAfter, 0);
        await f.advance(250);
        assert.equal(f.state.sseEmoteCatalogRetryAfter, 140000);
        assert.equal(f.aborts(), transport === 'direct' ? 1 : 0);
        assert.equal(f.state.sseActive, true);
        for (let i = 0; i < 119; i++) await f.advance(250);
        assert.equal(f.catalogRequests.length, 1);
        assert.equal(f.batches.length, 160);
        await f.advance(250);
        assert.equal(f.catalogRequests.length, 2);
        f.catalogRequests[0].finish('late');
        f.catalogRequests[1].finish('recovered');
        await f.advance(0);
        await f.advance(250);
        assert.equal(f.delivered.length, 163); // 162 live, one seeded
        assert.equal(new Set(f.delivered.map(x => x.msg.id)).size, 163);
        assert.ok(f.delivered.slice(1, -1).every(x => x.text === ':r+toast:'));
        assert.match(f.delivered.at(-1).text, /example\.com\/recovered\.gif/);
    });
}
