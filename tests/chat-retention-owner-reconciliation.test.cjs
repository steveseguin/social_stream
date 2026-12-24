const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const helperSource = fs.readFileSync(path.join(root, "shared/utils/chatRetention.js"), "utf8");
const dbSource = fs.readFileSync(path.join(root, "db.js"), "utf8");
const digestA = "ab".repeat(32), digestB = "cd".repeat(32), digestC = "ef".repeat(32);

// Synthetic identities and digest values only. No account, real records, IndexedDB or network.
function harness() {
    const data = new Map();
    const window = { addEventListener() {} };
    const localStorage = { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
    const calls = [];
    const crypto = { subtle: { digest: async (_, bytes) => {
        const value = Buffer.from(bytes).toString("utf8");
        calls.push(value);
        const byte = value.endsWith("|123456789") || value.endsWith("|fixture_user") ? 0xab
            : value.endsWith("|parent_user") ? 0xcd : 0xef;
        return new Uint8Array(32).fill(byte).buffer;
    } } };
    new Function("window", "localStorage", "crypto", "TextEncoder", helperSource)(window, localStorage, crypto, TextEncoder);
    return { api: window.SSNChatRetention, calls };
}
function list(api, version, twitch = [], kick = []) {
    const value = { version, twitch, kick };
    if (!twitch.length && !kick.length) value.empty = true;
    assert.equal(api.install(value), true);
}
function row(overrides = {}) {
    return { type: "twitch", userid: "123456789", username: "fixture_user", chatname: "Synthetic viewer", chatmessage: "fixture-only", ...overrides };
}
const start = dbSource.indexOf("async addMessageRecord(");
const end = dbSource.indexOf("async updateMessage(", start);
assert.ok(start >= 0 && end > start);
const method = dbSource.slice(start, end).trim();


test("first exclusion during direct DB wrapper's delayed open preserves original identity without eager hashing", async () => {
    const { api, calls } = harness();
    let release, entered;
    const opened = new Promise(resolve => { entered = resolve; });
    const opening = new Promise(resolve => { release = resolve; });
    const inserts = [];
    const store = {
        ensureDB: () => { entered(); return opening; },
        syncRetentionCacheMode() {},
        createMessageRecord: message => ({ ...message }),
        historyTransaction() {
            return {
                objectStore: () => ({ add: message => { inserts.push(message); return {result: 42, error: null}; }}),
                addEventListener(event, callback) { if (event === "complete") Promise.resolve().then(callback); }
            };
        },
        storeName: "messages", updateCache() {}, existenceCache: {entries: new Map()}
    };
    store.addMessageRecord = new Function("SSNChatRetention", "usesChatterHistory", "return ({" + method + "}).addMessageRecord")(api, () => false);
    store.addMessage = (message, retention) => store.addMessageRecord(message, false, retention);
    const wrapperStart = dbSource.indexOf("async function addMessageDB(");
    const wrapperEnd = dbSource.indexOf("// Compatibility function for getMessagesDB", wrapperStart);
    assert.ok(wrapperStart >= 0 && wrapperEnd > wrapperStart);
    const wrap = new Function("settings", "messageStoreDB", "globalThis", dbSource.slice(wrapperStart, wrapperEnd) + "\nreturn addMessageDB;")({}, store, {SSNChatRetention: api});
    const pending = wrap(row({userid: ""}));
    await opened;
    assert.equal(calls.length, 0);
    list(api, 1, [digestA]);
    release({});
    assert.equal(await pending, null);
    assert.equal(inserts.length, 0);
    assert.deepEqual(calls, ["twitch|login|fixture_user"]);
});

test("owner remote storage instructions and masked quote prefix still apply without any local list", async () => {
    const {api, calls} = harness();
    const filtered = await api.filterRows([
        row({chatmessage: "do not retain", meta: {chatStorage: "skip"}}),
        row({textonly: true, initial: "hidden: quote", reply: "unmasked reply",
            chatmessage: "h*****: quote: visible reply", meta: {chatStorage: "reply-only", other: "retained"}}),
        row({type: "youtube", chatmessage: "unrelated"})
    ]);
    assert.equal(filtered.length, 2);
    assert.equal(filtered[0].chatmessage, "visible reply");
    assert.equal(filtered[0].initial, undefined);
    assert.equal(filtered[0].reply, undefined);
    assert.equal(filtered[0].meta.other, "retained");
    assert.equal(filtered[0].meta.chatStorage, undefined);
    assert.equal(filtered[1].chatmessage, "unrelated");
    assert.equal(calls.length, 0);
});

test("empty or other-platform list does not hash until the current platform receives an exclusion", async () => {
    for (const initial of [[], [digestC]]) {
        const {api, calls} = harness();
        list(api, 1, [], initial);
        const decision = api.check(row(), true);
        assert.ok(decision && !decision.then);
        assert.equal(decision.mode, "");
        assert.equal(calls.length, 0);
        list(api, 2, [digestA], initial);
        await decision.recheck();
        assert.equal(decision.skip, true);
        assert.equal(calls.length, 1);
    }
});
