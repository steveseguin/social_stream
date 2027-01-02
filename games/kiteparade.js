/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop,
		describe = T.sceneDescription();
	var board = D.board('Kite Parade', 532, ['#314b59', '#b3b6a0', '#ffedc5', '#d5e2db'], 'Georgia, serif');
	var shapes = ['diamond', 'delta', 'fish'],
		marks = ['sun', 'moon', 'wave'];
	var palettes = [
		['#c65e4f', '#ffe0a2'],
		['#3d8a8c', '#ffe8a6'],
		['#704e86', '#efc2c9'],
		['#ba783a', '#fff0b7'],
		['#3a739e', '#fbcb89'],
		['#a04668', '#f4c987']
	];
	var field = new Image();
	field.src = 'art/kite-meadow.webp';
	var duration = K.num('turn', K.demo ? 5 : 16, 3, 45),
		entries = new Map(),
		kites = [],
		gusts = new Set(),
		phase = 'ready',
		left = duration,
		clock = 0,
		elapsed = 0,
		gust = 0,
		flight = 1;
	function select(m, match) {
		if (!entries.has(m.player.key) && entries.size >= 192) return;
		var hash = K.hash(m.player.key + 'silk'),
			shape = match[1] || shapes[Math.floor(hash * 3)],
			mark = match[2] || marks[Math.floor(K.hash(m.player.key + 'ink') * 3)];
		var old = entries.get(m.player.key);
		if (old && old.shape === shape && old.mark === mark) return;
		entries.set(m.player.key, {
			p: m.player,
			shape: shape,
			mark: mark,
			colors: palettes[Math.floor(hash * palettes.length)],
			seed: hash * 12
		});
		if (phase === 'ready') {
			phase = 'build';
			left = duration;
		}
	}
	K.onChat(function (m) {
		if (m.private || m.event) return;
		if (m.lower === '!gust' && phase === 'fly') {
			if (!gusts.has(m.player.key) && gusts.size < 1000) {
				gusts.add(m.player.key);
				gust = Math.min(1, gust + 0.6);
			}
			return;
		}
		var match = /^!kite(?: (diamond|delta|fish) (sun|moon|wave))?$/.exec(m.lower);
		if (match) select(m, match);
	});
	function lift() {
		kites = Array.from(entries.values());
		entries.clear();
		gusts.clear();
		phase = 'fly';
		elapsed = 0;
		gust = 0;
		describe(
			kites.length +
				(kites.length === 1 ? ' kite' : ' kites') +
				' entered this parade. Type !gust for a breeze, or create a kite for the next flight.'
		);
	}
	function update(dt) {
		clock += dt;
		gust = Math.max(0, gust - dt * 0.4);
		if (phase === 'ready') return;
		if (phase === 'fly') {
			elapsed += dt;
			if (elapsed >= Math.ceil(kites.length / 6) * 5.5 + 1.7) {
				kites.forEach(function (k) {
					K.award(k.p, 1, false);
				});
				phase = 'bow';
				left = 3.2;
			}
		} else if ((left -= dt) <= 0) {
			if (phase === 'build') lift();
			else {
				flight++;
				phase = entries.size ? 'build' : 'ready';
				left = duration;
				kites = [];
				describe('Make a kite. Pick diamond, delta or fish and sun, moon or wave.');
			}
		}
	}
	function motif(g, id, c) {
		if (id === 'sun') {
			D.oval(g, 0, 0, 6, 6, c);
			for (var i = 0; i < 8; i++) {
				var a = (i * Math.PI) / 4;
				T.line(g, Math.cos(a) * 9, Math.sin(a) * 9, Math.cos(a) * 13, Math.sin(a) * 13, c, 2);
			}
		} else if (id === 'moon') {
			g.beginPath();
			g.moveTo(6, -11);
			g.bezierCurveTo(-12, -12, -15, 10, -1, 12);
			g.bezierCurveTo(4, 13, 9, 11, 12, 7);
			g.bezierCurveTo(-2, 9, -5, -5, 6, -11);
			g.fillStyle = c;
			g.fill();
		} else {
			for (i = 0; i < 3; i++) {
				g.beginPath();
				g.moveTo(-12, -6 + i * 6);
				g.bezierCurveTo(-4, -13 + i * 6, 4, 2 + i * 6, 12, -6 + i * 6);
				g.strokeStyle = c;
				g.lineWidth = 2.8;
				g.stroke();
			}
		}
	}
	function kite(g, k, x, y, s, time, live, showName) {
		var air = T.calm ? 0 : Math.sin(time * 1.5 + k.seed),
			twist = T.calm ? 0 : Math.sin(time * 0.86 + k.seed) * 0.1;
		g.save();
		g.translate(x, y);
		g.scale(s, s);
		g.rotate(twist + (live ? 0.09 : 0));
		var a = k.colors[0],
			b = k.colors[1];
		// Bow tails alternate sides as the silk line bends in the wind.
		var tx = 0,
			ty = k.shape === 'delta' ? 17 : 29;
		for (var j = 0; j < 5; j++) {
			var xx = tx + 4 + air * 2 + (T.calm ? 0 : Math.sin(time * 2 - j * 0.7 + k.seed) * 4),
				yy = ty + 8;
			T.line(g, tx, ty, xx, yy, '#594f42', 1.2);
			if (j % 2 === 0) {
				T.shape(g, [xx - 6, yy - 3, xx, yy, xx - 6, yy + 4], a);
				T.shape(g, [xx + 6, yy - 3, xx, yy, xx + 6, yy + 4], b);
			}
			tx = xx;
			ty = yy;
		}
		if (k.shape === 'fish') {
			T.shape(g, [-29, -6, -46, -18, -41, 1, -48, 16, -28, 8], b, '#624d49', 1.2);
			g.beginPath();
			g.moveTo(-31, -3);
			g.bezierCurveTo(-13, -33, 21, -28, 34, -2);
			g.bezierCurveTo(20, 21, -17, 27, -31, 4);
			g.closePath();
			g.fillStyle = a;
			g.fill();
			g.strokeStyle = '#5b4e47';
			g.lineWidth = 1.5;
			g.stroke();
			T.shape(g, [-8, -15, -16, -32, 4, -24, 13, -17], b, '#645448');
			D.oval(g, 21, -6, 3.5, 3.5, b);
			D.oval(g, 22, -6, 1.5, 1.5, '#3c3837');
		} else if (k.shape === 'delta') {
			T.shape(g, [-40, 20, 0, -30, 40, 20, 0, 10], a, '#5c4844', 1.7);
			T.shape(g, [0, -29, 36, 18, 7, 9], b);
			T.shape(g, [-39, 20, -22, 16, -3, -21], b);
		} else {
			T.shape(g, [0, -32, 31, -4, 0, 36, -31, -4], a, '#594946', 1.6);
			T.shape(g, [0, -32, 30, -4, 2, -8], b);
			T.shape(g, [-29, -4, 0, 35, -4, 1], b);
			T.line(g, -29, -4, 29, -4, '#ffffff45', 1.2);
			T.line(g, 0, -29, 0, 32, '#ffffff45', 1.2);
		}
		motif(g, k.mark, b);
		g.restore();
		if (showName) {
			var name = K.short(k.p.name, 12),
				w = Math.min(115, 22 + name.length * 9);
			D.panel(g, x - w / 2, y + 76 * s, w, 23, 9, '#29444cd9');
			D.label(g, name, x, y + 76 * s + 12, 16, '#fff4d9', 'center', w - 8);
		}
	}
	function draw() {
		var g = board.start('Flight ' + flight);
		g.save();
		K.rr(g, 22, 72, 676, 313, 12);
		g.clip();
		if (field.naturalWidth) g.drawImage(field, 22, 72, 676, 313);
		else {
			g.fillStyle = T.gradient(g, 0, 72, 0, 385, ['#86b7c7', '#f2d49e', '#baac70']);
			g.fillRect(22, 72, 676, 313);
		}
		var flying = phase === 'fly' || phase === 'bow',
			list = flying ? kites : Array.from(entries.values()),
			examples = !list.length;
		if (examples)
			list = shapes.map(function (s, i) {
				return { shape: s, mark: marks[i], colors: palettes[i], seed: i * 4, p: { name: '' } };
			});
		var page = flying
			? Math.min(Math.floor(elapsed / 5.5), Math.ceil(list.length / 6) - 1)
			: Math.floor(clock / 3) % Math.ceil(list.length / 6);
		var batch = list.slice(page * 6, page * 6 + 6),
			two = batch.length > 3;
		batch.forEach(function (k, i) {
			var col = two ? i % 3 : i,
				row = two ? Math.floor(i / 3) : 0,
				cols = two ? Math.min(3, batch.length - row * 3) : batch.length;
			var scale = two ? 0.67 : 1.06,
				x = 45 + (630 / cols) * (col + 0.5),
				y = two ? 145 + 118 * row : 192;
			var rise = flying ? K.ease(elapsed / 0.9) : 1;
			if (flying) y += (1 - rise) * (two && row ? 32 : 68);
			if (!T.calm) {
				x += Math.sin(clock * 0.63 + k.seed) * (flying ? 9 + gust * 18 : 2);
				y += Math.sin(clock * 1.04 + k.seed) * (flying ? 7 + gust * 11 : 2);
			}
			// Keep each kite and its viewer's name together inside the meadow during lift-off and gusts.
			if (!examples) y = Math.min(y, 385 - 6 - 23 - 76 * scale);
			if (flying) {
				g.beginPath();
				g.moveTo(x, y + 8);
				g.quadraticCurveTo(x - 7, 310, x - 42 + (i % 3) * 19, 389);
				g.strokeStyle = '#5a524155';
				g.lineWidth = 1.1;
				g.stroke();
			}
			kite(g, k, x, y, scale, clock, flying, !examples);
		});
		g.restore();
		if (flying) {
			D.label(
				g,
				kites.length + ' kite' + (kites.length === 1 ? '' : 's') + ' aloft',
				360,
				418,
				23,
				'#ffedc5',
				'center',
				640
			);
		} else
			D.label(
				g,
				'diamond  /  delta  /  fish      +      sun  /  moon  /  wave',
				360,
				419,
				22,
				'#ffedc5',
				'center',
				640
			);
		if (phase === 'fly') board.prompt(g, 'Type !gust for a breeze', 'Or make a kite for the next flight');
		else if (phase === 'bow') board.prompt(g, 'The parade comes home', 'The next flight is lining up');
		else
			board.prompt(
				g,
				'Type !kite diamond sun',
				entries.size
					? entries.size + ' ready  /  Lift-off in ' + Math.ceil(left) + 's'
					: 'Choose a shape and a pattern'
			);
	}
	describe('Make a kite. Pick diamond, delta or fish and sun, moon or wave.');
	if (K.demo)
		K.every(
			function () {
				if (phase === 'ready' || phase === 'build')
					K.say(K.pick(K.names), '!kite ' + K.pick(shapes) + ' ' + K.pick(marks));
				else if (phase === 'fly') K.say(K.pick(K.names), '!gust');
			},
			450,
			910
		);
	K.loop(update, draw);
	K.start();
})();
