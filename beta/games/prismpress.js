/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var pigments = ['#32aabe', '#e84d85', '#f2cf47'],
		names = ['Cyan', 'Magenta', 'Yellow'];
	var mixes = ['Paper', 'Cyan', 'Magenta', 'Violet', 'Yellow', 'Green', 'Orange', 'Ink black'];
	var editions = ['Solar tide', 'Flight lines', 'Fern study', 'Night orbit'];
	var cuts = [
		[13, 120, 45, 113, 68, 101, 94, 105, 117, 98, 147, 81, 143, 101, 116, 116, 92, 125, 57, 128],
		[20, 99, 48, 101, 78, 84, 113, 49, 105, 76, 128, 69, 108, 89, 136, 86, 104, 102, 72, 109, 49, 118],
		[
			82, 139, 72, 118, 49, 104, 40, 84, 66, 99, 52, 69, 55, 51, 75, 78, 74, 43, 83, 29, 88, 65, 101,
			42, 119, 33, 106, 69, 127, 60, 120, 79, 96, 99
		],
		[
			18, 101, 42, 85, 86, 71, 124, 68, 145, 73, 145, 79, 117, 89, 77, 101, 42, 108, 23, 108, 37, 102,
			77, 93, 118, 80, 124, 76, 103, 77, 61, 88
		]
	];
	function stencil(edition, ink) {
		return K.sprite('press-' + edition + '-' + ink, 160, 160, function (g) {
			var col = pigments[ink];
			g.fillStyle = col;
			g.beginPath();
			g.arc(80 + (ink - 1) * 11, 74 + (ink % 2) * 6, 53 - ink, 0, Math.PI * 2);
			g.fill();
			if (edition === 0) {
				for (var wave = 0; wave < 4; wave++) {
					var top = 96 + wave * 9 + ink * 3;
					g.beginPath();
					g.moveTo(9, top);
					g.bezierCurveTo(45, top - 24, 97, top + 20, 150, top - 14);
					g.bezierCurveTo(105, top + 30, 52, top - 11, 9, top + 6);
					g.fill();
				}
			} else if (edition === 1) {
				for (var feather = 0; feather < 5; feather++)
					T.line(g, 10, 52 + feather * 9, 71 + ink * 10, 14 + feather * 9, col, 2);
			} else if (edition === 2) {
				for (var leaf = 0; leaf < 5; leaf++) {
					var cy = 57 + leaf * 14;
					T.shape(g, [21, cy, 39, cy - 5, 45, cy - 20, 30, cy - 13], col);
				}
			} else {
				g.save();
				g.translate(81, 83);
				g.rotate(-0.31);
				g.strokeStyle = col;
				g.lineWidth = 4;
				g.beginPath();
				g.ellipse(0, 0, 75, 16 + ink * 3, 0, 0, Math.PI * 2);
				g.stroke();
				g.restore();
			}
			for (var n = 0; n < 4; n++) {
				g.fillRect(12, 140 + n * 3, 36 + ink * 21 + n * 7, 1);
				g.fillRect(123 + n * 5, 12, 2, 11 + ink * 4);
			}
			g.globalCompositeOperation = 'destination-out';
			T.shape(g, cuts[edition], '#000');
			for (n = 0; n < 25; n++) {
				var y = 107 + n * 2.2;
				T.line(g, 15, y, 145, y - 12, '#000', 0.6 + n * 0.043);
			}
			for (var x = 22; x < 66; x += 4)
				for (y = 24; y < 76; y += 4) {
					if (x - 22 + (y - 24) < 40) D.oval(g, x + ink * 0.9, y, 0.65, 0.65, '#000');
				}
			g.globalCompositeOperation = 'source-over';
		});
	}
	function poster(g, x, y, w, h, s, mask) {
		g.save();
		g.translate(x, y);
		g.scale(w / 180, h / 219);
		D.panel(g, 3, 4, 180, 219, 1, '#746e5d55');
		D.panel(g, 0, 0, 180, 219, 1, '#fff2cb', '#b4a587');
		g.globalCompositeOperation = 'multiply';
		for (var i = 0; i < 3; i++) if (mask & (1 << i)) g.drawImage(stencil(s.edition, i), 10, 9);
		g.globalCompositeOperation = 'source-over';
		[
			[12, 13],
			[168, 13],
			[12, 167],
			[168, 167]
		].forEach(function (p) {
			T.line(g, p[0] - 3, p[1], p[0] + 3, p[1], '#8f8b78', 0.8);
			T.line(g, p[0], p[1] - 3, p[0], p[1] + 3, '#8f8b78', 0.8);
		});
		T.line(g, 12, 170, 167, 170, '#777769', 1);
		D.label(g, editions[s.edition], 13, 186, 18, '#363e3a', 'left', 153, 'Georgia, serif');
		D.label(
			g,
			'FIELD EDITIONS   /   ' + ('0' + (s.edition + 1)).slice(-2),
			13,
			206,
			9,
			'#675e4f',
			'left',
			150,
			'monospace'
		);
		g.restore();
	}
	var table = K.layer(720, 389, function (g) {
		g.fillStyle = T.gradient(g, 20, 73, 697, 387, ['#c7bb97', '#dfcfac', '#a59c82']);
		g.fillRect(21, 69, 680, 320);
		for (var i = 0; i < 470; i++) {
			var x = 25 + K.hash('paper-x' + i) * 675,
				y = 74 + K.hash('paper-y' + i) * 309;
			g.fillStyle = i % 2 ? '#ffffff2b' : '#6a6e5426';
			g.fillRect(x, y, 1 + (i % 3), 1);
		}
		D.panel(g, 37, 86, 341, 286, 11, '#546865', '#343f3d');
		D.panel(g, 50, 96, 315, 267, 6, '#344846', '#b0ae87');
		for (i = 0; i < 4; i++) {
			x = i % 2 ? 353 : 61;
			y = i < 2 ? 107 : 351;
			D.oval(g, x, y, 4.5, 4.5, '#b7b8a4');
			T.line(g, x - 2, y - 1, x + 2, y + 1, '#606759', 1.5);
		}
	});
	function make(n) {
		var target = n === 1 ? 3 : T.int(1, 7);
		var mask =
			n === 1
				? 1
				: K.pick(
						[1, 2, 3, 4, 5, 6, 7].filter(function (m) {
							return m !== target;
						})
					);
		return { edition: (n - 1) % 4, target: target, mask: mask };
	}
	T.play({
		title: 'Prism Press',
		colors: ['#244746', '#93a69b', '#ffecc2', '#d4dac9'],
		count: 4,
		make: make,
		describe: function (s) {
			var on = names.filter(function (v, i) {
				return !!(s.mask & (1 << i));
			});
			return (
				'Target ' +
				mixes[s.target] +
				'. Current print ' +
				mixes[s.mask] +
				'. Engaged plates: ' +
				(on.join(', ') || 'none') +
				'. 1 cyan, 2 magenta, 3 yellow, 4 print.'
			);
		},
		labels: function (s) {
			return names
				.map(function (n, i) {
					return n + (s.mask & (1 << i) ? ' +' : '');
				})
				.concat(['Print']);
		},
		command: function (value) {
			var m = /^!ink ([123])$/.exec(value);
			return m ? Number(m[1]) : value === '!print' ? 4 : 0;
		},
		prompt: function (s) {
			return [
				'Mix ' + mixes[s.target].toLowerCase() + ' for the edition',
				'Vote 1 to 3 to toggle an ink  /  4 to print'
			];
		},
		demo: function (s) {
			for (var i = 0; i < 3; i++) if ((s.target ^ s.mask) & (1 << i)) return i;
			return 3;
		},
		choose: function (s, i) {
			if (i < 3) {
				s.mask ^= 1 << i;
				return {
					title: names[i] + (s.mask & (1 << i) ? ' plate engaged' : ' plate lifted'),
					detail: 'On the paper: ' + mixes[s.mask],
					seconds: 1.15
				};
			}
			var ok = s.mask === s.target;
			return {
				title: ok ? 'Edition approved!' : 'Proof needs another pass',
				detail:
					'Printed ' +
					mixes[s.mask].toLowerCase() +
					'  /  Reference ' +
					mixes[s.target].toLowerCase(),
				next: ok,
				award: ok,
				seconds: ok ? 4.5 : 3
			};
		},
		paint: function (g, s, t) {
			g.drawImage(table, 0, 0);
			poster(g, 116, 103, 181, 247, s, s.mask);
			if (t.selected === 3 && t.elapsed < 1.25 && !T.calm) {
				var y = 104 + 240 * K.ease(t.elapsed / 1.25);
				D.panel(
					g,
					79,
					y,
					257,
					19,
					7,
					T.gradient(g, 0, y, 0, y + 20, ['#293b36', '#cad0b7', '#6e8274', '#354a43']),
					'#293b35'
				);
			}
			poster(g, 510, 130, 145, 185, s, s.target);
			D.label(g, 'REFERENCE', 582, 109, 16, '#415046', 'center', 148, 'monospace');
			D.label(g, mixes[s.target], 581, 344, 24, '#393e36', 'center', 170, 'Georgia, serif');
			for (var i = 0; i < 3; i++) {
				var cy = 163 + i * 56,
					visible = !!(s.mask & (1 << i));
				D.oval(g, 427, cy, 17, 17, '#4c5247');
				D.oval(g, 427, cy - 2, 13, 13, pigments[i]);
				if (visible) {
					T.line(g, 419, cy, 425, cy + 5, '#fff', 3);
					T.line(g, 424, cy + 5, 434, cy - 6, '#fff', 3);
				}
				D.label(g, names[i], 428, cy + 24, 15, '#374138', 'center', 87);
			}
		}
	});
})();
