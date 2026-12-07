/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Pet Parade: everyone who chats becomes a pet trotting along the bottom of the stream, with their name over its head.
// Pets sit, nap and sniff about on their own, perk up when their owner talks, and know a few tricks: !sit, !beg, !paw,
// !spin, !jump, !nap, !dig, !zoomies, !hug and !fetch. !pet cat picks the animal and !hat party puts a hat on it.
// The animals are the ones from the Overlay Studio pets (overlays/templates/petrig.js); crowd-kit.js keeps the crowd.
(function () {
	'use strict';
	var K = window.SSNArcade, R = window.SSO.petRig, S = 0.95, P = String.fromCodePoint;
	// The picture each pet is painted into, in the strip's units: its feet stand at (ox, oy).
	var BOX = { w: 214, h: 182, ox: 107, oy: 166 };
	// What a chatter may call each animal, and how common each is when nobody chooses.
	var WORDS = { dog: 'dog', puppy: 'dog', pup: 'dog', cat: 'cat', kitty: 'cat', kitten: 'cat', bunny: 'bunny', rabbit: 'bunny', fox: 'fox', raccoon: 'raccoon', racoon: 'raccoon', panda: 'redpanda', redpanda: 'redpanda', capybara: 'capybara', capy: 'capybara' };
	var ODDS = [['dog', 0.26], ['cat', 0.26], ['bunny', 0.14], ['fox', 0.12], ['raccoon', 0.08], ['redpanda', 0.08], ['capybara', 0.06]];
	var HATS = R.HATS, EVERYDAY = ['party', 'beanie', 'cap', 'flower', 'bow', 'headphones', 'shades', 'tophat'];
	var TRICKS = { sit: 2.6, down: 3, lie: 3, beg: 2.4, treat: 2.4, dig: 2.6, nap: 7, sleep: 7, speak: 1.3, bark: 1.3, meow: 1.3 };
	var ball = null, fetches = 0, has = Object.prototype.hasOwnProperty;
	// Chat can type any word at all, so the tables are only ever read for words that are really in them.
	function animal(word) { return has.call(WORDS, word) ? WORDS[word] : ''; }

	function kindFor(key) { var r = K.hash('pet:' + key), n; for (n = 0; n < ODDS.length; n++) { r -= ODDS[n][1]; if (r < 0) return ODDS[n][0]; } return 'dog'; }
	function dress(c, kind, hat) {
		var d = c.d, coats = Object.keys(R.COATS[kind]);
		d.kind = kind; d.coat = coats[Math.floor(K.hash('coat:' + c.p.key + kind) * coats.length)]; d.hat = hat;
		d.rig = R.create(kind, d.coat, { hat: hat });
		d.rig.noShadow = true; d.pose = ''; d.idle = d.idle || 'stand'; d.was = '';
		if (c.cvAt > 0) c.cvAt = 0;
	}
	function gait(c, fast) { var a = c.d.kind; return a === 'bunny' ? (fast ? 'bound' : 'hop') : fast ? (a === 'capybara' ? 'trot' : 'run') : 'walk'; }
	function pose(c, name, extra) { var d = c.d, key = name + (extra ? JSON.stringify(extra) : ''); if (d.pose !== key) { d.pose = key; R.pose(d.rig, name, extra); } }
	// Where the pet's mouth is, in the strip's units.
	function mouth(c) { var rig = c.d.rig, KK = rig.K; return { x: c.x + c.dir * (KK.mouthX || KK.headX || 30) * S * c.k, y: c.gy + c.y - ((KK.mouthY || KK.headY || 40) + (rig.galt || 0)) * S * c.k }; }
	function hearts(c, n) { var i; for (i = 0; i < n; i++) K.fx.pop(String.fromCharCode(0x2764), c.x + K.rand(-30, 30), c.gy - 90 - i * 16, '#ff8fab', 30); }

	// ---- Fetch: a ball is thrown, the nearest pets race for it, and the one that gets there brings it home ----
	function throwBall(c, X) {
		var far = c.x < X.st.W / 2 ? K.rand(X.st.W * 0.55, X.st.W - 90) : K.rand(90, X.st.W * 0.45), list, n;
		if (ball) return false;
		ball = { x: c.x, y: -70, x0: c.x, tx: far, t: 0, T: 1.1, state: 'air', by: c, got: null, rot: 0, gone: 0 };
		list = X.crowd.filter(function (o) { return o !== c && X.free(o); }).sort(function (a, b) { return Math.abs(a.x - far) - Math.abs(b.x - far); }).slice(0, 3);
		for (n = 0; n < list.length; n++) { list[n].d.after = ball; X.run(list[n], far + (n - 1) * 26, K.rand(230, 300), reach); }
		X.act(c, 'watch', 2.4);
		return true;
	}
	// A runner has got to where the ball was thrown. If it is still in the air they wait for it; if someone beat them
	// to it, or this is not the ball they set off after, they give up.
	function reach(c, X) {
		var b = c.d.after;
		if (!b || b !== ball || ball.got) { c.d.after = null; X.rest(c, 0.5); return; }
		if (ball.state === 'air') { X.act(c, 'watch', 3); return; }
		grab(c, X);
	}
	function grab(c, X) {
		var by = ball.by;
		c.d.after = null;
		ball.got = c; ball.state = 'held'; ball.gone = X.clock + 9;
		fetches++; c.shown = X.clock;
		K.fx.pop(String.fromCharCode(0x2605), c.x, c.gy - 120, '#ffd43b', 44);
		K.fx.spark(c.x, c.gy - 30, '#ffe066', 12, 300, 5, 0.5);
		K.award(c.p, 1, true);
		// Back to whoever threw it, if they are still about.
		if (by && X.crowd.indexOf(by) >= 0 && by.act !== 'leave') X.run(c, by.x + (c.x < by.x ? -62 : 62) * by.k, 200, home);
		else X.act(c, 'proud', 2.2);
	}
	function home(c, X) {
		var by = ball && ball.got === c ? ball.by : null;
		if (ball && ball.got === c) ball = null;
		X.act(c, 'happy', 1.6);
		if (by && X.crowd.indexOf(by) >= 0 && X.free(by)) { by.dir = c.x > by.x ? 1 : -1; X.act(by, 'happy', 1.4); }
	}
	function ballSprite() {
		return K.sprite('pet:ball', 48, 48, function (g) {
			var grad = g.createRadialGradient(18, 16, 2, 24, 24, 22);
			grad.addColorStop(0, '#eaff7a'); grad.addColorStop(1, '#9ccf1a');
			g.beginPath(); g.arc(24, 24, 20, 0, 6.2832); g.fillStyle = grad; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.8)'; g.stroke();
			g.beginPath(); g.arc(8, 24, 18, -0.9, 0.9); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.5; g.stroke();
			g.beginPath(); g.arc(40, 24, 18, 2.24, 4.04); g.stroke();
		});
	}

	window.SSNPetParade = window.SSNCrowd.run({
		enter: 'walk', max: 24, room: 88, pace: 0.9, shadow: 38, heart: 130, gap: 52, budget: 3,
		skip: ['duel'], alias: { paw: 'wave', hi: 'wave', spin: 'dance', nuzzle: 'hug', cuddle: 'hug' },
		demo: ['!sit', '!jump', '!paw', '!beg', '!spin', '!hug', '!fetch', '!nap', '!zoomies', '!dig', '!fetch', '!sit'],
		box: BOX,
		top: function (c) { return ((c.d.rig.K.topY || 70) + (c.d.rig.galt || 0)) * S + (c.d.hat ? 16 : 6); },
		join: function (c, msg) {
			var word = msg && msg.cmd === 'pet' ? animal(msg.arg) : msg && msg.words.length === 1 ? animal(msg.cmd) : '', member = c.p.member;
			// Members' pets wear a hat from the start; anyone can ask for one with !hat.
			dress(c, word || kindFor(c.p.key), member ? EVERYDAY[Math.floor(K.hash('hat:' + c.p.key) * EVERYDAY.length)] : '');
		},
		command: function (c, cmd, msg, X) {
			var d = c.d;
			var word = animal(msg.arg), hat, trick = has.call(TRICKS, cmd);
			if (cmd === 'pet') { if (word && word !== d.kind) { dress(c, word, d.hat); K.fx.spark(c.x, c.gy - 40, '#ffffff', 10, 260, 5, 0.45); } return true; }
			if (cmd === 'hat') {
				// The hat goes on the pet as it is: nothing else about it changes.
				hat = msg.arg === 'off' || msg.arg === 'none' ? '' : HATS.indexOf(msg.arg) >= 0 ? msg.arg : null;
				if (hat !== null && hat !== d.hat) { d.hat = d.rig.hat = hat; if (c.cvAt > 0) c.cvAt = 0; }
				return true;
			}
			if (!X.free(c)) return trick || cmd === 'fetch' || cmd === 'ball' || cmd === 'zoomies' || cmd === 'run';
			if (cmd === 'fetch' || cmd === 'ball') { throwBall(c, X); return true; }
			if (cmd === 'zoomies' || cmd === 'run') { d.laps = 3; X.run(c, c.x < X.st.W / 2 ? X.st.W - 80 : 80, 330, lap); return true; }
			if (trick) {
				X.act(c, cmd === 'down' ? 'lie' : cmd === 'treat' ? 'beg' : cmd === 'sleep' ? 'nap' : cmd === 'bark' || cmd === 'meow' ? 'speak' : cmd, TRICKS[cmd]);
				if (c.act === 'speak') { c.bubble = P(0x1F3B5); c.bubbleAt = X.clock; }
				if (c.act === 'nap') { c.bubble = P(0x1F4A4); c.bubbleAt = X.clock + 0.8; }
				return true;
			}
			return false;
		},
		// Their owner spoke: a happy wag where they sit, or a skip in their step if they are on the move.
		chat: function (c, msg, X) { if (c.act === 'idle') X.act(c, 'happy', 1.3); else if (c.act === 'walk' && c.y >= 0) { c.vy = -210; c.d.joy = X.clock + 1.2; } },
		tip: function (c, msg, X) { hearts(c, 5); K.fx.burst(c.x, c.gy - 110, '#ffd43b', 26, 420); if (X.free(c)) X.act(c, 'love', 3); },
		hz: function (c, X) {
			var a = c.act;
			// Walking and tricks need a fresh picture often; a pet that has settled only blinks, breathes and wags.
			if (c.y < 0 || X.moving(c)) return 13;
			if (a === 'nap') return c.t < 2 ? 12 : 2;
			return a === 'idle' ? (c.d.rig.time - c.d.rig.posedAt < 1.2 ? 12 : 4) : 13;
		},
		step: function (c, dt, X) {
			var d = c.d, rig = d.rig, a = c.act, r, k = S * c.k;
			// The kit moves the pet; the rig only needs to know how far, to put its feet down in step.
			rig.moved = (c.moved || 0) / k; rig.speed = X.moving(c) ? c.speed / S : rig.speed * Math.exp(-8 * dt);
			rig.gait = gait(c, a === 'run' || a === 'leave' || a === 'arrive' || ((a === 'hug') && !c.met));
			if (a !== d.was) {
				d.was = a;
				if (a === 'idle') { r = Math.random(); d.idle = r < 0.36 ? 'sit' : r < 0.5 ? 'sitlook' : r < 0.66 ? 'stand' : r < 0.76 ? 'loaf' : r < 0.86 ? 'lie' : r < 0.94 ? 'sniff' : 'yawn'; }
			}
			if (c.y < 0 && (a === 'jump' || a === 'fly' || a === 'dance')) pose(c, c.vy < 0 ? 'airup' : 'airdown');
			else if (a === 'jump' || a === 'enter') pose(c, 'crouch');
			else if (X.moving(c)) pose(c, ball && ball.got === c ? 'carry' : 'stand', { tl: a === 'walk' && !(d.joy > X.clock) ? 0.25 : 0.6 });
			else if (a === 'idle') pose(c, d.idle === 'yawn' && c.t > 1.2 ? 'sit' : d.idle);
			else if (a === 'wave') pose(c, 'wave');
			else if (a === 'dance') { pose(c, ['happy', 'tall', 'happy', 'bow'][Math.floor(c.t * 2.2) % 4]); if (c.y >= 0 && c.t % 0.9 < dt) c.vy = -230; }
			else if (a === 'hug') pose(c, c.both ? 'love' : 'happy');
			else if (a === 'happy' || a === 'proud') pose(c, ball && ball.got === c ? 'carry' : 'happy');
			else if (a === 'love') pose(c, 'love');
			else if (a === 'sit') pose(c, 'sit');
			else if (a === 'lie') pose(c, 'lie');
			else if (a === 'beg') pose(c, 'beg');
			else if (a === 'dig') pose(c, 'dig');
			else if (a === 'nap') pose(c, c.t < 0.8 ? 'yawn' : 'sleep');
			else if (a === 'speak') pose(c, 'alert', { mo: 0.8 });
			else if (a === 'watch') pose(c, 'alert');
			else pose(c, 'stand');
			if (a === 'dig' && c.t % 0.25 < dt) K.fx.spark(c.x + c.dir * 30 * c.k, c.gy - 4, '#c9a36a', 2, 200, 4, 0.4);
			// Eyes on the ball while one is about.
			if (ball && ball.state !== 'held') { rig.lookTo.x = K.clamp((ball.x - c.x) / 300, -1, 1) * c.dir; rig.lookTo.y = K.clamp((-ball.y - 60) / 160, -1, 1); }
			else { rig.lookTo.x = 0; rig.lookTo.y = 0; }
			R.step(rig, dt);
		},
		tick: function (dt, X) {
			var u, m;
			if (!ball) return;
			if (ball.state === 'air') {
				ball.t += dt; u = Math.min(1, ball.t / ball.T);
				ball.x = K.lerp(ball.x0, ball.tx, u); ball.y = -70 * (1 - u) - 190 * 4 * u * (1 - u); ball.rot += dt * 9;
				if (u >= 1) { ball.state = 'ground'; ball.y = 0; ball.gone = X.clock + 6; K.fx.spark(ball.x, X.GY, '#ffffff', 5, 140, 4, 0.3); }
			} else if (ball.state === 'ground') {
				// Whoever was sent for it may already be standing there, watching it come down.
				X.crowd.forEach(function (o) { if (ball && !ball.got && o.d.after === ball && o.act === 'watch' && Math.abs(o.x - ball.x) < 70) grab(o, X); });
			} else if (ball.got) { m = mouth(ball.got); ball.x = m.x; ball.y = m.y - X.GY; }
			if (ball && X.clock > ball.gone && ball.state !== 'air') ball = null;
		},
		// A pet that leaves with the ball takes it out of play; one that threw it is no longer waiting for it back.
		gone: function (c) { if (ball && ball.got === c) ball = null; else if (ball && ball.by === c) ball.by = null; },
		resize: function (scale) { if (ball) { ball.x *= scale; ball.x0 *= scale; ball.tx *= scale; } },
		paint: function (g, c) { R.draw(g, c.d.rig, BOX.ox, BOX.oy, S, c.dir); },
		over: function (ctx, X) {
			var s;
			if (!ball) return;
			s = ball.state === 'held' ? 20 : 26;
			if (ball.state !== 'held') K.shadow(ctx, ball.x, X.GY + 2, 16, 5, 0.35);
			ctx.save(); ctx.translate(ball.x, X.GY + ball.y - (ball.state === 'held' ? 0 : 13)); ctx.rotate(ball.rot);
			ctx.drawImage(ballSprite(), -s / 2, -s / 2, s, s);
			ctx.restore();
		},
		state: function (X) { return { kinds: X.crowd.map(function (c) { return c.d.kind; }), hats: X.crowd.map(function (c) { return c.d.hat; }), ball: ball ? ball.state : '', fetches: fetches }; }
	});
	function lap(c, X) {
		if (--c.d.laps > 0) X.run(c, c.x < X.st.W / 2 ? X.st.W - 80 : 80, 330, lap);
		else X.act(c, 'happy', 1.4);
	}
})();
