'use strict';

// Run: node tests/overlay-studio-retroplay.test.cjs
// The 8-bit game that plays itself (overlays/templates/retroplay.js). Nobody is at the controls, so what has to hold is
// that it never stops: every stage is reached and left, every boss is beaten, the hero keeps moving, and changing
// machine or hero in mid-stride throws nothing.
const assert = require('assert');
const { chromium } = require('playwright');
const { startServer, makeContext } = require('./tipjar-count-goals.test.cjs');

async function open(context, url, size) {
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', error => errors.push(String(error && error.stack || error)));
	page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) { errors.push(message.text()); } });
	await page.setViewportSize(size || { width: 960, height: 540 });
	await page.goto(url, { waitUntil: 'load', timeout: 15000 });
	return { page, errors };
}
// Sample the composited frame so the check also sees the GPU filter and its fallback.
async function colours(page) {
	const shot = await page.screenshot();
	return page.evaluate(async png => {
		const image = new Image();
		image.src = 'data:image/png;base64,' + png;
		await image.decode();
		const cv = document.createElement('canvas');
		cv.width = 160; cv.height = 90;
		const g = cv.getContext('2d');
		g.drawImage(image, 0, 0, cv.width, cv.height);
		const data = g.getImageData(0, 0, cv.width, cv.height).data, seen = new Set();
		for (let i = 0; i < data.length; i += 4) { seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]); }
		return seen.size;
	}, shot.toString('base64'));
}

// The page as OBS loads it: it draws, at the art-pixel size, and the picture moves.
async function testPageDraws(context, baseUrl) {
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=retroplay&rpseed=1');
	await page.waitForSelector('#sso-root canvas');
	await page.waitForTimeout(2500);
	const size = await page.evaluate(() => { const cv = document.querySelector('#sso-root canvas'); return [cv.width, cv.height]; });
	assert.deepStrictEqual(size, [320, 180], 'a 16:9 source is 320 x 180 art pixels');
	assert(await colours(page) > 12, 'the stage is drawn');
	const before = await page.evaluate(() => document.querySelector('#sso-root canvas').toDataURL());
	await page.waitForTimeout(700);
	const after = await page.evaluate(() => document.querySelector('#sso-root canvas').toDataURL());
	assert.notStrictEqual(before, after, 'the picture is moving');
	assert.deepStrictEqual(errors, []);
	await page.close();
}

// A whole tour at four times the speed, with short stages: every stage visited, bosses beaten, machines and heroes changed.
async function testTourNeverStops(context, baseUrl, size) {
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=retroplay&hud=0', size);
	await page.waitForSelector('#sso-root canvas');
	await page.evaluate(() => {
		const host = document.createElement('div');
		host.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;';
		document.body.appendChild(host);
		window.__run = SSO.rpDev.start(host, { dbg: { seed: 'tour', short: 1, fast: 4, wipe: 1 } });
	});
	const seen = { stages: new Set(), eras: new Set(), heroes: new Set(), worlds: new Set(), bosses: 0 };
	let lastKey = '', still = 0, score = 0, sawBoss = false;
	for (let i = 0; i < 280; i++) {
		await page.waitForTimeout(500);
		const s = await page.evaluate(() => {
			const G = window.__run.G, h = G.hero, b = G.boss;
			return { stage: G.stage.theme.id, net: !!G.stage.net, n: G.stageNo, era: G.era.id, hero: G.cast.id, phase: G.phase, st: h.st, x: Math.round(h.x), cam: Math.round(G.cam), hp: h.hp, score: G.score, boss: b ? b.st + ':' + Math.round(b.hp) : '', counts: [G.foes.length, G.shots.length, G.orbs.length, G.picks.length, G.parts.length, G.segs.length, G.moves.length] };
		});
		seen.stages.add(s.stage); seen.eras.add(s.era); seen.heroes.add(s.hero); seen.worlds.add(s.net);
		if (s.boss) { sawBoss = true; } else if (sawBoss) { sawBoss = false; seen.bosses++; }
		// nothing may sit still: two seconds of game time is half a second here, so eight identical readings is a hang
		const key = [s.stage, s.n, s.phase, s.st, s.x, s.cam, s.boss].join('|');
		still = key === lastKey ? still + 1 : 0;
		lastKey = key;
		assert(still < 8, 'the game stopped: ' + key);
		assert(s.hp >= 1 && s.hp <= 14, 'the hero keeps some energy');
		assert(s.score >= score, 'the score only goes up');
		score = s.score;
		s.counts.forEach((n, k) => assert(n < 400, 'list ' + k + ' is not growing without bound (' + n + ')'));
		if (seen.stages.size >= 8 && seen.bosses >= 8 && seen.eras.size >= 3 && seen.heroes.size >= 3 && seen.worlds.size >= 2) { break; }
	}
	assert.deepStrictEqual(errors, []);
	assert.strictEqual(seen.stages.size, 8, 'all eight stages are visited: ' + Array.from(seen.stages).join(' '));
	assert(seen.bosses >= 8, 'a boss is beaten at the end of every stage (' + seen.bosses + ')');
	assert(seen.eras.size >= 3, 'the machine changes as it plays');
	assert.strictEqual(seen.worlds.size, 2, 'stages take turns between the robots and the internet');
	assert(seen.heroes.size >= 3, 'the hero changes as it plays (' + seen.heroes.size + ')');
	await page.close();
}

// The fighting game: bouts end, the winner stays on, the table fills with the names from the link.
async function testFightersNeverStop(context, baseUrl, size) {
	const names = ['ALFA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO'];
	const { page, errors } = await open(context, baseUrl + '/overlays/view.html?t=retrofight&names=' + names.join(','), size);
	await page.waitForSelector('#sso-root canvas');
	await page.waitForTimeout(1500);
	assert(await colours(page) > 12, 'the arena is drawn');
	await page.evaluate(list => {
		const host = document.createElement('div');
		host.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;';
		document.body.appendChild(host);
		window.__run = SSO.rpDev.start(host, { mode: 'versus', names: list.join(','), dbg: { seed: 'fight', fast: 4 } });
	}, names);
	let lastKey = '', still = 0, fights = 0, stages = new Set(), board = {};
	for (let i = 0; i < 200; i++) {
		await page.waitForTimeout(500);
		const s = await page.evaluate(() => {
			const G = window.__run.G, V = G.vs;
			if (!V) { return null; }
			return { st: V.st, t: Math.round(V.t * 4), fights: V.fights, clock: Math.ceil(V.clock), a: [V.a.name, Math.round(V.a.hp), Math.round(V.a.x), V.a.wins], b: [V.b.name, Math.round(V.b.hp), Math.round(V.b.x), V.b.wins], board: V.board, stage: G.stage.theme.id, phase: G.phase, parts: G.parts.length, shots: V.shots.length };
		});
		if (!s) { continue; }
		const key = JSON.stringify([s.st, s.t, s.clock, s.a, s.b, s.phase]);
		still = key === lastKey ? still + 1 : 0;
		lastKey = key;
		assert(still < 8, 'the fight stopped: ' + key);
		assert(names.includes(s.a[0]) && names.includes(s.b[0]) && s.a[0] !== s.b[0], 'two different fighters from the link');
		assert(s.a[3] <= 5 && s.b[3] <= 5, 'nobody stays past five wins');
		assert(s.parts < 300 && s.shots < 20, 'nothing piles up');
		fights = s.fights; stages.add(s.stage); board = s.board;
		if (fights >= 7 && stages.size >= 2) { break; }
	}
	assert.deepStrictEqual(errors, []);
	assert(fights >= 7, 'bouts keep finishing (' + fights + ')');
	assert(stages.size >= 2, 'the place changes every third bout');
	assert.strictEqual(Object.keys(board).reduce((sum, name) => sum + board[name], 0), fights, 'the table counts every win');
	Object.keys(board).forEach(name => assert(names.includes(name), 'the table holds the names from the link: ' + name));
	await page.close();
}

// Every style in the gallery opens, and so does the game behind a "Starting soon" screen.
async function testEveryStyleOpens(context, baseUrl) {
	const { page, errors } = await open(context, baseUrl + '/overlays/index.html');
	const queries = await page.evaluate(() => {
		const def = SSO.get('retroplay'), screen = SSO.get('screen');
		const fight = SSO.get('retrofight');
		return def.presets.map(p => SSO.presetQuery(def, p)).concat(fight.presets.map(p => SSO.presetQuery(fight, p))).concat(screen.presets.filter(p => p.values.backdrop === 'bit-play').map(p => SSO.presetQuery(screen, p)));
	});
	assert(queries.length >= 12, 'styles are listed (' + queries.length + ')');
	assert.deepStrictEqual(errors, []);
	await page.close();
	for (const query of queries) {
		const view = await open(context, baseUrl + '/overlays/view.html?' + query + '&preview', { width: 480, height: 270 });
		await view.page.waitForSelector('#sso-root canvas:visible');
		await view.page.waitForTimeout(1500);
		// (a four-shade machine shows four colours)
		assert(await colours(view.page) > 2, 'style draws: ' + query);
		assert.deepStrictEqual(view.errors, [], query);
		await view.page.close();
	}
}

async function main() {
	const { server, baseUrl } = await startServer();
	const browser = await chromium.launch({ headless: true });
	const context = await makeContext(browser);
	await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
	try {
		await testPageDraws(context, baseUrl);
		await testTourNeverStops(context, baseUrl, { width: 960, height: 540 });
		// a vertical source: the arena and the plan have to work in a picture 180 art pixels wide
		await testTourNeverStops(context, baseUrl, { width: 360, height: 640 });
		await testFightersNeverStop(context, baseUrl, { width: 960, height: 540 });
		await testFightersNeverStop(context, baseUrl, { width: 360, height: 640 });
		await testEveryStyleOpens(context, baseUrl);
	} finally {
		await context.close();
		await browser.close();
		await new Promise(resolve => server.close(resolve));
	}
	console.log('overlay studio retroplay tests passed');
}

main().catch(error => {
	console.error(error.stack || error);
	process.exit(1);
});
