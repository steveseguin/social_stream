/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var R = window.SSNRetro, K = window.SSNArcade, g = R.g, text = R.text, box = R.box, disc = R.disc;
	var seconds = K.num('tabletime', 75, 20, 300), left, state, score, best = 0, lit, multi, manual, demoAt;
	var balls = [], flowers = [], players = new Map(), ranking = [], flips = [];
	var colors = ['#ff8bab', '#6bf9cf', '#c79bff'], edge = '#341a37', cream = '#fff6bd', frame = '#a44231';
	var rails = [[6, 30, 6, 170], [6, 30, 32, 6], [32, 6, 192, 6], [192, 6, 218, 30],
		[218, 30, 218, 170], [6, 170, 64, 203], [218, 170, 160, 203]];
	var ox = 128, oy = 4, field;
	for (var i = 0; i < 9; i++) {
		var row = Math.floor(i / 3), col = i % 3;
		flowers.push({ x: 43 + col * 61 + (row % 2) * 17, y: 48 + row * 51 - (col % 2) * 10,
			name: 'ABC'[row] + (col + 1), color: colors[row], owners: new Set() });
	}
	[1, -1].forEach(function (dir) {
		flips.push({ x:112 - dir * 48, y:203, dir:dir, angle:0.39, hold:0 });
	});
	function serve() {
		balls.push({ x:112, y:17, vx: K.pick([-1, 1]) * K.rand(68, 144), vy:44, trail:[] });
	}
	function reset(on) {
		state = on ? 'play' : 'idle';
		players.clear(); balls = []; ranking = [];
		score = lit = multi = manual = demoAt = 0;
		left = seconds;
		flowers.forEach(function (f) { f.lit = false; f.pulse = 0; f.owners.clear(); });
		serve();
	}
	function leaders() {
		ranking = Array.from(players.values()).sort(function (a, b) { return b.score - a.score; }).slice(0, 3);
	}
	function chat(msg) {
		var match = /^!grow\s+([abc])([123])$/.exec(msg.lower);
		if (!match || state === 'end') return;
		if (state === 'idle') reset(true);
		var f = flowers['abc'.indexOf(match[1]) * 3 + Number(match[2]) - 1], p = players.get(msg.voterKey);
		if (!p) {
			if (players.size >= 500) return;
			p = { player:msg.player, score:0 };
			players.set(msg.voterKey, p);
		}
		if (p.flower === f || (p.flower && R.time - p.since < 1.5)) return;
		if (p.flower) p.flower.owners.delete(p);
		f.owners.add(p);
		p.flower = f; p.since = R.time;
		f.pulse = 0.22;
		if (players.size <= 3) leaders();
	}
	function flip(index) {
		var f = flips[index];
		if (f.hold <= 0 && f.angle > 0.12) f.hold = 0.135;
	}
	function press(index) {
		if (state === 'end') return;
		if (state === 'idle') reset(true);
		manual = 8;
		flip(index);
	}
	function ring(b, f) {
		var dx = b.x - f.x, dy = b.y - f.y, radius = f.owners.size ? 21 : 17;
		var d = Math.sqrt(dx * dx + dy * dy);
		if (d >= radius) return;
		var nx = d ? dx / d : 0, ny = d ? dy / d : -1;
		b.x = f.x + nx * radius; b.y = f.y + ny * radius;
		var dot = nx * b.vx + ny * b.vy;
		if (dot >= 0) return;
		b.vx += nx * (-1.7 * dot + 75) + K.rand(-14, 14);
		b.vy += ny * (-1.7 * dot + 75);
		if (f.pulse > 0.31) return;
		f.pulse = 0.42;
		if (state !== 'play') return;
		if (!K.calm) K.fx.spark(ox + f.x, oy + f.y, f.color, 9, 66, 1.7, 0.39);
		score += f.owners.size ? 50 : 10;
		f.owners.forEach(function (p) { p.score += 50; });
		if (f.owners.size) leaders();
		R.chime(330 + 45 * flowers.indexOf(f));
		if (!f.lit && multi <= 0) {
			f.lit = true;
			lit++;
			if (lit === 5) {
				multi = 9;
				while (balls.length < 3) serve();
				R.chime(523, 659, 784, 1047);
			}
		}
	}
	// Resolve a ball against the closest point on a rail or a rotating paddle.
	function collide(b, segment, paddle) {
		var x = segment[0], y = segment[1], dx = segment[2] - x, dy = segment[3] - y;
		var along = K.clamp(((b.x - x) * dx + (b.y - y) * dy) / (dx * dx + dy * dy), 0, 1);
		var nx = b.x - x - along * dx, ny = b.y - y - along * dy;
		var d = Math.sqrt(nx * nx + ny * ny), reach = paddle ? 9 : 7;
		if (d >= reach || !d) return;
		nx /= d; ny /= d;
		b.x += nx * (reach - d); b.y += ny * (reach - d);
		var speed = b.vx * nx + b.vy * ny;
		if (paddle) speed -= paddle.omega * along * (ny * dx * paddle.dir - nx * dy * paddle.dir);
		if (speed >= 0) return;
		b.vx -= speed * nx * 1.82; b.vy -= speed * ny * 1.82;
		if (paddle && paddle.omega < 0 && ny < 0) {
			b.vy = Math.min(b.vy, -265);
			b.vx += (0.58 - along) * paddle.dir * 146;
		}
	}
	function advance(dt) {
		flips.forEach(function (p, i) {
			if (manual <= 0 && balls.some(function (b) {
				return b.vy > 0 && b.y > 181 && b.y < 214 && (112 - b.x) * p.dir >= 0 && Math.abs(112 - b.x) < 52;
			})) flip(i);
			p.hold -= dt;
			var old = p.angle;
			p.angle = K.clamp(old + (p.hold > 0 ? -11 : 6) * dt, -0.48, 0.39);
			p.omega = (p.angle - old) / dt;
			p.segment = [p.x, p.y, p.x + p.dir * 40 * Math.cos(p.angle), p.y + 40 * Math.sin(p.angle)];
		});
		for (var i = balls.length - 1; i >= 0; i--) {
			var b = balls[i];
			b.vy += dt * 335;
			b.x += b.vx * dt; b.y += b.vy * dt;
			rails.forEach(function (r) { collide(b, r); });
			flips.forEach(function (p) { collide(b, p.segment, p); });
			flowers.forEach(function (f) { ring(b, f); });
			var speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
			if (speed > 385) { b.vx *= 385 / speed; b.vy *= 385 / speed; }
			// A ball resting in the joint between rail and paddle gets a small kick.
			if (speed < 22 && b.y > 178) { b.vy = -193; b.vx = b.x < 112 ? 95 : -95; }
			if (b.y > 239) balls.splice(i, 1);
		}
		while (balls.length < (multi > 0 ? 3 : 1)) serve();
	}
	function step(dt) {
		if (state === 'end') {
			if ((left -= dt) < -7) reset(false);
			return;
		}
		if (K.demo && (demoAt -= dt) <= 0) {
			K.say(K.pick(K.names.slice(0, 10)), '!grow ' + K.pick(flowers).name);
			demoAt = 0.86;
		}
		if (state === 'play' && (left -= dt) <= 0) {
			state = 'end';
			best = Math.max(score, best);
			ranking.forEach(function (p, i) { if (p.score > 0) K.award(p.player, [5, 3, 2][i], i === 0); });
			R.chime(784, 659, 523);
			return;
		}
		manual -= dt;
		if (multi > 0 && (multi -= dt) <= 0) {
			lit = 0;
			flowers.forEach(function (f) { f.lit = false; });
		}
		flowers.forEach(function (f) { f.pulse = Math.max(0, f.pulse - dt); });
		var n = Math.max(1, Math.ceil(dt * 180));
		if (dt > 0) for (var i = 0; i < n; i++) advance(dt / n);
		balls.forEach(function (b) {
			b.trail.push([b.x, b.y]);
			if (b.trail.length > 7) b.trail.shift();
		});
	}
	var bee = R.sprite([
		'......kkkk...kkk.........',
		'.....kwwwwk.kwwwk........',
		'....kwwaaawkwwaawk.......',
		'....kwaaaaakwaaaak.......',
		'.....kwwaakwwaaak...kk...',
		'......kkkkkkkkkk..kk.....',
		'....kkgyykkgyyyykk.......',
		'...kgkyyykgyyyyyygk......',
		'..kgkyyykgyyyyyyyygk.....',
		'.kgkgyyykgyyywkyywyk.....',
		'kkgkgyyykgyyykkyykkyk....',
		'.kgkggggkgyyykkyykkyk....',
		'..kgkgggkgyppooyyyppk....',
		'...kkkggkkgyyykkkyyk.....',
		'.....kkkgkkgggggggk......',
		'.......kkkkkkkkkkk.......'
	], { k:edge, a:'#9df9ff', w:'#fff9ef', g:'#f79a19', y:'#ffde48', p:'#fa7468', o:'#ffb039' });
	var hillside;
	function meadow() {
		var w = R.w, h = R.h;
		if (!hillside || hillside.width !== w || hillside.height !== h) {
			g.clearRect(0, 0, w, h);
			paintHills(w, h);
			hillside = K.layer(w, h, function (c) { c.drawImage(g.canvas, 0, 0); });
		}
		R.sky(0, h, ['#228da0','#79dec0','#ffe994']);
		for (var i = 0; i < 9; i++) {
			var x = (i * 83 + R.time * 3) % (w + 70) - 35, y = 36 + i * 19 % 91;
			box(x - 24, y, 48, 7, '#b0f1dc');
			disc(x - 9, y, 9, '#b0f1dc'); disc(x + 4, y - 3, 10, '#b0f1dc');
		}
		g.drawImage(hillside, 0, 0);
	}
	function paintHills(w, h) {
		var i, x, y;
		for (i = 0; i < 2; i++) {
			for (x = 0; x < w; x += 2) {
				y = h * 0.53 + i * 38 + Math.sin(x / 36 + i * 3.4) * 19;
				box(x, y, 2, h - y + 1, i ? '#219382' : '#5fc676');
				box(x, y, 2, 3, i ? '#67ce72' : '#a2e664');
			}
		}
		for (i = 0; i < 30; i++) {
			x = i * 19 % w; y = h - 49 - 12 * Math.cos(x / 16);
			box(x - 1, y, 3, 70, '#27634a');
			for (var a = 0; a < 6; a++) disc(x + 6 * Math.cos(a * 1.047), y + 6 * Math.sin(a * 1.047), 4, i % 2 ? '#fe98ab' : cream);
			disc(x, y, 4, '#f6a326');
		}
	}
	function rail(seg, r, color) {
		var n = Math.max(Math.abs(seg[2] - seg[0]), Math.abs(seg[3] - seg[1]));
		for (var i = 0; i <= n; i++) {
			var x = K.lerp(seg[0], seg[2], i / n), y = K.lerp(seg[1], seg[3], i / n);
			box(x - r, y - r, 2 * r + 1, 2 * r + 1, color);
		}
	}
	function bumper(f) {
		var x = f.x, y = f.y, r = (f.owners.size ? 16 : 12) + (f.pulse > 0.28 ? 2 : 0);
		disc(x, y + 3, r + 1, '#151e32');
		for (var j = 0; j < 8; j++) {
			var a = j * Math.PI / 4;
			disc(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4), 5, f.lit ? '#ffca23' : f.color);
		}
		if (f.lit) {
			K.glow(g, x, y, 30, R.gold, 0.5, true);
			disc(x, y, 11, cream);
		}
		disc(x, y, 9, f.pulse > 0.29 ? frame : edge);
		text(f.name, x, y - 3, 1, R.white);
		if (f.owners.size) {
			box(x - 17, y + 15, 35, 10, edge);
			R.name(f.owners.size > 1 ? f.owners.size + ' bees' : f.owners.values().next().value.player.name, x, y + 19, 32, cream);
		}
	}
	function paintField() {
		box(0, 0, 224, 231, edge);
		box(3, 3, 218, 225, frame);
		box(6, 6, 212, 219, '#163148');
		for (var i = 0; i < 9; i++) {
			for (var j = 0; j < 8; j++) {
				var x = 18 + i * 22 + (j % 2) * 11, y = 19 + j * 23;
				for (var k = -10; k <= 10; k++) {
					var z = Math.min(9, (11 - Math.abs(k)) * 2);
					box(x - z, y + k, z * 2, 1, '#1c4053');
				}
			}
		}
		rails.forEach(function (s) { rail(s, 4, edge); rail(s, 3, '#ff9f23'); rail(s, 1, '#ffe578'); });
	}
	function table() {
		g.save(); g.translate(ox, oy);
		if (!field) {
			paintField();
			field = K.layer(224, 231, function (c) { c.drawImage(g.canvas, -ox, -oy); });
		} else g.drawImage(field, 0, 0);
		for (var i = 0; i < 2; i++) {
			for (var j = 0; j < 8; j++) disc(i ? 218 : 6, 36 + j * 18, 2, j === Math.floor(R.time * 8) % 8 ? R.white : frame);
		}
		flowers.forEach(bumper);
		for (i = 0; i < 5; i++) {
			var x = 80 + i * 16;
			disc(x, 184, 5, edge); disc(x, 184, 4, i < lit ? R.gold : '#58839a');
		}
		text(multi > 0 ? 'MULTIBALL!' : lit + '/5 LIT', 112, 193, 1, R.gold);
		flips.forEach(function (p) {
			rail(p.segment, 5, edge); rail(p.segment, 4, '#ff7847'); rail(p.segment, 2, cream);
			disc(p.x, p.y, 6, edge); disc(p.x, p.y, 4, R.gold);
		});
		balls.forEach(function (b) {
			if (!K.calm) b.trail.forEach(function (pt, j) { g.globalAlpha = j / 11; disc(pt[0], pt[1], 3, '#a1e7ff'); });
			g.globalAlpha = 1;
			disc(b.x, b.y, 6, '#19182f'); disc(b.x, b.y, 5, '#63b1fe');
			disc(b.x, b.y - 1, 4, '#e0fafc'); disc(b.x - 2, b.y - 2, 2, '#ffffff');
		});
		g.restore();
	}
	function sign(cx, y, width, h) {
		box(cx - width / 2, y, width, h, edge);
		box(cx - width / 2 + 2, y + 2, width - 4, h - 4, frame);
		box(cx - width / 2 + 3, y + 3, width - 6, h - 6, edge);
	}
	function draw() {
		var w = R.w, h = R.h, cx = w / 2, tall = R.tall;
		ox = cx - 112; oy = tall ? 83 : 4;
		meadow();
		table();
		var s = Math.max(0, Math.ceil(left)), label = state === 'end' ? 'TIME UP!' : multi > 0 ? 'MULTIBALL' : 'HONEYCOMB';
		if (tall) {
			sign(cx, 6, 264, 71);
			text(state === 'end' ? label : 'HONEYCOMB PINBALL', cx, 14, 2, R.gold);
			text(score + ' PTS', 79, 38, 2, R.white);
			text(s + 'S', 213, 38, 2, R.mint);
			text(multi > 0 ? 'MULTIBALL ' + Math.ceil(multi) + 'S' : 'BEST ' + best, cx, 61, 1, cream);
			R.blit(bee, 16, 170 + Math.sin(R.time * 3) * 7, 1.2);
		} else {
			sign(64, 12, 121, 54);
			text('HONEYCOMB', 64, 22, 2, R.gold);
			text('PINBALL', 64, 42, 2, cream);
			R.blit(bee, 64 + Math.cos(R.time * 2) * 6, 109 + Math.sin(R.time * 3) * 6, 4);
			sign(64, 156, 114, 68);
			text(s + 'S', 64, 164, 2, R.mint);
			text(score, 64, 184, 2, R.white);
			text('BEST ' + best, 64, 207, 1, R.gold);
		}
		var target = tall ? cx : w - 64, top = tall ? 319 : 12;
		sign(target, top, tall ? 264 : 116, tall ? 65 : 130);
		text(state === 'end' ? 'FINAL SCORES' : 'TOP BEES', target, top + 8, 1, R.gold);
		for (var i = 0; i < 3; i++) {
			var p = ranking[i], y = top + (tall ? 24 + i * 13 : 30 + i * 34);
			text(i + 1, target - (tall ? 110 : 45), y, 1, colors[i]);
			if (p) {
				R.name(p.player.name, target + (tall ? -20 : 0), y + 3, tall ? 125 : 78);
				text(p.score + (tall ? ' PTS' : ''), target + (tall ? 77 : 0), y + (tall ? 0 : 13), 1, colors[i]);
			} else text('---', target, y, 1, cream);
		}
		if (!tall) {
			sign(target, 151, 116, 73);
			text(multi > 0 ? Math.ceil(multi) + 'S' : '5 LIT', target, 160, 2, R.gold);
			text(multi > 0 ? 'MULTIBALL' : 'FOR MULTIBALL', target, 180, 1, cream);
			text('FLOWER +50', target, 197, 1, R.mint);
			text('WILD +10', target, 208, 1, R.white);
		}
		box(0, h - (tall ? 43 : 33), w, 44, edge);
		text(state === 'end' ? 'FINAL SCORE ' + score : 'CHAT  !GROW B2', cx, h - (tall ? 37 : 30), 2, cream);
		var hint = state === 'end' ? 'NEXT ROUND SOON' : 'HOST  LEFT / RIGHT    ' + (manual > 0 ? 'MANUAL' : 'AUTO FLIP');
		text(hint, cx, h - 11, 1, R.mint);
		R.status(label + '. ' + score + ' points, ' + s + 's. ' + lit + ' lit. Chat !grow B2. ' + hint + '. ' +
			ranking.map(function (p) { return p.player.name + ' ' + p.score + ' ' + p.flower.name; }).join(', '));
	}
	reset(false);
	R.run({ chat:chat, step:step, draw:draw,
		key:function (key) {
			if (key !== 'arrowleft' && key !== 'arrowright') return;
			press(key === 'arrowleft' ? 0 : 1);
			return true;
		},
		tap:function (x) { press(x < R.w / 2 ? 0 : 1); }
	});
})();
