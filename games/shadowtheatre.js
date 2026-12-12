/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var designs = [
		{
			name: 'The swallow',
			body: [0, 0, 36, 18],
			head: [28, -14, 13],
			eye: [31, -16],
			parts: [
				{
					name: 'Tail',
					x: -29,
					y: 3,
					outline: [0, -5, -34, -6, -48, -23, -42, 0, -51, 12, -30, 6, 0, 5]
				},
				{
					name: 'Wing',
					x: -4,
					y: -5,
					outline: [0, 0, -35, -51, -50, -65, -42, -35, -49, -40, -28, -9, -12, 1]
				},
				{ name: 'Beak', x: 36, y: -13, outline: [-2, -5, 24, 1, -1, 6] }
			]
		},
		{
			name: 'The lantern fish',
			body: [0, 0, 39, 22],
			head: null,
			eye: [22, -5],
			parts: [
				{
					name: 'Tail',
					x: -34,
					y: 0,
					outline: [0, -6, -25, -20, -34, -25, -28, 0, -34, 26, -12, 13, 0, 6]
				},
				{
					name: 'Fin',
					x: -3,
					y: -16,
					outline: [-15, 3, -15, -18, -8, -11, 0, -25, 4, -14, 15, -22, 13, 3]
				},
				{
					name: 'Lure',
					x: 20,
					y: -14,
					outline: [
						-2, 0, 0, -20, 9, -31, 22, -29, 27, -21, 30, -20, 30, -11, 20, -11, 18, -18, 21, -21,
						19, -25, 12, -26, 5, -17, 3, 0
					]
				}
			]
		},
		{
			name: 'The moon hare',
			body: [0, 4, 33, 23],
			head: [27, -15, 17],
			eye: [32, -18],
			parts: [
				{ name: 'Paw', x: -14, y: 17, outline: [0, -5, 15, 1, 29, 3, 36, 7, 36, 11, -4, 11, -9, 5] },
				{ name: 'Ear', x: 24, y: -24, outline: [-5, 0, -12, -18, -10, -43, -4, -48, 3, -28, 5, -2] },
				{
					name: 'Tail',
					x: -24,
					y: 4,
					outline: [4, -1, -4, -13, -12, -22, -21, -23, -27, -16, -23, -7, -8, 5]
				}
			]
		}
	];
	var scenery = K.layer(720, 390, function (g) {
		g.fillStyle = T.gradient(g, 0, 73, 0, 381, ['#603044', '#8c4a55', '#542b3c']);
		g.fillRect(20, 72, 680, 318);
		D.panel(g, 32, 85, 656, 286, 10, '#40293a', '#c59b70');
		D.panel(
			g,
			53,
			99,
			613,
			250,
			8,
			T.gradient(g, 50, 90, 665, 350, ['#f5ce91', '#fff0be', '#edc48d']),
			'#b87950'
		);
		g.save();
		g.globalAlpha = 0.1;
		for (var i = 0; i < 430; i++) {
			g.fillStyle = i % 2 ? '#614a2e' : '#fff';
			g.fillRect(60 + K.hash('tx' + i) * 595, 105 + K.hash('ty' + i) * 237, 2, 1);
		}
		g.restore();
		for (i = 0; i < 2; i++) {
			g.save();
			if (i) {
				g.translate(720, 0);
				g.scale(-1, 1);
			}
			g.fillStyle = T.gradient(g, 28, 0, 114, 0, [
				'#421b31',
				'#a64b5b',
				'#693047',
				'#ba6266',
				'#602d41'
			]);
			g.beginPath();
			g.moveTo(24, 74);
			g.lineTo(114, 74);
			g.bezierCurveTo(103, 118, 78, 154, 54, 173);
			g.bezierCurveTo(59, 226, 47, 286, 37, 352);
			g.lineTo(24, 358);
			g.fill();
			T.line(g, 33, 171, 65, 170, '#edbd70', 4);
			g.restore();
		}
		for (i = 0; i < 10; i++) D.oval(g, 54 + i * 68, 83, 42, 15, i % 2 ? '#83394b' : '#974357');
		D.panel(g, 41, 341, 638, 19, 4, T.gradient(g, 0, 341, 0, 360, ['#d5a064', '#9a634b', '#633e3d']));
	});
	function puppet(g, design, x, y, scale, turns, numbered, finished) {
		g.save();
		g.translate(x, y);
		g.scale(scale, scale);
		var ink = finished ? '#5b323b' : '#443237';
		g.shadowColor = 'rgba(95,49,35,.22)';
		g.shadowOffsetY = 3;
		g.shadowBlur = 5;
		D.oval(g, design.body[0], design.body[1], design.body[2], design.body[3], ink);
		if (design.head) D.oval(g, design.head[0], design.head[1], design.head[2], design.head[2], ink);
		design.parts.forEach(function (part, i) {
			g.save();
			g.translate(part.x, part.y);
			g.rotate((turns[i] * Math.PI) / 2);
			T.shape(g, part.outline, ink);
			g.restore();
		});
		g.shadowBlur = 0;
		g.shadowOffsetY = 0;
		D.oval(g, design.eye[0], design.eye[1], 2.4, 2.4, '#ffdc96');
		if (numbered)
			design.parts.forEach(function (part, i) {
				D.oval(g, part.x, part.y, 6, 6, '#f8c47d');
				D.label(g, i + 1, part.x, part.y + 0.5, 8.5, '#452c31', 'center', 10);
			});
		g.restore();
	}
	T.play({
		title: 'Shadow Theatre',
		count: 3,
		colors: ['#512d3f', '#bd826c', '#ffe4af', '#f0c8b9'],
		describe: function (s) {
			return (
				s.design.name +
				'. ' +
				s.design.parts
					.map(function (p, i) {
						return (
							i +
							1 +
							', ' +
							p.name +
							', ' +
							s.turns[i] * 90 +
							' degrees clockwise from the reference'
						);
					})
					.join('. ') +
				'.'
			);
		},
		make: function (n) {
			var turns = [0, 0, 0],
				mixed = T.shuffled([0, 1, 2]);
			turns[mixed[0]] = 3;
			turns[mixed[1]] = n % 3 === 1 ? 3 : T.int(1, 3);
			turns[mixed[2]] = n % 3 === 0 ? 2 : 0;
			return { design: designs[(n - 1) % designs.length], turns: turns };
		},
		labels: function (s) {
			return s.design.parts.map(function (p) {
				return p.name;
			});
		},
		prompt: function (s) {
			return ['Match the shadow on the right', 'Vote 1, 2 or 3 to turn a piece clockwise'];
		},
		demo: function (s) {
			return s.turns.findIndex(function (v) {
				return v !== 0;
			});
		},
		choose: function (s, i) {
			s.turns[i] = (s.turns[i] + 1) % 4;
			var ok = s.turns.every(function (v) {
				return !v;
			});
			return {
				title: ok ? s.design.name + ' takes a bow' : s.design.parts[i].name + ' turned',
				detail: ok ? 'Silhouette complete  /  Changing the scenery' : 'Compare the two silhouettes',
				next: ok,
				award: ok,
				seconds: ok ? 4.5 : 1.25
			};
		},
		paint: function (g, s, t) {
			g.drawImage(scenery, 0, 0);
			T.line(g, 430, 117, 430, 326, '#ad8057', 1.6);
			D.label(g, 'YOUR PUPPET', 248, 128, 19, '#6c4639', 'center', 200, 'Georgia, serif');
			D.label(g, 'SHADOW CARD', 538, 128, 17, '#6c4639', 'center', 180, 'Georgia, serif');
			var rotations = s.turns.slice(),
				done = t.outcome && t.outcome.next;
			if (t.outcome && !T.calm) rotations[t.selected] -= 1 - K.ease(t.elapsed / 0.55);
			var bow = done && !T.calm ? Math.sin(K.clamp((t.elapsed - 0.7) / 1.8, 0, 1) * Math.PI) * 0.13 : 0;
			g.save();
			g.translate(250, 251);
			g.rotate(bow);
			puppet(g, s.design, 0, 0, 1.38, rotations, true, done);
			g.restore();
			puppet(g, s.design, 544, 251, 0.99, [0, 0, 0], false, false);
			D.label(g, s.design.name, 538, 314, 19, '#704c3d', 'center', 170, 'Georgia, serif');
		}
	});
})();
