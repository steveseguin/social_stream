// Offline popup behavior: no provider connections, accounts, or real buyer data.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const popup = fs.readFileSync(path.join(root, 'popup.html'), 'utf8');
const script = path.join(root, 'shared/monetization/whatnot-orders.js');

test('Buyer bins recover from a cold start and only poll while visible and open', async () => {
	const browser = await chromium.launch({ headless: true });
	try {
		const page = await browser.newPage();
		const panel = await page.evaluate(markup => new DOMParser().parseFromString(markup, 'text/html')
			.getElementById('whatnot-orders-section').outerHTML, popup);
		await page.setContent(panel);
		await page.clock.install();
		await page.evaluate(() => {
			window.ssapp = true; // Allow mounting the actual panel on a local test page.
			window.gets = 0;
			window.IntersectionObserver = class {
				constructor(callback) { window.setBinsInView = value => callback([{ isIntersecting: value }]); }
				observe() {}
			};
			window.chrome = { runtime: { sendMessage(request, reply) {
				if (request.operation !== 'get') throw new Error('Unexpected buyer-bin operation');
				reply(++window.gets === 1 ? { error: 'Settings are still loading.' } :
					{ show: '00000000-0000-0000-0000-000000000001', active: true, count: 1, revision: 1, on: true,
						last: { number: 1, name: 'fixturebuyer', fromSale: false, at: 0 } });
			} } };
			document.getElementById('money-whatnot-orders').open = true;
			document.getElementById('whatnot-bins').open = true;
		});
		await page.addScriptTag({ path: script });
		const status = page.locator('#whatnot-bin-status');
		const current = page.locator('#whatnot-bin-current');
		const gets = () => page.evaluate(() => window.gets);
		await page.evaluate(() => setBinsInView(true));
		assert.equal(await status.textContent(), 'Settings are still loading.');
		assert.equal(await gets(), 1);

		await page.clock.runFor(1500);
		assert.equal(await current.textContent(), 'Bin 1 · fixturebuyer');
		assert.equal(await status.textContent(), '');
		assert.equal(await gets(), 2);

		await page.evaluate(() => setBinsInView(false));
		await page.clock.runFor(3000);
		assert.equal(await gets(), 2);
		await page.evaluate(() => setBinsInView(true));
		await page.clock.runFor(1500);
		assert.equal(await gets(), 4);

		await page.locator('#whatnot-bins').evaluate(panel => { panel.open = false; });
		await page.clock.runFor(3000);
		assert.equal(await gets(), 4);
	} finally {
		await browser.close();
	}
});
