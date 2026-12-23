const assert = require("node:assert/strict");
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

async function delayedInsert(initial, update, alias = false) {
    const { api, calls } = harness();
    if (initial) list(api, 1, initial.twitch, initial.kick);
    const original = row(alias ? { userid: "" } : {});
    const decision = await api.check(original, true);
    if (!initial?.twitch?.length) assert.equal(calls.length, 0, "No digest with no applicable list");
    const saved = api.storedCopy(alias ? { ...original, username: "new_display_alias", chatname: "Alias" } : original, decision);
    if (!saved) return 0;
    let release;
    const opening = new Promise(resolve => { release = resolve; });
    const inserts = [];
    const store = {
        ensureDB: () => opening,
        syncRetentionCacheMode() {},
        createMessageRecord: message => ({ ...message }),
        historyTransaction() {
            return {
                objectStore: () => ({ add: message => {
                    inserts.push(message);
                    return { result: 42, error: null };
                } }),
                addEventListener(event, callback) {
                    if (event === "complete") Promise.resolve().then(callback);
                }
            };
        },
        storeName: "messages",
        updateCache() {},
        existenceCache: { entries: new Map() }
    };
    const add = new Function("SSNChatRetention", "usesChatterHistory", "return ({" + method + "}).addMessageRecord")(api, () => false);
    const result = add.call(store, saved, false, decision);
    if (update) list(api, 2, update.twitch, update.kick);
    release({});
    assert.equal(await result, inserts.length ? 42 : null);
    return inserts.length;
}

async function run() {
    const cases = [
        ["no list", null, null, 1],
        ["first matching list", null, { twitch: [digestA] }, 0],
        ["explicit empty to matching", {}, { twitch: [digestA] }, 0],
        ["other-platform to matching", { kick: [digestC] }, { twitch: [digestA] }, 0],
        ["existing nonmatching to matching", { twitch: [digestC] }, { twitch: [digestA] }, 0],
        ["first nonmatching list", null, { twitch: [digestC] }, 1],
        ["only another platform", null, { kick: [digestA] }, 1],
        ["matching on arrival", { twitch: [digestA] }, null, 0],
        ["unchanged nonmatching", { twitch: [digestC] }, null, 1],
        ["original login before display alias", null, { twitch: [digestA] }, 0, true]
    ];
    const outcomes = [];
    for (const [name, initial, update, expected, alias] of cases) {
        outcomes.push([name, await delayedInsert(initial, update, alias)]);
    }
    assert.deepEqual(outcomes, cases.map(([name, initial, update, expected]) => [name, expected]));

    const { api, calls } = harness();
    assert.equal(api.check(row()), null);
    assert.equal(api.check(row({ type: "youtube" }), true), null);
    const decision = api.check(row(), true);
    assert.equal(typeof decision.then, "undefined", "No-list capture does not introduce an async wait");
    assert.equal(decision.mode, "");
    assert.equal(calls.length, 0);
    list(api, 1, [digestB]);
    await decision.recheck();
    assert.equal(decision.skip, false);
    assert.equal(calls.length, 1);
    assert.equal(decision.recheck(), null);

    const quoted = row({ meta: { reply: { username: "parent_user" }, other: "keep" },
        initial: "hidden", reply: "reply", textonly: true, chatmessage: "hidden reply" });
    const quoteDecision = await api.check(quoted, true);
    assert.equal(quoteDecision.mode, "reply-only");
    const live = api.liveCopy(quoted, quoteDecision);
    assert.equal(live.chatmessage, quoted.chatmessage);
    assert.equal(live.meta.chatStorage, "reply-only");
    const saved = api.storedCopy(quoted, quoteDecision);
    assert.equal(saved.chatmessage, "reply");
    assert.equal(saved.initial, undefined);
    assert.equal(saved.reply, undefined);
    assert.equal(saved.meta.reply, undefined);
    assert.equal(saved.meta.other, "keep");

    list(api, 2, [digestA]);
    assert.equal(decision.skip, true);
    list(api, 3);
    assert.equal(decision.skip, false);
    assert.equal(quoteDecision.mode, "reply-only");
    const unknown = await api.check(row({ userid: "", username: "", chatname: "" }), true);
    assert.equal(unknown.mode, "");
    list(api, 4, [digestA]);
    await unknown.recheck();
    assert.equal(unknown.skip, true);
    console.log("Chat retention deferred decision: 10 insert scenarios and helper checks passed.");
}
if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = run;
