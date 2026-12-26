/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop,
		print = T.printAtlas('art/coastal-postcards.webp');
	var ports = ['Lampwick', 'Wheatley', 'Archwater', 'Palmglass', 'Blue Quay', 'Starfell'];
	var goods = ['Tea', 'Ochre', 'Silk'],
		colors = ['#99bc88', '#df9464', '#bb96bf'];
	function profit(cash, cargo) {
		return Math.min(cargo.stock, Math.floor(cash / cargo.buy)) * (cargo.sell - cargo.buy);
	}
	function make(n) {
		var order = T.shuffled([0, 1, 2, 3, 4, 5]).slice(0, 4),
			legs = [],
			best = 18;
		for (var k = 0; k < 3; k++) {
			var market = T.shuffled([1, 2, 3]).map(function (v) {
				var buy = T.int(2, 7),
					gain = v * T.int(1, 3) - 1;
				return { buy: buy, sell: buy + gain, stock: T.int(1, 4) };
			});
			if (k !== 0) {
				var loss = T.int(0, 2);
				market[loss].sell = Math.max(1, market[loss].buy - 1);
			}
			best += Math.max.apply(
				null,
				market.map(function (c) {
					return profit(best, c);
				})
			);
			legs.push(market);
		}
		return { ports: order, legs: legs, leg: 0, purse: 18, goal: 18 + Math.ceil((best - 18) * 0.7), n: n };
	}
	function paintCargo(g, x, y, i, scale) {
		g.save();
		g.translate(x, y);
		g.scale(scale, scale);
		if (i === 0) {
			D.panel(g, -11, -10, 22, 19, 2, '#8b7e47', '#3d4f3e');
			T.line(g, -9, -7, 9, 7, '#d0b675', 2);
			T.line(g, 9, -7, -9, 7, '#d0b675', 2);
		}
		if (i === 1) {
			D.oval(g, 0, 7, 12, 5, '#955a37');
			D.panel(g, -12, -7, 24, 14, 4, '#bc7845', '#673e2d');
			D.oval(g, 0, -7, 12, 4, '#daa06c');
			T.line(g, -11, 0, 11, 0, '#6b4b36', 2);
		}
		if (i === 2) {
			D.panel(g, -13, -7, 24, 15, 7, '#b990ae', '#6c4d70');
			D.oval(g, 9, 0, 6, 7, '#d5afd0');
			D.oval(g, 9, 0, 2.5, 3, '#735979');
			T.line(g, -7, -6, -7, 6, '#e8cd98', 2);
		}
		g.restore();
	}
	function vessel(g, x, y, load, kind) {
		g.save();
		g.translate(x, y);
		D.oval(g, 4, 13, 46, 4, '#284d5b60');
		T.shape(g, [-44, -3, 45, -3, 33, 12, -28, 12], '#683f34', '#412f29', 1.5);
		T.line(g, -38, 0, 40, 0, '#e6ad72', 3);
		T.line(g, -4, -4, -4, -53, '#4d4531', 3);
		T.shape(g, [-7, -51, -9, -12, -37, -12], '#fff1cd', '#a69b7e');
		T.shape(g, [-1, -48, 24, -12, -1, -12], '#eebc84', '#a4785d');
		T.shape(g, [-4, -54, 11, -50, -4, -47], '#ae5a46');
		for (var j = 0; j < load; j++) paintCargo(g, -24 + j * 13, -7, kind, 0.53);
		g.restore();
	}
	function paint(g, s, t) {
		var leg = s.leg,
			market = s.legs[leg];
		g.fillStyle = '#eadbb7';
		g.fillRect(15, 69, 693, 321);
		g.save();
		K.rr(g, 33, 82, 303, 287, 6);
		g.clip();
		print(g, s.ports[leg + 1], 33, 82, 303, 213);
		g.fillStyle = T.gradient(g, 0, 278, 0, 370, ['#74a4a0', '#3e777c', '#295966']);
		g.fillRect(32, 276, 305, 95);
		for (var i = 0; i < 44; i++) {
			var x = 33 + ((K.hash('foam' + i) * 320 + (!T.calm ? t.clock * 4 : 0)) % 307),
				y = 281 + K.hash('tidal' + i) * 82;
			T.line(g, x, y, x + K.hash('w' + i) * 13 + 3, y, '#d5eee175', 1.8);
		}
		g.fillStyle = '#34464a99';
		g.fillRect(32, 82, 305, 38);
		D.label(
			g,
			'BOUND FOR ' + ports[s.ports[leg + 1]].toUpperCase(),
			45,
			102,
			17,
			'#fff3d0',
			'left',
			276,
			'monospace'
		);
		var progress = t.outcome ? K.ease(t.elapsed / 2.7) : 0;
		vessel(
			g,
			97 + progress * 168,
			321 + (T.calm ? 0 : 2 * Math.sin(t.clock * 1.7)),
			t.outcome ? s.loaded : 0,
			Math.max(0, t.selected)
		);
		g.restore();
		D.label(g, 'Cargo manifest', 356, 102, 26, '#374e47', 'left', 305, 'Georgia, serif');
		D.label(g, 'STOCK', 485, 144, 14, '#586d5b', 'center', 56, 'monospace');
		D.label(g, 'BUY', 555, 144, 14, '#586d5b', 'center', 52, 'monospace');
		D.label(g, 'SELL', 635, 144, 14, '#586d5b', 'center', 53, 'monospace');
		market.forEach(function (c, i) {
			var y = 176 + i * 45;
			T.line(g, 351, y - 19, 675, y - 19, '#c0b698', 1);
			paintCargo(g, 365, y, i, 0.8);
			D.label(g, goods[i], 385, y, 21, '#3b4b40', 'left', 83);
			D.label(g, c.stock, 485, y, 21, '#435c50', 'center', 47);
			D.label(g, c.buy, 555, y, 21, '#435c50', 'center', 47);
			D.label(g, c.sell, 635, y, 21, c.sell < c.buy ? '#943b32' : '#285f50', 'center', 47);
		});
		D.panel(g, 348, 299, 328, 67, 6, '#344e49', '#788b70');
		D.label(g, 'PURSE', 362, 316, 13, '#bcd2bf', 'left', 85, 'monospace');
		D.label(g, 'VOYAGE TARGET', 509, 316, 13, '#bcd2bf', 'left', 155, 'monospace');
		D.label(g, s.purse + ' coins', 362, 342, 23, '#ffe5a2', 'left', 140);
		D.label(g, s.goal + ' coins', 509, 342, 23, '#ffe5a2', 'left', 145);
	}
	var harbor = T.sceneCrop(paint, [33, 82, 303, 287], [18, 72, 224, 211]);
	function paintNarrow(g, s, t) {
		g.fillStyle = '#eadbb7';
		g.fillRect(17, 72, 466, 450);
		harbor(g, s, t);
		D.panel(g, 252, 82, 220, 193, 7, '#344e49', '#788b70');
		D.label(g, 'PURSE', 269, 112, 17, '#bdcfbd', 'left', 160, 'monospace');
		D.label(g, s.purse + ' coins', 269, 148, 34, '#ffe5a2', 'left', 183, 'Georgia, serif');
		T.line(g, 269, 173, 449, 173, '#80907b', 1);
		D.label(g, 'VOYAGE TARGET', 269, 199, 17, '#bdcfbd', 'left', 178, 'monospace');
		D.label(g, s.goal + ' coins', 269, 238, 31, '#ffe5a2', 'left', 183, 'Georgia, serif');
		D.label(g, 'Cargo manifest', 34, 311, 27, '#374e47', 'left', 285, 'Georgia, serif');
		['STOCK', 'BUY', 'SELL'].forEach(function (label, i) {
			D.label(g, label, 269 + i * 85, 346, 17, '#556756', 'center', 67, 'monospace');
		});
		s.legs[s.leg].forEach(function (c, i) {
			var y = 382 + i * 54;
			T.line(g, 34, y - 23, 465, y - 23, '#b6aa8f', 1);
			paintCargo(g, 54, y, i, 1.1);
			D.label(g, goods[i], 80, y, 25, '#394b40', 'left', 144);
			[c.stock, c.buy, c.sell].forEach(function (val, j) {
				D.label(
					g,
					val,
					269 + j * 85,
					y,
					27,
					j === 2 && c.sell < c.buy ? '#943b32' : '#365746',
					'center',
					60
				);
			});
		});
	}
	T.play({
		title: 'Tide Market',
		idleMotion: true,
		count: 3,
		colors: ['#244e4e', '#a0b8a0', '#f8e7b9', '#d2dfcc'],
		make: make,
		describe: function (s) {
			return (
				'You have ' +
				s.purse +
				' coins. Goal: ' +
				s.goal +
				'. ' +
				s.legs[s.leg]
					.map(function (c, i) {
						return (
							i +
							1 +
							', ' +
							goods[i] +
							': ' +
							c.stock +
							' in stock, buy at ' +
							c.buy +
							', sell at ' +
							c.sell
						);
					})
					.join('. ') +
				'.'
			);
		},
		counter: function (s) {
			return 'Port ' + (s.leg + 1) + ' / 3';
		},
		labels: function () {
			return goods;
		},
		prompt: function (s) {
			return [
				'Which cargo will you trade?',
				'Vote 1 to 3  /  Buy as many as your purse and stock allow'
			];
		},
		demo: function (s) {
			var vals = s.legs[s.leg].map(function (c) {
				return profit(s.purse, c);
			});
			return vals.indexOf(Math.max.apply(null, vals));
		},
		paint: paint,
		paintNarrow: paintNarrow,
		after: function (s) {
			s.leg++;
		},
		choose: function (s, i) {
			var cargo = s.legs[s.leg][i],
				delta = profit(s.purse, cargo),
				last = s.leg === 2;
			s.loaded = Math.min(cargo.stock, Math.floor(s.purse / cargo.buy));
			s.purse += delta;
			var detail =
				s.loaded +
				' ' +
				goods[i].toLowerCase() +
				' traded  /  ' +
				(delta >= 0 ? '+' : '') +
				delta +
				(Math.abs(delta) === 1 ? ' coin' : ' coins');
			var title = last
				? s.purse >= s.goal
					? 'Voyage target reached!'
					: 'Voyage complete'
				: 'Sailing to ' + ports[s.ports[s.leg + 1]];
			return {
				title: title,
				detail: detail,
				next: last,
				award: last && s.purse >= s.goal,
				seconds: last ? 5 : 3.8
			};
		}
	});
})();
