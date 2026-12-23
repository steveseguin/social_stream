/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: Lane Three. A suburban back garden late on a summer afternoon, the sun low behind the fence: a striped
   fence, the neighbour's roof, a tree with a tyre swing, a washing line of towels, a barbecue, a gnome fishing. In the
   middle, a paddling pool hardly bigger than the pink flamingo float in it, roped into lanes, with a 3 painted on its
   side. The sunbather on the float turns slowly until a foot meets the pool's edge, pushes off with that foot without
   sitting up, and turns slowly back the other way. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, clamp = PX.clamp;

	// The garden, looking toward the back fence with the sun low behind it, a little to the right. FT: the top of the
	// fence boards; FB: their foot, where the lawn begins. The pool: its rim's top is centred on (PCX, PCY), the water
	// three rows lower (WY), the ground under it at GY. Round things on the ground are drawn squashed to SQ of their width.
	var FT = 100, FB = 162, PCX = 236, PCY = 214, WY = 217, GY = 226, SQ = 0.42, WR = 50, RR = 55;
	// depths (larger is nearer)
	var Z_SKY = 1, Z_FAR = 3, Z_FENCE = 10, Z_BED = 14, Z_LAWN = 20, Z_LINE = 30, Z_GNOME = 34, Z_RIMFAR = 38, Z_WATER = 40, Z_ROPE = 41, Z_FLOAT = 42, Z_BBQ = 44, Z_RIM = 46, Z_SPR = 50, Z_DOG = 56, Z_TREE = 80;

	// ---------------------------------------------------------------- colours
	var PINK = [0xc03c6a, 0xf27aa2, 0xffbcd2], SKIN = [0xa8584a, 0xe4927a, 0xffc8aa], SUIT = [0x0c5462, 0x168e9c, 0x5ed0cc];
	var HAIR = [0x5a2010, 0x9a3e24, 0xd47444], STRAW = [0x9a7438, 0xdcb468, 0xfff0b0];
	var LAWN_SH = 0x16464a, LEAF = [0x14281e, 0x22402a, 0x386236, 0xe8d878];
	var SKY = [[0, 0x3e7ed0], [0.4, 0x74ace2], [0.68, 0xc8d4cc], [0.86, 0xf6cf98], [1, 0xffb878]];
	var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

	// ---------------------------------------------------------------- sky, the neighbour's house, the trees beyond
	function sky(P, S) {
		var top = P.top, k, x;
		P.z = Z_SKY;
		A.sky(P, SKY, FT, 0x3a78cc);
		// the sun is low over the gardens to the right, half behind the trees there: the sky warms toward it
		P.glow(466, 92, 240, 80, 0xffd890, 0.5, 1.5);
		P.glow(466, 88, 60, 30, 0xfff4d8, 0.55, 1.4);
		P.circle(466, 86, 7.5, 0xfff2c8); P.circle(466, 86, 6, 0xfffcf0);
		S.clouds = [
			{ s: P.sprite(A.cloud(null, 0, 0, 40, 10, [0xc8b8c8, 0xf4ece6, 0xfffaf0], 6, { light: 1 }).trim()), x: 300, y: 18, v: 0.7 },
			{ s: P.sprite(A.cloud(null, 0, 0, 26, 7, [0xccbccc, 0xf6eee8, 0xfffaf0], 11, { light: 1 }).trim()), x: 120, y: top < -20 ? Math.round(top * 0.4) : 34, v: 0.45 }
		];
		P.z = Z_FAR;
		// treetops beyond the gardens, pale with distance and warm at their edges
		P.blobs([[20, 92, 26, 16], [52, 86, 22, 18], [86, 94, 24, 12], [150, 90, 26, 14], [196, 84, 22, 18], [228, 94, 18, 10], [452, 96, 16, 8], [486, 92, 18, 10]], 0x8a9e88);
		P.blobs([[26, 84, 12, 8], [56, 78, 10, 8], [156, 82, 12, 8], [200, 76, 10, 8], [458, 91, 8, 5], [484, 86, 8, 6]], 0xa8b898);
		// their edges toward the sun burning gold
		P.blobs([[461, 90, 4, 3], [478, 85, 4, 3], [206, 74, 5, 3], [62, 76, 4, 3]], 0xf0d8a0);
		// the telephone pole on the street behind, its wires sagging across the sky
		x = 168;
		P.rect(x, 26, 3, FT - 26, 0x6a5a58); P.rect(x + 2, 26, 1, FT - 26, 0xc8a080);
		P.rect(x - 9, 32, 21, 2, 0x5a4a48); P.rect(x - 9, 32, 21, 1, 0xd0a888);
		for (k = 0; k < 2; k++) {
			P.curve([-4, 44 + k * 4, 80, 50 + k * 5, x - 8 + k * 18, 33 + k], 0x4a4a5a);
			P.curve([x - 8 + k * 18, 33 + k, 330, 52 + k * 4, 484, 40 + k * 5], 0x4a4a5a);
		}
		P.rect(x - 8, 30, 1, 2, 0xe8e8f0); P.rect(x + 10, 30, 1, 2, 0xe8e8f0);
	}
	function house(P, S) {
		var k;
		P.z = Z_FAR + 1;
		// the neighbour's house: a hipped roof of red tiles, its slope toward us in its own shade, the ridge and the right
		// hip catching the sun
		P.rect(252, 88, 186, 14, function (px, py) { return mix(0xe8b890, 0xffd4a8, (px - 252) / 186); }); P.rect(252, 88, 186, 3, 0x9a7a6a);
		P.rect(300, 92, 18, 10, 0x6a8aa8); P.rect(300, 92, 18, 1, 0xf0e0c0);
		var L = P.layer(238, 48, 216, 46);
		A.shingles(L, 240, 50, 212, 40, { size: 4, bw: 7, cols: [0x9a5242, 0xa85c4a, 0x924c3e], shade: 0x7a3e34, seed: 7 });
		L.eraser = true; L.poly([236, 49, 290, 49, 236, 92], 1); L.poly([400, 49, 456, 49, 456, 92], 1); L.eraser = false;
		P.put(L);
		P.poly([400, 50, 450, 90, 440, 90, 396, 54], 0xf0a070);
		P.line(290, 50, 400, 50, 0xffc890); P.line(290, 51, 400, 51, 0xd07a58);
		P.line(240, 90, 290, 50, 0xc87058);
		P.rect(240, 90, 212, 2, 0x5a3a36); P.rect(240, 92, 212, 1, 0x8a7a6a);
		// the chimney and its aerial
		A.solid(P, [0x8a5a48, 0xb87a5e, 0xf0b088], function (Q) { Q.rect(370, 30, 12, 24, 1); }, { light: 1 });
		P.rect(368, 28, 16, 3, 0xd8c0a8); P.rect(368, 28, 16, 1, 0xfff0d8);
		P.line(376, 28, 376, 8, 0x5a5a68); for (k = 0; k < 4; k++) { P.line(370 + k, 12 + k * 3, 384 - k, 12 + k * 3, 0x5a5a68); }
		// a dormer window in the roof
		A.solid(P, [0x8a4a3e, 0xb06450, 0xf09a70], function (Q) { Q.poly([318, 74, 330, 62, 342, 74], 1); Q.rect(320, 74, 20, 12, 1); }, { light: 1 });
		P.rect(323, 75, 14, 10, 0xf4ece0); P.rect(325, 77, 10, 7, 0x5a7a98); P.rect(329, 77, 1, 7, 0xf4ece0); P.line(326, 83, 333, 77, 0xb8d8f0, 1, 0.5);
	}

	// ---------------------------------------------------------------- the fence, the flower bed, the lawn
	var BOARD = [[0xbcc0d6, 0xe4e4ee], [0x6c8cba, 0x9cbce6]];
	function fence(P, S) {
		var x, k, c, w = 9;
		P.z = Z_FENCE;
		P.rect(-2, FT - 2, 486, FB - FT + 4, 0x3a4058);
		for (k = 0, x = -4; x < 484; k++, x += w) {
			c = BOARD[k & 1];
			(function (bx, cc, post) {
				P.rect(bx, FT, w - 1, FB - FT, function (px, py) { var v = (py - FT) / (FB - FT); return mix(cc[1], cc[0], Math.min(1, v * 1.2)); });
				// dog-eared tops, lit from behind
				P.rect(bx + 1, FT - 2, w - 3, 2, cc[1]); P.px(bx + 2, FT - 3, cc[1]); P.px(bx + w - 4, FT - 3, cc[1]);
				P.rect(bx + 1, FT - 2, w - 3, 1, 0xffd27a); P.px(bx + 2, FT - 3, 0xffe8a8); P.px(bx + w - 4, FT - 3, 0xffe8a8);
				P.rect(bx + w - 2, FT, 1, FB - FT, function (px, py) { return mix(cc[1], 0xffc878, 0.55 - (py - FT) / (FB - FT) * 0.3); });
				P.rect(bx + 1, FT, w - 3, 3, function (px, py) { return mix(cc[1], 0xffd890, 0.45 - (py - FT) * 0.12); });
				P.rect(bx, FT, 1, FB - FT, mix(cc[0], 0x2a3048, 0.3));
				if (post) { P.rect(bx, FT + 30, w - 1, 1, mix(cc[0], 0x2a3048, 0.25)); }
			})(x, c, k % 6 === 0);
		}
		// the rail behind shows as a line of nail heads
		for (x = 0; x < 480; x += 9) { P.px(x + 3, FT + 12, 0x5a6078); P.px(x + 3, FB - 14, 0x5a6078); }
	}
	function bed(P, S) {
		var k, x, L, cols = [[0x1e3a2a, 0x2e5a34, 0x4a7e40, 0xf0e090], [0x1a3628, 0x2a5232, 0x447640, 0xe8d888]];
		P.z = Z_BED;
		P.rect(-2, FB - 4, 486, 8, function (px, py) { return mix(0x5a4034, 0x3a2a28, (py - FB + 4) / 8); });
		for (k = 0; k < 15; k++) {
			x = 8 + k * 33 + hash(k, 1, 13) * 12;
			if (x > 300 && x < 330) { continue; }
			L = A.bush(null, x, FB + 3, 22 + hash(k, 2, 13) * 14, 12 + hash(k, 3, 13) * 8, cols[k & 1], 40 + k, { light: 1 });
			L.edge(1, -1, 0xf8e8a0, 0.6);
			// flowers on them: hydrangeas, marigolds, a few white daisies
			L.lock = true;
			L.speckle(L.ox, L.oy, L.w, L.h, function (px, py) { var h = hash(px >> 2, py >> 2, 5); return h < 0.3 ? 0xf06a9a : h < 0.5 ? 0xa8a0f0 : h < 0.75 ? 0xffa030 : 0xfff8ee; }, 0.07, 19 + k);
			L.lock = false;
			P.put(L);
		}
	}
	// the lawn: mown in stripes that run back toward the fence, glowing where the low sun comes through
	function lawn(P, S) {
		var bot = P.bot;
		P.z = Z_LAWN;
		P.rect(-2, FB + 2, 486, bot - FB - 2, function (px, py) {
			var v = clamp((py - FB) / 110, 0, 1), c = mix(mix(0xb4c44a, 0xd4bc52, clamp((px - 240) / 240, 0, 1) * (1 - v)), 0x4e8e38, Math.pow(v, 0.7)), st = Math.floor((px - 250) / (py + 140) * 13);
			if (st & 1) { c = mix(c, 0x2a5a2a, 0.12); }
			if (py > 270) { c = mix(c, 0x4a8434, clamp((py - 270) / 90, 0, 0.6)); }
			return c;
		});
		// grass tips catching the low sun: gold, thickest toward the fence where it shines through
		P.speckle(0, FB + 2, 480, bot - FB - 2, function (px, py) { var h = hash(px, py, 3); return h < 0.32 ? 0xf6d070 : h < 0.5 ? 0xd4ec70 : 0x3e7a2e; }, 0.05, 23);
		P.speckle(0, FB + 2, 480, 60, function (px, py) { return hash(px, py, 6) < 0.6 ? 0xffe08a : 0xf0c060; }, 0.035, 27);
		P.grain(0.04, 2, 1, 29, 0, FB + 2, 480, bot - FB - 2);
		P.glow(470, FB + 6, 220, 40, 0xffd070, 0.28, 1.6);
		// daisies and clover in the grass, more of them nearer
		P.speckle(0, 236, 480, bot - 236, function (px, py) { return hash(px, py, 8) < 0.6 ? 0xfffaf0 : 0xf8e060; }, 0.006, 41);
		P.speckle(0, 236, 480, bot - 236, function (px, py) { return 0x4a9a3a; }, 0.02, 43);
		// the fence's shadow toward us, its dog-eared tops printed along the edge
		P.z = Z_LAWN;
		P.each(function (px, py, c) {
			var k = ((px + (py - FB) * 0.9) % 9 + 9) % 9, e = FB + 17 + (k < 4 ? k : 8 - k) * 0.8;
			if (py >= e + 2 || (py >= e && BAYER4[(px & 3) | (py & 3) << 2] >= 8)) { return -1; }
			return mix(PX.mul(c, 0x7898a8), LAWN_SH, 0.28);
		}, 0, FB, 480, 28);
	}

	// ---------------------------------------------------------------- shadows on the lawn
	// Everything standing on the lawn throws a long shadow toward us and to the left. treeMask: the tree's shadow, a broad
	// patch with leafy lobes along its edge, filled into a mask (w wide from column 0, from row y0) one ellipse at a time.
	function fillEll(m, w, y0, h, cx, cy, rx, ry) {
		var y, x, dy, hw;
		for (y = Math.max(y0, Math.ceil(cy - ry)); y <= Math.min(y0 + h - 1, Math.floor(cy + ry)); y++) {
			dy = (y - cy) / ry; hw = rx * Math.sqrt(Math.max(0, 1 - dy * dy));
			for (x = Math.max(0, Math.ceil(cx - hw)); x <= Math.min(w - 1, Math.floor(cx + hw)); x++) { m[(y - y0) * w + x] = 1; }
		}
	}
	function treeMask(w, y0, h) {
		var m = new Uint8Array(w * h), k, cx, cy, rr;
		fillEll(m, w, y0, h, -20, 300, 170, 60);
		for (k = 0; k < 30; k++) {
			cx = -30 + Math.pow(hash(k, 1, 51), 1.4) * 200; cy = 244 + hash(k, 2, 51) * 70; rr = 7 + hash(k, 3, 51) * 14;
			if (Math.pow((cx + 20) / 185, 2) + Math.pow((cy - 300) / 70, 2) < 1.05) { fillEll(m, w, y0, h, cx, cy, rr, rr * 0.45); }
		}
		return m;
	}
	function shadows(P, S) {
		var bot = P.bot;
		P.z = Z_LAWN;
		// a long shadow with a soft edge: a pale fringe a pixel or two wide round a darker middle
		function sh(pts, a) {
			var cx = 0, cy = 0, n = pts.length / 2, big = [], k;
			for (k = 0; k < n; k++) { cx += pts[k * 2] / n; cy += pts[k * 2 + 1] / n; }
			for (k = 0; k < n; k++) { big.push(pts[k * 2] + (pts[k * 2] - cx > 0 ? 2 : -2), pts[k * 2 + 1] + (pts[k * 2 + 1] - cy > 0 ? 1 : -1)); }
			P.shade(big, LAWN_SH, (a == null ? 0.5 : a) * 0.45);
			P.shade(pts, LAWN_SH, (a == null ? 0.5 : a) * 0.7);
		}
		function soft(c, d) { return mix(PX.mul(c, 0x7898a8), LAWN_SH, 0.28); }
		// the pool's, stretched toward us and to the left by the low sun, its edge dithered soft
		P.each(function (px, py, c) { var dx = (px - PCX + 46) / 76, dy = (py - GY - 15) / 28, d = dx * dx + dy * dy; if (d >= 1.18 || (d >= 1 && BAYER4[(px & 3) | (py & 3) << 2] >= (1.18 - d) * 80)) { return -1; } return soft(c, d); }, PCX - 132, GY - 18, 170, 66);
		// the barbecue's, the gnome's, the posts of the washing line and the towels on it
		sh([396, 236, 432, 234, 382, 262, 330, 268], 0.5);
		sh([296, 192, 310, 192, 276, 206, 258, 207], 0.45);
		sh([320, 186, 328, 186, 254, 222, 246, 222], 0.4);
		sh([334, 188, 446, 188, 398, 214, 272, 214], 0.22);
		// the tyre swing's shadow: a ring on the grass
		P.each(function (px, py, c) { var dx = (px - 82) / 15, dy = (py - 230) / 5.5, d = dx * dx + dy * dy; return d < 1 && d > 0.3 ? soft(c, d) : -1; }, 64, 222, 38, 18);
		// the tree's, with its flecks of sun
		var m = treeMask(220, 236, bot - 236), i, x, y, dx, dy;
		// along the dog's way to the pool: is the ground under its middle in shade (the tree's or the pool's)?
		S.pathSh = new Uint8Array(113);
		for (i = 0; i < 113; i++) {
			x = 54 + i + 20; y = 262 - Math.round(20 * i / 112) - 1; dx = (x - PCX + 46) / 76; dy = (y - GY - 15) / 28;
			S.pathSh[i] = dx * dx + dy * dy < 1 || (x < 220 && y >= 236 && y - 236 < bot - 236 && m[(y - 236) * 220 + x]) ? 1 : 0;
		}
		P.each(function (px, py, c) { return px >= 0 && px < 220 && m[(py - 236) * 220 + px] && PX.fbm(px / 7, py / 3, 2, 37) < 0.7 ? mix(PX.mul(c, 0x6a82a8), LAWN_SH, 0.32) : -1; }, 0, 236, 220, bot - 236);
	}

	// ---------------------------------------------------------------- the washing line and the barbecue
	function lineY(x) { return 118 + (x - 324) / 160 * 2 + 9 * Math.sin(Math.PI * clamp((x - 324) / 160, 0, 1)); }
	function washing(P, S) {
		var k, x;
		P.z = Z_LINE;
		// the post, the line
		A.solid(P, [0x5a3a28, 0x8a5a3a, 0xd8a070], function (Q) { Q.rect(322, 112, 4, 76, 1); Q.rect(318, 114, 12, 3, 1); }, { light: 1 });
		for (k = 0; k < 160; k++) { x = 324 + k; P.px(x, Math.round(lineY(x)), 0xe8e0d8); }
		P.line(322, 116, 318, 118, 0xd8d0c8);
		// the laundry basket waiting under it, a towel still in it
		P.z = Z_LINE + 1;
		P.shade([338, 206, 366, 206, 352, 214, 320, 214], LAWN_SH, 0.45);
		A.solid(P, [0x4a8ac8, 0x7ab8f0, 0xc8e8ff], function (Q) { Q.poly([340, 194, 368, 194, 366, 207, 342, 207], 1); }, { light: 1 });
		for (x = 343; x < 366; x += 3) { P.rect(x, 197, 1, 7, 0x3a6aa0); }
		P.rect(339, 193, 30, 2, 0xd8f0ff); P.rect(339, 193, 30, 1, 0xffffff);
		A.solid(P, [0xc04a8a, 0xf07ab8, 0xffc0e0], function (Q) { Q.ellipse(350, 192, 8, 3, 1); Q.poly([356, 192, 362, 191, 364, 200, 360, 201], 1); }, { light: 1 });
	}
	// a towel pegged to the line: cols [shade, mid, glow], stripes: [colour, every, width] or null
	function towel(P, x0, w, h, cols, stripe, seed) {
		var y0 = Math.round(lineY(x0 + w / 2)), L = P.layer(x0 - 2, y0 - 2, w + 4, h + 6), k;
		// with the sun behind them they glow: a fold in shade, the cloth either side lit through
		L.rect(x0, y0, w, h, function (px, py) {
			var u = (px - x0 + (seed & 1) * 3) / w, band = u < 0.28 ? 1 : u < 0.44 ? 0 : u < 0.82 ? 2 : 1, st = stripe && (py - y0) % stripe[1] < stripe[2], c;
			c = st ? [mix(stripe[0], cols[0], 0.45), mix(stripe[0], cols[1], 0.2), stripe[0]][band] : cols[band];
			return py - y0 > h - 3 ? mix(c, cols[0], 0.35) : c;
		});
		// the hem frayed, the edge toward the sun glowing
		for (k = 0; k < w; k += 2) { L.px(x0 + k, y0 + h, mix(cols[1], cols[0], 0.4)); }
		L.rect(x0 + w - 1, y0, 1, h, 0xfff0c8, 0.5);
		L.rect(x0, y0, w, 1, mix(cols[0], 0x000000, 0.2));
		L.rect(x0 + 2, y0 - 2, 2, 3, 0xf4f0e8); L.rect(x0 + w - 4, y0 - 2, 2, 3, 0xf4f0e8);
		return P.sprite(L.trim());
	}
	function bbq(P, S) {
		var x = 414, y = 200, k;
		P.z = Z_BBQ;
		// three legs, two wheels, the ash pan
		P.line(x - 8, y + 10, x - 14, 236, 0x2a2a34); P.line(x + 8, y + 10, x + 13, 236, 0x2a2a34); P.line(x + 1, y + 12, x + 2, 234, 0x22222a);
		P.line(x - 12, y + 26, x + 11, y + 26, 0x3a3a44);
		P.circle(x - 14, 235, 2.6, 0x1a1a20); P.circle(x + 13, 235, 2.6, 0x1a1a20); P.px(x + 14, 234, 0xd8b890);
		// the bowl and the dome lid, black enamel with the low sun along their right edges
		A.solid(P, [0x101018, 0x22222e, 0x4a4a5c], function (Q) { Q.ellipse(x, y, 14, 11, 1); }, { light: 1, hi: 1, lo: 2 });
		A.solid(P, [0x14141c, 0x2a2a36, 0x5a5a6e], function (Q) { Q.ellipse(x, y - 1, 14, 12, 1); Q.eraser = true; Q.rect(x - 16, y, 32, 14, 1); Q.eraser = false; }, { light: 1, hi: 1, lo: 1 });
		P.rect(x - 14, y - 1, 29, 2, 0x5a5a68); P.rect(x - 14, y - 1, 29, 1, 0x9a9aa8);
		for (k = 0; k < 7; k++) { P.px(x + 8 + Math.round(Math.cos(-1.3 + k * 0.22) * 5), y - 4 + Math.round(Math.sin(-1.3 + k * 0.22) * 8), 0xffc890); }
		P.rect(x - 3, y - 15, 7, 2, 0x3a3a44); P.rect(x - 3, y - 15, 7, 1, 0x8a8a98); P.rect(x - 2, y - 13, 1, 2, 0x3a3a44); P.rect(x + 2, y - 13, 1, 2, 0x3a3a44);
		P.circle(x - 4, y - 7, 1.4, 0x6a6a78);
		// the tongs hanging off it
		P.line(x + 15, y + 1, x + 19, y + 14, 0xc8ccd4); P.line(x + 16, y + 1, x + 21, y + 13, 0x8a8e98);
		S.smoke = [x - 4, y - 9];
	}
	function gnome(P, S) {
		var x = 304, y = 190;
		P.z = Z_GNOME;
		A.solid(P, [0x5a3420, 0x8a5430, 0xc8844a], function (Q) { Q.rect(x - 4, y - 3, 3, 3, 1); Q.rect(x + 1, y - 3, 3, 3, 1); }, { light: 1 });
		A.solid(P, [0x1a3a7a, 0x2a5ab8, 0x6a9ae8], function (Q) { Q.ellipse(x, y - 8, 5, 6, 1); }, { light: 1 });
		P.rect(x - 5, y - 6, 10, 2, 0x3a2a1a); P.px(x, y - 6, 0xf0c838);
		A.solid(P, [0xb8b0a8, 0xf0ece4, 0xffffff], function (Q) { Q.poly([x - 4, y - 14, x + 4, y - 14, x + 1, y - 6], 1); }, { light: 1 });
		P.rect(x - 2, y - 17, 5, 3, 0xf4b090); P.px(x - 1, y - 16, 0x2a1a1a); P.px(x + 2, y - 15, 0xf08070);
		A.solid(P, [0x8a1a1a, 0xd83a30, 0xff7a5a], function (Q) { Q.poly([x - 4, y - 17, x + 4, y - 17, x - 3, y - 29], 1); }, { light: 1 });
		// the rod, held out over the pool's far lane, and its line
		P.rect(x - 5, y - 11, 3, 3, 0xf4b090);
		P.line(x - 4, y - 10, x - 30, y - 26, 0x8a5a30);
		P.line(x - 30, y - 26, 258, 198, 0xe0e0e8, 1, 0.6);
		S.bobber = [258, 200];
	}

	// ---------------------------------------------------------------- the pool
	function pool(P, S) {
		var x, y, k, top, bt, v;
		// the outside of its wall, toward us: blue plastic in its own shade with moulded ribs, the 3 painted on it
		P.z = Z_RIM;
		for (x = PCX - RR; x <= PCX + RR; x++) {
			v = (x - PCX) / RR; if (Math.abs(v) >= 1) { continue; }
			bt = Math.round(GY + Math.sqrt(1 - v * v) * RR * SQ); top = Math.round(PCY + Math.sqrt(1 - v * v) * RR * SQ);
			for (y = top; y <= bt; y++) { P.px(x, y, mix(mix(0x2a64c8, 0x16408a, (y - top) / 12), 0x0e2a6a, Math.pow(Math.abs(v), 3) * 0.6)); }
			if ((x - PCX + 200) % 9 === 0) { P.rect(x, top + 2, 1, bt - top - 3, 0x3a7ad8); }
			if (v > 0.55) { P.px(x, top + 3, 0xf8b080); }
		}
		P.text("3", PCX - 4, PCY + RR * SQ + 3, 0xf8f4ec, 2);
		P.px(PCX - 1, PCY + RR * SQ + 13, 0xf8f4ec); P.px(PCX + 1, PCY + RR * SQ + 14, 0xe8e4dc);
		// the rim's far half: a rolled lip, lit along the top where the sun is behind it
		P.z = Z_RIMFAR;
		P.ellipse(PCX, PCY, RR, RR * SQ, function (px, py) { var e = (py - PCY) / (RR * SQ); return py > PCY + 1 ? -1 : e < -0.93 ? (px > PCX - 10 ? 0xffd8a8 : 0xd8e8f8) : px > PCX + 10 ? 0x8ab4f0 : 0x5a8ee8; });
		P.ellipse(PCX, PCY, WR + 1, (WR + 1) * SQ, 0x4a7ab0);
		// the inside of the far wall, between the rim and the water
		P.ellipse(PCX, PCY, WR, WR * SQ, 0x5a8cc0);
		P.ellipse(PCX, PCY, WR, WR * SQ, function (px, py) { return py < PCY - WR * SQ + 3 ? 0x7aa8d8 : -1; });
		// the water: the sky mirrored along the far side, the blue of the pool's floor through it nearer
		P.z = Z_WATER;
		P.ellipse(PCX, WY, WR, WR * SQ, function (px, py) {
			var t = (py - (WY - WR * SQ)) / (WR * SQ * 2), c, ox = (px - PCX) / WR, oy = (py - PCY) / (WR * SQ);
			if (ox * ox + oy * oy >= 1) { return -1; }
			// the far wall's shadow on the water, the warm sky mirrored beyond the float, then deeper and bluer toward us
			// where the floor shows through, with the sun's light netted over the floor
			if (t < 0.08) { return 0x2a5e8e; }
			if (t < 0.4) { c = mix(0xf0dcc4, 0x86c4e2, Math.pow((t - 0.08) / 0.32, 0.8)); }
			else { c = mix(0x52b0d6, 0x1878aa, Math.pow((t - 0.4) / 0.6, 0.8)); }
			if (t > 0.45 && 1 - Math.abs(2 * PX.fbm(px / 6, py / 2.2, 2, 61) - 1) > 0.9) { c = mix(c, 0x9ae8f8, 0.55); }
			return c;
		});
		P.lock = true;
		P.glow(PCX + 30, WY - 15, 22, 4, 0xfff0c0, 0.45, 1.6);
		P.lock = false;
		// lane ropes: red and white floats on a line, hooked over the rim at each end
		P.z = Z_ROPE;
		rope(P, -36); rope(P, 30);
		// the near half of the rim lies over the water's near edge
		P.z = Z_RIM;
		P.ellipse(PCX, PCY, RR, RR * SQ, function (px, py) {
			var dx = (px - PCX) / WR, dy = (py - PCY) / (WR * SQ);
			var d = dx * dx + dy * dy;
			if (py < PCY + 2 || d < 1) { return -1; }
			// the lip's inner edge, wet and catching the sky, then its rolled top, then its outer edge in shade
			return d < 1.14 ? 0xd8f2ff : py > PCY + RR * SQ - 1.5 ? 0x3a72d8 : 0x7ab0f8;
		});
		for (k = 0; k < 40; k++) { v = -1 + k / 20; x = Math.round(PCX + v * (RR - 2)); y = Math.round(PCY + Math.sqrt(Math.max(0, 1 - v * v)) * (RR - 2) * SQ); P.px(x, y, v > 0.3 ? 0xfff0d8 : 0xb8d8ff); }
	}
	function rope(P, v) {
		var hw = Math.sqrt(WR * WR - v * v) - 1, y = Math.round(WY + v * SQ), x, k = 0;
		P.line(PCX - hw - 2, y - 3, PCX - hw, y, 0xe8e8e8); P.line(PCX + hw + 2, y - 3, PCX + hw, y, 0xe8e8e8);
		for (x = Math.round(PCX - hw); x <= PCX + hw - 2; x += 3, k++) {
			P.rect(x, y - 1, 2, 2, k % 4 < 2 ? 0xe8403a : 0xf8f4ee);
			P.px(x + 1, y - 1, k % 4 < 2 ? 0xff8a70 : 0xffffff);
			P.px(x, y, k % 4 < 2 ? 0xa02028 : 0xb8c0d0);
		}
	}

	// ---------------------------------------------------------------- the sprinkler, the hose, the tree and its swing
	function sprinkler(P, S) {
		P.z = Z_SPR;
		// the hose comes across the lawn from a tap off to the right, in loops, round the front of the pool
		P.shade([150, 238, 166, 248, 194, 258, 236, 256, 266, 266, 304, 260, 340, 268, 384, 262, 424, 270, 484, 264, 484, 267, 424, 273, 384, 265, 340, 271, 304, 263, 266, 269, 236, 259, 194, 261, 164, 251], LAWN_SH, 0.3);
		P.curve([157, 233, 166, 245, 192, 255, 234, 253, 264, 263, 302, 257, 338, 265, 382, 259, 422, 267, 484, 261], 0x2e7a3a, 2);
		P.curve([157, 232, 166, 244, 192, 254, 234, 252, 264, 262, 302, 256, 338, 264, 382, 258, 422, 266, 484, 260], 0x7ad86a, 1);
		A.solid(P, [0x5a6470, 0x9aa4b0, 0xe0e8f0], function (Q) { Q.rect(143, 230, 14, 4, 1); }, { light: 1 });
		P.rect(144, 228, 12, 2, 0xf0c030); P.rect(144, 228, 12, 1, 0xfff0a0);
		S.spr = [150, 228];
		// flip-flops kicked off by the pool, and a watering can left on the lawn
		P.z = Z_SPR;
		P.shade([262, 252, 282, 254, 278, 257, 258, 255], LAWN_SH, 0.4);
		P.ellipse(268, 251, 4, 1.8, 0x2aa8c8); P.ellipse(276, 253, 4, 1.8, 0x1a90b0); P.px(268, 250, 0xffffff); P.px(276, 252, 0xffffff);
		// clover and daisies in patches over the open lawn
		(function () {
			var k, cx, cy;
			for (k = 0; k < 11; k++) {
				cx = 300 + hash(k, 1, 77) * 170; cy = 212 + hash(k, 2, 77) * 52;
				if (cx > 380 && cx < 440 && cy < 244) { continue; }
				(function (ax, ay, kk) {
					P.speckle(ax - 10, ay - 4, 20, 8, function (px, py) { var dx = (px - ax) / 10, dy = (py - ay) / 4; return dx * dx + dy * dy > 1 ? -1 : hash(px, py, 5) < 0.5 ? 0x2e7a34 : 0x5aa844; }, 0.35, 80 + kk);
					P.speckle(ax - 9, ay - 3, 18, 6, function (px, py) { var dx = (px - ax) / 9, dy = (py - ay) / 3; return dx * dx + dy * dy > 1 ? -1 : 0xfffaf0; }, kk & 1 ? 0.1 : 0.04, 90 + kk);
				})(cx, cy, k);
			}
			for (k = 0; k < 18; k++) { cx = 300 + hash(k, 4, 79) * 170; cy = 212 + hash(k, 5, 79) * 52; P.px(cx, cy, 0xfffaf0); P.px(cx + 1, cy, 0xfffaf0); P.px(cx, cy - 1, 0xfffaf0); P.px(cx, cy + 1, 0xe8e0d8); P.px(cx - 1, cy, 0xe8e0d8); }
		})();
		// a paperback left face down, open, and a beach ball
		P.shade([330, 249, 350, 249, 342, 253, 320, 253], LAWN_SH, 0.4);
		P.poly([332, 249, 341, 243, 341, 244, 334, 250], 0xf4ecd8); P.poly([341, 243, 350, 249, 348, 250, 341, 244], 0xe8dcc0);
		P.poly([331, 248, 341, 242, 351, 248, 349, 249, 341, 244, 333, 249], 0xd84a3a); P.line(341, 242, 341, 244, 0x8a2020); P.line(334, 247, 339, 244, 0xf8d038); P.line(343, 244, 348, 247, 0xf07a5a);
		P.each(function (px, py, c) { var dx = (px - 360) / 14, dy = (py - 236) / 3.4, d = dx * dx + dy * dy; return d < 1 ? mix(PX.mul(c, 0x7898a8), LAWN_SH, 0.28) : -1; }, 346, 232, 28, 8);
		P.circle(372, 229, 6, function (px, py) {
			var dx = px - 372, dy = py - 229, a = Math.atan2(dy, dx), s = Math.floor((a + 3.1416) / 1.0472) % 6, c = [0xe8403a, 0xfaf6ec, 0x2a7ae8, 0xfaf6ec, 0xf8c830, 0xfaf6ec][s], l = (dx - dy) / 8.5;
			if (dx * dx + dy * dy < 2.5) { return 0xfaf6ec; }
			return l > 0.45 ? mix(c, 0xffffff, 0.35) : l < -0.35 ? mix(c, 0x2a3a6a, 0.35) : c;
		});
		P.px(374, 226, 0xffffff); P.px(375, 227, 0xffffff);
		if (P.bot > 300) {
			P.z = Z_DOG + 2;
			P.shade([268, 334, 300, 334, 290, 342, 252, 342], LAWN_SH, 0.5);
			A.solid(P, [0x2a7a3a, 0x3aa84a, 0x8ae07a], function (Q) { Q.rect(276, 316, 18, 18, 1); Q.ellipse(285, 316, 9, 3, 1); Q.poly([294, 320, 306, 306, 308, 308, 296, 326], 1); }, { light: 1, hi: 1, lo: 2 });
			P.curve([276, 318, 268, 312, 272, 306], 0x2a7a3a, 2); P.rect(305, 304, 4, 3, 0x2a7a3a); P.rect(283, 314, 4, 1, 0x1a4a2a);
		}
	}
	function tree(P, S) {
		var top = P.top, bot = P.bot, L;
		P.z = Z_TREE;
		// the trunk, nearest of all: in its own shade with the low sun along its right edge
		L = P.layer(-2, top - 2, 60, bot - top + 4);
		A.solid(L, [0x1e1612, 0x3a2a20, 0x6a4a34], function (Q) { Q.poly([4, top - 2, 34, top - 2, 36, 120, 40, 230, 50, Math.min(bot, 268), 2, Math.min(bot, 268), 10, 230, 10, 120], 1); if (bot > 268) { Q.rect(2, 268, 48, bot - 268, 1); } }, { light: 1, hi: 2, lo: 3 });
		L.lock = true;
		L.rect(-2, top, 60, bot - top, function (px, py) { return hash(px >> 1, py >> 2, 3) < 0.18 ? 0x140e0c : hash(px >> 1, py >> 2, 4) < 0.1 ? 0x4a3428 : -1; });
		L.lock = false;
		L.edge(1, 0, 0xe8b070, 1, 2); L.edge(1, 0, 0xffd090, 1, 1);
		P.put(L);
		// the branch the swing hangs from
		A.limb(P, [30, 76, 70, 62, 112, 54, 160, 50], 8, 3, [0x1e1612, 0x3a2a20, 0x6a4a34], { light: 1 });
		P.line(60, 66, 112, 53, 0xd8a068, 1, 0.6);
	}
	function canopy(P, S) {
		var top = P.top, k, L, cl;
		P.z = Z_TREE;
		// the canopy, dark against the sky with the sun round its edges
		cl = [[-20, -10, 80, 50], [40, -14, 76, 44], [100, -18, 70, 40], [150, -22, 60, 30], [0, 30, 60, 36], [70, 22, 50, 26], [130, 24, 44, 22]];
		// In a tall picture the tree goes on up out of it: the trunk forks into limbs that climb and spread, each holding
		// up one big mass of leaves, with the sky showing between them.
		if (top < -20) {
			var big = [[-50, top - 30, 150, 110], [96, top - 40, 140, 96], [200, top + 4, 110, 80], [40, top + 66, 110, 70], [-40, top + 92, 100, 76], [150, top + 86, 96, 62]], lim = [0x1e1612, 0x3a2a20, 0x6a4a34];
			A.limb(P, [26, 60, 30, top + 140, 44, top + 70, 20, top + 10], 12, 5, lim, { light: 1 });
			A.limb(P, [34, top + 150, 90, top + 110, 150, top + 50, 168, top + 20], 8, 3, lim, { light: 1 });
			A.limb(P, [90, top + 112, 160, top + 120, 230, top + 50], 6, 2.4, lim, { light: 1 });
			A.limb(P, [40, top + 100, 70, top + 110, 96, top + 104], 4, 2, lim, { light: 1 });
			for (k = 0; k < big.length; k++) {
				L = A.bush(null, big[k][0] + big[k][2] / 2, big[k][1] + big[k][3], big[k][2], big[k][3], LEAF, 140 + k * 3, { light: 1 });
				L.edge(1, -1, 0xf0e090, 0.8); L.edge(1, 0, 0xc8b860, 0.45); L.edge(0, 1, 0x0a140e, 0.6);
				P.put(L);
			}
		}
		S.leaves = [];
		for (k = 0; k < cl.length; k++) {
			L = A.bush(null, cl[k][0] + cl[k][2] / 2, cl[k][1] + cl[k][3], cl[k][2], cl[k][3], LEAF, 70 + k, { light: 1 });
			L.edge(1, -1, 0xf0e090, 0.65); L.edge(0, 1, 0x0a140e, 0.6);
			if (k >= cl.length - 3) { S.leaves.push(P.sprite(L.trim())); } else { P.put(L); }
		}
	}

	// ---------------------------------------------------------------- the float and the sunbather on it
	// The float turns about its middle and slides a little toward the side its feet point to. For each of NA angles from
	// -TH to TH everything on it is drawn from points on the float (u: toward the feet, v: toward us at angle 0, h: up),
	// projected onto the pool. Angle 0: the feet point right.
	var NA = 9, TH = 0.6;
	function floatAt(i) { var th = -TH + i * TH * 2 / (NA - 1), s = th / TH; return { th: th, c: Math.cos(th), s: Math.sin(th), cx: -10 + 6 * Math.abs(s), cy: 6 * s }; }
	function pj(f, u, v, h) { var X = f.cx + u * f.c - v * f.s, Y = f.cy + u * f.s + v * f.c; return [PCX + X, WY + Y * SQ - h]; }
	function pj2(f, a, b) { return a.concat(b); }
	var LOOK = { skin: SKIN, top: SUIT, size: 5.1, light: 1 };
	function joints(f, push) {
		return {
			head: pj(f, -25, 0, 31), sh: pj(f, -20, 0, 21), hip: pj(f, 0, 0, 4), face: 1,
			armF: pj2(f, pj(f, -12, -10, 6), pj(f, 4, -15, 7)),
			legF: pj2(f, pj(f, 21, -5, 12), pj(f, 40, -5, 5)),
			legN: push === 2 ? pj2(f, pj(f, 30, 7, 14), pj(f, 57, 9, 7)) : push === 1 ? pj2(f, pj(f, 21, 7, 25), pj(f, 39, 8, 14)) : pj2(f, pj(f, 23, 5, 19), pj(f, 44, 5, 4))
		};
	}
	function ring(P, L, x, y, part) {
		var k, a, R = P.layer(x - 36, y - 24, 72, 40);
		A.solid(R, PINK, function (Q) { Q.ellipse(x, y - 5, 32, 13.5, 1); Q.ellipse(x, y - 2, 31, 13, 1); }, { light: 1, hi: 2, lo: 2, ly: 0.8 });
		R.eraser = true; R.ellipse(x, y - 9, 15, 5.5, 1); R.eraser = false;
		R.lock = true; R.ellipse(x, y - 9, 16, 7, function (px, py) { return py < y - 9 ? PINK[0] : -1; }); R.lock = false;
		for (k = 0; k < 14; k++) { a = -2.0 + k * 0.12; R.px(Math.round(x + Math.cos(a) * 25), Math.round(y - 8 + Math.sin(a) * 10.5), 0xffe8f0); }
		for (k = 0; k < 8; k++) { a = 0.3 + k * 0.1; R.px(Math.round(x + Math.cos(a) * 27), Math.round(y - 5 + Math.sin(a) * 11.5), 0xffd0de); }
		if (part === 1) { R.eraser = true; R.rect(x - 40, y - 30, 80, 30 - 3, 1); R.rect(x - 40, y - 3, 22, 20, 1); R.rect(x + 18, y - 3, 22, 20, 1); R.eraser = false; }
		L.put(R);
	}
	function neck(L, f) {
		var p = [pj(f, 8, -20, 8), pj(f, 3, -21, 22), pj(f, 10, -21, 34), pj(f, 17, -20, 42)], pts = [], k, hd = pj(f, 21, -20, 44), bk = pj(f, 26, -20, 44), tip = pj(f, 30, -20, 38), ey = pj(f, 22, -19, 46);
		for (k = 0; k < p.length; k++) { pts.push(p[k][0], p[k][1]); }
		A.limb(L, pts, 7, 4.4, PINK, { light: 1, hi: 1, lo: 2 });
		A.solid(L, PINK, function (Q) { Q.ellipse(hd[0], hd[1], 5, 4, 1); }, { light: 1 });
		L.poly([bk[0] - 1, bk[1] - 2, bk[0] + 3, bk[1] - 1, tip[0], tip[1], tip[0] - 2, tip[1] - 1, bk[0] - 1, bk[1] + 2], 0xf8e4cc);
		L.poly([tip[0] - 2, tip[1] - 3, tip[0] + 1, tip[1] - 1, tip[0], tip[1] + 1, tip[0] - 2, tip[1]], 0x1a1418);
		L.px(Math.round(ey[0]), Math.round(ey[1]), 0xffffff); L.px(Math.round(ey[0]) + 1, Math.round(ey[1]), 0x1a1418);
		L.line(Math.round(hd[0]) + 2, Math.round(hd[1]) - 3, Math.round(hd[0]) + 4, Math.round(hd[1]) - 2, 0xffd8e4);
	}
	function tail(L, f) {
		var a = pj(f, -26, -6, 10), b = pj(f, -31, -6, 17), c = pj(f, -29, -6, 21);
		A.limb(L, [a[0], a[1], b[0], b[1], c[0], c[1]], 6, 1.5, PINK, { light: 1 });
	}
	function sunhat(Q, hx, hy) {
		A.solid(Q, STRAW, function (L) { L.ellipse(hx, hy - 3, 10.5, 3.2, 1); L.ellipse(hx - 0.5, hy - 6, 5.5, 3.8, 1); }, { light: 1 });
		Q.rect(Math.round(hx - 5), Math.round(hy - 5), 11, 1, 0xd83a50); Q.px(Math.round(hx - 6), Math.round(hy - 4), 0xd83a50); Q.px(Math.round(hx - 7), Math.round(hy - 3), 0xa02838);
		Q.line(Math.round(hx - 10), Math.round(hy - 2), Math.round(hx + 10), Math.round(hy - 2), 0x8a6a38, 1, 0.5);
	}
	function shades(Q, hx, hy) {
		var x = Math.round(hx), y = Math.round(hy);
		Q.rect(x + 1, y - 2, 6, 2, 0x18161e); Q.rect(x + 1, y - 3, 6, 1, 0xffffff); Q.px(x + 7, y - 4, 0xffffff); Q.px(x + 4, y - 2, 0x6ab8f0);
	}
	var BATHER_FACE = [
		"..hhhhhhhhh...", ".hhhhaasssss..", ".hhhaassmmml..", "hhkkasmmmmmll.",
		"hhkkamlsmmmlll", "hhhkasmmsmmms.", ".hkkhsmmmmmpp.", "..kkhssmmmml..",
		".....assssml..", "......sssmm..."
	];
	function batherHead(Q, J) {
		var x = Math.round(J.head[0]), y = Math.round(J.head[1]), sx = J.sh[0], sy = J.sh[1];
		Q.poly([x - 2, y + 3, x + 2, y + 4, sx + 1, sy - 1, sx - 2, sy + 1, x - 4, y + 6], SKIN[0]);
		Q.poly([x + 1, y + 4, x + 3, y + 4, sx + 2, sy, sx - 1, sy - 1], SKIN[1]);
		Q.put(PX.grid(BATHER_FACE, { k: HAIR[0], h: HAIR[1], a: HAIR[2], s: SKIN[0], m: SKIN[1], l: SKIN[2], p: 0xbb584b }), x - 7, y - 3);
		sunhat(Q, x, y); shades(Q, x, y);
	}
	// the lemonade: a tall glass, ice, a lemon slice on the rim, a striped straw and a paper umbrella
	function drink(Q, x, y, lift) {
		x = Math.round(x); y = Math.round(y);
		Q.rect(x - 2, y - 9, 5, 10, 0xe8f4f8); Q.rect(x - 2, y - 6, 5, 7, 0xfff0a0); Q.rect(x - 2, y - 6, 5, 1, 0xffffff); Q.px(x - 1, y - 4, 0xffffff); Q.px(x + 1, y - 2, 0xffffff); Q.rect(x + 2, y - 9, 1, 10, 0xffffff);
		Q.rect(x - 4, y - 10, 3, 3, 0xf8d838); Q.px(x - 3, y - 9, 0xfff8c0);
		Q.line(x + 1 - 2 * lift, y - 9, x + 3 - 7 * lift, y - 16 + 3 * lift, 0xff6a6a);
		Q.px(x + 2 - 5 * lift, y - 12, 0xffffff);
		if (lift < 0.5) { Q.px(x + 3 - 7 * lift, y - 15 + 3 * lift, 0xffffff); }
		Q.poly([x - 1, y - 12, x + 4, y - 16, x + 7, y - 11], 0x3a8ae8); Q.line(x - 1, y - 12, x + 7, y - 11, 0x1e5aa8); Q.line(x + 3, y - 12, x + 3, y - 9, 0xf4f0e0);
		Q.rect(x - 3, y - 2, 2, 3, SKIN[1]); Q.line(x - 3, y - 2, x - 1, y - 3, SKIN[2]);
		Q.line(x - 2, y, x, y, SKIN[0]);
	}
	function swimsuit(L, f) {
		// Side profile in the same coordinates as the float, so the neckline and leg opening turn with it.
		function panel(coords, depth, col) {
			var points = [], j, p;
			for (j = 0; j < coords.length; j += 2) { p = pj(f, coords[j], depth, coords[j + 1]); points.push(p[0], p[1]); }
			L.poly(points, col);
		}
		panel([-24, 24, -21, 26, -17, 23, -14, 21, -13, 18, -12, 16, -17, 12, -23, 17], 0, SKIN[1]);
		panel([-21, 25, -19, 25, -15, 22, -15, 20, -18, 21], 0, SKIN[2]);
		panel([-23, 22, -20, 24, -18, 24, -17, 22, -15, 21, -12, 22, -10, 21, -9, 19, -9, 17, -7, 14, -6, 13, -2, 13, 2, 12, 5, 9, 6, 5, 4, 1, -2, 0, -8, 2, -14, 6, -17, 11, -21, 14, -24, 18], 0, SUIT[0]);
		panel([-20, 23, -18, 23, -17, 21, -15, 20, -12, 21, -10, 20, -10, 17, -8, 14, -6, 12, -2, 12, 2, 11, 4, 9, 5, 6, 1, 6, -4, 5, -7, 3, -11, 6, -14, 11, -20, 15], 0, SUIT[1]);
		panel([-18, 23, -15, 21, -12, 22, -10, 21, -10, 20, -13, 21, -16, 20], 0, SUIT[2]);
		panel([-11, 8, -7, 9, -3, 8, -7, 7], 0, SUIT[0]);
		panel([-5, 3, -1, 6, 3, 6, 2, 5, -1, 5], 1, SUIT[2]);
	}
	function restingLeg(L, hip, leg, far) {
		var hx = hip[0], hy = hip[1], kx = leg[0], ky = leg[1], ax = leg[2], ay = leg[3];
		var dx = kx - hx, dy = ky - hy, thigh = Math.sqrt(dx * dx + dy * dy), nx = dy / thigh, ny = -dx / thigh;
		var sx = ax - kx, sy = ay - ky, shin = Math.sqrt(sx * sx + sy * sy), mx = sy / shin, my = -sx / shin;
		var tone = far ? [0x8e4d49, 0xc67f69, 0xe7a287] : SKIN;
		A.solid(L, tone, function (Q) {
			Q.poly([hx + nx * 4, hy + ny * 4, hx + dx * 0.38 + nx * 4.4, hy + dy * 0.38 + ny * 4.4,
				kx + nx * 2.5, ky + ny * 2.5, kx + 1.6, ky - 1.6, kx + sx * 0.35 + mx * 2.1, ky + sy * 0.35 + my * 2.1,
				ax + mx, ay + my, ax + 1, ay - 1, ax + 3, ay, ax + 6, ay, ax + 7, ay + 1, ax + 6, ay + 2, ax + 2, ay + 2, ax, ay + 3, ax - 2, ay + 2,
				kx + sx * 0.39 - mx * 3.2, ky + sy * 0.39 - my * 3.2, kx - mx * 2.1, ky - my * 2.1,
				hx + dx * 0.3 - nx * 4.1, hy + dy * 0.3 - ny * 4.1, hx - nx * 3.4, hy - ny * 3.4], 1);
		}, { light: 1, hi: 1, lo: 1 });
		L.line(kx - 2, ky - 1, kx, ky - 2, tone[2]);
		L.px(ax + 1, ay, tone[2]);
	}
	function floatSprite(P, f, push) {
		var L = P.layer(PCX - 70, WY - 72, 150, 96), J = joints(f, push), rc = pj(f, 0, 0, 0);
		ring(P, L, Math.round(rc[0]), Math.round(rc[1]), 0);
		tail(L, f);
		neck(L, f);
		A.person(L, J, LOOK, "armF");
		swimsuit(L, f);
		batherHead(L, J);
		ring(P, L, Math.round(rc[0]), Math.round(rc[1]), 1);
		restingLeg(L, pj(f, 0, -3, 4), J.legF, true);
		restingLeg(L, pj(f, 1, 3, 4), J.legN, false);
		return P.sprite(L.trim());
	}
	var SIP_STEPS = 7;
	function armSprite(P, f, lift) {
		var L = P.layer(PCX - 50, WY - 60, 76, 70), sh = pj(f, -20, 3, 21), elbow = pj(f, -12 + 5 * lift, 9 + 2 * lift, 7 + 11 * lift);
		var hand = pj(f, 2 - 20 * lift, 18 - 13 * lift, 14 + 12 * lift), sprite;
		var dx = hand[0] - elbow[0], dy = hand[1] - elbow[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
		A.solid(L, SKIN, function (Q) {
			Q.ellipse(sh[0], sh[1], 3.1, 3.5, 1);
			Q.curve([sh[0], sh[1] + 1, elbow[0], elbow[1]], 1, function (t) { return 5.1 - 1.6 * t; });
			Q.curve([elbow[0], elbow[1], hand[0], hand[1]], 1, function (t) { return 3.4 - 1.3 * t + 1.1 * Math.sin(Math.PI * t); });
			Q.ellipse(hand[0], hand[1] + 1, 2.3, 1.7, 1);
		}, { light: 1, hi: 0, lo: 1 });
		L.line(sh[0], sh[1] - 2, sh[0] + 1, sh[1] - 2, SKIN[2]);
		L.line(elbow[0] + dx * 0.32 + dy / len, elbow[1] + dy * 0.32 - dx / len,
			elbow[0] + dx * 0.59 + dy / len, elbow[1] + dy * 0.59 - dx / len, SKIN[2]);
		drink(L, hand[0] + 1, hand[1] + 1, lift);
		L = L.trim();
		// The two resting poses set the palette. The in-between frames use those same colours.
		sprite = lift === 0 || lift === 1 ? P.sprite(L) : { x: L.ox, y: L.oy, w: L.w, h: L.h, src: L };
		return { sprite: sprite, rim: pj(f, 3 - 19 * lift, 18 - 13 * lift, 26 + 11 * lift) };
	}
	function floats(from, to) {
		return function floatSet(P, S) {
			var i, f, step;
			if (!S.body) { S.body = []; S.arm = []; S.rc = []; S.wl = []; S.toe = []; }
			for (i = from; i < to; i++) {
				f = floatAt(i);
				S.body[i] = floatSprite(P, f, 0);
				S.arm[i] = [];
				for (step = 0; step <= SIP_STEPS; step++) { S.arm[i].push(armSprite(P, f, step / SIP_STEPS)); }
				S.rc[i] = pj(f, 0, 0, 0);
				S.wl[i] = Math.round(WY + f.cy * SQ + 12);
			}
			if (to === NA) {
				S.push = [floatSprite(P, floatAt(0), 1), floatSprite(P, floatAt(0), 2), floatSprite(P, floatAt(NA - 1), 1), floatSprite(P, floatAt(NA - 1), 2)];
				S.toe = [pj(floatAt(0), 46, 6, 0), pj(floatAt(NA - 1), 46, 6, 0)];
			}
		};
	}

	// ---------------------------------------------------------------- the dog, the swing, the towels, a bee
	var DOG = [0xa86a34, 0xe0a058, 0xffd8a0], DOGW = [0xc8bcb0, 0xfaf4ec, 0xffffff];
	// where the drinking dog's tongue meets the water, on its own sprite (its feet on row 24)
	var DLAP = [43, 13];
	// the dog, side on, facing right, feet on row 24 of its own sprite. pose: 0 asleep, 1 asleep with its tail up,
	// 2 awake lying down, 3 standing, 4..7 walking, 8 drinking, 9 lapping
	function dogShade(c) { return mix(PX.mul(c, 0x9aa8c8), LAWN_SH, 0.18); }
	function dog(P, pose, shaded) {
		var L = dogBody(P, pose);
		if (shaded) {
			L.each(function (px, py, c) { return c === 0xd83a3a || c === 0xf0c838 ? -1 : dogShade(c); });
			// the low sun finds the top of its back through the leaves: a rim of gold, and a few flecks
			L.edge(0, -1, 0xf0c070, 0.75); L.edge(1, -1, 0xffd890, 0.6);
			if (pose <= 2) { L.lock = true; L.rect(14, 15, 3, 2, 0xffd8a0); L.rect(24, 16, 2, 1, 0xffd8a0); L.lock = false; }
		}
		// the tongue meets the water at the one point the lapping rings start from (DLAP)
		if (pose === 9) { L.px(DLAP[0] - 1, DLAP[1] - 1, 0xe85a6a); L.px(DLAP[0] - 1, DLAP[1], 0xff8a9a); L.px(DLAP[0], DLAP[1], 0xe85a6a); }
		return P.sprite(L.trim());
	}
	// the ear, long and soft, darker than the coat; the red collar with its tag
	var EAR = [0x3a1c0c, 0x6a3418, 0x9a5a2e];
	function collar(L, x, y0, y1) { L.lock = true; L.rect(x, y0, 2, y1 - y0, 0xd83a3a); L.lock = false; L.px(x + 1, y1, 0xf0c838); L.px(x + 1, y1 + 1, 0xf0c838); }
	function dogBody(P, pose) {
		var L = P.layer(0, 0, 46, 28), w, s, hx, hy;
		if (pose <= 2) {
			A.solid(L, DOG, function (Q) { Q.ellipse(20, 19, 13, 5.5, 1); }, { light: 1 });
			L.ellipse(26, 21, 6, 3, DOGW[1]);
			A.solid(L, DOG, function (Q) { Q.rect(30, 21, 10, 3, 1); }, { light: 1 });
			hx = 34; hy = pose === 2 ? 13 : 19;
			A.solid(L, DOG, function (Q) { Q.ellipse(hx, hy, 5, 4.2, 1); Q.ellipse(hx + 4, hy + 1.5, 3, 2.4, 1); }, { light: 1 });
			L.px(hx + 7, hy + 1, 0x1a1414);
			collar(L, hx - 6, hy - 3, hy + 3);
			A.solid(L, EAR, function (Q) { Q.poly([hx - 4, hy - 4, hx + 1, hy - 5, hx + 1, hy + 2, hx - 1, hy + 5, hx - 4, hy + 3], 1); }, { light: 1 });
			L.px(hx, hy - 4, EAR[2]); L.px(hx - 3, hy + 3, EAR[0]);
			if (pose === 2) { L.px(hx + 2, hy - 1, 0x1a1414); L.px(hx + 6, hy + 4, 0xe85a6a); } else { L.line(hx + 1, hy - 1, hx + 3, hy - 1, 0x3a2414); }
			if (pose === 1) { A.limb(L, [8, 18, 4, 12, 6, 8], 2.4, 1.5, DOG, { light: 1 }); } else { A.limb(L, [8, 20, 4, 22, 9, 24], 2.4, 1.5, DOG, { light: 1 }); }
			L.rect(31, 23, 9, 1, 0x5a3418);
			return L;
		}
		w = pose >= 4 && pose <= 7 ? [2, 0, -2, 0][pose - 4] : 0;
		hx = pose >= 8 ? 35 : 33; hy = pose >= 8 ? 8.5 : 8;
		// far legs, body, near legs
		L.line(26 - w, 15, 27 - w, 24, DOG[0]); L.line(12 + w, 15, 11 + w, 24, DOG[0]);
		A.solid(L, DOG, function (Q) { Q.ellipse(19, 13, 11, 5.2, 1); Q.ellipse(27, 12, 5, 5, 1); }, { light: 1 });
		L.ellipse(27, 15, 3.5, 2.5, DOGW[1]);
		A.limb(L, [25 + w, 15, 26 + w, 20, 25 + w * 1.5, 24], 2.6, 2.2, DOG, { light: 1 });
		A.limb(L, [13 - w, 15, 13 - w, 20, 14 - w * 1.5, 24], 2.8, 2.2, DOG, { light: 1 });
		L.px(26 + Math.round(w * 1.5), 24, 0x3a2414); L.px(15 - Math.round(w * 1.5), 24, 0x3a2414);
		A.limb(L, [9, 11, 4, 6, 3, 2], 2.4, 1.4, DOG, { light: 1 });
		A.solid(L, DOG, function (Q) { Q.ellipse(hx, hy, 4.8, 4.2, 1); Q.ellipse(hx + 4, hy + (pose >= 8 ? 2.5 : 1.5), 3, 2.4, 1); }, { light: 1 });
		L.px(hx + 7, hy + (pose >= 8 ? 3 : 1), 0x1a1414); L.px(hx + 2, hy - 1, 0x1a1414);
		collar(L, hx - 6, hy - 2, hy + 4);
		A.solid(L, EAR, function (Q) { Q.poly([hx - 4, hy - 4, hx + 1, hy - 5, hx + 1, hy + 2, hx - 1, hy + 5, hx - 4, hy + 3], 1); }, { light: 1 });
		L.px(hx, hy - 4, EAR[2]);

		return L;
	}
	function tyre(P) {
		var L = P.layer(0, 0, 26, 30);
		A.solid(L, [0x0e0e12, 0x22222a, 0x4a4a56], function (Q) { Q.ellipse(13, 15, 9, 12, 1); }, { light: 1, hi: 1, lo: 2 });
		L.eraser = true; L.ellipse(13, 15, 4, 7.5, 1); L.eraser = false;
		L.lock = true; L.rect(0, 0, 26, 30, function (px, py) { var d = Math.pow((px - 13) / 9, 2) + Math.pow((py - 15) / 12, 2); return px > 15 && d > 0.6 && py < 22 ? 0xd8a068 : -1; }); L.lock = false;
		L.rect(12, 0, 2, 4, 0xc8b088);
		return P.sprite(L.trim());
	}
	function things(P, S) {
		var k;
		S.dog = []; S.dogSh = [];
		for (k = 0; k < 10; k++) { S.dog.push(dog(P, k, false)); S.dogSh.push(dog(P, k, true)); }
		S.tyre = tyre(P);
		S.towels = [
			towel(P, 334, 24, 38, [0xb02030, 0xf04048, 0xff9a80], [0xfff6ec, 6, 3], 1),
			towel(P, 364, 24, 34, [0x1a4aa0, 0x3a84e8, 0x9ad0ff], [0xffffff, 14, 2], 2),
			towel(P, 396, 22, 36, [0xc08000, 0xffc020, 0xfff2a0], [0xf05a2a, 9, 2], 3),
			towel(P, 428, 16, 20, [0x1a7a5a, 0x2ac08a, 0xa0f8d0], null, 4)
		];
		S.bee = [P.sprite(["..w.", ".kyk", "kyky"], { w: 0xf0f8ff, k: 0x1a1410, y: 0xf8c820 }), P.sprite(["w.w.", ".kyk", "kyky"], { w: 0xd8e8f8, k: 0x1a1410, y: 0xf8c820 })];
	}

	// ---------------------------------------------------------------- what moves
	var NDROP = 420;
	// cloth hanging from its top edge, swung: the top row stays where it is, the bottom moves by each amount
	function hang(s, amounts) {
		var out = [], n, a, x, y, sh, pad = 0, q;
		for (n = 0; n < amounts.length; n++) { pad = Math.max(pad, Math.ceil(Math.abs(amounts[n]))); }
		for (n = 0; n < amounts.length; n++) {
			a = amounts[n]; q = new Uint8Array((s.w + pad * 2) * s.h);
			for (y = 0; y < s.h; y++) { sh = Math.round(a * Math.pow(y / Math.max(1, s.h - 1), 1.5)) + pad; for (x = 0; x < s.w; x++) { if (s.q[y * s.w + x]) { q[y * (s.w + pad * 2) + x + sh] = s.q[y * s.w + x]; } } }
			out.push({ w: s.w + pad * 2, h: s.h, x: s.x - pad, y: s.y, q: q });
		}
		return out;
	}
	function start(R, S) {
		var r = R.rnd, top = R.top, lf = Math.max(0.5, R.life), k, step, sprite;
		for (k = 0; k < S.arm.length; k++) {
			for (step = 1; step < SIP_STEPS; step++) {
				sprite = S.arm[k][step].sprite;
				if (sprite.src) { sprite.q = R.pal.quantize(sprite.src); sprite.src = null; }
			}
		}
		var oSky = { z: Z_SKY + 1 }, oLine = { z: Z_LINE }, oFloat = { z: Z_FLOAT }, oSwing = { z: Z_SPR - 1 };
		var tRefl = R.tint(0x2a90b4, 0.2), tSmoke = R.tint(0xe8dcd0, 0.3);
		var oDog = { z: Z_DOG }, oDogL = { z: Z_DOG, flip: true };
		var cRope = R.col(0x8a6a50), cDrop = R.col(0xfff6e0), cDrop2 = R.col(0xc8ecff), cBob = R.col(0xe8403a), cBobW = R.col(0xffffff), cTrail = R.col(0xf8f4f0), cTrail2 = R.col(0xe0e4ec), cPlane = R.col(0xffffff);
		var wind = FX.wind(R, { base: 0.15, gust: 0.5, speed: 0.5 });
		var rings = FX.rings(R, { col: 0xe8fbff, z: Z_WATER, flat: SQ });
		var glints = FX.ripples(R, { x0: PCX - 30, x1: PCX + 44, y0: WY - 19, y1: WY + 14, z: Z_WATER, n: 22, cols: [0xfff4c8, 0xe0f6ff], near: 7, speed: 0.6 });
		var smoke = FX.puffs(R, { x: S.smoke[0], y: S.smoke[1], rate: 0.7, rise: 7, drift: -1.5, spread: 3, life: 3.4, r0: 1.5, r1: 6, table: tSmoke, z: Z_TREE - 1, wind: wind });
		// the towels sway on the line
		var sway = [];
		for (k = 0; k < S.towels.length; k++) { sway.push(hang(S.towels[k], [-2, -1, 0, 1, 2])); }
		// the reflection under the float, one set of options for each angle
		var refl = [];
		for (k = 0; k < NA; k++) { refl.push({ y: S.wl[k], h: 10, x0: PCX - WR + 2, x1: PCX + WR - 2, z: Z_WATER, table: tRefl, amp: 0.8, solid: true, zmax: 0, gap: 3 }); }
		// the float: its angle, which way it is turning, what it is doing (0 drifting, 1 come to rest against the wall,
		// 2 the foot pushing off)
		var fl = { th: -0.25, dir: 1, st: 0, t: 0, v: 0.07, bob: 0, kick: 0, kicked: false, rt: 0.6 }, sip = { t: -1, wait: 8 + r() * 6 };
		// spray: the sprinkler's drops and any thrown up by a bump. X, G: where on the ground, H: how high
		var DX = new Float32Array(NDROP), DG = new Float32Array(NDROP), DH = new Float32Array(NDROP), VX = new Float32Array(NDROP), VG = new Float32Array(NDROP), VH = new Float32Array(NDROP), LIVE = new Uint8Array(NDROP), nd = 0, emit = 0;
		var sp = { ph: r() * 6 };
		var pup = { st: 0, t: 0, lap: 0, tail: 0, tailT: 3 }, pupDue = R.every(50 / lf, 100 / lf);
		var bee = { on: false, t: 0, x: 0, y: 0 }, beeDue = R.every(35 / lf, 80 / lf);
		var plane = { on: false, x: 0, y: 0, x0: 0, fade: 0 }, planeDue = R.every(60 / lf, 120 / lf);
		function drop(x, g, h, vx, vg, vh) { var i = nd; nd = (nd + 1) % NDROP; DX[i] = x; DG[i] = g; DH[i] = h; VX[i] = vx; VG[i] = vg; VH[i] = vh; LIVE[i] = 1; }
		function inWater(x, g) { var dx = (x - PCX) / WR, dy = (g - GY) / (WR * SQ); return dx * dx + dy * dy < 1; }
		function spray(dt, t) {
			var i, tilt, sv, n, h, h0, x0, g0, f;
			sp.ph += dt * 0.6; sv = Math.sin(sp.ph); tilt = sv * 0.9;
			emit += dt * 260;
			n = emit | 0; emit -= n;
			for (i = 0; i < n; i++) { sv = 78 + r() * 12; drop(S.spr[0] + (r() - 0.5) * 3, 232, 4, Math.sin(tilt) * sv, (r() - 0.5) * 22, Math.cos(tilt) * sv * (0.8 + r() * 0.2)); }
			for (i = 0; i < NDROP; i++) {
				if (!LIVE[i]) { continue; }
				h0 = DH[i]; x0 = DX[i]; g0 = DG[i];
				VH[i] -= 150 * dt; DX[i] += VX[i] * dt; DG[i] += VG[i] * dt; DH[i] += VH[i] * dt;
				h = DH[i];
				// the water stands 9 above the ground: did it come down through that height over the pool during this step?
				if (h0 >= 9 && h < 9) { f = (h0 - 9) / (h0 - h); x0 += (DX[i] - x0) * f; g0 += (DG[i] - g0) * f; if (inWater(x0, g0)) { LIVE[i] = 0; if ((i & 7) === 0) { rings.add(x0, g0 - 9, 5, 0.9); } continue; } }
				if (h < 0) { LIVE[i] = 0; continue; }
				R.px((DX[i] + 0.5) | 0, (DG[i] - h + 0.5) | 0, (i & 3) ? cDrop2 : cDrop, Z_DOG - 1);
			}
		}
		// the sunbather's float: turn, come to rest against the wall, push off with a foot, turn back
		function float(dt, t) {
			var i, s, a, e, k, hand;
			fl.t += dt;
			if (fl.st === 0) {
				fl.v += (0.07 - fl.v) * dt * 0.5;
				fl.th += fl.dir * fl.v * dt;
				if (fl.dir > 0 ? fl.th >= TH : fl.th <= -TH) {
					fl.th = fl.dir * TH; fl.st = 1; fl.t = 0; fl.bob = 1.6;
					e = S.toe[fl.dir > 0 ? 1 : 0];
					rings.add(e[0], e[1], 12, 1.8); rings.add(e[0] - 6 * fl.dir, e[1] - 2, 7, 1.3);
					for (i = 0; i < 6; i++) { drop(e[0] + (r() - 0.5) * 6, e[1] + 9 + 2, 9, (r() - 0.5) * 30, (r() - 0.2) * 10, 30 + r() * 25); }
				}
			} else if (fl.st === 1) {
				// it bounces off the wall a little and settles back against it
				fl.th = fl.dir * (TH - 0.06 * Math.sin(Math.min(1, fl.t / 0.9) * Math.PI));
				if (fl.t > 2.4) { fl.st = 2; fl.t = 0; fl.th = fl.dir * TH; }
			} else {
				if (fl.t > 0.9 && !fl.kicked) { fl.kicked = true; fl.kick = 1; e = S.toe[fl.dir > 0 ? 1 : 0]; rings.add(e[0], e[1], 9, 1.4); rings.add(e[0] - 5, e[1] + 1, 5, 1); }
				if (fl.t > 1.8) { fl.st = 0; fl.t = 0; fl.dir = -fl.dir; fl.v = 0.2; fl.kicked = false; }
			}
			fl.kick *= Math.pow(0.3, dt);
			// the turning float's edge pushes little rings out over the water in front of it
			fl.rt -= dt;
			if (fl.rt < 0) { fl.rt = 0.9 + r() * 0.9; e = S.rc[Math.round((fl.th + TH) / (TH * 2) * (NA - 1))]; a = 0.35 + r() * 2.4; rings.add(e[0] + Math.cos(a) * 33, e[1] - 2 + Math.sin(a) * 14, 5 + r() * 3, 1.3); }
			fl.bob *= Math.pow(0.25, dt);
			i = Math.round((fl.th + TH) / (TH * 2) * (NA - 1)); if (i < 0) { i = 0; } else if (i > NA - 1) { i = NA - 1; }
			a = Math.round(Math.sin(t * 1.3) * 0.6 + Math.sin(fl.t * 9) * fl.bob);
			// the lazy push: the foot goes out to the wall, shoves, comes back
			s = S.body[i];
			if (fl.st === 2) { e = fl.t < 0.6 ? 1 : fl.t < 1.3 ? 2 : fl.t < 1.7 ? 1 : 0; if (e) { s = S.push[(fl.dir > 0 ? 2 : 0) + e - 1]; } }
			k = -Math.round(fl.kick * 2.4) * fl.dir * (fl.st === 0 ? -1 : 1);
			// drawn, mirrored in the water under it; the glints and rings on the water; drawn again over all of that
			R.spr(s, s.x + k, s.y + a, oFloat);
			R.reflect(refl[i]);
			glints.draw(dt);
			rings.draw(dt);
			R.spr(s, s.x + k, s.y + a, oFloat);
			// a sip now and then, while it is turning
			if (sip.t < 0) { sip.wait -= dt; if (sip.wait < 0 && fl.st === 0 && Math.abs(fl.th) < 0.3) { sip.t = 0; } }
			else { sip.t += dt; if (sip.t > 2.6) { sip.t = -1; sip.wait = 10 + r() * 12; } }
			e = clamp(Math.min(sip.t, 2.6 - sip.t) / 0.55, 0, 1);
			hand = S.arm[i][Math.round(PX.ease.io(e) * SIP_STEPS)];
			s = hand.sprite;
			R.spr(s, s.x + k, s.y + a, oFloat);
			sip.rim = hand.rim; sip.dx = k; sip.dy = a;
		}
		// the dog: asleep in the shade; now and then it gets up, goes for a drink at the pool and comes back to sleep
		var DOGX = 54, DOGY = 262 - 24, DRX = 166, DRY = 242 - 24;
		function puppy(dt, t) {
			var s, o, f, x, y, sh;
			pup.t += dt;
			if (pup.st === 0) {
				pup.tailT -= dt; if (pup.tailT < 0) { pup.tail = pup.tail ? 0 : 1; pup.tailT = pup.tail ? 0.35 : 2 + r() * 5; }
				s = S.dogSh[pup.tail]; R.spr(s, DOGX + s.x, DOGY + s.y, oDog);
				if (R.puppy ? R.puppy.drink : R.life > 0 && pupDue(dt)) {
					if (R.puppy) R.puppy.drink = false;
					pup.st = 1; pup.t = 0;
				}
				return;
			}
			if (pup.st === 1) { s = S.dogSh[2]; R.spr(s, DOGX + s.x, DOGY + s.y, oDog); if (pup.t > 1.4) { pup.st = 2; pup.t = 0; } return; }
			if (pup.st === 2 || pup.st === 4) {
				f = clamp(pup.t / 5, 0, 1); if (pup.st === 4) { f = 1 - f; }
				x = DOGX + (DRX - DOGX) * f; y = DOGY + (DRY - DOGY) * f;
				sh = S.pathSh[clamp(Math.round(x - DOGX), 0, 112)]; s = (sh ? S.dogSh : S.dog)[4 + (Math.floor(pup.t * 6) & 3)];
				o = pup.st === 2 ? oDog : oDogL;
				R.spr(s, x + (pup.st === 4 ? 46 - s.x - s.w : s.x), y + s.y, o);
				if (pup.t > 5) { pup.st = pup.st === 2 ? 3 : 5; pup.t = 0; }
				return;
			}
			if (pup.st === 3) {
				s = S.dogSh[pup.t < 0.6 ? 3 : 8 + (Math.floor(pup.t * 5) & 1)]; R.spr(s, DRX + s.x, DRY + s.y, oDog);
				pup.lap -= dt; if (pup.t > 0.6 && pup.lap < 0) { pup.lap = 0.8; rings.add(DRX + DLAP[0], DRY + DLAP[1], 6, 1.1); }
				if (pup.t > 5.5) { pup.st = 4; pup.t = 0; }
				return;
			}
			s = S.dogSh[pup.t < 0.8 ? 3 : 2]; R.spr(s, DOGX + s.x, DOGY + s.y, oDog);
			if (pup.t > 2) { pup.st = 0; pup.t = 0; }
		}
		// a bee: about the flowers, then over to the lemonade, sits on the glass a moment, off again
		function buzz(dt, t) {
			var d, tx, ty, f;
			if (!bee.on) { if (R.life > 0 && beeDue(dt)) { bee.on = true; bee.t = 0; bee.x = 60 + r() * 60; bee.y = 150; } return; }
			bee.t += dt; d = sip.rim;
			if (bee.t < 4) { tx = 90 + Math.sin(bee.t * 1.7) * 40; ty = 150 + Math.sin(bee.t * 3.1) * 8; }
			else if (bee.t < 9) { tx = d[0] + sip.dx + Math.sin(bee.t * 5) * 3; ty = d[1] + sip.dy - 8 + Math.sin(bee.t * 7.3) * 2; }
			else if (bee.t < 11) { tx = d[0] + sip.dx + 1; ty = d[1] - 4 + sip.dy; }
			else { f = bee.t - 11; tx = d[0] + f * 60; ty = d[1] - 10 - f * 36; if (bee.x > R.x1 + 6 || bee.y < top - 6) { bee.on = false; return; } }
			f = Math.min(1, dt * (bee.t < 9 ? 3 : 8)); bee.x += (tx - bee.x) * f; bee.y += (ty - bee.y) * f;
			R.spr(S.bee[bee.t >= 9 && bee.t < 11 ? 0 : Math.floor(t * 20) & 1], Math.round(bee.x) - 2, Math.round(bee.y) - 2, oFloat);
		}
		// a plane very high up, drawing its trail across the sky; the trail spreads and fades after it
		function contrail(dt) {
			var x, x1, age, y, k;
			if (!plane.on) { if (R.life > 0 && planeDue(dt)) { plane.on = true; plane.x0 = -10; plane.x = -10; plane.y = top + 12 + r() * 18; plane.fade = 0; } return; }
			if (plane.x < 500) { plane.x += 13 * dt; } else { plane.fade += dt; }
			x1 = Math.min(Math.round(plane.x) - 3, R.x1 - 1);
			// gone once even the youngest part of it in the picture has faded
			if ((plane.x - x1) / 13 + plane.fade > 42) { plane.on = false; return; }
			for (x = Math.max(R.x0, Math.round(plane.x0)); x <= x1; x++) {
				age = (plane.x - x) / 13 + plane.fade; if (age > 40) { continue; }
				y = Math.round(plane.y + (x - plane.x0) * 0.04);
				k = age < 6 ? 16 : 16 - (age - 6) * 0.45;
				if (((x * 7 + y * 3) & 15) < k) { R.px(x, y, age < 10 ? cTrail : cTrail2, Z_SKY + 1); }
				if (age > 8 && ((x * 5 + y) & 15) < k - 6) { R.px(x, y - 1, cTrail2, Z_SKY + 1); }
			}
			if (plane.x < 500) { R.px(plane.x, plane.y + (plane.x - plane.x0) * 0.04, cPlane, Z_SKY + 1); R.px(plane.x - 1, plane.y + (plane.x - plane.x0) * 0.04, cPlane, Z_SKY + 1); }
		}
		return function (dt, t) {
			var j, f, a, s, w;
			wind.step(dt);
			contrail(dt);
			for (j = 0; j < S.clouds.length; j++) { f = S.clouds[j]; f.x += f.v * dt; if (f.x > 520) { f.x -= 580; } if (f.x + f.s.w >= R.x0 && f.x <= R.x1) { R.spr(f.s, f.x, f.y, oSky); } }
			// the towels on the line
			for (j = 0; j < sway.length; j++) { s = sway[j][0]; if (s.x + s.w < R.x0 || s.x > R.x1) { continue; } w = wind.at(S.towels[j].x); a = clamp(Math.round(w * 2.4 + Math.sin(t * 1.1 + j) * 0.6), -2, 2) + 2; s = sway[j][a]; R.spr(s, s.x, s.y, oLine); }
			// the bobber of the gnome's line
			a = Math.sin(t * 1.7) > 0.6 ? 1 : 0;
			R.px(S.bobber[0], S.bobber[1] + a, cBob, Z_WATER); R.px(S.bobber[0], S.bobber[1] - 1 + a, cBobW, Z_WATER);
			float(dt, t);
			// the swing, turning a little on its rope
			a = Math.round(Math.sin(t * 0.8) * 3 + wind.at(112) * 3);
			R.line(112, 55, 112 + a, 180, cRope, Z_SPR - 1); R.spr(S.tyre, 112 + a - 13 + S.tyre.x, 178 + S.tyre.y, oSwing);
			spray(dt, t);
			puppy(dt, t);
			buzz(dt, t);
			smoke.draw(dt);
			for (j = 0; j < S.leaves.length; j++) { f = S.leaves[j]; if (f.x + f.w + 2 < R.x0 || f.x - 2 > R.x1) { continue; } R.spr(f, f.x + Math.round(wind.at(f.x) * 1.3), f.y); }
		};
	}

	PX.scene({
		id: "flamingo", name: "Lane Three", bg: 0x5a9a3a, focus: [0.5, 0.66], tall: 0.5,
		palette: { keys: [0xffffff, 0xf27aa2, 0xc03c6a, 0xffbcd2, 0x168e9c, 0x18161e, 0xe4927a, 0xffc8aa, 0xa8584a, 0xe8403a, 0x2aa4c6, 0xb8dcf0, 0x1a1414, 0xfff0a0, 0xe0a058, 0xffd8a0, 0xc07fa6, 0x9a4a7e], size: 72 },
		paint: [sky, house, fence, bed, lawn, shadows, washing, bbq, gnome, pool, sprinkler, tree, canopy, floats(0, 3), floats(3, 6), floats(6, NA), things],
		start: start
	});
})();
