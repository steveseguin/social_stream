/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Book Barge. An overcast autumn afternoon on a canal. A narrowboat moored along the towpath sells
   books: deep green cabin sides with red panels and a roses-and-castles panel, BOOKS lettered on its side, brass-rimmed
   windows full of coloured spines, and in the big window a reading lamp hanging over a reader in an armchair. A cat sits
   on the roof among geraniums and crates of books; smoke rises from the stovepipe. Beyond it a brick humpback bridge, a
   towpath with a bench and a lamp, trees in gold, rust and olive, all mirrored in the still water with fallen leaves
   drifting on it. Every 25 to 40 s the wake of an unseen boat arrives: the barge lifts and rocks, its ropes tighten and
   slacken, the lamp inside swings, water slaps the banks; then it settles. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, mul = PX.mul, scale = PX.scale, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp;

	// ---------------------------------------------------------------- the layout
	// WL: the water's surface along the barge's near side; BANK: the towpath's edge behind it; BWL: where the bridge's
	// face meets the water; NEAR: the near bank's edge. The barge runs from SX (stern) to BX (bow).
	var WL = 206, BANK = 178, BWL = 166, NEAR = 249, SX = 166, BX = 422, TPX = 134;
	var BRX = 92, BRW = 80, ARCH = [56, 128], CROWN = 128;
	// the cabin and its windows: [x0, x1, y0, y1]; W3 is the big window with the lamp and the reader
	var CAB = [194, 388, 164, 194], W1 = [224, 238, 172, 182], W2 = [246, 260, 172, 182], W3 = [270, 310, 170, 187], W4 = [318, 332, 172, 182], SIGN = [340, 384, 170, 186];
	var Z_SKY = 1, Z_FAR = 4, Z_TREE = 8, Z_BANK = 12, Z_BRIDGE = 14, Z_WATER = 20, Z_BOAT = 40, Z_NEAR = 60, Z_BRANCH = 80;

	function bridgeTop(x) { var u = (x - BRX) / BRW; return 99 + 9 * u * u; }
	function archY(x) { var u = (x - (ARCH[0] + ARCH[1]) / 2) / ((ARCH[1] - ARCH[0]) / 2); return u <= -1 || u >= 1 ? 999 : BWL - (BWL - CROWN) * Math.sqrt(1 - u * u); }

	// ---------------------------------------------------------------- the sky
	// Low cloud in large soft forms, a few close greys: a lit top where a form rises, a darker underside, gaps of paler
	// sky; the cloud thins toward a pale break over the horizon (which the water, mirroring it, takes too).
	function sky(P, S) {
		var top = P.top;
		P.z = Z_SKY;
		P.dith = PX.SOFT;
		P.rect(0, top, 480, BANK - top, function (x, y) {
			var v = clamp((y - top) / (150 - top), 0, 1), u = clamp((y - 60) / 60, 0, 1), xs = x / 150 + 7 + y / 500, d, g, th, bg, c, a;
			d = fbm(xs, y / 34, 4, 5); g = (fbm(xs, (y + 5) / 34, 4, 5) - d) * 1.6;
			bg = mix(mix(0x9c988e, 0xb4aea2, v), 0xe0d8c4, u * u);
			th = 0.47 + u * 0.12;
			if (d < th - 0.04) { return bg; }
			c = mix(0x88847e, 0xccc4b4, clamp(0.45 + g * 9 + (d - 0.55) * 1.2, 0, 1));
			c = mix(c, 0xd8d0be, u * 0.5);
			a = clamp((d - th + 0.04) / 0.08, 0, 1);
			return mix(bg, c, a);
		});
		P.dith = 0;
	}

	// ---------------------------------------------------------------- trees
	// A tree's canopy. o.m: big masses [[cx, cy, r], ...] that overlap into one outline; o.notch: bites of sky out of the
	// outline; o.hole: gaps right through near the limbs; o.limbs: [[x0, y0, x1, y1, width], ...] painted first, so they
	// show below the canopy and in its gaps; o.cols: [inner shadow, shade, mid, lit]; o.sp: the leaf clumps' spacing.
	// Each mass is a low dome covered in small clumps of leaves; the light (from the upper left) falls on the surface
	// they make together, so every clump has a lit top-left edge and a darker underside, the hollows between clumps and
	// the undersides of the masses go dark, and the edge all round breaks up into single and double leaves.
	// leaf-sized noise: staggered pairs of pixels (a leaf seen side on) mixed with single ones
	function leafy(x, y, seed) { return 0.6 * hash((x + (y & 1)) >> 1, y, seed) + 0.4 * hash(x, y, seed + 1); }
	function canopy(P, o) {
		var m = o.m, n = m.length, cols = o.cols, seed = o.seed, s = o.sp, notch = o.notch || [], hole = o.hole || [], cuts = notch.concat(hole);
		var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, k, i, j, x, y, w, h, gw, gh, CX, CY, CR, H, C, X, Y, D, Hm, best, q, dx, dy, d, E, f, c;
		var gx, gy, nl, lam, v, hl, hr, hu, hd, top = P.top;
		for (k = 0; k < o.limbs.length; k++) { q = o.limbs[k]; P.curve([q[0], q[1], (q[0] + q[2]) / 2 + q[5], (q[1] + q[3]) / 2, q[2], q[3]], 0x2e2622, (function (a) { return function (u) { return a - (a - 1.2) * u; }; })(q[4])); }
		for (k = 0; k < n; k++) { x0 = Math.min(x0, m[k][0] - m[k][2] * 1.2); x1 = Math.max(x1, m[k][0] + m[k][2] * 1.2); y0 = Math.min(y0, m[k][1] - m[k][2] * 1.1); y1 = Math.max(y1, m[k][1] + m[k][2] * 1.1); }
		x0 = Math.max(0, Math.floor(x0)); x1 = Math.min(479, Math.ceil(x1)); y0 = Math.max(top, Math.floor(y0)); y1 = Math.min(BANK, Math.ceil(y1));
		w = x1 - x0 + 1; h = y1 - y0 + 1;
		if (w <= 0 || h <= 0) { return; }
		// the clumps on a jittered grid
		gw = Math.ceil(w / s) + 2; gh = Math.ceil(h / s) + 2;
		CX = new Float32Array(gw * gh); CY = new Float32Array(gw * gh); CR = new Float32Array(gw * gh);
		for (j = 0; j < gh; j++) {
			for (i = 0; i < gw; i++) {
				k = j * gw + i;
				CX[k] = x0 + (i - 0.5) * s + (hash(i, j, seed) - 0.5) * s * 0.8;
				CY[k] = y0 + (j - 0.5) * s + (hash(i, j, seed + 1) - 0.5) * s * 0.8;
				CR[k] = s * (0.5 + 0.45 * hash(i, j, seed + 2));
			}
		}
		// the surface: the masses' low domes plus the clumps on them (-999 off the canopy)
		H = new Float32Array(w * h);
		for (y = 0; y < h; y++) {
			for (x = 0; x < w; x++) {
				X = x0 + x + 0.5; Y = y0 + y + 0.5; D = 9; Hm = 0;
				for (k = 0; k < n; k++) {
					dx = (X - m[k][0]) / m[k][2]; dy = (Y - m[k][1]) / (m[k][2] * 0.9); d = dx * dx + dy * dy;
					if (d < D) { D = d; }
					if (d < 1) { Hm = Math.max(Hm, m[k][2] * 0.8 * (1 - d)); }
				}
				D = Math.sqrt(D);
				i = y * w + x; H[i] = -999;
				if (D > 1.25) { continue; }
				best = -0.35 * s;
				gx = Math.floor((X - x0) / s + 0.5); gy = Math.floor((Y - y0) / s + 0.5);
				for (j = gy - 1; j <= gy + 1; j++) {
					for (k = gx - 1; k <= gx + 1; k++) {
						if (j < 0 || k < 0 || j >= gh || k >= gw) { continue; }
						q = j * gw + k; dx = X - CX[q]; dy = Y - CY[q]; d = (dx * dx + dy * dy) / (CR[q] * CR[q]);
						if (d < 1) { best = Math.max(best, CR[q] * Math.sqrt(1 - d)); }
					}
				}
				// the clumps push the outline out where they sit on it
				E = D - 0.16 * best / s;
				f = 0;
				for (k = 0; k < cuts.length; k++) {
					q = cuts[k]; dx = X - q[0]; dy = Y - q[1]; d = Math.sqrt(dx * dx + dy * dy) / q[2] - 0.25 * hash(Math.floor(X), Math.floor(Y), seed + 20 + k);
					if (d < 1) { f = 1; break; }
					if (d < 1.8) { Hm -= (1.8 - d) * q[2] * 0.9; }
				}
				if (f) { continue; }
				// the leafy edge: single and double leaves, thinning out
				if (E > 0.84) {
					f = (E - 0.84) / 0.3;
					if (leafy(Math.floor(X), Math.floor(Y), seed + 9) < f) { continue; }
				}
				H[i] = o.mk * Hm + 0.8 * best;
			}
		}
		// the light on that surface
		C = new Int32Array(w * h);
		for (y = 0; y < h; y++) {
			for (x = 0; x < w; x++) {
				i = y * w + x; C[i] = -1;
				if (H[i] < -900) { continue; }
				hl = x > 0 && H[i - 1] > -900 ? H[i - 1] : H[i] - 3; hr = x < w - 1 && H[i + 1] > -900 ? H[i + 1] : H[i] - 3;
				hu = y > 0 && H[i - w] > -900 ? H[i - w] : H[i] - 3; hd = y < h - 1 && H[i + w] > -900 ? H[i + w] : H[i] - 3;
				gx = (hr - hl) * 0.5; gy = (hd - hu) * 0.5; nl = Math.sqrt(gx * gx + gy * gy + 1);
				lam = (0.5 * gx + 0.75 * gy + 0.45) / nl;
				v = lam - 0.35 * (y / h) + (leafy(x0 + x, y0 + y, seed + 5) - 0.5) * 0.5;
				C[i] = v > o.t[2] ? cols[3] : v > o.t[1] ? cols[2] : v > o.t[0] ? cols[1] : cols[0];
			}
		}
		P.rect(x0, y0, w, h, function (px2, py2) { return C[(py2 - y0) * w + px2 - x0]; });
		if (o.spots) { for (k = 0; k < n; k++) { q = m[k]; if (q[1] > y0 + h * 0.45) { o.spots.push(Math.round(q[0] - q[2] * 0.4), Math.round(q[1] + q[2] * 0.6), Math.round(q[0] + q[2] * 0.45), Math.round(q[1] + q[2] * 0.5)); } } }
	}
	function mass(P, q, cols, seed) {
		var cx = q[0], cy = q[1], rr = q[2], p1 = hash(seed, 1, 3) * 6.28, p2 = hash(seed, 2, 3) * 6.28;
		P.rect(Math.floor(cx - rr * 1.2), Math.floor(cy - rr * 1.1), Math.ceil(rr * 2.4) + 2, Math.ceil(rr * 2.2) + 2, function (x, y) {
			var dx = (x + 0.5 - cx) / rr, dy = (y + 0.5 - cy) / (rr * 0.88), an = Math.atan2(dy, dx), d, nz, l;
			d = Math.sqrt(dx * dx + dy * dy) / (1 + 0.07 * Math.sin(3 * an + p1) + 0.05 * Math.sin(5 * an + p2));
			if (d > 1.14) { return -1; }
			// the edge: clumps of leaves two pixels across, and a few loose leaves just outside it
			if (d > 0.88 && d > 0.9 + 0.19 * hash(x >> 1, y >> 1, seed)) {
				return d < 1.12 && hash(x, y, seed + 50) < 0.06 ? cols[dy < 0 ? 2 : 1] : -1;
			}
			// lit from the upper left; the tones meet in a leafy, two-pixel line
			nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d) * Math.min(1, d)));
			l = (-0.5 * dx - 0.8 * dy) * 0.75 + 0.4 * nz + (hash(x >> 1, y >> 1, seed + 3) - 0.5) * 0.11;
			return l > 0.62 ? cols[3] : l > 0.22 ? cols[2] : l > -0.28 ? cols[1] : cols[0];
		});
	}
	function trunk(P, x, y0, y1, w, lean) {
		var y, k;
		for (y = y0; y < y1; y++) {
			k = (y - y0) / (y1 - y0);
			P.rect(Math.round(x + lean * (1 - k) - w / 2 - k * 1.5), y, Math.round(w + k * 3), 1, 0x2e2622);
			P.px(Math.round(x + lean * (1 - k) - w / 2 - k * 1.5), y, 0x4a3e34);
		}
	}
	function farTrees(P, S) {
		P.z = Z_FAR;
		// a hazy wood far off, behind everything, low and pale
		P.dith = PX.SOFT;
		P.rect(0, 100, 480, BANK - 100, function (x, y) {
			var h = 124 - 12 * fbm(x / 40, 1.5, 3, 41) - 7 * Math.max(0, Math.sin(x / 31));
			if (y < h) { return -1; }
			return mix(0xb0a68a, 0x989078, clamp((y - h) / 30, 0, 1));
		});
		P.dith = 0;
		// a few nearer, paler crowns in the haze
		mass(P, [30, 118, 18], [0x8a826a, 0x948c72, 0x9e967c, 0xaaa286], 7); mass(P, [10, 126, 14], [0x8a826a, 0x948c72, 0x9e967c, 0xaaa286], 8);
		mass(P, [252, 130, 16], [0x8a826a, 0x948c72, 0x9e967c, 0xaaa286], 9); mass(P, [276, 132, 12], [0x8a826a, 0x948c72, 0x9e967c, 0xaaa286], 10);
		mass(P, [414, 124, 16], [0x8a826a, 0x948c72, 0x9e967c, 0xaaa286], 11); mass(P, [434, 130, 12], [0x8a826a, 0x948c72, 0x9e967c, 0xaaa286], 12);
	}
	var TONES = [-0.2, 0.25, 0.62];
	function trees(P, S) {
		var tall = P.top < -20, spots = S.leafSpots = [], m, T = TONES;
		P.z = Z_TREE;
		// trunks first; then the canopies, their limbs behind them
		trunk(P, 208, 112, 166, 5, -3); trunk(P, 186, 126, 166, 3, 4);
		trunk(P, 334, 100, 166, 6, 2); trunk(P, 304, 124, 166, 3, -5); trunk(P, 462, 100, 166, 5, 0);
		trunk(P, 40, 112, 160, 4, 2);
		// a small dark olive tree on the bank behind the bridge, its top leaning left
		canopy(P, { m: [[40, 100, 17], [24, 106, 11], [58, 105, 12], [44, 82, 13], [30, 86, 10], [52, 90, 9], [34, 70, 9]],
			notch: [[62, 89, 3.5]], hole: [[42, 110, 3]], limbs: [[40, 116, 32, 98, 2.4, -2], [40, 116, 50, 100, 2, 2]],
			cols: [0x2c3020, 0x40442a, 0x565a32, 0x6e703e], mk: 0.6, sp: 7, seed: 57, t: T });
		// the rust-red tree behind the bridge's end, taller on its left (in the tall shapes every crown goes on up)
		m = [[204, 104, 22], [226, 100, 17], [184, 104, 15], [214, 82, 18], [194, 74, 15], [198, 58, 11], [228, 80, 11], [236, 114, 10], [178, 120, 10]];
		if (tall) { m.push([210, 54, 17], [190, 46, 15], [222, 40, 13], [200, 28, 16], [214, 20, 10], [192, 12, 11]); }
		canopy(P, { m: m, notch: tall ? [[242, 90, 4.5], [179, 84, 4], [226, 26, 3.5]] : [[242, 90, 4.5], [179, 84, 4], [215, 61, 4]], hole: [[212, 118, 3], [216, 115, 2.5]],
			limbs: [[208, 118, 196, 96, 3, -3], [208, 118, 224, 96, 2.6, 2], [208, 118, 214, 80, 2.2, 0], [186, 128, 182, 108, 2, -1]],
			cols: [0x4a2018, 0x6e3222, 0x964a2e, 0xbc6a3e], mk: 0.6, sp: 9, seed: 21, t: T, spots: spots });
	}
	// the golden tree and the olive on the right edge (a step of their own: the canopies are slow to paint)
	function treesR(P, S) {
		var tall = P.top < -20, spots = S.leafSpots, m, T = TONES;
		P.z = Z_TREE;
		// the golden tree behind the barge: wide low down, taller on its right
		m = [[330, 104, 28], [364, 100, 26], [298, 112, 18], [392, 112, 16], [344, 74, 26], [312, 80, 18], [376, 70, 19], [366, 42, 16], [346, 50, 15], [326, 56, 13], [398, 86, 12]];
		if (tall) { m.push([356, 26, 22], [330, 36, 16], [386, 34, 16], [350, 6, 18], [374, 4, 15], [376, -14, 12], [338, -2, 10]); }
		canopy(P, { m: m, notch: tall ? [[407, 70, 6], [298, 62, 5], [395, 16, 4], [326, 16, 3.5]] : [[407, 70, 6], [298, 62, 5], [348, 30, 4]], hole: [[340, 118, 3.5], [345, 115, 3], [356, 106, 2.5]],
			limbs: [[334, 108, 320, 88, 3.4, -3], [334, 108, 350, 98, 3, 2], [334, 108, 360, 82, 2.6, 4], [304, 126, 298, 108, 2.2, -1]],
			cols: [0x6a4a1e, 0x94702c, 0xbc9438, 0xdcb650], mk: 0.6, sp: 10, seed: 33, t: T, spots: spots });
		// olive on the right edge
		m = [[466, 104, 20], [448, 118, 13], [480, 112, 14], [470, 80, 18], [452, 90, 12], [476, 58, 14], [462, 64, 11]];
		if (tall) { m.push([472, 38, 14], [478, 18, 12], [466, 26, 9]); }
		canopy(P, { m: m, notch: [[449, 72, 4]], hole: [[458, 112, 2.5], [462, 115, 2.5]], limbs: [[462, 112, 452, 96, 2.6, -2], [462, 112, 472, 90, 2.4, 1]],
			cols: [0x34381e, 0x4c5028, 0x666c34, 0x868a48], mk: 0.6, sp: 8, seed: 45, t: T, spots: spots });
	}

	// ---------------------------------------------------------------- the bridge
	function bridge(P, S) {
		var x, y, top, k, a, c;
		P.z = Z_BRIDGE;
		// the face: courses of brick with a darker ring of headers round the arch, stone coping on the parapet
		P.rect(BRX - BRW - 2, 90, BRW * 2 + 4, BWL - 90 + 1, function (px2, py2) {
			var t = bridgeTop(px2), row, col, ay = archY(px2), ring, dx, u;
			if (py2 < t) { return -1; }
			if (py2 >= ay) { return -1; }
			if (py2 < t + 3) { return py2 === Math.ceil(t) ? 0xc8c0b0 : py2 < t + 2 ? 0xa8a090 : 0x6a625a; }
			// the arch ring: voussoirs standing on end
			u = Math.atan2(py2 - BWL, px2 - (ARCH[0] + ARCH[1]) / 2);
			dx = (px2 - (ARCH[0] + ARCH[1]) / 2) / ((ARCH[1] - ARCH[0]) / 2 + 6); ring = dx * dx + Math.pow((BWL - py2) / (BWL - CROWN + 6), 2);
			if (ring < 1 && py2 < ay) {
				k = Math.floor(u * 30);
				return k % 2 ? 0x8a3a26 : (Math.floor(u * 60) % 2 ? 0x6a2a1c : 0x9a4a30);
			}
			row = Math.floor((py2 - t) / 3); col = Math.floor((px2 + (row % 2) * 3) / 6);
			if ((py2 - Math.floor(t)) % 3 === 2 || (px2 + (row % 2) * 3) % 6 === 5) { c = 0x6a5446; }
			else { c = hash(col, row, 7) < 0.25 ? 0x8a4430 : hash(col, row, 8) < 0.5 ? 0xa45a3a : 0x9a5034; }
			// the face darkens toward the water (damp) and toward its ends
			c = mix(c, 0x3a2a22, clamp((py2 - 140) / 40, 0, 1) * 0.45);
			return c;
		});
		// through the arch: its dark barrel, and daylight on the water beyond
		P.rect(ARCH[0], CROWN, ARCH[1] - ARCH[0], BWL - CROWN + 1, function (px2, py2) {
			var ay = archY(px2), d;
			if (py2 < ay) { return -1; }
			d = Math.min(px2 - ARCH[0], ARCH[1] - px2, py2 - ay);
			if (py2 > BWL - 6 && px2 > 84 && px2 < 118) { return mix(0x8a8a78, 0xb8b4a0, clamp((py2 - BWL + 6) / 6, 0, 1)); }
			if (d > 8 && py2 > BWL - 22) { return mix(0x6a6a54, 0x9a9878, clamp((py2 - BWL + 22) / 16, 0, 1)); }
			return mix(0x2a201c, 0x40302a, clamp(d / 10, 0, 1));
		});
		// the towpath's ledge under the arch
		P.rect(112, BWL - 6, ARCH[1] - 112, 6, 0x5a5048); P.rect(112, BWL - 6, ARCH[1] - 112, 1, 0x8a8276);
		// the wing walls stepping down to the towpath on the right
		for (x = BRX + BRW - 2; x < BRX + BRW + 10; x++) {
			top = bridgeTop(BRX + BRW - 2) + (x - BRX - BRW + 2) * 3;
			P.rect(x, Math.round(top), 1, BANK - Math.round(top), x % 6 === 0 ? 0x6a5446 : 0x9a5034);
			P.px(x, Math.round(top), 0xc8c0b0);
		}
		S.bridgeTop = [];
		for (x = 0; x < 200; x++) { S.bridgeTop.push(Math.round(bridgeTop(x))); }
	}

	// ---------------------------------------------------------------- the towpath, bench, lamp and mooring rings
	function bank(P, S) {
		var x, k;
		P.z = Z_BANK;
		// the grass verge and the towpath, with the canal's stone edge; the path comes out from under the bridge at TPX
		P.rect(BRX + BRW + 2, 164, 480 - BRX - BRW - 2, 5, function (x2, y2) { return hash(x2 >> 1, y2, 3) < 0.3 ? 0x5a5a2e : 0x6a6834; });
		P.rect(BRX + BRW + 2, 164, 480 - BRX - BRW - 2, 1, 0x8a8648);
		P.rect(TPX, 167, 480 - TPX, 9, function (x2, y2) { if (y2 < 169 && x2 > BRX + BRW + 1) { return -1; } return hash(x2, y2, 5) < 0.2 ? 0x9a9280 : hash(x2, y2, 6) < 0.15 ? 0x6e685c : 0x847c6c; });
		P.rect(TPX, 176, 480 - TPX, 2, 0xb8b2a4); P.rect(TPX, 177, 480 - TPX, 1, 0x5a5650);
		// its end steps down into the water in two stone courses
		P.rect(TPX - 3, 172, 3, 6, 0x6e685c); P.rect(TPX - 3, 172, 3, 1, 0x9a9280); P.rect(TPX - 1, 167, 1, 6, 0x5a5650);
		// fallen leaves on the path
		for (k = 0; k < 80; k++) { x = TPX + 2 + hash(k, 1, 9) * (476 - TPX); P.px(x, 169 + Math.floor(hash(k, 2, 9) * 7), hash(k, 3, 9) < 0.5 ? 0xd89a3a : 0xb0582a); }
		// mooring rings on the edge
		for (k = 0; k < 2; k++) { x = k ? 452 : 146; P.rect(x - 1, 174, 3, 3, 0x2a2624); P.px(x, 175, 0x847c6c); P.px(x - 1, 174, 0x6a6460); }
		S.rings = [[146, 176], [452, 176]];
		// the lamp post on the towpath (nearer than anyone crossing the bridge)
		P.z = Z_BRIDGE + 1;
		P.rect(154, 126, 2, 50, 0x23262a); P.rect(154, 126, 1, 50, 0x4a4e54); P.rect(152, 172, 6, 4, 0x23262a);
		A.solid(P, [0x1c1e22, 0x2e3236, 0x5a5e64], function (L) { L.poly([150, 118, 160, 118, 158, 128, 152, 128], 1); L.rect(149, 116, 12, 2, 1); L.rect(153, 113, 4, 3, 1); }, { w: 16, h: 20, x: 147, y: 111 });
		P.rect(152, 119, 6, 8, 0xa8a698); P.rect(152, 119, 1, 8, 0xd8d4c4); P.rect(154, 119, 2, 8, 0x8a8a80);
		P.z = Z_BANK;
		// the bench beyond the bow
		A.solid(P, [0x3a2a20, 0x5a4230, 0x86664a], function (L) { L.rect(430, 160, 34, 3, 1); L.rect(430, 165, 34, 2, 1); L.rect(432, 167, 2, 7, 1); L.rect(460, 167, 2, 7, 1); L.rect(431, 156, 2, 13, 1); L.rect(461, 156, 2, 13, 1); }, { w: 44, h: 24, x: 425, y: 153 });
	}

	// ---------------------------------------------------------------- the water
	function water(P, S) {
		var bot = P.bot;
		P.z = Z_WATER;
		P.dith = PX.SOFT;
		P.rect(0, BWL, 480, NEAR + 6 - BWL, function (x, y) {
			if (x >= TPX - 3 && y < BANK && (x > BRX + BRW + 1 || y > BWL)) { return -1; }
			if (x >= BRX - BRW && x <= BRX + BRW && y < BWL + 1 && y >= archY(x)) { return -1; }
			return mix(0x4e4e40, 0x8a8878, clamp((y - BANK) / 80, 0, 1));
		});
		P.dith = 0;
		// what stands beyond the water, upside down in it: the bridge and its arch, the towpath and the trees
		P.mirror(BWL + 1, 90, { a0: 0.78, a1: 0.3, only: Z_WATER, tint: 0x40423a, tintA: 0.38, x0: 0, x1: TPX - 4 });
		P.mirror(BANK, 80, { a0: 0.76, a1: 0.28, only: Z_WATER, tint: 0x40423a, tintA: 0.38, x0: TPX - 3, x1: 479 });
		// long calm streaks across it: the grey sky caught where the surface tilts, darker troughs under them
		var r = PX.rng(17), k, y, x, len, n, v;
		for (y = BWL + 2; y < NEAR + 2; y++) {
			v = clamp((y - BWL) / (NEAR - BWL), 0, 1); n = 1.5 + v * 3.5;
			for (k = 0; k < n; k++) {
				if (r() > 0.55) { continue; }
				x = r() * 480; len = 3 + r() * (6 + v * 26);
				P.rect(Math.round(x), y, Math.round(len), 1, function (px2, py2) { return P.zb[(py2 - P.oy) * 480 + px2] === Z_WATER ? (r() < 0.82 ? 0x9a9a8c : 0xb4b2a2) : -1; }, 0.5 + v * 0.3);
				if (r() < 0.5) { P.rect(Math.round(x + len * 0.3), y + 1, Math.round(len * 0.5), 1, function (px2, py2) { return P.zb[(py2 - P.oy) * 480 + px2] === Z_WATER ? 0x2e3028 : -1; }, 0.4); }
			}
		}
	}

	// ---------------------------------------------------------------- the near bank
	function nearBank(P, S) {
		var bot = P.bot, k, x, r, lx, ly, lc;
		P.z = Z_NEAR;
		P.rect(0, NEAR - 3, 480, bot - NEAR + 3, function (x2, y2) {
			var e = NEAR + Math.round(Math.sin(x2 / 23) * 1.5 + Math.sin(x2 / 7) * 0.8), d = y2 - e, n;
			if (d < 0) { return -1; }
			if (d === 0) { return 0x8a8456; }
			if (d < 3) { return 0x3a3622; }
			// grass in long soft bands
			n = fbm(x2 / 30, y2 / 6, 2, 13);
			return mix(n < 0.5 ? 0x4a4c28 : 0x585a30, 0x2a2c1a, clamp(d / 70, 0, 1) * 0.5);
		});
		// fallen leaves lying on it: a few shapes of two or three pixels, each with a lighter edge
		r = PX.rng(23);
		for (k = 0; k < (bot - NEAR) * 2.4; k++) {
			lx = Math.round(r() * 480); ly = Math.round(NEAR + 4 + r() * (bot - NEAR - 4)); lc = [0xb87a2a, 0x9a4a24, 0xd0a040, 0x7a3a1e][Math.floor(r() * 4)];
			P.rect(lx, ly, 2 + (r() < 0.4 ? 1 : 0), 1, lc); P.px(lx + (r() < 0.5 ? 0 : 1), ly - 1, mix(lc, 0xf0d080, 0.4));
		}
		// reeds at the water's edge
		A.reeds(P, 26, NEAR + 2, { n: 14, h: [12, 26], stem: 0x6a6a34, head: 0x5a3a24, spread: 40, seed: 3 });
		A.reeds(P, 452, NEAR + 2, { n: 10, h: [10, 22], stem: 0x7a7438, head: 0x5a3a24, spread: 34, seed: 5 });
		A.tufts(P, { x0: 0, x1: 480, y: NEAR + 1, n: 60, h: [2, 5], cols: [0x6a6a34, 0x7a7a3c, 0x8a8040], seed: 7 });
		if (bot > 300) {
			// a mooring post and its rope on the bank
			A.solid(P, [0x2a2420, 0x4a3e34, 0x6a5a4a], function (L) { L.rect(196, 276, 10, 40, 1); L.ellipse(201, 276, 5, 2, 1); }, { w: 20, h: 48, x: 191, y: 272 });
			P.ellipse(201, 276, 4, 1.4, 0x8a7a64);
			for (k = 0; k < 4; k++) { P.ellipse(201, 296 + k * 2, 7 - k, 2, k % 2 ? 0xa89068 : 0xc8b088); }
			// nearer the eye the fallen leaves are big enough to show their shape, and the grass is long at the foot
			// (they lie in drifts, as the wind left them)
			r = PX.rng(29);
			for (k = 0; k < 60; k++) {
				x = [190, 262, 330, 404, 236, 372][k % 6] + (r() - 0.5) * 70; ly = 288 + ((k % 6) * 0.17 + r() * 0.3) * (bot - 292);
				ly = Math.min(bot - 3, ly);
				bigLeaf(P, x, ly, 2.4 + (ly - 288) / 15 + r() * 1.4, r() * 6.28, [0xc88a2e, 0xa8502a, 0xdcaa44, 0x8a4022, 0xb8702a][Math.floor(r() * 5)]);
			}
			A.reeds(P, 176, NEAR + 3, { n: 9, h: [14, 30], stem: 0x6a6a34, head: 0x5a3a24, spread: 22, seed: 11 });
			A.reeds(P, 430, NEAR + 3, { n: 8, h: [12, 26], stem: 0x7a7438, head: 0x5a3a24, spread: 20, seed: 13 });
			A.tufts(P, { x0: 0, x1: 480, y: bot - 1, n: 70, h: [6, 16], cols: [0x3a3c20, 0x4a4c28, 0x5a5a30], seed: 17 });
			grassBlades(P, NEAR + 8, bot);
			// a coil of spare rope lying by the post, and fungi in the grass
			ropeCoil(P, 224, 312);
			fungi(P, 188, 318, 3, 41); fungi(P, 278, 296, 2, 43); fungi(P, 392, 330, 4, 47); fungi(P, 330, bot - 14, 2, 53);
		}
	}
	// blades of grass standing out of the bank, longer and lighter-tipped the nearer they are, in loose clumps
	function grassBlades(P, y0, y1) {
		var r = PX.rng(61), k, j, x, y, h, n, cx, cy, lean;
		for (k = 0; k < 90; k++) {
			cx = r() * 480; cy = y0 + r() * (y1 - y0); n = 4 + ((r() * 7) | 0);
			for (j = 0; j < n; j++) {
				x = Math.round(cx + (r() - 0.5) * 10); y = Math.round(cy + (r() - 0.5) * 4);
				h = Math.round(2 + (y - y0) / (y1 - y0) * 7 + r() * 3); lean = r() < 0.5 ? -1 : 1;
				P.line(x, y, x + (h > 5 ? lean : 0), y - h, r() < 0.5 ? 0x5a5e30 : 0x4a4e28);
				P.px(x + (h > 5 ? lean : 0), y - h, r() < 0.5 ? 0x8a8a48 : 0x76783e);
			}
		}
	}
	// a coil of rope lying on the grass: rings inside rings, lit on their far side, and its end trailing off
	function ropeCoil(P, x, y) {
		var k;
		P.ellipse(x, y + 1, 11, 3.6, 0x2a2a18);
		for (k = 0; k < 4; k++) { P.ellipse(x, y - k * 0.4, 10 - k * 2.2, 3.4 - k * 0.6, k % 2 ? 0xa89068 : 0xc8b088); P.ellipse(x, y - k * 0.4 + 0.6, 8.6 - k * 2.2, 2.6 - k * 0.6, k % 2 ? 0x8a7450 : 0xa89068); }
		P.ellipse(x, y - 1.6, 2, 0.8, 0x3a3420);
		P.curve([x + 9, y + 1, x + 16, y + 3, x + 24, y + 2], 0xb8a070, 1);
	}
	// a little cluster of toadstools: n caps, brown with a pale lit top and a cream stalk
	function fungi(P, x, y, n, seed) {
		var r = PX.rng(seed), k, cx, cy, w;
		for (k = 0; k < n; k++) {
			cx = Math.round(x + (r() - 0.5) * 10); cy = Math.round(y + (r() - 0.5) * 3); w = 2 + ((r() * 2.5) | 0);
			P.rect(cx, cy - 3, 1, 3, 0xe0d4b4);
			P.ellipse(cx + 0.5, cy - 3.5, w, 1.6, 0x8a4a26); P.rect(cx - w + 2, cy - 5, w * 2 - 3, 1, 0xc88a52); P.px(cx, cy - 5, 0xe8b882);
		}
	}
	// a fallen leaf lying flat: an almond shape turned by a, a lit edge and a darker midrib, a stalk
	function bigLeaf(P, x, y, s, a, col) {
		var c = Math.cos(a), sn = Math.sin(a), w = s * 0.45, j, pts = [0, -s, w, -s * 0.3, w * 0.8, s * 0.4, 0, s, -w * 0.8, s * 0.4, -w, -s * 0.3], q = [];
		for (j = 0; j < pts.length; j += 2) { q.push(x + pts[j] * c - pts[j + 1] * sn * 0.6, y + pts[j] * sn + pts[j + 1] * c * 0.6); }
		P.poly(q, mix(col, 0x2a2418, 0.15));
		P.poly([q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]], mix(col, 0xf0d080, 0.25));
		P.line(Math.round(q[0]), Math.round(q[1]), Math.round(q[6]), Math.round(q[7]), mix(col, 0x3a2414, 0.45));
		P.px(Math.round(x - sn * s * 1.2), Math.round(y + c * s * 0.72), 0x3a2a1a);
	}

	// ---------------------------------------------------------------- the branch hanging over the top right corner
	function branch(P, S) {
		var top = P.top;
		P.z = Z_BRANCH;
		P.curve([492, top + 6, 452, 8, 410, 18, 372, 30], 0x2a2018, function (t) { return 6 - t * 4.5; });
		P.curve([440, 12, 432, 30, 428, 46], 0x2a2018, 2);
		P.curve([400, 22, 392, 36, 394, 50], 0x2a2018, 1);
		var bc = [0x7a4a16, 0xa86e24, 0xd09234, 0xeeb84c], k, bm = [[470, 6, 14], [446, 16, 9], [436, 32, 10], [410, 38, 9], [386, 34, 7], [454, 44, 8], [398, 50, 6]];
		if (top < -20) { P.curve([500, -70, 474, -40, 456, -12, 446, 10], 0x2a2018, 4); bm.push([476, -48, 15], [450, -30, 10], [462, -16, 8]); }
		for (k = 0; k < bm.length; k++) { spray(P, bm[k][0], bm[k][1], bm[k][2], bc, 71 + k * 5); }
	}
	// a spray of leaves hanging from a twig at (x, y), about r across: pointed leaves fanned out and drooping, the ones
	// behind in shade, the front ones lit along their upper edge
	function spray(P, x, y, r, cols, seed) {
		var n = Math.round(r * 1.6) + 5, k, a, l, wd, bx, by, ca, sa, back, c, e;
		for (back = 1; back >= 0; back--) {
			for (k = 0; k < n; k++) {
				if ((hash(k, 0, seed) < 0.4 ? 1 : 0) !== back) { continue; }
				// where along the spray this leaf grows, and which way it points: out from the twig and down
				bx = x + (hash(k, 1, seed) - 0.5) * r * 1.1; by = y - r * 0.35 + hash(k, 2, seed) * r * 0.9;
				a = Math.atan2(by - y + r * 0.45, bx - x) + (hash(k, 3, seed) - 0.5) * 0.9;
				if (a < -0.3 && a > -2.8) { a = -a; }
				l = 3.5 + r * 0.32 + hash(k, 4, seed) * 2.5; wd = l * 0.42; ca = Math.cos(a); sa = Math.sin(a);
				c = back ? (hash(k, 5, seed) < 0.5 ? cols[0] : cols[1]) : (sa < 0.5 ? cols[3] : cols[2]);
				e = back ? cols[0] : cols[1];
				P.poly([bx, by, bx + ca * l * 0.45 - sa * wd, by + sa * l * 0.45 + ca * wd, bx + ca * l, by + sa * l, bx + ca * l * 0.45 + sa * wd, by + sa * l * 0.45 - ca * wd], c);
				// its midrib, and its shaded lower edge
				if (!back && l > 5) { P.line(bx + ca, by + sa, bx + ca * (l - 2), by + sa * (l - 2), e); }
			}
		}
	}

	// ---------------------------------------------------------------- the barge
	function boatHull(L) {
		var x, y;
		// the black hull: the stern rounds under at the left, the bow rises and draws to a point at the right
		L.poly([SX + 6, 194, BX - 30, 194, BX - 8, 190, BX, 187, BX - 4, 196, BX - 12, WL + 3, SX + 12, WL + 3, SX + 2, 200], 0x1c1a1e);
		// the top of the gunwale catches the sky; a red and a cream line along the side
		L.line(SX + 6, 194, BX - 30, 194, 0x6a6a72); L.line(BX - 30, 194, BX - 8, 190, 0x6a6a72); L.line(BX - 8, 190, BX, 187, 0x6a6a72);
		L.line(SX + 4, 197, BX - 26, 197, 0x9a2a22); L.line(BX - 26, 197, BX - 6, 193, 0x9a2a22);
		L.line(SX + 6, 198, BX - 26, 198, 0x2a2626);
		// below the waterline: the dark red of the antifouling (it shows when the barge lifts)
		L.rect(SX + 12, WL, BX - SX - 26, 3, 0x4a1c18);
	}
	function boatCabin(L) {
		var x, k;
		// the cabin side: deep green, a red cant rail along its top, panels framed in red with a cream coach line
		L.rect(CAB[0], CAB[2], CAB[1] - CAB[0], CAB[3] - CAB[2], 0x1e4634);
		L.rect(CAB[0], CAB[2], CAB[1] - CAB[0], 3, 0x9a2a22); L.rect(CAB[0], CAB[2], CAB[1] - CAB[0], 1, 0xc8483a);
		L.rect(CAB[0], CAB[3] - 2, CAB[1] - CAB[0], 2, 0x14302a);
		L.rect(CAB[0] + 2, 169, CAB[1] - CAB[0] - 4, 1, 0xd8c48a); L.rect(CAB[0] + 2, CAB[3] - 4, CAB[1] - CAB[0] - 4, 1, 0xd8c48a);
		L.rect(CAB[0], CAB[2], 2, CAB[3] - CAB[2], 0x14302a);
		// the roof: grey with a lit edge, a little camber
		L.rect(CAB[0] - 1, CAB[2] - 4, CAB[1] - CAB[0] + 2, 4, 0x8a867c); L.rect(CAB[0] - 1, CAB[2] - 4, CAB[1] - CAB[0] + 2, 1, 0xc4beb0); L.rect(CAB[0] - 1, CAB[2] - 1, CAB[1] - CAB[0] + 2, 1, 0x5a5650);
	}
	// a brass-rimmed window (its inside painted elsewhere: the frame only, the glass left open)
	function brass(L, w) {
		L.rect(w[0] - 2, w[2] - 2, w[1] - w[0] + 4, 2, 0xc89a48); L.rect(w[0] - 2, w[3], w[1] - w[0] + 4, 2, 0x7a5a2a);
		L.rect(w[0] - 2, w[2], 2, w[3] - w[2], 0xb08840); L.rect(w[1], w[2], 2, w[3] - w[2], 0x8a6a34);
		L.px(w[0] - 2, w[2] - 2, 0xf0d888); L.rect(w[0] - 1, w[2] - 2, 4, 1, 0xf0d888);
	}
	// shelves of books behind a window: rows of spines in many colours, lit by lamp to the amount k (0..1) at x = lx
	var SPINES = [0x8a2a2a, 0x2a4a7a, 0xc8a040, 0x3a6a4a, 0x6a3a6a, 0xd8c8a8, 0xa85a2a, 0x2a2a3a, 0x9a7a4a, 0x4a7a8a];
	// hood: the lamp hangs under a shade at (lx, ly), so its light falls below it in a wide cone and the shelves above
	// stay dim; the books there are wider and quieter, a background for whoever sits in front of them
	function shelves(L, w, lx, ly, k, seed, hood) {
		var x, y, c, s, d, lit, row, X;
		for (y = w[2]; y < w[3]; y++) {
			for (x = w[0]; x < w[1]; x++) {
				s = (y - w[2]) % 6; row = Math.floor((y - w[2]) / 6);
				X = hood && hash(x >> 1, row, seed + 7) < 0.6 ? x >> 1 << 1 : x;
				if (s === 5) { c = 0x4a3020; }
				else if (s === 0) { c = 0x2a1c16; }
				else {
					// (under the hood no two neighbours are the same colour: a run of one colour reads as a hole in the shelf)
					c = SPINES[hood ? (Math.floor(hash(X, row, seed) * 3) + X * 3) % SPINES.length : Math.floor(hash(x, row, seed) * SPINES.length)];
					if (s === 1 && hash(X, hood ? row : y, seed + 1) < 0.3) { c = 0x2a1c16; }
				}
				d = Math.sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly) * 1.6);
				if (hood) {
					lit = clamp(1.25 - d / 17, 0, 1) * clamp((y - ly + 2 + Math.abs(x - lx) * 0.25) / 3, 0.12, 1);
					lit = lit > 0.7 ? 0.8 : lit > 0.4 ? 0.5 : lit > 0.12 ? 0.25 : 0;
					c = mix(mul(c, 0x807064), mul(c, 0xffd8a0), lit);
				} else {
					lit = k * clamp(1.15 - d / 22, 0, 1);
					lit = lit > 0.66 ? 1 : lit > 0.33 ? 0.6 : lit > 0.05 ? 0.3 : 0;
					c = mix(mul(c, 0x8a7a6a), scale(mul(c, 0xffd8a0), 1.25), lit);
				}
				L.px(x, y, c);
			}
		}
	}
	function roses(L) {
		// the roses-and-castles panel near the stern: a castle on a hill under a blue sky, roses at the foot
		var x0 = 200, y0 = 171, k;
		L.rect(x0 - 1, y0 - 1, 20, 19, 0xd8c48a);
		L.rect(x0, y0, 18, 17, 0x6a9ac0); L.rect(x0, y0 + 10, 18, 7, 0x4a7a3a); L.rect(x0, y0 + 9, 18, 1, 0x6a9a4a);
		L.rect(x0 + 5, y0 + 4, 8, 7, 0xe8dcc0); L.rect(x0 + 5, y0 + 2, 2, 2, 0xe8dcc0); L.rect(x0 + 11, y0 + 2, 2, 2, 0xe8dcc0); L.rect(x0 + 8, y0 + 1, 2, 3, 0xe8dcc0);
		L.rect(x0 + 8, y0, 2, 1, 0xc83a2a); L.rect(x0 + 8, y0 + 7, 2, 4, 0x3a2a2a); L.px(x0 + 6, y0 + 5, 0x3a2a2a); L.px(x0 + 11, y0 + 5, 0x3a2a2a);
		for (k = 0; k < 4; k++) { L.rect(x0 + 1 + k * 4, y0 + 13, 3, 3, k % 2 ? 0xd8402a : 0xe86a4a); L.px(x0 + 2 + k * 4, y0 + 14, 0xffd0a0); L.px(x0 + k * 4 + 3, y0 + 16, 0x2a5a2a); }
	}
	function sign(L) {
		L.rect(SIGN[0], SIGN[2], SIGN[1] - SIGN[0], SIGN[3] - SIGN[2], 0x9a2a22);
		L.rect(SIGN[0] + 1, SIGN[2] + 1, SIGN[1] - SIGN[0] - 2, 1, 0xd8c48a); L.rect(SIGN[0] + 1, SIGN[3] - 2, SIGN[1] - SIGN[0] - 2, 1, 0xd8c48a);
		L.text("BOOKS", SIGN[0] + 4, SIGN[2] + 4, 0x3a1210, 2);
		L.text("BOOKS", SIGN[0] + 3, SIGN[2] + 3, 0xf0d890, 2);
	}
	function roofThings(L) {
		var k;
		// the stovepipe with its brass bands and hat
		L.rect(214, 148, 4, 12, 0x1c1c20); L.rect(214, 148, 1, 12, 0x5a5a60); L.rect(214, 152, 4, 1, 0xc89a48); L.rect(214, 156, 4, 1, 0xc89a48); L.rect(212, 146, 8, 2, 0x1c1c20); L.px(212, 146, 0x6a6a70);
		// a plank and a pole along the roof, a coil of rope
		L.rect(226, 158, 70, 2, 0x8a6a46); L.rect(226, 158, 70, 1, 0xb08a5c); L.rect(200, 157, 104, 1, 0x5a4632);
		A.solid(L, [0x6a5838, 0x9a845a, 0xc8b080], function (Q) { Q.ellipse(252, 156, 7, 3, 1); }, { w: 20, h: 10, x: 242, y: 151 });
		L.ellipse(252, 156, 3, 1.2, 0x4a3a24);
		// geraniums in terracotta pots
		for (k = 0; k < 3; k++) {
			var px0 = [234, 312, 326][k];
			A.solid(L, [0x7a3420, 0xa8502a, 0xd07a4a], function (Q) { Q.poly([px0 - 3, 154, px0 + 4, 154, px0 + 3, 160, px0 - 2, 160], 1); }, { w: 12, h: 10, x: px0 - 5, y: 152 });
			A.solid(L, [0x2a4a22, 0x3a6a2a, 0x5a8a3a], function (Q) { Q.ellipse(px0 + 0.5, 151, 5, 3, 1); }, { w: 14, h: 8, x: px0 - 6, y: 147 });
			L.rect(px0 - 2, 147, 2, 2, 0xd83a2a); L.rect(px0 + 2, 148, 2, 2, 0xe85a3a); L.px(px0, 146, 0xf06a4a); L.px(px0 - 1, 147, 0xff8a6a);
		}
		// a crate of books on the roof by the bow
		A.solid(L, [0x5a3e24, 0x7a5a36, 0xa07a4a], function (Q) { Q.rect(342, 150, 22, 10, 1); }, { w: 28, h: 14, x: 339, y: 148 });
		for (k = 0; k < 9; k++) { L.rect(344 + k * 2, 147 + (k % 3), 2, 4 - (k % 3), SPINES[(k * 3) % SPINES.length]); }
		L.rect(342, 154, 22, 1, 0x4a3220);
	}
	function bowThings(L) {
		var k;
		// the cratch board at the bow, painted with a rose
		L.poly([388, 194, 388, 172, 404, 190], 0x1e4634); L.line(388, 172, 404, 190, 0x9a2a22); L.line(389, 174, 401, 189, 0xd8c48a);
		L.rect(391, 182, 4, 4, 0xd8402a); L.px(392, 183, 0xffd0a0); L.px(395, 186, 0x2a5a2a);
		// crates of books in the well deck
		A.solid(L, [0x5a3e24, 0x7a5a36, 0xa07a4a], function (Q) { Q.rect(392, 186, 16, 8, 1); }, { w: 22, h: 12, x: 389, y: 184 });
		for (k = 0; k < 7; k++) { L.rect(393 + k * 2, 183 + (k % 2), 2, 3 - (k % 2), SPINES[(k * 7 + 2) % SPINES.length]); }
	}
	function stern(L) {
		// the tiller: a curved brass and black arm from the rudder post, and a rope fender over the counter
		L.rect(SX + 8, 186, 2, 8, 0x1c1a1e);
		L.curve([SX + 9, 186, SX + 14, 180, SX + 22, 178, SX + 30, 180], 0x1c1a1e, 2);
		L.curve([SX + 9, 186, SX + 14, 180, SX + 22, 178, SX + 30, 180], 0xc89a48, 1);
		L.rect(SX + 29, 179, 3, 2, 0x8a6a46);
		L.rect(SX + 12, 190, CAB[0] - SX - 12, 4, 0x2a2626); L.rect(SX + 12, 190, CAB[0] - SX - 12, 1, 0x6a6a72);
		// the rudder blade standing out behind the counter, its top just clear of the water
		L.poly([SX - 4, 195, SX + 3, 195, SX + 3, WL + 2, SX - 2, WL + 2], 0x1c1a1e); L.line(SX - 4, 195, SX + 3, 195, 0x5a5a62);
		L.rect(SX - 1, 198, 6, 6, 0xb89a68); L.rect(SX - 1, 198, 6, 1, 0xd8c08a); L.rect(SX - 1, 201, 6, 1, 0x8a7048);
	}
	function fenders(L) {
		var k, x;
		for (k = 0; k < 3; k++) {
			x = [236, 300, 362][k];
			L.line(x + 1, 194, x + 1, 197, 0xb8a070);
			L.rect(x - 1, 197, 5, 6, 0xb89a68); L.rect(x - 1, 197, 1, 6, 0xd8c08a); L.rect(x + 3, 197, 1, 6, 0x7a6448);
			L.rect(x - 1, 199, 5, 1, 0x8a7048); L.rect(x - 1, 201, 5, 1, 0x8a7048);
		}
	}
	function boatPaint(P, S) {
		var L = P.layer(SX - 4, 140, BX - SX + 10, WL + 4 - 140), w, k;
		P.z = Z_BOAT;
		boatHull(L);
		boatCabin(L);
		stern(L);
		roses(L);
		sign(L);
		// the windows: shelves of books behind the small ones (the big one is a hole: its inside is drawn under it)
		shelves(L, W1, 290, 176, 0.35, 3); shelves(L, W2, 290, 176, 0.55, 4); shelves(L, W4, 290, 176, 0.55, 5);
		L.eraser = true; L.rect(W3[0], W3[2], W3[1] - W3[0], W3[3] - W3[2], 1); L.eraser = false;
		brass(L, W1); brass(L, W2); brass(L, W3); brass(L, W4);
		// the sky in the small windows' glass
		for (k = 0; k < 3; k++) { w = [W1, W2, W4][k]; L.line(w[0] + 2, w[2], w[0], w[2] + 2, 0xc8c4b8); L.px(w[1] - 3, w[2], 0xa8a498); }
		roofThings(L);
		bowThings(L);
		fenders(L);
		S.body = P.sprite(L);
	}
	// the big window's inside: the shelves, and the reading lamp hanging from the cabin top on its flex, just inside the
	// top of the window. a: how far (px) its swing has carried it
	var LAMP = [293, 175];
	function insidePaint(P, a) {
		var L = P.layer(W3[0], W3[2], W3[1] - W3[0], W3[3] - W3[2]), lx = LAMP[0] + a, ly = LAMP[1];
		shelves(L, W3, lx, ly, 1, 6, true);
		// its flex, the brass shade (the room's light on its left, its rim catching the bulb), the glow under it
		L.line(LAMP[0] + Math.round(a * 0.6), W3[2], lx, ly - 4, 0x1a1614);
		L.px(lx, ly - 4, 0x7a5a2a);
		L.rect(lx - 1, ly - 3, 3, 1, 0xb88a3a); L.px(lx - 1, ly - 3, 0xe8c070);
		L.rect(lx - 2, ly - 2, 5, 1, 0xb88a3a); L.px(lx - 2, ly - 2, 0xe8c070); L.px(lx + 2, ly - 2, 0x7a5a2a);
		L.rect(lx - 3, ly - 1, 7, 1, 0x8a6a30); L.px(lx - 3, ly - 1, 0xc89a48);
		L.rect(lx - 2, ly, 5, 1, 0xffe8a0); L.px(lx, ly, 0xfffbe0);
		L.px(lx, ly + 1, 0xffe8a0);
		return L;
	}
	// The reader, drawn by hand: sunk in a wing-backed armchair of red velvet, seen side on and facing right, silver hair,
	// a mustard cardigan, the open book held in the lamp's light. The far wing of the chair is the dark ground the face
	// stands on; the lamp is up on the right, so the brow, the nose, the chest and the tops of the arms take its light.
	var RD = { v: 0x3e1016, r: 0x6e2024, R: 0x9a3430, T: 0xc45a44, g: 0x86847e, G: 0xbcb8ae, W: 0xe4e0d4, s: 0xa8705a, S: 0xd89c76, L: 0xf4c8a0, k: 0x2a2020, e: 0x5a3a2a, c: 0xe8dcc0, m: 0x6a4a1a, M: 0xb08428, Y: 0xe8c458, b: 0x28406a, u: 0x9a8a6a, p: 0xcfc2a2, P: 0xfff6dc };
	var READER = [
		"..vvvvrrrrrr............",
		"vvvvvrrrrrrrrR..........",
		"vvvvrrrrrrrrrrR.........",
		"vvvvrrrrgGGWrrrR........",
		"vvvvrrrgGGGGGrrR........",
		"vvvvrrrgGGSSLrrR........",
		"vvvvrgGggsSeLrrR........",
		"vvvvrggrgsSSLLrR........",
		"vvvvrrmMYYsSSrR..PP.PP..",
		"vvvvrmMMYYmYcc..pPPuPPp.",
		"vvvvrmMMMYmYYY..LPPuPPs.",
		"vvvvrmmMMYYYYYYSSbbbbbb.",
		"vvvvrmmmMMMMMMms........",
		"vvvvrRRRRRRRRRRRRRTTR...",
		"vvvrrrrrrrrrrrrrrvRRRr..",
		"vvvrrrrrrrrrrrrrrvrRrr..",
		"vvvvrrrrrrrrrrrrrvrrrr.."
	];
	// the head lifted from the book: first the eyes, then the head
	var R_PEEK = [6, "vvvvrgGggsSkLLrR........", 7, "vvvvrggrgsSSLrrR........"];
	var R_UP = [2, "vvvvrrrrgGGWrrR.........", 3, "vvvvrrrgGGGGGrrR........", 4, "vvvvrrrgGGSSLrrR........", 5, "vvvvrgGggsSkLLrR........", 6, "vvvvrggrgsSSLrrR........", 7, "vvvvrrrrrrsSSrrR........", 8, "vvvvrrmMYYsScR...PP.PP.."];
	// a page turned: its corner lifts on the right, it stands, goes over, and settles on the left
	var R_TURN = [
		[8, "vvvvrrmMYYsSSrR..PP.PPP.", 9, "vvvvrmMMYYmYcc..pPPuPPs."],
		[7, "vvvvrggrgsSSLLrR.....P..", 8, "vvvvrrmMYYsSSrR..PP.Pp.."],
		[6, "vvvvrgGggsSeLrrR...P....", 7, "vvvvrggrgsSSLLrR...P...."],
		[7, "vvvvrggrgsSSLLrR.P......"],
		[8, "vvvvrrmMYYsSSrR.PPP.PP.."]
	];
	// a copy of the rows with some of them changed: [row, text, row, text, ...]
	function redraw(rows, ch) {
		var out = rows.slice(), k;
		for (k = 0; k < ch.length; k += 2) { out[ch[k]] = ch[k + 1]; }
		return out;
	}
	function sprites(P, S) {
		var k, a;
		P.z = Z_BOAT;
		S.inside = [];
		for (k = 0; k < 7; k++) { S.inside.push(P.sprite(insidePaint(P, k - 3))); }
		S.reader = { read: P.sprite(READER, RD), peek: P.sprite(redraw(READER, R_PEEK), RD), up: P.sprite(redraw(READER, R_UP), RD), turn: [] };
		for (k = 0; k < R_TURN.length; k++) { S.reader.turn.push(P.sprite(redraw(READER, R_TURN[k]), RD)); }
		// the cat on the roof, sitting facing us: as it sits, licking a paw, washing behind an ear, looking round, its
		// tail's tip up
		a = { o: 0xc87434, d: 0x8a4a20, l: 0xeeaa5c, w: 0xf2ece0, k: 0x1e2416, n: 0xd88a7a, e: 0x5a3a1a };
		S.cat = {
			sit: P.sprite([".l.....l..", ".ol...lo..", ".olllllo..", ".oddoddo..", ".kooooko..", ".oownwoo..", "..owwwo...", ".oowwwoo..", "ooowwwoood", "ooowwwooo.", "oooowoooo.", ".ww...ww.."], a),
			tail: P.sprite([".l.....l..", ".ol...lo..", ".olllllo..", ".oddoddo..", ".kooooko..", ".oownwoo.d", "..owwwo..o", ".oowwwoo.o", "ooowwwoooo", "ooowwwooo.", "oooowoooo.", ".ww...ww.."], a),
			lick: P.sprite(["..........", ".l.....l..", ".ol...lo..", ".olllllo..", ".oddoddo..", ".eooooeo..", "wwownwoo..", "wwowwwo...", ".oowwwoo..", "ooowwwoood", "oooowoooo.", ".w....ww.."], a),
			wash: P.sprite(["ww........", "wwl...l...", ".lol..lo..", "..olllllo.", "..oddoddo.", "..eooooeo.", "..oownwoo.", "...owwwo..", ".oowwwwoo.", "ooowwwoood", "oooowoooo.", ".w....ww.."], a),
			look: P.sprite([".l.....l..", ".ol...lo..", ".olllllo..", ".oddoddo..", ".okoooko..", ".oownwoo..", "..owwwo...", ".oowwwoo..", "ooowwwoood", "ooowwwooo.", "oooowoooo.", ".ww...ww.."], a)
		};
		for (k in S.cat) { if (S.cat.hasOwnProperty(k)) { S.cat[k].x = 290; S.cat[k].y = 148; } }
		S.reader.turn.concat([S.reader.read, S.reader.peek, S.reader.up]).forEach(function (s) { s.x = W3[0]; s.y = W3[2]; });
		// a pair of mallards, swimming left: the drake, the duck
		a = { g: 0x2a5a3a, h: 0x3a7a4a, y: 0xd8b040, w: 0xf0ece0, b: 0x6a3a2a, s: 0x9a9890, t: 0x2a2a2a, k: 0x0e0e0e, m: 0x8a6a4a, n: 0x6a4a32, o: 0xd88a2a };
		S.duck = [
			P.sprite(["..hg.....", ".ghkg....", "y.gw.....", "..bbsssst", "..bbssss.", "...ssss.."], a),
			P.sprite(["..mn.....", ".mmkn....", "o.mn.....", "..mnmnmnn", "..nmnmnm.", "...mnmn.."], a)
		];
		// the cyclist who now and then crosses the bridge, going right: two turns of the pedals
		a = { k: 0x24242a, c: 0x3a4a6a, s: 0xd8a07a, r: 0xa83a2a, h: 0x4a3a2a, m: 0x8a8a8a, w: 0x5a5a60 };
		S.bike = [];
		for (k = 0; k < 4; k++) { S.bike.push(P.sprite(17, 16, (function (ph) { return function (Q) { bikePaint(Q, ph); }; })(k * 1.5708))); }
	}

	// the cyclist, going right, with books in the basket: ph, the cranks' turn
	function bikePaint(Q, ph) {
		var a, j, px1, py1, px2, py2, tyre = 0x1e1e22, fr = 0x2e6a5a, coat = 0xa83a2a, coatD = 0x7a2a22, jeans = 0x34445e, jeansD = 0x262e40;
		function wheel(cx, cy) { for (j = 0; j < 20; j++) { a = j / 20 * 6.2832; Q.px(Math.round(cx + Math.cos(a) * 3), Math.round(cy + Math.sin(a) * 3), tyre); } Q.px(cx, cy, 0x8a8a90); }
		function leg(hx, hy, fx, fy, c) {
			// thigh forward to a knee above the pedal, shin down to it
			var kx = Math.round((hx + fx) / 2 + 1.6), ky = Math.round(Math.min(hy, fy) + (Math.max(hy, fy) - Math.min(hy, fy)) * 0.35);
			Q.line(hx, hy, kx, ky, c); Q.line(kx, ky, fx, fy, c); Q.px(fx + 1, fy, 0x2a2420);
		}
		px1 = Math.round(7 + Math.cos(ph) * 2); py1 = Math.round(12 + Math.sin(ph) * 2); px2 = Math.round(7 - Math.cos(ph) * 2); py2 = Math.round(12 - Math.sin(ph) * 2);
		leg(5, 7, px2, py2, jeansD);
		wheel(3, 12); wheel(13, 12);
		Q.line(3, 12, 7, 12, fr); Q.line(7, 12, 5, 8, fr); Q.line(5, 8, 11, 8, fr); Q.line(11, 8, 7, 12, fr); Q.line(11, 8, 13, 12, fr);
		Q.rect(4, 7, 3, 1, 0x2a2420); Q.rect(11, 6, 2, 1, 0x2a2420); Q.px(11, 7, 0x6a6a70);
		// the basket of books on the front
		Q.rect(12, 7, 4, 3, 0xa8803e); Q.rect(12, 8, 4, 1, 0x8a6430); Q.px(12, 6, 0xb83a2a); Q.px(13, 5, 0x3a5a8a); Q.px(13, 6, 0x3a5a8a); Q.px(14, 6, 0xd8b048); Q.px(15, 6, 0x4a7a4a);
		leg(5, 7, px1, py1, jeans);
		// the rider leaning to the bars: coat, arm, scarf, head
		Q.rect(4, 3, 3, 5, coat); Q.rect(5, 2, 3, 2, coat); Q.px(4, 7, coatD); Q.px(4, 6, coatD);
		Q.line(7, 3, 11, 6, coat); Q.px(11, 6, 0xe0b090);
		Q.rect(6, 2, 2, 1, 0xd8b048);
		Q.rect(7, 0, 2, 2, 0xe0b090); Q.rect(6, 0, 2, 1, 0x4a2e1e); Q.px(6, 1, 0x4a2e1e); Q.px(8, 1, 0xc89070);
	}

	// ---------------------------------------------------------------- running
	// The wake: a train of waves LAM apart whose front runs right at WV px a second from WX0; CRESTS: each wave's height.
	// Its crests lie slanting across the canal: SLANT px further right for each row nearer the eye.
	var WV = 46, LAM = 56, WX0 = -60, SLANT = 3.2, CRESTS = [0.5, 1, 0.85, 0.55, 0.3], HULL = [200, 246, 292, 338, 384];
	// the barge's panels from stern to bow: where its tilt may step
	var SEG = [0, 196, 221, 243, 266, 315, 337, 390, 480];
	// rooks flying over in a loose line: each one's place behind the leader
	var ROOKX = [0, 9, 15, 24, 33, 38], ROOKY = [0, -3, 4, -1, 3, -4];
	function crestAt(tau, k) { return WX0 + WV * tau - (k + 0.25) * LAM; }
	// the rise of the water (-1..1) at x along the barge's side, tau seconds into the wake
	function lift(tau, x) {
		var d = WX0 + WV * tau - x, u, k, f;
		if (d <= 0 || d >= CRESTS.length * LAM) { return 0; }
		u = d / LAM; k = Math.floor(u); f = u - k;
		return (CRESTS[k] * (1 - f) + (k + 1 < CRESTS.length ? CRESTS[k + 1] : 0) * f) * Math.sin(6.2832 * u);
	}
	function start(R, S) {
		var ib = R.ib, zb = R.zb, base = R.base, top = R.top, rows = R.bot - R.top, r = R.rnd, k, j0;
		var oDuck = { z: Z_BOAT }, oDuckF = { z: Z_BOAT, flip: true }, oBike = { z: Z_BANK + 1 }, oBikeF = { z: Z_BANK + 1, flip: true };
		var wet = R.tint(0x46483c, 0.52), wetD = R.tint(0x3a3c32, 0.55);
		var cCrest = R.col(0xb0b0a2), cCrestHi = R.col(0xd2d2c4), cTrough = R.col(0x3a3c32), cTroughD = R.col(0x2e3028), cFoam = R.col(0xdcdcd0), cRope = R.col(0xd4b884), cRopeD = R.col(0x9a8058);
		var cDrop = R.col(0xc4c8c4), cDropD = R.col(0x9aa09c), cSmoke = R.col(0x84827e), cSmokeLo = R.col(0x9e9c98);
		var LEAFC = [R.col(0xd8a038), R.col(0xb05a2a), R.col(0xe8b850), R.col(0x8a3a1e)], LEAFHI = [R.col(0xf4d070), R.col(0xd88a4a), R.col(0xfff0a0), R.col(0xb05a2a)];
		// rings spreading on the water (from drops and landing leaves), kept in fixed arrays
		var RN = 40, RX = new Float32Array(RN), RY = new Float32Array(RN), RS = new Float32Array(RN), RA = new Float32Array(RN), RL = new Float32Array(RN), cRing = R.col(0xb0b0a2);
		for (k = 0; k < RN; k++) { RA[k] = 1; RL[k] = 1; }
		function ringAdd(x, y, size, life) {
			var j, old = 0;
			for (j = 0; j < RN; j++) { if (RA[j] >= RL[j]) { old = j; break; } if (RA[j] / RL[j] > RA[old] / RL[old]) { old = j; } }
			RX[old] = x; RY[old] = y; RS[old] = size; RA[old] = 0; RL[old] = life;
		}
		function ringDraw(dt) {
			var j, f;
			for (j = 0; j < RN; j++) {
				if (RA[j] >= RL[j]) { continue; }
				RA[j] += dt; f = RA[j] / RL[j]; if (f >= 1) { continue; }
				R.ring(RX[j], RY[j], 1 + RS[j] * f, (1 + RS[j] * f) * 0.3, cRing, 1 - f * f, Z_WATER, true);
			}
		}
		// the wake: when it came, when the next is due; the barge's heave and pitch (px), each a spring stepped in short steps
		var wStart = -100, wNext = 6, wS = 1, tau = 99, hv = 0, hvV = 0, pt = 0, ptV = 0;
		// how far the water picture is pushed sideways by the wake, by position along its slanting crests (LOFS: index of 0)
		var LOFS = 200, LOFF = new Int8Array(900), loffOn = false;
		// the lamp's swing; the reader's page; the cat's wash
		var lTh = 0, lW = 0, pageDue = R.every(9, 18), pageAt = -9, lookDue = R.every(40, 90), lookTo = -9, rdUp = 0, catDue = R.every(5, 11), catAct = 0, catAt = -9, catLen = 0;
		// visitors: the ducks, the cyclist, the rooks (each next start is set when one begins)
		var dStart = -1, dNext = 14, dDir = -1, cyStart = -1, cyNext = 9, cyDir = 1, rkStart = -1, rkNext = 24, rkDir = 1, rkY = 40, rkN = 4, cRook = R.col(0x2e2a2a);
		// drizzle comes and goes
		var zStart = -1, zNext = 40, zLen = 0, zLevel = 0;
		// leaves: falling from the branch over the corner, then floating left on the slow current
		var NL = 16, LX = new Float32Array(NL), LY = new Float32Array(NL), LT = new Float32Array(NL), LS = new Uint8Array(NL), LP = new Float32Array(NL), LCI = new Uint8Array(NL), leafDue = R.every(2.5, 5);
		// (state 0 falling, 1 floating, 2 waiting on the branch)
		for (k = 0; k < NL; k++) { LS[k] = k < 10 ? 1 : 2; LX[k] = k < 10 ? r() * 480 : -99; LY[k] = WL + 4 + r() * (NEAR - WL - 7); LT[k] = LY[k]; LP[k] = r() * 6.28; LCI[k] = (r() * 4) | 0; }
		// leaves letting go of the trees behind the towpath: they fall to the path, lie a while, and go
		var NT = 8, TX = new Float32Array(NT), TY = new Float32Array(NT), TT = new Float32Array(NT), TA = new Float32Array(NT), TP = new Float32Array(NT), TCI = new Uint8Array(NT), spots = S.leafSpots, ns = spots.length >> 1, treeDue = R.every(1.5, 4);
		for (k = 0; k < NT; k++) { TA[k] = -1; }
		// drizzle drops: where each is, and the row it ends at (on the water or the near bank); fewer when life is low
		var ND = 120, NDL = Math.round(ND * Math.min(1, 0.25 + 0.5 * R.life)), DX = new Float32Array(ND), DY = new Float32Array(ND), DE = new Float32Array(ND);
		for (k = 0; k < ND; k++) { DX[k] = r() * 488 - 4; DY[k] = top + r() * (R.bot - top); DE[k] = WL + 4 + r() * (R.bot - WL - 4); }
		// what of the barge (and its ropes and smoke) has been drawn this frame, for its reflection: box BX0..BX1, BY0..WL
		var BX0 = SX - 16, BX1 = BX + 18, BY0 = 108, BW = BX1 - BX0, MASK = new Uint8Array(BW * (WL - BY0));

		function wake(dt, t) {
			var left = dt, h, th = 0, tp = 0, j, u, k, f;
			if (t >= wNext) { wStart = t - wNext < 1 ? wNext : t; wNext = wStart + 25 + 15 * r(); wS = 0.75 + 0.25 * r(); }
			tau = t - wStart;
			if (tau < 20) {
				// the hull rides the water along its length: lifted by the mean, tipped by the slope
				for (j = 0; j < 5; j++) { u = lift(tau, HULL[j]); th += u; tp += u * (j - 2); }
				th *= 2.6 * wS / 5; tp *= 2.4 * wS / 5;
			}
			while (left > 1e-6) {
				h = left > 0.033 ? 0.033 : left;
				hvV += (26 * (th - hv) - 3.2 * hvV) * h; hv += hvV * h;
				ptV += (22 * (tp - pt) - 2.6 * ptV) * h; pt += ptV * h;
				// the lamp hangs from the cabin top: the barge's pitching swings it
				lW += (-9 * lTh - 0.7 * lW - 2.2 * ptV * 0.4) * h; lTh += lW * h;
				left -= h;
			}
			// the wake's push on the water's picture, along the slant (s = x - (y - WL) * SLANT)
			if (tau < 22) {
				// (lift() written out here: it runs for every entry)
				for (j = 0; j < LOFF.length; j++) {
					u = (WX0 + WV * tau - j + LOFS) / LAM;
					if (u <= 0 || u >= CRESTS.length) { LOFF[j] = 0; continue; }
					k = Math.floor(u); f = u - k;
					LOFF[j] = Math.floor((CRESTS[k] * (1 - f) + (k + 1 < CRESTS.length ? CRESTS[k + 1] : 0) * f) * Math.sin(6.2832 * u) * 2.6 * wS + 0.5) | 0;
				}
				loffOn = true;
			} else if (loffOn) { LOFF.fill(0); loffOn = false; }
		}
		// The barge's sprites drawn with every column moved up or down: the whole boat lifts by hv and tips by pt from
		// stern to bow. Its tilt steps a pixel only at the joins between its panels (SEG), never through a window or the
		// sign. Nothing of the hull is drawn below the water's surface. Columns a little past the view are drawn too, for
		// the reflection's wobble; every pixel drawn is marked in MASK.
		var SEGX = new Int16Array(480);
		for (k = 0; k < 480; k++) { for (j0 = 1; j0 < SEG.length - 1 && k >= SEG[j0]; j0++) {} SEGX[k] = (SEG[j0 - 1] + SEG[j0]) >> 1; }
		function boatSpr(s, clip) {
			var q = s.q, w = s.w, h = s.h, c, rr, X, Y, dy, i, v, by, ya = clip ? WL : 9999, xa = R.x0 - 8, xb = R.x1 + 8;
			for (c = 0; c < w; c++) {
				X = s.x + c; if (X < xa || X >= xb || X < 0 || X >= 480) { continue; }
				dy = Math.floor(-hv - pt * (SEGX[X] - 294) / 228 + 0.5) | 0;
				for (rr = 0; rr < h; rr++) {
					v = q[rr * w + c]; if (!v) { continue; }
					Y = s.y + rr + dy; if (Y >= ya) { break; }
					by = Y - top; if (by < 0 || by >= rows) { continue; }
					i = by * 480 + X; if (zb[i] > Z_BOAT) { continue; }
					ib[i] = v;
					if (Y >= BY0 && Y < WL && X >= BX0 && X < BX1) { MASK[(Y - BY0) * BW + X - BX0] = 1; }
				}
			}
		}
		function dyAt(x) { return Math.floor(-hv - pt * (SEGX[x] - 294) / 228 + 0.5) | 0; }
		// one pixel of the barge's things (ropes, smoke), marked for its reflection
		function bpx(x, y, c) {
			var by = y - top, i;
			if (x < 0 || x >= 480 || by < 0 || by >= rows) { return; }
			i = by * 480 + x; if (zb[i] > Z_BOAT) { return; }
			ib[i] = c;
			if (y >= BY0 && y < WL && x >= BX0 && x < BX1) { MASK[(y - BY0) * BW + x - BX0] = 1; }
		}
		function bline(x0, y0, x1, y1, c) {
			var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy, e2, n = 0;
			while (n++ < 400) {
				bpx(x0, y0, c);
				if (x0 === x1 && y0 === y1) { break; }
				e2 = 2 * e;
				if (e2 >= dy) { e += dy; x0 += sx; }
				if (e2 <= dx) { e += dx; y0 += sy; }
			}
		}
		// The barge upside down in the water: only what MASK says was drawn of it, rippling row by row, and pushed about
		// where a crest of the wake passes.
		function boatMirror(t) {
			var amp = 1 + (tau < 22 ? 1.6 * wS * Math.abs(lift(tau, 300)) : 0), k2, y, by, sy, off, sh, x, xa = Math.max(R.x0, BX0), xb = Math.min(R.x1, BX1), i, sx, H = 50, mrow, srow;
			for (k2 = 0; k2 < H; k2++) {
				y = WL + k2; by = y - top; if (by < 0 || by >= rows) { continue; }
				sy = WL - 1 - k2; if (sy < BY0) { break; }
				off = Math.floor(Math.sin(k2 * 0.8 + t * 1.3) * amp * (0.35 + 0.65 * k2 / H) + 0.5) | 0;
				sh = LOFS - (Math.floor(k2 * SLANT + 0.5) | 0);
				mrow = (sy - BY0) * BW - BX0; srow = (sy - top) * 480;
				for (x = xa, i = by * 480 + xa; x < xb; x++, i++) {
					if (zb[i] !== Z_WATER) { continue; }
					sx = x + off + LOFF[x + sh];
					if (sx < BX0 || sx >= BX1 || !MASK[mrow + sx]) { continue; }
					ib[i] = wet[ib[srow + sx]];
				}
			}
		}
		// a sprite turned over about its own water line, onto the water only, rippling a little
		function mirrorSpr(s, x, y, wl, flip, t) {
			var q = s.q, w = s.w, h = s.h, rr, c, Y, dy, by, off, i, v;
			for (rr = 0; rr < h; rr++) {
				Y = y + rr; if (Y >= wl) { break; }
				dy = 2 * wl - 1 - Y; by = dy - top; if (by < 0 || by >= rows) { continue; }
				off = Math.floor(Math.sin(dy * 0.7 + t * 2) * 0.6 + 0.5) | 0;
				for (c = 0; c < w; c++) {
					v = q[rr * w + (flip ? w - 1 - c : c)]; if (!v) { continue; }
					i = by * 480 + x + c + off; if (x + c + off < 0 || x + c + off >= 480 || zb[i] !== Z_WATER) { continue; }
					ib[i] = wetD[v];
				}
			}
		}
		// The cyclist upside down in the water: only what shows above the parapet, turned over about the same water lines
		// as the baked picture (the bridge's foot left of TPX, the towpath's edge from there on).
		function bikeMirror(s, x, y, flip) {
			var q = s.q, w = s.w, h = s.h, rr, c, X, Y, v, i, wl, dy, bd;
			for (c = 0; c < w; c++) {
				X = x + c; if (X < R.x0 || X >= R.x1 || X < 0 || X >= 480) { continue; }
				wl = X <= TPX - 4 ? BWL + 1 : BANK;
				for (rr = 0; rr < h; rr++) {
					v = q[rr * w + (flip ? w - 1 - c : c)]; if (!v) { continue; }
					Y = y + rr; if (Y - top < 0 || Y - top >= rows || zb[(Y - top) * 480 + X] > Z_BANK + 1) { continue; }
					dy = 2 * wl - 1 - Y; bd = dy - top; if (bd < 0 || bd >= rows) { continue; }
					i = bd * 480 + X; if (zb[i] !== Z_WATER) { continue; }
					ib[i] = wet[v];
				}
			}
		}
		// the still water's picture ripples sideways a pixel, row by row, and is pushed about where the wake's crests pass
		function shimmer(t) {
			var y, off, row, x, i, j, xa = R.x0, xb = R.x1, amp = 0.55 + (tau < 18 ? 0.5 * wS : 0), sh, o;
			for (y = BWL + 1; y < NEAR; y++) {
				if (y - top < 0 || y - top >= rows) { continue; }
				off = Math.round(Math.sin((y - BWL) * 0.9 + t * 1.1) * amp + Math.sin((y - BWL) * 0.23 - t * 0.5) * 0.35);
				if (!off && !loffOn) { continue; }
				sh = LOFS - (Math.floor((y - WL) * SLANT + 0.5) | 0);
				row = (y - top) * 480;
				for (x = xa; x < xb; x++) {
					o = off + LOFF[x + sh]; if (!o) { continue; }
					i = row + x; j = i + o;
					if (zb[i] !== Z_WATER || x + o < 0 || x + o >= 480 || zb[j] !== Z_WATER) { continue; }
					ib[i] = base[j];
				}
			}
		}
		function onWater(x, y) { var by = y - top; return x >= 0 && x < 480 && by >= 0 && by < rows && zb[by * 480 + x] === Z_WATER; }
		function wpx(x, y, c) { if (onWater(x, y)) { ib[(y - top) * 480 + x] = c; } }
		// the wake's crests running across the water, slapping at the near bank: each a slanting line of light where its
		// face catches the sky, a dark trough just behind it; the big ones whole, the small ones broken
		function crests() {
			var k2, xc, y, x, a, j, g, len, big;
			if (tau < 0 || tau > 22) { return; }
			for (k2 = 0; k2 < CRESTS.length; k2++) {
				a = CRESTS[k2] * wS; xc = crestAt(tau, k2); big = a > 0.52;
				if (xc + (NEAR - WL) * SLANT + 6 < R.x0 || xc + (BWL + 1 - WL) * SLANT - 10 >= R.x1) { continue; }
				for (y = BWL + 1; y < NEAR; y++) {
					g = (y * 7 + k2 * 13) % 9;
					if (!big && ((y + k2) & 1 || g < 3)) { continue; }
					x = Math.floor(xc + (y - WL) * SLANT + 0.5) | 0;
					if (x + 6 < R.x0 || x - 10 >= R.x1) { continue; }
					if (y <= WL && x >= SX - 12 && x <= BX + 8) { continue; }
					len = big ? 4 + (g === 4 ? 1 : 0) : 2 + (g & 1);
					for (j = 0; j < len; j++) { wpx(x + j, y, big && j > 0 && j < 3 && a > 0.8 ? cCrestHi : cCrest); }
					if (big) { for (j = 0; j < 3; j++) { wpx(x - 7 + j, y, j === 1 ? cTroughD : cTrough); } }
				}
				// where it meets the near bank it slaps up a little foam, and it splashes along the barge's waterline
				x = Math.floor(xc + (NEAR - 1 - WL) * SLANT + 0.5) | 0;
				if (a > 0.3) { for (j = -2; j <= 2; j++) { wpx(x + j, NEAR - 1 - (j & 1), cFoam); } if (a > 0.6) { wpx(x, NEAR - 3, cFoam); wpx(x + 1, NEAR - 4, cFoam); } }
				x = Math.floor(xc + 0.5) | 0;
				if (a > 0.4 && x > SX + 6 && x < BX - 10) { wpx(x - 1, WL, cFoam); wpx(x, WL, cFoam); wpx(x + 1, WL, cCrestHi); if (a > 0.7) { wpx(x + 2, WL, cCrest); wpx(x, WL + 1, cCrest); } }
			}
		}
		// the water's rise under something floating at (x, y): sampled along the crests' slant
		function liftAt(x, y) { return lift(tau, x - (y - WL) * SLANT); }
		function leaves(dt, t) {
			var k2, x, y, c, sp;
			if (leafDue(dt)) {
				for (k2 = 0; k2 < NL; k2++) {
					if (LS[k2] === 2 || (LS[k2] === 1 && LX[k2] < -6)) { LS[k2] = 0; LX[k2] = 380 + r() * 90; LY[k2] = 20 + r() * 30; LT[k2] = WL + 4 + r() * (NEAR - WL - 7); LP[k2] = r() * 6.28; LCI[k2] = (r() * 4) | 0; break; }
				}
			}
			for (k2 = 0; k2 < NL; k2++) {
				c = LCI[k2];
				if (LS[k2] === 2) { continue; }
				if (LS[k2] === 0) {
					// falling: a slow tumbling drift down and to the left
					LY[k2] += 13 * dt; LX[k2] += (-7 + Math.sin(t * 2.1 + LP[k2]) * 10) * dt;
					if (LY[k2] >= LT[k2]) { LY[k2] = LT[k2]; LS[k2] = 1; ringAdd(LX[k2] + 1, LT[k2], 4, 1.1); }
					x = Math.floor(LX[k2] + 0.5) | 0; y = Math.floor(LY[k2] + 0.5) | 0;
					if (Math.sin(t * 6 + LP[k2]) > 0) { R.px(x, y, LEAFC[c]); R.px(x + 1, y, LEAFHI[c]); } else { R.px(x, y, LEAFC[c]); R.px(x, y + 1, LEAFHI[c]); }
					continue;
				}
				// floating: carried left, faster in the middle of the canal, lifted by the wake as it passes
				sp = 1.6 + 1.6 * Math.sin(Math.PI * clamp((LY[k2] - WL) / (NEAR - WL), 0, 1));
				LX[k2] -= sp * dt;
				x = Math.floor(LX[k2] + 0.5) | 0; y = Math.floor(LY[k2] - liftAt(LX[k2], LY[k2]) * 1.2 + 0.5) | 0;
				if (onWater(x, y)) { ib[(y - top) * 480 + x] = LEAFC[c]; }
				if (onWater(x + 1, y)) { ib[(y - top) * 480 + x + 1] = LEAFHI[c]; }
			}
		}
		// leaves from the trees behind: they fall turning, settle on the towpath (or behind the barge), lie, and go
		function treeLeaves(dt, t) {
			var k2, x, y, c, j;
			if (treeDue(dt) && ns) {
				for (k2 = 0; k2 < NT; k2++) {
					if (TA[k2] < 0) { j = (r() * ns) | 0; TX[k2] = spots[j * 2]; TY[k2] = spots[j * 2 + 1]; TT[k2] = 169 + r() * 7; TA[k2] = 0; TP[k2] = r() * 6.28; TCI[k2] = (r() * 4) | 0; break; }
				}
			}
			for (k2 = 0; k2 < NT; k2++) {
				if (TA[k2] < 0) { continue; }
				c = TCI[k2];
				if (TY[k2] < TT[k2]) {
					TY[k2] += 11 * dt; TX[k2] += (-4 + Math.sin(t * 2.3 + TP[k2]) * 9) * dt;
					if (TY[k2] >= TT[k2]) { TY[k2] = TT[k2]; }
				} else {
					TA[k2] += dt; if (TA[k2] > 6) { TA[k2] = -1; continue; }
				}
				x = Math.floor(TX[k2] + 0.5) | 0; y = Math.floor(TY[k2] + 0.5) | 0;
				if (TY[k2] < TT[k2] && Math.sin(t * 6 + TP[k2]) < 0) { R.px(x, y, LEAFC[c], Z_BANK); R.px(x, y + 1, LEAFHI[c], Z_BANK); }
				else { R.px(x, y, LEAFC[c], Z_BANK); R.px(x + 1, y, LEAFHI[c], Z_BANK); }
			}
		}
		function drizzle(dt, t) {
			var k2, n, x, y;
			if (zStart < 0) {
				if (t >= zNext) { zStart = t - zNext < 1 ? zNext : t; zLen = 18 + r() * 16; zNext = zStart + zLen + 50 + r() * 70; }
			} else if (t - zStart > zLen) { zStart = -1; }
			zLevel = zStart < 0 ? 0 : Math.min(1, (t - zStart) / 4, (zStart + zLen - t) / 5);
			if (zLevel <= 0) { return; }
			n = Math.floor(NDL * zLevel);
			for (k2 = 0; k2 < n; k2++) {
				DY[k2] += 150 * dt; DX[k2] -= 20 * dt;
				// (blown left: what leaves on the left comes back in on the right)
				if (DX[k2] < -4) { DX[k2] += 488; }
				if (DY[k2] >= DE[k2]) {
					if (DE[k2] < NEAR - 2 && (k2 & 1)) { ringAdd(DX[k2], DE[k2], 4 + (k2 % 5), 1.2); }
					DY[k2] = top - r() * 30; DX[k2] = r() * 488 - 4; DE[k2] = WL + 4 + r() * (R.bot - WL - 4);
				}
				x = Math.floor(DX[k2] + 0.5) | 0; y = Math.floor(DY[k2] + 0.5) | 0;
				R.px(x, y, cDrop); R.px(x, y - 1, cDrop); if (k2 % 3 === 0) { R.px(x, y - 2, cDropD); } else if ((k2 & 1) === 0) { R.px(x + 1, y - 3, cDropD); }
			}
		}
		function ducks(dt, t) {
			var td, x, k2, s, y, flip, j, xx, wl;
			if (dStart < 0) {
				if (R.life > 0 && t >= dNext) { dStart = t - dNext < 1 ? dNext : t; dNext = dStart + (90 + 60 * r()) / Math.max(0.2, R.life); dDir = r() < 0.6 ? -1 : 1; } else { return; }
			}
			td = t - dStart;
			x = dDir < 0 ? 500 - 8 * td : -30 + 8 * td;
			if (x < -40 || x > 520) { dStart = -1; return; }
			flip = dDir > 0;
			// the nearer of the two drawn last
			for (k2 = 0; k2 < 2; k2++) {
				s = S.duck[k2];
				xx = Math.floor(x + (k2 ? -dDir * 14 : 0) + 0.5) | 0;
				if (xx + s.w + 18 < R.x0 || xx - 18 >= R.x1) { continue; }
				wl = (k2 ? 228 : 224) + s.h - 1;
				y = wl - s.h + 1 + ((Math.floor(t * 1.4 + k2) & 1) ? 1 : 0) - (Math.floor(liftAt(xx + 4, wl) * 1.2 + 0.5) | 0);
				mirrorSpr(s, xx, y, y + s.h - 1, flip, t);
				// a fine V of ripples spreading behind
				for (j = 3; j < 18; j += 2) {
					wpx(xx + (dDir < 0 ? s.w + j : -j), y + s.h - 2 + ((j / 6) | 0), cCrest);
					wpx(xx + (dDir < 0 ? s.w + j : -j), y + s.h - 1 - ((j / 7) | 0) + 2, cTrough);
				}
				R.spr(s, xx, y, flip ? oDuckF : oDuck);
			}
		}
		// rooks crossing the sky now and then, high, behind the trees
		function rooks(t) {
			var tr, k2, x, y, up;
			if (rkStart < 0) {
				if (R.life > 0 && t >= rkNext) { rkStart = t - rkNext < 1 ? rkNext : t; rkNext = rkStart + (60 + 60 * r()) / Math.max(0.2, R.life); rkDir = r() < 0.5 ? 1 : -1; rkY = Math.max(top + 14, -10) + r() * 60; rkN = 3 + ((r() * 4) | 0); } else { return; }
			}
			tr = t - rkStart;
			if (tr * 26 > 560) { rkStart = -1; return; }
			for (k2 = 0; k2 < rkN; k2++) {
				x = Math.floor((rkDir > 0 ? -12 + tr * 26 - ROOKX[k2] : 492 - tr * 26 + ROOKX[k2]) + 0.5) | 0;
				if (x + 3 < R.x0 || x - 3 >= R.x1) { continue; }
				y = Math.floor(rkY + ROOKY[k2] + Math.sin(tr * 0.8 + k2 * 1.9) * 1.5 + 0.5) | 0;
				up = Math.sin(tr * 9 + k2 * 2.1) > 0;
				R.px(x, y, cRook, Z_FAR); R.px(x - 1, y - (up ? 1 : 0), cRook, Z_FAR); R.px(x + 1, y - (up ? 1 : 0), cRook, Z_FAR);
				R.px(x - 2, y + (up ? -1 : 1), cRook, Z_FAR); R.px(x + 2, y + (up ? -1 : 1), cRook, Z_FAR);
			}
		}
		// the cyclist comes up the far side of the bridge from behind its parapet, over the hump and down out of sight
		function cyclist(t) {
			var tc, x, y, s, xi;
			if (cyStart < 0) {
				if (R.life > 0 && t >= cyNext) { cyStart = t - cyNext < 1 ? cyNext : t; cyNext = cyStart + (50 + 50 * r()) / Math.max(0.2, R.life); cyDir = r() < 0.5 ? 1 : -1; } else { return; }
			}
			tc = t - cyStart;
			x = cyDir > 0 ? 14 + 20 * tc : 160 - 20 * tc;
			if (x < 14 || x > 160) { cyStart = -1; return; }
			xi = Math.floor(x + 0.5) | 0;
			s = S.bike[Math.floor(tc * 5) & 3];
			if (xi + s.w <= R.x0 || xi >= R.x1) { return; }
			y = Math.floor(bridgeTop(x + 8) - 11 + Math.max(0, 40 - x, x - 134) * 0.9 + 0.5) | 0;
			R.spr(s, xi, y, cyDir > 0 ? oBike : oBikeF);
			bikeMirror(s, xi, y, cyDir < 0);
		}
		function ropes() {
			var k2, j, x0, y0, x1, y1, sag, f, g, xa, ya, xb, yb;
			for (k2 = 0; k2 < 2; k2++) {
				// stern: from the stud on the counter to the ring behind; bow: from the stud by the cratch
				x0 = k2 ? 412 : SX + 6; y0 = (k2 ? 189 : 191) + dyAt(x0);
				x1 = S.rings[k2][0]; y1 = S.rings[k2][1];
				sag = clamp(4.5 - 2.4 * (hv + (k2 ? 1 : -1) * pt * 0.5), 0.5, 7);
				for (j = 0; j < 8; j++) {
					f = j / 8; g = f + 0.125;
					xa = Math.floor(x0 + (x1 - x0) * f + 0.5) | 0; ya = Math.floor(y0 + (y1 - y0) * f + Math.sin(f * Math.PI) * sag + 0.5) | 0;
					xb = Math.floor(x0 + (x1 - x0) * g + 0.5) | 0; yb = Math.floor(y0 + (y1 - y0) * g + Math.sin(g * Math.PI) * sag + 0.5) | 0;
					bline(xa, ya, xb, yb, j % 2 ? cRope : cRopeD);
				}
			}
		}
		function boat(dt, t) {
			var f, cs;
			// inside the big window: the lamp's light where its swing has it, the reader and the page
			f = Math.round(lTh / 0.08) + 3; f = f < 0 ? 0 : f > 6 ? 6 : f;
			boatSpr(S.inside[f], false);
			// the reader looks up from the book a moment after the barge begins to rock, and once in a long while anyway
			if (lookDue(dt)) { lookTo = t + 2.5 + 3 * r(); }
			f = (tau > 5.4 && tau < 11) || t < lookTo ? 1 : 0;
			if (t - pageAt > 1) { rdUp = clamp(rdUp + (f ? dt : -dt) / 0.3, 0, 1); }
			if (pageDue(dt) && rdUp === 0) { pageAt = t; }
			f = Math.floor((t - pageAt) / 0.12);
			boatSpr(f < S.reader.turn.length ? S.reader.turn[f] : rdUp > 0.6 ? S.reader.up : rdUp > 0.2 ? S.reader.peek : S.reader.read, false);
			boatSpr(S.body, true);
			// the cat: washes now and then, sits still and watches while the barge rocks
			if (catDue(dt) && t - catAt > catLen) { catAt = t; catLen = 2.5 + r() * 3; catAct = r() < 0.5 ? 0 : 1; }
			if (tau > 4 && tau < 16) { cs = S.cat.look; }
			else if (t - catAt < catLen) { cs = catAct === 0 ? ((Math.floor(t * 4) & 1) ? S.cat.lick : S.cat.sit) : ((Math.floor(t * 3) & 1) ? S.cat.wash : S.cat.lick); }
			else { cs = (Math.floor(t * 0.7) % 5 === 0) ? S.cat.tail : S.cat.sit; }
			boatSpr(cs, false);
			// smoke from the stovepipe
			wisps(216, 145 + dyAt(216), 2, 22 + 5 * Math.sin(t * 0.37), t, cSmoke, cSmokeLo, 4 + 3 * Math.sin(t * 0.2));
		}
		function wisps(x0, y0, n, len, t, cHi, cLo, bend) {
			var k2, j, u, x, xi;
			for (k2 = 0; k2 < n; k2++) {
				for (j = 1; j < len; j++) {
					u = j / len;
					if (u > 0.65 && ((j + k2) & 1)) { continue; }
					x = x0 + (k2 ? 1 : -1) * 0.5 + Math.sin(j * 0.38 - t * 2.1 + k2 * 2.3) * (0.3 + u * 1.8) + bend * u * u;
					xi = Math.floor(x + 0.5) | 0;
					bpx(xi, y0 - j - k2 * 3, u > 0.5 ? cLo : cHi);
					// (thick near the pipe, where the smoke is dense)
					if (u < 0.4 && k2 === 0) { bpx(xi + 1, y0 - j, cLo); }
				}
			}
		}

		return function (dt, t) {
			wake(dt, t);
			rooks(t);
			shimmer(t);
			cyclist(t);
			treeLeaves(dt, t);
			MASK.fill(0);
			ropes();
			boat(dt, t);
			boatMirror(t);
			crests();
			leaves(dt, t);
			ringDraw(dt);
			ducks(dt, t);
			drizzle(dt, t);
		};
	}

	PX.scene({
		id: "barge", name: "The Book Barge", bg: 0x3a3a30, focus: [0.625, 0.6], tall: 0.5,
		palette: { keys: [0x1e4634, 0x9a2a22, 0xf0d890, 0xc89a48, 0xffe8a0, 0xd07a36, 0xd8a038, 0xa8705a, 0xf4c8a0], size: 74 },
		paint: [sky, farTrees, trees, treesR, bridge, bank, water, nearBank, branch, boatPaint, sprites],
		start: start
	});
})();
