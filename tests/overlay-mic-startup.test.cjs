const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const code = readFileSync(join(__dirname, '../shared/overlay-mic.js'), 'utf8');

function deferred() {
	let resolve, reject;
	const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
	return { promise, resolve, reject };
}

function clock() {
	let now = 0, next = 0;
	const timers = new Map();
	return {
		setTimeout(fn, ms) { const id = ++next; timers.set(id, {fn, at: now + ms}); return id; },
		clearTimeout(id) { timers.delete(id); },
		get size() { return timers.size; },
		tick(ms) {
			const end = now + ms;
			while (timers.size) {
				const [id, timer] = [...timers].sort((a,b) => a[1].at - b[1].at)[0];
				if (timer.at > end) break;
				now = timer.at;
				timers.delete(id);
				timer.fn();
			}
			now = end;
		}
	};
}

class Element {
	constructor() { this.style = {}; this.children = []; this.options = []; this.blurs = 0; this.removed = false; }
	appendChild(node) { this.children.push(node); }
	setAttribute() {}
	blur() { this.blurs++; }
	remove() { this.removed = true; }
}

function fixture(source = 'mic') {
	const timer = clock(), attempts = [], host = new Element();
	class AudioContext {
		constructor() { this.resumeResult = deferred(); this.closes = 0; this.sampleRate = 48000; }
		resume() { return this.resumeResult.promise; }
		close() { this.closes++; return Promise.resolve(); }
		createAnalyser() { return {frequencyBinCount: 8}; }
		createMediaStreamSource() { return {connect() {}}; }
	}
	const closedTracks = () => ({stops: 0, readyState: 'live', stop() { this.stops++; this.readyState = 'ended'; }});
	const window = {AudioContext: class extends AudioContext {
		constructor() { super(); attempts.push({context: this}); }
	}};
	const capture = kind => {
		const attempt = attempts.at(-1);
		const audio = closedTracks(), video = kind === 'share' ? closedTracks() : null;
		Object.assign(attempt, {
			media: deferred(), audio, video,
			stream: { getAudioTracks: () => [audio], getVideoTracks: () => video ? [video] : [],
				getTracks: () => video ? [audio, video] : [audio] }
		});
		return attempt.media.promise;
	};
	runInNewContext(code, {
		document: {currentScript: null, createElement: () => new Element()},
		location: {search: '', pathname: '/test'}, URLSearchParams, window,
		navigator: {mediaDevices: {getUserMedia: () => capture('mic'), getDisplayMedia: () => capture('share')}},
		localStorage: {getItem: () => ''}, setTimeout: timer.setTimeout, clearTimeout: timer.clearTimeout,
		requestAnimationFrame: () => 1, cancelAnimationFrame() {},
	});
	const state = window.SSNMic.start({ssninput: source}, () => {}, host);
	return {state, timer, attempts, panel: host.children[0], button: host.children[0].children[0]};
}

async function settle() { for (let i = 0; i < 16; i++) await Promise.resolve(); }
function click(f) { f.button.onclick(); return f.attempts.at(-1); }
async function grant(attempt) { attempt.media.resolve(attempt.stream); await settle(); }
function clean(attempt) { assert.equal(attempt.audio.stops, 1); assert.equal(attempt.context.closes, 1); }

test('granted but suspended audio stops after six seconds and the inline action keeps focus', async () => {
	const f = fixture(), a = click(f);
	await grant(a);
	f.timer.tick(5999); await settle();
	assert.equal(f.button.textContent, 'Cancel');
	assert.equal(a.audio.stops, 0);
	f.timer.tick(1); await settle();
	assert.equal(f.button.textContent, 'Audio did not start. Retry');
	assert.equal(f.button.blurs, 0);
	assert.equal(f.state.live, false);
	clean(a);
	assert.equal(f.timer.size, 0);
});

test('the permission picker is not timed out; a late grant gets its own audio deadline', async () => {
	const f = fixture(), a = click(f);
	f.timer.tick(20000); await settle();
	assert.equal(f.timer.size, 0);
	assert.equal(f.button.textContent, 'Cancel');
	assert.equal(a.context.closes, 0);
	await grant(a);
	f.timer.tick(6000); await settle();
	clean(a);
	assert.equal(f.button.textContent, 'Audio did not start. Retry');
});

test('slow but valid resume still reaches Stop test and leaves no deadline', async () => {
	const f = fixture(), a = click(f);
	await grant(a);
	f.timer.tick(5900);
	a.context.resumeResult.resolve(); await settle();
	assert.equal(f.button.textContent, 'Stop test');
	assert.equal(f.state.live, true);
	assert.equal(f.timer.size, 0);
	f.timer.tick(20000); await settle();
	assert.equal(a.audio.stops, 0);
	click(f);
	clean(a);
});

test('a rejected resume keeps the existing error and releases the granted track', async () => {
	const f = fixture(), a = click(f);
	a.context.resumeResult.reject(Error('unsupported')); await settle();
	await grant(a);
	assert.equal(f.button.textContent, 'Audio blocked. Retry');
	clean(a);
	assert.equal(f.timer.size, 0);
});

test('cancel granted audio, retry, then ignore the stale first resume', async () => {
	const f = fixture(), a = click(f);
	await grant(a);
	click(f); await settle();
	clean(a);
	assert.equal(f.timer.size, 0);
	const b = click(f);
	await grant(b);
	b.context.resumeResult.resolve(); await settle();
	a.context.resumeResult.resolve(); await settle();
	f.timer.tick(20000); await settle();
	assert.equal(f.state.live, true);
	assert.equal(f.button.textContent, 'Stop test');
	assert.equal(b.audio.stops, 0);
	clean(a);
});

test('cancel before permission, then release a late track without touching the retry', async () => {
	const f = fixture(), a = click(f);
	click(f); await settle();
	const b = click(f);
	await grant(a);
	await grant(b);
	b.context.resumeResult.resolve(); await settle();
	assert.equal(f.state.live, true);
	assert.equal(b.audio.stops, 0);
	clean(a);
});

test('dispose during startup releases the track and removes the deadline', async () => {
	const f = fixture(), a = click(f);
	await grant(a);
	f.state.dispose(); await settle();
	assert.equal(f.panel.removed, true);
	assert.equal(f.timer.size, 0);
	f.timer.tick(20000); await settle();
	clean(a);
});

test('screen audio drops its unused video track and times out only the stalled audio', async () => {
	const f = fixture('share'), a = click(f);
	await grant(a);
	assert.equal(a.video.stops, 1);
	assert.equal(a.audio.stops, 0);
	f.timer.tick(6000); await settle();
	clean(a);
	assert.equal(f.button.textContent, 'Audio did not start. Retry');
});
