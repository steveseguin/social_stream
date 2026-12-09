/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Old Watermill. A deep green wood at midday, light falling through the canopy in shafts and dapples. A
   stone and timber mill on the left turns its big wheel under a wooden flume, water sheeting off the paddles into a clear
   stream that runs toward us over stones. A kingfisher waits on an old post by the pool. Keep this Chrome 80 friendly and
   ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp;

	// ---------------------------------------------------------------- the layout
	// Eye level at HZ. The stream comes out of a sunlit clearing at the back, runs under a plank bridge, opens into a pool
	// below the wheel and comes on toward us over stones. LEFT and RIGHT are its banks, as [row, x] pairs.
	var HZ = 112;
	var WX = 196, WY = 148, WR = 40, WFR = 12, WS = 92;
	var Z_SKY = 4, Z_FAR = 30, Z_TRUNK = 76, Z_MILL = 96, Z_WHEEL = 101, Z_FLUME = 104, Z_PIT = 112, Z_WATER = 119, Z_BRIDGE = 108;
	var LEFT = [[123, 344], [134, 334], [146, 310], [158, 292], [170, 280], [184, 222], [196, 170], [214, 156], [236, 166], [252, 150], [270, 112], [330, 30], [375, -30]];
	var RIGHT = [[123, 350], [134, 346], [146, 330], [158, 324], [170, 346], [186, 366], [204, 386], [226, 396], [246, 388], [262, 410], [270, 428], [330, 500], [375, 540]];
	var PERCH = { x: 340, y: 203 }, DIVE = { x: 296, y: 230 };
	var SUNC = 0xfff2b8;

	function bank(T, y) {
		var k, a, b;
		if (y <= T[0][0]) { return T[0][1]; }
		for (k = 1; k < T.length; k++) {
			if (y <= T[k][0]) { a = T[k - 1]; b = T[k]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); }
		}
		a = T[T.length - 2]; b = T[T.length - 1];
		return b[1] + (b[1] - a[1]) * (y - b[0]) / (b[0] - a[0]);
	}
	function inWater(x, y) { return y >= 123 && x >= bank(LEFT, y) && x <= bank(RIGHT, y); }
	// depth for the ground and what stands on it: nearer rows are nearer (even numbers; odd ones are kept for the water)
	function zy(y) { return clamp(2 * Math.round(20 + (y - 100) * 0.45), 20, 236); }

	// ---------------------------------------------------------------- the wood behind
	function backdrop(P, S) {
		var top = P.top, r = PX.rng(3);
		S.r3 = r;
		P.z = Z_SKY;
		// light through the canopy: pale gold where the sun is, cooler green lower down, pale sky above the leaves
		P.rect(0, top, 480, HZ + 30 - top, function (x, y) {
			var d = Math.sqrt((x - 330) * (x - 330) / 1.6 + (y - 70) * (y - 70)), v = clamp(1 - d / 260, 0, 1);
			return mix(mix(mix(0x5e8a5a, 0xd8e6a8, v), 0xfff6cc, Math.pow(v, 3) * 0.8), 0xe8f0cc, clamp((30 - y) / 70, 0, 1) * 0.85);
		});
		// the far side of the clearing: sunlit trees, pale with distance, their crowns lit from above
		P.z = Z_FAR;
		var k, x, w, h, c, v;
		for (k = 0; k < 9; k++) {
			x = 250 + k * 24 + r() * 14; h = 46 + r() * 30; v = clamp(1 - Math.abs(x - 334) / 110, 0, 1);
			A.tree(P, x, 120, { h: h, w: h * (0.55 + r() * 0.3), seed: 20 + k, trunkH: 0.35, leaf: [mix(0x7a9a62, 0xb8cc8a, v), mix(0x92b070, 0xd0dca0, v), mix(0xacc47e, 0xe4ecb4, v), mix(0xc4d890, 0xf6f6cc, v)], trunk: [mix(0x6a7462, 0xa8ac94, v), mix(0x8a9278, 0xc4c6ac, v), mix(0xa8ae94, 0xe0e0c8, v)] });
		}
		for (k = 0; k < 7; k++) { x = 258 + k * 29 + r() * 10; P.rect(Math.round(x), 88 + ((r() * 10) | 0), 1 + ((r() * 2) | 0), 32, mix(0xd8dcbc, 0x9aa488, r() * 0.5)); }
	}
	function backdropSides(P, S) {
		var r = S.r3, k, x, h, v;
		P.z = Z_FAR;
		// the meadow in full sun
		P.rect(200, 112, 280, 18, function (x2, y2) {
			var f = fbm(x2 / 12, y2 / 3, 2, 5), v = clamp(1 - Math.abs(x2 - 330) / 140, 0, 1);
			if (y2 < 115 + f * 4) { return -1; }
			return mix(mix(0x9cb850, 0xe8f0a0, v * 0.8 + f * 0.2), 0xfaf6c8, v * v * 0.5);
		});
		// further trees on both sides in cool shade, darker toward the edges of the picture
		for (k = 0; k < 16; k++) {
			x = k < 8 ? -10 + k * 32 + r() * 16 : 420 + (k - 8) * 10 + r() * 8; v = clamp(Math.abs(x - 330) / 260, 0, 1);
			h = 60 + r() * 40;
			A.tree(P, x, 122, { h: h, w: h * 0.7, seed: 60 + k, trunkH: 0.4, leaf: [mix(0x2e4a30, 0x1a2c20, v), mix(0x3e5e3a, 0x243a28, v), mix(0x527a44, 0x2e4a30, v), mix(0x6a9050, 0x3a5a38, v)], trunk: [0x26302a, 0x3a463a, 0x52604e] });
		}
	}

	// ---------------------------------------------------------------- the ground and the stream
	function waterCol(x, y) {
		var L = bank(LEFT, y), Rr = bank(RIGHT, y), u = (x - L) / Math.max(1, Rr - L), c, n, d, e;
		e = Math.min(x - L, Rr - x);
		if (y < 168) {
			// the far run, out of the clearing: the same green water as the pool, mirroring the bright sky over the clearing
			// down its middle in long flat streaks and the dark banks and trees along its edges
			n = noise(x / 14, y / 1.2, 23);
			d = clamp(1 - Math.abs(u - 0.5) * 2.1, 0, 1) * clamp(1.15 - (y - 123) / 44, 0, 1);
			c = mix(0x2a4c46, 0xa8c8bc, clamp(d * 1.25 + (n - 0.5) * 0.6, 0, 1));
			if (d > 0.45 && n > 0.62) { c = mix(c, 0xe6f2dc, 0.7); }
			c = mix(c, 0x14302a, clamp(1 - (e - 0.5) / (1 + (y - 123) / 22), 0, 1) * 0.9);
			return c;
		}
		if (y < 250) {
			// the pool: deep, dark green, the bank's shade at its edges, sky-light along the middle
			n = fbm(x / 30, y / 6, 2, 21);
			c = mix(0x16302c, 0x2e5248, clamp(n * 1.2 - 0.1, 0, 1));
			c = mix(c, 0x5a7e6a, clamp(1 - Math.abs(u - 0.62) * 3, 0, 1) * clamp((y - 196) / 40, 0, 1) * 0.45);
			c = mix(c, 0x0c1a18, clamp(1 - e / 8, 0, 1) * 0.5);
			return c;
		}
		// the shallows: the stony bed seen through clear water
		d = fbm(x / 9, y / 5, 2, 31);
		c = mix(0x2a3e30, 0x6a7a5a, d);
		if (hash(Math.floor(x / 5), Math.floor(y / 3), 7) < 0.25) { c = mix(c, 0x8a8a6a, 0.4); }
		c = mix(c, 0x3e6a64, 0.35);
		c = mix(c, 0x0e1c18, clamp(1 - e / 10, 0, 1) * 0.45);
		return c;
	}
	function groundCol(x, y) {
		var n = fbm(x / 22, y / 7, 3, 11), m = fbm(x / 7, y / 3, 2, 13), far = clamp((140 - y) / 30, 0, 1), c;
		// moss and leaf litter
		c = n > 0.55 ? mix(0x2e5226, 0x4e7a30, (n - 0.55) * 3) : mix(0x1c2e1c, 0x3a3e22, clamp(n * 1.6 - 0.2, 0, 1));
		if (m > 0.68) { c = mix(c, 0x5a4a2a, 0.5); }
		// toward the clearing the floor is greener and lit
		c = mix(c, mix(0x7a9a4a, 0xc8d882, clamp(1 - Math.abs(x - 330) / 110, 0, 1)), far * 0.7);
		return c;
	}
	// The ground and the stream for the rows y0 to y1 (a band, so no one step holds the page up for long; the last band
	// runs to the foot of the picture).
	function groundRows(y0, y1) {
		return function ground(P, S) {
			var ya = Math.max(112, y0), yb = Math.min(P.bot, y1), y, xl, xr, g, cx, hw, zb = P.zb, top = P.top;
			if (yb <= ya) { return; }
			// row by row, so each row carries its own depth; the water is all one depth so the moving water can find it
			for (y = ya; y < yb; y++) {
				P.z = zy(y);
				P.rect(0, y, 480, 1, function (x, y2) {
					if (y2 < 116 + noise(x / 9, 1, 3) * 6 && (x < 220 || x > 440)) { return -1; }
					if (inWater(x + 0.5, y2 + 0.5)) { return -1; }
					return groundCol(x, y2);
				});
			}
			// the bare ground right behind the wheel lies farther than the wheel, so its lower half stays in sight
			if (ya < 184 && yb > WY - WR) {
				P.depth(WX - WR - 2, Math.max(ya, WY - WR), WR * 2 + 4, Math.min(yb, 184) - Math.max(ya, WY - WR), function (x, y2) {
					var dx = x + 0.5 - WX, dy = y2 + 0.5 - WY;
					return dx * dx + dy * dy <= (WR + 1) * (WR + 1) && zb[(y2 - top) * 480 + x] === zy(y2) ? Z_WHEEL - 2 : -1;
				});
			}
			if (yb > 124) {
				P.z = Z_WATER;
				P.rect(0, Math.max(124, ya), 480, yb - Math.max(124, ya), function (x, y2) { return inWater(x + 0.5, y2 + 0.5) ? waterCol(x + 0.5, y2 + 0.5) : -1; });
			}
			// up the far run, a clean bank edge each side with grass leaning out over the water
			for (y = Math.max(124, ya); y < Math.min(172, yb); y++) {
				P.z = zy(y) + 1;
				xl = Math.round(bank(LEFT, y + 0.5)); xr = Math.round(bank(RIGHT, y + 0.5)) - 1; g = clamp((172 - y) / 50, 0, 1);
				if (hash(y, 1, 51) < 0.6) { P.px(xl, y, mix(0x24401e, 0x4e7a30, g * hash(y, 4, 51))); }
				if (hash(y, 3, 51) < 0.25 && y > 132) { P.px(xl + 1, y, 0x1e3a1c); }
				if (hash(y, 2, 51) < 0.5) { P.px(xr, y, mix(0x1e3a1c, 0x3e6a2a, g * hash(y, 5, 51))); }
				if (hash(y, 6, 51) < 0.2 && y > 132) { P.px(xr - 1, y, 0x1a3018); }
			}
			// a worn path from the mill door down toward us
			for (y = Math.max(198, ya); y < yb; y++) {
				cx = 112 - (y - 198) * 0.9 + Math.sin(y / 14) * 6; hw = 7 + (y - 198) * 0.22;
				P.z = zy(y);
				(function (cx, hw) {
					P.rect(Math.floor(cx - hw - 2), y, Math.ceil(hw * 2 + 4), 1, function (x, y2) {
						var e = Math.abs(x + 0.5 - cx) / hw + (noise(x / 4, y2 / 3, 41) - 0.5) * 0.5;
						if (e > 1) { return -1; }
						return e > 0.75 ? 0x3a3a24 : hash(x, y2, 9) < 0.12 ? 0x6a5a3a : noise(x / 3, y2 / 2, 43) > 0.6 ? 0x5a4c32 : 0x4a4030;
					});
				})(cx, hw);
			}
		};
	}

	// ---------------------------------------------------------------- big trees
	function trunk(P, x, by, w, seed, z, cols) {
		var r = PX.rng(seed), top = P.top, L, k, y, sw;
		P.z = z;
		L = A.limb(null, [x, by + 2, x + (r() - 0.5) * w * 0.3, by - 140, x + (r() - 0.5) * w * 0.6, top - 4], w, w * 0.62, cols, { light: -1, w: Math.ceil(w * 3 + 20), h: by - top + 8, x: Math.floor(x - w * 1.5 - 10), y: top - 4 });
		// bark: furrows, moss on the shaded side, a lit rim toward the sun
		L.lock = true;
		L.rect(L.ox, L.oy, L.w, L.h, function (px, py) {
			var u = hash(px >> 1, py >> 3, seed);
			if (u < 0.12) { return cols[0]; }
			if ((px - x) > w * 0.12 && noise(px / 3, py / 9, seed) > 0.5 + (py - (by - 60)) * -0.004) { return hash(px, py, seed + 1) < 0.5 ? 0x3e5a2a : 0x2c4422; }
			return -1;
		});
		L.lock = false;
		// roots spreading into the ground
		for (k = 0; k < 4; k++) {
			sw = (k < 2 ? -1 : 1) * (0.6 + r() * 0.8);
			A.limb(L, [x + sw * w * 0.2, by - w * 0.4, x + sw * w * 0.9, by - 1, x + sw * w * (1.3 + r() * 0.5), by + 3], w * 0.32, 1.5, cols, { light: -1 });
		}
		P.put(L);
		return L;
	}
	function treesStep(P, S) {
		var bark = [0x1a2018, 0x2e3628, 0x4a5440];
		trunk(P, 128, 120, 12, 42, Z_TRUNK - 6, [0x26302a, 0x3a463a, 0x52604e]);
		trunk(P, 430, 196, 20, 43, zy(196), bark);
		trunk(P, 472, 236, 30, 44, zy(236), [0x10160f, 0x1e261a, 0x34402c]);
	}

	// ---------------------------------------------------------------- the canopy over everything
	// The leaves overhead hang in three big masses. Each is built of round lobes laid in rows from its hem upward, every
	// row overlapping the one below; seen from below, the nearer lobes (higher up) hang in front of the farther ones, so
	// each shows its dark underside and mid greens, tops are lit only where they meet the light, and the edges round every
	// gap glow where the sun comes through. MASSES: [x0, x1, hem(x) as [x, y] pairs, how far the sides draw in going up]
	var MASSES = [
		[-40, 166, [[-40, 60], [0, 58], [40, 46], [80, 36], [104, 20], [150, 14], [166, 2]], 0.18],
		[196, 432, [[196, 0], [230, 12], [300, 14], [360, 16], [410, 18], [432, 10]], 0.12],
		[408, 520, [[408, 26], [430, 30], [450, 46], [470, 60], [520, 68]], -0.1]
	];
	var LOBES = (function () {
		var out = [], r = PX.rng(52), m, M, x, y, j, rx, ry, hem, x0, x1, step;
		function hemAt(H, x) { var k; for (k = 1; k < H.length; k++) { if (x <= H[k][0]) { return H[k - 1][1] + (H[k][1] - H[k - 1][1]) * (x - H[k - 1][0]) / (H[k][0] - H[k - 1][0]); } } return H[H.length - 1][1]; }
		for (m = 0; m < MASSES.length; m++) {
			M = MASSES[m];
			for (j = 0; j < 7; j++) {
				// each row a little narrower than the one below it, so the gaps between the masses open upward
				x0 = M[0] + j * 16 * M[3] * 2; x1 = M[1] - j * 16 * M[3] * 2; step = j ? 44 : 34;
				for (x = x0 + (j % 2) * step * 0.5 + r() * 8; x < x1; x += step + r() * 12) {
					rx = j ? 30 + r() * 12 : 24 + r() * 10; ry = j ? 20 + r() * 7 : 16 + r() * 6; hem = hemAt(M[2], x);
					y = hem - ry - (j ? 8 + j * 25 : 0) + (j ? (r() - 0.5) * 12 : 0);
					if (y + ry < -130) { continue; }
					out.push([Math.max(x0 + rx * 0.5, Math.min(x1 - rx * 0.5, x)), y, rx, ry]);
				}
			}
		}
		return out;
	})();
	var LEAF = [0x0c160e, 0x16281a, 0x2e5226, 0x4a7a2a, 0x6a9a36];
	function canopy(P, S) {
		var top = P.top, L = P.layer(), order = [], k, q, limb = [0x0c120c, 0x1a2216, 0x2e3a26];
		// limbs carrying the masses, behind the leaves: seen where they cross the gaps
		P.z = 229;
		A.limb(P, [128, 24, 172, -30, 240, -110], 8, 3, limb, { light: -1 });
		A.limb(P, [434, 46, 394, 18, 330, 2], 7, 3, limb, { light: -1 });
		A.limb(P, [404, 25, 384, 34, 372, 32], 2.5, 1, limb, { light: -1 });
		A.limb(P, [470, -10, 440, -70, 418, -112], 7, 3, limb, { light: -1 });
		// the farthest lobes (lowest) first, the nearer ones over them
		for (k = 0; k < LOBES.length; k++) { order.push(k); }
		order.sort(function (a, b) { return LOBES[b][1] - LOBES[a][1] || a - b; });
		for (k = 0; k < order.length; k++) {
			q = LOBES[order[k]];
			if (q[1] + q[3] + 4 < top) { continue; }
			(function (q, seed) {
				// higher lobes are nearer and darker, the low ones toward the clearing take more light
				var dk = clamp((10 - q[1]) / 140, -0.25, 0.45);
				L.rect(Math.floor(q[0] - q[2] - 3), Math.floor(q[1] - q[3] - 3), Math.ceil(q[2] * 2 + 6), Math.ceil(q[3] * 2 + 6), function (px, py) {
					var u = (px + 0.5 - q[0]) / q[2], v = (py + 0.5 - q[1]) / q[3], d = u * u + v * v, rr = 1 + (noise(px / 4, py / 3, seed) - 0.5) * 0.36, s;
					if (d > rr * rr) { return -1; }
					s = -0.62 * v - 0.3 * u + (1 - d) * 0.25 - dk + (noise(px / 6, py / 4, seed + 50) - 0.5) * 0.36;
					// the rim of a lobe's underside, a line of deeper shade where it hangs over the one behind
					if (v > 0.35 && d > rr * rr * 0.86) { s -= 0.3; }
					return s > 0.45 ? LEAF[4] : s > 0.05 ? LEAF[3] : s > -0.45 ? LEAF[2] : s > -0.85 ? LEAF[1] : LEAF[0];
				});
			})(q, 100 + order[k]);
		}
		// the edges against the light glow: brightest along the tops, warm green round the sides and under the hem
		L.edge(0, -1, 0xa8c858, 0.9); L.edge(-1, 0, 0x8ab83a, 0.6); L.edge(1, 0, 0x6a9a36, 0.5); L.edge(0, 1, 0x4a7a2a, 0.55);
		P.z = 230;
		P.put(L);
	}

	// ---------------------------------------------------------------- the mill
	function stones(L, x, y, w, h, seed, cols, mortar) {
		L.rect(x, y, w, h, function (px, py) {
			var row = Math.floor((py - y) / 6), off = hash(row, 3, seed) * 9, col = Math.floor((px - x + off) / (7 + hash(row, 4, seed) * 4)), iy = (py - y) - row * 6, hh = hash(col, row, seed);
			var cw = 7 + hash(row, 4, seed) * 4, ix = (px - x + off) - col * cw;
			if (iy === 5 || ix < 1) { return mortar; }
			if (iy === 0 && hh < 0.6) { return cols[3]; }
			if (iy === 4 || ix > cw - 2) { return cols[0]; }
			return cols[1 + ((hh * 2) | 0)];
		});
	}
	// the ridge, sagging in the middle with age
	function ridgeY(x) { return 54 + 4.5 * Math.sin(clamp((x + 8) / 176, 0, 1) * Math.PI); }
	var MOSS = [[28, 82, 34, 7], [74, 98, 22, 5], [152, 92, 16, 6], [112, 68, 12, 5], [134, 68, 14, 5]];
	// how mossy a spot on the roof is (above 1 is moss): the cushions, a band under the ridge, and more along each course's
	// lower edge where the water runs off
	function mossAt(x, y, f) {
		var k, q, a, m = -1, rg = y - ridgeY(x);
		for (k = 0; k < MOSS.length; k++) {
			q = MOSS[k]; a = (x - q[0]) / q[2]; a = 1 - a * a - ((y - q[1]) / q[3]) * ((y - q[1]) / q[3]);
			if (a > m) { m = a; }
		}
		if (rg > 1 && rg < 6 && x < 150) { m = Math.max(m, 0.35 - (rg - 3) * (rg - 3) * 0.08 + (noise(x / 9, 3, 61) - 0.5) * 0.9); }
		return m + (f < 0.3 ? 0.25 : -0.08) + (noise(x / 6, y / 3, 62) - 0.5) * 1.1 + (noise(x / 2.5, y / 2, 63) - 0.5) * 0.45;
	}
	function roof(P) {
		var L = P.layer(), pts = [], x, cols = [0x544c40, 0x5c5446, 0x645a4a, 0x6c6250], top = P.top, c = P.c, m = P.m, zb = P.zb, i, j, y, a;
		for (x = -8; x <= 168; x += 8) { pts.push(x, ridgeY(x)); }
		pts.push(190, 106, -8, 106);
		L.poly(pts, 1);
		L.lock = true;
		L.rect(-8, 50, 200, 58, function (px, py) {
			var ry = ridgeY(px), t = (104 - py - 0.5) / Math.max(1, 104 - ry) * 10, k = Math.floor(t), f = t - k, sw = 6 + hash(k, 2, 4) * 3, sx = (px + 8 + hash(k, 1, 4) * 9) / sw, si = Math.floor(sx), hh = hash(si, k, 4), mo, st;
			// the ridge cap: a lit roll along the top, its shadow under it
			if (py < ry + 1.5) { return 0x8a8270; }
			if (py < ry + 2.5) { return 0x3a342c; }
			mo = mossAt(px, py, f);
			if (mo > 0) {
				// a cushion of moss: lit along its top, darker underneath
				return mossAt(px, py - 1, f + 0.1) <= 0 ? (hash(px, py, 66) < 0.5 ? 0xa8c858 : 0x8ab83a) : mossAt(px, py - 2, f + 0.2) <= 0 ? 0x6a9a36 : mossAt(px, py + 1, f - 0.1) <= 0 ? 0x2e4a24 : noise(px / 3, py / 2, 65) > 0.6 ? 0x3e6a2a : 0x4a7a2c;
			}
			// the cushion of moss above throws a little shadow
			if (mossAt(px, py - 1, f + 0.1) > 0) { return 0x1e1a16; }
			// the shadow each course throws on the one below, the lit butt edge, faint joints between shingles, rain streaks
			if (f > 0.8 - hh * 0.12) { return 0x2a2620; }
			if (hh < 0.03) { return 0x1e1a16; }
			if (f < 0.2) { return hh > 0.8 ? 0x8e8470 : 0x7c725e; }
			st = noise(px / 2.2, py / 24, 64);
			if (sx - si < 1 / sw || st > 0.72) { return 0x463e34; }
			return cols[(hh * 4) | 0];
		});
		L.lock = false;
		// the eaves board
		L.rect(-8, 104, 198, 3, 0x1a1410); L.rect(-8, 104, 198, 1, 0x3a2c20);
		P.z = Z_MILL;
		P.put(L);
		// the verge board down the gable end
		P.line(168, ridgeY(168), 190, 106, 0x6a5440, 1); P.line(169, ridgeY(168) + 1, 191, 106, 0x2a1e16, 1);
		// the eaves throw a soft shadow down the wall
		for (y = 107; y < 118; y++) {
			a = 0.6 * (1 - (y - 107) / 11);
			for (x = 4; x < 180; x++) {
				i = (y - top) * 480 + x; if (!m[i] || zb[i] !== Z_MILL) { continue; }
				j = i * 3; c[j] += (10 - c[j]) * a; c[j + 1] += (14 - c[j + 1]) * a; c[j + 2] += (10 - c[j + 2]) * a;
			}
		}
	}
	function millStep(P, S) {
		var L, k, x, y, r = PX.rng(61);
		P.z = Z_MILL;
		L = P.layer();
		// the stone ground storey
		stones(L, 4, 150, 176, 48, 5, [0x3a3e36, 0x5a5e52, 0x6e7064, 0x8e9080], 0x262a24);
		// the timber storey above, dark wet boards
		A.planks(L, 4, 104, 176, 47, { size: 5, dir: "v", len: 60, cols: [0x3a2a1e, 0x45321f, 0x4e3a26], gap: 0x1e150f, grain: 0x2e2218, seed: 3 });
		L.rect(4, 148, 176, 3, 0x2a1e16);
		L.rect(4, 104, 176, 2, 0x2a1e16);
		for (k = 0; k < 4; k++) { L.rect(4 + k * 58, 104, 3, 46, 0x2a1e16); }
		// a window up in the boards, and a small one in the stone
		L.rect(40, 116, 20, 22, 0x1a1410); L.rect(42, 118, 16, 18, 0x0e1416); L.rect(49, 118, 2, 18, 0x2a1e16); L.rect(42, 126, 16, 2, 0x2a1e16);
		L.rect(39, 138, 22, 2, 0x5a4430);
		L.rect(26, 164, 14, 14, 0x1a1c18); L.rect(28, 166, 10, 10, 0x0a0e0c); L.rect(32, 166, 2, 10, 0x2a2a24);
		// the red door, its frame and a worn step
		L.rect(98, 158, 26, 40, 0x2a1e16);
		A.planks(L, 100, 160, 22, 38, { size: 5, dir: "v", len: 80, cols: [0x7a2418, 0x8e2c1c, 0x9e3422], gap: 0x4a1610, seed: 8 });
		L.rect(100, 170, 22, 2, 0x5a1a12); L.rect(100, 186, 22, 2, 0x5a1a12);
		L.px(118, 178, 0xc0a060); L.px(118, 179, 0x6a5030);
		L.rect(94, 196, 34, 3, 0x7a7c70); L.rect(94, 196, 34, 1, 0x9a9c8e);
		// sacks by the door
		A.solid(L, [0x6a5a3e, 0x948260, 0xb8a47e], function (Q) { Q.ellipse(136, 192, 6, 5, 1); Q.ellipse(142, 194, 5, 4, 1); Q.ellipse(139, 187, 5, 4, 1); }, { light: -1, ly: 1 });
		// moss creeping up the stones, ferns in the joints
		L.lock = true;
		L.rect(4, 150, 176, 48, function (px, py) { return noise(px / 7, py / 4, 9) > 0.58 + (198 - py) * 0.006 ? (hash(px, py, 4) < 0.5 ? 0x3e5e2a : 0x5a7e36) : -1; });
		L.lock = false;
		// the wall is in the shade of the trees but the sun comes in from the upper left
		L.lock = true; L.wash(4, 104, 176, 94, 0x0c1410, 0.0, 0.35, true); L.lock = false;
		P.put(L);
		// the roof: courses of weathered shingles, the ridge sagging with age, moss in a few big cushions along the courses,
		// under the ridge and in the lee of the chimney
		roof(P);
		// chimney
		P.z = Z_MILL - 1;
		stones(P, 112, 40, 14, 22, 9, [0x3a3e36, 0x5a5e52, 0x6e7064, 0x8e9080], 0x262a24);
		P.rect(110, 38, 18, 3, 0x2a2e28); P.rect(110, 38, 18, 1, 0x6a6e60);
		S.smoke = [119, 35];
	}

	// ---------------------------------------------------------------- the flume and the wheel pit
	// the foam in the pit where the water comes off the wheel [x, y, rx, ry]
	var PIT = [[168, 189, 11, 2.6], [188, 187, 8, 1.8], [207, 189, 7, 1.6], [178, 195, 10, 1.8], [201, 195, 7, 1.5], [224, 192, 5, 1.3]];
	function flumeStep(P, S) {
		var L, k, x, y, x0 = 186, y0 = 96, x1 = 304, y1 = 113, t, th, wood = [0x2a1e14, 0x4a3624, 0x6e5434];
		P.z = Z_FLUME;
		// trestles under it
		for (k = 0; k < 4; k++) {
			t = 0.2 + k * 0.25; x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t + 12 * (1 - t);
			var gy = [174, 156, 140, 128][k];
			P.z = zy(gy) - 30;
			P.rect(Math.round(x - 3), Math.round(y), 2, gy - Math.round(y), wood[1]);
			P.rect(Math.round(x + 3), Math.round(y), 2, gy - Math.round(y), wood[0]);
			P.line(x - 3, y + 6, x + 4, gy - 8, wood[0], 1);
			P.rect(Math.round(x - 4), Math.round(y + (gy - y) * 0.45), 9, 1, wood[0]);
		}
		P.z = Z_FLUME;
		// the trough: its side facing us, the lip of water along the top
		L = P.layer();
		L.poly([x0, y0, x1, y1 - 1, x1, y1 + 2, x0, y0 + 13], 1);
		L.lock = true;
		A.planks(L, x0, y0, x1 - x0, 16, { size: 3, len: 40, cols: wood, gap: 0x1a120c, seed: 2 });
		L.rect(x0, y0, x1 - x0, 20, function (px, py) { return py > y0 + (y1 - y0) * (px - x0) / (x1 - x0) + 10 * (1 - (px - x0) / (x1 - x0)) ? 0x1e150e : -1; });
		L.lock = false;
		P.put(L);
		P.line(x0 + 2, y0 - 1, x1, y1 - 2, 0xd8ecdc, 1);
		P.line(x0 + 2, y0 - 2, x1 - 30, y1 - 4, 0x7aa8a4, 1);
		// the sluice at its head, where it leaves the stream
		P.rect(x1 - 1, y1 - 6, 5, 9, wood[0]); P.rect(x1, y1 - 5, 3, 7, wood[1]); P.rect(x1 - 2, y1 - 7, 7, 1, wood[2]);
		// the end board over the wheel, water spilling through its gate
		P.rect(x0 - 4, y0 - 3, 6, 15, wood[0]); P.rect(x0 - 3, y0 - 2, 4, 13, wood[1]);
		// the wheel pit: stone walls each side, dark water churning in it
		P.z = Z_PIT;
		stones(P, 146, 186, 14, 14, 12, [0x2e322c, 0x464a40, 0x5a5c50, 0x787a6c], 0x1c1e1a);
		P.z = Z_WATER;
		P.rect(156, 184, 86, 16, function (x2, y2) {
			var e = Math.abs(x2 + 0.5 - 198) / 42 + Math.abs(y2 + 0.5 - 192) / 9, k, q, a, f = 0;
			if (e > 1.15 + (noise(x2 / 5, 1, 4) - 0.5) * 0.5) { return -1; }
			// a few rafts of foam, white on top and grey-green underneath, dark water between them
			for (k = 0; k < PIT.length; k++) {
				q = PIT[k]; a = ((x2 + 0.5 - q[0]) / q[2]) * ((x2 + 0.5 - q[0]) / q[2]) + ((y2 + 0.5 - q[1]) / q[3]) * ((y2 + 0.5 - q[1]) / q[3]) + (noise(x2 / 2.5, y2 / 1.5, 18) - 0.5) * 0.6;
				if (a < 1) { f = y2 + 0.5 < q[1] + q[3] * 0.25 ? 2 : Math.max(f, 1); }
			}
			if (f) {
				var eddy = noise(x2 / 3.7, y2 / 1.4, 27);
				if (eddy < 0.27) { return 0x44746e; }
				return f === 2 && eddy > 0.47 ? 0xe4f2ee : 0x8ab8b4;
			}
			return noise(x2 / 6, y2 / 2, 17) > 0.62 ? 0x2a504a : 0x16302c;
		});
		S.pit = { x0: 160, x1: 236, y: 188 };
	}

	// ---------------------------------------------------------------- the plank bridge
	function bridgeStep(P, S) {
		var x0 = 264, x1 = 356, y = 168, k, wood = [0x2a1e14, 0x4e3a26, 0x7a5c3a, 0xa0804e];
		P.z = Z_BRIDGE;
		// posts in the water and the rail on the far side
		for (k = 0; k < 3; k++) { P.rect(x0 + 6 + k * 40, y - 12, 2, 22, wood[1]); P.rect(x0 + 7 + k * 40, y - 12, 1, 22, wood[0]); }
		P.rect(x0 + 4, y - 12, x1 - x0 - 8, 2, wood[1]); P.rect(x0 + 4, y - 12, x1 - x0 - 8, 1, wood[2]);
		// the deck: planks seen a little from above, edge in shadow
		A.planks(P, x0, y, x1 - x0, 5, { size: 5, dir: "v", len: 5, cols: [wood[1], wood[2], wood[2]], gap: wood[0], seed: 6 });
		P.rect(x0, y, x1 - x0, 1, wood[3]);
		P.rect(x0, y + 5, x1 - x0, 3, wood[0]);
		for (k = 0; k < 2; k++) { P.rect(x0 + 18 + k * 50, y + 8, 2, 6, wood[0]); }
		// moss and a dropped leaf or two
		for (k = 0; k < 14; k++) { P.px(x0 + ((hash(k, 1, 3) * (x1 - x0)) | 0), y + 1 + ((hash(k, 2, 3) * 3) | 0), k % 3 ? 0x5a7a34 : 0xc89a3a); }
	}

	// ---------------------------------------------------------------- banks, stones, plants
	function rock(P, x, y, w, h, seed, wet) {
		P.z = zy(y) + 1;
		A.rock(P, x, y, w, h, wet ? [0x1e2620, 0x3e4a3e, 0x6a766a] : [0x2a3026, 0x4e5646, 0x7a8270], seed, { moss: 0x4e7a2e });
	}
	function fern(P, x, y, len, seed, cols) {
		var r = PX.rng(seed), n = 5 + ((r() * 4) | 0), k, a, L, i, t, ex, ey, p0x = x, p0y = y, p1x, p1y, p2x, p2y, bx, by, tx, ty, nl, ll, m, pts;
		for (k = 0; k < n; k++) {
			a = -Math.PI / 2 + (n > 1 ? k / (n - 1) - 0.5 : 0) * 2.7 + (r() - 0.5) * 0.35;
			L = len * (0.6 + r() * 0.4) * (1 - Math.abs(k / Math.max(1, n - 1) - 0.5) * 0.35);
			ex = Math.cos(a) * L; ey = Math.sin(a) * L;
			p1x = x + ex * 0.45; p1y = y + ey * 1.15; p2x = x + ex * 1.05; p2y = y + ey * 0.35 + L * 0.28;
			pts = [];
			for (i = 0; i <= 6; i++) { t = i / 6; pts.push((1 - t) * (1 - t) * p0x + 2 * t * (1 - t) * p1x + t * t * p2x, (1 - t) * (1 - t) * p0y + 2 * t * (1 - t) * p1y + t * t * p2y); }
			if (len < 9) { P.curve(pts, k % 2 ? cols[1] : cols[2], 1); continue; }
			P.curve(pts, cols[0], 1);
			m = Math.round(L / 2.2);
			for (i = 1; i < m; i++) {
				t = i / m;
				bx = (1 - t) * (1 - t) * p0x + 2 * t * (1 - t) * p1x + t * t * p2x; by = (1 - t) * (1 - t) * p0y + 2 * t * (1 - t) * p1y + t * t * p2y;
				tx = 2 * (1 - t) * (p1x - p0x) + 2 * t * (p2x - p1x); ty = 2 * (1 - t) * (p1y - p0y) + 2 * t * (p2y - p1y); nl = Math.sqrt(tx * tx + ty * ty) || 1; tx /= nl; ty /= nl;
				ll = L * 0.24 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.6;
				P.line(bx, by, bx - ty * ll + tx * ll * 0.45, by + tx * ll + ty * ll * 0.45, cols[1], 1);
				P.line(bx, by, bx + ty * ll + tx * ll * 0.45, by - tx * ll + ty * ll * 0.45, cols[2], 1);
			}
		}
	}
	function foxglove(P, x, y, h, seed) {
		var r = PX.rng(seed), k, n = Math.round(h / 2.4), bx, by;
		P.line(x, y, x + 1, y - h, 0x2e4a26, 1);
		for (k = 0; k < 4; k++) { P.ellipse(x + (k % 2 ? 3 : -3), y - 1 - k, 3.5 - k * 0.5, 1.2, k % 2 ? 0x34562a : 0x46702e); }
		for (k = 0; k < n; k++) {
			bx = x + 1 - (k / n) * 0.5 + (k % 2 ? 1 : -1) * (1.6 - k / n); by = y - h * 0.35 - k * (h * 0.65 / n);
			P.rect(Math.round(bx) - 1, Math.round(by), 2, 2, k % 3 === 0 ? 0xd27ab8 : 0xb4559a);
			P.px(Math.round(bx) - (k % 2 ? 0 : 1), Math.round(by) + 1, 0x6a2a5a);
		}
	}
	function banksStep(P, S) {
		var r = PX.rng(71), k, x, y, w;
		// stones along the water's edge and out in the stream, foam where the water parts round them
		for (k = 0; k < 40; k++) {
			y = 196 + r() * (P.bot - 196); w = 4 + (y - 180) * 0.12 * (0.6 + r());
			x = (k % 2 ? bank(LEFT, y) : bank(RIGHT, y)) + (r() - 0.5) * w * 1.4;
			rock(P, x, y, w, w * 0.5, 100 + k, true);
		}
		S.foam = [];
		for (k = 0; k < 26; k++) {
			y = 246 + r() * (P.bot - 246); if (y > 300 && k % 2) { continue; }
			x = bank(LEFT, y) + (0.15 + r() * 0.7) * (bank(RIGHT, y) - bank(LEFT, y)); w = 5 + (y - 230) * 0.16 * (0.6 + r());
			rock(P, x, y, w, w * 0.45, 200 + k, true);
			P.z = Z_WATER;
			P.curve([x - w * 0.6, y - 1, x - w * 0.2, y + 1.5, x + w * 0.5, y + 1], 0xe0f0ec, 1);
			P.curve([x - w * 0.4, y + 2, x, y + 3, x + w * 0.7, y + 2.5], 0xa8d0cc, 1);
			S.foam.push([x, y + 2, w]);
		}
		// in the tall picture the stream comes right up to us: big mossy boulders in it, and a fallen trunk on the bank
		if (P.bot > 300) {
			rock(P, 150, 334, 40, 18, 501, true); rock(P, 328, 352, 50, 20, 502, true); rock(P, 248, 300, 26, 11, 503, true); rock(P, 412, 318, 34, 14, 504, true);
			P.z = zy(306);
			A.limb(P, [470, 292, 420, 300, 378, 312], 9, 7, [0x1e1a14, 0x3e3426, 0x5e5038], { light: -1 });
			P.z = zy(306) + 1;
			for (k = 0; k < 18; k++) { x = 380 + k * 5 + r() * 3; P.px(Math.round(x), Math.round(312 - (x - 378) * 0.25 - 4 - r() * 2), k % 3 ? 0x4e7a2e : 0x7aa840); }
			A.solid(P, [0x9a4a14, 0xe07a28, 0xf8b060], function (Q) { Q.ellipse(430, 296, 5, 2, 1); Q.ellipse(444, 293, 4, 1.6, 1); }, { light: -1, ly: 1 });
		}
		// the riffle at the tail of the pool: a broken line of white water
		P.z = Z_WATER;
		for (x = bank(LEFT, 250); x < bank(RIGHT, 250); x += 1) {
			y = 250 + Math.round((noise(x / 6, 2, 5) - 0.5) * 4);
			if (noise(x / 3, 5, 7) > 0.42) { P.px(x, y, 0xe8f4f0); P.px(x, y + 1, 0x9ac4c0); }
		}
		// ferns, foxgloves and grass on the banks
		for (k = 0; k < 30; k++) {
			y = 150 + r() * (P.bot - 150);
			x = k % 3 === 0 ? bank(RIGHT, y) + 6 + r() * 60 : k % 3 === 1 ? bank(LEFT, y) - 6 - r() * 50 : bank(RIGHT, y) + 30 + r() * 80;
			if (x < 180 && y < 200) { continue; }
			P.z = zy(y) + 1;
			fern(P, x, y, 5 + (y - 120) * 0.12 * (0.7 + r() * 0.6), 300 + k, [0x1a3020, 0x30582e, 0x5a8a38]);
		}
		for (k = 0; k < 9; k++) {
			y = 176 + k * 7 + r() * 5; x = bank(RIGHT, y) + 14 + r() * 40;
			P.z = zy(y) + 1; foxglove(P, x, y, 16 + (y - 170) * 0.25 + r() * 6, 400 + k);
		}
		for (k = 0; k < 5; k++) { y = 150 + k * 6; x = 210 + r() * 40; P.z = zy(y) + 1; foxglove(P, x, y, 10 + r() * 4, 420 + k); }
		// orange bracket fungi on the near trunk
		for (k = 0; k < 4; k++) { P.z = zy(236) + 2; A.solid(P, [0x9a4a14, 0xe07a28, 0xf8b060], function (Q) { Q.ellipse(452 + (k % 2) * 5, 168 + k * 9, 6 - k * 0.6, 2.2, 1); }, { light: -1, ly: 1 }); }
		// the old post in the pool below the bridge that the kingfisher uses, its reflection broken by the current
		P.z = Z_WATER;
		for (y = PERCH.y + 28; y < PERCH.y + 40; y++) {
			x = PERCH.x + Math.round(Math.sin(y * 1.3) * 0.8);
			if (hash(y, 7, 71) < 0.75) { P.rect(x - 3, y, 6, 1, y < PERCH.y + 33 ? 0x0e1c18 : 0x14282a); }
		}
		P.rect(PERCH.x - 6, PERCH.y + 27, 13, 1, 0x6a9a90); P.px(PERCH.x - 7, PERCH.y + 28, 0x3e6a62); P.px(PERCH.x + 7, PERCH.y + 28, 0x3e6a62);
		P.z = zy(PERCH.y + 30);
		A.solid(P, [0x2a2018, 0x4a3a2a, 0x7a6448], function (Q) { Q.poly([PERCH.x - 3, PERCH.y + 1, PERCH.x + 2, PERCH.y, PERCH.x + 3, PERCH.y + 28, PERCH.x - 4, PERCH.y + 28], 1); }, { light: -1, ly: 1 });
		P.rect(PERCH.x - 3, PERCH.y + 1, 6, 1, 0x8a7458);
		P.rect(PERCH.x - 4, PERCH.y + 24, 8, 4, 0x1e2a22); P.rect(PERCH.x - 4, PERCH.y + 24, 8, 1, 0x3e5a46);
		P.px(PERCH.x - 2, PERCH.y + 8, 0x4e7a2e); P.px(PERCH.x - 3, PERCH.y + 12, 0x4e7a2e); P.px(PERCH.x - 3, PERCH.y + 13, 0x6a9a36);
	}

	// ---------------------------------------------------------------- light falling through the leaves
	// shafts from gaps in the canopy, slanting down to the right and toward us
	var SHAFTS = [[150, 30, 34, 238, 196, 60], [262, 22, 18, 330, 170, 34], [354, 30, 26, 432, 196, 48], [72, 50, 20, 120, 150, 30]];
	// where sun dapples may fall (depth z on row y): the ground and what grows on it, not the far wood, the mill and the
	// flume, the water, or anything nearer
	function dappleOn(z, y) { return z <= zy(y) + 3 && z >= 40 && z !== Z_WATER && !(z >= Z_MILL - 2 && z <= Z_FLUME); }
	function shaftAmt(s, x, y) {
		var t, cx, hw;
		if (y < s[1] || y > s[4]) { return 0; }
		t = (y - s[1]) / (s[4] - s[1]); cx = s[0] + (s[3] - s[0]) * t; hw = (s[2] + (s[5] - s[2]) * t) / 2;
		if (Math.abs(x - cx) > hw) { return 0; }
		return Math.pow(clamp((hw - Math.abs(x - cx)) / (hw * 0.8 + 2), 0, 1), 0.7) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
	}
	function lightStep(P, S) {
		var top = P.top, c = P.c, m = P.m, zb = P.zb, k, s, x, y, i, j, a, r = PX.rng(81), w, h, d, lv;
		// sun patches on the ground and the water where the shafts land, and dapples scattered under the gaps
		S.dapples = [];
		for (k = 0; k < 110; k++) {
			y = 128 + Math.pow(r(), 0.8) * (P.bot - 128); x = r() * 480;
			w = Math.min(11, 2 + (y - 112) * 0.07 * (0.5 + r())); h = Math.max(1, w * 0.32);
			if (r() < 0.6) { s = SHAFTS[(r() * SHAFTS.length) | 0]; x = s[3] + (r() - 0.5) * s[5] * 1.4; y = s[4] + (r() - 0.5) * 26; w *= 1.4; h = Math.max(1, w * 0.32); }
			// on the water the sun makes glints, not patches: keep the dapples on the ground
			if (inWater(x, y) || inWater(x - w, y) || inWater(x + w, y)) { continue; }
			S.dapples.push([x, y, w, h]);
		}
		for (k = 0; k < S.dapples.length; k++) {
			d = S.dapples[k];
			for (y = Math.floor(d[1] - d[3]); y <= Math.ceil(d[1] + d[3]); y++) {
				for (x = Math.floor(d[0] - d[2]); x <= Math.ceil(d[0] + d[2]); x++) {
					if (x < 0 || x >= 480 || y < top || y >= P.bot) { continue; }
					a = ((x - d[0]) / d[2]) * ((x - d[0]) / d[2]) + ((y - d[1]) / d[3]) * ((y - d[1]) / d[3]);
					// light through leaves: ragged, broken patches, not clean ovals
					a += (noise(x / 3, y / 2, k + 5) - 0.5) * 0.9;
					if (a > 1) { continue; }
					i = (y - top) * 480 + x; if (!m[i] || !dappleOn(zb[i], y)) { continue; }
					j = i * 3; lv = a < 0.45 ? 0.46 : 0.26;
					c[j] = clamp(c[j] + (Math.min(255, c[j] * 1.7 + 60) - c[j]) * lv, 0, 255); c[j + 1] = clamp(c[j + 1] + (Math.min(255, c[j + 1] * 1.45 + 46) - c[j + 1]) * lv, 0, 255); c[j + 2] = clamp(c[j + 2] + (Math.min(255, c[j + 2] * 1.05 + 10) - c[j + 2]) * lv, 0, 255);
				}
			}
		}
		// the air in each shaft glows
		for (k = 0; k < SHAFTS.length; k++) {
			s = SHAFTS[k];
			for (y = Math.max(top, s[1]); y <= Math.min(P.bot - 1, s[4]); y++) {
				for (x = Math.max(0, Math.floor(Math.min(s[0], s[3]) - s[5])); x <= Math.min(479, Math.ceil(Math.max(s[0], s[3]) + s[5])); x++) {
					a = shaftAmt(s, x, y); if (a <= 0) { continue; }
					i = (y - top) * 480 + x; if (!m[i] || zb[i] > 200) { continue; }
					j = i * 3; a *= 0.13;
					c[j] = clamp(c[j] + 255 * a, 0, 255); c[j + 1] = clamp(c[j + 1] + 236 * a, 0, 255); c[j + 2] = clamp(c[j + 2] + 150 * a, 0, 255);
				}
			}
		}
	}
	// the edges of the picture sink into shade
	function vignette(P) {
		P.each(function (x, y, c) {
			var dx = (x - 300) / 320, dy = (y - 120) / 200, k = dx * dx + dy * dy * (y > 120 ? 1.1 : 0.7);
			k = clamp((k - 0.25) * 0.9, 0, 0.6);
			return k <= 0 ? -1 : mix(c, PX.mul(c, 0x2a3a34), k);
		});
	}

	// ---------------------------------------------------------------- the nearest things
	function front(P, S) {
		var top = P.top, bot = P.bot, L, r = PX.rng(91), k, x, y, lf = [0x08100a, 0x0e1a10, 0x162818, 0x24401e];
		// a low branch reaching in from the top right, leaves against the light
		L = P.layer();
		L.curve([480, top + 18, 430, 4, 380, 10], 1, function (t) { return 5 - t * 3; });
		for (k = 0; k < 60; k++) {
			x = 370 + r() * 110; y = top + 4 + r() * (34 - top) + (480 - x) * -0.05;
			L.ellipse(x, y, 3 + r() * 4, 1.6 + r() * 2, 1);
		}
		for (k = 0; k < 40; k++) { x = r() * 70; y = top + r() * (60 - top); L.ellipse(x, y, 3 + r() * 5, 2 + r() * 2.5, 1); }
		L.lock = true; L.rect(0, top, 480, 100 - top, function (px, py) { var n = noise(px / 9, py / 6, 5); return n > 0.62 ? lf[2] : n > 0.42 ? lf[1] : lf[0]; }); L.lock = false;
		L.edge(0, 1, 0x6a9a2e, 0.6); L.edge(-1, 1, 0x4a7a26, 0.4);
		P.z = 248;
		P.put(L);
		// big ferns in the near corners
		P.z = 250;
		fern(P, 18, bot + 4, 64 + (bot - 270) * 0.3, 501, [0x0c180e, 0x183020, 0x2c4c28]);
		fern(P, 80, bot + 12, 40, 502, [0x0c180e, 0x1a3222, 0x2e4c2a]);
		if (bot > 300) { fern(P, 150, bot + 2, 80, 504, [0x0c180e, 0x1a3222, 0x2e5228]); fern(P, 396, bot, 84, 505, [0x0c180e, 0x1a3222, 0x2e5228]); }
	}

	// ---------------------------------------------------------------- the wheel
	function ringOn(Q, cx, cy, r0, r1, col) {
		Q.rect(Math.floor(cx - r1 - 1), Math.floor(cy - r1 - 1), Math.ceil(r1 * 2 + 3), Math.ceil(r1 * 2 + 3), function (x, y) {
			var d = Math.sqrt((x + 0.5 - cx) * (x + 0.5 - cx) + (y + 0.5 - cy) * (y + 0.5 - cy));
			return d >= r0 && d <= r1 ? (typeof col === "function" ? col(x, y, d) : col) : -1;
		});
	}
	// One picture of the wheel turned by rot radians. The far rim sits a little up and to the right of the near one (toward
	// the middle of the picture), so the paddles between them show their faces.
	function wheelFrame(Q, rot) {
		var c = WS / 2, R0 = WR, R1 = WR - 11, k, a, ca, sa, fx = 3, fy = -2, x0, y0, x1, y1, ang, full, wet;
		var wood = [0x1a130e, 0x2e2216, 0x4a3622, 0x6a5032, 0x8a6c44];
		// the far rim, dark, and the sole boards closing the buckets on the inside, in shadow
		ringOn(Q, c + fx, c + fy, R0 - 3, R0, wood[1]);
		ringOn(Q, c + fx, c + fy, R1, R0 - 1, wood[0]);
		ringOn(Q, c, c, R1, R0 - 1, function (x, y) { return hash(x, y, 3) < 0.5 ? wood[0] : 0x241a12; });
		// the paddles: each a board from the inner to the outer rim, its face toward us between the two rims
		for (k = 0; k < 16; k++) {
			a = rot + k * Math.PI / 8; ca = Math.cos(a); sa = Math.sin(a);
			x0 = c + ca * (R1 + 1); y0 = c + sa * (R1 + 1); x1 = c + ca * (R0 - 1); y1 = c + sa * (R0 - 1);
			ang = ((a % 6.2832) + 6.2832) % 6.2832;
			// the side that goes down (the left) carries water in its buckets
			full = ang > 2.32 && ang < 4.35;
			Q.poly([x0, y0, x1, y1, x1 + fx, y1 + fy, x0 + fx, y0 + fy], sa < -0.3 ? wood[3] : wood[2]);
			// water held in the bucket ahead of this paddle on the down side
			if (full) {
				var bx = c + Math.cos(a - 0.19) * (R1 + 5), by = c + Math.sin(a - 0.19) * (R1 + 5), level = Math.min(1, (ang - 2.32) / 0.65);
				Q.poly([bx - 3 * level, by, bx + 3 * level, by - 1, bx + 2 * level, by + 2, bx - level, by + 2], 0x527e77);
				Q.line(bx - 2 * level, by, bx + 2 * level, by - 0.5, 0x98bcb2);
			}
			Q.line(x0, y0, x1, y1, wood[1], 2);
			Q.line(x0 + ca * 0.5 - sa * 0.8, y0 + sa * 0.5 + ca * 0.8, x1 - sa * 0.8, y1 + ca * 0.8, sa < 0.2 ? wood[4] : wood[3], 1);
		}
		// spokes from the hub to the inner rim, in pairs
		for (k = 0; k < 8; k++) {
			a = rot * 1 + k * Math.PI / 4 + Math.PI / 16; ca = Math.cos(a); sa = Math.sin(a);
			Q.line(c + ca * 6 - sa * 1.5, c + sa * 6 + ca * 1.5, c + ca * R1 - sa * 1.5, c + sa * R1 + ca * 1.5, wood[2], 2);
			Q.line(c + ca * 6 + sa * 1.2, c + sa * 6 - ca * 1.2, c + ca * R1 + sa * 1.2, c + sa * R1 - ca * 1.2, wood[1], 1);
		}
		// the near rims, lit from above, wet and mossy in places
		wet = function (x, y, d) {
			// moss: the same on each eighth of the rim, so the turning frames close into a loop
			var a2 = Math.atan2(y + 0.5 - c, x + 0.5 - c), u = Math.sin(a2), sg = (a2 - rot) * 8, m = noise(Math.cos(sg) * 0.5 + 9, Math.sin(sg) * 0.5, 5);
			if (m > 0.66) { return u < -0.3 ? 0x6a9a36 : 0x3e6a2a; }
			return u < -0.55 ? wood[4] : u < 0.1 ? wood[3] : u < 0.6 ? wood[2] : wood[1];
		};
		ringOn(Q, c, c, R0 - 3, R0, wet);
		ringOn(Q, c, c, R1, R1 + 2, wet);
		// iron bands where the rim boards meet
		for (k = 0; k < 8; k++) { a = rot + k * Math.PI / 4; Q.line(c + Math.cos(a) * (R0 - 3), c + Math.sin(a) * (R0 - 3), c + Math.cos(a) * R0, c + Math.sin(a) * R0, 0x1e1e1c, 1); }
		// the hub on its axle
		Q.circle(c + 1, c - 1, 8, wood[0]);
		Q.circle(c, c, 7, 0x2a2a28);
		Q.circle(c - 1, c - 1, 5, 0x4a4842);
		Q.circle(c, c, 2.5, 0x1a1a18);
		for (k = 0; k < 8; k++) { a = rot + k * Math.PI / 4; Q.px(Math.round(c + Math.cos(a) * 4.5), Math.round(c + Math.sin(a) * 4.5), 0x7a7468); }
		// a wet shine high on the near rim
		Q.px(c - 16, c - 35, 0xeef6f0); Q.px(c - 15, c - 35, 0xc8dcd4); Q.px(c - 24, c - 30, 0xc8dcd4);
	}
	// Water clears the lip almost level, then turns down into the upper buckets.
	function sluiceWater(Q, phase) {
		var i, u, x, y, lastX = 183, lastY = 101;
		for (i = 1; i <= 16; i++) {
			u = i / 16; x = 183 - 12 * u; y = 101 + 2 * u + 14 * u * u;
			Q.line(lastX, lastY + 1, x, y + 1, 0x567c78, 4);
			Q.line(lastX, lastY, x, y, 0x92bcb2, 2);
			if ((u - phase + 1) % 0.5 < 0.19) { Q.line(lastX, lastY - 0.5, x, y - 0.5, 0xe0efdf); }
			lastX = x; lastY = y;
		}
	}
	// Each strip starts at the lip of a descending bucket. Water lower down left that lip a little earlier.
	function paddleWater(Q, phase) {
		var pitch = Math.PI / 8, omega = pitch / 0.8, p, j, n, age, a, flow, x, y, lx, ly, lit;
		var shades = [0x53827d, 0x97bfb5, 0xb9d9ce];
		for (p = -1; p < 3; p++) {
			for (j = 0; j < 3; j++) {
				lx = null;
				for (n = 0; n <= 27; n++) {
					age = n * 0.021;
					a = Math.PI - (p + phase) * pitch + omega * age;
					flow = Math.min((Math.PI + 0.04 - a) / 0.23, (a - 2.32) / 0.38, 1);
					if (flow <= 0.05 + j * 0.12) { lx = null; continue; }
					x = WX + Math.cos(a) * (WR - 0.5) + j * 1.7 + (omega * WR * Math.sin(a) - 6 + j * 2.8) * age;
					y = WY + Math.sin(a) * (WR - 0.5) - j * 0.7 - omega * WR * Math.cos(a) * age + 128 * age * age;
					if (y > 189 + j * 0.5) { break; }
					// Thin edges break into drops; the darker middle stays attached to the wood.
					lit = (age / 0.8 - phase + j * 0.18 + 4) % 0.5;
					x += Math.sin(lit * Math.PI * 4) * age * 1.8;
					if (lx !== null && (j < 2 || age < 0.18 || lit < flow * 0.32)) {
						Q.line(lx, ly, x, y, j && lit < 0.16 ? 0xe4f2e7 : shades[j], j < 2 && flow > 0.48 ? 2 : 1);
					}
					lx = x; ly = y;
				}
			}
		}
	}
	function wheelSprites(P, S) {
		var k, out = [], L, sp;
		for (k = 0; k < WFR; k++) {
			(function (rot) { out.push(P.sprite(WS, WS, function (Q) { wheelFrame(Q, rot); })); })(-k * (Math.PI / 4) / WFR);
		}
		S.wheel = out;
		S.pour = []; S.sheet = [];
		for (k = 0; k < 12; k++) {
			L = P.layer(168, 97, 20, 25); sluiceWater(L, k / 24);
			sp = P.sprite(L.trim()); sp.reusePalette = k > 0; S.pour.push(sp);
		}
		for (k = 0; k < 24; k++) {
			L = P.layer(WX - WR - 5, WY - 3, 38, 48); paddleWater(L, k / 24);
			sp = P.sprite(L.trim()); sp.reusePalette = k % 6 !== 0; S.sheet.push(sp);
		}
	}

	// ---------------------------------------------------------------- the kingfisher
	var KF_BLUE = [0x0c4a7a, 0x1a86c8, 0x48c8f0], KF_ORANGE = [0xa84a1a, 0xe8762a, 0xf8a456];
	// One pose. Drawn facing left on a 22 x 18 sprite, the perching foot at (11, 16). p: { tilt (radians, nose down is
	// positive), head (px the head moves down and forward), tail (-1 down .. 1 cocked), wing: 0 folded, 1 up, 2 down,
	// fish: true }
	var KS = 1.4, KW = 30, KH = 27, KOX = 15, KOY = 23;
	// the plunge: wings folded back, the whole bird a dart pointing down at the water
	function kfDive(Q) {
		var dx = 0.57, dy = -0.82, nx = 0.82, ny = 0.57, cx = KOX, cy = KOY - 9;
		function P2(u, v) { return [cx + (u * dx + v * nx) * KS, cy + (u * dy + v * ny) * KS]; }
		function poly(L, list) { var out = [], k, q; for (k = 0; k < list.length; k += 2) { q = P2(list[k], list[k + 1]); out.push(q[0], q[1]); } L.poly(out, 1); }
		A.solid(Q, KF_BLUE, function (L) { var h = P2(-4.4, 0); poly(L, [-3, -2, 2, -1.9, 6.2, -0.7, 6.6, 0.7, 2, 1.8, -3, 2]); L.ellipse(h[0], h[1], 2.5 * KS, 2.5 * KS, 1); }, { light: -1, ly: 1.2, w: KW, h: KH, x: 0, y: 0 });
		A.solid(Q, KF_ORANGE, function (L) { poly(L, [-3.4, 0.6, 2.4, 0.7, 2.2, 2, -3.2, 2.3]); }, { light: -1, ly: 1.2, w: KW, h: KH, x: 0, y: 0 });
		var w0 = P2(-1.5, -1.6), w1 = P2(5.4, -2.6), w2 = P2(6, -1.2), s0 = P2(-2, -0.9), s1 = P2(5, -0.6), b0 = P2(-6, -0.7), b1 = P2(-11.6, 0), b2 = P2(-6, 0.9), e = P2(-4.8, -0.9), t0 = P2(-5.6, 1.2);
		Q.poly([w0[0], w0[1], w1[0], w1[1], w2[0], w2[1]], 0x15669e);
		Q.line(s0[0], s0[1], s1[0], s1[1], 0x6ae0ff, 1);
		Q.poly([b0[0], b0[1], b1[0], b1[1], b2[0], b2[1]], 0x161414);
		Q.rect(Math.round(e[0]), Math.round(e[1]), 1, 1, 0x0a0a0a);
		Q.px(Math.round(t0[0]), Math.round(t0[1]), 0xf4f0e2);
	}
	function kfPose(Q, p) {
		if (p.dive) { kfDive(Q); return; }
		var tilt = p.tilt || 0, cs = Math.cos(tilt), sn = -Math.sin(tilt), hd = p.head || 0;
		function T(x, y) { return [KOX + (x * cs - y * sn) * KS, KOY + (x * sn + y * cs) * KS]; }
		var bodyC = T(0.8, -4.6), headC = T(-2.2 - hd * 0.5, -8.6 + hd * 0.6), tailE = T(4.6 + (p.tail || 0) * 0.4, 0.4 - (p.tail || 0) * 3.2), bt = T(-7.6 - hd * 0.5, -7.9 + hd * 0.7), bk = T(-4.0 - hd * 0.5, -9.1 + hd * 0.6), bl = T(-4.0 - hd * 0.5, -7.6 + hd * 0.6), wa;
		// tail and back in blue
		A.solid(Q, KF_BLUE, function (L) {
			L.poly([bodyC[0] + 1, bodyC[1] - 1, tailE[0] + 1.2, tailE[1], tailE[0] - 0.4, tailE[1] + 0.8, bodyC[0] - 1, bodyC[1] + 1], 1);
			L.ellipse(bodyC[0] + 0.6, bodyC[1] - 0.6, 3.4 * KS, 3.0 * KS, 1);
			L.ellipse(headC[0], headC[1], 3.1 * KS, 2.8 * KS, 1);
		}, { light: -1, ly: 1.2, w: KW, h: KH, x: 0, y: 0 });
		// the orange breast and belly below the wing line
		A.solid(Q, KF_ORANGE, function (L) { var b = T(-0.6, -3.4); L.ellipse(b[0], b[1], 2.8 * KS, 2.8 * KS, 1); }, { light: -1, ly: 1.2, w: KW, h: KH, x: 0, y: 0 });
		// the wing, a darker blue over the side, with bright spots on the coverts
		if (!p.wing) {
			wa = T(1.8, -5.0);
			Q.poly([wa[0] - 2.4 * KS, wa[1] - 1.6 * KS, wa[0] + 2.6 * KS, wa[1] - 0.8 * KS, tailE[0], tailE[1] - 0.4, wa[0] - 1 * KS, wa[1] + 1.8 * KS], 0x15669e);
			Q.px(Math.round(wa[0] - 1), Math.round(wa[1] - 1), 0x6ae0ff); Q.px(Math.round(wa[0] + 1), Math.round(wa[1] - 1), 0x48c8f0);
		} else {
			wa = T(1.2, -5.8);
			if (p.wing === 1) { Q.poly([wa[0] - 3 * KS, wa[1], wa[0] + 3 * KS, wa[1], wa[0] + 5 * KS, wa[1] - 7 * KS, wa[0] - 1 * KS, wa[1] - 6 * KS], 0x1a86c8); Q.line(wa[0] - 1 * KS, wa[1] - 6 * KS, wa[0] + 5 * KS, wa[1] - 7 * KS, 0x0c4a7a, 1); }
			else { Q.poly([wa[0] - 3 * KS, wa[1], wa[0] + 3 * KS, wa[1], wa[0] + 4 * KS, wa[1] + 6 * KS, wa[0] - 2 * KS, wa[1] + 5 * KS], 0x15669e); Q.line(wa[0] - 2 * KS, wa[1] + 5 * KS, wa[0] + 4 * KS, wa[1] + 6 * KS, 0x0c3a62, 1); }
		}
		// the bright stripe down the back
		var s0 = T(0.9, -7.4), s1 = T(3.8, -1.8);
		Q.line(s0[0], s0[1], s1[0], s1[1], 0x6ae0ff, 1);
		// the long dagger bill
		Q.poly([bk[0], bk[1], bt[0], bt[1], bl[0], bl[1]], 0x161414);
		Q.line(bk[0], bk[1] + 0.5, bt[0], bt[1], 0x3a3634, 1);
		// face: orange cheek, white throat and neck patch, black eye with a glint
		var ch = T(-2.6 - hd * 0.5, -8.2 + hd * 0.6), th = T(-3.0 - hd * 0.5, -6.8 + hd * 0.6), nk = T(0 - hd * 0.3, -7.4 + hd * 0.4), ey = T(-2.8 - hd * 0.5, -9.2 + hd * 0.6);
		Q.rect(Math.round(ch[0]), Math.round(ch[1]), 3, 1, 0xf09040); Q.px(Math.round(ch[0]) + 1, Math.round(ch[1]) + 1, 0xe8762a);
		Q.rect(Math.round(th[0]), Math.round(th[1]), 2, 2, 0xf4f0e2);
		Q.rect(Math.round(nk[0]), Math.round(nk[1]), 1, 2, 0xf4f0e2); Q.px(Math.round(nk[0]) - 1, Math.round(nk[1]), 0xe8e2d0);
		Q.rect(Math.round(ey[0]), Math.round(ey[1]), 2, 1, 0x0a0a0a); Q.px(Math.round(ey[0]), Math.round(ey[1]) - 1, 0x2a2a2a);
		// red feet when perched
		if (!p.wing && !p.dive) { Q.rect(KOX - 2, KOY - 1, 4, 1, 0xd8402a); Q.px(KOX - 3, KOY, 0xa82a1e); Q.px(KOX + 1, KOY, 0xa82a1e); }
		if (p.fish) {
			Q.poly([bt[0] + 1.5, bt[1] - 2.2, bt[0] + 2.6, bt[1] + 3.2, bt[0] + 0.8, bt[1] + 3.6], 0xc8d4d0);
			Q.px(Math.round(bt[0] + 2), Math.round(bt[1] + 2), 0x8a9a98); Q.px(Math.round(bt[0] + 1), Math.round(bt[1] - 2), 0x5a6a66); Q.px(Math.round(bt[0] + 1), Math.round(bt[1] + 4), 0x5a6a66);
		}
	}
	var KF_POSES = [
		{ n: "perch" }, { n: "look", head: 0.6 }, { n: "tail", tail: 1 }, { n: "peer", tilt: 0.35, head: 1.2 },
		{ n: "dive", tilt: 1.15, dive: true, head: 0.6, tail: 0.3 }, { n: "up", tilt: -0.1, wing: 1 }, { n: "down", tilt: -0.1, wing: 2 },
		{ n: "fish", fish: true }, { n: "beat", fish: true, tilt: 0.45, head: 1.0 }, { n: "upfish", tilt: -0.1, wing: 1, fish: true }, { n: "downfish", tilt: -0.1, wing: 2, fish: true }
	];
	function kfIndex(n) { var k; for (k = 0; k < KF_POSES.length; k++) { if (KF_POSES[k].n === n) { return k; } } return 0; }
	function critterSprites(P, S) {
		S.kf = KF_POSES.map(function (p) { return P.sprite(KW, KH, function (Q) { kfPose(Q, p); }); });
		// a trout's back and tail breaking the surface, and leaping clear
		var tr = { d: 0x2a3a2a, m: 0x5a6a48, l: 0x9aa07a, s: 0xd8c8a0, r: 0xc06a5a };
		S.trout = [P.sprite(["..dmmd..", ".dmllmd.", "d......d"], tr), P.sprite(["....d..", "..dmmd.", ".dmllmd", "dd....."], tr),
			P.sprite([".......d", "..dmmmdd", ".dlsrlm.", "dmllllmd", "d.......", ""], tr)];
		var dg = { b: 0x1a8ab0, B: 0x4ad0e8, w: 0xd8eef0, W: 0x98c4d0, d: 0x0e2a3a };
		S.dragon = [P.sprite(["..w.w..", "dbbBBbb", "..W.W.."], dg), P.sprite(["..W.W..", "dbbBBbb", "..w.w.."], dg)];
		var lf = { y: 0xd8b03a, g: 0x9aa83a, o: 0xc8782a };
		S.leaf = [P.sprite(["yg"], lf), P.sprite(["y", "g"], lf), P.sprite(["og"], lf)];
		var sq = { r: 0xb8582a, R: 0xe08a4a, d: 0x5a2a14, w: 0xf0dcc0 };
		S.squirrel = [P.sprite(["RR.......", "Rrr..rr..", ".Rrrrrrrd", "..rr.r.r."], sq), P.sprite([".RR......", "RRr..rr..", ".rrrrrrrd", ".r..r.r.."], sq)];
	}

	// a sway: frames of a near fern leaning in the wind
	function swaySprites(P, S) {
		var L, k, list = [[440, 252, 30, 601], [36, 214, 22, 602], [468, 210, 20, 603]];
		S.sway = [];
		for (k = 0; k < list.length; k++) {
			L = P.layer(list[k][0] - 40, list[k][1] - 40, 80, 44);
			fern(L, list[k][0], list[k][1], list[k][2], list[k][3], [0x12261a, 0x2a5230, 0x5e9640]);
			S.sway.push(P.sprite(L.trim()));
		}
	}

	function sceneSteps() {
		return [
			backdrop,
			backdropSides,
			groundRows(112, 160), groundRows(160, 210), groundRows(210, 270), groundRows(270, 330), groundRows(330, 1e4),
			treesStep,
			function buildings(P, S) { millStep(P, S); flumeStep(P, S); bridgeStep(P, S); },
			banksStep,
			canopy,
			function light(P, S) { lightStep(P, S); vignette(P); front(P, S); },
			function cloud(P, S) {
				S.P = P;
				// when a cloud crosses the sun the shafts and the dapples go out, and the clearing dulls
				S.cloud = P.light({ levels: 3, fn: function (c, amt) { return mix(c, PX.mul(c, 0x6e7e76), amt * 0.7); } }, function (Q, S2) {
					var k, d, x, y, i, s, a, v, t, cx, hw, zb = S2.P.zb;
					// the same places the baked light reached, judged on the finished picture's depth
					for (k = 0; k < S2.dapples.length; k++) {
						d = S2.dapples[k];
						for (y = Math.floor(d[1] - d[3]); y <= Math.ceil(d[1] + d[3]); y++) {
							for (x = Math.floor(d[0] - d[2]); x <= Math.ceil(d[0] + d[2]); x++) {
								if (x < 0 || x >= 480 || y < Q.oy || y >= Q.oy + Q.h) { continue; }
								a = ((x - d[0]) / d[2]) * ((x - d[0]) / d[2]) + ((y - d[1]) / d[3]) * ((y - d[1]) / d[3]);
								a += (noise(x / 3, y / 2, k + 5) - 0.5) * 0.9;
								if (a <= 1) { i = (y - Q.oy) * 480 + x; if (dappleOn(zb[i], y)) { Q.c[i * 3] = 190; Q.m[i] = 255; } }
							}
						}
					}
					for (k = 0; k < SHAFTS.length; k++) {
						s = SHAFTS[k];
						for (y = Math.max(Q.oy, s[1]); y <= Math.min(s[4], Q.oy + Q.h - 1); y++) {
							// only the columns inside the shaft on this row
							t = (y - s[1]) / (s[4] - s[1]); cx = s[0] + (s[3] - s[0]) * t; hw = (s[2] + (s[5] - s[2]) * t) / 2;
							for (x = Math.max(0, Math.floor(cx - hw)); x <= Math.min(479, Math.ceil(cx + hw)); x++) {
								a = shaftAmt(s, x, y); if (a <= 0.05) { continue; }
								i = (y - Q.oy) * 480 + x; if (zb[i] > 200) { continue; }
								v = Math.round(a * 80); if (Q.c[i * 3] < v) { Q.c[i * 3] = v; Q.m[i] = 255; }
							}
						}
					}
					for (y = 100; y < 132; y++) { for (x = 220; x < 440; x++) { i = (y - Q.oy) * 480 + x; if (S2.P.zb[i] <= Z_FAR + 30 && Q.c[i * 3] < 110) { Q.c[i * 3] = 110; Q.m[i] = 255; } } }
				});
			},
			function sprites(P, S) { wheelSprites(P, S); critterSprites(P, S); swaySprites(P, S); }
		];
	}

	// ---------------------------------------------------------------- what moves
	function start(R, S) {
		var r = R.rnd, k, j, t0;
		var wind = FX.wind(R, { base: 0.1, gust: 0.7, speed: 0.6 });
		var smoke = FX.puffs(R, { x: S.smoke[0], y: S.smoke[1], col: 0xb8c0b0, rate: 2.2, rise: 6, drift: 4, life: 5, r0: 1.5, r1: 6, wind: wind, z: Z_MILL - 1 });
		var spray = FX.puffs(R, { x: 163, y: 189, col: 0xc6e3d8, rate: 7, rise: 13, drift: 4, life: 0.55, r0: 0.7, r1: 1.3, spread: 8, z: Z_WATER });
		var rings = FX.rings(R, { col: 0x9ac8c4, z: Z_WATER, flat: 0.3 });
		// Glints that slide and stretch on the water: the kit's ripples, kept in flat arrays so the one drawing function
		// below serves all three stretches of water and makes nothing while it runs
		function glintSet(x0, x1, y0, y1, n, cols, near, speed) {
			var g = { n: Math.round(n * (0.5 + 0.5 * R.life)), x: null, y: null, len: null, p: null, s: null, c: null, d: null }, cis = cols.map(R.col), i, v;
			n = g.n; g.x = new Float64Array(n); g.y = new Int32Array(n); g.len = new Float64Array(n); g.p = new Float64Array(n); g.s = new Float64Array(n); g.c = new Int32Array(n); g.d = new Float64Array(n);
			for (i = 0; i < n; i++) {
				v = Math.pow(r(), 0.8);
				g.x[i] = x0 + r() * (x1 - x0); g.y[i] = Math.round(y0 + v * (y1 - y0)); g.len[i] = 2 + v * near * (0.4 + r() * 0.6);
				g.p[i] = r() * 6.28; g.s[i] = (0.5 + r()) * speed; g.c[i] = cis[(r() * cis.length) | 0]; g.d[i] = (r() - 0.5) * 3;
			}
			return g;
		}
		function drawGlints(g, t) {
			var k, len, x, xa, xb, by, j, zb = R.zb, ib = R.ib, rows = R.bot - R.top, lo = R.x0, hi = R.x1 - 1;
			for (k = 0; k < g.n; k++) {
				len = g.len[k] * (0.5 + 0.5 * Math.sin(t * g.s[k] + g.p[k]));
				if (len < 1) { continue; }
				by = g.y[k] - R.top; if (by < 0 || by >= rows) { continue; }
				x = g.x[k] + Math.sin(t * 0.3 * g.s[k] + g.p[k] * 2) * 3 + g.d[k] * t % 7;
				xa = Math.max(lo, Math.round(x - len / 2)); xb = Math.min(hi, Math.round(x + len / 2));
				for (j = by * 480 + xa; xa <= xb; xa++, j++) { if (zb[j] === Z_WATER) { ib[j] = g.c[k]; } }
			}
		}
		var glints = glintSet(180, 390, 198, 248, 28, [0x3e6a62, 0x6a9a90], 7, 0.8);
		var farGlints = glintSet(290, 350, 126, 166, 18, [0xffffff, 0xf0f4d0], 4, 1.2);
		var nearGlints = glintSet(60, 470, 252, R.bot - 2, 60, [0x9acac4, 0xe0f4f0], 12, 1.4);
		var GT = new Float64Array(1);
		var refl = R.tint(0x16302c, 0.55);
		// draw options, made once
		var oWheel = { z: Z_WHEEL }, oSheet = { z: Z_WHEEL + 1 }, oPour = { z: Z_FLUME + 1 }, oTrout = { z: Z_WATER + 2, flip: false }, oSq = { z: Z_FLUME + 2, flip: true }, oKf = { flip: false, z: 200 }, oDragon = { flip: false, z: 200 }, oLeaf = { z: 0 };
		var refPool = { y: 198, h: 46, x0: 150, x1: 262, z: Z_WATER, table: refl, amp: 1, freq: 0.5, speed: 1.4, solid: true, zmax: Z_PIT };
		var refBridge = { y: 179, h: 22, x0: 262, x1: 360, z: Z_WATER, table: refl, amp: 1, freq: 0.6, speed: 1.4, solid: true, zmax: Z_BRIDGE };
		// the banks row by row, so the flow lines need not work them out each frame
		var BL = new Float32Array(R.bot - R.top), BR = new Float32Array(R.bot - R.top);
		for (k = 0; k < BL.length; k++) { BL[k] = bank(LEFT, k + R.top); BR[k] = bank(RIGHT, k + R.top); }
		var lighten = R.lighten(0xfff0b0, 0.35);
		// a moving dapple: brightens only where the baked dapples could fall
		function dapple(cx, cy, rx, ry) {
			var x0 = Math.max(R.x0, Math.floor(cx - rx)), x1 = Math.min(R.x1 - 1, Math.ceil(cx + rx)), y0 = Math.max(R.top, Math.floor(cy - ry)), y1 = Math.min(R.bot - 1, Math.ceil(cy + ry)), x, y, i, u, v, zb = R.zb, ib = R.ib;
			for (y = y0; y <= y1; y++) {
				v = (y + 0.5 - cy) / ry;
				for (x = x0; x <= x1; x++) {
					u = (x + 0.5 - cx) / rx; if (u * u + v * v > 1) { continue; }
					i = (y - R.top) * 480 + x; if (dappleOn(zb[i], y)) { ib[i] = lighten[ib[i]]; }
				}
			}
		}
		// flow lines riding the current toward us
		var flow = [];
		for (k = 0; k < Math.round(44 * R.life); k++) { flow.push({ u: r(), y: 124 + r() * (R.bot - 124), s: 0.7 + r() * 0.6, c: r() < 0.25 ? 1 : 0 }); }
		var flowC = [R.col(0x4e7e78), R.col(0x8ab8b0)];
		var foam = []; for (k = 0; k < S.foam.length; k++) { foam.push({ x: S.foam[k][0], y: S.foam[k][1], w: S.foam[k][2], p: r() * 6 }); }
		var foamC = R.col(0xeef8f4), churnC = [R.col(0xf4fcfa), R.col(0x8ac0bc)];
		var motes = [];
		for (k = 0; k < Math.round(50 * R.life); k++) { motes.push({ s: (r() * SHAFTS.length) | 0, u: r(), v: r(), p: r() * 6, q: 0.5 + r() }); }
		var moteC = [R.col(0xe8e4b8), R.col(0xfff8d8)];
		var swayF = S.sway.map(function (s) { return R.lean(s, [-2, -1, 0, 1, 2], 1.3); });
		var dapples = []; for (k = 0; k < 14; k++) { j = S.dapples[(k * 5) % S.dapples.length]; dapples.push({ x: j[0], y: j[1], w: j[2] * 0.7, h: j[3] * 0.7, p: r() * 6 }); }
		var leaves = []; for (k = 0; k < 3; k++) { leaves.push({ on: false, wait: 3 + k * 7 + r() * 8, x: 0, y: 0, p: 0, land: 0, f: k % 3, floatX: 0 }); }
		var dragon = { x: 300, y: 210, tx: 300, ty: 210, wait: 0, p: 0, hold: 0 };
		var trout = { wait: 6 + r() * 8, x: 0, y: 0, f: 0, leap: false, leapWait: 70 + r() * 60 };
		var squirrel = { wait: 80 + r() * 60, f: -1 };
		var cloud = { lv: 0, due: 22 + r() * 20, ph: 0, hold: 3 };
		var SPIN = new Float64Array(1);
		// The kingfisher's story: it sits and watches (bobs, cocks its tail, turns its head); every 25 to 45 s it leans,
		// dives into the pool, comes up with a fish and flies back to the post, beats the fish and swallows it.
		var I = { perch: kfIndex("perch"), look: kfIndex("look"), tail: kfIndex("tail"), peer: kfIndex("peer"), dive: kfIndex("dive"), up: kfIndex("up"), down: kfIndex("down"), fish: kfIndex("fish"), beat: kfIndex("beat"), upf: kfIndex("upfish"), dnf: kfIndex("downfish") };
		var kf = { st: "sit", tm: 0, wait: 14 + r() * 10, pose: I.perch, x: PERCH.x, y: PERCH.y, flip: false, idle: 1.5, beats: 0 };
		var KX = PERCH.x - 11, KY = PERCH.y - 16;
		function kfStep(dt) {
			var f;
			kf.tm += dt;
			if (kf.st === "sit") {
				kf.wait -= dt; kf.idle -= dt;
				if (kf.idle < 0) { kf.pose = r() < 0.4 ? I.tail : r() < 0.6 ? I.look : I.perch; kf.flip = r() < 0.15 ? !kf.flip : kf.flip; kf.idle = 0.6 + r() * 2.4; }
				if (kf.pose === I.tail && kf.idle < 0.4) { kf.pose = I.perch; }
				if (kf.wait < 0) { kf.st = "peer"; kf.tm = 0; kf.flip = false; }
			} else if (kf.st === "peer") {
				kf.pose = kf.tm < 0.5 ? I.perch : I.peer;
				if (kf.tm > 1.8) { kf.st = "dive"; kf.tm = 0; }
			} else if (kf.st === "dive") {
				f = Math.min(1, kf.tm / 0.6);
				kf.x = PERCH.x + (DIVE.x - PERCH.x) * (f < 0.35 ? f * 1.4 : 0.49 + (f - 0.35) / 0.65 * 0.51);
				kf.y = f < 0.35 ? PERCH.y - Math.sin(f / 0.35 * Math.PI * 0.5) * 12 : PERCH.y - 12 + (DIVE.y - PERCH.y + 12) * Math.pow((f - 0.35) / 0.65, 1.6);
				kf.pose = f < 0.3 ? (Math.floor(kf.tm * 14) % 2 ? I.up : I.down) : I.dive;
				if (kf.tm >= 0.6) { kf.st = "under"; kf.tm = 0; rings.add(DIVE.x, DIVE.y, 12, 1.6); rings.add(DIVE.x, DIVE.y, 7, 1.1); splash(DIVE.x, DIVE.y); }
			} else if (kf.st === "under") {
				if (kf.tm > 0.6) { kf.st = "back"; kf.tm = 0; rings.add(DIVE.x, DIVE.y, 8, 1.2); splash(DIVE.x, DIVE.y); }
			} else if (kf.st === "back") {
				f = PX.ease.io(Math.min(1, kf.tm / 1.4));
				kf.x = DIVE.x + (PERCH.x - DIVE.x) * f; kf.y = DIVE.y + (PERCH.y - DIVE.y) * f - Math.sin(Math.PI * f) * 14;
				kf.pose = Math.floor(kf.tm * 12) % 2 ? I.upf : I.dnf; kf.flip = true;
				if (kf.tm >= 1.4) { kf.st = "beat"; kf.tm = 0; kf.x = PERCH.x; kf.y = PERCH.y; kf.flip = false; kf.beats = 0; }
			} else if (kf.st === "beat") {
				kf.pose = Math.floor(kf.tm * 2.6) % 2 ? I.beat : I.fish;
				if (kf.tm > 3.2) { kf.st = "swallow"; kf.tm = 0; }
			} else if (kf.st === "swallow") {
				kf.pose = kf.tm < 0.5 ? I.fish : kf.tm < 0.8 ? I.look : I.perch;
				if (kf.tm > 1.2) { kf.st = "sit"; kf.tm = 0; kf.wait = 25 + r() * 20 - 8; kf.idle = 1; }
			}
		}
		// drops thrown up by a splash
		var drops = []; for (k = 0; k < 12; k++) { drops.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, y0: 0 }); }
		var dropC = R.col(0xe8f6f4);
		function splash(x, y) { var q, n; for (n = 0; n < drops.length; n++) { q = drops[n]; q.on = true; q.x = x + (r() - 0.5) * 4; q.y = y; q.y0 = y; q.vx = (r() - 0.5) * 22; q.vy = -18 - r() * 26; } }
		// Each part of the scene that moves has its own small function, so a rare event (a trout leaping, the squirrel)
		// only unsettles its own code and the busy loops get fast on their own.
		function cloudStep(dt) {
			// clouds now and then: the dapples and shafts go out and come back
			cloud.due -= dt;
			if (cloud.due < 0) {
				cloud.ph += dt;
				cloud.lv = cloud.ph < 3 ? PX.ease.io(cloud.ph / 3) : cloud.ph < 3 + cloud.hold ? 1 : 1 - PX.ease.io(Math.min(1, (cloud.ph - 3 - cloud.hold) / 4));
				if (cloud.ph > 7 + cloud.hold) { cloud.due = 40 + r() * 40; cloud.ph = 0; cloud.lv = 0; cloud.hold = 2 + r() * 6; }
			}
			if (cloud.lv > 0.02) { R.lit(S.cloud, cloud.lv); }
		}
		function churnStep(t) {
			// churning white water in the pit
			var k, q, x, y, age, side;
			for (k = 0; k < 7; k++) {
				age = (t / 0.8 + k * 0.37) % 1;
				side = k % 2 ? 1 : -1;
				x = 162 + k % 3 + side * (2 + k % 4) * age;
				y = 189 - (3 + k % 3) * 4 * age * (1 - age);
				if (age < 0.78) { R.px(x, y, churnC[k % 2], Z_WATER); }
			}
			for (k = 0; k < 3; k++) {
				age = (t / 1.6 + k / 3) % 1;
				x = 161 + age * 15; y = 189 + age * 3;
				R.line(x, y, x + 1 + age * 4, y, churnC[age < 0.45 ? 0 : 1], Z_WATER);
			}
			for (k = 0; k < 30; k++) {
				q = PIT[k % PIT.length]; x = q[0] + (hash(k, 1, 3) - 0.5) * q[2] * 2.2; y = q[1] + (hash(k, 2, 3) < 0.5 ? -q[3] : q[3]) * 0.9;
				if (Math.sin(t * (3 + k % 5) + k) > 0.2) { R.px(x, y, churnC[k % 2], Z_WATER); }
			}
		}
		function flowStep(dt) {
			// flow lines riding the current
			var k, q, x, j, i, a, len, px, py, L2, R2, rows = R.bot - R.top, zb = R.zb, ib = R.ib;
			for (k = 0; k < flow.length; k++) {
				q = flow[k];
				q.y += dt * q.s * (4 + (q.y - 112) * 0.22);
				if (q.y > R.bot - 1) { q.y = 124 + r() * 20; q.u = r(); }
				if (q.y > 190 && q.y < 248) { continue; }
				py = Math.floor(q.y) - R.top; if (py < 0) { continue; }
				L2 = BL[py]; R2 = BR[py];
				x = Math.round(L2 + 4 + q.u * (R2 - L2 - 8)); len = Math.max(1, Math.round(1 + (q.y - 112) * 0.025)); a = (x - 260) * 0.02;
				// a short streak down the current, drawn only on open water (never over the bridge or a bank)
				for (j = 0; j <= len; j++) {
					px = x + Math.round(a * j); if (px < R.x0 || px >= R.x1 || py + j >= rows) { continue; }
					i = (py + j) * 480 + px; if (zb[i] === Z_WATER) { ib[i] = flowC[q.c]; }
				}
			}
		}
		function foamStep(t) {
			// foam flickering round the stones
			var k, q, a;
			for (k = 0; k < foam.length; k++) {
				q = foam[k]; a = Math.sin(t * 2.2 + q.p);
				R.px(q.x - q.w * 0.5 + ((t * 6 + q.p * 3) % Math.max(2, q.w)), q.y + (a > 0 ? 0 : 1), foamC, Z_WATER);
				if (a > 0.5) { R.px(q.x + q.w * 0.6, q.y + 1, foamC, Z_WATER); }
			}
		}
		function troutStep(dt) {
			// a trout rising in the pool now and then; once in a while it leaps clear
			var f;
			trout.wait -= dt;
			if (trout.wait < 0 && trout.f < 0.001 && R.life > 0) { trout.x = 210 + r() * 150; trout.y = 206 + r() * 36; trout.f = 0.001; trout.leap = false; }
			trout.leapWait -= dt;
			if (trout.leapWait < 0 && trout.f < 0.001 && R.life > 0) {
				trout.x = 250 + r() * 90; trout.y = 214 + r() * 24; trout.f = 0.001; trout.leap = true; trout.leapWait = 80 + r() * 70;
				rings.add(trout.x, trout.y, 8, 1.2); splash(trout.x, trout.y);
			}
			if (trout.f > 0) {
				trout.f += dt;
				if (!trout.leap) {
					if (trout.f < 0.5) { R.spr(S.trout[trout.f < 0.25 ? 0 : 1], trout.x - 4, trout.y - 2, oTrout); }
					if (trout.f > 0.08 && trout.f - dt <= 0.08) { rings.add(trout.x, trout.y, 10, 1.8); }
					if (trout.f > 1) { trout.f = 0; trout.wait = 12 + r() * 18; }
				} else {
					f = trout.f / 0.7;
					if (f < 1) { R.spr(S.trout[2], trout.x - 4 + f * 10, trout.y - 5 - Math.sin(Math.PI * f) * 12, oTrout); }
					if (f >= 1 && f - dt / 0.7 < 1) { rings.add(trout.x + 10, trout.y, 12, 1.8); splash(trout.x + 10, trout.y); }
					if (trout.f > 1.6) { trout.f = 0; trout.wait = 10 + r() * 10; }
				}
			}
		}
		function dropStep(dt) {
			// splash drops
			var k, q;
			for (k = 0; k < drops.length; k++) {
				q = drops[k]; if (!q.on) { continue; }
				q.vy += 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
				if (q.y > q.y0 && q.vy > 0) { q.on = false; continue; }
				R.px(q.x, q.y, dropC, Z_WATER + 4);
			}
		}
		function dragonStep(dt, t) {
			// a dragonfly patrolling the pool: hovers, then darts
			dragon.wait -= dt; dragon.p += dt;
			if (dragon.wait < 0) { dragon.tx = 220 + r() * 150; dragon.ty = 196 + r() * 40; dragon.wait = 0.8 + r() * 2.4; }
			dragon.x += (dragon.tx - dragon.x) * Math.min(1, dt * 5); dragon.y += (dragon.ty - dragon.y) * Math.min(1, dt * 5);
			oDragon.flip = dragon.tx > dragon.x; R.spr(S.dragon[Math.floor(t * 20) % 2], dragon.x - 3, dragon.y + Math.sin(dragon.p * 7) * 0.6 - 1, oDragon);
		}
		function squirrelStep(dt) {
			// a squirrel runs along the flume once in a long while
			var f, x, y;
			squirrel.wait -= dt;
			if (squirrel.wait < 0 && (squirrel.f >= 0 || R.life > 0)) {
				if (squirrel.f < 0) { squirrel.f = 0; }
				squirrel.f += dt;
				f = squirrel.f / 4.5;
				x = 318 - f * 124; y = 111 - f * 13 - 4 - (Math.floor(squirrel.f * 10) % 2);
				if (f < 1) { R.spr(S.squirrel[Math.floor(squirrel.f * 10) % 2], x, y, oSq); }
				else { squirrel.f = -1; squirrel.wait = 100 + r() * 80; }
			}
		}
		function moteStep(dt, t) {
			// dust and seeds turning in the shafts
			var k, q, s, x, y, a, w;
			for (k = 0; k < motes.length; k++) {
				q = motes[k]; s = SHAFTS[q.s];
				q.u += (noise(q.p, t * 0.1 * q.q, 3) - 0.5) * 0.06 * dt; q.v += ((noise(q.p + 30, t * 0.1 * q.q, 5) - 0.5) * 0.04 + 0.004) * dt;
				q.u -= Math.floor(q.u); q.v -= Math.floor(q.v);
				y = s[1] + q.v * (s[4] - s[1]); a = s[0] + (s[3] - s[0]) * q.v; w = s[2] + (s[5] - s[2]) * q.v;
				x = a + (q.u - 0.5) * w;
				if (cloud.lv > 0.5 && k % 2) { continue; }
				R.px(x, y, Math.sin(t * q.q * 1.6 + q.p) > 0.7 ? moteC[1] : moteC[0], 199);
			}
		}
		function dappleStep(t) {
			// sun dapples sliding as the leaves overhead move
			var k, q, a;
			if (cloud.lv >= 0.6) { return; }
			for (k = 0; k < dapples.length; k++) {
				q = dapples[k]; a = wind.at(q.x) * 3 + Math.sin(t * 0.7 + q.p) * 1.5;
				dapple(q.x + a, q.y, q.w * (0.75 + 0.25 * Math.sin(t * 0.9 + q.p)), q.h);
			}
		}
		function leafStep(dt) {
			// leaves coming down
			var k, q;
			for (k = 0; k < leaves.length; k++) {
				q = leaves[k];
				if (!q.on) { q.wait -= dt; if (q.wait < 0 && R.life > 0) { q.on = true; q.x = 120 + r() * 300; q.y = 30 + r() * 30; q.p = r() * 6; q.land = 0; } continue; }
				q.p += dt;
				if (q.land > 0) {
					q.land -= dt; q.x += dt * (inWater(q.x, q.y) ? 4 + (q.y - 112) * 0.05 : 0); q.y += dt * (inWater(q.x, q.y) ? 3 + (q.y - 112) * 0.06 : 0);
					oLeaf.z = zy(q.y) + 5; R.spr(S.leaf[q.f], q.x, q.y, oLeaf);
					if (q.land <= 0 || q.y > R.bot) { q.on = false; q.wait = 6 + r() * 14; }
				} else {
					q.y += dt * 10; q.x += (Math.sin(q.p * 2.3) * 10 + wind.at(q.x) * 6) * dt;
					oLeaf.z = 199; R.spr(S.leaf[(Math.floor(q.p * 5) % 2)], q.x, q.y, oLeaf);
					if (q.y > 190 + (k * 23) % 60) { q.land = 8; }
				}
			}
		}
		function swayStep(t) {
			var k, m;
			for (k = 0; k < swayF.length; k++) {
				m = swayF[k][2]; if (m.x + m.w <= R.x0 || m.x >= R.x1) { continue; }
				m = swayF[k][clamp(2 + Math.round(wind.at(m.x) * 2 + Math.sin(t * 1.3 + k) * 0.4), 0, 4)]; R.spr(m, m.x, m.y);
			}
		}
		return function frame(dt, t) {
			wind.step(dt);
			cloudStep(dt);
			// the wheel turns, water pours onto it and sheets off the paddles on the down side
			SPIN[0] += dt * 7.5;
			R.spr(S.wheel[Math.floor(SPIN[0]) % WFR], WX - WS / 2, WY - WS / 2, oWheel);
			var sheet = S.sheet[Math.floor(SPIN[0] * 4) % S.sheet.length], pour = S.pour[Math.floor(t * 24) % S.pour.length];
			R.spr(sheet, sheet.x, sheet.y, oSheet);
			R.spr(pour, pour.x, pour.y, oPour);
			churnStep(t);
			spray.draw(dt);
			// the pool mirrors the wheel and the mill
			R.reflect(refPool);
			R.reflect(refBridge);
			flowStep(dt);
			GT[0] += dt; drawGlints(glints, GT[0]); drawGlints(farGlints, GT[0]); drawGlints(nearGlints, GT[0]);
			foamStep(t);
			troutStep(dt);
			rings.draw(dt);
			dropStep(dt);
			// the kingfisher
			kfStep(dt);
			if (kf.st !== "under") { oKf.flip = kf.flip; R.spr(S.kf[kf.pose], kf.x - KOX, kf.y - KOY, oKf); }
			dragonStep(dt, t);
			squirrelStep(dt);
			moteStep(dt, t);
			dappleStep(t);
			leafStep(dt);
			smoke.draw(dt);
			swayStep(t);
		};
	}

	PX.scene({
		id: "mill", name: "The Old Watermill", bg: 0x142218, focus: [0.5, 0.55], tall: 0.5,
		palette: { keys: [0xfff6cc, 0xe8f0a0, 0x0c160e, 0x2e5226, 0x6a9a36, 0xe8762a, 0x1a86c8, 0x48c8f0, 0x8e2c1c, 0xe07a28, 0xf4fcfa, 0x16302c, 0x4a3622, 0xb4559a, 0x5c5446], size: 72 },
		paint: sceneSteps(),
		start: start
	});
})();
