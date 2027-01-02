/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay;
	var board = D.board('Claw Machine', 557, ['#442139', '#e396a0', '#fff1ca', '#f3c5c6']);
	var atlas = new Image();
	atlas.src = 'art/claw-plush.webp';
	var animals = ['Cat', 'Frog', 'Bunny', 'Bear'],
		centers = [203, 338, 473, 608],
		chute = 79;
	var toys = [],
		waiting = [],
		owners = new Set(),
		votes = D.ballot(4);
	var phase = 'idle',
		left = 0,
		elapsed = 0,
		clock = 0,
		pick = 0,
		startX = 0,
		held = false,
		won = 0;
	var turn = K.num('turn', K.demo ? 4 : 8, 3, 45);
	function join(p) {
		if (owners.has(p.key) || waiting.length >= 300) return;
		owners.add(p.key);
		for (var i = 0; i < 4; i++)
			if (!toys[i].p && (phase === 'idle' || phase === 'vote' || i !== pick)) {
				toys[i].p = p;
				return;
			}
		waiting.push(p);
	}
	K.onChat(function (m) {
		if (m.private || m.event) return;
		if (m.lower === '!join') {
			join(m.player);
			return;
		}
		if ((phase === 'idle' || phase === 'vote') && votes.vote(m)) {
			join(m.player);
			if (phase === 'idle') {
				phase = 'vote';
				left = turn;
			}
		}
	});
	function idleX() {
		return K.calm ? 360 : 364 + Math.sin(clock * 0.8) * 200;
	}
	function mix(a, b, t) {
		return K.lerp(a, b, K.ease(t));
	}
	// The jaw, the carried toy and the cable all use the same carriage position.
	function position() {
		var x = idleX(),
			y = 118,
			open = 1,
			toyX = centers[pick],
			toyY = 309,
			t = elapsed;
		if (phase === 'crane' || phase === 'result') {
			x = mix(startX, centers[pick], t / 0.75);
			y = mix(118, 259, (t - 0.75) / 0.85);
			open = 1 - K.ease((t - 1.6) / 0.35);
			if (t >= 1.95) {
				y = mix(259, 125, (t - 1.95) / 0.9);
				x = mix(centers[pick], chute, (t - 2.85) / 1.15);
				toyX = x;
				toyY = y + 50;
				if (!held && t > 2.46) {
					toyX = centers[pick];
					toyY = mix(229, 309, (t - 2.46) / 0.45);
					open = K.ease((t - 2.46) / 0.35);
				}
				if (t >= 4) {
					open = K.ease((t - 4) / 0.28);
					if (held) toyY = 175 + 220 * Math.pow(K.clamp((t - 4.05) / 0.62, 0, 1), 2);
				}
			}
		}
		return { x: x, y: y, open: open, toyX: toyX, toyY: toyY };
	}
	function update(dt) {
		clock += dt;
		if (phase === 'vote' && (left -= dt) <= 0) {
			startX = idleX();
			pick = votes.result();
			held = Math.random() < 0.77;
			elapsed = 0;
			phase = 'crane';
			if (window.SSNSound) SSNSound.cue("claw");
		} else if (phase === 'crane') {
			elapsed += dt;
			if (elapsed >= 4.9) {
				phase = 'result';
				if (window.SSNSound) SSNSound.cue("land");
				left = 3.5;
				if (held) {
					won++;
					if (toys[pick].p) K.award(toys[pick].p, 2, true);
				}
			}
		} else if (phase === 'result' && (left -= dt) <= 0) {
			if (held) {
				if (toys[pick].p) owners.delete(toys[pick].p.key);
				toys[pick] = {
					animal: (toys[pick].animal + 1 + Math.floor(Math.random() * 3)) % 4,
					p: waiting.shift() || null
				};
			}
			votes.clear();
			phase = 'idle';
		}
	}
	var cabinet = K.layer(720, 411, function (g) {
		D.panel(g, 13, 65, 694, 345, 18, '#ab516e', '#ffb8b1');
		D.panel(g, 24, 77, 672, 315, 15, '#362746', '#6c2f51');
		var glass = g.createLinearGradient(0, 83, 0, 371);
		glass.addColorStop(0, '#443654');
		glass.addColorStop(0.66, '#a76685');
		glass.addColorStop(1, '#df97a0');
		D.panel(g, 36, 86, 648, 290, 10, glass);
		for (var i = 0; i < 50; i++) {
			var x = 46 + K.hash('x' + i) * 625,
				y = 112 + K.hash('y' + i) * 191;
			D.oval(g, x, y, 2, 2, 'rgba(255,220,190,.28)');
		}
		D.panel(g, 44, 96, 631, 11, 5, '#4b3c51');
		D.panel(g, 45, 96, 629, 4, 2, '#f4dec7');
		D.panel(g, 38, 353, 643, 19, 7, '#ae6782');
		D.panel(g, 40, 353, 639, 5, 2, '#ffd9bc');
		for (i = 0; i < 15; i++) D.oval(g, 38 + i * 46, 389, 3.5, 3.5, i % 2 ? '#ffe7aa' : '#ffc5ae');
		D.panel(g, 38, 327, 83, 48, 6, '#7a3858', '#f2ad9d');
		D.oval(g, 79, 332, 37, 10, '#342735');
	});
	function toy(g, slot, x, y, tilt) {
		var a = slot.animal;
		g.save();
		g.translate(x, y);
		g.rotate(tilt);
		if (atlas.naturalWidth) g.drawImage(atlas, (a % 2) * 320, Math.floor(a / 2) * 320, 320, 320, -65, -65, 130, 130);
		if (slot.p) K.face(g, slot.p, 0, a === 2 ? 20 : 15, 18);
		g.restore();
	}
	function jaw(g, x, y, side, open) {
		var elbowX = x + side * (25 + open * 9),
			tipX = x + side * (15 + open * 30);
		g.beginPath();
		g.moveTo(x + side * 5, y + 2);
		g.lineTo(elbowX, y + 19);
		g.lineTo(tipX, y + 43);
		g.lineTo(tipX - side * 8, y + 47);
		g.lineCap = 'round';
		g.lineJoin = 'round';
		g.lineWidth = 8;
		g.strokeStyle = '#51394c';
		g.stroke();
		g.lineWidth = 4;
		g.strokeStyle = '#f0dcca';
		g.stroke();
		D.oval(g, elbowX, y + 19, 4, 4, '#dfaf85');
	}
	function draw() {
		var g = board.start(won + ' won'),
			c = position(),
			moving = phase === 'crane' || phase === 'result';
		g.drawImage(cabinet, 0, 0);
		toys.forEach(function (slot, i) {
			if (moving && i === pick) return;
			D.oval(g, centers[i], 358, 42, 6, 'rgba(68,33,55,.3)');
			toy(g, slot, centers[i], 309, 0);
		});
		if (moving) {
			g.save();
			K.rr(g, 34, 81, 651, 278, 9);
			g.clip();
			toy(
				g,
				toys[pick],
				c.toyX,
				c.toyY,
				K.calm ? 0 : Math.sin(elapsed * 6) * 0.06 * Math.sin(Math.PI * K.clamp((elapsed - 1.95) / 2.1, 0, 1))
			);
			g.restore();
		}
		D.panel(g, 40, 339, 78, 34, 6, '#823d59', '#f1b39b');
		D.label(g, 'PRIZE', 79, 356, 17, '#ffe9b8', 'center', 71);
		D.panel(g, c.x - 21, 92, 42, 17, 6, '#555264', '#ead3bb');
		g.beginPath();
		g.moveTo(c.x, 109);
		g.lineTo(c.x, c.y);
		g.strokeStyle = '#3d3446';
		g.lineWidth = 5;
		g.stroke();
		g.lineWidth = 1.8;
		g.strokeStyle = '#f9dac7';
		g.stroke();
		jaw(g, c.x, c.y, -1, c.open);
		jaw(g, c.x, c.y, 1, c.open);
		D.panel(g, c.x - 12, c.y - 5, 24, 16, 5, '#af8798', '#f1dfcb');
		toys.forEach(function (slot, i) {
			var x = centers[i];
			D.panel(g, x - 50, 403, 100, 44, 11, '#703451', '#dc929e');
			D.label(g, String(i + 1), x - 24, 425, 27, '#fff0b9', 'center');
			D.label(g, String(votes.totals[i]), x + 22, 425, 21, '#ffc6cd', 'center');
			D.label(g, slot.p ? K.short(slot.p.name, 10) : animals[slot.animal], x, 465, 18, '#ffdcce', 'center', 123);
		});
		if (phase === 'result')
			board.prompt(
				g,
				held
					? toys[pick].p
						? K.short(toys[pick].p.name, 18) + "'s plush won!"
						: animals[toys[pick].animal] + ' won!'
					: 'It slipped!',
				held ? 'Look in the prize chute' : 'The toy is back in the machine'
			);
		else if (phase === 'crane') board.prompt(g, 'Going for ' + (pick + 1), animals[toys[pick].animal]);
		else
			board.prompt(
				g,
				'Vote 1, 2, 3 or 4',
				'Type !join to become a plush' + (phase === 'vote' ? '   /   ' + Math.ceil(left) + 's' : '')
			);
	}
	for (var i = 0; i < 4; i++) toys.push({ animal: i, p: null });
	if (K.demo) {
		K.names.slice(0, 4).forEach(function (n) {
			K.say(n, '!join');
		});
		K.every(
			function () {
				if (phase === 'idle' || phase === 'vote') K.say(K.pick(K.names), String(K.pick([1, 2, 3, 4])));
			},
			500,
			970
		);
	}
	K.loop(update, draw);
	K.start();
})();
