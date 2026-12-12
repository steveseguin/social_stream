/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop,
		P = window.SSNWeatherPress;
	var skies = ['Rain', 'Sun', 'Snow'],
		inks = ['Blue', 'Rose', 'Gold'],
		colors = ['#3c7e99', '#c16c82', '#bb8e48'];
	function make() {
		var order = P.decode(P.encode(T.int(100, 999)));
		var dials = [0, 0, 0];
		if (order.symbol === 0 && order.notches === 1 && order.edge === 0) dials[0] = 1;
		return { order: order, dials: dials };
	}
	function cardCount(dial) {
		return (dial + 1) + (dial ? ' cards' : ' card');
	}
	function weather(g, x, y, size, symbol, ink) {
		g.save();
		g.translate(x, y);
		g.scale(size, size);
		if (symbol === 1) {
			D.oval(g, 0, 0, 18, 18, ink);
			for (var i = 0; i < 8; i++) {
				var a = (Math.PI * i) / 4;
				T.line(g, Math.cos(a) * 23, Math.sin(a) * 23, Math.cos(a) * 31, Math.sin(a) * 31, ink, 3.5);
			}
		} else {
			D.oval(g, -9, -6, 14, 10, ink);
			D.oval(g, 4, -12, 16, 13, ink);
			D.oval(g, 17, -4, 11, 9, ink);
			D.panel(g, -20, -6, 48, 13, 6, ink);
			for (i = 0; i < 3; i++) {
				var xx = -12 + i * 14;
				if (symbol === 0) T.line(g, xx, 12, xx - 4, 21, ink, 2.4);
				else {
					T.line(g, xx - 4, 17, xx + 4, 17, ink, 2);
					T.line(g, xx, 13, xx, 21, ink, 2);
				}
			}
		}
		g.restore();
	}
	function guide(g, x, y, title, rows) {
		D.label(g, title, x, y, 15, '#956963', 'left', 200, 'monospace');
		rows.forEach(function (row, i) {
			D.label(g, row, x, y + 25 + i * 25, 20, '#494353', 'left', 206);
		});
	}
	function paint(g, s, t) {
		g.fillStyle = T.gradient(g, 20, 73, 696, 382, ['#c8c1b9', '#e0d6c2', '#bba798']);
		g.fillRect(20, 70, 681, 318);
		D.panel(g, 34, 84, 300, 288, 10, '#59696a', '#405252');
		D.panel(g, 45, 94, 278, 61, 9, T.gradient(g, 0, 94, 0, 155, ['#f3e3b5', '#b6b59c']), '#4b5b55');
		D.label(g, 'WEATHER PRESS', 60, 111, 12, '#565a4f', 'left', 153, 'monospace');
		D.label(g, 'Order ' + s.order.code, 60, 135, 24, '#383f3e', 'left', 230, 'monospace');
		D.panel(g, 56, 164, 256, 154, 5, '#273e3e', '#8d9990');
		var delivered = t.selected === 3;
		if (delivered) {
			var enter = T.calm ? 1 : K.out(Math.min(1, t.elapsed / 0.63));
			g.save();
			g.beginPath();
			g.rect(60, 168, 248, 145);
			g.clip();
			for (var c = 0; c <= s.dials[1]; c++) {
				var px = 93 + (2 - s.dials[1]) * 9 + c * 9,
					py = 173 + (1 - enter) * 100 - c * 3;
				D.panel(g, px, py, 170, 135, 2, '#f9ecd1', '#af9379');
				weather(g, px + 85, py + 64, 1.2, s.dials[0], colors[s.dials[2]]);
				D.label(
					g,
					skies[s.dials[0]].toUpperCase(),
					px + 85,
					py + 113,
					16,
					'#4b4650',
					'center',
					125,
					'monospace'
				);
			}
			g.restore();
		} else {
			D.panel(g, 69, 179, 231, 112, 4, '#f4e9ce', '#9ea39a');
			weather(g, 184, 233, 1.31, s.dials[0], colors[s.dials[2]]);
		}
		for (var i = 0; i < 3; i++) {
			var x = 88 + i * 96;
			D.oval(g, x, 340, 20, 20, '#343f3e');
			D.oval(g, x, 338, 15, 15, '#a19c81');
			var a = (s.dials[i] - 1) * 1.1 - 1.57;
			T.line(g, x, 338, x + Math.cos(a) * 12, 338 + Math.sin(a) * 12, '#494a40', 3);
		}
		D.panel(g, 348, 84, 333, 288, 4, '#f5ead0', '#9f897c');
		D.label(g, 'Field guide', 365, 112, 28, '#494353', 'left', 272, 'Georgia, serif');
		T.line(g, 363, 136, 663, 136, '#b6a58f', 1);
		guide(g, 366, 157, 'PLATE SYMBOL', ['Arc  /  Rain', 'Star  /  Sun', 'Ring  /  Snow']);
		guide(g, 533, 157, 'CORNERS', ['Round  /  Blue', 'Clipped  /  Rose', 'Steps  /  Gold']);
		D.label(g, 'NOTCHES', 366, 274, 15, '#956963', 'left', 150, 'monospace');
		D.label(g, 'One card per notch', 366, 300, 21, '#494353', 'left', 293);
		T.line(g, 363, 317, 663, 317, '#b6a58f', 1);
		var clue = K.demo
			? P.symbols[s.order.symbol] +
				', ' +
				s.order.notches +
				' notch' +
				(s.order.notches === 1 ? '' : 'es') +
				', ' +
				P.edges[s.order.edge].toLowerCase()
			: 'Ask the host to describe the plate';
		D.label(g, clue, 365, 345, 17, '#624c58', 'left', 301);
	}
	var machine = T.sceneCrop(paint, [34, 153, 300, 217], [23, 96, 213, 172]);
	function paintNarrow(g, s, t) {
		g.fillStyle = '#f5ead0';
		g.fillRect(17, 72, 466, 405);
		machine(g, s, t);
		D.label(g, 'ORDER', 254, 104, 16, '#956963', 'left', 190, 'monospace');
		D.label(g, s.order.code, 254, 140, 40, '#493f4c', 'left', 197, 'monospace');
		D.label(g, 'PRESS SETTINGS', 254, 185, 16, '#956963', 'left', 210, 'monospace');
		var values = [
			skies[s.dials[0]],
			cardCount(s.dials[1]),
			inks[s.dials[2]]
		];
		values.forEach(function (v, i) {
			D.label(g, v, 253, 211 + i * 27, 22, '#494353', 'left', 194);
		});
		T.line(g, 32, 293, 467, 293, '#b6a58f', 1);
		guide(g, 37, 316, 'PLATE SYMBOL', ['Arc  /  Rain', 'Star  /  Sun', 'Ring  /  Snow']);
		guide(g, 252, 316, 'CORNERS', ['Round  /  Blue', 'Clipped  /  Rose', 'Steps  /  Gold']);
		D.label(g, 'One card per notch', 37, 426, 22, '#494353', 'left', 400);
		var clue = K.demo
			? P.symbols[s.order.symbol] +
				', ' +
				s.order.notches +
				' notch' +
				(s.order.notches === 1 ? '' : 'es') +
				', ' +
				P.edges[s.order.edge].toLowerCase()
			: 'Ask the host to describe the plate';
		D.label(g, clue, 37, 455, 17, '#624c58', 'left', 421);
	}
	T.play({
		title: 'Backseat Manual',
		count: 4,
		colors: ['#4a4354', '#b29d8c', '#ffebc8', '#e0cfc0'],
		make: make,
		labels: function (s) {
			return [
				skies[s.dials[0]],
				cardCount(s.dials[1]),
				inks[s.dials[2]],
				'Print'
			];
		},
		counter: function () {
			return '';
		},
		describe: function (s) {
			return (
				'Order ' +
				s.order.code +
				'. The host looks up the plate. Arc means rain, star sun, ring snow. Set one card per notch. Round means blue, clipped rose, stepped gold. Now set to ' +
				skies[s.dials[0]] +
				', ' +
				cardCount(s.dials[1]) +
				', ' +
				inks[s.dials[2]] +
				'.'
			);
		},
		prompt: function () {
			return ["Set the press from the host's clues", 'Vote 1 sky, 2 cards, 3 ink or 4 print'];
		},
		demo: function (s) {
			var target = [s.order.symbol, s.order.notches - 1, s.order.edge];
			for (var i = 0; i < 3; i++) if (s.dials[i] !== target[i]) return i;
			return 3;
		},
		paint: paint,
		paintNarrow: paintNarrow,
		choose: function (s, i) {
			if (i < 3) {
				s.dials[i] = (s.dials[i] + 1) % 3;
				return {
					title: [
						'Sky set to ' + skies[s.dials[0]],
						'Card count set to ' + (s.dials[1] + 1),
						'Ink set to ' + inks[s.dials[2]]
					][i],
					detail: "Use the field guide and the host's markings",
					seconds: 1.15
				};
			}
			var ok =
				s.dials[0] === s.order.symbol &&
				s.dials[1] + 1 === s.order.notches &&
				s.dials[2] === s.order.edge;
			return {
				title: ok ? 'Postcard order complete!' : 'Proof returned',
				detail: ok
					? 'The next order has a new plate code'
					: 'Ask the host about the symbol, notches and corners',
				next: ok,
				award: ok,
				seconds: ok ? 4.5 : 3
			};
		}
	});
})();
