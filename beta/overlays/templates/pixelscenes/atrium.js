/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Mall Atrium. A 1980s shopping mall long shut: daylight falls in shafts through the broken skylight onto
   a dead escalator full of ferns and onto the rain pool round its foot; a breeze now and then swings a hanging sign and
   sends ripples across the water. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, mul = PX.mul, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp, rgb = PX.rgb, BAYER = PX.BAYER;
	// The view: an eye EYE metres above the ground floor, looking straight across the atrium. A point X metres to the right,
	// H metres up and D metres away is drawn at x = VX + X * F / D, y = HZ - (H - EYE) * F / D.
	var VX = 240, HZ = 118, F = 245, EYE = 3.4, NEAR = 0.7;
	// The building: the open well is X -8..8 and runs to the far walkway's edge at D 16; walkways round it are 5 m up
	// (slab 4.4..5) and 4 m deep, to the walls at X -12, 12 and D 19. The skylight's slopes rise from 10 m over the well's
	// edges to a ridge 12.4 m up over the middle; over the walkways is a flat ceiling at 9.4 m.
	var WX = 8, WD = 16, SX = 12, BD = 19, FL = 5, SL = 4.4, CEIL = 9.4, EAVE = 10, RIDGE = 12.4, SLOPE = (RIDGE - EAVE) / WX;
	// the escalator: its incline starts at (EBX, EBD) on the ground floor and rises at 30 degrees along a line turned EPHI
	// from the X axis; ERUN metres of incline make FL metres of rise in NSTEP steps; the steps are 2 ESW wide, the whole
	// machine with its balustrades 2 EHW
	var EPHI = 55 * Math.PI / 180, EUX = Math.cos(EPHI), EUD = Math.sin(EPHI), EWX = -EUD, EWD = EUX;
	var TAN30 = Math.tan(Math.PI / 6), ERUN = FL / TAN30, NSTEP = 22, STEPD = ERUN / NSTEP, STEPH = FL / NSTEP;
	var EBX = 2.2 - ERUN * EUX, EBD = WD - ERUN * EUD, ESW = 0.6, EGL = 0.76, EHW = 1.02, FLAT = 1.2;
	// the sun is high behind the far wall, a little to the left: its light travels SUNX sideways and SUND toward us for every
	// metre it falls
	var SUNX = 0.55, SUND = -0.45;
	// the fountain in the middle of the pool
	var FOX = 3.1, FOD = 9.3, FOR = 1.7;
	// the planter gone wild at the front left, and the palm (in its own planter behind the escalator) that reached the roof
	var PLX = -6.0, PLD = 8.6, PLR = 1.0, PAX = -5.2, PAD = 14.5;
	function palmX(H) { return PAX + 0.22 * Math.sin(H * 0.3) + H * 0.025; }
	// depth numbers: nearer is larger, even numbers only (odd ones are kept for the water and the sprites)
	var Z_SKY = 2, Z_WATER = 181;
	function zOf(D) { return 2 * clamp(Math.round(126 - D * 4.6), 2, 124); }
	function sx(X, D) { return VX + X * F / D; }
	function sy(H, D) { return HZ - (H - EYE) * F / D; }
	// world point of the escalator: a metres along it from the foot of the incline, b metres to its left
	function ex(a, b) { return EBX + a * EUX + b * EWX; }
	function ed(a, b) { return EBD + a * EUD + b * EWD; }
	function ea(X, D) { return (X - EBX) * EUX + (D - EBD) * EUD; }
	function eb(X, D) { return (X - EBX) * EWX + (D - EBD) * EWD; }
	// height of the line through the step noses at a, rounded into the landings at each end
	function nose(a) {
		if (a <= -0.6) { return 0; }
		if (a >= ERUN + 0.6) { return FL; }
		if (a < 0.6) { return TAN30 * (a + 0.6) * (a + 0.6) / 2.4; }
		if (a > ERUN - 0.6) { return FL - TAN30 * (ERUN + 0.6 - a) * (ERUN + 0.6 - a) / 2.4; }
		return a * TAN30;
	}
	function frac(v) { return v - Math.floor(v); }

	// ---------------------------------------------------------------- the little renderer
	// a polygon in the world [X, H, D, ...] cut at the near plane
	function clipNear(pts) {
		var out = [], n = pts.length / 3, i, j, a, b, t, ain, bin;
		for (i = 0; i < n; i++) {
			j = (i + 1) % n; a = i * 3; b = j * 3; ain = pts[a + 2] >= NEAR; bin = pts[b + 2] >= NEAR;
			if (ain) { out.push(pts[a], pts[a + 1], pts[a + 2]); }
			if (ain !== bin) { t = (NEAR - pts[a + 2]) / (pts[b + 2] - pts[a + 2]); out.push(pts[a] + (pts[b] - pts[a]) * t, pts[a + 1] + (pts[b + 1] - pts[a + 1]) * t, NEAR); }
		}
		return out;
	}
	// A flat polygon in the world, painted with mat(X, H, D, x, y) -> colour (or -1). Every pixel it paints notes its
	// distance in S.D and what kind of surface it is in S.K (for the sunlight worked out later).
	function face(P, S, pts, mat, kind) {
		var q = clipNear(pts), n = q.length / 3, scr = [], i, j, ax, ah, ad, ux, uh, ud, vx, vh, vd, nx, nh, nd, c, best = -1, l, top = P.top, DD = S.D, KK = S.K;
		if (n < 3) { return; }
		for (i = 0; i < n; i++) { scr.push(sx(q[i * 3], q[i * 3 + 2]), sy(q[i * 3 + 1], q[i * 3 + 2])); }
		// the plane through the polygon, from the corner that gives the largest normal
		for (i = 0; i < pts.length / 3; i++) {
			j = (i + 1) % (pts.length / 3);
			ux = pts[j * 3] - pts[i * 3]; uh = pts[j * 3 + 1] - pts[i * 3 + 1]; ud = pts[j * 3 + 2] - pts[i * 3 + 2];
			l = (i + 2) % (pts.length / 3);
			vx = pts[l * 3] - pts[i * 3]; vh = pts[l * 3 + 1] - pts[i * 3 + 1]; vd = pts[l * 3 + 2] - pts[i * 3 + 2];
			c = (uh * vd - ud * vh) * (uh * vd - ud * vh) + (ud * vx - ux * vd) * (ud * vx - ux * vd) + (ux * vh - uh * vx) * (ux * vh - uh * vx);
			if (c > best) { best = c; nx = uh * vd - ud * vh; nh = ud * vx - ux * vd; nd = ux * vh - uh * vx; ax = pts[i * 3]; ah = pts[i * 3 + 1]; ad = pts[i * 3 + 2]; }
		}
		c = nx * ax + nh * ah + nd * ad;
		P.poly(scr, function (x, y) {
			var rx = (x + 0.5 - VX) / F, rh = -(y + 0.5 - HZ) / F, den = nx * rx + nh * rh + nd, D, v, i2;
			D = Math.abs(den) < 1e-9 ? 60 : (c - nh * EYE) / den;
			if (!(D > NEAR * 0.5) || D > 60) { D = 60; }
			i2 = (y - top) * 480 + x;
			// a depth test: something nearer is already painted here
			if (DD[i2] > 0 && DD[i2] < D - 0.01) { return -1; }
			v = mat(rx * D, EYE + rh * D, D, x, y);
			if (v >= 0 && kind) { DD[i2] = D; KK[i2] = kind; }
			return v;
		});
	}
	// glass: what lies behind the polygon is tinted toward col by a, where it is farther than the glass (col may be a
	// function of the place and the colour behind, giving the colour seen)
	function glassFace(P, S, pts, col, a) {
		var q = clipNear(pts), n = q.length / 3, scr = [], i, top = P.top, DD = S.D, ax = pts[0], ah = pts[1], ad = pts[2];
		var ux = pts[3] - ax, uh = pts[4] - ah, ud = pts[5] - ad, vx = pts[6] - ax, vh = pts[7] - ah, vd = pts[8] - ad;
		var nx = uh * vd - ud * vh, nh = ud * vx - ux * vd, nd = ux * vh - uh * vx, c = nx * ax + nh * ah + nd * ad;
		if (n < 3) { return; }
		for (i = 0; i < n; i++) { scr.push(sx(q[i * 3], q[i * 3 + 2]), sy(q[i * 3 + 1], q[i * 3 + 2])); }
		P.lock = true;
		P.poly(scr, function (x, y) {
			var rx = (x + 0.5 - VX) / F, rh = -(y + 0.5 - HZ) / F, den = nx * rx + nh * rh + nd, D = Math.abs(den) < 1e-9 ? 60 : (c - nh * EYE) / den, i2 = (y - top) * 480 + x, j = i2 * 3;
			if (DD[i2] > 0 && DD[i2] < D - 0.01) { return -1; }
			return typeof col === "function" ? col(rx * D, EYE + rh * D, D, P.c[j] << 16 | P.c[j + 1] << 8 | P.c[j + 2]) : mix(P.c[j] << 16 | P.c[j + 1] << 8 | P.c[j + 2], col, a);
		});
		P.lock = false;
	}
	// a strip along the escalator from a0 to a1 at side b, between heights lo(a) and hi(a) over the nose line, cut into short
	// pieces where the line curves
	function strip(P, S, a0, a1, b0, b1, lo, hi, mat, kind) {
		var a = a0, n, s;
		while (a < a1 - 0.001) {
			s = (a < 0.7 || a > ERUN - 0.7) ? 0.15 : Math.min(ERUN - 0.7, a1) - a;
			if (s <= 0.001) { s = 0.15; }
			n = Math.min(a1, a + s);
			face(P, S, [ex(a, b0), nose(a) + lo, ed(a, b0), ex(n, b0), nose(n) + lo, ed(n, b0), ex(n, b1), nose(n) + hi, ed(n, b1), ex(a, b1), nose(a) + hi, ed(a, b1)], mat, kind);
			a = n;
		}
	}
	// surface kinds: how a surface takes the sun
	var K_NONE = 1, K_UP = 2, K_FRONT = 3, K_SIDE = 4, K_SUNSIDE = 5, K_LEAF = 6, K_RISER = 7, K_WATER = 8, K_GLASS = 9, K_METAL = 10;
	// put a small painted layer onto the picture at distance D, noting its pixels as that kind of surface
	// (only where nothing nearer is painted)
	function stamp(P, S, L, D, kind) {
		var x, y, i, j, k, top = P.top, z = zOf(D);
		for (y = 0; y < L.h; y++) {
			for (x = 0; x < L.w; x++) {
				k = y * L.w + x;
				if (!L.m[k] || x + L.ox < 0 || x + L.ox >= 480 || y + L.oy < top || y + L.oy >= P.bot) { continue; }
				i = (y + L.oy - top) * 480 + x + L.ox;
				if (S.D[i] > 0 && S.D[i] < D - 0.01) { continue; }
				j = i * 3; P.c[j] = L.c[k * 3]; P.c[j + 1] = L.c[k * 3 + 1]; P.c[j + 2] = L.c[k * 3 + 2]; P.m[i] = 255; P.d[i] = L.d[k]; P.zb[i] = z;
				S.D[i] = D; S.K[i] = kind;
			}
		}
	}

	// ---------------------------------------------------------------- light and colour
	// colours below are the daylight colour of the material; shade() gives it as it looks in the cool shadow of the hall,
	// darker low down and under the walkways, hazier far off
	var COOL = 0x5a6a94, HAZE = 0xa2aec0;
	function shade(c, H, D, under) {
		var k = 0.6 + 0.16 * clamp(H / 9, 0, 1) - (under ? 0.15 : 0);
		c = mix(PX.scale(c, k), COOL, 0.24);
		return mix(c, HAZE, clamp((D - 9) / 30, 0, 0.15));
	}
	// the mall's colours: salmon terrazzo, cream, teal trim and chrome, and a pastel for each shop's fascia
	var SALMON = 0xe89e8e, CREAM = 0xf4e8d2, TEAL = 0x2f9c94, CHROME = 0xdce4e6;
	var PASTEL = [0xa6dcc8, 0xf4b6c0, 0xf8cc9e, 0xc6b6e8, 0xf0e09c];
	// terrazzo: chips of cream and dark in the salmon
	function terrazzo(c, X, H, D) {
		var h = hash(Math.floor(X * 9 + D * 7), Math.floor(H * 9), 51);
		return h < 0.07 ? mix(c, 0xfff4e8, 0.6) : h < 0.11 ? mix(c, 0x9a5a50, 0.4) : c;
	}
	// a sign font, 4 x 6 (I, T and Y 3 wide): six rows of four bits for each letter
	var GL = { A: "699F99", B: "E9E99E", C: "788887", D: "E9999E", E: "F8E88F", F: "F8E888", G: "78B997", H: "99F999", I: "E4444E", K: "9ACA99", L: "88888F", M: "9FF999", N: "9DB999", O: "699996", P: "E9E888", R: "E9EA99", S: "78611E", T: "E44444", U: "999996", W: "999FF9", Y: "AA4444" };
	function glyphW(ch) { return ch === " " ? 2 : ch === "I" || ch === "T" || ch === "Y" ? 3 : 4; }
	function textW(str) { var w = 0, i; for (i = 0; i < str.length; i++) { w += glyphW(str.charAt(i)) + 1; } return w - 1; }
	function glyphOn(ch, gx, gy) { var g = GL[ch]; return !!g && gy >= 0 && gy < 6 && gx >= 0 && gx < 4 && ((parseInt(g.charAt(gy), 16) >> (3 - gx)) & 1) === 1; }
	// letters drawn into L from (x, y): the tubes in col, a shadow (if not -1) a pixel down and right of them, and the
	// letters listed in gone (their tubes broken) as ghosts only
	function letters(L, str, x, y, col, shadow, ghost, gone) {
		var i, gx, gy, ch, w, c;
		for (i = 0; i < str.length; i++) {
			ch = str.charAt(i); w = glyphW(ch);
			c = gone && gone.indexOf(i) >= 0 ? ghost : col;
			for (gy = 0; gy <= 6; gy++) {
				for (gx = 0; gx <= w; gx++) {
					if (glyphOn(ch, gx, gy)) { L.px(x + gx, y + gy, c); }
					else if (shadow !== -1 && c === col && glyphOn(ch, gx - 1, gy - 1)) { L.px(x + gx, y + gy, shadow); }
				}
			}
			x += w + 1;
		}
	}
	// is the pane of the skylight at this spot gone? (slopes: column 0..3 from the eave to the ridge, row of 1.6 m)
	var GONE_LIST = ["l0,8", "l2,8", "l1,10", "g2,0", "g6,1"], GONE = {};
	var PANES = [];
	(function () {
		var k, key, parts;
		for (k = 0; k < GONE_LIST.length; k++) {
			key = GONE_LIST[k]; GONE[key] = 1; parts = key.slice(1).split(",");
			PANES.push(key.charAt(0) === "g" ? 0 : key.charAt(0) === "l" ? -1 : 1, +parts[0], +parts[1]);
		}
	})();
	function paneKey(X, H, D) {
		var col, row;
		if (D >= BD - 0.05) { col = Math.floor((X + WX) / 1.6); row = H > 11 ? 1 : 0; return "g" + col + "," + row; }
		col = Math.floor((WX - Math.abs(X)) / 2); row = Math.floor(D / 1.6);
		return (X < 0 ? "l" : "r") + col + "," + row;
	}
	// how far (0..1) a point on a pane is from its frame
	function paneEdge(X, H, D) {
		var u, v;
		if (D >= BD - 0.05) { u = frac((X + WX) / 1.6); v = H > 11 ? (H - 11) / 1.4 : (H - EAVE) / 1; return Math.min(u, 1 - u, frac(v), 1 - frac(v)); }
		u = frac((WX - Math.abs(X)) / 2); v = frac(D / 1.6);
		return Math.min(u, 1 - u, v * 1.25, (1 - v) * 1.25);
	}

	// ---------------------------------------------------------------- the picture
	function setup(P, S) {
		var n = 480 * (P.bot - P.top);
		S.D = new Float32Array(n); S.K = new Uint8Array(n);
		P.z = Z_SKY;
		// the sky over the roof: pale and bright, a soft bank of cloud
		A.sky(P, [[0, 0xa8cde6], [0.6, 0xd4e6ec], [1, 0xf2f4e8]], 50, 0x86b2d8);
		P.rect(0, 50, 480, P.bot - 50, 0xf2f4e8);
	}
	// the glass roof: frosted panes glowing with the daylight behind them, white frames in shadow, a few panes gone
	function glassMat(X, H, D, x, y) {
		var key = paneKey(X, H, D), e = paneEdge(X, H, D), c, n;
		if (e < 0.06) { return shade(0xeae6dc, H, D, false); }
		if (e < 0.1) { return shade(0xc9c4b6, H, D, false); }
		if (GONE[key]) { return -1; }
		n = noise(X * 1.3, D * 0.7, 4);
		c = mix(0xd6e2cf, 0xeef0dc, clamp((H - EAVE) / (RIDGE - EAVE), 0, 1));
		// grime and old leaves lying on top, seen from below as dark shapes along the low edge of each pane
		if (hash(Math.floor(X * 0.5 + 9), Math.floor(D / 1.6), 3) < 0.5 && e < 0.28 && n > 0.45) { c = mix(c, 0x6d7b52, 0.6); }
		if (fbm(X * 1.6, D * 1.2, 2, 8) > 0.62) { c = mix(c, 0x56673f, 0.75); }
		return mix(c, 0xb9cbc4, clamp((22 - D) / 30, 0, 0.3));
	}
	function roof(P, S) {
		function ceilMat(X, H, D) {
			var c = 0xf0e4ce, u = frac(D / 0.6), v = frac((Math.abs(X) - WX) / 0.6);
			if (u < 0.12 || v < 0.12) { c = 0xc4b8a4; }
			if (hash(Math.floor(D / 0.6), Math.floor(Math.abs(X) / 0.6), X < 0 ? 5 : 6) < 0.05) { c = 0x3c3a36; }
			return shade(c, H, D, true);
		}
		P.z = zOf(30);
		face(P, S, [-SX, CEIL, NEAR, -WX, CEIL, NEAR, -WX, CEIL, BD, -SX, CEIL, BD], ceilMat, K_NONE);
		face(P, S, [WX, CEIL, NEAR, SX, CEIL, NEAR, SX, CEIL, BD, WX, CEIL, BD], ceilMat, K_NONE);
		// the upstands round the well from the flat ceiling up to the glass
		face(P, S, [-WX, CEIL, NEAR, -WX, CEIL, BD, -WX, EAVE, BD, -WX, EAVE, NEAR], function (X, H, D) { return shade(CREAM, H, D, false); }, K_NONE);
		face(P, S, [WX, CEIL, NEAR, WX, EAVE, NEAR, WX, EAVE, BD, WX, CEIL, BD], function (X, H, D) { return shade(CREAM, H, D, false); }, K_NONE);
		face(P, S, [-WX, EAVE, NEAR, 0, RIDGE, NEAR, 0, RIDGE, BD, -WX, EAVE, BD], glassMat, K_GLASS);
		face(P, S, [0, RIDGE, NEAR, WX, EAVE, NEAR, WX, EAVE, BD, 0, RIDGE, BD], glassMat, K_GLASS);
		face(P, S, [-WX, EAVE, BD, 0, RIDGE, BD, WX, EAVE, BD], glassMat, K_GLASS);
	}
	// shop names on their fascias: dead neon tubes with their shadow, the broken ones only ghosts
	function sign(P, S, txt, cx, H, D, back, tube, gone) {
		var w = textW(txt), x = Math.round(sx(cx, D) - w / 2), y = Math.round(sy(H, D)) - 3, L = P.layer(x - 2, y - 2, w + 5, 11);
		letters(L, txt, x, y, shade(tube, H, D, H < SL), shade(mix(back, 0x182430, 0.4), H, D, H < SL), shade(mix(back, tube, 0.3), H, D, H < SL), gone);
		stamp(P, S, L, D - 0.02, K_FRONT);
		return [x, y, w];
	}
	// the shop fronts on the ground floor of the far wall: which, and where each starts
	function bayOf(X) { return X < -7.6 ? 0 : X < -3.2 ? 1 : X < 3 ? 2 : X < 7.6 ? 3 : 4; }
	function bayX(b) { return b === 0 ? -12 : b === 1 ? -7.6 : b === 2 ? -3.2 : b === 3 ? 3 : 7.6; }
	// a roller shutter's slats, and the bar along its foot
	function slats(H) { return frac(H / 0.16) < 0.3 ? 0x98a0a6 : 0xd0d4d2; }
	// dusty shop glass: the dark shop behind, clouded and streaked
	function dusty(X, H, D) { var n = fbm(X * 0.9 + H * 0.5, H * 1.6, 2, 61); return mix(0x222c38, 0xa6aaa8, 0.14 + 0.3 * clamp((n - 0.35) * 2.2, 0, 1) + (H % 4.4 < 0.6 ? 0.1 : 0)); }
	// a printed poster (s, t across and up it, 0..1), faded
	function posterCol(n, s, t) {
		var k = Math.floor(hash(n, 3, 71) * 4), bg = k === 0 ? 0x2c3c70 : k === 1 ? 0xf0d048 : k === 2 ? 0xe8707e : 0x40a8a0, fg = k === 1 ? 0x2a2a30 : 0xf4ead8;
		if (t > 0.76 && t < 0.88 && s > 0.12 && s < 0.88) { return mix(fg, bg, 0.2); }
		if ((s - 0.5) * (s - 0.5) + (t - 0.45) * (t - 0.45) * 0.7 < 0.07) { return k & 1 ? 0xd8485a : 0xf0c848; }
		return t < 0.2 && t > 0.1 && s > 0.2 && s < 0.7 ? fg : mix(bg, 0xe0dccc, 0.25);
	}
	// a shop mannequin: u metres from its middle, h above the foot of its stand; its colour (lit from the left), or -1
	function mannequin(u, h) {
		var a = Math.abs(u), L = u < 0;
		if (h < 0.05) { return a < 0.2 ? 0x5a5c64 : -1; }
		if (h < 0.5) { return a < 0.03 ? 0xb0b4b8 : -1; }
		if (h < 1.05) { return a < 0.1 + (1.05 - h) * 0.36 ? (L ? 0xe08c9c : 0xa8607a) : -1; }
		if (h < 1.45) { if (a < 0.14) { return L ? 0xe08c9c : 0xa8607a; } return a < 0.21 ? (L ? 0xece0d0 : 0xb0a498) : -1; }
		if (h < 1.52) { return a < 0.05 ? 0xe4d8c8 : -1; }
		return (u * u + (h - 1.63) * (h - 1.63)) < 0.0121 ? (L ? 0xf2e8da : 0xbcb0a4) : -1;
	}
	function walls(P, S) {
		// the far wall: shop fronts on both floors, a pastel fascia over each, a zigzag frieze under the glass
		function farMat(X, H, D) {
			var c, u, b, t, lo = H < SL;
			if (H > 8.8) {
				if (H > 9.24) { return shade(CREAM, H, D, false); }
				t = 8.88 + 0.28 * Math.abs(frac(X / 0.55) * 2 - 1);
				c = Math.abs(H - t) < 0.055 ? TEAL : H < t ? 0xf0a8a2 : 0xf8dcc0;
				if (fbm(X * 0.35, 3, 2, 41) > 0.6) { c = mix(c, 0xeadfce, 0.55); }
				return shade(c, H, D, false);
			}
			if (lo) {
				if (H > 3.5) { return shade(H < 3.57 || H > 4.33 ? TEAL : PASTEL[bayOf(X)], H, D, true); }
				b = bayOf(X); u = X - bayX(b);
				// the pilasters between the shops: salmon terrazzo with a cream band
				if (u < 0.36 || X > 11.64) { return shade(H > 2.55 && H < 2.8 ? CREAM : terrazzo(SALMON, X, H, D), H, D, true); }
				if (H < 0.08) { return shade(0x5c6468, H, D, true); }
				if (b === 0) { return shade(H < 0.16 ? 0x6a7276 : slats(H), H, D, true); }
				// GIFTS: the shutter stuck half up over the dark shop
				if (b === 3) { return shade(H > 1.55 ? slats(H) : H > 1.42 ? 0x6a7276 : (H > 0.9 && H < 0.96 ? 0x3a4450 : 0x141c26), H, D, true); }
				// the way into the food court: dark, its grille rolled up
				if (b === 2) { return shade(H > 3.05 ? slats(H) : frac(u / 1.55) < 0.03 ? 0x8a9494 : 0x121a22, H, D, true); }
				// shop windows: teal frames, dusty glass, a kick plate
				if (H < 0.32 || H > 3.38 || u < 0.46 || u > 4.28 || Math.abs(u - 2.37) < 0.05) { return shade(H < 0.32 ? 0x3a8a84 : TEAL, H, D, true); }
				return shade(dusty(X, H, D), H, D, true);
			}
			// the upper floor: the arcade, the cinema, the bookshop
			b = X < -4 ? 0 : X < 4 ? 1 : 2; u = X - (b === 0 ? -12 : b === 1 ? -4 : 4);
			if (H > 8.0) { return shade(H < 8.06 || H > 8.74 ? TEAL : PASTEL[b === 0 ? 3 : b === 1 ? 1 : 0], H, D, false); }
			if (u < 0.32 || X > 11.68) { return shade(H > 6.9 && H < 7.15 ? CREAM : terrazzo(SALMON, X, H, D), H, D, false); }
			if (H < 5.25) { return shade(0x3a8a84, H, D, false); }
			if (b === 1) {
				// the cinema: poster cases either side of dark doors
				if (u > 0.8 && u < 2.0 && H > 5.6 && H < 7.4) { return shade(H > 7.25 || u < 0.9 || u > 1.9 ? CHROME : (u > 1.4 ? 0x8a5a86 : 0x5a74a0), H, D, false); }
				if (u > 6.0 && u < 7.2 && H > 5.6 && H < 7.4) { return shade(H > 7.25 || u < 6.1 || u > 7.1 ? CHROME : (H > 6.6 ? 0xc0704c : 0x3e7a7a), H, D, false); }
				return shade(u > 2.6 && u < 5.4 && H < 7.4 ? (frac((u - 2.6) / 0.7) < 0.05 ? 0x8f9a98 : 0x1a2430) : 0xf2dcc8, H, D, false);
			}
			if (frac((u - 0.32) / 1.92) < 0.03 || H > 7.85) { return shade(TEAL, H, D, false); }
			return shade(dusty(X, H, D), H, D, false);
		}
		P.z = zOf(BD);
		face(P, S, [-SX, 0, BD, SX, 0, BD, SX, CEIL, BD, -SX, CEIL, BD], farMat, K_FRONT);
		face(P, S, [-WX, CEIL, BD, WX, CEIL, BD, WX, EAVE, BD, -WX, EAVE, BD], function (X, H, D) { return shade(CREAM, H, D, false); }, K_FRONT);
		// the side walls: shops along both, shutters and windows by turns
		function sideMat(X, H, D) {
			var lo = H < SL, u = frac(D / 3), b = Math.floor(D / 3), t;
			if (H > 8.8 && !lo) {
				if (H > 9.24) { return shade(CREAM, H, D, false); }
				t = 8.88 + 0.28 * Math.abs(frac(D / 0.55) * 2 - 1);
				return shade(Math.abs(H - t) < 0.055 ? TEAL : H < t ? 0xf0a8a2 : 0xf8dcc0, H, D, false);
			}
			if (H > 8.0 && !lo) { return shade(H < 8.06 || H > 8.74 ? TEAL : PASTEL[(b + (X < 0 ? 1 : 3)) % 5], H, D, false); }
			if (lo && H > 3.5) { return shade(H < 3.57 || H > 4.33 ? TEAL : PASTEL[(b + (X < 0 ? 2 : 4)) % 5], H, D, true); }
			if (u < 0.12) { return shade((H > 2.55 && H < 2.8) || (H > 6.9 && H < 7.15) ? CREAM : terrazzo(SALMON, X, H, D), H, D, lo); }
			if (lo) {
				if (H < 0.08) { return shade(0x5c6468, H, D, true); }
				if ((b + (X < 0 ? 0 : 1)) & 1) {
					// a shutter: a padlock at its foot, a poster pasted on it and peeling
					if (u > 0.53 && u < 0.58 && H > 0.1 && H < 0.3) { return shade(H > 0.25 ? 0x8a9094 : u < 0.555 ? 0xd8b050 : 0x8a6a30, H, D, true); }
					if (u > 0.22 && u < 0.4 && H > 1.1 && H < 1.95) {
						t = (u - 0.22) / 0.18 + (H - 1.1) / 0.85;
						if (t > 1.86) { return shade(slats(H), H, D, true); }
						if (t > 1.7) { return shade(0xeee6d6, H, D, true); }
						return shade(posterCol(b + (X < 0 ? 0 : 7), (u - 0.22) / 0.18, (H - 1.1) / 0.85), H, D, true);
					}
					return shade(H < 0.16 ? 0x6a7276 : slats(H), H, D, true);
				}
				// a window: teal frame, dusty glass, a mannequin in the dark behind it
				if (H < 0.32 || H > 3.38 || u < 0.16 || u > 0.96) { return shade(H < 0.32 ? 0x3a8a84 : TEAL, H, D, true); }
				t = mannequin((u - 0.56) * 3, H - 0.32);
				return shade(t >= 0 ? mix(t, 0xa6aaa8, 0.3) : dusty(D, H, X), H, D, true);
			}
			return shade(H < 5.25 ? 0x3a8a84 : frac(D / 1.5) < 0.05 || H > 7.85 ? TEAL : dusty(D, H, X), H, D, false);
		}
		P.z = zOf(17);
		face(P, S, [-SX, 0, NEAR, -SX, 0, BD, -SX, CEIL, BD, -SX, CEIL, NEAR], sideMat, K_SIDE);
		face(P, S, [SX, 0, NEAR, SX, CEIL, NEAR, SX, CEIL, BD, SX, 0, BD], sideMat, K_SUNSIDE);
		// the names over the shops, their neon dead
		P.z = zOf(BD);
		S.neon = [];
		sign(P, S, "ARCADE", -8, 8.4, BD, PASTEL[3], 0x6a2a8a, [3]);
		S.neon.push(sign(P, S, "CINEMA", 0, 8.4, BD, PASTEL[1], 0xa83a6e, []));
		sign(P, S, "BOOKS", 8, 8.4, BD, PASTEL[0], 0x1e6a64, [2]);
		sign(P, S, "MUSIC", -10.98, 3.95, BD, PASTEL[0], 0x8a2a5a, [3]);
		sign(P, S, "STYLE", -5.4, 3.95, BD, PASTEL[1], 0x1e6a6a, []);
		sign(P, S, "SHOES", 10.98, 3.95, BD, PASTEL[4], 0xa8402a, []);
	}
	// things at the far wall's shop fronts; they stand square to us, so they are drawn flat at their distance
	function shopFronts(P, S) {
		var D = BD - 0.03, s = F / BD, L, x, y, x0, y0, k, c, u, h, n;
		P.z = zOf(BD);
		// posters on the MUSIC shop's shutter, one peeling; padlocks on it and on the GIFTS shutter's bar
		for (n = 0; n < 2; n++) {
			x0 = Math.round(sx(n ? -9.0 : -11.3, D)); y0 = Math.round(sy(n ? 2.25 : 2.1, D));
			L = P.layer(x0, y0, 9, 12);
			for (y = 0; y < (n ? 10 : 11); y++) {
				for (x = 0; x < (n ? 7 : 8); x++) {
					u = (x + 0.5) / (n ? 7 : 8); h = 1 - (y + 0.5) / (n ? 10 : 11);
					c = posterCol(n + 3, u, h);
					if (n === 0 && u + h > 1.6) { c = u + h > 1.78 ? -1 : 0xeee6d6; }
					if (c >= 0) { L.px(x0 + x, y0 + y, shade(c, 1.6, D, true)); }
				}
			}
			stamp(P, S, L, D, K_FRONT);
		}
		padlock(P, S, -9.8, 0.3, D); padlock(P, S, 5.3, 1.52, D);
		// the STYLE window: a mannequin behind the dust, a faded SALE banner across the glass
		x0 = Math.round(sx(-5.0, D)); y0 = Math.round(sy(0.32, D));
		L = P.layer(x0 - 4, y0 - 24, 9, 25);
		for (y = y0 - 24; y <= y0; y++) {
			for (x = x0 - 4; x <= x0 + 4; x++) {
				c = mannequin((x + 0.5 - sx(-5.0, D)) / s, (sy(0.32, D) - y - 0.5) / s);
				if (c >= 0) { L.px(x, y, shade(mix(c, 0xa6aaa8, 0.3), 1, D, true)); }
			}
		}
		stamp(P, S, L, D, K_FRONT);
		x0 = Math.round(sx(-6.95, D)); x = Math.round(sx(-3.95, D)); y0 = Math.round(sy(3.22, D));
		L = P.layer(x0, y0, x - x0 + 1, 9);
		for (k = x0; k <= x; k++) { n = k > x - 5 ? 1 : 0; L.rect(k, y0 + n, 1, 6, shade(k === x0 || k === x ? 0xc04a56 : 0xd8707a, 3, D, true)); }
		letters(L, "SALE", Math.round((x0 + x) / 2 - 9), y0, shade(0xf4e4d0, 3, D, true), -1, 0, null);
		stamp(P, S, L, D - 0.01, K_FRONT);
		// a gumball machine by the pilaster, a bin, a bench in front of the MUSIC shop
		D = 18.2; s = F / D;
		x0 = Math.round(sx(-7.45, D)); y0 = Math.round(sy(0, D));
		L = P.layer(x0 - 4, y0 - 18, 9, 19);
		L.rect(x0 - 2, y0, 5, 1, shade(0x8a2a2a, 0, D, true));
		L.rect(x0, y0 - 7, 1, 7, shade(0xc8383a, 0.3, D, true));
		L.rect(x0 - 2, y0 - 10, 5, 3, shade(0xd8403e, 0.6, D, true)); L.px(x0, y0 - 9, shade(0xd8d8d0, 0.6, D, true));
		for (y = -4; y <= 3; y++) {
			for (x = -4; x <= 4; x++) {
				if (x * x + y * y > 15) { continue; }
				h = hash(x, y, 81);
				c = y > -2 ? (h < 0.3 ? 0xe84a4a : h < 0.5 ? 0xf0d040 : h < 0.7 ? 0x40b0a0 : h < 0.85 ? 0xf09ab8 : 0xf4f0e0) : 0xb8d4d8;
				if (x === -2 && y === -2) { c = 0xffffff; }
				L.px(x0 + x, y0 - 14 + y, shade(mix(c, 0xb8c8cc, 0.25), 1, D, true));
			}
		}
		L.rect(x0 - 1, y0 - 18, 3, 1, shade(0xd8403e, 1.2, D, true));
		stamp(P, S, L, D, K_FRONT);
		x0 = Math.round(sx(-8.5, D));
		L = P.layer(x0 - 4, y0 - 12, 9, 13);
		for (y = 0; y < 11; y++) { for (x = -3; x <= 3; x++) { L.px(x0 + x, y0 - y, shade(y === 10 ? 0x3a4248 : y === 8 || y === 2 ? CHROME : x < -1 ? 0x58b8ac : x > 1 ? 0x237670 : TEAL, 0.5, D, true)); } }
		L.px(x0 - 1, y0 - 11, shade(0xe8e0d0, 0.9, D, true)); L.px(x0 + 1, y0 - 11, shade(0xc8a878, 0.9, D, true)); L.px(x0 + 4, y0, shade(0xe8e0d0, 0, D, true));
		stamp(P, S, L, D, K_FRONT);
		x0 = Math.round(sx(-11.3, D)); x = Math.round(sx(-9.7, D));
		L = P.layer(x0, y0 - 10, x - x0 + 1, 11);
		for (k = x0; k <= x; k++) {
			L.px(k, y0 - 9, shade(0x8a6040, 0.9, D, true)); L.px(k, y0 - 8, shade(0xb08a62, 0.85, D, true));
			L.px(k, y0 - 6, shade(0xc8a070, 0.45, D, true)); L.px(k, y0 - 5, shade(0x7a5a40, 0.4, D, true));
		}
		for (k = 0; k < 2; k++) { L.rect(k ? x - 1 : x0 + 1, y0 - 4, 1, 5, shade(CHROME, 0.2, D, true)); L.px(k ? x - 1 : x0 + 1, y0 - 7, shade(CHROME, 0.6, D, true)); }
		stamp(P, S, L, D, K_FRONT);
		// a photo booth in front of SHOES
		D = 18.3; s = F / D;
		x0 = Math.round(sx(9.3, D)); x = Math.round(sx(11.0, D)); y0 = Math.round(sy(0, D)); y = Math.round(sy(2.1, D));
		L = P.layer(x0, y, x - x0 + 1, y0 - y + 1);
		L.rect(x0, y, x - x0 + 1, y0 - y + 1, shade(0xf0e09c, 1, D, true));
		L.rect(x0, y, x - x0 + 1, 7, shade(TEAL, 2, D, true));
		L.text("PHOTO", x0 + Math.round((x - x0 + 1 - 19) / 2), y + 1, shade(0xf4ecd8, 2, D, true));
		n = Math.round((x0 + x) / 2) + 1;
		for (k = n; k < x - 1; k++) { L.rect(k, y + 8, 1, y0 - y - 10, shade(k & 1 ? 0xb83a48 : 0x8a2a3a, 1, D, true)); }
		L.rect(n, y + 8, x - n - 1, 1, shade(0x5a5c64, 1.9, D, true));
		for (k = 0; k < 3; k++) { L.rect(x0 + 2, y + 9 + k * 5, 4, 4, shade(k === 1 ? 0x9a9488 : 0x6a6a70, 1.4, D, true)); }
		L.rect(x0, y0, x - x0 + 1, 1, shade(0x5a5c64, 0, D, true));
		stamp(P, S, L, D, K_FRONT);
		// the arcade's machines and the bookshop's shelves, seen through dusty glass upstairs
		D = BD + 0.6; s = F / D;
		for (k = 0; k < 4; k++) {
			u = k === 0 ? -11.1 : k === 1 ? -10.2 : k === 2 ? -7.35 : -6.45;
			x0 = Math.round(sx(u - 0.32, D)); x = Math.round(sx(u + 0.32, D)); y0 = Math.round(sy(5.25, D)); y = Math.round(sy(7.0, D));
			L = P.layer(x0, y, x - x0 + 1, y0 - y + 1);
			for (h = y; h <= y0; h++) {
				for (n = x0; n <= x; n++) {
					c = h < y + 3 ? (k & 1 ? 0xe86a9a : 0x4ac0d0) : h < y + 9 && n > x0 && n < x ? 0x3a5868 : h > y0 - 9 && h < y0 - 7 ? 0x6a6a7a : 0x161c28;
					L.px(n, h, shade(mix(c, 0xa6aaa8, 0.34), 6, D, false));
				}
			}
			stamp(P, S, L, D, K_FRONT);
		}
		x0 = Math.round(sx(4.7, D)); x = Math.round(sx(11.4, D)); y0 = Math.round(sy(5.5, D)); y = Math.round(sy(7.6, D));
		L = P.layer(x0, y, x - x0 + 1, y0 - y + 1);
		for (h = y0; h >= y; h -= 5) {
			L.rect(x0, h, x - x0 + 1, 1, shade(mix(0x9a7a5a, 0xa6aaa8, 0.3), 6, D, false));
			for (n = x0; n <= x; n++) {
				if (hash(n, h, 83) < 0.45 && Math.floor(hash(Math.floor(n / 6), h, 84) * 3) !== 0) {
					c = Math.floor(hash(n, h, 85) * 5);
					c = c === 0 ? 0xc04a4a : c === 1 ? 0x3a6aa0 : c === 2 ? 0xd8b050 : c === 3 ? 0x4a8a5a : 0xd8d0c0;
					L.rect(n, h - 3 + (hash(n, h, 86) < 0.3 ? 1 : 0), 1, 3 - (hash(n, h, 86) < 0.3 ? 1 : 0), shade(mix(c, 0xa6aaa8, 0.35), 6, D, false));
				}
			}
		}
		stamp(P, S, L, D, K_FRONT);
	}
	// a padlock hanging from a shutter's bar at (X, H)
	function padlock(P, S, X, H, D) {
		var x = Math.round(sx(X, D)), y = Math.round(sy(H, D)), L = P.layer(x - 1, y, 3, 5);
		L.px(x, y, shade(0x8a9094, H, D, true)); L.px(x - 1, y + 1, shade(0x8a9094, H, D, true)); L.px(x + 1, y + 1, shade(0x8a9094, H, D, true));
		L.rect(x - 1, y + 2, 3, 2, shade(0xd8b050, H, D, true)); L.px(x + 1, y + 3, shade(0x8a6a30, H, D, true)); L.px(x, y + 3, shade(0x3a3020, H, D, true));
		stamp(P, S, L, D - 0.02, K_FRONT);
	}
	// the walkways: their undersides (we stand below them), the slab edges with their striped band, glass rails above
	function walkways(P, S) {
		var k, X, D;
		function soffit(X, H, D) {
			var c = 0xd8ccb8, u = frac(D / 1.2), v = frac(X / 1.2);
			// round downlights, long dead
			if ((u - 0.5) * (u - 0.5) + (v - 0.5) * (v - 0.5) < 0.012) { c = 0x5a5850; }
			return shade(c, H, D, true);
		}
		// the balcony's edge: a cream cap and foot round a frieze of teal zigzag on pink and peach, faded in patches
		function edgeMat(X, H, D) {
			var t = (H - SL) / (FL - SL), s2 = Math.abs(X) > WX - 0.01 ? D : X, z, c;
			if (t > 0.84) { return shade(t > 0.92 ? 0xfaf0dc : CREAM, H, D, false); }
			if (t < 0.14) { return shade(0xe0d2bc, H, D, true); }
			z = 0.24 + 0.5 * Math.abs(frac(s2 / 0.7) * 2 - 1);
			c = Math.abs(t - z) < 0.09 ? TEAL : t < z ? 0xf0a8a2 : 0xf8d4b4;
			if (fbm(s2 * 0.3, 7, 2, 43) > 0.62) { c = mix(c, 0xeadfce, 0.6); }
			return shade(c, H, D, false);
		}
		P.z = zOf(17);
		face(P, S, [-SX, SL, NEAR, -WX, SL, NEAR, -WX, SL, BD, -SX, SL, BD], soffit, K_NONE);
		face(P, S, [WX, SL, NEAR, SX, SL, NEAR, SX, SL, BD, WX, SL, BD], soffit, K_NONE);
		face(P, S, [-WX, SL, WD, WX, SL, WD, WX, SL, BD, -WX, SL, BD], soffit, K_NONE);
		face(P, S, [-WX, SL, WD, WX, SL, WD, WX, FL, WD, -WX, FL, WD], edgeMat, K_FRONT);
		face(P, S, [-WX, SL, NEAR, -WX, SL, WD, -WX, FL, WD, -WX, FL, NEAR], edgeMat, K_SIDE);
		face(P, S, [WX, SL, NEAR, WX, FL, NEAR, WX, FL, WD, WX, SL, WD], edgeMat, K_SUNSIDE);
		// glass rails: a chrome rail on posts, tinted glass between (the shops show through it)
		glassFace(P, S, [-WX, FL, WD, WX, FL, WD, WX, FL + 1.05, WD, -WX, FL + 1.05, WD], 0xa8d4d0, 0.28);
		glassFace(P, S, [-WX, FL, NEAR + 2, -WX, FL, WD, -WX, FL + 1.05, WD, -WX, FL + 1.05, NEAR + 2], 0xa8d4d0, 0.28);
		glassFace(P, S, [WX, FL, NEAR + 2, WX, FL + 1.05, NEAR + 2, WX, FL + 1.05, WD, WX, FL, WD], 0xa8d4d0, 0.28);
		function chrome(X, H, D) { return shade(H > FL + 1.07 ? 0x4cc0b4 : TEAL, H, D, false); }
		function post(X, H, D) { return shade(CHROME, H, D, false); }
		face(P, S, [-WX, FL + 1.0, WD, WX, FL + 1.0, WD, WX, FL + 1.1, WD, -WX, FL + 1.1, WD], chrome, K_METAL);
		face(P, S, [-WX, FL + 1.0, NEAR + 2, -WX, FL + 1.0, WD, -WX, FL + 1.1, WD, -WX, FL + 1.1, NEAR + 2], chrome, K_METAL);
		face(P, S, [WX, FL + 1.0, NEAR + 2, WX, FL + 1.1, NEAR + 2, WX, FL + 1.1, WD, WX, FL + 1.0, WD], chrome, K_METAL);
		for (X = -WX; X <= WX + 0.01; X += 1.6) { face(P, S, [X - 0.04, FL, WD - 0.02, X + 0.04, FL, WD - 0.02, X + 0.04, FL + 1.0, WD - 0.02, X - 0.04, FL + 1.0, WD - 0.02], post, K_METAL); }
		for (D = WD; D > 4; D -= 1.6) {
			face(P, S, [-WX + 0.02, FL, D - 0.05, -WX + 0.02, FL, D + 0.05, -WX + 0.02, FL + 1.0, D + 0.05, -WX + 0.02, FL + 1.0, D - 0.05], post, K_METAL);
			face(P, S, [WX - 0.02, FL, D - 0.05, WX - 0.02, FL + 1.0, D - 0.05, WX - 0.02, FL + 1.0, D + 0.05, WX - 0.02, FL, D + 0.05], post, K_METAL);
		}
	}
	// square columns clad in pink tile with chrome corners, under the walkways and above them
	function columns(P, S) {
		var list = [[-WX, WD], [WX, WD], [-WX, 10.4], [WX, 10.4], [-WX, 4.8], [WX, 4.8]], k, X, D, w = 0.32;
		function tile(X, H, D, x, y, n) {
			var u = n === "f" ? X : D, c = terrazzo(SALMON, u, H, 3), hb = H % 4.7;
			if (hb < 0.22 || (hb > 2.5 && hb < 2.72)) { c = hb > 0.18 && hb < 0.22 ? 0xc8b8a0 : CREAM; }
			if (n === "f" && (frac((X + w) / (2 * w)) < 0.08 || frac((X + w) / (2 * w)) > 0.92)) { c = CHROME; }
			return shade(c, H, D, false);
		}
		for (k = 0; k < list.length; k++) {
			X = list[k][0]; D = list[k][1];
			if (X < 0) { face(P, S, [X + w, 0, D - w, X + w, 0, D + w, X + w, CEIL, D + w, X + w, CEIL, D - w], function (a, b, c, d, e) { return tile(a, b, c, d, e, "s"); }, K_SIDE); }
			else { face(P, S, [X - w, 0, D - w, X - w, CEIL, D - w, X - w, CEIL, D + w, X - w, 0, D + w], function (a, b, c, d, e) { return tile(a, b, c, d, e, "s"); }, K_SUNSIDE); }
			face(P, S, [X - w, 0, D - w, X + w, 0, D - w, X + w, CEIL, D - w, X - w, CEIL, D - w], function (a, b, c, d, e) { return tile(a, b, c, d, e, "f"); }, K_FRONT);
		}
	}
	// the rain pool: how far inside its edge a floor point is (positive inside, in metres, roughly)
	function pool(X, D) {
		var u = (X - 0.2) / (5.4 + Math.max(0, 7 - D) * 0.35), v = (D - 6.6) / (D < 6.6 ? 4.6 : 4.0);
		return (1 - Math.sqrt(u * u + v * v)) * 2.6 + (fbm(X * 0.45, D * 0.6, 3, 17) - 0.5) * 1.6;
	}
	function floor(P, S) {
		P.z = zOf(10);
		face(P, S, [-SX, 0, NEAR, SX, 0, NEAR, SX, 0, BD, -SX, 0, BD], function (X, H, D, x, y) {
			var c, gx = frac(X / 0.8), gd = frac(D / 0.8), w = 0.02 + D * 0.0016, h, rr, wet = pool(X, D), lift;
			// cream and pink tiles in a checker, a teal band round the fountain; far off the checker fades (it would only shimmer)
			c = ((Math.floor(X / 0.8) + Math.floor(D / 0.8)) & 1) ? mix(0xeaa49c, 0xeed2c4, clamp((D - 11) / 7, 0, 0.8)) : CREAM;
			rr = Math.sqrt((X - FOX) * (X - FOX) + (D - FOD) * (D - FOD));
			if (rr > FOR + 0.2 && rr < FOR + 0.75) { c = (Math.floor(Math.atan2(D - FOD, X - FOX) / Math.PI * 12) & 1) ? 0xeaa49c : TEAL; if (rr < FOR + 0.28 || rr > FOR + 0.67) { c = 0xd8c8b0; } }
			else if (gx < w || gd < w * 0.7) { c = 0xc8b8a4; }
			else {
				h = hash(x, y, 31);
				if (D < 13 && h < 0.025) { c = mix(c, h < 0.012 ? 0x9a5a50 : 0xfff4e8, 0.4); }
			}
			// tiles lifted and cracked by the roots near the planters
			lift = Math.max(0, 2.0 - Math.sqrt((X - PLX) * (X - PLX) + (D - PLD) * (D - PLD)) * 0.8, 1.4 - Math.sqrt((X - PAX) * (X - PAX) + (D - PAD) * (D - PAD)) * 0.7);
			if (lift > 0.3 && hash(Math.floor(X / 0.8), Math.floor(D / 0.8), 4) < lift * 0.6) { c = gx < 0.08 || gd < 0.08 ? 0x3a5a2a : mix(c, 0xfff4e0, 0.15); }
			// water: marked here, coloured later from what it mirrors
			if (wet > 0) { return 0x203a3c; }
			// damp terrazzo round the pool's edge
			if (wet > -0.35) { c = mix(c, 0x8a8a80, 0.4); }
			return shade(c, 0, D, Math.abs(X) > WX || D > WD);
		}, K_UP);
		// the pool's pixels become water (their own kind)
		var i, n = S.K.length;
		for (i = 0; i < n; i++) { if (S.K[i] === K_UP && S.D[i] > 0) { var y = Math.floor(i / 480) + P.top, x = i % 480, rx = (x + 0.5 - VX) / F, DD = S.D[i]; if (pool(rx * DD, DD) > 0) { S.K[i] = K_WATER; } } }
	}
	// a solid of revolution with 10 sides (the fountain's basin, pedestal and bowls): rings [[radius, height], ...]
	function lathe(P, S, cx, cd, rings, mat, kind) {
		var k, j, n = 10, a0, a1, r0, h0, r1, h1, pts;
		for (j = 0; j + 1 < rings.length; j++) {
			r0 = rings[j][0]; h0 = rings[j][1]; r1 = rings[j + 1][0]; h1 = rings[j + 1][1];
			for (k = 0; k < n; k++) {
				a0 = (k + 0.5) / n * 2 * Math.PI; a1 = (k + 1.5) / n * 2 * Math.PI;
				pts = [cx + Math.cos(a0) * r0, h0, cd + Math.sin(a0) * r0, cx + Math.cos(a1) * r0, h0, cd + Math.sin(a1) * r0, cx + Math.cos(a1) * r1, h1, cd + Math.sin(a1) * r1, cx + Math.cos(a0) * r1, h1, cd + Math.sin(a0) * r1];
				if (r0 < 0.001) { pts.splice(0, 3); }
				else if (r1 < 0.001) { pts.splice(6, 3); }
				face(P, S, pts, mat, Math.abs(h1 - h0) < 0.02 && kind !== K_WATER ? K_UP : kind);
			}
		}
	}
	function fountain(P, S) {
		P.z = zOf(9);
		function rim(X, H, D) {
			var ang = Math.atan2(D - FOD, X - FOX), c = (Math.floor(ang / Math.PI * 10) & 1) ? TEAL : 0xeaa49c;
			if (H > 0.36) { c = CREAM; }
			if (H < 0.08) { c = 0x3e6a5c; }
			return shade(c, H, D, false);
		}
		function stone(X, H, D) { return shade(H > 1.3 && H < 1.36 ? 0xfaf0de : CREAM, H, D, false); }
		function stain(X, H, D) { return shade(fbm(X * 4, H * 6, 2, 9) > 0.55 ? 0x8a9a7a : 0xeedcc4, H, D, false); }
		// the basin: a low tiled wall, full to its brim with rain
		lathe(P, S, FOX, FOD, [[FOR, 0], [FOR, 0.42], [FOR - 0.22, 0.42], [FOR - 0.22, 0.32]], rim, K_FRONT);
		lathe(P, S, FOX, FOD, [[FOR - 0.22, 0.32], [0, 0.32]], function () { return 0x203a3c; }, K_WATER);
		// the pedestal and its two dry bowls, stained by years of water
		lathe(P, S, FOX, FOD, [[0.24, 0.3], [0.2, 1.05], [0.7, 1.22], [0.74, 1.34], [0.62, 1.34], [0.2, 1.3]], stain, K_FRONT);
		lathe(P, S, FOX, FOD, [[0.1, 1.34], [0.08, 1.9], [0.36, 2.0], [0.38, 2.08], [0, 2.08]], stone, K_FRONT);
	}
	// ---------------------------------------------------------------- plants and things left behind
	// leaf greens from deep shade to the palest tip
	var LEAF = [0x10301e, 0x1a4e26, 0x2a7430, 0x44983a, 0x74c04a];
	// A fern drawn into L: n fronds from (bx, by), each about size px long, fanned over spread radians either side of
	// straight up, arching outward and drooping (droop) toward the tips. A frond is a stem with leaflets in pairs, longest a
	// third of the way along; leaflets on its upper side are a step lighter than those under it, and the fronds at the back
	// a step darker. lift: tones raised by this many steps.
	function fern(L, bx, by, size, n, spread, seed, droop, lift) {
		var k, j, s, th, a, x, y, len, steps, pl, q, pa, sd, t0, up;
		for (k = 0; k < n; k++) {
			th = -Math.PI / 2 + ((k + hash(k, seed, 43)) / n - 0.5) * 2 * spread;
			len = size * (0.6 + 0.45 * hash(k, seed, 41)) * (k % 3 === 0 ? 0.78 : 1);
			steps = Math.max(4, Math.round(len * 1.5)); x = bx + (hash(k, seed, 44) - 0.5) * size * 0.15; y = by;
			t0 = Math.min(2, (k % 3 === 0 ? 0 : 1) + lift);
			for (j = 1; j <= steps; j++) {
				s = j / steps;
				a = th + (Math.cos(th) >= 0 ? 1 : -1) * droop * s * s;
				x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps;
				if (j % 4 === 0 && s > 0.12 && s < 0.94) {
					pl = Math.max(1, Math.round(size * 0.17 * Math.sin(Math.PI * (0.2 + 0.8 * s))));
					for (sd = -1; sd <= 1; sd += 2) {
						pa = a + sd * (Math.PI / 2 - 0.75); up = Math.sin(pa) < -0.2;
						for (q = 1; q <= pl; q++) { L.px(x + Math.cos(pa) * q, y + Math.sin(pa) * q + 0.08 * q * q, LEAF[Math.min(4, t0 + (up ? 2 : 0))]); }
					}
				}
				L.px(x, y, LEAF[Math.min(4, t0 + 1)]);
			}
		}
	}
	// a palm's crown: long fronds from (bx, by), leaflets hanging from them; dark against the bright glass, the edges paler
	function palmCrown(L, bx, by, size, seed) {
		var k, j, s, th, a, x, y, len, steps, q, pa, pl, n = 11, flat;
		for (k = 0; k < n; k++) {
			th = -Math.PI / 2 + ((k + 0.5 * hash(k, seed, 7)) / n - 0.5) * 2 * 1.75;
			len = size * (0.7 + 0.4 * hash(k, seed, 8));
			steps = Math.round(len * 1.4); x = bx; y = by;
			for (j = 1; j <= steps; j++) {
				s = j / steps;
				// a frond pressed against the glass runs along it; the others arch over and hang
				flat = Math.abs(Math.cos(th)) < 0.45;
				a = flat ? th + (Math.cos(th) >= 0 ? 1 : -1) * 1.2 * s : th + (Math.cos(th) >= 0 ? 1 : -1) * 1.9 * s * s;
				x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps;
				if (y < by - size * 0.32) { y = by - size * 0.32; }
				if (j % 2 === 0 && s > 0.08) {
					pl = Math.round(size * 0.2 * (1 - s * 0.7));
					for (q = 1; q <= pl; q++) {
						pa = Math.PI / 2 + (Math.cos(a) >= 0 ? 0.45 : -0.45);
						L.px(x + Math.cos(pa) * q * 0.6, y + Math.sin(pa) * q, LEAF[q === pl ? 2 : q < 2 ? 0 : 1]);
						L.px(x - Math.cos(pa) * q * 0.25, y + Math.sin(pa) * q * 0.8, LEAF[q < 2 ? 1 : 0]);
					}
				}
				L.px(x, y, LEAF[s > 0.7 ? 2 : 1]);
				L.px(x, y - 1, LEAF[3]);
			}
		}
	}
	// a fern standing on the ground at (X, H, D): stamped into the picture as leaves
	function fernAt(P, S, X, H, D, size, n, spread, seed, droop, lift) {
		var px = sx(X, D), py = sy(H, D), w = size * F / D, L = P.layer(px - w * 1.5, py - w * 1.3, w * 3, w * 2.6);
		fern(L, px, py, w, n, spread, seed, droop, lift);
		stamp(P, S, L, D, K_LEAF);
	}
	function props(P, S) {
		var k, X, H, D, hw;
		// the planter gone wild: a raised round bed of pink tile, cracked, its fern spilling over (the fern itself moves)
		P.z = zOf(PLD);
		function tileRim(X, H, D) {
			var ang = Math.atan2(D - PLD, X - PLX), c = frac(ang / Math.PI * 8) < 0.06 || frac(H / 0.18) < 0.12 ? 0xc07e74 : SALMON;
			if (H > 0.3 && H < 0.38) { c = TEAL; }
			if (H > 0.5) { c = CREAM; }
			if (fbm(ang * 3, H * 5, 2, 21) > 0.62) { c = 0x5a7a48; }
			return shade(c, H, D, false);
		}
		lathe(P, S, PLX, PLD, [[PLR, 0], [PLR, 0.52], [PLR - 0.12, 0.56], [PLR - 0.16, 0.52]], tileRim, K_FRONT);
		lathe(P, S, PLX, PLD, [[PLR - 0.16, 0.5], [0, 0.5]], function (X, H, D) { return shade(fbm(X * 6, D * 6, 2, 5) > 0.5 ? 0x3a3024 : 0x4e4030, H, D, false); }, K_UP);
		fernAt(P, S, PLX + 0.75, 0.5, PLD - 0.6, 0.8, 5, 1.4, 3, 2.2, 1);
		fernAt(P, S, PLX - 0.6, 0.5, PLD - 0.5, 0.7, 4, 1.3, 4, 2.4, 1);
		// spilling over the rim and seeded on the floor round it
		fernAt(P, S, PLX + 0.3, 0.56, PLD - 0.98, 0.75, 5, 1.55, 7, 3.4, 1);
		fernAt(P, S, PLX - 0.75, 0.56, PLD - 0.7, 0.6, 4, 1.5, 8, 3.2, 0);
		fernAt(P, S, PLX + 1.25, 0, PLD - 0.9, 0.5, 4, 1.2, 9, 2.0, 0);
		fernAt(P, S, PLX + 1.6, 0, PLD - 0.2, 0.38, 3, 1.1, 10, 1.8, 0);
		// the palm's planter and trunk: grey, ringed, leaning a little toward the light
		P.z = zOf(PAD);
		lathe(P, S, PAX, PAD, [[0.9, 0], [0.9, 0.55], [0.7, 0.55]], tileRim, K_FRONT);
		fernAt(P, S, PAX + 0.45, 0.55, PAD - 0.75, 0.7, 5, 1.5, 12, 3.0, 1);
		fernAt(P, S, PAX - 0.55, 0.55, PAD - 0.6, 0.6, 4, 1.4, 13, 2.8, 0);
		for (H = 0.5; H < 9.8; H += 0.4) {
			X = palmX(H); hw = 0.2 - H * 0.008;
			face(P, S, [X - hw, H, PAD, palmX(H + 0.4) - hw + 0.003, H + 0.42, PAD, palmX(H + 0.4) + hw - 0.003, H + 0.42, PAD, X + hw, H, PAD], function (X2, H2, D2) {
				var u = (X2 - palmX(H2)) / (0.2 - H2 * 0.008), c = 0x9c9078;
				if (frac(H2 / 0.2) < 0.3) { c = 0x7c705c; }
				if (u > 0.45) { c = PX.scale(c, 0.72); } else if (u < -0.6) { c = mix(c, 0xd8ccb0, 0.35); }
				return shade(c, H2, D2, false);
			}, K_SUNSIDE);
		}
		// a bench facing the pool: wooden slats on chrome legs
		P.z = zOf(6.6);
		function slat(X, H, D) { return shade(frac(D / 0.12) < 0.25 || frac(H / 0.12) < 0.25 ? 0x7a5a40 : 0xb08a62, H, D, false); }
		function leg(X, H, D) { return shade(0xc8d0d0, H, D, false); }
		face(P, S, [-7.4, 0.45, 6.2, -5.4, 0.45, 6.2, -5.4, 0.45, 6.7, -7.4, 0.45, 6.7], slat, K_UP);
		face(P, S, [-7.4, 0.38, 6.2, -5.4, 0.38, 6.2, -5.4, 0.45, 6.2, -7.4, 0.45, 6.2], slat, K_FRONT);
		face(P, S, [-7.4, 0.5, 6.72, -5.4, 0.5, 6.72, -5.4, 0.95, 6.8, -7.4, 0.95, 6.8], slat, K_FRONT);
		for (k = 0; k < 2; k++) {
			X = k ? -5.6 : -7.2;
			face(P, S, [X - 0.03, 0, 6.25, X + 0.03, 0, 6.25, X + 0.03, 0.38, 6.25, X - 0.03, 0.38, 6.25], leg, K_METAL);
			face(P, S, [X - 0.03, 0, 6.65, X + 0.03, 0, 6.65, X + 0.03, 0.95, 6.75, X - 0.03, 0.95, 6.75], leg, K_METAL);
		}
		// the mall directory: a cabinet with a floor plan in pastel blocks, a red dot where you are, the shops listed
		P.z = zOf(6.0);
		face(P, S, [4.1, 0, 6.05, 5.5, 0, 6.05, 5.5, 1.9, 6.05, 4.1, 1.9, 6.05], function (X, H, D) { return shade(0xb8c0c4, H, D, false); }, K_FRONT);
		face(P, S, [5.5, 0, 6.05, 5.5, 0, 6.35, 5.5, 1.9, 6.35, 5.5, 1.9, 6.05], function (X, H, D) { return shade(H > 1.86 ? CHROME : 0x8a9498, H, D, false); }, K_SIDE);
		directory(P, S);
		// a wet-floor sign standing in the water
		P.z = zOf(6.2);
		function yellow(X, H, D) { var c = 0xe8c03c; if (H > 0.2 && H < 0.46 && frac(X / 0.07) < 0.5 && Math.abs(H - 0.33) < 0.06) { c = 0x2a2a28; } if (Math.abs(H - 0.5) < 0.05 && Math.abs(X - 2.0) < 0.05) { c = 0x2a2a28; } return shade(c, H, D, false); }
		face(P, S, [1.83, 0, 6.1, 2.17, 0, 6.1, 2.1, 0.62, 6.24, 1.9, 0.62, 6.24], yellow, K_FRONT);
		face(P, S, [2.17, 0, 6.1, 2.17, 0, 6.38, 2.1, 0.62, 6.24], function (X, H, D) { return shade(0xb89430, H, D, false); }, K_SIDE);
	}
	// the directory's face, drawn square to us at its distance
	function directory(P, S) {
		var D = 6.05, x0 = Math.round(sx(4.1, D)), x1 = Math.round(sx(5.5, D)), y0 = Math.round(sy(1.9, D)), y1 = Math.round(sy(0, D));
		var w = x1 - x0, h = y1 - y0, L = P.layer(x0, y0, w, h), k, x, y, b, c, mx = x0 + 4, my = y0 + 13;
		var BL = [1, 1, 12, 8, 0, 14, 1, 10, 8, 1, 25, 1, 9, 8, 3, 35, 1, 12, 8, 2, 1, 22, 10, 7, 4, 12, 22, 14, 7, 1, 27, 22, 9, 7, 0, 37, 22, 10, 7, 3, 1, 10, 6, 11, 2, 41, 10, 6, 11, 0];
		var NAMES = ["ARCADE", "CINEMA", "BOOKS", "MUSIC", "HERE"];
		function sh(c) { return shade(c, 1.1, D, false); }
		L.rect(x0, y0, w, h, sh(0x8a9498));
		L.rect(x0 + 1, y0 + 1, w - 2, h - 5, sh(0x26343e));
		L.rect(x0, y0, w, 1, sh(0xf4f8f8)); L.rect(x0, y0, 1, h - 3, sh(CHROME)); L.rect(x1 - 1, y0, 1, h - 3, sh(0x9aa4a8));
		// the header
		L.rect(x0 + 2, y0 + 2, w - 4, 9, sh(TEAL));
		L.text("DIRECTORY", x0 + Math.round((w - 35) / 2), y0 + 4, sh(0xf6ecd8));
		// the plan: shops round the court, the fountain, the escalator
		L.rect(mx - 1, my - 1, 50, 32, sh(0xf2e8d6));
		for (k = 0; k < BL.length; k += 5) {
			for (y = 0; y < BL[k + 3]; y++) {
				for (x = 0; x < BL[k + 2]; x++) {
					c = PASTEL[BL[k + 4]];
					if (x === 0 || y === 0 || x === BL[k + 2] - 1 || y === BL[k + 3] - 1) { c = mix(c, 0x3a4048, 0.35); }
					L.px(mx + BL[k] + x, my + BL[k + 1] + y, sh(c));
				}
			}
		}
		for (y = -4; y <= 4; y++) { for (x = -4; x <= 4; x++) { b = x * x + y * y; if (b <= 17 && b >= 8) { L.px(mx + 24 + x, my + 15 + y, sh(TEAL)); } } }
		for (k = 0; k < 7; k++) { L.px(mx + 15 + k, my + 19 - k, sh(0x6a7076)); }
		L.rect(mx + 31, my + 17, 2, 2, 0xd8504a); L.px(mx + 33, my + 16, sh(0xffffff));
		// the list of shops, a coloured key by each
		for (k = 0; k < NAMES.length; k++) {
			y = y0 + 44 + k * 6;
			L.rect(x0 + 4, y + 1, 3, 3, k === 4 ? 0xd8504a : sh(PASTEL[k === 0 ? 3 : k === 1 ? 1 : k === 2 ? 0 : 4]));
			L.text(NAMES[k], x0 + 9, y, sh(0xd8d4c8));
			if (k < 4) { L.text(String(11 + k * 7), x1 - 11, y, sh(0x9aa0a4)); }
		}
		// a cracked corner: the glass starred from a blow, one shard gone
		for (k = 0; k < 5; k++) {
			b = [-1.0, -0.4, 0.3, 1.0, 1.6][k];
			for (c = 1; c < 14 + k * 3; c++) {
				x = Math.round(x1 - 6 + Math.cos(Math.PI * 0.5 + b) * c + Math.sin(c * 1.7 + k) * 0.6); y = Math.round(y0 + 14 + Math.sin(Math.PI * 0.5 + b) * c * 0.9);
				if (x <= x0 + 1 || x >= x1 - 1 || y >= y1 - 5) { break; }
				L.px(x, y, sh(c & 3 ? 0xe8f0f0 : 0x9aa8ac));
			}
		}
		for (y = 0; y < 5; y++) { for (x = 0; x < 5 - y; x++) { L.px(x1 - 6 + x, y0 + 13 + y, sh(0x10161c)); } }
		L.rect(x0 + 1, y1 - 4, w - 2, 4, sh(0x4a5458));
		stamp(P, S, L, D - 0.01, K_FRONT);
	}
	// is the floor point (X, D) under the escalator's footprint (with a margin)?
	function onEsc(X, D, m) { var a = ea(X, D), b = eb(X, D); return a > -FLAT - 0.95 - m && a < ERUN + FLAT + 0.95 + m && Math.abs(b) < EHW + m; }
	function escalator(P, S) {
		var k, a0, a1, h, a, pts, side;
		var ALU = [0xc2c8cc, 0x9aa2a8, 0x7c858c], YEL = 0xe8c64e;
		function tread(X, H, D) {
			var a = ea(X, D), b = eb(X, D), u = frac(a / STEPD), c;
			// aluminium with grooves running up the steps; yellow along the nose and both sides
			c = frac(b / 0.2 + 0.5) < 0.28 ? ALU[1] : ALU[0];
			if (u < 0.13 || Math.abs(b) > ESW - 0.06) { c = YEL; }
			if (u > 0.93) { c = ALU[2]; }
			// moss along the noses and in the grooves, thickest on the middle steps
			if (fbm(a * 1.7, b * 2.2, 2, 12) + (u < 0.24 ? 0.14 : 0) + (Math.abs(b) > ESW - 0.16 ? 0.1 : 0) > 0.6 - (a > 1.5 && a < 7 ? 0.08 : 0)) { c = fbm(a * 3, b * 3, 2, 3) > 0.5 ? 0x5a9a3a : 0x3a7430; }
			return shade(c, H, D, false);
		}
		function flatTread(X, H, D) {
			var a = ea(X, D), b = eb(X, D), u = frac((a + FLAT) / 0.4), c = frac(b / 0.2 + 0.5) < 0.28 ? ALU[1] : ALU[0];
			if (u < 0.1 || Math.abs(b) > ESW - 0.06) { c = YEL; }
			if (u > 0.94) { c = 0x40464a; }
			return shade(c, H, D, false);
		}
		function riser(X, H, D) {
			var b = eb(X, D), t = frac(H / STEPH);
			// moss creeping up from the tread below
			if (t < 0.3 && fbm(b * 3, H * 1.3, 2, 19) > 0.47 + t) { return shade(t < 0.12 ? 0x3a7430 : 0x2a5a2a, H, D, false); }
			return shade(frac(b / 0.2) < 0.35 ? 0x6a7276 : 0x80888c, H, D, false);
		}
		function chrome(X, H, D) { var a = ea(X, D); return shade(frac(a / 2.2 + 0.3) < 0.12 ? 0xf4f6f4 : 0xc6cecf, H, D, false); }
		function chromeDark(X, H, D) { return shade(0x9aa4a6, H, D, false); }
		function rubber(X, H, D) { return shade(0x2a2c34, H, D, false); }
		function rubberTop(X, H, D) { return shade(0x4a4e5a, H, D, false); }
		function clad(X, H, D) {
			var a = ea(X, D), t = H - nose(a);
			if (t > 0.2) { return shade(CHROME, H, D, false); }
			if (t > -0.12 && t < 0.0) { return shade(TEAL, H, D, false); }
			return shade(frac(a / 1.6) < 0.03 ? 0xb87a70 : t < -0.95 ? 0xc0847a : SALMON, H, D, false);
		}
		P.z = zOf(12);
		// skirts and inner decks on both sides
		for (side = -1; side <= 1; side += 2) {
			strip(P, S, -FLAT - 0.6, ERUN + FLAT + 0.6, side * ESW, side * ESW, -0.3, 0.26, chromeDark, K_METAL);
			strip(P, S, -FLAT - 0.6, ERUN + FLAT + 0.6, side * ESW, side * EGL, 0.26, 0.38, chrome, K_METAL);
			strip(P, S, -FLAT - 0.6, ERUN + FLAT + 0.6, side * EGL, side * EHW, 0.38, 0.3, chrome, K_METAL);
		}
		// steps: a tread is seen only below the eye
		for (k = NSTEP; k >= 1; k--) {
			a0 = (k - 1) * STEPD; a1 = k * STEPD; h = k * STEPH;
			if (h < EYE) { face(P, S, [ex(a0, -ESW), h, ed(a0, -ESW), ex(a1, -ESW), h, ed(a1, -ESW), ex(a1, ESW), h, ed(a1, ESW), ex(a0, ESW), h, ed(a0, ESW)], tread, K_UP); }
			face(P, S, [ex(a0, -ESW), h - STEPH, ed(a0, -ESW), ex(a0, ESW), h - STEPH, ed(a0, ESW), ex(a0, ESW), h, ed(a0, ESW), ex(a0, -ESW), h, ed(a0, -ESW)], riser, K_RISER);
		}
		// the flat steps at the foot, the yellow comb and the landing plate
		face(P, S, [ex(-FLAT, -ESW), 0.02, ed(-FLAT, -ESW), ex(0, -ESW), 0.02, ed(0, -ESW), ex(0, ESW), 0.02, ed(0, ESW), ex(-FLAT, ESW), 0.02, ed(-FLAT, ESW)], flatTread, K_UP);
		face(P, S, [ex(-FLAT - 0.14, -ESW), 0.03, ed(-FLAT - 0.14, -ESW), ex(-FLAT, -ESW), 0.03, ed(-FLAT, -ESW), ex(-FLAT, ESW), 0.03, ed(-FLAT, ESW), ex(-FLAT - 0.14, ESW), 0.03, ed(-FLAT - 0.14, ESW)], function (X, H, D) {
			return shade(frac(eb(X, D) / 0.1) < 0.5 ? 0xd8b440 : 0x8a7a40, H, D, false);
		}, K_UP);
		face(P, S, [ex(-FLAT - 0.95, -EHW), 0.03, ed(-FLAT - 0.95, -EHW), ex(-FLAT - 0.14, -EHW), 0.03, ed(-FLAT - 0.14, -EHW), ex(-FLAT - 0.14, EHW), 0.03, ed(-FLAT - 0.14, EHW), ex(-FLAT - 0.95, EHW), 0.03, ed(-FLAT - 0.95, EHW)], function (X, H, D, x, y) {
			var a = ea(X, D), b = eb(X, D), c = (x + y) % 3 === 0 ? 0x8c9498 : 0xa8b0b4;
			if (Math.abs(b) > EHW - 0.06 || a < -FLAT - 0.9) { c = 0x5c6266; }
			// the maker's plate in the middle
			if (Math.abs(b) < 0.3 && Math.abs(a + FLAT + 0.55) < 0.1) { c = 0xd0d4d4; }
			return shade(c, H, D, false);
		}, K_UP);
		// the near side: pink cladding from the floor (or the truss's underside) up to the deck
		pts = [];
		for (a = -FLAT - 0.95; a < ERUN + FLAT + 0.96; a += 0.3) { pts.push(ex(a, -EHW), Math.max(0, nose(a) - 1.15), ed(a, -EHW)); }
		for (a = ERUN + FLAT + 0.95; a > -FLAT - 0.96; a -= 0.3) { pts.push(ex(a, -EHW), nose(a) + 0.3, ed(a, -EHW)); }
		face(P, S, pts, clad, K_SIDE);
		// the truss's underside where it is above the eye
		strip(P, S, 2.0, ERUN + FLAT + 0.95, -EHW, EHW, -1.15, -1.15, function (X, H, D) { return shade(0xc08a80, H, D, true); }, K_NONE);
		// the ends of the balustrades (newels) at the foot and the top: their fronts
		for (side = -1; side <= 1; side += 2) {
			face(P, S, [ex(-FLAT - 0.95, side * ESW), 0, ed(-FLAT - 0.95, side * ESW), ex(-FLAT - 0.95, side * EHW), 0, ed(-FLAT - 0.95, side * EHW), ex(-FLAT - 0.95, side * EHW), 0.32, ed(-FLAT - 0.95, side * EHW), ex(-FLAT - 0.95, side * ESW), 0.32, ed(-FLAT - 0.95, side * ESW)], function (X, H, D) {
				var b = eb(X, D), dd = (Math.abs(b) - 0.8) * (Math.abs(b) - 0.8) + (H - 0.17) * (H - 0.17);
				// the stopped-direction sign: a red disc with a white bar
				if (b < 0 && dd < 0.0121) { return shade(Math.abs(H - 0.17) < 0.025 && Math.abs(Math.abs(b) - 0.8) < 0.07 ? 0xf4f0e8 : 0xd8463e, H, D, false) | 0; }
				if (b < 0 && dd < 0.02) { return shade(0x34383c, H, D, false); }
				return shade(0xc89490, H, D, false);
			}, K_FRONT);
		}
		S.escNear = [ex(-FLAT - 0.95, 0), ed(-FLAT - 0.95, 0)];
	}
	// ferns rooted in the dust at the back of nearly every step, with moss; big clumps at the comb plate
	function stepFerns(P, S) {
		var k, a, b, h, D, sz;
		for (k = NSTEP; k >= 1; k--) {
			if (hash(k, 2, 91) < 0.14) { continue; }
			a = k * STEPD - 0.07; b = (hash(k, 3, 91) - 0.5) * 0.8; h = k * STEPH; D = ed(a, b);
			sz = 0.45 + 0.5 * hash(k, 4, 91) + (k > 6 && k < 15 ? 0.15 : 0);
			P.z = zOf(D);
			fernAt(P, S, ex(a, b), h, D, sz, 3 + Math.floor(hash(k, 5, 91) * 3), 1.25, 11 + k, 1.6, k < 12 ? 1 : 0);
			if (hash(k, 6, 91) < 0.45) { b = b > 0 ? b - 0.55 : b + 0.55; D = ed(a, b); fernAt(P, S, ex(a, b), h, D, sz * 0.7, 3, 1.15, 40 + k, 1.8, 0); }
		}
		P.z = zOf(ed(-FLAT - 0.1, 0));
		fernAt(P, S, ex(-FLAT - 0.15, 0.25), 0.03, ed(-FLAT - 0.15, 0.25), 1.05, 7, 1.5, 5, 2.3, 1);
		fernAt(P, S, ex(-FLAT - 0.1, -0.35), 0.03, ed(-FLAT - 0.1, -0.35), 0.7, 5, 1.4, 6, 2.2, 1);
	}
	// after the glass: ferns that have climbed over the near balustrade and hang down the cladding, ferns spilling from
	// the top landing and over the far walkway's edge
	function spill(P, S) {
		var A = [0.4, 1.9, 3.3, 4.6, 6.0, 7.1, 8.3], k, a, D;
		for (k = 0; k < A.length; k++) {
			a = A[k]; D = ed(a, -EHW) - 0.06;
			P.z = zOf(D);
			fernAt(P, S, ex(a, -EHW - 0.02), nose(a) + 0.34, D, 0.55 + 0.3 * hash(k, 1, 93), 4 + (k & 1), 1.5, 60 + k, 3.4, 0);
		}
		for (k = 0; k < 3; k++) {
			a = ERUN + 0.5 + k * 0.6; D = ed(a, k - 1) - 0.1;
			P.z = zOf(D);
			fernAt(P, S, ex(a, (k - 1) * 0.5), FL + 0.02, D, 0.7, 5, 1.5, 70 + k, 3.0, 0);
		}
		for (k = 0; k < 4; k++) {
			D = WD - 0.08; P.z = zOf(D);
			fernAt(P, S, [-5.6, -1.2, 4.4, 6.6][k], FL + 0.02, D, 0.75, 5, 1.6, 80 + k, 3.5, 0);
		}
	}
	// grass in the cracks of the floor tiles, and a sapling come up through them
	function weeds(P, S) {
		var k, X, D, x, y, n, j, L, h, c, x0, y0, sz, TX = -4.55, TD = 10.9, dry;
		P.z = zOf(TD);
		// tufts: a few blades each, darker at the root
		for (k = 0; k < 70; k++) {
			X = -11 + hash(k, 1, 95) * 22; D = 5.6 + hash(k, 2, 95) * 12;
			if (k < 18) { X = TX + (hash(k, 3, 95) - 0.5) * 3; D = TD + (hash(k, 4, 95) - 0.5) * 2.4; }
			else if (k < 30) { X = PLX + (hash(k, 3, 95) - 0.5) * 3.6; D = PLD + (hash(k, 4, 95) - 0.3) * 3; }
			dry = pool(X, D) < -0.3 && !onEsc(X, D, 0.25) && Math.abs(X) < 11.6 && D < 18.6;
			if (!dry || Math.sqrt((X - FOX) * (X - FOX) + (D - FOD) * (D - FOD)) < FOR + 0.2 || Math.sqrt((X - PLX) * (X - PLX) + (D - PLD) * (D - PLD)) < PLR + 0.05) { continue; }
			// on the tile seams
			X = Math.round(X / 0.8) * 0.8 + (hash(k, 5, 95) - 0.5) * 0.2;
			x0 = Math.round(sx(X, D)); y0 = Math.round(sy(0, D)); sz = Math.max(2, Math.round(0.16 * F / D));
			L = P.layer(x0 - sz - 2, y0 - sz - 2, sz * 2 + 5, sz + 4);
			n = 3 + Math.floor(hash(k, 6, 95) * 4);
			for (j = 0; j < n; j++) {
				h = Math.max(2, Math.round(sz * (0.5 + 0.6 * hash(k, j, 96))));
				x = x0 + Math.round((j - n / 2) * 0.8);
				for (y = 0; y < h; y++) { L.px(x + Math.round((j - n / 2) * y / h * 0.6), y0 - y, LEAF[y === 0 ? 1 : y < h - 1 ? 3 : 4]); }
			}
			stamp(P, S, L, D - 0.02, K_LEAF);
		}
		// the sapling: a thin trunk from a cracked tile, a light crown
		x0 = Math.round(sx(TX, TD)); y0 = Math.round(sy(0, TD)); sz = F / TD;
		L = P.layer(x0 - 30, y0 - 50, 60, 54);
		for (k = 0; k < 6; k++) {
			c = 0x3a3a30;
			for (j = 1; j < 9 + k; j++) { L.px(x0 + Math.round(Math.cos(k * 1.1) * j * 1.4), y0 + Math.round(Math.sin(k * 1.1) * j * 0.3), c); }
		}
		for (y = 0; y < Math.round(1.45 * sz); y++) {
			x = x0 + Math.round(Math.sin(y * 0.09) * 1.5);
			L.px(x, y0 - y, 0x5a4a38); if (y < 0.7 * sz) { L.px(x + 1, y0 - y, 0x3a3028); }
		}
		for (k = 0; k < 34; k++) {
			h = hash(k, 1, 97) * Math.PI * 2; j = Math.sqrt(hash(k, 2, 97));
			x = x0 + Math.round(Math.sin(19 * 0.09) * 1.5 + Math.cos(h) * j * 0.45 * sz); y = y0 - Math.round(1.25 * sz + Math.sin(h) * j * 0.3 * sz);
			c = Math.sin(h) < -0.2 ? 4 : Math.cos(h) < 0 ? 3 : 2;
			L.px(x, y, LEAF[c]); L.px(x + 1, y, LEAF[c - 1]); L.px(x, y + 1, LEAF[c - 2]);
		}
		stamp(P, S, L, TD - 0.02, K_LEAF);
	}
	// the balustrades: glass panels, their clamps, the black handrail running round the newels; drawn after the steps and
	// the plants that stand behind the glass
	function handrailPath(side) {
		// points [a, h, ...] along the top of the glass, round the newel loop at each end
		var out = [], a, th, R0 = 0.42, cA = -FLAT - 0.5, cB = ERUN + FLAT + 0.5;
		for (th = Math.PI; th > 0.01; th -= Math.PI / 10) { out.push(cA - Math.sin(th) * R0, 0.6 + Math.cos(th) * -R0 * -1 * (th > 0 ? 1 : 1)); }
		for (a = cA; a <= cB + 0.001; a += 0.2) { out.push(a, nose(a) + 1.02); }
		for (th = 0; th <= Math.PI + 0.01; th += Math.PI / 10) { out.push(cB + Math.sin(th) * R0, FL + 0.6 + Math.cos(th) * R0); }
		return out;
	}
	function balustrades(P, S) {
		var side, path, i, a, h, a2, h2, b, k, cA = -FLAT - 0.5, cB = ERUN + FLAT + 0.5, R0 = 0.42;
		function glassCol(X, H, D, c) {
			var a = ea(X, D), v = H - nose(a);
			// clear glass, a little green: a bright edge under the handrail, a thin streak of reflected light across each
			// pane, a darker line where two panes meet
			if (v > 0.95) { return mix(c, 0xe4f4f0, 0.4); }
			if (a > 0 && a < ERUN && frac((a - 0.3) / 1.6) < 0.035) { return mix(c, 0x4a6a70, 0.3); }
			return frac((a + v * 1.6) / 2.6) < 0.05 ? mix(c, 0xeef8f4, 0.3) : mix(c, 0x9fd2cc, 0.13);
		}
		function rubber(X, H, D) { return shade(0x2a2c34, H, D, false); }
		function rubberTop(X, H, D) { return shade(0x575c68, H, D, false); }
		function clamp2(X, H, D) { return shade(0xd6dcdc, H, D, false); }
		P.z = zOf(12);
		for (side = 1; side >= -1; side -= 2) {
			b = side * EGL;
			// the glass, with the newel ends rounded
			glassFace(P, S, [ex(cA, b), 0.38, ed(cA, b), ex(cA, b), 1.02, ed(cA, b), ex(0, b), 1.02, ed(0, b), ex(0, b), 0.38, ed(0, b)], glassCol, 0.3);
			for (a = 0; a < ERUN; a += 0.6) {
				a2 = Math.min(ERUN, a + 0.6);
				glassFace(P, S, [ex(a, b), nose(a) + 0.38, ed(a, b), ex(a, b), nose(a) + 1.02, ed(a, b), ex(a2, b), nose(a2) + 1.02, ed(a2, b), ex(a2, b), nose(a2) + 0.38, ed(a2, b)], glassCol, 0.3);
			}
			glassFace(P, S, [ex(ERUN, b), FL + 0.38, ed(ERUN, b), ex(ERUN, b), FL + 1.02, ed(ERUN, b), ex(cB, b), FL + 1.02, ed(cB, b), ex(cB, b), FL + 0.38, ed(cB, b)], glassCol, 0.3);
			for (k = 0; k < 10; k++) {
				a = cA - Math.sin(k / 10 * Math.PI) * R0; a2 = cA - Math.sin((k + 1) / 10 * Math.PI) * R0;
				h = 0.6 + Math.cos(k / 10 * Math.PI) * R0; h2 = 0.6 + Math.cos((k + 1) / 10 * Math.PI) * R0;
				if (Math.max(h, h2) > 0.4) { glassFace(P, S, [ex(cA, b), 0.6, ed(cA, b), ex(a, b), Math.max(0.38, h), ed(a, b), ex(a2, b), Math.max(0.38, h2), ed(a2, b)], glassCol, 0.3); }
			}
			// clamps holding the panes
			for (a = 0.3; a < ERUN; a += 1.6) {
				face(P, S, [ex(a - 0.03, b - side * 0.03), nose(a) + 0.38, ed(a - 0.03, b - side * 0.03), ex(a + 0.03, b - side * 0.03), nose(a) + 0.38, ed(a + 0.03, b - side * 0.03), ex(a + 0.03, b - side * 0.03), nose(a) + 0.5, ed(a + 0.03, b - side * 0.03), ex(a - 0.03, b - side * 0.03), nose(a) + 0.5, ed(a - 0.03, b - side * 0.03)], clamp2, K_METAL);
			}
			// the handrail: its top, and its side toward us
			path = handrailPath(side);
			for (i = 0; i + 3 < path.length; i += 2) {
				a = path[i]; h = path[i + 1]; a2 = path[i + 2]; h2 = path[i + 3];
				face(P, S, [ex(a, b - side * 0.06), h + 0.11, ed(a, b - side * 0.06), ex(a2, b - side * 0.06), h2 + 0.11, ed(a2, b - side * 0.06), ex(a2, b - side * 0.06), h2, ed(a2, b - side * 0.06), ex(a, b - side * 0.06), h, ed(a, b - side * 0.06)], rubber, K_METAL);
				face(P, S, [ex(a, b + side * 0.06), h + 0.11, ed(a, b + side * 0.06), ex(a2, b + side * 0.06), h2 + 0.11, ed(a2, b + side * 0.06), ex(a2, b + side * 0.06), h2, ed(a2, b + side * 0.06), ex(a, b + side * 0.06), h, ed(a, b + side * 0.06)], rubber, K_METAL);
				if (i > 18 && i < path.length - 22) { face(P, S, [ex(a, b - 0.06), h + 0.11, ed(a, b - 0.06), ex(a2, b - 0.06), h2 + 0.11, ed(a2, b - 0.06), ex(a2, b + 0.06), h2 + 0.11, ed(a2, b + 0.06), ex(a, b + 0.06), h + 0.11, ed(a, b + 0.06)], rubberTop, K_METAL); }
			}
		}
	}
	function depthPass(P, S) {
		var DD = S.D, zb = P.zb, i, n = DD.length;
		for (i = 0; i < n; i++) { if (DD[i] > 0) { zb[i] = zOf(DD[i]); } }
	}

	// ---------------------------------------------------------------- sunlight
	// Is the point (X, H, D) in the sun? Follows the light back up toward the sun: blocked by a walkway's slab or the
	// escalator's body, and let in only where a pane of the skylight is gone. Returns 0, or how far inside the pane (0..0.5).
	function sunlit(X, H, D) {
		var t, Xs, Ds, Hs, a, b, a0, b0, da, db, n, tg, tr, X2, e;
		if (H < SL - 0.01) {
			t = SL - H; Xs = X - SUNX * t; Ds = D - SUND * t;
			if (Math.abs(Xs) > WX || Ds > WD) { return 0; }
		}
		if (H < FL + 1.2 && shadedByEscalator(X, H, D)) { return 0; }
		// the far wall's gable, or the slopes
		tg = (BD - D) / -SUND;
		tr = (RIDGE - SLOPE * X - H) / (1 - SLOPE * SUNX);
		if (X - SUNX * tr < 0) { tr = (RIDGE + SLOPE * X - H) / (1 + SLOPE * SUNX); }
		if (tg < tr) {
			Hs = H + tg; Xs = X - SUNX * tg;
			if (Hs < EAVE || Math.abs(Xs) > WX || Hs > RIDGE - SLOPE * Math.abs(Xs)) { return 0; }
			e = paneEdge(Xs, Hs, BD);
			return GONE[paneKey(Xs, Hs, BD)] && e > 0.1 ? e : 0;
		}
		X2 = X - SUNX * tr;
		if (Math.abs(X2) > WX) { return 0; }
		e = paneEdge(X2, H + tr, D - SUND * tr);
		return GONE[paneKey(X2, H + tr, D - SUND * tr)] && e > 0.1 ? e : 0;
	}
	// Does the escalator's body stand between (X, H, D) and the sun? Only the stretch of the ray that crosses its width is
	// walked.
	var EDA = -SUNX * EUX - SUND * EUD, EDB = -SUNX * EWX - SUND * EWD;
	function shadedByEscalator(X, H, D) {
		var a0 = ea(X, D), b0 = eb(X, D), u0, u1, u, a, b, n, Hs;
		if (a0 < -FLAT - 1.2 || a0 > ERUN + FLAT + 1.2) { return false; }
		u0 = (-EHW - b0) / EDB; u1 = (EHW - b0) / EDB;
		if (u0 > u1) { u = u0; u0 = u1; u1 = u; }
		u0 = Math.max(u0, 0.25); u1 = Math.min(u1, FL + 0.6 - H);
		for (u = u0; u <= u1; u += 0.12) {
			a = a0 + EDA * u; b = b0 + EDB * u; Hs = H + u;
			if (a < -FLAT - 0.95 || a > ERUN + FLAT + 0.95 || Math.abs(b) > EHW) { continue; }
			n = nose(a);
			if (Hs > n - 1.15 && Hs < n + (Math.abs(b) < ESW ? -0.04 : 0.38)) { return true; }
		}
		return false;
	}
	// a pane that is gone, as its four corners in the world
	function paneCorners(g) {
		var side = PANES[g * 3], col = PANES[g * 3 + 1], row = PANES[g * 3 + 2], x0, x1, h0, h1, d0, d1, sg;
		if (side === 0) {
			x0 = -WX + col * 1.6; x1 = x0 + 1.6; h0 = row ? 11 : EAVE; h1 = row ? 12.4 : 11;
			return [x0, h0, BD, x1, h0, BD, x1, h1, BD, x0, h1, BD];
		}
		sg = side; x0 = sg * (WX - col * 2); x1 = sg * (WX - col * 2 - 2); d0 = row * 1.6; d1 = d0 + 1.6;
		h0 = RIDGE - SLOPE * Math.abs(x0); h1 = RIDGE - SLOPE * Math.abs(x1);
		return [x0, h0, d0, x1, h1, d0, x1, h1, d1, x0, h0, d1];
	}
	// Sunlit surfaces: a light level per pixel (0..4) by the kind of surface. The air in the shafts: how many metres of
	// sunlit air each pixel looks through, worked out pane by pane (a view ray meets a shaft over one stretch of its
	// length), then cut where the escalator or a slab shades it.
	function sunPass(P, S) {
		var top = P.top, rows = P.bot - top, i, x, y, D, rx, rh, k, v, lv;
		S.sun = new Uint8Array(480 * rows); S.air = new Float32Array(480 * rows);
		for (y = top; y < P.bot; y++) {
			for (x = 0; x < 480; x++) {
				i = (y - top) * 480 + x; D = S.D[i]; k = S.K[i];
				if (!(D > 0) || k === K_NONE || k === K_FRONT || k === K_SIDE || k === K_RISER || k === K_GLASS) { continue; }
				rx = (x + 0.5 - VX) / F; rh = -(y + 0.5 - HZ) / F;
				v = sunlit(rx * D, EYE + rh * D, D);
				if (!v) { continue; }
				lv = k === K_UP ? 4 : k === K_LEAF ? 4 : k === K_METAL ? 3 : k === K_WATER ? 3 : 2;
				// a one-pixel softer seam where the light meets the frame's shadow
				if (v < 0.14 && BAYER[(x & 3) | (y & 3) << 2] < 8) { lv -= 1; }
				S.sun[i] = lv;
			}
		}
	}
	// The stretch of the view ray (rx, rh) that lies in the shaft of light under one missing pane: [lo, hi] in D, from the
	// pane's bounds written as linear sums in D. Returns false when it misses.
	function shaftSpan(g, rx, rh, SPAN) {
		var side = PANES[g * 3], col = PANES[g * 3 + 1], row = PANES[g * 3 + 2], m, u0, u1, lo = 1.0, hi = 60, xa, xb;
		function keep(A, B) {
			// A + B t >= 0
			if (Math.abs(B) < 1e-9) { if (A < 0) { hi = -1; } return; }
			if (B > 0) { lo = Math.max(lo, -A / B); } else { hi = Math.min(hi, -A / B); }
		}
		if (side === 0) {
			u0 = BD / -SUND; u1 = 1 / SUND;
			xa = -WX + col * 1.6 + 0.08; xb = xa + 1.44;
			// Xp = rx t - SUNX u, Hp = EYE + rh t + u
			keep(-SUNX * u0 - xa, rx - SUNX * u1); keep(xb + SUNX * u0, -(rx - SUNX * u1));
			keep(EYE + u0 - (row ? 11.08 : EAVE + 0.08), rh + u1); keep((row ? 12.3 : 10.92) - EYE - u0, -(rh + u1));
			// the gable is a triangle: below both slopes (Hp <= RIDGE - SLOPE |Xp|)
			keep(RIDGE - 0.06 - SLOPE * (-SUNX * u0) - EYE - u0, -SLOPE * (rx - SUNX * u1) - rh - u1);
			keep(RIDGE - 0.06 + SLOPE * (-SUNX * u0) - EYE - u0, SLOPE * (rx - SUNX * u1) - rh - u1);
		} else {
			if (side === -1) { m = 1 + SLOPE * SUNX; u0 = (RIDGE - EYE) / m; u1 = (SLOPE * rx - rh) / m; xa = -WX + col * 2 + 0.1; xb = xa + 1.8; }
			else { m = 1 - SLOPE * SUNX; u0 = (RIDGE - EYE) / m; u1 = -(SLOPE * rx + rh) / m; xb = WX - col * 2 - 0.1; xa = xb - 1.8; }
			// Xp = rx t - SUNX u, Dp = t - SUND u
			keep(-SUNX * u0 - xa, rx - SUNX * u1); keep(xb + SUNX * u0, -(rx - SUNX * u1));
			keep(-SUND * u0 - (row * 1.6 + 0.1), 1 - SUND * u1); keep(row * 1.6 + 1.5 + SUND * u0, -(1 - SUND * u1));
		}
		keep(u0, u1);
		if (hi <= lo) { return false; }
		SPAN[0] = lo; SPAN[1] = hi;
		return true;
	}
	function airPanes(P, S, g0, g1) {
		var top = P.top, g, c, n, k, x, y, i, D, rx, rh, x0, x1, y0, y1, px, py, t, q, lo, hi, j, lit, X, H, span = new Float64Array(2);
		for (g = g0; g < Math.min(g1, GONE_LIST.length); g++) {
			c = paneCorners(g);
			// the screen box the shaft can cover: the pane and where its corners' light reaches the floor
			x0 = 480; x1 = -1; y0 = P.bot; y1 = top - 1;
			for (k = 0; k < 4; k++) {
				for (n = 0; n < 2; n++) {
					t = n ? c[k * 3 + 1] : 0;
					q = c[k * 3 + 2] + SUND * t; if (q < NEAR) { q = NEAR; y1 = P.bot - 1; }
					px = sx(c[k * 3] + SUNX * t, q); py = sy(c[k * 3 + 1] - t, q);
					x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
				}
			}
			x0 = Math.max(0, Math.floor(x0) - 1); x1 = Math.min(479, Math.ceil(x1) + 1); y0 = Math.max(top, Math.floor(y0) - 1); y1 = Math.min(P.bot - 1, Math.ceil(y1) + 1);
			for (y = y0; y <= y1; y++) {
				for (x = x0; x <= x1; x++) {
					rx = (x + 0.5 - VX) / F; rh = -(y + 0.5 - HZ) / F;
					if (!shaftSpan(g, rx, rh, span)) { continue; }
					i = (y - top) * 480 + x; D = S.D[i] > 0 ? S.D[i] : 60;
					lo = span[0]; hi = Math.min(span[1], D);
					if (hi <= lo) { continue; }
					// shaded where the slabs or the escalator stand in the light's way
					lit = 0;
					for (j = 0; j < 4; j++) {
						t = lo + (hi - lo) * (j + 0.5) / 4; X = rx * t; H = EYE + rh * t;
						if (H < SL - 0.01) { q = SL - H; if (Math.abs(X - SUNX * q) > WX || t - SUND * q > WD) { continue; } }
						if (H < FL + 1.2 && shadedByEscalator(X, H, t)) { continue; }
						lit++;
					}
					S.air[i] += (hi - lo) * lit / 4;
				}
			}
		}
	}
	function airA(P, S) { airPanes(P, S, 0, 2); }
	function airB(P, S) { airPanes(P, S, 2, 4); }
	function airC(P, S) { airPanes(P, S, 4, 9); }
	// which pane the sun comes through for a point (the same walk as sunlit, without the shading)
	function paneKeyOf(X, H, D) {
		var tg = (BD - D) / -SUND, tr = (RIDGE - SLOPE * X - H) / (1 - SLOPE * SUNX);
		if (X - SUNX * tr < 0) { tr = (RIDGE + SLOPE * X - H) / (1 + SLOPE * SUNX); }
		if (tg < tr) { return paneKey(X - SUNX * tg, H + tg, BD); }
		return paneKey(X - SUNX * tr, H + tr, D - SUND * tr);
	}
	// The pool mirrors the hall: each water pixel follows its reflected ray up its own column of the picture until the ray
	// passes behind something painted there (a ray that leaves the top of the picture meets the skylight).
	// (in four bands of rows, so no step is long; a water pixel only ever mirrors pixels that are not water, so the bands
	// can be done in any order straight into the picture)
	function waterRows(P, S, part) {
		var top = P.top, rows = P.bot - top, i, x, y, D, dy, yy, Dr, Dp, tol, kk, j, Ds, c, rx, rh, X, Hq, wet, hit, X2, D2, gl;
		var cc = P.c, ya, yb, W, tot, acc, n;
		if (!S.src) {
			S.src = new Int32Array(480 * rows);
			// where to cut the rows so that each part has about the same work
			W = new Float64Array(rows); tot = 0;
			for (y = 0; y < rows; y++) { n = 0; for (x = 0; x < 480; x++) { if (S.K[y * 480 + x] === K_WATER) { n++; } } W[y] = n * (y + 20); tot += W[y]; }
			S.wcut = [top, top, top, top, top, top, P.bot]; acc = 0; j = 1;
			for (y = 0; y < rows && j < 6; y++) { acc += W[y]; while (j < 6 && acc >= tot * j / 6) { S.wcut[j] = top + y + 1; j++; } }
			while (j < 6) { S.wcut[j] = P.bot; j++; }
		}
		ya = S.wcut[part]; yb = S.wcut[part + 1];
		for (y = yb - 1; y >= ya; y--) {
			for (x = 0; x < 480; x++) {
				i = (y - top) * 480 + x;
				if (S.K[i] !== K_WATER) { continue; }
				D = S.D[i]; dy = y + 0.5 - HZ; rx = (x + 0.5 - VX) / F; rh = -dy / F;
				X = rx * D; Hq = EYE + rh * D;
				hit = -1; c = -1;
				Dp = D;
				for (yy = y - 1; yy >= top; yy--) {
					if (yy + 0.5 - HZ + dy <= 0) { break; }
					Dr = 2 * D * dy / (yy + 0.5 - HZ + dy);
					j = (yy - top) * 480 + x; Ds = S.D[j]; kk = S.K[j];
					// how far behind a thing the ray may pass and still be taken to have met it: a rail or a frond is thin
					// (the ray goes by behind it), a wall or the escalator's body is not
					tol = Math.max(kk === K_METAL ? 0.22 : kk === K_LEAF ? 0.5 : 2.5, (Dr - Dp) * 1.5); Dp = Dr;
					if (kk === K_WATER) { continue; }
					if (!(Ds > 0)) { hit = j; break; }
					if (Ds <= Dr + 0.05 && Ds > Dr - tol) { hit = j; break; }
				}
				if (hit >= 0) { c = cc[hit * 3] << 16 | cc[hit * 3 + 1] << 8 | cc[hit * 3 + 2]; S.src[i] = hit + 1; }
				else {
					// up into the skylight
					D2 = 2 * D + (11.5 - EYE) / -rh; X2 = rx * D2;
					gl = glassMat(X2, 11.5, D2, x, y); c = gl < 0 ? 0xd6e8ee : gl;
				}
				// the water darkens and greens what it mirrors; faint streaks across it; shallow at the edge
				c = mix(c, 0x1c3436, 0.28);
				if (hash(x >> 3, y, 7) < 0.12) { c = mix(c, 0x6a8e8a, 0.18); }
				wet = pool(X, D);
				if (Hq < 0.1 && wet < 0.35) { c = mix(c, 0x5a6a62, 0.5 * (1 - wet / 0.35)); }
				// the fountain's basin: dark clear rain water, the glass and sky clear in it
				if (Hq > 0.1) { c = mix(c, 0x0a1822, 0.4); }
				cc[i * 3] = c >> 16 & 255; cc[i * 3 + 1] = c >> 8 & 255; cc[i * 3 + 2] = c & 255;
				if (P.d[i] < 60) { P.d[i] = 60; }
				// the water's own depth number, so ripples and rings land only on it
				P.zb[i] = Z_WATER;
			}
		}
	}
	function water0(P, S) { waterRows(P, S, 0); }
	function water1(P, S) { waterRows(P, S, 1); }
	function water2(P, S) { waterRows(P, S, 2); }
	function water3(P, S) { waterRows(P, S, 3); }
	function water4(P, S) { waterRows(P, S, 4); }
	function water5(P, S) { waterRows(P, S, 5); S.wcut = null; }
	// the lights the running scene turns up and down: sunlit surfaces, and the air in the shafts (with their mirror image
	// in the pool)
	function lights(P, S) {
		S.sunL = P.light({ levels: 4, soft: 0.2, fn: function (c, amt) {
			var r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255;
			return rgb(r * (1 + 1.0 * amt) + 22 * amt, g * (1 + 0.72 * amt) + 12 * amt, b * (1 + 0.2 * amt));
		} }, function (Q, S2) {
			var top = Q.top, i, x, y, v, s2;
			Q.rect(0, top, 480, Q.bot - top, function (px, py) {
				i = (py - top) * 480 + px; v = S2.sun[i];
				if (S2.K[i] === K_WATER) { s2 = S2.src[i] ? S2.sun[S2.src[i] - 1] : 0; v = Math.max(s2 > 2 ? s2 - 1 : s2, v ? 3 : 0); }
				return v ? Math.min(255, Math.round((v + 0.15) * 255 / 4)) * 0x10101 : -1;
			});
		});
		S.airL = P.light({ levels: 2, soft: 0, fn: function (c, amt) { return PX.add(c, 0xffe2a8, 0.2 * amt); } }, function (Q, S2) {
			var top = Q.top, i, v, lv;
			Q.rect(0, top, 480, Q.bot - top, function (px, py) {
				i = (py - top) * 480 + px; v = S2.air[i];
				if (S2.K[i] === K_WATER && S2.src[i]) { v = Math.max(v, S2.air[S2.src[i] - 1] * 0.8); }
				// two clean steps: the shaft, and its thicker core, with a one-pixel dithered seam between
				lv = v + (BAYER[(px & 3) | (py & 3) << 2] / 16 - 0.5) * 0.12;
				lv = lv > 2.6 ? 2 : lv > 0.5 ? 1 : 0;
				return lv ? (lv === 2 ? 0xffffff : 0x808080) : -1;
			});
		});
		// the cinema's neon, for its rare flicker: the tubes, a faint halo on the board, and their image in the pool
		S.neonL = P.light({ levels: 2, soft: 0, fn: function (c, amt) { return amt > 0.6 ? mix(c, 0xffb4d8, 0.75) : mix(c, 0xd86aa0, 0.22); } }, function (Q, S2) {
			var N = S2.neon[0], top = Q.top, i, j, h, x, y;
			Q.rect(N[0] - 2, N[1] - 2, N[2] + 4, 10, 0x808080);
			letters(Q, "CINEMA", N[0], N[1], 0xffffff, -1, 0, null);
			for (i = 0; i < S2.K.length; i++) {
				if (S2.K[i] !== K_WATER || !S2.src[i]) { continue; }
				h = S2.src[i] - 1; x = h % 480; y = Math.floor(h / 480) + top;
				if (x < N[0] - 2 || x >= N[0] + N[2] + 2 || y < N[1] - 2 || y >= N[1] + 8) { continue; }
				j = h * 3; if (Q.c[j]) { Q.px(i % 480, Math.floor(i / 480) + top, Q.c[j] > 200 ? 0xffffff : 0x808080); }
			}
		});
		// a cloud over the sun: the glass and the sky (and their image in the pool) go a little grey
		S.cloudL = P.light({ levels: 2, soft: 0.3, fn: function (c, amt) { return mix(PX.scale(c, 1 - 0.2 * amt), 0x8a9ea4, 0.25 * amt); } }, function (Q, S2) {
			var top = Q.top, h;
			Q.rect(0, top, 480, Q.bot - top, function (px, py) {
				var i = (py - top) * 480 + px, k = S2.K[i];
				if (k === K_WATER) { h = S2.src[i]; if (!h) { return 0xffffff; } k = S2.K[h - 1]; i = h - 1; }
				return k === K_GLASS || (!k && !(S2.D[i] > 0)) ? 0xffffff : -1;
			});
			// the big tables are no longer needed
			S2.D = null; S2.K = null; S2.sun = null; S2.air = null; S2.src = null;
		});
	}

	// ---------------------------------------------------------------- the basin's life
	// lily pads and duckweed on the fountain's dark water (not water any more for the moving things: no wobble, rings or
	// mirrored sign on them)
	function basin(P, S) {
		var PADS = [-0.75, -0.35, 0.27, 0.15, -0.95, 0.2, 0.85, -0.25, 0.3, -0.35, 0.65, 0.22, 0.55, 0.85, 0.17, -1.05, 0.35, 0.16, 0.95, 0.5, 0.2];
		var k, X, D, x, y, cx, cy, rx, ry, i, u, v, c, top = P.top, x0, x1, y0, y1, Hs = 0.32, r, j;
		P.z = Z_WATER;
		for (k = 0; k < PADS.length; k += 3) {
			X = FOX + PADS[k]; D = FOD + PADS[k + 1]; cx = sx(X, D); cy = sy(Hs, D); rx = PADS[k + 2] * F / D; ry = rx * (EYE - Hs) / D;
			for (y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
				for (x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
					if (y < top || y >= P.bot || x < 0 || x >= 480) { continue; }
					i = (y - top) * 480 + x; if (S.K[i] !== K_WATER) { continue; }
					u = (x + 0.5 - cx) / rx; v = (y + 0.5 - cy) / ry;
					if (u * u + v * v > 1) { continue; }
					// the notch, toward us and a little aside
					if (v > 0.1 && Math.abs(u - v * (k & 2 ? 0.4 : -0.4)) < 0.16 * v) { continue; }
					c = v < -0.55 ? 0x8ac85a : u < -0.5 ? 0x5aa040 : v > 0.55 ? 0x2a5a2a : 0x3e8434;
					if (k === 6 && u * u + (v + 0.2) * (v + 0.2) < 0.08) { c = u < 0 ? 0xf8d0dc : 0xe090a8; }
					c = shade(c, 3, D, false);
					j = i * 3; P.c[j] = c >> 16 & 255; P.c[j + 1] = c >> 8 & 255; P.c[j + 2] = c & 255; P.zb[i] = Z_WATER + 1; S.K[i] = K_UP;
				}
			}
		}
		// duckweed: green specks drifted into the rim's lee
		x0 = Math.floor(sx(FOX - FOR, FOD)) - 2; x1 = Math.ceil(sx(FOX + FOR, FOD)) + 2; y0 = Math.floor(sy(Hs, FOD + FOR)) - 1; y1 = Math.ceil(sy(Hs, FOD - FOR)) + 1;
		for (y = Math.max(top, y0); y <= Math.min(P.bot - 1, y1); y++) {
			for (x = Math.max(0, x0); x <= Math.min(479, x1); x++) {
				i = (y - top) * 480 + x; if (S.K[i] !== K_WATER || y + 0.5 <= HZ) { continue; }
				D = (EYE - Hs) * F / (y + 0.5 - HZ); X = (x + 0.5 - VX) * D / F; r = Math.sqrt((X - FOX) * (X - FOX) + (D - FOD) * (D - FOD));
				if (r > FOR - 0.2 || r < FOR - 0.62) { continue; }
				if (fbm(X * 4, D * 4, 2, 33) + (FOR - 0.2 - r) * -0.4 < 0.5 || hash(x, y, 34) < 0.35) { continue; }
				c = shade(hash(x, y, 35) < 0.5 ? 0x7ab840 : 0x4a8a2e, 3, D, false);
				j = i * 3; P.c[j] = c >> 16 & 255; P.c[j + 1] = c >> 8 & 255; P.c[j + 2] = c & 255; P.zb[i] = Z_WATER + 1; S.K[i] = K_UP;
			}
		}
	}

	// ---------------------------------------------------------------- the things that move, made as sprites
	// The big hanging sign: FOOD COURT in dead neon on a board over the pool's far side, hung from the roof by two long
	// chains; its T has come loose and hangs by its wire. SGX its middle, SGD its distance, SGH its top (metres).
	var SGX = 3.4, SGD = 13, SGH = 4.15, SGW = 60, SGHT = 15;
	// Where the water's mirror image shows something farther than D (or the sky): a mask over a box of the picture, so a
	// moving thing's reflection is drawn only where the water would really show it.
	function mirrorMask(P, S, x0, y0, w, h, D) {
		var m = new Uint8Array(Math.max(1, w * h)), x, y, i, src, n = 0;
		for (y = 0; y < h; y++) {
			for (x = 0; x < w; x++) {
				if (x + x0 < 0 || x + x0 >= 480 || y + y0 < P.top || y + y0 >= P.bot) { continue; }
				i = (y + y0 - P.top) * 480 + x + x0;
				if (S.K[i] !== K_WATER) { continue; }
				src = S.src[i];
				if (!src || !(S.D[src - 1] > 0) || S.D[src - 1] > D) { m[y * w + x] = 1; n++; }
			}
		}
		return { x: x0, y: y0, w: w, h: h, m: m, n: n };
	}
	// the mask for a thing drawn in rows ya..yb, mirrored about row yf (the rows mirrorSpr and mirrorPx will write)
	function mirrorRows(P, S, x0, w, ya, yb, yf, D) {
		var Y0 = Math.floor(2 * yf - yb + 0.5) - 1, Y1 = Math.floor(2 * yf - ya + 0.5) + 1;
		return mirrorMask(P, S, x0, Y0, w, Y1 - Y0 + 1, D);
	}
	function sprites(P, S) {
		var L, x0, y0, x1, y1, w, k, X, D, H, yy, cx, cy, sz, n, xs, ys, j, ph, gx, gy, px, py, wx, wy, tx, c;
		function sc(c2) { return shade(c2, SGH - 0.4, SGD, false); }
		// the sign's board
		x0 = Math.round(sx(SGX, SGD) - SGW / 2); y0 = Math.round(sy(SGH, SGD));
		L = P.layer(x0, y0, SGW, SGHT);
		L.rect(x0, y0, SGW, SGHT, sc(0x1c3646));
		L.rect(x0 + 1, y0 + 1, SGW - 2, 1, sc(0xf0a8a2));
		L.rect(x0 + 1, y0 + SGHT - 2, SGW - 2, 1, sc(TEAL));
		L.rect(x0, y0, SGW, 1, sc(0xeef4f4)); L.rect(x0, y0 + SGHT - 1, SGW, 1, sc(0x5a6468));
		L.rect(x0, y0, 1, SGHT, sc(CHROME)); L.rect(x0 + SGW - 1, y0, 1, SGHT, sc(0x8a949a));
		// the dead tubes: pale glass, their shadow on the board; where the T was, only its two clips
		letters(L, "FOOD COUR", x0 + 7, y0 + 4, sc(0xe2d6de), sc(0x0c1620), 0, null);
		tx = x0 + 7 + textW("FOOD COUR") + 1;
		L.px(tx + 1, y0 + 4, sc(0x5a6468)); L.px(tx + 1, y0 + 8, sc(0x5a6468));
		for (k = x0 + 1; k < x0 + SGW - 1; k++) { if (hash(k, 5, 77) < 0.35) { L.px(k, y0 + SGHT - 3, sc(0x3a4a52)); } }
		S.signSp = P.sprite(L);
		S.signYf = sy(0, SGD);
		// the loose T on its wire, hanging upside down below the board, turned by -0.4 .. 0.4
		S.tFr = []; px = tx + 1; py = y0 + SGHT;
		for (k = 0; k < 5; k++) {
			ph = (k - 2) * 0.2;
			L = P.layer(px - 9, py - 1, 19, 13);
			for (j = 0; j < 3; j++) { L.px(Math.round(px - Math.sin(ph) * j), Math.round(py + Math.cos(ph) * j), sc(0x2a3036)); }
			wx = px - Math.sin(ph) * 3; wy = py + Math.cos(ph) * 3;
			// a dark edge first (so the pale tube reads against the shutters behind), then the tube
			for (c = 0; c < 2; c++) {
				for (gy = 0; gy < 6; gy++) {
					for (gx = 0; gx < 3; gx++) {
						if (!glyphOn("T", gx, gy)) { continue; }
						xs = gx - 1; ys = gy - 5;
						cx = Math.round(wx - (xs * Math.cos(ph) - ys * Math.sin(ph))); cy = Math.round(wy - (xs * Math.sin(ph) + ys * Math.cos(ph)));
						if (c) { L.px(cx, cy, sc(gy > 3 ? 0xf2e8ee : 0xc8bcc6)); } else { L.px(cx + 1, cy, sc(0x1c2630)); L.px(cx, cy + 1, sc(0x1c2630)); }
					}
				}
			}
			S.tFr.push(P.sprite(L));
		}
		// the chains: from the board's top corners up to the roof's frames, where a bracket holds each
		S.signA = [];
		for (k = 0; k < 2; k++) {
			xs = x0 + 6 + k * (SGW - 13); X = (xs + 0.5 - VX) * SGD / F; ys = Math.round(sy(RIDGE - SLOPE * Math.abs(X), SGD));
			S.signA.push(xs, ys);
			L = P.layer(xs - 2, ys - 1, 5, 3); L.rect(xs - 1, ys - 1, 3, 2, sc(0x3a4248)); L.px(xs, ys + 1, sc(0x5a6268));
			stamp(P, S, L, SGD, K_METAL);
		}
		S.signA.push(y0 - 1);
		S.signM = mirrorRows(P, S, x0 - 9, SGW + 18, Math.max(P.top, Math.min(S.signA[1], S.signA[3])), py + 12, S.signYf, SGD);
		// the palm's crown, pressed up against the glass
		H = 9.75; cx = Math.round(sx(palmX(H), PAD)); cy = Math.round(sy(H, PAD)); sz = Math.round(2.4 * F / PAD);
		L = P.layer(cx - sz * 1.4, cy - sz * 0.5, sz * 2.8, sz * 1.5);
		palmCrown(L, cx, cy, sz, 9);
		L = L.trim();
		S.crownSp = P.sprite(L); S.crownA = cy;
		S.crownYf = sy(0, PAD);
		S.crownM = mirrorRows(P, S, L.ox - 4, L.w + 8, L.oy, L.oy + L.h - 1, S.crownYf, PAD);
		// a fern in the planter that nods (the others are part of the picture)
		X = PLX + 0.1; D = PLD - 0.75; cx = Math.round(sx(X, D)); cy = Math.round(sy(0.52, D)); sz = Math.round(0.95 * F / D);
		L = P.layer(cx - sz * 1.5, cy - sz * 1.3, sz * 3, sz * 1.3 + 1);
		fern(L, cx, cy, sz, 7, 1.35, 21, 1.6, 1);
		S.fernSp = P.sprite(L.trim()); S.fernZ = zOf(D) + 1;
		// ivy trailing from the balcony rails: strands of small leaves, the long ones nearest
		S.vines = []; S.vineZ = []; S.vineD = [];
		var VL = [-WX, 9.0, 2.0, 1, -WX, 11.8, 3.6, 2, -WX, 13.4, 2.4, 3, -WX, 15.2, 3.0, 4, WX, 11.0, 3.8, 5, WX, 12.6, 2.2, 6, WX, 14.6, 3.2, 7, -6.6, WD, 2.6, 8, -3.8, WD, 3.3, 9, 5.4, WD, 3.0, 10, 6.8, WD, 2.0, 11];
		for (k = 0; k < VL.length; k += 4) {
			X = VL[k] - (VL[k] === -WX ? -0.06 : VL[k] === WX ? 0.06 : 0); D = VL[k + 1] - (VL[k + 1] === WD ? 0.06 : 0);
			cx = Math.round(sx(X, D)); cy = Math.round(sy(FL + 1.08, D)); n = Math.round(VL[k + 2] * F / D);
			L = P.layer(cx - 6, cy, 13, n + 3);
			vine(L, cx, cy, n, VL[k + 3], D);
			L = L.trim();
			S.vines.push(P.sprite(L)); S.vineZ.push(zOf(D) + 1); S.vineD.push(D);
		}
		// a sparrow: perched, wings up, wings down
		S.bird = [];
		for (k = 0; k < 3; k++) {
			L = P.layer(0, 0, 10, 7);
			bird(L, k);
			S.bird.push(P.sprite(L));
		}
		// its perch: the near handrail, part way up
		S.perch = [ex(3.6, -EGL), nose(3.6) + 1.13, ed(3.6, -EGL)];
		// drips from the broken roof into the water: where each lands (checked against the picture)
		S.drips = [];
		var DL = [-1.0, 9.6, 1.4, 6.9, FOX + 0.7, FOD - 0.6, -3.1, 6.3, 0.6, 11.4];
		for (k = 0; k < DL.length; k += 2) {
			X = DL[k]; D = DL[k + 1];
			H = Math.sqrt((X - FOX) * (X - FOX) + (D - FOD) * (D - FOD)) < FOR - 0.25 ? 0.32 : 0;
			xs = Math.round(sx(X, D)); ys = Math.round(sy(H, D));
			if (ys < P.top || ys >= P.bot || S.K[(ys - P.top) * 480 + xs] !== K_WATER) { continue; }
			S.drips.push(xs, sy(10.2, D), ys, F / D, (EYE - H) / D, D);
		}
		// the water's box (the wobble runs over it)
		x0 = 480; x1 = -1; y0 = P.bot; y1 = P.top - 1;
		for (k = 0; k < S.K.length; k++) {
			if (S.K[k] !== K_WATER) { continue; }
			xs = k % 480; ys = Math.floor(k / 480) + P.top;
			if (xs < x0) { x0 = xs; } if (xs > x1) { x1 = xs; } if (ys < y0) { y0 = ys; } if (ys > y1) { y1 = ys; }
		}
		S.wbox = [x0, y0, x1, y1];
		// where the moth flits: the brightest air between the top of the escalator and the sign
		var best = -1, bi = 0;
		for (yy = Math.max(P.top, 60); yy < Math.min(P.bot, 130); yy++) {
			for (k = 150; k < 330; k++) { n = S.air[(yy - P.top) * 480 + k]; if (n > best) { best = n; bi = (yy - P.top) * 480 + k; } }
		}
		S.mothAt = [bi % 480, Math.floor(bi / 480) + P.top];
	}
	// a strand of ivy from (x, y) hanging n px: leaves on alternate sides, each a little heart, light on top
	function vine(L, x, y, n, seed, D) {
		var k, xx, yy, sd, c0 = shade(0x1e5a2a, 6, D, false), c1 = shade(0x3a8e3a, 6, D, false), c2 = shade(0x7ac04e, 6, D, false), st = shade(0x3a5a2e, 6, D, false);
		for (k = 0; k <= n; k++) {
			xx = x + Math.round(Math.sin(k * 0.21 + seed) * 1.6 * k / n); yy = y + k;
			L.px(xx, yy, st);
			if (k > 1 && k % 3 === seed % 3 && hash(k, seed, 61) < 0.85) {
				sd = (Math.floor(k / 3) + seed) % 2 ? 1 : -1;
				L.px(xx + sd, yy, c1); L.px(xx + sd * 2, yy, c0); L.px(xx + sd, yy + 1, c0); L.px(xx + sd, yy - 1, c2);
				if (hash(k, seed, 62) < 0.5) { L.px(xx + sd * 2, yy - 1, c1); }
			}
		}
	}
	// a sparrow, 10 x 7: 0 perched, 1 wings up, 2 wings down (facing right): brown cap and back, streaked wing, pale
	// cheek and belly, dark eye and bib
	function bird(L, f) {
		var C = { h: 0x5e4430, b: 0x8a6440, w: 0xb48a58, s: 0x3e2c20, l: 0xe0cca4, g: 0xb8a888, k: 0x1e1814, o: 0x6a5a40 };
		function row(y, str) { var x, ch; for (x = 0; x < str.length; x++) { ch = str.charAt(x); if (ch !== ".") { L.px(x, y, C[ch]); } } }
		if (f === 0) { row(0, "......hhh."); row(1, ".....hhlko"); row(2, "hh..bwbll."); row(3, ".hbwswbkl."); row(4, "..hbwsbll."); row(5, "....glll.."); row(6, ".....k.k.."); return; }
		if (f === 1) { row(0, "..w....w.."); row(1, "...ws.ww.."); row(2, "....wsw.ko"); row(3, "hhbbbbbhh."); row(4, "...llll..."); return; }
		row(2, "........ko"); row(3, "hhbbbbbhh."); row(4, "...lwsl..."); row(5, "..ws..sw.."); row(6, ".w......w.");
	}

	// ---------------------------------------------------------------- running
	// frames of a sprite swaying about one row: each row moves by amount * (its distance from that row / the farthest
	// row's) ^ power (the kit's R.lean keeps only the bottom row still; a hanging strand keeps its top)
	function sway(s, amounts, anchor, power) {
		var out = [], n, a, x, y, sh, pad = 0, q, far = Math.max(anchor, s.h - 1 - anchor, 1);
		for (n = 0; n < amounts.length; n++) { pad = Math.max(pad, Math.ceil(Math.abs(amounts[n]))); }
		for (n = 0; n < amounts.length; n++) {
			a = amounts[n]; q = new Uint8Array((s.w + pad * 2) * s.h);
			for (y = 0; y < s.h; y++) {
				sh = Math.round(a * Math.pow(Math.abs(y - anchor) / far, power || 1.4)) + pad;
				for (x = 0; x < s.w; x++) { if (s.q[y * s.w + x]) { q[y * (s.w + pad * 2) + x + sh] = s.q[y * s.w + x]; } }
			}
			out.push({ w: s.w + pad * 2, h: s.h, x: s.x - pad, y: s.y, q: q });
		}
		return out;
	}
	// a sprite drawn upside down about row yf (its mirror image on the water) where the mask allows, through a table
	function mirrorSpr(R, s, x, y, yf, M, tb) {
		var q = s.q, w = s.w, h = s.h, ib = R.ib, top = R.top, sx2, sy2, X, Y, v;
		for (sy2 = 0; sy2 < h; sy2++) {
			Y = Math.floor(2 * yf - (y + sy2) + 0.5);
			if (Y < M.y || Y >= M.y + M.h) { continue; }
			for (sx2 = 0; sx2 < w; sx2++) {
				v = q[sy2 * w + sx2]; if (!v) { continue; }
				X = x + sx2; if (X < M.x || X >= M.x + M.w || !M.m[(Y - M.y) * M.w + X - M.x]) { continue; }
				ib[(Y - top) * 480 + X] = tb[v];
			}
		}
	}
	function mirrorPx(R, x, y, yf, M, ci) {
		var Y = Math.floor(2 * yf - y + 0.5);
		if (Y < M.y || Y >= M.y + M.h || x < M.x || x >= M.x + M.w || !M.m[(Y - M.y) * M.w + x - M.x]) { return; }
		R.ib[(Y - R.top) * 480 + x] = ci;
	}
	function start(R, S) {
		var ib = R.ib, base = R.base, zb = R.zb, top = R.top, rnd = R.rnd;
		var WB = S.wbox, glint = R.lighten(0xc8e0dc, 0.22), moteTb = R.lighten(0xfff0c8, 0.3), waterTb = R.tint(0x1c3436, 0.34);
		var cChainA = R.col(shade(0xc8d0d4, 6, SGD, false)), cChainB = R.col(shade(0x3a4248, 6, SGD, false)), cDrip = R.col(0xcfe0dc), cDripB = R.col(0x9fbcb8), cMoth = R.col(0xd8d0b4), cMothD = R.col(0x8a8270);
		var crownF = sway(S.crownSp, [-2, -1, 0, 1, 2], S.crownA - S.crownSp.y, 1.3), fernF = R.lean(S.fernSp, [-2, -1, 0, 1, 2], 1.5);
		var vineF = [], vineZ = S.vineZ, vineD = S.vineD, k;
		for (k = 0; k < S.vines.length; k++) { vineF.push(sway(S.vines[k], [-2, -1, 0, 1, 2], 0, 1.5)); }
		var birdF = S.bird, perch = S.perch, drips = S.drips, nd = drips.length / 6, tFr = S.tFr, SA = S.signA, signSp = S.signSp, SM = S.signM;
		var airL = S.airL, sunL = S.sunL, neonL = S.neonL, cloudL = S.cloudL;
		// sprite options, made once
		var oSign = { z: zOf(SGD) + 1 }, oCrown = { z: zOf(PAD) + 1 }, oVine = { z: 0 }, oFern = { z: S.fernZ }, oBird = { z: 0, flip: false };
		// rings on the water (typed arrays): x, y, size, age, life, flatness
		var RN = 24, rx = new Float64Array(RN), ry = new Float64Array(RN), rs = new Float64Array(RN), ra = new Float64Array(RN), rl = new Float64Array(RN), rf = new Float64Array(RN);
		for (k = 0; k < RN; k++) { ra[k] = 1; rl[k] = 1; }
		// drips: their height above the water (metres), -1 while waiting; the wait
		var dh = new Float64Array(nd), dw = new Float64Array(nd);
		for (k = 0; k < nd; k++) { dh[k] = -1; dw[k] = 1 + rnd() * 6; }
		// dust in the shafts
		var MN = Math.round(46 * Math.min(2, Math.max(0, R.life))), mx = new Float64Array(Math.max(1, MN)), my = new Float64Array(Math.max(1, MN)), mp = new Float64Array(Math.max(1, MN));
		for (k = 0; k < MN; k++) { mx[k] = airL.x + rnd() * airL.w; my[k] = airL.y + top + rnd() * airL.h; mp[k] = rnd() * 100; }
		// the breeze (the story beat): every 20 to 35 s, start to start, a gust comes in through the broken skylight
		var gustDue = R.every(20, 35), gust = -1, band = -1, cloudDue = R.every(30, 55), cloud = -1, neonDue = R.every(40, 90), neon = -1;
		// the sign: a long pendulum (about 5.5 s a swing) the gusts kick; the air keeps it stirring a little all the time
		var swing = 0, swingV = 0, dx = 0;
		// the sparrow: 0 away, 1 flying in, 2 on the rail, 3 leaving; its way in from past the right edge and out past the left
		var birdDue = R.every(25, 45), birdWant = true, bs = 0, bu = 0, bt = 0, bx = 0, by = 0, bD = 99, bflip = false, hop = -1;
		var A0 = [11.6, 7.4, 7.0], A1 = [6.0, 8.8, 13.5], A2 = [-3.6, 6.4, 13.2], E1 = [perch[0] - 0.6, perch[1] + 2.2, perch[2] - 0.6], E2 = [-7.2, 7.8, 9.6], E3 = [-11.6, 7.2, 7.0];
		var NEONP = [1, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0];
		var T = 0;
		function rings(dt) {
			var k2, f;
			for (k2 = 0; k2 < RN; k2++) {
				if (ra[k2] >= rl[k2]) { continue; }
				ra[k2] += dt; f = ra[k2] / rl[k2]; if (f >= 1) { continue; }
				R.ring(rx[k2], ry[k2], 1 + rs[k2] * f, (1 + rs[k2] * f) * rf[k2], glint, 1 - f * f, Z_WATER, true);
			}
		}
		function addRing(x, y, size, life, flat) {
			var k2, old = 0;
			for (k2 = 0; k2 < RN; k2++) { if (ra[k2] >= rl[k2]) { old = k2; break; } if (ra[k2] / rl[k2] > ra[old] / rl[old]) { old = k2; } }
			rx[old] = x; ry[old] = y; rs[old] = size; ra[old] = 0; rl[old] = life; rf[old] = flat;
		}
		// the water: each row shifted sideways a pixel now and then, more where the gust's ripples are (only from water to
		// water, and never across the row's end)
		function water(t) {
			var y, x, i, off, a, x0 = Math.max(WB[0], R.x0), x1 = Math.min(WB[2], R.x1 - 1), g, xo;
			for (y = WB[1]; y <= WB[3]; y++) {
				a = 0.75; g = 0;
				if (band >= 0) { g = Math.abs(y - (WB[1] + band * (WB[3] - WB[1] + 30) - 15)); g = g < 12 ? 1 - g / 12 : 0; a += g * 1.6; }
				off = Math.round(Math.sin(y * 1.37 + t * 2.3) * a * Math.sin(y * 0.21 - t * 0.7));
				if (!off && !g) { continue; }
				i = (y - top) * 480 + x0;
				for (x = x0; x <= x1; x++, i++) {
					if (zb[i] !== Z_WATER) { continue; }
					xo = x + off;
					if (off && xo >= 0 && xo < 480 && zb[i + off] === Z_WATER) { ib[i] = base[i + off]; }
					if (g > 0.25 && (y & 1) && hash((x + ((t * 6) | 0) * (y & 2 ? 1 : -1)) >> 2, y, 5) < g * 0.45) { ib[i] = glint[ib[i]]; }
				}
			}
		}
		function drawSign(t) {
			var k2, n, y, x, xa, ya, yb = SA[4], fi, v, c;
			v = Math.cos(t * 1.14) * 1.25 + Math.cos(t * 0.37 + 1) * 0.17 + swingV;
			dx = Math.floor(Math.sin(t * 1.14) * 1.1 + Math.sin(t * 0.37 + 1) * 0.45 + swing + 0.5) | 0;
			// the loose letter lags behind the board
			fi = Math.floor(2.5 + v * 0.8) | 0; if (fi < 0) { fi = 0; } else if (fi > 4) { fi = 4; }
			if (signSp.x + dx + SGW + 9 < R.x0 || signSp.x + dx - 9 > R.x1) { return; }
			// its image in the pool first (under everything else that moves)
			if (SM.n) {
				mirrorSpr(R, signSp, signSp.x + dx, signSp.y, S.signYf, SM, waterTb);
				mirrorSpr(R, tFr[fi], tFr[fi].x + dx, tFr[fi].y, S.signYf, SM, waterTb);
				for (k2 = 0; k2 < 2; k2++) {
					xa = SA[k2 * 2]; ya = SA[k2 * 2 + 1]; n = yb - ya;
					for (y = Math.max(ya, top); y <= yb; y++) { x = xa + (Math.floor(dx * (y - ya) / n + 0.5) | 0); mirrorPx(R, x, y, S.signYf, SM, waterTb[(y >> 1) & 1 ? cChainB : cChainA]); }
				}
			}
			for (k2 = 0; k2 < 2; k2++) {
				xa = SA[k2 * 2]; ya = SA[k2 * 2 + 1]; n = yb - ya;
				for (y = Math.max(ya, top); y <= yb; y++) { x = xa + (Math.floor(dx * (y - ya) / n + 0.5) | 0); R.px(x, y, (y >> 1) & 1 ? cChainB : cChainA, oSign.z); }
			}
			R.spr(signSp, signSp.x + dx, signSp.y, oSign);
			R.spr(tFr[fi], tFr[fi].x + dx, tFr[fi].y, oSign);
		}
		function pick(frames, v) { return frames[Math.max(0, Math.min(4, Math.round(v) + 2))]; }
		// the plants that move: far = those beyond the sign (the palm's crown and the far ivy), else the near ones
		function plants(t, gv, far) {
			var k2, s, v;
			if (far) {
				s = pick(crownF, Math.sin(t * 0.9) * 0.7 + gv * 2.2);
				if (S.crownM.n) { mirrorSpr(R, s, s.x, s.y, S.crownYf, S.crownM, waterTb); }
				R.spr(s, s.x, s.y, oCrown);
			}
			for (k2 = 0; k2 < vineF.length; k2++) {
				if ((vineD[k2] >= SGD) !== far) { continue; }
				v = Math.sin(t * 0.7 + k2 * 1.9) * 0.8 + gv * 2.4 * (k2 & 1 ? 0.8 : 1);
				s = pick(vineF[k2], v);
				if (s.x + s.w <= R.x0 || s.x >= R.x1) { continue; }
				oVine.z = vineZ[k2];
				R.spr(s, s.x, s.y, oVine);
			}
			if (far) { return; }
			s = pick(fernF, Math.sin(t * 1.1) * 0.65 + Math.sin(t * 0.37) * 0.5 + gv * 1.8);
			if (s.x + s.w > R.x0 && s.x < R.x1) { R.spr(s, s.x, s.y, oFern); }
		}
		// a point u (0..1) along a curve through four points; the sparrow's place, depth and distance from it
		function bez(a, b, c, d, u, i) { var v = 1 - u; return v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i]; }
		function birdOn(a, b, c, d, u) { var X = bez(a, b, c, d, u, 0), H = bez(a, b, c, d, u, 1), D = bez(a, b, c, d, u, 2); bx = sx(X, D); by = sy(H, D); bD = D; }
		function sparrow(dt) {
			var old = bx, u, idx;
			if (birdDue(dt)) { birdWant = true; }
			if (bs === 0) {
				if (!birdWant || R.life <= 0) { return; }
				bs = 1; bu = 0; birdWant = false;
			}
			if (bs === 1) {
				bu += dt / 9;
				if (bu >= 1) { bu = 1; bs = 2; bt = 8 + rnd() * 12; hop = -1; }
				u = 1 - (1 - bu) * (1 - bu);
				birdOn(A0, A1, A2, perch, u);
				if (bs === 1 && bx !== old) { bflip = bx < old; }
			} else if (bs === 2) {
				bt -= dt; bx = sx(perch[0], perch[2]); by = sy(perch[1], perch[2]); bD = perch[2];
				// on the rail it turns round now and then: once each time a new turn comes due
				idx = Math.floor(T * 0.6);
				if (idx !== hop) { if (hop >= 0 && idx % 3 === 0) { bflip = !bflip; } hop = idx; }
				if (bt <= 0) { bs = 3; bu = 0; }
			} else {
				bu += dt / 4;
				if (bu >= 1) { bs = 0; bD = 99; return; }
				birdOn(perch, E1, E2, E3, bu * bu);
				if (bx !== old) { bflip = bx < old; }
			}
		}
		function drawBird() {
			var sp, x, y;
			if (bs === 0) { return; }
			sp = birdF[bs === 2 ? 0 : ((T * 9) | 0) % 3 === 0 ? 2 : 1];
			x = Math.floor(bx - 5 + 0.5) | 0; y = Math.floor(by - (bs === 2 ? 7 : 3) + 0.5) | 0;
			if (x + 10 <= R.x0 || x >= R.x1) { return; }
			oBird.flip = bflip; oBird.z = zOf(bD) + 1;
			R.spr(sp, x, y, oBird);
		}
		function motes(dt, gv) {
			var k2, x, y, i, li, m = airL.mask, w = airL.w, h = airL.h, lx = airL.x, ly = airL.y + top;
			for (k2 = 0; k2 < MN; k2++) {
				mx[k2] += (Math.sin(T * 0.3 + mp[k2]) * 1.2 + gv * 9) * dt;
				my[k2] += (Math.sin(T * 0.23 + mp[k2] * 1.7) * 0.9 + 0.5) * dt;
				if (mx[k2] >= lx + w) { mx[k2] -= w; } if (mx[k2] < lx) { mx[k2] += w; }
				if (my[k2] >= ly + h) { my[k2] -= h; } if (my[k2] < ly) { my[k2] += h; }
				x = Math.floor(mx[k2]); y = Math.floor(my[k2]);
				if (x < R.x0 || x >= R.x1) { continue; }
				li = m[(y - ly) * w + x - lx];
				if (!li || ((T * 0.8 + mp[k2]) % 3) < 0.7) { continue; }
				i = (y - top) * 480 + x;
				ib[i] = moteTb[ib[i]];
			}
		}
		function moth() {
			var x, y, A = S.mothAt;
			if (R.life <= 0) { return; }
			x = A[0] + Math.sin(T * 0.9) * 9 + Math.sin(T * 3.7) * 3; y = A[1] + Math.sin(T * 1.3) * 6 + Math.sin(T * 5.1) * 2;
			x = Math.floor(x + 0.5) | 0; y = Math.floor(y + 0.5) | 0;
			if (x < R.x0 + 1 || x >= R.x1 - 1) { return; }
			R.px(x, y, cMothD);
			if (((T * 12) | 0) & 1) { R.px(x - 1, y, cMoth); R.px(x + 1, y, cMoth); } else { R.px(x - 1, y - 1, cMoth); R.px(x + 1, y - 1, cMoth); }
		}
		// the drips: they fall, land with a ring, and wait for the next
		function dripping(dt) {
			var k2, j;
			for (k2 = 0; k2 < nd; k2++) {
				j = k2 * 6;
				if (dh[k2] < 0) {
					dw[k2] -= dt;
					if (dw[k2] <= 0) { dh[k2] = 10.2; dw[k2] = 0; }
					continue;
				}
				dw[k2] += dt; dh[k2] = 10.2 - 4.9 * dw[k2] * dw[k2];
				if (dh[k2] <= 0) {
					addRing(drips[j], drips[j + 2], 0.5 * drips[j + 3] * 0.14, 1.8, drips[j + 4]);
					dh[k2] = -1; dw[k2] = 3 + rnd() * 9;
				}
			}
		}
		// drawn with their own depth (over the water, which lies below them); far = those beyond the sparrow
		function drawDrips(far) {
			var k2, j, x, y, ya, yb, i, z;
			for (k2 = 0; k2 < nd; k2++) {
				j = k2 * 6;
				if (dh[k2] < 0 || (drips[j + 5] >= bD) !== far) { continue; }
				x = drips[j]; if (x < R.x0 || x >= R.x1) { continue; }
				yb = Math.floor(drips[j + 2] - dh[k2] * drips[j + 3] + 0.5) | 0; ya = Math.max(yb - 5, Math.floor(drips[j + 1] + 0.5) | 0, top);
				z = zOf(drips[j + 5]) + 1;
				for (y = ya; y <= yb; y++) {
					if (y >= R.bot) { break; }
					i = (y - top) * 480 + x;
					if (zb[i] <= z || zb[i] === Z_WATER) { ib[i] = y === yb ? cDrip : cDripB; }
				}
			}
		}
		return function (dt, t) {
			var gv = 0, old, c = 0, k2;
			T = t;
			// the gust: kicks the sign, sends a band of ripples across the pool, sets the plants nodding
			if (gustDue(dt) && gust < 0) { gust = 0; swingV += 3.2; band = 0; }
			if (gust >= 0) {
				old = gust; gust += dt;
				gv = gust < 0.6 ? gust / 0.6 : Math.max(0, 1 - (gust - 0.6) / 5);
				if (old < 1.3 && gust >= 1.3) { swingV -= 1.6; }
				band = gust / 3.2; if (band > 1) { band = -1; }
				if (gust > 8) { gust = -1; band = -1; }
			}
			swingV += (-swing * 1.3 - swingV * 0.2) * dt; swing += swingV * dt;
			if (Math.abs(swing) < 0.01 && Math.abs(swingV) < 0.01) { swing = 0; swingV = 0; }
			water(t);
			rings(dt);
			dripping(dt);
			// a cloud now and then dims the skylight and the shafts
			if (cloudDue(dt) && cloud < 0) { cloud = 0; }
			if (cloud >= 0) { cloud += dt; c = Math.sin(Math.min(1, cloud / 12) * Math.PI); c = c > 0.85 ? 1 : c / 0.85; if (cloud >= 12) { cloud = -1; c = 0; } }
			R.lit(sunL, 1 - 0.55 * c);
			R.lit(airL, 1 - 0.75 * c);
			if (c >= 0.25) { R.lit(cloudL, c); }
			// the cinema's dead neon catches once in a long while
			if (neonDue(dt) && neon < 0) { neon = 0; }
			if (neon >= 0) {
				k2 = (neon * 10) | 0; neon += dt;
				if (k2 >= NEONP.length) { neon = -1; } else if (NEONP[k2]) { R.lit(neonL, 1); }
			}
			// the moving things, far to near
			plants(t, gv, true);
			drawSign(t);
			plants(t, gv, false);
			sparrow(dt);
			drawDrips(true);
			drawBird();
			drawDrips(false);
			motes(dt, gv);
			moth();
		};
	}

	PX.scene({
		id: "atrium", name: "The Mall Atrium", bg: 0x24383c, focus: [0.45, 0.5], tall: 0.5,
		palette: { keys: [0xd8504a, 0x74c04a, 0x44983a], size: 72 },
		paint: [setup, roof, walls, shopFronts, walkways, columns, floor, fountain, props, escalator, stepFerns, balustrades, spill, weeds, depthPass, sunPass, airA, airB, airC, water0, water1, water2, water3, water4, water5, basin, sprites, lights],
		start: start
	});
})();
