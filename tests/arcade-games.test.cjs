const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const GAMES = ['pegdrop', 'keepitup', 'encore', 'towerduel', 'frontrow', 'chatblocks', 'skydrop', 'streamboss', 'chatcrowd', 'podium', 'trivia', 'streambingo', 'marblerace', 'cliffclimb', 'rollcall', 'aquarium', 'groupphoto', 'lastballoon', 'snowballfight', 'trimthetree', 'fourinarow', 'musicalchairs', 'redlightgreenlight', 'grandprix', 'predictions', 'derby', 'jackpot', 'crash', 'slots', 'duel', 'cluedrop', 'sneakpeek', 'emojicharades', 'quiznight', 'petparade', 'pixelheroes', 'botsquad', 'moonwalkers', 'monstermob', 'bitbunch'];
const url = name => pathToFileURL(path.join(__dirname, '../games', name + '.html')).href;
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

// A stand-in relay socket: records what the page sends and lets the test push chat in. Nothing leaves the machine.
const fakeSocket = () => {
	window.sockets = [];
	window.WebSocket = class {
		constructor(address) { this.address = address; this.sent = []; this.readyState = 1; window.sockets.push(this); setTimeout(() => this.onopen && this.onopen({}), 0); }
		send(data) { this.sent.push(data); }
		close() {}
	};
};
async function open(name, query, size) {
	const page = await browser.newPage({ viewport: size || { width: 1080, height: 1920 } });
	page.problems = [];
	page.on('pageerror', e => page.problems.push(String(e)));
	page.on('dialog', d => { page.problems.push('dialog: ' + d.message()); d.dismiss(); });
	await page.addInitScript(fakeSocket);
	await page.route(/^https?:/, r => r.abort());
	await page.goto(url(name) + (query || ''));
	return page;
}
const say = (page, name, text, extra) => page.evaluate(([n, t, e]) => SSNArcade.say(n, t, e), [name, text, extra || {}]);
const state = (page, hook) => page.evaluate(h => window[h].state(), hook);

test('Every arcade game shows only itself: no controls, no readable text, and a demo that stays offline', async () => {
	for (const name of GAMES) {
		for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }, { width: 720, height: 1280 }]) {
			const page = await open(name, '?demo&session=never-connect&server', size);
			await page.waitForTimeout(1200);
			assert.equal(page.frames().length, 1, name + ' demo must not open the chat bridge');
			assert.equal(await page.evaluate(() => window.sockets.length), 0, name + ' demo must not open a socket');
			assert.equal(await page.locator('button, a, input, select, textarea, #connection, #controls').count(), 0, name);
			assert.equal((await page.evaluate(() => document.body.innerText)).trim(), '', name);
			assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgba(0, 0, 0, 0)', name);
			assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), name + ' must not scroll');
			assert.deepEqual(page.problems, [], name);
			await page.close();
		}
	}
});

test('Chat arrives through the relay socket or the hidden bridge, and only from them', async () => {
	let page = await open('pegdrop', '?session=fixture,second&server');
	await page.waitForFunction(() => window.sockets.length === 1 && window.sockets[0].sent.length === 1);
	assert.deepEqual(JSON.parse(await page.evaluate(() => window.sockets[0].sent[0])), { join: 'fixture', out: 2, in: 1 });
	assert.equal(page.frames().length, 1);
	await page.evaluate(() => window.sockets[0].onmessage({ data: JSON.stringify({ chatname: 'River', chatmessage: '!drop', type: 'youtube' }) }));
	assert.equal((await state(page, 'SSNPegDrop')).balls, 1);
	await page.evaluate(() => window.sockets[0].onmessage({ data: JSON.stringify({ content: { chatname: 'Milo', chatmessage: '<b>!drop</b>', type: 'twitch' } }) }));
	assert.equal((await state(page, 'SSNPegDrop')).balls, 2, 'wrapped messages and HTML chat are read as text');
	await page.close();

	page = await open('pegdrop', '?session=fixture');
	assert.equal(await page.evaluate(() => window.sockets.length), 0);
	const bridge = page.frames().find(f => f !== page.mainFrame());
	await bridge.waitForLoadState();
	await page.evaluate(() => postMessage({ dataReceived: { overlayNinja: { chatname: 'Stranger', chatmessage: '!drop', type: 'youtube' } } }, '*'));
	await page.waitForTimeout(100);
	assert.equal((await state(page, 'SSNPegDrop')).balls, 0, 'messages posted by anything but the bridge are ignored');
	await bridge.evaluate(() => parent.postMessage({ dataReceived: { overlayNinja: { chatname: 'River', chatmessage: '!drop', type: 'youtube' } } }, '*'));
	await page.waitForFunction(() => SSNPegDrop.state().balls === 1);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Chat names, messages and avatars are treated as untrusted text', async () => {
	const page = await open('encore', '');
	await say(page, '<img src=x onerror=alert(1)>Mallory', '<script>alert(2)</script> gg', { textonly: false, chatimg: 'javascript:alert(3)' });
	await say(page, 'River', 'gg', { chatimg: 'data:text/html,<script>alert(4)</script>' });
	await page.waitForFunction(() => SSNEncore.state().faces >= 1);
	assert.deepEqual(await page.evaluate(() => [document.images.length, document.scripts.length]), [0, 4], 'no image or script elements were added');
	assert.equal(await page.locator('body *:not(canvas):not(script)').count(), 0);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Peg Drop: one ball per chatter, pegs decide the slot, and a round ends with a reset', async () => {
	const page = await open('pegdrop', '?round=9');
	await say(page, 'River', 'hello everyone');
	assert.equal((await state(page, 'SSNPegDrop')).balls, 0, 'ordinary chat does not drop');
	await say(page, 'River', '!drop');
	await say(page, 'River', '!drop');
	assert.equal((await state(page, 'SSNPegDrop')).balls, 1, 'one ball in play per chatter');
	await say(page, 'Milo', '!DROP now');
	assert.equal((await state(page, 'SSNPegDrop')).balls, 2);
	await page.waitForFunction(() => { const t = SSNPegDrop.state().totals; return t.River > 0 && t.Milo > 0; }, null, { timeout: 15000 });
	const totals = (await state(page, 'SSNPegDrop')).totals;
	for (const name of ['River', 'Milo']) assert([5, 10, 15, 30, 90, 100].includes(totals[name]), name + ' scored a slot value, got ' + totals[name]);
	await page.waitForFunction(() => SSNPegDrop.state().cheering, null, { timeout: 12000 });
	await say(page, 'River', '!drop');
	assert.equal((await state(page, 'SSNPegDrop')).balls, 0, 'no drops while the winner is shown');
	await page.waitForFunction(() => { const s = SSNPegDrop.state(); return !s.cheering && !Object.keys(s.totals).length; }, null, { timeout: 12000 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Keep It Up: any message bumps the balloon, a rally counts hits, and it pops on the floor', async () => {
	const page = await open('keepitup', '', { width: 1920, height: 1080 });
	assert.deepEqual(await state(page, 'SSNKeepItUp'), { air: false, rally: 0, best: 0, jumpers: 0 });
	await page.evaluate(() => { SSNArcade.say('River', 'hi'); SSNArcade.say('River', 'hi again'); });
	assert.equal((await state(page, 'SSNKeepItUp')).jumpers, 1, 'a chatter cannot spam bumps');
	await page.waitForFunction(() => { const s = SSNKeepItUp.state(); return s.air && s.rally === 1; });
	await say(page, 'Milo', 'me too');
	await page.waitForFunction(() => SSNKeepItUp.state().rally === 2);
	await page.waitForFunction(() => { const s = SSNKeepItUp.state(); return !s.air && s.rally === 0 && s.best === 2; }, null, { timeout: 45000 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Tower Duel: chatters are split evenly, crates fall, and the first tower to the flag wins the round', async () => {
	let page = await open('towerduel', '?goal=5', { width: 1920, height: 1080 });
	const names = ['River', 'Milo', 'Nova', 'Ava', 'Echo', 'Wren', 'Zed', 'Pico'];
	await say(page, names[0], 'hi');
	assert.equal((await state(page, 'SSNTowerDuel')).falling, 1);
	for (const name of names.slice(1, 6)) await say(page, name, 'hi');
	assert.deepEqual((await state(page, 'SSNTowerDuel')).teams, [3, 3]);
	const deadline = Date.now() + 90000;
	let s, turn = 0;
	do { await say(page, names[turn++ % names.length], 'go'); await page.waitForTimeout(120); s = await state(page, 'SSNTowerDuel'); } while (!s.over && Date.now() < deadline);
	assert(s.over, 'a tower reached the flag');
	assert.equal(s.wins[0] + s.wins[1], 1);
	assert.deepEqual(s.teams, [4, 4], 'late joiners keep the teams level');
	await page.waitForFunction(() => { const t = SSNTowerDuel.state(); return !t.over && t.blocks[0] + t.blocks[1] === 0; }, null, { timeout: 12000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('towerduel', '?command=!build', { width: 1920, height: 1080 });
	await say(page, 'River', 'hello');
	assert.deepEqual((await state(page, 'SSNTowerDuel')).teams, [0, 0], 'with a command set, ordinary chat is left alone');
	await say(page, 'River', '!build');
	assert.equal((await state(page, 'SSNTowerDuel')).falling, 1);
	await page.close();
});

test('Front Row: first message takes a seat, the house caps at its seats, and the countdown finishes', async () => {
	const page = await open('frontrow', '?minutes=0.06', { width: 1920, height: 1080 });
	for (const name of ['River', 'Milo', 'Nova', 'River']) await say(page, name, 'hi');
	let s = await state(page, 'SSNFrontRow');
	assert.equal(s.seated, 3);
	assert.equal(s.done, false);
	await page.evaluate(n => { for (let i = 0; i < n + 5; i++) SSNArcade.say('Guest' + i, 'hi'); }, s.seats);
	s = await state(page, 'SSNFrontRow');
	assert.equal(s.seated, s.seats, 'a full house swaps seats instead of overflowing');
	await page.waitForFunction(() => SSNFrontRow.state().done, null, { timeout: 8000 });
	await page.setViewportSize({ width: 1080, height: 1920 });
	await page.waitForFunction(() => { const t = SSNFrontRow.state(); return t.seated <= t.seats; });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Encore: each chatter launches a rocket and a crowd sets off the finale', async () => {
	const page = await open('encore', '?crowd=3', { width: 1920, height: 1080 });
	await page.evaluate(() => { SSNArcade.say('River', 'gg'); SSNArcade.say('River', 'gg'); });
	assert.equal((await state(page, 'SSNEncore')).rockets, 1, 'one rocket per chatter at a time');
	await say(page, 'Milo', 'thanks!');
	assert.equal((await state(page, 'SSNEncore')).finale, false);
	await say(page, 'Nova', 'bye');
	assert.equal((await state(page, 'SSNEncore')).finale, true);
	await page.waitForFunction(() => SSNEncore.state().faces >= 3, null, { timeout: 5000 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Kit: members-only mode, burst spreading and season stars', async () => {
	let page = await open('pegdrop', '?membersonly');
	await say(page, 'River', '!drop');
	assert.equal((await state(page, 'SSNPegDrop')).balls, 0, 'a non-member is left out');
	await say(page, 'Milo', '!drop', { membership: 'Member' });
	await say(page, 'Nova', '!drop', { hasDonation: '$2.00' });
	assert.equal((await state(page, 'SSNPegDrop')).balls, 2, 'members and paid messages take part');
	await page.close();

	page = await open('encore', '');
	const counts = await page.evaluate(async () => {
		let seen = 0;
		SSNArcade.onChat(() => { seen++; });
		await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
		for (let i = 0; i < 400; i++) SSNArcade.say('Guest' + i, 'hi');
		const first = seen;
		await new Promise(r => setTimeout(r, 1500));
		return [first, seen];
	});
	assert(counts[0] <= 150, 'a burst is not handled all in one frame, got ' + counts[0]);
	assert.equal(counts[1], 400, 'and every message is still delivered');
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('pegdrop', '?round=8');
	await say(page, 'River', '!drop');
	await page.waitForFunction(() => SSNPegDrop.state().cheering, null, { timeout: 20000 });
	const season = await page.evaluate(() => SSNSeason.list());
	assert.equal(season.length, 1);
	assert.deepEqual([season[0].name, season[0].stars, season[0].wins], ['River', 5, 1]);
	assert.equal(await page.evaluate(() => { SSNSeason.add('__proto__', 'Sneaky', 'javascript:alert(1)', 3, false); return SSNSeason.list().filter(e => e.name === 'Sneaky').map(e => e.img + '|' + e.stars).join(); }), '|3', 'odd keys and unsafe picture links are stored safely');
	await page.close();

	page = await open('pegdrop', '?demo&season=12');
	await page.waitForTimeout(600);
	assert.deepEqual(await page.evaluate(() => { SSNArcade.award(SSNArcade.player('demo:x', 'X'), 5, true); return SSNSeason.list(); }), [], 'demo play never writes season stars');
	await page.close();
});

test('Stream Boss: chat chips away, a tip hits hard, and the final blow crowns the next boss', async () => {
	let page = await open('streamboss', '?hp=500', { width: 1920, height: 1080 });
	assert.deepEqual(await state(page, 'SSNStreamBoss').then(s => [s.boss, s.hp, s.max, s.phase]), [null, 500, 500, 'fight']);
	await page.evaluate(() => { SSNArcade.say('River', 'hit'); SSNArcade.say('River', 'hit again'); });
	assert.equal((await state(page, 'SSNStreamBoss')).shots, 1, 'one hit per chatter per second');
	await page.waitForFunction(() => { const s = SSNStreamBoss.state(); return s.hp < 500 && s.hp >= 440 && s.fighters === 1; });
	const before = (await state(page, 'SSNStreamBoss')).hp;
	await say(page, 'Milo', 'take this', { hasDonation: '$2.00', donoValue: 2 });
	await page.waitForFunction(hp => SSNStreamBoss.state().hp <= hp - 230, before);
	assert.deepEqual((await state(page, 'SSNStreamBoss')).top, ['Milo', 'River']);
	await page.close();

	page = await open('streamboss', '?hp=50', { width: 1080, height: 1920 });
	for (const name of ['River', 'Milo', 'Nova', 'Ava', 'Echo', 'Wren']) await say(page, name, 'hit');
	await page.waitForFunction(() => SSNStreamBoss.state().defeated === 1, null, { timeout: 8000 });
	await page.waitForFunction(() => { const s = SSNStreamBoss.state(); return s.phase === 'fight' && s.hp === 50 && s.boss; }, null, { timeout: 8000 });
	const boss = (await state(page, 'SSNStreamBoss')).boss;
	assert(['River', 'Milo', 'Nova', 'Ava', 'Echo', 'Wren'].includes(boss), 'the chatter who landed the final blow is the boss');
	const other = boss === 'River' ? 'Milo' : 'River';
	await page.waitForTimeout(1100);
	await say(page, other, 'hit');
	await page.waitForFunction(() => SSNStreamBoss.state().hp < 50);
	const hurt = (await state(page, 'SSNStreamBoss')).hp;
	await say(page, boss, 'not today');
	await page.waitForFunction(hp => SSNStreamBoss.state().hp > hp, hurt);
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual([stars[0].name, stars[0].stars, stars[0].wins], [boss, 5, 1]);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Chat Crowd: chatters appear, obey commands, duel, and a full street swaps people out', async () => {
	const page = await open('chatcrowd', '?max=6', { width: 1920, height: 1080 });
	await say(page, 'River', 'hello');
	await say(page, 'River', 'still me');
	assert.equal((await state(page, 'SSNChatCrowd')).crowd, 1);
	await page.waitForFunction(() => SSNChatCrowd.state().acts[0] !== 'enter');
	await say(page, 'River', '!jump');
	assert.deepEqual((await state(page, 'SSNChatCrowd')).acts, ['jump']);
	await say(page, 'Milo', 'hi');
	await page.waitForFunction(() => SSNChatCrowd.state().acts.every(a => a === 'walk' || a === 'idle'), null, { timeout: 8000 });
	await say(page, 'Milo', '!duel river');
	await page.waitForFunction(() => SSNChatCrowd.state().duels === 1, null, { timeout: 15000 });
	assert.equal((await page.evaluate(() => SSNSeason.list())).length, 1, 'the duel winner earns a star');
	await say(page, 'River', '<img src=x onerror=alert(1)> !dance');
	for (const name of ['Nova', 'Ava', 'Echo', 'Wren', 'Zed', 'Pico']) await say(page, name, 'hi');
	assert.equal((await state(page, 'SSNChatCrowd')).crowd, 6, 'never more than the cap');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Winners\' Podium: ranks the season, follows changes and answers !stars', async () => {
	const page = await open('podium', '?top=5', { width: 1920, height: 1080 });
	assert.deepEqual((await state(page, 'SSNPodium')).rows, []);
	await page.evaluate(() => { [['a', 'Ava', 9], ['b', 'Bento', 14], ['c', 'Echo', 3], ['demo:river', 'River', 7], ['e', 'Fig', 1], ['f', 'Koda', 2]].forEach(e => SSNSeason.add(e[0], e[1], '', e[2], false)); });
	assert.deepEqual((await state(page, 'SSNPodium')).rows.map(r => r.name + ' ' + r.stars), ['Bento 14', 'Ava 9', 'River 7', 'Echo 3', 'Koda 2']);
	await page.evaluate(() => SSNSeason.add('demo:river', 'River', '', 10, true));
	assert.equal((await state(page, 'SSNPodium')).rows[0].name, 'River');
	await say(page, 'River', '!stars');
	assert.deepEqual(await state(page, 'SSNPodium').then(s => [s.showing, s.showingStars, s.showingRank]), ['River', 17, 1]);
	await say(page, 'Stranger', '!stars');
	assert.deepEqual(await state(page, 'SSNPodium').then(s => [s.showing, s.showingStars, s.showingRank]), ['Stranger', 0, 0]);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Game Rotation: plays the list in turn, hands its options to each game, and lets chat vote', async () => {
	let page = await open('rotation', '?games=pegdrop,bogus,encore,rotation,pegdrop&every=0.25&scale=0.8', { width: 1920, height: 1080 });
	let s = await state(page, 'SSNRotation');
	assert.deepEqual([s.list, s.game, s.voting], [['pegdrop', 'encore'], 'pegdrop', false]);
	assert.equal(await page.locator('iframe').first().getAttribute('src'), 'pegdrop.html?scale=0.8', 'the game gets the page options but not the rotation\'s own');
	assert.equal(await page.locator('canvas').count(), 0, 'no vote panel unless asked');
	await page.waitForFunction(() => SSNRotation.state().game === 'encore', null, { timeout: 25000 });
	await page.waitForFunction(() => document.querySelectorAll('iframe').length === 1 && document.querySelector('iframe').style.opacity === '1', null, { timeout: 8000 });
	assert.equal(await page.locator('iframe').first().getAttribute('src'), 'encore.html?scale=0.8');
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('rotation', '?vote&games=pegdrop,encore,towerduel,keepitup&every=0.5', { width: 1080, height: 1920 });
	await page.waitForFunction(() => SSNRotation.state().voting, null, { timeout: 15000 });
	s = await state(page, 'SSNRotation');
	assert.equal(s.options.length, 3);
	assert(!s.options.includes(s.game), 'the game on screen is not offered again');
	await say(page, 'River', '2');
	await say(page, 'Milo', '!vote 2');
	await say(page, 'Nova', '1');
	await say(page, 'Nova', '3');
	await say(page, 'Ava', '2nd place for me');
	assert.deepEqual((await state(page, 'SSNRotation')).votes, [0, 2, 1], 'one vote each, changeable, and only a bare number counts');
	await page.waitForFunction(want => SSNRotation.state().game === want, s.options[1], { timeout: 40000 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

// Card games that have a drawn scene: chat goes in through the page's own bridge, the scene reports what it shows.
async function openScene(name, query, size) {
	const page = await browser.newPage({ viewport: size || { width: 1920, height: 1080 } });
	page.problems = [];
	page.on('pageerror', e => page.problems.push(String(e)));
	await page.addInitScript(fakeSocket);
	// window.skew moves the page's clock forward so a timed round can be finished at once.
	await page.addInitScript(() => { const real = Date.now.bind(Date); window.skew = 0; Date.now = () => real() + window.skew; });
	await page.route(/^https?:/, r => r.abort());
	await page.goto(url(name) + query);
	return page;
}
async function bridgeOf(page) {
	const bridge = page.frames().find(f => f !== page.mainFrame());
	await bridge.waitForLoadState();
	return (name, text, extra) => bridge.evaluate(([n, t, e]) => parent.postMessage({ dataReceived: { overlayNinja: Object.assign({ chatname: n, chatmessage: t, type: 'youtube', textonly: true }, e) } }, '*'), [name, text, extra || {}]);
}

test('Tug of War scene: shows the match the engine runs and keeps the card only for screen readers', async () => {
	let page = await openScene('tugofwar', '?session=fixture');
	const send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNTugScene'), { phase: 'waiting', flag: 0, teams: [0, 0], heaves: 0, prompt: '' });
	for (const name of ['River', 'Milo', 'Nova', 'Ava']) await send(name, '!join', { chatimg: 'javascript:alert(1)' });
	await page.waitForFunction(() => { const s = SSNTugScene.state(); return s.phase === 'active' && s.teams[0] === 2 && s.teams[1] === 2 && s.prompt; });
	const prompt = (await state(page, 'SSNTugScene')).prompt;
	const answer = /=/.test(prompt) ? String(Function('return ' + prompt.replace(/×/g, '*').replace(/=.*$/, ''))()) : prompt.toLowerCase();
	await send('River', 'not the answer');
	await send('River', answer);
	await send('River', answer);
	await page.waitForFunction(() => SSNTugScene.state().heaves === 1);
	assert.equal(Math.abs((await state(page, 'SSNTugScene')).flag), 1, 'one tug per player per prompt');
	const card = await page.evaluate(() => { const r = document.querySelector('.shell').getBoundingClientRect(); return { w: r.width, h: r.height, pulls: +document.getElementById('team-pulls-0').textContent + +document.getElementById('team-pulls-1').textContent, players: document.getElementById('participants').textContent, canvases: document.querySelectorAll('canvas').length, bg: getComputedStyle(document.body).backgroundColor, controls: document.querySelectorAll('button, a, input, select, textarea').length }; });
	assert.deepEqual(card, { w: 1, h: 1, pulls: 1, players: '4', canvases: 1, bg: 'rgba(0, 0, 0, 0)', controls: 0 });
	assert.equal(await page.evaluate(() => window.sockets.length), 0, 'the scene opens no connection of its own');
	assert.equal(page.frames().length, 2, 'only the page\'s one chat bridge');
	assert.deepEqual(page.problems, []);
	await page.close();

	for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
		page = await openScene('tugofwar', '?demo&session=never-connect&server', size);
		await page.waitForFunction(() => { const s = SSNTugScene.state(); return s.teams[0] + s.teams[1] >= 12 && s.heaves > 2; }, null, { timeout: 20000 });
		assert.equal(page.frames().length, 1, 'demo stays offline');
		assert.equal(await page.evaluate(() => window.sockets.length), 0);
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'must not scroll');
		assert.deepEqual(page.problems, []);
		await page.close();
	}
});

test('Rock Paper Showdown and Minority Club scenes: faces gather under each choice and the engine picks the winners', async () => {
	let page = await openScene('minorityclub', '?session=fixture');
	let send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNPartyScene'), { mode: 'minority', phase: 'waiting', groups: [0, 0, 0], status: [0, 0, 0], left: 0 });
	await send('River', '!pick sun');
	await send('Milo', '!pick sun');
	await send('Nova', '!pick moon');
	await send('Ava', 'pick star please');
	await page.waitForFunction(() => SSNPartyScene.state().groups.join() === '2,1,0');
	assert.equal((await state(page, 'SSNPartyScene')).phase, 'active');
	await page.waitForTimeout(1100);
	await send('River', '!pick star');
	await page.waitForFunction(() => SSNPartyScene.state().groups.join() === '1,1,1', null, { timeout: 5000 });
	assert.equal(await page.evaluate(() => document.querySelector('.shell').getBoundingClientRect().width), 1, 'the old card is not shown');
	assert.equal(page.frames().length, 2);
	assert.deepEqual(page.problems, []);
	await page.close();

	for (const name of ['rockpapershowdown', 'minorityclub']) for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
		page = await openScene(name, '?demo&session=never-connect&server', size);
		await page.waitForFunction(() => { const g = SSNPartyScene.state().groups; return g[0] + g[1] + g[2] >= 8; }, null, { timeout: 20000 });
		assert.equal(page.frames().length, 1, name + ' demo stays offline');
		assert.equal(await page.evaluate(() => window.sockets.length), 0);
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), name + ' must not scroll');
		assert.deepEqual(page.problems, [], name);
		await page.close();
	}

	// A whole showdown round, sped up: three throws, then the result marks one winner, one draw and one loser.
	page = await openScene('rockpapershowdown', '?session=fixture');
	send = await bridgeOf(page);
	await send('River', '!throw rock');
	await send('Milo', '!throw paper');
	await send('Nova', '!throw scissors');
	await page.waitForFunction(() => SSNPartyScene.state().groups.join() === '1,1,1');
	await page.evaluate(() => { window.skew = 31000; });
	await page.waitForFunction(() => SSNPartyScene.state().phase === 'result');
	assert.deepEqual((await state(page, 'SSNPartyScene')).status.slice().sort(), [-1, 0, 1]);
	assert.equal((await page.evaluate(() => SSNSeason.list())).length, 1, 'only the winning throw earns stars');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Meteor Shield scene: held shields stop meteors, a gap lets one through, and the hull shows it', async () => {
	let page = await openScene('meteorshield', '?session=fixture');
	const send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNShieldScene').then(s => [s.phase, s.wave, s.hull, s.held, s.threats]), ['waiting', 1, 6, [0, 0, 0], [1, 0, 0]]);
	await send('River', '!shield red');
	await page.waitForFunction(() => { const s = SSNShieldScene.state(); return s.phase === 'active' && s.held[0] === 1 && s.meteors === 1; });
	await page.evaluate(() => { window.skew = 12500; });
	await page.waitForFunction(() => { const s = SSNShieldScene.state(); return s.wave === 2 && s.hull === 6 && s.blasts >= 1; }, null, { timeout: 8000 });
	assert.deepEqual((await state(page, 'SSNShieldScene')).threats, [0, 1, 0], 'the next wave comes down another lane');
	await page.evaluate(() => { window.skew = 25000; });
	await page.waitForFunction(() => { const s = SSNShieldScene.state(); return s.wave === 3 && s.hull === 5; }, null, { timeout: 8000 });
	assert.equal(await page.evaluate(() => document.querySelector('.shell').getBoundingClientRect().width), 1, 'the old card is not shown');
	assert.deepEqual(page.problems, []);
	await page.close();

	for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
		page = await openScene('meteorshield', '?demo&session=never-connect&server', size);
		await page.waitForFunction(() => { const s = SSNShieldScene.state(); return s.held[0] + s.held[1] + s.held[2] >= 4; }, null, { timeout: 20000 });
		assert.equal(page.frames().length, 1, 'demo stays offline');
		assert.equal(await page.evaluate(() => window.sockets.length), 0);
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'must not scroll');
		assert.deepEqual(page.problems, []);
		await page.close();
	}
});

test('Beacon Relay and Crew Kitchen scenes: every accepted pass and ingredient is shown with the chatter who did it', async () => {
	let page = await openScene('beaconrelay', '?session=fixture');
	let send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNRelayScene'), { phase: 'waiting', steps: 0, keepers: 0, running: false, lit: null });
	await send('River', '!pass');
	await page.waitForFunction(() => { const s = SSNRelayScene.state(); return s.phase === 'active' && s.steps === 1 && s.keepers === 1; });
	await send('River', '!pass');
	await page.waitForTimeout(400);
	assert.equal((await state(page, 'SSNRelayScene')).steps, 1, 'the same chatter cannot pass twice in a row');
	await send('Milo', '!pass');
	await page.waitForFunction(() => { const s = SSNRelayScene.state(); return s.steps === 2 && s.keepers === 2; });
	assert.equal(await page.evaluate(() => document.querySelector('.shell').getBoundingClientRect().width), 1);
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await openScene('crewkitchen', '?session=fixture');
	send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNKitchenScene').then(s => [s.phase, s.served, s.stock, s.adds]), ['waiting', 0, [0, 0, 0], 0]);
	const words = await page.evaluate(() => Array.from(document.querySelectorAll('.shell code, .shell [id]')).map(e => e.textContent).join(' ').match(/!cook ([a-z]+)/g));
	assert(words && words.length, 'the hidden card still names the ingredients');
	const first = words[0];
	await send('River', 'cook nothing');
	await send('River', first);
	await send('Milo', first);
	await send('Nova', first);
	await page.waitForFunction(() => { const s = SSNKitchenScene.state(); return s.phase === 'active' && s.adds === 2 && s.stock.indexOf(2) >= 0 && s.cooks === 1; });
	assert.equal(await page.evaluate(() => document.querySelector('.shell').getBoundingClientRect().width), 1);
	assert.deepEqual(page.problems, []);
	await page.close();

	for (const name of ['beaconrelay', 'crewkitchen']) for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
		page = await openScene(name, '?demo&session=never-connect&server', size);
		await page.waitForFunction(() => (window.SSNRelayScene ? SSNRelayScene.state().steps >= 4 : SSNKitchenScene.state().adds >= 4), null, { timeout: 20000 });
		assert.equal(page.frames().length, 1, name + ' demo stays offline');
		assert.equal(await page.evaluate(() => window.sockets.length), 0);
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), name + ' must not scroll');
		assert.deepEqual(page.problems, [], name);
		await page.close();
	}
});

test('Trivia: one answer each, only the right letter scores, and packs can be chosen', async () => {
	const page = await open('trivia', '?time=8&rounds=3&pack=animals,nosuchpack', { width: 1920, height: 1080 });
	await page.waitForFunction(() => SSNTrivia.state().phase === 'ask', null, { timeout: 10000 });
	let s = await state(page, 'SSNTrivia');
	assert.deepEqual([s.number, s.of, s.pack, s.answered, s.correct], [1, 3, 'animals', 0, ''], 'the answer is not exposed while the question is open');
	await say(page, 'River', 'a');
	await say(page, 'River', 'b');
	await say(page, 'Milo', 'B');
	await say(page, 'Nova', '3');
	await say(page, 'Ava', '!d');
	await say(page, 'Echo', 'a and b');
	await say(page, 'Wren', 'hello');
	assert.equal((await state(page, 'SSNTrivia')).answered, 4, 'a bare letter or number is an answer; a sentence is not');
	await page.waitForFunction(() => SSNTrivia.state().phase === 'reveal', null, { timeout: 15000 });
	s = await state(page, 'SSNTrivia');
	assert.match(s.correct, /^[abcd]$/);
	await page.waitForFunction(() => Object.keys(SSNTrivia.state().scores).some(name => SSNTrivia.state().scores[name] > 0), null, { timeout: 8000 });
	s = await state(page, 'SSNTrivia');
	const right = { a: 'River', b: 'Milo', c: 'Nova', d: 'Ava' }[s.correct];
	const scored = Object.keys(s.scores).filter(name => s.scores[name] > 0);
	assert.deepEqual(scored, [right], 'only the chatter whose first answer was right scores');
	assert(s.scores[right] >= 100 && s.scores[right] <= 200, 'points are 100 plus a speed bonus, got ' + s.scores[right]);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Last Balloon: chat votes letters in, wrong ones pop balloons, and the star of a word rides next', async () => {
	let page = await open('lastballoon', '?words=food:pizza&turn=2&lives=3', { width: 1920, height: 1080 });
	await page.waitForFunction(() => SSNLastBalloon.state().phase === 'play', null, { timeout: 10000 });
	let s = await state(page, 'SSNLastBalloon');
	assert.deepEqual([s.pattern, s.clue, s.lives, s.balloons, s.keys, s.rider, s.answer], ['_____', 'food', 3, 3, 26, null, ''], 'the answer is not exposed while the word is open');
	await say(page, 'River', 'p');
	await say(page, 'River', 'P');
	await say(page, 'Milo', '!p');
	await say(page, 'Nova', 'q');
	await say(page, 'Ava', 'pq');
	await say(page, 'Echo', 'hello there');
	await say(page, 'Wren', '7');
	assert.deepEqual((await state(page, 'SSNLastBalloon')).votes, { P: 2, Q: 1 }, 'one vote each, and only a bare letter is a vote');
	await say(page, 'Nova', 'p');
	assert.deepEqual((await state(page, 'SSNLastBalloon')).votes, { P: 3 }, 'a vote can be moved');
	await page.waitForFunction(() => SSNLastBalloon.state().pattern === 'P____', null, { timeout: 8000 });
	s = await state(page, 'SSNLastBalloon');
	assert.deepEqual([s.used, s.lives, s.votes, s.scores], ['P', 3, {}, { River: 10, Milo: 10, Nova: 10 }]);
	await say(page, 'River', 'p');
	assert.deepEqual((await state(page, 'SSNLastBalloon')).votes, {}, 'a played letter cannot be voted for again');
	await say(page, 'Milo', 'x');
	await page.waitForFunction(() => { const t = SSNLastBalloon.state(); return t.used === 'PX' && t.lives === 2 && t.balloons === 2; }, null, { timeout: 8000 });
	await say(page, 'River', 'z');
	await page.waitForFunction(() => SSNLastBalloon.state().pattern === 'P_ZZ_', null, { timeout: 8000 });
	assert.equal((await state(page, 'SSNLastBalloon')).scores.River, 30, 'ten points for each tile a letter turns over');
	await say(page, 'Ava', 'Pizza!');
	s = await state(page, 'SSNLastBalloon');
	assert.deepEqual([s.phase, s.pattern, s.answer, s.scores.Ava, s.wins], ['won', 'PIZZA', 'pizza', 100, 1], 'typing the whole word solves it');
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual([stars[0].name, stars[0].stars, stars[0].wins], ['Ava', 5, 1]);
	assert.deepEqual(stars.map(e => e.stars), [5, 3, 2, 1], 'the top three of the word, then one star for taking part');
	await say(page, 'River', 'i');
	assert.deepEqual((await state(page, 'SSNLastBalloon')).votes, {}, 'no votes while the result is shown');
	await page.waitForFunction(() => { const t = SSNLastBalloon.state(); return t.word === 2 && t.phase === 'play' && t.rider === 'Ava' && t.lives === 3 && t.balloons === 3 && t.used === '' && t.pattern === '_____'; }, null, { timeout: 20000 });
	// Votes sent while a letter is still being played wait for the next turn.
	for (const letter of ['Q', 'X', 'J']) { await say(page, 'Milo', letter.toLowerCase()); await page.waitForFunction(l => SSNLastBalloon.state().used.includes(l), letter, { timeout: 8000 }); }
	await page.waitForFunction(() => { const t = SSNLastBalloon.state(); return t.phase === 'lost' && t.balloons === 0 && t.answer === 'pizza' && t.losses === 1; }, null, { timeout: 8000 });
	await page.waitForFunction(() => { const t = SSNLastBalloon.state(); return t.word === 3 && t.phase === 'play' && t.rider === null && t.balloons === 3; }, null, { timeout: 20000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	// The host's own words: accents fold onto plain letters, unusable entries are dropped, and a command can be required.
	const e1 = String.fromCharCode(233), e2 = String.fromCharCode(232);
	page = await open('lastballoon', '?command=!guess&words=' + encodeURIComponent('caf' + e1 + ' cr' + e2 + 'me,x,' + 'a'.repeat(40)));
	await page.waitForFunction(() => SSNLastBalloon.state().phase === 'play', null, { timeout: 10000 });
	s = await state(page, 'SSNLastBalloon');
	assert.deepEqual([s.pattern, s.keys, s.clue], ['____ _____', 26, '']);
	await say(page, 'River', 'e');
	assert.deepEqual((await state(page, 'SSNLastBalloon')).votes, {}, 'with a command set, a bare letter is left alone');
	await say(page, 'River', '!guess ' + e1);
	assert.deepEqual((await state(page, 'SSNLastBalloon')).votes, { E: 1 });
	await page.waitForFunction(() => SSNLastBalloon.state().used === 'E', null, { timeout: 8000 });
	assert.equal((await state(page, 'SSNLastBalloon')).pattern, '___' + e1.toUpperCase() + ' __' + e2.toUpperCase() + '_E');
	await say(page, 'Milo', '!skip');
	assert.equal((await state(page, 'SSNLastBalloon')).phase, 'play', 'only a moderator can skip a word');
	await say(page, 'Milo', '!skip', { mod: true });
	s = await state(page, 'SSNLastBalloon');
	assert.deepEqual([s.phase, s.lives, s.answer], ['lost', 6, 'caf' + e1 + ' cr' + e2 + 'me'], 'a skipped word shows its answer and nobody is dunked');
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('lastballoon', '?pack=animals,nosuchpack&words=x,1234', { width: 720, height: 1280 });
	await page.waitForFunction(() => SSNLastBalloon.state().phase === 'play', null, { timeout: 10000 });
	assert.equal((await state(page, 'SSNLastBalloon')).clue, 'Animal', 'with no usable words of its own the page plays the chosen packs');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Stream Bingo: callers stamp a square together, a moderator stamps at once, and a line is a bingo', async () => {
	const page = await open('streambingo', '?votes=2', { width: 1920, height: 1080 });
	await page.waitForFunction(() => !SSNStreamBingo.state().dealing, null, { timeout: 10000 });
	assert.deepEqual(await state(page, 'SSNStreamBingo').then(s => [s.card, s.stamped, s.bingos]), [1, [13], 0]);
	await say(page, 'River', '7');
	await say(page, 'River', '7');
	await say(page, 'River', '8');
	await say(page, 'Echo', '26');
	await say(page, 'Echo', 'seven');
	assert.deepEqual((await state(page, 'SSNStreamBingo')).pending, { 7: 1 }, 'one call per chatter per square, and one call every five seconds');
	await say(page, 'Milo', '!bingo 7');
	assert.deepEqual((await state(page, 'SSNStreamBingo')).stamped.slice().sort((a, b) => a - b), [7, 13]);
	for (const n of [11, 12, 14]) await say(page, 'Nova', String(n), { mod: true });
	assert.equal((await state(page, 'SSNStreamBingo')).bingos, 0);
	await say(page, 'Nova', '15', { mod: true });
	const s = await state(page, 'SSNStreamBingo');
	assert.equal(s.bingos, 1, 'the middle row is complete (the centre square is free)');
	assert.deepEqual(s.stamped.slice().sort((a, b) => a - b), [7, 11, 12, 13, 14, 15]);
	await page.waitForFunction(() => { const t = SSNStreamBingo.state(); return t.card === 2 && !t.dealing && t.stamped.length === 1; }, null, { timeout: 25000 });
	assert.equal((await page.evaluate(() => SSNSeason.list())).length >= 1, true, 'the callers on the winning line earn stars');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Marble Race: one marble per chatter, late joiners queue, and a race always produces a winner', async () => {
	const page = await open('marblerace', '?lobby=10', { width: 1080, height: 1920 });
	assert.deepEqual(await state(page, 'SSNMarbleRace').then(s => [s.phase, s.marbles, s.queued, s.winner]), ['idle', 0, 0, null]);
	await say(page, 'River', 'hello');
	assert.equal((await state(page, 'SSNMarbleRace')).phase, 'idle', 'ordinary chat does not join');
	await say(page, 'River', '!play');
	await say(page, 'River', '!play');
	await say(page, 'Milo', 'PLAY');
	let s = await state(page, 'SSNMarbleRace');
	assert.deepEqual([s.phase, s.marbles], ['lobby', 2]);
	assert(s.secs > 0 && s.secs <= 10);
	await page.waitForFunction(() => SSNMarbleRace.state().phase === 'race', null, { timeout: 20000 });
	await say(page, 'Nova', '!play');
	assert.deepEqual(await state(page, 'SSNMarbleRace').then(t => [t.marbles, t.queued]), [2, 1], 'a join during the race waits for the next one');
	await page.waitForFunction(() => SSNMarbleRace.state().phase === 'results', null, { timeout: 100000 });
	s = await state(page, 'SSNMarbleRace');
	assert(['River', 'Milo'].includes(s.winner), 'a racer won, got ' + s.winner);
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual([stars[0].name, stars[0].stars, stars[0].wins], [s.winner, 5, 1]);
	await page.waitForFunction(() => { const t = SSNMarbleRace.state(); return t.phase === 'lobby' && t.marbles === 1 && t.queued === 0; }, null, { timeout: 30000 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Cliff Climb: every message is a hop, the walls stay balanced, and the first to the flag wins the round', async () => {
	const page = await open('cliffclimb', '?goal=8', { width: 1920, height: 1080 });
	assert.deepEqual(await state(page, 'SSNCliffClimb').then(s => [s.climbers, s.leader, s.top, s.summited, s.over, s.round]), [[0, 0], null, 0, 0, false, 1]);
	await page.evaluate(() => { SSNArcade.say('River', 'up'); SSNArcade.say('River', 'up again'); });
	let s = await state(page, 'SSNCliffClimb');
	assert.equal(s.climbers[0] + s.climbers[1], 1);
	assert.equal(s.top, 1, 'a chatter cannot spam hops');
	for (const name of ['Milo', 'Nova', 'Ava']) await say(page, name, 'climbing');
	assert.deepEqual((await state(page, 'SSNCliffClimb')).climbers, [2, 2]);
	const deadline = Date.now() + 60000;
	do { await say(page, 'River', 'go'); await page.waitForTimeout(450); s = await state(page, 'SSNCliffClimb'); } while (!s.summited && Date.now() < deadline);
	assert.equal(s.summited >= 1, true, 'someone reached the flag');
	await page.waitForFunction(() => SSNCliffClimb.state().over, null, { timeout: 15000 });
	await page.waitForFunction(() => { const t = SSNCliffClimb.state(); return t.round === 2 && !t.over && t.top === 0; }, null, { timeout: 20000 });
	assert.equal((await page.evaluate(() => SSNSeason.list()))[0].name, 'River');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Roll Call, Chat Aquarium and Group Photo: one place per chatter, members marked, tips and photos happen', async () => {
	let page = await open('rollcall', '?minutes=0.06', { width: 1920, height: 1080 });
	let s = await state(page, 'SSNRollCall');
	assert.deepEqual([s.faces, s.done, s.members], [0, false, 0]);
	assert(s.cells >= 100 && s.left > 0 && s.left <= 4);
	await say(page, 'River', 'hello');
	await say(page, 'River', 'hello again');
	await say(page, 'Milo', 'hi', { membership: 'Member' });
	assert.deepEqual(await state(page, 'SSNRollCall').then(t => [t.faces, t.members]), [2, 1]);
	await page.waitForFunction(() => { const t = SSNRollCall.state(); return t.done && t.left === 0; }, null, { timeout: 10000 });
	await page.setViewportSize({ width: 1080, height: 1920 });
	await page.waitForFunction(() => SSNRollCall.state().faces === 2);
	assert.deepEqual(page.problems, []);
	await page.close();
	page = await open('rollcall', '');
	assert.equal((await state(page, 'SSNRollCall')).left, -1, 'no countdown unless asked');
	await page.close();

	page = await open('aquarium', '?minutes=2', { width: 1920, height: 1080 });
	assert.deepEqual(await state(page, 'SSNAquarium').then(t => [t.fish, t.feeding, t.members]), [0, false, 0]);
	await say(page, 'River', 'brb');
	await say(page, 'River', 'back');
	await say(page, 'Milo', 'hi', { membership: 'Member' });
	s = await state(page, 'SSNAquarium');
	assert.deepEqual([s.fish, s.members, s.feeding], [2, 1, false]);
	assert(s.left > 100 && s.left <= 120);
	await say(page, 'Nova', 'for the fish', { hasDonation: '$3.00', donoValue: 3 });
	await page.waitForFunction(() => { const t = SSNAquarium.state(); return t.feeding && t.fish === 3; }, null, { timeout: 5000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('groupphoto', '?crowd=3&every=600', { width: 1920, height: 1080 });
	assert.deepEqual(await state(page, 'SSNGroupPhoto').then(t => [t.people, t.photos, t.prints, t.counting]), [0, 0, 0, false]);
	await say(page, 'River', 'bye');
	await say(page, 'River', 'bye again');
	await say(page, 'Milo', 'gg');
	assert.deepEqual(await state(page, 'SSNGroupPhoto').then(t => [t.people, t.photos]), [2, 0]);
	await say(page, 'Nova', 'thanks');
	await page.waitForFunction(() => SSNGroupPhoto.state().counting, null, { timeout: 15000 });
	await page.waitForFunction(() => { const t = SSNGroupPhoto.state(); return t.photos === 1 && t.prints === 1; }, null, { timeout: 15000 });
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual(stars.map(e => e.stars), [1, 1, 1], 'everyone in the photo gets one star');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Sum Squad, Memory Parade and Odd One Out scenes follow their engine', async () => {
	let page = await openScene('sumsquad', '?session=fixture');
	let send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNSumScene'), { phase: 'waiting', stage: 0, total: 0, target: 20, blocks: 0 });
	await send('River', '!add 9');
	await page.waitForFunction(() => { const s = SSNSumScene.state(); return s.phase === 'active' && s.total === 9 && s.blocks === 1; });
	// The game ignores adds that arrive within 0.3 seconds of the last one.
	await page.waitForTimeout(400);
	await send('River', '!add 5');
	await send('Milo', '!add 9');
	await page.waitForFunction(() => SSNSumScene.state().total === 18);
	await page.waitForTimeout(400);
	await send('Nova', '!add 9');
	await page.waitForTimeout(400);
	assert.equal((await state(page, 'SSNSumScene')).total, 18, 'no repeat by the same chatter and no going over the target');
	await send('Nova', '!add 2');
	await page.waitForFunction(() => { const s = SSNSumScene.state(); return s.stage === 1 && s.target === 30 && s.total === 0; });
	assert.equal(await page.evaluate(() => document.querySelector('.shell').getBoundingClientRect().width), 1);
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await openScene('memoryparade', '?session=fixture');
	send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNMemoryScene').then(s => [s.phase, s.stage, s.joined, s.answered]), ['waiting', 0, 0, 0]);
	await send('River', '!mem 123');
	await send('River', '!ready');
	await page.waitForFunction(() => { const s = SSNMemoryScene.state(); return s.phase === 'active' && s.joined === 1 && s.showing; });
	await page.evaluate(() => { window.skew = 5300; });
	await page.waitForFunction(() => !SSNMemoryScene.state().showing, null, { timeout: 5000 });
	await send('River', '!mem 123');
	await page.waitForFunction(() => SSNMemoryScene.state().answered === 1, null, { timeout: 5000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await openScene('oddoneout', '?session=fixture');
	send = await bridgeOf(page);
	assert.deepEqual(await state(page, 'SSNOddScene'), { phase: 'waiting', stage: 0, groups: [0, 0, 0], correct: -1 });
	await send('River', '!odd 1');
	await send('Milo', '!odd 2');
	await send('Nova', 'odd 3');
	await page.waitForFunction(() => SSNOddScene.state().groups.join() === '1,1,0');
	await page.waitForTimeout(1100);
	await send('River', '!odd 3');
	await page.waitForFunction(() => SSNOddScene.state().groups.join() === '0,1,1', null, { timeout: 5000 });
	await page.evaluate(() => { window.skew = 12500; });
	await page.waitForFunction(() => { const s = SSNOddScene.state(); return s.stage === 1 && s.correct >= 0 && s.correct <= 2; }, null, { timeout: 8000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	for (const [name, hook] of [['sumsquad', 'SSNSumScene'], ['memoryparade', 'SSNMemoryScene'], ['oddoneout', 'SSNOddScene']]) for (const size of [{ width: 1920, height: 1080 }, { width: 1080, height: 1920 }]) {
		page = await openScene(name, '?demo&session=never-connect&server', size);
		await page.waitForFunction(h => window[h].state().phase === 'active', hook, { timeout: 20000 });
		await page.waitForTimeout(1500);
		assert.equal(page.frames().length, 1, name + ' demo stays offline');
		assert.equal(await page.evaluate(() => window.sockets.length), 0);
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), name + ' must not scroll');
		assert.deepEqual(page.problems, [], name);
		await page.close();
	}
});

test('Snowball Fight: chat splits into two teams, snowballs wear a fort down, and a fallen fort ends the round', async () => {
	let page = await open('snowballfight', '?hp=4', { width: 1920, height: 1080 });
	await page.waitForFunction(() => !SSNSnowballFight.state().building, null, { timeout: 8000 });
	let s = await state(page, 'SSNSnowballFight');
	assert.deepEqual([s.teams, s.hp, s.blocks, s.thrown, s.over], [[0, 0], [4, 4], [12, 12], 0, false]);
	await page.evaluate(() => { SSNArcade.say('River', 'hi'); SSNArcade.say('River', 'hi again'); });
	s = await state(page, 'SSNSnowballFight');
	assert.deepEqual([s.teams, s.thrown], [[1, 0], 1], 'a chatter cannot spam throws');
	for (const name of ['Milo', 'Nova', 'Ava', 'Echo', 'Wren']) await say(page, name, 'hi');
	assert.deepEqual((await state(page, 'SSNSnowballFight')).teams, [3, 3]);
	const names = ['River', 'Milo', 'Nova', 'Ava', 'Echo', 'Wren'], deadline = Date.now() + 60000;
	let turn = 0;
	do { await say(page, names[turn++ % 6], 'go'); await page.waitForTimeout(250); s = await state(page, 'SSNSnowballFight'); } while (!s.over && Date.now() < deadline);
	assert(s.over, 'a fort came down');
	assert.equal(s.wins[0] + s.wins[1], 1);
	assert.equal(s.blocks[s.wins[0] ? 1 : 0], 0, 'the losing fort has no blocks left');
	assert(names.includes(s.mvp), 'the best thrower on the winning side is named');
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual([stars[0].name, stars[0].stars, stars[0].wins], [s.mvp, 5, 1]);
	await page.waitForTimeout(1500);
	await say(page, 'River', 'go');
	assert.equal((await state(page, 'SSNSnowballFight')).thrown, s.thrown, 'nothing is thrown while the result is shown');
	await page.waitForFunction(() => { const t = SSNSnowballFight.state(); return !t.over && !t.building && t.blocks.join() === '12,12' && t.hp.join() === '4,4'; }, null, { timeout: 20000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('snowballfight', '?command=!throw&hp=40', { width: 1080, height: 1920 });
	await page.waitForFunction(() => !SSNSnowballFight.state().building, null, { timeout: 8000 });
	await say(page, 'River', 'hello');
	assert.deepEqual((await state(page, 'SSNSnowballFight')).teams, [0, 0], 'with a command set, ordinary chat is left alone');
	await say(page, 'River', '!throw');
	assert.equal((await state(page, 'SSNSnowballFight')).thrown, 1);
	// A tip is a giant snowball: it always hits the other fort, and hard.
	await say(page, 'Milo', '!throw', { hasDonation: '$10.00', donoValue: 10 });
	await page.waitForFunction(() => SSNSnowballFight.state().hp[0] <= 33, null, { timeout: 8000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	// One chatter alone is given a snowman to fight.
	page = await open('snowballfight', '?hp=3', { width: 1280, height: 720 });
	await page.waitForFunction(() => !SSNSnowballFight.state().building, null, { timeout: 8000 });
	await say(page, 'River', 'hi');
	await page.waitForFunction(() => SSNSnowballFight.state().thrown >= 2, null, { timeout: 12000 });
	assert.deepEqual((await state(page, 'SSNSnowballFight')).teams, [1, 0], 'the second throw came from the snowman');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Trim the Tree: one bauble per chatter, lights that follow the crowd, a star at the goal and presents for tips', async () => {
	let page = await open('trimthetree', '?goal=4', { width: 1920, height: 1080 });
	let s = await state(page, 'SSNTrimTheTree');
	assert.deepEqual([s.baubles, s.hooks, s.people, s.goal, s.lit, s.lights, s.presents], [0, 20, 0, 4, false, 0, 0]);
	const box = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.right > innerWidth * 0.95, r.bottom > innerHeight * 0.95, r.width < innerWidth * 0.4]; });
	assert.deepEqual(box, [true, true, true], 'only the bottom right corner is drawn');
	await say(page, 'River', 'hello');
	await say(page, 'River', 'hello again');
	await say(page, 'Milo', 'hi', { membership: 'Member' });
	s = await state(page, 'SSNTrimTheTree');
	assert.deepEqual([s.baubles, s.people, s.members, s.lit, s.showing], [2, 2, 1, false, 'Milo']);
	assert.equal(s.lights, Math.floor(s.bulbs / 2), 'half the crowd, half the lights');
	await say(page, 'Nova', 'for the tree', { hasDonation: '$5.00', donoValue: 5 });
	s = await state(page, 'SSNTrimTheTree');
	assert.deepEqual([s.baubles, s.presents, s.lit], [3, 1, false]);
	await say(page, 'Ava', 'hi');
	s = await state(page, 'SSNTrimTheTree');
	assert.deepEqual([s.lit, s.lights], [true, s.bulbs], 'the fourth chatter lights the star');
	assert.deepEqual((await page.evaluate(() => SSNSeason.list())).map(e => e.stars), [1, 1, 1, 1], 'everyone on the tree gets a star when it lights');
	// A full tree gives the quietest chatter's hook to the newcomer and never grows past its hooks.
	await page.waitForTimeout(300);
	await say(page, 'River', 'still here');
	await page.evaluate(() => { for (let i = 0; i < 18; i++) SSNArcade.say('Guest' + i, 'hi'); });
	s = await state(page, 'SSNTrimTheTree');
	assert.deepEqual([s.baubles, s.people, s.lit], [20, 22, true]);
	assert(s.names.includes('River') && !s.names.includes('Milo'), 'the chatter who spoke again kept their place');
	await say(page, 'Milo', 'back again');
	s = await state(page, 'SSNTrimTheTree');
	assert.deepEqual([s.baubles, s.people, s.names.includes('Milo')], [20, 22, true], 'someone who lost their hook can take one again and is not counted twice');
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('trimthetree', '?align=left,top&scale=0.5&skin=frost', { width: 1080, height: 1920 });
	const corner = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left < innerWidth * 0.05, r.top < innerHeight * 0.05, r.height < innerHeight * 0.25]; });
	assert.deepEqual(corner, [true, true, true], 'it can be moved to another corner and made smaller');
	await say(page, 'River', 'hi');
	assert.equal((await state(page, 'SSNTrimTheTree')).baubles, 1);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Four in a Row: the team to move votes a column, the house plays an empty side, and four in a line wins', async () => {
	let page = await open('fourinarow', '?turn=4', { width: 1920, height: 1080 });
	const get = () => state(page, 'SSNFourInARow');
	let s = await get();
	assert.deepEqual([s.phase, s.game, s.turn, s.starter, s.discs, s.sizes, s.waiting, s.winner], ['play', 1, 'coral', 'coral', 0, [0, 0], true, null]);
	await page.waitForTimeout(1600);
	assert.equal((await get()).discs, 0, 'with nobody playing, the board waits instead of the house playing itself');
	for (const text of ['hello 4', '8', '0', 'four', '4 please']) await say(page, 'River', text);
	assert.deepEqual((await get()).sizes, [0, 0], 'only a bare column number joins and votes');

	// One chatter: their first vote puts them on a team, and the house plays the side nobody is on.
	await say(page, 'River', '4');
	s = await get();
	assert.equal(s.sizes[0] + s.sizes[1], 1);
	const mine = s.teams.coral.length ? 'coral' : 'mint', other = mine === 'coral' ? 'mint' : 'coral';
	assert.deepEqual(s.votes, mine === 'coral' ? { 4: 1 } : {}, 'a vote counts only on the voter\'s own turn');
	await page.waitForFunction(m => { const t = SSNFourInARow.state(); return t.phase === 'play' && t.turn === m && t.house === 1; }, mine, { timeout: 12000 });
	s = await get();
	assert.equal(s.discs, mine === 'coral' ? 2 : 1, 'the house moved for the empty team');
	if (mine === 'coral') assert.equal(s.grid[5].charAt(3), 'c', 'River\'s piece is at the bottom of column 4');

	// A second chatter goes to the smaller team and has no say until it is that team's turn.
	await say(page, 'Milo', '2');
	s = await get();
	assert.deepEqual([s.sizes, s.teams[other], s.votes], [[1, 1], ['Milo'], {}]);
	await say(page, 'River', '1');
	await say(page, 'River', '!drop 2');
	assert.deepEqual((await get()).votes, { 2: 1 }, 'one vote each, and it can be moved');
	const before = s.discs;
	await page.waitForFunction(([n, m]) => { const t = SSNFourInARow.state(); return t.phase === 'play' && t.discs === n + 1 && t.turn === m; }, [before, other], { timeout: 8000 });
	assert.equal((await get()).house, 1, 'a team with a voter plays its own move');

	// Each side stacks a column of its own: one of them makes four first.
	const who = { [mine]: ['River', '7'], [other]: ['Milo', '6'] };
	for (let move = 0; move < 12; move++) {
		s = await get();
		if (s.phase === 'won') break;
		if (s.phase === 'play') await say(page, who[s.turn][0], who[s.turn][1]);
		await page.waitForFunction(n => { const t = SSNFourInARow.state(); return t.phase === 'won' || (t.phase === 'play' && t.discs > n); }, s.discs, { timeout: 8000 });
	}
	s = await get();
	assert.equal(s.phase, 'won');
	assert(s.winner === 'coral' || s.winner === 'mint');
	assert(s.line.length >= 4, 'a line of at least four');
	for (const [col, row] of s.line) assert.equal(s.grid[6 - row].charAt(col - 1), s.winner.charAt(0), 'every disc on the line belongs to the winner');
	assert.deepEqual(s.wins, s.winner === 'coral' ? [1, 0] : [0, 1]);
	assert.equal(s.house, 1, 'no house moves once both teams had a voter');
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual(stars.map(e => [e.name, e.stars, e.wins]), [[who[s.winner][0], 5, 1], [who[s.winner === 'coral' ? 'mint' : 'coral'][0], 1, 0]], 'the winning team\'s voter gets the win, the other side a star for playing');
	await say(page, 'River', '3');
	assert.deepEqual((await get()).votes, {}, 'no votes while the result is shown');
	await page.waitForFunction(() => { const t = SSNFourInARow.state(); return t.game === 2 && t.phase === 'play' && t.discs === 0; }, null, { timeout: 15000 });
	s = await get();
	assert.deepEqual([s.starter, s.turn, s.sizes, s.winner, s.line], ['mint', 'mint', [1, 1], null, null], 'the other team starts the next game, and the teams stay as they were');
	assert.deepEqual(page.problems, []);
	await page.close();

	// With a command set, only that command plays.
	page = await open('fourinarow', '?command=!drop&turn=4', { width: 1080, height: 1920 });
	await say(page, 'River', '3');
	assert.deepEqual((await get()).sizes, [0, 0]);
	await say(page, 'River', '!drop 3');
	s = await get();
	assert.equal(s.sizes[0] + s.sizes[1], 1);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Musical Chairs: players join, sit when the music stops, and the last one with a seat wins', async () => {
	const now = page => state(page, 'SSNMusicalChairs');
	let page = await open('musicalchairs', '?lobby=5&music=2&sit=4', { width: 1920, height: 1080 });
	let s = await now(page);
	assert.deepEqual([s.phase, s.players, s.chairs, s.queued, s.winner, s.left], ['lobby', 0, 3, 0, null, 0]);
	await say(page, 'River', 'hello');
	assert.equal((await now(page)).players, 0, 'ordinary chat does not join');
	await say(page, 'River', '!join');
	await say(page, 'River', '!join');
	s = await now(page);
	assert.deepEqual([s.players, s.left], [1, 0], 'one player waits: no countdown until there are two');
	await say(page, 'Milo', 'JOIN');
	await say(page, 'Nova', '!join now');
	await say(page, 'Ava', 'join me later');
	s = await now(page);
	assert.deepEqual([s.players, s.names, s.chairs], [3, ['River', 'Milo', 'Nova'], 2], 'a bare join or !join enters; there is one chair fewer than players');
	assert(s.left > 0 && s.left <= 5, 'the countdown started with the second player');
	await page.waitForFunction(() => SSNMusicalChairs.state().phase === 'music', null, { timeout: 12000 });
	await say(page, 'Echo', '!join');
	await say(page, 'Nova', 'la la la');
	s = await now(page);
	assert.deepEqual([s.round, s.players, s.chairs, s.seated, s.queued, s.dizzy], [1, 3, 2, 0, 1, 1], 'a late joiner waits for the next game; typing during the music makes a player dizzy');
	await page.waitForFunction(() => SSNMusicalChairs.state().phase === 'stop', null, { timeout: 8000 });
	await say(page, 'Nova', 'sit');
	await say(page, 'Stranger', 'sit');
	await say(page, 'River', 'anything at all');
	await say(page, 'River', 'again');
	s = await now(page);
	assert.deepEqual([s.seated, s.sat], [1, ['River']], 'any message seats a player once; a dizzy player cannot sit straight away, and a bystander never');
	await say(page, 'Milo', 'me');
	await page.waitForFunction(() => SSNMusicalChairs.state().phase === 'outs', null, { timeout: 8000 });
	s = await now(page);
	assert.deepEqual([s.players, s.out, s.gone, s.dizzy], [2, 1, ['Nova'], 0], 'whoever is left standing is out');
	await page.waitForFunction(() => { const t = SSNMusicalChairs.state(); return t.phase === 'stop' && t.round === 2; }, null, { timeout: 15000 });
	assert.equal((await now(page)).chairs, 1);
	await say(page, 'Milo', 'sit');
	await say(page, 'River', 'sit');
	await page.waitForFunction(() => SSNMusicalChairs.state().phase === 'won', null, { timeout: 12000 });
	s = await now(page);
	assert.deepEqual([s.winner, s.gone], ['Milo', ['River', 'Nova']]);
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual(stars.map(e => e.name + ' ' + e.stars), ['Milo 5', 'River 3', 'Nova 2'], 'the winner, then the last two to go out');
	assert.equal(stars[0].wins, 1);
	await page.waitForFunction(() => { const t = SSNMusicalChairs.state(); return t.phase === 'lobby' && t.players === 3; }, null, { timeout: 15000 });
	s = await now(page);
	assert.deepEqual([s.names.slice().sort(), s.queued, s.winner], [['Echo', 'Milo', 'River'], 0, null], 'players who sat stay for the next game, the queue joins, and a player who never sat is dropped');
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('musicalchairs', '?max=4&lobby=30');
	for (const name of ['River', 'Milo', 'Nova', 'Ava', 'Echo', 'Wren']) await say(page, name, '!join');
	s = await now(page);
	assert.deepEqual([s.players, s.queued, s.chairs, s.max], [4, 2, 3, 4], 'a full game queues the rest');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Red Light, Green Light: steps count on green, a move on red sends you back, and the first across take the race', async () => {
	let page = await open('redlightgreenlight', '?green=3&red=2&grace=0.3&goal=5&back=2', { width: 1920, height: 1080 });
	let s = await state(page, 'SSNRedLight');
	assert.deepEqual([s.phase, s.racers, s.goal, s.race], ['wait', 0, 5, 1], 'the light waits for the first racer');
	await page.evaluate(() => { SSNArcade.say('River', 'go'); SSNArcade.say('River', 'go go'); SSNArcade.say('Milo', 'me too'); });
	s = await state(page, 'SSNRedLight');
	assert.deepEqual([s.phase, s.racers, s.steps], ['green', 2, { River: 1, Milo: 1 }], 'one step a message, and no faster than two a second');
	await page.waitForTimeout(600);
	await say(page, 'River', 'go');
	assert.equal((await state(page, 'SSNRedLight')).steps.River, 2);
	await page.waitForFunction(() => { const t = SSNRedLight.state(); return t.phase === 'red' && t.left < 1.5; }, null, { timeout: 8000, polling: 50 });
	await say(page, 'River', 'oops');
	await say(page, 'River', 'oops again');
	await say(page, 'Nova', 'late to the party');
	s = await state(page, 'SSNRedLight');
	assert.deepEqual([s.steps.River, s.steps.Nova, s.caught], [0, 0, 1], 'caught once per red light; someone who joins on red is not punished for it');
	// Play on: only step while it is green, until three are home.
	const deadline = Date.now() + 60000;
	do { s = await state(page, 'SSNRedLight'); if (s.phase === 'green' && s.left > 0.4) for (const name of ['Milo', 'River', 'Nova']) await say(page, name, 'go'); await page.waitForTimeout(200); } while (s.phase !== 'result' && Date.now() < deadline);
	assert.equal(s.phase, 'result');
	assert.equal(s.finished[0], 'Milo', 'the racer who was never sent back wins');
	assert.deepEqual(s.finished.slice().sort(), ['Milo', 'Nova', 'River']);
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual([stars[0].name, stars[0].stars, stars[0].wins, stars.length], ['Milo', 5, 1, 3]);
	await page.waitForFunction(() => { const t = SSNRedLight.state(); return t.race === 2 && t.phase === 'green' && t.racers === 3 && t.steps.Milo === 0; }, null, { timeout: 20000 });
	assert.deepEqual(page.problems, []);
	await page.close();

	// A full track makes latecomers wait for the next race, and a command can be required.
	page = await open('redlightgreenlight', '?max=4&command=!go&green=30', { width: 1080, height: 1920 });
	await say(page, 'River', 'hello');
	assert.equal((await state(page, 'SSNRedLight')).racers, 0, 'with a command set, ordinary chat is left alone');
	for (const name of ['River', 'Milo', 'Nova', 'Ava', 'Echo', 'Wren']) await say(page, name, '!go');
	s = await state(page, 'SSNRedLight');
	assert.deepEqual([s.racers, s.queued], [4, 2]);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Chat Grand Prix: one point a turn in each scoring mode, the first to the target wins, and the next heat is on another circuit', async () => {
	let page = await open('grandprix', '?racegoal=4&racecooldown=0.5', { width: 1920, height: 1080 });
	let s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.phase, s.heat, s.circuit, s.goal, s.metric, s.cooldown, s.drivers], ['race', 1, 0, 4, 'chat', 0.5, 0]);
	// A wall of messages from one viewer is one point. Everyone else still gets theirs.
	await page.evaluate(() => { for (let n = 0; n < 30; n++) SSNArcade.say('River', 'go ' + n); SSNArcade.say('Milo', 'hello'); });
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.drivers, s.points], [2, { River: 1, Milo: 1 }], 'thirty messages at once must not be thirty points');
	// Whispers, bot replies, follows and raids are not chat. A paid event is. A name sent as markup is read as text.
	await say(page, 'Whisper', 'psst', { private: true });
	await say(page, 'Helper', 'beep', { type: 'bot' });
	await say(page, 'Raider', 'raided with 40', { event: 'raid' });
	await say(page, 'Follower', 'followed', { event: true });
	await say(page, 'Cheerer', 'cheer100', { event: 'cheer', hasDonation: '100 bits' });
	await say(page, '<img src=x alt="mod" onerror=alert(1)><b>Riley</b>', 'hi');
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual(Object.keys(s.points).sort(), ['Cheerer', 'Milo', 'River', 'mod Riley']);
	// A chat that is captured twice names one viewer with and without a user ID: still one car. Two IDs behind one name are two.
	await say(page, 'Tess', 'a', { type: 'twitch' });
	await say(page, 'Tess', 'b', { type: 'twitch', userid: '12345' });
	await say(page, 'Sam', 'x', { type: 'youtube', userid: 'a1' });
	await say(page, 'Sam', 'x', { type: 'youtube', userid: 'b2' });
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.drivers, s.points.Tess], [7, 1]);
	await page.waitForTimeout(560);
	await say(page, 'Tess', 'c', { type: 'twitch', userid: '12345' });
	await say(page, 'Tess', 'd', { type: 'twitch' });
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.drivers, s.points.Tess, s.leaders[0]], [7, 2, 'Tess'], 'the two captures of one viewer share a car and its wait');
	// River earns a point each turn and takes the heat. Nothing scores once it is won.
	await say(page, 'River', 'go');
	for (let n = 0; n < 2; n++) { await page.waitForTimeout(560); await say(page, 'River', 'go'); }
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.points.River, s.winner, s.phase === 'finish' || s.phase === 'result'], [4, 'River', true]);
	await say(page, 'Milo', 'too late');
	await say(page, 'Latecomer', 'me too');
	await page.waitForFunction(() => SSNGrandPrix.state().phase === 'result', null, { timeout: 6000 });
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.points.Milo, s.drivers], [1, 7]);
	const stars = await page.evaluate(() => SSNSeason.list());
	assert.deepEqual([stars[0].name, stars[0].stars, stars[0].wins, stars[1].name, stars[1].stars, stars.length], ['River', 5, 1, 'Tess', 3, 7]);
	await page.waitForFunction(() => { const t = SSNGrandPrix.state(); return t.heat === 2 && t.circuit === 1 && t.phase === 'race' && t.drivers === 0 && t.winner === null; }, null, { timeout: 20000 });
	// Only what moves is redrawn, and nothing while the cars are still. What is left on screen is what a fresh repaint gives.
	for (const name of ['Nova', 'Ava', 'Echo', 'Wren', 'Zed', 'Pico', 'Luna']) await say(page, name, 'go');
	await page.waitForTimeout(600);
	for (const name of ['Nova', 'Ava', 'Echo']) await say(page, name, 'go');
	await page.waitForFunction(() => !SSNGrandPrix.state().drawing, null, { timeout: 20000 });
	await page.waitForTimeout(250);
	const kept = (await page.screenshot()).toString('base64');
	await page.evaluate(() => window.dispatchEvent(new Event('resize')));
	await page.waitForTimeout(300);
	assert.equal((await page.screenshot()).toString('base64') === kept, true, 'a partial redraw left something behind');
	assert.deepEqual(page.problems, []);
	await page.close();

	// Emote mode: a message needs an emote picture or an emoji in it. Markup sent as plain text is only text.
	page = await open('grandprix', '?racemetric=emotes&racecooldown=0', { width: 1080, height: 1920 });
	await say(page, 'River', 'no emote here');
	await say(page, 'River', 'nice ' + String.fromCodePoint(0x1F3C1));
	await say(page, 'Milo', '<img src="kappa.png" alt="Kappa">', { textonly: false });
	await say(page, 'Nova', '<img src="kappa.png" alt="Kappa">');
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.metric, s.cooldown, s.points], ['emotes', 0, { River: 1, Milo: 1 }]);
	assert.deepEqual(page.problems, []);
	await page.close();

	// Boost mode: only the command, in any case, and nothing after it.
	page = await open('grandprix', '?racemetric=boost&racecooldown=0');
	await say(page, 'River', 'hello');
	await say(page, 'River', '!BOOST');
	await say(page, 'River', '!boost please');
	await say(page, 'Milo', '!boost');
	assert.deepEqual((await state(page, 'SSNGrandPrix')).points, { River: 1, Milo: 1 });
	await page.close();

	// Donation mode: a point for each donation whatever its size, with no wait between them. Ordinary chat is not one.
	// A big chat puts twenty cars on the road and still counts everyone. Settings outside their range fall back.
	page = await open('grandprix', '?racemetric=donations&racegoal=1&racecooldown=30');
	await say(page, 'River', 'hello');
	await say(page, 'Ava', 'thanks', { hasDonation: '$2' });
	await say(page, 'Echo', '', { donoValue: 5 });
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.goal, s.points], [2, { Ava: 1, Echo: 1 }]);
	await page.close();
	page = await open('grandprix', '?racemetric=nonsense&racegoal=500&racecooldown=0');
	await page.evaluate(() => { for (let n = 0; n < 60; n++) SSNArcade.say('Viewer' + n, 'hello'); });
	await page.waitForFunction(() => SSNGrandPrix.state().drivers === 60, null, { timeout: 5000 });
	s = await state(page, 'SSNGrandPrix');
	assert.deepEqual([s.metric, s.goal, s.cars, s.leaders.length], ['chat', 500, 20, 5]);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Points game displays follow their own game on the host feed, in order, and from nowhere else', async () => {
	const round = (extra, game) => ({ event: 'giveaway_state', meta: { giveaway: Object.assign({ giveawayId: 'crash', roundId: 'r1', epoch: 'r1', generation: 1, revision: 1, status: 'open', open: true, count: 0, ticketCount: 0, endsAt: null,
		config: { kind: 'crash', title: 'Giveaway', ticketCost: 1, maxTickets: 100, prizePoints: 0, durationSeconds: 30, rtp: 95, loop: true }, entrants: [], winners: [], game: Object.assign({ pot: 0, pools: {}, result: null }, game || {}) }, extra || {}) } });
	const seen = page => page.evaluate(() => SSNPoints.state && { roundId: SSNPoints.state.roundId, status: SSNPoints.state.status, pot: SSNPoints.state.pot, count: SSNPoints.state.count, names: SSNPoints.state.entrants.map(e => e.name + '|' + e.img + '|' + e.target + '|' + e.stake) });

	// The relay socket: the giveaway display's channels, and a request for the current state.
	let page = await open('crash', '?session=fixture,second&server');
	await page.waitForFunction(() => window.sockets.length === 1 && window.sockets[0].sent.length === 2);
	assert.deepEqual((await page.evaluate(() => window.sockets[0].sent)).map(JSON.parse), [{ join: 'fixture', out: 1, in: 2 }, { action: 'getgiveawaystate' }]);
	const push = payload => page.evaluate(p => window.sockets[0].onmessage({ data: JSON.stringify(p) }), payload);
	assert.equal(await seen(page), null);
	await push(round({ giveawayId: 'derby' }));
	await push(round({ config: { kind: 'derby' } }));
	await push({ chatname: 'River', chatmessage: '!bet 50 2.5', type: 'youtube' });
	assert.equal(await seen(page), null, 'another game, another kind and plain chat are not this page\'s business');
	await push(round({ revision: 3, count: 1, entrants: [{ id: 'a', name: '<b>River</b><img src=x onerror=alert(1)>', platform: 'youtube', img: 'javascript:alert(2)', target: 250.9, stake: '40', tickets: 40 }] }, { pot: 40 }));
	assert.deepEqual(await seen(page), { roundId: 'r1', status: 'open', pot: 40, count: 1, names: ['River||250|40'] }, 'names arrive as plain text, pictures only from the web, numbers as whole numbers');
	await push(round({ revision: 2, count: 9 }, { pot: 900 }));
	assert.equal((await seen(page)).pot, 40, 'an older revision does not replace a newer one');
	await push([round({ roundId: 'r2', epoch: 'r2', generation: 2, revision: 1 }, { pot: 5 })]);
	assert.deepEqual([(await seen(page)).roundId, (await seen(page)).pot], ['r2', 5], 'a new round starts its own count');
	await push(round({ revision: 9 }, { pot: 77 }));
	assert.equal((await seen(page)).roundId, 'r2', 'a round that was replaced cannot come back');
	await push(round({ roundId: 'r2', epoch: 'r2', generation: 2, revision: 2, status: 'bogus', entrants: 'nope', winners: null, game: 'nope', config: { kind: 'crash', options: 'x', title: 7 } }));
	assert.equal((await seen(page)).status, 'draft', 'a malformed state is read as an empty one');
	assert.deepEqual(page.problems, []);
	await page.close();

	// The hidden bridge joins as the giveaway display does, and only its messages count.
	page = await open('crash', '?session=fixture&giveaway=friday&password=secret');
	assert.equal(await page.evaluate(() => window.sockets.length), 0);
	const bridge = page.frames().find(f => f !== page.mainFrame());
	const address = await page.locator('iframe').getAttribute('src');
	assert.ok(address.startsWith('https://vdo.socialstream.ninja/?'), address);
	for (const part of ['label=giveaway', 'view=fixture', 'room=fixture', 'password=secret']) assert.ok(address.split('&').includes(part), part);
	await page.evaluate(p => postMessage({ dataReceived: { overlayNinja: p } }, '*'), round({ giveawayId: 'friday' }));
	await page.waitForTimeout(100);
	assert.equal(await seen(page), null, 'a state posted by anything but the bridge is ignored');
	await bridge.evaluate(p => parent.postMessage({ dataReceived: { overlayNinja: p } }, '*'), round());
	await page.waitForTimeout(100);
	assert.equal(await seen(page), null, 'the page follows the ID it was given');
	await bridge.evaluate(p => parent.postMessage({ dataReceived: { overlayNinja: p } }, '*'), round({ giveawayId: 'friday' }, { pot: 12 }));
	await page.waitForFunction(() => SSNPoints.state && SSNPoints.state.pot === 12);
	assert.deepEqual(page.problems, []);
	await page.close();

	// No session: nothing to connect to, and nothing breaks.
	page = await open('crash', '');
	await page.waitForTimeout(300);
	assert.equal(page.frames().length, 1);
	assert.equal(await page.evaluate(() => window.sockets.length), 0);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Predictions display: bars follow the pools, the host result lights one answer, a new round clears it', async () => {
	const page = await open('predictions', '', { width: 1920, height: 1080 });
	const feed = raw => page.evaluate(r => SSNPoints.feed(r), raw);
	const look = () => state(page, 'SSNPredictions');
	const who = (n, side, stake) => ({ id: 'u' + n, name: 'Bettor' + n, platform: 'youtube', img: '', side, stake, tickets: stake, won: 0 });
	const base = (round, status, extra) => Object.assign({ giveawayId: 'predict', roundId: round, epoch: round, revision: 1, status, endsAt: status === 'open' ? Date.now() + 30000 : null, count: 3,
		entrants: [who(1, '1', 100), who(2, '1', 300), who(3, '2', 200)], winners: [],
		config: { kind: 'predict', title: 'Will we win?', options: ['Yes', 'No', 'Draw'], ticketCost: 1, durationSeconds: 30 },
		game: { pot: 600, pools: { 1: { stake: 400, count: 2 }, 2: { stake: 200, count: 1 } }, result: null } }, extra);
	assert.equal((await look()).status, 'idle');
	await feed(base('a', 'open'));
	let s = await look();
	assert.deepEqual([s.status, s.title, s.answers, s.columns, s.pot, s.shares, s.pays, s.faces], ['open', 'Will we win?', 3, 1, 600, [67, 33, 0], ['x1.5', 'x3.0', ''], [2, 1, 0]]);
	assert(s.left >= 29 && s.left <= 30, 'the clock follows the host time');
	await feed(base('a', 'locked'));
	s = await look();
	assert.deepEqual([s.locked, s.left, s.winner], [true, 0, '']);
	// The host picks answer 2: it is the winner here whatever the bars looked like.
	const done = base('a', 'completed', { winners: [{ id: 'u3', name: 'Bettor3', platform: 'youtube', img: '', points: 600 }] });
	done.game.result = { side: '2', label: 'No', seconds: 10, refunded: false };
	await feed(done);
	s = await look();
	assert.deepEqual([s.winner, s.refunded, s.winners, s.replay], ['2', false, ['Bettor3'], true]);
	// A resize in the middle of the result keeps it.
	await page.setViewportSize({ width: 1080, height: 1920 });
	await page.waitForTimeout(400);
	s = await look();
	assert.deepEqual([s.winner, s.winners, s.columns], ['2', ['Bettor3'], 1]);
	// A new round shows nothing of the last one.
	await feed(base('b', 'open'));
	s = await look();
	assert.deepEqual([s.round, s.status, s.winner, s.refunded, s.winners], ['b', 'open', '', false, []]);
	// Nobody had the winning answer: stakes go back, nobody is shown as a winner.
	const none = base('b', 'completed');
	none.game.result = { side: '3', label: 'Draw', seconds: 10, refunded: true };
	await feed(none);
	s = await look();
	assert.deepEqual([s.winner, s.refunded, s.winners], ['', true, []]);
	await feed(base('c', 'cancelled'));
	s = await look();
	assert.deepEqual([s.status, s.winner, s.refunded], ['cancelled', '', true]);
	// No question, six answers: two columns in a wide window, and long text is cut to what the kit allows.
	await page.setViewportSize({ width: 1920, height: 1080 });
	const six = base('d', 'open');
	six.config.title = ''; six.config.options = ['A', 'B', 'C', 'D', 'E', 'x'.repeat(90)];
	await feed(six);
	await page.waitForTimeout(300);
	s = await look();
	assert.deepEqual([s.title, s.answers, s.columns], ['', 6, 2]);
	const long = base('e', 'open');
	long.config.title = '<b>' + 'q'.repeat(300) + '</b>';
	await feed(long);
	await page.waitForTimeout(300);
	s = await look();
	assert(s.title.length <= 160 && s.title.indexOf('<') < 0, 'the question arrives as plain, bounded text');
	assert.deepEqual(page.problems, []);
	await page.close();
	// A page that opens on a finished round shows the result without playing it again.
	const late = await open('predictions', '', { width: 1920, height: 1080 });
	await late.evaluate(r => SSNPoints.feed(r), done);
	s = await state(late, 'SSNPredictions');
	assert.deepEqual([s.winner, s.winners, s.replay], ['2', ['Bettor3'], false]);
	assert.deepEqual(late.problems, []);
	await late.close();
});

test('Derby display: lanes show the pools, the race ends in the host order, a new round clears it', async () => {
	const page = await open('derby', '', { width: 1920, height: 1080 });
	const feed = raw => page.evaluate(r => SSNPoints.feed(r), raw);
	const look = () => state(page, 'SSNDerby');
	const who = (n, side, stake) => ({ id: 'u' + n, name: 'Backer' + n, platform: 'youtube', img: '', side, stake, tickets: stake, won: 0 });
	const base = (round, status, lanes, extra) => Object.assign({ giveawayId: 'derby', roundId: round, epoch: round, revision: 1, status, endsAt: status === 'open' ? Date.now() + 12000 : null, count: 3,
		entrants: [who(1, '4', 100), who(2, '4', 100), who(3, '2', 200)], winners: [],
		config: { kind: 'derby', lanes, ticketCost: 1, durationSeconds: 12 }, game: { pot: 400, pools: { 4: { stake: 200, count: 2 }, 2: { stake: 200, count: 1 } }, result: null } }, extra);
	assert.equal((await look()).phase, 'idle');
	// A round with no bets yet: racers wait, no clock, nothing to pay.
	await feed(base('a', 'open', 6, { endsAt: null, count: 0, entrants: [], game: { pot: 0, pools: {}, result: null } }));
	let s = await look();
	assert.deepEqual([s.phase, s.lanes, s.pot, s.pays, s.left], ['bet', 6, 0, ['', '', '', '', '', ''], 0]);
	await feed(base('a', 'open', 6));
	s = await look();
	assert.deepEqual([s.pot, s.pays, s.stakes, s.faces], [400, ['', 'x2.0', '', 'x2.0', '', ''], [0, 200, 0, 200, 0, 0], [0, 1, 0, 2, 0, 0]]);
	assert(s.left >= 11 && s.left <= 12, 'the clock runs from the first bet');
	// The host result: the race must finish in exactly this order, inside the time the host allows.
	const order = ['4', '2', '6', '1', '3', '5'];
	const done = base('a', 'completed', 6, { winners: [{ id: 'u1', name: 'Backer1', platform: 'youtube', img: '', points: 200 }, { id: 'u2', name: 'Backer2', platform: 'youtube', img: '', points: 200 }] });
	done.game.result = { side: '4', label: 'Racer 4', order, seconds: 20, refunded: false };
	const from = Date.now();
	await feed(done);
	s = await look();
	assert.deepEqual([s.phase, s.finish, s.winner, s.replay], ['race', [], '', true]);
	assert(s.raceSeconds > 8 && s.raceSeconds <= 12, 'the race takes about twelve seconds: ' + s.raceSeconds);
	// A resize in the middle of the race does not restart or reorder it.
	await page.waitForTimeout(3000);
	await page.setViewportSize({ width: 1080, height: 1920 });
	await page.waitForTimeout(300);
	s = await look();
	assert.deepEqual([s.phase, s.finish], ['race', []]);
	await page.waitForFunction(() => SSNDerby.state().phase === 'done', null, { timeout: 16000 });
	assert(Date.now() - from < 14500, 'the race and the winner fit well inside the 20 seconds the host waits');
	s = await look();
	assert.deepEqual([s.finish, s.winner, s.refunded], [[4, 2, 6, 1, 3, 5], '4', false]);
	assert(s.leads >= 1, 'the lead changed hands on the way');
	await page.waitForFunction(() => SSNDerby.state().winners.length === 2, null, { timeout: 4000 });
	assert.deepEqual((await look()).winners, ['Backer1', 'Backer2']);
	// A new round, with a different number of lanes, shows nothing of the last one.
	await feed(base('b', 'open', 8));
	s = await look();
	assert.deepEqual([s.round, s.phase, s.lanes, s.finish, s.winner, s.winners, s.pays.length], ['b', 'bet', 8, [], '', [], 8]);
	await feed(base('b', 'cancelled', 8));
	s = await look();
	assert.deepEqual([s.phase, s.refunded, s.finish], ['back', true, []]);
	assert.deepEqual(page.problems, []);
	await page.close();
	// A page that opens on a finished round shows how it ended without running the race, here with two lanes and
	// nobody on the winner.
	const late = await open('derby', '', { width: 1920, height: 1080 });
	const two = base('z', 'completed', 2, { entrants: [who(1, '1', 100)], count: 1, game: { pot: 100, pools: { 1: { stake: 100, count: 1 } }, result: { side: '2', label: 'Racer 2', order: ['2', '1'], seconds: 20, refunded: true } } });
	await late.evaluate(r => SSNPoints.feed(r), two);
	await late.waitForTimeout(300);
	s = await state(late, 'SSNDerby');
	assert.deepEqual([s.phase, s.lanes, s.finish, s.winner, s.refunded, s.winners, s.replay], ['done', 2, [2, 1], '2', true, [], false]);
	assert.deepEqual(late.problems, []);
	await late.close();
});

test('Jackpot display: the pot grows with tickets, the light stops on the host winner, a lone holder is refunded', async () => {
	const page = await open('jackpot', '', { width: 1920, height: 1080 });
	const feed = raw => page.evaluate(r => SSNPoints.feed(r), raw);
	const look = () => state(page, 'SSNJackpot');
	const who = (n, tickets) => ({ id: 'u' + n, name: 'Holder' + n, platform: 'youtube', img: '', side: '', stake: tickets * 5, tickets, won: 0 });
	// As the host does it: the bonus only joins the pot once two people hold tickets.
	const base = (round, status, entrants, extra) => Object.assign({ giveawayId: 'jackpot', roundId: round, epoch: round, revision: 1, status, endsAt: status === 'open' && entrants.length ? Date.now() + 12000 : null,
		count: entrants.length, ticketCount: entrants.reduce((sum, e) => sum + e.tickets, 0), entrants, winners: [],
		config: { kind: 'jackpot', ticketCost: 5, maxTickets: 100, prizePoints: 500, durationSeconds: 12 },
		game: { pot: entrants.reduce((sum, e) => sum + e.stake, 0) + (entrants.length >= 2 ? 500 : 0), result: null } }, extra);
	const win = (raw, person, refunded) => { const out = JSON.parse(JSON.stringify(raw)); out.status = 'completed'; out.endsAt = null; out.winners = [{ id: person.id, name: person.name, platform: 'youtube', img: '', points: refunded ? person.stake : out.game.pot }]; out.game.result = { side: null, label: person.name, seconds: 12, refunded: !!refunded }; return out; };
	assert.equal((await look()).phase, 'idle');
	await feed(base('a', 'open', []));
	let s = await look();
	assert.deepEqual([s.phase, s.pot, s.holders, s.left, s.waiting], ['open', 0, 0, 0, 500]);
	// One holder: the pot is their stake alone and the bonus is shown as waiting, not as part of it.
	await feed(base('a', 'open', [who(1, 5)]));
	s = await look();
	assert.deepEqual([s.pot, s.holders, s.tickets, s.waiting], [25, 1, [5], 500]);
	assert(s.left >= 11 && s.left <= 12, 'the clock runs from the first ticket');
	await page.waitForFunction(() => SSNJackpot.state().shown === 25);
	const few = (await look()).coins;
	// A second holder: the bonus joins, the pot and its heap grow, and more tickets is a larger face.
	await feed(base('a', 'open', [who(1, 5), who(2, 2)]));
	s = await look();
	assert.deepEqual([s.pot, s.holders, s.tickets, s.waiting], [535, 2, [5, 2], 0]);
	assert(s.sizes[0] > s.sizes[1], 'more tickets, larger face');
	assert(s.flying > 0, 'new tickets send coins to the pot');
	await page.waitForFunction(() => SSNJackpot.state().shown === 535);
	assert((await look()).coins > few, 'the heap grows with the pot');
	// The draw: the light runs round the holders and stops on the winner the host named, who takes the whole pot.
	const three = base('a', 'open', [who(1, 5), who(2, 2), who(3, 9)]);
	await feed(three);
	const from = Date.now();
	await feed(win(three, who(2, 2)));
	s = await look();
	assert.deepEqual([s.phase, s.winner, s.replay], ['sweep', '', true]);
	assert(s.hops >= 3, 'the light makes more than one lap');
	await page.waitForTimeout(1000);
	await page.setViewportSize({ width: 1080, height: 1920 });
	await page.waitForFunction(() => SSNJackpot.state().phase === 'paid', null, { timeout: 9000 });
	assert(Date.now() - from < 8000, 'the draw fits well inside the 12 seconds the host waits');
	s = await look();
	assert.deepEqual([s.lit, s.winner, s.points, s.holders, s.refunded], ['Holder2', 'Holder2', 580, 3, false]);
	// A new round shows nothing of the last one.
	await feed(base('b', 'open', [who(7, 4)]));
	s = await look();
	assert.deepEqual([s.round, s.phase, s.pot, s.winner, s.points, s.lit, s.tickets], ['b', 'open', 20, '', 0, '', [4]]);
	// A lone holder at the draw only gets their stake back: stakes going back, not a win.
	await feed(win(base('b', 'open', [who(7, 4)]), who(7, 4), true));
	s = await look();
	assert.deepEqual([s.status, s.phase, s.refunded, s.winner, s.points], ['completed', 'back', true, '', 0]);
	await feed(base('c', 'cancelled', [who(1, 5), who(2, 2)]));
	s = await look();
	assert.deepEqual([s.round, s.phase, s.refunded, s.winner], ['c', 'back', true, '']);
	// More holders than faces: the rest are a count, and a winner among them is found there.
	const crowd = []; for (let n = 1; n <= 40; n++) crowd.push(who(n, 1 + n % 7));
	const big = base('d', 'open', crowd, { count: 3000 });
	await feed(big);
	s = await look();
	assert.deepEqual([s.holders, s.more], [26, 2974]);
	await feed(win(big, { id: 'elsewhere', name: 'Faraway', stake: 5 }));
	await page.waitForFunction(() => SSNJackpot.state().phase === 'paid', null, { timeout: 9000 });
	s = await look();
	assert.deepEqual([s.lit, s.winner, s.holders], ['+', 'Faraway', 26]);
	assert.deepEqual(page.problems, []);
	await page.close();
	// A page that opens on a finished round shows the winner without running the draw again.
	const late = await open('jackpot', '', { width: 1080, height: 1920 });
	await late.evaluate(r => SSNPoints.feed(r), win(three, who(3, 9)));
	await late.waitForTimeout(200);
	s = await state(late, 'SSNJackpot');
	assert.deepEqual([s.phase, s.winner, s.points, s.replay], ['paid', 'Holder3', 580, false]);
	assert.deepEqual(late.problems, []);
	await late.close();
});

test('Crash display: flies a result that arrives while watching, bails each bettor out at their point, and clears for the next round', async () => {
	const page = await open('crash', '', { width: 1920, height: 1080 });
	const feed = raw => page.evaluate(r => SSNPoints.feed(r), raw);
	const until = (cond, timeout) => page.waitForFunction(new Function('var s = SSNCrash.state(); return ' + cond), null, { timeout: timeout || 15000, polling: 30 });
	const bettor = (i, target, stake) => ({ id: 'u' + i, name: 'Viewer' + i, platform: 'youtube', img: '', side: null, target, stake, tickets: 1, won: 0 });
	const raw = (round, status, list, crash, extra) => {
		const done = status === 'completed';
		const entrants = list.map(e => Object.assign({}, e, { won: done && e.target <= crash ? Math.floor(e.stake * e.target / 100) : 0 }));
		const winners = entrants.filter(e => e.won).sort((a, b) => b.won - a.won).slice(0, 20).map(e => ({ id: e.id, name: e.name, platform: e.platform, img: '', points: e.won }));
		return Object.assign({ giveawayId: 'crash', roundId: round, epoch: round, revision: 1, status, endsAt: status === 'open' && list.length ? Date.now() + 30000 : null, count: list.length,
			config: { kind: 'crash', ticketCost: 1, maxTickets: 500, durationSeconds: 30, rtp: 95, loop: true }, entrants, winners: done ? winners : [],
			game: { pot: list.reduce((s, e) => s + e.stake, 0), result: done ? { crash, label: (crash / 100).toFixed(2) + 'x', seconds: Math.ceil(Math.log(crash / 100) / 0.23) + 9 } : null } }, extra || {});
	};
	const three = [bettor(1, 150, 10), bettor(2, 200, 20), bettor(3, 500, 30)];
	const curtain = () => page.evaluate(() => [SSNPoints.resting(), SSNPoints.hidden(), document.documentElement.style.opacity].join());
	assert.equal((await state(page, 'SSNCrash')).mode, 'idle');
	assert.equal(await curtain(), 'true,true,0', 'nothing shows before a round exists');

	await feed(raw('r1', 'open', three));
	assert.equal(await curtain(), 'false,false,1', 'an open round brings the page up');
	let s = await state(page, 'SSNCrash');
	assert.equal(s.mode, 'bet'); assert.equal(s.bettors, 3); assert.equal(s.shown, 3); assert(s.left >= 29 && s.left <= 30, 'the countdown runs to endsAt');
	await feed(raw('r1', 'locked', three));
	assert.equal((await state(page, 'SSNCrash')).mode, 'locked');

	// The result arrives: the counter climbs from 1.00x, and nobody is out before their point.
	await feed(raw('r1', 'completed', three, 250));
	s = await state(page, 'SSNCrash');
	assert.equal(s.mode, 'fly'); assert.equal(s.crash, 250); assert.equal(s.multiplier, 1); assert.equal(s.safe, 0);
	await until('s.multiplier >= 1.2 && s.multiplier < 1.45');
	assert.equal((await state(page, 'SSNCrash')).safe, 0, 'nobody bails out below 1.5x');
	await until('s.multiplier >= 1.6 && s.multiplier < 1.95');
	assert.equal((await state(page, 'SSNCrash')).safe, 1, 'the 1.5x bettor is out, the 2x bettor is still aboard');
	await until('s.mode === "after"');
	s = await state(page, 'SSNCrash');
	assert.equal(s.multiplier, 2.5); assert.equal(s.safe, 2); assert.equal(s.lost, 1);
	assert.deepEqual(s.winners, ['Viewer2', 'Viewer1'], 'biggest payout first');

	// The same result again does not start the show over.
	await feed(raw('r1', 'completed', three, 250));
	s = await state(page, 'SSNCrash');
	assert.equal(s.mode, 'after'); assert.equal(s.multiplier, 2.5);

	// A new round wipes the last one, mid-show or not. A crowd is cut down to what fits and the rest counted.
	await feed(raw('r2', 'open', []));
	s = await state(page, 'SSNCrash');
	assert.equal(s.mode, 'bet'); assert.equal(s.bettors, 0); assert.equal(s.safe + s.lost, 0); assert.deepEqual(s.winners, []); assert.equal(s.crash, 0);
	const crowd = []; for (let i = 0; i < 120; i++) crowd.push(bettor(i, 110 + i * 3, 5 + i));
	await feed(raw('r2', 'open', crowd, 0, { count: 3000 }));
	s = await state(page, 'SSNCrash');
	assert.equal(s.bettors, 120); assert(s.shown < 120 && s.tiles > 0, 'a crowd becomes cards and a grid of faces'); assert.equal(s.extra, 3000 - s.shown);
	const wide = s.shown;
	await page.setViewportSize({ width: 1080, height: 1920 });
	await until('s.shown !== ' + wide);
	s = await state(page, 'SSNCrash');
	assert(s.shown < 120 && s.extra === 3000 - s.shown, 'the tall layout counts whoever it has no room for');

	// 1.00x: it blows up on the pad and takes everyone with it.
	await feed(raw('r2', 'completed', crowd, 100, { count: 3000 }));
	await until('s.mode === "after"', 5000);
	s = await state(page, 'SSNCrash');
	assert.equal(s.multiplier, 1); assert.equal(s.safe, 0); assert.equal(s.lost, 120); assert.deepEqual(s.winners, []);
	await feed(raw('r2', 'cancelled', []));
	s = await state(page, 'SSNCrash');
	assert.equal(s.mode, 'idle'); assert.equal(s.bettors, 0); assert.equal(s.lost, 0);
	assert.deepEqual(page.problems, []);
	await page.close();

	// Opened after the round ended: the result is shown as it stands, with nothing flown.
	const late = await open('crash', '', { width: 1920, height: 1080 });
	await late.evaluate(r => SSNPoints.feed(r), raw('r9', 'completed', three, 733));
	s = await state(late, 'SSNCrash');
	assert.equal(s.mode, 'static'); assert.equal(s.multiplier, 7.33); assert.equal(s.safe, 3); assert.equal(s.lost, 0); assert.equal(s.parachutes, 0);
	assert.deepEqual(late.problems, []);
	await late.close();
});

test('Slots display: plays every new spin once, oldest first, stops on the reels it was sent and lists who won', async () => {
	const page = await open('slots', '', { width: 1920, height: 1080 });
	const feed = raw => page.evaluate(r => SSNPoints.feed(r), raw);
	const until = (cond, timeout) => page.waitForFunction(new Function('var s = SSNSlots.state(); return ' + cond), null, { timeout: timeout || 15000, polling: 30 });
	const spin = (n, name, reels, mult, stake) => ({ n, id: 'u' + n, name, platform: 'twitch', img: '', stake: stake || 10, mult, payout: (stake || 10) * mult, reels });
	const raw = (round, status, spins) => ({ giveawayId: 'slots', roundId: round, epoch: round, revision: 1, status, count: spins.length, config: { kind: 'slots', ticketCost: 1, maxTickets: 100, rtp: 95 }, game: { spins: spins.slice().sort((a, b) => b.n - a.n).slice(0, 8), staked: 0, paid: 0 } });
	const all = [];
	const curtain = () => page.evaluate(() => [SSNPoints.resting(), SSNPoints.hidden(), document.documentElement.style.opacity].join());
	let s = await state(page, 'SSNSlots');
	assert.equal(s.mode, 'idle'); assert.equal(s.closed, true);
	assert.equal(await curtain(), 'true,true,0', 'nothing shows before the machine is opened');
	await feed(raw('r1', 'open', all));
	assert.equal(await curtain(), 'false,false,1');

	// A spin that pays nothing.
	all.push(spin(1, 'Ann', [0, 1, 2], 0));
	await feed(raw('r1', 'open', all));
	s = await state(page, 'SSNSlots');
	assert.equal(s.mode, 'spin'); assert.equal(s.n, 1); assert.equal(s.speed, 1);
	await until('s.mode === "lose"');
	s = await state(page, 'SSNSlots');
	assert.deepEqual(s.reels, [0, 1, 2]); assert.equal(s.moving, 0); assert.deepEqual(s.recent, []);
	await until('s.lastPlayed === 1');

	// Three hearts pay 5x: the reels stop on them and the winner joins the list.
	all.push(spin(2, 'Bob', [3, 3, 3], 5, 20));
	await feed(raw('r1', 'open', all));
	await until('s.mode === "win" && s.n === 2');
	s = await state(page, 'SSNSlots');
	assert.deepEqual(s.reels, [3, 3, 3]); assert.equal(s.mult, 5); assert.deepEqual(s.recent, ['Bob 100']); assert(s.coins > 0, 'a win spills coins');
	await until('s.lastPlayed === 2');

	// The state repeated plays nothing again.
	await feed(raw('r1', 'open', all));
	s = await state(page, 'SSNSlots');
	assert.equal(s.mode, 'idle'); assert.deepEqual(s.queued, []); assert.equal(s.played, 2);

	// Eight at once: played oldest first, faster while others wait.
	for (let n = 3; n <= 10; n++) all.push(spin(n, 'Viewer' + n, [n % 6, (n + 1) % 6, (n + 3) % 6], 0));
	await feed(raw('r1', 'open', all));
	s = await state(page, 'SSNSlots');
	assert.equal(s.n, 3); assert.deepEqual(s.queued, [4, 5, 6, 7, 8, 9, 10]); assert(s.speed > 2, 'a full queue is played fast');
	const order = [];
	for (let i = 0; i < 400; i++) { s = await state(page, 'SSNSlots'); if (s.n && order[order.length - 1] !== s.n) order.push(s.n); if (s.played >= 10) break; await page.waitForTimeout(60); }
	assert.deepEqual(order, [3, 4, 5, 6, 7, 8, 9, 10]);
	assert.deepEqual(s.reels, [10 % 6, 11 % 6, 13 % 6]); assert.deepEqual(s.recent, ['Bob 100']);

	// Spins missed altogether: whatever the state still holds is played, and a cancelled round stops the machine.
	const jump = []; for (let n = 31; n <= 38; n++) jump.push(spin(n, 'Late' + n, [1, 2, 4], 0));
	await feed(raw('r1', 'open', jump));
	s = await state(page, 'SSNSlots');
	assert.equal(s.n, 31); assert.deepEqual(s.queued, [32, 33, 34, 35, 36, 37, 38]);
	await feed(raw('r1', 'cancelled', []));
	s = await state(page, 'SSNSlots');
	assert.equal(s.mode, 'idle'); assert.deepEqual(s.queued, []); assert.deepEqual(s.recent, []); assert.equal(s.moving, 0); assert.equal(s.closed, true);
	await feed(raw('r2', 'open', []));
	s = await state(page, 'SSNSlots');
	assert.equal(s.round, 'r2'); assert.equal(s.closed, false); assert.equal(s.mode, 'idle');
	await feed(raw('r2', 'locked', []));
	assert.equal((await curtain()).slice(0, 4), 'true', 'a machine that is switched off goes dark');
	assert.equal((await state(page, 'SSNSlots')).closed, true);
	assert.deepEqual(page.problems, []);
	await page.close();

	// Opened when spins have already happened: winners listed, the last result on the reels, nothing replayed.
	const late = await open('slots', '', { width: 1080, height: 1920 });
	await late.evaluate(r => SSNPoints.feed(r), raw('r5', 'open', [spin(1, 'Ann', [0, 1, 2], 0), spin(2, 'Bob', [1, 1, 1], 25, 4), spin(3, 'Cy', [5, 5, 5], 2, 50)]));
	s = await state(late, 'SSNSlots');
	assert.equal(s.mode, 'idle'); assert.equal(s.played, 0); assert.deepEqual(s.queued, []); assert.deepEqual(s.recent, ['Cy 100', 'Bob 100']); assert.deepEqual(s.reels, [5, 5, 5]);
	assert.deepEqual(late.problems, []);
	await late.close();
});

test('Duel display: lists open challenges, plays each settled duel once in the order they were settled, and gives the coin to the winner', async () => {
	const page = await open('duel', '', { width: 1920, height: 1080 });
	const feed = raw => page.evaluate(r => SSNPoints.feed(r), raw);
	const until = (cond, timeout) => page.waitForFunction(new Function('var s = SSNDuel.state(); return ' + cond), null, { timeout: timeout || 15000, polling: 30 });
	const who = name => ({ id: 'id:' + name, name, platform: 'kick', img: '' });
	const pend = (n, from, to, stake) => ({ id: n, from: who(from), to, stake, expiresAt: Date.now() + 60000 });
	const res = (n, a, b, stake, winner) => ({ n, a: who(a), b: who(b), stake, winner });
	const raw = (round, status, pending, results) => ({ giveawayId: 'duel', roundId: round, epoch: round, revision: 1, status, count: 0, config: { kind: 'duel', ticketCost: 1, maxTickets: 500 }, game: { pending, results } });
	const curtain = () => page.evaluate(() => [SSNPoints.resting(), SSNPoints.hidden(), document.documentElement.style.opacity].join());
	assert.equal((await state(page, 'SSNDuel')).mode, 'idle');
	assert.equal(await curtain(), 'true,true,0', 'nothing shows before the arena is opened');
	await feed(raw('r1', 'open', [], []));
	assert.equal(await curtain(), 'false,false,1');

	// Two challenges wait: the oldest takes the arena.
	await feed(raw('r1', 'open', [pend(2, 'Bob', 'Cy', 20), pend(1, 'Ann', '', 50)], []));
	let s = await state(page, 'SSNDuel');
	assert.equal(s.mode, 'waiting'); assert.equal(s.cards, 2); assert.deepEqual(s.pending, [1, 2]); assert.equal(s.featured, 'Ann');

	// Cy accepts Bob's and wins the toss.
	await feed(raw('r1', 'open', [pend(1, 'Ann', '', 50)], [res(2, 'Bob', 'Cy', 20, 'b')]));
	s = await state(page, 'SSNDuel');
	assert.equal(s.mode, 'enter'); assert.equal(s.n, 2); assert.equal(s.winner, '', 'no winner is shown before the coin lands');
	await until('s.mode === "toss"');
	assert.equal((await state(page, 'SSNDuel')).winner, '');
	await until('s.mode === "won"');
	s = await state(page, 'SSNDuel');
	assert.equal(s.winner, 'Cy'); assert.deepEqual(s.recent, ['Cy 20']);
	await until('s.played === 1');
	s = await state(page, 'SSNDuel');
	assert.equal(s.mode, 'waiting'); assert.equal(s.lastPlayed, 2); assert.equal(s.featured, 'Ann');

	// Numbers do not follow the order duels are settled in: 5 was settled before 1, so 5 is shown first. 2 is not shown again.
	const results = [res(1, 'Ann', 'Dee', 50, 'a'), res(5, 'Eve', 'Fay', 10, 'b'), res(2, 'Bob', 'Cy', 20, 'b')];
	await feed(raw('r1', 'open', [], results));
	s = await state(page, 'SSNDuel');
	assert.equal(s.n, 5); assert.deepEqual(s.queued, [1]); assert(s.speed > 1, 'a duel is played faster while another waits');
	const order = [];
	for (let i = 0; i < 400; i++) { s = await state(page, 'SSNDuel'); if (s.n && order[order.length - 1] !== s.n) order.push(s.n); if (s.played >= 3) break; await page.waitForTimeout(60); }
	assert.deepEqual(order, [5, 1]);
	assert.deepEqual(s.recent, ['Ann 50', 'Fay 10', 'Cy 20']);
	await feed(raw('r1', 'open', [], results));
	s = await state(page, 'SSNDuel');
	assert.equal(s.mode, 'idle'); assert.deepEqual(s.queued, []); assert.equal(s.played, 3);

	// A full board, a resize, a locked arena, then a cancelled one.
	const twenty = []; for (let n = 11; n <= 30; n++) twenty.push(pend(n, 'Viewer' + n, n % 2 ? 'Rival' + n : '', n));
	await feed(raw('r1', 'open', twenty, results));
	s = await state(page, 'SSNDuel');
	assert.equal(s.cards, 20); assert.equal(s.featured, 'Viewer11');
	await page.setViewportSize({ width: 1080, height: 1920 });
	assert.equal((await state(page, 'SSNDuel')).cards, 20);
	await feed(raw('r1', 'locked', twenty, results));
	assert.equal((await state(page, 'SSNDuel')).closed, true);
	assert.equal((await curtain()).slice(0, 4), 'true', 'an arena that is switched off goes dark');
	await feed(raw('r1', 'cancelled', [], []));
	s = await state(page, 'SSNDuel');
	assert.equal(s.mode, 'idle'); assert.equal(s.cards, 0); assert.deepEqual(s.recent, []);
	await feed(raw('r2', 'open', [], [res(1, 'Gus', 'Hal', 5, 'a')]));
	s = await state(page, 'SSNDuel');
	assert.equal(s.round, 'r2'); assert.equal(s.n, 1, 'a new round plays its own duel number 1');
	assert.deepEqual(page.problems, []);
	await page.close();

	// Opened when duels have already been settled: winners listed, nothing replayed.
	const late = await open('duel', '', { width: 1080, height: 1920 });
	await late.evaluate(r => SSNPoints.feed(r), raw('r5', 'open', [pend(4, 'Ann', 'Bob', 30)], results));
	s = await state(late, 'SSNDuel');
	assert.equal(s.mode, 'waiting'); assert.equal(s.played, 0); assert.deepEqual(s.queued, []); assert.deepEqual(s.recent, ['Ann 50', 'Fay 10', 'Cy 20']);
	assert.deepEqual(late.problems, []);
	await late.close();
});

test('Quiz games: answers are matched kindly but never to a different answer in play', () => {
	const fs = require('node:fs'), vm = require('node:vm');
	const c = { window: { SSNArcade: {} }, document: {} };
	vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../games/quiz-kit.js'), 'utf8'), c);
	const Q = c.window.SSNQuiz, entry = (answer, also) => { const t = [answer].concat(also || []).map(Q.norm); return { targets: t, squashed: t.map(s => s.replace(/ /g, '')) }; };
	const known = { austria: 'austria', australia: 'australia', niger: 'niger', nigeria: 'nigeria', northkorea: 'north korea', southkorea: 'south korea', korea: 'korea', guinea: 'guinea', guineabissau: 'guinea bissau', alien: 'alien', aliens: 'aliens' };
	const cases = [
		['giraffe', 'Giraffe', [], 2], ['GIRAFFES', 'Giraffe', [], 2], ['girafe', 'Giraffe', [], 2], ['is it a giraffe?', 'Giraffe', [], 2], ['gxxaffe', 'Giraffe', [], 1], ['lion', 'Giraffe', [], 0],
		['lion king', 'The Lion King', [], 2], ['LionKing', 'The Lion King', [], 2], ['hot-dog', 'Hot dog', [], 2], ['rock & roll', 'Rock and Roll', [], 2], ['pokemon', 'Pok\u00e9mon', [], 2],
		['australa', 'Australia', [], 2], ['austria', 'Australia', [], 1], ['niger', 'Nigeria', [], 1], ['usa', 'United States', ['usa'], 2],
		['korea', 'South Korea', ['korea'], 2], ['north korea', 'South Korea', ['korea'], 1], ['is it north korea?', 'South Korea', ['korea'], 0], ['korea', 'North Korea', [], 0],
		['Guinea-Bissau', 'Guinea', [], 0], ['is it Guinea-Bissau?', 'Guinea', [], 0], ['Guinea', 'Guinea', [], 2],
		['Aliens', 'Alien', [], 1], ['Alien', 'Aliens', [], 1], ['Aliens', 'Alien', ['Aliens'], 2],
		['7', '7', [], 2], ['17', '7', [], 0], ['it', 'It', [], 2], ['is it a cat', 'It', [], 0], ['an owl', 'Owl', [], 2], ['', 'Owl', [], 0]
	];
	for (const [typed, answer, also, want] of cases) assert.equal(Q.judge(typed, entry(answer, also), known), want, JSON.stringify(typed) + ' for ' + answer);
});

test('Clue Drop: the first three right answers score in order, the answer stays hidden, and a streak pays extra', async () => {
	const custom = encodeURIComponent('animals:Giraffe=camelopard|Sleeps very little|Dark tongue|Long neck|Tallest animal;food:Pizza=camelopard|From Naples|Baked hot|By the slice|Round and cheesy');
	const page = await open('cluedrop', '?time=15&rounds=2&grace=5&custom=' + custom, { width: 1920, height: 1080 });
	const st = () => state(page, 'SSNClueDrop');
	await page.waitForFunction(() => SSNClueDrop.state().phase === 'ask', null, { timeout: 10000 });
	let s = await st();
	assert.deepEqual([s.number, s.of, s.kind, s.answer, s.prize, s.rounds, s.double], [1, 2, 'clue', '', 500, 2, false], 'the answer is not exposed while the round is open');
	assert.match(s.pattern, /^_+$/);
	const first = s.topic, word = first === 'animals' ? 'giraffe' : 'pizza';
	await say(page, 'Wren', 'hello everyone');
	await say(page, 'Echo', 'a banana maybe');
	await say(page, 'Echo', 'this is a long sentence that is clearly not a guess at all');
	s = await st();
	assert.deepEqual([s.guessers, s.winners.length], [2, 0], 'chatter is a guess, a long message is not');
	await say(page, 'River', word === 'giraffe' ? 'girafe' : 'piza');
	await say(page, 'River', word);
	await say(page, 'Milo', 'Is it a ' + word.toUpperCase() + '?');
	await say(page, 'Nova', 'camelopard');
	await say(page, 'Ava', word);
	s = await st();
	assert.deepEqual(s.winners, ['River', 'Milo', 'Nova'], 'a small slip counts, a second answer from the same chatter does not, and there are three places');
	assert.deepEqual(s.points, [500, 300, 150]);
	await page.waitForFunction(() => SSNClueDrop.state().phase === 'close', null, { timeout: 8000 });
	s = await st();
	assert.equal(s.answer.toLowerCase(), word); assert.equal(s.pattern.toLowerCase(), word);
	await page.waitForFunction(() => SSNClueDrop.state().phase === 'board', null, { timeout: 10000 });
	s = await st();
	assert.deepEqual(s.board, ['River', 'Milo', 'Nova']);
	assert.deepEqual(s.scores, { River: 500, Milo: 300, Nova: 150 });
	// Round two: a later clue is worth less, and placing twice running adds a streak bonus.
	await page.waitForFunction(() => SSNClueDrop.state().phase === 'ask' && SSNClueDrop.state().number === 2 && SSNClueDrop.state().shown >= 2, null, { timeout: 25000 });
	s = await st();
	assert.notEqual(s.topic, first, 'a round is not repeated while others are unused');
	assert.deepEqual([s.prize, s.answer], [400, '']);
	await say(page, 'Milo', 'camelopard');
	await say(page, 'Zed', 'camelopard');
	s = await st();
	assert.deepEqual([s.winners, s.points], [['Milo', 'Zed'], [450, 240]]);
	await page.waitForFunction(() => SSNClueDrop.state().phase === 'final', null, { timeout: 20000 });
	s = await st();
	assert.deepEqual(s.board, ['Milo', 'River', 'Zed', 'Nova']);
	assert.deepEqual(s.scores, { River: 500, Milo: 750, Nova: 150, Zed: 240 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Clue Drop: repainting only what changed leaves exactly the picture a whole repaint would', async () => {
	const custom = encodeURIComponent('animals:Giraffe|Sleeps very little|Dark tongue|Long neck|Tallest animal');
	const page = await open('cluedrop', '?time=60&grace=20&custom=' + custom, { width: 1920, height: 1080 });
	// Everything but the top bar (a running clock) and the tray (a bubble that wiggles).
	const clip = { x: 0, y: 216, width: 1920, height: 648 };
	const same = async label => {
		const a = await page.screenshot({ clip });
		await page.evaluate(() => window.dispatchEvent(new Event('resize')));
		await page.waitForTimeout(300);
		assert((await page.screenshot({ clip })).equals(a), label);
	};
	await page.waitForFunction(() => SSNClueDrop.state().phase === 'ask', null, { timeout: 10000 });
	await page.waitForTimeout(1500);
	await say(page, 'Wren', 'zebra'); await say(page, 'Echo', 'girxxfe');
	await page.waitForTimeout(2800);
	await same('after two guesses');
	await say(page, 'River', 'giraffe'); await say(page, 'Milo', 'giraffe');
	await page.waitForTimeout(3600);
	await same('after two winners have landed');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Sneak Peek: flags, a chosen way of hiding the picture, a picture that will not load, and a quiet room', async () => {
	let page = await open('sneakpeek', '?topic=flags&style=tiles&level=easy&time=5&rounds=3', { width: 1080, height: 1920 });
	await page.waitForFunction(() => SSNSneakPeek.state().phase === 'ask', null, { timeout: 10000 });
	let s = await state(page, 'SSNSneakPeek');
	assert.deepEqual([s.kind, s.topic, s.style, s.level, s.answer], ['pic', 'flags', 'tiles', 1, '']);
	assert(s.rounds >= 15 && s.rounds <= 40, 'only the easy flags are in play, got ' + s.rounds);
	await page.waitForFunction(() => SSNSneakPeek.state().phase === 'close', null, { timeout: 9000 });
	s = await state(page, 'SSNSneakPeek');
	assert(s.answer.length > 2); assert.deepEqual(s.winners, []); assert.equal(s.pattern.replace(/[^A-Z]/g, ''), s.answer.toUpperCase().replace(/[^A-Z]/g, ''));
	// Two rounds with nobody typing and the show rests until someone does.
	await page.waitForFunction(() => SSNSneakPeek.state().phase === 'idle', null, { timeout: 30000 });
	await say(page, 'River', 'hello');
	assert.equal((await state(page, 'SSNSneakPeek')).phase, 'card');
	assert.deepEqual(page.problems, []);
	await page.close();

	// A host's picture that cannot be fetched is dropped and another round is dealt.
	page = await open('sneakpeek', '?time=6&custom=' + encodeURIComponent('Cat|https://example.invalid/cat.png;Dog|Barks|Wags its tail'), { width: 1920, height: 1080 });
	await page.waitForFunction(() => SSNSneakPeek.state().phase === 'ask', null, { timeout: 15000 });
	s = await state(page, 'SSNSneakPeek');
	assert.deepEqual([s.kind, s.pattern, s.number], ['clue', '___', 1]);
	assert.deepEqual(page.problems, []);
	await page.close();

	// Every way of hiding a picture draws without error, in both shapes.
	for (const style of ['mosaic', 'tiles', 'zoom', 'spot', 'shadow']) {
		for (const size of [{ width: 1920, height: 1080 }, { width: 720, height: 1280 }]) {
			page = await open('sneakpeek', '?demo&time=5&topic=animals&style=' + style, size);
			await page.waitForFunction(() => SSNSneakPeek.state().phase === 'close', null, { timeout: 15000 });
			s = await state(page, 'SSNSneakPeek');
			assert.deepEqual([s.kind, s.style], ['pic', style]);
			assert.deepEqual(page.problems, [], style);
			await page.close();
		}
	}
});

test('Emoji Charades and Quiz Night: riddles come out one emoji at a time and the show mixes kinds of round', async () => {
	let page = await open('emojicharades', '?time=8&rounds=2', { width: 1920, height: 1080 });
	await page.waitForFunction(() => SSNEmojiCharades.state().phase === 'ask' && SSNEmojiCharades.state().shown >= 2, null, { timeout: 12000 });
	let s = await state(page, 'SSNEmojiCharades');
	assert.deepEqual([s.kind, s.answer, s.winners.length], ['emoji', '', 0]);
	assert(s.rounds >= 60, 'the built-in riddles are loaded, got ' + s.rounds);
	assert.deepEqual(page.problems, []);
	await page.close();

	page = await open('quiznight', '?time=5&rounds=4&board=0', { width: 1080, height: 1920 });
	const kinds = [];
	for (let n = 1; n <= 3; n++) {
		await page.waitForFunction(k => SSNQuizNight.state().phase === 'ask' && SSNQuizNight.state().number === k, n, { timeout: 20000 });
		s = await state(page, 'SSNQuizNight');
		kinds.push(s.kind);
		assert.equal(s.double, false);
		await say(page, 'River', 'no idea');
	}
	assert.deepEqual(kinds.slice().sort(), ['clue', 'emoji', 'pic'], 'three rounds, three kinds');
	assert(s.rounds > 400, 'clues, pictures, flags and riddles are all in play, got ' + s.rounds);
	await page.waitForFunction(() => SSNQuizNight.state().phase === 'ask' && SSNQuizNight.state().number === 4, null, { timeout: 20000 });
	s = await state(page, 'SSNQuizNight');
	assert.deepEqual([s.double, s.prize, s.level], [true, 1000, 3], 'the last round is the hardest and counts double');
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Pet Parade: chatters become pets, choose an animal and a hat, do tricks, and race for a ball', async () => {
	const page = await open('petparade', '?max=6', { width: 1920, height: 1080 });
	const st = async () => { const s = await state(page, 'SSNPetParade'), by = {}; s.names.forEach((n, i) => { by[n] = { kind: s.kinds[i], hat: s.hats[i], act: s.acts[i] }; }); s.by = by; return s; };
	await say(page, 'River', '!pet cat');
	await say(page, 'Milo', 'hello there');
	await say(page, 'Nova', 'rabbit');
	let s = await st();
	assert.equal(s.crowd, 3);
	assert.deepEqual([s.by.River.kind, s.by.Nova.kind, s.by.River.hat], ['cat', 'bunny', ''], 'a first message can name the animal');
	assert(['dog', 'cat', 'bunny', 'fox', 'raccoon', 'redpanda', 'capybara'].includes(s.by.Milo.kind));
	await say(page, 'Milo', '!pet dog');
	await say(page, 'River', '!hat crown');
	await say(page, 'River', '!hat nosuchhat');
	// Tricks wait until the pet has walked in.
	await page.waitForFunction(() => SSNPetParade.state().acts.every(a => a !== 'arrive'), null, { timeout: 8000 });
	await say(page, 'River', '!sit');
	s = await st();
	assert.deepEqual([s.by.Milo.kind, s.by.River.hat, s.by.River.act], ['dog', 'crown', 'sit']);
	await say(page, 'Milo', '!fetch');
	assert.equal((await st()).ball, 'air');
	await page.waitForFunction(() => SSNPetParade.state().fetches === 1, null, { timeout: 15000 });
	await say(page, 'Nova', '!duel Milo');
	assert.equal((await st()).duels, 0, 'pets do not duel');
	// A full street: the pet whose owner has been quiet longest heads home.
	for (const name of ['Ava', 'Echo', 'Wren', 'Zed', 'Pixel']) await say(page, name, 'hi');
	s = await st();
	assert.equal(s.crowd, 6);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Moon Walkers: astronauts flip, plant flags, salute a rocket and bump each other', async () => {
	const page = await open('moonwalkers', '', { width: 1080, height: 1920 });
	for (const name of ['River', 'Milo', 'Nova']) await say(page, name, 'hello');
	await page.waitForFunction(() => SSNMoonWalkers.state().acts.length === 3 && SSNMoonWalkers.state().acts.every(a => a !== 'enter'), null, { timeout: 8000 });
	await say(page, 'River', '!flag');
	await say(page, 'Milo', '!flip');
	await say(page, 'Milo', '!flag');
	let s = await state(page, 'SSNMoonWalkers');
	assert.deepEqual([s.crowd, s.flags, s.planted, s.flips, s.rocket], [3, 1, 1, 1, false], 'an astronaut in the air cannot plant a flag');
	assert(s.acts.includes('plant') && s.acts.includes('jump'));
	await say(page, 'Nova', 'for the stream', { hasDonation: '$5.00', donoValue: 5 });
	assert.equal((await state(page, 'SSNMoonWalkers')).rocket, true);
	await page.waitForFunction(() => SSNMoonWalkers.state().acts.every(a => a === 'walk' || a === 'idle'), null, { timeout: 10000 });
	await say(page, 'River', '!bump Milo');
	await page.waitForFunction(() => SSNMoonWalkers.state().duels === 1, null, { timeout: 12000 });
	await page.waitForFunction(() => !SSNMoonWalkers.state().rocket, null, { timeout: 8000 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Themed crowds: hostile words, a full street and a chatter who comes back are all handled', async () => {
	const page = await open('petparade', '?max=4', { width: 1920, height: 1080 });
	// Words that are properties of every object must not be taken for an animal or a trick.
	await say(page, 'Mallory', '!pet constructor');
	await say(page, 'Mallory', '!constructor');
	await say(page, 'Mallory', '!pet __proto__');
	await say(page, 'Mallory', '!hat toString');
	let s = await state(page, 'SSNPetParade');
	assert.equal(s.crowd, 1); assert(['arrive', 'walk', 'idle'].includes(s.acts[0]), s.acts[0]);
	// A burst far beyond the limit: four stay, and the ones on their way out are bounded too.
	for (let n = 0; n < 20; n++) await say(page, 'Viewer' + n, 'hi');
	s = await state(page, 'SSNPetParade');
	assert.equal(s.crowd, 4);
	assert(s.names.length <= 10, 'at most six can be leaving at once, got ' + s.names.length);
	// Someone pushed out who speaks again before they have gone keeps their pet instead of getting a second one.
	const leaving = s.names[s.acts.indexOf('leave')];
	await say(page, leaving, 'wait, I am still here');
	s = await state(page, 'SSNPetParade');
	assert.equal(s.names.filter(n => n === leaving).length, 1);
	assert.notEqual(s.acts[s.names.indexOf(leaving)], 'leave');
	assert.equal(s.crowd, 4, 'someone quieter makes room for the one who came back');
	await page.setViewportSize({ width: 640, height: 1080 });
	await page.waitForTimeout(600);
	await page.setViewportSize({ width: 1920, height: 1080 });
	await page.waitForTimeout(600);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Bot Squad: chatters become robots that beep, scan, dance and zap each other', async () => {
	const page = await open('botsquad', '', { width: 1920, height: 1080 });
	const free = () => page.waitForFunction(() => SSNBotSquad.state().acts.length === 4 && SSNBotSquad.state().acts.every(a => a === 'walk' || a === 'idle'), null, { timeout: 12000 });
	for (const name of ['River', 'Milo', 'Nova', 'Ava']) await say(page, name, 'hello');
	await free();
	let s = await state(page, 'SSNBotSquad');
	assert.equal(s.crowd, 4);
	for (const shape of s.shapes) assert(['box', 'barrel', 'capsule', 'cone'].includes(shape), shape);
	for (const drive of s.drives) assert(['wheels', 'tracks', 'hover', 'legs'].includes(drive), drive);
	await say(page, 'River', '!beep');
	await say(page, 'Milo', '!scan');
	await say(page, 'Nova', '!boogie');
	await say(page, 'Nova', '!beep');
	s = await state(page, 'SSNBotSquad');
	assert.deepEqual([s.beeps, s.scans], [1, 1], 'a robot that is busy dancing does not beep');
	const by = {}; s.names.forEach((n, i) => { by[n] = s.acts[i]; });
	assert.deepEqual([by.River, by.Milo, by.Nova], ['beep', 'scan', 'dance']);
	await say(page, 'Ava', 'thanks!', { hasDonation: '$5.00', donoValue: 5 });
	await free();
	await say(page, 'Ava', '!zap Milo');
	await page.waitForFunction(() => SSNBotSquad.state().duels === 1, null, { timeout: 12000 });
	await page.setViewportSize({ width: 1080, height: 1920 });
	await page.waitForTimeout(500);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Pixel Heroes: chatters pick a class, level up by chatting, and bring a monster down together', async () => {
	let page = await open('pixelheroes', '', { width: 1920, height: 1080 });
	const st = async () => { const s = await state(page, 'SSNPixelHeroes'), by = {}; s.names.forEach((n, i) => { by[n] = { cls: s.classes[i], level: s.levels[i], act: s.acts[i] }; }); s.by = by; return s; };
	await say(page, 'River', '!class mage');
	await say(page, 'Milo', 'hello');
	await say(page, 'Nova', 'archer');
	let s = await st();
	assert.equal(s.crowd, 3);
	assert.deepEqual([s.by.River.cls, s.by.Nova.cls, s.by.River.level], ['mage', 'archer', 1], 'a first message can name the class');
	assert(['knight', 'mage', 'archer', 'rogue', 'healer'].includes(s.by.Milo.cls));
	await page.waitForFunction(() => SSNPixelHeroes.state().acts.every(a => a !== 'enter'), null, { timeout: 8000 });
	await say(page, 'Milo', '!class knight');
	await say(page, 'Milo', '!class constructor');
	assert.equal((await st()).by.Milo.cls, 'knight');
	// Chatting earns experience, but not faster than once every two seconds.
	for (let n = 0; n < 4; n++) { await say(page, 'River', 'gg'); await say(page, 'River', 'gg again'); await page.waitForTimeout(2100); }
	s = await st();
	assert.equal(s.by.River.level, 2, 'four counted messages are 40 XP: past the 30 needed for level two, short of level three');
	assert.equal(s.by.Nova.level, 1);
	assert.deepEqual(page.problems, []);
	await page.close();

	// The demo sends monsters often: one arrives, the party attacks, and it falls.
	page = await open('pixelheroes', '?demo', { width: 1080, height: 1920 });
	await page.waitForFunction(() => SSNPixelHeroes.state().monster !== '', null, { timeout: 30000 });
	s = await state(page, 'SSNPixelHeroes');
	assert(['slime', 'bat', 'mushroom', 'skeleton'].includes(s.monster), s.monster);
	assert(s.monsterHp > 0);
	await page.waitForFunction(() => SSNPixelHeroes.state().slain >= 1, null, { timeout: 60000 });
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('Monster Mob: every chatter gets a different monster, and they roar, share cookies, tickle and ride each other', async () => {
	const page = await open('monstermob', '?max=12', { width: 1920, height: 1080 });
	const st = async () => { const s = await state(page, 'SSNMonsterMob'), by = {}; s.names.forEach((n, i) => { by[n] = { look: s.looks[i], act: s.acts[i] }; }); s.by = by; return s; };
	const settle = () => page.waitForFunction(() => SSNMonsterMob.state().acts.every(a => a === 'walk' || a === 'idle'), null, { timeout: 15000 });
	// A first message can order the parts; words that are properties of every object are not parts.
	await say(page, 'Mallory', '!monster constructor __proto__ toString');
	await say(page, 'River', '!monster blue ghost wings');
	await say(page, 'Wren', '!monster wide stalks orange');
	await say(page, 'Zed', '!monster wide stalks green');
	for (const name of ['Milo', 'Nova', 'Ava', 'Echo', 'Pixel', 'Sunny']) await say(page, name, 'hello');
	let s = await st();
	assert.equal(s.crowd, 10);
	assert.match(s.by.River.look, /^ghost blue skin .* wing float none$/);
	assert.match(s.by.Wren.look, /^lump .* stalks /);
	assert.match(s.by.Zed.look, /^lump green .* stalks /);
	const pairs = s.looks.map(l => l.split(' ').slice(0, 2).join(' '));
	for (const name of ['Milo', 'Nova', 'Ava', 'Echo', 'Pixel', 'Sunny']) assert.equal(pairs.filter(p => p === pairs[s.names.indexOf(name)]).length, 1, name + ' shares a body and a colour with someone: ' + pairs.join(', '));
	assert(new Set(s.shapes).size >= 6, 'the street is a mix of bodies: ' + s.shapes.join(' '));
	await settle();
	// A roar, a cookie thrown to a neighbour, and a new monster to order.
	await say(page, 'Milo', '!roar');
	await say(page, 'Nova', '!feed River');
	await say(page, 'Ava', '!monster red box fuzzy cyclops');
	await say(page, 'Ava', '!monster nosuchpart');
	s = await st();
	assert.deepEqual([s.roars, s.cookies, s.made, s.by.Milo.act], [1, 1, 5, 'roar'], 'a second new monster straight after the first is ignored');
	assert.match(s.by.Ava.look, /^box red fur .* one /);
	await page.waitForFunction(() => SSNMonsterMob.state().eaten === 1, null, { timeout: 8000 });
	await settle();
	await say(page, 'Echo', '!tickle Pixel');
	await page.waitForFunction(() => SSNMonsterMob.state().tickles === 1, null, { timeout: 15000 });
	s = await st();
	assert.deepEqual([s.by.Echo.act, s.by.Pixel.act], ['tickle', 'giggle']);
	// One low, wide monster climbs on another, rides about, and hops off when told.
	await settle();
	await say(page, 'Zed', '!ride Wren');
	await page.waitForFunction(() => SSNMonsterMob.state().riding === 1, null, { timeout: 15000 });
	await say(page, 'Zed', '!roar');
	await say(page, 'Wren', '!ride');
	s = await st();
	assert.deepEqual([s.rides, s.roars, s.by.Zed.act], [1, 1, 'ride'], 'a rider only rides, and a monster with a rider does not climb');
	await say(page, 'Zed', '!jump');
	assert.equal((await st()).riding, 0);
	// A tip rains cookies on the neighbours.
	await settle();
	await say(page, 'Sunny', 'for the stream', { hasDonation: '$5.00', donoValue: 5 });
	assert((await st()).cookies >= 5);
	await page.waitForFunction(() => { const s = SSNMonsterMob.state(); return s.cookies === 0 && s.eaten >= 5; }, null, { timeout: 10000 });
	// A crowd far beyond the limit, and a window that changes shape under it.
	for (let n = 0; n < 20; n++) await say(page, 'Viewer' + n, n % 3 ? 'hi' : '!monster');
	assert.equal((await st()).crowd, 12);
	await page.setViewportSize({ width: 640, height: 1080 });
	await page.waitForTimeout(600);
	await page.setViewportSize({ width: 1920, height: 1080 });
	await page.waitForTimeout(600);
	assert.deepEqual(page.problems, []);
	await page.close();
});

test('8-Bit Bunch: every chatter is a different pixel character, and they earn coins, shoot, power up, warp and follow', async () => {
	const page = await open('bitbunch', '?max=12', { width: 1920, height: 1080 });
	const st = async () => { const s = await state(page, 'SSNBitBunch'), by = {}; s.names.forEach((n, i) => { by[n] = { kind: s.kinds[i], colour: s.colours[i], coins: s.coins[i], act: s.acts[i] }; }); s.by = by; return s; };
	const settle = () => page.waitForFunction(() => SSNBitBunch.state().acts.every(a => a === 'walk' || a === 'idle'), null, { timeout: 20000 });
	// A first message can ask for a character; words that are properties of every object are not characters.
	await say(page, 'Mallory', '!char constructor __proto__ toString');
	await say(page, 'River', '!char blue wizard');
	for (const name of ['Milo', 'Nova', 'Ava', 'Echo', 'Wren', 'Zed', 'Pixel', 'Sunny']) await say(page, name, 'hello');
	let s = await st();
	assert.equal(s.crowd, 10);
	assert.deepEqual([s.by.River.kind, s.by.River.colour], ['wizard', 'blue']);
	assert.equal(new Set(s.kinds).size, 10, 'ten chatters, ten different characters: ' + s.kinds.join(' '));
	assert(s.cast >= 30, 'a cast of ' + s.cast);
	await settle();
	// Chat earns a coin, but not for every line of a burst.
	assert.equal((await st()).by.Milo.coins, 1, 'the hello that brought them in counts');
	await page.waitForTimeout(1600);
	await say(page, 'Milo', 'gg');
	await say(page, 'Milo', 'gg again');
	assert.equal((await st()).by.Milo.coins, 2, 'one more for the burst, not two');
	await page.waitForFunction(() => SSNBitBunch.state().pops === 0, null, { timeout: 5000 });
	// A shot lands on the one it was aimed at, and the gun needs a moment before the next.
	await say(page, 'Nova', '!shoot Ava');
	await say(page, 'Nova', '!shoot Ava');
	await page.waitForFunction(() => SSNBitBunch.state().hits === 1, null, { timeout: 8000 });
	assert.equal((await st()).fired, 1);
	await say(page, 'Echo', '!power');
	await say(page, 'Echo', '!power');
	s = await st();
	assert.deepEqual([s.powers, s.big], [1, 1]);
	await settle();
	await say(page, 'Wren', '!warp');
	await say(page, 'Ava', '!char red knight');
	s = await st();
	assert.deepEqual([s.by.Wren.act, s.warps, s.by.Ava.kind, s.by.Ava.colour], ['warp', 1, 'knight', 'red']);
	// A line forms behind a leader, and cannot close into a ring.
	await settle();
	await say(page, 'Zed', '!follow Pixel');
	await say(page, 'Sunny', '!follow Zed');
	await say(page, 'Pixel', '!follow Sunny');
	s = await st();
	assert.deepEqual([s.following, s.by.Zed.act, s.by.Sunny.act, s.by.Pixel.act === 'follow'], [2, 'follow', 'follow', false]);
	await say(page, 'Zed', '!stop');
	assert.equal((await st()).following, 1);
	// A tip: a chest, five coins for the tipper and more thrown across the street for whoever gets there.
	const before = (await st()).earned;
	await say(page, 'Milo', 'for the stream', { hasDonation: '$5.00', donoValue: 5 });
	s = await st();
	assert.deepEqual([s.chests, s.big, s.by.Milo.coins], [1, 2, 8], 'two already, five for the tip and one for the message it came with');
	await page.waitForFunction(n => { const s = SSNBitBunch.state(); return s.chests === 0 && s.earned >= n + 5 + 6; }, before, { timeout: 15000 });
	// A crowd far beyond the limit, and a window that changes shape under it.
	for (let n = 0; n < 20; n++) await say(page, 'Viewer' + n, n % 3 ? 'hi' : '!char');
	assert.equal((await st()).crowd, 12);
	await page.setViewportSize({ width: 640, height: 1080 });
	await page.waitForTimeout(600);
	await page.setViewportSize({ width: 1920, height: 1080 });
	await page.waitForTimeout(600);
	assert.deepEqual(page.problems, []);
	await page.close();
});
