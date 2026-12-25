"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createHash } = require("node:crypto");

const repoRoot = path.resolve(__dirname, "..");
const chatRetentionSource = fs.readFileSync(path.join(repoRoot, "shared/utils/chatRetention.js"), "utf8");
const dbSource = fs.readFileSync(path.join(repoRoot, "db.js"), "utf8");

function hashIdentity(type, login) {
  return createHash("sha256").update(`${type}|login|${String(login).toLowerCase()}`).digest("hex");
}

function createFakeIndexedDB() {
  const states = new Map();
  const holds = new Map();

  function makeRequest() {
    return { result: undefined, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
  }

  function getState(name) {
    let state = states.get(name);
    if (!state) {
      state = { version: 1, stores: new Map() };
      states.set(name, state);
    }
    return state;
  }

  function makeDatabase(name, state) {
    return {
      name,
      version: state.version,
      close() {},
      objectStoreNames: { contains: storeName => state.stores.has(storeName) },
      createObjectStore(storeName, options = {}) {
        const meta = {
          records: new Map(),
          nextId: 1,
          keyPath: options.keyPath,
          autoIncrement: !!options.autoIncrement,
          indexes: new Set(),
          indexNames: { contains: indexName => meta.indexes.has(indexName) },
          createIndex(indexName) { meta.indexes.add(indexName); }
        };
        state.stores.set(storeName, meta);
        return meta;
      },
      transaction(storeName) {
        const meta = state.stores.get(storeName);
        if (!meta) throw new Error("Missing object store: " + storeName);
        const tx = {
          listeners: { complete: [], abort: [], error: [] },
          oncomplete: null,
          onabort: null,
          onerror: null,
          error: null,
          queue: [],
          scheduled: false,
          addEventListener(type, listener) {
            if (this.listeners[type]) this.listeners[type].push(listener);
          },
          abort() { this.aborted = true; },
          objectStore() {
            return {
              add: record => {
                const request = makeRequest();
                tx.queue.push({ type: "add", record, request });
                schedule();
                fakeIndexedDB.addCalls++;
                const hook = fakeIndexedDB.afterAdd;
                if (hook) {
                  fakeIndexedDB.afterAdd = null;
                  hook();
                }
                return request;
              },
              delete: id => {
                const request = makeRequest();
                tx.queue.push({ type: "delete", id, request });
                schedule();
                return request;
              }
            };
          }
        };

        function fireRequest(request, result) {
          request.result = result;
          if (typeof request.onsuccess === "function") {
            request.onsuccess({ target: request, preventDefault() {} });
          }
        }

        function drain() {
          while (tx.queue.length) {
            const operation = tx.queue.shift();
            if (operation.type === "add") {
              const id = meta.nextId++;
              const stored = { ...operation.record, id };
              meta.records.set(id, stored);
              fireRequest(operation.request, id);
            } else if (operation.type === "delete") {
              meta.records.delete(operation.id);
              fireRequest(operation.request, undefined);
            }
          }
        }

        function finish() {
          try {
            drain();
            const hook = fakeIndexedDB.beforeComplete;
            if (hook) {
              fakeIndexedDB.beforeComplete = null;
              hook();
            }
            for (const listener of tx.listeners.complete) listener.call(tx, { target: tx });
            if (typeof tx.oncomplete === "function") tx.oncomplete.call(tx, { target: tx });
          } catch (error) {
            tx.error = error;
            for (const listener of tx.listeners.abort) listener.call(tx, { target: tx });
            if (typeof tx.onabort === "function") tx.onabort.call(tx, { target: tx });
          }
        }

        function schedule() {
          if (tx.scheduled) return;
          tx.scheduled = true;
          setTimeout(finish, 0);
        }

        return tx;
      }
    };
  }

  const fakeIndexedDB = {
    databases: states,
    addCalls: 0,
    afterAdd: null,
    beforeComplete: null,
    records(dbName, storeName = "messages") {
      const state = states.get(dbName);
      const meta = state && state.stores.get(storeName);
      return meta ? Array.from(meta.records.values()) : [];
    },
    holdOpen(dbName) {
      holds.set(dbName, []);
    },
    releaseOpen(dbName) {
      const pending = holds.get(dbName) || [];
      holds.delete(dbName);
      for (const run of pending) run();
    },
    open(name, requestedVersion) {
      const request = makeRequest();
      const run = () => {
        const state = getState(name);
        const oldVersion = state.version;
        const upgrading = !state.created || (requestedVersion && requestedVersion > state.version);
        if (requestedVersion && requestedVersion > state.version) state.version = requestedVersion;
        state.created = true;
        const db = makeDatabase(name, state);
        request.result = db;
        if (upgrading && typeof request.onupgradeneeded === "function") {
          const transaction = db.transaction || (() => null);
          request.onupgradeneeded({
            target: { result: db },
            currentTarget: { transaction: { objectStore: () => state.stores.get("messages") } },
            oldVersion,
            newVersion: state.version
          });
        }
        if (typeof request.onsuccess === "function") request.onsuccess({ target: request });
      };
      const pending = holds.get(name);
      if (pending) pending.push(run);
      else setTimeout(run, 0);
      return request;
    }
  };
  return fakeIndexedDB;
}

function createHarness(options = {}) {
  const fakeIndexedDB = createFakeIndexedDB();
  const storage = new Map();
  const sandbox = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    indexedDB: fakeIndexedDB,
    crypto: globalThis.crypto,
    TextEncoder,
    atob: globalThis.atob,
    localStorage: {
      getItem: key => storage.has(key) ? storage.get(key) : null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: key => storage.delete(key)
    },
    addEventListener() {},
    removeEventListener() {},
    settings: {}
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(chatRetentionSource, sandbox, { filename: "shared/utils/chatRetention.js" });
  vm.runInContext(dbSource, sandbox, { filename: "db.js" });
  const MessageStoreDB = vm.runInContext("MessageStoreDB", sandbox);
  const retention = vm.runInContext("SSNChatRetention", sandbox);
  vm.runInContext("settings = { firsttimers: { setting: true } };", sandbox);

  retention.install({ version: 1, twitch: [], kick: [], empty: true });

  const dbName = options.dbName || "retention_tx_" + Date.now() + "_" + Math.random().toString(16).slice(2);
  if (options.holdOpen) fakeIndexedDB.holdOpen(dbName);
  const store = new MessageStoreDB({ dbName, storeName: "messages", daysToKeep: 30 });

  return {
    fakeIndexedDB,
    store,
    dbName,
    retention,
    installExclusion(type, login, version) {
      retention.install({
        version: version || 2,
        twitch: type === "twitch" ? [hashIdentity("twitch", login)] : [],
        kick: type === "kick" ? [hashIdentity("kick", login)] : [],
        empty: false
      });
    },
    async ready() {
      await store.initPromise;
    }
  };
}

test("chat exclusion before the database opens returns null with no writes or cache entries", async () => {
  const harness = createHarness({ holdOpen: true });
  const message = { type: "twitch", chatname: "before-open", chatmessage: "hello", textonly: true };
  const decision = await harness.retention.check(message, true);
  assert.ok(decision && !decision.matched, "decision should start allowed");
  harness.installExclusion("twitch", "before-open", 2);

  const pending = harness.store.addMessage(message, decision);
  harness.fakeIndexedDB.releaseOpen(harness.dbName);
  const id = await pending;

  assert.equal(id, null, "excluded message must not return an id");
  assert.equal(harness.fakeIndexedDB.addCalls, 0, "excluded message must not issue store.add");
  assert.deepEqual(harness.fakeIndexedDB.records(harness.dbName), [], "no record may survive");
  assert.equal(harness.store.cache.recent.length, 0, "recent cache must stay empty");
  assert.equal(harness.store.existenceCache.entries.size, 0, "existence cache must stay empty");
});

test("author exclusion arriving after store.add before transaction completion rolls back record and cache", async () => {
  const harness = createHarness();
  await harness.ready();
  const message = { type: "twitch", chatname: "late-author", chatmessage: "hello", textonly: true };
  harness.fakeIndexedDB.beforeComplete = () => {
    harness.installExclusion("twitch", "late-author", 2);
  };

  const id = await harness.store.addMessage(message);

  assert.equal(id, null, "excluded message must return null");
  assert.deepEqual(harness.fakeIndexedDB.records(harness.dbName), [], "rejected record must be removed");
  assert.equal(harness.store.cache.recent.length, 0, "rejected record must not enter the recent cache");
  assert.equal(harness.store.existenceCache.entries.size, 0, "rejected record must not enter the existence cache");
  assert.equal(message.idx, undefined, "rejected message must not receive a stored index");
});

test("quoted-parent exclusion arriving after store.add before transaction completion rolls back record and cache", async () => {
  const harness = createHarness();
  await harness.ready();
  const message = {
    type: "twitch",
    userid: "3003",
    chatname: "reply-author",
    chatmessage: "reply text",
    textonly: true,
    meta: { reply: { username: "late-parent", author: "late-parent" } }
  };
  harness.fakeIndexedDB.afterAdd = () => {
    harness.installExclusion("twitch", "late-parent", 2);
  };

  const id = await harness.store.addMessage(message);

  assert.equal(id, null, "quoted-parent exclusion must reject the pending write");
  assert.deepEqual(harness.fakeIndexedDB.records(harness.dbName), [], "quoted record must be removed");
  assert.equal(harness.store.cache.recent.length, 0, "quoted record must not enter the recent cache");
  assert.equal(harness.store.existenceCache.entries.size, 0, "quoted record must not enter the existence cache");
});

test("allowed message commits normally with one record and cache entries", async () => {
  const harness = createHarness();
  await harness.ready();
  const message = { type: "twitch", chatname: "allowed-viewer", chatmessage: "kept", textonly: true };

  const id = await harness.store.addMessage(message);

  assert.ok(Number.isSafeInteger(id), "allowed message must return its created id");
  const records = harness.fakeIndexedDB.records(harness.dbName);
  assert.equal(records.length, 1, "allowed message must be stored once");
  assert.equal(records[0].id, id);
  assert.equal(harness.store.cache.recent.length, 1, "allowed message must enter the recent cache");
  assert.equal(harness.store.existenceCache.entries.size, 1, "allowed message must enter the existence cache");
});

test("a rejected pending write does not remove another message in the same shared transaction", async () => {
  const harness = createHarness();
  await harness.ready();
  const allowed = { type: "twitch", chatname: "shared-allowed", chatmessage: "keep me", textonly: true };
  const blocked = { type: "twitch", chatname: "shared-blocked", chatmessage: "drop me", textonly: true };
  const allowedDecision = await harness.retention.check(allowed, true);
  const blockedDecision = await harness.retention.check(blocked, true);
  harness.fakeIndexedDB.beforeComplete = () => {
    harness.installExclusion("twitch", "shared-blocked", 2);
  };

  const [allowedId, blockedId] = await Promise.all([
    harness.store.addMessage(allowed, allowedDecision),
    harness.store.addMessage(blocked, blockedDecision)
  ]);

  assert.ok(Number.isSafeInteger(allowedId), "allowed message in shared transaction must commit");
  assert.equal(blockedId, null, "blocked message in shared transaction must return null");
  const records = harness.fakeIndexedDB.records(harness.dbName);
  assert.equal(records.length, 1, "only the allowed message may survive");
  assert.equal(records[0].chatname, "shared-allowed");
  assert.ok(harness.store.existenceCache.entries.has("name:twitch:shared-allowed"));
  assert.ok(!harness.store.existenceCache.entries.has("name:twitch:shared-blocked"));
});
