/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Dead Interchange. A bright mid-morning seen from a meadow slope: stacked concrete flyovers curve across
   the sky on tall piers, with no traffic, fog burning off in the low ground between the piers, and now and then the
   shadow of a cloud climbing the slip road and crossing the decks. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp, BAYER = PX.BAYER;
	// The view: an eye EYE metres above the meadow where we stand, looking out level. A point X metres to the right, H metres
	// up (from the ground at our feet) and D metres away is drawn at x = VX + X * F / D, y = HZ - (H - EYE) * F / D.
	var HZ = 160, VX = 240, F = 240, EYE = 1.6, AW = 480;
	// toward the sun: from the left, high, a little behind us
	var LX = -0.55, LY = 0.72, LD = -0.42;
	var HAZE = 0xbcd2e2, FOGC = 0xf0f3f0;
	// depths: the sky, far land, the fog-filled hollow, the concrete, the meadow (nearer is larger in each)
	var Z_SKY = 1, Z_FAR = 4;
	function sx(X, D) { return VX + X * F / D; }
	function sy(H, D) { return HZ - (H - EYE) * F / D; }
	// the meadow falls away from us into a broad hollow, which rises again far off
	function G(D) { return D < 6 ? -D * 0.01 : D < 60 ? -0.06 - (D - 6) * 0.12 : D < 400 ? -6.54 : -6.54 + Math.min(4, (D - 400) * 0.008); }
	function groundY(D) { return HZ + (EYE - G(D)) * F / D; }
	function rowD(y) {
		var a = 1, b = 20000, m, k, yy = y + 0.5;
		if (groundY(b) > yy) { return b; }
		for (k = 0; k < 36; k++) { m = Math.sqrt(a * b); if (groundY(m) > yy) { a = m; } else { b = m; } }
		return Math.sqrt(a * b);
	}
	var FOGTOP = -3.2;
	function zHollow(D) { return clamp(Math.round(20 - 3 * Math.log(D / 30)), 10, 20); }
	function zCon(D) { return clamp(Math.round(62 - 9 * Math.log(D / 15)), 30, 62); }
	function zMeadow(D) { return clamp(Math.round(200 - 34 * Math.log(D)), 70, 200); }
	function haze(c, D) { return mix(c, HAZE, clamp(1 - Math.exp(-D / 330), 0, 0.82)); }

	// ---------------------------------------------------------------- bake-time bookkeeping
	// Every surface that can take a cloud's shadow records, per pixel, where it is on the cloud's path (u along it, p
	// across it, both in metres); dist holds the nearest distance painted so far so the concrete can be painted in any order.
	var TX = 0.34, TD = 0.94;
	function book(P, S) {
		var n = AW * (P.bot - P.top);
		S.su = new Uint16Array(n); S.sp = new Uint16Array(n); S.dist = new Float32Array(n);
		S.su.fill(65535); S.dist.fill(1e9);
		// spots in the seams of the lane and the slip road where the moving grass will grow: [x, y, distance, depth, ...]
		S.roots = []; S.rroots = [];
	}
	function mark(P, S, x, y, d, X, H, D) {
		var i = (y - P.top) * AW + x, Xc, Dc, u, p;
		if (x < 0 || x >= AW || y < P.top || y >= P.bot || d > S.dist[i]) { return false; }
		S.dist[i] = d;
		Xc = X + 0.76 * H; Dc = D + 0.58 * H;
		u = Xc * TX + Dc * TD; p = -Xc * TD + Dc * TX;
		S.su[i] = clamp(Math.round((u + 100) * 40), 0, 65000); S.sp[i] = clamp(Math.round((p + 700) * 40), 0, 65000);
		return true;
	}
	function unmark(P, S, x, y) { var i = (y - P.top) * AW + x; S.su[i] = 65535; }

	// ---------------------------------------------------------------- sky and far land
	function sky(P, S) {
		P.z = Z_SKY;
		book(P, S);
		A.sky(P, [[0, 0x3f7bc6], [0.45, 0x6fa3dc], [0.82, 0xa7c9e6], [1, 0xcfe1ec]], HZ, 0x2d63ae);
		// a haze of high thin cloud along the top
		A.strata(P, 30, 300, 22, 0x8fb6e0, 2, 11, 0.4);
		A.strata(P, 260, 470, 48, 0x9cc0e4, 2, 13, 0.35);
	}
	function far(P, S) {
		var x, y, k, h, c;
		P.z = Z_FAR;
		// far hills, then a long line of woods and a far town in the haze
		A.ridge(P, { y: HZ - 2, amp: 7, len: 90, seed: 5, lit: 0xa9c2d6, shade: 0x9fb8cf, bottom: HZ + 2, skew: 0.4 });
		for (k = 0; k < 14; k++) {
			x = 18 + k * 7 + (hash(k, 1, 3) * 4 | 0); h = 3 + (hash(k, 2, 3) * 9 | 0);
			P.rect(x, HZ - 2 - h, 4 + (hash(k, 3, 3) * 3 | 0), h, 0xa3bbd0);
		}
		P.rect(64, HZ - 19, 2, 8, 0xa3bbd0); P.rect(63, HZ - 21, 4, 2, 0xa3bbd0);
		A.treeline(P, HZ + 1, { x0: -8, x1: 488, h: 5, col: 0x93ae9e, kind: "mixed", seed: 7, fill: 1, gap: 0.2 });
		P.wash(0, HZ - 14, AW, 16, 0xcfe1ec, 0.5, 0);
	}

	// ---------------------------------------------------------------- the meadow
	var MEAD = [0x4f7a3a, 0x6a9640, 0x86aa48, 0xa7bf5e, 0xc4c070];
	var FLOW = [0xd8463a, 0x5a7ad8, 0xf4f2e8, 0xf0d040, 0xd88aa8];
	// the rabbits keep a patch of turf short round their warren: below 1 inside it
	function lawn(X, D) { var a = (X + 2.6) / 1.9, b = (D - 6.4) / 0.95; return Math.sqrt(a * a + b * b) + (noise(X * 1.3, D * 1.3, 77) - 0.5) * 0.3; }
	function meadowCol(X, D, x, y) {
		var n = fbm(X * 0.06, D * 0.07, 3, 11), m = fbm(X * 0.5, D * 0.5, 2, 13), c, k, f;
		k = n > 0.62 ? 3 : n > 0.5 ? 2 : n > 0.4 ? 1 : 0;
		if (m > 0.66 && k < 3) { k++; } else if (m < 0.3 && k > 0) { k--; }
		if (fbm(X * 0.02 + 4, D * 0.03, 2, 17) > 0.64 && k > 1) { k = 4; }
		// texture of blades near us, where a metre is many pixels: short upright strokes, dark between them
		if (D < 14) {
			f = hash(x, ((y + hash(x, 0, 5) * 9) / (D < 5 ? 4 : 2)) | 0, 3);
			if (f < 0.3) { k = Math.max(0, k - 1); } else if (f > 0.86) { k = Math.min(4, k + 1); }
			if (D < 5 && f < 0.12) { k = 0; }
		}
		if (lawn(X, D) < 1.05) { k = hash(x, y >> 1, 9) < 0.1 ? 2 : 3; }
		c = MEAD[k];
		// far off the drifts of flowers go on, too small to draw as heads
		if (D > 11 && D < 80) {
			f = hash(x, y, 21); k = drift(X, D);
			if (k >= 0 && f < 0.3 * (1 - D / 95)) { c = FLOW[k]; }
			else if (k < 0 && f < 0.003) { c = FLOW[1]; }
		}
		return c;
	}
	// which flower has this part of the meadow: poppies in patches, daisies in long runs across the slope, buttercups,
	// clover; or -1, plain grass
	function drift(X, D) {
		// (the sizes are in metres, so the patches shrink with distance like everything else)
		if (fbm(X * 0.3, D * 0.42, 2, 101) > 0.59) { return 0; }
		if (fbm(X * 0.08, D * 0.85, 2, 103) > 0.6) { return 2; }
		if (fbm(X * 0.24, D * 0.34, 2, 105) > 0.63) { return 3; }
		if (fbm(X * 0.36, D * 0.48, 2, 107) > 0.64) { return 4; }
		return -1;
	}
	function ground(y0, y1) {
		return function (P, S) {
			var ya = Math.max(HZ, y0), yb = Math.min(P.bot, y1), y, RD;
			if (yb <= ya) { return; }
			P.z = Z_FAR;
			if (!S.rd) { S.rd = new Float32Array(P.bot - P.top); for (y = Math.max(P.top, HZ); y < P.bot; y++) { S.rd[y - P.top] = rowD(y); } }
			RD = S.rd;
			P.rect(0, ya, AW, yb - ya, function (x, y2) {
				var D = RD[y2 - P.top], X = (x + 0.5 - VX) * D / F, H = G(D), c;
				if (!mark(P, S, x, y2, D, X, H, D)) { return -1; }
				if (D > 300) { return haze(fbm(X * 0.01, D * 0.01, 2, 5) > 0.5 ? 0x7f9f60 : 0x6f9258, D); }
				c = meadowCol(X, D, x, y2);
				// the floor of the hollow lies under the fog
				if (H < FOGTOP) { c = mix(c, FOGC, clamp((FOGTOP - H) / 4.5, 0, 0.5)); }
				return haze(c, D);
			});
			P.depth(0, ya, AW, yb - ya, function (x, y2) { var D = RD[y2 - P.top]; return D > 300 ? Z_FAR : G(D) < FOGTOP ? zHollow(D) : zMeadow(D); });
		};
	}
	// the old lane across the slope, near us: cracked asphalt, grass in every seam, the meadow eating its edges
	var LN0 = 7.6, LN1 = 10.4;
	function lane(P, S) {
		var ya = Math.floor(groundY(LN1)), yb = Math.ceil(groundY(LN0)), RD = S.rd, y, yl = ya, ye = ya, best = 1e9, best2 = 1e9;
		// the rows nearest the centre line and the line along the near edge
		for (y = ya; y <= yb; y++) {
			if (Math.abs(RD[y - P.top] - 9.02) < best) { best = Math.abs(RD[y - P.top] - 9.02); yl = y; }
			if (Math.abs(RD[y - P.top] - 7.95) < best2) { best2 = Math.abs(RD[y - P.top] - 7.95); ye = y; }
		}
		for (y = ya; y <= yb; y++) {
			// each row keeps the ground's own depth under the asphalt
			P.z = zMeadow(RD[y - P.top]);
			P.rect(0, y, AW, 1, function (x, y2) {
				var D = RD[y2 - P.top], X = (x + 0.5 - VX) * D / F, e, c, n, seam = false;
				if (D < LN0 || D > LN1) { return -1; }
				e = Math.min(D - LN0, LN1 - D) + (fbm(X * 0.6, 1, 2, 31) - 0.5) * 0.9;
				if (e < 0.05) { return -1; }
				if (!mark(P, S, x, y2, D, X, G(D), D)) { return -1; }
				n = fbm(X * 0.9, D * 2.2, 3, 33);
				c = n > 0.6 ? 0x948f82 : n < 0.38 ? 0x6e6c66 : 0x817d72;
				// cracks, patches of moss, the faded dashes of the centre line
				if (Math.abs(fbm(X * 0.35, D * 1.4, 3, 35) - 0.5) < 0.018) { c = 0x4a5a36; seam = true; }
				if (Math.abs(fbm(X * 0.8 + 9, D * 3, 2, 37) - 0.5) < 0.012) { c = 0x55663c; seam = true; }
				if (fbm(X * 1.4, D * 4, 2, 39) > 0.7) { c = 0x7a8c4a; seam = true; }
				if (y2 === yl && ((X / 4.5) - Math.floor(X / 4.5)) < 0.45 && fbm(X, 3, 2, 41) > 0.38) { c = 0xd8d2b4; seam = false; }
				if (y2 === ye && fbm(X * 0.5, 5, 2, 47) > 0.44 && hash(x, y2, 49) < 0.85) { c = 0xc8c2a4; seam = false; }
				if (e < 0.35 && hash(x, y2, 43) < 0.5) { c = MEAD[1]; seam = true; }
				// some of the seams are where the moving grass grows: [x, y, distance, depth]
				if (seam && hash(x, y2, 45) < 0.07) { S.roots.push(x, y2, D, P.z); }
				return c;
			});
		}
	}

	// ---------------------------------------------------------------- the concrete
	// A deck: a centreline through control points [X, D, H] (H: the road surface), its width, girder depth and parapet.
	var DECKS = [
		{ name: "far", w: 12, t: 2.2, par: 1.1, pts: [[30, 236, 14], [120, 244, 14], [220, 262, 14], [330, 290, 14]], pier: 40 },
		{ name: "mid", w: 13, t: 2.0, par: 1.1, pts: [[-200, 118, 9.6], [-110, 102, 9.6], [-40, 95, 9.6], [20, 95, 9.6], [80, 101, 9.6], [170, 116, 9.6]], pier: 34 },
		{ name: "ramp", w: 9, t: 1.5, par: 1.0, pts: [[22, 9, -0.3], [16, 13, -0.62], [14, 22, -0.4], [10, 34, 1.2], [2, 48, 3.4], [-10, 64, 6.2], [-24, 81, 8.4], [-38, 94, 9.6]], pier: 15, rampTo: 26 },
		{ name: "high", w: 14, t: 2.6, par: 1.2, pts: [[80, 14, 20], [44, 28, 20], [16, 44, 20], [-8, 62, 20], [-40, 90, 20], [-90, 130, 20], [-160, 180, 20], [-270, 240, 20]], pier: 34 }
	];
	// points along a Catmull-Rom spline through the control points, every step metres or so
	function spline(pts, step) {
		var out = [], k, j, n, p0, p1, p2, p3, t, t2, t3, q, len;
		for (k = 0; k < pts.length - 1; k++) {
			p0 = pts[Math.max(0, k - 1)]; p1 = pts[k]; p2 = pts[k + 1]; p3 = pts[Math.min(pts.length - 1, k + 2)];
			len = Math.sqrt((p2[0] - p1[0]) * (p2[0] - p1[0]) + (p2[1] - p1[1]) * (p2[1] - p1[1]));
			n = Math.max(2, Math.ceil(len / step));
			for (j = 0; j < n; j++) {
				t = j / n; t2 = t * t; t3 = t2 * t; q = [];
				q.push(0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3));
				q.push(0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3));
				q.push(0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3));
				out.push(q);
			}
		}
		out.push(pts[pts.length - 1].slice());
		return out;
	}
	// concrete in light k (-1 deep shade .. 1 full sun), in four flat steps
	var CON = [0x667082, 0x838c9c, 0xa2a6ab, 0xbebdb4, 0xd8d5c8];
	// weathered concrete: the same light, dirtier
	var COND = [0x5e6474, 0x777c84, 0x91928e, 0xa8a698, 0xbebaa8];
	function dirty(k) { return COND[clamp(Math.round((k + 1) * 2), 0, 4)]; }
	function conc(k) { return CON[clamp(Math.round((k + 1) * 2), 0, 4)]; }
	function lit(nx, ny, nd) { return nx * LX + ny * LY + nd * LD; }
	// a filled quad of four screen points whose every pixel is tested against what is nearer and recorded for shadows;
	// col(x, y, f) gets f, how far across the quad from its first edge to its second (0..1), for streaks and bands
	function quad(P, S, q, d, z, X, H, D, col) {
		P.z = z;
		P.poly(q, function (x, y) {
			if (!mark(P, S, x, y, d, X, H, D)) { return -1; }
			return col(x, y);
		});
	}
	// rows of a vertical face between its top edge (ax, ay)-(bx, by) and bottom edge (ax, ay2)-(bx, by2)
	function face(P, S, ax, ay, ay2, bx, by, by2, d, z, X, H0, H1, D, col) {
		var x, xa = Math.max(0, Math.round(Math.min(ax, bx))), xb = Math.min(AW - 1, Math.round(Math.max(ax, bx))), t, yt, yb, y, v, H, y0, y1;
		P.z = z;
		for (x = xa; x <= xb; x++) {
			t = Math.abs(bx - ax) < 0.5 ? 0.5 : clamp((x + 0.5 - ax) / (bx - ax), 0, 1);
			yt = ay + (by - ay) * t; yb = ay2 + (by2 - ay2) * t;
			y0 = Math.max(P.top, Math.round(yt)); y1 = Math.min(P.bot, Math.round(yb));
			for (y = y0; y < y1; y++) {
				v = (y + 0.5 - yt) / Math.max(0.5, yb - yt); H = H1 + (H0 - H1) * v;
				if (!mark(P, S, x, y, d, X, H, D)) { continue; }
				P.px(x, y, col(x, y, v, t));
			}
		}
	}
	function deckSegs(P, S, dk) {
		var pts = spline(dk.pts, 2.2), k, a, b, tx, td, l, nx, nd, side, eX, eD, cam, out = [], H;
		for (k = 0; k < pts.length - 1; k++) {
			a = pts[k]; b = pts[k + 1];
			tx = b[0] - a[0]; td = b[1] - a[1]; l = Math.sqrt(tx * tx + td * td) || 1; tx /= l; td /= l;
			nx = -td; nd = tx;
			out.push({ a: a, b: b, nx: nx, nd: nd, s: k * 2.2, d: (a[1] + b[1]) / 2, X: (a[0] + b[0]) / 2, H: (a[2] + b[2]) / 2 });
		}
		return out;
	}
	// paint one stretch of a deck: underside, the face toward us, and (where it is below the eye) its road and parapets
	function deckSeg(P, S, dk, g) {
		var a = g.a, b = g.b, hw = dk.w / 2, d = g.d, z = zCon(d), side, sgn, ex0, ed0, ex1, ed1, cam, k, nlit, top0, top1, bot0, bot1, pt0, pt1;
		var P0, P1, P2, P3, q, ax, bx, ay, by, ay2, by2, col;
		if (a[1] < 4 || b[1] < 4) { return; }
		// each stretch reaches a little into the next so no sky shows through the joins
		b = [b[0] + (b[0] - a[0]) * 0.18, b[1] + (b[1] - a[1]) * 0.18, b[2] + (b[2] - a[2]) * 0.18];
		// the underside
		if (Math.min(a[2], b[2]) - dk.t > EYE) {
			q = [sx(a[0] + g.nx * hw, a[1] + g.nd * hw), sy(a[2] - dk.t, a[1] + g.nd * hw), sx(b[0] + g.nx * hw, b[1] + g.nd * hw), sy(b[2] - dk.t, b[1] + g.nd * hw),
				sx(b[0] - g.nx * hw, b[1] - g.nd * hw), sy(b[2] - dk.t, b[1] - g.nd * hw), sx(a[0] - g.nx * hw, a[1] - g.nd * hw), sy(a[2] - dk.t, a[1] - g.nd * hw)];
			quad(P, S, q, d + 0.4, z, g.X, g.H - dk.t, d, function (x, y) {
				// shade, warmed by light thrown up off the meadow
				var c = fbm(x / 14, y / 5, 2, 5) > 0.6 ? 0x7a7c80 : 0x6d7584;
				if (((g.s / 30) % 1) < 0.04) { c = 0x5a6272; }
				return haze(c, d);
			});
			// the beams along the underside, each with a lit edge and a dark one
			for (k = -1; k <= 1; k++) {
				ax = a[0] + g.nx * hw * k * 0.55; ay = a[1] + g.nd * hw * k * 0.55; bx = b[0] + g.nx * hw * k * 0.55; by = b[1] + g.nd * hw * k * 0.55;
				P.z = z;
				P.line(sx(ax, ay), sy(a[2] - dk.t - 0.35, ay), sx(bx, by), sy(b[2] - dk.t - 0.35, by), (function (dd) { return function (x, y) { return mark(P, S, x, y, dd, g.X, g.H - dk.t, d) ? haze(0x5c6474, d) : -1; }; })(d + 0.3), 1);
				P.line(sx(ax, ay), sy(a[2] - dk.t - 0.35, ay) - 1, sx(bx, by), sy(b[2] - dk.t - 0.35, by) - 1, (function (dd) { return function (x, y) { return mark(P, S, x, y, dd, g.X, g.H - dk.t, d) ? haze(0x8a8c88, d) : -1; }; })(d + 0.31), 1);
			}
		}
		// the road and the far parapet, where we look down on them
		if (Math.max(a[2], b[2]) < EYE + 0.2) {
			q = [sx(a[0] + g.nx * hw, a[1] + g.nd * hw), sy(a[2], a[1] + g.nd * hw), sx(b[0] + g.nx * hw, b[1] + g.nd * hw), sy(b[2], b[1] + g.nd * hw),
				sx(b[0] - g.nx * hw, b[1] - g.nd * hw), sy(b[2], b[1] - g.nd * hw), sx(a[0] - g.nx * hw, a[1] - g.nd * hw), sy(a[2], a[1] - g.nd * hw)];
			quad(P, S, q, d + 0.2, z, g.X, g.H, d, function (x, y) {
				var D = d, X2 = (x + 0.5 - VX) * D / F, n = fbm(x / 5, y / 2, 3, 61 + (g.s | 0) % 7), c;
				c = n > 0.6 ? 0x9a958a : n < 0.4 ? 0x77746c : 0x878377;
				// grass in the seams and cracks, moss in the wheel ruts, a birch seedling here and there
				if (fbm(x / 7, y / 2.5, 3, 67) > 0.63) { c = 0x7a964a; }
				if (Math.abs(fbm(x / 14, y / 5, 3, 69) - 0.5) < 0.02) { c = 0x4e6a34; }
				if (((g.s / 9) % 1) < 0.06 && hash(x, y, 7) < 0.7) { c = 0x5f7d3a; }
				// grass that moves grows from some of the seams
				if (c !== 0x9a958a && c !== 0x77746c && c !== 0x878377 && hash(x, y, 71) < 0.1) { S.rroots.push(x, y, d + 0.2, z); }
				return haze(c, d);
			});
			// lane markings: a faded dashed line down the middle
			if (((g.s / 9) % 1) < 0.45) {
				P.z = z;
				P.line(sx(a[0], a[1]), sy(a[2] + 0.01, a[1]), sx(b[0], b[1]), sy(b[2] + 0.01, b[1]), function (x, y) { return hash(x, y, 9) < 0.3 ? -1 : 0xc9c4ac; }, Math.max(1, Math.round(0.14 * F / d)));
			}
		}
		// the faces of the deck: the one toward us, and, when we look down on the road, the inside of the far parapet
		for (k = 0; k < 2; k++) {
			sgn = k ? -1 : 1;
			ex0 = a[0] + g.nx * hw * sgn; ed0 = a[1] + g.nd * hw * sgn; ex1 = b[0] + g.nx * hw * sgn; ed1 = b[1] + g.nd * hw * sgn;
			cam = -(g.nx * sgn) * (ex0 + ex1) / 2 - (g.nd * sgn) * (ed0 + ed1) / 2;
			nlit = lit(g.nx * sgn, 0, g.nd * sgn);
			if (cam > 0) {
				// the outside face: parapet, the slab edge, the girder
				top0 = a[2] + dk.par; top1 = b[2] + dk.par; bot0 = a[2] - dk.t; bot1 = b[2] - dk.t;
				face(P, S, sx(ex0, ed0), sy(top0, ed0), sy(bot0, ed0), sx(ex1, ed1), sy(top1, ed1), sy(bot1, ed1), d - 0.3, z, g.X, bot0, top0, d, (function (nl, s0) {
					return function (x, y, v, t) {
						var H = (dk.par + dk.t) * (1 - v), c, st;
						c = conc(nl * 1.3 + 0.1);
						if (H > dk.t + dk.par - 0.18) { c = conc(nl * 1.3 + 0.7); }
						else if (H > dk.t - 0.12 && H < dk.t + 0.08) { c = conc(nl * 1.3 - 0.9); }
						else if (H < 0.18) { c = conc(nl * 1.3 - 0.6); }
						// stains run down from the parapet, rust from the drains and the joints
						st = hash(x, 1, dk.pier);
						if (H < dk.t && fbm(x / 6, y / 9, 2, dk.pier + 5) > 0.58) { c = dirty(nl * 1.3 + 0.1); }
						if (H < dk.t * 0.45) { c = dirty(nl * 1.3 - 0.2); }
						if (H < dk.t && st < 0.42 && v < 0.3 + st * 1.4) { c = st < 0.12 ? conc(nl * 1.3 - 0.9) : dirty(nl * 1.3 - 0.4); }
						if (((s0 + t * 2.2) % 23) < 0.7 && H < dk.t) { c = H < dk.t * 0.5 ? 0x8a5c42 : 0x9e7454; }
						if (((s0 + t * 2.2) % 30) < 0.25) { c = conc(-1); }
						// grass hanging over the coping
						if (H > dk.par + dk.t - 0.5 && fbm(x / 4, 2, 2, dk.pier + 3) > 0.6 && hash(x, y, 4) < 0.6) { c = hash(x, 5, 6) < 0.5 ? 0x6e9a3e : 0x8aae4a; }
						return haze(c, d);
					};
				})(nlit, g.s));
			} else if (Math.max(a[2], b[2]) < EYE + 0.2) {
				face(P, S, sx(ex0, ed0), sy(a[2] + dk.par, ed0), sy(a[2], ed0), sx(ex1, ed1), sy(b[2] + dk.par, ed1), sy(b[2], ed1), d + 0.1, z, g.X, g.H, g.H + dk.par, d, (function (nl) {
					return function (x, y, v) { var c = conc(-nl * 1.2); if (v < 0.15) { c = conc(0.8); } if (fbm(x / 3, y / 2, 2, 71) > 0.62) { c = 0x7a964a; } return haze(c, d); };
				})(nlit));
			}
		}
	}
	// a pier: a square column from the ground to a cap under the deck
	function pier(P, S, X, D, Htop, w, cap, seed) {
		var Hb = G(D) - 0.5, x0 = sx(X - w / 2, D - w / 2), x1 = sx(X + w / 2, D - w / 2), d = D;
		box(P, S, X - w / 2, X + w / 2, Hb, Htop - 1.5, D - w / 2, D + w / 2, d, function (f, X2, H, D2, x, y) {
			var k = f === 0 ? lit(0, 0, -1) : f === 1 ? (X2 < X ? lit(-1, 0, 0) : lit(1, 0, 0)) : -0.8, c, ivy, v = (H - Hb) / (Htop - Hb);
			c = conc(k * 1.4);
			// streaks of rain down the faces, rust bleeding from the bearings under the cap, ivy climbing from the foot
			if (fbm(x / 5, y / 14, 2, seed) > 0.57) { c = dirty(k * 1.4); }
			if (hash(x, 2, seed) < 0.3 && v > 0.35 + hash(x, 3, seed) * 0.45) { c = dirty(k * 1.4 - 0.5); }
			// a tide line of grime where the fog sits most mornings
			if (H < FOGTOP + 1.2 && H > FOGTOP - 0.6) { c = dirty(k * 1.4 - 0.7); }
			if (v > 0.82 && hash(x, 4, seed) < 0.35 && f !== 2) { c = v > 0.92 ? 0x8a5c42 : 0x9e7a5c; }
			ivy = fbm(x / 4, y / 4, 3, seed) + (0.3 - v) * 1.8;
			if (ivy > 0.72 && f !== 2) { c = ivy > 0.9 ? 0x3e5e34 : hash(x, y, 5) < 0.4 ? 0x5e8a3e : 0x4c7438; }
			if (H < FOGTOP) { c = mix(c, FOGC, clamp((FOGTOP - H) / 4.5, 0, 0.5)); }
			return haze(c, D2);
		});
		// the hammerhead cap
		box(P, S, X - cap / 2, X + cap / 2, Htop - 1.6, Htop - 0.02, D - w * 0.7, D + w * 0.7, d - 0.1, function (f, X2, H, D2, x) {
			var k = f === 0 ? lit(0, 0, -1) : f === 1 ? (X2 < X ? lit(-1, 0, 0) : lit(1, 0, 0)) : -0.9, c = conc(k * 1.4);
			if (f !== 2 && H < Htop - 1.35) { c = conc(k * 1.4 - 0.6); }
			if (f !== 2 && hash(x, 9, seed) < 0.2) { c = 0x8a6a52; }
			return haze(c, D2);
		});
	}
	// A box seen from the eye, its faces shaded by col(face, X, H, D, x, y): 0 the end facing us, 1 a side, 2 top or underside.
	function box(P, S, X0, X1, H0, H1, D0, D1, d, col) {
		var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i, X, H, D, cx, cy;
		for (i = 0; i < 8; i++) { X = i & 1 ? X1 : X0; H = i & 2 ? H1 : H0; D = i & 4 ? D1 : D0; cx = sx(X, D); cy = sy(H, D); x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy); }
		P.z = zCon(d);
		P.rect(Math.floor(x0), Math.floor(y0), Math.ceil(x1) - Math.floor(x0) + 1, Math.ceil(y1) - Math.floor(y0) + 1, function (x, y) {
			var a = (x + 0.5 - VX) / F, b = -(y + 0.5 - HZ) / F, best = 1e9, fc = -1, D2, X2, H2, Xs, Ht;
			X2 = a * D0; H2 = EYE + b * D0; if (X2 >= X0 && X2 <= X1 && H2 >= H0 && H2 <= H1) { best = D0; fc = 0; }
			Xs = X0 > 0 ? X0 : X1 < 0 ? X1 : null;
			if (Xs !== null && Math.abs(a) > 1e-6) { D2 = Xs / a; H2 = EYE + b * D2; if (D2 >= D0 && D2 <= D1 && H2 >= H0 && H2 <= H1 && D2 < best) { best = D2; fc = 1; } }
			Ht = H1 < EYE ? H1 : H0 > EYE ? H0 : null;
			if (Ht !== null && Math.abs(b) > 1e-6) { D2 = (Ht - EYE) / b; X2 = a * D2; if (D2 >= D0 && D2 <= D1 && X2 >= X0 && X2 <= X1 && D2 < best) { best = D2; fc = 2; } }
			if (fc < 0) { return -1; }
			X2 = a * best; H2 = EYE + b * best;
			if (!mark(P, S, x, y, d + (fc === 2 ? 0.05 : 0), X2, H2, best)) { return -1; }
			return col(fc, X2, H2, best, x, y);
		});
	}
	// split every deck into stretches and piers, sorted far to near, painted a share at a time
	function plan(P, S) {
		var k, j, dk, segs, list = [], g, acc;
		for (k = 0; k < DECKS.length; k++) {
			dk = DECKS[k]; segs = deckSegs(P, S, dk); acc = dk.pier * 0.5;
			for (j = 0; j < segs.length; j++) {
				g = segs[j]; list.push({ d: g.d, dk: dk, g: g });
				// a pier wherever the deck stands high enough above the ground
				if (g.s >= acc && g.H - G(g.d) > 5) { acc = g.s + dk.pier; list.push({ d: g.d + 0.5, dk: dk, pier: [g.X, g.d, g.H - dk.t, dk.name === "ramp" ? 1.6 : 2.6, dk.w * 0.62, 50 + j] }); }
			}
		}
		list.sort(function (a, b) { return b.d - a.d; });
		S.plan = list;
	}
	function concrete(part, of) {
		return function (P, S) {
			var list = S.plan, n = list.length, a = Math.floor(n * part / of), b = Math.floor(n * (part + 1) / of), k, e;
			for (k = a; k < b; k++) {
				e = list[k];
				if (e.pier) { pier(P, S, e.pier[0], e.pier[1], e.pier[2], e.pier[3], e.pier[4], e.pier[5]); }
				else { deckSeg(P, S, e.dk, e.g); }
			}
		};
	}

	// ---------------------------------------------------------------- things on the slip road
	function gantry(P, S) {
		// a sign gantry over the slip road, its panels faded nearly blank
		var D = 31, Xa = 4.8, Xb = 16.4, Hb = G(D) + 0.2, Hr = 0.7, Ht = 7.6, k, x, y, pts, nx, ny, nw;
		P.z = zCon(D);
		for (k = 0; k < 2; k++) {
			x = k ? Xb : Xa;
			box(P, S, x - 0.22, x + 0.22, Hr, Ht, D - 0.22, D + 0.22, D - 0.6, function (f, X2, H, D2, px, py) {
				var c = conc(f === 1 && X2 < x ? 0.2 : f === 0 ? -0.1 : -0.6);
				// rust running down from the bolts at the foot of the beam
				if (H > Ht - 1.6 && H < Ht - 0.9 && hash(px, 3, 87) < 0.4) { c = 0x8a5c42; }
				return haze(c, D2);
			});
		}
		box(P, S, Xa - 0.3, Xb + 0.3, Ht - 0.9, Ht, D - 0.3, D + 0.3, D - 0.6, function (f, X2, H, D2, px, py) { var c = conc(f === 2 ? 0.5 : -0.2); if ((px + py) % 3 === 0) { c = conc(-0.8); } if (f === 0 && H < Ht - 0.75 && hash(px, 5, 89) < 0.18) { c = 0x9a6a4a; } return haze(c, D2); });
		for (k = 0; k < 2; k++) {
			(function (k2) {
				var X0 = Xa + 0.8 + k2 * 5.4, X1 = Xa + 5.0 + k2 * 5.4, H0 = Ht - 3.0, H1 = Ht - 0.95;
				box(P, S, X0, X1, H0, H1, D - 0.75, D - 0.62, D - 0.8, function (f, X2, H, D2, px, py) {
					var c = f === 0 ? 0x587e72 : 0x4c6a62, u = (X2 - X0) / (X1 - X0), v = (H1 - H) / (H1 - H0), cu, cv, gx, gy, g;
					if (f !== 0) { return haze(c, D2); }
					if (v < 0.06 || v > 0.94 || u < 0.03 || u > 0.97) { return haze(0xa8b4aa, D2); }
					// the ghost of the lettering: two lines of worn letters on one, a big arrow on the other
					if (k2 === 0) {
						cu = (u - 0.1) / 0.8 * 7; cv = v < 0.5 ? (v - 0.16) / 0.26 : (v - 0.56) / 0.26;
						if (cu >= 0 && cu < 7 && cv >= 0 && cv < 1) {
							gx = Math.floor((cu - Math.floor(cu)) * 4); gy = Math.floor(cv * 5);
							g = GLYPH[(hash(Math.floor(cu), v < 0.5 ? 1 : 2, 91) * GLYPH.length) | 0];
							if (gx < 3 && (g >> (gy * 3 + gx)) & 1 && hash(px, py, 93) < 0.7) { c = 0x7e9e90; }
						}
					} else {
						cu = (u - 0.62) / 0.3; cv = (v - 0.14) / 0.74;
						if (cv >= 0 && cv < 1 && ((cv < 0.6 && Math.abs(cu - 0.5) < 0.16) || (cv >= 0.6 && Math.abs(cu - 0.5) < (1 - cv) * 1.3)) && hash(px, py, 95) < 0.75) { c = 0x7e9e90; }
						cu = (u - 0.08) / 0.48; cv = (v - 0.3) / 0.22;
						if (cu >= 0 && cu < 1 && cv >= 0 && cv < 1 && hash(Math.floor(cu * 12), Math.floor(cv * 3), 97) < 0.5 && hash(px, py, 99) < 0.6) { c = 0x749486; }
					}
					// weather: pale streaks washed down, rust bleeding from the bolts in the top corners
					if (fbm(px / 4, py / 3, 2, 81 + k2) > 0.62) { c = 0x7c9c8e; }
					if ((u < 0.09 || u > 0.91) && v > 0.08 && v < 0.08 + hash(px, 7, 85 + k2) * 0.7) { c = v < 0.2 ? 0x8a5c42 : 0x8a7058; }
					return haze(c, D2);
				});
			})(k);
		}
		// a jackdaws' nest of sticks on the top of the beam near the left post
		nx = sx(Xa + 0.9, D - 0.2); ny = sy(Ht, D - 0.2); nw = 0.7 * F / D;
		P.z = zCon(D) + 1;
		P.ellipse(nx, ny - 1, nw * 0.8, nw * 0.35, haze(0x5a4a38, D));
		P.line(nx - nw, ny - 1, nx + nw * 0.6, ny - 2, haze(0x7a6448, D), 1);
		P.line(nx - nw * 0.4, ny - 2, nx + nw, ny - 1, haze(0x6a5640, D), 1);
		P.px(nx + nw * 0.2, ny - 3, haze(0x8a7458, D));
	}
	// tiny worn letters, three by five, a bit for each pixel from the top left
	var GLYPH = [0x7b6f, 0x75d7, 0x7927, 0x7d7f, 0x4bed, 0x5bb7, 0x7a4f, 0x2492, 0x69f6, 0x2ed2, 0x7cf7, 0x5f7d];
	function lamp(P, S) {
		// a lamp post on the slip road's parapet, leaning out over the meadow
		var D = 23, X = 9.0, x0 = sx(X, D), y0 = sy(-0.2, D), x1 = sx(X - 0.9, D), y1 = sy(8.0, D), L = P.layer(Math.floor(x1) - 24, Math.floor(y1) - 8, 50, Math.ceil(y0 - y1) + 12);
		L.line(x0, y0, x1, y1, 0x9ea2a6, 2);
		L.line(x0 - 1, y0, x1 - 1, y1, 0xd2d2ca, 1);
		L.curve([x1, y1, x1 - 2, y1 - 4, x1 - 9, y1 - 4], 0x9ea2a6, 1);
		// the head has come loose and hangs nose down from the arm, its glass long gone, a wire dangling out of it
		A.solid(L, [0x6f7889, 0xa9adb2, 0xe2dfd3], function (Q) { Q.poly([x1 - 10, y1 - 5, x1 - 8, y1 - 3, x1 - 12, y1 + 3, x1 - 16, y1 + 5, x1 - 17, y1 + 3, x1 - 14, y1 - 2], 1); }, { light: -1, ly: 1 });
		L.line(x1 - 15, y1 + 3, x1 - 11.5, y1 - 1, 0x3a3e44, 1);
		L.px(x1 - 14, y1 + 2, 0x2a2e34);
		L.curve([x1 - 13, y1 + 3, x1 - 13.6, y1 + 7, x1 - 12.4, y1 + 10, x1 - 13.2, y1 + 13], 0x3a3e44, 1);
		L.px(x1 - 9, y1 - 4, 0x8a5c42); L.px(x1 - 2, y1 - 3, 0x8a5c42);
		L.lock = true; L.rect(L.ox, L.oy, L.w, L.h, function (x, y) { return y > y1 + 6 && hash(x, y >> 2, 5) < 0.06 ? 0x8a5c42 : -1; }); L.lock = false;
		L.each(function (x, y) { if (!mark(P, S, x, y, D - 1, X, 4, D)) { L.m[(y - L.oy) * L.w + (x - L.ox)] = 0; } return -1; });
		P.z = zCon(D) + 4;
		P.put(L);
	}

	// ---------------------------------------------------------------- the near meadow
	function nearMeadow(P, S) {
		var r = PX.rng(91), k, D, X, x, y, hgt, c, f, s, j, cs = [0x3f6a34, 0x4f7a3a, 0x6a9640, 0x86aa48, 0xa7bf5e, 0xc4c070], list = [], e, bend, n, q;
		// every plant takes its own place on the cloud's path (and the nearest distance) with each pixel it paints
		var PC = { c: 0, X: 0, D: 0 };
		function pcol(px, py) { return mark(P, S, px, py, PC.D, PC.X, G(PC.D), PC.D) ? PC.c : -1; }
		function pc(col) { PC.c = col; return pcol; }
		// blades, stalks and flowers standing out of the grass, far ones first
		for (k = 0; k < 2600; k++) { D = 1.7 + Math.pow(r(), 0.7) * 12; X = (r() - 0.5) * 2 * D * (AW / 2 + 20) / F; list.push([D, X, r(), r(), r()]); }
		// the tall picture shows the meadow right at our feet: give it its own flowers
		if (P.bot > 290) { j = PX.rng(92); for (k = 0; k < 360; k++) { D = 1.5 + j() * 2.3; X = (j() - 0.5) * 2 * D * (AW / 2 + 20) / F; list.push([D, X, j(), j(), j()]); } }
		list.sort(function (a, b) { return b[0] - a[0]; });
		for (k = 0; k < list.length; k++) {
			e = list[k]; D = e[0]; X = e[1]; s = F / D;
			if (D > LN0 - 1.0 && D < LN1 + 0.3) { continue; }
			if (lawn(X, D) < 1) { continue; }
			x = sx(X, D); y = groundY(D);
			// a plant is left out only when even its head is below the picture
			if (y - 0.62 * s > P.bot || x < -20 || x > AW + 20) { continue; }
			P.z = zMeadow(D); PC.X = X; PC.D = D;
			j = drift(X, D);
			if (e[3] < 0.5) {
				// a blade of grass: dark at its foot, lighter at its tip
				hgt = (0.08 + e[2] * 0.22) * s; bend = (e[4] - 0.5) * hgt * 0.7;
				c = (e[4] * 3) | 0;
				P.line(x, y, x + bend * 0.3, y - hgt * 0.55, pc(cs[c]), s > 70 ? 2 : 1);
				P.line(x + bend * 0.3, y - hgt * 0.55, x + bend, y - hgt, pc(cs[c + 2]), 1);
				// inside a drift the flowers crowd: some blades have a flower beside them
				if (j < 0 || e[4] > 0.45) { continue; }
				X += (e[2] - 0.5) * 0.12; x = sx(X, D);
			}
			if (j < 0) {
				// between the drifts: now and then cornflowers in a three, otherwise a stalk gone to seed or just grass
				if (e[3] > 0.975) { j = 1; } else if (e[3] < 0.72) { j = 5; } else { continue; }
			}
			n = j === 1 ? 3 : 1;
			for (q = 0; q < n; q++) {
				hgt = (0.2 + e[2] * 0.35) * s * (q ? 0.8 + q * 0.1 : 1); bend = (e[4] - 0.5) * hgt * 0.3 + (q === 1 ? -0.05 : q === 2 ? 0.06 : 0) * s;
				P.line(x, y, x + bend, y - hgt, pc(cs[1 + ((e[4] * 2) | 0)]), s > 60 ? 2 : 1);
				if (j === 5) { P.line(x + bend, y - hgt, x + bend * 1.3, y - hgt - Math.max(1, 0.05 * s), pc(0xc8b878), Math.max(1, Math.round(0.012 * s))); }
				else { flower(P, x + bend, y - hgt, Math.max(0.6, (j === 0 ? 0.06 : 0.045) * s), j, pc); }
			}
		}
		// cow parsley along the bottom corners: tall stems with flat white heads
		for (k = 0; k < 9; k++) {
			D = 2.2 + r() * 2.2; X = (k < 5 ? -1 : 1) * (0.55 + r() * 0.4) * D * (AW / 2) / F;
			x = sx(X, D); y = groundY(D); s = F / D; hgt = (0.7 + r() * 0.35) * s;
			P.z = zMeadow(D) + 1; PC.X = X; PC.D = D;
			P.curve([x, y + 4, x + (r() - 0.5) * 6, y - hgt * 0.5, x + (r() - 0.5) * 8, y - hgt], pc(0x5f7f3e), Math.max(1, Math.round(0.012 * s)));
			umbel(P, x, y - hgt, 0.1 * s, r, pc);
		}
	}
	function umbel(P, x, y, w, r, pc) {
		var k, a, px, py, n = Math.round(6 + w * 0.6);
		for (k = 0; k < n; k++) {
			a = (k + 0.5) / n; px = x - w + a * 2 * w; py = y + Math.abs(a - 0.5) * w * 0.5;
			P.line(x, y + w * 0.5, px, py, pc(0x6e8a46), 1);
			P.ellipse(px, py - 0.5, Math.max(0.8, w * 0.16), Math.max(0.6, w * 0.1), pc(r() < 0.3 ? 0xd8d8c8 : 0xf6f4ea));
		}
	}
	function flower(P, x, y, r, j, pc) {
		var c = FLOW[j], cd = j === 0 ? 0x2a2420 : j === 2 ? 0xe8c040 : j === 1 ? 0x3a4a9a : j === 3 ? 0xc8a020 : 0xa8607c, hi = j === 0 ? 0xf0705a : j === 1 ? 0x8aa4f0 : j === 2 ? 0xffffff : j === 3 ? 0xfff090 : 0xf0b0c8, lo = j === 0 ? 0xa82a24 : j === 1 ? 0x3e58b0 : j === 2 ? 0xc8c8bc : j === 3 ? 0xc89a20 : 0xa8607c;
		if (r < 1.2) { P.px(x, y, pc(c)); return; }
		if (j === 0) {
			// a poppy is a cup: dark at its heart, lit on its upper edge
			P.ellipse(x, y, r * 1.1, r * 0.8, pc(c));
			P.ellipse(x + r * 0.2, y + r * 0.3, r * 0.7, r * 0.4, pc(lo));
			P.ellipse(x - r * 0.3, y - r * 0.35, r * 0.55, r * 0.3, pc(hi));
			if (r > 1.8) { P.ellipse(x, y - r * 0.1, Math.max(0.8, r * 0.28), Math.max(0.6, r * 0.22), pc(cd)); }
			return;
		}
		P.ellipse(x, y, r, r * 0.8, pc(c));
		P.ellipse(x + r * 0.2, y + r * 0.25, r * 0.6, r * 0.35, pc(lo));
		P.ellipse(x - r * 0.25, y - r * 0.3, r * 0.5, r * 0.35, pc(hi));
		if (r > 2) { P.ellipse(x, y + r * 0.05, Math.max(0.8, r * 0.3), Math.max(0.7, r * 0.25), pc(cd)); }
	}
	// the fog's base and a mound or two of the rabbits' warren
	function warren(P, S) {
		var k, D, X, x, y, w;
		for (k = 0; k < 2; k++) {
			D = 7.3 + k * 0.2; X = -4.1 + k * 3.2; x = sx(X, D); y = groundY(D); w = 0.4 * F / D;
			P.z = zMeadow(D);
			P.ellipse(x, y - 1, w, w * 0.3, 0x6e5a3e);
			P.ellipse(x - w * 0.2, y - 2, w * 0.6, w * 0.16, 0x8a7450);
			P.ellipse(x + w * 0.1, y, w * 0.34, w * 0.15, 0x2a221c);
		}
	}

	// ---------------------------------------------------------------- sprites
	// a towering cumulus: puffs stacked on a flat base, lit from the upper left
	function cumulus(P, w, h, seed) {
		var r = PX.rng(seed), Q = new PX.Surface(Math.ceil(w + h + 24), Math.ceil(h * 1.5 + 16), 0, 0), cx = (w + h + 24) / 2, base = Math.ceil(h * 1.5 + 10), puffs = [], k, n, u, pr, px, py, level, o;
		n = 6 + Math.floor(w / 18);
		for (k = 0; k < n; k++) {
			u = k / (n - 1) - 0.5;
			level = 1 - Math.abs(u) * 1.7;
			pr = h * (0.16 + 0.16 * Math.max(0, level)) * (0.8 + r() * 0.4);
			px = cx + u * w * 0.9; py = base - pr * 0.75;
			puffs.push([px, py, pr * 1.15, pr * 0.85]);
			// towers rise from the middle
			if (level > 0.15) {
				o = h * (0.3 + level * 0.55) * (0.7 + r() * 0.5);
				puffs.push([px + (r() - 0.5) * pr * 0.6, base - o, pr * (0.65 + r() * 0.3), pr * (0.62 + r() * 0.3)]);
				if (level > 0.5) { puffs.push([px + (r() - 0.6) * pr * 0.5, base - o - pr * 0.6, pr * 0.5, pr * 0.48]); }
			}
		}
		// every big puff is itself knobbly: smaller puffs round its upper edge
		n = puffs.length;
		for (k = 0; k < n; k++) {
			if (puffs[k][2] < 7) { continue; }
			for (o = 0; o < 4; o++) {
				u = -2.9 + o * 0.62 + (r() - 0.5) * 0.4; pr = puffs[k][2] * (0.3 + r() * 0.16);
				puffs.push([puffs[k][0] + Math.cos(u) * puffs[k][2] * 0.86, Math.min(base - pr, puffs[k][1] + Math.sin(u) * puffs[k][3] * 0.86), pr, pr * 0.9]);
			}
		}
		A.solid(Q, [0xa9b8cc, 0xdde5ee, 0xfbfbf8], function (L) { L.blobs(puffs, 1); L.eraser = true; L.rect(0, Math.round(base), L.w, 20, 1); L.eraser = false; }, { light: -1, ly: 1.4, hi: 3, lo: 4 });
		// the flat grey base and the shaded undersides of the puffs
		Q.lock = true;
		Q.rect(0, Math.round(base) - 3, Q.w, 3, function (x, y) { return y > base - 2 - (hash(x >> 1, 1, seed) < 0.4 ? 1 : 0) ? 0x9aa9be : 0xb9c6d6; });
		for (k = 0; k < puffs.length; k++) { Q.ellipse(puffs[k][0] - puffs[k][2] * 0.2, puffs[k][1] - puffs[k][3] * 0.35, puffs[k][2] * 0.55, puffs[k][3] * 0.45, 0xffffff); }
		Q.lock = false;
		return P.sprite(Q.trim());
	}
	var KES = { k: 0x3a2a20, b: 0xa8643a, B: 0xc88452, w: 0x6a4630, g: 0x7a8690, e: 0x1e1a18, t: 0x9a6a44 };
	var RAB = { b: 0x8c8070, B: 0xb2a690, d: 0x564a40, w: 0xf4f2ea, e: 0x1a1614, p: 0xc89080 };
	// a red fox seen from the side, facing right; pose 0..3 the trot, 4 stopped and looking at us
	function foxPose(Q, k) {
		var ph = k / 4 * 6.2832, legs = [[20.5, 0], [18.6, 3.1416], [10.5, 3.1416], [8.6, 0]], j, lx, fx, lift, look = k === 4, o = { light: -1, ly: 1, hi: 1, lo: 1 };
		var RU = [0x8a3e1c, 0xc0642c, 0xe08a4a], bob = look ? 0 : Math.abs(Math.sin(ph)) * 0.6;
		// legs behind the body first: black stockings
		for (j = 0; j < 4; j++) {
			lx = legs[j][0]; fx = look ? lx : lx + Math.sin(ph + legs[j][1]) * 2.2; lift = look ? 0 : Math.max(0, Math.cos(ph + legs[j][1])) * 1.4;
			Q.line(lx, 8 - bob, (lx + fx) / 2 + (j < 2 ? 0.6 : -0.6), 11 - lift * 0.5, j === 1 || j === 3 ? 0x6a2e14 : RU[0], 1);
			Q.line((lx + fx) / 2 + (j < 2 ? 0.6 : -0.6), 11 - lift * 0.5, fx, 14 - lift, 0x241c18, 1);
		}
		// the brush of a tail, white at the tip
		A.limb(Q, look ? [8, 6, 3, 9, 0.5, 12] : [8, 5.6 - bob, 4, 6.4, 0.5, 8.4 + bob], 3.6, 2.2, RU, o);
		Q.ellipse(look ? 1 : 1, look ? 12 : 8.6 + bob, 1.4, 1.2, 0xf2ece0);
		// the body and the white of the throat
		A.solid(Q, RU, function (L) { L.ellipse(14.5, 6.4 - bob, 7.4, 2.9, 1); L.ellipse(20.5, 5.4 - bob, 3.2, 3, 1); }, o);
		Q.ellipse(21.4, 7.2 - bob, 1.8, 1.4, 0xf2ece0);
		if (!look) {
			A.solid(Q, RU, function (L) { L.poly([20.5, 1.4 - bob, 25, 2.4 - bob, 29.6, 5 - bob, 29, 6.2 - bob, 24.5, 6.6 - bob, 21, 5.6 - bob], 1); }, o);
			Q.line(24, 5.6 - bob, 29, 5.6 - bob, 0xf2ece0, 1);
			Q.poly([21.6, 2.4 - bob, 22.6, -0.6 - bob, 24, 2 - bob], 0x241c18);
			Q.px(22.6, 0.6 - bob, 0xc0642c);
			Q.px(29.4, 5.2 - bob, 0x1a1412); Q.px(25.2, 3.6 - bob, 0x1a1412);
		} else {
			// the face turned toward us: both ears up, a white muzzle
			A.solid(Q, RU, function (L) { L.ellipse(23.6, 4.2, 3.4, 2.8, 1); }, o);
			Q.poly([20.6, 3, 21, -1, 22.8, 2], 0x241c18); Q.poly([24.4, 2, 26.2, -1, 26.6, 3], 0x241c18);
			Q.poly([22, 5, 25.2, 5, 23.6, 7.6], 0xf2ece0);
			Q.px(22.4, 3.6, 0x1a1412); Q.px(24.8, 3.6, 0x1a1412); Q.px(23.6, 7, 0x1a1412);
		}
	}
	function sprites(P, S) {
		var k;
		S.clouds = [cumulus(P, 150, 96, 3), cumulus(P, 110, 70, 5), cumulus(P, 76, 40, 7), cumulus(P, 60, 26, 9), cumulus(P, 130, 54, 11)];
		// the kestrel, hovering: wings up, level, down, and held for a glide
		S.kes = [P.sprite([
			"..ww.......ww..",
			"...ww.....ww...",
			"....wwbBbww....",
			".....bbBbe.....",
			"......bbt......",
			"......ttt......",
			".......t......."], KES), P.sprite([
			"...............",
			"...............",
			"wwwwwwbBbwwwwww",
			".gwwwbbBbewww..",
			"......bbt......",
			"......ttt......",
			".......t......."], KES), P.sprite([
			"...............",
			"...............",
			"......bBb......",
			"....wwbBbew....",
			"..wwwwbbtwwww..",
			".ww...ttt...ww.",
			".......t......."], KES), P.sprite([
			"...............",
			"...............",
			"...............",
			"kwwwwwbBbwwwwwk",
			"......bbbeb....",
			"....ttt........",
			"..............."], KES)];
		// a swift, wings swept and wings out
		S.swift = [P.sprite(["k...k", ".kkk.", "..k.."], { k: 0x2a2a30 }), P.sprite(["kk.kk", "..k..", "..k.."], { k: 0x2a2a30 })];
		// the fox trotting: four frames, and one standing to look at us
		S.fox = [];
		for (k = 0; k < 5; k++) { (function (k2) { S.fox.push(P.sprite(32, 15, function (Q) { foxPose(Q, k2); })); })(k); }
		// a rabbit: sitting up, nibbling, two frames of a hop
		S.rab = [
			P.sprite(["..........dd..", ".........bBd..", ".........bBd..", "........bbBd..", "......bbbbbb..", ".....bbbbbbebp", "...bbbbBbbbbb.", "..bbbBBBBbbb..", ".wbbBBBBBbbd..", "wwbbbbbbbbbd..", ".wddddddddd..."], RAB),
			P.sprite(["..............", "..............", "..............", "......dd......", ".....bBd......", "....bbbbbb....", "...bbbbBbbbb..", "..bbbBBBBbbbb.", ".wbbBBBBBbbbeb", "wwbbbbbbbbbbbp", ".wdddddddd.d.."], RAB),
			P.sprite(["..............", "..............", "..............", "...........dd.", "..........bBd.", "........bbbb..", ".wwbbbbbbbbbeb", "wwbbbBBBBbbbbp", ".ddbbbbbbbbd..", "dd.........dd.", ".............."], RAB),
			P.sprite(["..............", "..............", "..............", "..........dd..", ".........bBd..", "........bbbb..", ".....bbbbbbbeb", "..wbbbBBBbbbbp", ".wwbBBBBBbbbb.", "..ddddbbbdd...", "....dd..dd...."], RAB)
		];
	}

	// ---------------------------------------------------------------- the cloud's shadow
	function variants(P, S) {
		var su = S.su;
		// the whole picture under a cloud: everything that takes a shadow goes darker and bluer
		S.vFull = P.variant(function (Q) { Q.each(function (x, y, c) { return su[(y - P.top) * AW + x] === 65535 ? -1 : mix(mix(c, 0x2c3c5e, 0.34), 0x000000, 0.08); }); });
		S.vHalf = P.variant(function (Q) { Q.each(function (x, y, c) { return su[(y - P.top) * AW + x] === 65535 ? -1 : mix(c, 0x34466a, 0.17); }); });
		// keep only the grass roots still showing in the finished picture (nothing nearer painted over them)
		function keep(rt) {
			var k, out = [], i;
			for (k = 0; k < rt.length; k += 4) { i = (rt[k + 1] - P.top) * AW + rt[k]; if (Math.abs(S.dist[i] - rt[k + 2]) < 0.001) { out.push(rt[k], rt[k + 1], rt[k + 2], rt[k + 3]); } }
			return out;
		}
		S.roots = keep(S.roots); S.rroots = keep(S.rroots);
		S.dist = null; S.rd = null; S.plan = null;
	}

	// ---------------------------------------------------------------- alive
	function start(R, S) {
		var r = R.rnd, life = R.life, ib = R.ib, zb = R.zb, top = R.top, rows = R.bot - R.top, su = S.su, sp = S.sp, k, j;
		var wind = FX.wind(R, { speed: 0.8, base: 0.25, gust: 0.9 });
		// row ranges of the shadow coordinates, so a frame can skip rows the shadow cannot be on
		var rmin = new Float32Array(rows), rmax = new Float32Array(rows), y, x, i, u;
		for (y = 0; y < rows; y++) { rmin[y] = 1e9; rmax[y] = -1e9; for (x = 0, i = y * AW; x < AW; x++, i++) { u = su[i]; if (u !== 65535) { if (u < rmin[y]) { rmin[y] = u; } if (u > rmax[y]) { rmax[y] = u; } } } }
		// edge wobble for the shadow's outline
		var WOB = new Float32Array(2048);
		for (k = 0; k < 2048; k++) { WOB[k] = noise(k * 0.045, 1, 7) * 0.7 + noise(k * 0.16, 2, 9) * 0.3 - 0.5; }
		var VF = S.vFull, VH = S.vHalf;
		S.su = null; S.sp = null; S.vFull = null; S.vHalf = null;
		// the shadow's ragged edge, the same for the ground and for everything that moves on it: 0 outside, 1 on the
		// half-dark rim, 2 inside. ru and rp are the stored places along and across the cloud's path (whole numbers, so
		// nothing is boxed on the way in); x and y a pixel of the picture
		function cover(s, ru, rp, x, y) {
			var uu = ru * 0.025 - 100, pp = rp * 0.025 - 700, d = (pp + 700) | 0, lead, trail, side, e, th;
			lead = s.c + WOB[(d + s.o1) & 2047] * 14;
			if (uu > lead) { return 0; }
			trail = s.c - s.W + WOB[(d + s.o2) & 2047] * 18;
			if (uu < trail) { return 0; }
			side = s.E + WOB[(((uu + 200) | 0) + s.o3) & 2047] * 30;
			d = Math.abs(pp - s.p0);
			if (d > side) { return 0; }
			e = Math.min(lead - uu, uu - trail, side - d);
			th = (BAYER[(x & 3) | (y & 3) << 2] + 0.5) / 16;
			if (e < th * 0.9) { return 0; }
			return e < 1.2 + th * 1.8 ? 1 : 2;
		}
		// a creature or a blade of grass darkens with the ground it stands on, as the shaded copies of the picture do
		var tFull = R.tint(0x23304b, 0.39), tHalf = R.tint(0x34466a, 0.17), nOn = 0;
		function under(x, y) {
			var i, uu, j3, cv, best = 0;
			if (!nOn) { return null; }
			x = Math.round(x); y = Math.round(y);
			if (x < 0 || x >= AW || y < top || y >= R.bot) { return null; }
			i = (y - top) * AW + x; uu = su[i];
			if (uu === 65535) { return null; }
			for (j3 = 0; j3 < 4; j3++) { if (shadows[j3].on) { cv = cover(shadows[j3], uu, sp[i], x, y); if (cv > best) { best = cv; } } }
			return best === 2 ? tFull : best === 1 ? tHalf : null;
		}
		// up to four cloud shadows at once: one about every 30 to 40 seconds, the first soon after we arrive
		var shadows = [], due = R.every(30, 40), shadowFirst = 3;
		for (k = 0; k < 4; k++) { shadows.push({ on: false, c: 0, v: 0, W: 0, p0: 0, E: 0, o1: 0, o2: 0, o3: 0 }); }
		function launch() {
			var s = null, j3;
			for (j3 = 0; j3 < 4 && !s; j3++) { if (!shadows[j3].on) { s = shadows[j3]; } }
			if (!s) { return; }
			s.on = true; s.c = -40; s.v = 5 + r() * 1.5; s.W = 34 + r() * 22; s.p0 = -6 + (r() - 0.5) * 30; s.E = 70 + r() * 60;
			s.o1 = (r() * 1000) | 0; s.o2 = (r() * 1000) | 0; s.o3 = (r() * 1000) | 0;
		}
		function shade(s) {
			var y, x, i, uu, cv, vq, row, cu = (s.c + 100) * 40 + 400, cw = (s.c - s.W - 30 + 100) * 40, xa = R.x0, xb = R.x1, vf = VF.q, vh = VH.q;
			for (y = 0; y < rows; y++) {
				if (rmax[y] < cw || rmin[y] > cu) { continue; }
				row = y * AW;
				for (x = xa; x < xb; x++) {
					i = row + x; uu = su[i];
					if (uu === 65535 || uu > cu || uu < cw) { continue; }
					cv = cover(s, uu, sp[i], x, y + top);
					if (cv === 0) { continue; }
					if (cv === 1) { if (x < VH.x || y < VH.y || x >= VH.x + VH.w || y >= VH.y + VH.h) { continue; } vq = vh[(y - VH.y) * VH.w + (x - VH.x)]; }
					else { if (x < VF.x || y < VF.y || x >= VF.x + VF.w || y >= VF.y + VF.h) { continue; } vq = vf[(y - VF.y) * VF.w + (x - VF.x)]; }
					if (vq) { ib[i] = vq; }
				}
			}
		}
		// fog in the hollow: a band whose density comes and goes as the sun works on it, brightest along its upper edge
		function fogBand(o) {
			var w = AW, h = o.h, m = new Uint8Array(w * h), xx, yy, e, v, tabs = [R.tint(FOGC, o.a[0]), R.tint(FOGC, o.a[1]), R.tint(0xffffff, Math.min(0.9, o.a[1] + 0.2))], off = o.x || 0;
			for (yy = 0; yy < h; yy++) {
				for (xx = 0; xx < w; xx++) {
					e = Math.sin(Math.PI * (yy + 0.5) / h);
					v = e * (0.2 + 1.1 * (fbm(xx / 40, yy / 4, 3, o.seed) * (1 - xx / w) + fbm((xx - w) / 40, yy / 4, 3, o.seed) * (xx / w)));
					v = clamp(v * 0.9 + ((BAYER[(xx & 3) | (yy & 3) << 2] + 0.5) / 16 - 0.5) * 0.18, 0, 1);
					m[yy * w + xx] = Math.round(v * 255);
				}
			}
			return function (dt, dens) {
				var t1 = 40 + (1 - dens) * 170, t2 = t1 + 50, yy2, by, row, x2, bx, lv, i2, x0, mr;
				off += o.v * dt; off -= Math.floor(off / w) * w;
				x0 = Math.round(off);
				for (yy2 = 0; yy2 < h; yy2++) {
					by = o.y + yy2 - top; if (by < 0 || by >= rows) { continue; }
					row = by * AW; mr = yy2 * w;
					for (x2 = R.x0; x2 < R.x1; x2++) {
						bx = x2 - x0; if (bx < 0) { bx += w; }
						lv = m[mr + bx];
						if (lv < t1) { continue; }
						i2 = row + x2; if (zb[i2] > 20) { continue; }
						ib[i2] = tabs[lv < t2 ? 0 : yy2 > 0 && m[mr - w + bx] < t2 ? 2 : 1][ib[i2]];
					}
				}
			};
		}
		var fogs = [fogBand({ y: 163, h: 12, a: [0.32, 0.6], v: 1.2, seed: 3 }), fogBand({ y: 170, h: 18, a: [0.36, 0.68], v: -0.8, seed: 5, x: 120 }), fogBand({ y: 182, h: 16, a: [0.36, 0.7], v: 1.6, seed: 9, x: 300 })];
		// clouds drift slowly across, each copied only over the columns on show
		var clouds = [], cl = S.clouds;
		var cpos = [[300, 26], [40, 52], [196, 84], [420, 104], [262, -74]];
		for (k = 0; k < cl.length; k++) { clouds.push({ s: cl[k], x: cpos[k][0] - cl[k].w / 2, y: cpos[k][1], v: 1.4 + k * 0.3 }); }
		function blit(s, x, y) {
			var q = s.q, w = s.w, a0, a1, sy0, sy1, sy, row, sxx, v, i0;
			x = Math.round(x); y = Math.round(y) - top;
			a0 = Math.max(0, Math.max(0, R.x0) - x); a1 = Math.min(w, Math.min(AW, R.x1) - x);
			sy0 = Math.max(0, -y); sy1 = Math.min(s.h, rows - y);
			for (sy = sy0; sy < sy1; sy++) {
				row = (y + sy) * AW + x; i0 = sy * w;
				for (sxx = a0; sxx < a1; sxx++) { v = q[i0 + sxx]; if (v && zb[row + sxx] <= Z_SKY) { ib[row + sxx] = v; } }
			}
		}
		// grass that bends in the gusts, like the kit's grass, except that every blade keeps the depth of the ground it grows
		// from and darkens with that ground when a cloud's shadow is over its root. Each root is [x, y, depth]; a group adds
		// its height, colour and give
		var roots = [];
		function group(list, hh, cols, sway, seed) {
			var rr = PX.rng(seed), cis = cols.map(R.col), k2;
			for (k2 = 0; k2 < list.length; k2++) { list[k2].push(hh[0] + rr() * (hh[1] - hh[0]), cis[(rr() * cis.length) | 0], sway); roots.push(list[k2]); }
		}
		// blades scattered over a band of the meadow, skipping the warren
		function scatter(n, Da, Db, gap0, gap1, seed) {
			var rr = PX.rng(seed), out = [], k2, x, y, ya = groundY(Db), yb = groundY(Da);
			for (k2 = 0; k2 < n; k2++) {
				x = Math.round(-4 + rr() * 488); y = Math.round(ya + rr() * (yb - ya));
				if (x > gap0 && x < gap1) { continue; }
				out.push([x, y, zMeadow(rowD(y))]);
			}
			return out;
		}
		// the tall grass right in front of us, over everything
		function front(n, y0, y1, seed) {
			var rr = PX.rng(seed), out = [], k2;
			for (k2 = 0; k2 < n; k2++) { out.push([Math.round(-4 + rr() * 488), Math.round(y0 + rr() * (y1 - y0)), 255]); }
			return out;
		}
		// a share of the seams the picture left showing
		function seams(list, n) {
			var out = [], k2, i2, step = Math.max(1, list.length / 4 / n);
			for (k2 = 0; k2 < list.length / 4 && out.length < n; k2 += step) { i2 = Math.floor(k2) * 4; out.push([list[i2], list[i2 + 1], list[i2 + 3]]); }
			return out;
		}
		group(seams(S.rroots, 30), [2, 4], [0x6e9a3e, 0x8aae4a], 0.9, 11);
		group(scatter(Math.round(30 + 18 * life), 10.6, 12, 1e9, -1e9, 3), [2, 4], [0x6a9640, 0x86aa48, 0xa7bf5e], 0.7, 4);
		group(seams(S.roots, 44), [2, 5], [0x6a9640, 0x86aa48, 0x5a7a3a], 0.8, 5);
		group(scatter(Math.round(70 + 40 * life), 4.6, 7.4, sx(-4.6, 6.4), sx(-0.6, 6.4), 7), [5, 10], [0x4f7a3a, 0x6a9640, 0x86aa48, 0xa7bf5e], 0.6, 8);
		group(front(Math.round(24 + 12 * life), groundY(4.4), groundY(4.4) + 14, 10), [5, 9], [0x4f7a3a, 0x6a9640, 0x86aa48, 0xa7bf5e], 0.5, 12);
		group(front(Math.round(70 + 36 * life), groundY(4.4) + 14, R.bot + 6, 9), [10, 22], [0x4f7a3a, 0x6a9640, 0x86aa48, 0xa7bf5e, 0xc4c070], 0.5, 13);
		S.roots = null; S.rroots = null;
		var grass = (function () {
			var WC = new Float32Array(66), rr = PX.rng(15), n = roots.length, BX = new Int16Array(n), BY = new Int16Array(n), BZ = new Uint8Array(n), BH = new Float32Array(n), BB = new Float32Array(n), BP = new Float32Array(n), BW = new Float32Array(n), BC = new Uint16Array(n), k2, tt = 0, cur = 0;
			// far to near, so creatures can be slipped in between
			roots.sort(function (a, b) { return a[2] - b[2] || a[1] - b[1]; });
			for (k2 = 0; k2 < n; k2++) { BX[k2] = roots[k2][0]; BY[k2] = roots[k2][1]; BZ[k2] = roots[k2][2]; BH[k2] = roots[k2][3]; BC[k2] = roots[k2][4]; BW[k2] = roots[k2][5]; BB[k2] = (rr() - 0.5) * 0.5; BP[k2] = rr() * 6.28; }
			roots = null;
			return {
				// the wind is looked up every eight columns and shared out between them
				begin: function (dt) {
					var b, b0 = Math.max(0, (R.x0 + 8) >> 3), b1 = Math.min(65, ((R.x1 + 24) >> 3) + 1);
					tt += dt; cur = 0;
					for (b = b0; b <= b1; b++) { WC[b] = wind.at(b * 8 - 16); }
				},
				// draw the blades not nearer than depth zz that are still to draw
				upTo: function (zz) {
					var x, y, h, bend, mx, my, c, tb, z, b, w;
					for (; cur < n; cur++) {
						z = BZ[cur]; if (z > zz) { return; }
						x = BX[cur]; if (x < R.x0 - 8 || x > R.x1 + 8) { continue; }
						y = BY[cur]; h = BH[cur];
						b = (x + 16) >> 3; w = WC[b] + (WC[b + 1] - WC[b]) * ((x + 16) & 7) * 0.125;
						bend = (BB[cur] + w * BW[cur] + Math.sin(tt * 2.3 + BP[cur]) * 0.06) * h;
						mx = Math.floor(x + bend * 0.35 + 0.5) | 0; my = Math.floor(y - h * 0.55 + 0.5) | 0;
						c = BC[cur]; tb = under(x, y < R.bot ? y : R.bot - 1); if (tb) { c = tb[c]; }
						R.line(x, y, mx, my, c, z);
						R.line(mx, my, Math.floor(x + bend + 0.5) | 0, Math.floor(y - h + 0.5) | 0, c, z);
					}
				}
			};
		})();
		// the kestrel hangs on the wind over the meadow
		var kes = { x: 168, y: 44, tx: 168, ty: 44, st: "hover", tm: 0, len: 12 + r() * 10, f: 0 }, oKes = { z: zMeadow(16), flip: false }, oKesL = { z: zMeadow(16), flip: true };
		// swifts live under the high deck and race out round the piers; one waiting inside starts part way through its wait
		// (their numbers live in typed arrays: speed, reach across, reach down, phase, time, and whether out)
		var nest = [sx(14, 46), sy(20 - 2.6, 46) + 2], nSw = Math.round(5 * life), oSw = { z: zCon(40) + 1 };
		var SWS = new Float64Array(nSw), SWX = new Float64Array(nSw), SWY = new Float64Array(nSw), SWP = new Float64Array(nSw), SWT = new Float64Array(nSw), SWO = new Uint8Array(nSw);
		for (k = 0; k < nSw; k++) { SWS[k] = 0.5 + r() * 0.5; SWX[k] = 50 + r() * 70; SWY[k] = 18 + r() * 22; SWP[k] = r() * 6.28; SWO[k] = r() < 0.6 ? 1 : 0; SWT[k] = SWO[k] ? r() * 6 : r() * 3; }
		// rabbits by the warren, the first one nearest
		var rabs = [], oRab = [];
		for (k = 0; k < Math.round(2 * life); k++) { rabs.push({ D: 5.7 + k * 0.6 + r() * 0.2, X: -1.6 - k * 1.9 + r() * 0.4, st: "sit", tm: 0, len: 2 + r() * 4, face: k % 2 ? -1 : 1, hop: 0, gx: 0 }); oRab.push({ z: 0, flip: false, table: null }); }
		// the fox comes along the lane once in a long while
		var fox = { on: false, x: 0, v: 0, tm: 0, st: "", look: 0, seen: false }, foxDue = R.every(90, 160), foxFirst = 48, oFox = { z: zMeadow(9.2) + 1, flip: false, table: null }, foxY = Math.floor(groundY(9.2) + 0.5) | 0;
		return function (dt, t) {
			var j2, c, s, q, x2, y2, a, f, dens, stp;
			wind.step(dt);
			// clouds behind everything
			for (j2 = 0; j2 < clouds.length; j2++) {
				c = clouds[j2]; c.x += c.v * dt; if (c.x > AW + 20) { c.x = -c.s.w - 20; }
				if (c.x + c.s.w < R.x0 || c.x > R.x1) { continue; }
				blit(c.s, Math.floor(c.x + 0.5) | 0, c.y);
			}
			// the cloud shadows
			if (shadowFirst > 0) { shadowFirst -= dt; if (shadowFirst <= 0) { launch(); } } else if (due(dt)) { launch(); }
			nOn = 0;
			for (j2 = 0; j2 < 4; j2++) {
				s = shadows[j2]; if (!s.on) { continue; }
				s.c += s.v * dt;
				if (s.c - s.W > 420) { s.on = false; continue; }
				nOn++;
				shade(s);
			}
			// the fog thins as the sun gets to it, and gathers again
			dens = clamp(0.55 + Math.sin(t * 0.021) * 0.3 + Math.sin(t * 0.057 + 1) * 0.15, 0, 1);
			for (j2 = 0; j2 < fogs.length; j2++) { fogs[j2](dt, dens); }
			grass.begin(dt);
			if (life > 0) {
				// swifts
				for (j2 = 0; j2 < nSw; j2++) {
					SWT[j2] += dt; a = SWT[j2];
					if (!SWO[j2]) { if (a > 3) { SWO[j2] = 1; SWT[j2] = 0; } continue; }
					if (a > 7) { SWO[j2] = 0; SWT[j2] = 0; SWP[j2] = r() * 6.28; continue; }
					f = Math.min(1, a * 0.8, (7 - a) * 0.8);
					a = a * SWS[j2] * 1.3 + SWP[j2];
					x2 = nest[0] + Math.sin(a) * SWX[j2] * f + Math.sin(a * 2.3) * 12 * f; y2 = nest[1] + (1 - Math.cos(a * 1.7)) * SWY[j2] * f;
					if (x2 + 3 > R.x0 && x2 - 3 < R.x1) { R.spr(S.swift[((t * 9 + j2) | 0) % 2], Math.floor(x2 - 1.5) | 0, Math.floor(y2 - 0.5) | 0, oSw); }
				}
				// the kestrel
				kes.tm += dt;
				if (kes.st === "hover") {
					// Pass through level wings on both the downstroke and the upstroke.
					kes.f = ((t * 17) | 0) % 4;
					if (kes.f === 3) { kes.f = 1; }
					y2 = kes.y + Math.sin(t * 2.1) * 0.6;
					if (kes.tm > kes.len) { kes.st = "glide"; kes.tm = 0; kes.tx = 60 + r() * 340; kes.ty = 24 + r() * 40; }
					if (kes.x + 8 > R.x0 && kes.x - 8 < R.x1) { R.spr(S.kes[kes.f], Math.floor(kes.x - 6.5) | 0, Math.floor(y2 - 2.5) | 0, kes.tx < kes.x ? oKesL : oKes); }
				} else {
					a = kes.tx - kes.x; f = kes.ty - kes.y; c = Math.sqrt(a * a + f * f); stp = 22 * dt;
					// close enough to arrive this step: settle exactly on the spot
					if (c <= stp || c < 1.5) { kes.x = kes.tx; kes.y = kes.ty; kes.st = "hover"; kes.tm = 0; kes.len = 10 + r() * 14; }
					else { kes.x += a / c * stp; kes.y += f / c * stp; }
					if (kes.x + 8 > R.x0 && kes.x - 8 < R.x1) { R.spr(S.kes[3], Math.floor(kes.x - 6.5) | 0, Math.floor(kes.y - 2.5) | 0, a < 0 ? oKesL : oKes); }
				}
				// the fox first, on the lane beyond the rabbits, with the grass behind it drawn before it
				if (!fox.on && ((foxFirst > 0 && (foxFirst -= dt) <= 0) || (foxFirst <= 0 && foxDue(dt)))) { fox.on = true; fox.v = foxFirst <= 0 && fox.look === 0 && !fox.seen ? 1 : r() < 0.5 ? 1 : -1; fox.seen = true; fox.x = fox.v > 0 ? -30 : AW + 10; fox.look = 0; fox.st = "trot"; }
				if (fox.on) {
					fox.tm += dt;
					if (fox.st === "trot") {
						fox.x += fox.v * 26 * dt;
						if (!fox.look && Math.abs(fox.x - VX) < 30) { fox.st = "look"; fox.tm = 0; fox.look = 1; }
					} else if (fox.tm > 2.2) { fox.st = "trot"; }
					if (fox.x < -40 || fox.x > AW + 40) { fox.on = false; }
				}
				if (fox.on) {
					grass.upTo(oFox.z - 1);
					x2 = Math.floor(fox.x + 0.5) | 0;
					oFox.flip = fox.v < 0; oFox.table = under(x2 + 16, foxY - 1);
					s = fox.st === "look" ? S.fox[4] : S.fox[((t * 8) | 0) % 4];
					if (x2 + 32 > R.x0 && x2 < R.x1) { R.spr(s, x2 + s.x, foxY - 15 + s.y, oFox); }
				}
				// rabbits, the farthest first
				for (j2 = rabs.length - 1; j2 >= 0; j2--) {
					q = rabs[j2]; q.tm += dt;
					if (q.st === "hop") {
						q.X += q.face * 1.6 * dt; q.hop += dt;
						if (q.hop > 0.5) { q.st = r() < 0.5 ? "sit" : "eat"; q.tm = 0; q.len = 2 + r() * 5; }
					} else if (q.tm > q.len) {
						if (r() < 0.6) { q.st = "hop"; q.hop = 0; if (q.X < -4.2 || q.X > -0.9) { q.face = q.X < -4.2 ? 1 : -1; } else if (r() < 0.3) { q.face = -q.face; } }
						else { q.st = q.st === "sit" ? "eat" : "sit"; q.tm = 0; q.len = 2 + r() * 5; }
					}
					x2 = Math.floor(sx(q.X, q.D) + 0.5) | 0; y2 = Math.floor(groundY(q.D) + 0.5) | 0;
					s = q.st === "hop" ? S.rab[2 + (((q.hop / 0.25) | 0) % 2)] : q.st === "eat" ? S.rab[1] : S.rab[0];
					oRab[j2].z = zMeadow(q.D) + 1; oRab[j2].flip = q.face < 0; oRab[j2].table = under(x2, y2 - 1);
					grass.upTo(oRab[j2].z - 1);
					if (x2 + s.w > R.x0 && x2 - s.w < R.x1) { R.spr(s, x2 - (s.w >> 1), y2 - s.h + 1 - (q.st === "hop" ? Math.floor(Math.sin(q.hop / 0.5 * 3.1416) * 3 + 0.5) | 0 : 0), oRab[j2]); }
				}
			}
			// the rest of the grass, nearest last
			grass.upTo(255);
		};
	}

	PX.scene({
		id: "interchange", name: "The Dead Interchange", bg: 0x6fa3dc, focus: [0.6, 0.5], tall: 0.5,
		palette: { keys: [0x3f7bc6, 0xfbfbf8, 0xd8463a, 0x5a7ad8, 0xf0d040, 0xd8d5c8, 0x667082, 0xc0642c, 0x86aa48, 0x4f7a3a, 0xa9b8cc, 0xf0f3f0, 0x8c8070, 0xb2a690], size: 72 },
		paint: [sky, far, ground(-999, 196), ground(196, 262), ground(262, 999), lane, plan, concrete(0, 4), concrete(1, 4), concrete(2, 4), concrete(3, 4), gantry, lamp, warren, nearMeadow, sprites, variants],
		start: start
	});
})();
