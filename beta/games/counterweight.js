/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var ivory = '#fff0cb',
		brass = '#dcaa61',
		mint = '#b4d1c0';
	function make(n) {
		// Construct each side from integer moments. Every load has exactly one usable right hook.
		var answer = T.int(1, 4),
			mass = T.int(2, 5),
			left = [],
			right = [];
		var moment = answer * mass;
		if (n % 3 === 0) {
			var fixed = T.int(1, 3);
			right.push([1, fixed]);
			moment += fixed;
		}
		var hook = T.int(2, 4),
			load = Math.floor(moment / hook);
		if (load) left.push([hook, load]);
		if (moment % hook) left.push([1, moment % hook]);
		return { answer: answer, mass: mass, left: left, right: right, moment: moment, tilt: 0 };
	}
	var backdrop = K.layer(720, 392, function (g) {
		g.fillStyle = T.gradient(g, 0, 70, 0, 390, ['#162b28', '#4d6352', '#263d35']);
		g.fillRect(0, 70, 720, 321);
		for (var x = 30; x < 705; x += 13) T.line(g, x, 70, x, 350, '#ffffff0b', 1);
		for (var y = 83; y < 348; y += 13) T.line(g, 20, y, 700, y, '#ffffff0b', 1);
		g.fillStyle = T.gradient(g, 0, 342, 0, 387, ['#a08963', '#4f4839', '#2d3029']);
		g.fillRect(20, 344, 680, 42);
		for (var i = 0; i < 40; i++)
			T.line(
				g,
				25 + 650 * K.hash('cw' + i),
				351 + (i % 28),
				65 + 650 * K.hash('cw' + i),
				351 + (i % 28),
				'#c8b49635',
				1
			);
		K.shadow(g, 360, 347, 150, 12, 0.7);
		T.shape(
			g,
			[306, 338, 327, 299, 347, 189, 362, 178, 376, 199, 396, 303, 414, 338],
			T.gradient(g, 306, 0, 412, 0, ['#223b32', '#91a38a', '#354f42', '#81927a', '#2c4238']),
			'#c6bb8f',
			2
		);
		T.shape(g, [342, 305, 358, 223, 365, 221, 382, 305], '#2b4136', '#9ca98d');
		D.panel(g, 293, 336, 135, 13, 5, '#526451', '#9ba88a');
		D.panel(g, 281, 347, 158, 10, 5, '#374a3f', '#a4936d');
		g.beginPath();
		g.arc(360, 194, 66, 1.11, 2.03);
		g.strokeStyle = '#ffc981';
		g.lineWidth = 2;
		g.stroke();
		for (i = -4; i <= 4; i++) {
			var a = Math.PI / 2 + i * 0.1;
			T.line(
				g,
				360 + Math.cos(a) * 60,
				194 + Math.sin(a) * 60,
				360 + Math.cos(a) * 69,
				194 + Math.sin(a) * 69,
				ivory,
				i === 0 ? 3 : 1
			);
		}
		[
			[36, 87],
			[684, 87],
			[36, 366],
			[684, 366]
		].forEach(function (xy) {
			D.oval(g, xy[0], xy[1], 4, 4, '#bd9c70');
			T.line(g, xy[0] - 2, xy[1] + 2, xy[0] + 2, xy[1] - 2, '#614f39', 1.5);
		});
	});
	function weight(g, x, y, kg, copper) {
		var w = 48 + Math.min(9, kg),
			h = 34 + Math.min(7, kg);
		T.line(g, x, y, x, y + 14, '#d5c29c', 3);
		var metal = T.gradient(
			g,
			x - w / 2,
			0,
			x + w / 2,
			0,
			copper
				? ['#9d593b', '#ffda94', '#d89b5c', '#845539']
				: ['#65716b', '#e3e6d1', '#aab6a0', '#657d6b']
		);
		T.shape(
			g,
			[
				x - w / 2 + 7,
				y + 14,
				x + w / 2 - 7,
				y + 14,
				x + w / 2,
				y + 12 + h,
				x + w / 2 - 2,
				y + 16 + h,
				x - w / 2 + 2,
				y + 16 + h,
				x - w / 2,
				y + 12 + h
			],
			metal,
			'#25382d',
			2
		);
		T.line(g, x - w / 2 + 4, y + 11 + h, x + w / 2 - 4, y + 11 + h, '#68705c', 1);
		D.label(g, kg + 'kg', x, y + 17 + h * 0.48, 17, '#1c2b24', 'center', w - 3, 'monospace');
	}
	function paint(g, s, t) {
		g.drawImage(backdrop, 0, 0);
		if (!t.outcome) {
			D.label(g, 'LEFT LOAD', 65, 110, 17, mint, 'left', 150, 'monospace');
			D.label(g, 'HANG ' + s.mass + ' KG ON THE RIGHT', 657, 110, 17, ivory, 'right', 290, 'monospace');
		}
		var time = t.elapsed,
			rot = !t.outcome
				? 0
				: T.calm
					? s.tilt
					: s.tilt * (1 - Math.exp(-3 * time) * Math.cos(time * 6)) +
						0.025 * Math.sin(time * 9) * Math.exp(-3 * time);
		g.save();
		g.translate(360, 195);
		g.rotate(rot);
		var metal = T.gradient(g, 0, -13, 0, 14, ['#e6cc9d', '#fff1b8', '#bc8f53', '#865b34']);
		T.shape(
			g,
			[-285, -3, -277, -11, 275, -11, 285, -4, 285, 5, 275, 12, -277, 12, -285, 6],
			metal,
			'#574b35',
			2
		);
		for (var i = -16; i <= 16; i++) T.line(g, i * 16, -10, i * 16, i % 4 === 0 ? 0 : -6, '#775c3c', 1.4);
		T.shape(g, [-3, 8, 0, 64, 3, 8], brass);
		D.oval(g, 0, 0, 13, 13, '#c3975c');
		D.oval(g, 0, 0, 8, 8, '#705538');
		D.oval(g, -1, -1, 5, 5, '#efd396');
		g.restore();
		for (i = -4; i <= 4; i++) {
			if (!i) continue;
			var x = 360 + Math.cos(rot) * i * 64,
				y = 195 + Math.sin(rot) * i * 64,
				peg = Math.abs(i);
			D.label(g, peg, x, y - 30, 24, ivory, 'center', 30, 'monospace');
			T.line(g, x, y + 9, x, y + 18, '#e1b973', 2);
			D.oval(g, x, y + 19, 5, 4, '#bf9a5f');
			var loads = i < 0 ? s.left : s.right,
				kg = 0;
			loads.forEach(function (w) {
				if (w[0] === peg) kg += w[1];
			});
			var chosen = !!t.outcome && i === t.selected + 1;
			if (chosen) kg += s.mass;
			if (kg) weight(g, x, y + 21, kg, chosen);
		}
	}
	T.play({
		title: 'Counterweight',
		colors: ['#19352f', '#a89a74', ivory, '#c4dbca'],
		count: 4,
		make: make,
		describe: function (s) {
			function loads(list) {
				return (
					list
						.map(function (w) {
							return w[1] + (w[1] === 1 ? ' kilogram' : ' kilograms') + ' on hook ' + w[0];
						})
						.join(', ') || 'empty'
				);
			}
			return (
				'Left arm: ' +
				loads(s.left) +
				'. Right arm: ' +
				loads(s.right) +
				'. Choose a right hook for ' +
				s.mass +
				' kilograms.'
			);
		},
		labels: function () {
			return ['', '', '', ''];
		},
		prompt: function (s) {
			return [
				'Where should the ' + s.mass + ' kg weight hang?',
				'Vote 1 to 4  /  Farther from the pivot pulls harder'
			];
		},
		demo: function (s) {
			return s.answer - 1;
		},
		paint: paint,
		choose: function (s, i) {
			var delta = s.mass * (i + 1 - s.answer);
			s.tilt = K.clamp(delta * 0.047, -0.22, 0.22);
			return {
				title: delta === 0 ? 'Perfect balance!' : delta > 0 ? 'Right side down' : 'Left side down',
				detail:
					'Left pull ' +
					s.moment +
					'  /  Right pull ' +
					(s.moment + delta) +
					'  /  ' +
					(delta === 0 ? 'New load next' : delta > 0 ? 'Try a closer hook' : 'Try a farther hook'),
				next: delta === 0,
				award: delta === 0
			};
		}
	});
})();
