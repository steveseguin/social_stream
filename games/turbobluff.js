/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade, R = window.SSNRetro, g = R.g, box = R.box, text = R.text;
	var ballots = window.SSNArcadeDisplay.ballot(3), seconds = K.demo ? 6 : K.num('lanevote', 15, 5, 90), timer = R.timer(seconds);
	var voters = new Map(), driver, chatScore = 0, hostScore = 0, goal = 6, round = 0;
	var cpu, host, lane, block, phase, elapsed, demoAt, bonus, caught, points, champion, lastLane = -1;
	var cyan = '#53faff', pink = '#ff699c', night = '#170e36';

	function start() {
		if (champion) { round = chatScore = hostScore = 0; lastLane = -1; }
		round++;
		bonus = Math.floor(Math.random() * 3);
		// Commit the automatic driver's prediction before seeing any current ballots.
		cpu = lastLane >= 0 && Math.random() < 0.25 ? lastLane : K.pick([bonus, 0, 1, 2]);
		host = lane = block = -1;
		champion = false;
		phase = 'pick'; elapsed = demoAt = 0;
		voters.clear(); ballots.clear(); timer.reset();
	}
	function chat(m) {
		var match = /^(?:!lane\s+)?([123])$/.exec(m.lower);
		if (!match || phase !== 'pick' || !timer.accepts(m)) return;
		var n = +match[1] - 1;
		if (!ballots.cast(m, n)) return;
		voters.set(m.voterKey, { name: m.player.name, lane: n });
		timer.open();
	}
	function choose(n) {
		if (phase !== 'pick' || !timer.accepts()) return;
		host = n;
		R.chime(370, 494);
	}
	function reveal() {
		lane = ballots.result();
		driver = K.pick(Array.from(voters.values()).filter(function (v) { return v.lane === lane; })).name;
		block = host >= 0 ? host : cpu;
		lastLane = lane;
		caught = block === lane;
		points = (caught ? 2 : 1) * (lane === bonus ? 2 : 1);
		phase = 'race'; elapsed = 0;
		R.chime(330, 440, 660);
	}
	function finish() {
		phase = 'finish'; elapsed = 0;
		if (caught) { hostScore += points; R.chime(220, 165, 110); }
		else { chatScore += points; R.chime(523, 659, 784, 1046); }
		champion = Math.max(chatScore, hostScore) >= goal;
		if (!K.calm) K.fx.burst(R.w / 2, R.h * 0.5, caught ? pink : cyan, champion ? 80 : 26, 95);
	}
	function step(dt) {
		elapsed += dt;
		if (phase === 'pick') {
			if (K.demo && elapsed >= demoAt) {
				K.say(K.pick(K.names), '!lane ' + (K.pick([0, 1, 2, bonus]) + 1));
				demoAt += 0.35;
			}
			if (timer.done()) reveal();
		} else if (phase === 'race' && elapsed >= 2.45) finish();
		else if (phase === 'finish' && elapsed >= (champion ? 6 : 3.6)) start();
	}
	function car(light, color, dark) {
		var half = [
			'...............kkkkkkkkkk',
			'.............kkwwwwwwwwww',
			'............kwccccccccccc',
			'...........kwdddbbbbbbbbb',
			'..........kdcbbbhhhhhhhhh',
			'.........kwcbbhhhhhiiiiii',
			'....kkk.kwcbbhhhhiiiiibbb',
			'...kwwckwcbbhhhiiibbbbbbb',
			'...kcdkkcbhhhhbbbbbbbbbbb',
			'....kdkwccccccccccccccccc',
			'...kkkkkkkkkkkkkkkkkkkkkk',
			'..kwwwwwwwwwwwwwwwwwwwwww',
			'..kccckddcccccccccccccccc',
			'.kcccdkkkkkkkkkkkkkkkkkkk',
			'.kcdkkwwwwwwwwwwkkkkkkddd',
			'kccckkrrrrrrrrrrkdddddkkk',
			'kccckkrrrrrrrrrrkddddkwww',
			'kddckkkkkkkkkkkkkddddkwww',
			'kddcccccccccccccccccccccc',
			'kkddddddddddddddddddddddd',
			'kkbbbbbbkkkkkkkkkkkkkkkkk',
			'kkbbbbbbkkwkkwkkbbbbbbbbb',
			'.kkkkkkk.kkkkkk..........'
		];
		return R.sprite(half.map(function (s) { return s + s.split('').reverse().join(''); }),
			{ k:'#0b0922', w:light, c:color, d:dark, b:'#1c1539', h:'#43347c', i:'#a969a5', r:'#ff3c5c' });
	}
	var racer = car('#d3ffff', '#20e3f4', '#12609b'), pace = car('#ffeabb', '#ff416f', '#a11659');
	var palm = R.sprite([
		'..........ppp..........',
		'.....ppp...ppp...pppp..',
		'...ppppppp..pp.ppppppp.',
		'..pp..ppppppppppp...ppp',
		'...ppppppppppppppppp..p',
		'.ppppp..pppppp...ppppp.',
		'ppp...pppp.pp.pppp...pp',
		'p....ppp..ppp...ppp...p',
		'....ppp....ppp....pp...',
		'....p......ppp....pp...',
		'...........ppp.........',
		'............ppp........',
		'............ppp........',
		'............ppp........',
		'............ppp........',
		'...........pppp........',
		'...........pppp........',
		'..........ppppp........',
		'..........ppppp........',
		'.........pppppp........'
	], { p:'#190e39' });
	function skyline(cx, horizon) {
		var w = R.w, radius = R.tall ? 52 : 35;
		R.sky(0, horizon, ['#100f3c','#5f228c','#ee4d99','#ff995c','#ffe476']);
		for (var i = 0; i < 55; i++) box((i * 183.7) % w, (i * i * 13) % (horizon * 0.48), 1, 1, '#ffcafc');
		var sun = g.createLinearGradient(0, horizon - radius * 2.3, 0, horizon);
		sun.addColorStop(0, '#fffac0'); sun.addColorStop(0.5, '#ffda51'); sun.addColorStop(1, '#ff4475');
		for (i = -radius; i <= radius; i++) {
			if (i >= -5 && i % 5 < 1 + i / 15) continue;
			var side = Math.round(Math.sqrt(radius * radius - i * i));
			box(cx - side, horizon - radius - 6 + i, side * 2, 1, sun);
		}
		for (var x = 0; x < w; x += 2) {
			var d = Math.min(1, Math.abs(x - cx) / 96);
			var h = (18 + 8 * Math.sin(x / 11) + 2 * Math.sin(x / 2.7) + 9 * Math.cos(x / 19)) * d;
			box(x, horizon - h, 2, h + 1, '#934080');
		}
		for (i = 0; i < 40; i++) {
			x = i * 13 - 6;
			if (Math.abs(x - cx) < 48) continue;
			var top = Math.floor(horizon - 7 - K.hash(i + 'tower') * 41);
			box(x, top, 12, horizon - top, '#331853');
			box(x + 1, top, 2, horizon - top, '#612671');
			if (i % 3 === 0) { box(x + 6, top - 8, 1, 8, night); box(x + 6, top - 9, 1, 1, pink); }
			for (var j = top + 3; j < horizon - 2; j += 4) {
				box(x + 4, j, 3, 1, j % 3 ? '#ab4e9a' : cyan);
				if (j % 5) box(x + 9, j, 2, 1, j % 7 ? '#ff927b' : '#7540a2');
			}
		}
	}
	function curve(z) { return 15 * Math.sin(R.time * 0.67) * (1 - z) * (1 - z); }
	function roadWidth(z) { return (0.06 + z * 1.17) * R.w / 2; }
	function drawRoad() {
		var w = R.w, cx = w / 2, y0 = R.tall ? 190 : 111, depth = R.h - 36 - y0;
		var speed = R.time * (K.calm ? 1.1 : 3.4), bend = 15 * Math.sin(R.time * 0.67);
		skyline(cx, y0);
		for (var y = 0; y < depth; y++) {
			var z = (y + 2) / depth, mid = cx + curve(z);
			var width = roadWidth(z), stripe = Math.floor(4 / (z + 0.03) - speed * 2);
			box(0, y0 + y, w, 1, stripe % 2 ? '#552065' : '#6e2371');
			box(mid - width - 5, y0 + y, width * 2 + 10, 1, stripe % 2 ? '#f64a89' : '#fff4aa');
			box(mid - width, y0 + y, width * 2, 1, stripe % 2 ? '#292248' : '#302549');
			for (var side = -1; side <= 1; side += 2) {
				box(mid + side * (width - 4 * z), y0 + y, Math.ceil(2 * z), 1, cyan);
				if (stripe % 3) box(mid + side * width / 3, y0 + y, Math.ceil(3 * z), 1, '#eed8ed');
			}
		}
		for (var i = 5; i >= 0; i--) {
			var f = (i + 1 - (speed / 4 % 1)) / 6, p = 1 / (1 + f * 9);
			var x = cx * (0.17 + 1.55 * p);
			for (side = -1; side <= 1; side += 2) {
				R.blit(palm, cx + side * x + bend * (1 - p), y0 + (depth - 83) * p - 6, 0.55 + p * 6);
			}
		}
		return y0;
	}
	function draw() {
		var w = R.w, h = R.h, cx = w / 2, y0 = drawRoad(), active = phase === 'pick';
		var t = active ? 0 : phase === 'finish' ? 2.45 : elapsed;
		function position(y, side) {
			var z = (y - y0 + 2) / (h - 36 - y0);
			return cx + curve(z) + side * roadWidth(z) * 2 / 3;
		}
		var carY = h - (R.tall ? 117 : 94), dist = K.ease((t - 1.15) / 1.25);
		var smallY = y0 + 19 + dist * (carY - y0 - (caught ? 32 : 16));
		var bigY = carY - dist * (caught ? 0 : carY - y0 - 13);
		function vehicle(sprite, x, y, scale) {
			if (!K.calm) y += Math.round(Math.sin(R.time * 38)) * 0.5;
			box(x - 27 * scale, y + 9 * scale, 54 * scale, 3 * scale, night);
			R.blit(sprite, x, y, scale);
			if (!active && !K.calm) {
				for (var s = -1; s <= 1; s += 2) {
					box(x + s * 13 * scale - 2, y + 11 * scale, 5, 3 + 5 * Math.abs(Math.sin(30 * t)), '#ff843d');
					box(x + s * 13 * scale - 1, y + 11 * scale, 3, 3, R.white);
				}
			}
		}
		var hostX = position(smallY, (block - 1) * K.ease(t / 0.85));
		var chatX = position(bigY, (lane - 1) * K.ease((t - 0.52) / 0.94));
		function lead() { vehicle(pace, hostX, smallY, 0.66 + dist * 0.57); }
		function chase() { vehicle(racer, chatX, bigY, 1.48 - (!caught ? dist * 0.92 : 0)); }
		if (bigY > smallY) { lead(); chase(); } else { chase(); lead(); }

		box(0, 0, w, 32, '#130d31');
		box(0, 31, w, 1, '#9d448d');
		text('CHAT', 8, 5, 1, cyan, 'left');
		text(chatScore, 20, 15, 2, cyan);
		text(host >= 0 ? 'HOST' : 'CPU', w - 8, 5, 1, pink, 'right');
		text(hostScore, w - 20, 15, 2, pink);
		text('TURBO BLUFF', cx, 4, 2, R.gold);
		if (active) text('HEAT ' + round + '   FIRST TO ' + goal, cx, 21, 1, '#d9b3ff');
		else R.name(K.short(driver, 12) + ' drives for chat', cx, 24, 170, cyan);
		var sec = timer.left(), message, hint;
		if (active) {
			message = 'CHAT  !LANE 1 / 2 / 3';
			hint = (host >= 0 ? 'HOST READY' : 'HOST  PRESS 1-3') + '   ' + voters.size + (voters.size === 1 ? ' VOTE' : ' VOTES') + (sec ? '   ' + sec + 'S' : '');
			if (sec) box(0, 32, w * sec / seconds, 2, cyan);
		} else {
			message = phase === 'race' ? 'CHAT ' + (lane + 1) + '  VS  ' + (host < 0 ? 'CPU ' : 'HOST ') + (block + 1) :
				(champion ? (caught ? (host < 0 ? 'CPU WINS' : 'HOST WINS') : 'CHAT WINS') : caught ? 'BLOCKED' : 'ESCAPED') + '  +' + points;
			hint = 'CHAT ' + (lane + 1) + '   ' + (host < 0 ? 'CPU ' : 'HOST ') + (block + 1) + '   ' + (lane === bonus ? 'DOUBLE POINTS' : 'BONUS LANE ' + (bonus + 1));
		}
		for (var n = 0; n < 3; n++) {
			var x = cx + (n - 1) * w * 0.30, y = h - 59;
			var color = !active && lane === n ? cyan : n === bonus ? R.gold : '#dad1ff';
			box(x - 31, y - 4, 62, 24, night);
			box(x - 31, y + 18, 62, 2, color);
			text(n + 1, x - (active && n !== bonus ? 0 : 14), y, 2, color);
			if (!active || n === bonus) text(active ? 'X2' : ballots.totals[n], x + 10, y + 4, 1, color);
		}
		box(0, h - 36, w, 36, night);
		text(message, cx, h - 31, 2, active ? R.white : R.gold);
		text(hint, cx, h - 12, 1, '#edcfff');
		R.status(message + '. ' + hint + '. Double points in lane ' + (bonus + 1) + '. Chat ' + chatScore + ', opponent ' + hostScore);
	}
	start();
	R.run({ chat: chat, step: step, draw: draw,
		key: function (key) { if (/^[123]$/.test(key)) { choose(+key - 1); return true; } },
		tap: function (x, y) { if (y >= R.h - 73 && y <= R.h - 36) choose(Math.min(2, Math.floor(x * 3 / R.w))); }
	});
})();
