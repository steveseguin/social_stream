/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		tray = document.getElementById('tray'),
		g = tray.getContext('2d');
	var objects = [],
		kind = -1,
		phase,
		since,
		q,
		correct = 0,
		rounds = 0,
		painted = -1;
	var styles = [
		{ item: 'marbles', bg: '#183d45', edge: '#73b8bd', colors: ['#71dfbd', '#d5a6fd', '#ffcc7d', '#87c8f0'] },
		{ item: 'penguins', bg: '#bedde5', edge: '#416f82', colors: ['#24374c', '#364756', '#2c3b4e'] },
		{ item: 'coins', bg: '#402c46', edge: '#c69568', colors: ['#ffce6a', '#f8bc51', '#f9d483'] }
	];
	function shuffle(list) {
		for (var i = list.length - 1; i > 0; i--) {
			var j = Math.floor(Math.random() * (i + 1)),
				saved = list[i];
			list[i] = list[j];
			list[j] = saved;
		}
		return list;
	}
	function oval(ctx, x, y, rx, ry, color) {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
		ctx.fill();
	}
	function sprite(color) {
		var key = 'howmany:' + kind + color;
		return K.sprite(key, 52, 56, function (ctx) {
			if (kind === 1) {
				oval(ctx, 18, 48, 8, 3, '#d58a31');
				oval(ctx, 34, 48, 8, 3, '#d58a31');
				oval(ctx, 26, 30, 17, 20, color);
				oval(ctx, 26, 35, 11, 14, '#fff5d9');
				oval(ctx, 26, 16, 14, 13, color);
				oval(ctx, 21, 15, 2.2, 2.5, 'white');
				oval(ctx, 31, 15, 2.2, 2.5, 'white');
				ctx.fillStyle = '#f3aa3c';
				ctx.beginPath();
				ctx.moveTo(21, 20);
				ctx.lineTo(31, 20);
				ctx.lineTo(26, 25);
				ctx.fill();
			} else if (kind === 2) {
				oval(ctx, 26, 31, 21, 17, '#9a612e');
				oval(ctx, 26, 27, 21, 17, '#ffe3a2');
				oval(ctx, 26, 27, 18, 14, color);
				ctx.strokeStyle = '#b27c2c';
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.ellipse(26, 27, 14, 11, 0, 0, 2 * Math.PI);
				ctx.stroke();
				ctx.fillStyle = '#a86a22';
				ctx.fillRect(25, 20, 3, 13);
			} else {
				var shine = ctx.createRadialGradient(19, 17, 1, 26, 28, 22);
				shine.addColorStop(0, '#ffffff');
				shine.addColorStop(0.32, color);
				shine.addColorStop(1, '#243951');
				oval(ctx, 26, 28, 21, 21, shine);
				oval(ctx, 20, 20, 4, 3, '#ffffff');
				oval(ctx, 32, 37, 3, 2, color);
			}
		});
	}
	function setup(count) {
		var cells = shuffle(
			Array.from({ length: 64 }, function (_, i) {
				return i;
			})
		);
		objects = cells.slice(0, count).map(function (cell, i) {
			var group = Math.floor(i / 10),
				slot = i % 10;
			return {
				x: 49 + (cell % 16) * 62 + K.rand(-8, 8),
				y: 48 + Math.floor(cell / 16) * 70 + K.rand(-9, 9),
				tx: 78 + (group % 3) * 325 + (slot % 5) * 42,
				ty: 48 + Math.floor(group / 3) * 144 + Math.floor(slot / 5) * 41,
				image: sprite(K.pick(styles[kind].colors))
			};
		});
	}
	function paint(progress) {
		var style = styles[kind];
		g.fillStyle = style.bg;
		g.fillRect(0, 0, 1024, 320);
		g.strokeStyle = style.edge;
		g.lineWidth = 3;
		g.strokeRect(8, 8, 1008, 304);
		if (phase === 'hidden') {
			g.fillStyle = kind === 1 ? '#324f68' : '#fff4d7';
			g.font = 'bold 90px Georgia';
			g.textAlign = 'center';
			g.fillText('?', 512, 188);
			return;
		}
		objects.forEach(function (o) {
			var x = o.x + (o.tx - o.x) * progress,
				y = o.y + (o.ty - o.y) * progress;
			g.drawImage(o.image, x - 24, y - 25, 48, 50);
		});
		if (progress === 1) {
			g.textAlign = 'center';
			g.font = 'bold 26px system-ui';
			g.fillStyle = kind === 1 ? '#244457' : '#fff4d7';
			for (var i = 0; i < objects.length; i += 10) {
				var n = Math.floor(i / 10);
				g.fillText(
					String(Math.min(10, objects.length - i)),
					162 + (n % 3) * 325,
					131 + Math.floor(n / 3) * 144
				);
			}
		}
	}
	var ui = window.SSNGroupQuiz(function (question, winner, totals) {
		ui.reveal(winner, totals);
		if (winner >= 0) {
			rounds++;
			if (winner === q.correct) correct++;
		}
		if (winner >= 0 && winner !== q.correct) {
			var off = Number(q.choices[winner]) - objects.length;
			ui.get('sample').textContent =
				'Chat guessed ' + Math.abs(off) + (off > 0 ? ' too high.' : ' too low.');
		}
		ui.get('score').textContent = 'Chat ' + correct + ' / ' + rounds;
		phase = 'sort';
		since = performance.now();
		painted = -1;
		tray.setAttribute('aria-label', objects.length + ' ' + styles[kind].item + ' grouped in tens');
		ui.hold(5500, start);
	}, frame);
	var still = ui.get('quiz').classList.contains('calm');
	function start() {
		kind = (kind + 1) % styles.length;
		var count = Math.floor(K.rand(17, 58)),
			gap = Math.floor(K.rand(2, 6)),
			offset = Math.floor(K.rand(0, 4));
		var values = shuffle(
			[0, 1, 2, 3].map(function (i) {
				return String(count + (i - offset) * gap);
			})
		);
		q = {
			category: 'Estimation',
			prompt: 'How many ' + styles[kind].item + '?',
			choices: values,
			correct: values.indexOf(String(count))
		};
		setup(count);
		phase = 'flash';
		since = performance.now();
		painted = -1;
		tray.setAttribute('aria-label', 'A scattered group of ' + styles[kind].item);
		ui.show(q);
		ui.open();
		paint(0);
	}
	function frame() {
		var age = performance.now() - since;
		if (phase === 'flash' && age >= 2700) {
			phase = 'hidden';
			paint(0);
			tray.setAttribute('aria-label', 'Objects covered');
		} else if (phase === 'sort') {
			var t = still ? 1 : K.ease(Math.min(1, age / 1150));
			if (t !== painted) {
				paint(t);
				painted = t;
			}
		}
	}
	start();
})();
