/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Putting Green. Late afternoon on a seaside miniature-golf course: the windmill hole turns its four
   lattice sails, and their long shadows sweep over the felt, the brick border and someone asleep on the grass beside it
   with a straw hat tipped over their face. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, mul = PX.mul, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp, AW = 480;
	// the sea's horizon, the top of the sea wall, and the first row of the course
	var HZ = 62, WALL = 72, COURSE = 79;
	// the point the sides of the greens run toward
	var VPX = 196, VPY = 64;
	// the windmill: the middle of its front at the foot, the hub of the sails, their reach, frames per quarter turn, and
	// the half size of a sail frame
	var WX = 196, WB = 160, HUBX = 196, HUBY = 100, BR = 54, NF = 40, BC = 59;
	// the ground row under the plane of the sails
	var BGY = WB + 3;
	// The sun is low, behind us to the left: a point h pixels above the ground throws its shadow KX right and KY down per
	// pixel of height.
	var KX = 0.95, KY = 0.8;
	// the sleeper's sprites (top left, size) and the row of the sprite their back lies on
	var SLX = 274, SLY = 177, SLG = 36, SLW = 104, SLH = 44, SLROW = SLY + SLG;
	// the cup, and the ball left near it
	var CUPX = 214, CUPY = 231, BALLX = 223, BALLY = 233;
	// the near end of the windmill green
	var GEND = 250;
	// the lily pond in the middle of the course, and the depth of its water
	var PDX = 318, PDY = 132, PRX = 42, PRY = 9.5, Z_POND = 34;
	// depths: sky, clouds, the sea, the far shore; the course is zG(row), nearer as it comes down the picture
	var Z_SKY = 1, Z_CLOUD = 2, Z_SEA = 4, Z_FAR = 7;
	function zG(y) { return clamp(Math.round(12 + (y - COURSE) * 0.5), 10, 250); }
	var Z_MILL = zG(WB), Z_SAIL = zG(BGY);

	// ---------------------------------------------------------------- colours
	var GRASS = [0x557c38, 0x76993e, 0x99b44a, 0xc4c660];
	var FELT = [0x2a6e50, 0x368458, 0x4a9a60, 0x7cb868];
	var BRICK = [0x86443a, 0xa8573f, 0xc46f49, 0xe29a62];
	var RED = [0x4c2234, 0x74303a, 0x9c4140, 0xc85e46, 0xec9456];
	var CREAM = [0x8e8296, 0xc2b6b2, 0xe8dcc8, 0xfff4da];
	var SLATE = [0x2c2a42, 0x46405a, 0x695868, 0x977868, 0xd6a466];
	var SKIN = [0x8a4e4a, 0xc27c5e, 0xeab084];
	var SHIRT = [0x5a68a2, 0x8aaad4, 0xd2e8f2];
	var NAVY = [0x22284a, 0x343e6c, 0x54639a];
	var SOCK = [0x8c2632, 0xcc4038, 0xec6a4c];
	var SHOE = [0x8c8aa4, 0xd6d4d2, 0xfffcf4];
	var STRAW = [0x8a6238, 0xc89e56, 0xf0d488];
	var PINE = [0x18222a, 0x223230, 0x2f4434, 0x46603e];
	var RIM = 0xe6c070;
	// A surface in the shade of something (the same at paint time and for moving shadows): the putting felt, bluish
	// green, only goes a darker felt; everything else goes darker and toward blue-violet.
	function shadeCol(c) {
		var r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255;
		if (b > r + 12 && g > b) { return mix(mul(c, 0x8496a8), 0x1e4a48, 0.2); }
		return mix(mul(c, 0x8c88d0), 0x4c4490, 0.45);
	}

	// ---------------------------------------------------------------- helpers
	// how big things are at a row of the course, 1 at the windmill's foot
	function sc(y) { return (y - VPY) / (WB - VPY); }
	// the left and right edges of the windmill green at a row
	function greenL(y) { return VPX - 26 * sc(y); }
	function greenR(y) { return VPX + 26 * sc(y); }
	// Marks in S.sh where a layer standing on the ground row base (a number, or a function of x) throws its shadow.
	// v: 2 marks a shadow that must not darken what is drawn over it each frame (the sleeper's own); it does not take a
	// pixel that another shadow already holds
	function cast(P, S, L, base, v) {
		var bb = L._box(), sh = S.sh, top = P.top, x, y, h, tx, ty, gb, bf = typeof base === "function";
		if (!bb) { return; }
		for (y = bb[1]; y <= bb[3]; y++) {
			for (x = bb[0]; x <= bb[2]; x++) {
				if (!L.m[y * L.w + x]) { continue; }
				gb = bf ? base(x + L.ox) : base; h = gb - (y + L.oy);
				if (h < 0) { continue; }
				tx = Math.round(x + L.ox + KX * h); ty = Math.round(gb + KY * h);
				if (tx < 0 || tx >= AW || ty < top || ty >= P.bot) { continue; }
				h = (ty - top) * AW + tx;
				if (!(v && sh[h])) { sh[h] = v || 1; }
			}
		}
	}
	// true where the picture is the ground itself (grass, felt, bricks, paths), not something standing on it
	function ground(P, x, y) { return y >= COURSE && P.m[(y - P.top) * AW + x] && P.zb[(y - P.top) * AW + x] <= zG(y) + 1; }

	// ---------------------------------------------------------------- sky
	function sky(P, S) {
		var k;
		P.z = Z_SKY;
		A.sky(P, [[0, 0x6c97c2], [0.4, 0x98b9cc], [0.7, 0xd0d6be], [0.88, 0xefdba8], [1, 0xf6e0ae]], HZ, 0x5582b4);
		// the low sun is just out of the picture to the upper left: its light floods that corner of the sky
		P.glow(-40, 6, 330, 170, 0xffe4a4, 0.8, 1.25, true);
		P.glow(-14, 18, 130, 80, 0xfff2cc, 0.65, 1.4, true);
		// long streaks of high cloud catching the gold
		A.strata(P, 170, 440, 22, 0xf2d8b4, 2, 3, 0.5);
		A.strata(P, 230, 480, 40, 0xf4dcb2, 2, 5, 0.45);
		A.strata(P, 40, 230, 50, 0xfbe6b8, 2, 7, 0.5);
		if (P.top < -20) {
			// a tall frame has more sky: a pale day moon up to the right, a vapour trail lit by the sun
			P.circle(330, P.top + 52, 7, 0xdfe6ea);
			P.circle(327.5, P.top + 51, 6.2, mix(0x5582b4, 0x6c97c2, clamp((P.top + 52 + 180) / 180, 0, 1)));
			P.circle(331, P.top + 51, 2, 0xc8d2dc); P.px(334, P.top + 54, 0xc8d2dc);
			P.line(20, P.top + 96, 250, P.top + 40, 0xf4e2c0, 1);
			for (k = 0; k < 120; k += 3) { P.px(20 + k * 1.9, P.top + 97 - k * 0.47, 0xe6dcc8); }
			A.strata(P, 60, 360, P.top + 70, 0x9cbcd4, 2, 11, 0.4);
		}
	}

	// ---------------------------------------------------------------- the sea and the far shore
	function sea(P, S) {
		var r = PX.rng(31), k, x, y, len, v;
		P.z = Z_SEA;
		P.dith = PX.SOFT;
		P.rect(0, HZ, AW, WALL - HZ, function (px, py) {
			var t = (py - HZ) / (WALL - HZ - 1);
			return mix(mix(0x8cb0b8, 0x3f7896, clamp(t * 2.2, 0, 1)), 0x33688a, clamp(t * 1.4 - 0.4, 0, 1));
		});
		P.dith = 0;
		// calm streaks, and the sun's broad glitter toward the left
		for (k = 0; k < 70; k++) {
			y = HZ + 1 + Math.floor(Math.pow(r(), 0.8) * (WALL - HZ - 2)); x = r() * 480; len = 3 + r() * 18;
			P.rect(x, y, len, 1, r() < 0.5 ? 0x9cc0c4 : 0x2c5c80, 0.6);
		}
		for (k = 0; k < 160; k++) {
			v = Math.pow(r(), 1.8); x = v * 230; y = HZ + 1 + Math.floor(r() * (WALL - HZ - 2)); len = 1 + r() * 5 * (1 - v);
			if (r() < 1 - v * 0.8) { P.rect(x, y, len, 1, v < 0.3 ? 0xfff2c8 : 0xf2d8a0, 0.85); }
		}
		P.glow(30, HZ + 4, 140, 8, 0xffeec0, 0.45, 1.3, true);
		// a far headland to the right, blue in the haze, a white house on it
		P.z = Z_FAR;
		P.rect(392, HZ - 6, 88, 7, function (px, py) {
			var t = HZ - 5.5 + (px - 392) * -0.0 + Math.max(0, 420 - px) * 0.18 - noise(px / 9, 1, 4) * 2.2;
			return py < t ? -1 : py < t + 1.2 ? 0xb4c2c0 : 0x9cb0b6;
		});
		P.rect(446, HZ - 8, 4, 3, 0xe8e4d6); P.rect(446, HZ - 9, 4, 1, 0xb08070);
		// the beach under the wall: a strip of pale sand, the tide's dark edge
		P.rect(0, WALL - 3, AW, 3, function (px, py) { return py === WALL - 3 ? (hash(px >> 1, 1, 3) < 0.5 ? 0xd8e0d0 : 0xb8c8c4) : py === WALL - 2 ? 0xd8c69a : 0xe8d6a6; });
		// the beach huts, sunlit on the sides toward us, each a colour of its own
		var huts = [0x9fd0c0, 0xf2b4a8, 0xf0d070, 0x8cb4e0, 0xf6f0e0, 0xe08a7a, 0xa8d8a0];
		for (k = 0; k < 7; k++) {
			x = 254 + k * 11;
			P.rect(x, WALL - 9, 8, 7, huts[k]);
			P.rect(x, WALL - 9, 1, 7, mix(huts[k], 0xffffff, 0.35));
			P.rect(x + 6, WALL - 9, 2, 7, shadeCol(huts[k]));
			P.poly([x - 1, WALL - 9, x + 4, WALL - 13, x + 9, WALL - 9], mix(huts[k], 0x6a5a70, 0.4));
			P.line(x - 1, WALL - 9, x + 4, WALL - 13, mix(huts[k], 0xfff0c8, 0.5));
			P.rect(x + 2, WALL - 7, 3, 5, mix(huts[k], 0x3a3a5a, 0.45));
		}
		// the sea wall: its lit coping, its face in the shade
		P.rect(0, WALL, AW, 1, 0xf6e4b8);
		P.rect(0, WALL + 1, AW, 1, 0xc8b49a);
		P.rect(0, WALL + 2, AW, COURSE - WALL - 2, function (px, py) { var b = ((px + (py & 1) * 5) % 10 === 0) || py === WALL + 4; return b ? 0x7a7088 : 0x928a9e; });
		// railings along the promenade
		for (x = 3; x < 480; x += 9) { P.rect(x, WALL - 6, 1, 6, 0xd8d2c6); P.px(x, WALL - 6, 0xfff4d8); }
		P.rect(0, WALL - 6, AW, 1, 0xe8e0d0); P.rect(0, WALL - 3, AW, 1, 0xc8c0b8);
	}

	// ---------------------------------------------------------------- the course
	function grassCol(x, y) {
		var n = fbm(x / 120, y / 38, 2, 5), m = hash(x, y >> 1, 7), far = clamp((112 - y) / 34, 0, 1), c, st;
		// mown in stripes that run away from us, one way lit and the other darker
		st = Math.floor((x + 0.5 - VPX) / (y + 0.5 - VPY) * 2.6 + 100 + (noise(y / 30, 3, 3) - 0.5) * 0.2) & 1;
		c = st ? GRASS[2] : GRASS[1];
		// a few broad patches of longer grass catching the sun, and of shade, with a seam of alternate pixels at their edge
		if (Math.abs(n - 0.68) < 0.006 || Math.abs(n - 0.31) < 0.006) { n += (x + y) & 1 ? 0.01 : -0.01; }
		if (n > 0.68) { c = st ? GRASS[3] : GRASS[2]; } else if (n < 0.31) { c = st ? GRASS[1] : GRASS[0]; }
		// short blades near us: a darker stroke between lit ones
		if (y > 190) { m = hash(x, ((y + hash(x, 0, 5) * 7) / 3) | 0, 9); if (m < 0.2) { c = c === GRASS[0] ? 0x46682e : GRASS[0]; } else if (m > 0.9) { c = c === GRASS[3] ? c : GRASS[Math.min(3, GRASS.indexOf(c) + 1)]; } }
		// daisies and clover dotted about
		if (hash(x, y, 13) < 0.004 && y > 120) { c = hash(x, y, 14) < 0.6 ? 0xfaf4e0 : 0xf0d050; }
		return mix(c, 0xc8d2b4, far * 0.55);
	}
	function lawn(P, S) {
		var bot = P.bot;
		S.sh = new Uint8Array(AW * (P.bot - P.top));
		P.z = zG(COURSE);
		P.rect(0, COURSE, AW, bot - COURSE, grassCol);
		// a pale gravel path from the near right corner up to the kiosk
		P.rect(0, COURSE, AW, bot - COURSE, function (x, y) {
			var c = pathAt(x, y), e;
			if (c < 0) { return -1; }
			e = hash(x, y, 21);
			return c < 0.12 ? 0x9a9070 : e < 0.1 ? 0xb4a684 : e > 0.93 ? 0xf2e4c0 : mix(0xd8c8a0, 0xc8d0b8, clamp((120 - y) / 40, 0, 0.5));
		});
		// the grass and the path both take the ground's depth at their row
		P.depth(0, COURSE, AW, bot - COURSE, function (x, y) { return zG(y); });
		// a clipped hedge along the back of the course, its top catching the sun
		P.z = zG(84);
		P.rect(0, COURSE - 1, AW, 9, function (x, y) {
			var t = COURSE + 1 + (noise(x / 5, 2, 9) - 0.5) * 2, b = COURSE + 7;
			if (y < t || y > b || pathAt(x, COURSE + 7) >= 0) { return -1; }
			return y < t + 1.5 ? 0x9cae58 : y > b - 1.5 ? 0x24382e : hash(x >> 1, y, 4) < 0.3 ? 0x3e5a36 : 0x30462e;
		});
	}
	// the path: how far into it (0 at its edge, 1 in the middle), or -1 off it
	function pathAt(x, y) {
		var c, w, d;
		if (y < COURSE + 6) { return -1; }
		c = 418 + (y - 112) * 0.3 + Math.sin((y - 112) / 40) * 12;
		w = 7 + (y - 100) * 0.12;
		d = Math.abs(x + 0.5 - c);
		return d > w ? -1 : 1 - d / w;
	}

	// ---------------------------------------------------------------- the other holes, the kiosk, the pines
	// a small green with a brick border, its far edge at y0 and near at y1, between x0 and x1 at the near edge
	function smallGreen(P, x0, x1, y0, y1, inset) {
		var x, y, e, c;
		P.rect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6, function (px, py) {
			var u = (py - y0) / (y1 - y0), l = x0 + inset * (1 - u), rr = x1 - inset * (1 - u);
			if (py < y0 - 2 || py > y1 + 1 || px < l - 2 || px > rr + 2) { return -1; }
			if (py < y0 || py > y1 - 1 || px < l || px > rr) { return py === y1 + 1 ? 0x6a3434 : (((px + py * 3) % 6) === 0 ? MORTAR : BRICK[1 + ((hash(px >> 2, py, 3) * 2.99) | 0)]); }
			e = hash(px, py, 33);
			return e < 0.08 ? FELT[1] : FELT[2];
		});
		P.depth(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8, function (px, py) { return zG(py); });
	}
	var MORTAR = 0xd2bc98;
	function holes(P, S) {
		var L, k, x, y, a;
		// the lighthouse hole on the left
		smallGreen(P, 38, 120, 128, 150, 8);
		L = P.layer(60, 92, 40, 56);
		// a stubby lighthouse in red and white bands, lit on the left
		A.solid(L, [0x8a8290, 0xe8dccc, 0xfff6e0], function (Q) { Q.poly([71, 145, 73, 112, 87, 112, 89, 145], 1); }, { light: -1, hi: 2, lo: 3 });
		L.lock = true;
		L.rect(60, 96, 40, 52, function (px, py) {
			var band = Math.floor((py - 112) / 6) % 2, c = L.get(px, py), lit = c === 0xfff6e0, shd = c === 0x8a8290;
			if (!band) { return -1; }
			return lit ? 0xf07a5a : shd ? 0x7a3040 : 0xc0443e;
		});
		L.lock = false;
		L.rect(70, 110, 20, 2, 0x4a3a4a); L.rect(70, 110, 20, 1, 0x8a6a5a);
		L.rect(74, 102, 12, 8, 0x3a3448); L.rect(76, 103, 8, 6, 0xf0d890); L.rect(76, 103, 3, 6, 0xfff4c8);
		L.rect(79, 103, 1, 6, 0x5a4a50);
		L.poly([72, 102, 80, 95, 88, 102], 0xa8403e); L.line(72, 102, 80, 95, 0xf08a5a); L.px(80, 94, 0xf0d890);
		L.rect(76, 135, 8, 10, 0x2c2836); L.rect(77, 136, 6, 9, 0x141220);
		P.z = zG(146); cast(P, S, L, 146); P.put(L);
		// a flower bed behind it
		for (k = 0; k < 26; k++) { x = 34 + hash(k, 1, 5) * 80; y = 120 + hash(k, 2, 5) * 5; P.z = zG(y); P.rect(x, y, 2, 1, k % 3 ? 0xd84a3a : 0xf0c040); P.px(x, y + 1, 0x3a5a30); }
		// the loop hole on the right: a steel loop-the-loop on a small green
		smallGreen(P, 14, 110, 170, 194, 10);
		L = P.layer(40, 138, 44, 54);
		// the loop: a red steel track, two rails wide, lit on its upper left
		for (k = 0; k < 120; k++) {
			a = k / 120 * 6.2832;
			L.rect(Math.round(62 + Math.cos(a) * 13.5), Math.round(171 + Math.sin(a) * 15.5), 1, 1, Math.sin(a + 0.8) < -0.3 ? 0xf07a5a : Math.sin(a + 0.8) > 0.5 ? 0x7a3040 : 0xc0443e);
			L.rect(Math.round(62 + Math.cos(a) * 12), Math.round(171 + Math.sin(a) * 14), 1, 1, Math.sin(a + 0.8) < -0.3 ? 0xc0443e : 0x7a3040);
		}
		L.rect(46, 186, 32, 2, 0x9a9ab0); L.rect(46, 186, 32, 1, 0xe8e8f0);
		L.rect(49, 160, 1, 27, 0x6a6a86); L.rect(75, 160, 1, 27, 0x8a8aa2);
		P.z = zG(188); cast(P, S, L, 188); P.put(L);
		pond(P, S);
		kiosk(P, S);
		pines(P, S);
		// bunting strung from the lighthouse's pole to the kiosk, over the course
		var pts = [], n = 0, x0 = 100, y0 = 84, x1 = 386, y1 = 86;
		P.z = zG(100);
		L = P.layer(96, 62, 30, 46);
		L.rect(99, 66, 2, 38, 0xd8d0c4); L.rect(99, 66, 1, 38, 0xfff4dc); L.rect(98, 64, 4, 2, 0xe8c070);
		cast(P, S, L, 104); P.put(L);
		S.bunt = [];
		for (k = 0; k <= 36; k++) {
			a = k / 36; x = x0 + (x1 - x0) * a; y = y0 + (y1 - y0) * a + Math.sin(a * Math.PI) * 13;
			pts.push(x, y);
			if (k > 0 && k < 36) { S.bunt.push([Math.round(x), Math.round(y), k % 5]); }
		}
		P.z = zG(96);
		P.curve(pts, 0x6a5a60, 1);
	}
	// the pond: how far a pixel is from its middle, 1 at the water's edge
	function pondAt(px, py) {
		var dx = (px + 0.5 - PDX) / PRX, dy = (py + 0.5 - PDY) / PRY, a = Math.atan2(dy, dx), e = 1 + (noise(a * 1.6 + 7, 1, 6) - 0.5) * 0.34;
		return (dx * dx + dy * dy) / (e * e);
	}
	function pond(P, S) {
		var k, x, y, r = PX.rng(61);
		// the water: the far side shows the bright low sky, the near side the bluer sky overhead; one depth for all of it
		P.z = Z_POND;
		P.rect(PDX - PRX - 10, PDY - PRY - 5, PRX * 2 + 20, PRY * 2 + 10, function (px, py) {
			var d = pondAt(px, py), t, a, st;
			if (d > 1.42) { return -1; }
			if (d > 1) {
				// a ring of rounded stones, lit on top
				a = Math.atan2((py + 0.5 - PDY) / PRY, (px + 0.5 - PDX) / PRX);
				st = Math.floor(a * PRX / 3.2 + 40);
				if (Math.abs(a * PRX / 3.2 + 40 - st - 0.5) > 0.4) { return 0x6a6070; }
				return d < 1.18 ? (hash(st, 1, 4) < 0.5 ? 0xe8dcc0 : 0xd2c4a8) : (py > PDY ? 0x9a8e98 : 0xb8aa9c);
			}
			t = clamp((py + 0.5 - (PDY - PRY)) / (PRY * 2), 0, 1);
			if (pondAt(px, py - 2) > 1 && py < PDY) { return 0x3e5a48; }
			if (pondAt(px, py - 3) > 1 && py < PDY) { return 0x58787a; }
			return t < 0.35 ? 0xd2d8c4 : t < 0.55 ? 0xa8c4c8 : t < 0.8 ? 0x84aac0 : 0x6c94b4;
		});
		P.depth(PDX - PRX - 10, PDY - PRY - 5, PRX * 2 + 20, PRY * 2 + 10, function (px, py) { var d = pondAt(px, py); return d > 1.42 ? -1 : d > 1 ? zG(py) : Z_POND; });
		// streaks of gold on the water, lily pads, a pink flower
		for (k = 0; k < 14; k++) {
			x = PDX - PRX * 0.8 + r() * PRX * 1.6; y = PDY - PRY * 0.6 + r() * PRY * 1.2;
			if (pondAt(x, y) < 0.7) { P.rect(x, y, 2 + r() * 6, 1, 0xf6e6b8, 0.6); }
		}
		var pads = [[PDX - 26, PDY + 3], [PDX - 21, PDY + 6], [PDX + 14, PDY - 3], [PDX + 24, PDY + 4], [PDX + 30, PDY]];
		for (k = 0; k < pads.length; k++) {
			x = pads[k][0]; y = pads[k][1];
			P.ellipse(x, y, 3.2, 1.3, 0x3e6a3a); P.rect(x - 2, y - 1, 3, 1, 0x7aa04a); P.px(x + 1, y, 0x6c94b4);
		}
		P.rect(PDX - 22, PDY + 4, 2, 1, 0xf4a8c0); P.px(PDX - 21, PDY + 3, 0xffe0ec);
		// rushes at the left end
		P.z = zG(PDY);
		for (k = 0; k < 12; k++) {
			x = PDX - PRX - 4 + k * 1.3 + r(); y = PDY + 1 + r() * 3;
			P.line(x, y, x + (r() - 0.6) * 2, y - 6 - r() * 7, k % 3 ? 0x3e5a30 : 0x6a8a3a, 1);
			if (k % 4 === 1) { P.rect(x - 0.5, y - 9 - r() * 3, 1, 3, 0x6a4030); }
		}
		S.fishPath = [PDX, PDY, PRX * 0.6, PRY * 0.45];
	}
	function kiosk(P, S) {
		var L = P.layer(372, 70, 92, 48), k, x;
		// a little wooden kiosk: cream boards, a counter under a striped awning, a sign on the roof
		A.solid(L, [0x9c8a90, 0xe0d2bc, 0xfff2d8], function (Q) { Q.rect(386, 84, 60, 28, 1); }, { light: -1, hi: 1, lo: 2 });
		L.rect(386, 84, 60, 1, 0xfff6e0);
		for (x = 389; x < 446; x += 4) { L.rect(x, 85, 1, 27, 0xc8b8ae); }
		L.rect(442, 84, 4, 28, 0xb4a2a4);
		// the open counter: a warm lit inside, a shelf of sweets, a jar
		L.rect(394, 92, 40, 12, 0x4a3038);
		L.rect(395, 93, 38, 10, function (px, py) { return py < 96 ? 0x8a5a48 : py < 99 ? 0xb27a52 : 0x6a4440; });
		for (x = 397; x < 431; x += 3) { L.px(x, 95, (x >> 1) % 3 ? 0xf0c050 : 0xe86a5a); L.px(x + 1, 98, (x >> 2) % 2 ? 0x8ad0c0 : 0xf4a8c0); }
		L.rect(410, 99, 4, 4, 0xd8e8ec); L.rect(410, 99, 1, 4, 0xffffff);
		L.rect(392, 104, 44, 2, 0xa88466); L.rect(392, 104, 44, 1, 0xe8c494);
		// the striped awning sloping out over the counter
		L.poly([384, 84, 448, 84, 452, 91, 380, 91], 1);
		L.lock = true;
		L.rect(380, 84, 72, 8, function (px, py) { var s = Math.floor((px - 380 + (py - 84) * 0.55) / 6) % 2; return s ? 0xf6ecdc : (py > 88 ? 0x8a3038 : 0xc8443e); });
		L.lock = false;
		for (x = 380; x < 452; x += 6) { L.rect(x, 91, 3, 2, Math.floor((x - 380) / 6) % 2 ? 0xe8dcca : 0xa83a3a); }
		// the roof and its sign
		L.rect(384, 80, 64, 4, 0x5a4a5a); L.rect(384, 80, 64, 1, 0xd8a468);
		L.rect(400, 72, 32, 8, 0x2e3a66); L.rect(400, 72, 32, 1, 0xe8c070); L.rect(400, 72, 1, 8, 0x9aa8d8);
		L.text("GOLF", 408, 74, 0xfff0c8, 1);
		// a menu board leaning by the door
		L.rect(450, 100, 7, 12, 0x2a2630); L.rect(451, 101, 5, 9, 0x3e4a44); L.rect(452, 103, 3, 1, 0xe8e0d0); L.rect(452, 105, 2, 1, 0xe8e0d0); L.px(453, 107, 0xf0c050);
		P.z = zG(112); cast(P, S, L, 112); P.put(L);
		// where the string of bulbs hangs along the awning
		S.bulbAt = [];
		for (k = 0; k < 9; k++) { S.bulbAt.push([383 + k * 8, 94 + (k % 2)]); P.z = zG(112); P.px(383 + k * 8, 94 + (k % 2), 0xb8b0a8); P.px(383 + k * 8, 93 + (k % 2), 0x5a4a50); }
		P.curve([380, 92, 412, 96, 452, 92], 0x5a4a50, 1);
	}
	// stone pines: tall bare trunks, flat dark crowns against the bright sky, gold where the sun is behind them
	function pines(P, S) {
		var list = [[8, 98, 92, 60, 1], [44, 100, 76, 52, 2], [-14, 104, 110, 46, 3], [466, 104, 70, 50, 4], [492, 100, 86, 56, 5]], k, p, L, x, y, cx, cy;
		for (k = 0; k < list.length; k++) {
			p = list[k];
			L = P.layer(p[0] - 40, Math.max(P.top, p[1] - p[2] - 26), 90, p[1] - Math.max(P.top, p[1] - p[2] - 26) + 2);
			cx = p[0] + (k % 2 ? 6 : -4); cy = p[1] - p[2];
			A.limb(L, [p[0], p[1], p[0] + (cx - p[0]) * 0.4 + 3, p[1] - p[2] * 0.5, cx, cy + 6], 4, 2.4, [0x241c22, 0x3a2c2a, 0x6a4a3a], { light: -1 });
			L.curve([cx, cy + 10, cx - 10, cy + 2, cx - 18, cy], 0x2a2024, 1);
			L.curve([cx, cy + 8, cx + 12, cy + 1, cx + 20, cy - 1], 0x2a2024, 1);
			(function (q, cx2, cy2) {
				var r = PX.rng(40 + q[4]), blobs = [], j, w = q[3];
				for (j = 0; j < 9; j++) { blobs.push([cx2 + (r() - 0.5) * w, cy2 - 4 + (r() - 0.5) * 9, w * (0.16 + r() * 0.12), 4 + r() * 3]); }
				var C = A.solid(L, [PINE[0], PINE[1], PINE[2]], function (Q) { Q.blobs(blobs, 1); }, { light: -1, ly: 1.4, hi: 1, lo: 2, keep: true });
				C.lock = true;
				C.rect(C.ox, C.oy, C.w, C.h, function (px, py) { var hh = hash(px, py >> 1, q[4]); return hh < 0.12 ? PINE[0] : hh > 0.94 ? PINE[3] : -1; });
				C.lock = false;
				C.edge(-1, -1, RIM, 0.8); C.edge(0, -1, 0xb89a58, 0.5);
				L.put(C);
			})(p, cx, cy);
			P.z = zG(p[1]);
			cast(P, S, L, p[1]);
			P.put(L);
		}
	}

	// ---------------------------------------------------------------- the windmill green
	function green(P, S) {
		var y0 = 150, end = GEND, k, x, y, s, l, rr, tw, g, c, u, L;
		P.z = zG(200);
		// the felt, flat and clean, darker where it meets the bricks
		P.rect(100, y0, 200, end - y0, function (px, py) {
			l = greenL(py); rr = greenR(py);
			if (px + 0.5 < l || px + 0.5 > rr) { return -1; }
			u = hash(px, py, 51);
			c = u < 0.05 ? FELT[1] : FELT[2];
			if (px + 0.5 - l < 1.5 || rr - px - 0.5 < 1.2) { c = FELT[1]; }
			return c;
		});
		// the brick border down both sides: bricks laid end to end, two to the width, lit on the top
		for (y = y0; y < end; y++) {
			s = sc(y); tw = Math.max(2, Math.round(1.6 + 2.4 * s)); g = 140 / (y - VPY + 6);
			for (k = 0; k < 2; k++) {
				x = k ? Math.round(greenR(y)) : Math.round(greenL(y)) - tw;
				P.rect(x, y, tw, 1, (function (side, xs, ww, gg) {
					return function (px, py) {
						var a = (px - xs) / ww, half = a < 0.5 ? 0 : 1, bi = Math.floor(gg / 0.06 + half * 0.5), f = gg / 0.06 + half * 0.5 - bi;
						if (Math.abs(a - 0.5) < 0.5 / ww && ww > 3) { return MORTAR; }
						if (f < 0.09) { return MORTAR; }
						c = BRICK[1 + ((hash(bi, half, side) * 2.99) | 0)];
						if (side === 1 && px === xs) { c = BRICK[3]; }
						if (side === 0 && px === xs + ww - 1) { c = BRICK[0]; }
						if (f > 0.85) { c = mix(c, 0x5a2a30, 0.35); }
						return c;
					};
				})(k, x, tw, g));
			}
		}
		// the near end of the green: the brick border across it, its face toward us in its own shade
		tw = Math.max(2, Math.round(1.6 + 2.4 * sc(end)));
		l = Math.round(greenL(end)) - tw; rr = Math.round(greenR(end)) + tw;
		P.rect(l, end, rr - l, tw + 3, function (px, py) {
			var row = py - end, bi;
			if (row >= tw) { return row === tw ? 0x5a2a30 : row === tw + 1 ? BRICK[0] : 0x6a3434; }
			bi = Math.floor((px - l) / 9 + (row * 2 >= tw ? 0.5 : 0));
			if (row === 0) { return BRICK[3]; }
			if ((px - l + (row * 2 >= tw ? 4 : 0)) % 9 === 0 || row * 2 === tw) { return MORTAR; }
			return BRICK[1 + ((hash(bi, row * 2 >= tw ? 1 : 0, 9) * 2.99) | 0)];
		});
		P.depth(100, y0, 200, end + tw + 4 - y0, function (px, py) { return zG(py); });
		// the cup: a white rim round a dark hole, the pin standing in it
		P.ellipse(CUPX + 0.5, CUPY + 0.5, 4.2, 1.8, 0xe8e4dc);
		P.ellipse(CUPX + 0.5, CUPY + 0.7, 3.3, 1.2, 0x16141e);
		P.px(CUPX - 3, CUPY, 0xfff8e8); P.px(CUPX + 3, CUPY + 1, 0xa8a0b0);
		P.z = zG(CUPY);
		L = P.layer(CUPX - 2, CUPY - 34, 6, 36);
		L.rect(CUPX, CUPY - 30, 1, 31, 0xe8e2d8); L.rect(CUPX + 1, CUPY - 30, 1, 31, 0x9a90a8); L.px(CUPX, CUPY - 31, 0xfff4c8);
		cast(P, S, L, CUPY + 1); P.put(L);
		// the hole's number on a little post at the near corner
		x = l - 9; y = end + 4;
		L = P.layer(x - 2, y - 22, 14, 24);
		L.rect(x + 4, y - 12, 2, 13, 0x6a5040); L.rect(x + 4, y - 12, 1, 13, 0xb89060);
		L.rect(x, y - 21, 10, 10, 0x2e3a66); L.rect(x + 1, y - 20, 8, 8, 0xf6ecd8); L.rect(x + 1, y - 20, 8, 1, 0xfffaf0); L.rect(x + 8, y - 20, 1, 8, 0xc8bcb0);
		L.text("7", x + 3, y - 19, 0xc8443e, 1);
		P.z = zG(y); cast(P, S, L, y); P.put(L);
	}

	// ---------------------------------------------------------------- the windmill
	// a face of the tower between screen columns xa..xb at the foot and xc..xd at the top, its foot row at each side
	function face(L, xa, xb, ya, yb, xc, xd, yt, cols, seed, shade) {
		var y, x, t, l, rr, fb, k, pl, c;
		L.rect(Math.min(xa, xc), yt, Math.max(xb, xd) - Math.min(xa, xc) + 1, Math.max(ya, yb) - yt + 1, function (px, py) {
			fb = ya + (yb - ya) * (px + 0.5 - xa) / Math.max(1, xb - xa);
			t = (py - yt) / Math.max(1, fb - yt);
			l = xc + (xa - xc) * t; rr = xd + (xb - xd) * t;
			if (py > fb || px + 0.5 < l || px + 0.5 > rr) { return -1; }
			// weatherboards: each lap a lit lower edge and a dark line under it, sloping with the foot of the face
			pl = (fb - py) ; k = Math.floor(pl / 4); pl = pl - k * 4;
			c = pl < 1 ? cols[0] : pl < 2 ? cols[2] : cols[1];
			if (hash(k, Math.floor(px / 9), seed) < 0.18 && pl >= 1) { c = shade ? cols[0] : cols[2]; }
			return c;
		});
	}
	function mill(P, S) {
		var L = P.layer(150, 66, 96, 100), k, y, x, w, t, a, C;
		// the plinth: stones round the foot, the left face in the sun
		// the tower: the left face lit, the front in its own shade, the right face darker still
		face(L, 170, 182, 156, 160, 176, 185, 104, [RED[2], RED[4], RED[3]], 3, false);
		face(L, 182, 210, 160, 160, 185, 207, 104, [RED[0], RED[2], RED[1]], 5, true);
		face(L, 210, 222, 160, 156, 207, 216, 104, [0x3a1a2c, RED[1], RED[0]], 7, true);
		// white corner boards
		L.line(182, 160, 185, 104, CREAM[3], 1); L.line(183, 160, 186, 104, CREAM[2], 1);
		L.line(210, 160, 207, 104, CREAM[1], 1);
		L.line(170, 156, 176, 104, CREAM[3], 1); L.line(222, 156, 216, 104, CREAM[0], 1);
		// a gallery round the tower halfway up: a lit deck edge and railing posts
		y = 128;
		L.rect(166, y, 62, 2, CREAM[1]); L.rect(166, y, 62, 1, CREAM[3]); L.rect(170, y + 2, 54, 1, RED[0]);
		for (x = 167; x < 228; x += 4) { L.rect(x, y - 6, 1, 6, x < 196 ? CREAM[2] : CREAM[1]); }
		L.rect(166, y - 7, 62, 1, CREAM[3]); L.rect(196, y - 7, 32, 1, CREAM[1]);
		L.rect(167, y + 1, 2, 3, CREAM[0]); L.rect(225, y + 1, 2, 3, CREAM[0]);
		// the door on the lit face, with its step
		L.poly([172, 157, 172, 141, 174, 139, 178, 139, 180, 141, 180, 158], CREAM[3]);
		L.poly([173, 157, 173, 142, 174, 140, 178, 140, 179, 142, 179, 158], 0x3c6a50);
		L.rect(173, 142, 1, 15, 0x6aa070); L.rect(176, 141, 1, 17, 0x2c5040); L.px(178, 150, 0xf0c050);
		L.rect(170, 157, 12, 2, 0xb8a898); L.rect(170, 157, 12, 1, 0xf0e0c0);
		// a small window up the front, its shutters open
		L.rect(191, 112, 10, 11, CREAM[2]); L.rect(192, 113, 8, 9, 0x2a2842); L.rect(196, 113, 1, 9, CREAM[1]); L.rect(192, 117, 8, 1, CREAM[1]);
		L.rect(193, 114, 2, 2, 0x8aa0c8); L.px(193, 114, 0xd8e4f0);
		L.rect(187, 112, 3, 11, 0x2c5a4a); L.rect(202, 112, 3, 11, 0x24483e); L.rect(187, 112, 1, 11, 0x4a7a5a);
		L.rect(190, 123, 12, 1, CREAM[3]);
		// the tunnel the ball goes through: a stone arch, dark inside, the far end lit
		L.rect(186, 146, 20, 14, function (px, py) {
			var dx = (px + 0.5 - 196) / 8, dy = (py + 0.5 - 151) / 6, d = dx * dx + (py < 151 ? dy * dy : 0);
			if (d > 1.45) { return -1; }
			if (d > 1) { return py < 152 && px < 196 ? 0xd8ccbc : 0xa89a9c; }
			if (Math.abs(px + 0.5 - 196) < 2.4 && py > 155) { return py > 157 ? FELT[2] : 0x6a8a52; }
			if (Math.abs(px + 0.5 - 196) < 3.4 && py > 154) { return 0x3a3a3a; }
			return py < 152 ? 0x120e1a : 0x1c1826;
		});
		for (k = 0; k < 5; k++) { a = Math.PI * (0.1 + 0.2 * k); L.px(Math.round(196 - Math.cos(a) * 9), Math.round(151 - Math.sin(a) * 7), 0x8a7a80); }
		// stones round the foot
		L.rect(168, 156, 56, 5, function (px, py) {
			var fb = px < 182 ? 156 + (px - 170) * 4 / 12 : px > 210 ? 160 - (px - 210) * 4 / 12 : 160;
			if (py > fb || py < fb - 4 || px < 169 || px > 223 || (px > 185 && px < 207 && py > 154)) { return -1; }
			return (px + (py > fb - 2 ? 3 : 0)) % 6 === 0 ? 0x6a6070 : py < fb - 2 ? (px < 182 ? 0xd8c4a8 : 0xa89a98) : (px < 182 ? 0xb8a490 : 0x8a7e88);
		});
		// the cap: a shingled bonnet, lit on the left, with a white board round its foot and a gold finial
		C = A.solid(null, [SLATE[1], SLATE[2], SLATE[3]], function (Q) {
			var j, ys, hw, pts = [];
			for (j = 0; j <= 24; j++) { ys = 105 - j; hw = 27 * Math.pow(Math.max(0, 1 - Math.pow(j / 24, 1.9)), 0.6); pts.push(196 - hw, ys); }
			for (j = 24; j >= 0; j--) { ys = 105 - j; hw = 27 * Math.pow(Math.max(0, 1 - Math.pow(j / 24, 1.9)), 0.6); pts.push(196 + hw, ys); }
			Q.poly(pts, 1);
		}, { light: -1, ly: 1, hi: 2, lo: 3, w: 70, h: 34, x: 160, y: 76 });
		C.lock = true;
		C.rect(160, 76, 70, 34, function (px, py) {
			var u = (px + 0.5 - 196) / 27, row = Math.floor((105 - py) / 3), off = row % 2 ? 2 : 0, cur = C.get(px, py), lit = u < -0.3 + (105 - py) * 0.01, sh = u > 0.45;
			if (cur === SLATE[3] || cur === SLATE[1]) { return ((105 - py) % 3 === 0) ? (cur === SLATE[3] ? SLATE[2] : SLATE[0]) : -1; }
			if ((105 - py) % 3 === 0) { return sh ? SLATE[0] : SLATE[1]; }
			if ((Math.floor((px + off) / 4)) % 2 === 0 && (px + off) % 4 === 0) { return SLATE[1]; }
			return lit ? SLATE[3] : sh ? SLATE[1] : SLATE[2];
		});
		C.lock = false;
		C.edge(-1, -1, SLATE[4], 0.9); C.edge(0, -1, 0xf2c070, 0.6);
		L.put(C);
		L.rect(170, 104, 52, 2, CREAM[2]); L.rect(170, 104, 26, 1, CREAM[3]); L.rect(196, 105, 26, 1, CREAM[0]);
		L.rect(195, 75, 2, 6, 0xb08a48); L.circle(196, 76, 1.6, 0xf2c870); L.px(195, 75, 0xfff2c0);
		// the axle housing where the sails' shaft comes out of the cap
		L.rect(192, 96, 8, 7, 0x3a3044); L.rect(193, 96, 6, 2, 0x6a5a68); L.rect(192, 96, 1, 7, 0x8a7068);
		P.z = Z_MILL;
		cast(P, S, L, function (px) { return px < 182 ? 156 + (px - 170) * 4 / 12 : px > 210 ? 160 - (px - 210) * 4 / 12 : 160; });
		P.put(L);
		S.gullAt = [205, 84];
	}

	// ---------------------------------------------------------------- near things
	// A tall frame shows more of the course in front: the next hole, a long green across the picture with a rubber mat to
	// tee off from at its far end, and a scorecard dropped on the grass.
	function nextHole(P, S) {
		var y0 = 298, y1 = 336, k, x, y, L;
		function lx(py) { return 112 - (py - y0) * 0.4; }
		function rx(py) { return 420 + (py - y0) * 0.5; }
		P.rect(80, y0 - 4, 380, y1 - y0 + 12, function (px, py) {
			var l = lx(py), rr = rx(py), row, bi;
			if (py < y0 - 3 || py > y1 + 6) { return -1; }
			if (px + 0.5 < l - 5 || px + 0.5 > rr + 5) { return -1; }
			if (py >= y0 && py < y1 && px + 0.5 >= l && px + 0.5 <= rr) { return hash(px, py, 52) < 0.05 ? FELT[1] : (px + 0.5 - l < 1.5 || py === y0) ? FELT[1] : FELT[2]; }
			if (py < y0) {
				// the far border: the tops of the bricks lit, end to end
				return py === y0 - 3 ? BRICK[3] : ((px + (py === y0 - 1 ? 4 : 0)) % 9 === 0 ? MORTAR : BRICK[1 + ((hash(px / 9 | 0, py, 4) * 2.99) | 0)]);
			}
			if (py >= y1) {
				// the near border: its top lit, its face toward us in shade
				row = py - y1; bi = Math.floor((px + (row > 3 ? 5 : 0)) / 10);
				if (row === 0) { return BRICK[3]; }
				if (row === 6) { return 0x5a2a30; }
				if (row === 3 || (px + (row > 3 ? 5 : 0)) % 10 === 0) { return MORTAR; }
				return BRICK[(hash(bi, row > 3 ? 1 : 0, 6) * 2.99) | 0];
			}
			// the ends
			return px + 0.5 < l ? (px + 0.5 < l - 4 ? BRICK[3] : BRICK[2]) : (px + 0.5 > rr + 4 ? BRICK[0] : BRICK[1]);
		});
		P.depth(80, y0 - 4, 380, y1 - y0 + 12, function (px, py) { return zG(py); });
		// the rubber tee mat at the right end, its number painted on, a ball waiting on it
		for (y = 304; y < 330; y++) { x = 346 + (y - 304) * 0.2; P.rect(x, y, 26, 1, function (px, py) { return py === 304 || px === Math.round(346 + (py - 304) * 0.2) ? 0x4a4a52 : hash(px, py, 8) < 0.2 ? 0x3a3a42 : 0x2e2e36; }); }
		P.text("8", 362, 310, 0xe8dcc8, 1);
		P.z = zG(320);
		P.circle(354, 318, 1.8, 0xe8e2de); P.px(353, 317, 0xfff4cc); P.rect(354, 319, 2, 1, 0xa8a0bc);
		// the cup at the near left end
		P.ellipse(140.5, 318.5, 4.6, 2, 0xe8e4dc); P.ellipse(140.5, 318.8, 3.6, 1.4, 0x16141e);
		// the scorecard and a stub of pencil on the grass in front
		P.z = zG(356);
		P.poly([300, 352, 326, 348, 330, 361, 304, 365], 0xf6f0e0);
		P.line(300, 352, 326, 348, 0xfffcf4); P.line(304, 365, 330, 361, 0xb8b0b0);
		for (k = 0; k < 4; k++) { P.line(303 + k * 0.6, 355 + k * 2.4, 326 + k * 0.6, 351 + k * 2.4, 0xa8b4c8); }
		P.rect(307, 352, 8, 1, 0x2e3a66); P.px(318, 354, 0xc8443e); P.px(321, 356, 0x2a2630);
		P.line(334, 362, 346, 358, 0xe8b040, 1); P.px(334, 362, 0x3a3030); P.px(346, 358, 0xf4a8a0);
		// marigolds and lavender in a bed along the bottom
		for (k = 0; k < 220; k++) {
			x = (k * 37) % 480 + hash(k, 1, 2) * 9; y = 372 + hash(k, 2, 2) * 32;
			if (y > P.bot - 1) { continue; }
			P.z = zG(y);
			if (k % 3) { P.rect(x, y, 2, 2, k % 2 ? 0xf08a2a : 0xf0c040); P.px(x + 1, y, 0xffe080); P.px(x, y + 2, 0x2e4a2a); }
			else { P.line(x, y + 4, x + 1, y - 3, 0x8a78c8, 1); P.px(x + 1, y - 3, 0xb4a4e8); P.px(x, y + 4, 0x3a5a30); }
		}
	}
	function near(P, S) {
		var bot = P.bot, top = P.top, k, L, x, y, r = PX.rng(71);
		if (bot > 295) { nextHole(P, S); }
		// the putter dropped on the grass beside the sleeper
		L = P.layer(296, 216, 50, 14);
		L.line(302, 223, 336, 228, 0xb8bcc8, 1); L.line(303, 222, 336, 227, 0xf0f0f4, 1);
		L.rect(298, 221, 7, 3, 0x2a2630); L.rect(298, 221, 7, 1, 0x5a5462); L.rect(304, 222, 1, 2, 0xc8443e);
		L.rect(335, 226, 8, 3, 0x8a90a0); L.rect(335, 226, 8, 1, 0xf4f4f8); L.rect(341, 226, 2, 3, 0x5a6070);
		P.z = zG(229); cast(P, S, L, 229); P.put(L);
		// a lemonade bottle and a folded newspaper by the sleeper's head
		L = P.layer(372, 196, 30, 22);
		A.solid(L, [0x5a9070, 0x8ac4a0, 0xd8f4e0], function (Q) { Q.rect(380, 202, 4, 11, 1); Q.rect(381, 199, 2, 3, 1); }, { light: -1, w: 30, h: 22, x: 372, y: 196 });
		L.rect(381, 198, 2, 1, 0xe8c070); L.rect(380, 206, 4, 3, 0xf0e8d0); L.px(380, 206, 0xfffff0);
		L.poly([386, 212, 398, 210, 400, 213, 388, 215], 0xe8e2d6); L.line(386, 212, 398, 210, 0xfffaf0); L.line(389, 213, 397, 212, 0xa8a4a8); L.line(390, 214, 396, 213, 0xb8b2b4);
		P.z = zG(214); cast(P, S, L, 214); P.put(L);
		// the near grass is a little longer: tufts along the bottom and against the brick border
		P.z = zG(bot);
		A.tufts(P, { x0: -4, x1: 484, y: function (xx) { return bot - 2 - hash(xx | 0, 3, 3) * 10; }, n: 70, h: [5, 12], cols: [0x4a6e30, GRASS[1], GRASS[2], 0x3a5a2c], seed: 5, lean: 0.2 });
		// marigolds in a bed in the near left corner, deep in the pines' shade
		for (k = 0; k < 18; k++) {
			x = 8 + r() * 70; y = bot - 22 + r() * 16; P.z = zG(y);
			P.rect(x, y, 2, 2, r() < 0.5 ? 0xf08a2a : 0xf0c040); P.px(x, y + 2, 0x2e4a2a); P.px(x + 1, y, 0xffe080);
		}
		// the near pine's branch coming in at the top left, very dark against the sun, gold along its upper edges
		L = P.layer(0, top, 150, 60 - top);
		L.curve([-4, top + 30, 30, 20, 70, 8, 104, 0], PINE[0], function (t) { return 6 - t * 4.5; });
		L.curve([30, 20, 44, 34, 60, 40], PINE[0], 2);
		L.curve([70, 8, 84, 22, 100, 26], PINE[0], 2);
		L.lock = true; L.rect(0, top, 150, 60 - top, function (px, py) { return hash(px, py >> 1, 3) < 0.2 ? 0x2a2024 : -1; }); L.lock = false;
		L.edge(0, -1, 0x8a6040, 0.8);
		P.z = 250;
		P.put(L);
		S.boughs = [];
		var clumps = [[6, 2, 50, 24], [44, 26, 40, 20], [84, 14, 40, 20], [20, -16, 44, 24]];
		for (k = 0; k < clumps.length; k++) {
			(function (c, kk) {
				var B = A.solid(null, [PINE[0], PINE[1], PINE[2]], function (Q) {
					var rr = PX.rng(80 + kk), j, list = [];
					for (j = 0; j < 7; j++) { list.push([c[0] + (rr() - 0.5) * c[2], c[1] + (rr() - 0.5) * c[3] * 0.6, c[2] * (0.18 + rr() * 0.1), c[3] * (0.22 + rr() * 0.12)]); }
					Q.blobs(list, 1);
				}, { light: -1, ly: 1.4, hi: 1, lo: 2, keep: true, x: c[0] - c[2], y: c[1] - c[3], w: c[2] * 2, h: c[3] * 2 });
				B.lock = true;
				B.rect(B.ox, B.oy, B.w, B.h, function (px, py) { var hh = hash(px, py, 90 + kk); return hh < 0.18 ? PINE[0] : -1; });
				B.lock = false;
				B.edge(-1, -1, RIM, 0.85); B.edge(0, -1, 0xc09450, 0.6);
				S.boughs.push(P.sprite(B.trim()));
			})(clumps[k], k);
		}
	}

	// ---------------------------------------------------------------- the sleeper
	// Lying on their back on the grass, head to the right, seen from the side and a little above: the light comes from
	// behind them on the left, so the tops of things are lit, the sides toward us are in shade. Sprite pixels; the grass is
	// row SLG.
	var LIM = { light: -1, ly: 0.9, hi: 1, lo: 2 };
	function legs(Q, tip) {
		var kx = 26 + tip, ky = 13 + Math.abs(tip) * 0.3;
		// the far leg lies straight along the grass
		A.limb(Q, [42, 31.5, 26, 32.5, 11, 32.5], 6.6, 3.8, [0x7a4648, 0xa66a58, 0xc88a6c], LIM);
		A.limb(Q, [44, 31, 30, 32.5], 8, 6.6, [NAVY[0], NAVY[1], NAVY[1]], LIM);
		A.limb(Q, [12, 32.5, 9, 32.5], 4.2, 4.2, [0x6a2030, SOCK[0], SOCK[1]], LIM);
		// its shoe, toes up
		A.solid(Q, [SHOE[0], SHOE[1], SHOE[2]], function (L) { L.poly([3, 35, 3, 28, 5, 25, 8, 25, 9, 29, 9, 35], 1); }, LIM);
		Q.rect(3, 34, 7, 1, 0x8c8aa4); Q.px(6, 27, 0xc8443e); Q.px(6, 29, 0xc8443e);
		// the near leg, knee up: thigh, shin, a red sock, the shoe flat on the grass
		A.limb(Q, [41, 28, kx, ky, 18.5, 31], 7, 4, SKIN, LIM);
		A.limb(Q, [44, 29, 37.5, 22, kx + 4.5, ky + 5], 9, 7.2, NAVY, LIM);
		A.limb(Q, [19.6, 28.5, 18.6, 31.5], 4.6, 4.4, [SOCK[0], SOCK[1], SOCK[2]], LIM);
		A.solid(Q, [SHOE[0], SHOE[1], SHOE[2]], function (L) { L.poly([22, 31, 22, 35, 9, 35, 9, 33, 12, 31.5], 1); }, LIM);
		Q.rect(9, 35, 14, 1, 0x7a7894); Q.px(14, 32, 0xc8443e); Q.px(16, 32, 0xc8443e); Q.px(12, 33, 0xfffcf4);
		// the turn-ups of the shorts
		Q.line(kx + 4, ky + 3, kx + 7, ky + 7, NAVY[2], 1);
	}
	function torso(Q, br) {
		var b = br;
		// the shirt: a rounded body lying along the grass, the chest highest, lit along the top
		A.solid(Q, SHIRT, function (L) {
			L.poly([40, 35, 40, 28, 44, 25 - b * 0.4, 50, 22 - b, 57, 20 - b, 64, 20 - b, 70, 21.5, 74, 24, 76, 28, 76, 33, 74, 35], 1);
		}, { light: -1, ly: 1, hi: 1, lo: 3 });
		// a seam down the middle of the shirt front, buttons, a fold across the stomach
		Q.line(46, 25 - b, 70, 22, 0xb4cce4, 1);
		for (var k = 0; k < 4; k++) { Q.px(50 + k * 5, 23.6 - b - k * 0.25, 0xffffff); }
		Q.line(44, 30, 50, 28 - b, 0x7a90c0, 1);
		// the waistband and belt where the shorts begin
		Q.rect(40, 26, 3, 9, NAVY[1]); Q.rect(40, 26, 1, 9, NAVY[2]); Q.rect(41, 27, 1, 7, 0x6a4a30); Q.px(41, 29, 0xe8c070);
		// the collar
		A.solid(Q, [0xa8b8d0, 0xe8f4f8, 0xffffff], function (L) { L.poly([71, 22, 76, 23, 77, 27, 74, 26], 1); }, LIM);
		// the far hand lying on the stomach
		A.solid(Q, SKIN, function (L) { L.ellipse(53.5, 21.5 - b, 3, 2.2, 1); }, LIM);
		Q.px(52, 20 - b, SKIN[2]); Q.px(55, 22 - b, SKIN[0]);
	}
	function head(Q) {
		// the back of the head on the grass, dark hair, the neck, an ear; the face is under the hat
		A.limb(Q, [74, 28, 79, 28], 5, 5, SKIN, LIM);
		A.solid(Q, [0x2a1e22, 0x46302c, 0x6a4a3a], function (L) { L.ellipse(85, 30.5, 6.5, 5.2, 1); }, LIM);
		A.solid(Q, SKIN, function (L) { L.ellipse(84, 27.5, 6, 4.6, 1); }, LIM);
		Q.ellipse(83, 29.5, 1.5, 1.4, SKIN[0]); Q.px(82, 29, SKIN[2]);
		Q.rect(88, 31, 3, 2, 0x46302c);
	}
	// the straw hat over the face: tilt 0 pushed up a little, 1 resting, 2 tipped low
	function hat(Q, tilt) {
		var ox = 85 - tilt * 0.8, oy = 21 + tilt * 0.6, a = -0.18 + tilt * 0.09, ca = Math.cos(a), sa = Math.sin(a);
		function T(u, v) { return [ox + u * ca - v * sa, oy + u * sa + v * ca]; }
		function poly(list) { var out = [], k, q; for (k = 0; k < list.length; k += 2) { q = T(list[k], list[k + 1]); out.push(q[0], q[1]); } return out; }
		// the brim lying over the face, its far edge raised, then the crown standing up off it
		A.solid(Q, STRAW, function (L) { L.poly(poly([-11, 1, -9, -1.5, -4, -2.6, 4, -2.6, 9, -1.5, 11.5, 1, 9, 3, 0, 3.6, -9, 3]), 1); }, { light: -1, ly: 1, hi: 1, lo: 2 });
		A.solid(Q, STRAW, function (L) { L.poly(poly([-5.5, -1, -5, -6.5, -3, -8.5, 3, -8.5, 5, -6.5, 5.5, -1]), 1); }, { light: -1, ly: 0.6, hi: 2, lo: 2 });
		// the dent in the crown, the band, the weave of the straw catching the sun
		var q = T(-2.6, -8.6), q2 = T(2.6, -8.6);
		Q.line(q[0], q[1] + 1, q2[0], q2[1] + 1, STRAW[0], 1);
		q = T(-5.4, -2.6); q2 = T(5.4, -2.6);
		Q.line(q[0], q[1], q2[0], q2[1], NAVY[1], 2);
		q = T(-5.4, -3.6); q2 = T(5.4, -3.6);
		Q.line(q[0], q[1], q2[0], q2[1], NAVY[2], 1);
		q = T(3.4, -2.8); Q.px(q[0], q[1], SOCK[1]);
		q = T(-9.5, 0.4); q2 = T(9, 0.2); Q.line(q[0], q[1], q2[0], q2[1], 0xd8b468, 1);
	}
	// the near arm: shoulder to elbow to hand. pose 0, 1: resting (hands folded, breathing out and in), 2 .. 4 lifting to the
	// hat brim
	var ARMS = [[[71, 26], [63, 33.5], [54, 23]], [[71, 26], [63, 33.5], [54, 22]], [[71, 26], [63.5, 31], [60, 21]], [[71, 26], [65, 27.5], [67, 20]], [[71, 25.5], [65.5, 23.5], [74.5, 23]]];
	function arm(Q, pose) {
		var p = ARMS[pose], s = p[0], e = p[1], h = p[2];
		A.limb(Q, [s[0], s[1], e[0], e[1], h[0], h[1]], 4.2, 3.2, SKIN, LIM);
		// the short sleeve
		A.limb(Q, [s[0] + 1, s[1] - 1, s[0] + (e[0] - s[0]) * 0.5, s[1] + (e[1] - s[1]) * 0.5], 5.6, 5, SHIRT, LIM);
		// the hand: folded over the other one at rest, open at the brim
		A.solid(Q, SKIN, function (L) { L.ellipse(h[0] - 0.5, h[1], 2.6, 2.1, 1); }, LIM);
		if (pose < 2) { Q.px(h[0] - 2, h[1] - 1, SKIN[2]); Q.px(h[0] - 1, h[1] + 1, SKIN[0]); Q.px(h[0] + 1, h[1] + 1, SKIN[0]); }
		else { Q.px(h[0] + 1, h[1] - 2, SKIN[1]); Q.px(h[0] + 2, h[1] - 1, SKIN[1]); }
	}
	function sleeper(P, S) {
		var k, U;
		function part(fn) { var Q = new PX.Surface(SLW, SLH, SLX, SLY), sp; fn(Q); return Q; }
		// each part is painted in the sprite's own pixels, then moved to where the sleeper lies
		function sprite(fn) { var Q = new PX.Surface(SLW, SLH, 0, 0); fn(Q); return Q; }
		S.slLegs = [P.sprite(sprite(function (Q) { legs(Q, 0); }).trim()), P.sprite(sprite(function (Q) { legs(Q, -2); }).trim())];
		S.slTorso = [P.sprite(sprite(function (Q) { torso(Q, 0); }).trim()), P.sprite(sprite(function (Q) { torso(Q, 1); }).trim())];
		S.slHead = P.sprite(sprite(head).trim());
		S.slHat = [];
		for (k = 0; k < 3; k++) { (function (kk) { S.slHat.push(P.sprite(sprite(function (Q) { hat(Q, kk); }).trim())); })(k); }
		S.slArm = [];
		for (k = 0; k < ARMS.length; k++) { (function (kk) { S.slArm.push(P.sprite(sprite(function (Q) { arm(Q, kk); }).trim())); })(k); }
		// the long shadow they throw on the grass, from the whole figure at rest: painted in the sprite's own pixels like
		// the parts, then moved to where the sleeper lies
		U = new PX.Surface(SLW, SLH, 0, 0);
		legs(U, 0); torso(U, 0); head(U); hat(U, 1); arm(U, 0);
		U.ox = SLX; U.oy = SLY;
		cast(P, S, U, SLROW, 2);
		// the grass pressed flat under them: a darker line along where they lie
		P.z = zG(SLROW);
		P.rect(SLX + 2, SLROW - 1, 92, 2, function (px, py) { return ground(P, px, py) ? mix(P.get(px, py), 0x3a4a3a, py === SLROW ? 0.35 : 0.2) : -1; });
	}

	// ---------------------------------------------------------------- shadows on the ground
	function shadows(P, S) {
		var sh = S.sh, top = P.top, x, y, i, j, c, list, v;
		// close the pinholes a cast leaves and the slits between railings and laths, so that each shadow is one clean
		// shape: a gap of up to two pixels across or down between shadow is shadow too
		for (y = COURSE + 1; y < P.bot - 2; y++) {
			for (x = 1; x < AW - 2; x++) {
				i = (y - top) * AW + x;
				if (sh[i]) { continue; }
				v = sh[i - 1] && (sh[i + 1] || sh[i + 2]) ? sh[i - 1] : sh[i - AW] && (sh[i + AW] || sh[i + AW * 2]) ? sh[i - AW] : 0;
				if (v) { sh[i] = v; }
			}
		}
		for (y = COURSE; y < P.bot; y++) {
			for (x = 0; x < AW; x++) {
				i = (y - top) * AW + x;
				if (!sh[i] || !ground(P, x, y)) { continue; }
				j = i * 3; c = P.c[j] << 16 | P.c[j + 1] << 8 | P.c[j + 2];
				c = shadeCol(c);
				P.c[j] = c >> 16 & 255; P.c[j + 1] = c >> 8 & 255; P.c[j + 2] = c & 255;
			}
		}
		// where those shadows lie under the sleeper and the balls, the things drawn there each frame are shaded too
		list = [];
		for (y = 150; y < SY1 && y < P.bot; y++) { for (x = SX0; x < SX1; x++) { i = (y - top) * AW + x; if (sh[i] === 1) { list.push(i); } } }
		S.figSh = new Int32Array(list);
	}

	// ---------------------------------------------------------------- the sails
	// One frame of the four sails turned by rot radians (anticlockwise), on a sprite 2 BC square with the hub in its
	// middle. Each sail: a red stock from the hub, and a lattice of white laths on its trailing side.
	var SW = 12, SR0 = 11;
	function sails(Q, rot) {
		var k, a, dx, dy, px2, py2, j, r, s, c = BC, sx = -0.71, sy = -0.71, lit;
		for (k = 0; k < 4; k++) {
			a = rot + k * Math.PI / 2; dx = Math.cos(a); dy = -Math.sin(a); px2 = Math.sin(a); py2 = Math.cos(a);
			// the cross bars, then the laths along the sail
			for (j = 0; j <= 9; j++) {
				r = SR0 + j * (BR - SR0) / 9;
				Q.line(c + dx * r, c + dy * r, c + dx * r + px2 * SW, c + dy * r + py2 * SW, CREAM[2], 1);
			}
			Q.line(c + dx * SR0 + px2 * SW, c + dy * SR0 + py2 * SW, c + dx * BR + px2 * SW, c + dy * BR + py2 * SW, CREAM[3], 1);
			Q.line(c + dx * SR0 + px2 * SW * 0.5, c + dy * SR0 + py2 * SW * 0.5, c + dx * BR + px2 * SW * 0.5, c + dy * BR + py2 * SW * 0.5, CREAM[1], 1);
			// the stock, its edge toward the sun lit
			lit = px2 * sx + py2 * sy < 0 ? 1 : -1;
			Q.line(c + dx * 4, c + dy * 4, c + dx * (BR + 2), c + dy * (BR + 2), RED[1], 2);
			Q.line(c + dx * 5 - px2 * 0.8 * lit, c + dy * 5 - py2 * 0.8 * lit, c + dx * (BR + 2) - px2 * 0.8 * lit, c + dy * (BR + 2) - py2 * 0.8 * lit, RED[3], 1);
		}
		// the hub and its four bolts
		Q.circle(c, c, 5.4, SLATE[0]);
		Q.circle(c - 0.4, c - 0.4, 3.6, SLATE[2]);
		Q.circle(c - 0.8, c - 0.8, 1.6, SLATE[3]);
		for (k = 0; k < 4; k++) { a = rot + k * Math.PI / 2 + Math.PI / 4; Q.px(Math.round(c + Math.cos(a) * 4.2 - 0.5), Math.round(c - Math.sin(a) * 4.2 - 0.5), CREAM[3]); }
	}
	// The same four sails as solid shapes, for the shadow they throw: so far from the ground the laths' shadows run
	// together into one.
	function sailMask(Q, rot) {
		var k, a, dx, dy, px2, py2, c = BC;
		for (k = 0; k < 4; k++) {
			a = rot + k * Math.PI / 2; dx = Math.cos(a); dy = -Math.sin(a); px2 = Math.sin(a); py2 = Math.cos(a);
			Q.poly([c + dx * SR0, c + dy * SR0, c + dx * SR0 + px2 * SW, c + dy * SR0 + py2 * SW, c + dx * BR + px2 * SW, c + dy * BR + py2 * SW, c + dx * BR, c + dy * BR], 1);
			Q.line(c + dx * 4, c + dy * 4, c + dx * (BR + 2), c + dy * (BR + 2), 1, 2);
		}
		Q.circle(c, c, 5.4, 1);
	}
	// The ground the sails' shadows can reach.
	var SX0 = 136, SX1 = 374, SY0 = BGY, SY1 = 264;
	function sailSteps(from, to) {
		return function (P, S) {
			var k, sp, Q, m, w, x, y, h, sx, sy, ix, iy, fx, fy, cov, ti, full, top = P.top, ox = HUBX - BC, oy = HUBY - BC;
			P.z = Z_SAIL;
			if (!S.sail) { S.sail = []; S.sailSh = []; }
			for (k = from; k < to; k++) {
				sp = (function (rot) { return P.sprite(BC * 2, BC * 2, function (Q2) { sails(Q2, rot); }); })(k / NF * Math.PI / 2);
				S.sail[k] = sp;
				// The shadow of this frame on the ground: for each pixel of ground, the point of the sails' plane that the sun
				// lines up with it. Where that point is mostly inside the sails the ground is in shade: one solid darker tone
				// with a clean edge.
				Q = new PX.Surface(BC * 2, BC * 2, 0, 0); sailMask(Q, k / NF * Math.PI / 2); m = Q.m; w = Q.w; full = [];
				for (y = SY0; y < SY1 && y < P.bot; y++) {
					h = (y - BGY) / KY; sy = BGY - h - oy - 0.5;
					if (sy < -1 || sy > w) { continue; }
					iy = Math.floor(sy); fy = sy - iy;
					for (x = SX0; x < SX1; x++) {
						sx = x - KX * h - ox - 0.5;
						if (sx < -1 || sx > w) { continue; }
						ix = Math.floor(sx); fx = sx - ix;
						cov = (iy >= 0 && ix >= 0 && m[iy * w + ix] ? (1 - fx) * (1 - fy) : 0) +
							(iy >= 0 && ix + 1 < w && m[iy * w + ix + 1] ? fx * (1 - fy) : 0) +
							(iy + 1 < w && ix >= 0 && m[(iy + 1) * w + ix] ? (1 - fx) * fy : 0) +
							(iy + 1 < w && ix + 1 < w && m[(iy + 1) * w + ix + 1] ? fx * fy : 0);
						if (cov < 0.5) { continue; }
						ti = (y - top) * AW + x;
						if (S.sh[ti] || !ground(P, x, y)) { continue; }
						full.push(ti);
					}
				}
				S.sailSh[k] = new Int32Array(full);
			}
			if (to >= NF) { S.sh = null; }
		};
	}

	// ---------------------------------------------------------------- small sprites
	var GULL = { w: 0xfaf6ee, W: 0xffffff, s: 0xc8c4cc, g: 0x9aa0b4, G: 0x6c7088, k: 0x2a2630, y: 0xf0c040, r: 0xd04a3a, p: 0xe89a8a, e: 0x1a1820, o: 0xf6d8a0 };
	var SPAR = { e: 0x1a1418, b: 0x6a4630, B: 0x9a6a40, l: 0xd8a868, c: 0xe8d8c0, d: 0x3a2a24, k: 0x2a2228, w: 0xf4ecdc, y: 0xc8a050 };
	function smallSprites(P, S) {
		// a herring gull standing on the cap: white head and body, grey back, black wing tips, yellow bill; lit along its
		// top from behind
		S.gull = {
			stand: P.sprite([
				"..........oo...",
				".........owwy..",
				"........wwwwyr.",
				"........wwew...",
				".......wwww....",
				"..oogggwwww....",
				".kGGgggswww....",
				"kkGGGggswws....",
				"..kGGggssss....",
				"......ss.p.....",
				".......p.p.....",
				"......pp.pp...."], GULL),
			look: P.sprite([
				"........oo.....",
				".......owwo....",
				"......ryywwo...",
				".......wewww...",
				"........wwww...",
				"..oogggwwww....",
				".kGGgggswww....",
				"kkGGGggswws....",
				"..kGGggssss....",
				"......ss.p.....",
				".......p.p.....",
				"......pp.pp...."], GULL),
			caw: P.sprite([
				"...........o.y.",
				"..........owwyr",
				".........wwwy..",
				"........wwewy..",
				".......wwww....",
				"..oogggwwww....",
				".kGGgggswww....",
				"kkGGGggswws....",
				"..kGGggssss....",
				"......ss.p.....",
				".......p.p.....",
				"......pp.pp...."], GULL),
			fly: [P.sprite([
				"oo...........",
				".ggo.........",
				"..ggo....oo..",
				"...ggwwwwwwy.",
				"kGGgsswwwe...",
				"......ss.....",
				"............."], GULL), P.sprite([
				".............",
				".............",
				".........oo..",
				"ooggwwwwwwwy.",
				"kGGGgsswwe...",
				".............",
				"............."], GULL), P.sprite([
				".............",
				".............",
				".........oo..",
				"...ggwwwwwwy.",
				"kGGgsswwwe...",
				"..ggg........",
				".kk.........."], GULL)]
		};
		// a house sparrow: brown back with dark streaks, a grey crown, pale belly
		S.spar = {
			stand: P.sprite(["...ll..", "..BBBk.", ".dBbBey", "BdbBBc.", "bdbbcc.", ".b.cc..", "..d.d.."], SPAR),
			peck: P.sprite([".......", ".......", "..llB..", ".BBbBB.", "BdbBBek", "bdbbccy", "..d.d.."], SPAR),
			look: P.sprite(["...ll..", "..kBBB.", "ykeBb..", ".cBBbdB", ".ccbbdb", "..cc.b.", "..d.d.."], SPAR),
			hop: P.sprite(["...ll..", "..BBBk.", ".dBbBey", "BdbBBc.", "bdbbcc.", ".b.....", "......."], SPAR),
			fly: [P.sprite(["l.....l", ".BB.BB.", "..bBek.", "..bcc.y", "......."], SPAR), P.sprite([".......", ".......", "BBbBBek", "..bccy.", "..B.B.."], SPAR)]
		};
		// a golf ball: lit on its rim toward the sun, its face toward us in shade
		S.ball = P.sprite([".ab.", "abbc", "bbcc", ".cc."], { a: 0xfff4cc, b: 0xe8e2de, c: 0xa8a0bc });
		S.ballLow = P.sprite(["abbc", ".cc."], { a: 0xfff4cc, b: 0xe8e2de, c: 0xa8a0bc });
		// the flag on the pin: three frames of it lifting in the breeze
		S.flag = [P.sprite(["rr.....", "rRRr...", "rRRRRr.", "rRRr...", "rr....."], { r: 0xc8443e, R: 0xf07050 }),
			P.sprite(["rrr....", "rRRRr..", "rRRRRRr", "rRRRr..", "rr....."], { r: 0xc8443e, R: 0xf07050 }),
			P.sprite(["rrrr...", "rRRRRr.", "rRRRRRr", "rRRrr..", "r......"], { r: 0xc8443e, R: 0xf07050 })];
		// bunting: five colours, three ways of lifting
		var BC2 = [[0xc8443e, 0xf07050], [0xe8b030, 0xffe070], [0x3a62b0, 0x6a9ae0], [0xe8e0d0, 0xffffff], [0x3a9a8a, 0x70d0b8]], k, j;
		S.flagB = [];
		for (k = 0; k < 5; k++) {
			S.flagB.push([]);
			for (j = 0; j < 3; j++) {
				S.flagB[k].push(P.sprite(j === 0 ? ["dll", "dl.", ".d."] : j === 1 ? ["dlll", "dll.", ".d.."] : ["dlll", ".dll", "..d."], { d: BC2[k][0], l: BC2[k][1] }));
			}
		}
		// a sailing boat far out
		S.boat = P.sprite(["...w...", "..ww...", ".www...", "wwwwg..", "kkkkkk.", ".kkkk.."], { w: 0xfff4dc, g: 0xd8c8b0, k: 0x3a4a6a });
		// clouds, lit from the left and the low sun
		S.clouds = [
			P.sprite(A.cloud(null, 0, 0, 50, 12, [0xb89cac, 0xecd0ba, 0xfff2d6], 3, { light: -1 }).trim()),
			P.sprite(A.cloud(null, 0, 0, 34, 9, [0xb89cac, 0xecd0ba, 0xfff2d6], 5, { light: -1 }).trim()),
			P.sprite(A.cloud(null, 0, 0, 26, 7, [0xa89cb4, 0xd8c8c0, 0xf8e8d4], 8, { light: -1 }).trim())
		];
		// colours that moving shadows and lights make, so the palette keeps them
		S.swatch = P.sprite(48, 4, function (Q) {
			var list = [FELT[2], FELT[1], GRASS[0], GRASS[1], GRASS[2], GRASS[3], BRICK[1], BRICK[2], BRICK[3], SHIRT[1], SHIRT[2], SHOE[2], SOCK[1], SKIN[1], SKIN[2], STRAW[1], STRAW[2], NAVY[1], 0xe8e2de], k2;
			for (k2 = 0; k2 < list.length; k2++) { Q.px(k2 * 2, 0, shadeCol(list[k2])); Q.px(k2 * 2 + 1, 0, shadeCol(list[k2])); }
		});
	}
	function lights(P, S) {
		var k;
		S.bulbs = [];
		for (k = 0; k < S.bulbAt.length; k++) {
			(function (b) {
				S.bulbs.push(P.light({ col: 0xffcc78, k: 0.55, levels: 2, blend: true, soft: 0.3 }, function (Q) { Q.glow(b[0] + 0.5, b[1] + 1.5, 6, 5, 0xffffff, 1, 1.2); }));
			})(S.bulbAt[k]);
		}
		S.lamp = P.light({ col: 0xfff0b0, k: 0.6, levels: 3, blend: true, soft: 0.4 }, function (Q) { Q.glow(80, 106, 12, 8, 0xffffff, 1, 1.4); });
	}

	// ---------------------------------------------------------------- alive
	function start(R, S) {
		var r = R.rnd, life = R.life, ib = R.ib, k, j;
		var wind = FX.wind(R, { speed: 0.7, base: 0.3, gust: 0.8 });
		var BULB = R.col(0xfff2b8), Z_KIOSK = zG(112) + 1, SHT = R.table(shadeCol), base = R.base, sea = FX.ripples(R, { x0: -10, x1: 490, y0: HZ + 1, y1: WALL - 4, z: Z_SEA, n: 50, cols: [0x9cc0c4, 0xd8e4dc, 0x2c5c80], near: 6, speed: 0.6 });
		var glit = FX.ripples(R, { x0: -10, x1: 220, y0: HZ + 1, y1: WALL - 4, z: Z_SEA, n: 46, cols: [0xfff4cc, 0xffe8a8, 0xfffcf0], near: 5, speed: 1.4 });
		var motes = FX.motes(R, { x0: 0, y0: 90, x1: 480, y1: 250, n: 16, cols: [0xf0d890, 0xfff4c8], speed: 4, rise: 0.6 });
		var grass = FX.grass(R, { x0: -4, x1: 484, y: R.bot - 1, jitter: -10, n: Math.round(30 + 20 * life), h: [6, 13], cols: [0x4a6e30, GRASS[1], GRASS[2], GRASS[3]], z: 255, wind: wind, seed: 3, sway: 0.5 });
		var kerbGrass = FX.grass(R, { x0: 250, x1: 272, y: function (x) { return 170 + (x - 250) * 2.4; }, jitter: 30, n: 10, h: [3, 6], cols: [GRASS[1], GRASS[2]], z: zG(250), wind: wind, seed: 5, sway: 0.6 });
		var oCloud = { z: Z_CLOUD }, oSea = { z: Z_SEA }, oFar = { z: zG(100) }, oMill = { z: Z_MILL }, oSail = { z: Z_SAIL }, oSl = { z: zG(SLROW) }, oCup = { z: zG(CUPY) }, oBall = { z: 0 };
		var oGull = { z: Z_MILL, flip: false }, oGullL = { z: Z_MILL, flip: true }, oSpar = { z: 0, flip: false }, oNear = { z: 255 };
		var clouds = [{ x: 250, y: 18, v: 1.2 }, { x: 70, y: 34, v: 0.9 }, { x: 410, y: 10, v: 0.7 }];
		var spin = 0, frame = 0, boat = { x: 120 };
		// the sleeper
		var sl = { due: 9, tm: 0, on: false, hat: 1, creep: 14 + r() * 6, arm: 0, knee: 0 };
		var stirEvery = R.every(25, 40);
		// the gull on the cap: away, coming, on the roof, leaving
		var gull = { st: life > 0 ? "come" : "away", tm: 0, wait: 0, x: 520, y: 40, face: -1, act: 2, pose: "stand", stay: 50 + r() * 40 };
		if (life > 0) { gull.wait = 5; gull.st = "away"; }
		// the sparrow
		var spar = { st: "away", tm: 0, wait: 18, x: 0, y: 0, tx: 0, ty: 0, face: 1, hops: 0, hp: 0, pk: 0, pose: "stand", nudge: 0 };
		var sparEvery = R.every(40, 70);
		// a ball that sometimes rolls out of the windmill's tunnel and drops in the cup
		var roll = { on: false, s: 0, wait: 34, drop: -1 };
		var rollEvery = R.every(70, 130), flagJig = 0;
		// the kiosk's bulbs come on one by one, stay on a good while, and go off together
		var bulbs = { n: 0, st: "off", tm: 12, step: 0 };
		function sleeperStep(dt, t) {
			var a = sl.tm;
			sl.creep -= dt;
			if (sl.creep <= 0 && sl.hat > 0) { sl.hat--; sl.creep = 12 + r() * 8; }
			// the time to the next stir counts from the start of the last one, through the stir itself
			sl.due -= dt;
			if (!sl.on) {
				if (sl.due <= 0) { sl.on = true; sl.tm = 0; sl.due = 25 + r() * 15; }
				sl.arm = 0; sl.knee = 0;
				return;
			}
			sl.tm += dt; a = sl.tm;
			// lift the hand to the brim, tip the hat down, lay the hand back, the knee rocks, settle
			sl.arm = a < 0.2 ? 2 : a < 0.4 ? 3 : a < 1.5 ? 4 : a < 1.7 ? 3 : a < 1.9 ? 2 : 0;
			if (a >= 0.8 && sl.hat === 0) { sl.hat = 1; }
			if (a >= 0.95 && sl.hat < 2) { sl.hat = 2; sl.creep = 14 + r() * 8; }
			sl.knee = a > 2.1 && a < 2.9 ? 1 : 0;
			if (a > 3.6) { sl.on = false; }
		}
		function drawSleeper(t) {
			var br = Math.sin(t * 1.55) > 0.1 ? 1 : 0, s;
			s = S.slLegs[sl.knee]; R.spr(s, SLX + s.x, SLY + s.y, oSl);
			s = S.slTorso[br]; R.spr(s, SLX + s.x, SLY + s.y, oSl);
			s = S.slHead; R.spr(s, SLX + s.x, SLY + s.y, oSl);
			s = S.slHat[sl.hat]; R.spr(s, SLX + s.x, SLY + s.y, oSl);
			s = S.slArm[sl.arm === 0 ? br : sl.arm]; R.spr(s, SLX + s.x, SLY + s.y, oSl);
		}
		function gullStep(dt, t) {
			var dx, dy, d, stp;
			gull.tm += dt;
			if (gull.st === "away") {
				if (life <= 0) { return; }
				gull.wait -= dt;
				if (gull.wait <= 0) { gull.st = "come"; gull.x = 500; gull.y = 30; gull.face = -1; }
			} else if (gull.st === "come") {
				dx = S.gullAt[0] - gull.x; dy = S.gullAt[1] - gull.y; d = Math.sqrt(dx * dx + dy * dy); stp = 34 * dt;
				if (d <= stp + 0.01) { gull.x = S.gullAt[0]; gull.y = S.gullAt[1]; gull.st = "sit"; gull.tm = 0; gull.act = 2; gull.pose = "stand"; gull.stay = 45 + r() * 50; }
				else { gull.x += dx / d * stp; gull.y += dy / d * stp; }
			} else if (gull.st === "sit") {
				gull.act -= dt;
				if (gull.act <= 0) {
					d = r();
					gull.pose = d < 0.45 ? "stand" : d < 0.8 ? "look" : "caw";
					gull.act = gull.pose === "caw" ? 0.5 : 2 + r() * 5;
					if (r() < 0.25) { gull.face = -gull.face; }
				}
				if (gull.tm > gull.stay) { gull.st = "leave"; gull.tm = 0; gull.face = 1; }
			} else if (gull.st === "leave") {
				gull.x += 30 * dt; gull.y -= 12 * dt;
				if (gull.x > 500) { gull.st = "away"; gull.wait = 30 + r() * 40; }
			}
		}
		function drawGull(t) {
			var s;
			if (gull.st === "away") { return; }
			if (gull.st === "sit") { s = S.gull[gull.pose]; R.spr(s, gull.x - 7, gull.y - 11, gull.face > 0 ? oGull : oGullL); return; }
			s = S.gull.fly[((t * 7) | 0) % 3];
			if (gull.st === "come" && Math.abs(gull.x - S.gullAt[0]) < 8) { s = S.gull.fly[1]; }
			R.spr(s, gull.x - 6, gull.y - 6, gull.face > 0 ? oGull : oGullL);
		}
		function sparStep(dt, t) {
			var dx, dy, d, stp, t0 = spar.tm;
			spar.tm += dt;
			if (spar.st === "away") {
				if (life <= 0) { return; }
				spar.wait -= dt;
				// it flies in from beyond the right edge of what is shown
				if (spar.wait <= 0) { spar.st = "come"; spar.x = R.x1 + 8; spar.y = 112; spar.tx = BALLX + 18; spar.ty = BALLY + 1; spar.face = -1; spar.wait = 40 + r() * 30; }
			} else if (spar.st === "come") {
				dx = spar.tx - spar.x; dy = spar.ty - spar.y; d = Math.sqrt(dx * dx + dy * dy); stp = 46 * dt;
				if (d <= stp + 0.01) { spar.x = spar.tx; spar.y = spar.ty; spar.st = "hop"; spar.tm = 0; spar.hops = 3; spar.pose = "hop"; spar.hp = 0.16; }
				else { spar.x += dx / d * stp; spar.y += dy / d * stp; }
			} else if (spar.st === "hop") {
				// short hops toward the ball, every half second: up for a moment at each, then down
				if (spar.tm > 0.5) {
					spar.tm -= 0.5; spar.hops--; spar.x -= 4; spar.hp = 0.16;
					// then the first of three pecks at once
					if (spar.hops <= 0) { spar.st = "peck"; spar.tm = 0; spar.pk = 0.18; spar.hp = 0; }
				} else { spar.hp -= dt; }
				spar.pose = spar.st === "peck" ? "peck" : spar.hp > 0 ? "hop" : "stand";
				spar.nudge = spar.st === "peck" ? 1 : 0;
			} else if (spar.st === "peck") {
				// the other two pecks as the time passes half a second and a second; each shows for a moment and nudges the ball
				if ((t0 < 0.5 && spar.tm >= 0.5) || (t0 < 1 && spar.tm >= 1)) { spar.pk = 0.18; } else { spar.pk -= dt; }
				if (spar.tm > 1.5) { spar.st = "look"; spar.tm = 0; spar.pk = 0; }
				spar.pose = spar.pk > 0 ? "peck" : "stand";
				spar.nudge = spar.pk > 0 ? 1 : 0;
			} else if (spar.st === "look") {
				spar.pose = spar.tm < 1 ? "look" : "stand";
				spar.nudge = 0;
				if (spar.tm > 1.8) { spar.st = "leave"; spar.tm = 0; spar.face = 1; }
			} else if (spar.st === "leave") {
				spar.x += 40 * dt; spar.y -= 26 * dt;
				if (spar.x - 4 > R.x1 || spar.y < R.top - 8) { spar.st = "away"; }
			}
		}
		function sparZ() { return zG(Math.min(R.bot - 1, Math.round(spar.y) + 1)); }
		function drawSpar(t) {
			var s;
			if (spar.st === "away") { return; }
			oSpar.flip = spar.face < 0; oSpar.z = sparZ();
			if (spar.st === "come" || spar.st === "leave") { s = S.spar.fly[((t * 12) | 0) % 2]; R.spr(s, spar.x - 3, spar.y - 5, oSpar); return; }
			s = S.spar[spar.pose];
			R.spr(s, Math.round(spar.x) - 3, Math.round(spar.y) - 6 - (spar.pose === "hop" ? 2 : 0), oSpar);
		}
		function rollStep(dt) {
			var s0;
			flagJig = Math.max(0, flagJig - dt);
			if (roll.drop >= 0) { roll.drop += dt; if (roll.drop > 0.35) { roll.drop = -1; flagJig = 0.8; } }
			if (!roll.on) {
				if (life <= 0) { return; }
				roll.wait -= dt;
				// it only comes out between two sails
				if (roll.wait <= 0 && (frame % (NF / 1)) > NF * 0.3 && (frame % NF) < NF * 0.7) { roll.on = true; roll.s = 0; roll.wait = 70 + r() * 60; }
				return;
			}
			s0 = roll.s;
			roll.s += dt * (0.55 - 0.4 * roll.s);
			if (roll.s >= 1) { roll.on = false; roll.drop = 0; }
		}
		function drawBall(t) {
			var x, y, s = roll.s;
			// the one resting near the hole, nudged by a peck
			R.map(BALLX + 2, BALLY + 3, 4, 1, SHT, zG(BALLY + 3));
			oBall.z = zG(BALLY + 4);
			R.spr(S.ball, BALLX - (spar.nudge ? 1 : 0), BALLY, oBall);
			if (roll.on) {
				x = 196 + (CUPX - 196) * s + Math.sin(s * Math.PI) * 7; y = 157 + (CUPY - 157) * s;
				R.map(Math.round(x) + 2, Math.round(y) + 3, 3, 1, SHT, zG(Math.round(y) + 3));
				oBall.z = zG(Math.round(y) + 3);
				R.spr(S.ball, Math.round(x) - 1, Math.round(y) - 1, oBall);
			} else if (roll.drop >= 0 && roll.drop < 0.18) {
				oBall.z = zG(CUPY + 2);
				R.spr(S.ballLow, CUPX - 2, CUPY - 1, oBall);
			}
		}
		return function (dt, t) {
			var c, s, i, list, w, x, y, early;
			wind.step(dt);
			// clouds and the sea
			for (j = 0; j < clouds.length; j++) {
				c = clouds[j]; c.x += c.v * dt; if (c.x > 500) { c.x -= 600; }
				s = S.clouds[j]; R.spr(s, c.x, c.y, oCloud);
			}
			sea.draw(dt); glit.draw(dt);
			boat.x += 1.6 * dt; if (boat.x > 500) { boat.x -= 540; }
			R.spr(S.boat, boat.x, HZ - 4, oSea);
			// the kiosk lights and the lighthouse lamp
			bulbs.tm -= dt;
			if (bulbs.st === "off" && bulbs.tm <= 0) { bulbs.st = "up"; bulbs.n = 0; bulbs.tm = 1.1; }
			else if (bulbs.st === "up" && bulbs.tm <= 0) { bulbs.n++; bulbs.tm = 0.9 + r() * 0.8; if (bulbs.n >= S.bulbs.length) { bulbs.st = "on"; bulbs.tm = 120 + r() * 80; } }
			else if (bulbs.st === "on" && bulbs.tm <= 0) { bulbs.st = "off"; bulbs.n = 0; bulbs.tm = 40 + r() * 30; }
			for (j = 0; j < bulbs.n; j++) { R.lit(S.bulbs[j], 0.85 + 0.15 * Math.sin(t * 3 + j)); R.px(S.bulbAt[j][0], S.bulbAt[j][1], BULB, Z_KIOSK); }
			w = (t % 6) / 6;
			R.lit(S.lamp, w < 0.16 ? Math.sin(w / 0.16 * Math.PI) : 0.15);
			// bunting along its string
			for (j = 0; j < S.bunt.length; j++) {
				c = S.bunt[j]; w = wind.at(c[0]) + Math.sin(t * 4.3 + j * 1.7) * 0.3;
				s = S.flagB[c[2]][clamp(Math.round(1 + w * 1.3), 0, 2)];
				R.spr(s, c[0] - 1, c[1], oFar);
			}
			// the gull, behind the sails
			gullStep(dt, t); drawGull(t);
			// things on the ground, then the sails' shadow over all of them
			sleeperStep(dt, t); sparStep(dt, t); rollStep(dt);
			// the sparrow in the air farther off than the sleeper goes behind them; on the ground it is drawn after the ball
			early = (spar.st === "come" || spar.st === "leave") && sparZ() < zG(SLROW);
			if (early) { drawSpar(t); }
			drawSleeper(t);
			drawBall(t);
			if (!early) { drawSpar(t); }
			// the still shadows of the windmill and the trees fall on them too
			list = S.figSh;
			for (i = 0; i < list.length; i++) { k = list[i]; if (ib[k] !== base[k]) { ib[k] = SHT[ib[k]]; } }
			spin += dt * NF / 6.4; if (spin >= NF) { spin -= NF; }
			frame = Math.floor(spin) % NF;
			list = S.sailSh[frame];
			for (i = 0; i < list.length; i++) { ib[list[i]] = SHT[ib[list[i]]]; }
			// the flag is high up on its pin, out of these shadows
			w = wind.at(CUPX);
			s = S.flag[clamp(Math.round(1 + w * 1.2 + Math.sin(t * 5.1) * 0.4), 0, 2)];
			R.spr(s, CUPX + 1 + (flagJig > 0 ? (((t * 16) | 0) % 2) : 0), CUPY - 31, oCup);
			s = S.sail[frame]; R.spr(s, HUBX - BC, HUBY - BC, oSail);
			kerbGrass.draw(dt);
			motes.draw(dt);
			grass.draw(dt);
			// the near pine's needles stir
			for (j = 0; j < S.boughs.length; j++) {
				s = S.boughs[j];
				// none of them is in the picture when it is tall: skip what is outside the visible columns
				if (s.x + s.w + 2 <= R.x0 || s.x - 2 >= R.x1) { continue; }
				R.spr(s, s.x + Math.round(wind.at(s.x) * 1.2), s.y + Math.round(Math.sin(t * 0.7 + j * 1.3) * 0.6), oNear);
			}
		};
	}

	PX.scene({
		id: "golf", name: "The Putting Green", bg: 0x76993e, focus: [0.535, 0.6], tall: 0.5,
		palette: { keys: [0xd2e8f2, 0x8aaad4, 0xcc4038, 0xf0d488, 0xc89e56, 0xfffcf4, 0xeab084, 0xc27c5e, 0x343e6c, 0xe8dcc8, 0xfff4da, 0x9c4140, 0x4a9a60, 0xc8443e, 0xffd890], size: 72 },
		paint: [sky, sea, lawn, holes, green, mill, near, sleeper, shadows, sailSteps(0, 20), sailSteps(20, NF), smallSprites, lights],
		start: start
	});
})();
