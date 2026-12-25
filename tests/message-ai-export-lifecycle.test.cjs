// Exact page lifecycle with synthetic rows and runtime callbacks; no network or real IndexedDB.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.resolve(__dirname, "../message-ai-export.js"), "utf8");
const hook = '    startButton.addEventListener("click", runExport);';
assert.equal(source.split(hook).length, 2);

function makePage(messages, concurrency = 2) {
    const nodes = new Map(), sends = [], downloads = [], delays = [], timers = new Set();
    let nextTimer = 0, throwNextSend = false;
    const retention = { version: 1 };
    let currentMessages = messages.map(message => ({ id: message, message })), pausedLoad = null;
    function node(id) {
        if (!nodes.has(id)) nodes.set(id, {
            value: id === "batch-size" ? String(concurrency) : "", textContent: "",
            style: {}, disabled: false, events: {},
            addEventListener(name, handler) { this.events[name] = handler; }
        });
        return nodes.get(id);
    }
    const chrome = { runtime: { lastError: null, sendMessage(command, callback) {
        if (throwNextSend) { throwNextSend = false; throw new Error("synthetic send exception"); }
        sends.push({ prompt: (command.data || command).prompt, fallback: !!command.data, callback });
    } } };
    // The real runExport/send/retry/workers/Stop wiring is unchanged. Only data
    // sources, local classification inputs and download sink are stand-ins.
    const injected = source.replace(hook, `
        initializeAnalysisLayers = async function () {};
        openMessageDB = async function () { return { close: function () {} }; };
        loadMessages = async function () { return testMessages(); };
        downloadTSV = function (rows, suffix) { testDownload(rows, suffix); };
        getRecentContext = function () { return []; };
        isSafePhraseMessage = function () { return { isSafe: false }; };
        buildCompactSequenceCandidates = function () { return []; };
        findCompactProfanityCandidate = function () { return false; };
        containsProfanity = function () { return false; };
        buildClassificationPrompt = function (message) { return message.message; };
        buildHostedLLMSettingsOverride = function () { return {}; };
        extractMessageContent = function (response) { return response; };
        parseLLMJson = function (response) { if (response === "invalid") throw new Error("invalid JSON"); return response; };
        validateLLMResult = function (response) { return response; };
        delay = function (ms) { return testDelay(ms); };
        loadLLMDefaults = async function () {};
    ` + hook);
    const context = {
        document: { getElementById: node }, chrome, window: { chrome },
        SSNChatRetention: retention, console,
        setTimeout() { timers.add(++nextTimer); return nextTimer; }, clearTimeout(id) { timers.delete(id); },
        testMessages: () => pausedLoad || currentMessages.slice(),
        testDownload(rows, suffix) { downloads.push({ rows: Array.from(rows, row => row.message), suffix }); },
        testDelay(ms) { return new Promise(resolve => delays.push({ ms, resolve })); }
    };
    vm.runInNewContext(injected, context, { filename: "message-ai-export.js" });
    return {
        sends, downloads, delays, retention, node, timers,
        throwOnNextSend() { throwNextSend = true; },
        pauseLoad() { let resolve; pausedLoad = new Promise(r => { resolve = r; }); return () => resolve(currentMessages.slice()); },
        setMessages(messages) { currentMessages = messages.map(message => ({ id: message, message })); },
        start() { return node("start-button").events.click(); },
        stop() { node("stop-button").events.click(); },
        respond(index, response, error) {
            chrome.runtime.lastError = error || null;
            sends[index].callback(response);
            chrome.runtime.lastError = null;
        }
    };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
const ok = { response: { sentimentScore: 0.5, censorScore: 0, taxonomy: "other" } };
const http = { success: false, error: { status: 503, message: "synthetic" } };

test("late direct response cannot resend a prompt after list replacement", async () => {
    const page = makePage(["old"]);
    const job = page.start();
    await tick();
    assert.equal(page.sends.length, 1);
    page.retention.version = 2;
    page.respond(0, undefined);
    await tick();
    assert.equal(page.sends.length, 1);
    await job;
    assert.match(page.node("status").textContent, /preferences changed/i);
    assert.equal(page.downloads.length, 0);
});

test("unchanged preference version allows direct-to-wrapper fallback", async () => {
    const page = makePage(["current"]);
    const job = page.start();
    await tick();
    page.respond(0, undefined);
    assert.equal(page.sends.length, 2);
    assert.equal(page.sends[1].fallback, true);
    page.respond(1, ok);
    await job;
    assert.deepEqual(page.downloads[0].rows, ["current"]);
});

test("fatal HTTP error settles worker siblings before a new run", async () => {
    const page = makePage(["a", "b", "old-c"]);
    const oldJob = page.start();
    await tick();
    assert.deepEqual(page.sends.map(x => x.prompt), ["a", "b"]);
    page.respond(0, http);
    await oldJob;
    assert.equal(page.node("start-button").disabled, false);
    assert.match(page.node("status").textContent, /HTTP 503/);
    page.retention.version = 2;
    page.setMessages(["new"]);
    const newJob = page.start();
    await tick();
    assert.deepEqual(page.sends.map(x => x.prompt), ["a", "b", "new"]);
    // The old transport cannot be recalled; ignore its delayed callback.
    page.respond(1, ok);
    await tick();
    assert.deepEqual(page.sends.map(x => x.prompt), ["a", "b", "new"]);
    page.respond(2, ok);
    await newJob;
    assert.equal(page.downloads.length, 1);
    assert.deepEqual(page.downloads[0].rows, ["new"]);
});

test("fatal error keeps already-completed partial rows and ignores late responses", async () => {
    const page = makePage(["a", "b", "c", "d"]);
    const job = page.start();
    await tick();
    page.respond(0, ok);
    await tick();
    assert.deepEqual(page.sends.map(x => x.prompt), ["a", "b", "c"]);
    page.respond(1, http);
    await job;
    assert.equal(page.downloads.length, 1);
    assert.equal(page.downloads[0].suffix, "partial");
    assert.deepEqual(page.downloads[0].rows, ["a"]);
    const status = page.node("status").textContent;
    const log = page.node("log").textContent;
    page.respond(2, undefined);
    await tick();
    assert.equal(page.sends.length, 3);
    assert.equal(page.node("status").textContent, status);
    assert.equal(page.node("log").textContent, log);
});

test("user stop keeps completed partial rows, ignores pending transport callback", async () => {
    const page = makePage(["a", "b", "c"]);
    const job = page.start();
    await tick();
    page.respond(0, ok);
    await tick();
    page.stop();
    await job;
    assert.equal(page.downloads.length, 1);
    assert.deepEqual(page.downloads[0].rows, ["a"]);
    assert.equal(page.downloads[0].suffix, "partial");
    page.respond(1, undefined);
    page.respond(2, ok);
    await tick();
    assert.equal(page.sends.length, 3);
    assert.equal(page.node("status").textContent, "Stopped.");
});

test("preference replacement while a JSON retry waits prevents another send", async () => {
    const page = makePage(["x"]);
    const job = page.start();
    await tick();
    page.respond(0, {response: "invalid"});
    await tick();
    assert.equal(page.delays.length, 1);
    page.retention.version = 2;
    page.delays[0].resolve();
    await job;
    assert.equal(page.sends.length, 1);
    assert.equal(page.downloads.length, 0);
    assert.match(page.node("status").textContent, /preferences changed/i);
});

test("same-version JSON retry and normal concurrency keep all rows in input order", async () => {
    const page = makePage(["a", "b"]);
    const job = page.start();
    await tick();
    page.respond(0, {response: "invalid"});
    page.respond(1, ok);
    await tick();
    assert.equal(page.delays.length, 1);
    page.delays[0].resolve();
    await tick();
    assert.deepEqual(page.sends.map(x => x.prompt), ["a", "b", "a"]);
    page.respond(2, ok);
    await job;
    assert.deepEqual(page.downloads[0].rows, ["a", "b"]);
});

test("synchronous initial send failure clears its timer and returns fallback row", async () => {
    const page = makePage(["x"]);
    page.throwOnNextSend();
    const job = page.start();
    await tick();
    assert.equal(page.timers.size, 0);
    await job;
    assert.deepEqual(page.downloads[0].rows, ["x"]);
});

test("synchronous wrapper send failure clears its timer and returns fallback row", async () => {
    const page = makePage(["x"]);
    const job = page.start();
    await tick();
    page.throwOnNextSend();
    assert.doesNotThrow(() => page.respond(0, undefined));
    await job;
    assert.equal(page.timers.size, 0);
    assert.deepEqual(page.downloads[0].rows, ["x"]);
});

test("preference replacement during asynchronous history load discards the run", async () => {
    const page = makePage(["old"]);
    const resume = page.pauseLoad();
    const job = page.start();
    await tick();
    page.retention.version = 2;
    resume();
    await job;
    assert.equal(page.sends.length, 0);
    assert.equal(page.downloads.length, 0);
    assert.match(page.node("status").textContent, /preferences changed/i);
    assert.equal(page.node("start-button").disabled, false);
});
