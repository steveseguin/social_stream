const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const file = process.env.SSN_CAPTION_QUEUE || path.join(__dirname, "../shared/captions/background.js");
const source = fs.readFileSync(file, "utf8");
const exportAt = "\twindow.ssnCaptions = {";
assert.ok(source.includes(exportAt));

function fixture({ gap = 1, limit = 200 } = {}) {
	const pending = new Map();
	const timers = new Map();
	const posts = [];
	const settings = { captionslanguages: "twitch:es", captionsgap: gap, captionsposting: true };
	let now = 10000, nextTimer = 1;
	let onSend = () => {};
	const window = {};
	vm.runInNewContext(source.replace(exportAt, [
		"\tpairReady = testPairReady;",
		"\ttranslated = testTranslated;",
		"\twindow.queueForTest = { queuePosts, postNext, stats: () => ({ skipped, failed }) };",
		exportAt
	].join("\n")), {
		window, Date: { now: () => now }, console, isExtensionOn: true,
		getSettingTextValue: (name) => settings[name],
		getSettingFlag: (name) => !!settings[name],
		getSettingField: (name, _kind, defaultValue) => settings[name] ?? defaultValue,
		getCachedCommaList: (s) => (s || "").split(","),
		CAPTION_DEFAULT_EXCLUDED_CHAT_TYPES: new Set(["excluded"]),
		PLATFORM_MESSAGE_LIMITS: { twitch: limit },
		testPairReady: (_from, to) => to !== settings.unready,
		testTranslated: (text, _from, to) => new Promise((resolve) => pending.set(text + ":" + to, resolve)),
		sendMessageToTabs: (outgoing) => {
			posts.push([outgoing.response, Array.from(outgoing.captionIds), outgoing.tid && Array.from(outgoing.tid)]);
			onSend(outgoing);
		},
		setTimeout: (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, at: now + ms }); return id; },
		clearTimeout: (id) => timers.delete(id),
		setInterval: () => 0 // Don't open a relay connection.
	}, { filename: file });
	const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
	return {
		settings, posts, flush,
		add(text, id, from = "en") { window.queueForTest.queuePosts(text, ["twitch"], id, from, new Map()); },
		setTag(tag) { settings.captionslanguages = tag ? "twitch:" + tag : ""; },
		resolve(text, tag, words) {
			const key = text + ":" + tag;
			assert.ok(pending.has(key), "mock translation not requested: " + key);
			pending.get(key)(words);
			pending.delete(key);
		},
		sendHook(fn) { onSend = fn; },
		stats() { const { skipped, failed } = window.queueForTest.stats(); return { skipped, failed }; },
		async advance(ms) {
			const end = now + ms;
			for (;;) {
				const next = [...timers.entries()].filter(([, t]) => t.at <= end)
					.sort((a, b) => a[1].at - b[1].at)[0];
				if (!next) break;
				now = next[1].at;
				timers.delete(next[0]);
				next[1].fn();
				await flush();
			}
			now = end;
			await flush();
		}
	};
}
const msg = (text, ids, tabs) => [text, ids, tabs];

test("switch to French with the new promise completing before the old one", async () => {
	const f = fixture();
	f.add("one", 1);
	f.setTag("fr");
	f.add("two", 2);
	f.resolve("two", "fr", "deux");
	await f.flush();
	f.resolve("one", "es", "uno");
	await f.flush();
	assert.deepEqual(f.posts, [msg("deux", [2])]);
	assert.deepEqual(f.stats(), { skipped: 1, failed: 0 });
});

test("remove a tag with no spacing and a late translation", async () => {
	const f = fixture({ gap: 0 });
	f.add("one", 1);
	f.setTag("");
	f.add("two", 2);
	f.resolve("one", "es", "uno");
	await f.flush();
	assert.deepEqual(f.posts, [msg("two", [2])]);
});

test("adding a tag discards a previously queued as-spoken caption", async () => {
	const f = fixture();
	f.setTag("");
	f.add("first", 1);
	await f.flush();
	f.add("old", 2);
	f.setTag("es");
	f.add("new", 3, "es");
	await f.advance(1000);
	assert.deepEqual(f.posts, [msg("first", [1]), msg("new", [3])]);
});

test("timer rechecks an already translated queued caption even without fresh input", async () => {
	const f = fixture();
	f.add("uno", 1, "es");
	await f.flush();
	f.add("two", 2);
	f.resolve("two", "es", "dos");
	await f.flush();
	f.setTag("fr");
	await f.advance(1000);
	assert.deepEqual(f.posts, [msg("uno", [1])]);
	assert.deepEqual(f.stats(), { skipped: 1, failed: 0 });
});

test("same normalized tag coalesces captions when the speaking language changes", async () => {
	const f = fixture();
	f.add("one", 1);
	f.setTag("ES-MX");
	f.add("dos", 2, "es");
	f.resolve("one", "es", "uno");
	await f.flush();
	assert.deepEqual(f.posts, [msg("uno dos", [1, 2])]);
	assert.deepEqual(f.stats(), { skipped: 0, failed: 0 });
});

test("late obsolete failure is skipped once, current failure is still counted", async () => {
	const f = fixture();
	f.add("one", 1);
	f.setTag("fr");
	f.add("two", 2);
	f.resolve("one", "es", null);
	f.resolve("two", "fr", null);
	await f.flush();
	assert.deepEqual(f.posts, []);
	assert.deepEqual(f.stats(), { skipped: 1, failed: 1 });
});

test("Dock-only and unchecked destinations do not send queued captions", async () => {
	for (const [key, value] of [["captionsdockonly", true], ["captionstargets", "youtube"]]) {
		const f = fixture();
		f.add("one", 1);
		f.settings[key] = value;
		f.resolve("one", "es", "uno");
		await f.flush();
		assert.deepEqual(f.posts, []);
	}
});

test("preserve a started length split but do not join it to the next tag", async () => {
	const f = fixture({ limit: 8 });
	f.add("abcdefgh ij", 1, "es");
	await f.flush();
	f.setTag("fr");
	f.add("oui", 2, "fr");
	await f.advance(2000);
	assert.deepEqual(f.posts, [msg("abcdefgh", [1]), msg("ij", [1]), msg("oui", [2])]);
	assert.deepEqual(f.stats(), { skipped: 0, failed: 0 });
});

test("keep the previous spacing within one language across a split", async () => {
	const f = fixture({ limit: 8 });
	f.add("abcdefgh ij", 1, "es");
	await f.flush();
	f.add("si", 2, "es");
	await f.advance(1000);
	assert.deepEqual(f.posts, [msg("abcdefgh", [1]), msg("ij si", [1, 2])]);
});

test("finish a partially delivered post only for busy tabs, without merging new language", async () => {
	const f = fixture();
	f.sendHook((outgoing) => {
		if (!outgoing.tid) outgoing.captionOutcomes.push({ tab: 9, outcome: "sent" }, { tab: 12, outcome: "busy" });
		else outgoing.captionOutcomes.push({ tab: 12, outcome: "sent" });
	});
	f.add("uno", 1, "es");
	await f.flush();
	f.sendHook((outgoing) => {
		if (outgoing.tid) outgoing.captionOutcomes.push({ tab: 12, outcome: "sent" });
	});
	f.setTag("fr");
	f.add("deux", 2, "fr");
	await f.advance(1500);
	assert.deepEqual(f.posts, [msg("uno", [1]), msg("uno", [1], [12]), msg("deux", [2])]);
});

test("discard stale queued work before applying the length cap", async () => {
	const f = fixture({ limit: 5000 });
	const obsolete = "x".repeat(3000);
	f.add("initial", 1, "es");
	await f.flush();
	f.add(obsolete, 2, "es");
	f.setTag("fr");
	f.add("deux", 3, "fr");
	f.add("trois", 4, "fr");
	await f.advance(1000);
	assert.deepEqual(f.posts, [msg("initial", [1]), msg("deux trois", [3, 4])]);
	assert.deepEqual(f.stats(), { skipped: 1, failed: 0 });
});

test("reverting a tag does not resurrect a caption already discarded", async () => {
	const f = fixture();
	f.add("one", 1);
	f.setTag("fr");
	f.add("two", 2);
	f.setTag("es");
	f.add("tres", 3, "es");
	f.resolve("one", "es", "uno");
	f.resolve("two", "fr", "deux");
	await f.flush();
	assert.deepEqual(f.posts, [msg("tres", [3])]);
	assert.deepEqual(f.stats(), { skipped: 2, failed: 0 });
});

test("zero-spacing length continuation keeps its shorter continuation timer", async () => {
	const f = fixture({ gap: 0, limit: 8 });
	f.add("abcdefgh ij", 1, "es");
	await f.flush();
	f.setTag("fr");
	f.add("oui", 2, "fr");
	await f.advance(1499);
	assert.deepEqual(f.posts, [msg("abcdefgh", [1])]);
	await f.advance(1);
	assert.deepEqual(f.posts, [msg("abcdefgh", [1]), msg("ij", [1]), msg("oui", [2])]);
});

test("an unready new target never falls back to spoken words or the old translation", async () => {
	const f = fixture();
	f.add("one", 1);
	f.setTag("fr");
	f.settings.unready = "fr";
	f.add("two", 2);
	f.resolve("one", "es", "uno");
	await f.flush();
	assert.deepEqual(f.posts, []);
	assert.deepEqual(f.stats(), { skipped: 1, failed: 0 });
});
