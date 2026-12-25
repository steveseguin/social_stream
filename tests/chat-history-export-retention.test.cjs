'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const history = fs.readFileSync(path.join(__dirname, '..', 'chathistory.js'), 'utf8');
const retention = fs.readFileSync(path.join(__dirname, '..', 'shared/utils/chatRetention.js'), 'utf8');

function exactFunction(name) {
    const start = history.search(new RegExp('^(?:async )?function\\*? ' + name + '\\(', 'm'));
    assert.notEqual(start, -1, name);
    const next = history.slice(start + 1).search(/^(?:async )?function\*? /m);
    assert.notEqual(next, -1, name);
    return history.slice(start, start + next + 1);
}

const functions = [
    'escapeHtml', 'formatTsvField', 'isEmptyDateRange', 'messageMatchesFilters',
    'archivePageMatchesDates', 'matchingArchivePages', 'historyExportBatches',
    'formatHistoryExportRows', 'exportMessages'
].map(exactFunction).join('\n');

function deferred() {
    let resolve;
    const promise = new Promise(r => { resolve = r; });
    return { promise, resolve };
}
const storageKey = 'ssn.chatRetention.v1';
const authorHash = crypto.createHash('sha256').update('twitch|id|123456').digest('hex');
const otherHash = crypto.createHash('sha256').update('twitch|id|654321').digest('hex');
const target = { id: 2, type: 'twitch', userid: '123456', chatname: 'Synthetic', timestamp: 2000, chatmessage: 'export-me synthetic', textonly: true };
const nonmatching = { id: 1, type: 'youtube', chatname: 'Other', timestamp: 1000, chatmessage: 'not a match', textonly: true };

function fixture({ hasRetention = true, initialList, older = nonmatching, archive = true } = {}) {
    const readStarted = deferred();
    const releaseRead = deferred();
    const storage = new Map(initialList ? [[storageKey, JSON.stringify(initialList)]] : []);
    const storageListeners = [];
    const downloads = [];
    const alerts = [];
    const errors = [];
    const button = { disabled: false, textContent: 'Download' };
    let assembled;
    const context = vm.createContext({
        console: { error: (...args) => errors.push(args) },
        Blob, TextEncoder, crypto: crypto.webcrypto,
        localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
        addEventListener: (name, handler) => { if (name === 'storage') storageListeners.push(handler); },
        alert: message => alerts.push(message),
        URL: { createObjectURL: blob => { assembled = blob; return 'blob:test'; }, revokeObjectURL: () => {} },
        document: { createElement: tag => { assert.equal(tag, 'a'); return { click: () => downloads.push(assembled) }; } },
        exportTimeframe: { value: 'all' }, exportButton: button,
        getDateRangeFromTimeframe: () => ({ startTimestamp: null, endTimestamp: 3000 }),
        filters: { keyword: 'export-me' }, isHistoryMessageExpired: () => false,
        snapshotArchive: archive ? { count: 2, pageSize: 1 } : null,
        readSnapshotPage: async (_archive, index) => {
            if (index === 1) return [target];
            readStarted.resolve();
            await releaseRead.promise;
            return [older];
        },
        loadAllMessagesMatchingFilters: async () => [target]
    });
    context.window = context;
    if (hasRetention) vm.runInContext(retention, context);
    vm.runInContext(functions, context);
    context.SocialStreamChatHTML = { sanitize: context.escapeHtml };

    function updateList(list) {
        storage.set(storageKey, JSON.stringify(list));
        storageListeners.forEach(handler => handler({ key: storageKey }));
    }
    return { context, readStarted, releaseRead, updateList, downloads, alerts, errors, button };
}

function assertDone(f) {
    assert.equal(f.button.disabled, false);
    assert.equal(f.button.textContent, 'Download');
}

for (const format of ['json', 'tsv', 'html']) {
    test(format + ': first exclusion installed during final nonmatching page cancels the download', async () => {
        const f = fixture();
        const exportPromise = f.context.exportMessages(format);
        await f.readStarted.promise;
        f.updateList({ version: 1, twitch: [authorHash], kick: [] });
        f.releaseRead.resolve();
        await exportPromise;
        assert.equal(f.downloads.length, 0);
        assert.match(f.alerts[0], /Chat logging preferences changed/);
        assertDone(f);
    });

    test(format + ': replacing an unrelated list during final nonmatching page cancels the download', async () => {
        const f = fixture({ initialList: { version: 1, twitch: [otherHash], kick: [] } });
        const exportPromise = f.context.exportMessages(format);
        await f.readStarted.promise;
        f.updateList({ version: 2, twitch: [authorHash], kick: [] });
        f.releaseRead.resolve();
        await exportPromise;
        assert.equal(f.downloads.length, 0);
        assert.match(f.alerts[0], /Chat logging preferences changed/);
        assertDone(f);
    });

    test(format + ': no list change leaves ordinary filtered archive export intact', async () => {
        const f = fixture();
        const exportPromise = f.context.exportMessages(format);
        await f.readStarted.promise;
        f.releaseRead.resolve();
        await exportPromise;
        assert.equal(f.downloads.length, 1);
        const text = await f.downloads[0].text();
        assert.match(text, /export-me synthetic/);
        assert.doesNotMatch(text, /not a match/);
        assert.equal(f.alerts.length, 0);
        assertDone(f);
    });

    test(format + ': pre-existing exclusion omits author without cancelling the whole export', async () => {
        const f = fixture({ initialList: { version: 1, twitch: [authorHash], kick: [] } });
        const exportPromise = f.context.exportMessages(format);
        await f.readStarted.promise;
        f.releaseRead.resolve();
        await exportPromise;
        assert.equal(f.downloads.length, 1);
        assert.doesNotMatch(await f.downloads[0].text(), /export-me synthetic/);
        assert.equal(f.alerts.length, 0);
        assertDone(f);
    });
}

test('missing retention helper cannot export once a list appears during the final read', async () => {
    const f = fixture({ hasRetention: false });
    const exportPromise = f.context.exportMessages('json');
    await f.readStarted.promise;
    f.updateList({ version: 1, twitch: [authorHash], kick: [] });
    f.releaseRead.resolve();
    await exportPromise;
    assert.equal(f.downloads.length, 0);
    assert.match(f.alerts[0], /Chat retention rules are unavailable/);
    assertDone(f);
});

test('changed list with a following matching page remains cancelled and now explains why', async () => {
    const f = fixture({ older: { ...nonmatching, chatmessage: 'export-me second' } });
    const exportPromise = f.context.exportMessages('json');
    await f.readStarted.promise;
    f.updateList({ version: 1, twitch: [authorHash], kick: [] });
    f.releaseRead.resolve();
    await exportPromise;
    assert.equal(f.downloads.length, 0);
    assert.match(f.alerts[0], /Chat logging preferences changed/);
    assertDone(f);
});

test('ordinary database export does not need archive pages', async () => {
    const f = fixture({ archive: false });
    await f.context.exportMessages('json');
    assert.equal(f.downloads.length, 1);
    assert.equal(JSON.parse(await f.downloads[0].text())[0].chatmessage, target.chatmessage);
    assertDone(f);
});
