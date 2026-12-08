/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: Low Tide at the Causeway. A silver, breezy day with the tide out: a cobbled causeway runs over the wet sand
   to a small island with a village and a chapel, and the post rides out over it on a red bicycle and later back. In front,
   seen from above, a rock pool: sand, weed, anemones, a crab, and an octopus in a crevice that stirs when the bicycle goes
   by. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, mul = PX.mul, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp, AW = 480;

	// ---------------------------------------------------------------- the far view
	// The flats are seen from a viewer standing on the rocks: the horizon row, the focal length and the eye height (m).
	// A point of the sand Z m away and X m to the right is on row HZ + F * HC / Z, column 240 + F * X / Z.
	var HZ = 72, F = 415, HC = 4, BY = F * HC;
	// The causeway is a straight road from the left edge of the picture (25 m away) to the slipway on the island. Its
	// middle line runs through (RXN, RZN) and (RXF, RZF), in m, in the direction (DX, DZ), RL m long. On the picture it
	// runs from (VPX + AX * u, HZ + BY * u) toward (VPX, HZ), u being 1 / distance; s is the distance (m) along it from
	// the left edge of the picture, RW half its width.
	var RZN = 25, RXN = -240 * RZN / F, RZF = 103.75, RXF = 96 * RZF / F, RW = 2.5;
	var RL = Math.sqrt((RXF - RXN) * (RXF - RXN) + (RZF - RZN) * (RZF - RZN)), DX = (RXF - RXN) / RL, DZ = (RZF - RZN) / RL;
	var VPX = 240 + F * DX / DZ, AX = F * (RXN - RZN * DX / DZ), Z0 = RZN, COS = DZ;
	function uAt(s) { return 1 / (Z0 + s * COS); }
	function rX(u) { return VPX + AX * u; }
	function rY(u) { return HZ + BY * u; }
	// half the width of the road's top along a row, and the height of its side wall
	function rHW(u) { return F * RW / DZ * u; }
	function wallH(u) { return F * 0.8 * u; }
	// where the post rides to on the island, out of sight behind the harbour house, and where it starts, off the picture
	var SEND = RL + 4, SHOME = -6;
	// the distance and sideways position (m) of a pixel of the flats
	function wZ(y) { return BY / Math.max(0.5, y + 0.5 - HZ); }
	function wX(x, y) { return (x + 0.5 - 240) * wZ(y) / F; }
	// depths: sky, clouds, the far sea, the far shore, the island; reflections lying on the sand; the open sand all at one
	// depth so that reflections can find it; then the causeway and what stands on the flats by distance
	var Z_SKY = 1, Z_CLOUD = 2, Z_SEA = 3, Z_HEAD = 4, Z_ISLE = 6, Z_REFL = 11, Z_WET = 12, Z_CHAN = 13, Z_DRY = 14, Z_GATE = 60;
	function zU(u) { return 20 + Math.round(u * 2200); }
	// the rock pool, seen from above: the rocks along its far side, its floor, what lives on it, the rocks under water,
	// and the rocks that stand out of it
	var Z_SHORE = 140, Z_FLOOR = 160, Z_LOW = 162, Z_WEED = 164, Z_CRAB = 166, Z_OCT = 167, Z_ROCK = 172, Z_TOP = 200;
	// where the octopus lives: the middle of its body in the crevice, and where its moving arm starts
	var OX = 297, OY = 229, ARMX = 291, ARMY = 234;

	// ---------------------------------------------------------------- colours
	// the clear sky from the top of a tall picture down to the horizon; the cloud deck from its dark underside to the
	// silver edge round the sun; the clouds that drift over
	var SKYS = [[0, 0x6a8eaa], [0.4, 0x92b2c6], [0.7, 0xbcd0d8], [0.88, 0xdce6e4], [1, 0xf0f2ea]];
	var DECK = [0x8a9aaa, 0xa8b6c0, 0xc8d2d4, 0xe4e8e4, 0xfbfaf0];
	var CLOUD = [0x92a2b2, 0xc8d2d6, 0xf6f6f0];
	// wet sand from where it mirrors the clear sky to where it mirrors bright cloud; channel water; dry sand from its damp
	// near edge to its lit crest; the glare under the sun
	var WETS = [0x5c6c7c, 0x708290, 0x8898a2, 0xa2b0b4, 0xbec8c6, 0xdadfd8];
	var CHANS = [0x3c6e76, 0x4f868a, 0x6ca0a0, 0x94bebb];
	var SANDS = [0xae9a76, 0xd0bc90, 0xdccdaa, 0xf4ead0];
	var GLARE = [0xe8ece4, 0xfefdf4];
	var WET = WETS[2], CHAN = CHANS[1];
	// the causeway: setts from their joints to their lit crowns, the kerb, the side wall and the weed along its foot
	var SETT = [0x4c4c50, 0x7e7a72, 0xa29c90, 0xc6c0b2];
	var KERB = [0xe2dccc, 0xb2ac9e];
	var WALLS = [0x3e4046, 0x56575a, 0x6e6b66, 0x8c877c];
	var WALLW = [0x232a1e, 0x323c26, 0x4a5a2e, 0x6e8a3a];
	var ROCK = [0x363840, 0x56585e, 0x7a7a7c, 0x9e9a92, 0xc6c0b2];
	var WEED = [0x2c4626, 0x4a6a2c, 0x78923a, 0xaebc5a];
	var WRACK = [0x302c1c, 0x524826, 0x7c7234];
	var CAMO = [0x383a3e, 0x58585a, 0x7a766e, 0x9e968a];
	var ORANGE = [0x6a2418, 0xa84624, 0xdc743a, 0xffb47a];
	var BIKE = [0x701a1e, 0xc4302c, 0xf0684a];
	var JACK = [0x1c2030, 0x323a50, 0x566078];
	var SATCH = [0x553620, 0x86562e, 0xb88050];
	var SKIN = [0x9a5e48, 0xd8a080];
	var ANEM = [0x5a1220, 0x962230, 0xd4484a, 0xf08070];
	var STAR = [0x6a2238, 0xb04860, 0xe88a90], STARB = [0x8a3420, 0xd2662e, 0xf6a466];
	var CRAB = [0x2e341e, 0x535c30, 0x848646, 0xbaa466];
	var FLOOR = [0xc4b896, 0xd0c4a2, 0xdacfb0];
	var POOL = 0x36767c;

	// ---------------------------------------------------------------- helpers
	function stops(list, t) {
		var k, a, b;
		if (t <= list[0][0]) { return list[0][1]; }
		for (k = 1; k < list.length; k++) {
			if (t <= list[k][0]) { a = list[k - 1]; b = list[k]; return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0])); }
		}
		return list[list.length - 1][1];
	}
	// the clear sky's colour at a row (rows above the picture too)
	function skyCol(y) { return stops(SKYS, clamp((y + 135) / (HZ + 135), 0, 1)); }
	// a value counted in tones (0 .. n - 1) to a whole tone, with a seam of alternate pixels where it crosses to the next
	function tone(v, n, x, y) {
		var b = Math.floor(v), f = v - b;
		if (f >= 0.58 || (f > 0.42 && ((x + y) & 1))) { b++; }
		return b < 0 ? 0 : b >= n ? n - 1 : b;
	}
	// whole tones from values counted in tones (0 .. n - 1), with a seam of alternate pixels along every edge between two
	// tones of the same kind of surface (K: the kind of each pixel)
	function seams(V, K, w, h, n) {
		var T = new Uint8Array(w * h), x, y, i, t;
		for (i = 0; i < w * h; i++) { t = Math.round(V[i]); T[i] = t < 0 ? 0 : t >= n ? n - 1 : t; }
		for (y = h - 1; y >= 0; y--) {
			for (x = w - 1; x >= 0; x--) {
				i = y * w + x;
				if (!((x + y) & 1)) { continue; }
				if (y > 0 && K[i - w] === K[i] && T[i - w] !== T[i]) { T[i] = T[i - w]; }
				else if (x > 0 && K[i - 1] === K[i] && T[i - 1] !== T[i]) { T[i] = T[i - 1]; }
			}
		}
		return T;
	}
	function lum(c) { return ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255; }
	// the colour of a cloud's shadow passing over the flats
	function shadeFlat(c) { return mix(mul(c, 0xb2b8c2), 0x5a6874, 0.08); }
	// a sprite drawn upside down with its top row at y (a reflection), only where the picture's depth is exactly zOnly;
	// flip: mirrored left to right as well
	function vspr(R, s, x, y, tb, zOnly, flip) {
		var q = s.q, w = s.w, h = s.h, ib = R.ib, zb = R.zb, rows = R.bot - R.top, sx, sy, by, dx, v, i;
		x = Math.floor(x + 0.5) | 0; y = (Math.floor(y + 0.5) | 0) - R.top;
		if (x + w <= R.x0 || x >= R.x1) { return; }
		for (sy = 0; sy < h; sy++) {
			by = y + sy; if (by < 0 || by >= rows) { continue; }
			for (sx = 0; sx < w; sx++) {
				v = q[(h - 1 - sy) * w + (flip ? w - 1 - sx : sx)]; if (!v) { continue; }
				dx = x + sx; if (dx < 0 || dx >= AW) { continue; }
				i = by * AW + dx; if (zb[i] !== zOnly) { continue; }
				ib[i] = tb ? tb[v] : v;
			}
		}
	}
	// pass what is under a sprite's shape through a table, where the picture's depth is between z0 and z1; upside down
	// (a reflection's shape) when flip is set
	function glaze(R, s, x, y, tb, z0, z1, flip) {
		var q = s.q, w = s.w, h = s.h, ib = R.ib, zb = R.zb, rows = R.bot - R.top, sx, sy, by, dx, i, z;
		x = Math.floor(x + 0.5) | 0; y = (Math.floor(y + 0.5) | 0) - R.top;
		if (x + w <= R.x0 || x >= R.x1) { return; }
		for (sy = 0; sy < h; sy++) {
			by = y + sy; if (by < 0 || by >= rows) { continue; }
			for (sx = 0; sx < w; sx++) {
				if (!q[(flip ? h - 1 - sy : sy) * w + sx]) { continue; }
				dx = x + sx; if (dx < 0 || dx >= AW) { continue; }
				i = by * AW + dx; z = zb[i];
				if (z < z0 || z > z1) { continue; }
				ib[i] = tb[ib[i]];
			}
		}
	}
	// a sprite drawn only between columns c0 and c1 of its own (a band of colour passing over it)
	function band(R, s, x, y, c0, c1, z) {
		var q = s.q, w = s.w, h = s.h, ib = R.ib, zb = R.zb, rows = R.bot - R.top, sx, sy, by, dx, i, v, a = Math.max(0, c0 | 0), b = Math.min(w, c1 | 0);
		x = Math.floor(x + 0.5) | 0; y = (Math.floor(y + 0.5) | 0) - R.top;
		for (sy = 0; sy < h; sy++) {
			by = y + sy; if (by < 0 || by >= rows) { continue; }
			for (sx = a; sx < b; sx++) {
				v = q[sy * w + sx]; if (!v) { continue; }
				dx = x + sx; if (dx < 0 || dx >= AW) { continue; }
				i = by * AW + dx; if (zb[i] > z) { continue; }
				ib[i] = v;
			}
		}
	}

	// ---------------------------------------------------------------- sky
	// The sun breaks through a hole in a broad deck of cloud up to the left; toward the horizon the deck thins to clear,
	// bright sky with long low bands.
	var SUNX = 152, SUNY = 14;
	// how far a point of the sky is from the sun, measured in the shape of the hole round it (1: the hole's edge)
	function sunD(x, y) { var dx = (x - SUNX) / 80, dy = (y - SUNY) / 30; return Math.sqrt(dx * dx + dy * dy); }
	// how much cloud there is at a point of the sky: above 0.5 is cloud
	function deckAt(x, y) {
		var d = fbm(x / 120 + y / 160, y / 24, 3, 31) * 1.25 - 0.1;
		d -= clamp((y - 20) / 34, 0, 1) * 0.5;
		d -= clamp(1.3 - sunD(x, y), 0, 1) * 0.7;
		return d;
	}
	// the sky's colour at a point, cloud and all but without the sun itself (the wet sand mirrors this): clear sky in
	// bands, brightest round the sun; cloud in a few tones, dark where it is thick, lit toward the sun, with a silver edge
	// round the hole
	// (kind 0: clear sky, 1: the silver edge, 2: cloud; and a value in tones of its kind)
	function skyAt(x, y, out) {
		var d = deckAt(x, y), s = sunD(x, y);
		if (d < 0.5) { out[0] = 0; out[1] = clamp((y + 135) / (HZ + 135), 0, 1) * 10 + clamp(1.5 - s, 0, 1) * 4; return; }
		if (d < 0.535 && s < 1.7) { out[0] = 1; out[1] = 0; return; }
		out[0] = 2; out[1] = 1.8 - clamp((d - 0.535) / 0.16, 0, 1) * 1.8 + clamp(2.3 - s, 0, 1) * 1.6;
	}
	function sky(P, S) {
		var y0 = Math.min(P.top, HZ - 160), n = AW * (HZ - y0), C = new Int32Array(n), K = new Uint8Array(n), V = new Float32Array(n), o = [0, 0], T, x, y, i;
		P.z = Z_SKY;
		// the sky is worked out once for every row the wet sand will mirror, above the picture too
		for (y = y0; y < HZ; y++) { for (x = 0; x < AW; x++) { i = (y - y0) * AW + x; skyAt(x, y, o); K[i] = o[0]; V[i] = o[1]; } }
		T = seams(V, K, AW, HZ - y0, 11);
		for (i = 0; i < n; i++) { C[i] = K[i] === 0 ? stops(SKYS, T[i] / 10) : K[i] === 1 ? DECK[4] : DECK[Math.min(3, T[i])]; }
		S.skyC = C; S.skyY0 = y0;
		P.rect(0, P.top, AW, HZ - P.top, function (px, py) { return C[(py - y0) * AW + px]; });
		// the sun in its hole
		P.circle(SUNX, SUNY, 7, 0xf8f6e6); P.circle(SUNX, SUNY, 5, 0xfffff8);
		// long thin bands low over the sea
		A.strata(P, 0, 300, 52, 0xe4eae6, 2, 3);
		A.strata(P, 200, 480, 59, 0xeceeea, 2, 5);
		// a far headland along the left of the horizon, and the sea a long way out
		P.z = Z_HEAD;
		P.rect(0, HZ - 12, 200, 12, function (px, py) {
			var t = HZ - 2 - Math.max(0, 9 - Math.pow(Math.abs(px - 52) / 18, 1.6)) - Math.max(0, 5 - Math.abs(px - 120) / 14) - noise(px / 6, 1, 3) * 1.6;
			if (px > 170) { t = HZ - 1.5 + (px - 170) * 0.02; }
			return py < t ? -1 : py < t + 1 ? 0xc8d4d2 : 0xa6b6b8;
		});
		P.rect(48, HZ - 13, 2, 4, 0xf0f2ec); P.px(48, HZ - 14, 0xc04040);
		P.z = Z_SEA;
		P.rect(0, HZ, AW, 3, function (px, py) { return py === HZ ? 0xf2f4ee : py === HZ + 1 ? 0xc2d2d2 : 0xa6bcbc; });
	}

	// ---------------------------------------------------------------- the flats
	// the channel that winds in from the near right toward the sea behind the island, and the side channel the tide
	// creeps up (sideways place in m at a distance)
	function chA(Z) { return 7 + Math.max(0, Z - 40) * 0.5 + Math.sin(Z / 4) * 1.2; }
	function chAW(Z) { return 1 + Z * 0.01; }
	function chB(Z) { return chA(40) - (40 - Z) * 0.28 + Math.sin(Z / 2.6) * 0.6; }
	var TIDE0 = 18, TIDE1 = 38;
	// bars of drier sand: middle (m across, m away), half sizes (m), seed for the wander of their edges
	var BARS = [[11, 20, 3.4, 3.4, 1], [-4.2, 22.6, 3.2, 1.6, 2], [-15, 54, 13, 4.5, 3], [13, 64, 8, 5, 4], [-70, 160, 55, 26, 5], [-6, 128, 16, 14, 6], [60, 150, 26, 20, 7]];
	function dryAt(X, Z) {
		var k, b, dx, dz, e;
		for (k = 0; k < BARS.length; k++) {
			b = BARS[k]; dx = (X - b[0]) / b[2]; dz = (Z - b[1]) / b[3];
			e = dx * dx + dz * dz; if (e > 1.7) { continue; }
			if (e + (fbm(X / 4, Z / 6, 2, b[4]) - 0.5) * 1.7 < 1) { return true; }
		}
		return false;
	}
	// the band of glare on the far wet sand under the sun: its middle row and its half height at a column
	function glareY(x) { return 94 + Math.sin(x / 37) * 1.3; }
	function glareH(x) { var t = (x - SUNX - 10) / 200; return Math.max(0, 1 - t * t) * 4.6 + (noise(x / 11, 3, 13) - 0.5) * 2.4; }
	// how bright the sky is that the wet sand mirrors at a point (0 .. 1): smeared down a little and so softened
	function mirrorL(C, y0, x, y) {
		var sy = 2 * HZ - y - y0;
		return (lum(C[sy * AW + x]) * 2 + lum(C[(sy - 4) * AW + x]) + lum(C[(sy - 9) * AW + x])) / 4;
	}
	function wetIx(L) { return (L - 0.5) / 0.42 * 5; }
	function flats(P, S) {
		var y0 = HZ + 3, y1 = 204, h = y1 - y0, K = new Uint8Array(AW * h), C = S.skyC, cy = S.skyY0, x, y, i, Z, X, d, k;
		// what each pixel is: 0 wet sand, 1 dry sand, 2 channel water, 3 the channel's far bank, 4 the side channel's bed
		for (y = y0; y < y1; y++) {
			Z = wZ(y);
			for (x = 0; x < AW; x++) {
				X = wX(x, y); i = (y - y0) * AW + x;
				d = Math.abs(X - chA(Z)) - chAW(Z);
				if (d < 0) { K[i] = 2; }
				else if (dryAt(X, Z)) { K[i] = 1; }
				else if (Z > TIDE0 - 1 && Z < TIDE1 + 3 && Math.abs(X - chB(Z)) < 0.42) { K[i] = 4; }
			}
		}
		for (y = y1 - 2; y >= y0; y--) {
			for (x = 0; x < AW; x++) { i = (y - y0) * AW + x; if (K[i] !== 2 && K[i] !== 1 && K[i + AW] === 2) { K[i] = 3; } }
		}
		// the mirrored sky in a few tones: the wet sand, the channel, the side channel's bed; the glare apart
		var Ks = new Uint8Array(AW * h), V = new Float32Array(AW * h), T, L, g, gy;
		for (y = y0; y < y1; y++) {
			g = 0;
			for (x = 0; x < AW; x++) {
				i = (y - y0) * AW + x; Ks[i] = K[i];
				if (K[i] === 1 || K[i] === 3) { continue; }
				L = mirrorL(C, cy, x, y); gy = Math.abs(y + 0.5 - glareY(x)); g = glareH(x);
				if (K[i] !== 4 && gy < g) { Ks[i] = 5; V[i] = gy < g * 0.5 ? 1 : 0; }
				else { V[i] = K[i] === 2 ? (L - 0.5) / 0.42 * 3 : wetIx(L) - (K[i] === 4 ? 1.6 : 0); }
			}
		}
		T = seams(V, Ks, AW, h, 6);
		P.z = Z_WET;
		P.rect(0, y0, AW, h, function (px, py) {
			var i2 = (py - y0) * AW + px, kk = Ks[i2];
			// dry sand: a lit crest along its far edge, a damp line along its near one
			if (kk === 1) {
				if (py === y0 || K[i2 - AW] !== 1) { return SANDS[3]; }
				if (py === y1 - 1 || K[i2 + AW] !== 1) { return SANDS[0]; }
				return wZ(py) > 70 ? SANDS[2] : SANDS[1];
			}
			if (kk === 3) { return 0x5a6a6c; }
			if (kk === 5) { return GLARE[T[i2]]; }
			if (kk === 2) { return CHANS[Math.min(3, T[i2])]; }
			return WETS[T[i2]];
		});
		P.depth(0, y0, AW, h, function (px, py) { var kk = K[(py - y0) * AW + px]; return kk === 1 ? Z_DRY : kk === 2 ? Z_CHAN : Z_WET; });
		// the side channel: where its water reaches as the tide comes in, nearest the sea first
		var Q = new PX.Surface(AW, h, 0, y0), list = [];
		for (y = y0; y < y1; y++) {
			Z = wZ(y);
			if (Z < TIDE0 || Z > TIDE1 + 2) { continue; }
			for (x = 0; x < AW; x++) {
				if (K[(y - y0) * AW + x] !== 4) { continue; }
				Q.px(x, y, CHANS[clamp(Math.round((mirrorL(C, cy, x, y) - 0.5) / 0.42 * 3), 0, 3)]);
				list.push([Z, (y - P.top) * AW + x, (y - y0) * AW + x]);
			}
		}
		list.sort(function (a, b) { return b[0] - a[0]; });
		S.tideD = new Float32Array(list.length); S.tideI = new Int32Array(list.length); S.tideQ = new Int32Array(list.length);
		for (k = 0; k < list.length; k++) { S.tideD[k] = list[k][0]; S.tideI[k] = list[k][1]; S.tideQ[k] = list[k][2]; }
		S.tideSpr = P.sprite(Q);
		// glints where the wet sand catches the light, most of them round the glare
		S.glints = [];
		for (k = 0; k < 900 && S.glints.length < 34; k++) {
			x = (hash(k, 1, 11) * 470) | 0;
			y = hash(k, 4, 11) < 0.7 ? (glareY(x) + (hash(k, 2, 11) - 0.5) * 16) | 0 : (y0 + 6 + hash(k, 2, 11) * 90) | 0;
			i = (y - P.top) * AW + x;
			if (P.zb[i] === Z_WET && P.c[i * 3] < 0xe0) { S.glints.push([x, y]); }
		}
	}

	// ---------------------------------------------------------------- the island
	function islandTop(x) {
		var t = (x - 384) / 86, h = t > -1 && t < 1 ? 30 * Math.pow(1 - t * t, 0.75) : 0;
		h += noise(x / 7, 2, 4) * 3 - 1.5;
		if (x > 446) { h = Math.min(h, 20 - (x - 446) * 0.6); }
		return 88 - Math.max(0, h);
	}
	// is this pixel of the wet sand or a channel part of the island's reflection (and the source pixel the island's)
	function isleRefl(P, px, py) {
		var sy = 2 * 88 - py, i = (py - P.top) * AW + px, si = (sy - P.top) * AW + px, z = P.zb[i];
		if ((z !== Z_WET && z !== Z_CHAN) || sy < 40 || !P.m[si] || P.zb[si] !== Z_ISLE) { return false; }
		return true;
	}
	function island(P, S) {
		var L = P.layer(290, 26, 190, 66), k, x, y, hx;
		// rock and turf: the rock showing along the foot and in the cliffs at the right, grass over the top
		L.rect(296, 50, 182, 40, function (px, py) {
			var t = islandTop(px), rockTop = Math.max(t + 2, 80 - (px > 430 ? (px - 430) * 0.5 : 0) + noise(px / 5, 1, 7) * 3);
			if (py < t || py > 88) { return -1; }
			if (py >= rockTop) { return (hash(px >> 1, py, 5) < 0.25 ? 0x6a6c70 : px > 420 ? 0x7c7a76 : 0x908c84); }
			return py < t + 1.5 ? 0xb4bc82 : hash(px, py >> 1, 6) < 0.3 ? 0x728256 : 0x84925e;
		});
		// the village round the harbour: white houses with slate roofs, stepping up the slope
		var houses = [[300, 82, 10, 7], [311, 80, 9, 8], [321, 77, 12, 7], [334, 74, 9, 7], [344, 72, 11, 6], [356, 70, 8, 6], [305, 75, 8, 6], [326, 70, 7, 5]];
		for (k = 0; k < houses.length; k++) {
			hx = houses[k];
			L.rect(hx[0], hx[1], hx[2], hx[3], 0xd8dcda);
			L.rect(hx[0], hx[1], 2, hx[3], 0xf4f4ee);
			L.poly([hx[0] - 1, hx[1], hx[0] + hx[2] * 0.5, hx[1] - 4, hx[0] + hx[2] + 1, hx[1]], 0x4c5462);
			L.line(hx[0] - 1, hx[1], hx[0] + hx[2] * 0.5, hx[1] - 4, 0x8a94a2);
			L.px(hx[0] + 3, hx[1] + 2, 0x3a4250); L.px(hx[0] + hx[2] - 3, hx[1] + 2, 0x3a4250);
			if (k % 2) { L.rect(hx[0] + hx[2] - 3, hx[1] - 5, 1, 3, 0x6a6470); }
		}
		// the chapel on the top: a white nave, a slate roof, a small tower with a pole for its flag
		x = 366; y = islandTop(372) + 1;
		L.rect(x, y - 8, 16, 8, 0xdce0de); L.rect(x, y - 8, 3, 8, 0xfafaf4); L.rect(x + 12, y - 6, 2, 3, 0x3a4250); L.rect(x + 7, y - 6, 2, 3, 0x3a4250);
		L.poly([x - 1, y - 8, x + 3, y - 12, x + 17, y - 12, x + 17, y - 8], 0x4c5462); L.line(x - 1, y - 8, x + 3, y - 12, 0x8a94a2);
		L.rect(x + 1, y - 19, 5, 11, 0xe6e8e4); L.rect(x + 1, y - 19, 2, 11, 0xfcfcf6); L.rect(x + 3, y - 16, 2, 3, 0x3a4250);
		L.poly([x, y - 19, x + 3.5, y - 24, x + 7, y - 19], 0x4c5462); L.line(x, y - 19, x + 3.5, y - 24, 0x8a94a2);
		L.rect(x + 3, y - 31, 1, 8, 0x6a6a70);
		S.flagAt = [x + 4, y - 31];
		// the harbour wall along the foot
		L.rect(296, 84, 46, 5, function (px, py) { return py === 84 ? 0xd0cabc : ((px + (py & 1) * 3) % 6 === 0 ? 0x5a5a60 : py > 86 ? 0x52565c : 0x7e7c78); });
		// far off, the island is softened by the bright air between
		L.each(function (px, py, c) { return mix(c, 0xd0d8d8, 0.2); });
		P.z = Z_ISLE;
		P.put(L);
		// the island's reflection in the wet sand and the channel below it, dulled; it lies over the sky's reflection
		P.each(function (px, py, c) {
			var si = ((2 * 88 - py) - P.top) * AW + px, src;
			if (!isleRefl(P, px, py)) { return -1; }
			src = P.c[si * 3] << 16 | P.c[si * 3 + 1] << 8 | P.c[si * 3 + 2];
			return mix(mul(src, 0xb8c0c0), c, 0.4);
		}, 290, 89, 190, 26);
		P.depth(290, 89, 190, 26, function (px, py) { return isleRefl(P, px, py) ? Z_REFL : -1; });
	}

	// ---------------------------------------------------------------- the causeway
	// the row's u
	function rowU(y) { return (y + 0.5 - HZ) / BY; }
	// pixels a metre along the road near its middle line, and up a column across it, at a distance Z
	function alongPx(Z) { return -AX * COS / (Z * Z); }
	function acrossPx(Z) { return F * BY / (DZ * -AX * Z); }
	function causeway(P, S) {
		var sN = SHOME, uN = uAt(sN), uF = uAt(SEND + 3), RK = F * RW / DZ, C = S.skyC, cy = S.skyY0, k, s, u, x, y, h, w, i, Zp, Xp, foot;
		function nX(uu) { return rX(uu) + rHW(uu); }
		// the side wall facing us under the near kerb: courses of granite in shade, dark with weed along its foot
		P.z = 30;
		P.poly([nX(uN), rY(uN), nX(uF), rY(uF), nX(uF), rY(uF) + wallH(uF), nX(uN), rY(uN) + wallH(uN)], function (px, py) {
			var ue = (px + 0.5 - VPX) / (AX + RK), top = rY(ue), hh = wallH(ue), f = (py + 0.5 - top) / Math.max(0.6, hh), s2 = (1 / ue - Z0) / COS;
			var pm = -(AX + RK) * COS * ue * ue, wd, blk, j;
			if (f < 0 || f > 1.04) { return -1; }
			wd = 0.52 + (noise(s2 / 1.6, 2, 9) - 0.5) * 0.5;
			if (f > wd) {
				if (f < wd + 1 / hh) { return hash(Math.floor(s2 * 3), 1, 9) < 0.5 ? WALLW[3] : WALLW[2]; }
				return f > 0.86 || hash(px >> 1, py, 4) < 0.3 ? WALLW[0] : WALLW[1];
			}
			if (f * hh < 1) { return WALLS[3]; }
			blk = Math.floor(f * 3);
			if (hh > 7 && Math.abs(f * 3 - Math.round(f * 3)) * hh / 3 < 0.5 && blk > 0) { return WALLS[0]; }
			j = s2 * 0.7 + blk * 0.5;
			if (pm > 4 && (j - Math.floor(j)) < 0.7 / pm) { return WALLS[0]; }
			return hash(Math.floor(j), blk, 8) < 0.5 ? WALLS[1] : WALLS[2];
		});
		// the road's top: rounded granite setts in rows, their crowns catching the light, a lit kerb along the near side,
		// puddles holding the sky in the dips
		P.z = 31;
		P.poly([rX(uN) - rHW(uN), rY(uN), nX(uN), rY(uN), nX(uF), rY(uF), rX(uF) - rHW(uF), rY(uF)], function (px, py) {
			var Z = wZ(py), X = (px + 0.5 - 240) * Z / F, s2 = (X - RXN) * DX + (Z - RZN) * DZ, c2 = (X - RXN) * DZ - (Z - RZN) * DX;
			var ap = acrossPx(Z), lp = alongPx(Z) * 0.55, row, col, fr, fc, hh, Z1;
			if (c2 > RW - 0.3) { return c2 > RW - 0.1 && ap > 2 ? KERB[1] : KERB[0]; }
			if (c2 < -RW + 0.22) { return SETT[1]; }
			if (fbm(s2 / 2.6, c2 / 1.1, 2, 4) > 0.68) {
				// a puddle: the sky, and a dark lip where it meets the stones nearer us
				Z1 = wZ(py + 1); X = (px + 0.5 - 240) * Z1 / F;
				if (fbm(((X - RXN) * DX + (Z1 - RZN) * DZ) / 2.6, ((X - RXN) * DZ - (Z1 - RZN) * DX) / 1.1, 2, 4) <= 0.68) { return SETT[0]; }
				return WETS[Math.min(5, tone(wetIx(mirrorL(C, cy, px, py)) + 1.5, 6, px, py))];
			}
			if (ap < 1.1 || lp < 2.2) { return hash(px, py, 3) < 0.2 ? SETT[3] : hash(px, py, 5) < 0.15 ? SETT[1] : SETT[2]; }
			row = (c2 + RW) / 0.6; fr = row - Math.floor(row);
			col = s2 / 0.55 + (Math.floor(row) & 1) * 0.5; fc = col - Math.floor(col);
			if (fc < 0.9 / lp) { return SETT[0]; }
			if (ap * 0.6 > 1.6 && fr > 1 - 0.7 / (ap * 0.6)) { return SETT[0]; }
			hh = hash(Math.floor(col), Math.floor(row), 3);
			if (fr < 0.9 / (ap * 0.6) && fc > 0.15 && fc < 0.85) { return hh < 0.2 ? SETT[2] : SETT[3]; }
			return hh < 0.25 ? SETT[1] : SETT[2];
		});
		P.depth(0, HZ, AW, 110, function (px, py) {
			var z = P.zb[(py - P.top) * AW + px];
			if (z === 31) { return zU(rowU(py)); }
			if (z === 30) { return zU((px + 0.5 - VPX) / (AX + RK)); }
			return -1;
		});
		// the wall's reflection along its length: a dark band under its foot in the wet sand
		P.each(function (px, py, c2) {
			var ue = (px + 0.5 - VPX) / (AX + RK), foot2 = rY(ue) + wallH(ue), f = (py + 0.5 - foot2) / Math.max(0.6, wallH(ue)), z = P.zb[(py - P.top) * AW + px];
			if (ue > uN || ue < uF || f < 0 || f > 1 || (z !== Z_WET && z !== Z_CHAN)) { return -1; }
			return mix(c2, f > 0.55 ? 0x46504e : 0x323a38, f > 0.55 ? 0.4 : 0.55);
		}, 0, HZ, AW, 120);
		P.depth(0, HZ, AW, 120, function (px, py) {
			var ue = (px + 0.5 - VPX) / (AX + RK), foot2 = rY(ue) + wallH(ue), f = (py + 0.5 - foot2) / Math.max(0.6, wallH(ue)), z = P.zb[(py - P.top) * AW + px];
			return ue > uN || ue < uF || f < 0 || f > 1 || (z !== Z_WET && z !== Z_CHAN) ? -1 : Z_REFL;
		});
		// posts along the near kerb every nine metres: tarred timber, a pale cap; each mirrored in the wet sand below the
		// wall's reflection. A post is a step nearer than anything on the road beside it, so the bicycle goes behind it.
		for (s = 3; s < RL - 1; s += 9) {
			Zp = Z0 + s * COS - (RW - 0.25) * DX; Xp = RXN + s * DX + (RW - 0.25) * DZ;
			u = 1 / Zp; x = 240 + F * Xp / Zp; y = HZ + BY * u; h = F * 1.3 * u; w = Math.max(1, Math.round(F * 0.22 * u));
			P.z = zU(u) + 1;
			(function (x0, ww) { P.rect(x0, y - h, ww, h + 1, ww > 1 ? function (px) { return px === Math.round(x0) ? 0x6e665c : px === Math.round(x0) + ww - 1 ? 0x222020 : 0x34302e; } : 0x3a3434); })(x - w / 2, w);
			P.rect(x - w / 2, y - h, w, Math.max(1, F * 0.1 * u), 0xdcd8cc);
			foot = y + wallH(u);
			for (k = 0; k < h; k++) {
				for (i = 0; i < w; i++) {
					var rx2 = Math.round(x - w / 2 + i), ry2 = Math.round(foot + wallH(u) + k), ii = (ry2 - P.top) * AW + rx2, c, zz;
					if (ry2 >= P.bot || rx2 < 0 || rx2 >= AW) { continue; }
					zz = P.zb[ii]; if (zz !== Z_WET && zz !== Z_CHAN && zz !== Z_REFL) { continue; }
					c = P.c[ii * 3] << 16 | P.c[ii * 3 + 1] << 8 | P.c[ii * 3 + 2];
					c = mix(c, 0x2e302e, k > h - 2 ? 0.25 : 0.5);
					P.c[ii * 3] = c >> 16 & 255; P.c[ii * 3 + 1] = c >> 8 & 255; P.c[ii * 3 + 2] = c & 255; P.zb[ii] = Z_REFL;
				}
			}
		}
		// the harbour house at the top of the slipway, painted over the end of the road: the post rides in behind it. It
		// covers every pose of the bicycle over the last stretch of the ride, either way.
		var bx0 = 999, bx1 = -999, by0 = 999, by1 = -999, d, f, sp, q, xx, yy;
		for (s = SEND - 1.4; s <= SEND + 0.001; s += 0.05) {
			u = uAt(s); k = cycSize(F * u);
			for (d = 0; d < 2; d++) {
				for (f = 0; f < CF; f++) {
					sp = S.cyc[d][k][f]; q = sp.src.m;
					x = Math.round(rX(u) - S.cycA[d][k][0]); y = Math.round(rY(u) - S.cycA[d][k][1]);
					for (yy = 0; yy < sp.h; yy++) {
						for (xx = 0; xx < sp.w; xx++) {
							if (!q[yy * sp.w + xx]) { continue; }
							i = d ? sp.w - 1 - xx : xx;
							bx0 = Math.min(bx0, x + i); bx1 = Math.max(bx1, x + i); by0 = Math.min(by0, y + yy); by1 = Math.max(by1, y + yy);
						}
					}
				}
			}
		}
		bx0 -= 1; bx1 += 2; by0 -= 2; by1 = Math.max(by1 + 1, 89);
		P.z = Z_GATE;
		P.rect(bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1, function (px, py) {
			if (py === by0) { return 0xe8e6de; }
			if (px === bx0) { return 0xf6f6f0; }
			if (py > by1 - 2) { return (px + (py & 1) * 3) % 5 === 0 ? 0x5a5a60 : 0x7e7c76; }
			return 0xd6d8d4;
		});
		P.poly([bx0 - 1, by0, bx0 + 3, by0 - 4, bx1 + 1, by0 - 4, bx1 + 2, by0], 0x4c5462); P.line(bx0 - 1, by0, bx0 + 3, by0 - 4, 0x8a94a2);
		P.rect(bx1 - 4, by1 - 6, 3, 5, 0x3a4250); P.rect(bx0 + 3, by0 + 3, 2, 2, 0x3a4250);
		P.rect(bx0 + 2, by1 - 5, 2, 3, 0xc4302c); P.px(bx0 + 2, by1 - 5, 0xf0684a);
		S.skyC = null;
	}

	// ---------------------------------------------------------------- a boat on the sand
	function boat(P, S) {
		var L = P.layer(28, 86, 52, 24), u = rowU(104);
		// a little clinker-built boat far out on the sand, lying over on its side waiting for the tide: blue planks, a white
		// top strake, the red of her bottom showing, her keel toward us; dark against the glare
		A.solid(L, [0x2a4462, 0x406890, 0x6e98bc], function (Q) { Q.poly([36, 102, 41, 95.5, 53, 93, 65, 94, 69, 98, 66, 102.5, 52, 104.5], 1); }, { light: -1, hi: 1, lo: 2 });
		L.lock = true;
		L.rect(34, 92, 38, 14, function (px, py) {
			var r = (py - 94 + (px - 36) * 0.06);
			if (r > 8.5) { return py > 102 ? 0x5a1e1e : 0x8a2e2a; }
			if (r < 1.1) { return r < 0.6 ? 0xf2f2ea : 0xc8ccc8; }
			return Math.floor(r * 2) % 4 === 0 ? 0x2a405c : -1;
		});
		L.lock = false;
		L.line(37, 102, 52, 105, 0x3a2a24, 1);
		L.line(42, 95.5, 65, 93.5, 0x8a6a4a, 1);
		// her mooring rope to a small anchor in the sand
		L.curve([67, 101, 72, 104, 77, 105], 0xc8b890, 1); L.rect(76, 104, 2, 2, 0x4a4a50);
		P.z = zU(u);
		P.put(L);
		// a puddle round her holding her reflection
		P.each(function (px, py, c) {
			var sy = 2 * 105 - py, i = (py - P.top) * AW + px, li = (sy - L.oy) * L.w + (px - L.ox), z = P.zb[i];
			if ((z !== Z_WET && z !== Z_DRY) || sy < L.oy || !L.m[li]) { return -1; }
			return mix(L.c[li * 3] << 16 | L.c[li * 3 + 1] << 8 | L.c[li * 3 + 2], c, 0.5);
		}, 30, 105, 50, 10);
		P.depth(30, 105, 50, 10, function (px, py) {
			var sy = 2 * 105 - py, i = (py - P.top) * AW + px, li = (sy - L.oy) * L.w + (px - L.ox), z = P.zb[i];
			return (z !== Z_WET && z !== Z_DRY) || sy < L.oy || !L.m[li] ? -1 : Z_REFL;
		});
	}

	// ---------------------------------------------------------------- the rocks along the far side of the pool
	// the row where the far rocks meet the pool's water, along the picture
	function rimY(x) { return 190 + Math.sin(x / 31) * 4 + noise(x / 13, 4, 2) * 5; }
	// warm granite and dark slate, from shade to the top lit by the sky, and the wet of each at the water line
	var GRAN = [0x4a423e, 0x6e6258, 0x948674, 0xb6a68e, 0xd4c8b0], GRANW = 0x3a3430;
	var SLATE = [0x22262e, 0x343a44, 0x4c545e, 0x687078, 0xa4acb0], SLATEW = 0x1a1e24;
	// barnacles crowded in a few patches low on a rock, and a few limpets, on a rock already painted (lock it first)
	function rockTex(Q, seed, r, n, low) {
		var k, x, y, b = Q._box();
		if (!b) { return; }
		Q.rect(Q.ox, Q.oy, Q.w, Q.h, function (px, py) {
			var hh;
			if (py < low || noise(px / 5, py / 3.5, seed) < 0.72) { return -1; }
			hh = hash(px, py, seed);
			return hh < 0.24 ? 0xd6d0c0 : hh < 0.36 ? 0x8a8478 : -1;
		});
		for (k = 0; k < n; k++) {
			x = Q.ox + b[0] + 2 + r() * (b[2] - b[0] - 4); y = Math.max(low, Q.oy + b[1] + 2 + r() * (b[3] - b[1] - 4));
			Q.px(x, y, 0xd2c6ae); Q.px(x + 1, y, 0x9a8c78); Q.px(x, y + 1, 0x4a423c); Q.px(x + 1, y + 1, 0x4a423c);
		}
	}
	// bladderwrack draped over a rock from near its top down to the water: a mat of olive-brown fronds with darker
	// partings between them, lighter midribs and a few air bladders; the frond tips ragged along its top
	function drape(Q, cx, top, w, seed) {
		Q.rect(cx - w / 2, top - 2, w, 60, function (px, py) {
			var t = top + Math.abs(Math.sin(px * 0.9 + seed)) * 3 + noise(px / 4, 1, seed) * 3 - (1 - Math.min(1, Math.abs(px - cx) / (w / 2))) * 2, ph;
			if (py < t || py > rimY(px) + 1 || Math.abs(px - cx) > w / 2 - (py - t < 3 ? 1 : 0)) { return -1; }
			ph = (px + Math.sin(py * 0.45 + px) * 1.3 + seed) % 4;
			if (ph < 0.9) { return WRACK[0]; }
			if (ph > 1.8 && ph < 2.6 && py > t + 1) { return hash(px, py >> 1, seed) < 0.12 ? 0xa89a48 : WRACK[2]; }
			return py > rimY(px) - 3 ? WRACK[0] : WRACK[1];
		});
	}
	function shore(P, S) {
		var x, k, r = PX.rng(23), w, h, list = [], L, kind, drapes = 0;
		// a strip of shingle along the water under the rocks
		P.z = Z_SHORE;
		P.rect(-4, 150, 488, 54, function (px, py) {
			var wl = rimY(px), hh = hash(px >> 1, py, 71);
			if (py > wl || py < wl - 5 - noise(px / 8, 1, 5) * 6) { return -1; }
			return py > wl - 1.5 ? 0x4a5250 : hh < 0.35 ? 0x9a9284 : hh < 0.75 ? 0xbab2a0 : 0x6e6a64;
		});
		// stones along it from pebbles to big rounded boulders, granite and slate; nearest drawn last
		for (x = -22, k = 0; x < 500; k++) {
			kind = r();
			if (kind < 0.32) { w = 4 + r() * 6; h = w * (0.6 + r() * 0.2); }
			else if (kind < 0.64) { w = 11 + r() * 12; h = w * (0.55 + r() * 0.2); }
			else { w = 28 + r() * 32; h = w * (0.55 + r() * 0.2); }
			list.push([x + w / 2, rimY(x + w / 2) - h * 0.3 - r() * 4, w / 2, h / 2, k, r() < 0.5 ? 1 : 0, kind >= 0.64 && drapes < 3 && r() < 0.5 ? ++drapes : 0]);
			x += w * (kind < 0.32 ? 1 + r() * 1.2 : 0.55 + r() * 0.35);
		}
		list.sort(function (a, b) { return (a[1] + a[3]) - (b[1] + b[3]); });
		for (k = 0; k < list.length; k++) {
			(function (b, kk) {
				var cols = b[5] ? SLATE : GRAN, cx = b[0], cy = b[1], rx = b[2], ry = b[3], tops = [], bots = [], j, x2, y2;
				L = P.layer(cx - rx - 4, cy - ry - 4, rx * 2 + 8, ry * 2 + 8);
				A.solid(L, [cols[1], cols[2], cols[3]], function (Q) {
					if (rx < 6) { Q.ellipse(cx, cy, rx, ry, 1); return; }
					Q.blobs([[cx, cy, rx, ry], [cx - rx * 0.3, cy - ry * 0.25, rx * 0.7, ry * 0.75], [cx + rx * 0.35, cy + ry * 0.1, rx * 0.6, ry * 0.8]], 1);
				}, { light: -1, ly: 1.4, hi: rx > 10 ? 2 : 1, lo: rx > 10 ? 2 : 1 });
				// the top and foot of the rock in each column, so the light can follow its shape
				for (x2 = 0; x2 < L.w; x2++) { tops.push(99999); bots.push(-1); for (y2 = 0; y2 < L.h; y2++) { if (L.m[y2 * L.w + x2]) { tops[x2] = Math.min(tops[x2], y2); bots[x2] = y2; } } }
				L.lock = true;
				// the top lit by the sky, the foot in shade, and the wet band where the water reaches
				L.rect(L.ox, L.oy, L.w, L.h, function (px, py) {
					var c0 = px - L.ox, f = (py - L.oy - tops[c0] + 0.5) / Math.max(1, bots[c0] - tops[c0] + 1), wl = rimY(px);
					if (py > wl - 3.5) { return py > wl - 1 ? cols[0] : b[5] ? SLATEW : GRANW; }
					if (py > wl - 4.5 && rx > 5) { return cols[2]; }
					if (f < 0.16 && rx > 5) { return cols[4]; }
					if (f < 0.4) { return cols[3]; }
					if (f > 0.86) { return cols[0]; }
					if (f > 0.66) { return cols[1]; }
					return -1;
				});
				if (rx > 8) { rockTex(L, 31 + kk, PX.rng(kk + 5), Math.round(rx / 8), cy); }
				if (b[6]) { drape(L, cx + rx * 0.1, cy - ry * 0.55, rx * 1.15, 40 + kk); }
				L.lock = false;
				// a lit rim along its top, its shaded side darker, so each stone stands apart from the next
				L.edge(0, -1, cols[4], 0.7); L.edge(1, 0, cols[0], 0.6);
				P.z = Z_SHORE + Math.min(18, Math.round(kk / 3));
				P.put(L);
			})(list[k], k);
		}
	}

	// ---------------------------------------------------------------- the pool's floor and rocks
	// rocks lying in the pool: middle, half size, seed
	var SUB = [[150, 232, 28, 13, 1], [327, 229, 34, 17, 2], [226, 206, 15, 6, 3], [168, 302, 30, 15, 4], [306, 322, 36, 15, 5], [250, 382, 20, 8, 6], [390, 274, 22, 10, 7], [96, 268, 18, 9, 8]];
	function floor(P, S) {
		var top = 178, bot = P.bot, r = PX.rng(91), k, x, y, s;
		P.z = Z_FLOOR;
		// pale sand from the foot of the far rocks down, ridged by the water into ripples
		P.rect(0, top, AW, bot - top, function (px, py) {
			if (py < rimY(px) - 1) { return -1; }
			var rr = Math.sin(px * 0.11 + py * 0.42 + Math.sin(px * 0.045 + py * 0.02) * 2.4 + noise(px / 18, py / 18, 4) * 2.2);
			return rr > 0.45 ? FLOOR[2] : rr < -0.7 ? FLOOR[0] : FLOOR[1];
		});
		// pebbles and shells
		for (k = 0; k < 46; k++) {
			x = r() * 480; y = 200 + r() * (bot - 200); s = 0.6 + r() * 1.2;
			if (r() < 0.75) { P.ellipse(x, y, s, s * 0.75, r() < 0.5 ? 0x8a8478 : 0x6a6662); P.px(x - s * 0.4, y - s * 0.4, 0xa8a294); }
			else { P.px(x, y, 0xf2e8e0); P.px(x + 1, y, 0xe0c8c0); P.px(x, y + 1, 0xb8a8a0); }
		}
		// a starfish on the sand
		star(P, 222, 256, 6.5, 0.3, 1, STAR);
		// in a tall picture the pool goes on down: a big starfish, a scallop shell, a hermit crab in a whelk shell
		if (bot > 300) {
			star(P, 234, 328, 16, 0.9, 2, STARB);
			scallop(P, 350, 346, 1);
			whelk(P, S, 180, 350);
		}
	}
	function star(P, cx, cy, rr, rot, seed, cols) {
		var k, a, r = PX.rng(seed + 60);
		P.z = Z_LOW;
		A.solid(P, cols, function (Q) {
			var pts = [];
			for (k = 0; k < 10; k++) { a = rot + k * Math.PI / 5 + (k % 2 ? 0 : (r() - 0.5) * 0.12); pts.push(cx + Math.cos(a) * (k % 2 ? rr * 0.36 : rr * (0.9 + r() * 0.15)), cy + Math.sin(a) * (k % 2 ? rr * 0.36 : rr * (0.9 + r() * 0.15))); }
			Q.poly(pts, 1);
		}, { light: -1, hi: rr > 9 ? 2 : 1, lo: rr > 9 ? 2 : 1 });
		// the pale bumps down each arm
		for (k = 0; k < 5; k++) {
			a = rot + k * 2 * Math.PI / 5;
			P.px(cx + Math.cos(a) * rr * 0.5, cy + Math.sin(a) * rr * 0.5, 0xf0c0c8);
			if (rr > 9) { P.px(cx + Math.cos(a) * rr * 0.28, cy + Math.sin(a) * rr * 0.28, 0xf0c0c8); P.px(cx + Math.cos(a) * rr * 0.72, cy + Math.sin(a) * rr * 0.72, 0xf0c0c8); }
		}
		P.px(cx, cy, 0xf0c0c8);
	}
	// a scallop shell lying open side down: a fan of ribs, pink and cream, with its hinge
	function scallop(P, cx, cy, seed) {
		var k, a;
		P.z = Z_LOW;
		A.solid(P, [0xb4625a, 0xe49a86, 0xfad8c4], function (Q) {
			var pts = [cx - 3, cy + 7];
			for (k = 0; k <= 14; k++) { a = Math.PI * (1.1 + k / 14 * 0.8); pts.push(cx + Math.cos(a) * 13, cy + 6 + Math.sin(a) * 14); }
			pts.push(cx + 3, cy + 7);
			Q.poly(pts, 1);
		}, { light: -1, hi: 1, lo: 2 });
		for (k = 0; k < 9; k++) { a = Math.PI * (1.17 + k / 8 * 0.66); P.line(cx + Math.cos(a) * 3, cy + 6 + Math.sin(a) * 3, cx + Math.cos(a) * 12.5, cy + 6 + Math.sin(a) * 13.5, 0xc4766a, 1); }
		P.rect(cx - 5, cy + 5, 10, 3, 0xd8a28e); P.rect(cx - 5, cy + 5, 10, 1, 0xfad8c4); P.px(cx - 5, cy + 7, 0xb4625a); P.px(cx + 4, cy + 7, 0xb4625a);
	}
	// a whelk shell with a hermit crab living in it: a fat body whorl and a pointed spire, banded cream and brown; the
	// crab's red claw, legs and eyes at the mouth
	function whelk(P, S, cx, cy) {
		P.z = Z_LOW;
		A.solid(P, [0x6e5a46, 0xb09474, 0xe2d0ae], function (Q) {
			Q.ellipse(cx, cy, 10, 7.5, 1); Q.ellipse(cx + 9, cy - 3, 6.5, 5, 1); Q.ellipse(cx + 15, cy - 5, 4, 3, 1); Q.ellipse(cx + 19, cy - 6, 2.2, 1.8, 1);
		}, { light: -1, hi: 1, lo: 2 });
		P.curve([cx - 3, cy - 6.5, cx + 5, cy - 7.5, cx + 12, cy - 7, cx + 18, cy - 7.5], 0x6e5a46, 1);
		P.curve([cx + 3, cy + 2, cx + 8, cy - 1, cx + 14, cy - 3, cx + 19, cy - 5], 0x8a7058, 1);
		P.curve([cx - 6, cy + 4, cx, cy + 1, cx + 6, cy - 2], 0x8a7058, 1);
		P.ellipse(cx - 7, cy + 3, 4, 3.2, 0x2a2018);
		A.solid(P, [0x8a2a1a, 0xc8502e, 0xf08a5a], function (Q) { Q.ellipse(cx - 11.5, cy + 4, 3.2, 2.4, 1); }, { light: -1, hi: 1, lo: 1 });
		P.line(cx - 9, cy + 6, cx - 13, cy + 9, 0xc8502e, 1); P.line(cx - 6, cy + 6, cx - 8, cy + 10, 0xc8502e, 1); P.line(cx - 10, cy + 1, cx - 14, cy, 0xc8502e, 1);
		P.px(cx - 10, cy, 0xd87a50); P.px(cx - 10, cy - 1, 0x1a1418); P.px(cx - 8, cy - 1, 0xd87a50); P.px(cx - 8, cy - 2, 0x1a1418);
	}
	function rocks(P, S) {
		var k, b, L;
		for (k = 0; k < SUB.length; k++) {
			b = SUB[k];
			if (b[1] - b[3] > P.bot) { continue; }
			L = P.layer(b[0] - b[2] - 4, b[1] - b[3] - 4, b[2] * 2 + 8, b[3] * 2 + 8);
			(function (bb) {
				A.solid(L, [ROCK[1], ROCK[2], ROCK[3]], function (Q) {
					var rr = PX.rng(bb[4] * 7), j, n = 5;
					for (j = 0; j < n; j++) { Q.ellipse(bb[0] + (rr() - 0.5) * bb[2] * 0.9, bb[1] + (rr() - 0.5) * bb[3] * 0.7, bb[2] * (0.45 + rr() * 0.3), bb[3] * (0.5 + rr() * 0.35), 1); }
					if (bb[4] === 2) {
						// the octopus's rock: two lobes with a crevice between them on the side toward the sand
						Q.eraser = true;
						Q.poly([OX - 9, OY - 9, OX + 4, OY - 8, OX + 6, OY + 2, OX + 1, OY + 9, OX - 12, OY + 8], 1);
						Q.eraser = false;
					}
				}, { light: -1, ly: 1, hi: 2, lo: 2 });
			})(b);
			L.lock = true;
			// large patches of green weed on the tops, and barnacles
			L.rect(L.ox, L.oy, L.w, L.h, function (px, py) { var n = fbm(px / 9, py / 7, 2, b[4]); return n > 0.66 ? (n > 0.72 ? 0x6e8a4a : 0x566e40) : -1; });
			rockTex(L, 40 + k, PX.rng(k + 70), Math.round(b[2] / 9));
			L.lock = false;
			// its shadow on the floor, thrown down and to the right
			P.each(function (px, py, c) {
				var lx = px - 3 - L.ox, ly = py - 4 - L.oy, z = P.zb[(py - P.top) * AW + px];
				if (lx < 0 || ly < 0 || lx >= L.w || ly >= L.h || !L.m[ly * L.w + lx] || (z !== Z_FLOOR && z !== Z_LOW)) { return -1; }
				return mix(c, 0x5a6658, 0.32);
			}, L.ox, L.oy, L.w + 4, L.h + 5);
			P.z = Z_ROCK;
			P.put(L);
		}
		// the dark of the crevice the octopus sits in
		P.z = Z_LOW;
		P.poly([OX - 9, OY - 8, OX + 3, OY - 7, OX + 5, OY + 2, OX + 1, OY + 8, OX - 11, OY + 7], 0x1a1e24);
		P.poly([OX - 7, OY - 6, OX + 2, OY - 5, OX + 3, OY + 1, OX - 1, OY + 5, OX - 9, OY + 5], 0x22262c);
		// the rocks that stand out of the water at the sides (and along the near side in a tall picture): broad faces,
		// some lit and some in shade, with a crease between them
		L = P.layer(-20, 130, 520, P.bot - 130);
		A.solid(L, [ROCK[0], ROCK[1], ROCK[3]], function (Q) {
			var big = [[-12, 186, 44, 30], [18, 214, 42, 22], [-6, 252, 38, 30], [22, 290, 30, 24], [494, 168, 50, 38], [462, 212, 40, 24], [490, 256, 40, 32], [462, 300, 30, 22]], j;
			if (P.bot > 330) { big.push([60, 384, 60, 24], [196, 396, 70, 20], [330, 390, 66, 22], [450, 380, 50, 26], [124, 376, 30, 12], [264, 380, 34, 10]); }
			for (j = 0; j < big.length; j++) { crag(Q, big[j][0], big[j][1], big[j][2], big[j][3], 50 + j); }
		}, { light: -1, ly: 1.2, hi: 2, lo: 3 });
		L.lock = true;
		L.rect(L.ox, L.oy, L.w, L.h, function (px, py) {
			var n = fbm(px / 26, py / 17, 2, 12), c = L.get(px, py);
			if (c === ROCK[3] || c === ROCK[0]) { return -1; }
			if (Math.abs(n - 0.6) < 0.014) { return 0x26282e; }
			if (n > 0.6) { return ROCK[2]; }
			if (n < 0.38) { return ROCK[0]; }
			return -1;
		});
		L.lock = false;
		L.edge(-1, -1, ROCK[3], 0.35);
		P.z = Z_TOP;
		P.put(L);
		S.topL = L;
	}

	// a craggy rock seen from above: a cluster of lumps round a middle
	function crag(Q, cx, cy, rx, ry, seed) {
		var r = PX.rng(seed), k, list = [[cx, cy, rx * 0.75, ry * 0.75]], a, d;
		for (k = 0; k < 9; k++) { a = r() * 6.2832; d = 0.35 + r() * 0.4; list.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, rx * (0.2 + r() * 0.3), ry * (0.2 + r() * 0.3)]); }
		Q.blobs(list, 1);
	}

	// ---------------------------------------------------------------- the water over it
	// how deep the pool is at a point: 0 in the shallows by the rocks .. 1
	function depthAt(px, py) {
		return clamp(0.2 + (fbm(px / 56, py / 40, 2, 5) - 0.5) * 1.3 + clamp((py - rimY(px)) / 40, 0, 1) * 0.4 - clamp((70 - px) / 50, 0, 1) * 0.5 - clamp((px - 410) / 50, 0, 1) * 0.5 - clamp((py - 330) / 40, 0, 1) * 0.4, 0, 1);
	}
	function water(P, S) {
		S.topL = null;
		// everything under the water takes on its colour, a little more where it is deeper
		P.each(function (px, py, c2) {
			var z = P.zb[(py - P.top) * AW + px], dep;
			if (z < Z_FLOOR || z > Z_ROCK) { return -1; }
			// what lies on the sand (shells, starfish) keeps a little more of its colour
			dep = depthAt(px, py) * (z === Z_LOW ? 0.55 : 1);
			return mix(mul(c2, mix(0xf8fbf6, 0xc4dad6, dep)), POOL, 0.05 + dep * 0.3);
		}, 0, 176, AW, P.bot - 176);
		// the water's edge against the rocks that stand out of it: a bright line of the surface, a darker one beneath
		P.each(function (px, py, c2) {
			var i2 = (py - P.top) * AW + px, z = P.zb[i2], nb;
			if (z < Z_FLOOR || z > Z_ROCK) { return -1; }
			nb = (py > P.top && P.zb[i2 - AW] >= Z_SHORE && P.zb[i2 - AW] < Z_FLOOR) || (px > 0 && P.zb[i2 - 1] === Z_TOP) || (px < AW - 1 && P.zb[i2 + 1] === Z_TOP) || (py > P.top && P.zb[i2 - AW] === Z_TOP);
			if (nb) { return mix(c2, 0xeef4f0, 0.55); }
			nb = (py > P.top + 1 && P.zb[i2 - AW * 2] >= Z_SHORE && P.zb[i2 - AW * 2] < Z_FLOOR) || (px > 1 && P.zb[i2 - 2] === Z_TOP) || (px < AW - 2 && P.zb[i2 + 2] === Z_TOP);
			if (nb) { return mix(c2, 0x1e3a3e, 0.35); }
			return -1;
		}, 0, 176, AW, P.bot - 176);
		// the bright sky lying on the water under the far rocks: a soft pale sheen in two steps, fading out into the pool
		P.each(function (px, py, c2) {
			var z = P.zb[(py - P.top) * AW + px], f = (py - rimY(px) - 2) / 12, v;
			if (z < Z_FLOOR || z > Z_ROCK || f < 0 || f > 1) { return -1; }
			v = (1 - f) * 2 + (noise(px / 40, 1, 6) - 0.5) * 0.6;
			if (Math.abs(v - 0.5) < 0.09 || Math.abs(v - 1.5) < 0.09) { v += (px + py) & 1 ? 0.2 : -0.2; }
			return v < 0.5 ? -1 : mix(c2, 0xe6ece8, v < 1.5 ? 0.18 : 0.34);
		}, 0, 176, AW, 34);
	}

	// ---------------------------------------------------------------- the postie's bicycle
	// The postie on the red bicycle, riding to the right: drawn by hand, a pixel at a time, once for every size the ride is
	// seen at (k: pixels a metre), each narrower for its height than the last as the road turns away from us and the
	// bicycle is seen more from behind. The light is the sky's, from above: the cap, the shoulders and the leaning back
	// catch it, the chest and what is under the arm are in shade. Only the legs are worked out, hip to knee to the foot on
	// its pedal, in CF turns of the cranks. The same drawings, mirrored, ride back (the face then shows a little more).
	// rows: the rider and the frame; wheel: one wheel, put at rw and fw; tilt: how many pixels the road lifts the wheel
	// ahead over the one behind; hip, bb: the hip and the bottom bracket; cr: the crank's length; ph: a part turn added
	// to the cranks (so the pedal's eight places make an even ring of pixels); l: thigh and shin; w: their widths;
	// an: the ankle from the pedal; shoe: where the shoe starts from the pedal, and its length; spoke: the size of the
	// wheel inside its tyre, where the spokes turn
	var PC = { k: 0x22242a, g: 0x9aa0a8, G: 0x3a3a40, r: BIKE[1], R: BIKE[2], d: BIKE[0], n: JACK[0], j: JACK[1], J: JACK[2], s: SKIN[1], S: SKIN[0], f: SKIN[0], h: 0x3a2a24, e: 0x2a1c1c, b: SATCH[1], B: SATCH[2], t: SATCH[0], w: 0xf0e8d8 };
	var CF = 8;
	var POST = [{
		k: 16.5, rw: [2, 21], fw: [18, 21], tilt: 2, hip: [12, 15.5], bb: [14, 27], cr: 3, ph: 0, l: [7.4, 7.6], w: [3, 2], an: [-1.5, -1], shoe: [-2, 4], spoke: 9,
		wheel: [
			"...rrrrr...",
			".dr.....kk.",
			".d.......k.",
			"d.........k",
			"k.........k",
			"k....g....k",
			"k.........k",
			"k.........k",
			".k.......k.",
			".kk.....kk.",
			"...kkkkk..."],
		rows: [
			".................JJJJ.........",
			"................jjjjjj........",
			"................nnnnnnn.......",
			"................hsses.........",
			"................hSssss........",
			".................Ssss.........",
			"..............JJjSS...........",
			".............JJjjj............",
			".............JJtjJ............",
			"............JJtjnjJ...........",
			"............JtjjnjJ...........",
			".......BBBBJjjjn.jJ...........",
			"......bbbbbJjjjn..jj..........",
			"......bbBbbjjjn...jJ..........",
			"......tbbbtjjjn....ssG..ww....",
			".......tttnnnn.......G.BBBBBB.",
			".........kkkkk.......r.bbbbbb.",
			"............g....RRRRr.bbtbbb.",
			"............RRRRR....r.tttttt.",
			"...........dr........rGGGGGGG.",
			"...........dr........r........",
			"..........d..r......r.r.......",
			".........d...r.....r..r.......",
			".........d...r....r...r.......",
			"........d....r...r.....d......",
			"........d.....r.r......d......",
			"........ddd...rr..............",
			"...........dddg...............",
			"..............................",
			"..............................",
			"..............................",
			".............................."]
	}, {
		k: 14.7, rw: [1, 19], fw: [15, 19], tilt: 2, hip: [10.5, 13.5], bb: [12, 24], cr: 2.4, ph: 0.5, l: [6.6, 6.8], w: [3, 2], an: [-1.5, -1], shoe: [-1, 3], spoke: 8,
		wheel: [
			"...rrrr...",
			".dr....kk.",
			".d......k.",
			"d........k",
			"k........k",
			"k........k",
			"k........k",
			".k......k.",
			".kk....kk.",
			"...kkkk..."],
		rows: [
			"..............JJJJ........",
			"..............nnnnnn......",
			"..............hses........",
			"..............hSsss.......",
			"...............Sss........",
			"............JJjS..........",
			"...........JJjjj..........",
			"...........JJtjJ..........",
			"..........JJtjnjJ.........",
			"..........JtjjnjJ.........",
			".....BBBBJjjjn.jj.........",
			"....bbBbbjjjn...jJ........",
			"....tbbbtjjjn...ssG..ww...",
			".....tttnnnn......G.BBBBB.",
			"........kkkk......r.bbbbb.",
			"..........g...RRRRr.bbtbb.",
			"..........RRRR....r.ttttt.",
			".........dr.......rGGGGGG.",
			".........d.r......rr......",
			"........d..r.....r.r......",
			"........d..r....r..r......",
			".......d...r...r....d.....",
			".......d....r.r.....d.....",
			".......dd...rr............",
			".........dddg.............",
			"..........................",
			"..........................",
			"..........................",
			".........................."]
	}, {
		k: 13.2, rw: [1, 17], fw: [13, 17], tilt: 2, hip: [9, 12.5], bb: [10, 22], cr: 2.2, ph: 0.5, l: [5.9, 6.1], w: [2, 2], an: [-1, -1], shoe: [-1, 3], spoke: 7,
		wheel: [
			"..rrrrr..",
			".d.....k.",
			"d.......k",
			"d.......k",
			"k...g...k",
			"k.......k",
			"k.......k",
			".k.....k.",
			"..kkkkk.."],
		rows: [
			"............JJJJ........",
			"............nnnnnn......",
			"............hses........",
			"............hSsss.......",
			".............Sss........",
			"..........JJjS..........",
			".........JJjtj..........",
			".........JJtjJ..........",
			"........JJtjnjJ.........",
			"....BBBJjjjn.jJ.........",
			"...bbBbjjjn...jj........",
			"...tbbtjjn....ssG.ww....",
			"....ttnnnn......G.BBBB..",
			".......kkkk.....r.bbbb..",
			".........g..RRRRr.btbb..",
			".........RRR....r.tttt..",
			"........dr......rGGGGG..",
			"........dr.....rr.......",
			".......d.r....r.r.......",
			".......d..r..r...d......",
			"......d...r.r....d......",
			"......dd..rr............",
			"........ddg.............",
			"........................",
			"........................",
			"........................"]
	}, {
		k: 11.8, rw: [1, 15], fw: [12, 15], tilt: 2, hip: [7, 10.5], bb: [9, 19], cr: 2, ph: 0, l: [5.3, 5.4], w: [2, 1], an: [-1, -1], shoe: [-1, 3], spoke: 0,
		wheel: [
			"..rrr..",
			".d...k.",
			"d.....k",
			"k.....k",
			"k.....k",
			"k.....k",
			".k...k.",
			"..kkk.."],
		rows: [
			"..........JJJ.......",
			"..........nnnnn.....",
			"..........hses......",
			"...........Sss......",
			"........JJjS........",
			".......JJjtj........",
			".......JJtjJ........",
			"...BBBJJtjnjJ.......",
			"..bBbbJjjn..j.......",
			"..tbtjjjn...sG..ww..",
			".....nnnn....G.BBBB.",
			".....kkkk....r.btbb.",
			".......g..RRRr.tttt.",
			".......RRR...rGGGGG.",
			"......dr....r.r.....",
			"......d.r...r.r.....",
			".....d..r..r..d.....",
			".....d..r.r....d....",
			".........rr.........",
			".....ddddg..........",
			"....................",
			"....................",
			"...................."]
	}, {
		k: 10.3, rw: [1, 13], fw: [10, 13], tilt: 1, hip: [5.5, 9.5], bb: [7, 16], cr: 1.8, ph: 0, l: [4.6, 4.75], w: [2, 1], an: [-1, -1], shoe: [-1, 2], spoke: 0,
		wheel: [
			".rrrr.",
			"d....k",
			"k....k",
			"k....k",
			"k....k",
			"k....k",
			".kkkk."],
		rows: [
			"........jjjn.....",
			"........hss......",
			".........Ss......",
			".......JjS.......",
			"......JJtj.......",
			"......JtjnJ......",
			"..BBBJjjn.j......",
			".bBbbJjjn.j......",
			".tttjjjn..sG.ww..",
			"....nnnn...G.BBB.",
			"....kkkk...r.ttt.",
			"......RRRRRrGGGG.",
			".....dr....r.....",
			".....dr...rr.....",
			"....d.r..r..d....",
			"....d..rr...d....",
			".....ddg.........",
			".................",
			".................",
			"................."]
	}, {
		k: 8.8, rw: [1, 11], fw: [8, 11], tilt: 1, hip: [5, 7.5], bb: [6, 14], cr: 1.4, ph: 0, l: [3.95, 4.05], w: [2, 1], an: [-0.5, -1], shoe: [-1, 2], spoke: 0,
		wheel: [
			".rrr.",
			"d...k",
			"k...k",
			"k...k",
			"k...k",
			".kkk."],
		rows: [
			".......jjn....",
			".......hf.....",
			".......Ss.....",
			".....JJj......",
			".....JtjJ.....",
			"..BBJjn.j.....",
			".tbbjjn.sG..w.",
			"....nnn..G.BBB",
			"....kkk..r.ttt",
			".....RRRRrGGGG",
			"....dr...r....",
			"....dr..rr....",
			"...d..r.r.d...",
			"......rr......",
			"....ddg.......",
			"..............",
			".............."]
	}, {
		k: 7.4, rw: [1, 10], fw: [6, 10], tilt: 1, hip: [4, 6.5], bb: [5, 12], cr: 1.2, ph: 0, l: [3.3, 3.4], w: [2, 1], an: [0, -1], shoe: [-1, 2], spoke: 0,
		wheel: [
			".kk.",
			"k..k",
			"k..k",
			"k..k",
			".kk."],
		rows: [
			".....jjn...",
			".....Sf....",
			"....JJj....",
			"....JtjJ...",
			".BBJjn.j...",
			".tbjjn.sG..",
			"...nnn..GBB",
			"...kkk..rtt",
			"....RRRRrGG",
			"...dr...r..",
			".....r.rr..",
			".....rr.d..",
			".....g.....",
			"...........",
			"..........."]
	}, {
		k: 6.2, rw: [1, 8], fw: [5, 8], tilt: 0, hip: [3, 5.5], bb: [4, 9], cr: 1, ph: 0, l: [2.4, 2.4], w: [1, 1], an: [0, -1], shoe: [0, 1], spoke: 0,
		wheel: [
			".k.",
			"k.k",
			"k.k",
			".k."],
		rows: [
			"....jjn...",
			"....Sf....",
			"...JJj....",
			".BBJjnJ...",
			".tbjn.sG..",
			"..nnn..rBB",
			"..kkk..rtt",
			"...RRRRr..",
			"...r.r.d..",
			"....g.....",
			"..........",
			".........."]
	}, {
		k: 5.2, rw: [1, 7], fw: [4, 7], tilt: 0, hip: [2.5, 4.5], bb: [3, 7], cr: 1, ph: 0, l: [2.2, 2.2], w: [1, 1], an: [0, -1], shoe: [0, 1], spoke: 0,
		wheel: [
			"kk",
			"kk",
			"kk"],
		rows: [
			"...jj...",
			"...Sf...",
			"..JJj...",
			".BJjj...",
			".bjjnsB.",
			"..nn.rt.",
			"..RRRr..",
			"...g....",
			"........",
			"........"]
	}, {
		k: 4.4, rw: [1, 6], fw: [3, 6], tilt: 0, hip: [1.5, 4.5], bb: [2, 6], cr: 1, ph: 0, l: [1.8, 1.8], w: [1, 1], an: [0, -1], shoe: [0, 1], spoke: 0,
		wheel: [
			"kk",
			"kk",
			"kk"],
		rows: [
			"..jj..",
			"..Sf..",
			".JJj..",
			"BJjj..",
			"bjnsB.",
			".nnrt.",
			"..g...",
			"......",
			"......"]
	}, {
		k: 3.8, rw: [1, 5], fw: [3, 5], tilt: 0, hip: [1.5, 3.5], bb: [2, 6], cr: 1, ph: 0, l: [1.6, 1.6], w: [1, 1], an: [0, 0], shoe: [0, 1], spoke: 0,
		wheel: [
			"k",
			"k",
			"k"],
		rows: [
			"..j..",
			"..f..",
			".Jj..",
			"bJjs.",
			".nnB.",
			"..r..",
			".....",
			"....."]
	}];
	function cycSize(k) {
		var j, best = 0, d, bd = 99;
		for (j = 0; j < POST.length; j++) { d = Math.abs(POST[j].k - k); if (d < bd) { bd = d; best = j; } }
		return best;
	}
	// rows of letters put on a surface with their top left at x, y
	function letters(Q, rows, x, y, map) {
		var i, j, c;
		for (j = 0; j < rows.length; j++) {
			for (i = 0; i < rows[j].length; i++) {
				if (rows[j].charAt(i) === ".") { continue; }
				c = map[rows[j].charAt(i)];
				if (c == null) { throw new Error("causeway: no colour for '" + rows[j].charAt(i) + "'"); }
				Q.px(x + i, y + j, c);
			}
		}
	}
	// one leg, from the hip to the foot on its pedal, a being the turn of that pedal's crank; near: the leg on our side,
	// lit along its top (the far one is thinner and in the bicycle's shade)
	function postLeg(Q, o, a, near) {
		var px = o.bb[0] + Math.round(Math.cos(a) * o.cr), py = o.bb[1] + Math.round(Math.sin(a) * o.cr), ax = px + o.an[0], ay = py + o.an[1];
		var dx = ax - o.hip[0], dy = ay - o.hip[1], n = Math.sqrt(dx * dx + dy * dy), d = Math.min(n, o.l[0] + o.l[1] - 0.01), m = (o.l[0] * o.l[0] - o.l[1] * o.l[1] + d * d) / (2 * d), h = Math.sqrt(Math.max(0, o.l[0] * o.l[0] - m * m));
		// the knee is always ahead of the line from hip to ankle
		var kx = o.hip[0] + (dx * m + dy * h) / n, ky = o.hip[1] + (dy * m - dx * h) / n, L = new PX.Surface(Q.w, Q.h, 0, 0), thin = near ? 0 : 1;
		L.line(o.hip[0], o.hip[1], kx, ky, near ? JACK[1] : JACK[0], Math.max(1, o.w[0] - thin)); L.line(kx, ky, ax, ay, near ? JACK[1] : JACK[0], Math.max(1, o.w[1] - thin));
		if (near && o.w[0] > 1) { L.edge(0, -1, JACK[2], 1); }
		if (o.cr > 1.5) { Q.line(o.bb[0], o.bb[1], px, py, PC.G, 1); }
		Q.put(L);
		Q.rect(px + o.shoe[0], py, o.shoe[1], 1, 0x16161c);
	}
	// one drawing of the ride: f, the turn of the cranks; back: riding home (the wheel ahead is then the lower one)
	function postFrame(Q, o, f, back) {
		var a = (f + o.ph) / CF * 6.2832, up = back ? -1 : 1, dr = o.tilt > 1 ? up : 0, df = o.tilt > 0 ? -up : 0;
		PC.f = back ? SKIN[1] : SKIN[0];
		postLeg(Q, o, a + Math.PI, false);
		letters(Q, o.wheel, o.rw[0], o.rw[1] + dr, PC); letters(Q, o.wheel, o.fw[0], o.fw[1] + df, PC);
		letters(Q, o.rows, 0, 0, PC);
		postLeg(Q, o, a, true);
	}
	// every size, every turn of the cranks, riding out and riding back; S.cycA: where each meets the road (the middle of
	// the bicycle, under its tyres); S.spoke: the spokes of a wheel in four turns, S.cycW: where they go on each drawing
	function riders(P, S) {
		var d, i, f, o, W, H, up, dr, df;
		P.z = 0;
		S.cyc = [[], []]; S.cycA = [[], []]; S.cycW = [[], []]; S.spoke = [];
		for (d = 0; d < 2; d++) {
			for (i = 0; i < POST.length; i++) {
				o = POST[i]; W = o.rows[0].length; H = o.rows.length + 1;
				S.cyc[d].push([]);
				for (f = 0; f < CF; f++) {
					(function (oo, ff, dd, ii) { S.cyc[dd][ii].push(P.sprite(W, H, function (Q) { postFrame(Q, oo, ff, dd === 1); })); })(o, f, d, i);
				}
				f = (o.rw[0] + o.fw[0] + o.wheel[0].length) / 2;
				S.cycA[d].push([d ? W - f : f, o.rows.length - 0.5]);
				up = d ? -1 : 1; dr = o.tilt > 1 ? up : 0; df = o.tilt > 0 ? -up : 0;
				S.cycW[d].push(d ? [W - o.rw[0] - 1 - o.spoke, o.rw[1] + 1 + dr, W - o.fw[0] - 1 - o.spoke, o.fw[1] + 1 + df] : [o.rw[0] + 1, o.rw[1] + 1 + dr, o.fw[0] + 1, o.fw[1] + 1 + df]);
			}
		}
		for (i = 0; i < POST.length; i++) {
			S.spoke.push([]);
			for (f = 0; f < 4 && POST[i].spoke; f++) {
				(function (n, ff) {
					S.spoke[i].push(P.sprite(n, n, function (Q) {
						var j, sa, c = (n - 1) / 2;
						for (j = 0; j < 2; j++) { sa = ff * Math.PI / 8 + j * Math.PI / 2; Q.line(c - Math.cos(sa) * c, c - Math.sin(sa) * c, c + Math.cos(sa) * c, c + Math.sin(sa) * c, 0x9aa0a8, 1); }
					}));
				})(POST[i].spoke, f);
			}
		}
	}

	// ---------------------------------------------------------------- the octopus
	// the pool's water over a colour, where it is shallow (as the octopus's crevice is)
	function underwater(px, py, c) { return mix(mul(c, 0xeef6f2), POOL, 0.1); }
	// its body in the crevice, seen from above: the mantle lying back into the rock, the arms coiled at its front
	function octBody(Q, cols) {
		A.solid(Q, [cols[0], cols[1], cols[2]], function (L) {
			L.ellipse(OX + 2, OY - 2.5, 7, 5.6, 1);
			L.ellipse(OX - 2.5, OY + 2.5, 5, 3.8, 1);
		}, { light: -1, hi: 1, lo: 2 });
		// a few soft mottles on the mantle, and the light along its top
		Q.lock = true;
		Q.rect(OX - 10, OY - 9, 20, 16, function (px, py) { return noise(px / 2.2, py / 2.2, 17) > 0.77 ? cols[0] : -1; });
		Q.line(OX - 1, OY - 6, OX + 5, OY - 6.5, cols[3], 1);
		Q.lock = false;
		// two arms coiled up at the front
		Q.circle(OX - 6.5, OY + 4.5, 2.2, cols[1]); Q.px(OX - 7, OY + 4, cols[0]); Q.px(OX - 7.5, OY + 3, cols[2]);
		Q.circle(OX - 1, OY + 5.5, 2, cols[1]); Q.px(OX - 1, OY + 5, cols[0]); Q.px(OX - 2, OY + 4.5, cols[2]);
	}
	// its eye on the side of the head: 0 shut, 1 half, 2 open (gold, with the bar of its pupil)
	function octEye(Q, n, cols) {
		var x = OX + 2, y = OY + 1;
		if (n === 0) { Q.rect(x - 1, y, 3, 1, cols[0]); Q.rect(x - 1, y - 1, 3, 1, cols[2]); return; }
		if (n === 1) { Q.rect(x - 1, y - 1, 3, 2, 0xc89838); Q.rect(x - 1, y - 1, 3, 1, cols[1]); Q.rect(x - 1, y, 3, 1, 0x1a1418); return; }
		Q.rect(x - 1, y - 1, 3, 3, 0xe0b040); Q.px(x - 1, y - 1, 0xffe080); Q.rect(x - 1, y, 3, 1, 0x1a1418); Q.rect(x - 1, y - 2, 3, 1, cols[1]);
	}
	// The moving arm as a chain of short segments, thick at the body and thin at the tip: e how far it has uncurled
	// (0 coiled .. 1 reaching), c how the tip curls, a0 which way it reaches. Suckers show along its underside.
	function octArm(Q, e, c, a0, cols) {
		var n = 18, k, ang = a0, x = ARMX + 0.5, y = ARMY + 0.5, len = 1.45, w, pts = [], nx, ny;
		for (k = 0; k < n; k++) {
			ang += (1 - e) * 0.62 + e * (c * Math.max(0, k / n - 0.55) * 1.4 + Math.sin(k * 0.7 + a0 * 3) * 0.05);
			x += Math.cos(ang) * len; y += Math.sin(ang) * len;
			pts.push(x, y, ang);
		}
		for (k = n - 1; k >= 0; k--) {
			w = 1.7 * Math.pow(1 - k / n, 0.8) + 0.45;
			x = pts[k * 3]; y = pts[k * 3 + 1]; ang = pts[k * 3 + 2];
			nx = -Math.sin(ang); ny = Math.cos(ang);
			Q.circle(x, y, w, cols[1]);
			Q.circle(x - 0.35, y - 0.35, Math.max(0.4, w - 0.6), cols[2]);
			if (w > 1) { Q.px(x - w * 0.5, y - w * 0.6, cols[3]); }
			// the suckers, pale, on the side the arm curls toward
			if (e > 0.25 && k % 2 === 0 && w > 0.75) { Q.px(x + nx * (w - 0.4), y + ny * (w - 0.4), 0xf4dcc4); }
		}
	}
	// the arm's poses, from coiled to reaching and feeling about
	var ARM = [[0, 0, 2.2], [0.2, 0.4, 2.3], [0.4, 0.6, 2.35], [0.6, 0.8, 2.4], [0.8, 1, 2.45], [1, 1.2, 2.5], [1, 0.5, 2.7], [1, 1.8, 2.35], [0.92, -1, 2.55]];
	function octopus(P, S) {
		var k, cols = [CAMO, ORANGE];
		S.octBody = []; S.octArm = [[], []]; S.octEye = [[], []];
		for (k = 0; k < 2; k++) {
			(function (cc) {
				var Q = new PX.Surface(26, 22, OX - 13, OY - 11);
				octBody(Q, cc);
				S.octBody.push(P.sprite(Q));
			})(cols[k]);
		}
		for (k = 0; k < ARM.length; k++) {
			(function (a) {
				var j;
				for (j = 0; j < 2; j++) {
					var Q = new PX.Surface(56, 44, ARMX - 34, ARMY - 16);
					octArm(Q, a[0], a[1], a[2], cols[j]);
					if (!j) { Q.each(underwater); }
					S.octArm[j].push(P.sprite(Q.trim()));
				}
			})(ARM[k]);
		}
		for (k = 0; k < 3; k++) {
			(function (n) {
				var j;
				for (j = 0; j < 2; j++) { var Q = new PX.Surface(7, 6, OX - 1, OY - 3); octEye(Q, n, cols[j]); if (!j) { Q.each(underwater); } S.octEye[j].push(P.sprite(Q.trim())); }
			})(k);
		}
		// paint it into the picture as it is most of the time: still, coiled, eye shut, rock-coloured
		var B = new PX.Surface(26, 22, OX - 13, OY - 11);
		octBody(B, CAMO); octEye(B, 0, CAMO);
		// not over the lip of the rock in front of it
		B.each(function (px, py) { var z = P.zb[(py - P.top) * AW + px]; if (z > Z_OCT) { B.m[(py - B.oy) * B.w + (px - B.ox)] = 0; } return -1; });
		P.z = Z_OCT; P.put(B);
	}

	// ---------------------------------------------------------------- the other creatures and the weed
	var CRABC = { k: CRAB[0], d: CRAB[1], m: CRAB[2], l: CRAB[3], e: 0x1a1a14, r: 0xa86a3a };
	function creatures(P, S) {
		var k, j;
		// a shore crab seen from above, walking sideways: two steps of its legs, and its claws raised
		S.crab = [P.sprite([
			"..k.....k..",
			".dmk...kmd.",
			"..dd...dd..",
			"k..dmlmd..k",
			".kdmmlmmdk.",
			"k.dmmmmmd.k",
			".k.dmmmd.k.",
			"k..k...k..k"], CRABC), P.sprite([
			"..k.....k..",
			".dmk...kmd.",
			"..dd...dd..",
			".k.dmlmd.k.",
			"k.dmmlmmd.k",
			".kdmmmmmdk.",
			"k..dmmmd..k",
			".k.......k."], CRABC), P.sprite([
			"dmk.....kmd",
			".dk.....kd.",
			"..dd...dd..",
			"k..dmlmd..k",
			".kdmmlmmdk.",
			"k.dmmmmmd.k",
			".k.dmmmd.k.",
			"k..k...k..k"], CRABC)];
		// a beadlet anemone: shut, half open, open with its ring of tentacles
		S.anem = [];
		for (k = 0; k < 3; k++) {
			(function (n) {
				S.anem.push(P.sprite(11, 11, function (Q) {
					var j2, a;
					if (n === 0) { A.solid(Q, [ANEM[0], ANEM[1], ANEM[2]], function (L) { L.ellipse(5.5, 5.5, 2.6, 2.3, 1); }, { light: -1, hi: 1, lo: 1 }); Q.px(4, 4, ANEM[3]); return; }
					for (j2 = 0; j2 < 12; j2++) {
						a = j2 / 12 * 6.2832;
						Q.line(5.5 + Math.cos(a) * 1.5, 5.5 + Math.sin(a) * 1.5, 5.5 + Math.cos(a) * (n === 1 ? 3.2 : 4.8), 5.5 + Math.sin(a) * (n === 1 ? 3.2 : 4.8), j2 % 2 ? ANEM[2] : ANEM[1], 1);
						if (n === 2) { Q.px(5.5 + Math.cos(a) * 4.8, 5.5 + Math.sin(a) * 4.8, ANEM[3]); }
					}
					Q.circle(5.5, 5.5, 1.8, ANEM[0]); Q.px(5, 5, 0x3a0a14);
					for (j2 = 0; j2 < 4; j2++) { a = j2 / 4 * 6.2832 + 0.4; Q.px(5.5 + Math.cos(a) * 2.2, 5.5 + Math.sin(a) * 2.2, 0x4a8ad0); }
				}));
			})(k);
		}
		S.anemAt = [[134, 224], [160, 235], [96, 196], [266, 197], [414, 201], [344, 218], [36, 232]];
		if (P.bot > 300) { S.anemAt.push([160, 296], [312, 316], [86, 372], [380, 380]); }
		// fronds of sea lettuce and wrack moving in the water: each baked leaning a little this way and that
		S.weed = [];
		var spots = [[62, 192, 18, 1], [148, 194, 22, 0], [206, 193, 15, 1], [300, 194, 20, 0], [376, 192, 24, 1], [446, 196, 16, 0], [180, 228, 12, 0], [358, 240, 13, 1]];
		if (P.bot > 300) { spots.push([140, 360, 20, 1], [280, 350, 18, 0], [420, 330, 22, 1], [60, 330, 16, 0]); }
		S.weedAt = [];
		for (k = 0; k < spots.length; k++) {
			for (j = 0; j < 3; j++) {
				(function (sp, kk, jj) {
					var len = Math.round(sp[2] * (0.65 + jj * 0.25)), wd = 2 + ((kk + jj) % 3), green = sp[3] ? WEED : [WRACK[0], WRACK[1], WRACK[2], 0xa89a48];
					var base = P.sprite(wd * 2 + 6, len + 2, function (Q) {
						var j2, x, y, w;
						for (j2 = 0; j2 < len; j2++) {
							y = len - j2; x = wd + 3 + Math.sin(j2 * 0.35 + kk + jj * 2) * 1.4;
							w = wd * Math.sin(Math.PI * Math.min(1, (j2 + 2) / (len + 1))) * 0.8 + 0.6;
							Q.rect(x - w, y, w * 2, 1, green[1]);
							Q.px(x - w, y, green[0]); Q.px(x + w - 1, y, green[2]);
							if (j2 % 3 === 0) { Q.px(x, y, green[3]); }
						}
					});
					S.weed.push(base);
					S.weedAt.push([sp[0] - wd - 3 + (jj - 1) * 5, sp[1] + (jj % 2), sp[1] < 200 ? 1 : 0, kk * 1.3 + jj]);
				})(spots[k], k, j);
			}
		}
		// oystercatchers: black above, white below, a long orange bill and pink legs
		var OYC = { k: 0x16161c, K: 0x2e2e36, w: 0xf2f2ec, o: 0xe8682a, p: 0xe09090, r: 0xc02020 };
		S.oyc = [P.sprite(["...kkr..", "..kkKkoo", "kkkKkk..", ".wwwww..", "..p.p..."], OYC), P.sprite(["...kkr..", "..kkKkoo", "kkkKkk..", ".wwwww..", "...pp..."], OYC), P.sprite(["........", "..kkr...", "kkkKkk..", ".wwwwkoo", "..p.p..o"], OYC)];
		// the chapel's flag lifting in the breeze, and a gull for the sky
		S.flag = [P.sprite(["bw.", "bww", "bw."], { b: 0x2a4a8a, w: 0xf2f2ec }), P.sprite(["bww.", "bwww", "b..."], { b: 0x2a4a8a, w: 0xf2f2ec }), P.sprite(["bwww", "bww.", "b..."], { b: 0x2a4a8a, w: 0xf2f2ec })];
		// clouds, and soft shapes for their shadows on the sand and the light lying on the pool
		S.clouds = [
			P.sprite(A.cloud(null, 0, 0, 96, 20, CLOUD, 3, { light: -1 }).trim()),
			P.sprite(A.cloud(null, 0, 0, 64, 15, CLOUD, 7, { light: -1 }).trim()),
			P.sprite(A.cloud(null, 0, 0, 120, 24, CLOUD, 11, { light: -1 }).trim()),
			P.sprite(A.cloud(null, 0, 0, 44, 10, CLOUD, 5, { light: -1 }).trim())
		];
		S.shadow = [];
		for (k = 0; k < 2; k++) {
			(function (w, h) {
				S.shadow.push(P.sprite(w, h, function (Q) {
					var rr = PX.rng(5 + w), j, list = [];
					for (j = 0; j < 8; j++) { list.push([w * (0.14 + rr() * 0.72), h * (0.3 + rr() * 0.4), w * (0.08 + rr() * 0.1), h * (0.2 + rr() * 0.2)]); }
					Q.blobs(list, WET);
				}));
			})(k ? 120 : 170, k ? 14 : 20);
		}
		// colours the moving shadows and light make, so the palette keeps them
		S.swatch = P.sprite(40, 2, function (Q) {
			var list = [WETS[1], WETS[3], WETS[5], SANDS[1], SANDS[2], CHANS[1], CHANS[2], GLARE[0], SETT[2], SETT[3], KERB[0]], k2;
			for (k2 = 0; k2 < list.length; k2++) { Q.px(k2 * 2, 0, shadeFlat(list[k2])); Q.px(k2 * 2, 1, mix(list[k2], 0xe2e6e0, 0.42)); }
		});
	}

	// ---------------------------------------------------------------- moving light on the floor of the pool
	// The light through the moving surface lies on the sand in short curved flecks that drift slowly: thickest in the
	// shallows, none in the deep, and only on bare sand. NC frames that loop; for each, the pixels it lights.
	var NC = 16;
	function causticSteps(from, to) {
		return function (P, S) {
			var k, x, y, i, v, w, a, list, top = P.top, y0 = 192;
			if (!S.cauF) {
				S.cauF = [];
				// how hard it is for each pixel to catch the light: the deeper the harder; 9 for anything but bare sand
				S.cauM = new Float32Array(AW * Math.max(1, P.bot - y0));
				for (y = y0; y < P.bot; y++) { for (x = 0; x < AW; x++) { i = (y - top) * AW + x; S.cauM[(y - y0) * AW + x] = P.zb[i] === Z_FLOOR ? 0.4 + depthAt(x, y) * 0.62 : 9; } }
			}
			for (k = from; k < to; k++) {
				a = k / NC * 6.2832; list = [];
				for (y = y0; y < P.bot; y++) {
					for (x = 0; x < AW; x++) {
						w = S.cauM[(y - y0) * AW + x]; if (w > 1) { continue; }
						// two families of wavy lines bending as the surface moves, broken into short flecks
						v = Math.abs(Math.sin(x * 0.11 + y * 0.04 + Math.sin(y * 0.1 + a) * 2.1 + Math.sin((x + y) * 0.05 - a) * 0.9 + a));
						if (v > 0.1) { v = Math.abs(Math.sin(y * 0.16 - x * 0.03 + Math.sin(x * 0.08 - a * 2) * 1.9 + Math.sin((x - y) * 0.06 + a) * 0.8 - a)); }
						if (v > 0.1 || noise(x / 4.5 + Math.cos(a) * 0.8, y / 3 + Math.sin(a) * 0.8, 9) < w) { continue; }
						list.push((y - top) * AW + x);
					}
				}
				S.cauF[k] = new Int32Array(list);
			}
			if (to >= NC) { S.cauM = null; }
		};
	}

	// ---------------------------------------------------------------- alive
	function start(R, S) {
		var r = R.rnd, life = R.life, ib = R.ib, base = R.base, k, j;
		var wind = FX.wind(R, { speed: 1.2, base: 0.45, gust: 0.7 });
		var SHF = R.table(shadeFlat), LIFT = R.table(function (c) { return mix(c, 0xe2e6e0, 0.42); }), RIDE = R.table(function (c) { return mix(mul(c, 0x8a9290), WET, 0.45); });
		var BRT = R.table(function (c) { return mix(c, 0xf6f2e2, 0.3); });
		// the light's frames with only what is inside the visible columns, made again when those change
		var cau = [], cauX0 = -1, cauX1 = -1;
		var chan = FX.ripples(R, { x0: 0, x1: 480, y0: HZ + 4, y1: 204, z: Z_CHAN, n: 50, cols: [0xe0e8e4, 0xa8c6c4, 0x4a7e84], near: 4, speed: 0.9 });
		var glint = FX.twinkle(R, S.glints, { cols: [0xe8ece4, 0xffffff], speed: 1.6, rest: 0.55, z: Z_WET });
		var gulls = FX.flock(R, { col: 0x3a4048, y0: R.top + 20, y1: 50, z: Z_CLOUD, every: [18, 40], speed: 12, n: [2, 5] });
		var oCloud = { z: Z_CLOUD }, oCyc = { z: 0, flip: false }, oFlag = { z: Z_ISLE }, oPool = { z: Z_WEED }, oCrab = { z: Z_CRAB, flip: false }, oOct = { z: Z_OCT }, oBird = { z: 0, flip: false }, oAn = { z: Z_ROCK + 1 };
		var clouds = [{ x: 196, y: 4, v: 3.2, s: 0 }, { x: 290, y: 30, v: 2.6, s: 1 }, { x: 340, y: -10, v: 3.6, s: 2 }, { x: 40, y: 44, v: 2.2, s: 3 }];
		// a tall picture has more sky, and more clouds in it
		if (R.top < -20) { clouds.push({ x: 120, y: R.top + 30, v: 4, s: 2 }, { x: 360, y: R.top + 70, v: 3.4, s: 0 }, { x: 200, y: -50, v: 3, s: 1 }); }
		var shadows = [{ x: 40, y: 104, v: 9 }, { x: 300, y: 128, v: 12 }];
		// the postie: at home off to the left, riding out, on the island, riding back
		var post = { st: "home", wait: 4, s: SHOME, dist: 0, dir: 1 };
		// the octopus: resting, or stirred (its eye opens, its arm comes out and feels about, goes back), or a wave of colour
		var oct = { st: "rest", tm: 0, eye: 0, arm: 0, col: 0, wave: -1, due: 30 + r() * 20, blink: 0 };
		var FEEL = [5, 6, 5, 7, 8, 5, 6, 7, 5];
		// the crab: under its rock, coming out, stopping, going back
		var crab = { st: "in", tm: 0, wait: 6, x: 150, tx: 0, face: 1, step: 0, wave: 0 };
		var an = [];
		for (k = 0; k < S.anemAt.length; k++) { an.push({ n: r() < 0.7 ? 2 : 1, tm: 5 + r() * 30 }); }
		// two oystercatchers picking over the wet sand in front of the causeway
		var oyc = [{ x: 176, y: 152, v: 0, tm: 2, face: 1, probe: 0 }, { x: 214, y: 156, v: 0, tm: 4, face: -1, probe: 0 }];
		var tideT = 0;
		// the side channel's bed where it is still bare sand in the finished picture: rocks and reflections cover some
		var tideN = 0, tideD, tideI, tideQ;
		for (k = 0; k < S.tideD.length; k++) { if (R.zb[S.tideI[k]] === Z_WET) { tideN++; } }
		tideD = new Float32Array(tideN); tideI = new Int32Array(tideN); tideQ = new Int32Array(tideN); tideN = 0;
		for (k = 0; k < S.tideD.length; k++) { if (R.zb[S.tideI[k]] === Z_WET) { tideD[tideN] = S.tideD[k]; tideI[tideN] = S.tideI[k]; tideQ[tideN] = S.tideQ[k]; tideN++; } }
		function cauCull() {
			var k2, src, nn, i2, m, x;
			cauX0 = R.x0; cauX1 = R.x1; cau.length = 0;
			for (k2 = 0; k2 < NC; k2++) {
				src = S.cauF[k2]; nn = 0;
				for (i2 = 0; i2 < src.length; i2++) { x = src[i2] % AW; if (x >= cauX0 && x < cauX1) { nn++; } }
				m = new Int32Array(nn); nn = 0;
				for (i2 = 0; i2 < src.length; i2++) { x = src[i2] % AW; if (x >= cauX0 && x < cauX1) { m[nn++] = src[i2]; } }
				cau.push(m);
			}
		}
		function postStep(dt) {
			var s0 = post.s, stp;
			if (post.st === "home") {
				post.wait -= dt;
				// nobody comes by when the scene is set to be still
				if (post.wait <= 0 && life > 0) { post.st = "out"; post.dir = 1; post.s = SHOME; }
			} else if (post.st === "out") {
				stp = 5.2 * dt;
				if (SEND - post.s <= stp) { post.s = SEND; post.st = "isle"; post.wait = 14 + r() * 12; }
				else { post.s += stp; post.dist += stp; }
				// rattling over the near end of the causeway stirs the octopus
				if (s0 < 2 && post.s >= 2) { stir(); }
			} else if (post.st === "isle") {
				post.wait -= dt;
				if (post.wait <= 0) { post.st = "back"; post.dir = -1; }
			} else if (post.st === "back") {
				stp = 5.2 * dt;
				if (post.s - SHOME <= stp) { post.s = SHOME; post.st = "home"; post.wait = 8 + r() * 14; }
				else { post.s -= stp; post.dist += stp; }
				if (s0 > 4 && post.s <= 4) { stir(); }
			}
		}
		function drawPost() {
			var u, ki, d, s, x, y, f, at;
			if (post.st === "home" || post.st === "isle") { return; }
			u = uAt(post.s); ki = cycSize(F * u); d = post.dir < 0 ? 1 : 0;
			// the cranks go round once in 4.4 m
			f = Math.floor(post.dist / 4.4 * CF) % CF;
			s = S.cyc[d][ki][f]; at = S.cycA[d][ki];
			x = Math.floor(rX(u) - at[0] + 0.5); y = Math.floor(rY(u) - at[1] + 0.5);
			// its depth is the road's where its lower wheel touches: the posts along the kerb are a step nearer
			oCyc.z = zU(rowU(y + s.h - 1)); oCyc.flip = d === 1;
			R.spr(s, x, y, oCyc);
			// and upside down in the wet sand, below the wall's reflection
			vspr(R, s, x, rY(u) + 2 * wallH(u) - (s.h - 1 - at[1]), RIDE, Z_WET, d === 1);
		}
		function stir() {
			if (oct.st === "rest" || oct.st === "wave") { oct.st = "wake"; oct.tm = 0; }
		}
		function octStep(dt) {
			var t0 = oct.tm, a;
			oct.tm += dt; a = oct.tm;
			if (oct.st === "rest") {
				oct.eye = 0; oct.arm = 0; oct.col = 0;
				oct.due -= dt;
				// when nobody comes by, it stirs on its own now and then; otherwise a wave of colour passes over it
				if (oct.due <= 0) { oct.st = life > 0 || r() < 0.5 ? "wave" : "wake"; oct.tm = 0; oct.wave = -6; oct.due = 25 + r() * 30; }
				// now and then it opens its eye a crack and shuts it
				oct.blink -= dt;
				if (oct.blink <= 0) { oct.blink = 6 + r() * 10; }
				if (oct.blink < 1.2) { oct.eye = 1; }
			} else if (oct.st === "wave") {
				// a band of colour runs over it, front to back, and is gone
				oct.wave = a * 14 - 6;
				oct.eye = a > 0.6 && a < 2 ? 1 : 0;
				if (a > 2.6) { oct.st = "rest"; oct.wave = -1; }
			} else if (oct.st === "wake") {
				// the eye opens, the colour comes up, the arm uncurls, feels over the sand, and goes back
				oct.eye = a < 0.5 ? 1 : 2;
				oct.col = clamp((a - 1) / 1.5, 0, 1);
				if (a < 2.2) { oct.arm = 0; }
				else if (a < 4.2) { oct.arm = Math.min(5, 1 + Math.floor((a - 2.2) / 0.4)); }
				else if (a < 4.2 + FEEL.length * 0.9) { oct.arm = FEEL[Math.floor((a - 4.2) / 0.9)]; }
				else if (a < 6.2 + FEEL.length * 0.9) { oct.arm = Math.max(0, 4 - Math.floor((a - 4.2 - FEEL.length * 0.9) / 0.4)); }
				else { oct.arm = 0; oct.col = clamp(1 - (a - 6.2 - FEEL.length * 0.9) / 2, 0, 1); oct.eye = 1; }
				if (a > 9.5 + FEEL.length * 0.9) { oct.st = "rest"; oct.tm = 0; oct.due = 20 + r() * 25; oct.col = 0; }
			}
		}
		function drawOct() {
			var bs = S.octBody[1], c = oct.col, w, e, as;
			// the colour coming up spreads from its front (the left) back over its body
			if (c > 0) { band(R, bs, bs.x, bs.y, 0, Math.round(c * (bs.w + 2)), Z_OCT); }
			if (oct.wave > -6 && oct.st === "wave") { band(R, bs, bs.x, bs.y, oct.wave, oct.wave + 5, Z_OCT); }
			as = S.octArm[c > 0.5 ? 1 : 0][oct.arm];
			R.spr(as, as.x, as.y, oOct);
			e = S.octEye[c > 0.5 ? 1 : 0][oct.eye];
			R.spr(e, e.x, e.y, oOct);
		}
		function crabStep(dt) {
			var stp;
			crab.tm += dt;
			if (crab.st === "in") {
				crab.wait -= dt;
				if (crab.wait <= 0) { crab.st = "walk"; crab.x = 152; crab.tx = 236 + r() * 24; crab.face = 1; crab.tm = 0; }
			} else if (crab.st === "walk") {
				stp = 7 * dt;
				if (Math.abs(crab.tx - crab.x) <= stp) { crab.x = crab.tx; crab.st = crab.tx > 200 ? "stop" : "in"; crab.tm = 0; crab.wait = 18 + r() * 20; }
				else { crab.x += crab.tx > crab.x ? stp : -stp; }
				crab.step = Math.floor(crab.tm * 6) & 1;
			} else if (crab.st === "stop") {
				crab.wave = crab.tm > 1.5 && crab.tm < 2.6 ? 1 : 0;
				if (crab.tm > 4) { crab.st = "walk"; crab.tx = 150; crab.tm = 0; crab.wave = 0; }
			}
		}
		function drawCrab() {
			if (crab.st === "in") { return; }
			// along the row its rock hides it on, both ways
			R.spr(S.crab[crab.wave ? 2 : crab.step], crab.x - 5, 232, oCrab);
		}
		function birdStep(dt, b) {
			var stp;
			b.tm -= dt;
			if (b.v !== 0) {
				stp = 4 * dt;
				if (Math.abs(b.v - b.x) <= stp) { b.x = b.v; b.v = 0; b.tm = 1 + r() * 3; }
				else { b.x += b.v > b.x ? stp : -stp; }
			} else if (b.tm <= 0) {
				if (r() < 0.5) { b.probe = 1.2; b.tm = 1.4 + r() * 2; }
				else { b.v = clamp(b.x + (r() - 0.5) * 30, 156, 232); b.face = b.v > b.x ? 1 : -1; b.tm = 0; }
			}
			b.probe = Math.max(0, b.probe - dt);
		}
		return function (dt, t) {
			var c, s, i, n, list, w, x, y, f;
			if (window.SSO_DBG) {
				R.rect(0, R.top, 480, R.bot - R.top, R.col(window.SSO_DBG === 2 ? 0x8898a2 : 0xbec8c6));
				y = 2;
				for (i = 0; i < POST.length; i++) {
					for (f = 0; f < CF; f++) { R.spr(S.cyc[0][i][f], 2 + f * (S.cyc[0][i][0].w + 2), y, null); oCyc.z = -1; oCyc.flip = true; R.spr(S.cyc[1][i][f], 242 + f * (S.cyc[0][i][0].w + 2), y, oCyc); }
					y += S.cyc[0][i][0].h + 1;
				}
				return;
			}
			wind.step(dt);
			// the clouds, their reflections in the wet sand and their shadows going over it
			for (j = 0; j < clouds.length; j++) {
				c = clouds[j]; s = S.clouds[c.s];
				c.x += c.v * dt; if (c.x > 500) { c.x -= 500 + s.w + 20; }
				x = Math.floor(c.x + 0.5) | 0;
				R.spr(s, x, c.y, oCloud);
				glaze(R, s, x, 2 * HZ - c.y - s.h + 1, LIFT, Z_WET, Z_CHAN, true);
			}
			// the tide creeping up the small channel and back, over some minutes
			tideT += dt;
			w = TIDE1 + 6 - (0.5 - 0.5 * Math.cos(tideT * 6.2832 / 240)) * (TIDE1 + 6 - TIDE0);
			s = S.tideSpr.q;
			for (i = 0; i < tideN; i++) { if (tideD[i] < w) { break; } ib[tideI[i]] = s[tideQ[i]]; }
			chan.draw(dt);
			glint.draw(dt);
			gulls.draw(dt);
			// the chapel's flag
			s = S.flag[clamp(Math.round(1 + wind.at(S.flagAt[0]) * 1.4 + Math.sin(t * 6.3) * 0.4), 0, 2)];
			R.spr(s, S.flagAt[0], S.flagAt[1], oFlag);
			// the oystercatchers, if anyone is about
			if (life > 0) {
				for (j = 0; j < oyc.length; j++) {
					c = oyc[j]; birdStep(dt, c);
					s = S.oyc[c.probe > 0 ? 2 : c.v !== 0 ? ((t * 5) | 0) & 1 : 0];
					oBird.z = zU(rowU(c.y)) + 1; oBird.flip = c.face < 0;
					R.spr(s, Math.round(c.x) - 4, c.y - 5, oBird);
					vspr(R, s, Math.round(c.x) - 4, c.y + 1, RIDE, Z_WET, c.face < 0);
				}
			}
			// the postie
			postStep(dt); drawPost();
			for (j = 0; j < shadows.length; j++) {
				c = shadows[j]; s = S.shadow[j];
				c.x += c.v * dt; if (c.x > 520) { c.x -= 520 + s.w + 40; }
				glaze(R, s, Math.floor(c.x + 0.5) | 0, c.y, SHF, Z_REFL, Z_SHORE - 1);
			}
			// the pool: the light on the sand first, so that weed and creatures lie over it; then the weed swaying, the
			// anemones, the crab and the octopus
			if (R.x0 !== cauX0 || R.x1 !== cauX1) { cauCull(); }
			list = cau[Math.floor(t * 2) % NC]; for (i = 0; i < list.length; i++) { n = list[i]; ib[n] = BRT[ib[n]]; }
			for (j = 0; j < S.weed.length; j++) {
				c = S.weedAt[j]; s = S.weed[j];
				x = Math.round(c[0] + Math.sin(t * 0.8 + c[3]) * 1.4 + wind.at(c[0]) * 0.6);
				if (c[2]) { drawHang(R, s, x, c[1], c[0]); }
				else { R.spr(s, x, c[1] - s.h, oPool); }
			}
			for (j = 0; j < an.length; j++) {
				c = an[j]; c.tm -= dt;
				if (c.tm <= 0) { c.n = c.n === 2 ? (r() < 0.6 ? 1 : 0) : c.n === 0 ? 1 : 2; c.tm = c.n === 1 ? 1.5 : 8 + r() * 25; }
				R.spr(S.anem[c.n], S.anemAt[j][0] - 5, S.anemAt[j][1] - 5, oAn);
			}
			crabStep(dt); drawCrab();
			octStep(dt); drawOct();
		};
		// weed hanging from the far rocks into the water: drawn from its root downward, upside down
		function drawHang(R2, s, x, y, x0) {
			var q = s.q, w = s.w, h = s.h, sx, sy, by, dx, v, ii, rows = R2.bot - R2.top, zb = R2.zb;
			for (sy = 0; sy < h; sy++) {
				by = y + sy - R2.top; if (by < 0 || by >= rows) { continue; }
				for (sx = 0; sx < w; sx++) {
					v = q[(h - 1 - sy) * w + sx]; if (!v) { continue; }
					dx = x + sx + Math.round(Math.sin(R2.t * 1.1 + sy * 0.25 + x0) * sy * 0.08); if (dx < 0 || dx >= AW) { continue; }
					ii = by * AW + dx; if (zb[ii] > Z_WEED) { continue; }
					ib[ii] = v;
				}
			}
		}
	}

	PX.scene({
		id: "causeway", name: "Low Tide at the Causeway", bg: 0x88928e, focus: [0.53, 0.62], tall: 0.5,
		palette: { keys: [0xc4302c, 0xf0684a, 0xdc743a, 0xffb47a, 0x323a50, 0xd8a080, 0x962230, 0x848646, 0x78923a, 0xb04860, 0xe2d6ba, 0x88928e, 0x4a7e84, 0xeef0ea, 0xe0b040], size: 72 },
		paint: [sky, flats, island, riders, causeway, boat, floor, shore, rocks, octopus, water, creatures, causticSteps(0, 2), causticSteps(2, 4), causticSteps(4, 6), causticSteps(6, 8), causticSteps(8, 10), causticSteps(10, 12), causticSteps(12, 14), causticSteps(14, NC)],
		start: start
	});
})();
