/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: First Batch at the Bakery. The blue hour before dawn, snow on the ground and still falling. A small
   corner bakery is the only warm thing in the street: its window and glass door glow, and inside the baker works
   between the racks and the oven. Outside, someone well wrapped up waits by the door with their dog, stamping their
   feet, breath clouding. Every half minute or so the baker opens the oven: the glow flares orange, the warm light
   spills further across the snow, a tray comes out, the door closes and the light falls back. The dog stands up and
   wags. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, clamp = PX.clamp, Surface = PX.Surface, BAYER = PX.BAYER;
	// the foot of the shop wall, the kerb, our side's kerb (tall shapes only)
	var GY = 214, KY = 240, NKY = 304;
	// the shopfront: its ends, the fascia, the door, the window
	var SX0 = 100, SX1 = 366, FY0 = 124, FY1 = 144, DX0 = 116, DX1 = 144, DY0 = 148, WX0 = 156, WX1 = 350, WY0 = 150, WY1 = 202;
	var MUL0 = 221, MUL1 = 286;
	// inside: the oven and its mouth, the rack, the counter top
	var OX0 = 274, OX1 = 332, MX = 302, MY0 = 167, MY1 = 186, RX0 = 236, RX1 = 256, CTY = 189;
	// the street lamp
	var LPX = 80, LPY = 96;
	// the customer and the dog
	var CX = 102, DGX = 4;
	// depths, far to near
	var Z_SKY = 1, Z_FAR = 2, Z_SIDE = 3, Z_WALLB = 4, Z_IN = 5, Z_OVEN = 6, Z_BAKER = 7, Z_COUNTER = 8, Z_GLASS = 9;
	var Z_FACADE = 10, Z_UPWIN = 11, Z_PAVE = 12, Z_THING = 13, Z_ROAD = 14, Z_BIKE = 15, Z_CUST = 16, Z_DOG = 17, Z_NEAR = 20, Z_FRONT = 30;
	var SNOW = [0x7484b4, 0xb4c2e2, 0xe6eefc];

	// ---------------------------------------------------------------- small helpers
	// A.solid given a box just big enough for the shape: draw() is first run against a stand-in that only measures what
	// it would paint.
	function solid(S, cols, draw, o) {
		var b = [1e9, 1e9, -1e9, -1e9], q = {}, k;
		function grow(x, y) { if (x < b[0]) { b[0] = x; } if (y < b[1]) { b[1] = y; } if (x > b[2]) { b[2] = x; } if (y > b[3]) { b[3] = y; } }
		draw({
			rect: function (x, y, w, h) { grow(x, y); grow(x + w, y + h); },
			px: function (x, y) { grow(x, y); grow(x + 1, y + 1); },
			circle: function (x, y, r) { grow(x - r, y - r); grow(x + r, y + r); },
			ellipse: function (x, y, rx, ry) { grow(x - rx, y - ry); grow(x + rx, y + ry); },
			line: function (x0, y0, x1, y1) { grow(x0, y0); grow(x1, y1); },
			curve: function (p) { for (k = 0; k < p.length; k += 2) { grow(p[k] - 3, p[k + 1] - 3); grow(p[k] + 3, p[k + 1] + 3); } },
			poly: function (p) { for (k = 0; k < p.length; k += 2) { grow(p[k], p[k + 1]); } },
			blobs: function (l) { for (k = 0; k < l.length; k++) { grow(l[k][0] - l[k][2], l[k][1] - (l[k][3] || l[k][2])); grow(l[k][0] + l[k][2], l[k][1] + (l[k][3] || l[k][2])); } }
		});
		o = o || {};
		for (k in o) { if (o.hasOwnProperty(k)) { q[k] = o[k]; } }
		if (!q.w) { q.x = Math.floor(b[0]) - 3; q.y = Math.floor(b[1]) - 3; q.w = Math.ceil(b[2] - b[0]) + 8; q.h = Math.ceil(b[3] - b[1]) + 8; }
		return A.solid(S, cols, draw, q);
	}
	// a light amount 0..1 as one of n steps, with a narrow ordered dither where one step gives way to the next
	function stepOf(a, px, py, n) { return clamp(Math.round(a * n + (BAYER[(px & 3) | (py & 3) << 2] / 15 - 0.5) * 0.2), 0, n); }
	// n flat steps of a light amount; where a pixel's step is above a neighbour's, every other one takes the step below
	function stepAt(a, n) { return clamp(Math.floor(a * n + 0.5), 0, n); }
	function seam(amt, x, y, n) {
		var s = stepAt(amt(x, y), n), m;
		if (!s || ((x + y) & 1)) { return s; }
		m = Math.min(stepAt(amt(x + 1, y), n), stepAt(amt(x - 1, y), n), stepAt(amt(x, y + 1), n), stepAt(amt(x, y - 1), n));
		return m < s ? s - 1 : s;
	}
	// a few icicles under a ledge whose underside is y
	function icicles(P, x, y, w, seed) {
		var k, h;
		for (k = 1; k < w - 1; k++) {
			if (hash(x + k, y, seed) > 0.8) { h = 1 + ((hash(k, y, seed + 1) * 4) | 0); P.rect(x + k, y + 1, 1, h, 0xb8c8e8); P.px(x + k, y + 1, 0xe6eefc); if (h > 2) { P.px(x + k, y + h, 0x8a9ccc); } }
		}
	}
	function shade(P, pts, col, a) { var k = P.dith; P.dith = 0.01; P.shade(pts, col, a); P.dith = k; }
	// light or a tint in a soft round pool, in n clean steps. test(x, y): false leaves a pixel alone.
	function pool(P, cx, cy, rx, ry, col, k, n, pow, test) {
		function amt(x, y) { var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy; return d >= 1 ? 0 : Math.pow(1 - Math.sqrt(d), pow || 1.4); }
		P.each(function (x, y, c) {
			var s;
			if (test && !test(x, y)) { return -1; }
			s = seam(amt, x, y, n);
			return s ? mix(c, col, k * s / n) : -1;
		}, cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);
	}
	// a cap of snow along the top of something: y is its underside
	function cap(P, x, y, w, h) {
		var k;
		P.rect(x, y - h, w, h, SNOW[1]);
		P.rect(x + 1, y - h - 1, w - 2, 1, SNOW[1]);
		P.rect(x + 1, y - h - 1, w - 3, 1, SNOW[2]); P.rect(x, y - h, 1, h, SNOW[0]);
		for (k = 0; k < w; k += 5) { if (hash(x + k, y, 3) > 0.5) { P.px(x + k + 1, y, SNOW[1]); } }
		P.rect(x, y - 1, w, 1, SNOW[0]);
	}
	// a roof seen from the street under a thick layer of snow: slate courses faintly through it, a soft overhang at
	// the gutter with a few icicles
	function roof(P, x0, x1, y0, y1) {
		var x;
		P.rect(x0, y0, x1 - x0, y1 - y0, function (px, py) {
			var u = (py - y0) / (y1 - y0), c = mix(SNOW[2], SNOW[1], 0.35 + u * 0.5);
			if ((py - y0) % 4 === 3 && hash(px >> 3, py, 5) > 0.35) { c = mix(c, 0x6a78a8, 0.25); }
			return c;
		});
		P.rect(x0, y0, x1 - x0, 1, SNOW[2]);
		for (x = x0; x < x1; x++) {
			if (hash(x >> 2, y1, 7) > 0.5) { P.px(x, y1, SNOW[1]); }
			if (hash(x, y1, 9) > 0.9) { P.rect(x, y1 + 1, 1, 1 + ((hash(x, 2, 9) * 3) | 0), 0xc8d8f0); }
		}
		P.rect(x0, y1 + 1, x1 - x0, 1, 0x2a2e48);
	}
	// light the shop window throws on the ground: for a point on the pavement, where it came through (x on the glass)
	function throughX(x, y) { return 253 + (x - 253) / (1 + 0.013 * (y - GY)); }
	function spillAt(x, y, reach) {
		var wx = throughX(x, y), d = y - GY, a;
		if (d < 0) { return 0; }
		a = Math.pow(clamp(1 - d / reach, 0, 1), 1.25);
		if (wx >= WX0 && wx <= WX1) {
			if (Math.abs(wx - MUL0) < 1.6 || Math.abs(wx - MUL1) < 1.6) { return a * 0.35; }
			return a * (wx < WX0 + 3 || wx > WX1 - 3 ? 0.7 : 1);
		}
		// the door's glass is narrower and higher up: a shorter patch
		if (wx >= DX0 + 4 && wx <= DX1 - 4) { return Math.pow(clamp(1 - d / (reach * 0.7), 0, 1), 1.25) * 0.75; }
		return 0;
	}
	// smoke or steam from a point in fixed typed arrays. o: x, y, n, rate, rise, drift, spread, life, r0, r1, sway, table, z
	function puffer(R, o) {
		var N = o.n || 16, X = new Float32Array(N), Y = new Float32Array(N), V = new Float32Array(N), A2 = new Float32Array(N), L = new Float32Array(N), acc = 0, r = R.rnd;
		return {
			on: true, x: o.x, y: o.y,
			draw: function (dt, t) {
				var k, f, rad;
				if (this.x + 30 < R.x0 || this.x - 30 >= R.x1) { return; }
				if (this.on) { acc += dt * o.rate * R.life; }
				while (acc >= 1) {
					acc -= 1;
					for (k = 0; k < N && L[k] > 0; k++) { }
					if (k < N) { X[k] = this.x + (r() - 0.5) * o.spread; Y[k] = this.y; V[k] = o.drift + (r() - 0.5) * 3; A2[k] = 0; L[k] = o.life * (0.75 + r() * 0.5); }
				}
				for (k = 0; k < N; k++) {
					if (L[k] <= 0) { continue; }
					A2[k] += dt; if (A2[k] >= L[k]) { L[k] = 0; continue; }
					f = A2[k] / L[k];
					Y[k] -= o.rise * dt * (1 - f * 0.4); X[k] += (V[k] + Math.sin(t * 1.9 + k * 1.7 + Y[k] * 0.3) * (o.sway || 0)) * dt;
					rad = o.r0 + (o.r1 - o.r0) * f;
					R.disc(X[k], Y[k], rad, rad * 0.85, o.table, f < 0.15 ? 0.4 + f * 4 : 1 - (f - 0.15) / 0.85, o.z);
				}
			}
		};
	}

	// ---------------------------------------------------------------- the sky and what is far off
	function sky(P, S) {
		var top = P.top, k, x, y;
		S.zb = P.zb; S.top = P.top;
		P.z = Z_SKY;
		// deep blue overhead, paling to a cold blue at the roofs, the faintest warmth low in the east (right)
		P.rect(0, top, 480, GY - top, function (px, py) {
			var u = clamp((py - top) / (GY - 40 - top), 0, 1), c = mix(0x0e1634, 0x2a3a6e, Math.pow(u, 0.8));
			c = mix(c, 0x5a6c9e, clamp((py - 60) / 110, 0, 1));
			if (px > 360) { c = mix(c, 0x8a80a6, clamp((py - 80) / 90, 0, 1) * clamp((px - 360) / 120, 0, 1) * 0.5); }
			return c;
		});
		// the last few stars, high up
		for (k = 0; k < 40; k++) {
			x = (hash(k, 3, 9) * 480) | 0; y = top + ((hash(k, 5, 9) * (60 - top)) | 0);
			if (y < 54) { P.px(x, y, hash(k, 7, 9) > 0.7 ? 0xa8b4dc : 0x5e6c9e); }
		}
		// down the side street: the far roofs, the church tower with its lit clock
		P.z = Z_FAR;
		P.poly([366, 160, 380, 150, 392, 150, 392, 142, 404, 142, 404, 150, 420, 152, 432, 146, 444, 146, 444, GY, 366, GY], 0x34406a);
		P.rect(398, 74, 14, 78, 0x3a4672); P.rect(398, 74, 1, 78, 0x46527e); P.rect(411, 74, 1, 78, 0x2e3a64);
		P.poly([397, 74, 405, 40, 413, 74], 0x34406a); P.line(405, 40, 405, 34, 0x34406a); P.rect(403, 36, 5, 1, 0x34406a);
		P.rect(396, 73, 18, 2, 0x46527e); P.rect(401, 104, 2, 5, 0x1e2648); P.rect(407, 104, 2, 5, 0x1e2648);
		P.circle(405, 88, 3.4, 0xe8c070); P.circle(405, 88, 2.4, 0xf8e0a0); P.line(405, 88, 405, 86, 0x5a4030); P.line(405, 88, 406.5, 88, 0x5a4030);
		pool(P, 405, 88, 9, 9, 0xe0b070, 0.25, 2);
		// snow on the far roofs and a few lit windows a long way off
		P.line(380, 150, 392, 150, 0x8a9ac4); P.line(366, 160, 380, 150, 0x8a9ac4); P.line(420, 152, 432, 146, 0x8a9ac4); P.rect(432, 146, 12, 1, 0x8a9ac4);
		P.rect(384, 162, 2, 3, 0xd8a860); P.rect(424, 160, 2, 3, 0xd8a860); P.rect(436, 166, 2, 2, 0xb88a58);
		// the side street itself: snow running away from us, with two dark ruts
		P.z = Z_SIDE;
		P.poly([366, GY, 372, 176, 430, 176, 444, GY], 0x5a6894);
		P.each(function (px, py) {
			var u = (py - 176) / (GY - 176), a = px - (395 - u * 18), b = px - (407 + u * 18);
			if (Math.abs(a) < 0.6 + u * 1.6 || Math.abs(b) < 0.6 + u * 1.6) { return 0x404c78; }
			return py < 180 ? 0x4e5a86 : -1;
		}, 366, 176, 78, GY - 176);
		P.rect(366, 176, 78, 1, 0x5a6a96);
		// across the side street: a house with one window lit, a cat on its sill
		P.z = Z_SIDE;
		P.rect(444, 40, 40, GY - 40, function (px, py) { return ((py >> 2) + ((px + ((py >> 2) & 1) * 3) / 6 | 0)) % 7 === 0 ? 0x24223a : 0x2e2c48; });
		P.rect(444, 40, 40, 1, 0x3e3c5a);
		P.rect(450, 104, 24, 30, 0x1a1828);
		P.rect(452, 106, 20, 26, function (px, py) { return mix(0xf0c070, 0xc88848, clamp((py - 106) / 26, 0, 1) * 0.7 + Math.abs(px - 462) / 40); });
		P.rect(452, 106, 4, 26, 0x9a4a3a); P.rect(468, 106, 4, 26, 0x9a4a3a); P.rect(456, 106, 1, 26, 0x7a3a2e); P.rect(467, 106, 1, 26, 0x7a3a2e);
		P.rect(461, 106, 2, 26, 0x6a4a3a); P.rect(452, 118, 20, 1, 0x6a4a3a);
		cap(P, 448, 136, 28, 2); P.rect(449, 134, 26, 1, 0x3a3048);
		P.rect(450, 160, 18, GY - 160, 0x14121e); P.rect(452, 162, 14, 22, 0x1e1a2a); cap(P, 448, 160, 22, 1);
	}

	// ---------------------------------------------------------------- the house next door
	function neighbour(P, S) {
		var x, y;
		P.z = Z_FACADE;
		// dark brick under the blue light
		P.rect(-2, 44, 100, GY - 44, function (px, py) {
			var row = (py / 4) | 0, off = (row & 1) * 4, edge = py % 4 === 3 || (px + off) % 8 === 7;
			var c = mix(0x3a2e44, 0x463650, hash(((px + off) / 8) | 0, row, 2) * 0.6);
			return edge ? 0x2a2236 : c;
		});
		// roof: slates with snow lying thick on them, a chimney with two pots
		roof(P, -2, 98, 24, 44); P.rect(-2, 46, 100, 1, 0x48508a);
		P.z = Z_FAR + 1;
		P.rect(70, 20, 18, 16, 0x3a2e44); P.rect(70, 20, 1, 16, 0x4a3c54); P.rect(87, 20, 1, 16, 0x281e32);
		P.rect(69, 18, 20, 3, 0x46384e); cap(P, 69, 18, 20, 2);
		P.rect(72, 11, 5, 6, 0x7a4a3a); P.rect(81, 12, 5, 5, 0x6a3e30); P.px(72, 11, 0x9a6a5a); P.rect(72, 11, 5, 1, SNOW[1]); P.rect(81, 12, 5, 1, SNOW[1]);
		S.chim = [74, 10];
		P.z = Z_FACADE;
		// the front door, its fanlight, a step deep in snow
		P.rect(16, 150, 26, GY - 150, 0x1e1a2a); P.rect(18, 152, 22, GY - 152, 0x2a1e26);
		P.rect(20, 166, 8, 18, 0x22182a); P.rect(30, 166, 8, 18, 0x22182a); P.rect(20, 188, 8, 20, 0x22182a); P.rect(30, 188, 8, 20, 0x22182a);
		P.rect(18, 140, 22, 10, 0x1a1828); P.ellipse(29, 150, 10, 8, 0x26304e); P.rect(18, 150, 22, 2, 0x1a1828); P.line(29, 143, 29, 150, 0x1a1828);
		P.px(37, 190, 0x8a7040); P.rect(27, 178, 4, 1, 0x6a5a40);
		cap(P, 14, 140, 30, 2);
		// a window downstairs with its curtains drawn, one upstairs dark
		P.rect(52, 150, 34, 40, 0x1a1828); P.rect(54, 152, 30, 36, 0x1e2440); P.rect(68, 152, 2, 36, 0x1a1828); P.rect(54, 169, 30, 1, 0x1a1828);
		P.rect(54, 152, 30, 36, function (px, py) { return (px - 54) % 4 === 0 ? 0x2a2a48 : -1; });
		cap(P, 50, 192, 38, 2); P.rect(51, 190, 36, 2, 0x4a4060); icicles(P, 50, 192, 38, 71);
		P.rect(52, 68, 34, 40, 0x1a1828); P.rect(54, 70, 30, 36, 0x222a4a); P.rect(68, 70, 2, 36, 0x1a1828); P.rect(54, 87, 30, 1, 0x1a1828);
		P.line(55, 71, 66, 82, 0x34406a); cap(P, 50, 110, 38, 2); P.rect(51, 108, 36, 2, 0x4a4060); icicles(P, 50, 110, 38, 73);
		P.rect(16, 68, 26, 40, 0x1a1828); P.rect(18, 70, 22, 36, 0x222a4a); P.rect(28, 70, 2, 36, 0x1a1828); P.rect(18, 87, 22, 1, 0x1a1828);
		cap(P, 14, 110, 30, 2); P.rect(15, 108, 28, 2, 0x4a4060);
		// an old painted sign on the brick, worn to the bricks in places
		P.each(function (px, py, c) { return (py === 49 || py === 63 || px === 8 || px === 90) && hash(px, py, 41) > 0.3 ? mix(c, 0xb8a888, 0.2) : -1; }, 8, 49, 83, 15);
		P.text("COAL  COKE", 13, 52, 0xd0c4a4, 2);
		P.each(function (px, py, c) { return c === 0xd0c4a4 ? (hash(px >> 1, py, 43) > 0.72 ? 0x463650 : mix(0x463650, 0xd0c4a4, 0.32)) : -1; }, 12, 52, 80, 10);
		// a drainpipe down the corner
		P.rect(95, 46, 3, GY - 46, 0x1a1a28); P.rect(95, 46, 1, GY - 46, 0x30304a);
		for (y = 70; y < GY; y += 40) { P.rect(94, y, 5, 2, 0x22223a); }
	}

	// ---------------------------------------------------------------- the bakery's own building
	function facade(P, S) {
		var top = P.top, k, x;
		P.z = Z_FACADE;
		// cream render gone blue in the twilight, a little darker toward the top
		P.rect(98, -60, 272, GY + 60, function (px, py) {
			var c = mix(0x3c466c, 0x2c3458, clamp((80 - py) / 180, 0, 1));
			if (px < 104 || px > 360) { c = mix(c, 0x262c4c, 0.5); }
			return c;
		});
		// the corner, turning away into the side street
		P.rect(366, -60, 6, GY + 60, 0x34406a); P.rect(366, -60, 1, GY + 60, 0x6a76a2);
		// string courses
		P.rect(98, 50, 274, 3, 0x4e5a84); P.rect(98, 53, 274, 1, 0x222a48);
		P.rect(98, -14, 274, 4, 0x4e5a84); P.rect(98, -10, 274, 1, 0x222a48);
		// quoins up the corners
		for (k = -60; k < FY0 - 6; k += 8) { P.rect(98, k, (k / 8) & 1 ? 6 : 9, 7, 0x46507a); P.rect(98, k + 7, 9, 1, 0x262c4c); P.rect(359 + ((k / 8) & 1 ? 3 : 0), k, (k / 8) & 1 ? 6 : 9, 7, 0x343e64); P.rect(359, k + 7, 9, 1, 0x1e2444); }
		cap(P, 98, 50, 274, 1);
		// windows over the shop: two floors of three
		S.upWin = [];
		for (k = 0; k < 3; k++) {
			x = 140 + k * 74;
			upWindow(P, x, 62, 32, 38);
			upWindow(P, x, 2, 32, 34);
			S.upWin.push([x, 62]);
		}
		// what is behind each: a blind half down, curtains, a geranium, a window box with snow in it
		P.rect(141, 3, 30, 14, 0x4a4660); P.rect(141, 16, 30, 1, 0x2a2840); P.px(156, 18, 0x6a6480);
		P.rect(288, 2, 6, 34, 0x3a2438); P.rect(314, 2, 6, 34, 0x3a2438); P.rect(293, 2, 1, 34, 0x2a1a2a); P.rect(314, 2, 1, 34, 0x2a1a2a);
		P.rect(300, 90, 8, 8, 0x5a2a20); P.ellipse(304, 87, 5, 3, 0x1e3a2a); P.px(302, 85, 0x8a2a2a); P.px(306, 86, 0x8a2a2a);
		P.rect(138, 102, 36, 6, 0x2a3a2e); P.rect(138, 102, 36, 1, 0x3e5242); cap(P, 138, 102, 36, 2); P.px(144, 99, 0x1e2e22); P.px(160, 99, 0x1e2e22); P.px(152, 98, 0x1e2e22);
		// a curtain half drawn across the first-floor left window, a lamp glowing faintly behind it
		P.rect(140, 62, 15, 38, 0x6a3a3a); P.rect(140, 62, 15, 1, 0x8a4a4a); for (k = 0; k < 4; k++) { P.rect(142 + k * 4, 63, 1, 37, 0x4a2828); } P.rect(154, 62, 1, 38, 0x3a1e1e);
		P.rect(156, 62, 16, 1, 0x2a1a1a);
		// a window box under the second-floor middle window, snow in it and a few stems through
		P.rect(212, 39, 36, 5, 0x3a2a20); P.rect(212, 39, 36, 1, 0x5a4232); cap(P, 212, 39, 36, 2); icicles(P, 212, 43, 36, 61);
		P.px(220, 35, 0x1e2e22); P.px(226, 34, 0x1e2e22); P.px(236, 35, 0x1e2e22); P.px(241, 34, 0x1e2e22);
		// the iron bracket the bakery's sign hangs from
		P.z = Z_THING;
		P.rect(86, 54, 13, 2, 0x14161e); P.line(98, 56, 90, 64, 0x14161e); P.curve([92, 56, 94, 59, 98, 60], 0x1e2232, 1); P.rect(97, 52, 3, 8, 0x1a1c28);
		P.rect(86, 53, 13, 1, SNOW[1]); P.px(87, 52, SNOW[2]);
		P.z = Z_FACADE;
		// a drainpipe and its hoppers
		P.rect(352, -60, 3, FY0 + 54, 0x20263e); P.rect(352, -60, 1, FY0 + 54, 0x3a4468);
		P.rect(350, 46, 7, 4, 0x20263e); P.rect(350, -16, 7, 4, 0x20263e);
		// the roof and chimney: only the tall shapes see them
		if (top < -20) {
			P.poly([96, -50, 374, -50, 360, -84, 110, -84], 0x1e2238);
			roof(P, 96, 374, -82, -53);
			P.z = Z_SKY; P.poly([95, -83, 106, -83, 95, -58], 0x1a2448); P.poly([364, -83, 375, -83, 375, -58], 0x1a2448); P.z = Z_FACADE;
			P.rect(98, -50, 274, 36, 0x46527a);
			P.rect(98, -50, 274, 3, 0x6a76a0); cap(P, 98, -50, 274, 1);
			for (k = 0; k < 2; k++) { x = 160 + k * 120; P.rect(x, -46, 26, 26, 0x1a1828); P.rect(x + 2, -44, 22, 22, 0x26304e); P.rect(x + 12, -44, 2, 22, 0x1a1828); cap(P, x - 2, -18, 30, 2); }
			P.rect(296, -112, 22, 36, 0x46384e); P.rect(296, -112, 1, 36, 0x5a4a60); P.rect(317, -112, 1, 36, 0x30243a);
			P.rect(295, -114, 24, 3, 0x56485e); cap(P, 295, -114, 24, 2);
			P.rect(299, -121, 5, 6, 0x7a4a3a); P.rect(308, -120, 5, 5, 0x6a3e30); P.rect(299, -121, 1, 6, 0x9a6a5a);
		}
		// a small vent over the fascia breathing warm air from the bakehouse
		P.rect(268, 112, 14, 8, 0x2a3050); for (k = 0; k < 4; k++) { P.rect(269, 113 + k * 2, 12, 1, 0x46527a); }
		S.vent = [275, 110];
	}
	function upWindow(P, x, y, w, h) {
		P.rect(x - 2, y - 2, w + 4, h + 4, 0x4a5478); P.rect(x - 2, y - 2, w + 4, 1, 0x5a6690);
		P.rect(x, y, w, h, function (px, py) { return mix(0x1e2848, 0x141a34, (py - y) / h); });
		P.rect(x + (w >> 1) - 1, y, 2, h, 0x3a4468); P.rect(x, y + (h >> 1), w, 2, 0x3a4468);
		// the sky in the top panes, faintly
		P.line(x + 2, y + 2, x + 8, y + 8, 0x34406a); P.line(x + w / 2 + 3, y + 2, x + w / 2 + 7, y + 6, 0x2e3a62);
		P.rect(x - 3, y + h + 2, w + 6, 2, 0x4a5478); cap(P, x - 3, y + h + 2, w + 6, 2); icicles(P, x - 3, y + h + 3, w + 6, x + y);
	}

	// ---------------------------------------------------------------- inside: seen through the glass
	function interior(P, S) {
		var x, y, k;
		P.z = Z_WALLB;
		// the back wall: warm plaster over white tiles, bright under the pendant lamp
		P.rect(WX0, WY0, WX1 - WX0, WY1 - WY0, function (px, py) {
			var d = Math.sqrt((px - 214) * (px - 214) * 0.4 + (py - 150) * (py - 150)), c = py < 176 ? mix(0xf0c888, 0xc89058, clamp(d / 70, 0, 1)) : mix(0xf4e0c0, 0xd0a878, clamp(d / 80, 0, 1));
			if (py >= 176 && ((py - 176) % 5 === 4 || (px + ((((py - 176) / 5) | 0) & 1) * 3) % 6 === 5)) { c = mix(c, 0xa88058, 0.35); }
			return c;
		});
		P.rect(WX0, 175, WX1 - WX0, 1, 0xa87848);
		// shelves of loaves along the left wall
		for (k = 0; k < 2; k++) {
			y = 160 + k * 11;
			P.rect(160, y, 66, 2, 0x8a5a30); P.rect(160, y + 2, 66, 1, 0x6a4020);
			for (x = 162; x < 224; x += 7) { loaf(P, x, y, hash(x, k, 7) > 0.5); }
		}
		// a basket of long loaves standing up
		P.rect(228, 168, 7, 10, 0x9a6a38); for (k = 0; k < 4; k++) { P.rect(229 + k * 1.6, 158 + (k & 1) * 2, 2, 12, k & 1 ? 0xd89850 : 0xc07a38); P.px(229 + k * 1.6, 158 + (k & 1) * 2, 0xf0c070); }
		// the rack: four trays, the top one empty for the next batch
		P.z = Z_IN;
		P.rect(RX0, 152, 1, 38, 0x7a7068); P.rect(RX1, 152, 1, 38, 0x5a5048); P.rect(RX0, 152, RX1 - RX0 + 1, 1, 0x8a8078);
		for (k = 0; k < 4; k++) {
			y = 160 + k * 7;
			P.rect(RX0 + 1, y, RX1 - RX0 - 1, 1, 0x9a8a78);
			if (k) { for (x = RX0 + 2; x < RX1 - 2; x += 5) { P.ellipse(x + 2, y - 1.5, 2.4, 1.6, 0xc07838); P.px(x + 1, y - 3, 0xf0b060); P.px(x + 2, y - 3, 0xe0a050); } }
		}
		// the floured table he kneads at, a lump of dough on it
		P.rect(202, 182, 30, 7, 0x8a5a30); P.rect(202, 182, 30, 1, 0xe8d8c0); P.rect(203, 183, 28, 1, 0xc8a878);
		P.ellipse(216, 181, 5, 2.2, 0xf0e4cc); P.ellipse(215, 180.4, 3.4, 1.2, 0xfff8ec); P.px(220, 182, 0xc8b898);
		P.ellipse(226, 181, 3, 1.6, 0xe8dcc4); P.rect(205, 181, 3, 1, 0xfff4e0);
		// the pendant lamp
		P.line(214, WY0, 214, 154, 0x5a4030); P.ellipse(214, 156, 4, 2, 0x3a5a4a); P.rect(212, 157, 5, 1, 0xfff4c8);
		// the oven: a brick front with an iron door, warm cracks of fire round it
		P.z = Z_OVEN;
		P.rect(OX0, 152, OX1 - OX0, WY1 - 152, function (px, py) {
			var row = ((py - 152) / 3) | 0, off = (row & 1) * 3, edge = (py - 152) % 3 === 2 || (px + off) % 6 === 5;
			var c = mix(0xa84a30, 0x8a3a24, hash(((px + off) / 6) | 0, row, 6) * 0.7);
			c = mix(c, 0xffa050, clamp(1 - Math.abs(px - MX) / 40, 0, 1) * clamp(1 - Math.abs(py - 177) / 30, 0, 1) * 0.3);
			return edge ? mix(c, 0x4a1a10, 0.5) : c;
		});
		P.rect(OX0, 152, OX1 - OX0, 1, 0x6a2a18); P.rect(OX0, 152, 1, WY1 - 152, 0x5a2414); P.rect(OX1 - 1, 152, 1, WY1 - 152, 0xc86a40);
		// the arch over the mouth
		P.ellipse(MX, MY0 + 2, 17, 6, 0x6a2a18); P.rect(MX - 17, MY0 + 2, 34, MY1 - MY0 - 1, 0x6a2a18);
		P.ellipse(MX, MY0 + 2, 15, 5, 0x2a1a14); P.rect(MX - 15, MY0 + 2, 30, MY1 - MY0 - 2, 0x2a1a14);
		// the closed iron door: fire showing at its edges
		P.rect(MX - 15, MY0 - 2, 30, 1, 0xff9a40); P.rect(MX - 15, MY1 - 1, 30, 1, 0xffb050);
		P.rect(MX - 13, MY0, 26, MY1 - MY0 - 1, 0x2e2622); P.rect(MX - 13, MY0, 26, 1, 0x4a3e38); P.rect(MX - 13, MY0, 1, MY1 - MY0 - 1, 0x3e3430);
		P.rect(MX - 8, MY0 + 7, 16, 2, 0x5a5048); P.rect(MX - 8, MY0 + 7, 16, 1, 0x8a7a6a);
		P.px(MX - 11, MY0 + 2, 0x5a4a40); P.px(MX + 10, MY0 + 2, 0x5a4a40); P.px(MX - 11, MY1 - 4, 0x5a4a40); P.px(MX + 10, MY1 - 4, 0x5a4a40);
		P.px(MX - 14, MY0 + 4, 0xff8030); P.px(MX + 13, MY0 + 8, 0xff8030);
		// a thermometer dial and the peel hanging on the brick
		P.circle(OX1 - 8, 158, 3, 0xe8e0d0); P.circle(OX1 - 8, 158, 2, 0xfff8e8); P.line(OX1 - 8, 158, OX1 - 7, 156, 0xa02020);
		P.line(OX0 + 4, 154, OX0 + 4, 166, 0x6a4a2a);
		// the counter in front: glass display with pastries, a cake on a stand, baskets
		P.z = Z_COUNTER;
		P.rect(WX0, CTY, WX1 - WX0, WY1 - CTY, 0x6a3c22); P.rect(WX0, CTY, WX1 - WX0, 1, 0xd8a868); P.rect(WX0, CTY + 1, WX1 - WX0, 1, 0x9a6038);
		P.rect(WX0, CTY + 2, WX1 - WX0, WY1 - CTY - 2, function (px, py) { return (px % 18 === 0) ? 0x4a2a18 : py === WY1 - 1 ? 0x3a2010 : -1; });
		for (x = WX0 + 4; x < WX1 - 6; x += 9) {
			k = hash(x, 2, 11);
			if (k < 0.4) { P.ellipse(x + 3, CTY - 1.5, 3.6, 2.2, 0xc88040); P.ellipse(x + 3, CTY - 2.4, 2.4, 1.2, 0xf0b868); P.px(x + 2, CTY - 3, 0xfff0c0); }
			else if (k < 0.7) { P.ellipse(x + 3, CTY - 1, 3, 1.4, 0xa86030); P.rect(x + 1, CTY - 2, 5, 1, 0xd89050); P.px(x + 3, CTY - 3, 0xf0d0a0); }
			else { P.rect(x, CTY - 4, 7, 3, 0x8a5a2a); P.rect(x + 1, CTY - 5, 5, 1, 0xd8a050); P.px(x + 1, CTY - 5, 0xf8d090); }
		}
		P.rect(248, CTY - 8, 1, 7, 0xd8d0c0); P.rect(244, CTY - 1, 9, 1, 0xd8d0c0); P.ellipse(248.5, CTY - 10, 6, 3, 0xf4e8e0); P.rect(243, CTY - 11, 12, 2, 0xe8c8c0); P.px(248, CTY - 14, 0xc02a2a);
		// the door: through its glass, the end of the counter and the shop's warm floor
		P.z = Z_WALLB;
		P.rect(DX0 + 4, DY0 + 4, DX1 - DX0 - 8, 30, function (px, py) { return mix(0xf0c888, 0xc89058, clamp((py - DY0) / 34, 0, 1) * 0.7); });
		P.rect(DX0 + 4, DY0 + 24, DX1 - DX0 - 8, 10, 0xb07a48); P.rect(DX0 + 4, DY0 + 24, DX1 - DX0 - 8, 1, 0xe0b070);
		P.z = Z_COUNTER;
		P.rect(DX0 + 4, DY0 + 28, 10, 6, 0x6a3c22); P.rect(DX0 + 4, DY0 + 28, 10, 1, 0xd8a868);
	}
	function loaf(P, x, y, round) {
		if (round) { P.ellipse(x + 3, y - 2, 3.2, 2.4, 0xb06a30); P.ellipse(x + 3, y - 2.8, 2.2, 1.4, 0xe0a050); P.px(x + 2, y - 4, 0xfff0b8); P.line(x + 2, y - 2, x + 4, y - 3, 0x8a4a20); }
		else { P.rect(x, y - 4, 6, 4, 0xa86230); P.rect(x + 1, y - 4, 4, 1, 0xe8b060); P.px(x + 1, y - 5, 0xf0c070); P.px(x + 3, y - 3, 0x8a4a20); }
	}

	// ---------------------------------------------------------------- the shopfront
	function shopfront(P, S) {
		var x, k, gilt = 0xd8a848;
		P.z = Z_GLASS;
		// gilt letters on the glass, frost gathering in the bottom corners of each pane
		P.text("BREAD  CAKES", 230, WY0 + 2, 0x8a5a20, 1); P.text("BREAD  CAKES", 229, WY0 + 1, 0xf0c060, 1);
		P.each(function (px, py, c) {
			var cx = px < MUL0 ? WX0 : px < MUL1 ? MUL0 : MUL1, cx1 = px < MUL0 ? MUL0 : px < MUL1 ? MUL1 : WX1, d = Math.min(px - cx, cx1 - px), up = WY1 - py;
			var f = clamp(1 - (up + d * 0.6) / 9 + hash(px, py, 8) * 0.35, 0, 1);
			return f > 0.62 ? mix(c, 0xe8eef8, f > 0.85 ? 0.4 : 0.2) : -1;
		}, WX0, WY1 - 10, WX1 - WX0, 10);
		P.depth(WX0, WY1 - 10, WX1 - WX0, 10, function (px, py) { return P.zb[(py - P.top) * 480 + px] === Z_COUNTER ? Z_COUNTER : -1; });
		// the street lamp's reflection in the glass, small and soft
		P.rect(WX0 + 6, WY0 + 10, 1, 20, mix(0xe8d0b0, 0xffffff, 0.3)); P.rect(WX0 + 9, WY0 + 14, 1, 10, 0xf0d8b8);
		P.z = Z_FACADE;
		// pilasters, fascia, the window frame and its two mullions, the stall riser
		var GR = [0x10302a, 0x1a4a40, 0x2e6a5c];
		solid(P, GR, function (L) { L.rect(SX0, FY0 - 4, SX1 - SX0, FY1 - FY0 + 6, 1); }, { hi: 1, lo: 2, light: 1 });
		P.rect(SX0 + 3, FY0, SX1 - SX0 - 6, FY1 - FY0 - 2, 0x14382f); P.rect(SX0 + 3, FY0, SX1 - SX0 - 6, 1, 0x0a221c);
		P.rect(SX0 - 2, FY0 - 6, SX1 - SX0 + 4, 2, 0x2e6a5c); cap(P, SX0 - 2, FY0 - 6, SX1 - SX0 + 4, 3);
		P.text("BAKERY", 211, FY0 + 4, 0x0a1a14, 2); P.text("BAKERY", 210, FY0 + 3, gilt, 2);
		P.each(function (px, py, c) { return c === gilt && py < FY0 + 6 ? 0xf8d890 : -1; }, 210, FY0 + 3, 50, 12);
		P.text("EST 1921", 140, FY0 + 7, 0xa88038, 1); P.text("BREAD", 304, FY0 + 7, 0xa88038, 1);
		solid(P, GR, function (L) { L.rect(SX0, FY1, 14, GY - FY1, 1); L.rect(DX1, FY1, WX0 - DX1, GY - FY1, 1); L.rect(WX1, FY1, SX1 - WX1, GY - FY1, 1); }, { hi: 1, lo: 1, light: 1 });
		solid(P, GR, function (L) { L.rect(WX0 - 2, FY1, WX1 - WX0 + 4, WY0 - FY1, 1); L.rect(WX0 - 2, WY1, WX1 - WX0 + 4, GY - WY1, 1); }, { hi: 1, lo: 1, light: 1 });
		P.rect(WX0 - 2, WY1, WX1 - WX0 + 4, 2, 0x2e6a5c); cap(P, WX0 - 2, WY1 + 2, WX1 - WX0 + 4, 2);
		for (k = 0; k < 3; k++) { x = WX0 + 6 + k * 66; P.rect(x, WY1 + 4, 54, 7, 0x14382f); P.rect(x, WY1 + 4, 54, 1, 0x0a221c); P.rect(x, WY1 + 10, 54, 1, 0x2e6a5c); }
		P.rect(MUL0 - 1, WY0, 3, WY1 - WY0, 0x1a4a40); P.rect(MUL0 - 1, WY0, 1, WY1 - WY0, 0x2e6a5c); P.rect(MUL1 - 1, WY0, 3, WY1 - WY0, 0x1a4a40); P.rect(MUL1 + 1, WY0, 1, WY1 - WY0, 0x10302a);
		P.rect(WX0 - 1, WY0 - 1, WX1 - WX0 + 2, 1, 0x0a221c); P.rect(WX0 - 1, WY0, 1, WY1 - WY0, 0x0a221c);
		// a string of warm bulbs along the underside of the fascia, sagging between hooks
		for (x = SX0 + 4; x < SX1 - 4; x += 9) {
			for (k = 0; k < 9; k++) { P.px(x + k, FY1 + 1 + Math.round(Math.sin(k / 9 * Math.PI) * 2), 0x1a1c24); }
			P.px(x + 4, FY1 + 4, 0xffe8a8); P.px(x + 4, FY1 + 3, 0x6a5a30);
		}
		for (x = SX0 + 8; x < SX1 - 4; x += 9) { pool(P, x, FY1 + 4, 4, 3, 0xffd890, 0.35, 2, 1.2); }
		// pilaster capitals with brackets, snow on top
		for (k = 0; k < 3; k++) { x = [SX0 - 1, WX1 + 1, DX1 + 1][k]; P.rect(x, FY1, 14, 3, 0x2e6a5c); P.rect(x + 2, FY1 + 3, 10, 2, 0x1a4a40); }
		// the door: frame, glass upper half, a panel below, the brass handle, a bell, the closed card
		solid(P, [0x0e2620, 0x16403a, 0x24584e], function (L) { L.rect(DX0, DY0, DX1 - DX0, GY - DY0, 1); L.eraser = true; L.rect(DX0 + 4, DY0 + 4, DX1 - DX0 - 8, 30, 1); L.eraser = false; }, { hi: 1, lo: 1, light: 1 });
		P.rect(DX0 + 5, DY0 + 40, DX1 - DX0 - 10, 20, 0x10302a); P.rect(DX0 + 6, DY0 + 41, DX1 - DX0 - 12, 18, 0x16403a); P.rect(DX0 + 6, DY0 + 41, DX1 - DX0 - 12, 1, 0x24584e);
		P.rect(DX1 - 7, DY0 + 36, 2, 5, 0xd8a848); P.px(DX1 - 7, DY0 + 36, 0xfff0b0);
		P.rect(DX0 + 7, DY0 + 10, 14, 8, 0xf4ece0); P.rect(DX0 + 7, DY0 + 17, 14, 1, 0xb8b0a0); P.rect(DX0 + 9, DY0 + 12, 10, 1, 0xb02a2a); P.rect(DX0 + 10, DY0 + 14, 8, 1, 0x8a8478);
		P.line(DX0 + 9, DY0 + 4, DX0 + 14, DY0 + 10, 0x6a5a40); P.line(DX0 + 19, DY0 + 4, DX0 + 14, DY0 + 10, 0x6a5a40);
		P.rect(DX0 - 2, DY0 - 3, DX1 - DX0 + 4, 3, 0x1a4a40); P.rect(DX0 - 2, DY0 - 3, DX1 - DX0 + 4, 1, 0x2e6a5c);
		// the step, swept clear, the broom that did it leaning by the door
		P.rect(DX0 - 2, GY - 2, DX1 - DX0 + 4, 3, 0x5a6080); P.rect(DX0 - 2, GY - 2, DX1 - DX0 + 4, 1, 0x7a84a8);
		P.z = Z_THING;
		P.line(DX1 + 6, 172, DX1 + 3, GY - 6, 0x8a6040); P.line(DX1 + 7, 172, DX1 + 4, GY - 6, 0x5a3a20);
		P.poly([DX1 - 1, GY - 7, DX1 + 7, GY - 7, DX1 + 9, GY, DX1 - 2, GY], 0x8a7040); P.rect(DX1 - 1, GY - 7, 8, 2, 0x5a4a30); P.px(DX1 + 4, GY - 8, 0x3a2a18);
	}

	// ---------------------------------------------------------------- the street: pavement, kerb, road
	function street(P, S) {
		var bot = P.bot, k, x, y;
		P.z = Z_PAVE;
		// snow lying on the pavement, slightly bluer near the wall where no light reaches
		P.rect(-2, GY, 484, KY - GY, function (px, py) {
			var c = mix(0x5e6c9a, 0x7a88b4, (py - GY) / (KY - GY));
			if (hash(px, py, 21) > 0.985) { c = SNOW[2]; }
			return c;
		});
		// in front of the door, swept to the stone
		P.poly([DX0 - 4, GY, DX1 + 4, GY, DX1 + 10, GY + 10, DX0 - 8, GY + 10], 0x4a5274);
		P.each(function (px, py, c) { return hash(px, py, 4) > 0.75 ? mix(c, 0x6a76a0, 0.6) : -1; }, DX0 - 8, GY, DX1 - DX0 + 20, 10);
		P.rect(DX0 - 9, GY + 10, DX1 - DX0 + 20, 1, 0x8a98c4);
		// footprints: someone and a dog came along from the left
		for (k = 0; k < 14; k++) {
			x = -4 + k * 7.2; y = 234 - k * 0.2 + (k & 1 ? -2.5 : 0);
			if (x > CX - 10) { break; }
			P.ellipse(x, y, 2.2, 0.9, 0x46527e); P.rect(Math.round(x) - 2, Math.round(y) + 1, 4, 1, 0x8a98c4);
		}
		for (k = 0; k < 30; k++) { x = 150 + k * 7.4 + (k % 3); y = 225 + (k & 1 ? 2.4 : 0) + Math.sin(k * 0.7) * 0.8; P.ellipse(x, y, 2.2, 0.9, 0x4a5682); P.rect(Math.round(x) - 1, Math.round(y) + 1, 3, 1, 0x8a98c4); }
		for (k = 0; k < 22; k++) { x = -2 + k * 5 + (k % 3); y = 237.5 + Math.sin(k * 1.3) * 1.2; if (x > CX + 4) { break; } P.px(x, y, 0x4a5682); P.px(x + 1, y + 1, 0x56628e); }
		// the kerb, its edge blurred with snow, and the road with its ruts
		P.rect(-2, KY, 484, 3, 0x56628e); P.rect(-2, KY, 484, 1, SNOW[2]); P.rect(-2, KY + 3, 484, 1, 0x3a4670);
		P.z = Z_ROAD;
		P.rect(-2, KY + 4, 484, bot - KY - 4, function (px, py) {
			var d = py - KY, c = mix(0x6a78a6, 0x8492c0, clamp(d / 60, 0, 1)), w = Math.sin(px * 0.031) * 1.2 + Math.sin(px * 0.011 + 2) * 1.4, r, wd;
			// the gutter: grey slush banked against the kerb
			if (d < 9) { c = mix(0x4e5878, 0x6a76a2, clamp((d - 4) / 5, 0, 1)); if (hash(px >> 1, py, 24) > 0.8) { c = mix(c, 0x9aa8cc, 0.5); } return c; }
			// two ruts each way, wandering, their width changing, tread marks across them and slush in lumps
			wd = 1.6 + hash(px >> 3, 1, 25) * 1.2;
			r = Math.min(Math.abs(d - 14 - w), Math.abs(d - 21 - w), Math.abs(d - 32 + w * 0.7), Math.abs(d - 39 + w * 0.7));
			if (r < wd) {
				c = mix(c, 0x46527c, r < wd - 0.8 ? 0.7 : 0.45);
				if ((px + d * 2) % 4 === 0 && r < wd - 0.6) { c = mix(c, 0x7a88b2, 0.5); }
				if (hash(px >> 1, py >> 1, 26) > 0.86) { c = 0x5a5468; }
			} else if (r < wd + 1) { c = mix(c, 0xaab8dc, 0.45); }
			if (hash(px, py, 22) > 0.992) { c = SNOW[2]; }
			return c;
		});
		// a drain in the gutter
		P.rect(212, KY + 5, 16, 4, 0x1a1c28); for (k = 0; k < 7; k++) { P.rect(213 + k * 2, KY + 6, 1, 2, 0x3a3e52); } P.rect(212, KY + 5, 16, 1, 0x5a6080);
		// our own side of the street, for the tall shapes: a kerb, a bin, the edge of a bench
		if (bot > 300) {
			P.z = Z_NEAR;
			P.rect(-2, NKY, 484, 4, 0x4a567e); P.rect(-2, NKY, 484, 1, SNOW[2]);
			P.rect(-2, NKY + 4, 484, bot - NKY - 4, function (px, py) { return hash(px, py, 23) > 0.985 ? SNOW[2] : mix(0xaab8dc, 0xbac8e8, (py - NKY) / 100); });
			for (k = 0; k < 9; k++) { x = 120 + k * 9; y = NKY + 30 + k * 4 + (k & 1) * 3; P.ellipse(x, y, 2.6, 1.2, 0x7888b4); P.rect(x - 2, y + 1, 5, 1, 0xd0dcf4); }
			solid(P, [0x1e2a24, 0x2e4038, 0x46584e], function (L) { L.rect(300, NKY - 22, 16, 34, 1); }, { hi: 1, lo: 1, light: 0 });
			P.rect(299, NKY - 24, 18, 3, 0x2e4038); cap(P, 299, NKY - 24, 18, 3);
			P.rect(304, NKY - 14, 8, 2, 0x16201c);
			// railings along the near side with snow on the top rail, and a bench with its seat full of snow
			P.z = Z_FRONT;
			for (x = 40; x < 172; x += 6) { P.rect(x, NKY + 22, 2, 36, 0x141826); P.rect(x, NKY + 20, 2, 2, 0x1e2436); P.px(x, NKY + 19, 0x2a3048); }
			P.rect(36, NKY + 24, 140, 2, 0x141826); P.rect(36, NKY + 48, 140, 2, 0x141826); cap(P, 35, NKY + 24, 142, 2);
			for (x = 40; x < 172; x += 6) { P.px(x, NKY + 18, SNOW[2]); P.px(x + 1, NKY + 18, SNOW[1]); }
			solid(P, [0x1a1410, 0x2e2218, 0x4a3828], function (L) { L.rect(196, NKY + 40, 64, 4, 1); L.rect(196, NKY + 28, 64, 3, 1); L.rect(196, NKY + 33, 64, 3, 1); }, { hi: 1, lo: 1, light: 1 });
			P.rect(200, NKY + 28, 2, 26, 0x101218); P.rect(254, NKY + 28, 2, 26, 0x101218); P.rect(198, NKY + 44, 4, 10, 0x101218); P.rect(254, NKY + 44, 4, 10, 0x101218);
			cap(P, 196, NKY + 40, 64, 3); cap(P, 196, NKY + 28, 64, 2);
			P.ellipse(228, NKY + 56, 36, 2, 0x8a98c0);
			for (k = 0; k < 7; k++) { x = 268 + k * 4; y = NKY + 62 + (k & 1); P.px(x, y, 0x7888b4); P.px(x + 1, y - 1, 0x7888b4); P.px(x - 1, y - 1, 0x7888b4); }
		}
	}

	// ---------------------------------------------------------------- things on the pavement
	function things(P, S) {
		var k;
		P.z = Z_THING;
		// the street lamp: an iron post, a lantern with snow on its hat
		var IR = [0x10121c, 0x20243a, 0x3a405e];
		solid(P, IR, function (L) { L.rect(LPX - 1, LPY + 12, 3, GY + 12 - LPY - 12, 1); L.rect(LPX - 3, GY + 6, 7, 6, 1); L.rect(LPX - 2, LPY + 40, 5, 3, 1); }, { hi: 1, lo: 1, light: 1 });
		P.poly([LPX - 6, LPY - 2, LPX + 7, LPY - 2, LPX + 4, LPY + 10, LPX - 3, LPY + 10], 0x1a1c2c);
		P.poly([LPX - 5, LPY - 1, LPX + 6, LPY - 1, LPX + 3.5, LPY + 9, LPX - 2.5, LPY + 9], 0xfff0c0);
		P.rect(LPX - 1, LPY - 1, 2, 10, 0x1a1c2c); P.rect(LPX - 3, LPY + 2, 7, 1, 0xffffff);
		P.poly([LPX - 8, LPY - 2, LPX + 9, LPY - 2, LPX + 1, LPY - 8], 0x1a1c2c); P.rect(LPX, LPY - 11, 1, 3, 0x1a1c2c);
		P.poly([LPX - 7, LPY - 3, LPX + 8, LPY - 3, LPX + 1, LPY - 8], SNOW[1]); P.line(LPX - 5, LPY - 4, LPX + 1, LPY - 8, SNOW[2]);
		P.rect(LPX - 3, LPY + 10, 7, 2, 0x1a1c2c);
		// a pillar box, red, with a snow cap
		solid(P, [0x5a1010, 0xa02420, 0xd04a3a], function (L) { L.rect(46, 194, 16, 34, 1); L.ellipse(54, 194, 8, 4, 1); }, { hi: 1, lo: 2, light: 1 });
		P.rect(45, 196, 18, 2, 0x6a1414); P.rect(49, 203, 10, 2, 0x2a0808); P.rect(50, 209, 8, 5, 0xe0d8c8); P.rect(51, 210, 6, 1, 0x8a8478); P.rect(45, 226, 18, 2, 0x3a0a0a);
		P.ellipse(54, 190.5, 7.6, 2.6, SNOW[1]); P.rect(48, 189, 10, 1, SNOW[2]); P.px(51, 192, SNOW[0]);
		// a bicycle leant against the stall riser, snow along its top tube and on the saddle
		// a bicycle leant against the riser, dark against the lit glass: a basket on the front with two loaves in it,
		// snow on the saddle, the rack and the top tube, the window's light along its upper edges
		var B = P.layer(284, 186, 66, 42), FR = 0x16222c, rim = 0xc8905a;
		P.z = Z_BIKE;
		function wheel(cx, cy) {
			var j;
			B.circle(cx, cy, 10, 0x0c0c10); B.eraser = true; B.circle(cx, cy, 8.6, 1); B.eraser = false;
			for (j = 0; j < 6; j++) { B.line(cx - Math.cos(j * 0.524) * 8, cy - Math.sin(j * 0.524) * 8, cx + Math.cos(j * 0.524) * 8, cy + Math.sin(j * 0.524) * 8, 0x2e323c); }
			B.circle(cx, cy, 1.4, 0x5a5e6a);
			B.curve([cx - 9, cy - 4, cx - 6, cy - 9, cx, cy - 10.5, cx + 6, cy - 9, cx + 9, cy - 4], 0x1e2a34, 1);
			B.px(cx - 3, cy - 10, rim); B.px(cx + 3, cy - 10, rim); B.px(cx, cy - 11, rim);
		}
		wheel(300, 215); wheel(338, 215);
		B.line(316, 216, 312, 198, FR, 2); B.line(312, 200, 333, 198, FR, 2); B.line(316, 216, 334, 204, FR, 2); B.line(334, 198, 336, 206, FR, 2);
		B.line(316, 216, 300, 215, FR, 1); B.line(312, 200, 300, 215, FR, 1); B.line(336, 206, 338, 215, FR, 1);
		B.line(313, 199, 332, 197, rim); B.px(312, 197, rim);
		B.line(333, 198, 332, 193, 0x2a2e38); B.rect(328, 192, 8, 1, 0x2a2e38); B.px(328, 192, 0x8a5a3a); B.px(335, 192, 0x8a5a3a);
		B.rect(308, 195, 8, 2, 0x2a1a14); B.rect(308, 193, 8, 2, SNOW[1]); B.rect(309, 192, 6, 1, SNOW[2]);
		B.rect(294, 203, 14, 1, 0x2a2e38); B.line(296, 203, 300, 215, 0x2a2e38); B.rect(294, 202, 14, 1, SNOW[1]); B.px(295, 201, SNOW[2]);
		B.rect(314, 197, 18, 1, SNOW[1]); B.px(318, 196, SNOW[2]); B.px(325, 196, SNOW[2]);
		B.circle(316, 216, 2, 0x2a2e38); B.line(316, 216, 319, 220, 0x3a3e48); B.rect(318, 220, 3, 1, 0x3a3e48);
		B.rect(335, 193, 10, 7, 0x5a3a1e); for (k = 0; k < 10; k += 2) { B.rect(335 + k, 193, 1, 7, 0x7a5228); } B.rect(335, 193, 10, 1, 0x8a6030);
		B.line(337, 192, 341, 185, 0xd8a058, 2); B.line(340, 192, 345, 187, 0xc88a48, 2); B.px(341, 185, 0xf8d090); B.px(345, 187, 0xf0c080);
		B.rect(335, 192, 10, 1, SNOW[1]); B.px(336, 191, SNOW[2]);
		P.put(B);
	}

	// ---------------------------------------------------------------- light that is always there
	function lighting(P, S) {
		var top = P.top;
		// the window's warm light on the pavement snow, the mullions' shadows in it
		function amt(px, py) {
			var u = hash(px >> 2, py >> 1, 31), v = hash(px >> 1, py, 33);
			return spillAt(px + (u - 0.5) * 3.5, py, 44 + (v - 0.5) * 6) * (0.9 + u * 0.2);
		}
		P.each(function (px, py, c) {
			var z = P.zb[(py - top) * 480 + px], n;
			if (z !== Z_PAVE && z !== Z_ROAD && z !== Z_THING && z !== Z_FACADE) { return -1; }
			if (z === Z_FACADE && py < WY1 + 2) { return -1; }
			n = seam(function (x, y) { return amt(x, y) * (z === Z_FACADE ? 0.4 : 1); }, px, py, 3);
			return n ? mix(c, n === 3 ? 0xffd098 : 0xffc080, [0, 0.24, 0.42, 0.6][n]) : -1;
		}, 80, GY - 12, 340, 60);
		// soft shadows on the snow: the customer and the dog away from the door's light and the lamp's, the bicycle
		// toward us from the window behind it
		function dark(cx, cy, rx, ry, a) {
			P.each(function (px, py, c) { var dx = (px + 0.5 - cx) / rx, dy = (py + 0.5 - cy) / ry; return dx * dx + dy * dy < 1 && P.zb[(py - top) * 480 + px] === Z_PAVE ? mix(c, 0x222a4c, a) : -1; }, cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);
		}
		dark(CX - 9, 232.6, 12, 1.8, 0.32); dark(CX + 12, 233.4, 8, 1.3, 0.18);
		dark(114 + DGX, 234.2, 13, 1.6, 0.3);
		dark(301, 229.5, 9, 1.6, 0.34); dark(339, 229.5, 9, 1.6, 0.34); dark(320, 231, 16, 1.2, 0.22);
		// the window frame and riser caught by the glow from inside
		P.each(function (px, py, c) { var z = P.zb[(py - top) * 480 + px]; return z === Z_FACADE && py >= WY0 - 4 && py <= WY1 + 4 ? mix(c, 0xf0a860, 0.18) : -1; }, WX0 - 3, WY0 - 4, WX1 - WX0 + 6, WY1 - WY0 + 8);
		// the street lamp's halo in the falling snow, and its pool on the ground
		pool(P, LPX + 0.5, LPY + 4, 34, 34, 0xffc890, 0.3, 3, 1.5);
		pool(P, LPX + 0.5, GY + 12, 40, 11, 0xffd0a0, 0.5, 3, 1.1);
		pool(P, LPX + 0.5, LPY + 4, 9, 9, 0xfff0d0, 0.4, 2, 1.2);
		// the inside a touch warmer and brighter round the pendant lamp
		pool(P, 214, 160, 50, 28, 0xfff0c0, 0.25, 2, 1.4, function (x, y) { var z = P.zb[(y - top) * 480 + x]; return z >= Z_WALLB && z <= Z_COUNTER; });
	}

	// ---------------------------------------------------------------- the people, the dog, the baker
	// The customer, drawn by hand a pixel at a time, facing the shop: a bobble hat pulled down to the brows, a scarf to
	// the chin with its end down the back, a camel coat to the knee with the hands deep in its pockets. Two lights: the
	// window and the door's glass on everything that faces right, the street lamp on what faces up and on the back.
	var CMAP = {
		b: 0xeee6d2, B: 0xb4ac96, T: 0x4a9690, t: 0x2c6a66, u: 0x1a4644, c: 0xe0d6be, C: 0xa49c84, h: 0x5a3422, a: 0xb86a54,
		S: 0xf4b898, s: 0xd08a6c, d: 0x9a5444, e: 0x2a1a14, r: 0xe86a5a, R: 0xe89880, l: 0x7a3a34,
		K: 0xe05246, k: 0xb02c2c, q: 0x6a1a1e, f: 0xe8dcc0,
		O: 0xb08858, o: 0x7a5638, n: 0x5c4034, m: 0x3e2c2c, M: 0x2a1c20, w: 0xdcb07a, y: 0xf0c090,
		p: 0x383848, P: 0x22222e, g: 0x14141e, x: 0x5a4230, X: 0x34241a, z: 0x1a120e, W: 0xe6eefc, v: 0xb4c2e2
	};
	var C_HEAD = [
		".....bb.......",
		"....bbbB......",
		"....bbBB......",
		"...TTTttt.....",
		".yTTTttttttT..",
		".yTTtttuuttT..",
		"cccccccccccc..",
		"CCcccccccccc..",
		".hhsasSSeSS...",
		".hhdssSSSSSS..",
		".hddssSRSSSr..",
		"..ddssSSSdS...",
		"..dddsSSSS....",
		"...ddsss......"
	];
	var C_BODY = [
		"..........dssd..........",
		"........qkKKKKKKk.......",
		".......qkkKKKKKKKK......",
		"......yqkkkKKKKKKKk.....",
		".....yoqqkkkkkKKKKk.....",
		"...qKKkmqqqqkkkkkkq.....",
		"...qKKkmOOOOOnoOOw......",
		"...qKKkmoOOOOnoOOw......",
		"...qKkkmmoOOOnooOw......",
		"...qKkkmmooOOnooOw......",
		"...qfffmmooOOnoMOw......",
		"...qKkkmooOOnnooOw......",
		"...qkkkmooOOnoooOw......",
		"....qkqmooOOnoooOw......",
		"....k.kmnoOOnoooOw......",
		"......mnoOOnnooMOw......",
		".....mmnoOOMnoooOw......",
		".....mmnooOOMnooOw......",
		"......mmnooOOMnoOw......",
		"......nmmnooOOMoOw......",
		"......mnmmnooOOMOw......",
		"......mnnmmnooOOMw......",
		".....mnoonmmnooOMOw.....",
		".....mnooonmmnoMoOw.....",
		".....mnoooonmmMooOw.....",
		".....mnooooonnoooOw.....",
		".....mnoooooooooOOw.....",
		"....mnooooonooooMOw.....",
		"....mnooooonoooooOw.....",
		"....mnoooooonooooOw.....",
		"....mnoooooonoooOOw.....",
		"...mnnooooooonoooOOw....",
		"...mnnooooooonoooOOw....",
		"...mnnoooooooooooOOw....",
		"...mmnnnnnnnnnnnooOw....",
		"...MmmmmmmmmmmmmmmnM...."
	];
	// The coat hides the tops of both legs as each boot lifts off the snow.
	var C_FAR_BOOT = [
		".gPP....", ".gPP....", ".gPP....", ".gPP....", ".gPP....", ".gPP....", "xXXX....",
		"zXXx....", "zXXx....", "zXXx....", "zXXXx...", "zXXXxv..", "zzzzzzz.", "........"
	];
	var C_NEAR_BOOT = [
		".gPp....", ".gPp....", ".gPp....", ".gPp....", ".gPp....", ".gPp....", "xxXx....",
		"zXXx....", "zXXx....", "zXXx....", "zXXXx...", "zXWWXxv.", "zXXXXxxz", "zzzzzzzz"
	];
	// warm light from the shop on the side of a figure turned to it: the last n pixels of each row on the right
	function rimRight(L, y0, y1, col, k0, k1) {
		var x, y, i, c, w = L.w;
		for (y = Math.max(0, y0 - L.oy); y < Math.min(L.h, y1 - L.oy); y++) {
			for (x = w - 1; x >= 0; x--) { if (L.m[y * w + x]) { break; } }
			if (x < 0) { continue; }
			i = y * w + x; c = L.c[i * 3] << 16 | L.c[i * 3 + 1] << 8 | L.c[i * 3 + 2]; L.px(L.ox + x, L.oy + y, mix(c, col, k0));
			if (x > 0 && L.m[i - 1]) { c = L.c[(i - 1) * 3] << 16 | L.c[(i - 1) * 3 + 1] << 8 | L.c[(i - 1) * 3 + 2]; L.px(L.ox + x - 1, L.oy + y, mix(c, col, k1)); }
		}
	}
	// the sign over the pavement: a gilded pretzel in an iron ring, hung on two links; sh leans its foot sideways
	function pretzel(Q, sh) {
		var x = 91, y = 58;
		function X(px, py) { return px + sh * (py - y) / 14; }
		Q.line(x - 4, y - 2, x - 4, y, 0x1a1c28); Q.line(x + 4, y - 2, X(x + 4, y), y, 0x1a1c28);
		// two round lobes and a twist at the foot: holes cut through to the wall behind
		solid(Q, [0x7a4a12, 0xd09030, 0xffe080], function (L) {
			L.blobs([[X(x - 3.6, y + 6), y + 6, 4.4], [X(x + 3.6, y + 6), y + 6, 4.4], [X(x, y + 10.5), y + 10.5, 3.4]], 1);
			L.eraser = true; L.ellipse(X(x - 3.4, y + 5.6), y + 5.6, 2, 2, 1); L.ellipse(X(x + 3.4, y + 5.6), y + 5.6, 2, 2, 1); L.ellipse(X(x, y + 10), y + 10, 1.2, 1.4, 1); L.eraser = false;
		}, { hi: 1, lo: 1, light: 0 });
		Q.line(X(x - 2, y + 8), y + 8, X(x + 1, y + 12), y + 12, 0x7a4a12); Q.line(X(x + 2, y + 8), y + 8, X(x - 1, y + 12), y + 12, 0xe0a040);
		Q.px(Math.round(X(x - 5, y + 3)), y + 3, 0xfff0b0); Q.px(Math.round(X(x - 6, y + 5)), y + 5, 0xffe090);
		Q.rect(Math.round(X(x - 5, y + 1)), y, 11, 1, SNOW[1]); Q.px(Math.round(X(x, y)), y - 1, SNOW[2]);
	}
	// the dog: sitting (tail 0..2 sweeping the snow, head up or level, ear lifted) or standing (wag 0..1)
	var DOG = [0x1a1210, 0x382820, 0x5e4636], TAN = [0x6a3c20, 0xa86a3c, 0xdc9e62], KNIT = [0x6a1a1c, 0xb02c2c, 0xe05444];
	function dogHead(Q, x, y, up, ear) {
		if (up) {
			solid(Q, DOG, function (L) { L.ellipse(x, y, 5, 4.8, 1); }, { hi: 1, lo: 1, light: 1 });
			solid(Q, TAN, function (L) { L.ellipse(x + 4, y - 2.8, 3, 2.5, 1); L.poly([x + 1, y - 1, x + 5, y - 5.4, x + 6.6, y - 3.2, x + 3, y + 1.4], 1); }, { hi: 1, lo: 1, light: 1 });
			Q.rect(Math.round(x + 5), Math.round(y - 5), 2, 1, 0x0a0606); Q.px(Math.round(x + 2), Math.round(y - 1), 0x0a0606); Q.px(Math.round(x + 2), Math.round(y - 2), 0xfff0e0);
			Q.px(Math.round(x + 1), Math.round(y - 3), TAN[2]);
		} else {
			solid(Q, DOG, function (L) { L.ellipse(x, y, 5.2, 4.6, 1); }, { hi: 1, lo: 1, light: 1 });
			solid(Q, TAN, function (L) { L.ellipse(x + 4.8, y + 1.6, 3.4, 2.4, 1); }, { hi: 1, lo: 1, light: 1 });
			Q.rect(Math.round(x + 7), Math.round(y + 0.5), 2, 1, 0x0a0606); Q.px(Math.round(x + 2), Math.round(y - 1), 0x0a0606); Q.px(Math.round(x + 3), Math.round(y - 1), 0xfff0e0);
			Q.px(Math.round(x + 2), Math.round(y - 2.5), TAN[2]); Q.rect(Math.round(x + 4), Math.round(y + 3), 3, 1, TAN[0]);
		}
		// a drop ear, or lifted at something
		if (ear) { solid(Q, DOG, function (L) { L.poly([x - 3, y - 2.6, x - 0.4, y - 3.6, x - 3.4, y - 6.6, x - 4.6, y - 4.6], 1); }, { hi: 1, lo: 1, light: 1 }); }
		else { solid(Q, [0x100a08, 0x2a1e18, 0x4a3628], function (L) { L.poly([x - 3.4, y - 3, x - 0.6, y - 3.6, x - 1.4, y + 3.6, x - 4, y + 2.6], 1); }, { hi: 1, lo: 1, light: 1 }); }
	}
	function dogSit(Q, tail, up, ear) {
		var x = 120 + DGX, tp = [[x - 2, 229, x - 7, 231.4, x - 12, 232.2], [x - 2, 229, x - 7, 230.4, x - 12, 230], [x - 2, 229, x - 6, 228.2, x - 10, 226.6]][tail];
		A.limb(Q, tp, 2.6, 1.4, DOG, { light: 1 });
		Q.px(Math.round(tp[4]), Math.round(tp[5]), TAN[1]);
		// far front leg, haunch, chest, near front leg
		A.limb(Q, [x + 14, 222, x + 14.6, 232], 2.4, 2.2, [0x4a2a16, 0x7a4c2a, 0xa06a3a], { light: 1 });
		solid(Q, DOG, function (L) { L.ellipse(x + 3.5, 226, 6.4, 6.4, 1); L.poly([x - 1.5, 225, x + 4, 212, x + 11, 211, x + 14, 221, x + 13, 230, x + 6, 232.4], 1); }, { hi: 1, lo: 2, light: 1 });
		solid(Q, TAN, function (L) { L.ellipse(x + 7, 232, 4.6, 1.6, 1); }, { hi: 1, lo: 1, light: 1 });
		Q.lock = true; Q.ellipse(x + 13, 219, 2, 4, TAN[1]); Q.px(x + 14, 216, TAN[2]); Q.lock = false;
		A.limb(Q, [x + 11.6, 222, x + 12, 232.5], 2.8, 2.4, TAN, { light: 1 });
		Q.rect(x + 11, 232, 4, 1, TAN[0]); Q.px(x + 14, 232, TAN[2]);
		// the knitted coat over the back, ribbed, a cream band at the neck
		solid(Q, KNIT, function (L) { L.poly([x - 0.6, 219.6, x + 5, 212.6, x + 11.4, 212.2, x + 13, 217, x + 9, 222.6, x + 1, 225], 1); }, { hi: 1, lo: 1, light: 1 });
		Q.lock = true;
		Q.each(function (px, py, c) { return (px & 1) && c !== -1 ? mix(c, 0x4a0e10, 0.35) : -1; }, x - 1, 212, 15, 14);
		Q.line(x + 4.6, 213, x + 11.2, 212.6, 0xe8dcc0); Q.line(x + 4.2, 214, x + 11.6, 213.6, 0xb8ac94);
		Q.lock = false;
		dogHead(Q, x + 11.6, up ? 207.4 : 208.4, up, ear);
	}
	function dogStand(Q, wag) {
		var x = 120 + DGX, tp = wag ? [x - 6, 216, x - 9, 211, x - 13, 209] : [x - 6, 216, x - 8, 210, x - 7, 206];
		A.limb(Q, tp, 2.6, 1.4, DOG, { light: 1 });
		A.limb(Q, [x - 3, 221, x - 3.4, 227, x - 2.6, 232.5], 2.6, 2.2, [0x100a08, 0x2a1e18, 0x4a3628], { light: 1 });
		A.limb(Q, [x + 12.4, 222, x + 13, 232.5], 2.2, 2, [0x4a2a16, 0x7a4c2a, 0xa06a3a], { light: 1 });
		solid(Q, DOG, function (L) { L.ellipse(x + 3, 219.4, 10, 4.6, 1); L.ellipse(x + 10.6, 219, 4, 4.8, 1); L.poly([x + 8, 216, x + 12, 209, x + 15, 211, x + 14, 219], 1); }, { hi: 1, lo: 2, light: 1 });
		A.limb(Q, [x - 5.4, 221, x - 5, 227, x - 4.4, 232.5], 2.8, 2.4, DOG, { light: 1 });
		A.limb(Q, [x + 10, 222, x + 10.4, 232.5], 2.8, 2.4, TAN, { light: 1 });
		Q.rect(x - 6, 232, 3, 1, TAN[0]); Q.rect(x + 9, 232, 4, 1, TAN[0]); Q.px(x + 12, 232, TAN[2]);
		solid(Q, KNIT, function (L) { L.poly([x - 6, 215.4, x + 11, 214.4, x + 11.6, 220.6, x - 5.4, 221.6], 1); }, { hi: 1, lo: 1, light: 1 });
		Q.lock = true;
		Q.each(function (px, py, c) { return (px & 1) ? mix(c, 0x4a0e10, 0.35) : -1; }, x - 7, 213, 20, 10);
		Q.line(x + 10, 214.6, x + 10.6, 220.6, 0xe8dcc0);
		Q.lock = false;
		dogHead(Q, x + 15.4, 209.4, 1, 1);
	}
	// the baker, seen from the side through the window: white jacket and cap, an apron, a moustache
	var B_LOOK = { skin: [0x8a4a32, 0xc8805c, 0xf0b080], top: [0xb8a690, 0xeae0d0, 0xfffaf0], bottom: [0x3a3030, 0x5a4a44, 0x7a6a60], sleeve: 0.7, trouser: 1, shoe: null, hair: [0x2a1a14, 0x4a3020, 0x6a4a30], style: "short", size: 3.8, light: 1 };
	// x of the shoulder is 0; each pose: shoulder dx, head dx, near arm, far arm, (for the walk) bob
	var BPOSE = {
		walk0: [0, 1, [1.5, 175, 3, 181], [-1.5, 175, -3, 181], 0],
		walk1: [0, 1, [-1, 175, -2.4, 181], [1, 175, 2.4, 181], -1],
		knead0: [2, 3, [5, 175, 9, 180], [4, 176, 8, 181], 0],
		knead1: [2.6, 3.6, [5.4, 177, 9.4, 183], [4.4, 178, 8.4, 184], 1],
		peel: [1.5, 2.5, [5, 174, 10, 177], [4, 175, 9, 178], 0],
		carry: [0.5, 1.5, [3.5, 176, 8.5, 174], [2.5, 177, 7.5, 175], 0]
	};
	var TRAY_STEPS = 10;
	function trayPose(step, lift) {
		var u = step / TRAY_STEPS, a = BPOSE.peel, b = BPOSE.carry, p = b.slice(), side = u < 0.5 ? 1 : -1, i, j;
		for (i = 2; i <= 3; i++) {
			p[i] = b[i].slice();
			if (lift) {
				p[i][0] += 3 * u; p[i][1] -= 9 * u; p[i][3] -= 15 * u;
			} else {
				for (j = 0; j < 4; j += 2) {
					p[i][j] = side * (a[i][j] * (1 - u) - b[i][j] * u);
					p[i][j + 1] = a[i][j + 1] * (1 - u) + b[i][j + 1] * u;
				}
			}
		}
		return p;
	}
	function baker(Q, p) {
		var b = p[4], J = { head: [p[1], 161.5 + b], sh: [p[0], 168 + b], hip: [-0.5, 184 + b], face: 1, armN: p[2].slice(0), armF: p[3].slice(0), legN: [0.5, 194, 1, 203], legF: [-1, 194, -1.5, 203] };
		J.armN[1] += b; J.armN[3] += b; J.armF[1] += b; J.armF[3] += b;
		A.person(Q, J, B_LOOK, "armF legF torso legN");
		// the apron from the chest down, its strap round the neck
		solid(Q, [0xa8a090, 0xd8d0c0, 0xf0ece0], function (L) { L.poly([p[0] + 1.5, 171 + b, p[0] + 3.6, 171 + b, p[0] + 4, 190 + b, p[0] - 1, 190 + b], 1); }, { hi: 1, lo: 1, light: 1 });
		A.person(Q, J, B_LOOK, "head armN");
		// a white cap over the hair, the moustache
		Q.rect(Math.round(p[1] - 3), Math.round(156.5 + b), 7, 3, 0xfff8ec); Q.rect(Math.round(p[1] - 3), Math.round(158.5 + b), 7, 1, 0xd8ccbc); Q.rect(Math.round(p[1] - 2), Math.round(155.5 + b), 5, 1, 0xfffaf4);
		Q.rect(Math.round(p[1] + 1), Math.round(163.5 + b), 3, 1, 0x3a2418);
	}
	function figures(P, S) {
		var k, L;
		S.dogSit = []; S.dogStand = []; S.baker = {};
		S.cBody = P.sprite(C_BODY, CMAP); S.cHead = P.sprite(C_HEAD, CMAP);
		S.cFarBoot = P.sprite(C_FAR_BOOT, CMAP); S.cNearBoot = P.sprite(C_NEAR_BOOT, CMAP);
		for (k = 0; k < 6; k++) { L = new Surface(44, 36, 100 + DGX, 200); dogSit(L, k % 3, k >= 3 ? 1 : 0, 0); rimRight(L, 200, 234, 0xffc890, 0.4, 0.14); S.dogSit.push(P.sprite(L.trim())); }
		L = new Surface(44, 36, 100 + DGX, 200); dogSit(L, 0, 0, 1); rimRight(L, 200, 234, 0xffc890, 0.4, 0.14); S.dogSit.push(P.sprite(L.trim()));
		for (k = 0; k < 2; k++) { L = new Surface(48, 40, 98 + DGX, 198); dogStand(L, k); rimRight(L, 198, 234, 0xffc890, 0.4, 0.14); S.dogStand.push(P.sprite(L.trim())); }
		S.sign = [];
		for (k = 0; k < 3; k++) { L = new Surface(24, 24, 79, 54); pretzel(L, k - 1); S.sign.push(P.sprite(L.trim())); }
		function bakerSprite(p) { var body = new Surface(36, 56, -16, 150); baker(body, p); return P.sprite(body.trim()); }
		for (k in BPOSE) { if (BPOSE.hasOwnProperty(k)) { S.baker[k] = bakerSprite(BPOSE[k]); } }
		for (k = 1; k <= TRAY_STEPS; k++) {
			if (k < TRAY_STEPS) { S.baker["turn" + k] = bakerSprite(trayPose(k, false)); S.baker["turn" + k].reusePalette = true; }
			S.baker["lift" + k] = bakerSprite(trayPose(k, true)); S.baker["lift" + k].reusePalette = true;
		}
		// the oven open: fire inside, loaves on the hearth, the door let down
		L = new Surface(34, 26, MX - 17, MY0 - 2);
		L.ellipse(MX, MY0 + 2, 15, 5, 0xff9a40); L.rect(MX - 15, MY0 + 2, 30, MY1 - MY0 - 2, 0xff9a40);
		L.ellipse(MX, MY0 + 6, 12, 6, 0xffc860); L.ellipse(MX + 3, MY0 + 8, 6, 4, 0xfff0b0);
		for (k = 0; k < 4; k++) { L.ellipse(MX - 9 + k * 6, MY1 - 4, 2.6, 1.8, 0x8a4a20); L.px(MX - 10 + k * 6, MY1 - 6, 0xe0a050); }
		L.rect(MX - 15, MY1 - 2, 30, 1, 0x6a2a18);
		S.ovenOpen = P.sprite(L.trim());
		L = new Surface(32, 8, MX - 16, MY1 - 1); L.rect(MX - 13, MY1, 26, 3, 0x2e2622); L.rect(MX - 13, MY1, 26, 1, 0x5a4a40); L.rect(MX - 8, MY1 + 1, 16, 1, 0x8a7a6a);
		S.ovenDoor = P.sprite(L.trim());
		// a tray of four fresh loaves
		L = new Surface(20, 8, 0, 0); L.rect(0, 6, 18, 1, 0x2a2420); L.rect(0, 5, 1, 1, 0x2a2420); L.rect(17, 5, 1, 1, 0x2a2420);
		for (k = 0; k < 4; k++) { L.ellipse(2.5 + k * 4.3, 3.6, 2.4, 2.2, 0x6a3414); L.ellipse(2.5 + k * 4.3, 3.4, 1.8, 1.6, 0xc87838); L.px(1 + k * 4.3, 2, 0xffd080); L.px(2 + k * 4.3, 2, 0xf0b060); L.px(3 + k * 4.3, 3, 0x8a4a20); }
		S.tray = P.sprite(L.trim());
		// the cat on the sill across the side street: sitting, tail down over the sill or curled up, head turned
		S.cat = [];
		for (k = 0; k < 3; k++) {
			L = new Surface(16, 20, 454, 116);
			L.ellipse(461, 129, 4, 4.6, 0x1a1218); L.ellipse(461, 123, 3, 2.8, 0x1a1218);
			L.poly([458.4, 121.6, 459, 118, 460.6, 121], 0x1a1218); L.poly([461.6, 121, 463.2, 118, 463.8, 121.8], 0x1a1218);
			if (k === 2) { L.px(463, 123, 0x6a5a30); } else { L.px(460, 123, 0x6a5a30); L.px(462, 123, 0x6a5a30); }
			L.curve(k === 1 ? [464, 132, 467, 134, 468, 131] : [464, 132, 465, 134, 464.6, 136], 0x1a1218, 1.4);
			S.cat.push(P.sprite(L.trim()));
		}
	}

	// ---------------------------------------------------------------- lights that change while it runs
	function lights(P, S) {
		// the oven opened: orange through the whole shop, and the light reaching further out over the snow
		// (worked out in four clean steps with a one-pixel seam, so the light's edge is not a dithered field)
		S.flare = P.light({ levels: 4, soft: 0, fn: function (c, a) { return PX.add(mix(c, 0xff9a40, 0.22 * a), 0x3a1800, a); } }, function (Q, S2) {
			var top = S2.top, zb = S2.zb, rows = zb.length / 480;
			function amt(px, py) {
				var r = py - top, z, a, dx, dy;
				if (r < 0 || r >= rows || px < 0 || px >= 480) { return 0; }
				z = zb[r * 480 + px];
				if (z >= Z_WALLB && z <= Z_GLASS && px >= WX0 && px < WX1 && py >= WY0 && py < WY1) {
					dx = (px - MX) / 90; dy = (py - 178) / 40; a = clamp(1 - Math.sqrt(dx * dx + dy * dy), 0, 1);
					return Math.min(1, a * 1.15 + 0.12);
				}
				if (z === Z_PAVE || z === Z_ROAD || z === Z_THING || z >= Z_CUST) { return px < 160 && py < GY ? 0 : spillAt(px + (hash(px >> 2, py >> 1, 31) - 0.5) * 3.5, py, 64); }
				if (px >= 92 && px < 152 && py >= 172 && py < GY) { dx = (px - 132) / 40; dy = (py - 200) / 34; return clamp(1 - Math.sqrt(dx * dx + dy * dy), 0, 1) * 0.45; }
				if (z === Z_FACADE && py > WY1 && py < GY + 2) { return 0.25; }
				return 0;
			}
			Q.each(function (px, py) { var n = seam(amt, px, py, 4); return n ? Math.round(n / 4 * 255) * 0x010101 : -1; }, 70, WY0, 380, 140);
		});
		// the sky paling, very slowly, toward dawn
		S.dawn = P.light({ levels: 4, soft: 0.3, fn: function (c, a) { return mix(c, 0x8a9ccc, 0.42 * a); } }, function (Q, S2) {
			var top = S2.top;
			Q.each(function (px, py) { var z = S2.zb[(py - top) * 480 + px]; return z === Z_SKY ? Math.round(255 * clamp((py - top) / (GY - top) * 0.9 + 0.1, 0, 1)) * 0x010101 : z === Z_FAR ? 0x8c8c8c : -1; }, 0, top, 480, GY - top);
		});
		// the middle window over the shop with its lamp lit
		S.upLit = P.variant(function (Q) {
			var x = S.upWin[1][0], y = S.upWin[1][1];
			Q.rect(x, y, 32, 38, function (px, py) { return mix(0xf8d088, 0xd89858, (py - y) / 38 * 0.6 + Math.abs(px - x - 16) / 60); });
			Q.rect(x, y, 6, 38, 0xb85a48); Q.rect(x + 26, y, 6, 38, 0xb85a48); Q.rect(x + 5, y, 1, 38, 0x8a3a30); Q.rect(x + 26, y, 1, 38, 0x8a3a30);
			Q.rect(x + 15, y, 2, 38, 0x6a4a3a); Q.rect(x, y + 19, 32, 2, 0x6a4a3a);
			Q.rect(x - 3, y + 40, 38, 2, 0xd8b890);
			pool(Q, x + 16, y + 42, 26, 8, 0xffd8a0, 0.3, 2);
		});
	}

	// ---------------------------------------------------------------- the running picture
	function start(R, S) {
		var top = R.top;
		// lights cut down to the columns on show
		function crop(L) {
			var a = Math.max(L.x, R.x0), b = Math.min(L.x + L.w, R.x1), w = Math.max(0, b - a), m = new Uint8Array(Math.max(1, w * L.h)), y, x;
			for (y = 0; y < L.h; y++) { for (x = 0; x < w; x++) { m[y * w + x] = L.mask[y * L.w + a - L.x + x]; } }
			return { x: a, y: L.y, w: w, h: L.h, mask: m, tables: L.tables, levels: L.levels };
		}
		var cropX0 = -1, cropX1 = -1, FL = null;
		function cropAll() { if (R.x0 !== cropX0 || R.x1 !== cropX1) { cropX0 = R.x0; cropX1 = R.x1; FL = crop(S.flare); } }
		// the dawn is folded into this source's own copy of the still picture whenever its level moves a step, so it
		// costs nothing between steps and nothing that moves over the sky is recoloured
		var own = new Uint8Array(R.base), DL = S.dawn, dN = 0, dIdx, dOrig, dLv, dKey = -1, j, x, y, l;
		R.base = own;
		for (j = 0; j < DL.mask.length; j++) { if (DL.mask[j]) { dN++; } }
		dIdx = new Int32Array(dN); dOrig = new Uint8Array(dN); dLv = new Uint8Array(dN); dN = 0;
		for (y = 0; y < DL.h; y++) { for (x = 0; x < DL.w; x++) { l = DL.mask[y * DL.w + x]; if (l) { j = (DL.y + y) * 480 + DL.x + x; dIdx[dN] = j; dOrig[dN] = own[j]; dLv[dN] = l; dN++; } } }
		function dawn(k) {
			var key = (k * 16) | 0, q, lv, n = DL.levels, tbs = DL.tables;
			if (key === dKey) { return; }
			dKey = key;
			for (q = 0; q < dN; q++) { lv = (dLv[q] * k + 0.5) | 0; if (lv > n) { lv = n; } own[dIdx[q]] = lv ? tbs[lv][dOrig[q]] : dOrig[q]; }
		}

		// ---- the story: the baker fetches a batch out of the oven
		// st 0 at the table, 1 walking to the oven, 2 opening it, 3 peel in, 4 tray out, 5 door shut, 6 carrying to the rack,
		// 7 putting it on, 8 walking back
		var beat = { st: 0, t: 0, next: 8 + R.rnd() * 5, flare: 0, filled: 0, steam: 0 };
		// he carries the tray in front of him, so he stops on the oven side of the rack with his hands over it
		var TABLE_X = 204, OVEN_X = 268, RACK_X = RX0 + 21, TRAY_X = RX0 + 1, TRAY_Y = 153;
		var bx = TABLE_X, bface = 1, bwalk = 0;
		var oB = { z: Z_BAKER, flip: false }, oTray = { z: Z_BAKER }, oIn = { z: Z_OVEN }, oCat = { z: Z_SIDE };
		// ---- the customer: stamping, breathing, looking up at the window
		var stamp = { left: 0, t: 0, next: 3 + R.rnd() * 4 }, look = 0, breath = { t: 0, next: 1 + R.rnd() * 2, on: 0 };
		var custBreath = puffer(R, { x: CX + 7, y: 186, n: 10, rate: 9, rise: 3, drift: 7, spread: 0.5, life: 1.5, r0: 0.6, r1: 2.6, sway: 1, table: R.tint(0xe8eef8, 0.4), z: Z_NEAR });
		custBreath.on = false;
		// ---- the dog
		var dog = { stand: 0, tail: 0, tt: 0, ear: 0, earNext: 6 + R.rnd() * 8, up: 0, upNext: 9 + R.rnd() * 10 };
		var dogBreath = puffer(R, { x: 140 + DGX, y: 210, n: 6, rate: 6, rise: 2.4, drift: 6, spread: 0.4, life: 1.1, r0: 0.5, r1: 1.8, sway: 0.6, table: R.tint(0xe8eef8, 0.35), z: Z_NEAR });
		dogBreath.on = false;
		var dbr = { t: 0, next: 2 + R.rnd() * 2 };
		// ---- the rest: snow at two depths, bright flakes in the lamp's halo, warm ones before the window, smoke and steam
		var snowFar = FX.snow(R, { n: 80, cols: [0x8a9acc, 0xa8b6dc], speed: 7, drift: 1.2, z: Z_PAVE });
		var snowNear = FX.snow(R, { n: 30, cols: [0xd8e2f6, 0xf4f8ff], speed: 15, drift: 2 });
		var snowLamp = FX.snow(R, { n: 16, cols: [0xffffff, 0xfff4d8], speed: 9, drift: 1.4, x0: LPX - 24, x1: LPX + 24, y0: LPY - 22, y1: LPY + 34 });
		var snowWarm = FX.snow(R, { n: 14, cols: [0xffe0b0, 0xffd090], speed: 8, drift: 1.2, x0: WX0 - 4, x1: WX1 + 4, y0: WY0 - 4, y1: GY + 20 });
		var smoke = puffer(R, { x: S.chim[0], y: S.chim[1], n: 16, rate: 1.4, rise: 3.2, drift: 3, spread: 3, life: 8, r0: 1.5, r1: 6, sway: 2, table: R.tint(0x6a76a2, 0.35), z: Z_FACADE });
		var vent = puffer(R, { x: S.vent[0], y: S.vent[1], n: 10, rate: 1.6, rise: 6, drift: 1.5, spread: 6, life: 3, r0: 1, r1: 3.6, sway: 1.5, table: R.tint(0xc8d0e8, 0.3), z: Z_FACADE });
		var rackSteam = puffer(R, { x: RX0 + 10, y: 156, n: 8, rate: 2.2, rise: 5, drift: 0.4, spread: 12, life: 2.2, r0: 0.6, r1: 2.2, sway: 1, table: R.tint(0xfff8f0, 0.25), z: Z_IN });
		rackSteam.on = false;
		// ---- now and then: the window upstairs lit, the cat across the way, a car down the side street, snow off the fascia
		var up = { on: 0, lv: 0, next: 50 + R.rnd() * 40 };
		var cat = { f: 0, t: 0, next: 5 + R.rnd() * 6 };
		var car = { x: -1, next: 24 + R.rnd() * 30 };
		var carCol = R.col(0xfff4d8), carDim = R.col(0xd8c8a0), carRed = R.col(0xc83030), beam = R.lighten(0xffe8b0, 0.35);
		var slip = { t: -1, x: 0, next: 30 + R.rnd() * 40 };
		var SN = 12, slX = new Float32Array(SN), slY = new Float32Array(SN), slV = new Float32Array(SN), flake = R.col(SNOW[2]), flakeM = R.col(SNOW[1]);
		var peelCol = R.col(0x8a6040), peelHi = R.col(0xc8a070);
		var i;

		function bakerAt(name, x, face) {
			var sp = S.baker[name];
			oB.flip = face < 0;
			R.spr(sp, face < 0 ? x - (sp.x + sp.w - 1) : x + sp.x, sp.y, oB);
		}

		return function (dt, t) {
			var b = beat, k, f, name, u, hx, hy, trayStep = 0, fl = 0;
			cropAll();
			dawn(clamp(t / 720, 0, 1));
			// ---- the beat
			b.t += dt; b.next -= dt;
			if (b.st === 0) {
				if (b.next <= 0) { b.st = 1; b.t = 0; b.next = 25 + R.rnd() * 15; }
			} else if (b.st === 1) { if (b.t > 2.6) { b.st = 2; b.t = 0; dog.stand = 7 + R.rnd() * 2; } }
			else if (b.st === 2) { if (b.t > 0.7) { b.st = 3; b.t = 0; } }
			else if (b.st === 3) { if (b.t > 1.4) { b.st = 4; b.t = 0; } }
			else if (b.st === 4) { if (b.t > 1.6) { b.st = 5; b.t = 0; } }
			else if (b.st === 5) { if (b.t > 0.9) { b.st = 6; b.t = 0; } }
			else if (b.st === 6) { if (b.t > 1.4) { b.st = 7; b.t = 0; } }
			else if (b.st === 7) { if (b.t > 1.1) { b.st = 8; b.t = 0; b.filled = 1; b.steam = 22; } }
			else if (b.st === 8) { if (b.t > 1.4) { b.st = 0; b.t = 0; } }
			// where the baker is and what he is doing
			if (b.st === 0) { bx = TABLE_X; bface = 1; name = ((t * 1.3) | 0) % 2 ? "knead1" : "knead0"; }
			else if (b.st === 1) { u = clamp(b.t / 2.6, 0, 1); bx = TABLE_X + (OVEN_X - TABLE_X) * u; bface = 1; name = ((b.t * 4) | 0) % 2 ? "walk1" : "walk0"; if (u >= 1) { name = "peel"; } }
			else if (b.st >= 2 && b.st <= 4) { bx = OVEN_X; bface = 1; name = b.st === 2 ? "walk0" : "peel"; }
			else if (b.st === 5) {
				trayStep = Math.round(PX.ease.io(clamp(b.t / 0.9, 0, 1)) * TRAY_STEPS);
				bx = OVEN_X; bface = trayStep < TRAY_STEPS / 2 ? 1 : -1;
				name = trayStep === 0 ? "peel" : trayStep === TRAY_STEPS ? "carry" : "turn" + trayStep;
			}
			else if (b.st === 6) { u = clamp(b.t / 1.4, 0, 1); bx = OVEN_X + (RACK_X - OVEN_X) * u; bface = -1; name = "carry"; }
			else if (b.st === 7) {
				trayStep = Math.round(PX.ease.io(clamp(b.t / 0.8, 0, 1)) * TRAY_STEPS);
				k = b.t <= 0.8 ? trayStep : Math.round(PX.ease.io(clamp((1.1 - b.t) / 0.3, 0, 1)) * TRAY_STEPS);
				bx = RACK_X; bface = -1; name = k ? "lift" + k : "carry";
			}
			else { u = clamp(b.t / 1.4, 0, 1); bx = RACK_X + (TABLE_X - RACK_X) * u; bface = -1; name = ((b.t * 4) | 0) % 2 ? "walk1" : "walk0"; }
			// the oven: open from the moment he lifts the latch until he shuts it
			if (b.st >= 2 && b.st <= 5) {
				if (b.st === 2) { fl = clamp(b.t / 0.4, 0, 1); }
				else if (b.st === 5) { fl = clamp(1 - b.t / 0.9, 0, 1); }
				else { fl = 1; }
			}
			b.flare = fl;
			if (fl > 0.3) { R.spr(S.ovenOpen, S.ovenOpen.x, S.ovenOpen.y, oIn); R.spr(S.ovenDoor, S.ovenDoor.x, S.ovenDoor.y, oIn); }
			// the new tray: on the rack once it is there, steaming a while
			if (b.filled) { R.spr(S.tray, TRAY_X, TRAY_Y, oIn); }
			if (b.steam > 0) { b.steam -= dt; }
			rackSteam.on = b.steam > 0;
			bakerAt(name, bx, bface);
			// the peel into the oven, and the tray on it coming out; then the tray carried in both hands
			if (b.st === 3 || b.st === 4 || (b.st === 5 && !trayStep)) {
				u = b.st === 3 ? clamp(b.t / 1.4, 0, 1) : b.st === 4 ? clamp(1 - b.t / 1.6, 0, 1) : 0;
				hx = OVEN_X + 10; hy = 177;
				R.line(hx, hy, Math.floor(hx + 8 + u * 22 + 0.5), hy + 2, peelCol, Z_BAKER); R.line(hx, hy - 1, Math.floor(hx + 8 + u * 22 + 0.5), hy + 1, peelHi, Z_BAKER);
				if (b.st === 4) { R.spr(S.tray, Math.floor(hx + u * 22 - 4 + 0.5), hy - 5, oTray); }
			}
			if (b.st === 5) {
				u = trayStep / TRAY_STEPS;
				R.spr(S.tray, Math.round(bx + 6 - 26 * u), Math.round(172 - 4 * u), oTray);
			}
			if (b.st === 6) { R.spr(S.tray, Math.floor(bx - 20 + 0.5), 168, oTray); }
			// he lifts it onto the empty top shelf of the rack
			if (b.st === 7) { R.spr(S.tray, TRAY_X, Math.round(168 + (TRAY_Y - 168) * trayStep / TRAY_STEPS), oTray); }
			// ---- the cat across the side street
			cat.t += dt; cat.next -= dt;
			if (cat.next <= 0) { cat.f = cat.f ? 0 : (R.rnd() < 0.5 ? 1 : 2); cat.next = cat.f ? 1.5 + R.rnd() * 2 : 5 + R.rnd() * 8; }
			R.spr(S.cat[cat.f], S.cat[cat.f].x, S.cat[cat.f].y, oCat);
			// ---- a car's lamps crossing the end of the side street
			car.next -= dt;
			if (car.x < 0 && car.next <= 0 && R.life > 0) { car.x = 450; }
			if (car.x >= 0) {
				car.x -= dt * 14;
				R.map(car.x - 6, 172, 14, 6, beam, Z_SIDE);
				R.rect(car.x, 168, 2, 1, carCol, Z_FAR); R.rect(car.x + 5, 168, 2, 1, carDim, Z_FAR);
				if (car.x < 362) { car.x = -1; car.next = (50 + R.rnd() * 40) / Math.max(0.3, R.life); }
			}
			up.next -= dt;
			if (up.next <= 0) { up.on = up.on ? 0 : 1; up.next = up.on ? 70 + R.rnd() * 60 : 90 + R.rnd() * 90; }
			up.lv = clamp(up.lv + (up.on ? dt : -dt) * 3, 0, 1);
			if (up.lv > 0) { R.fade(S.upLit, up.lv < 0.5 ? up.lv * 0.6 : 0.4 + (up.lv - 0.5) * 1.2); }
			k = Math.sin(t * 0.9 + Math.sin(t * 0.37) * 2) * 1.4; k = k < -0.6 ? 0 : k > 0.6 ? 2 : 1;
			R.spr(S.sign[k], S.sign[k].x, S.sign[k].y, null);
			snowFar.draw(dt);
			// ---- the customer
			stamp.next -= dt;
			if (stamp.left <= 0 && stamp.next <= 0) { stamp.left = 4 + ((R.rnd() * 3) | 0) * 2; stamp.t = 0; stamp.next = 6 + R.rnd() * 6; }
			var lift = 0;
			if (stamp.left > 0) {
				stamp.t += dt;
				if (stamp.t >= 0.34) { stamp.t -= 0.34; stamp.left--; }
				if (stamp.left > 0) { lift = Math.round(3 * clamp(Math.min(stamp.t / 0.10, (0.25 - stamp.t) / 0.07), 0, 1)); }
			}
			if (b.st >= 2 && b.st <= 6) { look = 3; }
			if (look > 0) { look -= dt; }
			R.spr(S.cFarBoot, CX - 5, 218 - ((stamp.left & 1) ? lift : 0), null);
			R.spr(S.cNearBoot, CX, 218 - ((stamp.left & 1) ? 0 : lift), null);
			R.spr(S.cBody, CX - 12, 184, null);
			k = look > 0 ? 1 : 0;
			R.spr(S.cHead, CX - 6 + k, 172 - k, null);
			// ---- the dog: stands and wags at the smell of the oven, then sits again
			if (dog.stand > 0) {
				dog.stand -= dt;
				f = ((t * 7) | 0) % 2;
				R.spr(S.dogStand[f], S.dogStand[f].x, S.dogStand[f].y, null);
				dogBreath.x = 144 + DGX; dogBreath.y = 209;
			} else {
				dog.tt += dt;
				dog.tail = ((dog.tt * 2.2) | 0) % 4; if (dog.tail === 3) { dog.tail = 1; }
				dog.earNext -= dt; if (dog.earNext <= 0) { dog.ear = 0.35; dog.earNext = 7 + R.rnd() * 9; }
				dog.upNext -= dt; if (dog.upNext <= 0) { dog.up = 2.5 + R.rnd() * 2; dog.upNext = 10 + R.rnd() * 12; }
				if (dog.up > 0) { dog.up -= dt; }
				if (dog.ear > 0) { dog.ear -= dt; }
				f = dog.ear > 0 ? 6 : (dog.up > 0 ? 3 : 0) + dog.tail;
				R.spr(S.dogSit[f], S.dogSit[f].x, S.dogSit[f].y, null);
				dogBreath.x = (dog.up > 0 ? 138 : 140) + DGX; dogBreath.y = dog.up > 0 ? 201 : 209;
			}
			breath.next -= dt;
			if (breath.next <= 0) { breath.on = 0.4; breath.next = 2.6 + R.rnd() * 1.6; }
			if (breath.on > 0) { breath.on -= dt; }
			custBreath.on = breath.on > 0; custBreath.x = CX + 7; custBreath.y = k ? 184 : 186;
			dbr.next -= dt; if (dbr.next <= 0) { dbr.t = 0.3; dbr.next = 1.8 + R.rnd() * 1.4; }
			if (dbr.t > 0) { dbr.t -= dt; }
			dogBreath.on = dbr.t > 0;
			// ---- lights: the oven's flare, the dawn coming, the window upstairs
			if (fl > 0) { R.lit(FL, fl * (0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 4.1))); }
			// ---- snow falling, smoke, steam, breath
			smoke.draw(dt, t); vent.draw(dt, t); rackSteam.draw(dt, t);
			custBreath.draw(dt, t); dogBreath.draw(dt, t);
			snowWarm.draw(dt); snowLamp.draw(dt); snowNear.draw(dt);
			// ---- now and then a clump of snow slides off the fascia
			slip.next -= dt;
			if (slip.t < 0 && slip.next <= 0 && R.life > 0) {
				slip.t = 0; slip.x = 160 + R.rnd() * 180;
				for (i = 0; i < SN; i++) { slX[i] = slip.x + (R.rnd() - 0.5) * 8; slY[i] = FY0 - 6 - R.rnd() * 2; slV[i] = 10 + R.rnd() * 20; }
			}
			if (slip.t >= 0) {
				slip.t += dt;
				for (i = 0; i < SN; i++) {
					slV[i] += dt * 160; slY[i] += slV[i] * dt;
					if (slY[i] < GY + 4) { R.px(slX[i], slY[i], i & 1 ? flake : flakeM); }
				}
				if (slip.t > 1.4) { slip.t = -1; slip.next = (60 + R.rnd() * 50) / Math.max(0.3, R.life); }
			}
		};
	}

	PX.scene({
		id: "bakery",
		name: "First Batch at the Bakery",
		bg: 0x0e1634,
		focus: [0.42, 0.5],
		tall: 0.45,
		palette: {
			keys: [0x0e1634, 0x2a3a6e, 0x5a6c9e, 0x8a9ccc, 0x7484b4, 0xb4c2e2, 0xe6eefc, 0xffd890, 0xffb050, 0xff9a40, 0xfff0b0, 0xf0c888, 0xc89058, 0xa84a30,
				0x1a4a40, 0xd8a848, 0xa02420, 0xb02c2c, 0xe05246, 0x7a5638, 0xb08858, 0xd08a6c, 0xf4b898, 0x2c6a66, 0xeae0d0, 0x382820, 0xa86a3c, 0x46527a],
			size: 72
		},
		paint: [sky, neighbour, facade, interior, shopfront, street, things, lighting, figures, lights],
		start: start
	});
})();
