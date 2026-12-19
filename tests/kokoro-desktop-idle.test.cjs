const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../shared/tts/neural-worker.js'), 'utf8');
const functions = ['asset', 'readDesktopWeights'].map(name => {
    const start = source.indexOf('async function ' + name + '(');
    const end = source.indexOf('\n}', start);
    assert.ok(start >= 0 && end > start, name);
    return source.slice(start, end + 2);
}).join('\n');
const url = 'https://assets.example/new/weights.onnx';
const previousUrl = 'https://assets.example/old/weights.onnx';
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture({ match = async () => undefined, fetch, desktopRequest, expectedBytes } = {}) {
    let now = 0;
    let serial = 0;
    const tasks = new Map(), lookups = [], requests = [], removals = [], writes = [], reports = [], statuses = [];
    function schedule(fn, delay, repeat = false) {
        tasks.set(++serial, { fn, at: now + delay, repeat, delay });
        return serial;
    }
    const ctx = {
        AbortController, Response, TransformStream, TextDecoder, Uint8Array,
        performance: { now: () => now },
        self: { location: { protocol: 'file:' } },
        setTimeout: schedule,
        clearTimeout: id => tasks.delete(id),
        setInterval: (fn, delay) => schedule(fn, delay, true),
        clearInterval: id => tasks.delete(id),
        caches: { open: async () => ({
            match(key) { lookups.push(key); return match(key); },
            delete: async key => { removals.push(key); },
            put: async key => { writes.push(key); }
        }) },
        fetch(key, options) {
            requests.push(key);
            assert.ok(fetch, 'unexpected model download');
            return fetch(key, options, schedule);
        },
        desktopRequest(request) {
            statuses.push([now, request]);
            return desktopRequest ? desktopRequest(request, now)
                : Promise.resolve({ loadId: 1, offset: 0, pending: false });
        }
    };
    const { asset, readDesktopWeights } = runInNewContext(
        functions + '\n({asset, readDesktopWeights})', ctx
    );
    const result = {};
    const getBytes = loading => asset(url, value => reports.push(value), loading, previousUrl, expectedBytes);
    readDesktopWeights('kokoro', 1, getBytes).then(
        value => Object.assign(result, { value, at: now }),
        error => Object.assign(result, { error, at: now })
    );
    async function advance(until) {
        await flush();
        for (;;) {
            const next = [...tasks].sort((a, b) => a[1].at - b[1].at)[0];
            if (!next || next[1].at > until) break;
            const [id, task] = next;
            now = task.at;
            if (task.repeat) task.at += task.delay;
            else tasks.delete(id);
            task.fn();
            await flush();
        }
        now = until;
    }
    return { advance, result, lookups, requests, removals, writes, reports, statuses, tasks };
}
const bytes = () => new Response(Uint8Array.of(7, 8, 9));
function assertTimeout(f) {
    assert.match(f.result.error?.message ?? '', /No speech model data received for 30 seconds/);
    assert.equal(f.result.at, 30000);
    assert.equal(f.tasks.size, 0);
    assert.equal(f.statuses.at(-1)[1].stalled, true);
}

test('a healthy legacy cache entry remains reusable without a download', async () => {
    const f = fixture({ match: async key => key === previousUrl ? bytes() : undefined });
    await f.advance(1);
    assert.deepEqual(f.lookups, [url, previousUrl]);
    assert.deepEqual([...new Uint8Array(f.result.value.bytes)], [7, 8, 9]);
    assert.deepEqual(f.requests, []);
    assert.equal(f.tasks.size, 0);
});

test('a late primary cache miss cannot start a legacy lookup or fetch', async () => {
    let finish;
    const primary = new Promise(resolve => { finish = resolve; });
    const f = fixture({ match: key => key === url ? primary : Promise.resolve(undefined) });
    await f.advance(30000);
    assertTimeout(f);
    finish(undefined);
    await flush();
    assert.deepEqual(f.lookups, [url]);
    assert.deepEqual(f.requests, []);
    assert.deepEqual(f.reports, []);
});

for (const cached of [false, true]) {
    test('a late legacy cache ' + (cached ? 'hit' : 'miss') + ' cannot read or fetch', async () => {
        let finish, bodyReads = 0;
        const alias = new Promise(resolve => { finish = resolve; });
        const f = fixture({ match: async key => key === url ? undefined : alias });
        await f.advance(30000);
        assertTimeout(f);
        finish(cached ? { get body() { bodyReads++; return bytes().body; } } : undefined);
        await flush();
        assert.deepEqual(f.lookups, [url, previousUrl]);
        assert.equal(bodyReads, 0);
        assert.deepEqual(f.requests, []);
        assert.deepEqual(f.reports, []);
    });
}

test('a lone download still waiting for headers aborts once at idle limit', async () => {
    let aborted = 0;
    const f = fixture({ fetch: (_key, { signal }) => new Promise((_, reject) => {
        signal.addEventListener('abort', () => { aborted++; reject(signal.reason); }, { once: true });
    }) });
    await f.advance(31000);
    assertTimeout(f);
    assert.equal(aborted, 1);
    assert.deepEqual(f.requests, [url]);
});

test('the first reader still hands the load off when a peer takes over', async () => {
    let aborted = 0;
    const peer = { offset: 0, pending: true, reading: true };
    const f = fixture({
        fetch: (_key, { signal }) => new Promise((_, reject) => {
            signal.addEventListener('abort', () => { aborted++; reject(signal.reason); }, { once: true });
        }),
        desktopRequest: async (_request, now) => now >= 8800 ? peer : { loadId: 1, offset: 0 }
    });
    await f.advance(9000);
    assert.equal(f.result.value.status, peer);
    assert.equal(f.result.at, 8800);
    assert.equal(aborted, 1);
    assert.equal(f.tasks.size, 0);
});

test('byte progress keeps a download alive beyond the idle deadline', async () => {
    const f = fixture({
        fetch: async (_key, _options, schedule) => new Response(new ReadableStream({
            start(controller) {
                for (let n = 1; n <= 7; n++) {
                    schedule(() => {
                        controller.enqueue(Uint8Array.of(n));
                        if (n === 7) controller.close();
                    }, n * 6000);
                }
            }
        }))
    });
    await f.advance(43000);
    assert.deepEqual([...new Uint8Array(f.result.value.bytes)], [1, 2, 3, 4, 5, 6, 7]);
    assert.equal(f.result.at, 42000);
    assert.equal(f.tasks.size, 0);
});

test('a wrong-sized cached voice is removed and a valid alias is preserved', async () => {
    const f = fixture({ expectedBytes: 3, match: async key => key === url ? new Response(Uint8Array.of(1)) : bytes() });
    await f.advance(1);
    assert.deepEqual([...new Uint8Array(f.result.value.bytes)], [7, 8, 9]);
    assert.deepEqual(f.removals, [url]);
    assert.deepEqual(f.requests, []);
    assert.deepEqual(f.writes, []);
});

test('a sized voice fetch preserves cache bypass and can be cancelled', async () => {
    let aborted = 0;
    let cacheMode;
    const f = fixture({ expectedBytes: 3, fetch: (_key, { signal, cache }) => {
        cacheMode = cache;
        return new Promise((_, reject) => signal?.addEventListener('abort', () => {
            aborted++;
            reject(signal.reason);
        }, { once: true }));
    }});
    await f.advance(31000);
    assertTimeout(f);
    assert.equal(cacheMode, 'no-store');
    assert.equal(aborted, 1);
    assert.deepEqual(f.removals, []);
    assert.deepEqual(f.writes, []);
});
