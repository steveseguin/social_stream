/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var station = ['Pine Hill', 'Mill Brook', 'Quarry'],
		line = ['#e8bc71', '#afd9bd', '#b8cdea'];
	var paths = [
		[
			[49, 234],
			[183, 234],
			[239, 226],
			[296, 186],
			[359, 148],
			[419, 136],
			[650, 136]
		],
		[
			[49, 234],
			[183, 234],
			[257, 241],
			[330, 261],
			[388, 261],
			[449, 243],
			[492, 230],
			[650, 230]
		],
		[
			[49, 234],
			[183, 234],
			[257, 241],
			[330, 261],
			[388, 261],
			[452, 281],
			[504, 316],
			[551, 324],
			[650, 324]
		]
	];
	var lengths = paths.map(function (path) {
		var total = 0;
		return path.map(function (p, i) {
			if (i) total += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]);
			return total;
		});
	});
	function position(track, d) {
		var points = paths[track],
			lengthsHere = lengths[track],
			i = 1;
		while (i < points.length - 1 && lengthsHere[i] < d) i++;
		var p = points[i - 1],
			q = points[i],
			t = K.clamp((d - lengthsHere[i - 1]) / (lengthsHere[i] - lengthsHere[i - 1]), 0, 1);
		return {
			x: K.lerp(p[0], q[0], t),
			y: K.lerp(p[1], q[1], t),
			angle: Math.atan2(q[1] - p[1], q[0] - p[0])
		};
	}
	function rail(g, index, width, color) {
		g.beginPath();
		paths[index].forEach(function (p, i) {
			if (i) g.lineTo(p[0], p[1]);
			else g.moveTo(p[0], p[1]);
		});
		g.lineJoin = 'round';
		g.lineCap = 'round';
		g.lineWidth = width;
		g.strokeStyle = color;
		g.stroke();
	}
	var terrain = T.artwork('art/signal-valley.webp');
	var land = K.layer(720, 388, function (g) {
		[0, 1, 2].forEach(function (r) {
			rail(g, r, 19, '#928b6e');
			rail(g, r, 12, '#5a5948');
		});
		[0, 1, 2].forEach(function (r) {
			var length = lengths[r][lengths[r].length - 1];
			for (var d = 0; d < length; d += 12) {
				var p = position(r, d),
					sn = Math.sin(p.angle) * 8,
					cs = Math.cos(p.angle) * 8;
				T.line(g, p.x - sn, p.y + cs, p.x + sn, p.y - cs, '#725e48', 3);
			}
			rail(g, r, 9, '#c7c8a9');
			rail(g, r, 5, '#736c52');
		});
		[136, 230, 324].forEach(function (y, i) {
			D.panel(g, 543, y - 35, 125, 29, 3, '#263a32', '#e2d4aa');
			D.label(g, station[i], 605, y - 20, 17, '#fff3cf', 'center', 112);
			g.fillStyle = line[i];
			g.fillRect(542, y + 8, 121, 4);
		});
	});
	function destination(s) {
		return s.a ? (s.b ? 2 : 1) : 0;
	}
	function lever(g, x, y, letter, thrown) {
		D.oval(g, x, y, 14, 10, '#3b3e32');
		T.line(g, x, y, x + (thrown ? 8 : -8), y - 14, '#3c392e', 5);
		D.oval(g, x + (thrown ? 8 : -8), y - 14, 5, 5, '#f8c456');
		D.panel(g, x - 12, y + 8, 24, 23, 3, '#26382b', '#cfbd8c');
		D.label(g, letter, x, y + 20, 17, '#fff1c9', 'center', 21);
	}
	function carriage(g, p, rear) {
		g.save();
		g.translate(p.x, p.y);
		g.rotate(p.angle);
		g.scale(1.12, 1.3);
		K.shadow(g, 1, 2, 22, 12, 0.68);
		D.panel(g, -17, -7, 34, 15, 3, '#353531');
		D.panel(g, -17, -11, 34, 15, 4, rear ? '#dfb85e' : '#9f4237', '#553f34');
		D.panel(g, -13, -10, 19, 12, 3, rear ? '#d3d4b2' : '#ead1a5');
		D.panel(g, 7, -8, 6, 9, 2, '#51483c');
		if (!rear) {
			D.oval(g, 17, -3, 2.5, 3, '#fff8c4');
			K.glow(g, 19, -3, 13, '#ffeab2', 0.42, true);
		}
		g.restore();
	}
	T.play({
		title: 'Signal Box',
		count: 3,
		colors: ['#263b32', '#b2ae82', '#fff0c6', '#c9d7b8'],
		describe: function (s) {
			return (
				'Platform requested: ' +
				station[s.target] +
				'. Switch A points ' +
				(s.a ? 'to switch B' : 'to Pine Hill') +
				'. B points to ' +
				station[s.b ? 2 : 1] +
				'. Vote 1 for A, 2 for B or 3 to dispatch.'
			);
		},
		make: function (n) {
			var target = (n + 1) % 3;
			return { target: target, a: target === 0, b: target === 1 };
		},
		labels: function () {
			return ['Switch A', 'Switch B', 'Dispatch'];
		},
		counter: function (s, n) {
			return 'Service ' + String(400 + n);
		},
		demo: function (s) {
			if (destination(s) === s.target) return 2;
			if (s.target === 0 || !s.a) return 0;
			return 1;
		},
		prompt: function (s) {
			return [
				'Route the train to ' + station[s.target],
				'Vote 1 or 2 to change a switch  /  3 to dispatch'
			];
		},
		choose: function (s, i) {
			if (i !== 2) {
				if (i === 0) s.a = !s.a;
				else s.b = !s.b;
				return {
					title: 'Switch ' + (i === 0 ? 'A' : 'B') + ' changed',
					detail: 'Current route leads to ' + station[destination(s)],
					seconds: 1.2
				};
			}
			var ok = destination(s) === s.target;
			return {
				title: ok ? 'Arriving at ' + station[s.target] : 'Wrong platform',
				detail: ok
					? 'Service complete  /  Next train coming'
					: 'Train returning  /  Set the route for ' + station[s.target],
				next: ok,
				award: ok,
				seconds: 5
			};
		},
		paint: function (g, s, t) {
			if (terrain.naturalWidth) g.drawImage(terrain, 22, 72, 676, 313);
			else {
				g.fillStyle = '#8b9d68';
				g.fillRect(22, 72, 676, 313);
			}
			g.drawImage(land, 0, 0);
			var route = destination(s),
				length = lengths[route][lengths[route].length - 1];
			g.save();
			g.setLineDash([5, 10]);
			rail(g, route, 3, '#fff5af');
			g.restore();
			lever(g, 181, 260, 'A', s.a);
			lever(g, 376, 285, 'B', s.b);
			var running = t.selected === 2,
				amount = running ? K.ease(Math.min(1, t.elapsed / 3.1)) : 0;
			if (running && !t.outcome.next && t.elapsed > 3.65) amount = 1 - K.ease((t.elapsed - 3.65) / 1.2);
			var d = 72 + (length - 82) * amount;
			carriage(g, position(route, d - 41), true);
			carriage(g, position(route, d), false);
			D.panel(g, 36, 83, 219, 39, 5, '#263b32', '#d0c290');
			D.label(
				g,
				'TO  ' + station[s.target].toUpperCase(),
				48,
				102,
				18,
				'#ffdf8e',
				'left',
				197,
				'monospace'
			);
		}
	});
})();
