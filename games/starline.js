/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var maps = [
		{
			name: 'The Dipper',
			points: [
				[92, 181],
				[224, 232],
				[312, 161],
				[444, 149],
				[504, 259],
				[333, 310]
			],
			trail: [0, 1, 2, 3, 4, 1, 5, 4]
		},
		{
			name: 'The Sloop',
			points: [
				[114, 267],
				[586, 267],
				[438, 326],
				[264, 326],
				[339, 123],
				[339, 251]
			],
			trail: [0, 1, 2, 0, 3, 2, 4, 5, 3]
		},
		{
			name: 'The Kite',
			points: [
				[152, 314],
				[324, 248],
				[279, 156],
				[403, 110],
				[508, 215],
				[423, 293]
			],
			trail: [0, 1, 2, 3, 4, 5, 1, 4, 2]
		},
		{
			name: 'The Fox',
			points: [
				[105, 149],
				[213, 219],
				[313, 298],
				[427, 276],
				[521, 184],
				[568, 128]
			],
			trail: [0, 1, 2, 3, 4, 5, 3, 1, 4]
		}
	];
	// The historical trail defines the edges, not the required solution. Any complete trace wins.
	function make(n) {
		var map = maps[(n - 1) % maps.length],
			edges = [];
		for (var i = 1; i < map.trail.length; i++) edges.push([map.trail[i - 1], map.trail[i]]);
		return {
			map: map,
			edges: edges,
			current: map.trail[0],
			history: [],
			used: edges.map(function () {
				return false;
			}),
			previous: map.trail[0]
		};
	}
	function edgeTo(s, star) {
		return s.edges.findIndex(function (edge, i) {
			return (
				!s.used[i] &&
				((edge[0] === s.current && edge[1] === star) || (edge[1] === s.current && edge[0] === star))
			);
		});
	}
	function openStars(s) {
		return s.map.points
			.map(function (p, i) {
				return i;
			})
			.filter(function (i) {
				return edgeTo(s, i) >= 0;
			});
	}
	function solution(s) {
		var visited = s.used.slice();
		function search(node, count) {
			if (count === s.edges.length) return -2;
			for (var i = 0; i < s.edges.length; i++) {
				var edge = s.edges[i];
				if (visited[i] || edge.indexOf(node) < 0) continue;
				var to = edge[0] === node ? edge[1] : edge[0];
				visited[i] = true;
				var ahead = search(to, count + 1);
				visited[i] = false;
				if (ahead !== -1) return to;
			}
			return -1;
		}
		var next = search(s.current, s.history.length);
		return next < 0 ? 6 : next;
	}
	var sky = K.layer(720, 388, function (g) {
		var seed = 76573;
		function scatter() {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			return seed / 4294967296;
		}
		g.fillStyle = T.gradient(g, 38, 80, 680, 386, ['#131a33', '#263557', '#1a2f4c', '#233544']);
		g.fillRect(22, 72, 677, 316);
		for (var i = 0; i < 25; i++) {
			var x = 35 + i * 26,
				y = 301 - i * 5 + 30 * Math.sin(i * 0.5);
			K.glow(g, x, y, 60 + 40 * Math.sin(i * 0.36), '#967aaa', 0.13, true);
		}
		for (i = 0; i < 330; i++) {
			x = 24 + scatter() * 672;
			y = 75 + scatter() * 308;
			var r = 0.4 + Math.pow(scatter(), 3) * 1.4;
			D.oval(g, x, y, r, r, i % 5 ? '#c1c1cf' : '#e9ceaa');
			if (r > 1.7) {
				T.line(g, x - 3, y, x + 3, y, '#d5c8c194', 1);
				T.line(g, x, y - 3, x, y + 3, '#d5c8c194', 1);
			}
		}
		D.oval(g, 664, 166, 29, 29, '#bfd0c3');
		D.oval(g, 675, 155, 30, 29, '#25334a');
	});
	// Small optional aurora shader. The static illustrated sky is drawn on every device.
	function makeAurora() {
		if (!K.params.has('shader')) return null;
		var c = document.createElement('canvas');
		c.width = 256;
		c.height = 120;
		try {
			var gl = c.getContext('webgl', {
				alpha: true,
				antialias: false,
				preserveDrawingBuffer: true,
				premultipliedAlpha: false
			});
			if (!gl) return null;
			function compile(type, source) {
				var s = gl.createShader(type);
				gl.shaderSource(s, source);
				gl.compileShader(s);
				return s;
			}
			var vs = compile(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
			var fs = compile(
				gl.FRAGMENT_SHADER,
				'precision mediump float;uniform float time;void main(){vec2 u=gl_FragCoord.xy/vec2(256.,120.);float bend=.41+.21*sin(5.2*u.x+time*.16)+.06*sin(u.x*14.-time*.22);float h=u.y-bend;float ribbon=exp(-abs(h)*11.)*(.44+.56*pow(.5+.5*sin(u.x*75.+time+sin(u.x*23.)),2.));float a=ribbon*(.22+.26*u.y);gl_FragColor=vec4(mix(vec3(.28,.76,.64),vec3(.68,.54,.88),u.x),a);}'
			);
			var program = gl.createProgram();
			gl.attachShader(program, vs);
			gl.attachShader(program, fs);
			gl.linkProgram(program);
			gl.deleteShader(vs);
			gl.deleteShader(fs);
			if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
			gl.useProgram(program);
			var buf = gl.createBuffer();
			gl.bindBuffer(gl.ARRAY_BUFFER, buf);
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
			var p = gl.getAttribLocation(program, 'p');
			gl.enableVertexAttribArray(p);
			gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
			var time = gl.getUniformLocation(program, 'time'),
				frame = -1,
				lost = false;
			c.addEventListener('webglcontextlost', function () {
				lost = true;
			});
			return function (g, clock) {
				if (lost) return;
				var n = T.calm ? 0 : Math.floor(clock * 8);
				if (n !== frame) {
					frame = n;
					gl.uniform1f(time, n / 8);
					gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
				}
				g.drawImage(c, 22, 72, 676, 313);
			};
		} catch (_) {
			return null;
		}
	}
	var aurora = makeAurora();
	function paint(g, s, t) {
		g.drawImage(sky, 0, 0);
		if (aurora) aurora(g, t.clock);
		D.label(g, s.map.name.toUpperCase(), 42, 95, 16, '#e5cba0', 'left', 240, 'monospace');
		var points = s.map.points,
			available = openStars(s);
		s.edges.forEach(function (edge, i) {
			var a = points[edge[0]],
				b = points[edge[1]],
				done = s.used[i];
			g.save();
			if (!done) g.setLineDash([4, 5]);
			T.line(g, a[0], a[1], b[0], b[1], done ? '#f7d18a' : '#929db4', done ? 4 : 2);
			g.restore();
		});
		points.forEach(function (p, i) {
			var on = i === s.current,
				reachable = available.indexOf(i) !== -1;
			K.glow(g, p[0], p[1], on ? 37 : 21, on ? '#f6cb80' : '#8ca7d8', on ? 0.61 : 0.32, true);
			D.oval(g, p[0], p[1], on ? 19 : 16, on ? 19 : 16, on ? '#ebc579' : '#263d56');
			g.beginPath();
			g.arc(p[0], p[1], on ? 20 : 16, 0, Math.PI * 2);
			g.strokeStyle = reachable || on ? '#f3d59a' : '#8899ad';
			g.lineWidth = reachable ? 2.5 : 1.4;
			g.stroke();
			D.label(g, i + 1, p[0], p[1], 22, on ? '#303349' : '#fff0ce', 'center', 26);
		});
		if (t.outcome && s.previous !== s.current && t.elapsed < 0.8 && !T.calm) {
			var frac = K.ease(t.elapsed / 0.8),
				a = points[s.previous],
				b = points[s.current];
			K.glow(g, K.lerp(a[0], b[0], frac), K.lerp(a[1], b[1], frac), 26, '#fff4b0', 0.9, true);
		}
	}
	T.play({
		title: 'Starline',
		idleMotion: !!aurora,
		count: 7,
		colors: ['#232e46', '#827c91', '#f5dfad', '#cfcbde'],
		make: make,
		labels: function () {
			return ['', '', '', '', '', '', 'Undo'];
		},
		command: function (v) {
			return v === '!rewind' ? 7 : 0;
		},
		counter: function (s) {
			return s.history.length + ' / ' + s.edges.length + ' lines';
		},
		describe: function (s) {
			return (
				s.map.name +
				'. At star ' +
				(s.current + 1) +
				'. Available neighbors: ' +
				openStars(s)
					.map(function (i) {
						return i + 1;
					})
					.join(', ') +
				'. Type 7 or !rewind to undo.'
			);
		},
		prompt: function (s) {
			return [
				'Trace every line exactly once',
				'Vote for a neighboring star  /  7 to undo the last line'
			];
		},
		demo: solution,
		paint: paint,
		choose: function (s, i) {
			s.previous = s.current;
			if (i === 6) {
				var last = s.history.pop();
				if (last) {
					s.used[last.edge] = false;
					s.current = last.from;
				}
				return {
					title: last ? 'Last line rewound' : 'At the first star',
					detail: 'Choose a connected star',
					seconds: 1.3
				};
			}
			var e = edgeTo(s, i);
			if (e < 0)
				return {
					title: 'No unused line to star ' + (i + 1),
					detail: 'Follow a dotted line from the gold star',
					seconds: 1.4
				};
			s.history.push({ from: s.current, edge: e });
			s.used[e] = true;
			s.current = i;
			var done = s.history.length === s.edges.length,
				stuck = !openStars(s).length;
			return {
				title: done
					? s.map.name + ' is complete'
					: stuck
						? 'A dead end'
						: 'Star ' + (i + 1) + ' reached',
				detail: done
					? 'The constellation is charted'
					: stuck
						? 'Vote 7 to rewind the last line'
						: 'Follow the remaining dotted lines',
				award: done,
				next: done,
				seconds: done ? 4.5 : 1.15
			};
		}
	});
})();
