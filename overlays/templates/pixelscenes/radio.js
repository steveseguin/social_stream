/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Hilltop Radio Station. Deep dusk over a valley: the last magenta along the horizon, the first stars,
   a young moon. A small radio station sits on the hilltop beside its lattice mast; in the lit studio window the
   presenter lifts the tone arm, cues the next record, leans into the mic while the ON AIR sign glows, then leans back.
   Headlights climb the switchbacks below, the town twinkles, a cat sits on the step. Keep this Chrome 80 friendly and
   ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp;

	// depth bands (nearer is larger)
	var Z_SKY = 0, Z_MOON = 2, Z_RIDGE = 10, Z_VALLEY = 40, Z_RIVER = 42, Z_TOWN = 45, Z_TRAIN = 44, Z_HILL = 120, Z_CAR = 125;
	var Z_PARK = 160, Z_IN = 164, Z_DESK = 167, Z_MAST = 168, Z_BLD = 170, Z_CAT = 180, Z_FG = 220;
	// the station (screen columns and rows): the building, its studio window, the door, the mast
	var BLD = { x0: 318, x1: 446, y0: 114, gy: 158 }, WIN = { x0: 330, x1: 394, y0: 123, y1: 148 }, DOOR = { x0: 406, x1: 420, y0: 130 };
	var MASTX = 466, MASTG = 162, LAMP = [413, 126];
	// the road from the town round the hill's foot and up three switchbacks to the station; a car follows it
	var ROAD = [[150, 190], [96, 213], [30, 236], [24, 242], [44, 247], [262, 236], [274, 232], [268, 226], [140, 214], [129, 210], [136, 205], [262, 190], [274, 186], [268, 181], [232, 176], [224, 173], [232, 170], [300, 159], [322, 156]];

	// the hill's top edge against the valley: a flat top on the right, sloping down to the left
	// the railway's rail: one row per column, for the track, the bridge and the train's windows
	function railY(x) { return Math.round(183 + x * 0.01); }
	function crest(x) { return x > 300 ? 158 + Math.sin(x / 30) * 1.2 : 158 + Math.pow((300 - x) / 300, 1.25) * 90 + Math.sin(x / 23) * 1.2; }
	// the near ground at the bottom of the picture
	function fgTop(x) { return 257 + Math.sin(x / 37) * 2.5 + Math.sin(x / 11 + 2) * 1 - (x > 300 ? (x - 300) * 0.03 : 0); }

	// a tiny 3 x 5 letter set for the signs
	var FONT = { D: "110101101101110", O: "111101101101111", N: "10011101101110011001", A: "010101111101101", I: "11111", R: "110101110101101" };
	function text(Q, s, x, y, col) {
		var i, k, g, w;
		for (i = 0; i < s.length; i++) {
			g = FONT[s.charAt(i)];
			if (!g) { x += 2; continue; }
			w = g.length / 5;
			for (k = 0; k < g.length; k++) { if (g.charAt(k) === "1") { Q.px(x + k % w, y + ((k / w) | 0), col); } }
			x += w + 1;
		}
	}
	// a soft pool of coloured light that tints what is painted (P.glow adds light, which turns grey on a dark wall)
	function tintGlow(P, cx, cy, rx, ry, col, k, pow) {
		P.dith = PX.SOFT;
		P.each(function (x, y, c) { var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dd = dx * dx + dy * dy; return dd >= 1 ? -1 : mix(c, col, k * Math.pow(1 - dd, pow)); }, cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);
		P.dith = 0;
	}
	// a rotated ellipse as a polygon (the satellite dish)
	function rotEllipse(cx, cy, rx, ry, a, n) {
		var out = [], k, t, ca = Math.cos(a), sa = Math.sin(a);
		for (k = 0; k < n; k++) { t = k / n * Math.PI * 2; out.push(cx + rx * Math.cos(t) * ca - ry * Math.sin(t) * sa, cy + rx * Math.cos(t) * sa + ry * Math.sin(t) * ca); }
		return out;
	}

	// ------------------------------------------------------------------ sky: indigo overhead to magenta and coral at the
	// horizon, thin clouds lit from below, a young moon, the first stars
	function sky(P, S) {
		var r = PX.rng(4), k, L, c, y, x, w;
		A.sky(P, [[0, 0x15143a], [0.3, 0x24234f], [0.55, 0x3f2d66], [0.74, 0x6c3672], [0.87, 0xa8436f], [0.95, 0xd65f68], [1, 0xec8a6a]], 172, 0x0b0a22);
		// a warm glow low on the left where the sun went down
		P.glow(110, 172, 200, 50, 0xff9a6a, 0.22, 1.6);
		// thin cloud streaks, their undersides catching the last light
		var streaks = [[60, 134, 90, 2.2], [160, 122, 120, 1.8], [300, 140, 110, 2], [420, 128, 70, 1.6], [210, 150, 80, 1.4], [30, 110, 60, 1.4], [380, 104, 64, 1.3]];
		for (k = 0; k < streaks.length; k++) {
			L = P.layer();
			x = streaks[k][0]; y = streaks[k][1]; w = streaks[k][2];
			L.ellipse(x, y, w / 2, streaks[k][3], 1);
			L.ellipse(x - w * 0.2, y - 0.8, w * 0.22, streaks[k][3] * 0.8, 1);
			L.ellipse(x + w * 0.25, y + 0.6, w * 0.2, streaks[k][3] * 0.9, 1);
			(function (yc, h, lift) {
				L.lock = true;
				L.rect(0, 0, 480, 270, function (px, py) {
					var v = (py + 0.5 - (yc - h)) / (2 * h);
					return v > 0.55 ? mix(0xe8786e, 0xf4a070, lift) : v > 0.25 ? mix(0x8a3e6e, 0xb8506a, lift) : mix(0x45306a, 0x5a3468, lift);
				});
				L.lock = false;
			})(y, streaks[k][3], clamp((y - 105) / 45, 0, 1));
			P.put(L, 0, 0, 0.55 + 0.35 * clamp((y - 105) / 45, 0, 1));
		}
		// the moon: a thin crescent lit from the low sun (its glow first, the crescent after the stars, so no star lands on it)
		P.z = Z_MOON;
		P.glow(262, 36, 22, 22, 0xfff0d8, 0.14, 2);
		P.z = Z_SKY;
		// stars, more of them high up; the brighter ones twinkle at run time
		P.z = 1;
		A.stars(P, 0, P.top, 480, 124 - P.top, Math.round((124 - P.top) * 1.1), [0x4a4878, 0x5e5c8e, 0x76739e], 7);
		S.stars = [];
		for (k = 0; k < 46 + Math.max(0, -P.top) * 0.4; k++) {
			x = Math.round(r() * 479); y = Math.round(P.top + Math.pow(r(), 1.5) * (116 - P.top));
			c = r() < 0.2 ? 0xffe8c8 : 0xe8ecff;
			P.px(x, y, mix(c, 0x24234f, 0.45)); S.stars.push([x, y]);
		}
		P.z = Z_MOON;
		L = P.layer(250, 24, 24, 24);
		L.circle(262, 36, 5.2, 0xfff2dc);
		L.lock = true; L.circle(264.4, 34.2, 5, 0xc8c0d4, 0.12); L.lock = false;
		L.eraser = true; L.circle(264.6, 34.4, 4.7, 1); L.eraser = false;
		P.put(L);
		P.z = Z_SKY;
	}

	// ------------------------------------------------------------------ far ridges in layers, then the valley: fields,
	// the river, the town, the railway, the road with its street lights
	// A mountain range: a few real peaks with saddles between and ragged detail along the top. Faces turned toward the
	// moon are a shade lighter, the top edge holds the afterglow, the foot fades into the valley mist.
	// cols: [rim, lit, mid, shade, mist]
	function range(P, base, peaks, rough, seed, cols) {
		var tops = new Float32Array(480), x, k, v, p, hi = base;
		for (x = 0; x < 480; x++) {
			v = 0;
			for (k = 0; k < peaks.length; k++) { p = peaks[k]; v = Math.max(v, p[1] * Math.pow(Math.max(0, 1 - Math.abs(x - p[0]) / (x < p[0] ? p[2] : p[2] * (0.6 + 0.8 * ((k * 0.37 + seed * 0.13) % 1)))), 1.35)); }
			tops[x] = base - v - (1 - Math.abs(2 * fbm(x / 11, 0.5, 3, seed) - 1)) * rough - (1 - Math.abs(2 * noise(x / 3.5, 2.5, seed + 4) - 1)) * rough * 0.3;
			hi = Math.min(hi, tops[x]);
		}
		P.dith = PX.SOFT;
		P.rect(0, Math.floor(hi) - 1, 480, base + 12 - Math.floor(hi) + 1, function (px, py) {
			var d = py + 0.5 - tops[px], s, c;
			if (d < 0) { return -1; }
			if (d < 1) { return cols[0]; }
			x = clamp(Math.round(px + (noise(px / 5, py / 5, seed + 3) - 0.5) * 7 + d * (px < 262 ? 0.45 : -0.45)), 2, 477);
			s = tops[x + 2] - tops[x - 2];
			c = (s > 0.5 && px < 262) || (s < -0.5 && px > 262) ? cols[1] : (s < -0.5 && px < 262) || (s > 0.5 && px > 262) ? cols[3] : cols[2];
			return mix(c, cols[4], clamp((py - base + 16) / 24, 0, 1) * 0.75);
		});
		P.dith = 0;
	}
	function far(P, S) {
		P.z = Z_RIDGE;
		range(P, 166, [[24, 26, 60], [104, 54, 52], [150, 38, 40], [214, 24, 40], [262, 46, 56], [330, 32, 48], [392, 42, 44], [452, 28, 50]], 9, 12, [0xc87088, 0x6e4674, 0x603e6a, 0x54365f, 0x9a4a72]);
		P.z = Z_RIDGE + 4;
		range(P, 172, [[0, 18, 50], [70, 28, 46], [160, 16, 40], [230, 22, 44], [300, 30, 40], [380, 20, 50], [470, 24, 40]], 5, 15, [0x8a5078, 0x4a3464, 0x402e5a, 0x362852, 0x6a3a68]);
		P.z = Z_RIDGE + 8;
		range(P, 178, [[40, 12, 60], [140, 16, 50], [236, 10, 60], [320, 14, 50], [430, 12, 60]], 3, 19, [0x4c4c7c, 0x2e3060, 0x282a54, 0x22244c, 0x2e2c58]);
	}
	function valley(P, S) {
		var k, x, y, r = PX.rng(31), lights = [], cx, w;
		P.z = Z_VALLEY;
		P.dith = PX.SOFT;
		P.rect(0, 176, 480, 94, function (px, py) {
			var d = (py - 176) / 70, n = fbm(px / 30, py / 6, 3, 3), c = mix(0x2c2448, 0x1a1630, clamp(d * 1.3, 0, 1));
			// fields a shade apart
			if (n > 0.6) { c = mix(c, 0x16132a, 0.3); } else if (n < 0.36) { c = mix(c, 0x342a50, 0.25); }
			return c;
		});
		// low mist lying along the valley floor, pink from the sky
		P.wash(0, 176, 480, 12, 0x9a4670, 0.5, 0);
		P.dith = 0;
		// the river, winding toward us, holding the sky's colour
		P.z = Z_RIVER;
		function rx(t) { return 150 - t * 140 + Math.sin(t * 9 + 0.5) * 30 * t + Math.sin(t * 23) * 3 * t; }
		P.rect(0, 178, 300, 84, function (px, py) {
			var t = (py - 178) / 74, wr = 0.8 + t * 5, dd = Math.abs(px + 0.5 - rx(t));
			if (dd > wr + 1.2) { return -1; }
			if (dd > wr) { return t > 0.15 ? 0x120f1e : -1; }
			return mix(0xc0587a, 0x3e2450, clamp(t * 1.2 + (dd / wr) * 0.4, 0, 1));
		});
		// the railway along the valley on a low embankment, and its bridge over the river
		P.z = Z_TRAIN - 1;
		for (x = 0; x < 480; x++) { y = railY(x); P.px(x, y + 1, 0x1e1a32); P.px(x, y, (x % 3) ? 0x3a2e52 : 0x2a2240); }
		x = Math.round(rx((184 - 178) / 74)); y = railY(x); P.rect(x - 5, y, 11, 1, 0x4a3a60); for (k = 0; k < 3; k++) { P.px(x - 4 + k * 4, y + 1, 0x14122a); }
		// the town: blocks of dark houses with lit windows, a church spire, street lights
		P.z = Z_TOWN;
		for (k = 0; k < 120; k++) {
			cx = 26 + Math.pow(r(), 0.8) * 150; y = 186 + r() * 12;
			w = 2 + r() * 4;
			P.rect(cx, y - 2, w, 3, r() < 0.5 ? 0x1a1630 : 0x221c3a);
			P.px(cx + 1, y - 3, 0x2c2446);
			if (r() < 0.7) { lights.push([Math.round(cx + r() * w), Math.round(y - 1 + r() * 2), r() < 0.15 ? 0xe8eeff : r() < 0.5 ? 0xffd890 : 0xffb458]); }
		}
		P.rect(92, 184, 4, 6, 0x1a1630); P.poly([91.5, 184, 94, 175, 96.5, 184], 0x1a1630); P.px(94, 187, 0xffcf7a);
		// farms, and street lights along the road out of town toward the hill
		lights.push([12, 212, 0xffc070], [28, 220, 0xffd890], [176, 181, 0xffc070], [190, 179, 0xffb458]);
		for (k = 0; k < 9; k++) { lights.push([Math.round(150 - k * 6), Math.round(190 + k * 2.6), 0xff9a40]); }
		for (k = 0; k < lights.length; k++) {
			P.px(lights[k][0], lights[k][1], lights[k][2]);
			if (k % 5 === 0) { P.glow(lights[k][0] + 0.5, lights[k][1] + 0.5, 3, 2, 0xff9a50, 0.25, 1.5); }
		}
		S.town = lights;
		for (k = 0; k < 2; k++) { P.line(ROAD[k][0], ROAD[k][1], ROAD[k + 1][0], ROAD[k + 1][1], 0x2e2844); }
	}

	// ------------------------------------------------------------------ the hill: its face toward us with the
	// switchbacks, the flat top where the station stands. The moon is up: the upper slope is moonlit, the lower slope in
	// shadow, with gullies running down it.
	function hillCol(px, py) {
		var d = py - crest(px), moon, c, g, n, h;
		if (d < 0) { return -1; }
		if (d < 1) { return mix(0x8a5a86, 0x7c7eb4, clamp(px / 420, 0, 1)); }
		if (d < 2) { return 0x3e3858; }
		moon = clamp(1 - d / 48, 0, 1);
		c = mix(0x16132a, 0x3c3a66, moon * moon * 0.85 + 0.06);
		// a little afterglow on the part turned to the west
		c = mix(c, 0x4e2e58, clamp((1 - px / 320) * (1 - d / 60), 0, 1) * 0.3);
		// gullies down the fall line
		g = Math.abs(2 * fbm(px / 30 + py / 46, py / 80, 2, 9) - 1);
		if (g < 0.09) { c = mix(c, 0x0a0814, 0.6 * (1 - g / 0.09)); }
		n = fbm(px / 16, py / 6, 3, 4);
		if (n > 0.62) { c = mix(c, 0x3a2242, 0.35); } else if (n < 0.34) { c = mix(c, 0x18202e, 0.3); }
		h = hash(px, py, 4);
		if (h < 0.05) { c = mix(c, 0x0a0814, 0.5); } else if (h > 0.975) { c = mix(c, 0x5c5a84, 0.15 + 0.35 * moon); }
		return c;
	}
	function hillUpper(P) { P.z = Z_HILL; P.dith = PX.SOFT; P.rect(0, 150, 480, 55, hillCol); P.dith = 0; }
	function hillLower(P) { P.z = Z_HILL; P.dith = PX.SOFT; P.rect(0, 205, 480, 65, hillCol); P.dith = 0; }
	// how far a point is from the switchback road
	function roadDist(x, y) {
		var k, a, b, dx, dy, t, ex, ey, d = 1e9;
		for (k = 2; k < ROAD.length - 1; k++) {
			a = ROAD[k]; b = ROAD[k + 1]; dx = b[0] - a[0]; dy = b[1] - a[1];
			t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
			ex = a[0] + dx * t - x; ey = a[1] + dy * t - y; d = Math.min(d, ex * ex + ey * ey);
		}
		return Math.sqrt(d);
	}
	// the road: asphalt, the cutting above it catching the moon, the bank below in shadow, white posts on the outer
	// edge and barriers with red reflectors on the hairpins (the headlights pick these out), a path from the door
	function hillRoad(P, S) {
		var k, a, b, j, n, tt, w, x, y;
		P.z = Z_HILL;
		S.posts = []; S.refl = [];
		for (k = 2; k < ROAD.length - 1; k++) {
			a = ROAD[k]; b = ROAD[k + 1]; w = a[1] > 225 ? 3.4 : a[1] > 195 ? 2.6 : 2;
			P.line(a[0], a[1] - w / 2 - 1, b[0], b[1] - w / 2 - 1, 0x5e5c8c, 1);
			P.line(a[0], a[1] + w / 2 + 1, b[0], b[1] + w / 2 + 1, 0x0a0812, 1);
		}
		for (k = 2; k < ROAD.length - 1; k++) {
			a = ROAD[k]; b = ROAD[k + 1]; w = a[1] > 225 ? 3.4 : a[1] > 195 ? 2.6 : 2;
			P.line(a[0], a[1], b[0], b[1], 0x3a3352, w);
			P.line(a[0], a[1] - (w > 3 ? 1.4 : 1), b[0], b[1] - (w > 3 ? 1.4 : 1), 0x4e4668, 1);
		}
		for (k = 4; k < ROAD.length - 2; k++) {
			a = ROAD[k]; b = ROAD[k + 1];
			n = Math.floor(Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) / 11);
			for (j = 1; j < n; j++) { tt = j / n; x = Math.round(a[0] + (b[0] - a[0]) * tt); y = Math.round(a[1] + (b[1] - a[1]) * tt) + 3; P.px(x, y, 0x5a5678); P.px(x, y - 1, 0x2a2638); S.posts.push(x, y); }
		}
		var pins = [[6, 1], [9, -1], [12, 1], [15, -1]];
		for (k = 0; k < pins.length; k++) {
			a = ROAD[pins[k][0]]; j = pins[k][1];
			P.curve([a[0] - j * 6, a[1] + 5, a[0] + j * 3, a[1] + 1, a[0] - j * 2, a[1] - 5], 0x6e6a8e, 1);
			P.px(a[0] + j * 3, a[1] + 1, 0x8a2a3a); S.refl.push(a[0] + j * 3, a[1] + 1);
			P.px(a[0] - j * 4, a[1] + 4, 0x8a2a3a); S.refl.push(a[0] - j * 4, a[1] + 4);
		}
		// a path from the station's door down the slope toward us
		P.dith = PX.SOFT;
		P.rect(380, 160, 80, 100, function (px, py) {
			var t = (py - 160) / 100, c = 413 + Math.sin(t * 5) * 10 * t + t * 8, w2 = 4 + t * 10;
			return Math.abs(px + 0.5 - c) > w2 ? -1 : mix(0x2e2a48, 0x1c182a, clamp(t, 0, 1));
		});
		P.dith = 0;
	}
	// things to find on the slope: rock outcrops, gorse and heather, a line of telephone poles down to the town (one with
	// a lamp), a shepherd's stone hut with a sheep fold and sheep lying down
	function hillDetail(P, S) {
		var r = PX.rng(43), k, j, x, y, n, a, ang;
		P.z = Z_HILL + 1;
		var crops = [[88, 226], [206, 209], [372, 198], [452, 228], [282, 246], [40, 247]];
		for (k = 0; k < crops.length; k++) {
			n = 3 + (k % 3);
			for (j = 0; j < n; j++) {
				x = crops[k][0] + (r() - 0.5) * 10; y = crops[k][1] + (r() - 0.5) * 3;
				if (roadDist(x, y) < 5 || y < crest(x) + 3) { continue; }
				(function (cx, cy, w, h) {
					A.solid(P, [0x161424, 0x38365a, 0x6c6a92], function (Q) { Q.ellipse(cx, cy, w, h, 1); Q.rect(cx - w, cy, w * 2, h * 0.7, 1); }, { w: 18, h: 12, x: Math.round(cx) - 9, y: Math.round(cy) - 6, light: 1 });
					P.rect(cx - w + 1, cy + h * 0.7, w * 2, 1, 0x0a0812);
				})(x, y, 1.5 + r() * 2.5, 1.2 + r() * 1.4);
			}
		}
		for (k = 0; k < 56; k++) {
			x = 4 + r() * 472; y = crest(x) + 6 + r() * 84;
			if (y > 254 || roadDist(x, y) < 6 || (x > 396 && x < 434) || (x > 300 && x < 456 && y < 170) || (x > 300 && x < 380 && y > 196 && y < 232)) { continue; }
			(function (cx, cy, w, gorse) {
				var q;
				A.solid(P, [0x0a0912, 0x221e32, 0x4a4466], function (Q) { Q.ellipse(cx, cy, w, w * 0.55, 1); Q.ellipse(cx - w * 0.5, cy + 0.5, w * 0.6, w * 0.45, 1); }, { w: Math.ceil(w * 4 + 6), h: Math.ceil(w * 2 + 6), x: Math.round(cx - w * 2 - 3), y: Math.round(cy - w - 3), light: 1, hi: 1, lo: 0 });
				if (r() < 0.5) { for (q = 0; q < w - 1; q++) { P.px(cx + (r() - 0.5) * w * 1.4, cy - w * 0.3 + r() * w * 0.4, gorse ? 0xb8ae7c : 0xa880a8); } }
			})(x, y, 1.6 + r() * 2.4, r() < 0.55);
		}
		// the shepherd's hut and the fold, a little below the station
		x = 310; y = 214;
		A.solid(P, [0x1a1828, 0x3e3c5a, 0x6c6a90], function (Q) { Q.rect(x, y - 7, 15, 7, 1); }, { w: 20, h: 12, x: x - 2, y: y - 10, light: 1 });
		for (k = 0; k < 7; k++) { P.px(x + 1 + (k * 5) % 13, y - 6 + (k * 3) % 6, 0x2a2840); }
		P.poly([x - 1.5, y - 7, x + 4, y - 12, x + 11, y - 12, x + 16.5, y - 7], 0x15131f); P.line(x + 4, y - 12, x + 11, y - 12, 0x7472a0, 1); P.line(x - 1, y - 7, x + 4, y - 12, 0x4a4870, 1);
		P.rect(x + 10, y - 5, 3, 5, 0x0a0812);
		for (k = 0; k < 72; k++) {
			ang = k / 72 * Math.PI * 2; a = 350 + Math.cos(ang) * 21; j = 224 + Math.sin(ang) * 6;
			if (k > 14 && k < 21) { continue; }
			P.px(a, j - 1, Math.sin(ang) < 0 ? 0x6e6c92 : 0x55537a); P.px(a, j, 0x12101c);
		}
		S.sheep = [[342, 224, 1], [358, 222, -1], [364, 227, 1], [338, 220, -1], [380, 238, 1], [292, 236, -1], [348, 228, 1]];
		for (k = 0; k < S.sheep.length; k++) {
			(function (sx2, sy2) {
				A.solid(P, [0x6a6478, 0xc8c2c8, 0xf0ece4], function (Q) { Q.ellipse(sx2, sy2, 3, 1.8, 1); }, { w: 10, h: 7, x: Math.round(sx2) - 5, y: Math.round(sy2) - 3, light: 1 });
			})(S.sheep[k][0], S.sheep[k][1]);
			if (k > 1) { P.rect(S.sheep[k][0] + (S.sheep[k][2] > 0 ? 2 : -3), S.sheep[k][1] - 1, 2, 2, 0x1a1622); }
		}
		// telephone poles carrying the wire down to the town
		var poles = [];
		for (k = 0; k < 7; k++) { poles.push([Math.round(316 - k * 41.6), Math.round(166 + k * 11), Math.round(12 + k * 1.4)]); }
		for (k = 0; k < poles.length; k++) {
			x = poles[k][0]; y = poles[k][1]; n = poles[k][2];
			if (k) {
				a = poles[k - 1];
				P.curve([a[0] - 2, a[1] - a[2], (a[0] + x) / 2 - 2, (a[1] - a[2] + y - n) / 2 + 2.5, x - 2, y - n], 0x464470, 1);
				P.curve([a[0] + 2, a[1] - a[2], (a[0] + x) / 2 + 2, (a[1] - a[2] + y - n) / 2 + 2.5, x + 2, y - n], 0x3a3864, 1);
			}
		}
		a = poles[6]; P.curve([a[0] - 2, a[1] - a[2], a[0] - 30, a[1] - a[2] - 2, a[0] - 66, a[1] - a[2] - 8], 0x464470, 1);
		for (k = 0; k < poles.length; k++) {
			x = poles[k][0]; y = poles[k][1]; n = poles[k][2];
			P.rect(x, y - n, 1, n, 0x0a0812); P.px(x, y - n, 0x5a5880);
			P.rect(x - 2, y - n + 1, 5, 1, 0x14121e); P.px(x - 2, y - n, 0x8a88ac); P.px(x + 2, y - n, 0x8a88ac);
		}
		// a lamp on one of them, over the road
		x = poles[3][0]; y = poles[3][1] - poles[3][2] + 3;
		P.rect(x + 1, y, 3, 1, 0x14121e); P.px(x + 3, y + 1, 0xffe0a0);
		tintGlow(P, x + 3.5, y + 2, 6, 5, 0xc08040, 0.3, 1.5);
		P.shade([x + 1, y + 3, x + 6, y + 3, x + 11, poles[3][1] + 3, x - 4, poles[3][1] + 3], 0xffb060, 0.08);
		S.poleLamp = [x + 3, y + 1];
	}

	// a beacon's light on the mast (made out here so it keeps hold of nothing but its row)
	function beaconGlow(by) { return function (Q) { Q.glow(MASTX + 0.5, by + 0.5, 9, 9, 0xffffff, 1, 1.6); }; }

	// ------------------------------------------------------------------ the station: the building, the window, the
	// ON AIR sign, the dish, the mast with its beacons, the parked car
	function station(P, S) {
		var B = BLD, Wn = WIN, k, x, y, L, yT = P.top < -20 ? P.top + 16 : 6, wd;
		// guy wires to the mast first (behind everything)
		P.z = Z_HILL - 1;
		P.line(MASTX, yT + 40, 380, 160, 0x2a2440, 1, 0.6); P.line(MASTX, 90, 420, 158, 0x2a2440, 1, 0.6);
		// the mast: a lattice of two legs and zigzag bracing, lit along its left edge by the afterglow
		P.z = Z_MAST;
		function half(yy) { return 1.6 + 3.2 * (yy - yT) / (MASTG - yT); }
		for (y = yT; y < MASTG; y++) {
			wd = half(y);
			P.px(Math.round(MASTX - wd), y, 0x5e3e62); P.px(Math.round(MASTX + wd), y, 0x15121f);
			if (Math.round(MASTX + wd) - Math.round(MASTX - wd) > 3) { P.px(Math.round(MASTX - wd) + 1, y, 0x1c1828); }
		}
		for (y = yT + 4; y < MASTG - 6; y += 7) {
			P.line(MASTX - half(y), y, MASTX + half(y + 7), y + 7, (((y - yT) / 21) | 0) % 2 ? 0x6a3040 : 0x2a2436, 1);
			P.line(MASTX + half(y), y, MASTX - half(y + 7), y + 7, 0x1c1828, 1);
		}
		// platforms and aerials
		S.beacons = [yT, 56, 108];
		for (k = 1; k < 3; k++) { y = S.beacons[k] + 2; P.rect(MASTX - half(y) - 2, y, half(y) * 2 + 5, 1, 0x2a2436); }
		P.line(MASTX, yT - 6, MASTX, yT, 0x2a2436); P.rect(MASTX - 4, yT + 10, 3, 1, 0x3a3048); P.rect(MASTX + 2, yT + 14, 3, 1, 0x3a3048);
		P.rect(MASTX - 6, MASTG - 1, 13, 3, 0x2a2436); P.rect(MASTX - 6, MASTG - 1, 13, 1, 0x4a3e5c);
		S.beaconLights = [];
		for (k = 0; k < 3; k++) {
			S.beaconLights.push(P.light({ levels: 3, blend: true, col: 0xff3a3a, k: 0.55 }, beaconGlow(S.beacons[k])));
			P.rect(MASTX - 1, S.beacons[k] - 1, 2, 2, 0x5a1a22);
		}
		// a cable bridge from the roof to the mast
		P.line(B.x1 - 2, B.y0 + 6, MASTX - 3, B.y0 + 2, 0x1c1828, 1); P.line(B.x1 - 2, B.y0 + 7, MASTX - 3, B.y0 + 3, 0x2e2840, 1);
		// ---- the building
		P.z = Z_BLD;
		P.dith = PX.SOFT;
		P.rect(B.x0, B.y0, B.x1 - B.x0, B.gy - B.y0, function (px, py) {
			var t = (py - B.y0) / (B.gy - B.y0), c = mix(0x3a3452, 0x221e34, t), h = hash(px, py, 9);
			if (h < 0.07) { c = mix(c, 0x1c182c, 0.5); }
			return c;
		});
		// the seams of the wall panels
		for (x = B.x0 + 21; x < B.x1; x += 22) { if (x < WIN.x0 - 2 || x > WIN.x1 + 2) { P.rect(x, B.y0 + 1, 1, B.gy - B.y0 - 4, 0x1e1a30); } }
		P.rect(B.x0, B.y0 + 22, WIN.x0 - B.x0 - 2, 1, 0x1e1a30); P.rect(WIN.x1 + 2, B.y0 + 22, DOOR.x0 - WIN.x1 - 3, 1, 0x1e1a30); P.rect(DOOR.x1 + 1, B.y0 + 22, B.x1 - DOOR.x1 - 1, 1, 0x1e1a30);
		// the side wall in shadow, the parapet catching the sky
		P.poly([B.x1, B.y0, B.x1 + 8, B.y0 + 3, B.x1 + 8, B.gy - 2, B.x1, B.gy], 0x1a1628);
		P.rect(B.x0 - 2, B.y0 - 4, B.x1 - B.x0 + 4, 4, 0x2e2a44); P.rect(B.x0 - 2, B.y0 - 4, B.x1 - B.x0 + 4, 1, 0xb06a88); P.poly([B.x1 + 2, B.y0 - 4, B.x1 + 9, B.y0 - 1, B.x1 + 9, B.y0 + 3, B.x1 + 2, B.y0], 0x1e1a2e);
		P.rect(B.x0 - 2, B.y0, B.x1 - B.x0 + 4, 1, 0x26223a);
		P.dith = 0;
		// the downpipe, a vent, the plinth
		P.rect(B.x0 + 3, B.y0, 2, B.gy - B.y0, 0x1a1628); P.rect(B.x0 + 4, B.y0, 1, B.gy - B.y0, 0x3e3858);
		P.rect(B.x0, B.gy - 3, B.x1 - B.x0, 3, 0x1a1628);
		P.rect(398, B.y0 + 28, 4, 3, 0x1a1628); P.rect(398, B.y0 + 29, 4, 1, 0x3a3456);
		// on the roof: the dish (lit by the afterglow on its face) and an air unit
		y = B.y0 - 4;
		P.rect(338, y - 7, 2, 7, 0x2a2638); P.rect(334, y - 1, 10, 1, 0x2a2638);
		P.poly(rotEllipse(336, y - 11, 7.5, 3.4, -0.55, 18), 0x2a2840);
		P.poly(rotEllipse(335.6, y - 11.6, 6.6, 2.6, -0.55, 18), 0x9a8eae);
		P.poly(rotEllipse(334.8, y - 12.4, 4, 1.2, -0.55, 12), 0xc8a8b8);
		P.line(336.5, y - 10.5, 330, y - 18, 0x3a3650, 1); P.rect(329, y - 20, 2, 2, 0x4a4460);
		P.rect(398, y - 7, 18, 7, 0x3a3652); P.rect(398, y - 7, 18, 1, 0x7a6e94); for (k = 0; k < 5; k++) { P.rect(400 + k * 3, y - 5, 1, 4, 0x26223a); }
		// ---- the studio window: the room inside, warm
		P.z = Z_IN;
		P.grad(Wn.x0, Wn.y0, Wn.x1 - Wn.x0, Wn.y1 - Wn.y0, [[0, 0xc87848], [0.5, 0xe89c5a], [1, 0xa85c38]]);
		P.dith = PX.SOFT;
		P.each(function (px, py, c) { var dx = (px + 0.5 - Wn.x0 - 52) / 30, dy = (py + 0.5 - Wn.y0 - 3) / 20, dd = dx * dx + dy * dy; return dd >= 1 ? -1 : mix(c, 0xffe0a0, 0.55 * Math.pow(1 - dd, 1.4)); }, Wn.x0, Wn.y0, Wn.x1 - Wn.x0, Wn.y1 - Wn.y0);
		P.dith = 0;
		x = Wn.x0; y = Wn.y0;
		// foam panels on the back wall, a clock, a poster, a pendant lamp, the record shelves
		// (the wall behind the mic and the presenter's head is left bare, so both read against it)
		for (k = 0; k < 3; k++) { P.rect(x + 2 + k * 6, y + 2, 5, 6, 0x7a3c2a); P.rect(x + 2 + k * 6, y + 2, 5, 1, 0x9a5236); P.px(x + 4 + k * 6, y + 4, 0x6a3222); P.px(x + 3 + k * 6, y + 6, 0x6a3222); }
		P.circle(x + 30.5, y + 4.5, 2.2, 0xf4e6c8); P.px(x + 30, y + 3, 0x3a2a2a); P.px(x + 30, y + 4, 0x3a2a2a); P.px(x + 31, y + 4, 0x3a2a2a);
		P.rect(x + 21, y + 1, 6, 8, 0x2a4a6a); P.rect(x + 22, y + 2, 4, 3, 0xe8b04a); P.rect(x + 22, y + 6, 4, 1, 0xf4e6c8);
		P.line(x + 52, y, x + 52, y + 2, 0x3a2a2a); P.poly([x + 49.5, y + 4.5, x + 50.5, y + 2, x + 53.5, y + 2, x + 54.5, y + 4.5], 0x2a4a5a); P.rect(x + 51, y + 4, 3, 1, 0xfff4cc);
		for (k = 0; k < 2; k++) { P.rect(x + 55, y + 6 + k * 6, 9, 1, 0x5a3424); }
		for (k = 0; k < 16; k++) { P.rect(x + 55 + (k % 8) + (k > 7 ? 0 : 0), y + 1 + (k > 7 ? 6 : 0), 1, 5, [0xc83a3a, 0x2a5a8a, 0xe8c050, 0x3a7a5a, 0x1a1a22, 0xd87040, 0x8a4a9a, 0xe8e0d0][(k * 5) % 8]); }
		P.rect(x + 55, y + 13, 9, 5, 0x5a3424); P.rect(x + 56, y + 14, 3, 3, 0x2a2228); P.rect(x + 60, y + 14, 3, 3, 0x2a2228); P.px(x + 57, y + 15, 0x8a8a9a); P.px(x + 61, y + 15, 0x8a8a9a);
		// the desk, its top catching the lamp
		P.z = Z_DESK;
		P.rect(x, y + 18, Wn.x1 - Wn.x0, Wn.y1 - Wn.y0 - 18, 0x3e2418); P.rect(x, y + 18, Wn.x1 - Wn.x0, 1, 0x9a6a44); P.rect(x, y + 19, Wn.x1 - Wn.x0, 1, 0x5a3424);
		// two turntables and the mixer between the second and the presenter
		for (k = 0; k < 2; k++) {
			var tx = x + 1 + k * 14;
			P.rect(tx, y + 15, 13, 3, 0x2a2a34); P.rect(tx, y + 15, 13, 1, 0x8a8a98); P.rect(tx, y + 17, 13, 1, 0x1a1a22);
			P.ellipse(tx + 6, y + 14.6, 5, 1.3, 0x121016); P.px(tx + 6, y + 14, 0xc83a3a);
			P.rect(tx + 11, y + 13, 1, 2, 0x9a9aa8);
		}
		S.tt = [[x + 7, y + 14], [x + 21, y + 14]];
		P.rect(x + 30, y + 14, 8, 4, 0x2a2a34); P.rect(x + 30, y + 14, 8, 1, 0x7a7a88);
		for (k = 0; k < 3; k++) { P.px(x + 31 + k * 2, y + 15, 0xd8d8e0); }
		P.rect(x + 31, y + 10, 6, 4, 0x1a1a22); P.rect(x + 31, y + 10, 6, 1, 0x4a4a58);
		S.meter = [x + 32, x + 35, y + 13];
		// the mic on its boom arm
		P.z = Z_DESK + 1;
		P.line(x + 32, y, x + 36, y + 4, 0x2a2a34, 1);
		P.rect(x + 36, y + 5, 2, 4, 0x3a3a48); P.rect(x + 37, y + 6, 1, 2, 0x8a8a98); P.rect(x + 36, y + 8, 2, 1, 0xc8c8d4); P.px(x + 37, y + 8, 0xe8e8f0);
		// the frame, the sill
		P.z = Z_BLD;
		P.rect(Wn.x0 - 2, Wn.y0 - 2, Wn.x1 - Wn.x0 + 4, 2, 0x26223a); P.rect(Wn.x0 - 2, Wn.y0, 2, Wn.y1 - Wn.y0, 0x26223a); P.rect(Wn.x1, Wn.y0, 2, Wn.y1 - Wn.y0, 0x1e1a30);
		P.rect(Wn.x0 - 3, Wn.y1, Wn.x1 - Wn.x0 + 6, 2, 0x8a7e9e); P.rect(Wn.x0 - 3, Wn.y1 + 2, Wn.x1 - Wn.x0 + 6, 1, 0x2a2640);
		// the warmth of the room on the wall round the window
		tintGlow(P, (Wn.x0 + Wn.x1) / 2, (Wn.y0 + Wn.y1) / 2 + 2, 54, 30, 0xa85a3c, 0.45, 1.3);
		// ---- the door, the step, the porch lamp, the ON AIR sign (dark here; a variant lights it)
		P.rect(DOOR.x0, DOOR.y0, DOOR.x1 - DOOR.x0, B.gy - DOOR.y0, 0x22304a); P.rect(DOOR.x0 - 1, DOOR.y0 - 1, DOOR.x1 - DOOR.x0 + 2, 1, 0x26223a);
		P.rect(DOOR.x0 + 3, DOOR.y0 + 3, 8, 7, 0xd8904e); P.rect(DOOR.x0 + 3, DOOR.y0 + 3, 8, 1, 0xa86a3a); P.px(DOOR.x1 - 3, DOOR.y0 + 15, 0xd8c070);
		P.rect(DOOR.x0 + 1, DOOR.y0 + 13, 12, 1, 0x223044); P.rect(DOOR.x0 + 1, DOOR.y0 + 20, 12, 1, 0x223044);
		P.rect(DOOR.x0 - 4, B.gy, DOOR.x1 - DOOR.x0 + 10, 3, 0x4a4462); P.rect(DOOR.x0 - 4, B.gy, DOOR.x1 - DOOR.x0 + 10, 1, 0x8a7e9e);
		P.rect(LAMP[0] - 1, LAMP[1] - 1, 3, 2, 0x1a1828); P.rect(LAMP[0] - 1, LAMP[1] + 1, 3, 1, 0xffe8b0);
		tintGlow(P, LAMP[0] + 0.5, LAMP[1] + 3, 14, 13, 0xb86a38, 0.45, 1.5);
		P.shade([DOOR.x0 - 6, B.gy + 3, DOOR.x1 + 8, B.gy + 3, DOOR.x1 + 14, B.gy + 20, DOOR.x0 - 12, B.gy + 20], 0xffb860, 0.08);
		P.rect(401, B.y0 + 1, 25, 9, 0x141220); P.rect(402, B.y0 + 2, 23, 7, 0x341820);
		text(P, "ON AIR", 404, B.y0 + 3, 0x5a2430);
		// the window's light on the ground in front
		P.z = Z_HILL;
		P.shade([Wn.x0 - 2, B.gy + 1, Wn.x1 + 2, B.gy + 1, Wn.x1 + 8, B.gy + 12, Wn.x0 - 6, B.gy + 12], 0xffa860, 0.08);
		P.shade([Wn.x0 - 6, B.gy + 12, Wn.x1 + 8, B.gy + 12, Wn.x1 + 16, B.gy + 30, Wn.x0 - 14, B.gy + 30], 0xffa860, 0.04);
		// ---- the parked car, its roof holding the sky
		P.z = Z_PARK;
		x = 288; y = B.gy - 1;
		P.ellipse(x + 13, y + 1, 15, 1.6, 0x14111e);
		A.solid(P, [0x1a2234, 0x2a3a52, 0x4a5a78], function (Q) { Q.poly([x, y, x + 1, y - 5, x + 5, y - 6, x + 8, y - 10, x + 19, y - 10, x + 23, y - 6, x + 26, y - 5, x + 26, y], 1); }, { light: 0 });
		P.poly([x + 9, y - 9, x + 15, y - 9, x + 15, y - 6, x + 6.5, y - 6], 0x4a3a5e); P.poly([x + 16, y - 9, x + 18.5, y - 9, x + 21.5, y - 6, x + 16, y - 6], 0x3a3054);
		P.line(x + 8, y - 10, x + 19, y - 10, 0xb06a86, 1); P.px(x + 10, y - 8, 0x8a5a7a);
		P.line(x + 1, y - 4, x + 25, y - 4, 0x6a5a86, 1);
		P.px(x + 25, y - 3, 0x8a2a30); P.px(x, y - 3, 0x9a9a8a);
		P.circle(x + 5, y, 2.2, 0x0e0c14); P.circle(x + 21, y, 2.2, 0x0e0c14); P.px(x + 5, y, 0x4a4660); P.px(x + 21, y, 0x4a4660);
	}

	// the ON AIR sign lit, as a variant of the finished picture
	function onAirVariant(Q) {
		var y = BLD.y0;
		Q.glow(413.5, y + 5.5, 30, 16, 0xff3040, 0.38, 1.6);
		Q.rect(401, y + 1, 25, 9, 0x3a1a24); Q.rect(402, y + 2, 23, 7, 0xe8303a); Q.rect(402, y + 2, 23, 1, 0xff7a6a);
		text(Q, "ON AIR", 404, y + 3, 0xfff0e8);
		Q.shade([396, BLD.gy, 432, BLD.gy, 440, BLD.gy + 10, 390, BLD.gy + 10], 0xff4050, 0.1);
	}

	// ------------------------------------------------------------------ the near ground: a dark grassy edge with the
	// station's signpost (a tall frame shows more of it: the path, stones, grass heads catching the window light, a
	// fence and an open gate)
	function near(P, S) {
		var x, k, r = PX.rng(51), y, j, h, bend, n, c, warm;
		P.z = Z_FG;
		P.dith = PX.SOFT;
		P.rect(0, 246, 480, P.bot - 246, function (px, py) {
			var t = Math.round(fgTop(px)), d = py - t;
			if (d < 0) { return -1; }
			if (d === 0) { return 0x3e3a60; }
			return mix(0x1e1a30, 0x0e0c16, clamp(d / 70, 0, 1));
		});
		P.dith = 0;
		// the signpost
		x = 444; y = Math.round(fgTop(444)) + 7;
		P.rect(x, y - 30, 2, 30, 0x1a1420); P.px(x + 1, y - 30, 0x5a5878);
		P.poly([x - 9, y - 33, x + 12, y - 33, x + 12, y - 25, x - 9, y - 25, x - 13, y - 29], 0x8a8298);
		P.rect(x - 9, y - 33, 21, 1, 0xb4aec8); P.rect(x - 9, y - 25, 21, 1, 0x4a4660);
		text(P, "RADIO", x - 7, y - 31, 0x2a2436);
		tintGlow(P, x, y - 29, 16, 8, 0xb87a48, 0.18, 1.2);
		if (P.bot > 280) {
			// the path coming toward us, and stones along it
			P.dith = PX.SOFT;
			P.rect(360, 258, 120, P.bot - 258, function (px, py) {
				var t = (py - 258) / (P.bot - 258), cc = 412 + Math.sin(t * 3) * 14 * t, w = 12 + t * 30;
				return Math.abs(px + 0.5 - cc) > w ? -1 : mix(0x262238, 0x181424, t);
			});
			P.dith = 0;
			for (k = 0; k < 10; k++) {
				y = 268 + k * 11 + r() * 4; x = 412 + Math.sin((y - 258) / (P.bot - 258) * 3) * 14 * (y - 258) / (P.bot - 258) + (r() - 0.5) * 34;
				(function (cx, cy, w) {
					A.solid(P, [0x12101c, 0x2e2a40, 0x5a5678], function (Q) { Q.ellipse(cx, cy, w, 1.6 + w * 0.2, 1); }, { w: Math.ceil(w * 2 + 6), h: 10, x: Math.round(cx - w - 3), y: Math.round(cy) - 5, light: 1 });
				})(x, y, 3 + r() * 4);
			}
			// an old post-and-wire fence running down the slope, and its gate standing open by the path
			var posts = [[236, 266, 22], [270, 284, 25], [304, 302, 28], [338, 320, 31]];
			for (k = 0; k < posts.length; k++) {
				x = posts[k][0]; y = posts[k][1]; h = posts[k][2];
				if (k) { P.line(posts[k - 1][0] + 1, posts[k - 1][1] - posts[k - 1][2] + 4, x + 1, y - h + 4, 0x3a3656, 1); P.line(posts[k - 1][0] + 1, posts[k - 1][1] - posts[k - 1][2] + 12, x + 1, y - h + 12, 0x34304e, 1); }
				P.rect(x, y - h, 3, h, 0x14111c); P.rect(x, y - h, 1, h, 0x46426a); P.rect(x, y - h, 3, 1, 0x6a6890);
			}
			x = 341; y = 320;
			for (k = 0; k < 5; k++) { P.line(x, y - 29 + k * 6, x + 30, y - 22 + k * 5.6, k ? 0x2a2434 : 0x3a3446, 2); P.line(x, y - 30 + k * 6, x + 30, y - 23 + k * 5.6, 0x6a6690, 1); }
			P.line(x, y - 5, x + 30, y - 22, 0x2a2434, 2); P.rect(x + 29, y - 24, 3, 26, 0x1a1622); P.rect(x + 29, y - 24, 1, 26, 0x5a5880);
			// tall grass close to us: heads near the path catch the window's light, the rest the moon's
			for (k = 0; k < 16; k++) {
				x = [226, 252, 300, 330, 372, 384, 448, 462, 470, 210, 280, 360, 452, 196, 318, 474][k]; y = [350, 296, 330, 290, 350, 300, 322, 360, 300, 330, 362, 330, 284, 300, 352, 340][k];
				warm = Math.abs(x - 415) < 64; n = 6 + (k % 3) * 2;
				for (j = 0; j < n; j++) {
					h = 12 + r() * 20; bend = (r() - 0.35) * h * 0.4; c = x + j - n / 2;
					P.curve([c, y, c + bend * 0.3, y - h * 0.6, c + bend, y - h], j % 3 ? 0x0c0a14 : 0x262036, 1);
					if (j % 2 === 0) { P.line(c + bend, y - h, c + bend + 0.6, y - h - 3, warm ? 0xc8986a : 0x6a6894, 1); }
				}
			}
		}
	}

	// ------------------------------------------------------------------ sprites: the presenter, the cat, the owl
	var SKIN = [0x8a4a38, 0xc8805e, 0xecb088], HOOD = [0x123036, 0x1f4c52, 0x3e7a78], HAIR = [0x1a1216, 0x2e2026, 0x4a3438];
	var LOOK = { skin: SKIN, top: HOOD, sleeve: 1, hair: HAIR, style: "short", size: 3.1, light: 1 };
	// poses: torso joints (window coordinates), the far arm, and the head
	var POSE = {
		lean: { head: [48.5, 6.4], sh: [47.6, 11.6], hip: [45.6, 21], face: -1, armF: [52, 4.6, 49.6, 3.8] },
		sit: { head: [43.6, 6], sh: [44.6, 11.4], hip: [45.6, 21], face: -1, armF: [46.4, 17, 41.6, 18] },
		reach: { head: [38.8, 7.4], sh: [40.6, 12.2], hip: [45.6, 21], face: -1, armF: [43, 17, 39, 18] },
		mic: { head: [39.8, 7.2], sh: [41.8, 12], hip: [45.6, 21], face: -1, armF: [44, 17, 40, 18] }
	};
	var ARMS = { behind: [53.4, 5.4, 50.6, 4.2], rest: [44, 17.4, 37.6, 17.4], reach: [34.5, 15, 25, 14.5], lift: [34.5, 14, 25, 12.5], fader: [42.4, 16.6, 35, 15.2], talk: [44, 16.2, 41, 12.4] };
	function phones(Q, hx, hy) {
		Q.curve([hx + 1.4, hy + 0.2, hx + 0.6, hy - 3.6, hx - 1.8, hy - 2.6], 0x1a1a22, 1);
		Q.ellipse(hx + 1.2, hy + 0.6, 1.4, 1.9, 0x1a1a22); Q.px(hx + 1, hy, 0x6a6a7a);
	}
	// a sprite painted on a 64 x 25 window-sized surface, then cut to what was painted (.x, .y: where the cut starts)
	function trimmed(P, fn) { var Q = new PX.Surface(64, 25, 0, 0); fn(Q); return P.sprite(Q.trim()); }
	function presenterSprites(P, S) {
		var T = S.dj = { body: {}, head: {}, arm: {} }, k;
		Object.keys(POSE).forEach(function (n) {
			var J = POSE[n];
			T.body[n] = trimmed(P, function (Q) { A.person(Q, J, LOOK, "armF torso"); });
			T.head[n] = trimmed(P, function (Q) { A.person(Q, J, LOOK, "head"); phones(Q, J.head[0], J.head[1]); });
		});
		Object.keys(ARMS).forEach(function (n) {
			var J = { head: POSE.sit.head, sh: n === "behind" ? POSE.lean.sh : n === "reach" || n === "lift" ? POSE.reach.sh : POSE.sit.sh, hip: POSE.sit.hip, face: -1, armN: ARMS[n] };
			if (n === "talk") { J.sh = POSE.mic.sh; }
			T.arm[n] = trimmed(P, function (Q) { A.person(Q, J, LOOK, "armN"); });
		});
	}

	// The cat on the step, a ginger tabby with a white chest, sitting facing left. 14 x 14, paws on row 13.
	var CAT = [0x6a2e16, 0xc0642a, 0xf09a4c];
	function catBody(Q, breathe) {
		A.solid(Q, CAT, function (L) {
			L.ellipse(8.6, 10, 4, 3.2 + breathe * 0.5, 1); L.ellipse(5.6, 8.2, 2.8, 3.8, 1);
			L.rect(3.6, 9, 1.6, 4.6, 1); L.rect(5.4, 9.4, 1.4, 4.2, 1);
		}, { w: 14, h: 14, light: 0 });
		Q.rect(4, 7, 2, 5, 0xf2e2d0); Q.px(3, 13, 0xf2e2d0); Q.px(4, 13, 0xf2e2d0); Q.px(6, 13, 0xe2d2c0);
		Q.px(9, 8, 0x8a3e1a); Q.px(10, 9, 0x8a3e1a); Q.px(11, 11, 0x8a3e1a);
	}
	function catHead(Q, v) {
		// v: 0 looking ahead, 1 an ear flicked back, 2 looking up at the moths, 3 head down grooming a raised paw
		var hx = v === 3 ? 4.4 : 4.6, hy = v === 2 ? 3 : v === 3 ? 5.6 : 3.6, up = v === 2 ? -0.8 : 0;
		A.solid(Q, CAT, function (L) {
			L.circle(hx, hy, 2.6, 1);
			L.poly([hx - 2.4, hy - 1.2, hx - 2.2 + up, hy - 4, hx - 0.4, hy - 2.2], 1);
			if (v === 1) { L.poly([hx + 0.6, hy - 2.2, hx + 3.6, hy - 3, hx + 2.6, hy - 0.8], 1); } else { L.poly([hx + 0.4, hy - 2.4, hx + 1.8 + up, hy - 4.6, hx + 2.6, hy - 1.2], 1); }
			if (v === 3) { L.rect(2.6, 6.6, 1.6, 3, 1); }
		}, { w: 14, h: 15, y: -1, light: 0 });
		Q.px(Math.round(hx - 2.4), Math.round(hy + 0.6), 0xf2e2d0); Q.px(Math.round(hx - 1.6), Math.round(hy + 1.4), 0xf2e2d0);
		if (v !== 3) { Q.px(Math.round(hx - 1.2), Math.round(hy - 0.6 + up * 0.5), 0xd8e070); }
		Q.px(Math.round(hx - 2.8), Math.round(hy + 0.4), 0xd88a8a);
		Q.px(Math.round(hx - 1.4), Math.round(hy - 2.6), 0x8a3e1a);
	}
	function catTail(Q, v) {
		// the tail curled round on the step; v moves its tip: 0 down, 1 lifted, 2 curled up
		var tip = [[1.2, 13.4], [1, 11.4], [2.2, 10.4]][v];
		Q.curve([11.6, 12.4, 8, 13.6, 3.6, 13.6, tip[0], tip[1]], CAT[1], 1.6);
		Q.px(Math.round(tip[0]), Math.round(tip[1]), 0x6a2e16);
	}
	// a barn owl, pale against the dusk; 20 x 14 facing right; wing 0 up (showing the white underside), 1 level, 2 down
	function owl(Q, wing) {
		var BUFF = 0xc89a66, BUFF2 = 0x9a7048, WHITE = 0xf2eadc, SH = 0xb8a89a;
		if (wing === 0) { Q.poly([7, 6.4, 11, 6.4, 9.4, 1.2, 7.6, 0.4, 5.6, 1, 4.6, 2.6], SH); Q.poly([8, 6.4, 12, 6.4, 10.6, 0.8, 8.8, 0.2, 7, 1.2], WHITE); Q.px(8, 0, 0x8a7a70); Q.px(10, 0, 0x8a7a70); }
		Q.ellipse(9, 7.4, 4.4, 2.3, WHITE); Q.ellipse(9, 6.6, 4.2, 1.6, BUFF);
		Q.poly([4.8, 6.6, 2, 6.8, 2.2, 8.4, 4.8, 8.2], BUFF);
		Q.circle(14.2, 6.4, 2.6, BUFF); Q.ellipse(15.2, 6.8, 1.6, 2.1, WHITE); Q.px(15, 6, 0x1a1418); Q.px(16, 8, 0xd8c0a0);
		if (wing === 1) { Q.poly([6.4, 6.4, 12, 6.2, 8.6, 4.6, 4.2, 3.6, 1, 4.2, 2.4, 5.4], BUFF); Q.line(1.6, 4.4, 8.6, 4.8, BUFF2, 1); Q.px(1, 4, 0x8a6a48); }
		if (wing === 2) { Q.poly([7, 7.4, 12, 7.4, 10.4, 11.6, 8.4, 13.4, 6.4, 12.6, 5.6, 10.6], BUFF); Q.line(8, 8.4, 8.2, 12.6, BUFF2, 1); Q.px(8, 13, 0x8a6a48); }
	}
	function sprites(P, S) {
		var k;
		presenterSprites(P, S);
		S.cat = { body: [0, 1].map(function (b) { return P.sprite(14, 14, function (Q) { catBody(Q, b); }); }), head: [0, 1, 2, 3].map(function (v) { var Q = new PX.Surface(14, 15, 0, -1); catHead(Q, v); return P.sprite(Q); }), tail: [0, 1, 2].map(function (v) { return P.sprite(14, 14, function (Q) { catTail(Q, v); }); }) };
		S.owl = [0, 1, 2].map(function (w) { return P.sprite(20, 14, function (Q) { owl(Q, w); }); });
		S.onAir = P.variant(onAirVariant);
		// a small car seen from the side, facing right, its roof catching the moon
		S.car = P.sprite(11, 5, function (Q) {
			A.solid(Q, [0x0c0a14, 0x221e34, 0x56527a], function (L) { L.poly([0, 4.8, 0, 2.6, 2.6, 2, 3.8, 0.2, 7.2, 0.2, 8.8, 2, 11, 2.6, 11, 4.8], 1); }, { w: 11, h: 5, light: 1 });
			Q.rect(4, 1, 2, 1, 0x3a3a5e); Q.rect(7, 1, 1, 1, 0x34345a); Q.px(2, 4, 0x060408); Q.px(8, 4, 0x060408);
		});
		// grass along the near edge that the wind moves
		S.grass = [];
		for (k = 0; k < 9; k++) { S.grass.push(30 + k * 52 + (k * 37) % 23); }
	}

	// ------------------------------------------------------------------ the motion
	// Glints on the river: each one sits on a pixel of water that shows (painted at depth z and not covered), brightens and
	// fades, then moves to another. The river is a thin winding line, so scattering glints over a box would miss it.
	function glints(R, z, n, cols) {
		var zb = R.zb, ib = R.ib, rows = R.bot - R.top, wx = [], wy = [], x, y, k, m;
		for (y = 0; y < rows; y++) { for (x = 0; x < 480; x++) { if (zb[y * 480 + x] === z) { wx.push(x); wy.push(y); } } }
		m = wx.length;
		var gi = new Int32Array(n), gp = new Float32Array(n), gs = new Float32Array(n), c0 = R.col(cols[0]), c1 = R.col(cols[1]);
		for (k = 0; k < n; k++) { gi[k] = (R.rnd() * m) | 0; gp[k] = R.rnd() * 6.2832; gs[k] = 0.7 + R.rnd() * 0.9; }
		return {
			draw: function (dt) {
				var k, v, i;
				if (!m) { return; }
				for (k = 0; k < n; k++) {
					gp[k] += dt * gs[k];
					if (gp[k] >= 6.2832) { gp[k] -= 6.2832; gi[k] = (R.rnd() * m) | 0; }
					v = Math.sin(gp[k]); if (v < 0.35) { continue; }
					i = wy[gi[k]] * 480 + wx[gi[k]];
					ib[i] = v > 0.8 ? c0 : c1;
					if (v > 0.6 && wx[gi[k]] < 479 && zb[i + 1] === z) { ib[i + 1] = c1; }
				}
			}
		};
	}
	function start(R, S) {
		var k, q;
		var wind = FX.wind(R, { base: 0.25, gust: 0.7, speed: 0.6 });
		var grass = FX.grass(R, { x0: 0, x1: 480, y: function (x) { return Math.round(fgTop(x)) + 1; }, n: 120, h: [3, 9], cols: [0x0e0c16, 0x1c1828, 0x2a2238], z: Z_FG + 1, wind: wind, seed: 61, sway: 0.7 });
		var twinkle = FX.twinkle(R, S.stars, { cols: [0x9a9ac8, 0xe8ecff, 0xffffff], speed: 0.8, z: 1, rest: 0.1 });
		// town lights: a few of them wink, as cars and curtains pass
		var town = S.town, tdim = R.col(0x6a4a50), townOn = [];
		for (k = 0; k < town.length; k++) { townOn.push(R.col(town[k][2])); }
		var motes = FX.motes(R, { x0: LAMP[0] - 10, y0: LAMP[1] - 8, x1: LAMP[0] + 10, y1: LAMP[1] + 8, n: 5, cols: [0xd8c0a0, 0xfff0d0], speed: 14, z: Z_CAT });
		var motes2 = FX.motes(R, { x0: WIN.x0 + 4, y0: WIN.y0 - 6, x1: WIN.x1 - 4, y1: WIN.y0 + 8, n: 4, cols: [0xc8a888, 0xf4e0c0], speed: 10, z: Z_BLD });
		var river = glints(R, Z_RIVER, Math.round(14 * (0.5 + 0.5 * R.life)), [0xf0a0b0, 0xd87090]);
		var beaconOn = R.col(0xff4848), beaconOff = R.col(0x6a1a22);
		// fireflies low over the hill grass, and more close to us in a tall frame
		var flies = FX.motes(R, { x0: 0, y0: 206, x1: 480, y1: 254, n: 16, cols: [0x6a7a3a, 0xe4f48a], speed: 3, blink: true, z: Z_HILL + 2 });
		var flies2 = R.bot > 300 ? FX.motes(R, { x0: 180, y0: 268, x1: 480, y1: R.bot - 8, n: 9, cols: [0x6a7a3a, 0xe4f48a], speed: 4, blink: true, z: Z_FG + 2 }) : null;
		// two of the sheep lift their heads now and then
		var sheepHead = R.col(0x1a1622), sheepT = [3, 7], sheepUp = [0, 0];

		// ---- the presenter. Idle: leaning back, hands behind the head, nodding to the music. Every 25-40 s: sits up,
		// reaches over, lifts the tone arm back to the start of the record and lowers it, brings the fader up, leans in to
		// the mic while ON AIR lights, talks, and leans back again.
		var oIn = { z: Z_IN + 1 }, oArm = { z: Z_DESK + 2 }, oCat = { z: Z_CAT }, oOwlR = { z: Z_HILL - 2 }, oOwlL = { z: Z_HILL - 2, flip: true };
		var D = S.dj, dj = { t: 0, next: 6, beat: -1 }, arm = { u: 0 }, lean = 0, onAir = 0, ttAng = [0, 2], arming = 0;
		var steel = R.col(0xb8b8c8), label = [R.col(0xc83a3a), R.col(0xe8c050)], green = R.col(0x5ad070), amber = R.col(0xffc040), red = R.col(0xff4040);
		function djDraw(dt, t) {
			var b = dj.beat, pose = "lean", a = "behind", nod = 0, x = WIN.x0, y = WIN.y0, k, h, ax, ay, ex, ey, lift = 0, sp, hdx;
			// 11: every 25 to 40 s from the start of one cue to the start of the next
			dj.next -= dt;
			if (b < 0) { if (dj.next <= 0) { dj.beat = 0; b = 0; dj.next = 25 + R.rnd() * 15; } }
			else { dj.beat += dt; b = dj.beat; }
			// the tone arm creeps toward the label while the record plays; the beat puts it back at the edge
			arming = Math.min(1, arming + dt / 34);
			if (b >= 0) {
				if (b < 0.8) { pose = "sit"; a = "rest"; }
				else if (b < 1.6) { pose = "reach"; a = "reach"; }
				else if (b < 2.8) { pose = "reach"; a = "lift"; lift = 1; arming = 1 - PX.ease.io((b - 1.6) / 1.2); }
				else if (b < 3.4) { pose = "reach"; a = "reach"; arming = 0; }
				else if (b < 4.2) { pose = "sit"; a = "fader"; }
				else if (b < 11.6) { pose = "mic"; a = (b > 5.5 && b < 10 && Math.sin(b * 2.3) > 0.2) ? "talk" : "fader"; nod = Math.sin(b * 9) > 0.3 ? 1 : 0; }
				else if (b < 12.6) { pose = "sit"; a = "rest"; }
				else { dj.beat = -1; }
				onAir = b > 4.2 && b < 11.6 ? (b < 4.55 ? (Math.sin(b * 70) > 0 ? 1 : 0) : 1) : 0;
			} else {
				nod = Math.sin(t * 7.2) > 0.55 ? 1 : 0;
				onAir = 0;
			}
			if (SSO.mic) {
				onAir = SSO.mic.level > .05 ? 1 : 0;
				if (onAir) { pose = "mic"; a = "talk"; nod = SSO.mic.level > .55 ? 1 : 0; }
				else if (pose === "mic") { pose = "sit"; a = "rest"; }
			}
			sp = D.body[pose]; R.spr(sp, x + sp.x, y + sp.y, oIn);
			sp = D.head[pose]; R.spr(sp, x + sp.x, y + sp.y + nod, oIn);
			// the turntables turning: the label's mark goes round
			for (k = 0; k < 2; k++) {
				ttAng[k] += dt * 3.5;
				R.px(S.tt[k][0] + Math.round(Math.cos(ttAng[k]) * 1.6), S.tt[k][1] + (Math.sin(ttAng[k]) > 0 ? 1 : 0), label[k], Z_DESK + 1);
			}
			// the tone arm on the second turntable: pivot at its back right corner
			// lifted, its head rides in the hand (a row up) as it eases back to the edge; the arm follows by a pixel
			ex = S.tt[1][0] + 4.6 - arming * 2.6; ey = S.tt[1][1] + 0.2 - lift * 1.8;
			hdx = pose === "reach" ? Math.round(ex) - x - 25 : 0;
			R.line(S.tt[1][0] + 6, S.tt[1][1] - 1, ex, ey, steel, Z_DESK + 1);
			sp = D.arm[a]; R.spr(sp, x + sp.x + hdx, y + sp.y, oArm);
			// level meters: busy while a record plays, jumping when the fader comes up
			for (k = 0; k < 2; k++) {
				h = SSO.mic ? Math.round(SSO.mic.level * 4) : 1 + Math.round((noise(t * 6, k * 3, 4) * 0.8 + (b > 3.4 && b < 4.6 ? 0.5 : 0)) * 3);
				R.rect(S.meter[k], S.meter[2] - h + 1, 1, h, green, Z_DESK + 1);
				if (h > 2) { R.px(S.meter[k], S.meter[2] - 2, amber, Z_DESK + 1); }
				if (h > 3) { R.px(S.meter[k], S.meter[2] - 3, red, Z_DESK + 1); }
			}
			R.fade(S.onAir, onAir);
		}

		// ---- the cat: breathes, flicks its tail and an ear, looks up at the moths, now and then washes a paw
		var C = S.cat, cat = { tail: 0, tailT: 3, ear: 0, earT: 6, look: 0, lookT: 14, groom: 0, groomT: 45 }, CX = 416, CY = BLD.gy - 13;
		function catDraw(dt, t) {
			var c = cat, head = 0, tail = 0, br = Math.sin(t * 2.1) > 0.4 ? 1 : 0;
			c.tailT -= dt; c.earT -= dt; c.lookT -= dt; c.groomT -= dt;
			if (c.tailT <= 0) { c.tail = 0.7; c.tailT = 2.5 + R.rnd() * 4; }
			if (c.earT <= 0) { c.ear = 0.25; c.earT = 6 + R.rnd() * 7; }
			if (c.lookT <= 0 && c.groom <= 0) { c.look = 3 + R.rnd() * 3; c.lookT = 14 + R.rnd() * 16; }
			if (c.groomT <= 0 && c.look <= 0) { c.groom = 4 + R.rnd() * 2; c.groomT = 40 + R.rnd() * 35; }
			c.tail = Math.max(0, c.tail - dt); c.ear = Math.max(0, c.ear - dt); c.look = Math.max(0, c.look - dt); c.groom = Math.max(0, c.groom - dt);
			if (c.tail > 0) { tail = c.tail > 0.45 ? 1 : c.tail > 0.2 ? 2 : 1; }
			if (c.groom > 0) { head = 3; } else if (c.look > 0) { head = 2; } else if (c.ear > 0) { head = 1; }
			R.spr(C.tail[tail], CX, CY, oCat);
			R.spr(C.body[br], CX, CY, oCat);
			R.spr(C.head[head], CX, CY - 1 + (head === 3 && Math.sin(t * 9) > 0 ? 1 : 0), oCat);
		}

		// ---- a car on the switchbacks, every 35-70 s, going up or down. A soft cone of headlight sweeps the hillside
		// ahead of it and picks out the verge posts and the reflectors on the hairpins as it passes.
		var segL = [], tot = 0, carDue = R.every(35, 70), car = { on: false, s: 0, dir: 1, first: true, hx: 1, hy: 0 };
		for (k = 0; k < ROAD.length - 1; k++) { q = Math.sqrt(Math.pow(ROAD[k + 1][0] - ROAD[k][0], 2) + Math.pow(ROAD[k + 1][1] - ROAD[k][1], 2)); segL.push(q); tot += q; }
		var head = R.col(0xfff6d8), tail = R.col(0xff3030), pos = [0, 0, 0, 0], oCarR = { z: Z_CAR }, oCarL = { z: Z_CAR, flip: true };
		var ib = R.ib, zb = R.zb, TOP = R.top, ROWS = R.bot - R.top, BY = PX.BAYER, coneS = R.tint(0xfff2dc, 0.42), coneW = R.tint(0xfff2dc, 0.2);
		var posts = S.posts, refl = S.refl, postLit = R.col(0xf4f0ff), reflLit = R.col(0xff5a5a);
		function along(s, out) {
			var k = 0, u;
			s = clamp(s, 0, tot - 0.01);
			while (k < segL.length - 1 && s > segL[k]) { s -= segL[k]; k++; }
			u = s / segL[k];
			out[0] = ROAD[k][0] + (ROAD[k + 1][0] - ROAD[k][0]) * u; out[1] = ROAD[k][1] + (ROAD[k + 1][1] - ROAD[k][1]) * u;
			out[2] = (ROAD[k + 1][0] - ROAD[k][0]) / segL[k]; out[3] = (ROAD[k + 1][1] - ROAD[k][1]) / segL[k];
			return k;
		}
		// a cone of light from (x0, y0) along (dx, dy): strongest near the lamp and on its axis, dithered off at the edges;
		// it only lights what lies at the car's depth or farther
		function coneDraw(x0, y0, dx, dy, len, wide) {
			var nx = -dy, ny = dx, ex = x0 + dx * len, ey = y0 + dy * len, wl = wide * len + 1, px, py, a, b, w, qq, i, by, k;
			var xa = Math.max(0, Math.floor(Math.min(x0, ex) - wl)), xb = Math.min(479, Math.ceil(Math.max(x0, ex) + wl)), ya = Math.floor(Math.min(y0, ey) - wl), yb = Math.ceil(Math.max(y0, ey) + wl);
			for (py = ya; py <= yb; py++) {
				by = py - TOP; if (by < 0 || by >= ROWS) { continue; }
				for (px = xa; px <= xb; px++) {
					a = (px + 0.5 - x0) * dx + (py + 0.5 - y0) * dy; if (a <= 0 || a > len) { continue; }
					b = (px + 0.5 - x0) * nx + (py + 0.5 - y0) * ny; w = 0.5 + a * wide; if (b > w || b < -w) { continue; }
					i = by * 480 + px; if (zb[i] > Z_CAR) { continue; }
					qq = (1 - a / len) * (1 - 0.6 * Math.abs(b) / w);
					if (BY[(px & 3) | (py & 3) << 2] >= qq * 34) { continue; }
					ib[i] = qq > 0.42 ? coneS[ib[i]] : coneW[ib[i]];
				}
			}
			for (k = 0; k < posts.length; k += 2) {
				a = (posts[k] + 0.5 - x0) * dx + (posts[k + 1] + 0.5 - y0) * dy; if (a <= 0 || a > len * 1.2) { continue; }
				b = (posts[k] + 0.5 - x0) * nx + (posts[k + 1] + 0.5 - y0) * ny; if (b > 2 + a * wide || b < -2 - a * wide) { continue; }
				R.px(posts[k], posts[k + 1], postLit, Z_CAR);
			}
			for (k = 0; k < refl.length; k += 2) {
				a = (refl[k] + 0.5 - x0) * dx + (refl[k + 1] + 0.5 - y0) * dy; if (a <= 0 || a > len * 1.6) { continue; }
				b = (refl[k] + 0.5 - x0) * nx + (refl[k + 1] + 0.5 - y0) * ny; if (b > 3 + a * wide || b < -3 - a * wide) { continue; }
				R.px(refl[k], refl[k + 1], reflLit, Z_CAR);
			}
		}
		function carDraw(dt) {
			var c = car, seg, x, y, dx, dy, sc, v, sg, d;
			if (!c.on) {
				if (c.first) { c.first = false; c.on = true; c.dir = 1; c.s = tot * 0.3; seg = along(c.s, pos); c.hx = pos[2]; c.hy = pos[3]; }
				else if (carDue(dt)) { c.on = true; c.dir = -c.dir; c.s = c.dir > 0 ? 0 : tot; seg = along(c.s, pos); c.hx = pos[2] * c.dir; c.hy = pos[3] * c.dir; }
				else { return; }
			}
			seg = along(c.s, pos);
			// slow on the hairpins and in the far valley where the road is small
			v = seg < 2 ? 9 : (seg === 2 || seg === 3 || seg === 5 || seg === 6 || seg === 8 || seg === 9 || seg === 11 || seg === 12 || seg === 14 || seg === 15) ? 7 : 15;
			c.s += c.dir * v * dt;
			if (c.dir > 0 ? c.s > tot : c.s < 0) { c.on = false; return; }
			x = pos[0]; y = pos[1]; dx = pos[2] * c.dir; dy = pos[3] * c.dir;
			// the beam swings round the bends rather than snapping
			c.hx += (dx - c.hx) * Math.min(1, dt * 3); c.hy += (dy - c.hy) * Math.min(1, dt * 3);
			d = Math.sqrt(c.hx * c.hx + c.hy * c.hy) || 1; c.hx /= d; c.hy /= d;
			sc = clamp((y - 180) / 60, 0.35, 1); sg = c.hx >= 0 ? 1 : -1;
			if (sc < 0.55) {
				coneDraw(x + sg, y - 1, c.hx, c.hy, 16 * sc + 4, 0.3);
				R.px(x + sg, y - 1, head, Z_CAR); R.px(x - sg * 2, y - 1, tail, Z_CAR);
				return;
			}
			coneDraw(x + sg * 5, y - 2, c.hx, c.hy, 36 * sc, 0.34);
			R.spr(S.car, Math.round(x) - 5, Math.round(y) - 5, sg > 0 ? oCarR : oCarL);
			R.px(x + sg * 5, y - 2, head, Z_CAR); R.px(x + sg * 4, y - 2, head, Z_CAR);
			R.px(x - sg * 5, y - 2, tail, Z_CAR);
		}

		// ---- surprises: a far train along the valley, an owl crossing, a shooting star
		var train = { on: false, x: 0, dir: 1 }, trainDue = R.every(70, 120), tWin = R.col(0xffd890), tWin2 = R.col(0xe8b060), tHead = R.col(0xffffff), tBeam = R.tint(0xfff0c8, 0.25);
		function trainDraw(dt) {
			var k, x, y;
			if (!train.on) { if (!trainDue(dt) || R.life <= 0) { return; } train.on = true; train.dir = R.rnd() < 0.5 ? 1 : -1; train.x = train.dir > 0 ? -70 : 550; }
			train.x += train.dir * 15 * dt;
			if (train.dir > 0 ? train.x > 560 : train.x < -80) { train.on = false; return; }
			// lit windows a row above the rail, the headlamp at the front
			for (k = 0; k < 42; k++) {
				x = Math.round(train.x - train.dir * k); y = railY(x) - 1;
				if (k % 7 === 0 || k % 7 === 6) { continue; }
				if (k > 3) { R.px(x, y, (k * 7) % 5 ? tWin : tWin2, Z_TRAIN); }
			}
			x = Math.round(train.x + train.dir); y = railY(x) - 1;
			R.px(x, y, tHead, Z_TRAIN); R.disc(x + train.dir * 6, y, 6, 1.6, tBeam, 1, Z_TRAIN);
		}
		var ow = { on: false, x: 0, y: 0, dir: 1, ph: 0, flap: 0 }, owlDue = R.every(60, 110), FLAP = [0, 1, 2, 1];
		function owlDraw(dt) {
			var o = ow, w;
			if (!o.on) { if (!owlDue(dt) || R.life <= 0) { return; } o.on = true; o.dir = R.rnd() < 0.5 ? 1 : -1; o.x = o.dir > 0 ? -16 : 496; o.y = 70 + R.rnd() * 40; o.ph = 0; o.flap = 1; }
			o.x += o.dir * 26 * dt; o.ph += dt; o.flap -= dt;
			if (o.flap < -1.6) { o.flap = 0.8 + R.rnd() * 0.8; }
			w = o.flap > 0 ? FLAP[((o.ph * 5) | 0) % 4] : 1;
			if (o.x < -20 || o.x > 500) { o.on = false; return; }
			R.spr(S.owl[w], Math.round(o.x) - 10, Math.round(o.y + Math.sin(o.ph * 1.1) * 4 + (o.flap > 0 ? 0 : o.ph % 1.6)), o.dir < 0 ? oOwlL : oOwlR);
		}
		var shoot = { t: -1, x: 0, y: 0, vx: 0, vy: 0 }, shootDue = R.every(40, 80), sc1 = R.col(0xffffff), sc2 = R.col(0xb8b8e8), sc3 = R.col(0x6a6aa0);
		function shootDraw(dt) {
			var s = shoot, f, x, y;
			if (s.t < 0) { if (!shootDue(dt) || R.life <= 0) { return; } s.t = 0; s.x = 120 + R.rnd() * 300; s.y = Math.max(R.top + 6, -20) + R.rnd() * 50; s.vx = -(90 + R.rnd() * 60); s.vy = 40 + R.rnd() * 30; }
			s.t += dt; f = s.t / 0.7;
			if (f >= 1) { s.t = -1; return; }
			x = s.x + s.vx * s.t; y = s.y + s.vy * s.t;
			R.line(x - s.vx * 0.09, y - s.vy * 0.09, x - s.vx * 0.04, y - s.vy * 0.04, sc3, 1);
			R.line(x - s.vx * 0.04, y - s.vy * 0.04, x, y, f < 0.7 ? sc2 : sc3, 1);
			if (f < 0.8) { R.px(x, y, sc1, 1); }
		}

		return function (dt, t) {
			var k, b, v, i;
			twinkle.draw(dt);
			shootDraw(dt);
			owlDraw(dt);
			// town lights: a few go dim and come back
			for (k = 0; k < town.length; k += 3) {
				v = noise(k * 1.7, t * 0.35, 5);
				R.px(town[k][0], town[k][1], v < 0.28 ? tdim : townOn[k], Z_TOWN);
			}
			river.draw(dt);
			for (k = 0; k < 2; k++) {
				sheepT[k] -= dt; if (sheepT[k] <= 0) { sheepUp[k] = 1 - sheepUp[k]; sheepT[k] = sheepUp[k] ? 2 + R.rnd() * 3 : 5 + R.rnd() * 9; }
				R.rect(S.sheep[k][0] + (S.sheep[k][2] > 0 ? 2 : -3), S.sheep[k][1] - 1 - sheepUp[k] * 2, 2, 2, sheepHead, Z_HILL + 2);
			}
			flies.draw(dt);
			if (flies2) { flies2.draw(dt); }
			trainDraw(dt);
			carDraw(dt);
			// beacons pulse slowly, one after another
			for (k = 0; k < 3; k++) {
				b = Math.max(0, Math.sin(t * 1.6 - k * 0.9));
				R.lit(S.beaconLights[k], b);
				R.rect(MASTX - 1, S.beacons[k] - 1, 2, 2, b > 0.4 ? beaconOn : beaconOff, Z_MAST + 1);
			}
			djDraw(dt, t);
			motes2.draw(dt);
			catDraw(dt, t);
			motes.draw(dt);
			wind.step(dt);
			grass.draw(dt);
		};
	}

	PX.scene({
		id: "radio", name: "The Hilltop Radio Station", bg: 0x15143a, focus: [0.75, 0.62], tall: 0.5,
		palette: { keys: [0xff3a3a, 0xe8303a, 0xffc070, 0xffd890, 0xfff6d8, 0xc0642a, 0xf09a4c, 0xd65f68, 0xec8a6a, 0x1f4c52, 0xffffff], size: 72 },
		paint: [sky, far, valley, hillUpper, hillLower, hillRoad, hillDetail, station, near, sprites],
		start: start
	});
})();
