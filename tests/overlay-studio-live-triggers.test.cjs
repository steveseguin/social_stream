'use strict';

// Run: node tests/overlay-studio-live-triggers.test.cjs
// A Studio alert opened with a session plays for its own kind of event and no other, does not let a wave of events
// pile up for minutes, and still animates on a PC whose desktop asks for less motion.
const assert = require('assert');
const { chromium } = require('playwright');
const { startServer, makeContext } = require('./tipjar-count-goals.test.cjs');

let nextId = 1;
const event = (name, extra) => Object.assign({ id: 'live-' + nextId++, type: 'twitch', chatname: name, chatmessage: 'hello there' }, extra);
const EVENTS = {
	chat: name => event(name),
	follow: name => event(name, { event: 'new_follower' }),
	subscription: name => event(name, { event: 'new_subscriber' }),
	giftsub: name => event(name, { event: 'subscription_gift', meta: { count: 5 } }),
	raid: name => event(name, { event: 'raid', meta: { viewers: 12 } }),
	hype: name => event(name, { event: 'hype_train', meta: { id: 'train-' + name, level: 2, phase: 'progress' } }),
	firstchat: name => event(name, { firsttime: true }),
	like: name => event(name, { type: 'tiktok', event: 'liked', chatmessage: 'liked the stream' }),
	share: name => event(name, { type: 'tiktok', event: 'shared', chatmessage: 'shared the stream' }),
	donation: name => event(name, { type: 'youtube', hasDonation: '$5.00' }),
	bits: name => event(name, { event: 'cheer', hasDonation: '100 bits' })
};
// The Studio link for each kind of event, as the gallery hands it out (plus a session).
const LINKS = {
	follow: 't=followburst',
	subscription: 't=subforge',
	giftsub: 't=giftdrop',
	raid: 't=raid',
	hype: 't=shoutout&playon=hype',
	firstchat: 't=shoutout&playon=firstchat',
	like: 't=stickerpop&playon=like',
	share: 't=stickerpop&playon=share',
	donation: 't=tomatosplat',
	bits: 't=cheergems'
};

async function openLive(context, baseUrl, query) {
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', error => errors.push(String(error && error.stack || error)));
	await page.goto(baseUrl + '/overlays/view.html?' + query + '&session=live-test', { waitUntil: 'load', timeout: 20000 });
	await page.waitForFunction(() => !!window.__multiAlertsOverlay, null, { timeout: 15000 });
	return { page, errors };
}
const sendAll = (page, list) => page.evaluate(l => l.forEach(p => window.__multiAlertsOverlay.sendPayload(p)), list);
// Who the alert box accepted, in order: the play in progress and the ones waiting behind it.
const accepted = page => page.evaluate(() => {
	const names = [];
	screenEffects.frames.forEach(entry => {
		if (entry.current) { names.push(entry.current.values.name); }
		entry.queue.forEach(play => names.push(play.values.name));
	});
	return names;
});
const ready = page => page.waitForFunction(() => {
	let ok = false;
	screenEffects.frames.forEach(entry => { ok = entry.ready; });
	return ok;
}, null, { timeout: 20000 });

async function testEachTrigger(context, baseUrl) {
	const kinds = Object.keys(EVENTS);
	for (const trigger of Object.keys(LINKS)) {
		const { page, errors } = await openLive(context, baseUrl, LINKS[trigger]);
		assert.strictEqual(new URL(page.url()).searchParams.get('studiotrigger'), trigger, trigger + ': the link opens the alert box for its event');
		// One of every kind of event, each named after its kind.
		await sendAll(page, kinds.map(kind => EVENTS[kind](kind)));
		// A donation link plays for anything worth money, cheers included; a cheer link plays for cheers alone.
		const own = trigger === 'donation' ? ['donation', 'bits'] : [trigger];
		assert.deepStrictEqual(await accepted(page), own, trigger + ': only its own event plays');
		// The same event arriving a second time (two routes for one message) is not played twice.
		const twice = EVENTS[trigger]('again');
		await sendAll(page, [twice, twice]);
		assert.deepStrictEqual(await accepted(page), own.concat('again'), trigger + ': a repeated delivery plays once');
		assert.deepStrictEqual(errors, [], trigger);
		await page.close();
	}
}

// The sticker pop joins the session only once a "Play on" event is chosen, and likes use the feed that always has them.
async function testStickerPop(context, baseUrl) {
	const manual = await context.newPage();
	await manual.goto(baseUrl + '/overlays/view.html?t=stickerpop&session=live-test', { waitUntil: 'load' });
	assert(new URL(manual.url()).pathname.endsWith('/overlays/view.html'), 'a link with no event chosen stays a plain overlay');
	await manual.close();
	for (const [trigger, label] of [['like', 'reactions'], ['share', 'alerts'], ['firstchat', 'dock'], ['follow', 'alerts']]) {
		const { page, errors } = await openLive(context, baseUrl, 't=stickerpop&playon=' + trigger);
		assert.strictEqual(new URL(page.url()).searchParams.get('studiotrigger'), trigger);
		const joined = await page.evaluate(() => Array.from(document.querySelectorAll('iframe')).map(f => new URL(f.src)).filter(u => u.searchParams.has('label')).map(u => u.searchParams.get('label')));
		assert.deepStrictEqual(joined, [label], trigger + ' listens on the ' + label + ' feed');
		assert.deepStrictEqual(errors, []);
		await page.close();
	}
	// A like with no name on it (a channel total) is not somebody to thank.
	const likes = await openLive(context, baseUrl, LINKS.like);
	await sendAll(likes.page, [EVENTS.like('Someone'), event('', { type: 'tiktok', event: 'liked' }), EVENTS.like('Real Fan')]);
	assert.deepStrictEqual(await accepted(likes.page), ['Real Fan']);
	await likes.page.close();
}

// With &server there is no peer connection: single likes arrive on the relay's control channel, addressed to the
// reactions overlay. The sticker pop listens there too, takes each like once, and ignores packets for other pages.
async function testLikeOverRelay(context, baseUrl) {
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', error => errors.push(String(error && error.stack || error)));
	const control = [];
	await page.routeWebSocket(/.*/, ws => {
		ws.onMessage(raw => {
			let packet = null;
			try { packet = JSON.parse(raw); } catch (e) { return; }
			if (packet && packet.join && packet.in === 7) { control.push(ws); }
		});
	});
	await page.goto(baseUrl + '/overlays/view.html?' + LINKS.like + '&session=live-test&server', { waitUntil: 'load', timeout: 20000 });
	await page.waitForFunction(() => !!window.__multiAlertsOverlay, null, { timeout: 15000 });
	for (let i = 0; i < 50 && control.length < 2; i++) { await page.waitForTimeout(100); }
	assert(control.length > 0, 'the page joined the control channel');
	const packet = (name, target, id) => JSON.stringify(Object.assign(EVENTS.like(name), { ssnControl: { target: target, id: id, reply: 1 } }));
	control.forEach(ws => {
		ws.send(packet('Relay Fan', 'reactions', 'relay-like-1'));
		ws.send(packet('Relay Fan', 'reactions', 'relay-like-1'));
		ws.send(packet('Wrong Door', 'alerts', 'relay-like-2'));
	});
	await page.waitForFunction(() => {
		let plays = 0;
		screenEffects.frames.forEach(entry => { plays += (entry.current ? 1 : 0) + entry.queue.length; });
		return plays > 0;
	}, null, { timeout: 10000 });
	await page.waitForTimeout(300);
	assert.deepStrictEqual(await accepted(page), ['Relay Fan']);
	assert.deepStrictEqual(errors, []);
	await page.close();
}

async function testBacklog(context, baseUrl) {
	const names = (prefix, count) => Array.from({ length: count }, (unused, i) => prefix + i);
	// A wave of follows: the one on screen finishes, then only the newest few are shown.
	const follows = await openLive(context, baseUrl, LINKS.follow);
	await ready(follows.page);
	await sendAll(follows.page, names('Follower', 60).map(EVENTS.follow));
	let list = await accepted(follows.page);
	const seconds = await follows.page.evaluate(() => { let s = 0; screenEffects.frames.forEach(entry => { s = entry.seconds; }); return s; });
	assert(seconds > 0, 'the alert box knows how long the animation runs');
	assert.strictEqual(list[0], 'Follower0', 'the animation already playing is not cut short');
	assert(list.length >= 3 && (list.length - 1) * seconds <= 30 + seconds, 'about half a minute of follows waits, not ' + list.length + ' x ' + seconds + ' s');
	assert.strictEqual(list[list.length - 1], 'Follower59', 'and the newest names are the ones kept');
	assert.deepStrictEqual(list.slice(1), names('Follower', 60).slice(61 - list.length), 'in the order they arrived');
	assert.deepStrictEqual(follows.errors, []);
	await follows.page.close();

	// The same wave before the animation has loaded leaves the same short line.
	const early = await context.newPage();
	let release;
	const gate = new Promise(resolve => { release = resolve; });
	await early.route(/\/overlays\/view\.html\?.*hosted/, async route => { await gate; await route.continue(); });
	await early.goto(baseUrl + '/overlays/view.html?' + LINKS.follow + '&session=live-test', { waitUntil: 'domcontentloaded' });
	await early.waitForFunction(() => !!window.__multiAlertsOverlay, null, { timeout: 15000 });
	await sendAll(early, names('Early', 60).map(EVENTS.follow));
	list = await accepted(early);
	assert(list.length >= 2 && list.length <= 4 && list[list.length - 1] === 'Early59', 'a short line while loading: ' + list.length);
	release();
	await early.close();

	// Donors paid for their animation: they wait their turn, up to the alert box's own queue limit.
	const tips = await openLive(context, baseUrl, LINKS.donation);
	await ready(tips.page);
	await sendAll(tips.page, names('Donor', 15).map(EVENTS.donation));
	assert.deepStrictEqual(await accepted(tips.page), names('Donor', 15), 'every donation in a busy minute is played');
	await sendAll(tips.page, names('Late', 30).map(EVENTS.donation));
	list = await accepted(tips.page);
	assert.strictEqual(list.length, 21, 'the queue limit (20 waiting) still applies');
	assert.strictEqual(list[0], 'Donor0');
	assert.strictEqual(list[20], 'Late29');
	assert.deepStrictEqual(tips.errors, []);
	await tips.page.close();

	// A busier channel can raise that limit on the Studio link itself.
	const busy = await openLive(context, baseUrl, LINKS.donation + '&maxqueue=40');
	await ready(busy.page);
	await sendAll(busy.page, names('Crowd', 45).map(EVENTS.donation));
	list = await accepted(busy.page);
	assert.strictEqual(list.length, 41);
	assert.strictEqual(new URL(busy.page.url()).searchParams.get('studioeffect').indexOf('maxqueue'), -1);
	await busy.page.close();
}

// Two pictures of the animation's canvas a moment apart, taken once it has fully faded in.
async function twoFrames(frame) {
	const grab = () => frame.evaluate(() => {
		const canvases = Array.from(document.querySelectorAll('#sso-root canvas'));
		return canvases.map(c => c.toDataURL()).join('|');
	});
	const first = await grab();
	await frame.waitForTimeout(700);
	return [first, await grab()];
}
const blank = frame => frame.evaluate(() => {
	const c = document.createElement('canvas'), shown = document.querySelector('#sso-root canvas');
	c.width = shown.width; c.height = shown.height;
	return Array.from(document.querySelectorAll('#sso-root canvas')).map(() => c.toDataURL()).join('|');
});

async function testReducedMotion(browser, baseUrl) {
	const context = await makeContext(browser);
	await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
	const page = await context.newPage();
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const errors = [];
	page.on('pageerror', error => errors.push(String(error && error.stack || error)));
	// On stream: the donation animation the alert box plays.
	await page.goto(baseUrl + '/overlays/view.html?t=cookieheist&length=6&session=live-test', { waitUntil: 'load', timeout: 20000 });
	await page.waitForFunction(() => !!window.__multiAlertsOverlay, null, { timeout: 15000 });
	await ready(page);
	const live = page.frames().find(f => /overlays\/view\.html/.test(f.url()));
	assert(live, 'the animation is loaded in the alert box');
	assert.strictEqual(await live.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches), true, 'the desktop asks for less motion');
	assert.strictEqual(await live.evaluate(() => SSO.onStream()), true);
	await sendAll(page, [EVENTS.donation('Motion Donor')]);
	await page.waitForFunction(() => { let on = false; screenEffects.frames.forEach(entry => { on = !!entry.current; }); return on; });
	await live.waitForTimeout(1600);
	let shots = await twoFrames(live);
	assert.notStrictEqual(shots[0], await blank(live), 'the animation is on screen');
	assert.notStrictEqual(shots[0], shots[1], 'and it moves, whatever the desktop setting');

	// In the gallery or the editor the same setting belongs to the person looking, who gets one still pose.
	const card = await context.newPage();
	await card.emulateMedia({ reducedMotion: 'reduce' });
	await card.goto(baseUrl + '/overlays/view.html?t=cookieheist&length=6&preview=gallery', { waitUntil: 'load', timeout: 20000 });
	assert.strictEqual(await card.evaluate(() => SSO.onStream()), false);
	await card.waitForTimeout(1900);
	shots = await twoFrames(card.mainFrame());
	assert.notStrictEqual(shots[0], await blank(card.mainFrame()), 'the preview shows the animation');
	assert.strictEqual(shots[0], shots[1], 'held still for a visitor who asked for less motion');
	// A preview link pasted into OBS is still a stream source.
	const obs = await context.newPage();
	await obs.addInitScript(() => { window.obsstudio = { pluginVersion: 'test' }; });
	await obs.goto(baseUrl + '/overlays/view.html?t=cookieheist&preview=gallery', { waitUntil: 'load', timeout: 20000 });
	assert.strictEqual(await obs.evaluate(() => SSO.onStream()), true);
	assert.deepStrictEqual(errors, []);
	await context.close();
}

async function main() {
	const { server, baseUrl } = await startServer();
	const browser = await chromium.launch({ headless: true });
	const context = await makeContext(browser);
	await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
	try {
		await testEachTrigger(context, baseUrl);
		await testStickerPop(context, baseUrl);
		await testLikeOverRelay(context, baseUrl);
		await testBacklog(context, baseUrl);
		await testReducedMotion(browser, baseUrl);
	} finally {
		await context.close();
		await browser.close();
		await new Promise(resolve => server.close(resolve));
	}
	console.log('overlay studio live trigger tests passed');
}

main().catch(error => {
	console.error(error.stack || error);
	process.exit(1);
});
