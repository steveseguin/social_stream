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

function fixture() {
    const catalogRequests = [], batches = [], delivered = [];
    const timers = new Map(), window = {};
    let id = 0, now = 100000;
    const context = vm.createContext({
        window, URL, URLSearchParams, AbortController,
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
        fetch(url) {
            return new Promise(resolve => catalogRequests.push({
                url, finish: file => resolve({ok: true, text: async () => catalog(file)})
            }));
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
    return { state, syncSseForStream, stopSseLoop, catalogRequests, batches, delivered, advance };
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
