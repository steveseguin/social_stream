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
// The link box hides the session; Open holds the working link.
const link = page => page.evaluate(() => new URL(document.getElementById('open').href).searchParams.toString());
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

const boxType = (page, id) => page.evaluate(i => document.getElementById(i).type, id);
const note = page => page.evaluate(() => {
	const line = document.querySelector('#form .ssn-session-note');
	return line ? (line.style.display === 'none' ? 'hidden' : line.textContent) : 'none';
});
const FILLED = 'Your session ID was filled in for you.';
const news = page => page.evaluate(() => { document.dispatchEvent(new Event('ssn-session-offer')); });

async function testEditorSession(context, baseUrl) {
	// The session is typed as dots, and neither the link shown nor the page's own address spells it out.
	const { page, errors } = await openPage(context, baseUrl + '/overlays/editor.html?t=tomatosplat');
	assert.strictEqual(await boxType(page, 'f-session'), 'password');
	assert.strictEqual(await boxType(page, 'f-password'), 'password');
	assert.strictEqual(await note(page), 'hidden', 'nothing was filled in, so nothing is said');
	await page.fill('#f-session', 'typed-session');
	assert.strictEqual(await stored(page), null, 'nothing is kept while it is still being typed');
	await page.fill('#f-password', 'typed-pass');
	await page.dispatchEvent('#f-password', 'change');
	assert.strictEqual(await stored(page), 'session=typed-session&password=typed-pass');
	assert.strictEqual(await note(page), 'hidden', 'a typed session is not called filled in');
	assert.strictEqual(await page.inputValue('#url'), baseUrl + '/overlays/view.html?t=tomatosplat&session=********&password=********');
	assert(!/typed/.test(page.url()), 'the page address carries no session: ' + page.url());
	assert(/session ID is hidden/.test(await hint(page)), 'and the page says why the link looks that way');
	let params = new URLSearchParams(await link(page));
	assert.strictEqual(params.get('session'), 'typed-session', 'Open still goes to the working link');
	assert.strictEqual(params.get('password'), 'typed-pass');
	// Copy link, and copying the selected link by hand, both give the working link.
	await page.evaluate(() => { window.__copied = []; navigator.clipboard.writeText = text => { window.__copied.push(text); return Promise.resolve(); }; });
	await page.click('#copy');
	assert.strictEqual(new URL(await page.evaluate(() => window.__copied[0])).searchParams.get('session'), 'typed-session');
	const byHand = await page.evaluate(() => {
		const event = new ClipboardEvent('copy', { clipboardData: new DataTransfer(), cancelable: true });
		document.getElementById('url').dispatchEvent(event);
		return [event.defaultPrevented, event.clipboardData.getData('text/plain')];
	});
	assert.strictEqual(byHand[0], true);
	assert.strictEqual(new URL(byHand[1]).searchParams.get('session'), 'typed-session');
	// A reload keeps what was typed, although the address no longer holds it.
	await page.reload({ waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), 'typed-session');
	assert.strictEqual(await page.inputValue('#f-password'), 'typed-pass');

	// Typed in one editor, filled in for the next one opened in the same tab.
	await page.goto(baseUrl + '/overlays/editor.html?t=dragon', { waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), 'typed-session');
	assert.strictEqual(await page.inputValue('#f-password'), 'typed-pass', 'the password comes with its session');
	assert.strictEqual(await note(page), FILLED);
	assert.strictEqual(await offer(page), 'hidden', 'no offer once the box already holds it');
	assert.strictEqual(new URLSearchParams(await link(page)).get('session'), 'typed-session');
	assert.strictEqual(await shown(page, 'mindonation'), true, 'the form reacts as if it had been typed');
	assert(!/typed/.test(page.url()), page.url());
	// A blank session is a real choice: an emptied box stays empty, here and after a reload, and keeps the offer.
	await page.fill('#f-session', '');
	assert.strictEqual(await offer(page), 'shown');
	assert.strictEqual(await note(page), 'hidden');
	assert.strictEqual(new URLSearchParams(await link(page)).has('session'), false);
	await page.dispatchEvent('#f-session', 'change');
	assert.strictEqual(await stored(page), 'session=typed-session&password=typed-pass', 'leaving it empty does not forget the session');
	await news(page);
	assert.strictEqual(await page.inputValue('#f-session'), '', 'news from SSN does not refill a box the visitor emptied');
	await page.reload({ waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), '', 'nor does a reload');
	assert.strictEqual(await offer(page), 'shown');
	await page.click('#form button:has-text("Use my session ID")');
	assert.strictEqual(await page.inputValue('#f-session'), 'typed-session');
	assert.strictEqual(await page.inputValue('#f-password'), 'typed-pass');
	assert.strictEqual(await offer(page), 'hidden');
	assert.strictEqual(await note(page), FILLED);

	// A session in the page's own link wins over the one the tab knows, and leaves the address once it is read.
	await page.evaluate(key => sessionStorage.setItem(key, 'session=popup-session&from=ssn'), SESSION_KEY);
	await page.goto(baseUrl + '/overlays/editor.html?t=followburst&session=old&password=old-pass', { waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), 'old');
	assert.strictEqual(await note(page), 'hidden');
	assert(!/old/.test(page.url()), page.url());
	await news(page);
	assert.strictEqual(await page.inputValue('#f-session'), 'old', 'news from SSN leaves a linked session alone');
	// The popup's hand-over has no password: a password left in the box must not ride along.
	assert.strictEqual(await offer(page), 'shown');
	await page.click('#form button:has-text("Use my session ID")');
	assert.strictEqual(await page.inputValue('#f-session'), 'popup-session');
	assert.strictEqual(await page.inputValue('#f-password'), '');
	assert.strictEqual(new URLSearchParams(await link(page)).has('password'), false);
	await page.goto(baseUrl + '/overlays/editor.html?t=followburst&password=left-over', { waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), 'popup-session');
	assert.strictEqual(await page.inputValue('#f-password'), '', 'nor one left in the link');

	// SSN's session can arrive after the form is drawn, and can change later. It follows until the visitor types.
	await page.evaluate(key => sessionStorage.removeItem(key), SESSION_KEY);
	await page.goto(baseUrl + '/overlays/editor.html?t=tomatosplat', { waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), '');
	await page.evaluate(key => sessionStorage.setItem(key, 'session=late-session&password=late-pass&from=ssn'), SESSION_KEY);
	await news(page);
	assert.strictEqual(await page.inputValue('#f-session'), 'late-session');
	assert.strictEqual(await page.inputValue('#f-password'), 'late-pass');
	assert.strictEqual(await note(page), FILLED);
	assert.strictEqual(await page.evaluate(() => history.state.ssn), 'session=late-session&password=late-pass&from=filled');
	await page.evaluate(key => sessionStorage.setItem(key, 'session=newer-session&from=ssn'), SESSION_KEY);
	await news(page);
	assert.strictEqual(await page.inputValue('#f-session'), 'newer-session');
	assert.strictEqual(await page.inputValue('#f-password'), '');
	// Another animation picked from the list is filled in the same way, without the session riding in its address.
	const addresses = [];
	const seen = request => { if (request.isNavigationRequest()) { addresses.push(request.url()); } };
	page.on('request', seen);
	await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.selectOption('#tpl', 'dragon')]);
	page.off('request', seen);
	assert(addresses.length > 0 && !addresses.some(address => /newer-session/.test(address)), addresses.join(' '));
	assert.strictEqual(await page.inputValue('#f-session'), 'newer-session');
	await page.fill('#f-password', 'my-own-pass');
	await page.evaluate(key => sessionStorage.setItem(key, 'session=third-session&from=ssn'), SESSION_KEY);
	await news(page);
	assert.strictEqual(await page.inputValue('#f-session'), 'newer-session', 'a typed password makes the pair the visitor\'s own');
	assert.strictEqual(await page.inputValue('#f-password'), 'my-own-pass');
	assert.strictEqual(await offer(page), 'shown');

	// A chat game's session box is filled in the same way.
	const chat = await page.evaluate(() => SSO.list().filter(d => d.fields.some(f => f.key === 'session' && f.group === 'Chat') && d.fields.some(f => f.key === 'password')).map(d => d.id)[0]);
	assert(chat, 'there is a chat template to check');
	await page.goto(baseUrl + '/overlays/editor.html?t=' + chat, { waitUntil: 'load' });
	assert.strictEqual(await page.inputValue('#f-session'), 'third-session');
	assert.strictEqual(await boxType(page, 'f-session'), 'password');
	assert.strictEqual(await note(page), FILLED);

	// "session" also names a saved draw list. That box is not an SSN session: no offer, no filling in, nothing hidden.
	const draws = await page.evaluate(() => SSO.list().filter(d => d.fields.some(f => f.key === 'session') && !d.fields.some(f => f.key === 'password')).map(d => d.id));
	assert(draws.length > 0, 'there is a draw template to check');
	for (const id of draws) {
		await page.goto(baseUrl + '/overlays/editor.html?t=' + id + '&session=list+one', { waitUntil: 'load' });
		assert.strictEqual(await offer(page), 'none', id + ' has a list name, not an SSN session');
		assert.strictEqual(await page.inputValue('#f-session'), 'list one', id);
		assert.strictEqual(await boxType(page, 'f-session'), 'text', id);
		assert.strictEqual(new URL(page.url()).searchParams.get('session'), new URLSearchParams(await link(page)).get('session'), id + ' keeps its list name in the address');
		assert(!/\*\*\*/.test(await page.inputValue('#url')), id);
	}
	assert.deepStrictEqual(errors, []);
	await page.close();

	// A session that arrives in an editor link (it may be someone else's) is not remembered as "mine".
	const shared = await openPage(context, baseUrl + '/overlays/editor.html?t=tomatosplat&session=from-a-shared-link');
	assert.strictEqual(await shared.page.inputValue('#f-session'), 'from-a-shared-link');
	assert.strictEqual(await stored(shared.page), null);
	assert.strictEqual(await offer(shared.page), 'hidden');
	assert(!/shared/.test(shared.page.url()), shared.page.url());
	await shared.page.reload({ waitUntil: 'load' });
	assert.strictEqual(await shared.page.inputValue('#f-session'), 'from-a-shared-link', 'it stays with the page through a reload');
	assert.deepStrictEqual(shared.errors, []);
	await shared.page.close();

	// On a phone the note and the offer stay inside the form.
	const phone = await context.newPage();
	await phone.setViewportSize({ width: 375, height: 667 });
	await phone.addInitScript(key => { try { if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, 'session=popup-session&from=ssn'); } } catch (e) {} }, SESSION_KEY);
	await phone.goto(baseUrl + '/overlays/editor.html?t=tomatosplat', { waitUntil: 'load' });
	let box = await phone.locator('#form .ssn-session-note').boundingBox();
	assert(box && box.x >= 0 && box.x + box.width <= 375, 'the note fits a 375 px screen');
	await phone.fill('#f-session', '');
	box = await phone.locator('#form button:has-text("Use my session ID")').boundingBox();
	assert(box && box.x >= 0 && box.x + box.width <= 375, 'the offer fits a 375 px screen');
	await phone.close();
}

// With the extension or the desktop app, the live site's pages get the session from SSN. Served from disk here.
async function testSessionFromSSN(browser) {
	const fs = require('fs');
	const path = require('path');
	const root = path.resolve(__dirname, '..');
	const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
	await context.route(/^https?:/, route => {
		const url = new URL(route.request().url());
		const file = path.join(root, decodeURIComponent(url.pathname.replace(/^\/beta\//, '/')));
		if (!/^https:\/\/(beta\.)?socialstream\.ninja$/.test(url.origin) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { return route.abort(); }
		return route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] || 'application/octet-stream' });
	});
	const site = 'https://socialstream.ninja/overlays/editor.html?t=';
	const button = '#form button:has-text("Use my session ID")';
	const errors = [];
	const watch = page => page.on('pageerror', error => errors.push(String(error && error.stack || error)));
	// The desktop app answers only while something on the page is being pressed.
	const appScript = () => {
		window.__asked = 0;
		window.__app = window.__app || { streamID: 'app-session', password: 'app-pass' };
		window.ssappGallerySession = () => { window.__asked++; return navigator.userActivation.isActive ? window.__app : null; };
	};
	// The extension reads its settings a moment after the page starts.
	const extScript = () => {
		const sync = { get: (keys, done) => setTimeout(() => { done({ streamID: 'ext-session' }); setTimeout(() => { window.__read = true; }, 20); }, 150) };
		const fake = { runtime: { id: 'test-extension' }, storage: { sync: sync, onChanged: { addListener: listener => { window.__changed = listener; } } } };
		try { Object.defineProperty(window, 'chrome', { value: fake, configurable: true }); } catch (e) { window.chrome = fake; }
	};

	const app = await context.newPage();
	watch(app);
	await app.addInitScript(appScript);
	await app.goto(site + 'tomatosplat', { waitUntil: 'load' });
	assert.strictEqual(await offer(app), 'shown', 'the app offers its session for an empty box');
	assert.strictEqual(await app.evaluate(() => window.__asked), 0, 'without asking for it yet');
	assert.strictEqual(await stored(app), null);
	assert.strictEqual(await app.inputValue('#f-session'), '');
	await app.click(button);
	assert.strictEqual(await app.inputValue('#f-session'), 'app-session');
	assert.strictEqual(await app.inputValue('#f-password'), 'app-pass');
	assert.strictEqual(await offer(app), 'hidden');
	assert.strictEqual(await note(app), FILLED);
	assert.strictEqual(await stored(app), 'session=app-session&password=app-pass&from=ssn', 'kept for the next editor in this tab');
	assert.strictEqual(new URLSearchParams(await link(app)).get('session'), 'app-session');
	assert(!/app-session/.test(app.url()) && !/app-session/.test(await app.inputValue('#url')), 'and shown nowhere on the page');
	// The first press anywhere on a page is enough: nobody has to find the button.
	await app.evaluate(key => sessionStorage.removeItem(key), SESSION_KEY);
	await app.goto(site + 'followburst', { waitUntil: 'load' });
	assert.strictEqual(await app.inputValue('#f-session'), '');
	await app.click('#form legend');
	assert.strictEqual(await app.inputValue('#f-session'), 'app-session');
	assert.strictEqual(await note(app), FILLED);
	// A session someone typed is theirs: a press elsewhere does not replace it, the button does.
	await app.evaluate(key => sessionStorage.removeItem(key), SESSION_KEY);
	await app.goto(site + 'dragon', { waitUntil: 'load' });
	await app.fill('#f-session', 'someone-else');
	assert.strictEqual(await offer(app), 'hidden');
	await app.click('#form legend');
	assert.strictEqual(await app.inputValue('#f-session'), 'someone-else');
	assert.strictEqual(await offer(app), 'hidden', 'the tab knows theirs, so there is nothing else to offer');
	await app.fill('#f-session', '');
	assert.strictEqual(await offer(app), 'shown');
	await app.click(button);
	assert.strictEqual(await app.inputValue('#f-session'), 'app-session');
	// The draw-list "session" is not an SSN session, whoever is asking.
	const draw = await app.evaluate(() => SSO.list().filter(d => d.fields.some(f => f.key === 'session') && !d.fields.some(f => f.key === 'password')).map(d => d.id)[0]);
	assert(draw, 'there is a draw template to check');
	await app.goto(site + draw, { waitUntil: 'load' });
	await app.click('#form legend');
	assert.strictEqual(await offer(app), 'none');
	assert.strictEqual(await app.inputValue('#f-session'), '');
	await app.close();

	// An app with no session yet: the offer goes away when pressed, and the box stays empty.
	const empty = await context.newPage();
	watch(empty);
	await empty.addInitScript(() => { window.ssappGallerySession = () => ({}); });
	await empty.goto(site + 'tomatosplat', { waitUntil: 'load' });
	assert.strictEqual(await offer(empty), 'shown');
	await empty.click(button);
	assert.strictEqual(await empty.inputValue('#f-session'), '');
	assert.strictEqual(await offer(empty), 'hidden');
	await empty.close();

	// The extension fills the box by itself, on the live address and on both beta ones, and has no password here.
	const ext = await context.newPage();
	watch(ext);
	await ext.addInitScript(extScript);
	for (const address of [site, 'https://beta.socialstream.ninja/overlays/editor.html?t=', 'https://socialstream.ninja/beta/overlays/editor.html?t=']) {
		await ext.goto(address + 'followburst&password=left-over', { waitUntil: 'load' });
		await ext.waitForFunction(() => window.__read && document.getElementById('f-session').value === 'ext-session');
		assert.strictEqual(await ext.inputValue('#f-password'), '', 'a password from another session does not ride along');
		assert.strictEqual(await note(ext), FILLED);
		assert.strictEqual(await offer(ext), 'hidden');
		assert.strictEqual(await stored(ext), 'session=ext-session&from=ssn');
	}
	// A session changed in SSN reaches a page that is already open.
	await ext.evaluate(() => window.__changed({ streamID: { newValue: 'ext-two' }, password: { newValue: 'two-pass' } }, 'sync'));
	assert.strictEqual(await ext.inputValue('#f-session'), 'ext-two');
	assert.strictEqual(await ext.inputValue('#f-password'), 'two-pass');
	assert.strictEqual(new URLSearchParams(await link(ext)).get('session'), 'ext-two');
	// Other settings saved by SSN are not news.
	await ext.evaluate(() => { window.__news = 0; document.addEventListener('ssn-session-offer', () => { window.__news++; }); window.__changed({ settings: { newValue: {} } }, 'sync'); });
	assert.strictEqual(await ext.evaluate(() => window.__news), 0);
	// Once the visitor types their own, SSN's changes wait behind the button.
	await ext.fill('#f-session', 'mine');
	await ext.dispatchEvent('#f-session', 'change');
	await ext.evaluate(() => window.__changed({ streamID: { newValue: 'ext-three' } }, 'sync'));
	assert.strictEqual(await ext.inputValue('#f-session'), 'mine');
	assert.strictEqual(await stored(ext), 'session=mine&password=two-pass', 'and the tab keeps theirs');
	assert.strictEqual(await offer(ext), 'hidden', 'the tab knows theirs, so there is nothing else to offer');
	await ext.fill('#f-session', '');
	assert.strictEqual(await offer(ext), 'shown');
	await ext.click(button);
	assert.strictEqual(await ext.inputValue('#f-session'), 'ext-three', 'the button asks SSN, whatever the tab knew');
	assert.strictEqual(await stored(ext), 'session=ext-three&password=two-pass&from=ssn');
	// Signing out of SSN in another window withdraws the offer.
	await ext.fill('#f-session', '');
	await ext.evaluate(() => window.__changed({ streamID: { newValue: '' } }, 'sync'));
	assert.strictEqual(await offer(ext), 'hidden');
	assert.strictEqual(await stored(ext), null);

	// The live overlays gallery: filled in by the extension, said so beside "Session setup", and kept up to date.
	const filled = page => page.evaluate(() => {
		const line = document.getElementById('gallery-session-note'), session = document.getElementById('gallery-session');
		return [session.type, session.value, document.getElementById('gallery-password').value, line.hidden ? 'hidden' : line.textContent];
	});
	for (const address of ['https://socialstream.ninja/docs/overlay-gallery.html', 'https://beta.socialstream.ninja/docs/overlay-gallery.html', 'https://socialstream.ninja/beta/docs/overlay-gallery.html']) {
		await ext.goto(address, { waitUntil: 'load' });
		await ext.waitForFunction(() => window.__read && document.getElementById('gallery-session').value === 'ext-session');
		assert.deepStrictEqual(await filled(ext), ['password', 'ext-session', '', FILLED], address);
	}
	await ext.evaluate(() => window.__changed({ streamID: { newValue: 'ext-two' }, password: { newValue: 'two-pass' } }, 'sync'));
	assert.deepStrictEqual(await filled(ext), ['password', 'ext-two', 'two-pass', FILLED]);
	const card = await ext.evaluate(() => document.querySelector('.gallery-card .gallery-open').href);
	assert.strictEqual(new URL(card).searchParams.get('session'), 'ext-two', 'the cards link to the new session');
	// A visitor who types their own takes over: the note goes, and SSN's changes no longer land.
	await ext.click('#gallery-setup > summary');
	await ext.click('#gallery-session');
	await ext.keyboard.press('Control+A');
	await ext.keyboard.type('mine');
	assert.deepStrictEqual(await filled(ext), ['password', 'mine', 'two-pass', 'hidden']);
	await ext.evaluate(() => window.__changed({ streamID: { newValue: 'ext-three' } }, 'sync'));
	assert.deepStrictEqual(await filled(ext), ['password', 'mine', 'two-pass', 'hidden']);
	await ext.close();

	// Opened from the SSN popup, the session rides in after the #, is filled in, and leaves the address.
	const popup = await context.newPage();
	watch(popup);
	await popup.goto('https://socialstream.ninja/docs/overlay-gallery.html#session=popup-session&password=popup-pass', { waitUntil: 'load' });
	assert.deepStrictEqual(await filled(popup), ['password', 'popup-session', 'popup-pass', FILLED]);
	assert.strictEqual(popup.url(), 'https://socialstream.ninja/docs/overlay-gallery.html');
	assert.strictEqual(await stored(popup), 'session=popup-session&password=popup-pass&from=ssn');
	// The Studio in the same tab knows it too.
	await popup.goto(site + 'tomatosplat', { waitUntil: 'load' });
	assert.strictEqual(await popup.inputValue('#f-session'), 'popup-session');
	assert.strictEqual(await popup.inputValue('#f-password'), 'popup-pass');
	assert.strictEqual(await note(popup), FILLED);
	await popup.close();

	// In the app the gallery is filled at the first press, and a later press picks up a change.
	const appGallery = await context.newPage();
	watch(appGallery);
	await appGallery.addInitScript(appScript);
	await appGallery.goto('https://socialstream.ninja/docs/overlay-gallery.html', { waitUntil: 'load' });
	assert.deepStrictEqual(await filled(appGallery), ['password', '', '', 'hidden']);
	await appGallery.click('h1');
	assert.deepStrictEqual(await filled(appGallery), ['password', 'app-session', 'app-pass', FILLED]);
	await appGallery.evaluate(() => { window.__app = { streamID: 'app-two', password: '' }; });
	await appGallery.click('#gallery-setup > summary');
	assert.deepStrictEqual(await filled(appGallery), ['password', 'app-two', '', FILLED]);
	await appGallery.close();

	// No SSN on this computer: the pages behave as they always did.
	const plain = await context.newPage();
	watch(plain);
	await plain.goto(site + 'tomatosplat', { waitUntil: 'load' });
	assert.strictEqual(await offer(plain), 'hidden');
	assert.strictEqual(await plain.inputValue('#f-session'), '');
	await plain.goto('https://socialstream.ninja/docs/overlay-gallery.html', { waitUntil: 'load' });
	assert.deepStrictEqual(await filled(plain), ['password', '', '', 'hidden']);
	await plain.close();
	assert.deepStrictEqual(errors, []);
	await context.close();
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
		await testSessionFromSSN(browser);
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
