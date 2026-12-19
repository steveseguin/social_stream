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
	var towns = [
		['Lampwick', 0, 1, 'The lamp lit up at sunset.'],
		['Wheatley', 1, 2, 'The sails never stop here.'],
		['Archwater', 0, 2, 'We crossed the old stone span.'],
		['Palmglass', 2, 1, 'The glasshouse smelled of rain.'],
		['Blue Quay', 1, 1, 'The stalls were busy at dawn.'],
		['Starfell', 2, 2, 'I saw Saturn through the dome.']
	];
	var regions = ['Wave', 'Leaf', 'Star'],
		deck = [];
	function stamp(g, x, y, which, scale, color) {
		g.save();
		g.translate(x, y);
		g.scale(scale, scale);
		if (which === 0) {
			for (var i = 0; i < 2; i++) {
				g.beginPath();
				g.moveTo(-12, -3 + i * 6);
				g.bezierCurveTo(-4, -12 + i * 6, 0, 6 + i * 6, 12, -4 + i * 6);
				g.strokeStyle = color;
				g.lineWidth = 3;
				g.stroke();
			}
		} else if (which === 1) {
			g.fillStyle = color;
			g.beginPath();
			g.moveTo(-9, 8);
			g.quadraticCurveTo(-12, -8, 12, -11);
			g.quadraticCurveTo(14, 4, -9, 8);
			g.fill();
			T.line(g, -12, 11, 7, -6, color, 2);
			T.line(g, -7, 5, 6, -5, '#eadbb7', 1.5);
		} else K.star(g, 0, 0, 12, color, 0);
		g.restore();
	}
	function bars(g, x, y, n, ink) {
		for (var i = 0; i < n; i++)
			T.line(g, x - 8, y + (i - (n - 1) / 2) * 7, x + 8, y + (i - (n - 1) / 2) * 7, ink, 3.5);
	}
	var desk = K.layer(720, 389, function (g) {
		g.fillStyle = T.gradient(g, 0, 75, 720, 384, ['#786653', '#73583f', '#4b4236']);
		g.fillRect(21, 70, 680, 318);
		for (var i = 0; i < 200; i++) {
			var x = 23 + K.hash('grainpx' + i) * 669,
				y = 72 + K.hash('grainpy' + i) * 314;
			T.line(g, x, y, x + 14 + K.hash('grl' + i) * 53, y + 1, '#d8be8530', 1);
		}
	});
	function make() {
		if (!deck.length) deck = T.shuffled([0, 1, 2, 3, 4, 5]);
		var target = deck.pop(),
			t = towns[target],
			ids = towns.map(function (v, i) {
				return i;
			});
		var sameRegion = ids.filter(function (i) {
			return i !== target && towns[i][1] === t[1];
		});
		var sameRoute = ids.filter(function (i) {
			return i !== target && towns[i][2] === t[2] && towns[i][1] !== t[1];
		});
		var options = T.shuffled([target, K.pick(sameRegion), K.pick(sameRoute)]);
		return { id: target, places: options, answer: options.indexOf(target) };
	}
	function paint(g, s, t) {
		var place = towns[s.id];
		g.drawImage(desk, 0, 0);
		g.save();
		g.translate(236, 225);
		g.rotate(-0.035);
		D.panel(g, -197, -137, 386, 277, 3, '#332d2766');
		D.panel(g, -200, -141, 386, 277, 3, '#f9ebc6', '#ceb58b');
		for (var i = 0; i < 30; i++) {
			g.fillStyle = i % 2 ? '#597c84' : '#bf6c58';
			g.fillRect(-195 + i * 12.6, -136, 7, 3);
		}
		print(g, s.id, -185, -123, 220, 183);
		g.strokeStyle = '#c3aa83';
		g.strokeRect(-185, -123, 220, 183);
		// The cancellation contains both parts needed by the directory.
		D.panel(g, 49, -103, 110, 92, 2, '#e4d6a9', '#ad9b73');
		stamp(g, 84, -56, place[1], 1.55, '#526c66');
		bars(g, 130, -56, place[2], '#626958');
		D.label(g, 'POSTMARK', 106, -84, 13, '#526659', 'center', 89, 'monospace');
		D.label(g, 'ROUTE', 106, -26, 11, '#526659', 'center', 90, 'monospace');
		for (i = 0; i < 3; i++) T.line(g, 53, 10 + i * 16, 161, 10 + i * 16, '#b5a787', 1.2);
		D.label(g, place[3], -177, 86, 20, '#4b5446', 'left', 340, 'Georgia, serif');
		D.label(g, 'POST CARD', -178, 113, 15, '#806f59', 'left', 200, 'monospace');
		g.restore();
		D.panel(g, 447, 91, 232, 269, 5, '#e8ddb8', '#b2a179');
		D.label(g, 'Postal directory', 466, 118, 25, '#344c43', 'left', 207, 'Georgia, serif');
		T.line(g, 464, 137, 661, 137, '#9e9c7c', 1);
		s.places.forEach(function (id, i) {
			var p = towns[id],
				y = 169 + i * 70;
			D.label(g, i + 1 + '. ' + p[0], 464, y, 22, '#324a44', 'left', 200);
			stamp(g, 475, y + 25, p[1], 0.64, '#4c6d61');
			bars(g, 507, y + 26, p[2], '#476658');
			D.label(g, regions[p[1]] + ' / ' + p[2], 530, y + 26, 16, '#506557', 'left', 125);
		});
		if (t.outcome) {
			g.save();
			g.translate(265, 278);
			g.rotate(-0.14);
			var ink = t.outcome.next ? '#285c49' : '#943e3a';
			D.panel(g, -102, -23, 204, 46, 4, '#f4e6c7', ink);
			D.label(
				g,
				t.outcome.next ? 'DELIVERED' : 'RETURN TO POST',
				0,
				1,
				24,
				ink,
				'center',
				187,
				'monospace'
			);
			g.restore();
		}
	}
	var postcard = T.sceneCrop(paint, [29, 75, 408, 306], [19, 72, 462, 288]);
	function paintNarrow(g, s, t) {
		g.fillStyle = '#e8ddb8';
		g.fillRect(17, 72, 466, 450);
		postcard(g, s, t);
		D.label(g, 'Postal directory', 35, 385, 23, '#344c43', 'left', 350, 'Georgia, serif');
		s.places.forEach(function (id, i) {
			var p = towns[id],
				y = 416 + i * 42;
			T.line(g, 35, y - 16, 464, y - 16, '#b4a887', 1);
			D.label(g, i + 1 + '. ' + p[0], 38, y, 23, '#324a44', 'left', 195);
			stamp(g, 250, y, p[1], 0.85, '#4c6d61');
			bars(g, 287, y, p[2], '#476658');
			D.label(g, regions[p[1]] + ' / ' + p[2], 319, y, 19, '#46594b', 'left', 130);
		});
	}
	T.play({
		title: 'Dead Letter Office',
		colors: ['#473d32', '#bc9e76', '#fff0ca', '#dccbac'],
		count: 3,
		make: make,
		describe: function (s) {
			function mark(i) {
				return regions[towns[i][1]] + ' and ' + towns[i][2] + ' bar' + (towns[i][2] === 1 ? '' : 's');
			}
			return (
				'Postmark: ' +
				mark(s.id) +
				'. ' +
				s.places
					.map(function (id, i) {
						return i + 1 + ', ' + towns[id][0] + ', ' + mark(id);
					})
					.join('. ') +
				'.'
			);
		},
		labels: function (s) {
			return s.places.map(function (i) {
				return towns[i][0];
			});
		},
		prompt: function () {
			return ['Which town gets this postcard?', 'Vote 1 to 3  /  Match the postmark symbol and bars'];
		},
		demo: function (s) {
			return s.answer;
		},
		paint: paint,
		paintNarrow: paintNarrow,
		choose: function (s, i) {
			var ok = i === s.answer,
				town = towns[s.places[i]];
			return {
				title: ok ? 'Delivered to ' + town[0] : 'Returned from ' + town[0],
				detail: ok ? 'Another postcard is on its way' : 'Check the symbol and number of bars',
				next: ok,
				award: ok,
				seconds: ok ? 4.2 : 2.8
			};
		}
	});
})();
