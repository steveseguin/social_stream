'use strict';

// Run: node tests/overlay-studio-scene-motion.test.cjs
// Moving scenery in Overlay Studio: the snow outside a photo's windows is one canvas kept behind the glazing bars,
// firelight, haze and heat do not repaint the photograph for every frame, the neon city and the rainy street follow
// the time of day, overcast weather is a veil and not a filter, and a scene that follows the clock still changes
// when the PC slept from dawn to dusk.
const assert = require('assert');
const { chromium } = require('playwright');
const { startServer } = require('./tipjar-count-goals.test.cjs');

async function newContext(browser, options) {
	const context = await browser.newContext(Object.assign({ viewport: { width: 1600, height: 900 } }, options));
	await context.route(/^https?:..(?!127\.0\.0\.1)/, route => route.abort());
	return context;
}

async function openView(context, baseUrl, query) {
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', error => errors.push(String(error)));
	await page.goto(baseUrl + '/overlays/view.html?' + query, { waitUntil: 'load' });
	return { page, errors };
}

// The snow canvas as the page shows it. `columns` are picture x positions (1600 wide) to count painted pixels in.
function readSnow(columns) {
	const canvas = document.querySelector('#sso-root canvas');
	if (!canvas || canvas.width < 10) return null;
	const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
	// Where the 1600 x 900 picture sits on screen. (The bounding box of the picture's own element follows its contents.)
	const box = canvas.getBoundingClientRect(), picture = document.querySelector('#sso-root svg svg').getScreenCTM();
	let painted = 0, sum = 0;
	for (let i = 3; i < data.length; i += 4) { if (data[i]) painted++; sum = (sum * 31 + data[i]) % 1000003; }
	return {
		width: canvas.width, height: canvas.height, left: Math.round(box.left), top: Math.round(box.top), shown: Math.round(box.width),
		painted, sum,
		columns: columns.map(x => {
			const column = Math.round((picture.e + x * picture.a - box.left) * canvas.width / box.width);
			let count = 0;
			for (let y = 0; y < canvas.height; y++) { if (data[(y * canvas.width + column) * 4 + 3]) count++; }
			return count;
		})
	};
}

async function testSnow(browser, baseUrl) {
	const context = await newContext(browser);
	// The bay window: three panes, with a glazing bar at x 715 and a strip of wall at x 480.
	const bay = await openView(context, baseUrl, 't=photo&scene=bay-window');
	await bay.page.waitForFunction(() => { const c = document.querySelector('#sso-root canvas'); return c && c.width > 10; });
	await bay.page.waitForTimeout(500);
	const first = await bay.page.evaluate(readSnow, [715, 480, 850]);
	assert.deepStrictEqual([first.width, first.height, first.left, first.top, first.shown], [1408, 714, 146, 0, 1408], 'the canvas lies over the window, one pixel per picture unit');
	assert(first.painted > 400, 'snow is falling: ' + first.painted + ' painted pixels');
	assert.strictEqual(first.columns[0], 0, 'no snow in front of a glazing bar');
	assert.strictEqual(first.columns[1], 0, 'no snow on the wall between two panes');
	assert(first.columns[2] > 0, 'snow shows through the middle pane');
	await bay.page.waitForTimeout(400);
	const second = await bay.page.evaluate(readSnow, []);
	assert.notStrictEqual(second.sum, first.sum, 'the snow moves');
	assert.strictEqual(await bay.page.evaluate(() => document.querySelectorAll('#sso-root animateTransform, #sso-root ellipse').length), 0, 'no flake is an animated shape any more');
	assert.deepStrictEqual(bay.errors, []);

	// A window that is not the shape of the page: the canvas follows the picture, not the window.
	await bay.page.setViewportSize({ width: 1000, height: 1000 });
	await bay.page.waitForTimeout(400);
	const tall = await bay.page.evaluate(readSnow, [715, 480, 850]);
	assert.deepStrictEqual([tall.width, tall.left, tall.top, tall.shown], [880, 91, 219, 880], 'the canvas follows the picture into a square window');
	assert.deepStrictEqual([tall.columns[0], tall.columns[1], tall.columns[2] > 0], [0, 0, true], 'still behind the bars after a resize');
	await bay.page.close();

	const still = await openView(context, baseUrl, 't=photo&scene=bay-window&motion=0');
	await still.page.waitForTimeout(500);
	assert.strictEqual(await still.page.evaluate(() => document.querySelectorAll('#sso-root canvas').length), 0, 'motion off: no snow');
	await still.page.close();

	// The chalet has its own glass, the timber between the panes at x 450.
	const chalet = await openView(context, baseUrl, 't=photo&scene=blue-mountain');
	await chalet.page.waitForFunction(() => { const c = document.querySelector('#sso-root canvas'); return c && c.width > 10; });
	await chalet.page.waitForTimeout(500);
	const glass = await chalet.page.evaluate(readSnow, [450, 860]);
	assert(glass.painted > 400, 'snow falls outside the chalet');
	assert.deepStrictEqual([glass.columns[0], glass.columns[1] > 0], [0, true], 'the chalet snow stays behind its timber');
	assert.deepStrictEqual(chalet.errors, []);
	await chalet.page.close();

	// The Christmas window: a small one, with a mullion at x 821 and wall between its two halves at x 890.
	const fireside = await openView(context, baseUrl, 't=photo&scene=fireside-holiday');
	await fireside.page.waitForFunction(() => { const c = document.querySelector('#sso-root canvas'); return c && c.width > 10; });
	await fireside.page.waitForTimeout(500);
	const small = await fireside.page.evaluate(readSnow, [821, 890]);
	assert.deepStrictEqual([small.width, small.height, small.left, small.top], [304, 384, 744, 6], 'the canvas is only as large as the Christmas window');
	assert(small.painted > 60, 'snow falls outside the Christmas window: ' + small.painted + ' painted pixels');
	assert.deepStrictEqual(small.columns, [0, 0], 'and stays behind its mullions');
	assert.deepStrictEqual(fireside.errors, []);
	await context.close();

	// A page shrunk as a whole still has its snow on the window.
	const scaled = await newContext(browser);
	const half = await openView(scaled, baseUrl, 't=photo&scene=bay-window&scale=0.5');
	await half.page.waitForFunction(() => { const c = document.querySelector('#sso-root canvas'); return c && c.width > 10; });
	await half.page.waitForTimeout(300);
	const place = await half.page.evaluate(() => {
		const canvas = document.querySelector('#sso-root canvas').getBoundingClientRect();
		const picture = document.querySelector('#sso-root svg svg').getScreenCTM();
		return [(canvas.left - picture.e) / picture.a, (canvas.top - picture.f) / picture.d, canvas.width / picture.a, canvas.height / picture.d].map(Math.round);
	});
	assert.deepStrictEqual(place, [146, 0, 1408, 714], 'with scale= the canvas is still over the window');
	await scaled.close();
}

// Firelight, drifting haze and the shimmer of heat no longer repaint the photograph for every frame of the screen.
async function testFireAndHaze(browser, baseUrl) {
	const context = await newContext(browser);
	const fireside = await openView(context, baseUrl, 't=photo&scene=fireside-holiday');
	// The fire clip paints the flames and a separate, masked reflection. Snow has its own canvas.
	const hearth = previous => {
		const layers = Array.from(document.querySelectorAll('#sso-root canvas')).filter(c => c.style.mixBlendMode === 'screen');
		if (layers.length !== 2) return false;
		const [fire, glow] = layers;
		if (fire.style.opacity !== '1' || !glow.width || !glow.height) return false;
		const picture = document.querySelector('#sso-root svg svg').getScreenCTM();
		function place(canvas) {
			const box = canvas.getBoundingClientRect();
			return [(box.left - picture.e) / picture.a, (box.top - picture.f) / picture.d, box.width / picture.a, box.height / picture.d].map(Math.round);
		}
		// Sample the flame tips above the logs, away from the pulsing coals.
		const tips = fire.getContext('2d').getImageData(210, 75, 180, 105).data;
		let flame = 0;
		for (let i = 0; i < tips.length; i += 4) flame += tips[i];
		const data = glow.getContext('2d').getImageData(0, 0, glow.width, glow.height).data;
		let painted = 0, red = 0, green = 0, blue = 0;
		for (let i = 0; i < data.length; i += 4) {
			if (data[i + 3] <= 8) continue;
			painted++;
			red += data[i]; green += data[i + 1]; blue += data[i + 2];
		}
		if (!flame || !painted) return false;
		const heat = document.querySelector('#sso-root filter[id="rising-heat"] feDisplacementMap').getAttribute('scale');
		if (previous && (flame === previous.flame || red === previous.red || heat === previous.heat)) return false;
		return {
			flame, heat, painted, red, green, blue, opacity: Number(glow.style.opacity),
			fireBox: place(fire), glowBox: place(glow),
			svgGlow: document.querySelectorAll('#sso-root mask[id="hearth"]').length,
			browserStepped: document.querySelectorAll('#sso-root filter animate').length
		};
	};
	const lit = await (await fireside.page.waitForFunction(hearth, null, { polling: 100 })).jsonValue();
	assert.deepStrictEqual(lit.fireBox, [42, 347, 540, 410], 'the flames are confined to the fireplace');
	assert.deepStrictEqual(lit.glowBox, [0, 340, 945, 560], 'the firelight lies over the hearth side of the room');
	assert(lit.painted > 5000 && lit.painted < 40000, 'the light covers only the masked part of the room');
	assert(lit.red > lit.green && lit.green > lit.blue, 'the reflected light has the warm colour of the fire');
	assert.strictEqual(lit.opacity, .38, 'the reflection stays translucent');
	assert.deepStrictEqual([lit.svgGlow, lit.browserStepped], [0, 0], 'no full-picture mask, and no filter left for the browser to step');
	// The clip changes the colour of the reflection, not the opacity of its canvas.
	await fireside.page.waitForFunction(hearth, lit, { polling: 120, timeout: 5000 });
	assert.deepStrictEqual(fireside.errors, []);
	await fireside.page.close();

	// The haze in the stage lights: two soft patches of the photograph, whole at the middle and gone at the corners.
	const stage = await openView(context, baseUrl, 't=photo&scene=drummers-stage');
	await stage.page.waitForFunction(() => document.querySelectorAll('#sso-root canvas').length === 2);
	await stage.page.waitForTimeout(700);
	const haze = await stage.page.evaluate(() => Array.from(document.querySelectorAll('#sso-root canvas')).map(canvas => {
		const g = canvas.getContext('2d'), middle = g.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data, corner = g.getImageData(1, 1, 1, 1).data;
		return [middle[3], corner[3], middle[0] + middle[1] + middle[2] > 0];
	}));
	assert.deepStrictEqual(haze, [[255, 0, true], [255, 0, true]], 'both patches of haze are painted and feathered');
	assert.strictEqual(await stage.page.evaluate(() => document.querySelectorAll('#sso-root image animateTransform').length), 0, 'the photograph itself is not moved');
	assert.deepStrictEqual(stage.errors, []);
	await stage.page.close();

	// A candle flame is still an SVG animation, boxed in so only its own corner of the picture is repainted.
	const chalet = await openView(context, baseUrl, 't=photo&scene=blue-mountain');
	await chalet.page.waitForTimeout(400);
	const boxed = await chalet.page.evaluate(() => {
		const moving = document.querySelector('#sso-root g[mask] animateTransform');
		const clip = moving && moving.closest('g[clip-path]'), rect = clip && document.querySelector('#sso-root clipPath[id="' + clip.getAttribute('clip-path').slice(5, -1) + '"] rect');
		return rect ? [Number(rect.getAttribute('width')), Number(rect.getAttribute('height'))].map(Math.round) : null;
	});
	assert(boxed && boxed[0] < 60 && boxed[1] < 80, 'the candle flame is clipped to a small box: ' + boxed);
	await context.close();
}

// Mean brightness (0-255) of the top third of the scene's canvas: the sky.
function skyBrightness() {
	const canvas = document.querySelector('#sso-root canvas');
	if (!canvas || canvas.width < 10) return null;
	const height = Math.floor(canvas.height / 3);
	const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, height).data;
	let sum = 0;
	for (let i = 0; i < data.length; i += 16) sum += data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722;
	return sum / (data.length / 16);
}

async function testCityHours(browser, baseUrl) {
	const context = await newContext(browser);
	async function sky(query) {
		const view = await openView(context, baseUrl, query);
		await view.page.waitForFunction(skyBrightness);
		await view.page.waitForTimeout(700);
		const value = await view.page.evaluate(skyBrightness);
		assert.deepStrictEqual(view.errors, [], query);
		await view.page.close();
		return value;
	}
	// The link from the request: the megacity in rain, in the streamer's own three colours.
	const own = '&weather=rain&c1=06101f&c2=3d7bff&c3=ff3fa4';
	for (const scene of ['neon', 'rain']) {
		for (const colours of ['', own]) {
			const base = 't=city&scene=' + scene + colours;
			const plain = await sky(base), night = await sky(base + '&time=night'), day = await sky(base + '&time=golden');
			const dawn = await sky(base + '&time=dawn'), dusk = await sky(base + '&time=dusk');
			assert(Math.abs(night - plain) < 6, scene + ': night is the scene as it always was (' + plain.toFixed(1) + ' / ' + night.toFixed(1) + ')');
			assert(day > plain + 40, scene + ': golden hour is daylight (' + plain.toFixed(1) + ' -> ' + day.toFixed(1) + ')');
			assert(dawn > plain + 20 && dawn < day, scene + ': dawn sits between night and day (' + dawn.toFixed(1) + ')');
			assert(dusk > plain && dusk < dawn, scene + ': dusk is darker than dawn (' + dusk.toFixed(1) + ')');
		}
	}
	await context.close();
}

async function testCloudVeil(browser, baseUrl) {
	const context = await newContext(browser);
	let code = 3;
	await context.route(/^https:..api\.open-meteo\.com.v1.forecast/, route => route.fulfill({
		contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ current_weather: { weathercode: code } })
	}));
	const veil = () => {
		const filtered = Array.from(document.querySelectorAll('#sso-root *')).filter(node => getComputedStyle(node).filter !== 'none').length;
		const layer = Array.from(document.querySelectorAll('#sso-root div')).filter(node => /rgba/.test(node.style.background) && node.style.pointerEvents === 'none')[0];
		const canvas = document.querySelector('#sso-root canvas');
		return {
			filtered, veils: layer ? 1 : 0,
			covers: !!layer && layer.getBoundingClientRect().width >= window.innerWidth && layer.getBoundingClientRect().height >= window.innerHeight,
			above: !!layer && !!canvas && !!(canvas.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING)
		};
	};
	for (const query of ['t=city&scene=sunset&weather=local&place=43.65,-79.38', 't=tinyworld&weather=local&place=43.65,-79.38']) {
		code = 3;
		const overcast = await openView(context, baseUrl, query);
		await overcast.page.waitForFunction(() => document.querySelector('#sso-root canvas'));
		await overcast.page.waitForTimeout(900);
		assert.deepStrictEqual(await overcast.page.evaluate(veil), { filtered: 0, veils: 1, covers: true, above: true }, query + ': overcast is a veil over the picture, with no filter');
		assert.deepStrictEqual(overcast.errors, [], query);
		await overcast.page.close();
		code = 0;
		const clear = await openView(context, baseUrl, query);
		await clear.page.waitForFunction(() => document.querySelector('#sso-root canvas'));
		await clear.page.waitForTimeout(900);
		assert.deepStrictEqual(await clear.page.evaluate(veil), { filtered: 0, veils: 0, covers: false, above: false }, query + ': a clear sky has no veil');
		await clear.page.close();
	}
	await context.close();
}

async function testSleptThroughTheDay(browser, baseUrl) {
	const context = await newContext(browser);
	const page = await context.newPage();
	const start = new Date(); start.setHours(6, 10, 0, 0);
	await page.clock.install({ time: start });
	await page.goto(baseUrl + '/overlays/view.html?t=city&scene=sunset', { waitUntil: 'load' });
	await page.waitForFunction(() => window.SSO && window.SSO.sceneTime);
	await page.evaluate(() => {
		window.painted = [];
		window.SSO.sceneTime(document.createElement('div'), 'local', phase => window.painted.push(phase + ' at ' + new Date().getHours()));
	});
	// The lid closes at dawn and opens at dusk: one late timer fires, and the two hours share the name "sunset".
	await page.clock.fastForward('12:00:00');
	assert.deepStrictEqual(await page.evaluate(() => window.painted), ['sunset at 6', 'sunset at 18'], 'dusk repaints a scene last painted at dawn');
	await page.clock.fastForward('00:30:00');
	assert.strictEqual(await page.evaluate(() => window.painted.length), 2, 'and it is painted once, not every half minute');
	await page.clock.fastForward('02:00:00');
	assert.deepStrictEqual(await page.evaluate(() => window.painted.slice(2)), ['night at 20'], 'night follows');
	await context.close();
}

async function main() {
	const { server, baseUrl } = await startServer();
	const browser = await chromium.launch({ headless: true });
	try {
		await testSnow(browser, baseUrl);
		await testFireAndHaze(browser, baseUrl);
		await testCityHours(browser, baseUrl);
		await testCloudVeil(browser, baseUrl);
		await testSleptThroughTheDay(browser, baseUrl);
		console.log('overlay-studio-scene-motion: ok');
	} finally {
		await browser.close();
		server.close();
	}
}

main().catch(error => {
	console.error(error);
	process.exit(1);
});
