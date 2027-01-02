/* World flags for the quiz picture round, painted with canvas shapes so no image files are needed.
   SSNFlags.list has one row per flag; SSNFlags.draw(g, id, w, h) fills the box 0,0 .. w,h. */
(function () {
	'use strict';
	var PI = Math.PI, TAU = PI * 2, W = '#FFFFFF', K = '#000000';
	/* Right half of the maple leaf from the stem up to the tip, in flag heights. A negative x marks a curve control point. */
	var LEAF = [0.019, 0.923, 0.009, 0.743, -0.011, 0.722, 0.033, 0.723, 0.211, 0.754, 0.187, 0.688, -0.184, 0.679, 0.191, 0.672,
		0.388, 0.514, 0.343, 0.493, -0.334, 0.487, 0.336, 0.476, 0.375, 0.357, 0.262, 0.381, -0.252, 0.383, 0.247, 0.373,
		0.225, 0.322, 0.137, 0.416, -0.116, 0.428, 0.114, 0.405, 0.156, 0.185, 0.088, 0.225, -0.076, 0.23, 0.069, 0.219, 0, 0.083];
	/* Brazil's sky: x, y and size group of each star, measured from the centre with the flag 2940 tall. */
	var SKY = [-600, -132, 1, -535, 177, 1, -625, 243, 2, -463, 132, 4, -382, 250, 2, -404, 323, 3, 228, -228, 1, 515, 258, 1, 617, 265, 3,
		545, 323, 2, 368, 477, 2, 367, 551, 3, 441, 419, 3, 500, 382, 2, 365, 405, 3, -280, 30, 2, 200, -37, 3, 0, 330, 1,
		85, 184, 2, 0, 118, 2, -74, 184, 3, -37, 235, 4, 220, 495, 2, 283, 430, 3, 162, 412, 3, -295, 390, 1, 0, 575, 5];
	var SKY_SIZE = [0, 31.5, 26.25, 21, 15, 10.5];

	function cols(s) {
		var a = s.split(' '), i;
		for (i = 0; i < a.length; i++) a[i] = a[i] === 'w' ? W : a[i] === 'k' ? K : '#' + a[i];
		return a;
	}
	function alt(a, b, n) {
		var s = [], i;
		for (i = 0; i < n; i++) s.push(i % 2 ? b : a);
		return s.join(' ');
	}
	function rect(g, c, x, y, w, h) {
		g.fillStyle = c;
		g.fillRect(x, y, w, h);
	}
	function trace(g, p, shut) {
		var i;
		g.beginPath();
		g.moveTo(p[0], p[1]);
		for (i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
		if (shut) g.closePath();
	}
	function poly(g, c, p) {
		trace(g, p, 1);
		g.fillStyle = c;
		g.fill();
	}
	function line(g, c, t, p, shut) {
		trace(g, p, shut);
		g.strokeStyle = c;
		g.lineWidth = t;
		g.stroke();
	}
	function disc(g, c, x, y, r) {
		g.beginPath();
		g.arc(x, y, r, 0, TAU);
		g.fillStyle = c;
		g.fill();
	}
	/* Star with n points (5 by default), first point straight up, turned clockwise by rot. k is inner radius / outer radius. */
	function star(g, c, x, y, r, n, rot, k) {
		var p = [], i, a, q;
		n = n || 5;
		for (i = 0; i < n * 2; i++) {
			a = (rot || 0) + i * PI / n - PI / 2;
			q = i % 2 ? r * (k || 0.382) : r;
			p.push(x + Math.cos(a) * q, y + Math.sin(a) * q);
		}
		poly(g, c, p);
	}
	/* Crescent: a disc of radius r at x,y with a disc of radius r2 cut out, the cut-out centre moved d along the direction rot. */
	function moon(g, c, x, y, r, d, r2, rot) {
		var a = (d * d + r * r - r2 * r2) / (2 * d), t1 = Math.acos(a / r), t2 = Math.acos((a - d) / r2);
		g.save();
		g.translate(x, y);
		g.rotate(rot || 0);
		g.beginPath();
		g.arc(0, 0, r, t1, TAU - t1);
		g.arc(d, 0, r2, TAU - t2, t2, true);
		g.closePath();
		g.fillStyle = c;
		g.fill();
		g.restore();
	}
	/* Stripes. Each one is painted through to the far edge so no gap can show between neighbours. */
	function bands(g, w, h, c, wt, upright) {
		var i, t = 0, s = 0;
		for (i = 0; i < c.length; i++) t += wt ? wt[i] : 1;
		for (i = 0; i < c.length; i++) {
			g.fillStyle = c[i];
			if (upright) g.fillRect(s / t * w, 0, w, h); else g.fillRect(0, s / t * h, w, h);
			s += wt ? wt[i] : 1;
		}
	}
	function B(s, wt, fn, upright) {
		var c = cols(s);
		return function (g, w, h) {
			bands(g, w, h, c, wt, upright);
			if (fn) fn(g, w, h);
		};
	}
	function H(s, wt, fn) { return B(s, wt, fn, 0); }
	function V(s, wt, fn) { return B(s, wt, fn, 1); }
	function cross(g, c, w, h, x, t) {
		rect(g, c, x - t / 2, 0, t, h);
		rect(g, c, 0, (h - t) / 2, w, t);
	}
	/* Nordic cross on a flag n units tall, upright bar centred x units from the hoist. */
	function N(n, x, bg, c, t, c2, t2) {
		return function (g, w, h) {
			var u = h / n;
			rect(g, bg, 0, 0, w, h);
			cross(g, c, w, h, x * u, t * u);
			if (c2) cross(g, c2, w, h, x * u, t2 * u);
		};
	}
	function tri(g, c, x, h) { poly(g, c, [0, 0, x, h / 2, 0, h]); }
	function saltire(g, c, t, w, h) {
		line(g, c, t, [0, 0, w, h]);
		line(g, c, t, [w, 0, 0, h]);
	}
	/* White hoist with n saw teeth: straight part a of the width, tooth tips at b of the width. */
	function teeth(g, w, h, n, a, b) {
		var p = [0, 0, a * w, 0], i;
		for (i = 0; i < n; i++) p.push(b * w, (i + 0.5) * h / n, a * w, (i + 1) * h / n);
		p.push(0, h);
		poly(g, W, p);
	}
	function jack(g, w, h) {
		var l = Math.sqrt(w * w + h * h) / 2, t = h / 15, red = '#C8102E', x = w / 2, y = h / 2, i, dx, dy;
		g.save();
		g.beginPath();
		g.rect(0, 0, w, h);
		g.clip();
		rect(g, '#012169', 0, 0, w, h);
		saltire(g, W, h / 5, w, h);
		for (i = 0; i < 4; i++) {
			dx = (i % 2 ? x : -x) / l;
			dy = (i < 2 ? -y : y) / l;
			poly(g, red, [x, y, x + dx * l * 1.2, y + dy * l * 1.2, x + dx * l * 1.2 + dy * t, y + dy * l * 1.2 - dx * t, x + dy * t, y - dx * t]);
		}
		cross(g, W, w, h, x, h / 3);
		cross(g, red, w, h, x, h / 5);
		g.restore();
	}
	function leaf(g, c, x, s) {
		var k, i, m, q;
		g.beginPath();
		for (k = 0; k < 2; k++) {
			m = k ? -s : s;
			q = 0;
			for (i = k ? LEAF.length - 2 : 0; i >= 0 && i < LEAF.length; i += k ? -2 : 2) {
				if (LEAF[i] < 0) q = [x - LEAF[i] * m, LEAF[i + 1] * s];
				else if (q) {
					g.quadraticCurveTo(q[0], q[1], x + LEAF[i] * m, LEAF[i + 1] * s);
					q = 0;
				} else g.lineTo(x + LEAF[i] * m, LEAF[i + 1] * s);
			}
		}
		g.closePath();
		g.fillStyle = c;
		g.fill();
	}
	/* Sun with 32 rays, every other one wavy. r is the disc, R the ray tips. */
	function sun(g, x, y, r, R) {
		var b = r * 0.2, i, j, t;
		g.save();
		g.translate(x, y);
		g.fillStyle = '#F6B40E';
		g.strokeStyle = '#85340A';
		g.lineWidth = r * 0.06;
		g.lineJoin = 'round';
		for (i = 0; i < 32; i++) {
			g.rotate(PI / 16);
			g.beginPath();
			for (j = -8; j <= 8; j++) {
				t = 1 - Math.abs(j) / 8;
				g.lineTo(r * 0.9 + (R - r * 0.9) * t, (i % 2 ? Math.sin(t * TAU) * b * 0.8 : 0) + (j < 0 ? -b : b) * (1 - t));
			}
			g.closePath();
			g.fill();
			g.stroke();
		}
		g.beginPath();
		g.arc(0, 0, r, 0, TAU);
		g.fill();
		g.stroke();
		g.restore();
	}
	/* Cross with flared arms, s from the centre to the end of an arm. */
	function flared(g, c, x, y, s) {
		var i;
		g.save();
		g.translate(x, y);
		g.fillStyle = c;
		for (i = 0; i < 4; i++) {
			g.rotate(PI / 2);
			g.beginPath();
			g.moveTo(-s * 0.1, s * 0.1);
			g.quadraticCurveTo(-s * 0.1, -s * 0.6, -s * 0.38, -s);
			g.lineTo(s * 0.38, -s);
			g.quadraticCurveTo(s * 0.1, -s * 0.6, s * 0.1, s * 0.1);
			g.fill();
		}
		g.restore();
	}

	/* id, name, level, ratio, other accepted names, painter */
	var rows = [
		['us', 'United States', 1, 1.9, 'usa|us|america|united states of america', function (g, w, h) {
			var cw = w * 0.4, ch = h * 7 / 13, i, j;
			bands(g, w, h, cols(alt('B22234', 'w', 13)));
			rect(g, '#3C3B6E', 0, 0, cw, ch);
			for (i = 1; i < 10; i++) for (j = 1; j < 12; j++) if ((i + j) % 2 === 0) star(g, W, cw * j / 12, ch * i / 10, h * 0.0308);
		}],
		['gb', 'United Kingdom', 1, 2, 'uk|great britain|britain|union jack', jack],
		['ca', 'Canada', 1, 2, '', V('D52B1E w D52B1E', [1, 2, 1], function (g, w, h) { leaf(g, '#D52B1E', w / 2, h); })],
		['fr', 'France', 1, 1.5, '', V('0055A4 w EF4135')],
		['de', 'Germany', 1, 1.5, 'deutschland', H('k DD0000 FFCE00')],
		['it', 'Italy', 1, 1.5, 'italia', V('009246 w CE2B37')],
		['jp', 'Japan', 1, 1.5, 'nippon', H('w', 0, function (g, w, h) { disc(g, '#BC002D', w / 2, h / 2, h * 0.3); })],
		['cn', 'China', 1, 1.5, 'prc', H('DE2910', 0, function (g, w, h) {
			var u = h / 20, p = [10, 2, 12, 4, 12, 7, 10, 9], i;
			star(g, '#FFDE00', 5 * u, 5 * u, 3 * u);
			for (i = 0; i < 8; i += 2) star(g, '#FFDE00', p[i] * u, p[i + 1] * u, u, 5, Math.atan2(5 - p[i + 1], 5 - p[i]) + PI / 2);
		})],
		['br', 'Brazil', 1, 10 / 7, 'brasil', H('009C3B', 0, function (g, w, h) {
			var i;
			g.translate(w / 2, h / 2);
			g.scale(h / 2940, h / 2940);
			poly(g, '#FFDF00', [-1743, 0, 0, -1113, 1743, 0, 0, 1113]);
			disc(g, '#002776', 0, 0, 735);
			g.save();
			g.beginPath();
			g.arc(0, 0, 735, 0, TAU);
			g.clip();
			g.beginPath();
			g.arc(-420, 1470, 1732.5, 0, TAU);
			g.strokeStyle = W;
			g.lineWidth = 105;
			g.stroke();
			g.restore();
			for (i = 0; i < SKY.length; i += 3) star(g, W, SKY[i], SKY[i + 1], SKY_SIZE[SKY[i + 2]]);
		})],
		['in', 'India', 1, 1.5, 'bharat', H('FF9933 w 138808', 0, function (g, w, h) {
			var r = h * 0.154, c = '#000080', i;
			g.translate(w / 2, h / 2);
			disc(g, c, 0, 0, r);
			disc(g, W, 0, 0, r * 0.865);
			disc(g, c, 0, 0, r * 0.173);
			for (i = 0; i < 24; i++) {
				g.rotate(PI / 12);
				poly(g, c, [0, 0, r * 0.03, -r * 0.35, 0, -r * 0.87, -r * 0.03, -r * 0.35]);
				disc(g, c, r * 0.113, -r * 0.858, r * 0.038);
			}
		})],
		['au', 'Australia', 1, 2, 'aus', H('012169', 0, function (g, w, h) {
			var x = w * 0.75, p = [w / 4, 0.75, 0.15, 7, x, 5 / 6, 1 / 14, 7, x - h / 4, 7 / 16, 1 / 14, 7, x, 1 / 6, 1 / 14, 7,
				x + h * 2 / 9, 89 / 240, 1 / 14, 7, x + h / 10, 13 / 24, 1 / 24, 5], i;
			jack(g, w / 2, h / 2);
			for (i = 0; i < p.length; i += 4) star(g, W, p[i], p[i + 1] * h, p[i + 2] * h, p[i + 3], 0, 4 / 9);
		})],
		['ru', 'Russia', 1, 1.5, 'russian federation', H('w 0039A6 D52B1E')],
		['kr', 'South Korea', 1, 1.5, 'korea|republic of korea', H('w', 0, function (g, w, h) {
			var a = -Math.atan(1.5), broken = [0, 7, 2, 5], i, j;
			g.translate(w / 2, h / 2);
			g.scale(h / 48, h / 48);
			for (i = 0; i < 4; i++) {
				g.save();
				g.rotate((i > 1 ? -PI - a : a) + (i % 2) * PI);
				g.fillStyle = K;
				for (j = 0; j < 3; j++) {
					if (broken[i] >> j & 1) {
						g.fillRect(-6, j * 3 - 26, 5.5, 2);
						g.fillRect(0.5, j * 3 - 26, 5.5, 2);
					} else g.fillRect(-6, j * 3 - 26, 12, 2);
				}
				g.restore();
			}
			g.rotate(a);
			disc(g, '#CD2E3A', 0, 0, 12);
			g.beginPath();
			g.arc(0, 0, 12, PI / 2, PI * 1.5);
			g.fillStyle = '#0047A0';
			g.fill();
			disc(g, '#0047A0', 0, 6, 6);
			disc(g, '#CD2E3A', 0, -6, 6);
		})],
		['ch', 'Switzerland', 1, 1, 'swiss', H('DA291C', 0, function (g, w, h) {
			var u = h / 32;
			rect(g, W, 13 * u, 6 * u, 6 * u, 20 * u);
			rect(g, W, 6 * u, 13 * u, 20 * u, 6 * u);
		})],
		['gr', 'Greece', 1, 1.5, '', H(alt('0D5EAF', 'w', 9), 0, function (g, w, h) {
			var u = h / 9;
			rect(g, '#0D5EAF', 0, 0, 5 * u, 5 * u);
			rect(g, W, 2 * u, 0, u, 5 * u);
			rect(g, W, 0, 2 * u, 5 * u, u);
		})],
		['tr', 'Turkey', 1, 1.5, 'turkiye', H('E30A17', 0, function (g, w, h) {
			moon(g, W, h * 0.53125, h / 2, h / 4, h / 16, h / 5);
			star(g, W, h * 0.85417, h / 2, h / 8, 5, -PI / 2);
		})],
		['ar', 'Argentina', 1, 1.6, '', H('74ACDF w 74ACDF', 0, function (g, w, h) { sun(g, w / 2, h / 2, h * 0.0556, h * 0.139); })],
		['ua', 'Ukraine', 1, 1.5, '', H('0057B7 FFD700')],
		['il', 'Israel', 1, 1.375, '', H('w', 0, function (g, w, h) {
			var r = h * 0.18213, a = r * 0.86603, b = '#0038B8', x = w / 2, y = h / 2;
			rect(g, b, 0, h * 0.09375, w, h * 0.15625);
			rect(g, b, 0, h * 0.75, w, h * 0.15625);
			line(g, b, h * 0.034375, [x, y - r, x + a, y + r / 2, x - a, y + r / 2], 1);
			line(g, b, h * 0.034375, [x, y + r, x + a, y - r / 2, x - a, y - r / 2], 1);
		})],
		['eu', 'European Union', 1, 1.5, 'eu|europe', H('003399', 0, function (g, w, h) {
			var i;
			for (i = 0; i < 12; i++) star(g, '#FFCC00', w / 2 + Math.sin(i * PI / 6) * h / 3, h / 2 - Math.cos(i * PI / 6) * h / 3, h / 18);
		})],
		['se', 'Sweden', 1, 1.6, '', N(10, 6, '#006AA7', '#FECC02', 2)],
		['nl', 'Netherlands', 1, 1.5, 'holland|the netherlands', H('AE1C28 w 21468B')],
		['ie', 'Ireland', 1, 1.5, 'eire|republic of ireland', V('169B62 w FF883E')],
		['jm', 'Jamaica', 1, 2, '', H('009B3A', 0, function (g, w, h) {
			poly(g, K, [0, 0, w / 2, h / 2, 0, h]);
			poly(g, K, [w, 0, w / 2, h / 2, w, h]);
			saltire(g, '#FED100', h / 6, w, h);
		})],

		['nz', 'New Zealand', 2, 2, 'nz|aotearoa', H('012169', 0, function (g, w, h) {
			var u = h / 60, p = [90, 12, 3, 90, 48, 3.5, 101.88, 22.33, 2.5, 76.14, 25.95, 3], i;
			jack(g, w / 2, h / 2);
			for (i = 0; i < 12; i += 3) {
				star(g, W, p[i] * u, p[i + 1] * u, (p[i + 2] + 1.6) * u);
				star(g, '#C8102E', p[i] * u, p[i + 1] * u, p[i + 2] * u);
			}
		})],
		['za', 'South Africa', 2, 1.5, 'rsa', H('E03C31 001489', 0, function (g, w, h) {
			var up = [0, 0, 45, 30, 99, 30], down = [0, 60, 45, 30, 99, 30], hoist = [0, 0, 45, 30, 0, 60];
			g.scale(h / 60, h / 60);
			line(g, W, 20, up);
			line(g, W, 20, down);
			g.save();
			trace(g, hoist, 1);
			g.clip();
			rect(g, K, 0, 0, 45, 60);
			line(g, '#FFB81C', 20, hoist);
			g.restore();
			line(g, '#007749', 12, up);
			line(g, '#007749', 12, down);
		})],
		['dk', 'Denmark', 2, 37 / 28, '', N(28, 14, '#C8102E', W, 4)],
		['no', 'Norway', 2, 1.375, '', N(16, 8, '#BA0C2F', W, 4, '#00205B', 2)],
		['fi', 'Finland', 2, 18 / 11, '', N(11, 6.5, W, '#003580', 3)],
		['is', 'Iceland', 2, 25 / 18, '', N(18, 9, '#02529C', W, 4, '#DC1E35', 2)],
		['be', 'Belgium', 2, 1.5, '', V('k FDDA24 EF3340')],
		['at', 'Austria', 2, 1.5, '', H('C8102E w C8102E')],
		['pl', 'Poland', 2, 1.5, '', H('w DC143C')],
		['hu', 'Hungary', 2, 1.5, '', H('CE2939 w 477050')],
		['cz', 'Czechia', 2, 1.5, 'czech republic|czech', H('w D7141A', 0, function (g, w, h) { tri(g, '#11457E', w / 2, h); })],
		['ro', 'Romania', 2, 1.5, 'chad', V('002B7F FCD116 CE1126')],
		['bg', 'Bulgaria', 2, 1.5, '', H('w 00966E D62612')],
		['eng', 'England', 2, 5 / 3, '', H('w', 0, function (g, w, h) { cross(g, '#CE1124', w, h, w / 2, h / 5); })],
		['sct', 'Scotland', 2, 5 / 3, '', H('005EB8', 0, function (g, w, h) { saltire(g, W, h / 5, w, h); })],
		['vn', 'Vietnam', 2, 1.5, 'viet nam', H('DA251D', 0, function (g, w, h) { star(g, '#FFFF00', w / 2, h / 2, h * 0.3); })],
		['th', 'Thailand', 2, 1.5, '', H('A51931 w 2D2A4A w A51931', [1, 1, 2, 1, 1])],
		['ph', 'Philippines', 2, 2, 'the philippines|phillipines|philipines', H('0038A8 CE1126', 0, function (g, w, h) {
			var c = '#FCD116', i, j, a;
			g.scale(h / 90, h / 90);
			poly(g, W, [0, 0, 77.94, 45, 0, 90]);
			for (i = 0; i < 3; i++) {
				a = i * TAU / 3;
				star(g, c, 25.98 + Math.cos(a) * 37.96, 45 + Math.sin(a) * 37.96, 5, 5, a + PI / 2);
			}
			g.translate(28, 45);
			for (i = 0; i < 8; i++) {
				for (j = -1; j < 2; j++) {
					g.save();
					g.rotate(j * 0.131);
					poly(g, c, [0, -1.2, j ? 17.15 : 19, 0, 0, 1.2]);
					g.restore();
				}
				g.rotate(PI / 4);
			}
			disc(g, c, 0, 0, 9);
		})],
		['id', 'Indonesia', 2, 1.5, 'monaco', H('E70011 w')],
		['sg', 'Singapore', 2, 1.5, '', H('ED2939 w', 0, function (g, w, h) {
			var i, a;
			moon(g, W, h * 0.3163, h / 4, h * 0.1982, h * 0.0789, h * 0.1784);
			for (i = 0; i < 5; i++) {
				a = i * TAU / 5;
				star(g, W, h * 0.4244 + Math.sin(a) * h * 0.1059, h * 0.251 - Math.cos(a) * h * 0.1059, h * 0.0435);
			}
		})],
		['my', 'Malaysia', 2, 2, '', H(alt('CC0001', 'w', 14), 0, function (g, w, h) {
			var u = h / 1400;
			rect(g, '#010066', 0, 0, w / 2, h * 4 / 7);
			moon(g, '#FFCC00', 576 * u, 400 * u, 300 * u, 68.5 * u, 270 * u);
			star(g, '#FFCC00', 875 * u, 400 * u, 250 * u, 14, 0, 0.45);
		})],
		['pk', 'Pakistan', 2, 1.5, '', H('01411C', 0, function (g, w, h) {
			rect(g, W, 0, 0, w / 4, h);
			moon(g, W, h * 0.9375, h / 2, h * 0.3, h * 0.1026, h * 0.275, -0.7266);
			star(g, W, h * 1.088, h * 0.3663, h / 10, 5, 0.8442);
		})],
		['bd', 'Bangladesh', 2, 5 / 3, '', H('006A4E', 0, function (g, w, h) { disc(g, '#F42A41', w * 0.45, h / 2, h / 3); })],
		['kp', 'North Korea', 2, 2, 'dprk', H('024FA2 w ED1C27 w 024FA2', [6, 1, 22, 1, 6], function (g, w, h) {
			disc(g, W, w / 3, h / 2, h * 2 / 9);
			star(g, '#ED1C27', w / 3, h / 2, h * 0.2153);
		})],
		['ng', 'Nigeria', 2, 1.5, '', V('008751 w 008751')],
		['gh', 'Ghana', 2, 1.5, '', H('CE1126 FCD116 006B3F', 0, function (g, w, h) { star(g, K, w / 2, h * 0.5176, h * 0.1843); })],
		['cu', 'Cuba', 2, 2, '', H(alt('002A8F', 'w', 5), 0, function (g, w, h) {
			tri(g, '#CF142B', h * 0.866, h);
			star(g, W, h * 0.2887, h / 2, h / 6);
		})],
		['pr', 'Puerto Rico', 2, 1.5, '', H(alt('ED0000', 'w', 5), 0, function (g, w, h) {
			tri(g, '#0050F0', h * 0.866, h);
			star(g, W, h * 0.2887, h / 2, h * 0.19);
		})],
		['cl', 'Chile', 2, 1.5, '', H('w D52B1E', 0, function (g, w, h) {
			rect(g, '#0039A6', 0, 0, h / 2, h / 2);
			star(g, W, h / 4, h / 4, h / 8);
		})],
		['co', 'Colombia', 2, 1.5, 'columbia', H('FCD116 003893 CE1126', [2, 1, 1])],
		['pe', 'Peru', 2, 1.5, '', V('D91023 w D91023')],
		['pa', 'Panama', 2, 1.5, '', H('w', 0, function (g, w, h) {
			rect(g, '#DA121A', w / 2, 0, w, h / 2);
			rect(g, '#072357', 0, h / 2, w / 2, h);
			star(g, '#072357', w / 4, h / 4, h / 8);
			star(g, '#DA121A', w * 0.75, h * 0.75, h / 8);
		})],
		['ma', 'Morocco', 2, 1.5, '', H('C1272D', 0, function (g, w, h) {
			var p = [], i, a;
			for (i = 0; i < 5; i++) {
				a = i * 0.8 * PI - PI / 2;
				p.push(w / 2 + Math.cos(a) * h * 0.2, h * 0.5191 + Math.sin(a) * h * 0.2);
			}
			line(g, '#006233', h * 0.0244, p, 1);
		})],
		['dz', 'Algeria', 2, 1.5, '', V('006233 w', 0, function (g, w, h) {
			moon(g, '#D21034', w / 2, h / 2, h / 4, h * 0.0603, h / 5);
			star(g, '#D21034', w / 2 + h * 0.1012, h / 2, h / 8, 5, PI / 2);
		})],
		['tn', 'Tunisia', 2, 1.5, '', H('E70013', 0, function (g, w, h) {
			disc(g, W, w / 2, h / 2, h / 4);
			moon(g, '#E70013', w / 2, h / 2, h * 0.1875, h / 20, h * 0.15);
			star(g, '#E70013', w / 2 + h / 20, h / 2, h * 0.1125, 5, -PI / 2);
		})],
		['ae', 'United Arab Emirates', 2, 2, 'uae|emirates', H('00732F w k', 0, function (g, w, h) { rect(g, '#FF0000', 0, 0, w / 4, h); })],
		['qa', 'Qatar', 2, 28 / 11, '', H('8A1538', 0, function (g, w, h) { teeth(g, w, h, 9, 0.26, 0.35); })],

		['ee', 'Estonia', 3, 1.5, '', H('0072CE k w')],
		['lv', 'Latvia', 3, 1.5, '', H('9E3039 w 9E3039', [2, 1, 2])],
		['lt', 'Lithuania', 3, 1.5, '', H('FDB913 006A44 C1272D')],
		['am', 'Armenia', 3, 1.5, '', H('D90012 0033A0 F2A800')],
		['ge', 'Georgia', 3, 1.5, '', H('w', 0, function (g, w, h) {
			var i;
			cross(g, '#FF0000', w, h, w / 2, h / 5);
			for (i = 0; i < 4; i++) flared(g, '#FF0000', w * (i % 2 ? 0.7833 : 0.2167), h * (i < 2 ? 0.2 : 0.8), h / 10);
		})],
		['az', 'Azerbaijan', 3, 2, '', H('00B5E2 EF3340 509E2F', 0, function (g, w, h) {
			moon(g, W, w / 2 - h / 30, h / 2, h * 0.15, h / 30, h / 8);
			star(g, W, w / 2 + h * 2 / 15, h / 2, h / 12, 8, 0, 0.5);
		})],
		['mk', 'North Macedonia', 3, 2, 'macedonia', H('D20000', 0, function (g, w, h) {
			var c = '#FFE600', i, j;
			g.translate(w / 2, h / 2);
			g.scale(h / 140, h / 140);
			for (i = -1; i < 2; i += 2) {
				poly(g, c, [0, 0, 140 * i, -14, 140 * i, 14]);
				poly(g, c, [0, 0, -14, 70 * i, 14, 70 * i]);
				for (j = -1; j < 2; j += 2) poly(g, c, [0, 0, 140 * i, 70 * j, 98 * i, 70 * j]);
			}
			disc(g, '#D20000', 0, 0, 25);
			disc(g, c, 0, 0, 20);
		})],
		['ba', 'Bosnia and Herzegovina', 3, 2, 'bosnia|bosnia herzegovina|bosnia & herzegovina', H('002395', 0, function (g, w, h) {
			var u = h / 8, i;
			poly(g, '#FECB00', [4.24 * u, 0, 12.24 * u, 0, 12.24 * u, h]);
			for (i = 0; i < 9; i++) star(g, W, (2.8 + i) * u, (i - 0.09) * u, 0.76 * u);
		})],
		['gl', 'Greenland', 3, 1.5, '', H('w C8102E', 0, function (g, w, h) {
			g.beginPath();
			g.arc(w * 7 / 18, h / 2, h / 3, PI, TAU);
			g.fillStyle = '#C8102E';
			g.fill();
			g.beginPath();
			g.arc(w * 7 / 18, h / 2, h / 3, 0, PI);
			g.fillStyle = W;
			g.fill();
		})],
		['ye', 'Yemen', 3, 1.5, '', H('CE1126 w k')],
		['jo', 'Jordan', 3, 2, '', H('k w 007A3D', 0, function (g, w, h) {
			tri(g, '#CE1126', w / 2, h);
			star(g, W, h * 0.309, h / 2, h / 14, 7, 0, 0.45);
		})],
		['kw', 'Kuwait', 3, 2, '', H('007A3D w CE1126', 0, function (g, w, h) { poly(g, K, [0, 0, w / 4, h / 3, w / 4, h * 2 / 3, 0, h]); })],
		['bh', 'Bahrain', 3, 5 / 3, '', H('DA291C', 0, function (g, w, h) { teeth(g, w, h, 5, 0.25, 0.4); })],
		['la', 'Laos', 3, 1.5, 'lao', H('CE1126 002868 CE1126', [1, 2, 1], function (g, w, h) { disc(g, W, w / 2, h / 2, h / 5); })],
		['mm', 'Myanmar', 3, 1.5, 'burma', H('FECB00 34B233 EA2839', 0, function (g, w, h) { star(g, W, w / 2, h * 0.5352, h * 0.3685); })],
		['mv', 'Maldives', 3, 1.5, 'maldive islands', H('D21034', 0, function (g, w, h) {
			rect(g, '#007E3A', h / 4, h / 4, w - h / 2, h / 2);
			moon(g, W, h * 0.7292, h / 2, h / 6, h / 16, h / 6);
		})],
		['pw', 'Palau', 3, 1.6, '', H('4AADD6', 0, function (g, w, h) { disc(g, '#FFDE00', w * 7 / 16, h / 2, h * 0.3); })],
		['fm', 'Micronesia', 3, 1.9, 'federated states of micronesia|fsm', H('75B2DD', 0, function (g, w, h) {
			var i;
			for (i = 0; i < 4; i++) star(g, W, w / 2 + Math.sin(i * PI / 2) * h * 0.3, h / 2 - Math.cos(i * PI / 2) * h * 0.3, h * 0.105, 5, i * PI / 2);
		})],
		['to', 'Tonga', 3, 2, '', H('C10000', 0, function (g, w, h) {
			var u = h / 48;
			rect(g, W, 0, 0, 40 * u, 24 * u);
			rect(g, '#C10000', 17 * u, 3 * u, 6 * u, 18 * u);
			rect(g, '#C10000', 11 * u, 9 * u, 18 * u, 6 * u);
		})],
		['ly', 'Libya', 3, 2, '', H('E70013 k 239E46', [1, 2, 1], function (g, w, h) {
			moon(g, W, w / 2, h / 2, h / 8, h * 0.02528, h * 0.1086);
			star(g, W, w / 2 + h * 0.1269, h / 2, h * 0.0661, 5, -PI / 2);
		})],
		['sd', 'Sudan', 3, 2, '', H('D21034 w k', 0, function (g, w, h) { tri(g, '#007229', w / 3, h); })],
		['so', 'Somalia', 3, 1.5, '', H('4189DD', 0, function (g, w, h) { star(g, W, w / 2, h / 2, h * 0.24); })],
		['tz', 'Tanzania', 3, 1.5, '', H('1EB53A', 0, function (g, w, h) {
			poly(g, '#00A3DD', [w, 0, w, h, 0, h]);
			line(g, '#FCD116', h * 19 / 48, [0, h, w, 0]);
			line(g, K, h * 13 / 48, [0, h, w, 0]);
		})],
		['mg', 'Madagascar', 3, 1.5, '', H('FC3D32 007E3A', 0, function (g, w, h) { rect(g, W, 0, 0, w / 3, h); })],
		['mu', 'Mauritius', 3, 1.5, '', H('EA2839 1A206D FFD500 00A551')],
		['sc', 'Seychelles', 3, 2, '', H('003F87', 0, function (g, w, h) {
			poly(g, '#FCD856', [0, h, w / 3, 0, w, 0, w, h]);
			poly(g, '#D62828', [0, h, w * 2 / 3, 0, w, 0, w, h]);
			poly(g, W, [0, h, w, h / 3, w, h]);
			poly(g, '#007A3D', [0, h, w, h * 2 / 3, w, h]);
		})],
		['bw', 'Botswana', 3, 1.5, '', H('6DA9D2 w k w 6DA9D2', [9, 1, 4, 1, 9])],
		['cg', 'Congo', 3, 1.5, 'republic of the congo|congo republic|congo brazzaville|congo-brazzaville', H('FBDE4A', 0, function (g, w, h) {
			poly(g, '#009543', [0, 0, w * 2 / 3, 0, 0, h]);
			poly(g, '#DC241F', [w, 0, w, h, w / 3, h]);
		})],
		['ga', 'Gabon', 3, 1.5, '', H('009E60 FCD116 3A75C4')],
		['cm', 'Cameroon', 3, 1.5, '', V('007A5E CE1126 FCD116', 0, function (g, w, h) { star(g, '#FCD116', w / 2, h / 2, h * 0.148); })],
		['ne', 'Niger', 3, 1.5, '', H('E05206 w 0DB02B', 0, function (g, w, h) { disc(g, '#E05206', w / 2, h / 2, h * 0.1417); })],
		['bj', 'Benin', 3, 1.5, '', H('FCD116 E8112D', 0, function (g, w, h) { rect(g, '#008751', 0, 0, w * 0.4, h); })],
		['tg', 'Togo', 3, 1.618, '', H(alt('006A4E', 'FFCE00', 5), 0, function (g, w, h) {
			rect(g, '#D21034', 0, 0, h * 0.6, h * 0.6);
			star(g, W, h * 0.3, h * 0.3, h * 0.185);
		})],
		['bf', 'Burkina Faso', 3, 1.5, 'burkina', H('EF2B2D 009E49', 0, function (g, w, h) { star(g, '#FCD116', w / 2, h / 2, h / 6); })],
		['ci', 'Ivory Coast', 3, 1.5, 'cote d\'ivoire|cote divoire', V('F77F00 w 009E60')],
		['lr', 'Liberia', 3, 1.9, '', H(alt('BF0A30', 'w', 11), 0, function (g, w, h) {
			var s = h * 5 / 11;
			rect(g, '#002868', 0, 0, s, s);
			star(g, W, s / 2, s / 2, h * 0.136);
		})],
		['sl', 'Sierra Leone', 3, 1.5, '', H('1EB53A w 0072C6')],
		['gn', 'Guinea', 3, 1.5, '', V('CE1126 FCD116 009460')],
		['gw', 'Guinea-Bissau', 3, 2, 'guinea bissau', H('FCD116 009E49', 0, function (g, w, h) {
			rect(g, '#CE1126', 0, 0, w / 3, h);
			star(g, K, w / 6, h / 2, h / 6);
		})],
		['sn', 'Senegal', 3, 1.5, '', V('00853F FDEF42 E31B23', 0, function (g, w, h) { star(g, '#00853F', w / 2, h / 2, h / 6); })],
		['gm', 'Gambia', 3, 1.5, 'the gambia', H('CE1126 w 0C1C8C w 3A7728', [6, 1, 4, 1, 6])],
		['ml', 'Mali', 3, 1.5, '', V('14B53A FCD116 CE1126')],
		['cr', 'Costa Rica', 3, 1.5, '', H('002B7F w CE1126 w 002B7F', [1, 1, 2, 1, 1])],
		['bs', 'Bahamas', 3, 2, 'the bahamas', H('00778B FFC72C 00778B', 0, function (g, w, h) { tri(g, K, h * 0.866, h); })],
		['tt', 'Trinidad and Tobago', 3, 5 / 3, 'trinidad|trinidad & tobago|trinidad tobago', H('DA1A35', 0, function (g, w, h) {
			poly(g, W, [0, 0, w * 0.3058, 0, w, h, w * 0.6942, h]);
			poly(g, K, [w * 0.051, 0, w * 0.2548, 0, w * 0.949, h, w * 0.7452, h]);
		})],
		['sr', 'Suriname', 3, 1.5, 'surinam', H('377E3F w B40A2D w 377E3F', [2, 1, 4, 1, 2], function (g, w, h) { star(g, '#ECC81D', w / 2, h / 2, h / 5); })]
	];

	var list = [], art = {}, n;
	for (n = 0; n < rows.length; n++) {
		list.push({ id: rows[n][0], name: rows[n][1], also: rows[n][4] ? rows[n][4].split('|') : [], level: rows[n][2], ratio: rows[n][3] });
		art[rows[n][0]] = rows[n][5];
	}

	window.SSNFlags = {
		list: list,
		draw: function (g, id, w, h) {
			if (!Object.prototype.hasOwnProperty.call(art, id)) return false;
			g.save();
			g.beginPath();
			g.rect(0, 0, w, h);
			g.clip();
			g.shadowColor = 'rgba(0,0,0,0)';
			g.lineJoin = 'miter';
			g.lineCap = 'butt';
			g.miterLimit = 10;
			if (g.setLineDash) g.setLineDash([]);
			art[id](g, w, h);
			g.restore();
			return true;
		}
	};
})();
