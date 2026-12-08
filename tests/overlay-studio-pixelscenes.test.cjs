'use strict';

// Run: node tests/overlay-studio-pixelscenes.test.cjs
// Quiet pixel scenes (overlays/templates/pixelkit.js, pixelart.js, pixelscenes.js and pixelscenes/*.js). A scene sits in
// OBS for hours at whatever size the source has, so what has to hold is: every scene paints and keeps moving in a wide
// and a tall source with nothing thrown, a change of shape leaves a picture, a still picture stays still, a hidden
// source does no work, and stopping a scene leaves nothing behind.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { startServer, makeContext } = require('./tipjar-count-goals.test.cjs');

const sceneDir = path.join(__dirname, '..', 'overlays', 'templates', 'pixelscenes');

async function open(context, url, size) {
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', error => errors.push(String(error && error.stack || error)));
	page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) { errors.push(message.text()); } });
	await page.setViewportSize(size || { width: 960, height: 540 });
	await page.goto(url, { waitUntil: 'load', timeout: 15000 });
	return { page, errors };
}
// What is really on screen: the visible canvas, sampled.
function shown(page) {
	return page.evaluate(() => {
		const all = Array.from(document.querySelectorAll('#sso-root canvas')).filter(canvas => canvas.style.display !== 'none');
		const cv = all[all.length - 1];
		if (!cv) { return null; }
		const small = document.createElement('canvas');
		small.width = 96; small.height = 96;
		const g = small.getContext('2d');
		g.drawImage(cv, 0, 0, 96, 96);
		const data = g.getImageData(0, 0, 96, 96).data, seen = new Set();
		let lit = 0, low = 0;
		for (let i = 0; i < data.length; i += 4) {
			seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
			if (data[i] + data[i + 1] + data[i + 2] > 60) { lit++; if (i >= 80 * 96 * 4) { low++; } }
		}
		return { w: cv.width, h: cv.height, cssW: Math.round(parseFloat(cv.style.width)), cssH: Math.round(parseFloat(cv.style.height)), colours: seen.size, lit, low };
	});
}
// How many times a canvas is repainted in a stretch of time.
function paints(page, ms) {
	return page.evaluate(wait => new Promise(done => {
		let count = 0;
		const real = CanvasRenderingContext2D.prototype.putImageData;
		CanvasRenderingContext2D.prototype.putImageData = function () { count++; return real.apply(this, arguments); };
		setTimeout(() => { CanvasRenderingContext2D.prototype.putImageData = real; done(count); }, wait);
	}), ms);
}

// Every scene in the list has its file and every file is in the list; each paints and runs for two minutes of its own
// time in a wide and a tall source, with everything moving and with only the essentials, and throws nothing.
async function testEveryScene(context, baseUrl) {
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=pixelscenes&speed=0');
	await page.waitForSelector('#sso-root canvas', { state: 'attached' });
	const listed = await page.evaluate(() => SSO.get('pixelscenes').fields.find(field => field.key === 'scene').options.map(option => option[0]));
	const files = fs.readdirSync(sceneDir).filter(name => /\.js$/.test(name)).map(name => name.replace(/\.js$/, '')).sort();
	assert.deepStrictEqual(listed.slice().sort(), files, 'the scene list and the scene files agree');
	const presets = await page.evaluate(() => SSO.get('pixelscenes').presets.map(preset => preset.values.scene));
	assert.deepStrictEqual(presets, listed, 'one gallery style for each scene');
	for (const id of listed) {
		for (const shape of [[480, 270, 1], [270, 480, 1], [270, 540, 0], [480, 270, 2]]) {
			const result = await page.evaluate(async ([id, w, h, life]) => {
				const host = document.createElement('div');
				host.style.cssText = 'position:fixed;left:0;top:0;width:' + w + 'px;height:' + h + 'px;';
				document.body.appendChild(host);
				const def = await new Promise((resolve, reject) => SSO.px.need(id, resolve, () => reject(new Error('no scene file for ' + id))));
				const api = SSO.px.start(def, host, { life: life, speed: 0 });
				for (let i = 0; i < 200 && !api.B; i++) { await new Promise(next => setTimeout(next, 20)); }
				if (!api.B) { api.stop(); host.remove(); return { baked: false }; }
				const colours = () => { const seen = new Set(), data = api.canvas.getContext('2d').getImageData(0, 0, api.canvas.width, api.canvas.height).data; for (let i = 0; i < data.length; i += 4) { seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]); } return seen.size; };
				api.advance(2);
				const first = api.canvas.toDataURL(), count = colours();
				api.advance(118);
				const later = api.canvas.toDataURL();
				const size = [api.canvas.width, api.canvas.height], rows = api.B.rows;
				api.stop(); host.remove();
				return { baked: true, size, rows, count, moved: first !== later };
			}, [id, shape[0], shape[1], shape[2]]);
			const label = id + ' at ' + shape[0] + ' x ' + shape[1] + ', life ' + shape[2];
			assert(result.baked, label + ' paints');
			assert.deepStrictEqual(result.size, [shape[0], shape[1]], label + ' is one art pixel per pixel');
			assert(result.count >= 16, label + ' is a picture (' + result.count + ' colours)');
			assert(result.moved, label + ' moves');
			assert.deepStrictEqual(errors, [], label);
		}
	}
	await page.close();
	return listed;
}

// The page as OBS loads it, then the source changes shape while it runs.
async function testPageAndResize(context, baseUrl, id) {
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=pixelscenes&scene=' + id);
	await page.waitForSelector('#sso-root canvas', { state: 'attached' });
	await page.waitForTimeout(2500);
	let now = await shown(page);
	assert.deepStrictEqual([now.w, now.h], [480, 270], 'a 16:9 source is 480 x 270 art pixels');
	assert(now.colours > 20 && now.lit > 5000, 'the picture is drawn');
	const before = await page.evaluate(() => document.querySelector('#sso-root canvas').toDataURL());
	await page.waitForTimeout(900);
	const after = await page.evaluate(() => document.querySelector('#sso-root canvas').toDataURL());
	assert.notStrictEqual(before, after, 'the picture moves');
	await page.setViewportSize({ width: 540, height: 960 });
	await page.waitForTimeout(1800);
	now = await shown(page);
	assert.deepStrictEqual([now.w, now.h], [270, 480], 'a 9:16 source is 270 x 480 art pixels');
	assert(now.low > 800, 'the tall picture reaches the bottom');
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.waitForTimeout(1500);
	now = await shown(page);
	assert.deepStrictEqual([now.cssW, now.cssH], [1280, 720], 'fills a 720p source');
	assert(now.lit > 5000, 'still drawn after changing back');
	assert.deepStrictEqual(errors, []);
	await page.close();
}

// Speed 0 is a still picture: it survives a change of shape that needs repainting, and is not redrawn after that.
async function testStillPicture(context, baseUrl, id) {
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=pixelscenes&scene=' + id + '&speed=0');
	await page.waitForSelector('#sso-root canvas', { state: 'attached' });
	await page.waitForTimeout(2200);
	await page.setViewportSize({ width: 540, height: 960 });
	await page.waitForTimeout(1800);
	const now = await shown(page);
	assert(now && now.lit > 5000 && now.colours > 20, 'a still picture is still there after a change of shape: ' + JSON.stringify(now));
	const count = await paints(page, 1000);
	assert(count <= 1, 'a still picture is not repainted (' + count + ' paints in a second)');
	assert.deepStrictEqual(errors, []);
	await page.close();
}

// Sources of every shape are covered, from a thumbnail to a banner.
async function testOddShapes(context, baseUrl, id) {
	for (const size of [[1920, 1080], [1080, 1920], [1000, 1000], [1920, 300], [300, 1200], [160, 90], [2560, 1440], [1366, 768]]) {
		const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=pixelscenes&scene=' + id, { width: size[0], height: size[1] });
		await page.waitForSelector('#sso-root canvas', { state: 'attached' });
		await page.waitForTimeout(1600);
		const now = await shown(page);
		assert(now && now.lit > 2000, size.join(' x ') + ' draws: ' + JSON.stringify(now));
		assert(now.cssW >= size[0] - 1 && now.cssH >= size[1] - 1, size.join(' x ') + ' is covered: ' + JSON.stringify(now));
		assert.deepStrictEqual(errors, [], size.join(' x '));
		await page.close();
	}
}

// OBS hides the source: no drawing. Shown again: thirty frames a second. Stopped scenes leave nothing behind, a scene
// that is not there says so each time it is asked for, and a host with no size is not painted for until it has one.
async function testHiddenStoppedAndMissing(context, baseUrl, id) {
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=pixelscenes&scene=' + id);
	await page.waitForSelector('#sso-root canvas', { state: 'attached' });
	await page.waitForTimeout(1800);
	await page.evaluate(() => window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged', { detail: { visible: false } })));
	assert.strictEqual(await paints(page, 800), 0, 'nothing is drawn while OBS hides the source');
	await page.evaluate(() => window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged', { detail: { visible: true } })));
	const count = await paints(page, 1000);
	assert(count >= 20 && count <= 34, 'about thirty frames a second when shown (' + count + ')');
	const left = await page.evaluate(async id => {
		const root = document.getElementById('sso-root');
		for (let i = 0; i < 12; i++) {
			const host = document.createElement('div');
			host.style.cssText = 'position:absolute;left:0;top:0;width:480px;height:270px;';
			root.appendChild(host);
			const engine = SSO.startEngine('px-' + id, host, {});
			await new Promise(next => setTimeout(next, i % 3 ? 30 : 250));
			engine.stop(); host.remove();
		}
		let failed = 0, again = 0;
		SSO.px.need('no-such-scene', () => {}, () => { failed++; });
		await new Promise(next => setTimeout(next, 700));
		SSO.px.need('no-such-scene', () => {}, () => { again++; });
		await new Promise(next => setTimeout(next, 700));
		const host = document.createElement('div');
		host.style.cssText = 'position:absolute;left:0;top:0;width:480px;height:270px;display:none;';
		root.appendChild(host);
		const def = await new Promise(resolve => SSO.px.need(id, resolve));
		const api = SSO.px.start(def, host, {});
		await new Promise(next => setTimeout(next, 600));
		const before = !!api.B;
		host.style.display = 'block';
		await new Promise(next => setTimeout(next, 900));
		const after = !!api.B;
		api.stop(); host.remove();
		return { canvases: document.querySelectorAll('#sso-root canvas').length, failed, again, before, after };
	}, id);
	assert.strictEqual(left.canvases, 1, 'stopped scenes leave nothing behind');
	assert.deepStrictEqual([left.failed, left.again], [1, 1], 'a missing scene reports failure each time it is asked for');
	assert.deepStrictEqual([left.before, left.after], [false, true], 'a hidden host is not painted for until it has a size');
	assert(errors.every(text => /no-such-scene/.test(text)), 'only the missing scene is reported: ' + JSON.stringify(errors));
	await page.close();
}

// The scenes are also backgrounds for the title screens: each one is offered there.
async function testBackgroundEngines(context, baseUrl, listed) {
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=pixelscenes&speed=0');
	await page.waitForSelector('#sso-root canvas', { state: 'attached' });
	const engines = await page.evaluate(() => Object.keys(SSO.ENGINES).filter(id => /^px-/.test(id)).map(id => ({ id: id.slice(3), colours: (SSO.ENGINES[id].colors || []).length })));
	assert.deepStrictEqual(engines.map(engine => engine.id).sort(), listed.slice().sort(), 'a background for each scene');
	assert(engines.every(engine => engine.colours === 3), 'each background names three colours');
	assert.deepStrictEqual(errors, []);
	await page.close();
}

async function main() {
	const { server, baseUrl } = await startServer();
	const browser = await chromium.launch({ headless: true });
	const context = await makeContext(browser);
	await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
	try {
		const listed = await testEveryScene(context, baseUrl);
		await testPageAndResize(context, baseUrl, listed[0]);
		await testStillPicture(context, baseUrl, listed[0]);
		await testOddShapes(context, baseUrl, listed[0]);
		await testHiddenStoppedAndMissing(context, baseUrl, listed[0]);
		await testBackgroundEngines(context, baseUrl, listed);
	} finally {
		await context.close();
		await browser.close();
		await new Promise(resolve => server.close(resolve));
	}
	console.log('overlay studio pixelscenes tests passed');
}

main().catch(error => {
	console.error(error.stack || error);
	process.exit(1);
});
