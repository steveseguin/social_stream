/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: Sunday Rain Delay. An empty ballfield in summer rain, seen from the back of the dugout: the roof edge
   pours a broken curtain of drops onto the top step, a red cap hung on the rail's end post gathers a drop on its brim
   that falls into the puddle on the step below, and the tarp on the infield holds pools of sky. Every half minute or so
   the rain eases and a patch of sunlight slides across the outfield before the rain closes in again. Keep this Chrome
   80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, mix = PX.mix, hash = PX.hash, fbm = PX.fbm, clamp = PX.clamp, rgb = PX.rgb, BAYER = PX.BAYER;
	// The view: the eye EI metres above the dugout's lower floor, looking straight out over the field. A point X metres to
	// the right and D metres away, H metres above that floor, is at x = VX + X * F / D, y = HZ - (H - EI) * F / D. The
	// field is HF metres above that floor (EY below the eye).
	var VX = 250, HZ = 92, F = 420, EI = 2.57, HF = 0.55, EY = EI - HF;
	// the dugout: the front wall D 10 away (block to HW, its pad to HP); the top step, HS up, from DS to that wall; the
	// roof HR up with its edge at DR; the left end wall at X = XL; steps up to the field through a gap at X SX0 .. SX1
	var DW = 10, HW = 1.15, HP = 1.25, HS = 0.3, DS = 5.55, HR = 4.0, DR = 9.5, XL = -3.6, SX0 = 0.5, SX1 = 2.0;
	// the rail's end post with the cap on it; the bench
	var PSX = 2.0, PSD = 5.7, PSH = 1.45, BD0 = 6.1, BD1 = 6.7, BH = HS + 0.45, BX0 = -3.0, BX1 = 1.4;
	// depth numbers: nearer is larger; odd ones are waters. The field's ground takes zG(D) (even, 94 .. 184).
	var Z_SKY = 2, Z_TREE = 20, Z_TOWER = 24, Z_BOARD = 30, Z_STAND = 32, Z_FENCE = 40, Z_RAIN = 189;
	var Z_WALL = 196, Z_STEP = 197, Z_EDGE = 198, Z_THING = 199, Z_CURTAIN = 200, Z_FLOOR = 204, Z_FLOORW = 205, Z_LWALL = 206;
	var Z_LEAKW = 207, Z_RACK = 208, Z_COOLER = 210, Z_BENCH = 230, Z_PUD = 233, Z_POST = 236, Z_RISER = 240, Z_LOW = 244;
	var Z_BUCKET = 248, Z_ROOF = 250;
	function fx(X, D) { return VX + X * F / D; }
	function iy(H, D) { return HZ - (H - EI) * F / D; }
	// the field's ground: its row at D, and D at a row
	function gy(D) { return HZ + EY * F / D; }
	function gD(y) { return EY * F / (y - HZ); }
	function zG(D) { return 2 * clamp(Math.round(96 - D * 0.45), 24, 94); }
	function frac(v) { return v - Math.floor(v); }
	// the grey of the rain between us and the far field
	var HAZE = 0x8c989c;
	function veil(c, D) { return mix(c, HAZE, clamp((D - 12) / 110, 0, 0.5)); }
	// a choice among flat steps of colour by v (0..1), with only a one-pixel dithered seam between steps
	function steps(v, cols, x, y) {
		var k = v * (cols.length - 1) + 0.5 + (BAYER[(x & 3) | (y & 3) << 2] / 16 - 0.47) * 0.14;
		return cols[clamp(Math.floor(k), 0, cols.length - 1)];
	}
	// where the cap sits and where its brim's tip is (the drop forms under the tip and falls to the step)
	function capX() { return Math.round(fx(PSX, PSD)) + 1; }
	function capY() { return Math.round(iy(PSH, PSD)); }
	var PCD = 5.72;
	function tipX() { return capX() - 19; }
	function pudX() { return (tipX() + 0.5 - VX) * PCD / F; }

	// ---------------------------------------------------------------- the sky and the far side
	var SKY = [0x5c6a74, 0x66747e, 0x72808a, 0x7e8c94, 0x8a989e, 0x98a4a8];
	function skyAt(x, y) {
		// the low overcast, darker up high; ragged lighter and darker drifts; the bright gap low on the right
		var v = clamp((y + 60) / 156, 0, 1), n = fbm(x * 0.012, y * 0.05, 3, 7), g;
		v += (n - 0.5) * 0.32;
		g = clamp(1 - Math.abs(y - 64) / 9, 0, 1) * clamp((x - 280) / 110, 0, 1) * (0.7 + 0.5 * fbm(x * 0.03, 3, 2, 9));
		if (g > 0.18) { return steps(clamp((g - 0.18) / 0.7, 0, 1), [0xb4b8b0, 0xd4d2c0, 0xf0ead2], x, y); }
		return steps(clamp(v, 0, 1), SKY, x, y);
	}
	function sky(P, S) {
		P.z = Z_SKY;
		P.rect(0, P.top, 480, 104 - P.top, skyAt);
	}
	function far(P, S) {
		var k, x, y, X, c, x0, x1, y0, y1;
		// a wood behind the park
		P.z = Z_TREE;
		A.treeline(P, 93, { x0: -8, x1: 488, h: 24, col: veil(0x3a4c40, 130), rim: veil(0x52644e, 130), kind: "round", seed: 4, fill: 8 });
		A.treeline(P, 96, { x0: -8, x1: 488, h: 14, col: veil(0x34443a, 120), kind: "mixed", seed: 7, fill: 6 });
		// light towers: lattice legs and a bank of dead lamps
		P.z = Z_TOWER;
		for (k = 0; k < 2; k++) {
			x = k ? 449 : 124; y0 = 50; y1 = 99;
			c = veil(0x5e6a70, 200);
			P.rect(x - 2, y0 + 8, 1, y1 - y0 - 8, c); P.rect(x + 2, y0 + 8, 1, y1 - y0 - 8, c);
			for (y = y0 + 9; y < y1; y += 4) { P.px(x - 1, y, c); P.px(x, y + 1, c); P.px(x + 1, y + 2, c); }
			P.rect(x - 9, y0, 19, 9, veil(0x4a565c, 200));
			for (y = y0 + 1; y < y0 + 8; y += 2) { for (X = x - 8; X < x + 9; X += 2) { P.px(X, y, veil(0xa8b0b0, 200)); } }
			P.rect(x - 9, y0 + 9, 19, 1, veil(0x3e484c, 200));
		}
		// the scoreboard: inning numbers, the score, and RAIN DELAY in amber
		P.z = Z_BOARD;
		x0 = 247; y0 = 57; x1 = 336; y1 = 90;
		c = veil(0x24382e, 125);
		P.rect(x0, y0, x1 - x0, y1 - y0, c);
		P.rect(x0, y0, x1 - x0, 1, veil(0x40564a, 125)); P.rect(x0, y1 - 1, x1 - x0, 1, veil(0x1a2a22, 125));
		P.rect(x0 + 6, y1, 2, 4, veil(0x2e3a36, 125)); P.rect(x1 - 8, y1, 2, 4, veil(0x2e3a36, 125));
		c = veil(0xdcd8c8, 125);
		P.text("123456789", x0 + 22, y0 + 3, veil(0xb8b4a4, 125));
		P.text("RHE", x0 + 62, y0 + 3, veil(0xb8b4a4, 125));
		P.text("GST", x0 + 3, y0 + 11, c); P.text("HOM", x0 + 3, y0 + 18, c);
		P.text("010", x0 + 22, y0 + 11, c); P.text("002", x0 + 22, y0 + 18, c); P.text("1", x0 + 34, y0 + 11, c);
		P.text("1", x0 + 62, y0 + 11, c); P.text("2", x0 + 62, y0 + 18, c); P.text("4", x0 + 66, y0 + 11, c); P.text("5", x0 + 66, y0 + 18, c);
		P.text("0", x0 + 70, y0 + 11, c); P.text("1", x0 + 70, y0 + 18, c);
		P.text("RAIN DELAY", x0 + 25, y0 + 25, veil(0xe0a040, 125));
		// three flag poles on top (the flags themselves move)
		for (k = 0; k < 3; k++) { P.rect(x0 + 10 + k * 34, 43, 1, y0 - 43, veil(0x8a9498, 125)); P.px(x0 + 10 + k * 34, 42, veil(0xc8ccc8, 125)); }
		// empty bleachers out in left field and a smaller stand on the right: aluminium rows and their risers
		P.z = Z_STAND;
		function stand(xa, xb, ya, yb, rows) {
			var r, yy, h = (yb - ya) / rows;
			P.rect(xa, ya, xb - xa, yb - ya, veil(0x4c565a, 115));
			for (r = 0; r < rows; r++) {
				yy = Math.round(ya + r * h);
				P.rect(xa + Math.round((rows - r) * 0.8), yy, xb - xa - Math.round((rows - r) * 1.6), 1, veil(r & 1 ? 0xa4acae : 0xb8bebe, 115));
			}
			// the railing along the top and its posts
			P.rect(xa, ya - 3, xb - xa, 1, veil(0x9aa2a4, 115));
			for (r = xa; r <= xb; r += 12) { P.rect(r, ya - 3, 1, 3, veil(0x9aa2a4, 115)); }
		}
		stand(70, 236, 77, 92, 8);
		stand(352, 430, 82, 92, 5);
	}

	// ---------------------------------------------------------------- the field
	// the first-base line runs from (-15, 15) toward (25, 26): u is metres along it, v metres beyond it into fair ground
	var LU = 40 / Math.sqrt(1721), LV = 11 / Math.sqrt(1721);
	function fu(X, D) { return (X + 15) * LU + (D - 15) * LV; }
	function fv(X, D) { return (D - 15) * LU - (X + 15) * LV; }
	// does the line cross this pixel's row? Then the pixel is chalk: a line one pixel wide however far it runs
	function chalkAt(x, y) {
		var Da = gD(y + 0.05), Db = gD(y + 0.95), a = fv((x + 0.5 - VX) * Da / F, Da), b = fv((x + 0.5 - VX) * Db / F, Db);
		return (a >= 0) !== (b >= 0) || Math.abs(a) < 0.03 || Math.abs(b) < 0.03;
	}
	// the tarp over the infield (in u, v), its logo, the dirt round it, puddles
	var TU0 = 0, TU1 = 22, TV0 = 3, TV1 = 27;
	function tarpIn(u, v) { var r = 1.4, a = Math.max(TU0 + r - u, 0, u - TU1 + r), b = Math.max(TV0 + r - v, 0, v - TV1 + r); return a * a + b * b < r * r; }
	function logo(u, v) { var a = u - 13, b = v - 15; return a * a + b * b < 25; }
	function dirtIn(u, v) { var a = (u - 15) / 23, b = Math.max(0, v - 5) / 28; return v >= 0 && a * a + b * b < 1; }
	// puddles lie in long hollows running out from us, so they show as blobs rather than thin bands
	function pond(u, v, s, t) { return fbm(u * 0.24, v * 0.08, 3, s) > t; }
	// the tarp holds water in the troughs of its creases and in hollows between them
	function tarpPool(u, v) { var c = Math.abs(frac(u / 5.5) - 0.5); return fbm(u * 0.3, v * 0.07, 3, 41) > 0.6 || (c > 0.42 && fbm(v * 0.12, u * 0.1, 2, 42) > 0.52); }
	// what the ground is: odd kinds are water
	var K_FAR = 0, K_TRACK = 2, K_TRACKW = 3, K_FOUL = 4, K_FOULW = 5, K_CHALK = 6, K_TARP = 8, K_POOL = 9, K_DIRT = 10, K_DIRTW = 11, K_GRASS = 12;
	function kindAt(x, y) {
		var D = gD(y + 0.5), X = (x + 0.5 - VX) * D / F, u = fu(X, D), v = fv(X, D);
		if (D > 98) { return K_FAR; }
		if (chalkAt(x, y)) { return K_CHALK; }
		if (D < 14.5) { return D > 11 && pond(u, v, 23, 0.64) ? K_TRACKW : K_TRACK; }
		if (v < 0) { return D < 60 && pond(u, v, 25, 0.72) ? K_FOULW : K_FOUL; }
		if (tarpIn(u, v)) { return tarpPool(u, v) && !logo(u, v) ? K_POOL : K_TARP; }
		if (dirtIn(u, v)) { return D < 70 && pond(u, v, 29, 0.69) ? K_DIRTW : K_DIRT; }
		return K_GRASS;
	}
	function isTarp(k) { return k === K_TARP || k === K_POOL; }
	// mown grass: broad stripes across the line, soaked; a wet sheen where the noise is high
	function grass(u, n, a, b) {
		var c = (Math.floor((u + 300) / 5) & 1) ? a : b;
		return n > 0.64 ? mix(c, 0x7a9072, 0.3) : n < 0.32 ? mix(c, 0x2e3e2c, 0.2) : c;
	}
	function field(P, S) {
		var top = Math.ceil(gy(108)), bot = 184, h = bot - top, K = new Uint8Array(480 * h), x, y;
		// the outfield wall: dark green pads, a yellow line along the top, the distances
		P.z = Z_FENCE;
		P.rect(0, 90, 480, top - 90, function (x, y) { return veil(y === 90 ? 0xd4bc44 : (x % 14 === 0 ? 0x263e32 : 0x2e4a3c), 110); });
		P.text("375", 150, 93, veil(0xe0dccc, 110)); P.text("400", 282, 93, veil(0xe0dccc, 110)); P.text("375", 400, 93, veil(0xe0dccc, 110));
		// what each pixel of the ground is, first, so edges can look at their neighbours
		for (y = top; y < bot; y++) { for (x = 0; x < 480; x++) { K[(y - top) * 480 + x] = kindAt(x, y); } }
		function kk(x, y) { x = x < 0 ? 0 : x > 479 ? 479 : x; y = y < top ? top : y >= bot ? bot - 1 : y; return K[(y - top) * 480 + x]; }
		P.rect(0, top, 480, h, function (x, y) {
			var k = kk(x, y), D = gD(y + 0.5), X = (x + 0.5 - VX) * D / F, u = fu(X, D), v = fv(X, D), n = fbm(x * 0.035, y * 0.12, 2, 5), c, r;
			if (k & 1) {
				// water: the sky above it upside down, a dark lip on its near edge and a bright one on its far edge
				c = mix(skyAt(x, 2 * HZ - y), k === K_POOL ? 0x56687a : k === K_DIRTW ? 0x6a5844 : k === K_FOULW ? 0x4a6446 : 0x5a4438, 0.3);
				if (!(kk(x, y + 1) & 1)) { c = k === K_POOL ? 0x3a4858 : k === K_FOULW ? 0x34482e : 0x4a3a30; }
				else if (!(kk(x, y - 1) & 1)) { c = mix(c, 0xeef0ee, 0.35); }
				return veil(c, D);
			}
			if (k === K_FAR) { return veil(0x5e4a40, D); }
			if (k === K_CHALK) { r = hash(x >> 1, y, 8); return veil(r < 0.15 ? 0x7e6c5c : r < 0.4 ? 0xb4ae9e : 0xdcdad0, D); }
			if (k === K_TRACK) { return veil(steps(n, [0x56402e, 0x624a38, 0x6c5240], x, y), D); }
			if (k === K_FOUL) { return veil(grass(u, n, 0x46623e, 0x506c46), D); }
			if (k === K_GRASS) { return veil(grass(u, n, 0x4c6c44, 0x587a4e), D); }
			if (k === K_DIRT) { return veil(steps(n, [0x6a5040, 0x765a46, 0x82664e], x, y), D); }
			return veil(tarpAt(x, y, u, v, D, kk), D);
		});
		P.depth(0, top, 480, h, function (x, y) { return zG(gD(y + 0.5)) + (kk(x, y) & 1); });
	}
	// the tarp: slate canvas with creases across and along it, a hem weighed down by sandbags, a faded logo in the middle
	function tarpAt(x, y, u, v, D, kk) {
		var q = D / F, un = u + q * LU, up = u - q * LU, al, a, b;
		if (!isTarp(kk(x - 1, y)) || !isTarp(kk(x + 1, y)) || !isTarp(kk(x, y - 1)) || !isTarp(kk(x, y + 1))) {
			al = Math.abs(v - TV0) < 2.5 || Math.abs(v - TV1) < 2.5 ? u : v;
			return frac(al / 2.6) < 0.42 ? (hash(x, y, 17) < 0.5 ? 0x8a7c60 : 0x7a6c52) : 0x303c48;
		}
		// the logo: a faded red ring round a pale diamond
		a = u - 13; b = v - 15;
		if (a * a + b * b < 25) {
			if (a * a + b * b > 14) { return 0x8e4c44; }
			if (Math.abs(a) + Math.abs(b) < 2.6) { return Math.abs(a) + Math.abs(b) < 1.2 ? 0x8e4c44 : 0xc4c2b6; }
			return 0x48586a;
		}
		// creases running out from us: a dark trough with a lit ridge beside it
		if (Math.floor(u / 5.5) !== Math.floor(un / 5.5)) { return 0x34424f; }
		if (Math.floor(up / 5.5) !== Math.floor(u / 5.5)) { return 0x6a8094; }
		return steps(fbm(x * 0.03, y * 0.1, 2, 44), [0x485a6c, 0x506478, 0x586c80], x, y);
	}

	// ---------------------------------------------------------------- the dugout
	function roof(P, S) {
		var y0 = Math.floor(iy(HR, DR)), y;
		P.z = Z_ROOF;
		// the underside of the roof: boards running out toward the field, beams across, a dark stain where it leaks
		P.rect(0, P.top, 480, y0 - P.top + 1, function (x, y) {
			var D = (HR - EI) * F / (HZ - y - 0.5), X = (x + 0.5 - VX) * D / F, c, b;
			if (!(D > 0)) { D = 40; }
			c = frac(X / 0.32) < 0.12 ? 0x1c2224 : 0x2a3234;
			b = frac(D / 2);
			if (b > 0.9) { c = 0x1a1e20; } else if (b > 0.82) { c = 0x363e40; }
			if (D > DR - 0.35) { c = 0x3e4648; }
			if (fbm(X * 0.8, D * 0.8, 2, 13) > 0.6 && Math.abs(X + 2.0) < 1.5 && Math.abs(D - 8) < 2) { c = 0x22282a; }
			return mix(c, 0x46505a, clamp((D - 7) / 12, 0, 0.35));
		});
		// the edge: a strip of gutter lip with the light of the sky on it
		P.rect(0, y0 - 1, 480, 2, 0x58626a);
		P.rect(0, y0 + 1, 480, 1, 0x2a3034);
		// a caged work lamp hanging from a beam (only the tall shapes show it)
		y = Math.round(iy(HR, 4.2));
		P.rect(250, y, 1, 14, 0x22282a);
		P.rect(245, y + 14, 11, 8, 0x3a4246);
		P.rect(247, y + 15, 7, 6, 0x7a8284);
		P.rect(246, y + 17, 9, 1, 0x2a3034); P.rect(250, y + 15, 1, 6, 0x2a3034);
		S.leak = [Math.round(fx(-2.0, 8.0)), iy(HR, 8.0), Math.round(iy(HS, 8.0))];
	}
	// the floor: the top step (HS up) from the front wall back to DS, its riser, and the lower floor where we stand
	function floor(P, S) {
		var y0 = Math.floor(iy(HS, DW)), k, x, y, X, D, PCX = pudX(), fw = new Float64Array(3);
		function at(px, py) {
			var Dp = (EI - HS) * F / (py + 0.5 - HZ), Dl;
			if (Dp >= DS) { fw[0] = (px + 0.5 - VX) * Dp / F; fw[1] = Dp; fw[2] = HS; return Dp > DW || fw[0] < XL ? 0 : 1; }
			Dl = EI * F / (py + 0.5 - HZ);
			if (Dl >= DS) { fw[0] = (px + 0.5 - VX) * DS / F; fw[1] = DS; fw[2] = EI - (py + 0.5 - HZ) * DS / F; return fw[0] < XL ? 0 : 2; }
			fw[0] = (px + 0.5 - VX) * Dl / F; fw[1] = Dl; fw[2] = 0; return fw[0] < XL ? 0 : 3;
		}
		function pud(X, D) { var a = (X - PCX) / 0.23, b = (D - PCD) / 0.13; return a * a + b * b < 1; }
		function leakPud(X, D) { var a = (X + 2.0) / 0.42, b = (D - 8.0) / 0.15; return a * a + b * b < 1; }
		function wet(X, D) { return fbm(X * 0.5, D * 1.0, 3, 17) + (D > 7.4 ? 0.1 : 0) > 0.66; }
		// the foot of the front wall: wet floor mirrors what is above that line (the field through the opening)
		var foot = iy(HS, DW);
		P.z = Z_FLOOR;
		P.rect(0, y0, 480, P.bot - y0, function (px, py) {
			var t = at(px, py), X = fw[0], D = fw[1], H = fw[2], c, Dn, q, n;
			if (!t) { return -1; }
			if (t === 2) {
				// the step's riser: a wet nosing along its top that catches the light, water run over it below the puddle
				if (H > HS - 0.025) { return 0x8a9490; }
				c = hash(px >> 1, py, 61) < 0.08 ? 0x353d3b : 0x3e4644;
				if (Math.abs(X - PCX) < 0.06 + 0.25 * (HS - H)) { c = 0x2a3230; }
				return c;
			}
			if (t === 3) {
				// the lower floor: darker, its joints, water spreading from the foot of the step
				c = frac(X / 1.5) < 0.015 || frac(D / 1.5) < 0.025 ? 0x2c3432 : 0x373f3d;
				if (Math.abs(X - PCX + (DS - D) * 0.15) < 0.05 + (DS - D) * 0.06 && D > DS - 1.4) { c = hash(px >> 1, py, 62) < 0.25 ? 0x56626a : 0x2a3230; }
				if (hash(px, py, 77) < 0.002) { c = 0x8a8676; }
				return c;
			}
			// the puddle under the cap: grey sky in it, the post's dark reflection, a bright far lip and a dark near one
			if (pud(X, D)) {
				Dn = (EI - HS) * F / (py + 1.5 - HZ);
				if (!pud(X, Dn)) { return 0x3e4846; }
				if (!pud(X, (EI - HS) * F / (py - 0.5 - HZ))) { return 0xb8c4c6; }
				if (Math.abs(X - PSX) < 0.035 && D < PSD + 0.02) { return 0x2c3432; }
				return steps(clamp((px - (PCX * F / PCD + VX) + 16) / 32, 0, 1), [0x6e7c84, 0x7e8c94, 0x8e9ca2], px, py);
			}
			// the puddle under the roof leak
			if (leakPud(X, D)) {
				if (!leakPud(X, (EI - HS) * F / (py + 1.5 - HZ))) { return 0x323a38; }
				return hash(px >> 1, py, 63) < 0.2 ? 0x7a8890 : 0x5c6a70;
			}
			q = D / F;
			// the line of drips under the roof's edge, and the wet strip beyond it where the rain falls on the step
			if (Math.abs(D - DR) < 0.07) { return hash(px, py, 64) < 0.25 ? 0x7a8a90 : 0x2a3230; }
			if (D > DR) { return hash(px >> 1, py, 65) < 0.12 ? 0x5e6c70 : 0x323a38; }
			// broken wet patches: the bright field mirrored in them, wobbling a little
			if (wet(X, D)) {
				if (!wet(X, (EI - HS) * F / (py - 0.5 - HZ))) { return 0x9aa8ac; }
				c = P.get(px + ((py % 3) === 0 ? 1 : 0), Math.round(2 * foot - py) - 2);
				if (c < 0) { c = skyAt(px, 2 * HZ - py + 120); }
				return mix(c, 0x343c3a, 0.42);
			}
			// concrete: joints one pixel wide, a little tone
			if (Math.floor(X / 1.5) !== Math.floor((X + q) / 1.5)) { return 0x30383a; }
			if (Math.floor(D / 1.5) !== Math.floor((EI - HS) * F / (py + 1.5 - HZ) / 1.5)) { return 0x30383a; }
			n = fbm(px * 0.05, py * 0.12, 2, 66);
			c = steps(n, [0x3e4644, 0x444c4a, 0x4a5250], px, py);
			// sunflower seed shells spat about in front of the bench
			if (D > 5.75 && D < 6.2 && X > -2.4 && X < 1.0 && fbm(X * 2.5, D * 2.5, 2, 81) > 0.66 && hash(px, py, 77) < 0.08) { c = hash(px, py, 78) < 0.5 ? 0xa49e8c : 0x5e5a50; }
			return c;
		});
		P.depth(0, y0, 480, P.bot - y0, function (px, py) {
			var t = at(px, py), X = fw[0], D = fw[1];
			if (!t) { return -1; }
			if (t === 2) { return Z_RISER; }
			if (t === 3) { return Z_LOW; }
			if (pud(X, D)) { return Z_PUD; }
			if (leakPud(X, D)) { return Z_LEAKW; }
			if (D > DR) { return Z_EDGE; }
			return wet(X, D) && D <= 7.05 ? Z_FLOORW : Z_FLOOR;
		});
		// the drain: a grate in the floor
		P.z = Z_FLOOR;
		D = 7.6; X = -0.9;
		for (y = Math.round(iy(HS, D + 0.14)); y <= Math.round(iy(HS, D - 0.14)); y++) {
			for (x = Math.round(fx(X - 0.22, D)); x <= Math.round(fx(X + 0.22, D)); x++) { P.px(x, y, (x & 1) ? 0x1a1e1e : 0x4e5654); }
		}
		// a paper cup on its side
		x = Math.round(fx(0.6, 7.3)); y = Math.round(iy(HS + 0.03, 7.3));
		P.rect(x, y - 2, 6, 4, 0xd8d4c8); P.rect(x, y + 1, 6, 1, 0xa8a49a); P.ellipse(x + 6, y, 1.4, 2.1, 0xb8b4aa); P.rect(x + 2, y - 1, 2, 1, 0xc04a3a);
		// muddy cleat prints from the steps toward the bench, each a sole with its studs
		for (k = 0; k < 9; k++) {
			D = 9.1 - k * 0.3; X = 1.15 - k * 0.12 + (k & 1 ? 0.09 : -0.09);
			x = Math.round(fx(X, D)); y = Math.round(iy(HS, D));
			P.rect(x - 1, y, 3, 1, 0x4e4438); P.px(x - 1, y, 0x3a3028); P.px(x + 1, y, 0x3a3028);
			if (D < 8) { P.rect(x - 1, y - 1, 3, 1, 0x56493c); P.px(x, y + 1, 0x3a3028); }
		}
	}
	// a block wall's look at a pixel: H up the wall, a along it (and an at the next pixel), q metres per pixel up the wall.
	// Joints one pixel wide (running bond), the block's top edge just under each joint lit. pal: joint, lit edge, face.
	function block(H, a, an, q, pal) {
		var course = Math.floor(H / 0.2), off = (course & 1) * 0.2;
		if (Math.floor((H - q) / 0.2) !== course) { return pal[0]; }
		if (Math.floor((a + off) / 0.4) !== Math.floor((an + off) / 0.4)) { return pal[0]; }
		if (Math.floor((H + q) / 0.2) !== course) { return pal[1]; }
		return pal[2];
	}
	var LWALL = [0x2e3834, 0x56645a, 0x434f48], KWALL = [0x1c2a22, 0x44584a, 0x2e4036];
	function walls(P, S) {
		var k, x, y, D, H, X, c, xa, xb, ya, yb, sd, x0 = Math.ceil(fx(XL, DW)) + 1;
		// the left end wall: painted block, damp streaks down from the roof and a tide line along the bottom
		P.z = Z_LWALL;
		P.rect(0, P.top, x0, P.bot - P.top, function (px, py) {
			var D = XL * F / (px + 0.5 - VX), H = EI - (py + 0.5 - HZ) * D / F, c, s;
			if (!(D > 0) || D > DW || H > HR || H < (D >= DS ? HS : 0)) { return -1; }
			c = block(H, D, XL * F / (px + 1.5 - VX), D / F, LWALL);
			s = fbm(D * 2.2, 1.5, 2, 6);
			if (s > 0.6 && H > 1.1 + (1 - s) * 4) { c = mix(c, 0x2e3a34, 0.35); }
			if (H < (D >= DS ? HS : 0) + 0.28 + fbm(D * 1.6, 2, 2, 4) * 0.18) { c = mix(c, 0x2a342e, 0.4); }
			if (D > DW - 0.06) { return 0x6a786e; }
			// darker toward us, away from the light of the opening
			return mix(c, 0x1a2220, clamp((8.6 - D) / 5, 0, 0.45));
		});
		// a cubby of helmets on the wall: three across, two high, one gone
		P.z = Z_RACK;
		X = XL + 0.32;
		P.rect(Math.floor(fx(XL, 7.1)), Math.floor(iy(2.06, 9.2)), Math.ceil(fx(X, 9.2) - fx(XL, 7.1)) + 2, Math.ceil(iy(1.38, 7.1) - iy(2.06, 9.2)) + 2, function (px, py) {
			var D = X * F / (px + 0.5 - VX), H = EI - (py + 0.5 - HZ) * D / F, cd, ch, cell, a, b, Ds, Hs;
			if (D >= 7.1 && D <= 9.2 && H >= 1.4 && H <= 2.0) {
				cd = (D - 7.1) / 0.7; ch = (H - 1.4) / 0.3; cell = Math.floor(cd) + Math.floor(ch) * 3;
				a = frac(cd); b = frac(ch);
				if (a < 0.07 || a > 0.95 || b < 0.13 || b > 0.9) { return b > 0.9 || a < 0.07 ? 0x8a6a48 : 0x5e4630; }
				if (cell === 4) { return 0x161a1a; }
				// a helmet in the cubby: its dome, a shine, the dark ear hole
				a = (a - 0.5) / 0.36; b = (b - 0.16) / 0.66;
				if (b > 0 && a * a + b * b < 1) { return a < -0.2 && b > 0.45 && b < 0.75 ? 0x6a7ca0 : a > 0.3 && b < 0.4 ? 0x141a24 : 0x2a3448; }
				return 0x161a1a;
			}
			// the cubby's near end, seen edge on
			Ds = 7.1; Hs = EI - (py + 0.5 - HZ) * Ds / F; a = (px + 0.5 - VX) * Ds / F;
			if (a >= XL && a <= X && Hs >= 1.4 && Hs <= 2.0) { return 0x4a3828; }
			return -1;
		});
		// the bat rack: a slotted rail and a trough, eight bats standing barrel down
		var BAT = [[0xc8a878, 0xe8d0a0], [0x5e4030, 0x8a6448], [0x262626, 0x585858], [0xb08a5c, 0xd4b080], [0x7a5034, 0xa47454], [0xd0b488, 0xeedcb4], [0x3a2a22, 0x6a5040], [0xa87e52, 0xcca478]];
		for (k = 0; k < 8; k++) {
			D = 7.15 + k * 0.29;
			ya = iy(1.22, D); yb = iy(HS + 0.06, D);
			for (y = Math.round(ya); y <= Math.round(yb); y++) {
				H = (y - ya) / (yb - ya);
				x = Math.round(fx(XL + 0.08 + H * 0.1, D));
				// knob, handle, taper, barrel
				sd = H < 0.04 ? 2 : H < 0.42 ? 1 : H < 0.58 ? 2 : 3;
				P.rect(x - (sd >> 1), y, sd, 1, BAT[k][0]);
				if (sd > 1) { P.px(x - (sd >> 1), y, BAT[k][1]); }
			}
		}
		X = XL + 0.14;
		P.poly([fx(X, 7.0), iy(1.12, 7.0), fx(X, 9.4), iy(1.12, 9.4), fx(X, 9.4), iy(1.04, 9.4), fx(X, 7.0), iy(1.04, 7.0)], 0x6a5038);
		P.poly([fx(X, 7.0), iy(1.12, 7.0), fx(X, 9.4), iy(1.12, 9.4), fx(X, 9.4), iy(1.1, 9.4), fx(X, 7.0), iy(1.1, 7.0)], 0x9a7a56);
		X = XL + 0.26;
		P.poly([fx(X, 7.0), iy(HS + 0.15, 7.0), fx(X, 9.4), iy(HS + 0.15, 9.4), fx(X, 9.4), iy(HS, 9.4), fx(X, 7.0), iy(HS, 7.0)], 0x4a3828);
		P.poly([fx(X, 7.0), iy(HS + 0.15, 7.0), fx(X, 9.4), iy(HS + 0.15, 9.4), fx(X, 9.4), iy(HS + 0.13, 9.4), fx(X, 7.0), iy(HS + 0.13, 7.0)], 0x7a5e42);
		P.rect(Math.round(fx(XL + 0.2, 7.0)), Math.round(iy(1.12, 7.0)), 2, Math.round(iy(HS, 7.0) - iy(1.12, 7.0)), 0x4a3828);
		// the front wall: dark green painted block, a navy pad on top, wet where the rain blows in; the gap for the steps
		P.z = Z_WALL;
		ya = Math.floor(iy(HP, DW + 0.3)); yb = Math.ceil(iy(HS, DW));
		P.rect(x0 - 2, ya, 482 - x0, yb - ya, function (px, py) {
			var X = (px + 0.5 - VX) * DW / F, H = EI - (py + 0.5 - HZ) * DW / F, c, Dt, s;
			if (X < XL || (X > SX0 && X < SX1)) { return -1; }
			if (H > HP) {
				// the pad's top, wet and catching the sky
				Dt = (EI - HP) * F / (py + 0.5 - HZ);
				if (Dt > DW + 0.3) { return -1; }
				return hash(px >> 1, py, 4) < 0.3 ? 0x7a88a0 : 0x56647c;
			}
			if (H < HS) { return -1; }
			if (H > HW) { return py === Math.round(iy(HP, DW)) ? 0x4a5a76 : frac(X / 2.4) < 0.02 ? 0x1a2030 : 0x2a3448; }
			c = block(H, X, X + DW / F, DW / F, KWALL);
			// rain blown in under the pad has run down it in streaks; a dark tide along the bottom
			s = fbm(X * 3, 0.5, 2, 6);
			if (s > 0.58 && H > HW - (s - 0.58) * 3) { c = mix(c, 0x16221c, 0.45); }
			if (H < HS + 0.16 + fbm(X * 1.4, 3, 2, 8) * 0.14) { c = mix(c, 0x16221c, 0.35); }
			return c;
		});
		// the far end of the gap: the wall's cut end, seen edge on
		P.rect(Math.floor(fx(SX1, DW + 0.3)), Math.floor(iy(HP, DW)), 4, Math.ceil(iy(HF, DW) - iy(HP, DW)) + 1, function (px, py) {
			var D = SX1 * F / (px + 0.5 - VX), H = EI - (py + 0.5 - HZ) * D / F;
			if (D < DW || D > DW + 0.3 || H < HF || H > HP) { return -1; }
			return H > HW ? 0x222a3a : 0x1a261e;
		});
		stepBlock(P);
	}
	// the steps up through the gap: a block of two treads. For each pixel, the nearest of the block's faces on its ray.
	function stepBlock(P) {
		var R1 = 9.3, R2 = 9.8, H1 = (HS + HF) / 2;
		P.z = Z_STEP;
		P.rect(Math.floor(fx(SX0, DW)) - 3, Math.floor(iy(HF, DW)) - 2, Math.ceil(fx(SX1, R1) - fx(SX0, DW)) + 6, Math.ceil(iy(HS, R1) - iy(HF, DW)) + 4, function (px, py) {
			var ax = (px + 0.5 - VX) / F, ay = (py + 0.5 - HZ) / F, best = 99, col = -1, D, X, H;
			D = R1; X = ax * D; H = EI - ay * D;
			if (X >= SX0 && X <= SX1 && H >= HS && H <= H1) { best = D; col = H > H1 - 0.025 ? 0xa0a8a4 : 0x5a6260; }
			if (ay > 0) {
				D = (EI - H1) / ay; X = ax * D;
				if (D >= R1 && D <= R2 && X >= SX0 && X <= SX1 && D < best) { best = D; col = hash(px >> 1, py, 31) < 0.1 ? 0x8a9290 : D > R2 - 0.08 ? 0x5e6866 : 0x747c7a; }
			}
			D = R2; X = ax * D; H = EI - ay * D;
			if (X >= SX0 && X <= SX1 && H >= H1 && H <= HF && D < best) { best = D; col = H > HF - 0.025 ? 0xa0a8a4 : 0x5a6260; }
			if (ax > 0) {
				D = SX0 / ax; H = EI - ay * D;
				if (D >= R1 && D <= DW + 0.3 && H >= HS && H <= (D < R2 ? H1 : HF) && D < best) { best = D; col = 0x48504e; }
			}
			return col;
		});
	}
	// things hung on the front wall and standing against it
	function things(P, S) {
		var x, y, k, ya, yb, X;
		function wx(X) { return Math.round(fx(X, DW - 0.02)); }
		function wy(H) { return Math.round(iy(H, DW - 0.02)); }
		P.z = Z_THING;
		// two hooks: a warm-up jacket on one, a towel on the other
		x = wx(-2.3); y = wy(1.08);
		P.rect(x, y - 1, 1, 2, 0x8a9490);
		P.poly([x - 3, y + 1, x + 3, y + 1, x + 9, y + 4, x + 11, y + 30, x - 11, y + 30, x - 9, y + 4], 0x26304a);
		P.poly([x - 9, y + 4, x - 5, y + 3, x - 6, y + 27, x - 10, y + 28], 0x1c2438);
		P.poly([x + 4, y + 3, x + 9, y + 4, x + 10, y + 12, x + 5, y + 8], 0x3a4868);
		P.rect(x, y + 3, 1, 26, 0x5a6684); P.rect(x - 3, y + 1, 7, 2, 0x8a3a34);
		P.rect(x - 11, y + 29, 23, 1, 0x161c2c); P.rect(x + 3, y + 12, 5, 1, 0xd8d0c4); P.rect(x + 3, y + 14, 3, 1, 0xd8d0c4);
		x = wx(-1.75); y = wy(1.08);
		P.rect(x, y - 1, 1, 2, 0x8a9490);
		P.rect(x - 6, y + 1, 13, 19, function (px, py) { var u = px - x + 6; return py - y > 15 && py - y < 18 && ((py - y) & 1) ? 0x8a9aa0 : u < 3 ? 0xd4d8d0 : u > 9 ? 0x9aa09a : 0xbcc2ba; });
		P.rect(x - 6, y + 1, 13, 2, 0xe4e8e0); P.rect(x - 6, y + 20, 13, 1, 0x7a807a);
		// the water fountain: a steel basin with its bubbler, a push button, the pipe down to the floor
		x = wx(-1.05); ya = wy(0.98); yb = wy(HS);
		P.rect(x - 1, ya + 7, 3, yb - ya - 7, 0x4e5656); P.rect(x - 1, ya + 7, 1, yb - ya - 7, 0x7a8484);
		P.poly([x - 9, ya, x + 9, ya, x + 8, ya + 6, x + 3, ya + 9, x - 3, ya + 9, x - 8, ya + 6], 0x7a8484);
		P.rect(x - 9, ya, 19, 1, 0xc4cccc); P.rect(x - 8, ya + 1, 17, 1, 0x3a4242); P.rect(x + 5, ya + 1, 4, 5, 0x5a6262);
		P.rect(x - 1, ya - 2, 2, 2, 0xb4bcbc); P.px(x - 1, ya - 3, 0xdce2e2); P.rect(x - 7, ya + 3, 3, 2, 0x2a3030);
		// a felt pennant pinned to the wall
		x = wx(-0.55); y = wy(1.02);
		P.poly([x, y, x + 32, y + 5, x, y + 10], 0xa03a32);
		P.rect(x, y, 4, 11, 0xd8d0c4); P.rect(x + 1, y + 1, 1, 9, 0xb8b0a4);
		P.rect(x + 7, y + 4, 2, 3, 0xe0d8cc); P.rect(x + 11, y + 4, 1, 3, 0xe0d8cc); P.rect(x + 13, y + 5, 2, 2, 0xe0d8cc); P.rect(x + 17, y + 5, 1, 2, 0xe0d8cc);
		P.px(x + 1, y + 1, 0x8a9490);
		// the lineup card taped up beside the steps: a header, two columns of names, tape at the corners
		x = wx(2.25); y = wy(1.08);
		P.rect(x, y, 15, 19, 0xd8d6cc); P.rect(x + 14, y + 1, 1, 18, 0xa8a69c); P.rect(x, y + 18, 15, 1, 0xa8a69c);
		P.rect(x + 1, y + 1, 13, 2, 0x2a3448);
		for (k = 0; k < 7; k++) { P.rect(x + 2, y + 5 + k * 2, 3 + Math.floor(hash(k, 1, 33) * 5), 1, 0x5a5a58); P.rect(x + 10, y + 5 + k * 2, 2, 1, 0x8a3a34); }
		P.rect(x - 1, y - 1, 4, 2, 0xd8cc94); P.rect(x + 12, y - 1, 4, 2, 0xd8cc94);
		// the bullpen phone in its box
		x = wx(4.3); y = wy(1.06);
		P.rect(x - 4, y, 9, 13, 0x8a8470); P.rect(x - 4, y, 9, 1, 0xb4ae98); P.rect(x + 4, y, 1, 13, 0x5e5a4a);
		P.rect(x - 2, y + 2, 2, 9, 0xa83a32); P.rect(x - 2, y + 2, 1, 9, 0xc85448); P.rect(x + 1, y + 4, 2, 5, 0x3a3a34);
		P.rect(x - 1, y + 13, 1, 6, 0x2a2a28);
		// the orange cooler with its white lid, and a sleeve of paper cups, standing on the step
		P.z = Z_COOLER;
		x = Math.round(fx(-3.0, 9.2)); ya = Math.round(iy(HS + 0.55, 9.2)); yb = Math.round(iy(HS, 9.2));
		P.rect(x - 9, ya + 3, 19, yb - ya - 3, function (px, py) { var u = (px - x + 9) / 18; return u < 0.18 ? 0xa05420 : u > 0.75 ? 0xb8641e : frac((py - ya) / 5) < 0.2 ? 0xc06a24 : 0xd27a2c; });
		P.ellipse(x + 0.5, ya + 3, 9.5, 2.5, 0xe2ded4); P.ellipse(x + 0.5, ya + 2, 8, 1.6, 0xf0ece2); P.rect(x - 3, ya, 7, 2, 0xd0ccc2);
		P.rect(x - 2, yb - 8, 4, 2, 0x8a8a84); P.px(x - 1, yb - 6, 0x5a5a56);
		P.rect(x + 12, ya + 6, 4, yb - ya - 6, 0xd8d4ca); P.rect(x + 12, ya + 6, 1, yb - ya - 6, 0xb0aca2); P.rect(x + 11, ya + 5, 6, 2, 0xe8e4da);
	}
	// the rail's end post with the red cap hung on it; the rail runs off to the right
	function post(P, S) {
		var x = Math.round(fx(PSX, PSD)), yt = capY(), yb = Math.round(iy(HS, PSD)), k, ry;
		P.z = Z_POST;
		for (k = 0; k < 2; k++) {
			ry = Math.round(iy(k ? 0.85 : 1.32, PSD));
			P.rect(x + 2, ry - 1, 480 - x, 3, 0x46524e); P.rect(x + 2, ry - 1, 480 - x, 1, 0x8a9690); P.rect(x + 2, ry + 1, 480 - x, 1, 0x262e2c);
		}
		// a painted steel pipe, its paint chipped, lit down its left side by the field
		P.rect(x - 2, yt, 5, yb - yt, function (px, py) {
			var u = px - x + 2;
			if (hash(px, py >> 1, 91) < 0.05) { return 0x6a5a4a; }
			return u === 0 ? 0x8e9a94 : u === 1 ? 0x5e6a66 : u === 4 ? 0x242c2a : 0x3e4846;
		});
		P.rect(x - 4, yb - 2, 9, 2, 0x2e3634); P.rect(x - 4, yb - 2, 9, 1, 0x5a6462);
		cap(P, capX(), yt);
		S.brim = [tipX(), yt + 3, Math.round(iy(HS, PCD))];
	}
	// the cap, facing left: a backlit crown of red panels (its top and front edges catch the light from the field), a
	// faded letter, the button, a curved brim
	function cap(P, cx, cy) {
		var dx, dy, c;
		function inside(dx, dy) { var a = dx / 9.4, b = (dy + 0.5) / 9.3; return dy <= 0 && a * a + b * b < 1; }
		for (dy = -9; dy <= 0; dy++) {
			for (dx = -9; dx <= 9; dx++) {
				if (!inside(dx, dy)) { continue; }
				c = dx > 3 || dy > -2 ? 0x7a221e : dx < -2 && dy < -3 ? 0xb03430 : 0x982a26;
				// the panel seams
				if (Math.abs(Math.abs(dx) - Math.round(5.2 * Math.sqrt(Math.max(0, 1 - (dy / 9.3) * (dy / 9.3))))) < 0.5 && dy < -1) { c = dx < 0 ? 0x7a221e : 0x601a18; }
				if (!inside(dx, dy - 1) || !inside(dx - 1, dy)) { c = dy < -5 || dx < -5 ? 0xec7a62 : 0xc8463a; }
				P.px(cx + dx, cy + dy, c);
			}
		}
		P.rect(cx - 1, cy - 10, 3, 1, 0xa82e28); P.px(cx - 1, cy - 10, 0xe06450);
		// the letter on the front panel
		P.rect(cx - 7, cy - 7, 2, 1, 0xdcd2c4); P.px(cx - 8, cy - 6, 0xdcd2c4); P.rect(cx - 7, cy - 5, 1, 1, 0xdcd2c4); P.px(cx - 6, cy - 4, 0xc8beb0); P.rect(cx - 8, cy - 3, 2, 1, 0xc8beb0);
		// the sweatband's edge
		P.rect(cx - 8, cy, 17, 1, 0x4e1614);
		// the brim: its top lit along the far edge, its front edge dark, the tip curving down
		P.rect(cx - 16, cy - 1, 9, 1, 0xd65440); P.rect(cx - 16, cy, 9, 1, 0xb03028); P.rect(cx - 16, cy + 1, 9, 1, 0x6a1c1a);
		P.rect(cx - 19, cy, 3, 1, 0xd65440); P.rect(cx - 19, cy + 1, 3, 1, 0xa82c26); P.rect(cx - 19, cy + 2, 3, 1, 0x5e1816);
		P.px(cx - 7, cy + 1, 0x4e1614);
	}
	function bench(P, S) {
		var k, x, y, X, ya, yb;
		// shade on the step under the bench
		P.z = Z_FLOOR;
		ya = iy(BH, BD1); yb = iy(BH, BD0);
		P.shade([fx(BX0, BD1), iy(HS, BD1), fx(BX1, BD1), iy(HS, BD1), fx(BX1, BD0 - 0.15), iy(HS, BD0 - 0.15), fx(BX0, BD0 - 0.15), iy(HS, BD0 - 0.15)], 0x101414, 0.3);
		// two boards on iron legs, a pair under each end and the middle
		P.z = Z_BENCH;
		for (k = 0; k < 3; k++) {
			X = [BX0 + 0.3, (BX0 + BX1) / 2, BX1 - 0.3][k];
			x = Math.round(fx(X, BD1 - 0.05)); y = Math.round(iy(HS, BD1 - 0.05));
			P.rect(x, Math.round(ya), 2, y - Math.round(ya), 0x1e2224);
			x = Math.round(fx(X, BD0 + 0.05)); y = Math.round(iy(HS, BD0 + 0.05));
			P.rect(x, Math.round(yb), 3, y - Math.round(yb), 0x2a2e30); P.rect(x, Math.round(yb), 1, y - Math.round(yb), 0x56605e);
			P.rect(x - 2, y - 1, 7, 2, 0x22262a);
		}
		P.poly([fx(BX0, BD1), ya, fx(BX1, BD1), ya, fx(BX1, BD0), yb, fx(BX0, BD0), yb], function (px, py) {
			var D = (BH - EI) * F / (HZ - py - 0.5), c = D > (BD0 + BD1) / 2 + 0.03 ? 0x7a6046 : 0x8e7254;
			if (Math.abs(D - (BD0 + BD1) / 2) < 0.03) { return 0x2a2420; }
			if (hash(px >> 2, py, 51) < 0.08) { c = 0x9e8466; }
			if (D < BD0 + 0.04) { c = 0xa88a68; }
			return c;
		});
		P.poly([fx(BX0, BD0), yb, fx(BX1, BD0), yb, fx(BX1, BD0), iy(BH - 0.07, BD0), fx(BX0, BD0), iy(BH - 0.07, BD0)], function (px, py) { return py - yb < 1 ? 0x6a5440 : 0x46362a; });
		// a towel left over the bench's edge
		x = Math.round(fx(BX0 + 1.0, BD0)); y = Math.round(yb);
		P.poly([x - 10, y - 3, x + 9, y - 4, x + 11, y + 9, x + 6, y + 12, x - 2, y + 10, x - 9, y + 11], 0xb8bcb4);
		P.poly([x - 10, y - 3, x + 9, y - 4, x + 9, y - 2, x - 10, y - 1], 0xd8dcd4);
		P.rect(x - 8, y + 4, 15, 1, 0x8e948c); P.rect(x - 9, y + 9, 3, 2, 0x8e948c);
		// a bag of sunflower seeds, spilled
		x = Math.round(fx(-1.6, 6.35)); y = Math.round(iy(BH, 6.35));
		P.poly([x - 3, y - 7, x + 3, y - 8, x + 4, y, x - 4, y], 0x3a6a8a); P.rect(x - 2, y - 5, 4, 2, 0xe0c040); P.rect(x - 3, y - 8, 6, 1, 0x5a8aaa);
		for (k = 0; k < 6; k++) { P.px(x + 5 + k * 2, y - 1 + (k & 1), k & 1 ? 0x5e5a50 : 0xb4ae9c); }
		// the glove and a batting helmet
		P.z = Z_BENCH + 2;
		glove(P, Math.round(fx(-0.6, 6.4)), Math.round(iy(BH, 6.4)));
		helmet(P, Math.round(fx(0.6, 6.35)), Math.round(iy(BH, 6.35)) - 6, 0x232c3e, 0x50628a, false);
		// a bucket of practice balls on the lower floor (the tall shapes show it)
		P.z = Z_BUCKET;
		x = Math.round(fx(1.0, 4.7)); ya = Math.round(iy(0.38, 4.7)); yb = Math.round(iy(0, 4.7));
		P.poly([x - 13, ya, x + 13, ya, x + 11, yb, x - 11, yb], function (px, py) { var u = (px - x + 13) / 26; return u < 0.2 ? 0x5a6468 : u > 0.75 ? 0x6a7478 : frac((py - ya) / 9) < 0.12 ? 0x5e686c : 0x86929a; });
		P.ellipse(x, ya, 13, 3, 0x3e464a);
		for (k = 0; k < 9; k++) { X = x - 9 + (k % 5) * 4.5 + (k > 4 ? 2 : 0); y = ya - 2 - (k > 4 ? 3 : 0); P.circle(X, y, 2.4, 0xdcd8cc); P.px(X - 1, y - 1, 0xf4f0e6); P.px(X + 1, y, 0xc04a3a); }
	}
	// a batting helmet: dome, ear flap, short brim, a shine
	function helmet(P, x, y, dark, light, left) {
		var s = left ? -1 : 1;
		P.ellipse(x, y, 7, 5.5, dark);
		P.rect(x - 7, y, 14, 3, dark);
		P.ellipse(x - s * 1.5, y - 2.5, 3, 1.6, light);
		P.px(x - s * 3, y - 3, 0xb8c4d8);
		P.rect(x + s * 3 - (s < 0 ? 5 : 0), y + 2, 6, 3, mix(dark, 0x000000, 0.25));
		P.ellipse(x + s * 1, y + 1.5, 2, 1.5, 0x141a24);
		P.rect(x - s * 7 - (s > 0 ? 3 : 0), y + 2, 4, 1, mix(dark, light, 0.3));
	}
	// the glove: a brown leather mitt lying on its back, fingers away from us, laced, its pocket dark
	function glove(P, x, y) {
		var k;
		P.ellipse(x, y - 5, 11, 5.5, 0x6e4626);
		for (k = 0; k < 4; k++) { P.ellipse(x - 6 + k * 4.2, y - 10 + Math.abs(k - 1.5) * 0.9, 2.4, 3.6, k & 1 ? 0x9a663c : 0x8a5832); P.px(x - 7 + k * 4.2, y - 12 + Math.abs(k - 1.5) * 0.9, 0xb88050); }
		P.ellipse(x - 9, y - 6, 3.5, 3, 0x7e5030);
		P.ellipse(x - 1, y - 5, 6.5, 3.2, 0xa87044);
		P.ellipse(x - 1.5, y - 5.2, 3.6, 1.8, 0x4e3018);
		P.rect(x - 10, y - 1, 21, 1, 0x3e2614);
		for (k = 0; k < 6; k++) { P.px(x - 8 + k * 3.2, y - 9 + (k & 1), 0x3a2410); }
		P.px(x - 4, y - 8, 0xd09868); P.px(x + 3, y - 7, 0xc89060); P.px(x + 7, y - 4, 0xb07a48);
	}

	// ---------------------------------------------------------------- what moves, made at the end of the bake
	function sprites(P, S) {
		var L, k, f, x, y, n, i, xs;
		// the flags: three pennants in four frames from hanging limp to half out
		S.flags = [];
		var FC = [[0xa83a32, 0xc85a4a], [0xd8d4c8, 0x3c4e7a], [0x3c6a4a, 0xd8c454]];
		for (k = 0; k < 3; k++) {
			S.flags.push([]);
			for (f = 0; f < 4; f++) {
				L = P.layer(0, 0, 10, 9);
				for (i = 0; i < 9; i++) {
					// a cloth hanging from the pole top: out f px at its far end, wavy
					n = Math.round((f + 1) * 2.2 * (i < 6 ? 1 : 0.7));
					for (x = 0; x < n; x++) {
						y = Math.round(i * (1 - f * 0.16) + x * (0.9 - f * 0.22) + Math.sin(x * 1.3 + f) * 0.6);
						if (y < 9 && i < 5) { L.px(x, y, veil(i === 2 || i === 3 ? FC[k][1] : FC[k][0], 125)); }
					}
				}
				S.flags[k].push(P.sprite(L.trim()));
			}
		}
		// the groundskeeper, far off on the warning track, facing right: a hooded head with a face, a yellow poncho that
		// flares to its hem, dark legs half his height. Standing, four steps of a walk, and looking up with a hand held out
		S.keeper = [];
		var KC = { h: 0xb89a30, Y: 0xe6cc5a, y: 0xd8b83c, o: 0xa88a2a, s: 0xc8a080, d: 0x2e3434, e: 0x485250 };
		var KP = [
			["..h...", ".hhs..", ".YYy..", ".yyyy.", "yyyyo.", ".d.e..", ".d.e..", ".d.ee."],
			["..h...", ".hhs..", ".YYy..", ".yyyy.", "yyyyo.", "..dd..", ".e.d..", ".e..d."],
			["..h...", ".hhs..", ".YYy..", ".yyyy.", "yyyyo.", "..d...", "..d...", "..dd.."],
			["..h...", ".hhs..", ".YYy..", ".yyyy.", "yyyyo.", "..dd..", ".d.e..", ".d..e."],
			["..h...", ".hhs..", ".YYy..", ".yyyy.", "yyyyo.", "..e...", "..e...", "..ee.."],
			["..hs..", ".hh...", ".YYy..", ".yyyys", "yyyyo.", ".d.e..", ".d.e..", ".d.ee."]
		];
		for (f = 0; f < KP.length; f++) { S.keeper.push(P.sprite(KP[f], KC)); }
		// the sparrows, facing right, every frame 12 x 9 with the feet in columns 5 .. 8 of the bottom row: standing, drawn
		// up tall, looking back over a shoulder, crouched, in the air of a hop, two of a peck, wings up, wings down, fluffed
		// out. A cock (grey crown, chestnut nape, white cheek, black bib) and a plainer hen from the same frames.
		S.spar = [];
		var SPR = [
			["............", "......ggg...", ".....nnegk..", "....bnwwx...", "..dbdbwlx...", ".tbdbdlll...", "tt.uullll...", ".....y.y....", ".....yy.yy.."],
			["......ggg...", ".....nnegk..", ".....nwwx...", "....bbwlx...", "...dbdlll...", "..bdbdlll...", ".ttuulll....", "t....y.y....", ".....yy.yy.."],
			["............", ".....ggg....", "....kgenn...", "....xwwnb...", "..dbdbbll...", ".tbdbdlll...", "tt.uullll...", ".....y.y....", ".....yy.yy.."],
			["............", "............", "......ggg...", ".....nnegk..", "....bnwwx...", "..dbdbwlx...", ".tbdbdlll...", "tt.uullll...", ".....yy.yy.."],
			["............", "......ggg...", ".....nnegk..", "....bnwwx...", ".tdbdbwlx...", "ttbdbdlll...", "...uullll...", "....y.y.....", "............"],
			["............", "............", "............", ".t..........", ".tbdbb.gg...", "..bdbdbnegk.", "...ulllwwx..", ".....y.yl...", ".....yy.yy.."],
			["............", "............", "t...........", "tt..........", ".tbdbb......", "..bdbdbb....", "...ullllnng.", ".....y.ywegg", ".....yy.y.xk"],
			["....dd......", "....bdb.....", "....bbd.ggg.", ".ttbbbbnnegk", "tt.bdbbwwx..", "....ullll...", "............", "............", "............"],
			["............", "............", "........ggg.", ".ttbdbbnnegk", "tt.bbbbwwx..", "...ubbdll...", "....bbd.....", ".....dd.....", "............"],
			["............", "............", "......ggg...", "....bnnegk..", "..dbbnwwxl..", ".dbdbdlllll.", "ttbdbdlllll.", "...uuullll..", ".....yy.yy.."]
		];
		var SPC = [
			{ g: 0x86888a, n: 0x8a4a2c, w: 0xd8d4c8, e: 0x14100e, x: 0x241c18, k: 0x3a3028, b: 0x9a6c40, d: 0x4e3422, l: 0xb8ac94, u: 0x8a8070, t: 0x5a4230, y: 0x80644c },
			{ g: 0x8a7658, n: 0x9a7e56, w: 0xb8a482, e: 0x14100e, x: 0xb0a084, k: 0x8a7050, b: 0x94704a, d: 0x54402c, l: 0xb0a48c, u: 0x847a68, t: 0x5a4632, y: 0x80644c }
		];
		for (k = 0; k < 2; k++) { for (f = 0; f < SPR.length; f++) { S.spar.push(P.sprite(SPR[f], SPC[k])); } }
		S.sparN = SPR.length;
		// the roof edge's broken curtain: where the streams fall, above the step (not over the end wall)
		xs = [];
		for (x = Math.ceil(fx(XL, DR)) + 4; x < 480; x += 13 + Math.floor(hash(x, 1, 71) * 24)) { xs.push(x); }
		S.streams = xs;
		// the field's puddles that rain lands in: some of their pixels, to drop rings on
		var pool = [];
		for (y = 100; y < 184; y += 2) {
			for (x = 2; x < 478; x += 3) {
				i = (y - P.top) * 480 + x;
				if ((P.zb[i] & 1) && P.zb[i] > 90 && P.zb[i] < Z_RAIN && hash(x, y, 91) < 0.35) { pool.push(x, y); }
			}
		}
		S.pools = pool;
		// the chalk line washed away a little more: its pixels in the colour of the ground beside it
		S.chalk = P.variant(function (Q) {
			var y2, x2, D;
			for (y2 = 100; y2 < 184; y2++) {
				for (x2 = 0; x2 < 480; x2++) {
					if (!chalkAt(x2, y2) || Q.zb[(y2 - Q.top) * 480 + x2] > Z_RAIN) { continue; }
					D = gD(y2 + 0.5);
					if (D < 98 && hash(x2, y2, 202) < 0.7) { Q.px(x2, y2, veil(hash(x2, y2, 203) < 0.5 ? 0x5e5a44 : 0x7a6a56, D)); }
				}
			}
		});
	}
	// the light of the gap: when the rain eases, the field and the sky warm, and a little of it reaches the dugout
	function lights(P, S) {
		S.mood = P.light({ levels: 3, soft: 0.3, fn: function (c, amt) {
			var r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255;
			return rgb(r * (1 + 0.2 * amt) + 16 * amt, g * (1 + 0.14 * amt) + 9 * amt, b * (1 - 0.04 * amt));
		} }, function (Q) {
			var zb = P.zb, top = Q.top, pad = iy(HP, DW);
			Q.rect(0, top, 480, Q.bot - top, function (x, y) {
				var z = zb[(y - top) * 480 + x];
				if (z <= Z_RAIN) { return z === Z_SKY && skyAt(x, y) >= 0xb4b8b0 ? 0xffffff : 0xaaaaaa; }
				if (z === Z_POST || z === Z_STEP || z === Z_PUD || z === Z_FLOORW || z === Z_EDGE) { return 0x777777; }
				if (z === Z_WALL && y < pad) { return 0x777777; }
				if ((z === Z_FLOOR || z === Z_COOLER || z === Z_THING) && y < 230) { return 0x444444; }
				if (z === Z_BENCH && y < 222) { return 0x444444; }
				return -1;
			});
		});
	}

	// ---------------------------------------------------------------- running
	function start(R, S) {
		var ib = R.ib, zb = R.zb, top = R.top, bot = R.bot, rnd = R.rnd, k, T = 0;
		var cB = R.col(0xa8b8c0), cBD = R.col(0x5e7480), cBH = R.col(0xf4f8f8), cStreamB = R.col(0xc4ced0), cSplash = R.col(0xb4c0c4), cDrip = R.col(0xd0dcdc), cDripD = R.col(0x8a9aa2);
		var ringTb = R.lighten(0xc8d4d8, 0.25), stepTb = R.lighten(0xe4ecec, 0.5);
		var sunTb = R.table(function (c) { var r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; return rgb(r * 1.25 + 26, g * 1.18 + 16, b * 1.02 + 2); });
		var sunHalf = R.table(function (c) { var r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; return rgb(r * 1.12 + 12, g * 1.08 + 7, b); });
		var farTb = R.lighten(0x9aaab2, 0.2), farLit = R.lighten(0xfff0c8, 0.5), glintTb = R.lighten(0xfffae8, 0.9), nearTb = R.lighten(0xb4c2c8, 0.2), nearHead = R.lighten(0xd4dcdc, 0.34);
		var streamTb = R.lighten(0xa8b8c0, 0.32), streamHead = R.lighten(0xdce4e4, 0.55);
		// rain: two sheets in typed arrays, room for twice today's numbers (life 2 doubles them, life 0 stops them)
		var NF1 = 300, NN1 = 50, NF = NF1 * 2, NN = NN1 * 2;
		var fxs = new Float64Array(NF), fys = new Float64Array(NF), fsp = new Float64Array(NF), nxs = new Float64Array(NN), nys = new Float64Array(NN), nsp = new Float64Array(NN);
		for (k = 0; k < NF; k++) { fxs[k] = -10 + rnd() * 500; fys[k] = 30 + rnd() * 154; fsp[k] = 150 + rnd() * 70; }
		for (k = 0; k < NN; k++) { nxs[k] = -10 + rnd() * 500; nys[k] = 30 + rnd() * 154; nsp[k] = 330 + rnd() * 110; }
		// rings on the water: slot 0 is the cap's, slot 1 the leak's, the rest the rain's. Kind 0 field water, 1 one puddle.
		var RN = 40, rx = new Int32Array(RN), ry = new Int32Array(RN), rs = new Float64Array(RN), ra = new Float64Array(RN), rl = new Float64Array(RN), rf = new Float64Array(RN), rt = new Uint8Array(RN), rz = new Int32Array(RN);
		for (k = 0; k < RN; k++) { ra[k] = 1; rl[k] = 1; }
		// splashes on the field: where they are now, chosen afresh only when time moves on
		var SN = 40, sxs = new Int32Array(SN), sys = new Int32Array(SN), sn = 0;
		var pools = S.pools, np = pools.length / 2, streams = S.streams, ns = streams.length, sph = new Float64Array(ns);
		for (k = 0; k < ns; k++) { sph[k] = rnd() * 0.5; }
		var CY0 = Math.ceil(iy(HR, DR)), CY1 = Math.floor(iy(HS, DR)), CG = 9.8 * F / DR, CT = Math.sqrt(2 * (CY1 - CY0) / CG);
		// the beat: the first after 12 s, then every 30 to 40 s from start to start
		var beatIn = 12, beat = -1, density = 1, mood = 0, pX = 200, chalk = 0.1, chalkTo = 0.1, wind = 0.2;
		// the cap's drop: how big it has grown (0..1), its fall, the splash when it lands
		var drop = 0, dropT = 2.5 + rnd() * 2, dropY = -1, dropV = 0, brim = S.brim, splT = -1, CGc = 9.8 * F / PSD;
		// the roof leak inside
		var leakW = 2 + rnd() * 3, leakY = -1, leakV = 0, leak = S.leak;
		// the groundskeeper: where he is, where he is going, his pause; his depth is the ground's at his feet
		var kx = 330, kTo = 330, kWait = 0, kF = 0, kOn = false, kIn = 5, kZ = zG(gD(100.5)) + 1;
		var kOpt = [{ flip: false, z: kZ }, { flip: true, z: kZ }], spOpt = [{ flip: false, z: Z_BENCH - 2 }, { flip: true, z: Z_BENCH - 2 }], flagOpt = { z: Z_BOARD + 1 };
		// the sparrows under the bench: x, y, hop from and to, progress, pause
		var SPN = 2, spx = new Float64Array(SPN), spy = new Float64Array(SPN), sp0 = new Float64Array(SPN), sp1 = new Float64Array(SPN), spa = new Float64Array(SPN), spb = new Float64Array(SPN), spu = new Float64Array(SPN), spT = new Float64Array(SPN), spFlip = new Uint8Array(SPN);
		var SPY0 = Math.round(iy(HS, BD1)) + 4, SPY1 = Math.round(iy(HS, BD0)) - 2;
		for (k = 0; k < SPN; k++) { spx[k] = 220 + k * 60; spy[k] = SPY0 + 3 + k * 4; spT[k] = 0.5 + rnd(); spu[k] = 1; }
		// what stands on the far side, by its depth number: how far away it is (for the patch of light)
		var DZ = new Float64Array(256);
		DZ[Z_TREE] = 135; DZ[Z_TOWER] = 200; DZ[Z_BOARD] = 125; DZ[Z_BOARD + 1] = 125; DZ[Z_STAND] = 115; DZ[Z_FENCE] = 108;
		function addRing(x, y, size, life, flat, kind, z, slot) {
			var k2, old = 2;
			if (slot < 0) {
				for (k2 = 2; k2 < RN; k2++) { if (ra[k2] >= rl[k2]) { old = k2; break; } if (ra[k2] / rl[k2] > ra[old] / rl[old]) { old = k2; } }
				slot = old;
			}
			rx[slot] = x; ry[slot] = y; rs[slot] = size; ra[slot] = 0; rl[slot] = life; rf[slot] = flat; rt[slot] = kind; rz[slot] = z;
		}
		// each ring an ellipse outline, thinned as it fades, drawn only on its own water
		function rings(dt) {
			var k2, f, r, rr, dx, dy, x, y, i, lv, tb, z, w, s;
			for (k2 = 0; k2 < RN; k2++) {
				if (ra[k2] >= rl[k2]) { continue; }
				ra[k2] += dt; f = ra[k2] / rl[k2]; if (f >= 1) { continue; }
				r = 1 + rs[k2] * f; rr = r * rf[k2]; lv = ((1 - f * f) * 4 + 0.75) | 0; tb = rt[k2] ? stepTb : ringTb;
				w = Math.ceil(r);
				for (dx = -w; dx <= w; dx++) {
					s = 1 - (dx * dx) / (r * r); if (s < 0) { continue; }
					dy = Math.floor(rr * Math.sqrt(s) + 0.5) | 0;
					x = rx[k2] + dx;
					if (x < 0 || x >= 480 || ((x + k2) & 3) >= lv) { continue; }
					for (y = ry[k2] - dy; y <= ry[k2] + dy; y += dy > 0 ? 2 * dy : 1) {
						if (y < top || y >= bot) { continue; }
						i = (y - top) * 480 + x; z = zb[i];
						if (rt[k2] ? z !== rz[k2] : ((z & 1) === 0 || z >= Z_RAIN || z < 90)) { continue; }
						ib[i] = tb[ib[i]];
					}
				}
			}
		}
		// a pixel passed through a table, where nothing nearer than z is painted
		function tpx(x, y, tb, z) {
			var i;
			if (x < 0 || x >= 480 || y < top || y >= bot) { return; }
			i = (y - top) * 480 + x;
			if (zb[i] <= z) { ib[i] = tb[ib[i]]; }
		}
		function rain(dt, lk) {
			var k2, n = Math.min(NF, Math.round(NF1 * lk * density)), x, y, j, tb, xa = -999, xb = -999, glint = (T * 10) | 0;
			// the column of rain over the sunlit patch glitters
			if (mood > 0.2) { xa = VX + (pX - 13) * F / 80; xb = VX + (pX + 13) * F / 80; }
			for (k2 = 0; k2 < NF; k2++) {
				fys[k2] += fsp[k2] * dt; fxs[k2] -= fsp[k2] * dt * 0.12;
				if (fys[k2] > 184) { fys[k2] -= 154; fxs[k2] += rnd() * 30 - 15; }
				if (fxs[k2] < -10) { fxs[k2] += 500; } else if (fxs[k2] >= 490) { fxs[k2] -= 500; }
				if (k2 >= n) { continue; }
				x = Math.floor(fxs[k2] + 0.5) | 0; y = Math.floor(fys[k2] + 0.5) | 0;
				if (x < R.x0 || x >= R.x1) { continue; }
				tb = farTb;
				if (x >= xa && x <= xb && y < 150) { tb = ((k2 + glint) % 7) === 0 ? glintTb : farLit; }
				tpx(x, y, tb, Z_RAIN); tpx(x, y - 1, tb, Z_RAIN);
				if (k2 & 1) { tpx(x, y - 2, tb, Z_RAIN); }
			}
			n = Math.min(NN, Math.round(NN1 * lk * (0.25 + 0.75 * density)));
			for (k2 = 0; k2 < NN; k2++) {
				nys[k2] += nsp[k2] * dt; nxs[k2] -= nsp[k2] * dt * 0.18;
				if (nys[k2] > 184) {
					// it lands: now and then a ring in a puddle
					if (k2 < n && np && rnd() < 0.5) { j = Math.floor(rnd() * np) * 2; addRing(pools[j], pools[j + 1], 2 + rnd() * 3, 0.9, 0.3, 0, 0, -1); }
					nys[k2] -= 154; nxs[k2] += rnd() * 30 - 15;
				}
				if (nxs[k2] < -10) { nxs[k2] += 500; } else if (nxs[k2] >= 490) { nxs[k2] -= 500; }
				if (k2 >= n) { continue; }
				x = Math.floor(nxs[k2] + 0.5) | 0; y = Math.floor(nys[k2] + 0.5) | 0;
				if (x < R.x0 - 3 || x >= R.x1 + 3) { continue; }
				// a streak leaning with the fall, brightest at its head
				for (j = 0; j < 6; j++) { tpx(x + ((j * 0.2 + 0.5) | 0), y - j, j < 2 ? nearHead : nearTb, Z_RAIN); }
			}
		}
		function splashes(dt, lk) {
			var k2, x, y, i;
			if (dt > 0) {
				sn = Math.min(SN, Math.round(14 * lk * density));
				for (k2 = 0; k2 < sn; k2++) { sxs[k2] = Math.floor(R.x0 + rnd() * (R.x1 - R.x0)) | 0; sys[k2] = Math.floor(104 + rnd() * 78) | 0; }
			}
			for (k2 = 0; k2 < sn; k2++) {
				x = sxs[k2]; y = sys[k2];
				if (x < 1 || x > 478) { continue; }
				i = (y - top) * 480 + x;
				if (zb[i] >= Z_RAIN || zb[i] < 90) { continue; }
				ib[i] = cSplash;
				if (zb[i - 481] < Z_RAIN) { ib[i - 481] = cSplash; }
				if (zb[i - 479] < Z_RAIN) { ib[i - 479] = cSplash; }
			}
		}
		// the roof edge pours in streams that break into drops and splash on the step; fewer while the rain eases
		function curtain(dt, lk) {
			var k2, x, y, p, per, lip, fall, sparse = density < 0.6 || lk <= 0;
			for (k2 = 0; k2 < ns; k2++) {
				x = streams[k2];
				per = (sparse ? 1.4 : 0.5) + (k2 % 5) * 0.09;
				sph[k2] = (sph[k2] + dt) % per;
				if (x < R.x0 || x >= R.x1) { continue; }
				if (sparse && (k2 % 3) !== 0) { continue; }
				lip = sparse ? 2 : 3 + (k2 % 4) * 2;
				for (y = CY0; y < CY0 + lip; y++) { tpx(x, y, y === CY0 + lip - 1 ? streamHead : streamTb, Z_CURTAIN); }
				for (p = sph[k2]; p < CT + 0.14; p += per) {
					if (p >= CT) {
						// it has landed: a splash on the step for a moment
						tpx(x - 1, CY1 - 1, streamHead, Z_CURTAIN + 5); tpx(x + 1, CY1 - 1, streamHead, Z_CURTAIN + 5); tpx(x, CY1 - 2, streamTb, Z_CURTAIN + 5);
						if (p < CT + 0.06) { tpx(x - 2, CY1 - 2, streamTb, Z_CURTAIN + 5); tpx(x + 2, CY1 - 2, streamTb, Z_CURTAIN + 5); }
						break;
					}
					fall = 0.5 * CG * p * p;
					y = Math.floor(CY0 + lip + fall + 0.5) | 0;
					if (y >= CY1) { continue; }
					tpx(x, y, streamHead, Z_CURTAIN); tpx(x, y - 1, streamTb, Z_CURTAIN);
					if (fall > 30) { tpx(x, y - 2, streamTb, Z_CURTAIN); }
				}
				R.px(x, CY0 - 1, cStreamB, Z_ROOF + 1);
			}
		}
		// the cap: a bead swells at the brim's tip, hangs, falls into the puddle on the step, and a ring spreads
		function capDrop(dt) {
			var y, bx = brim[0], by = brim[1], py = brim[2], zz = Z_POST + 2;
			if (splT >= 0) {
				splT += dt;
				if (splT < 0.12) { R.px(bx - 2, py - 2, cBH, zz); R.px(bx, py - 3, cBH, zz); R.px(bx + 2, py - 2, cBH, zz); R.px(bx, py - 1, cB, zz); }
				else if (splT < 0.3) { R.px(bx - 3, py - 1, cB, zz); R.px(bx + 3, py - 1, cB, zz); }
				else { splT = -1; }
			}
			if (dropY < 0) {
				drop += dt / dropT;
				if (drop >= 1) { drop = 0; dropY = by + 2; dropV = 0; dropT = 2.6 + rnd() * 2.2; }
				else if (drop > 0.92) {
					R.px(bx, by, cB, zz); R.px(bx - 1, by + 1, cBD, zz); R.px(bx, by + 1, cBH, zz); R.px(bx + 1, by + 1, cBD, zz);
					R.px(bx - 1, by + 2, cB, zz); R.px(bx, by + 2, cB, zz); R.px(bx + 1, by + 2, cBD, zz); R.px(bx, by + 3, cBD, zz);
				}
				else if (drop > 0.72) {
					R.px(bx - 1, by, cBD, zz); R.px(bx, by, cBH, zz); R.px(bx + 1, by, cBD, zz);
					R.px(bx - 1, by + 1, cB, zz); R.px(bx, by + 1, cB, zz); R.px(bx + 1, by + 1, cBD, zz); R.px(bx, by + 2, cBD, zz);
				}
				else if (drop > 0.5) { R.px(bx, by, cBH, zz); R.px(bx - 1, by, cBD, zz); R.px(bx, by + 1, cBD, zz); }
				else if (drop > 0.25) { R.px(bx, by, cB, zz); }
				return;
			}
			dropV += CGc * dt; dropY += dropV * dt;
			if (dropY >= py) {
				addRing(bx, py, 13, 1.3, 0.37, 1, Z_PUD, 0);
				splT = 0; dropY = -1;
				return;
			}
			y = Math.floor(dropY + 0.5) | 0;
			R.px(bx, y, cBH, zz); R.px(bx, y - 1, cB, zz); R.px(bx - 1, y - 1, cBD, zz); R.px(bx, y - 2, cBD, zz);
		}
		function leaking(dt) {
			var y;
			if (leakY < 0) { leakW -= dt; if (leakW <= 0) { leakY = leak[1]; leakV = 0; } return; }
			leakV += 9.8 * F / 8 * dt; leakY += leakV * dt;
			if (leakY >= leak[2]) { addRing(leak[0], leak[2], 8, 1.2, 0.3, 1, Z_LEAKW, 1); leakY = -1; leakW = 2.5 + rnd() * 4; return; }
			y = Math.floor(leakY + 0.5) | 0;
			R.px(leak[0], y, cDrip, Z_ROOF + 1); R.px(leak[0], y - 1, cDripD, Z_ROOF + 1);
		}
		function flags(t) {
			var k2, f;
			for (k2 = 0; k2 < 3; k2++) {
				f = Math.max(0, Math.min(3, Math.round(wind * 2.2 + Math.sin(t * 0.8 + k2 * 2.1) * 0.7 + 0.4)));
				R.spr(S.flags[k2][f], 258 + k2 * 34, 43, flagOpt);
			}
		}
		// the groundskeeper walks a stretch of the warning track every 20 to 45 s (start to start), stopping to look about
		function keeper(dt) {
			var x, s, step;
			kIn -= dt;
			if (R.life <= 0) { if (kIn < 0) { kIn = 0; } return; }
			if (!kOn && kIn <= 0) {
				kOn = true; kIn += 20 + rnd() * 25; kWait = 0;
				kTo = kx + (rnd() < 0.5 ? -1 : 1) * (40 + rnd() * 50);
				if (kTo < 292 || kTo > 436) { kTo = 2 * kx - kTo; }
				kTo = clamp(kTo, 292, 436);
			}
			if (kOn) {
				if (kWait > 0) { kWait -= dt; }
				else {
					step = 5 * dt * (mood > 0.5 ? 0.3 : 1);
					if (Math.abs(kTo - kx) <= step) { kx = kTo; kOn = false; }
					else {
						kx += kTo > kx ? step : -step; kF += step;
						if (rnd() < dt * 0.06) { kWait = 2 + rnd() * 3; }
					}
				}
			}
			x = Math.floor(kx + 0.5) | 0;
			if (x + 3 <= R.x0 || x - 2 >= R.x1) { return; }
			s = S.keeper[kOn && kWait <= 0 && mood <= 0.5 ? 1 + ((kF | 0) & 3) : mood > 0.5 ? 5 : 0];
			R.spr(s, x - 2, 93, kOpt[kTo < kx ? 1 : 0]);
		}
		// the sparrows hop about under the bench, pecking; each hop arrives where it was going (u reaches 1)
		function sparrows(dt) {
			var k2, f, x, y, h, u, idle, sprite;
			if (R.life <= 0) { return; }
			for (k2 = 0; k2 < SPN; k2++) {
				if (spu[k2] < 1) {
					spu[k2] = Math.min(1, spu[k2] + dt / 0.22);
					spx[k2] = sp0[k2] + (spa[k2] - sp0[k2]) * spu[k2]; spy[k2] = sp1[k2] + (spb[k2] - sp1[k2]) * spu[k2];
					u = spu[k2];
					f = 4;
					if (Math.abs(spa[k2] - sp0[k2]) > 5) { f = u < 0.45 ? 7 : 8; }
					if (u >= 1) { f = 3; }
				} else {
					spT[k2] -= dt;
					if (spT[k2] <= 0) {
						sp0[k2] = spx[k2]; sp1[k2] = spy[k2];
						spa[k2] = clamp(spx[k2] + (rnd() - 0.5) * 16, 190, 330); spb[k2] = clamp(spy[k2] + (rnd() - 0.5) * 6, SPY0, SPY1);
						spFlip[k2] = spa[k2] < spx[k2] ? 1 : 0; spu[k2] = 0; spT[k2] = 0.4 + rnd() * 1.6;
					}
					// Peck, glance up and settle between hops. Each bird keeps its own rhythm.
					idle = (T + k2 * 1.7) % 4.4;
					f = 0;
					if (idle < 0.36) { f = idle > 0.1 && idle < 0.25 ? 6 : 5; }
					else if (idle < 0.85) { f = 1; }
					else if (idle > 2 && idle < 2.5) { f = 2; }
					else if (idle > 3.25 && idle < 3.7) { f = 9; }
					if (spT[k2] < 0.1 || spu[k2] === 0) { f = 3; }
				}
				x = Math.floor(spx[k2] + 0.5) | 0; y = Math.floor(spy[k2] + 0.5) | 0;
				sprite = S.spar[k2 * S.sparN + f];
				if (x + sprite.w <= R.x0 || x >= R.x1) { continue; }
				h = spu[k2] < 1 ? Math.round(Math.sin(spu[k2] * Math.PI) * 2) : 0;
				R.spr(sprite, x, y - sprite.h - h, spOpt[spFlip[k2]]);
			}
		}
		// the patch of sunlight: an ellipse on the ground (13 m across, 52 m deep, centred 80 m out at X = pX) lighting the
		// grass and what stands in it, in two steps (its core brighter) with a one-pixel dithered seam at each edge
		function lev(x, D) { var X = (x + 0.5 - VX) * D / F, a = (X - pX) / 13, b = (D - 80) / 52, e = a * a + b * b; return e < 0.42 ? 2 : e < 1 ? 1 : 0; }
		function patch() {
			var y, x, i, z, D, s, sR, sB, l, x0, x1, Dl, Dh;
			for (y = 40; y < 148; y++) {
				if (y < 100) { Dl = 108; Dh = 135; } else { Dl = gD(y + 0.5); Dh = Dl; }
				x0 = Math.floor(VX + Math.min((pX - 13) * F / Dl, (pX - 13) * F / Dh)) - 1;
				x1 = Math.ceil(VX + Math.max((pX + 13) * F / Dl, (pX + 13) * F / Dh)) + 1;
				if (x0 < R.x0) { x0 = R.x0; }
				if (x1 > R.x1 - 1) { x1 = R.x1 - 1; }
				for (x = x0; x <= x1; x++) {
					i = (y - top) * 480 + x; z = zb[i];
					if (z < Z_TREE || z >= Z_RAIN) { continue; }
					D = y >= 100 ? gD(y + 0.5) : DZ[z] > 0 ? DZ[z] : 108;
					s = lev(x, D); sR = lev(x + 1, D); sB = y >= 99 ? lev(x, gD(y + 1.5)) : s;
					l = s;
					if (s !== sR || s !== sB) { l = (x + y) & 1 ? Math.max(s, sR, sB) : Math.min(s, sR, sB); }
					if (l === 2) { ib[i] = sunTb[ib[i]]; } else if (l === 1) { ib[i] = sunHalf[ib[i]]; }
				}
			}
		}
		return function (dt, t) {
			var b, lk = Math.max(0, Math.min(2, R.life));
			T = t;
			// the beat: rain eases (3 s), the light comes and the patch slides across (3 .. 15 s), the rain closes in (to 20 s)
			beatIn -= dt;
			if (beat < 0 && beatIn <= 0) { beat = 0; beatIn += 30 + rnd() * 10; }
			if (beat >= 0) {
				beat += dt; b = beat;
				density = b < 3 ? 1 - 0.82 * b / 3 : b < 15 ? 0.18 : b < 20 ? 0.18 + 0.82 * (b - 15) / 5 : 1;
				mood = b < 2 ? 0 : b < 5 ? (b - 2) / 3 : b < 14 ? 1 : b < 17 ? 1 - (b - 14) / 3 : 0;
				pX = 80 - (b - 3) / 12 * 160;
				wind = 0.2 + Math.max(0, Math.min(1, (b - 1) / 3)) * (b < 15 ? 0.8 : Math.max(0, 1 - (b - 15) / 4));
				if (b >= 20) { beat = -1; density = 1; mood = 0; wind = 0.2; chalkTo = Math.min(0.85, chalkTo + 0.05); }
			}
			chalk += (chalkTo - chalk) * Math.min(1, dt * 0.2);
			R.fade(S.chalk, Math.min(0.9, chalk + Math.min(0.15, t / 4000)));
			flags(t);
			keeper(dt);
			if (mood > 0.05 && beat >= 3 && beat < 15.5) { patch(); }
			rings(dt);
			rain(dt, lk);
			splashes(dt, lk);
			curtain(dt, lk);
			sparrows(dt);
			leaking(dt);
			capDrop(dt);
			if (mood > 0) { R.lit(S.mood, mood); }
		};
	}

	PX.scene({
		id: "dugout", name: "Sunday Rain Delay", bg: 0x1e2624, focus: [0.68, 0.5], tall: 0.5,
		palette: { keys: [0xc83a32, 0xd8b83c, 0xd27a2c, 0xf0ead2], size: 72 },
		paint: [sky, far, field, roof, floor, walls, things, post, bench, sprites, lights],
		start: start
	});
})();
