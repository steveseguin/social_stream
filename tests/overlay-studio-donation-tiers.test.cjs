'use strict';

// Run: node tests/overlay-studio-donation-tiers.test.cjs
// A Studio donation animation opened with a session plays for donations of "at least" an amount, optionally "but less
// than" a limit, so each tier can have its own animation. The editor offers the session this tab already knows.
const assert = require('assert');
const { chromium } = require('playwright');
const { startServer, makeContext } = require('./tipjar-count-goals.test.cjs');

const SESSION_KEY = 'ssn-gallery-session';
let nextId = 1;
const tip = (name, amount, type) => ({ id: 'tier-' + nextId++, type: type || 'youtube', chatname: name, chatmessage: 'thank you', hasDonation: amount });

async function openPage(context, url) {
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', error => errors.push(String(error && error.stack || error)));
	await page.goto(url, { waitUntil: 'load', timeout: 20000 });
	return { page, errors };
}

// Who the alert box accepted, in order: the play in progress and the ones waiting behind it.
const accepted = page => page.evaluate(() => {
	const names = [];
	screenEffects.frames.forEach(entry => {
		if (entry.current) { names.push(entry.current.values.name); }
		entry.queue.forEach(play => names.push(play.values.name));
	});
	return names;
});

async function openLiveAlert(context, baseUrl, query) {
	// The real route: the Studio link itself, which hands the session and amounts to the alert box.
	const { page, errors } = await openPage(context, baseUrl + '/overlays/view.html?t=tomatosplat&session=tier-test&' + query);
	await page.waitForFunction(() => !!window.__multiAlertsOverlay, null, { timeout: 15000 });
	return { page, errors };
}

async function testTiers(context, baseUrl) {
	const low = await openLiveAlert(context, baseUrl, 'mindonation=1&maxdonation=2');
	const url = new URL(low.page.url());
	assert(/\/multi-alerts\.html$/.test(url.pathname), 'the Studio link with a session opens the alert box');
	assert.strictEqual(url.searchParams.get('mindonation'), '1');
	assert.strictEqual(url.searchParams.get('maxdonation'), '2', 'the limit travels with the amount');
	assert(!/maxdonation|mindonation|session/.test(url.searchParams.get('studioeffect')), 'and stays out of the animation link');

	const high = await openLiveAlert(context, baseUrl, 'mindonation=2');
	const exact = await openLiveAlert(context, baseUrl, 'donationmatch=exact&mindonation=1&maxdonation=2');
	const upside = await openLiveAlert(context, baseUrl, 'mindonation=5&maxdonation=2');
	// One euro eighty is a little over two dollars at the rate the alert box uses.
	const tips = [['Half', '$0.50'], ['One', '$1.00'], ['OneFifty', '$1.50'], ['OneNinetyNine', '$1.99'], ['Two', '$2.00'], ['Euro', String.fromCharCode(8364) + '1.80'], ['Five', '$5.00']];
	for (const target of [low, high, exact, upside]) {
		await target.page.evaluate(list => list.forEach(p => window.__multiAlertsOverlay.sendPayload(p)), tips.map(t => tip(t[0], t[1])));
	}
	assert.deepStrictEqual(await accepted(low.page), ['One', 'OneFifty', 'OneNinetyNine'], 'at least 1 but less than 2');
	assert.deepStrictEqual(await accepted(high.page), ['Two', 'Euro', 'Five'], 'at least 2 picks up exactly where the lower tier stops');
	assert.deepStrictEqual(await accepted(exact.page), ['One'], 'an exact amount ignores a limit left over in the link');
	assert.deepStrictEqual(await accepted(upside.page), [], 'a limit below the amount matches nothing');
	for (const target of [low, high, exact, upside]) {
		assert.deepStrictEqual(target.errors, []);
		await target.page.close();
	}

	// A link without the limit behaves as it did before the limit existed.
	const plain = await openLiveAlert(context, baseUrl, 'mindonation=1');
	await plain.page.evaluate(list => list.forEach(p => window.__multiAlertsOverlay.sendPayload(p)), tips.map(t => tip(t[0], t[1])));
	assert.deepStrictEqual(await accepted(plain.page), ['One', 'OneFifty', 'OneNinetyNine', 'Two', 'Euro', 'Five']);
	await plain.page.close();
}

const shown = (page, key) => page.evaluate(k => {
	const row = document.querySelector('#form [data-key="' + k + '"]');
	return !!row && row.style.display !== 'none' && !row.closest('fieldset').hidden;
}, key);
const link = page => page.evaluate(() => new URL(document.getElementById('url').value).searchParams.toString());
const hint = page => page.evaluate(() => document.getElementById('hint').textContent);
const offer = page => page.evaluate(() => {
	const button = Array.from(document.querySelectorAll('#form button')).find(b => b.textContent === 'Use my session ID');
	return button ? (button.style.display === 'none' ? 'hidden' : 'shown') : 'none';
});
const stored = page => page.evaluate(key => sessionStorage.getItem(key), SESSION_KEY);

async function testEditorAmounts(context, baseUrl) {
	const { page, errors } = await openPage(context, baseUrl + '/overlays/editor.html?t=tomatosplat');
	assert.strictEqual(await shown(page, 'maxdonation'), false, 'no amounts until there is a session');
	assert.strictEqual(await offer(page), 'hidden', 'nothing to offer when no session is known');
	await page.fill('#f-session', 'typed-session');
	assert.strictEqual(await shown(page, 'mindonation'), true);
	assert.strictEqual(await shown(page, 'maxdonation'), true);
	await page.fill('#f-mindonation', '1');
	await page.fill('#f-maxdonation', '2');
	let params = new URLSearchParams(await link(page));
	assert.strictEqual(params.get('mindonation'), '1');
	assert.strictEqual(params.get('maxdonation'), '2');
	assert(!/no donation/.test(await hint(page)), 'a sound range gets no warning');
	await page.fill('#f-maxdonation', '1');
	assert(/Raise the limit/.test(await hint(page)), 'a limit that is not above the amount is called out');
	await page.fill('#f-maxdonation', '2');
	await page.selectOption('#f-donationmatch', 'exact');
	assert.strictEqual(await shown(page, 'maxdonation'), false, 'an exact amount has no upper limit');
	assert(!/no donation/.test(await hint(page)));
	await page.fill('#f-mindonation', '0');
	assert(/Enter an amount/.test(await hint(page)), 'exactly 0 is called out');
	await page.selectOption('#f-donationmatch', 'minimum');
	await page.fill('#f-mindonation', '1');
	assert.strictEqual(await shown(page, 'maxdonation'), true);
	assert.strictEqual(new URLSearchParams(await link(page)).get('maxdonation'), '2', 'the limit survives a trip through Exactly');

	// Another animation picked in the editor keeps the session and the tier.
	await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.selectOption('#tpl', 'dragon')]);
	params = new URLSearchParams(await link(page));
	assert.strictEqual(params.get('t'), 'dragon');
	assert.strictEqual(params.get('session'), 'typed-session');
	assert.strictEqual(params.get('mindonation'), '1');
	assert.strictEqual(params.get('maxdonation'), '2');

	// Clearing the session takes the amounts out of the form; the manual link is a plain overlay again.
	await page.fill('#f-session', '');
	assert.strictEqual(await shown(page, 'maxdonation'), false);
	assert.deepStrictEqual(errors, []);
	await page.close();
}

async function testEditorSession(context, baseUrl) {
	// Typed in one editor, offered in the next one opened in the same tab.
	const { page, errors } = await openPage(context, baseUrl + '/overlays/editor.html?t=tomatosplat');
	await page.fill('#f-session', 'typed-session');
	assert.strictEqual(await stored(page), null, 'nothing is kept while it is still being typed');
	await page.fill('#f-password', 'typed-pass');
	await page.dispatchEvent('#f-password', 'change');
	assert.strictEqual(await stored(page), 'session=typed-session&password=typed-pass');
	await page.goto(baseUrl + '/overlays/editor.html?t=dragon', { waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), '', 'a known session is never filled in unasked');
	assert.strictEqual(new URLSearchParams(await link(page)).has('session'), false);
	assert.strictEqual(await offer(page), 'shown');
	await page.fill('#f-session', 'typed-session');
	assert.strictEqual(await offer(page), 'hidden', 'no offer once the box already holds it');
	// An emptied box keeps the offer, and leaving it empty does not forget the session.
	await page.fill('#f-session', '');
	assert.strictEqual(await offer(page), 'shown');
	await page.dispatchEvent('#f-session', 'change');
	assert.strictEqual(await stored(page), 'session=typed-session&password=typed-pass');
	await page.click('#form button:has-text("Use my session ID")');
	assert.strictEqual(await page.inputValue('#f-session'), 'typed-session');
	assert.strictEqual(await page.inputValue('#f-password'), 'typed-pass', 'the password comes with its session');
	assert.strictEqual(await offer(page), 'hidden');
	let params = new URLSearchParams(await link(page));
	assert.strictEqual(params.get('session'), 'typed-session');
	assert.strictEqual(params.get('password'), 'typed-pass');
	assert.strictEqual(await shown(page, 'mindonation'), true, 'the form reacts as if it had been typed');

	// The popup's hand-over has no password: a password left in the box must not ride along.
	await page.evaluate(key => sessionStorage.setItem(key, 'session=popup-session'), SESSION_KEY);
	await page.goto(baseUrl + '/overlays/editor.html?t=followburst&session=old&password=old-pass', { waitUntil: 'load' });
	assert.strictEqual(await offer(page), 'shown');
	await page.click('#form button:has-text("Use my session ID")');
	assert.strictEqual(await page.inputValue('#f-session'), 'popup-session');
	assert.strictEqual(await page.inputValue('#f-password'), '');
	assert.strictEqual(new URLSearchParams(await link(page)).has('password'), false);

	// A chat game's session box gets the same offer.
	const chat = await page.evaluate(() => SSO.list().filter(d => d.fields.some(f => f.key === 'session' && f.group === 'Chat') && d.fields.some(f => f.key === 'password')).map(d => d.id)[0]);
	assert(chat, 'there is a chat template to check');
	await page.goto(baseUrl + '/overlays/editor.html?t=' + chat, { waitUntil: 'load' });
	assert.strictEqual(await offer(page), 'shown');

	// "session" also names a saved draw list. That box is not an SSN session and gets no offer.
	const draws = await page.evaluate(() => SSO.list().filter(d => d.fields.some(f => f.key === 'session') && !d.fields.some(f => f.key === 'password')).map(d => d.id));
	assert(draws.length > 0, 'there is a draw template to check');
	for (const id of draws) {
		await page.goto(baseUrl + '/overlays/editor.html?t=' + id, { waitUntil: 'load' });
		assert.strictEqual(await offer(page), 'none', id + ' has a list name, not an SSN session');
	}
	assert.deepStrictEqual(errors, []);
	await page.close();

	// A session that arrives in an editor link (it may be someone else's) is not remembered as "mine".
	const shared = await openPage(context, baseUrl + '/overlays/editor.html?t=tomatosplat&session=from-a-shared-link');
	assert.strictEqual(await shared.page.inputValue('#f-session'), 'from-a-shared-link');
	assert.strictEqual(await stored(shared.page), null);
	assert.strictEqual(await offer(shared.page), 'hidden');
	await shared.page.close();

	// On a phone the offer stays inside the form.
	const phone = await context.newPage();
	await phone.setViewportSize({ width: 375, height: 667 });
	await phone.addInitScript(key => { try { sessionStorage.setItem(key, 'session=popup-session'); } catch (e) {} }, SESSION_KEY);
	await phone.goto(baseUrl + '/overlays/editor.html?t=tomatosplat', { waitUntil: 'load' });
	const box = await phone.locator('#form button:has-text("Use my session ID")').boundingBox();
	assert(box && box.x >= 0 && box.x + box.width <= 375, 'the offer fits a 375 px screen');
	await phone.close();
}

async function testSceneDefaultLabel(context, baseUrl) {
	for (const query of ['t=city&scene=sunset', 't=retro8']) {
		const { page, errors } = await openPage(context, baseUrl + '/overlays/editor.html?' + query);
		const first = await page.evaluate(() => { const o = document.querySelector('#f-time option'); return [o.value, o.textContent]; });
		assert.deepStrictEqual(first, ['', 'Scene default'], query);
		assert.deepStrictEqual(errors, []);
		await page.close();
	}
}

async function main() {
	const { server, baseUrl } = await startServer();
	const browser = await chromium.launch({ headless: true });
	const context = await makeContext(browser);
	await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
	try {
		await testTiers(context, baseUrl);
		await testEditorAmounts(context, baseUrl);
		await testEditorSession(context, baseUrl);
		await testSceneDefaultLabel(context, baseUrl);
	} finally {
		await context.close();
		await browser.close();
		await new Promise(resolve => server.close(resolve));
	}
	console.log('overlay studio donation tier tests passed');
}

main().catch(error => {
	console.error(error.stack || error);
	process.exit(1);
});
