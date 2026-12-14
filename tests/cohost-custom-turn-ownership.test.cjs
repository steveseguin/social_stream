const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "../cohost.html"), "utf8");
const start = html.indexOf("class OpenAICompatiblePublisher");
const end = html.indexOf("class ConfiguredLLMPublisher", start);
assert.ok(start >= 0 && end > start);
const publisherSource = html.slice(start, end) + "\nthis.Publisher = OpenAICompatiblePublisher;";

function gate() {
	let resolve;
	let reject;
	const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
	return { promise, resolve, reject };
}

async function flush() {
	await new Promise(resolve => setImmediate(resolve));
}

function harness({ library } = {}) {
	const events = [];
	const requests = [];
	const utterances = [];
	const speechSynthesis = {
		speak(utterance) {
			utterances.push(utterance);
			utterance.onstart();
		},
		cancel() { events.push("cancel browser speech"); }
	};
	const ctx = {
		AbortController,
		URL,
		setTimeout: () => 0,
		clearTimeout() {},
		CUSTOM_OPENAI_DEFAULT_ENDPOINT: "http://127.0.0.1",
		BROWSER_TTS_AVAILABLE: true,
		micMuted: false,
		cohostOutputVolume: 1,
		window: library ? { speechSynthesis, TTS: { speak() {}, clearQueue() {}, premiumSerial: 0 } } : { speechSynthesis },
		document: { getElementById: () => null },
		console: { warn: (...args) => events.push(["warn", ...args]) },
		SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
		sanitizeTextForSpeech: text => text,
		inferAvatarEmotionFromText: () => null,
		updateDiagnostics: value => events.push(value.lastEvent),
		updateVoiceTelemetry: value => events.push(value.outputState),
		resetVoiceTelemetry() {},
		getCohostVoiceInputMode: () => "text",
		getStoredCohostTtsProvider: () => "premium",
		getCohostTtsProviderLabel: () => "Test provider",
		applyCohostTtsProvider: name => events.push("provider " + name),
		runCohostTts: library,
		avatar: { setEmotion: name => events.push("avatar " + name) },
		fetch(url, options) {
			const wait = gate();
			requests.push({ url, options, reply(text) {
				wait.resolve({ ok: true, text: async () => JSON.stringify({ choices: [{ message: { content: text } }] }) });
			} });
			return wait.promise;
		}
	};
	vm.createContext(ctx);
	vm.runInContext(publisherSource, ctx);
	const publisher = new ctx.Publisher(null, "");
	publisher.connected = true;
	publisher.shouldUseBrowserTts = () => true;
	publisher.appendModelText = () => {};
	publisher.finalizeResponse = () => events.push("response finalized");
	publisher.buildHeaders = () => ({});
	publisher.buildSpeechChunks = text => text === "old" ? ["old 1", "old 2"] : [text];
	publisher.recognition = { stop: () => events.push("recognition paused") };
	publisher.restartRecognition = () => events.push("recognition resumed");
	return { publisher, events, requests, utterances };
}

test("replacement stops browser speech and rejects stale native events", async () => {
	const { publisher: p, events, requests, utterances } = harness();
	const a = p.sendPrompt("old");
	requests[0].reply("old");
	await flush();
	assert.deepEqual(utterances.map(x => x.text), ["old 1"]);
	const old = utterances[0];
	const b = p.sendPrompt("new");
	assert.equal(requests[0].options.signal.aborted, true);
	const start = events.length;
	old.onstart();
	old.onend();
	await flush();
	assert.deepEqual(utterances.map(x => x.text), ["old 1"]);
	assert.deepEqual(events.slice(start), []);
	await a;
	requests[1].reply("new");
	await flush();
	assert.deepEqual(utterances.map(x => x.text), ["old 1", "new"]);
	utterances[1].onend();
	await b;
	assert.equal(events.filter(x => x === "response finalized").length, 1);
	assert.equal(p.ttsActive, false);
});

test("late library failure does not reset, resume or fall back over the new owner", async () => {
	const loads = [];
	const { publisher: p, events, requests, utterances } = harness({ library(text, provider, owner) {
		const wait = gate();
		const call = { text, provider, wait, cancelled: false };
		loads.push(call);
		owner.cancelTtsPlayback = () => { call.cancelled = true; owner.cancelTtsPlayback = null; };
		return wait.promise;
	} });
	const a = p.sendPrompt("old");
	requests[0].reply("old");
	await flush();
	assert.equal(loads.length, 1);
	const b = p.sendPrompt("new");
	assert.equal(loads[0].cancelled, true);
	requests[1].reply("new");
	await flush();
	assert.equal(loads.length, 2);
	const start = events.length;
	loads[0].wait.reject(new Error("late old provider failure"));
	await a;
	assert.deepEqual(events.slice(start), []);
	assert.deepEqual(utterances, []);
	assert.equal(p.ttsActive, true);
	loads[1].wait.resolve(true);
	await b;
	assert.deepEqual(loads.map(x => [x.text, x.provider]), [["old", "premium"], ["new", "premium"]]);
});

test("late library false result does not start System fallback", async () => {
	const calls = [];
	const first = gate();
	const { publisher: p, requests } = harness({ library(text, provider, owner) {
		calls.push([text, provider]);
		if (text === "old" && provider === "premium") {
			owner.cancelTtsPlayback = () => { owner.cancelTtsPlayback = null; };
			return first.promise;
		}
		return Promise.resolve(true);
	} });
	const a = p.sendPrompt("old");
	requests[0].reply("old");
	await flush();
	const b = p.sendPrompt("new");
	first.resolve(false);
	await a;
	assert.deepEqual(calls, [["old", "premium"]]);
	requests[1].reply("new");
	await b;
	assert.deepEqual(calls, [["old", "premium"], ["new", "premium"]]);
});

test("superseded fetch cannot speak even when it resolves anyway", async () => {
	const { publisher: p, requests, utterances } = harness();
	const a = p.sendPrompt("old");
	const b = p.sendPrompt("new");
	assert.equal(requests[0].options.signal.aborted, true);
	requests[0].reply("old");
	await a;
	assert.equal(utterances.length, 0);
	requests[1].reply("new");
	await flush();
	assert.equal(utterances[0].text, "new");
	utterances[0].onend();
	await b;
});

test("one uninterrupted response plays both chunks; Stop prevents the next chunk", async () => {
	const { publisher: p, requests, utterances, events } = harness();
	const a = p.sendPrompt("old");
	requests[0].reply("old");
	await flush();
	utterances[0].onend();
	await flush();
	assert.deepEqual(utterances.map(x => x.text), ["old 1", "old 2"]);
	utterances[1].onend();
	await a;
	const b = p.sendPrompt("old again");
	requests[1].reply("old");
	await flush();
	p.stop();
	const stoppedAt = events.length;
	utterances[2].onstart();
	utterances[2].onend();
	await b;
	assert.deepEqual(utterances.map(x => x.text), ["old 1", "old 2", "old 1"]);
	assert.deepEqual(events.slice(stoppedAt), []);
});
