/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Fire Lookout. Sunset seen from inside the cab of a fire lookout tower. Timber window frames all round;
   through the glass, ridge behind ridge of pines fades from deep red-brown to orange to a pale gold sky, and a river
   winds down a valley toward a far lake under the low sun. In the middle of the cab stands the map table: a topographic
   map under the brass sighting ring, held down by a blue enamel mug, a logbook and a pair of binoculars, one corner free.
   Every 20 to 35 s a gust crosses the valley: a wave runs through the pines, the wind vane on the railing swings round,
   the map's corner lifts and flaps, the lantern swings, the pencil rolls out of its crease; then calm. Keep this Chrome
   80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, mul = PX.mul, scale = PX.scale, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp;

	// ---------------------------------------------------------------- the layout
	// We stand at the map table looking at the back wall's three big panes. Lines going away from us meet at (VX, VY)
	// (we look down at the table); the far horizon through the glass is at HZ. GT: the top of the glass, SILL: the sill.
	var VX = 240, VY = 30, HZ = 98, GT = 30, SILL = 146, FLOORY = 200;
	// the back wall's corner posts and mullions, as [left, right) columns
	var POSTL = [44, 52], POSTR = [428, 436], MUL = [[172, 178], [302, 308]];
	// The table top: X across (-TW..TW), Z from its back edge toward us (0..TD). A point h above the table top, d from the
	// eye, is drawn at x = VX + F X / d, y = VY + (FH - F h) / d. The floor is FLOORH below the top.
	var F = 253, FH = 293.5, DB = 2.26, DW = 2.38, TW = 0.8, TD = 0.9, FLOORH = -0.437;
	// the low sun, and the shadows it throws on the table: sideways drift and length per unit of height
	var SUNX = 262, SUNY = 85, SDX = -0.087, SLEN = 2.5;
	// the map: centre, size, turn; the free corner's legs along its front and right edges when the gust has all of it up
	var MX = 0.0, MZ = 0.43, MW = 1.34, MH = 0.68, MA = -0.035, CW = 0.34, CH = 0.24;
	// the brass sighting ring (centred on the map); the smoke circled on the map, which its sights are set on
	var RR0 = 0.265, RR1 = 0.3, CIRC = [0.24, 0.3];
	// the lantern hangs from the tie beam at (LX, LPY) on a chain LLEN long; the wind vane turns on its pole at (VNX, VNY)
	var LX = 150, LPY = -46, LLEN = 82, VNX = 363, VNY = 97;
	// depths (nearer is larger)
	var Z_SKY = 1, Z_SUN = 2, Z_R1 = 10, Z_R2 = 14, Z_R3 = 18, Z_R4 = 22, Z_EAGLE = 24, Z_NEAR = 28, Z_RAIL = 36;
	var Z_WALL = 60, Z_DESK = 70, Z_FLOOR = 80, Z_TABLE = 100, Z_ONMAP = 104, Z_STOVE = 110, Z_COT = 130;
	// The ridges, far to near: a valley runs down from the lake under the sun toward the lower left. pts: the crest as
	// [x, y, ...]; fall: rows from the crest to the lit haze at its foot; tree: pine heights [min, max]; sp: their spacing.
	var RIDGES = [
		{ z: Z_R1, col: 0xdca486, haze: 0xf4cc9c, rim: 0xfde6b8, fall: 9, tree: [2, 3], sp: 2.4, gap: 0.05, rough: 1.2, seed: 11,
			pts: [0, 89, 40, 86, 90, 90, 140, 93, 190, 96, 230, 97.5, 300, 97.5, 340, 93, 380, 86, 420, 81, 450, 80, 480, 84] },
		{ z: Z_R2, col: 0xc47a66, haze: 0xe8ae88, rim: 0xf8d29c, fall: 12, tree: [2, 4], sp: 2.8, gap: 0.06, rough: 1.5, seed: 23,
			pts: [0, 94, 40, 92, 80, 95, 130, 101, 175, 106, 210, 109, 240, 110.5, 270, 108, 300, 104, 340, 101, 390, 98, 440, 96, 480, 99] },
		{ z: Z_R3, col: 0x9c4e4e, haze: 0xd88c6c, rim: 0xf6b07a, fall: 14, tree: [3, 6], sp: 3.3, gap: 0.07, rough: 2, seed: 31,
			pts: [0, 100, 50, 98, 100, 104, 150, 111, 190, 117, 215, 119.5, 240, 118, 280, 113, 330, 108, 380, 109, 430, 104, 480, 102] },
		{ z: Z_R4, col: 0x6a2a36, haze: 0xb0605a, rim: 0xec9462, fall: 16, tree: [4, 9], sp: 4.2, gap: 0.08, rough: 2.4, seed: 47,
			pts: [0, 104, 40, 103, 80, 108, 120, 116, 160, 124, 185, 128.5, 210, 127, 250, 121, 300, 117, 350, 118, 400, 114, 440, 110, 480, 112] },
		{ z: Z_NEAR, col: 0x34162a, haze: 0x4a1e2e, rim: 0xd06a40, fall: 30, tree: null, rough: 1.6, seed: 59,
			pts: [0, 120, 60, 123, 110, 130, 150, 137, 172, 140.5, 195, 139, 240, 133, 300, 129, 360, 128, 420, 124, 480, 122] }
	];
	// where the river shows in each valley: [ridge it lies on, x, length]
	var RIVER = [[1, 238, 7], [2, 213, 11], [3, 187, 15], [4, 168, 18]];
	// the near pines on the slope below the tower: [x, height]
	var PINES = [[60, 17], [80, 23], [101, 15], [124, 21], [146, 18], [196, 14], [214, 19], [318, 22], [340, 16], [372, 24], [398, 18], [418, 21]];

	// ---------------------------------------------------------------- small helpers (pure)
	function sx(X, d) { return VX + F * X / d; }
	function sy(h, d) { return VY + (FH - F * h) / d; }
	function ease(u) { return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u); }
	var MCA = Math.cos(MA), MSA = Math.sin(MA);
	function mapX(mu, mv) { return MX + (mu - 0.5) * MW * MCA - (mv - 0.5) * MH * MSA; }
	function mapZ(mu, mv) { return MZ + (mu - 0.5) * MW * MSA + (mv - 0.5) * MH * MCA; }
	function mapU(X, Z) { return ((X - MX) * MCA + (Z - MZ) * MSA) / MW + 0.5; }
	function mapV(X, Z) { return (-(X - MX) * MSA + (Z - MZ) * MCA) / MH + 0.5; }
	function inPoly(p, x, y) {
		var i, j, n = p.length >> 1, c = false;
		for (i = 0, j = n - 1; i < n; j = i++) {
			if ((p[2 * i + 1] > y) !== (p[2 * j + 1] > y) && x < (p[2 * j] - p[2 * i]) * (y - p[2 * i + 1]) / (p[2 * j + 1] - p[2 * i + 1]) + p[2 * i]) { c = !c; }
		}
		return c;
	}
	// the free corner of the map: 0 on the line it leaves the table along, 1 at the corner (less than 0 is not in it);
	// k: how much of the whole corner is up (0..1)
	function cornerT(mu, mv, k) { return 1 - ((1 - mu) * MW / (CW * k) + (1 - mv) * MH / (CH * k)); }
	// the side walls' lines meet the back wall's corners and go toward (VX, VY)
	function sideL(y0, x) { return y0 + (y0 - VY) * (POSTL[0] - x) / (VX - POSTL[0]); }
	function sideR(y0, x) { return y0 + (y0 - VY) * (x - POSTR[1]) / (POSTR[1] - VX); }
	// a sunlit and a shaded version of a surface colour (the sun is low and warm, the shade cool)
	function sunlit(c, k) { return scale(mul(c, 0xffe2b8), k || 1.24); }
	function shaded(c) { return mul(c, 0x9888b0); }
	function woodLit(c) { return scale(mul(c, 0xffcc98), 1.62); }
	function woodShade(c) { return mul(c, 0x8c7ca8); }
	// The gust, t seconds after it began. At the tower it rises from 2 s, holds, and dies away by 8 s; out in the valley
	// it arrives at x a little earlier or later (it crosses from left to right), and its front bends the crowns as it goes.
	function gustG(tau) {
		if (tau < 2 || tau > 8) { return 0; }
		if (tau < 2.8) { return ease((tau - 2) / 0.8); }
		if (tau < 5) { return 1; }
		return 1 - ease((tau - 5) / 3);
	}
	function arrive(x) { return 0.3 + (x + 40) / 160; }
	function front(tau, x) { var u = (tau - arrive(x)) / 0.75; return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u); }
	// how far the pencil has rolled out of its crease (px)
	function pencilOff(tau) {
		if (tau < 2.3 || tau > 8.6) { return 0; }
		if (tau < 3.6) { return 5 * ease((tau - 2.3) / 1.3); }
		if (tau < 5.4) { return 5; }
		if (tau < 7.4) { return 5 * (1 - ease((tau - 5.4) / 2)); }
		return -1.2 * Math.sin(Math.PI * (tau - 7.4) / 1.2);
	}

	// ---------------------------------------------------------------- outside: the sky, the sun's glow, high cloud
	function streak(P, x0, x1, y, h, seed) {
		// a thin streak of cloud: a dim body and an underside lit by the sun below it
		var r = PX.rng(seed), len = x1 - x0, k, s, e, t = clamp((y - 34) / 44, 0, 1);
		var body = mix(0x8e4060, 0xdc7c6a, t), under = mix(0xf09068, 0xffdca0, t);
		for (k = 0; k < h; k++) {
			s = x0 + r() * len * 0.25 + (h - 1 - k) * 3; e = x1 - r() * len * 0.25 - (h - 1 - k) * 4;
			P.rect(s, y + k, e - s, 1, body);
		}
		s = x0 + len * 0.15 + r() * len * 0.15; e = x1 - len * 0.1 - r() * len * 0.15;
		P.rect(s, y + h, e - s, 1, under);
		P.rect(s + (e - s) * 0.3, y + h + 1, (e - s) * 0.35, 1, mix(under, 0xf8c890, 0.5));
	}
	function sky(P, S) {
		var k, st;
		P.z = Z_SKY;
		A.sky(P, [[0, 0x5c2648], [0.27, 0xa0445e], [0.42, 0xcc6058], [0.6, 0xea8e56], [0.78, 0xf4b46a], [0.9, 0xf8d28c], [1, 0xfae2ae]], HZ + 2, 0x3a1838);
		P.rect(0, HZ + 2, 480, SILL + 30 - HZ, 0xfae2ae);
		// the sun's glow (the sun itself is a sprite: it sinks)
		P.glow(SUNX, SUNY + 8, 190, 52, 0xffd890, 0.42, 1.5, true);
		P.glow(SUNX, SUNY + 4, 56, 22, 0xfff0c4, 0.6, 1.3, true);
		st = [[30, 150, 41, 2, 3], [190, 330, 34, 2, 4], [300, 470, 49, 3, 5], [40, 190, 58, 2, 6], [340, 450, 66, 1, 7], [120, 230, 71, 1, 8], [380, 470, 79, 1, 9]];
		for (k = 0; k < st.length; k++) { streak(P, st[k][0], st[k][1], st[k][2], st[k][3], st[k][4]); }
	}

	// ---------------------------------------------------------------- outside: the ridges, the lake, the river
	function ridgeTops(o) {
		var t = new Float32Array(480), p = o.pts, x, k = 0, u, a, b;
		for (x = 0; x < 480; x++) {
			while (k + 3 < p.length && p[k + 2] < x) { k += 2; }
			a = p[k + 1]; b = p[k + 3]; u = clamp((x - p[k]) / (p[k + 2] - p[k]), 0, 1);
			t[x] = a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * u)) + (fbm(x / 7, 0.5, 2, o.seed) - 0.5) * 2 * o.rough;
		}
		return t;
	}
	// One ridge against the low sun: one flat tone, with a lighter band of haze at its foot where the valley opens below
	// it; its crest a line of pines in stands with gaps between, each pine a crisp point; the few pines nearest the sun
	// have a rim of light on the side toward it.
	function ridge(P, S, k) {
		var o = RIDGES[k], tops = S.tops[k], x, ya = 999, r = PX.rng(o.seed + 100), h, j, hw, base, xi, near, rc, n, m, band = mix(o.col, o.haze, 0.45), foot = mix(o.col, o.haze, 0.82);
		for (x = 0; x < 480; x++) { ya = Math.min(ya, Math.floor(tops[x])); }
		P.z = o.z;
		P.rect(0, ya, 480, SILL + 26 - ya, function (px2, py2) {
			var d = py2 + 0.5 - tops[px2];
			if (d < 0) { return -1; }
			if (d < o.fall) { return o.col; }
			if (d < o.fall + 1) { return (px2 + py2) & 1 ? o.col : band; }
			if (d < o.fall + 5) { return band; }
			if (d < o.fall + 6) { return (px2 + py2) & 1 ? band : foot; }
			return foot;
		});
		if (!o.tree) { return; }
		for (x = -4 - r() * 6; x < 484;) {
			// a stand of n pines, close together, then a gap
			n = 2 + ((r() * 7) | 0);
			for (m = 0; m < n && x < 484; m++) {
				xi = Math.round(x);
				h = Math.round(o.tree[0] + r() * (o.tree[1] - o.tree[0]));
				base = Math.round(tops[clamp(xi, 0, 479)]) + 1;
				near = k === 3 && h >= 6 ? clamp(1 - Math.abs(xi - SUNX) / 60, 0, 1) : 0;
				rc = mix(o.col, o.rim, 0.3 + near * 0.4);
				for (j = 0; j < h; j++) {
					hw = Math.floor((j + 1) * 0.36);
					P.rect(xi - hw, base - h + j, hw * 2 + 1, 1, o.col);
					if (near > 0 && j > 0 && j < h - 1) { P.px(xi + (xi < SUNX ? hw : -hw), base - h + j, rc); }
				}
				if (near > 0.3) { P.px(xi, base - h, rc); }
				x += o.sp * (0.75 + r() * 0.5);
			}
			x += o.sp * (1.2 + r() * 3.5);
		}
	}
	// a bright sliver of river in a valley, on ridge k just above the crest of the ridge in front of it
	function river(P, S, q) {
		var k = q[0], x0 = q[1], len = q[2], y = S.tops[k + 1] ? Math.round(S.tops[k + 1][x0]) - 1 : Math.round(S.tops[k][x0]) + 4, x, w;
		P.z = RIDGES[k].z;
		for (x = -len; x <= len; x++) {
			w = Math.abs(x) / len;
			P.px(x0 + x, y - 1 + (x < -len * 0.4 ? 1 : 0), w > 0.85 ? mix(0xfcd8a0, RIDGES[k].haze, 0.5) : hash(x, k, 9) < 0.25 ? 0xfff6dc : 0xfde0a4);
			if (w < 0.7) { P.px(x0 + x + 2, y + (x < -len * 0.4 ? 1 : 0), 0xf8cc90); }
		}
	}
	// the far lake under the sun (the ridge in front of it trims its ends): the far shore's reflection along its top, the
	// sky in it, and the sun's road of broken bright dashes straight down from the sun
	var ROAD = [[0, 5], [1, 3], [-1, 4], [1, 2], [0, 3], [-1, 2], [1, 2], [0, 1], [-1, 1], [0, 1]];
	function lake(P, S) {
		var y, x, c, g = [], q;
		P.z = Z_R1 + 1;
		for (y = 99; y < 110; y++) {
			for (x = 176; x < 346; x++) {
				if (y === 99) { c = mix(RIDGES[0].col, 0xf8d6a0, 0.35); }
				else { c = mix(0xfde6b0, 0xf2b276, clamp((y - 100) / 9, 0, 1)); }
				P.px(x, y, c);
			}
		}
		for (y = 100; y < 110; y++) {
			q = ROAD[y - 100];
			for (x = -q[1]; x <= q[1]; x++) { P.px(SUNX + q[0] + x, y, Math.abs(x) === q[1] && q[1] > 1 ? 0xfff2c8 : 0xfffbe6); }
			g.push([SUNX + q[0] - q[1] - 1, y], [SUNX + q[0] + q[1] + 1, y]);
		}
		S.glints = g;
	}
	function ridgesFar(P, S) {
		var k;
		S.tops = [];
		for (k = 0; k < RIDGES.length; k++) { S.tops[k] = ridgeTops(RIDGES[k]); }
		ridge(P, S, 0);
		lake(P, S);
		ridge(P, S, 1);
		river(P, S, RIVER[0]);
		ridge(P, S, 2);
		river(P, S, RIVER[1]);
	}
	function ridgesNear(P, S) {
		var x;
		P.z = Z_R4;
		ridge(P, S, 3);
		river(P, S, RIVER[2]);
		// the near slope: its pines are sprites (they bend in the wind), only the ground is painted
		ridge(P, S, 4);
		river(P, S, RIVER[3]);
		// the crests the gust's front runs along, and where the campfire's smoke rises on the third ridge
		S.r3 = new Int16Array(480); S.r4 = new Int16Array(480);
		for (x = 0; x < 480; x++) { S.r3[x] = Math.round(S.tops[2][x]); S.r4[x] = Math.round(S.tops[3][x]); }
		S.smoke = [120, Math.round(S.tops[2][120]) - 1];
		P.px(120, S.smoke[1] + 1, 0xffc070);
	}

	// ---------------------------------------------------------------- outside: the catwalk railing, the wind vane's pole
	function outside(P, S) {
		var x, k;
		P.z = Z_RAIL;
		// the railing's top rail across the back panes and down the side windows
		P.rect(POSTL[1], 131, POSTR[0] - POSTL[1], 1, 0xe8945c);
		P.rect(POSTL[1], 132, POSTR[0] - POSTL[1], 3, 0x3a1c24);
		P.rect(POSTL[1], 135, POSTR[0] - POSTL[1], 1, 0x24121a);
		for (x = 0; x < POSTL[0]; x++) { k = sideL(131, x); P.px(x, k, 0xe8945c); P.rect(x, k + 1, 1, 3, 0x3a1c24); }
		for (x = POSTR[1]; x < 480; x++) { k = sideR(131, x); P.px(x, k, 0xe8945c); P.rect(x, k + 1, 1, 3, 0x3a1c24); }
		// the railing's posts
		for (k = 0; k < 6; k++) {
			x = 86 + k * 66;
			P.rect(x, 135, 3, 16, 0x2e161e); P.px(x, 135, 0x7a3a34);
		}
		// the wind vane's pole, rising from the rail by the right pane, with its letters
		P.rect(VNX - 1, VNY + 3, 2, 131 - VNY - 3, 0x2a141c); P.rect(VNX - 1, VNY + 3, 1, 131 - VNY - 3, 0x9a4a3a);
		P.rect(VNX - 6, VNY + 8, 12, 1, 0x2a141c); P.px(VNX - 6, VNY + 8, 0xc8643e); P.px(VNX + 5, VNY + 8, 0xc8643e);
	}

	// ---------------------------------------------------------------- the cab: ceiling, frames, walls
	function ceiling(P, S) {
		var y, x, k, top = P.top, xa, xb, feet;
		P.z = Z_WALL;
		// the ceiling boards: seams closer together toward the wall, warm bounce light near the glass
		P.rect(0, top, 480, 20 - top, function (px2, py2) {
			var t = clamp((20 - py2) / 120, 0, 1), c = mix(0x4a2a2c, 0x23141c, Math.pow(t, 0.6)), s = 20 - py2, b = Math.floor(Math.sqrt(s * 3.2));
			if (Math.floor(Math.sqrt((s + 1) * 3.2)) !== b) { return mix(c, 0x150a10, 0.6); }
			return hash(b, Math.floor((px2 + b * 37) / 60), 3) < 0.3 ? mix(c, 0x5a3634, 0.18) : c;
		});
		// rafters running up and out from above the posts and mullions
		feet = [POSTL[0] + 4, MUL[0][0] + 3, MUL[1][0] + 3, POSTR[0] + 4];
		for (k = 0; k < feet.length; k++) {
			for (y = 19; y >= top; y--) {
				x = feet[k] + (feet[k] - VX) * (19 - y) / 80;
				xa = Math.round(x - 3 - (19 - y) * 0.03); xb = Math.round(x + 3 + (19 - y) * 0.03);
				if (xb < 0 || xa > 479) { continue; }
				P.rect(xa, y, xb - xa, 1, 0x1e1016);
				P.px(x < VX ? xb - 1 : xa, y, 0x4e2c2c);
			}
		}
		// the header over the glass
		P.rect(0, 20, 480, 10, 0x2c171d);
		P.rect(0, 20, 480, 1, 0x1a0c12);
		P.rect(0, 28, 480, 2, 0x5a3230);
		for (x = 0; x < POSTL[0]; x++) { P.rect(x, Math.round(sideL(20, x)), 1, 20 - Math.round(sideL(20, x)), 0x2c171d); }
		for (x = POSTR[1]; x < 480; x++) { P.rect(x, Math.round(sideR(20, x)), 1, 20 - Math.round(sideR(20, x)), 0x2c171d); }
		if (top < LPY + 2) {
			// a tie beam across the cab: the lantern's hook; rolled maps kept on top of it
			P.rect(0, LPY - 12, 480, 12, 0x2a161c); P.rect(0, LPY - 12, 480, 1, 0x40242a); P.rect(0, LPY - 1, 480, 1, 0x6a3c34);
			P.rect(0, LPY, 480, 2, 0x12080c);
			P.rect(LX - 1, LPY - 2, 3, 3, 0x6a5a48); P.px(LX, LPY - 2, 0xb09070);
			for (k = 0; k < 4; k++) {
				xa = [236, 262, 300, 318][k]; xb = [58, 44, 34, 52][k]; y = LPY - 12 - 4 - (k === 2 ? 4 : 0);
				P.rect(xa, y, xb, 4, k % 2 ? 0xb8a482 : 0xcab690); P.rect(xa, y, xb, 1, k % 2 ? 0x8a7458 : 0xe0cca4); P.rect(xa, y + 3, xb, 1, 0x6a5a44);
				P.rect(xa, y, 1, 4, 0x8a7a60); P.rect(xa + xb - 1, y, 1, 4, 0xe8d8b4); P.px(xa + xb - 1, y + 1, 0x9a8a6a);
				P.rect(xa + 10 + k * 5, y, 1, 4, 0x8a2a24);
			}
		}
	}
	// a window frame member: dark wood in its own shade, its edges against the glass lit by the glare
	function member(P, x0, y0, w, h) {
		P.rect(x0, y0, w, h, 0x2e1820);
		P.rect(x0 + 1, y0, w - 2, h, 0x3a2026);
		P.rect(x0, y0, 1, h, 0xa8543a);
		P.rect(x0 + w - 1, y0, 1, h, 0xa8543a);
		P.rect(x0 + 1, y0, 1, h, 0x52282a);
	}
	function walls(P, S) {
		var x, y, k, f, s;
		P.z = Z_WALL;
		member(P, POSTL[0], 20, POSTL[1] - POSTL[0], FLOORY - 20);
		member(P, POSTR[0], 20, POSTR[1] - POSTR[0], FLOORY - 20);
		for (k = 0; k < MUL.length; k++) { member(P, MUL[k][0], GT, MUL[k][1] - MUL[k][0], SILL - GT); }
		// the side walls: glass from the header to a sill that drops toward us, then boards
		for (x = 0; x < POSTL[0]; x++) {
			s = Math.round(sideL(SILL, x)); f = Math.round(sideL(FLOORY, x));
			P.rect(x, s, 1, 2, 0xe09a62); P.rect(x, s + 2, 1, 3, 0x2a1418);
			P.rect(x, s + 5, 1, f - s - 5, function (px2) { return ((px2 * 7) >> 5) % 2 ? 0x3a2226 : 0x341e22; });
			y = Math.round(sideL(84, x)); P.rect(x, y, 1, 4, 0x3a2026); P.px(x, y, 0xb05c3e); P.px(x, y + 3, 0x24121a);
		}
		for (x = POSTR[1]; x < 480; x++) {
			s = Math.round(sideR(SILL, x)); f = Math.round(sideR(FLOORY, x));
			P.rect(x, s, 1, 2, 0xd08a58); P.rect(x, s + 2, 1, 3, 0x2a1418);
			P.rect(x, s + 5, 1, f - s - 5, function (px2) { return ((px2 * 7) >> 5) % 2 ? 0x3a2226 : 0x341e22; });
		}
		member(P, 15, GT, 4, Math.round(sideL(SILL, 17)) - GT);
		member(P, 462, GT, 4, Math.round(sideR(SILL, 463)) - GT);
		// the back wall's sill: its top lit by the low sun, its face in shade; the boards below
		P.rect(POSTL[1], SILL, POSTR[0] - POSTL[1], 2, 0xeaa468);
		P.rect(POSTL[1], SILL, POSTR[0] - POSTL[1], 1, 0xffd090);
		P.rect(POSTL[1], SILL + 2, POSTR[0] - POSTL[1], 4, 0x2c161c);
		P.rect(POSTL[1], SILL + 6, POSTR[0] - POSTL[1], FLOORY - SILL - 6, function (px2, py2) {
			var b = Math.floor((px2 - POSTL[1]) / 9), c = b % 2 ? 0x3c2428 : 0x36202a;
			if ((px2 - POSTL[1]) % 9 === 8) { return 0x1e0e14; }
			return mix(c, 0x6a3a30, clamp((py2 - SILL - 6) / 60, 0, 1) * 0.35);
		});
	}
	// the glass: a faint sheen of the room on it
	function glass(P, S) {
		var k, panes = [[POSTL[1], MUL[0][0]], [MUL[0][1], MUL[1][0]], [MUL[1][1], POSTR[0]]], a, b;
		P.z = Z_RAIL;
		for (k = 0; k < panes.length; k++) {
			a = panes[k][0]; b = panes[k][1];
			P.shade([a + 20, GT, a + 34, GT, a + 4, GT + 30, a - 10, GT + 30], 0xfff2dc, 0.07, "add");
			P.shade([b - 30, SILL - 46, b - 24, SILL - 46, b - 52, SILL, b - 58, SILL], 0xfff2dc, 0.06, "add");
		}
	}

	// ---------------------------------------------------------------- the floor, and what is under the table
	// 1 where the sun reaches the floor at (X, Z): follow the ray back up toward the sun to the back wall's glass
	function floorSun(X, Z) {
		var dh = (Z + 0.6) / SLEN, xw, zz, h, xx;
		if (dh <= 0 || FLOORH + dh < -0.15) { return 0; }
		xw = VX + F * (X - SDX * (Z + 0.6)) / 2.86;
		if (!((xw > POSTL[1] && xw < MUL[0][0]) || (xw > MUL[0][1] && xw < MUL[1][0]) || (xw > MUL[1][1] && xw < POSTR[0]))) { return 0; }
		for (zz = Math.min(Z, TD); zz >= -0.6; zz -= 0.02) {
			h = FLOORH + (Z - zz) / SLEN; xx = X - SDX * (Z - zz);
			// the table (its shelf of maps keeps the floor under it in shade), the desk under the left pane, the stove in the corner, the cot on the right
			if (zz >= 0 && zz <= TD && Math.abs(xx) <= TW) { return 0; }
			if (zz < -0.25 && xx < -0.92 && h < -0.24) { return 0; }
			if (zz < 0.15 && xx < -1.62) { return 0; }
			if (xx > 1.5 && h < -0.16) { return 0; }
		}
		return 1;
	}
	function floor(P, S) {
		var bot = P.bot, top = P.top, sc = S.sunC = new Int32Array(480 * (bot - top));
		P.z = Z_FLOOR;
		P.rect(0, FLOORY, 480, bot - FLOORY, function (px2, py2) {
			var d, X, Z, b, e, c;
			if (px2 < POSTL[0] && py2 < sideL(FLOORY, px2)) { return -1; }
			if (px2 >= POSTR[1] && py2 < sideR(FLOORY, px2)) { return -1; }
			d = 404 / (py2 + 0.5 - VY); X = (px2 + 0.5 - VX) * d / F; Z = DB - d;
			b = Math.floor(X / 0.14); e = Math.floor((Z + hash(b, 2, 4) * 1.3) / 1.3);
			c = hash(b, e, 5) < 0.5 ? 0x3e2226 : 0x442628;
			if (Math.floor((X + d / F) / 0.14) !== b) { c = 0x1c0e12; }
			if (Math.floor((Z + 0.012 + hash(b, 2, 4) * 1.3) / 1.3) !== e) { c = 0x24121a; }
			// a braided rug under the table
			e = Math.sqrt(X * X / 0.62 + (Z - 0.62) * (Z - 0.62) / 0.3);
			if (e < 1) { b = Math.floor(e * 9); c = [0x3c1e1e, 0x44281f, 0x371c22, 0x48241e][b % 4]; if (hash(Math.floor(Math.atan2(Z - 0.62, X) * 40), b, 7) < 0.3) { c = mix(c, 0x1a0e10, 0.35); } }
			c = mix(c, 0x120a10, clamp((py2 - 210) / 180, 0, 1) * 0.4);
			// the low sun reaches the floor in patches, between the shadows of the frames, the desk, the stove and the table
			b = floorSun((px2 + 0.25 - VX) * d / F, Z + 0.003); e = floorSun((px2 + 0.75 - VX) * d / F, Z - 0.003);
			if (!(b === e ? b : (px2 + py2) & 1 ? b : e)) { return c; }
			c = scale(mul(c, 0xffc890), 1.7);
			sc[(py2 - top) * 480 + px2] = c | 0x1000000;
			return c;
		});
		P.depth(0, FLOORY, 480, bot - FLOORY, function (x, y) { return clamp(Math.round(Z_FLOOR + (y - 250) * 0.9), Z_FLOOR, 220); });
		if (bot > 290) {
			// under the table, in its shade, their far edges caught by the glare: a water can, the boots, a folded
			// jacket, a crate of tins
			P.z = Z_FLOOR + 60;
			waterCan(P, 134, 309);
			boot(P, 205, 306, 1); boot(P, 192, 310, 0);
			jacket(P, 228, 328);
			tins(P, 282, 326);
		}
	}
	// a contact shadow on the floor under a thing standing on it
	function floorShadow(P, x, y, w) {
		P.rect(x + 1, y, w - 2, 1, 0x140a0c); P.rect(x + 3, y + 1, w - 4, 1, 0x1a0e10);
	}
	// a laced leather boot side on, toe to the left; far: the one behind, a step darker
	function boot(P, bx, by, far) {
		var k, lo = far ? 0x2a1812 : 0x34201a, mid = far ? 0x3a2418 : 0x4a2e20, hi = far ? 0x5a3a28 : 0x6e4a30, rim = far ? 0x8a5a3a : 0xb07a4a, sole = 0x120a08, lace = far ? 0x8a7458 : 0xb89c74, toe = [3, 6, 8, 9, 9, 9, 9];
		floorShadow(P, bx - 11, by + 30, 24);
		// the shaft: its front (where it laces) toward the toe, its back edge lit
		P.rect(bx, by, 9, 22, mid); P.rect(bx, by, 2, 22, lo); P.rect(bx + 8, by + 1, 1, 21, rim); P.rect(bx + 7, by + 2, 1, 19, hi);
		// the padded collar and the tongue standing up out of it
		P.rect(bx, by, 9, 2, hi); P.rect(bx + 1, by, 7, 1, rim); P.rect(bx - 1, by - 2, 3, 3, mid); P.px(bx, by - 2, hi);
		// the foot: a rounded toe, the toe cap's seam, the welt stitched, the sole with its lugs and the heel
		for (k = 0; k < toe.length; k++) { P.rect(bx - toe[k], by + 21 + k, toe[k] + 10, 1, k < 2 ? hi : mid); }
		P.rect(bx - 9, by + 25, 4, 2, lo); P.line(bx - 4, by + 21, bx - 3, by + 26, lo);
		P.rect(bx - 2, by + 21, 1, 1, rim); P.rect(bx - 5, by + 22, 2, 1, rim);
		for (k = bx - 9; k < bx + 9; k += 2) { P.px(k, by + 27, lace); }
		P.rect(bx - 9, by + 28, 19, 2, sole); P.rect(bx - 8, by + 30, 7, 1, sole); P.rect(bx + 3, by + 30, 6, 1, sole);
		P.px(bx + 9, by + 28, rim);
		// the laces crossing up the front, on hooks
		for (k = 0; k < 6; k++) {
			P.px(bx + 2, by + 3 + k * 3, 0x9a8a70);
			P.px(bx + (k & 1 ? 0 : 1), by + 4 + k * 3, lace); P.px(bx + (k & 1 ? 1 : 0), by + 5 + k * 3, lace);
		}
		// the bow, its ends hanging over the front
		if (!far) { P.px(bx - 1, by + 2, lace); P.px(bx - 2, by + 3, lace); P.px(bx - 2, by + 5, lace); P.px(bx - 3, by + 6, lace); P.px(bx - 1, by + 4, lace); }
	}
	// a jerrycan of water: steel painted a worn blue, the X pressed into its side, three handles on top, the spout capped
	function waterCan(P, x, y) {
		var lo = 0x1c2630, mid = 0x2a3a4a, hi = 0x3e5468, rim = 0x7090a4, k;
		floorShadow(P, x - 2, y + 26, 22);
		P.rect(x, y + 2, 18, 24, mid); P.rect(x, y + 2, 1, 24, lo); P.rect(x + 17, y + 3, 1, 23, rim); P.rect(x + 16, y + 3, 1, 23, hi);
		P.rect(x + 1, y + 2, 16, 1, rim); P.rect(x, y + 25, 18, 1, lo);
		// the pressed X and the rim round the panel
		P.rect(x + 2, y + 5, 14, 1, lo); P.rect(x + 2, y + 22, 14, 1, hi);
		P.line(x + 3, y + 7, x + 14, y + 20, hi); P.line(x + 14, y + 7, x + 3, y + 20, hi);
		P.line(x + 3, y + 8, x + 14, y + 21, lo); P.line(x + 14, y + 8, x + 3, y + 21, lo);
		// three handles, the spout's cap at the front corner
		P.rect(x + 6, y - 3, 11, 1, rim); P.rect(x + 6, y - 2, 11, 1, lo);
		for (k = 0; k < 3; k++) { P.rect(x + 6 + k * 5, y - 1, 1, 3, hi); }
		P.rect(x + 1, y - 1, 4, 3, lo); P.rect(x + 1, y - 1, 4, 1, hi); P.px(x + 4, y - 1, rim);
		// a few chips in the paint
		P.px(x + 5, y + 14, 0x5a5048); P.px(x + 12, y + 24, 0x5a5048); P.px(x + 1, y + 10, 0x5a5048);
	}
	// a waxed canvas jacket folded on the floor: a soft top with a crease and a pocket flap, the corduroy collar at one
	// end with the flannel lining showing, and in front three folds of different lengths, each rounded at its end
	function jacket(P, x, y) {
		var lo = 0x332a1a, mid = 0x5a4c2c, hi = 0x74643a, rim = 0x9a8650, k, j, f, a, b, top = [5, 3, 2, 1, 1, 0];
		var folds = [[0, 34], [2, 36], [1, 33]];
		floorShadow(P, x, y + 15, 37);
		// the top: rounded at the corners
		for (k = 0; k < top.length; k++) { P.rect(x + top[k], y + k, 34 - top[k] - Math.max(0, top[k] - 2), 1, k ? hi : rim); }
		P.line(x + 13, y + 1, x + 17, y + 5, mid); P.px(x + 14, y + 1, rim);
		// the folds, each a rounded roll: lit along its top, dark under it, its end catching the glare
		for (f = 0; f < 3; f++) {
			a = x + folds[f][0]; b = x + folds[f][1]; j = y + 6 + f * 3;
			P.rect(a + 1, j, b - a - 2, 1, hi); P.rect(a, j + 1, b - a, 1, mid); P.rect(a + 1, j + 2, b - a - 2, 1, lo);
			P.px(b - 1, j, rim); P.px(b - 1, j + 1, rim); P.px(a, j + 1, lo);
			if (f) { P.px(a + 6 + f * 7, j, mid); P.px(a + 7 + f * 7, j, mid); }
		}
		// the cuff of a sleeve tucked out of the middle fold, its snap
		P.rect(x + 35, y + 9, 3, 3, mid); P.px(x + 37, y + 9, rim); P.px(x + 36, y + 10, 0xc8a050); P.px(x + 37, y + 11, lo);
		// the collar at the left end, ribbed, the red and black check of the lining under its edge
		for (k = 0; k < 8; k++) { P.rect(x + 2 + k, y + (k < 2 ? 2 : 1), 1, k < 2 ? 4 : 5, k & 1 ? 0x3a2216 : 0x543420); }
		for (k = 0; k < 8; k++) { P.px(x + 2 + k, y + 6, (k >> 1) & 1 ? 0x1e1012 : 0x7a2826); }
		// the pocket flap and its brass snap
		P.rect(x + 20, y + 2, 9, 3, mid); P.rect(x + 20, y + 2, 9, 1, rim); P.px(x + 20, y + 4, lo); P.px(x + 28, y + 4, lo); P.px(x + 24, y + 3, 0xd8b060);
	}
	// a wooden crate of tins: two rows of tins standing above its rim, their labels showing in the gap between its slats
	function tins(P, x, y) {
		var k, tx, ty, lab = [0x7a2a22, 0x3a4a2a, 0xa89870, 0x7a2a22, 0x4a3a5a, 0x3a4a2a], row, w = 48;
		floorShadow(P, x - 2, y + 20, w + 4);
		for (row = 0; row < 2; row++) {
			for (k = 0; k < 6; k++) {
				tx = x + 2 + k * 8 - (row ? 0 : 3); ty = y - 9 + row * 3;
				if (!row && k === 0) { continue; }
				P.rect(tx, ty + 1, 7, 12, lab[(k + row * 3) % 6]); P.rect(tx, ty + 1, 1, 12, 0x2a1c1c); P.rect(tx + 6, ty + 1, 1, 12, 0x8a8070);
				P.rect(tx, ty + 1, 7, 1, 0x5a5650); P.rect(tx, ty + 6, 7, 1, 0x2a1c1c);
				P.ellipse(tx + 3, ty + 0.5, 3.5, 1.6, 0x7a766c); P.rect(tx + 1, ty, 5, 1, 0x9a968a); P.px(tx + 5, ty - 1, 0xd8d0c0); P.px(tx + 2, ty + 1, 0x4a4640);
			}
		}
		// the crate: two slats with a gap between (the tins' labels in it), corner posts, the top rim lit along its back
		P.rect(x, y, w, 8, 0x5a3a22); P.rect(x, y + 10, w, 8, 0x4a2e1c);
		P.rect(x, y + 1, w, 1, 0x7a5232); P.rect(x, y + 11, w, 1, 0x6a4628); P.rect(x, y + 7, w, 1, 0x2e1a10); P.rect(x, y + 17, w, 1, 0x24140e);
		for (k = 0; k < 6; k++) { P.rect(x + 3 + k * 8, y + 8, 5, 2, k & 1 ? 0x2a1c1c : mix(lab[k], 0x1a0e0a, 0.4)); }
		P.rect(x, y + 8, w, 1, 0x1a0e0a);
		P.rect(x, y, 3, 18, 0x3a2416); P.rect(x + w - 3, y, 3, 18, 0x3a2416); P.rect(x + w - 1, y, 1, 18, 0x8a5a36);
		P.rect(x, y, w, 1, 0xa0703e);
		P.rect(x + 14, y + 3, 12, 1, 0x2e1a10); P.rect(x + 14, y + 4, 12, 1, 0x6a4628);
		P.px(x + 1, y + 3, 0x1a0e0a); P.px(x + w - 2, y + 3, 0x1a0e0a); P.px(x + 1, y + 13, 0x1a0e0a); P.px(x + w - 2, y + 13, 0x1a0e0a);
	}

	// ---------------------------------------------------------------- the desk under the left pane, with the radio
	function desk(P, S) {
		var x, y, k, s, a;
		P.z = Z_DESK;
		P.rect(POSTL[1] + 2, 156, 100, 2, 0x8a5438); P.rect(POSTL[1] + 2, 156, 100, 1, 0xe0a068);
		P.rect(POSTL[1] + 2, 158, 100, 56, 0x341c22);
		P.rect(POSTL[1] + 2, 158, 100, 1, 0x1a0c10);
		for (k = 0; k < 3; k++) { P.rect(POSTL[1] + 6, 162 + k * 15, 40, 13, 0x3e2228); P.rect(POSTL[1] + 6, 162 + k * 15, 40, 1, 0x5a322e); P.rect(POSTL[1] + 24, 168 + k * 15, 4, 1, 0xb88a4a); }
		// the radio set, backlit by the window: its top and edges catch the glare, its face is in shade
		A.solid(P, [0x24201e, 0x3a3830, 0x8a7a5a], function (L) { L.rect(62, 134, 58, 22, 1); }, { w: 70, h: 30, x: 56, y: 130, light: 1, hi: 1, lo: 1 });
		P.rect(62, 134, 58, 1, 0xf0b070);
		P.rect(64, 138, 22, 15, 0x2a2622);
		for (y = 140; y < 152; y += 2) { for (x = 66; x < 84; x += 2) { P.px(x, y, 0x161412); } }
		P.rect(90, 138, 14, 6, 0x1e1a16); P.rect(91, 139, 12, 4, 0xc89a48); P.line(95, 142, 100, 139, 0x2a1a12);
		P.circle(94, 149, 2.2, 0x14120e); P.px(93, 148, 0x6a6458); P.circle(102, 149, 2.2, 0x14120e); P.px(101, 148, 0x6a6458);
		P.rect(107, 139, 10, 3, 0x1a1612); P.px(109, 140, 0x5a1810); P.px(113, 140, 0x4a3418);
		S.led = [109, 140]; S.rx = [113, 140];
		P.rect(109, 146, 7, 6, 0x24201c); for (k = 0; k < 3; k++) { P.px(110 + k * 2, 148, 0x8a8070); }
		// the antenna lead up to the window frame
		P.line(70, 134, 66, 120, 0x1a1210); P.line(66, 120, 58, 110, 0x1a1210);
		// the handset hanging on its hook on the radio's side, and its coiled cord looping below the desk's edge
		P.rect(121, 139, 2, 2, 0x7a6a50);
		A.solid(P, [0x0e0c0c, 0x221e1e, 0x6a6058], function (L) { L.rect(122, 137, 4, 5, 1); L.rect(123, 141, 2, 9, 1); L.rect(122, 149, 4, 5, 1); }, { w: 10, h: 20, x: 119, y: 135, light: 1, hi: 1, lo: 1 });
		P.px(125, 137, 0xe8a060); P.px(125, 149, 0xc88a50);
		a = [124, 154, 128, 163, 125, 172, 117, 170, 113, 162, 116, 156];
		for (s = 0; s < 1; s += 0.004) {
			x = curveAt(a, s, 0); y = curveAt(a, s, 1);
			k = Math.sin(s * 140);
			P.px(Math.round(x + k * 1.3), Math.round(y), k > 0.6 ? 0x5a4e46 : 0x141010);
		}
		// a coffee tin of pencils
		P.rect(132, 147, 7, 9, 0x8a3a2a); P.rect(132, 147, 7, 1, 0xd07a4a); P.rect(133, 149, 5, 2, 0xd8b070);
		P.line(134, 147, 132, 141, 0xe8b030); P.line(136, 147, 137, 142, 0x3a7a5a); P.px(132, 141, 0x2a2020);
	}
	// a point along a polyline [x, y, ...] at s (0..1 of its points), coordinate c (0 or 1)
	function curveAt(a, s, c) {
		var n = (a.length >> 1) - 1, f = s * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
		return a[i * 2 + c] + (a[i * 2 + 2 + c] - a[i * 2 + c]) * u;
	}

	// ---------------------------------------------------------------- the stove in the left corner, its kettle and pipe
	function stove(P, S) {
		var top = P.top, k;
		P.z = Z_STOVE;
		P.rect(24, top, 7, 140 - top, 0x1e1418); P.rect(24, top, 1, 140 - top, 0x7a3c30); P.rect(25, top, 1, 140 - top, 0x2e2024);
		P.rect(23, 60, 9, 2, 0x2a1c20); P.rect(23, 60, 9, 1, 0x5a3430);
		A.solid(P, [0x140c10, 0x241a1e, 0x6a3a30], function (L) {
			L.ellipse(30, 186, 19, 34, 1);
			L.rect(13, 140, 34, 5, 1);
			L.rect(15, 145, 30, 8, 1);
			L.rect(14, 214, 32, 8, 1);
		}, { w: 52, h: 110, x: 4, y: 136, light: -1, hi: 1, lo: 2 });
		P.rect(13, 140, 34, 1, 0xd88a54); P.rect(15, 145, 30, 1, 0x8a4a34);
		P.rect(16, 222, 3, 18, 0x140c10); P.rect(41, 222, 3, 18, 0x140c10); P.rect(16, 222, 1, 18, 0x4a2a28);
		// the fire door: its draught slots glow (they flicker while the scene runs)
		P.rect(20, 176, 20, 18, 0x1a1014); P.rect(20, 176, 20, 1, 0x3a2224);
		for (k = 0; k < 4; k++) { P.rect(23 + k * 4, 186, 2, 5, 0x2a1010); }
		P.rect(37, 183, 2, 4, 0x8a6a48);
		// the kettle on the plate: copper, its back edge lit
		A.solid(P, [0x4a1e14, 0x8a4022, 0xe8904a], function (L) {
			L.ellipse(30, 132, 10, 7, 1);
			L.rect(20, 132, 20, 7, 1);
		}, { w: 30, h: 20, x: 15, y: 122, light: -1, hi: 1, lo: 2, ly: 1 });
		P.rect(20, 138, 20, 1, 0x2a100c);
		P.line(40, 132, 46, 126, 0x6a2a18, 2); P.px(46, 125, 0xe8904a);
		P.curve([23, 128, 26, 118, 34, 118, 37, 128], 0x2a1410, 1);
		P.rect(28, 123, 4, 2, 0x2a1410); P.px(29, 123, 0xc87040);
		S.spout = [47, 124];
	}

	// ---------------------------------------------------------------- the table and the map
	// the shadows of the things that stand on the table, as polygons in (X, Z)
	function shadowOf(X, Z, r, h) {
		var out = [], k, a, dx = SDX * h * SLEN, dz = h * SLEN;
		for (k = 0; k <= 8; k++) { a = Math.PI + k / 8 * Math.PI; out.push(X + Math.cos(a) * r, Z + Math.sin(a) * r * 0.9); }
		for (k = 0; k <= 8; k++) { a = k / 8 * Math.PI; out.push(X + dx + Math.cos(a) * r, Z + dz + Math.sin(a) * r * 0.9); }
		return out;
	}
	function boxShadow(x0, z0, x1, z1, h) {
		var dx = SDX * h * SLEN, dz = h * SLEN;
		return [x0, z0, x1, z0, x1 + dx, z1 + dz, x0 + dx, z1 + dz];
	}
	function sightAt(k) {
		// k = 0: the front sight (the far end, toward the smoke), 1: the rear sight
		var ax = (CIRC[0] - 0.5) * MW, az = (CIRC[1] - 0.5) * MH, L = Math.sqrt(ax * ax + az * az), s = k ? -1 : 1, rr = (RR0 + RR1) / 2;
		return [MX + ax / L * rr * s, MZ + az / L * rr * s];
	}
	var MUG = [0.47, 0.17], BINO = [-0.5, 0.66], BOOK = [-0.55, 0.13];
	function shadows() {
		var f = sightAt(0), b = sightAt(1);
		return [
			shadowOf(MUG[0], MUG[1], 0.045, 0.1),
			boxShadow(BINO[0] - 0.09, BINO[1] - 0.06, BINO[0] + 0.09, BINO[1] + 0.06, 0.05),
			boxShadow(BOOK[0] - 0.07, BOOK[1] - 0.09, BOOK[0] + 0.07, BOOK[1] + 0.09, 0.02),
			boxShadow(f[0] - 0.02, f[1] - 0.004, f[0] + 0.02, f[1] + 0.004, 0.15),
			boxShadow(b[0] - 0.016, b[1] - 0.004, b[0] + 0.016, b[1] + 0.004, 0.11)
		];
	}
	function inRing(X, Z, r0, r1) { var dx = X - MX, dz = Z - MZ, d = Math.sqrt(dx * dx + dz * dz); return d >= r0 && d <= r1; }
	// 1 where the shadow of one of the window's posts lies across the table at (X, Z)
	function postShade(X, Z) {
		var k, s = SDX * (Z - (DB - DW));
		for (k = 0; k < MUL.length; k++) { if (X >= (MUL[k][0] - VX) * DW / F + s && X < (MUL[k][1] - VX) * DW / F + s) { return 1; } }
		return 0;
	}
	// 1 where the sun reaches the table top at (X, Z), 0 in shadow
	function sunAt(S, X, Z) {
		var k, sh = S.shadows;
		if (Z < 0.035 || postShade(X, Z)) { return 0; }
		for (k = 0; k < sh.length; k++) { if (inPoly(sh[k], X, Z)) { return 0; } }
		if (inRing(X - SDX * 0.05, Z - 0.05, RR0, RR1)) { return 0; }
		return 1;
	}
	// The map's terrain across the map: hills, the river's valley, the flat round the lake.
	var RIV = [-0.02, 0.8, 0.1, 0.74, 0.2, 0.71, 0.33, 0.76, 0.45, 0.7, 0.56, 0.62, 0.62, 0.5, 0.66, 0.4, 0.73, 0.32, 0.8, 0.25];
	var LAKE = [0.83, 0.2, 0.065, 0.09];
	function riverDist(mu, mv) {
		var k, ax, ay, bx, by, t, ex, ey, d = 9, dx, dy;
		for (k = 0; k + 3 < RIV.length; k += 2) {
			ax = RIV[k] * MW; ay = RIV[k + 1] * MH; bx = RIV[k + 2] * MW; by = RIV[k + 3] * MH; dx = bx - ax; dy = by - ay;
			t = clamp(((mu * MW - ax) * dx + (mv * MH - ay) * dy) / (dx * dx + dy * dy), 0, 1);
			ex = ax + dx * t - mu * MW; ey = ay + dy * t - mv * MH;
			d = Math.min(d, ex * ex + ey * ey);
		}
		return Math.sqrt(d);
	}
	function lakeIn(mu, mv) { var a = (mu - LAKE[0]) / LAKE[2], b = (mv - LAKE[1]) / LAKE[3]; return a * a + b * b + (noise(mu * 40, mv * 40, 3) - 0.5) * 0.5; }
	function terrain(mu, mv) {
		var v = fbm(mu * MW * 3 + 7, mv * MH * 3 + 2, 3, 23) * 1.25 - 0.12, d = riverDist(mu, mv), l = lakeIn(mu, mv);
		v = v - 0.42 * Math.exp(-d * d / 0.006);
		if (l < 2.2) { v = v * clamp((l - 1) / 1.2, 0, 1); }
		return v;
	}
	function distSeg(px2, py2, ax, ay, bx, by) {
		var dx = bx - ax, dy = by - ay, t = clamp(((px2 - ax) * dx + (py2 - ay) * dy) / (dx * dx + dy * dy), 0, 1), ex = ax + dx * t - px2, ey = ay + dy * t - py2;
		return Math.sqrt(ex * ex + ey * ey);
	}
	// the box of the table top on screen, and each of its pixels' contour level (made once, let go after the sprites)
	var TBX = 88, TBY = 158, TBW = 304, TBH = 90;
	function tableGrid(P, S) {
		var x, y, d, X, Z, mu, mv, lev = new Int8Array(TBW * TBH);
		P.z = Z_TABLE;
		for (y = 0; y < TBH; y++) {
			d = FH / (TBY + y + 0.5 - VY);
			for (x = 0; x < TBW; x++) {
				X = (TBX + x + 0.5 - VX) * d / F; Z = DB - d;
				mu = mapU(X, Z); mv = mapV(X, Z);
				lev[y * TBW + x] = mu < -0.02 || mu > 1.02 || mv < -0.02 || mv > 1.02 ? -1 : Math.floor(clamp(terrain(mu, mv), -0.2, 1.2) * 9);
			}
		}
		S.lev = lev;
		S.shadows = shadows();
	}
	// the map's own colour (before the light) at (mu, mv); lx, ly: its pixel when the map lies flat, for the contours
	var PAPER = 0xece0c2, WOODS = 0xccd2a2, CONT = 0xb88658, INDEX = 0x8c5638, WATER = 0x9ac0d6, BLUE = 0x2f6eb4, PENCIL = 0xd0302c;
	function mapCol(S, mu, mv, lx, ly) {
		var lev = S.lev, i, l, c = PAPER, n, d, a, b, e;
		lx = clamp(lx, TBX, TBX + TBW - 2); ly = clamp(ly, TBY, TBY + TBH - 2);
		i = (ly - TBY) * TBW + (lx - TBX); l = lev[i];
		// the white margin and its neat line
		if (mu < 0.025 || mu > 0.975 || mv < 0.04 || mv > 0.96) { return 0xf2eadc; }
		if (mu < 0.032 || mu > 0.968 || mv < 0.052 || mv > 0.948) { return 0x5a4a50; }
		n = fbm(mu * 6 + 3, mv * 3.3 + 8, 2, 31);
		if (n > 0.47) { c = WOODS; }
		// contours from the level grid: a line where the level changes to the right or below; every third one heavier
		if (l >= 0) {
			a = lev[i + 1]; b = lev[i + TBW];
			if ((a >= 0 && a !== l) || (b >= 0 && b !== l)) { c = Math.max(l, a, b) % 3 === 0 ? INDEX : CONT; }
		}
		if (Math.abs(((mu * 6 + 0.5) % 1) - 0.5) < 0.012 || Math.abs(((mv * 4 + 0.5) % 1) - 0.5) < 0.018) { c = mix(c, 0xd06a5a, 0.45); }
		e = lakeIn(mu, mv);
		if (e < 1) { c = e > 0.78 ? BLUE : WATER; }
		if (riverDist(mu, mv) < 0.0055 + mv * 0.003) { c = BLUE; }
		// a trail from the lookout down the ridge: black dashes
		d = Math.abs(mv - (0.5 + (mu - 0.5) * -0.9 + Math.sin(mu * 30) * 0.02));
		if (mu < 0.5 && mu > 0.08 && d < 0.012 && Math.floor(mu * 90) % 3 !== 0) { c = 0x3a3036; }
		// the bearing pencilled from the lookout to the smoke, and the smoke circled in red
		a = (mu - CIRC[0]) * MW; b = (mv - CIRC[1]) * MH; d = Math.sqrt(a * a + b * b);
		if (Math.abs(d - 0.04 - Math.sin(Math.atan2(b, a) * 3) * 0.003) < 0.0046) { c = PENCIL; }
		e = distSeg(mu * MW, mv * MH, 0.5 * MW, 0.5 * MH, CIRC[0] * MW, CIRC[1] * MH);
		if (e < 0.0028 && d > 0.044) { c = 0x5e5458; }
		if (Math.abs(mu - 0.5) * MW < 0.012 - (0.5 - mv) * MH * 0.6 && (0.5 - mv) * MH < 0.016 && mv < 0.505) { c = 0x2a2026; }
		if (hash(Math.floor(mu * 60), Math.floor(mv * 70), 41) < 0.035 && hash(Math.floor(mu * 220), Math.floor(mv * 70), 42) < 0.7) { c = mix(c, 0x3a3036, 0.75); }
		// the folds: the panels between creases lie at slightly different angles to the light
		n = Math.floor(mu * 3) + Math.floor(mv * 2);
		c = scale(c, n % 2 ? 0.95 : 1.02);
		if (Math.abs(mu * 3 - Math.round(mu * 3)) * MW / 3 < 0.004 || Math.abs(mv * 2 - Math.round(mv * 2)) * MH / 2 < 0.003) { c = scale(c, 0.86); }
		return c;
	}
	function woodCol(X, Z, x, y) {
		var d0 = FH / (y + 0.5 - VY), d1 = FH / (y + 1.5 - VY), b0 = Math.floor((DB - d0) / 0.15), b1 = Math.floor((DB - d1) / 0.15), g;
		if (b1 !== b0 && y < 245) { return 0x3a2020; }
		g = noise(X * 9 + b0 * 7, (DB - d0) * 90, 13);
		return g > 0.62 ? 0x84503a : g < 0.3 ? 0x6a3c2c : (hash(b0, 3, 7) < 0.5 ? 0x7a4632 : 0x764430);
	}
	// The colour of a pixel of the table top (the map, the wood, the light and the shadows), or -1 off it. corner: 0 for
	// the whole map, or how much of its free corner to leave out (0..1: the wood under it shows); dark: in a shadow
	// whatever the sun does.
	function topCol(S, x, y, corner, dark) {
		var d = FH / (y + 0.5 - VY), X = (x + 0.5 - VX) * d / F, Z = DB - d, mu, mv, c, l1, l2, onMap, tl;
		if (Z < 0 || Z > TD || Math.abs(X) > TW) { return -1; }
		if (FH / (y + 1.5 - VY) < DB - TD) { return 0xe8a060; }
		mu = mapU(X, Z); mv = mapV(X, Z);
		onMap = mu >= 0 && mu <= 1 && mv >= 0 && mv <= 1 && (!corner || cornerT(mu, mv, corner) < 0);
		c = onMap ? mapCol(S, mu, mv, x, y) : woodCol(X, Z, x, y);
		if (dark) { tl = 0; } else {
			l1 = sunAt(S, (x + 0.25 - VX) * d / F, Z + 0.002); l2 = sunAt(S, (x + 0.75 - VX) * d / F, Z - 0.002);
			tl = l1 === l2 ? l1 : ((x + y) & 1 ? l1 : l2);
		}
		S.tl = tl;
		if (onMap) { return tl ? sunlit(c) : shaded(c); }
		return tl ? woodLit(c) : woodShade(c);
	}
	function tableTop(P, S) {
		var sc = S.sunC, top = P.top;
		P.z = Z_TABLE;
		P.rect(TBX, TBY, TBW, TBH, function (x, y) {
			var c = topCol(S, x, y, 0, false);
			if (c >= 0 && S.tl) { sc[(y - top) * 480 + x] = c | 0x1000000; }
			return c;
		});
	}
	function tableFront(P, S) {
		var y, d, top, bot = P.bot, k, lx, xa, xb;
		P.z = Z_TABLE;
		d = DB - TD; top = Math.round(sy(0, d));
		xa = Math.round(sx(-TW, d)); xb = Math.round(sx(TW, d));
		P.rect(xa, top, xb - xa, 4, 0x3a2026);
		P.rect(xa + 6, top + 4, xb - xa - 12, 7, 0x2c181e);
		P.rect(xa + 6, top + 10, xb - xa - 12, 1, 0x1a0c12);
		for (k = -1; k <= 1; k += 2) {
			d = DB - TD + 0.06; lx = Math.round(sx(k * (TW - 0.06), d));
			A.solid(P, [0x1e1016, 0x2e1a20, 0x6a3a30], function (L) { L.rect(lx - 5, top + 4, 10, Math.round(sy(FLOORH, d)) - top - 4, 1); }, { w: 20, h: bot - top + 4, x: lx - 10, y: top, light: k > 0 ? -1 : 1, hi: 1, lo: 2 });
		}
		d = DB - TD + 0.06; y = Math.round(sy(FLOORH + 0.12, d)); xa = Math.round(sx(-TW + 0.06, d)) + 4; xb = Math.round(sx(TW - 0.06, d)) - 4;
		P.rect(xa, y, xb - xa, 5, 0x24141a);
		P.rect(xa, y, xb - xa, 1, 0x4a2a2a);
	}
	// the brass ring with its graduations and its two sights; their long shadows are already on the map
	function ring(P, S) {
		var th, r, h, X, Z, d, x, y, k, f, b, c, lit;
		P.z = Z_ONMAP;
		for (th = 0; th < 6.2832; th += 0.006) {
			r = Math.sin(th) > 0 ? RR1 : RR0;
			for (h = 0; h <= 0.02; h += 0.004) {
				X = MX + Math.cos(th) * r; Z = MZ + Math.sin(th) * r; d = DB - Z;
				P.px(Math.floor(sx(X, d)), Math.floor(sy(h, d)), Math.sin(th) > 0 ? 0x5a3418 : 0x6a4220);
			}
		}
		for (th = 0; th < 6.2832; th += 0.004) {
			for (r = RR0; r <= RR1; r += 0.003) {
				X = MX + Math.cos(th) * r; Z = MZ + Math.sin(th) * r; d = DB - Z;
				x = Math.floor(sx(X, d)); y = Math.floor(sy(0.02, d));
				lit = sunAt(S, X - SDX * 0.05, Z + 0.01) || Z < MZ;
				k = Math.round(th / 0.17453);
				c = lit ? 0xe2ac52 : 0x8a6234;
				if (Math.abs(th - k * 0.17453) < 0.016 && r > RR0 + (k % 3 ? 0.016 : 0.006)) { c = lit ? 0x8a5a2a : 0x4a3018; }
				if (r > RR1 - 0.006 && Math.sin(th) > 0) { c = lit ? 0xb88040 : 0x5a3a20; }
				if (r < RR0 + 0.005 && Math.sin(th) < 0) { c = 0xfce4a0; }
				if (Math.sin(th) < -0.6 && Math.cos(th) > -0.1 && Math.cos(th) < 0.55) { c = mix(c, 0xfff6d0, 0.7); }
				P.px(x, y, c);
			}
		}
		f = sightAt(0); b = sightAt(1);
		sight(P, f[0], f[1], 0.15, true);
		sight(P, b[0], b[1], 0.11, false);
	}
	function sight(P, X, Z, h, front) {
		var d = DB - Z, x = Math.round(sx(X, d)), y0 = Math.round(sy(0.02, d)), y1 = Math.round(sy(h, d));
		if (front) {
			P.rect(x - 2, y1, 1, y0 - y1, 0x3a2414); P.rect(x + 2, y1, 1, y0 - y1, 0x3a2414);
			P.rect(x - 2, y1, 5, 1, 0x3a2414); P.line(x, y1 + 1, x, y0 - 1, 0x8a6a4a);
			P.px(x - 2, y1, 0xffd890); P.px(x + 2, y1, 0xf0b060); P.rect(x + 2, y1 + 1, 1, 4, 0xd08a48);
			P.rect(x - 3, y0 - 1, 7, 2, 0x5a3a1e); P.rect(x - 3, y0 - 1, 7, 1, 0xe2ac52);
		} else {
			P.rect(x - 2, y1, 4, y0 - y1, 0x3a2414); P.rect(x - 2, y1, 4, 1, 0xffd890); P.rect(x + 1, y1 + 1, 1, y0 - y1 - 1, 0xc88a48);
			P.rect(x, y1 + 2, 1, 4, 0xfff0c0);
			P.rect(x - 3, y0 - 1, 6, 2, 0x5a3a1e); P.rect(x - 3, y0 - 1, 6, 1, 0xe2ac52);
		}
	}
	// the things on the map: the blue enamel mug (the one cool thing in the cab), the logbook, the binoculars
	function onMap(P, S) {
		var d, x, y, h, lx;
		P.z = Z_ONMAP;
		d = DB - MUG[1]; x = Math.round(sx(MUG[0], d)); y = Math.round(sy(0.1, d)); h = Math.round(sy(0, d) - sy(0.1, d));
		A.solid(P, [0x1c2c5a, 0x2c4c8e, 0x6c9ad0], function (L) { L.rect(x - 5, y, 11, h, 1); L.ellipse(x + 0.5, y + h, 5.5, 2.4, 1); }, { w: 24, h: 24, x: x - 8, y: y - 4, light: 1, hi: 1, lo: 2 });
		P.ellipse(x + 0.5, y, 5.5, 2.6, 0xe8e2d8); P.ellipse(x + 0.5, y + 0.3, 4.3, 1.7, 0x3a1e14); P.rect(x - 2, y - 1, 6, 1, 0xfff6e8);
		P.rect(x + 5, y + 2, 1, h - 3, 0x8ab4e4); P.px(x + 5, y + 1, 0xd8e8f8);
		P.curve([x + 6, y + 2, x + 9, y + 3, x + 9, y + 7, x + 6, y + 8], 0x1c2c5a, 1); P.px(x + 9, y + 4, 0x8ab4e4);
		P.rect(x - 4, y + h - 1, 9, 1, 0x101a3a);
		S.mug = [x + 1, y - 2];
		// the logbook: green cloth, its pages' edge lit
		d = DB - BOOK[1];
		lx = [sx(BOOK[0] - 0.07, d - 0.09), sx(BOOK[0] + 0.07, d - 0.09), sx(BOOK[0] + 0.07, d + 0.09), sx(BOOK[0] - 0.07, d + 0.09)];
		A.solid(P, [0x1e3428, 0x2e5040, 0x5a8a6a], function (L) { L.poly([lx[0], sy(0.02, d + 0.09), lx[1], sy(0.02, d + 0.09), lx[2], sy(0.02, d - 0.09), lx[3], sy(0.02, d - 0.09)], 1); }, { w: 40, h: 30, x: Math.round(lx[0]) - 6, y: Math.round(sy(0.02, d + 0.09)) - 6, light: 1, hi: 1, lo: 1 });
		y = Math.round(sy(0.02, d - 0.09)); P.rect(Math.round(lx[3]), y, Math.round(lx[2] - lx[3]), 2, 0x16241c); P.rect(Math.round(lx[3]) + 1, y, Math.round(lx[2] - lx[3]) - 1, 1, 0xf0dcb0);
		P.rect(Math.round((lx[0] + lx[1]) / 2) - 1, Math.round(sy(0.02, d + 0.09)) + 1, 1, y - Math.round(sy(0.02, d + 0.09)) - 1, 0xc83a2a);
		// the binoculars, lying across the corner: two barrels, the eyecups toward us, a strap
		d = DB - BINO[1]; x = Math.round(sx(BINO[0], d)); y = Math.round(sy(0, d));
		A.solid(P, [0x141012, 0x2a2426, 0x7a5a48], function (L) {
			L.poly([x - 13, y - 5, x - 1, y - 7, x, y - 3, x - 12, y - 1], 1);
			L.poly([x - 11, y + 1, x + 2, y - 2, x + 3, y + 2, x - 10, y + 5], 1);
			L.rect(x - 3, y - 4, 4, 5, 1);
		}, { w: 30, h: 20, x: x - 18, y: y - 10, light: 1, hi: 1, lo: 1 });
		P.rect(x - 16, y - 4, 3, 4, 0x0e0a0c); P.rect(x - 14, y + 1, 3, 4, 0x0e0a0c); P.px(x - 15, y - 3, 0x5a7ab0); P.px(x - 13, y + 2, 0x5a7ab0);
		P.px(x - 2, y - 5, 0xf0b070); P.px(x + 1, y - 1, 0xf0b070);
		P.curve([x + 3, y, x + 10, y + 4, x + 6, y + 9, x - 4, y + 8], 0x2a1a16, 1);
	}

	// ---------------------------------------------------------------- the cot along the right wall
	function cot(P, S) {
		var X0 = 1.52, X1 = 2.15, ZB = -0.56, ZF = 1.3, HT = FLOORH + 0.25, HR = FLOORH + 0.18, a, b, c2, k, bot = P.bot;
		P.z = Z_COT;
		function at(X, Z, h) { return [sx(X, DB - Z), sy(h, DB - Z)]; }
		// the legs: folding crosses under the side
		for (k = 0; k < 2; k++) {
			a = at(X0 + 0.02, -0.3 + k * 0.85, HR); b = at(X0 + 0.02, -0.3 + k * 0.85 + 0.32, FLOORH); c2 = at(X0 + 0.02, -0.3 + k * 0.85 + 0.32, HR);
			P.line(a[0], a[1], b[0], b[1], 0x1e1210, 2); P.line(c2[0], c2[1], at(X0 + 0.02, -0.3 + k * 0.85, FLOORH)[0], at(X0 + 0.02, -0.3 + k * 0.85, FLOORH)[1], 0x2e1e16, 2);
		}
		// its side, facing the table: the blanket hangs over the rail near us, the rail and the canvas show at the head
		P.rect(360, 140, 120, bot - 140, function (x, y) {
			var d = F * X0 / (x + 0.5 - VX), Z = DB - d, h = (FH - (y + 0.5 - VY) * d) / F, w;
			if (x + 0.5 - VX <= 0 || Z < ZB || Z > ZF || h > HT || h < HR - 0.1) { return -1; }
			if (Z > -0.38 && h > HR - 0.1 + Math.sin(Z * 26) * 0.014) {
				w = (Math.floor((HT - h) / 0.045) & 1) + (Math.floor(Z / 0.045) & 1);
				w = w === 2 ? 0x1e0e10 : w === 1 ? 0x4a1418 : 0x6e1a1c;
				return mix(w, 0x1a080c, clamp((HT - h) / 0.2, 0, 1) * 0.4);
			}
			if (h < HR) { return -1; }
			return h > HT - 0.03 ? 0x6a5a4a : 0x2a1c16;
		});
		// the top: a plaid wool blanket turned down at the head, cream sheet and pillow under the window
		P.rect(360, 140, 120, bot - 140, function (x, y) {
			var d = (FH - F * HT) / (y + 0.5 - VY), X = (x + 0.5 - VX) * d / F, Z = DB - d, c, p, q, lit;
			if (y + 0.5 - VY <= 0 || X < X0 || X > X1 || Z < ZB || Z > ZF) { return -1; }
			lit = Z > ZB + 0.1;
			if (Z > -0.33) {
				p = Math.floor((X - X0) / 0.045) & 1; q = Math.floor(Z / 0.045) & 1;
				c = p && q ? 0x2a1416 : p || q ? 0x6a1a1e : 0x9a2826;
				// the folds of the wool: soft ridges across it
				if (Math.sin(Z * 21 + X * 6) > 0.86) { c = mix(c, 0x14060a, 0.3); }
			} else if (Z > -0.4) {
				c = Math.floor((Z + 0.4) / 0.023) === 1 ? 0x2a1416 : 0xd8c8a8;
			} else { c = 0xb8a88c; }
			return lit ? sunlit(c, 1.06) : shaded(c);
		});
		// the pillow, puffed up against the wall under the window
		a = at(1.84, -0.44, HT + 0.06);
		A.solid(P, [0x7a5a5a, 0xc8b098, 0xf8e4c4], function (L) { L.ellipse(a[0], a[1], 16, 5, 1); L.ellipse(a[0] - 6, a[1] + 1, 9, 4.5, 1); }, { w: 44, h: 18, x: Math.round(a[0]) - 24, y: Math.round(a[1]) - 8, light: 1, hi: 1, lo: 2 });
		P.line(a[0] - 10, a[1] - 1, a[0] - 4, a[1] + 2, 0x9a8070);
		// the paperback, face down and open on the blanket
		a = at(1.72, 0.34, HT + 0.02);
		P.poly([a[0] - 10, a[1] + 2, a[0], a[1] - 3, a[0] + 10, a[1] + 1, a[0], a[1] + 5], 0x2a5a7a);
		P.line(a[0], a[1] - 3, a[0], a[1] + 5, 0x14283a); P.line(a[0] - 10, a[1] + 2, a[0], a[1] - 3, 0xf0dcb0); P.line(a[0], a[1] - 3, a[0] + 10, a[1] + 1, 0x8ab0c8);
		P.rect(a[0] - 8, a[1] + 3, 7, 1, 0xf6eedc); P.rect(a[0] + 2, a[1] + 3, 6, 1, 0xf6eedc);
	}

	// ---------------------------------------------------------------- the sprites
	// the near pines: backlit spires with a rim of light on the side toward the sun
	function pinePaint(P, x, base, h, seed) {
		var L = P.layer(x - 9, base - h - 2, 19, h + 4), r = PX.rng(seed), n = Math.max(3, Math.round(h / 4.5)), k, yA, yB, hw, side = x < SUNX ? 1 : -1, near = clamp(1 - Math.abs(x - SUNX) / 220, 0.25, 1);
		L.rect(x, base - 3, 1, 4, 0x1c0c14);
		for (k = 0; k < n; k++) {
			yA = base - h + (h - 3) * k / n - (k ? 2 : 0); yB = base - h + (h - 3) * (k + 1) / n + 1;
			hw = 1.2 + (h * 0.3) * (k + 1) / n * (0.85 + r() * 0.25);
			L.poly([x + 0.5 + (r() - 0.5), yA, x + 0.5 + hw, yB, x + 0.5 + hw * 0.4, yB - 0.6, x + 0.5, yB + 0.4, x + 0.5 - hw * 0.4, yB - 0.6, x + 0.5 - hw, yB], 0x2a1220);
		}
		L.edge(side, 0, mix(0x2a1220, 0xe07a48, near), 1);
		L.edge(0, -1, mix(0x2a1220, 0xc8643e, near * 0.8), 1);
		return L;
	}
	function vanePaint(Q, phi) {
		var c = Math.cos(phi), L = 9, cx = 11, cy = 6, tip = cx + L * c, tail = cx - L * c, sg = c >= 0 ? 1 : -1, k, fw, x, dark = 0x26121a, rim = 0xf0a066;
		// the arrowhead: widening back from its point
		fw = Math.max(1, Math.round(3 * Math.abs(c)));
		for (k = 0; k < fw; k++) { x = Math.round(tip - sg * k); Q.rect(x, cy - k, 1, 1 + 2 * k, dark); }
		// the tail fin: tall at the end, sloping down toward the hub
		fw = Math.max(1, Math.round(5 * Math.abs(c)));
		for (k = 0; k < fw; k++) { x = Math.round(tail + sg * k); Q.rect(x, cy - 4 + Math.floor(k * 3 / fw), 1, 5 - Math.floor(k * 3 / fw), dark); }
		// the glare along their top edges; the shaft and the hub stay dark
		Q.edge(0, -1, rim, 1);
		Q.line(Math.round(tail), cy, Math.round(tip), cy, dark);
		Q.rect(cx, cy, 1, 4, dark); Q.px(cx, cy - 1, 0x5a2a24);
	}
	function lanternPaint(Q, a) {
		var ca = Math.cos(a), sa = Math.sin(a), ox = 13, oy = 1, dark = 0x1e1014;
		function X(x, y) { return ox + (x - ox) * ca + (y - oy) * sa; }
		function Y(x, y) { return oy - (x - ox) * sa + (y - oy) * ca; }
		function poly(p, col) { var out = [], i; for (i = 0; i < p.length; i += 2) { out.push(X(p[i], p[i + 1]), Y(p[i], p[i + 1])); } Q.poly(out, col); }
		function ell(cx, cy, rx, ry, col) { var p = [], i, th; for (i = 0; i < 20; i++) { th = i / 20 * 6.2832; p.push(cx + Math.cos(th) * rx, cy + Math.sin(th) * ry); } poly(p, col); }
		function ln(x0, y0, x1, y1, col) { Q.line(X(x0, y0), Y(x0, y0), X(x1, y1), Y(x1, y1), col); }
		ln(13, 1, 7.5, 8, dark); ln(13, 1, 18.5, 8, dark);
		ell(13, 14, 4.8, 5, 0xd89a6a);
		ell(13, 14, 2.6, 4.2, 0xf2c290);
		poly([10, 10, 11, 10, 11, 17, 10, 17], 0xfff0d0);
		poly([12.4, 12.6, 13.6, 12.6, 13.6, 15.2, 12.4, 15.2], 0xffa838);
		ln(8, 9, 8, 19, dark); ln(18, 9, 18, 19, dark);
		poly([9, 5, 17, 5, 19, 9.5, 7, 9.5], 0x2a1a1c);
		poly([11, 3, 15, 3, 16, 5, 10, 5], 0x2a1a1c);
		ln(17, 5, 19, 9, 0xd88a5a);
		poly([7, 19, 19, 19, 19.5, 23, 6.5, 23], 0x7a1e1e);
		ln(18, 19, 19, 22, 0xe06a44); ln(8, 19, 18, 19, 0xb04030);
		poly([7.5, 23, 18.5, 23, 18.5, 24.2, 7.5, 24.2], 0x2a0c0e);
	}
	function pencilPaint(Q, p0, p1, phase) {
		var n = Math.ceil(Math.abs(p1[1] - p0[1])), k, u, x, y, cA, cB;
		for (k = 0; k <= n; k++) {
			u = k / n; x = p0[0] + (p1[0] - p0[0]) * u; y = Math.round(p0[1] + (p1[1] - p0[1]) * u);
			if (k < 2) { cA = k ? 0xe8c090 : 0x3a3030; cB = k ? 0xb89068 : -1; }
			else if (k > n - 2) { cA = 0xe88a8a; cB = 0xb05a60; }
			else if (k > n - 4) { cA = 0xe0d8b8; cB = 0x9a9078; }
			else {
				cA = phase === 0 ? 0xfcd860 : phase === 1 ? 0xe8a832 : 0xd89a2c;
				cB = phase === 0 ? 0xd8982c : phase === 1 ? 0xfcd860 : 0xb87a24;
				if (phase === 2 && k % 5 === 0) { cA = 0x8a5a20; }
			}
			Q.px(Math.round(x), y, cA);
			if (cB >= 0) { Q.px(Math.round(x) + 1, y, cB); }
		}
		// its shadow beyond the near end
		Q.px(Math.round(p1[0]), Math.round(p1[1]) + 1, 0x6a5040); Q.px(Math.round(p1[0]) + 1, Math.round(p1[1]) + 2, 0x6a5040);
	}
	function sprites(P, S) {
		var k, x, base, L, a, p0, p1, d;
		P.z = Z_NEAR;
		// the sun, and two thin clouds that drift across the sky
		S.sun = P.sprite(15, 15, function (Q) { Q.circle(7, 7, 6.4, 0xffe6b0); Q.circle(7, 7, 5.2, 0xfff6d8); Q.circle(6.5, 6.5, 3.2, 0xfffdf2); });
		S.clouds = [
			P.sprite(80, 6, function (Q) { cloudPaint(Q, 80, 3, 71, 0xb05a64, 0xf6a874); }),
			P.sprite(56, 5, function (Q) { cloudPaint(Q, 56, 2, 83, 0xc46a66, 0xfcc488); })
		];
		// the near pines
		S.pines = [];
		for (k = 0; k < PINES.length; k++) {
			x = PINES[k][0]; base = Math.round(S.tops[4][x]) + 3;
			L = pinePaint(P, x, base, PINES[k][1], 300 + k);
			S.pines.push(P.sprite(L));
		}
		// the wind vane's twelve headings
		S.vane = [];
		for (k = 0; k < 12; k++) { a = k / 12 * 6.2832; S.vane.push(P.sprite(23, 11, (function (ph) { return function (Q) { vanePaint(Q, ph); }; })(a))); }
		// the eagle: side on, and seen end on as it turns
		a = { k: 0x24101a, w: 0xf0e2c8, r: 0xb05a3c, y: 0xe0a040 };
		S.eagle = [
			P.sprite(["...kkk.......", "....kkkk.....", "kkkkkkkkkkwwy", "r.....kk.....", "......k......"], a),
			P.sprite(["k...........k", ".kk.......kk.", "...kkkwkkk...", ".....kk......"], a),
			P.sprite(["kk.........kk", "..kkk...kkk..", "....kkwkk....", "......k......"], a)
		];
		// the chipmunk: running, sitting up, nibbling, pressed flat while the gust blows
		a = { b: 0x3a1c16, o: 0xd8743a, l: 0xffb868, s: 0xe8c49a, k: 0x0a0606, t: 0x5a2e1e, w: 0xf0dcc0 };
		S.chip = {
			run: [P.sprite(["tt.............", ".t......oool...", "..t..ooobbbbol.", "...toobwbwbbbkb", "....bbbbbbbbss.", "....b.b....b.b."], a),
				P.sprite(["t..............", "tt.....ooool...", ".tt.ooobbbbbol.", "...tobwbwbbbbkb", "....bbbbbbbbss.", ".....bb...bb..."], a)],
			sit: P.sprite([".......ol.", "......obbl", "......bkbb", "t.....bbbs", "tt...obbss", ".t..obbbs.", ".tt.obwbs.", "..tobwbbb.", "...tbbbbb.", "....bbbbb.", "....b...b."], a),
			nib: P.sprite([".......ol.", "......obbl", "......bkbb", "t.....bbss", "tt...obbls", ".t..obbbs.", ".tt.obwbb.", "..tobwbbb.", "...tbbbbb.", "....bbbbb.", "....b...b."], a),
			flat: P.sprite(["...ooooooool.", "ttbbbwbwbbbkb", "..bbbbbbbbbs.", "..bb.....bb.."], a)
		};
		// the lantern swinging: five tilts
		S.lantern = [];
		for (k = 0; k < 5; k++) { S.lantern.push(P.sprite(26, 27, (function (ang) { return function (Q) { lanternPaint(Q, ang); }; })((k - 2) * 0.08))); }
		// the pencil lying in the map's left crease, and rolling out of it
		d = DB - mapZ(1 / 3, 0.79); p0 = [sx(mapX(1 / 3, 0.79), d), sy(0.004, d)];
		d = DB - mapZ(1 / 3, 1.01); p1 = [sx(mapX(1 / 3, 1.01), d), sy(0.004, d)];
		x = Math.floor(Math.min(p0[0], p1[0])) - 2; base = Math.floor(p0[1]) - 1;
		S.pencilAt = [x, base];
		p0 = [p0[0] - x, p0[1] - base]; p1 = [p1[0] - x, p1[1] - base];
		S.pencil = [];
		for (k = 0; k < 3; k++) { S.pencil.push(P.sprite(8, Math.ceil(p1[1]) + 4, (function (ph) { return function (Q) { pencilPaint(Q, p0, p1, ph); }; })(k))); }
	}
	function cloudPaint(Q, w, h, seed, body, under) {
		var r = PX.rng(seed), k, s, e;
		for (k = 0; k < h; k++) { s = 2 + r() * w * 0.15 + (h - 1 - k) * 5; e = w - 2 - r() * w * 0.15 - (h - 1 - k) * 7; Q.rect(s, k, e - s, 1, body); }
		Q.rect(Math.round(w * 0.14), h, Math.round(w * 0.66), 1, under);
		Q.rect(Math.round(w * 0.3), h + 1, Math.round(w * 0.3), 1, mix(under, body, 0.4));
	}
	// The map's free corner. At rest it lies with a slight curl (painted into the picture); the breeze lifts it through
	// FLAPN more poses, each a picture of the patch of table round it: the paper bending up from the line where it leaves
	// the table (further back the higher it goes), its printed side or its glowing underside toward us, the window post's
	// shadow carried up across it, the wood it uncovers, and its own shadow thrown toward us.
	var FLAPN = 11, FLAP0 = 0.09, CSTEP = 0.0015;
	function corners(P, S) {
		var k, x0 = 999, x1 = -999, y0 = 999, y1 = -999, mu, mv, d, X, Z, box, nu = Math.ceil(CW / CSTEP) + 1, nv = Math.ceil(CH / CSTEP) + 1, flat = new Int32Array(nu * nv), iu, iv;
		var poses = [], n, any, i, L, q, c, x, y, lit, bw, sc = S.sunC, top = P.top;
		P.z = Z_ONMAP;
		for (k = 0; k < 3; k++) {
			mu = k === 1 ? 1 - CW / MW : 1; mv = k === 2 ? 1 - CH / MH : 1;
			X = mapX(mu, mv); Z = mapZ(mu, mv); d = DB - Z;
			x0 = Math.min(x0, sx(X, d)); x1 = Math.max(x1, sx(X, d)); y0 = Math.min(y0, sy(0, d)); y1 = Math.max(y1, sy(0, d));
		}
		box = [Math.floor(x0) - 8, Math.floor(y0) - 34, Math.ceil(x1 - x0) + 16, Math.ceil(y1 - y0) + 54];
		bw = box[2]; n = bw * box[3]; any = new Uint8Array(n);
		// the corner's print, once: the map's colour at (MW - CW + iu CSTEP, MH - CH + iv CSTEP)
		for (iv = 0; iv < nv; iv++) {
			for (iu = 0; iu < nu; iu++) {
				mu = Math.min(1, (MW - CW + iu * CSTEP) / MW); mv = Math.min(1, (MH - CH + iv * CSTEP) / MH);
				d = DB - mapZ(mu, mv);
				flat[iv * nu + iu] = mapCol(S, mu, mv, Math.floor(sx(mapX(mu, mv), d)), Math.floor(sy(0, d)));
			}
		}
		// every pose first (any: the pixels that differ from the flat map in at least one of them), then their pictures
		for (k = 0; k <= FLAPN; k++) { poses.push(cornerPose(S, FLAP0 + (1 - FLAP0) * k / FLAPN, box, flat, nu, nv, any)); }
		S.flap = [];
		for (k = 0; k <= FLAPN; k++) {
			q = poses[k]; L = P.layer(box[0], box[1], box[2], box[3]);
			for (i = 0; i < n; i++) {
				if (!any[i]) { continue; }
				x = box[0] + i % bw; y = box[1] + ((i / bw) | 0);
				c = q.col[i]; lit = q.lit[i];
				if (c < 0) { c = topCol(S, x, y, q.ck, q.sh[i] === 1); lit = S.tl; }
				if (c < 0) { continue; }
				L.px(x, y, c);
				if (!k) { sc[(y - top) * 480 + x] = lit ? c | 0x1000000 : 0; }
			}
			if (k) { S.flap.push(P.sprite(L.trim())); } else { P.put(L); }
		}
	}
	function cornerPose(S, lift, box, flatC, nu, nv, any) {
		var bw = box[2], bh = box[3], n = bw * bh, dist = new Float32Array(n), col = new Int32Array(n), sh = new Uint8Array(n), lit = new Uint8Array(n), free = new Uint8Array(n);
		var ck = 0.5 + 0.5 * Math.pow(lift, 0.7), cw = CW * ck, ch = CH * ck, nl = Math.sqrt(cw * cw + ch * ch), mu2 = ch / nl, mv2 = cw / nl, sm = cw * ch / nl, tipA = 1.85 * lift;
		var au = MW - cw, nX = mu2 * MCA - mv2 * MSA, nZ = mu2 * MSA + mv2 * MCA, lx = -SDX * SLEN, ly = 1, lz = -SLEN, ll = Math.sqrt(lx * lx + ly * ly + lz * lz), eyeH = FH / F;
		var NT = 96, Ut = new Float32Array(NT + 1), Ht = new Float32Array(NT + 1), iu, iv, u, v, s, th, U, H, f, j, mu, mv, X, Z, d, x, y, i, NX, NY, NZ, kf, c, X0, Z0, d0, e, sun, ck2;
		lx /= ll; ly /= ll; lz /= ll;
		// how the paper bends: flat where it leaves the table, steepest at the corner. Ut, Ht: how far out and how high a
		// point s along it has come
		for (j = 1; j <= NT; j++) {
			th = tipA * (1 - Math.pow(1 - (j - 0.5) / NT, 1.7));
			Ut[j] = Ut[j - 1] + Math.cos(th) * sm / NT; Ht[j] = Ht[j - 1] + Math.sin(th) * sm / NT;
		}
		for (i = 0; i < n; i++) { dist[i] = 99; col[i] = -1; }
		for (iv = 0; iv < nv; iv++) {
			v = Math.min(MH, MH - CH + iv * CSTEP);
			for (iu = 0; iu < nu; iu++) {
				u = Math.min(MW, MW - CW + iu * CSTEP);
				s = (u - au) * mu2 + (v - MH) * mv2;
				if (s <= 0) { continue; }
				f = Math.min(1, s / sm); th = tipA * (1 - Math.pow(1 - f, 1.7));
				f *= NT; j = Math.min(NT - 1, Math.floor(f)); f -= j;
				U = Ut[j] + (Ut[j + 1] - Ut[j]) * f; H = Ht[j] + (Ht[j + 1] - Ht[j]) * f;
				mu = (u + (U - s) * mu2) / MW; mv = (v + (U - s) * mv2) / MH; X = mapX(mu, mv); Z = mapZ(mu, mv); d = DB - Z;
				// its shadow on the table
				X0 = X + SDX * SLEN * H; Z0 = Z + SLEN * H; d0 = DB - Z0;
				x = Math.floor(sx(X0, d0)) - box[0]; y = Math.floor(sy(0, d0)) - box[1];
				if (x >= 0 && x < bw && y >= 0 && y < bh) { sh[y * bw + x] = 1; }
				// the paper itself: nearest to the eye wins
				x = Math.floor(sx(X, d)) - box[0]; y = Math.floor(sy(H, d)) - box[1];
				if (x < 0 || x >= bw || y < 0 || y >= bh) { continue; }
				e = X * X + (eyeH - H) * (eyeH - H) + d * d;
				i = y * bw + x;
				if (e >= dist[i]) { continue; }
				dist[i] = e;
				NX = -nX * Math.sin(th); NY = Math.cos(th); NZ = -nZ * Math.sin(th);
				kf = NX * lx + NY * ly + NZ * lz;
				// the sun is on it unless it has turned its back to it, or stands in the window post's shadow
				sun = kf > 0.03 && !postShade(X0, Z0);
				c = flatC[iv * nu + iu];
				if (-NX * X + NY * (eyeH - H) + NZ * d > 0) { col[i] = sun ? scale(mul(c, 0xffe2b8), 1.24 * clamp(kf / ly, 0.8, 1.3)) : shaded(c); }
				else { col[i] = sun ? scale(mul(mix(0xf2e4c8, c, 0.2), 0xffd49c), 1.08) : shaded(mix(0xe8dcc0, c, 0.15)); }
				lit[i] = sun ? 1 : 0;
				free[i] = MW - u < 0.009 || MH - v < 0.009 ? 1 : 0;
			}
		}
		ck2 = ck;
		for (y = 0; y < bh; y++) {
			for (x = 0; x < bw; x++) {
				i = y * bw + x;
				if (col[i] >= 0) {
					any[i] = 1;
					// the paper's free edge: a thin dark line under it where it stands off the table, a line of light along its top
					if (free[i] && y + 1 < bh && col[i + bw] < 0) { col[i] = mix(col[i], 0x6a4a3a, 0.45); }
					else if (free[i] && lit[i] && y > 0 && col[i - bw] < 0) { col[i] = mix(col[i], 0xfffbe6, 0.7); }
					continue;
				}
				if (sh[i]) { any[i] = 1; continue; }
				// the wood it uncovers
				d = FH / (box[1] + y + 0.5 - VY); X = (box[0] + x + 0.5 - VX) * d / F; Z = DB - d;
				mu = mapU(X, Z); mv = mapV(X, Z);
				if (mu <= 1 && mv <= 1 && cornerT(mu, mv, ck2) >= 0) { any[i] = 1; }
			}
		}
		return { col: col, sh: sh, lit: lit, ck: ck };
	}
	function lastly(P, S) {
		var sc = S.sunC, top = P.top, i, n = sc.length;
		P.z = Z_ONMAP;
		S.lev = null; S.tops = null; S.shadows = null;
		for (i = 0; i < n; i++) { if (sc[i] && P.get(i % 480, top + ((i / 480) | 0)) !== (sc[i] & 0xffffff)) { sc[i] = 0; } }
		// a cloud over the sun: the patches of sun on the floor and the table go a little dull and cool
		S.dimL = P.light({ levels: 3, soft: 0, fn: function (c, amt) { return mix(c, mul(c, 0x9a8cb4), 0.5 * amt); } }, function (Q, S2) {
			var t2 = Q.top, sc2 = S2.sunC;
			Q.rect(0, TBY, 480, Q.bot - TBY, function (px2, py2) { return sc2[(py2 - t2) * 480 + px2] ? 0xffffff : -1; });
			S2.sunC = null;
		});
	}

	// ---------------------------------------------------------------- running
	function start(R, S) {
		var ib = R.ib, base = R.base, zb = R.zb, top = R.top;
		var cChain = R.col(0x1a0c10), cLed = R.col(0xff3a2a), cLedDim = R.col(0x5a1810), cAmber = R.col(0xffb850), cAmberDim = R.col(0x4a3418);
		var cFire = [R.col(0xa83a14), R.col(0xd8641e), R.col(0xffb850)];
		var oPencil = { z: Z_TABLE }, oSky = { z: Z_SKY }, oSun = { z: Z_SUN }, oEagle = { z: Z_EAGLE }, oEagleF = { z: Z_EAGLE, flip: true }, oNear = { z: Z_NEAR }, oRail = { z: Z_RAIL }, oRailF = { z: Z_RAIL, flip: true }, oFlap = { z: Z_ONMAP + 2 };
		var pines = [], k;
		for (k = 0; k < S.pines.length; k++) { pines.push(R.lean(S.pines[k], [0, 1, 2, 3], 1.5)); }
		// the gust: when it began, when the next is due, how strong this one is; G is its strength at the tower now
		var gStart = -100, gNext = 7, gS = 1, tau = 99, G = 0;
		// the lantern's swing and the vane's heading (each a spring stepped in short steps)
		var lTh = 0, lW = 0, vPh = 0.5, vW = 0;
		// the eagle and the chipmunk come and go
		var eStart = -1, eNext = 3, eDir = 1, cState = 0, cNext = 10, cX = 44, cTo = 0, cDir = 1, cTimer = 0, cLeft = 0;
		var rxDue = R.every(14, 30), rxStart = -10;
		var windIn = { at: function () { return 0.12 + 1.15 * G * gS; } };
		var windOut = { at: function (x) { return 0.08 + 0.9 * gustG(tau - arrive(x) + arrive(240)) * gS; } };
		var cSmoke = R.col(0xc08e8c), cSmokeLo = R.col(0xd2a296);
		var cSteam = R.col(0xe8d6cc), cSteamLo = R.col(0x9a7c78), cMug = R.col(0xd8c6bc), cMugLo = R.col(0x7e6a68);
		// a low cloud that forms west of the sun, drifts across it and thins away: dStart, dNext; its pixels made once here
		var dStart = -1, dNext = 21, dK = 0, CW2 = 48, CH2 = 8, cloudQ = new Int16Array(CW2 * CH2), dimL = S.dimL, BAY = PX.BAYER;
		(function () {
			var x, y, u, e, tp, cBody = R.col(0xc46a66), cCore = R.col(0xb05a64), cRim = R.col(0xfcc488), cUnder = R.col(0xf6a874);
			for (x = 0; x < CW2 * CH2; x++) { cloudQ[x] = -1; }
			for (x = 0; x < CW2; x++) {
				u = x / (CW2 - 1); e = Math.pow(Math.sin(Math.PI * u), 0.7);
				tp = CH2 - 1 - Math.round(e * (CH2 - 2) * (0.7 + 0.3 * Math.sin(u * 19 + 1)));
				for (y = tp; y < CH2; y++) {
					if (y === CH2 - 1 && (u < 0.12 || u > 0.9)) { continue; }
					cloudQ[y * CW2 + x] = y === tp ? cRim : y === CH2 - 1 ? cUnder : y > tp + 1 && y < CH2 - 2 && e > 0.6 ? cCore : cBody;
				}
			}
		})();
		var glints = FX.twinkle(R, S.glints, { cols: [0xfde4a8, 0xfffbe6], speed: 1.4, rest: -0.2, z: Z_R1 + 1 });

		// steam: thin wisps whose curls travel up them and whose tops break up (dithered puffs read as grit on dark wood)
		function wisps(x0, y0, n, len, t, amp, cHi, cLo, bend, z) {
			var k2, j, u, x, y;
			for (k2 = 0; k2 < n; k2++) {
				for (j = 1; j < len; j++) {
					u = j / len;
					if (u > 0.7 && ((j + k2) & 1)) { continue; }
					x = x0 + (k2 ? 1.5 : -0.5) + Math.sin(j * 0.42 - t * 2.6 + k2 * 2.3) * (0.4 + u * 1.7) * amp + bend * u * u;
					y = y0 - j - k2 * 2;
					R.px(Math.floor(x + 0.5) | 0, y, u > 0.55 ? cLo : cHi, z);
				}
			}
		}
		// the cloud: forms over 8 s, drifts 1.4 px/s, thins away after 60 s; dK is how much of the sun it hides (0..1)
		function sunCloud(t, sunY) {
			var te, x0, y0, f, x, y, v, xs, i, cov;
			dK = 0;
			if (dStart < 0) {
				if (t >= dNext) { dStart = t - dNext < 1 ? dNext : t; dNext = dStart + 68 + 40 + 60 * R.rnd(); }
				else { return; }
			}
			te = t - dStart;
			if (te > 68) { dStart = -1; return; }
			f = te < 8 ? te / 8 : te > 60 ? (68 - te) / 8 : 1;
			x0 = (SUNX - 6 - CW2 - 20 + te * 1.4) | 0; y0 = sunY - 3;
			// the sun's disc is 13 px across: how much of it the cloud's thick middle covers
			cov = Math.min(SUNX + 7, x0 + CW2 - 6) - Math.max(SUNX - 6, x0 + 6);
			dK = cov <= 0 ? 0 : Math.min(1, cov / 13) * f;
			if (x0 + CW2 <= R.x0 || x0 >= R.x1) { return; }
			v = f * 16;
			for (y = 0; y < CH2; y++) {
				for (x = 0; x < CW2; x++) {
					i = cloudQ[y * CW2 + x];
					if (i < 0) { continue; }
					xs = x0 + x;
					if (v < 16 && BAY[(xs & 3) | ((y0 + y) & 3) << 2] >= v) { continue; }
					R.px(xs, y0 + y, i, Z_SUN);
				}
			}
		}
		function gust(dt, t) {
			if (t >= gNext) { gStart = t - gNext < 1 ? gNext : t; gNext = gStart + 20 + 15 * R.rnd(); gS = 0.75 + 0.25 * R.rnd(); }
			tau = t - gStart;
			G = gustG(tau);
		}
		function skyStep(t) {
			var s = S.sun, c, w, x, sy2 = (SUNY + Math.round(4 - 4 * Math.cos(t * 6.2832 / 2400))) | 0;
			R.spr(s, SUNX - 7, sy2 - 7, oSun);
			sunCloud(t, sy2);
			c = S.clouds[0]; w = 480 + c.w + 40; x = (((60 + t * 1.1) % w) - c.w - 20) | 0;
			R.spr(c, x, 52, oSky);
			c = S.clouds[1]; w = 480 + c.w + 40; x = (((330 + t * 0.7) % w) - c.w - 20) | 0;
			R.spr(c, x, 28, oSky);
		}
		// the gust's front bending the crowns along the two nearer ridges: rows of the crest shifted with the wind
		function crowns() {
			var x, p, y, s, i, src, yt, x0, x1, z;
			if (tau < 0 || tau > 4.5) { return; }
			x0 = Math.max(R.x0, 1); x1 = R.x1;
			for (x = x0; x < x1; x++) {
				p = front(tau, x);
				if (p < 0.2) { continue; }
				yt = S.r4[x];
				for (y = yt - 10; y < yt; y++) {
					s = y < yt - 5 ? (p > 0.6 ? 2 : 1) : (p > 0.5 ? 1 : 0);
					if (!s || x - s < 0) { continue; }
					i = (y - top) * 480 + x; src = i - s; z = zb[i];
					if (z <= Z_R4 && zb[src] <= Z_R4 && (zb[src] === Z_R4 || z === Z_R4)) { ib[i] = base[src]; }
				}
				if (p < 0.5) { continue; }
				yt = S.r3[x];
				for (y = yt - 5; y < yt - 1; y++) {
					i = (y - top) * 480 + x; src = i - 1; z = zb[i];
					if (z <= Z_R3 && zb[src] <= Z_R3 && (zb[src] === Z_R3 || z === Z_R3)) { ib[i] = base[src]; }
				}
			}
		}
		function eagle(t) {
			var te, cx, th, x, y, vx, f;
			if (eStart < 0) {
				if (R.life > 0 && t >= eNext) { eStart = t - eNext < 1 ? eNext : t; eNext = eStart + 66 + (40 + 50 * R.rnd()) / Math.max(0.2, R.life); eDir = R.rnd() < 0.5 ? 1 : -1; }
				else { return; }
			}
			te = t - eStart;
			if (te > 66) { eStart = -1; return; }
			cx = eDir > 0 ? -50 + 9 * te : 530 - 9 * te;
			th = te * 0.55 + 1;
			x = cx + 30 * Math.cos(th); y = 58 + 5 * Math.sin(te * 0.09) + 7 * Math.sin(th);
			vx = 9 * eDir - 16.5 * Math.sin(th);
			if (x + 7 < R.x0 || x - 6 >= R.x1) { return; }
			f = Math.abs(Math.sin(th)) > 0.55 ? 0 : (Math.cos(th) > 0 ? 1 : 2);
			R.spr(S.eagle[f], Math.round(x) - 6, Math.round(y) - 2, vx < 0 && f === 0 ? oEagleF : oEagle);
		}
		function nearPines(t) {
			var k2, p, s, w, f;
			for (k2 = 0; k2 < pines.length; k2++) {
				p = pines[k2][0];
				if (p.x > R.x1 || p.x + p.w < R.x0) { continue; }
				w = gustG(tau - arrive(PINES[k2][0]) + arrive(240)) * gS;
				f = Math.round(w * 2.3 + w * 0.8 * Math.sin(t * 6.1 + k2 * 1.7) + 0.35 * Math.sin(t * 0.8 + k2));
				s = pines[k2][f < 0 ? 0 : f > 3 ? 3 : f];
				R.spr(s, s.x, s.y, oNear);
			}
		}
		function vane(dt, t) {
			var target = 0.5 + 0.28 * Math.sin(t * 0.6) + 0.12 * Math.sin(t * 1.7 + 1) + 2.4 * G * gS, left = dt, h, f;
			while (left > 1e-6) {
				h = left > 0.033 ? 0.033 : left;
				vW += (9 * (target - vPh) - 2.6 * vW) * h; vPh += vW * h; left -= h;
			}
			f = Math.round(vPh / (6.2832 / 12)) % 12; if (f < 0) { f += 12; }
			R.spr(S.vane[f], VNX - 11, VNY - 6, oRail);
		}
		function chipmunk(dt, t) {
			var step, s, y, o;
			if (cState === 0) {
				if (R.life > 0 && t >= cNext) {
					cState = 1; cNext = t + (40 + 40 * R.rnd()) / Math.max(0.2, R.life); cDir = R.rnd() < 0.5 ? 1 : -1; cX = cDir > 0 ? POSTL[0] : POSTR[0];
					cTo = 196 + Math.round(R.rnd() * 160); if (cTo > 292 && cTo < 312) { cTo = 318; } cLeft = 2;
				} else { return; }
			}
			if (cState === 1 || cState === 6) {
				step = 44 * dt;
				if (Math.abs(cTo - cX) <= step) {
					cX = cTo;
					if (cState === 6) { cState = 0; cNext = Math.max(cNext, t + 10); return; }
					cState = 2; cTimer = 1.5 + R.rnd() * 1.5;
				} else { cX += cDir * step; }
			} else if (cState === 5) {
				if (G < 0.1) { cState = 2; cTimer = 1.2; }
			} else if (G > 0.3) {
				cState = 5;
			} else {
				cTimer -= dt;
				if (cTimer <= 0) {
					if (cState === 2) { cState = 3; cTimer = 2.5 + R.rnd() * 2.5; }
					else if (cState === 3) { cState = 4; cTimer = 1.2 + R.rnd(); }
					else if (--cLeft > 0) { cState = 3; cTimer = 2 + R.rnd() * 2; }
					else { cState = 6; cTo = cDir > 0 ? POSTR[0] : POSTL[0]; }
				}
			}
			if (cState === 1 || cState === 6) { s = S.chip.run[Math.floor(t * 12) & 1]; }
			else if (cState === 5) { s = S.chip.flat; }
			else if (cState === 3) { s = Math.floor(t * 7) & 1 ? S.chip.nib : S.chip.sit; }
			else { s = S.chip.sit; }
			y = 131 - s.h;
			// it faces the way it runs; while it looks round it faces the other way
			o = (cDir > 0) === (cState !== 4) ? oRail : oRailF;
			R.spr(s, Math.round(cX), y, o);
		}
		function room(dt, t) {
			var h, left = dt, eq, f, x, y, k2, v;
			// the lantern: a pendulum the gust pushes
			eq = 0.11 * G * gS * (1 + 0.35 * Math.sin(t * 5.3));
			while (left > 1e-6) {
				h = left > 0.033 ? 0.033 : left;
				lW += (-11 * (lTh - eq) - 0.5 * lW) * h; lTh += lW * h; left -= h;
			}
			x = Math.floor(LX + LLEN * Math.sin(lTh) + 0.5) | 0; y = Math.floor(LPY + LLEN * Math.cos(lTh) + 0.5) | 0;
			R.line(LX, LPY, x, y - 1, cChain);
			f = Math.round(lTh / 0.08) + 2; f = f < 0 ? 0 : f > 4 ? 4 : f;
			R.spr(S.lantern[f], x - 13, y - 1);
			// the radio: its power light blinks, and now and then a call comes in
			R.px(S.led[0], S.led[1], (t % 2.6) < 0.3 ? cLed : cLedDim);
			if (rxDue(dt)) { rxStart = t; }
			R.px(S.rx[0], S.rx[1], t - rxStart < 2.4 && hash(Math.floor(t * 13), 3, 7) > 0.3 ? cAmber : cAmberDim);
			// the fire behind the stove door
			for (k2 = 0; k2 < 4; k2++) {
				v = hash(k2, Math.floor(t * 9 + k2 * 0.37), 5);
				R.rect(23 + k2 * 4, 188 - (v > 0.6 ? 2 : v > 0.25 ? 1 : 0), 2, 3 + (v > 0.6 ? 2 : v > 0.25 ? 1 : 0), cFire[v > 0.5 ? 1 : 0]);
				R.px(23 + k2 * 4 + (v > 0.5 ? 1 : 0), 189, cFire[2]);
			}
			wisps(S.spout[0], S.spout[1] - 2, 2, 13 + 4 * Math.sin(t * 0.31), t, 1, cSteam, cSteamLo, (windIn.at(0) - 0.12) * 6);
		}
		function tableStep(dt, t) {
			var p, o, f;
			if (G > 0.02) {
				p = Math.round(clamp(G * gS * 2.7 * (0.72 + 0.28 * Math.sin(t * 41)), 0, 3));
				if (p > 0) { f = S.flap[p - 1]; R.spr(f, f.x, f.y, oFlap); }
			}
			o = Math.round(pencilOff(tau) * gS);
			f = S.pencil[((-o % 3) + 3) % 3];
			R.spr(f, S.pencilAt[0] - o, S.pencilAt[1], oPencil);
			wisps(S.mug[0], S.mug[1] - 1, 2, 7 + 2 * Math.sin(t * 0.43), t + 1.3, 0.8, cMug, cMugLo, (windIn.at(0) - 0.12) * 4);
		}

		return function (dt, t) {
			gust(dt, t);
			skyStep(t);
			glints.draw(dt);
			crowns();
			wisps(S.smoke[0], S.smoke[1], 1, 30, t * 0.45, 0.25, cSmoke, cSmokeLo, 3 + 13 * windOut.at(S.smoke[0]), Z_R3);
			eagle(t);
			nearPines(t);
			vane(dt, t);
			chipmunk(dt, t);
			tableStep(dt, t);
			room(dt, t);
			if (dK > 0) { R.lit(dimL, dK); }
		};
	}

	PX.scene({
		id: "lookout", name: "The Fire Lookout", bg: 0x2a161c, focus: [0.5, 0.6], tall: 0.5,
		palette: { keys: [0xfffbe6, 0x2c4c8e, 0x6c9ad0, 0x1c2c5a, 0xd0302c, 0x3a78a2, 0xe2ac52, 0xff3a2a, 0xffb850, 0xfcd860, 0xb02e2a], size: 76 },
		paint: [sky, ridgesFar, ridgesNear, outside, glass, ceiling, walls, floor, desk, stove, tableGrid, tableTop, tableFront, ring, onMap, cot, sprites, corners, lastly],
		start: start
	});
})();
