/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Empty Terminal. A grand train shed long abandoned, midday sun falling in shafts through its broken glass
   roof onto birches and ferns between the rails, and a deer grazing on track 2. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, add = PX.add, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp, rgb = PX.rgb, BAYER = PX.BAYER;
	// The view: an eye 2 m above the track bed of track 2, looking straight down it. A point X metres to the right, H metres
	// up and D metres away is drawn at x = VX + X * F / D, y = HZ + (EYE - H) * F / D.
	var VX = 240, HZ = 120, EYE = 2, F = 200;
	// The shed: platforms HP high with their edges at PL (left) and PE (right), outer walls at +-WR, the nave's columns at
	// +-CX carrying lattice girders (GT to SPR high) and a glass vault that springs at SPR and rises RISE more. The side
	// aisles are roofed in glass from the girders down to the walls (AWH high there). The shed ends at DEND.
	var HP = 0.55, PE = 1.75, PL = -5, WR = 9, CX = 5.8, SPR = 6, RISE = 4.5, GT = 5.3, AWH = 5.2, DEND = 28.4;
	var RIBS = [5.3, 8.6, 11.9, 15.2, 18.5, 21.8, 25.1];
	// glass: NP panes across the vault, in rows ROWL metres long from ROW0
	var NP = 16, ROW0 = 2, ROWL = 1.65;
	// tracks: centre lines and half gauge
	var T1 = -3.3, T2 = 0, G = 0.72;
	// the sun is high on the right: its light falls SUNK metres to the left for every metre it drops
	var SUNK = 0.45;
	var AMB = [0.34, 0.43, 0.46], SUNC = [1.24, 0.98, 0.56], HAZE = 0xa9b89c;
	// what a ray from the eye meets first
	var K_SKY = 0, K_OUT = 1, K_GROUND = 2, K_PLAT = 3, K_FACE = 4, K_WALL = 5, K_GIRD = 6, K_AISLE = 7, K_VAULT = 8, K_END = 9, K_LUN = 10, K_OUTG = 11, K_HOLE = 12;
	// the deer grazes on track 2 this far away; the puddle's own depth number (odd, so nothing else has it)
	var DEER_D = 7.4, Z_PUDDLE = 223;
	// Panes that are gone and let the sun in: [column, row] on the vault, [side (1 right, -1 left), column, row] on the aisles.
	var GONE_V = [
		[1, 3], [2, 3], [3, 3], [4, 3],      // the big hole over the deer
		[8, 6], [9, 6],                      // over the birches
		[6, 1],                              // near: onto the ferns at the bottom left
		[10, 3],                             // onto the left platform
		[5, 9], [9, 11], [3, 12], [12, 8], [7, 14], [13, 5], [0, 7], [15, 12], [5, 15], [11, 13]
	];
	// (aisle panes only let the sun onto the platforms)
	var GONE_A = [[1, 0, 3], [1, 1, 8], [1, 0, 11], [-1, 1, 6], [-1, 0, 10]];
	var GONE = {};
	(function () { var k; for (k = 0; k < GONE_V.length; k++) { GONE[GONE_V[k][0] + "," + GONE_V[k][1]] = 1; } for (k = 0; k < GONE_A.length; k++) { GONE[(GONE_A[k][0] > 0 ? "ar" : "al") + GONE_A[k][1] + "," + GONE_A[k][2]] = 1; } })();

	// depth number for the painted picture: nearer is larger. Even numbers only: odd ones are kept for the puddle and sprites.
	function zOf(D) { return clamp(2 * Math.round(122 - D * 3.6), 12, 244); }
	function sc(D) { return F / D; }
	function sx(X, D) { return VX + X * F / D; }
	function sy(H, D) { return HZ + (EYE - H) * F / D; }
	function light(c, amb, sun) {
		return rgb((c >> 16 & 255) * (AMB[0] * amb + SUNC[0] * sun), (c >> 8 & 255) * (AMB[1] * amb + SUNC[1] * sun), (c & 255) * (AMB[2] * amb + SUNC[2] * sun));
	}
	function haze(c, D) { return mix(c, HAZE, clamp((D - 5) / 34, 0, 0.6)); }
	function frac(v) { return v - Math.floor(v); }
	function row(D) { return Math.floor((D - ROW0) / ROWL); }
	function gone(key) { return GONE[key] === 1; }
	function ribNear(D) { var k; for (k = 0; k < RIBS.length; k++) { if (Math.abs(D - RIBS[k]) < 0.22) { return true; } } return false; }

	// Is the point (X, H, D) in the sun? Follows the light back up to the roof: 1 where it comes through a missing pane,
	// 0 where glass, iron or a wall is in the way.
	function sunAt(X, H, D) {
		var t, Xh, Hh, p, q, r, disc, th, u, j = row(D), side;
		if (D > DEND || D < 0.5) { return 0; }
		if (Math.abs(frac((D - ROW0) / ROWL) - 0.5) > 0.47 || ribNear(D)) { return 0; }
		if (X < -CX) {
			// left aisle: up through its roof, or under the girder into the nave
			t = (-CX - X) / SUNK; Hh = H + t;
			if (Hh > GT) {
				t = (SPR + CX * 0.25 - H + 0.25 * X) / (1 - 0.25 * SUNK); Xh = X + SUNK * t;
				if (Xh < -WR || Xh > -CX) { return 0; }
				side = Xh < -7.4 ? 1 : 0;
				return gone("al" + side + "," + j) && Math.abs(Xh + 7.4) > 0.05 ? 1 : 0;
			}
			X = -CX; H = Hh;
		}
		// the height at which the ray leaves the nave on the right says what it meets: under the girder it goes on into the
		// right aisle and up through its roof, which falls from SPR at the girder to the wall (H = SPR - 0.25 (X - CX));
		// against the girder it is stopped; above the springing it meets the vault
		Hh = H + (CX - X) / SUNK;
		if (Hh < GT) {
			t = (SPR + 0.25 * CX - H - 0.25 * X) / (1 + 0.25 * SUNK); Xh = X + SUNK * t;
			if (Xh < CX || Xh > WR) { return 0; }
			side = Xh > 7.4 ? 1 : 0;
			return gone("ar" + side + "," + j) && Math.abs(Xh - 7.4) > 0.05 ? 1 : 0;
		}
		if (Hh < SPR) { return 0; }
		p = SUNK * SUNK / (CX * CX) + 1 / (RISE * RISE); q = 2 * X * SUNK / (CX * CX) + 2 * (H - SPR) / (RISE * RISE); r = X * X / (CX * CX) + (H - SPR) * (H - SPR) / (RISE * RISE) - 1;
		disc = q * q - 4 * p * r;
		if (disc < 0) { return 0; }
		t = (-q + Math.sqrt(disc)) / (2 * p); Xh = X + SUNK * t; Hh = H + t;
		if (Hh < SPR) { return 0; }
		th = Math.atan2((Hh - SPR) / RISE, Xh / CX); u = th / Math.PI * NP;
		if (Math.abs(frac(u) - 0.5) > 0.44) { return 0; }
		return gone(Math.floor(u) + "," + j) ? 1 : 0;
	}

	// A ray from an eye at height eye, going a metres sideways and b metres up for every metre forward. Fills o: { k: what
	// it meets first, D, X, H }. (A puddle looks up with eye = -EYE: the mirror image of the real eye.)
	function cast(a, b, eye, o) {
		var best = 1e9, kind = K_SKY, D, X, H, aa = Math.abs(a), p, q, r, disc, E = eye;
		if (b < 0) {
			D = E / -b; X = a * D;
			if (X > PL && X < PE) { best = D; kind = K_GROUND; }
			D = (E - HP) / -b; X = a * D;
			if ((X >= PE || X <= PL) && D < best) { best = D; kind = K_PLAT; }
		}
		if (a > 0) { D = PE / a; H = E + b * D; if (H >= 0 && H <= HP && D < best) { best = D; kind = K_FACE; } }
		if (a < 0) { D = PL / a; H = E + b * D; if (H >= 0 && H <= HP && D < best) { best = D; kind = K_FACE; } }
		if (aa > 0.00001) {
			D = WR / aa; H = E + b * D; if (H >= HP && H <= AWH && D < best) { best = D; kind = K_WALL; }
			D = CX / aa; H = E + b * D; if (H >= GT && H <= SPR && D < best) { best = D; kind = K_GIRD; }
			p = b + 0.25 * aa;
			if (p > 0) { D = (SPR + CX * 0.25 - E) / p; X = aa * D; if (X >= CX && X <= WR && D < best) { best = D; kind = K_AISLE; } }
		}
		p = a * a / (CX * CX) + b * b / (RISE * RISE); q = 2 * b * (E - SPR) / (RISE * RISE); r = (E - SPR) * (E - SPR) / (RISE * RISE) - 1;
		disc = q * q - 4 * p * r;
		if (disc >= 0 && p > 0) { D = (-q + Math.sqrt(disc)) / (2 * p); H = E + b * D; if (H >= SPR && D < best) { best = D; kind = K_VAULT; } }
		if (best > DEND) {
			X = a * DEND; H = E + b * DEND;
			if (Math.abs(X) <= CX && H >= SPR) { kind = K_LUN; best = DEND; }
			else if (Math.abs(X) <= CX || H < 0) { if (b < 0) { kind = K_OUTG; best = E / -b; } else { kind = K_OUT; best = 400; } }
			else { kind = K_END; best = DEND; }
		}
		o.k = kind; o.D = best; o.X = a * best; o.H = E + b * best;
	}
	function castPx(x, y, o) { cast((x + 0.5 - VX) / F, -(y + 0.5 - HZ) / F, EYE, o); }

	// ---------------------------------------------------------------- materials
	var GLASS = [0x92a890, 0x88a088, 0x9cb098, 0x7f9882], GRIME = [0x637d5e, 0x587254, 0x6c8664], SKYC = 0xf1f4e2;
	function pane(key, u, v, D, seed) {
		// u across the pane, v along it (0..1)
		var c;
		if (gone(key)) { return mix(SKYC, 0xcfe4e8, clamp(v * 0.6 + u * 0.2, 0, 1)); }
		c = GLASS[(hash(seed, 3, 7) * GLASS.length) | 0];
		// grime gathers at the lower edge of each pane, moss in a corner, leaves from outside lie on some
		if (v > 0.72 + (noise(u * 6, seed, 5) - 0.5) * 0.3) { c = GRIME[(hash(seed, 5, 9) * GRIME.length) | 0]; }
		if (hash(seed, 11, 2) < 0.22 && u + v * 0.6 > 1.1 + (noise(u * 9, v * 9, seed) - 0.5) * 0.3) { c = 0x4a6a3e; }
		if (hash(seed, 17, 2) < 0.16 && noise(u * 5 + seed, v * 4, 3) > 0.56) { c = 0x3d5a36; }
		// a crack across a few
		if (hash(seed, 13, 4) < 0.14 && Math.abs(u - v * 0.8 - 0.1) < 0.035) { c = 0xd8e2cc; }
		return c;
	}
	function vaultCol(o, iron) {
		var th = Math.atan2((o.H - SPR) / RISE, o.X / CX), u = th / Math.PI * NP, i = Math.floor(u), j = row(o.D), v = frac((o.D - ROW0) / ROWL), key = i + "," + j;
		var c = pane(key, frac(u), v, o.D, i * 31 + j * 7 + 1);
		if (iron && (Math.abs(frac(u) - 0.5) > 0.44 || Math.abs(v - 0.5) > 0.46 || ribNear(o.D))) { return 0x27322f; }
		// (o.hole: the sky shows through here)
		o.hole = gone(key) ? 1 : 0;
		// the glass on the side away from the sun is a little darker
		if (!gone(key)) { c = mix(c, 0x55706a, clamp((th - 1.0) / 2.2, 0, 0.4)); }
		return c;
	}
	function aisleCol(o) {
		var ax = Math.abs(o.X), side = o.X > 0 ? "ar" : "al", k = ax > 7.4 ? 1 : 0, j = row(o.D), v = frac((o.D - ROW0) / ROWL), key = side + k + "," + j;
		var c = pane(key, k ? (ax - 7.4) / 1.6 : (ax - CX) / 1.6, v, o.D, (o.X > 0 ? 300 : 500) + k * 17 + j * 5);
		if (Math.abs(ax - 7.4) < 0.05 || ribNear(o.D) || Math.abs(frac((o.D - ROW0) / ROWL) - 0.5) > 0.47) { return 0x2c3834; }
		o.hole = gone(key) ? 1 : 0;
		return gone(key) ? c : mix(c, 0x46604f, 0.4);
	}
	// stone blocks in world units (u along, v up), for walls and the platform faces
	function blocks(u, v, bw, bh, cols, mortar, seed) {
		var rw = Math.floor(v / bh), off = (rw & 1) ? bw / 2 : 0, cl = Math.floor((u + off) / bw), fu = (u + off) / bw - cl, fv = v / bh - rw;
		if (fv > 0.84 || fu > 0.95) { return mortar; }
		return cols[(hash(cl, rw, seed) * cols.length) | 0];
	}
	function wallCol(o) {
		var D = o.D, H = o.H, left = o.X < 0, k, bay = -1, f, c, cx, w = 0.9, top;
		for (k = 0; k < RIBS.length - 1; k++) { if (D > RIBS[k] && D < RIBS[k + 1]) { bay = k; } }
		c = blocks(D, H, 0.62, 0.3, [0x8a7a68, 0x7e6f60, 0x95836e], 0x5a5048, left ? 4 : 9);
		if (H > AWH - 0.35) { c = 0x6a5e52; }
		// tall arched windows in every bay, the glass long gone, dark rooms behind
		if (bay >= 0) {
			cx = (RIBS[bay] + RIBS[bay + 1]) / 2; f = Math.abs(D - cx);
			top = 4.0 + Math.sqrt(Math.max(0, 1 - f * f / ((w + 0.2) * (w + 0.2)))) * 0.8;
			if (f < w + 0.2 && H > 1.2 && H < top) { c = 0xa89a84; }
			if (f < w && H > 1.38 && H < 4.0 + Math.sqrt(Math.max(0, 1 - f * f / (w * w))) * 0.68) {
				c = H > 3.7 ? 0x343c38 : 0x222826;
				if (Math.abs(f - w * 0.5) < 0.05 || Math.abs(H - 2.9) < 0.05) { c = 0x45443c; }
			}
		}
		// ivy creeping up from the platform
		if (H < 1.0 + fbm(D * 0.6, 3, 2, left ? 2 : 5) * 4.2 && fbm(D * 1.3, H * 1.6, 2, 8) > 0.46) { c = hash((D * 9) | 0, (H * 9) | 0, 3) < 0.5 ? 0x3f6a36 : 0x2f5530; }
		return c;
	}
	function faceCol(o) {
		var u = o.D, v = o.H, c = blocks(u, v, 0.7, 0.26, [0x6f6a5e, 0x655f55, 0x7a7466], 0x45423c, o.X > 0 ? 21 : 23);
		if (v > HP - 0.09) { c = 0xb0a890; }
		if (v < 0.3 && fbm(u * 0.8, 1, 2, 9) > 0.48) { c = hash(u * 20 | 0, v * 20 | 0, 3) < 0.6 ? 0x3e5a34 : 0x4f6e3c; }
		return c;
	}
	// ballast as a field of irregular stones: the nearest jittered point in a grid of cells sz metres across
	function stoneAt(u, v, sz, seed, o) {
		var cu = Math.floor(u / sz), cv = Math.floor(v / sz), i, j, px, py, d, b1 = 9, b2 = 9, id = 0;
		for (j = -1; j <= 1; j++) {
			for (i = -1; i <= 1; i++) {
				px = (cu + i + 0.15 + hash(cu + i, cv + j, seed) * 0.7) * sz; py = (cv + j + 0.15 + hash(cu + i, cv + j, seed + 1) * 0.7) * sz;
				d = (u - px) * (u - px) + (v - py) * (v - py);
				if (d < b1) { b2 = b1; b1 = d; id = hash(cu + i, cv + j, seed + 2); } else if (d < b2) { b2 = d; }
			}
		}
		o.sid = id; o.sedge = (Math.sqrt(b2) - Math.sqrt(b1)) / sz;
	}
	function groundCol(o) {
		var X = o.X, D = o.D, c, g, tx, fs, h1, slp;
		if (D < 16) {
			stoneAt(X, D, 0.1, 3, o); h1 = o.sid;
			c = h1 < 0.33 ? 0x8b8a7e : h1 < 0.66 ? 0x7a786c : 0x9a968a;
			if (o.sedge < 0.16 * (D < 6 ? 1 : 1.6)) { c = 0x4e4c46; }
			else if (o.sedge > 0.5 && h1 > 0.5) { c = 0xaaa696; }
		} else { c = fbm(X * 3, D * 2, 2, 5) > 0.5 ? 0x86847a : 0x7a786e; }
		// the sleepers of both tracks
		for (tx = 0; tx < 2; tx++) {
			slp = tx ? T1 : T2;
			if (Math.abs(X - slp) < 1.3) {
				fs = frac((D - 0.25) / 0.65);
				if (fs < 0.36 && hash(Math.floor((D - 0.25) / 0.65), tx, 5) > 0.1) {
					c = hash(Math.floor((D - 0.25) / 0.65), tx, 6) < 0.5 ? 0x6c6052 : 0x5e5348;
					if (fs < 0.07) { c = 0x3e3630; }
					if (frac(X * 2.3 + D * 0.7) < 0.07) { c = 0x4c433c; }
					if (fbm(X * 2, D * 3, 2, 31 + tx) > 0.6) { c = 0x55703c; }
				}
			}
		}
		// grass and moss taking it back: thickest between the rails of track 1 and along the platform walls
		g = fbm(X * 0.9, D * 0.45, 3, 17) + (Math.abs(X - T1) < 0.9 ? 0.1 : 0) + (X > PE - 0.6 || X < PL + 0.6 ? 0.12 : 0) - (Math.abs(X - T2) < 0.9 && D < 12 ? 0.07 : 0);
		if (g > 0.5) {
			h1 = hash(Math.floor(X / 0.045), Math.floor(D / 0.045), 7);
			c = g > 0.6 ? (h1 < 0.5 ? 0x4c7a36 : 0x5d8a3c) : (h1 < 0.5 ? 0x6a8a48 : 0x587a42);
			if (h1 > 0.94) { c = 0x9ab456; }
		}
		return c;
	}
	function platCol(o) {
		var X = o.X, D = o.D, left = X < 0, e = left ? PL - X : X - PE, c, slab, g;
		if (e < 0.42) { c = blocks(D, e, 0.9, 0.42, [0xb8b09a, 0xaea690, 0xc2b9a2], 0x7a7466, left ? 31 : 33); }
		else { c = blocks(D, e - 0.42, 1.1, 0.75, [0x9a9688, 0x908c80, 0xa29e8e], 0x6c6a60, left ? 41 : 43); }
		g = fbm(X * 0.8, D * 0.5, 3, left ? 51 : 53);
		slab = hash(Math.floor(X / 0.06), Math.floor(D / 0.06), 9);
		if (c === 0x6c6a60 || c === 0x7a7466) { if (slab < 0.6) { c = 0x5d7a44; } }
		if (g > 0.55) { c = slab < 0.5 ? 0x5a8040 : 0x6e9448; }
		return c;
	}
	function outsideCol(x, y, o) {
		var t, top, g;
		if (o.k === K_OUTG) {
			// a sunny overgrown yard beyond the shed
			g = fbm(o.X * 0.4, o.D * 0.15, 3, 61);
			return mix(g > 0.52 ? 0xc0cc84 : 0xa9bc78, 0xd8dcbc, clamp((o.D - 26) / 50, 0.15, 0.6));
		}
		// a wood standing in the sun, and a pale sky
		top = 97 + (fbm(x / 9, 1.5, 3, 63) - 0.5) * 24 + Math.abs(x - VX) * 0.05;
		if (x > 252 && x < 262) { top = Math.min(top, 72 + (x - 257) * (x - 257) * 0.5); }
		if (y > top) {
			t = (y - top) / 22;
			g = fbm(x / 4, y / 3, 2, 67);
			return mix(g > 0.56 ? 0xc6d29a : g < 0.4 ? 0x94aa78 : 0xacbe86, 0xd2dab4, clamp(t * 0.6, 0, 0.6));
		}
		return mix(0xf6f6e6, 0xdfeaea, clamp((HZ - y) / 80, 0, 1));
	}

	// ---------------------------------------------------------------- the shell of the shed, one ray per pixel
	function shellRows(y0, y1) {
		return function (P, S) {
			var n = 480 * (P.bot - P.top), o = { k: 0, D: 0, X: 0, H: 0, sid: 0, sedge: 0, hole: 0 }, ya = Math.max(P.top, y0), yb = Math.min(P.bot, y1);
			if (!S.kind) { S.kind = new Uint8Array(n); S.top = P.top; S.bot = P.bot; }
			if (yb <= ya) { return; }
			var kd = S.kind, i0 = (ya - P.top) * 480, dd = new Float32Array((yb - ya) * 480);
			P.rect(0, ya, 480, yb - ya, function (x, y) {
				var c, sun, amb, D, fs, j = (y - P.top) * 480 + x;
				o.hole = 0; castPx(x, y, o); D = o.D; kd[j] = o.k; dd[j - i0] = D;
				switch (o.k) {
					case K_GROUND: amb = 0.95 - 0.3 * Math.exp(-(PE - o.X) / 0.45) - 0.25 * Math.exp(-(o.X - PL) / 0.45) + 0.5 * Math.exp(-(DEND - D) / 4); sun = sunAt(o.X, 0, D); c = light(groundCol(o), amb, sun * 0.92); break;
					case K_PLAT: amb = 1.0 - (Math.abs(o.X) > 7.2 ? 0.3 : 0) + 0.5 * Math.exp(-(DEND - D) / 4); sun = sunAt(o.X, HP, D); c = light(platCol(o), amb, sun * 0.92); break;
					case K_FACE: c = light(faceCol(o), o.X > 0 ? 0.6 : 0.8, o.X < 0 ? sunAt(o.X + 0.02, o.H, D) * 0.75 : 0); break;
					case K_WALL: c = light(wallCol(o), (o.X > 0 ? 0.68 : 0.8) + 0.4 * Math.exp(-(DEND - D) / 4), o.X < 0 ? sunAt(o.X + 0.05, o.H, D) * 0.85 : 0); break;
					case K_GIRD:
						fs = frac(D / 0.55); amb = (o.H - GT) / (SPR - GT);
						c = fs < 0.14 || o.H > SPR - 0.09 || o.H < GT + 0.09 || Math.abs(fs - amb) < 0.1 || Math.abs(fs - 1 + amb) < 0.1 ? 0x27322f : -2; break;
					case K_AISLE: c = aisleCol(o); break;
					case K_VAULT: c = vaultCol(o); break;
					case K_LUN: c = lunette(o); break;
					case K_END: c = light(blocks(o.X, o.H, 0.62, 0.3, [0x8a7a68, 0x7e6f60, 0x95836e], 0x5a5048, 77), 1.05, 0); break;
					case K_OUT: case K_OUTG: c = outsideCol(x, y, o); break;
					default: c = SKYC;
				}
				if (c === -2) {
					// the lattice girder is open there: the aisle roof behind it
					c = mix(aisleCol(o), 0x40564c, 0.3);
				}
				if (o.k !== K_OUT && o.k !== K_OUTG && o.k !== K_SKY) { c = haze(c, D); }
				// a pane that is gone: the sky behind it, at the sky's depth (so birds can cross it); the iron keeps its own
				if (o.hole) { kd[j] = K_HOLE; }
				return c;
			});
			var zb = P.zb, i, i1 = (yb - P.top) * 480;
			for (i = i0; i < i1; i++) { zb[i] = kd[i] === K_OUT || kd[i] === K_SKY || kd[i] === K_HOLE ? 4 : kd[i] === K_OUTG ? 8 : zOf(dd[i - i0]); }
		};
	}
	function lunette(o) {
		// the glazed screen closing the end of the vault: bars fanning out from the middle, many panes gone
		var th = Math.atan2((o.H - SPR) / RISE, o.X / CX), u = th / Math.PI * 12, rr = Math.sqrt(o.X * o.X / (CX * CX) + (o.H - SPR) * (o.H - SPR) / (RISE * RISE));
		if (Math.abs(frac(u) - 0.5) > 0.42 || Math.abs(rr - 0.55) < 0.035 || rr > 0.94 || rr < 0.12) { return 0x3a4842; }
		if (hash(Math.floor(u), rr > 0.55 ? 1 : 0, 71) < 0.45) { o.hole = 1; return 0xf2f4e4; }
		return mix(0xb8c8b0, 0xdde6d4, rr);
	}
	function glowEnd(P) {
		// light spilling in at the open end
		P.glow(VX, 108, 110, 64, 0xe0e6b8, 0.24, 1.5);
	}

	// ---------------------------------------------------------------- iron
	function bars(P) {
		var i, j, th, x0, h0, D0, D, pts;
		// glazing bars running down the vault: straight lines to the vanishing point
		for (i = 1; i < NP; i++) {
			th = i / NP * Math.PI; x0 = Math.cos(th) * CX; h0 = SPR + Math.sin(th) * RISE; D0 = 1.2;
			while (sy(h0, D0) < P.top - 4 || Math.abs(sx(x0, D0) - VX) > 300) { D0 += 0.2; }
			P.z = zOf(DEND);
			P.line(sx(x0, D0), sy(h0, D0), sx(x0, DEND), sy(h0, DEND), haze(0x2c3834, 14), 1);
			if (sc(D0) > 26) { P.line(sx(x0, D0) + (x0 > 0 ? -1 : 1), sy(h0, D0) + 1, sx(x0, 8), sy(h0, 8), 0x2c3834, 1); }
		}
		// cross bars between the rows of panes
		for (j = 0; j < 17; j++) {
			D = ROW0 + j * ROWL; if (D > DEND) { break; }
			pts = [];
			for (i = 0; i <= 40; i++) { th = i / 40 * Math.PI; pts.push(sx(Math.cos(th) * CX, D), sy(SPR + Math.sin(th) * RISE, D)); }
			P.z = zOf(D);
			P.curve(pts, haze(0x2c3834, D), Math.max(1, Math.round(sc(D) * 0.05)));
		}
	}
	function ribs(P) {
		var k;
		rib(P, DEND - 0.05);
		for (k = RIBS.length - 1; k >= 0; k--) { rib(P, RIBS[k]); }
	}
	function rib(P, D) {
		var s = sc(D), d = 0.4, pts = [], pin = [], i, th, n = 56, k, w = Math.max(1, Math.round(s * 0.055)), col = haze(0x222c2a, D), web = haze(0x2a3532, D), edge = haze(0x5a6a62, D);
		P.z = zOf(D);
		for (i = 0; i <= n; i++) {
			th = i / n * Math.PI;
			pts.push(sx(Math.cos(th) * CX, D), sy(SPR + Math.sin(th) * RISE, D));
			pin.push(sx(Math.cos(th) * (CX - d), D), sy(SPR + Math.sin(th) * (RISE - d), D));
		}
		if (s * d < 4) {
			// far ribs: a solid band
			for (i = 0; i < n; i++) { P.poly([pts[2 * i], pts[2 * i + 1], pts[2 * i + 2], pts[2 * i + 3], pin[2 * i + 2], pin[2 * i + 3], pin[2 * i], pin[2 * i + 1]], web); }
			P.curve(pts, col, 1); P.curve(pin, col, 1);
			return;
		}
		P.curve(pts, col, w); P.curve(pin, col, w);
		// the web: a zigzag between the flanges
		for (i = 0; i < n; i += 2) {
			k = i + 2;
			P.line(pts[2 * i], pts[2 * i + 1], pin[2 * k], pin[2 * k + 1], web, Math.max(1, w - 1));
			P.line(pin[2 * i], pin[2 * i + 1], pts[2 * k], pts[2 * k + 1], web, Math.max(1, w - 1));
		}
		// the light from the glass catches the underside of the inner flange
		for (i = 0; i < n; i++) { P.line(pin[2 * i], pin[2 * i + 1] + w, pin[2 * i + 2], pin[2 * i + 3] + w, edge, 1); }
	}
	function columns(P) {
		var k;
		for (k = RIBS.length - 1; k >= 0; k--) { column(P, -CX, RIBS[k]); column(P, CX, RIBS[k]); }
	}
	function column(P, X, D) {
		var s = sc(D), cx = sx(X, D), top = sy(SPR, D), bot = sy(HP, D), hw = Math.max(1, 0.17 * s), lit = X < 0, L, c0, c1, c2;
		P.z = zOf(D) + (D > 6 ? 0 : 0);
		L = P.layer(Math.floor(cx - hw * 4) - 2, Math.floor(top) - 2, Math.ceil(hw * 8) + 4, Math.ceil(bot - top) + 4);
		// shaft, base and capital, and the brackets under the girder
		L.rect(cx - hw, top, hw * 2, bot - top, 1);
		L.rect(cx - hw * 1.6, bot - 0.6 * s, hw * 3.2, 0.6 * s, 1);
		L.rect(cx - hw * 2, bot - 0.16 * s, hw * 4, 0.16 * s, 1);
		L.rect(cx - hw * 1.4, bot - 0.68 * s, hw * 2.8, 0.08 * s + 1, 1);
		L.rect(cx - hw * 1.9, top, hw * 3.8, 0.2 * s, 1);
		L.rect(cx - hw * 1.35, top + 0.2 * s, hw * 2.7, 0.16 * s, 1);
		L.poly([cx - hw, top + 0.62 * s, cx - hw - 0.55 * s, top, cx - hw, top], 1);
		L.poly([cx + hw, top + 0.62 * s, cx + hw + 0.55 * s, top, cx + hw, top], 1);
		c0 = haze(lit ? 0x1c2422 : 0x182020, D); c1 = haze(lit ? 0x2e3a36 : 0x28322f, D); c2 = haze(lit ? 0x56645a : 0x3e4a44, D);
		L.lock = true;
		L.rect(L.ox, L.oy, L.w, L.h, function (x) { var u = (x + 0.5 - cx) / hw; return u > 0.35 ? c2 : u < -0.45 ? c0 : c1; });
		// rust weeping from the bolts
		L.rect(cx - hw, top + 0.5 * s, hw * 2, bot - top - 0.5 * s, function (x, y) { return hash(x, (y / Math.max(2, s * 0.4)) | 0, 3) < 0.06 ? haze(0x5e3e2c, D) : -1; });
		L.rect(cx - hw * 1.9, top, hw * 3.8, 1, haze(0x6a786c, D));
		L.lock = false;
		P.put(L);
		// ivy climbing the column
		if (hash(Math.round(D * 10), X > 0 ? 1 : 2, 5) < 0.8) { ivy(P, cx, bot - 0.3 * s, s, 1.5 + hash(Math.round(D), X > 0 ? 3 : 4, 4) * 3.5, D, X); }
	}
	function ivy(P, cx, by, s, hgt, D, X) {
		var r = PX.rng(Math.round(D * 100 + X * 7)), k, y, x, n = Math.round(hgt * 8), lc = [0x24402a, 0x355e32, 0x4f7c3c, 0x6d9644];
		for (k = 0; k < n; k++) {
			y = by - Math.pow(r(), 0.8) * hgt * s; x = cx + (r() - 0.5) * 0.42 * s + Math.sin(y * 0.2 + D) * 0.1 * s;
			P.ellipse(x, y, Math.max(0.7, 0.08 * s), Math.max(0.7, 0.065 * s), haze(lc[(r() * (x > cx ? 4 : 2.5)) | 0], D));
		}
	}

	function rails(P, S) {
		var t, X, Dn, top = 0.15, w = 0.036;
		for (t = 0; t < 4; t++) {
			X = [T2 - G, T2 + G, T1 - G, T1 + G][t];
			Dn = 1.3;
			while (sy(top, Dn) > P.bot + 6 || sx(X, Dn) < -20) { Dn += 0.05; }
			P.z = zOf(2.5);
			// the web of the rail in its own shadow, then the rusty head
			P.poly([sx(X - w * 1.8, Dn), sy(0, Dn), sx(X + w * 1.8, Dn), sy(0, Dn), sx(X + w * 0.7, Dn), sy(top - 0.03, Dn), sx(X - w * 0.7, Dn), sy(top - 0.03, Dn), VX, HZ], 0x2e2826);
			P.poly([sx(X - w, Dn), sy(top, Dn), sx(X + w, Dn), sy(top, Dn), sx(X + w, Dn), sy(top - 0.045, Dn), sx(X - w, Dn), sy(top - 0.045, Dn), VX, HZ], 0x6a4532);
			P.line(sx(X, Dn), sy(top, Dn), sx(X, 34), sy(top, 34), 0x6a4532, 1);
			P.line(sx(X + w * 0.5, Dn), sy(top, Dn), sx(X, 12), sy(top, 12), 0x8a5c40, 1);
		}
		// depth for the rails as they recede
		var zb = P.zb, kd = S.kind, x, y, j, d;
		for (y = HZ + 1; y < P.bot; y++) {
			d = 2 * F / (y + 0.5 - HZ);
			for (x = 0; x < 480; x++) { j = (y - P.top) * 480 + x; if (zb[j] === zOf(2.5) && kd[j] === K_GROUND) { zb[j] = zOf(d); } }
		}
	}

	// ---------------------------------------------------------------- the carriage left on track 1
	var CXL = -4.65, CXR = -1.95, CD0 = 15.6, CD1 = 27.6, CFL = 1.0, CEV = 3.7;
	function carriage(P, S) {
		var o = { X: 0, H: 0, D: 0 }, x0 = Math.floor(sx(CXL, CD0)) - 2, x1 = Math.ceil(sx(CXR, CD1)) + 2, y0 = Math.floor(sy(CEV + 0.5, CD0)) - 2, y1 = Math.ceil(sy(0, CD0)) + 2;
		P.z = zOf(CD0);
		P.rect(x0, y0, x1 - x0 + 1, y1 - y0 + 1, function (x, y) {
			var a = (x + 0.5 - VX) / F, b = -(y + 0.5 - HZ) / F, X, H, D, u, c, roof, amb = 0.8, sun = 0, w;
			// the end facing us
			D = CD0; X = a * D; H = EYE + b * D; roof = CEV + 0.4 * Math.sqrt(Math.max(0, 1 - Math.pow((X - (CXL + CXR) / 2) / ((CXR - CXL) / 2), 2)));
			if (X >= CXL && X <= CXR && H >= 0.3 && H <= roof) {
				u = X - CXL;
				if (H < CFL) { c = u > 0.45 && u < 2.25 ? 0x1c1e1c : -1; if (c < 0) { return -1; } if (H > 0.85) { c = 0x2c2a26; } }
				else if (H > CEV) { c = H > roof - 0.06 ? 0x8a8c80 : 0x5c625a; if (fbm(u * 3, H * 4, 2, 5) > 0.55) { c = 0x4a6a3a; } }
				else {
					c = fbm(u * 2.5, H * 2, 2, 7) > 0.6 ? 0x6e4a32 : fbm(u * 4, H * 3, 2, 8) > 0.62 ? 0x84583a : 0x48604c;
					// a door in the middle with a window, two windows either side
					if (Math.abs(u - 1.35) < 0.42 && H < 3.4) { c = 0x3c5040; if (H > 2.3 && H < 3.1 && Math.abs(u - 1.35) < 0.28) { c = 0x1a201e; } if (Math.abs(u - 1.35) > 0.38) { c = 0x2a3630; } }
					if ((Math.abs(u - 0.42) < 0.24 || Math.abs(u - 2.28) < 0.24) && H > 2.35 && H < 3.2) { c = 0x161c1a; if (H > 3.1) { c = 0x2a3630; } }
					if (Math.abs(H - 1.9) < 0.07) { c = 0xa89a5c; }
					if (H < CFL + 0.12) { c = 0x2e2a26; }
				}
				amb = 0.95;
				return haze(light(c, amb + 0.25, 0), D);
			}
			// the long side
			if (a < 0) {
				D = CXR / a; H = EYE + b * D;
				if (D >= CD0 && D <= CD1 && H >= 0.3 && H <= CEV + 0.08) {
					u = D - CD0;
					if (H < CFL) {
						// the underframe and the bogies
						c = 0x1e201e;
						w = Math.min(Math.abs(u - 2.2), Math.abs(u - 9.6));
						if (w < 1.2 && H < 0.85) { c = Math.sqrt(Math.pow((u - (u < 6 ? 1.7 : 9.1)) / 0.45, 2) + Math.pow((H - 0.45) / 0.45, 2)) < 1 || Math.sqrt(Math.pow((u - (u < 6 ? 2.7 : 10.1)) / 0.45, 2) + Math.pow((H - 0.45) / 0.45, 2)) < 1 ? 0x3a3430 : 0x26241f; }
						else if (H < 0.6) { return -1; }
					} else if (H > CEV - 0.08) { c = 0x2a302a; }
					else {
						c = fbm(u * 0.9, H * 2.2, 2, 9) > 0.6 ? 0x6e4a32 : fbm(u * 1.7, H * 2, 2, 10) > 0.63 ? 0x84583a : 0x48604c;
						w = frac((u - 0.6) / 2.1);
						if (w < 0.58 && H > 2.25 && H < 3.25) { c = H > 3.12 || w < 0.04 || w > 0.54 ? 0x2a3630 : (hash(Math.floor((u - 0.6) / 2.1), 1, 3) < 0.5 ? 0x141a18 : 0x31403a); }
						if (Math.abs(H - 1.9) < 0.06) { c = 0xa89a5c; }
						if (H < CFL + 0.1) { c = 0x2e2a26; }
						// ivy over the side
						if (H > 2.9 - fbm(u * 0.5, 1, 2, 12) * 2.4 && fbm(u * 1.4, H * 1.8, 2, 13) > 0.5) { c = hash(u * 12 | 0, H * 12 | 0, 4) < 0.5 ? 0x3a6232 : 0x2c4e2c; }
					}
					sun = sunAt(CXR + 0.03, H, D);
					amb = 0.85 + 0.6 * Math.exp(-(DEND - D) / 4);
					return haze(light(c, amb, sun * 0.8), D);
				}
			}
			return -1;
		});
		// moss and a sapling on the roof, grass under the frame
		fern(P, sx(-3.0, CD0 + 0.3), sy(CEV + 0.35, CD0 + 0.3), 7, 401, [haze(0x2a4a2c, CD0), haze(0x48703a, CD0), haze(0x7a9a48, CD0)]);
		tufts(P, -4.8, -1.8, CD0 - 0.4, CD0 + 1.2, 10, 3);
	}

	// ---------------------------------------------------------------- plants
	// A fern clump: fronds arching out from (x, y), len pixels long; cols [stem, under, top]
	function fern(P, x, y, len, seed, cols) {
		var r = PX.rng(seed), n = 5 + ((r() * 4) | 0), k, a, L, i, t, ex, ey, p0x = x, p0y = y, p1x, p1y, p2x, p2y, bx, by, tx, ty, nl, ll, m, pts;
		for (k = 0; k < n; k++) {
			a = -Math.PI / 2 + (n > 1 ? k / (n - 1) - 0.5 : 0) * 2.7 + (r() - 0.5) * 0.35;
			L = len * (0.6 + r() * 0.4) * (1 - Math.abs(k / Math.max(1, n - 1) - 0.5) * 0.35);
			ex = Math.cos(a) * L; ey = Math.sin(a) * L;
			p1x = x + ex * 0.45; p1y = y + ey * 1.15; p2x = x + ex * 1.05; p2y = y + ey * 0.35 + L * 0.28;
			pts = [];
			for (i = 0; i <= 6; i++) { t = i / 6; pts.push((1 - t) * (1 - t) * p0x + 2 * t * (1 - t) * p1x + t * t * p2x, (1 - t) * (1 - t) * p0y + 2 * t * (1 - t) * p1y + t * t * p2y); }
			if (len < 9) { P.curve(pts, k % 2 ? cols[1] : cols[2], 1); P.curve([pts[2], pts[3] + 1, pts[6], pts[7] + 1, pts[12], pts[13]], cols[0], 1); continue; }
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
	// clumps of grass on the ground between X0 and X1, D0 and D1, kept off the deer's patch
	function tufts(P, X0, X1, D0, D1, n, seed) {
		var r = PX.rng(seed), k, X, D, s, x, y, j, h, bend, m, cols = [0x1e3420, 0x2e4c2a, 0x44703a, 0x5f8c40, 0x86a84a], dark, w, sun, ci;
		for (k = 0; k < n; k++) {
			X = X0 + r() * (X1 - X0); D = D0 + r() * (D1 - D0);
			if (X > -1.6 && X < 2.6 && D > 5.6 && D < 9.6) { continue; }
			s = sc(D); x = sx(X, D); y = sy(X >= PE || X <= PL ? HP : 0, D);
			sun = sunAt(X, 0.2, D);
			P.z = zOf(D) + 0;
			// a tussock: a dark mound with many blades fanning out of it, the tips catching what light there is
			m = 9 + ((r() * 8) | 0); dark = haze(0x182a1a, D); w = Math.max(2, 0.16 * s);
			P.ellipse(x, y - 0.5, w, Math.max(1, w * 0.4), haze(0x223a22, D));
			for (j = 0; j < m; j++) {
				h = (0.1 + r() * 0.2) * s * (1 - Math.abs(j / m - 0.5)); bend = ((j / m) - 0.5) * h * 1.3 + (r() - 0.5) * h * 0.4;
				ci = clamp(Math.round(r() * 1.6 + (j % 3 === 0 ? 0.8 : 0) + sun * 2.4), 0, 4);
				P.curve([x + (j / m - 0.5) * w * 1.4, y, x + (j / m - 0.5) * w + bend * 0.35, y - h * 0.6, x + bend, y - h], haze(cols[ci], D), 1);
			}
			P.rect(x - w * 0.8, y, w * 1.6, 1, dark);
		}
	}
	// A birch: white bark with dark marks, a light drooping crown. Stands at (X, D) on ground of height hb, h metres tall.
	function birch(P, X, D, h, lean, seed, hb) {
		var s = sc(D), bx = sx(X, D), by = sy(hb || 0, D), r = PX.rng(seed), tw = Math.max(1.4, 0.21 * s), L, k, pts, i, t, cx, cy, x, y, n, a, len, bxs = [], ys, leaf, top = by - h * s;
		var bark = [haze(0x7c8a88, D), haze(0xc4ccc4, D), haze(0xeeeee2, D)], mark = haze(0x2a2c2a, D), twig = haze(0x4a4640, D);
		P.z = zOf(D);
		pts = [bx, by + 1, bx + lean * 0.2 * s, by - h * 0.35 * s, bx + lean * 0.6 * s, by - h * 0.72 * s, bx + lean * s, top];
		L = A.limb(null, pts, tw, Math.max(1, tw * 0.3), bark, { light: 1, w: Math.ceil(Math.abs(lean) * s + tw * 4 + 8), h: Math.ceil(h * s + 6), x: Math.floor(Math.min(bx, bx + lean * s) - tw * 2 - 4), y: Math.floor(top - 2) });
		L.lock = true;
		// the dark marks of birch bark, thicker towards the foot
		n = Math.round(h * s * 0.5);
		for (k = 0; k < n; k++) {
			t = Math.pow(r(), 1.6); y = by - t * h * s; x = bx + lean * s * Math.pow(t, 1.2) + (r() - 0.5) * tw;
			L.rect(Math.round(x - tw * 0.6), Math.round(y), Math.max(1, Math.round(tw * (0.3 + r() * 0.6))), 1, mark);
		}
		L.rect(L.ox, Math.round(by - tw * 1.4), L.w, Math.round(tw * 1.6), function (px, py) { return hash(px, py >> 1, seed) < 0.55 ? haze(0x3a3a36, D) : -1; });
		L.lock = false;
		P.put(L);
		// thin branches arching up and out, and a light, drooping crown of small clumps round them
		leaf = [haze(0x24402a, D), haze(0x355e30, D), haze(0x4f7e36, D), haze(0x7ea444, D), haze(0xa6c25a, D)];
		n = 3 + Math.round(h * 0.5);
		for (k = 0; k < n; k++) {
			t = 0.45 + (k / n) * 0.5; cy = by - t * h * s; cx = bx + lean * s * Math.pow(t, 1.2);
			a = (k % 2 ? 1 : -1) * (0.6 + r() * 0.5); len = (0.12 + r() * 0.12) * h * s * (1.1 - t * 0.5);
			P.curve([cx, cy, cx + Math.sin(a) * len * 0.55, cy - len * 0.5, cx + Math.sin(a) * len, cy - len * 0.25 + len * 0.15], twig, 1);
		}
		birchCrown(P, bx + lean * s * 0.85, by - h * s * 0.7, h * s * 0.42, h * s * 0.52, leaf, r);
	}
	// A birch crown: overlapping leafy masses lit from the upper right, a few gaps where the light gets through, and strands
	// of leaves hanging from the lowest twigs
	function birchCrown(P, cx, cy, w, h, leaf, r) {
		var k, x, y, d, L, seed = (r() * 900) | 0, parts = w > 14 ? 3 : 1, pw, ph;
		for (k = 0; k < parts; k++) {
			pw = parts > 1 ? w * (0.55 + r() * 0.2) : w; ph = parts > 1 ? h * (0.55 + r() * 0.15) : h;
			x = cx + (parts > 1 ? (k - 1) * w * 0.26 + (r() - 0.5) * w * 0.1 : 0); y = cy + (parts > 1 ? (k === 1 ? -h * 0.18 : h * 0.08) : 0);
			L = A.bush(null, x, y + ph / 2 + 4, pw, ph, [leaf[0], leaf[1], leaf[2], leaf[3]], seed + k, { light: 1 });
			if (w > 10) { L.eraser = true; for (d = 0; d < 2; d++) { L.ellipse(x + (r() - 0.5) * pw * 0.5, y + (r() - 0.2) * ph * 0.4, 1 + r() * w * 0.05, 1 + r() * w * 0.04, 1); } L.eraser = false; }
			L.edge(1, -1, leaf[4], 0.55);
			P.put(L);
		}
		for (k = 0; k < Math.round(w * 0.3); k++) {
			x = Math.round(cx + (r() - 0.5) * w * 0.85); y = Math.round(cy + h * 0.28 + r() * h * 0.15); d = 2 + ((r() * h * 0.22) | 0);
			P.rect(x, y, 1, d, leaf[1]); P.px(x + 1, y + d - 1, leaf[2]); P.px(x, y + d, leaf[0]);
		}
	}
	function plantsFar(P, S) {
		var k, r = PX.rng(5);
		// willowherb, ferns and grass along the far tracks
		var D, X;
		birch(P, -1.4, 22, 4.2, 0.2, 21);
		birch(P, 1.0, 19.5, 3.2, -0.2, 22);
		birch(P, -3.7, 17.6, 6.5, 0.25, 23);
		for (k = 0; k < 12; k++) {
			D = 14 + r() * 13; X = -4.6 + r() * 6;
			P.z = zOf(D);
			fern(P, sx(X, D), sy(0, D), 0.55 * sc(D), 200 + k, [haze(0x2a4a2c, D), haze(0x40683a, D), haze(0x6a944a, D)]);
		}
	}
	function plantsMid(P, S) {
		var k, r = PX.rng(9), D, X;
		birch(P, -4.4, 14.8, 7.2, -0.3, 31);
		birch(P, -3.6, 12.6, 9.4, 0.65, 32);
		birch(P, 3.6, 14.2, 3.0, 0.15, 33, HP);
		birch(P, -2.35, 10.7, 4.6, 0.3, 34);
		for (k = 0; k < 16; k++) {
			D = 9.4 + r() * 6; X = k < 6 ? PE - 0.35 + r() * 0.2 : k < 11 ? T1 + (r() - 0.5) * 2.4 : PL + 0.3 + r() * 0.3;
			P.z = zOf(D);
			fern(P, sx(X, D), sy(0, D), (0.5 + r() * 0.3) * sc(D), 300 + k, [haze(0x1f3a26, D), haze(0x37603a, D), haze(0x5e8c42, D)]);
		}
		tufts(P, -4.9, -4.3, 7.5, 14, 8, 7);
		tufts(P, 1.2, 1.7, 7.5, 14, 6, 8);
	}
	function plantsNear(P, S) {
		var k, r = PX.rng(13), D, X;
		birch(P, -4.5, 7.3, 3.4, 0.1, 41);
		for (k = 0; k < 12; k++) {
			D = 3.6 + r() * 5; X = k < 3 ? PE - 0.25 + r() * 0.1 : k < 10 ? T1 + (r() - 0.5) * 2.6 : -1.9 + r() * 0.4;
			P.z = zOf(D);
			fern(P, sx(X, D), sy(0, D), (0.45 + r() * 0.3) * sc(D), 400 + k, [0x1c3424, 0x30583a, 0x55843e]);
		}
		tufts(P, -4.9, -4.4, 3.2, 7.5, 6, 11);
		tufts(P, 1.3, 1.7, 3.2, 7.5, 5, 12);
		// the right platform: weeds in the joints, thicker toward the wall, ferns at the foot of the wall
		// weeds come up along the joints between slabs, in runs, and thickly at the foot of the wall
		for (k = 0; k < 7; k++) { D = 2.8 + k * 0.95 + r() * 0.3; X = 2.2 + r() * 3; tufts(P, X, X + 0.6 + r() * 1.4, D, D + 0.04, 3 + ((r() * 3) | 0), 60 + k); }
		tufts(P, 7.4, 8.6, 2.6, 9.0, 26, 15);
		for (k = 0; k < 5; k++) { D = 3.2 + k * 1.3 + r() * 0.6; X = 8.1 + r() * 0.5; P.z = zOf(D); fern(P, sx(X, D), sy(HP, D), (0.5 + r() * 0.3) * sc(D), 450 + k, [0x1c3424, 0x30583a, 0x55843e]); }
		// broken glass from the roof, lying where it fell
		S.shards = [];
		for (k = 0; k < 14; k++) {
			D = 3.4 + r() * 6; X = k < 9 ? 2.0 + r() * 5.5 : -4.8 + r() * 0.5;
			var x = sx(X, D), y = sy(X >= PE ? HP : 0, D), w = Math.max(2, 0.12 * sc(D) * (0.6 + r())), h2 = Math.max(1, w * 0.4);
			P.z = zOf(D);
			P.poly([x - w / 2, y, x + w * 0.1, y - h2, x + w / 2, y - h2 * 0.3, x, y + 0.6], haze(0x9ab4a8, D));
			P.px(Math.round(x), Math.round(y - h2 * 0.5), haze(0xd8e8dc, D));
			S.shards.push([Math.round(x), Math.round(y - h2 * 0.5), zOf(D)]);
		}
	}

	// ---------------------------------------------------------------- shafts of sun
	// where a ray of sun from (X, H, D) comes down: on the track bed, a platform, the left platform's face or the left wall
	function landing(X, H, D) {
		var Xg = X - SUNK * H, Xp = X - SUNK * (H - HP);
		if (Xp >= PE && X >= PE) { return [Xp, HP, D]; }
		if (Xg > PL) { return [Xg, 0, D]; }
		if (Xp > PL) { return [PL, H - (X - PL) / SUNK, D]; }
		if (Xp >= -WR) { return [Xp, HP, D]; }
		return [-WR, H - (X + WR) / SUNK, D];
	}
	function hull(pts) {
		var lo = [], up = [], i, p;
		function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
		pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
		for (i = 0; i < pts.length; i++) { p = pts[i]; while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) { lo.pop(); } lo.push(p); }
		for (i = pts.length - 1; i >= 0; i--) { p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) { up.pop(); } up.push(p); }
		up.pop(); lo.pop();
		return lo.concat(up);
	}
	// A shaft: the screen polygon swept by one missing pane's light from the roof to where it lands, with the edge lines
	// kept so a pixel's distance inside the shaft is quick to find.
	function shaft(corners, D0, D1, k) {
		var pts = [], i, c, g, h, e = [], n, a, b, len, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, ytop = 1e9, ybot = -1e9;
		for (i = 0; i < corners.length; i++) {
			c = corners[i]; g = landing(c[0], c[1], c[2]);
			pts.push([sx(c[0], c[2]), sy(c[1], c[2])], [sx(g[0], g[2]), sy(g[1], g[2])]);
			ytop = Math.min(ytop, sy(c[1], c[2])); ybot = Math.max(ybot, sy(g[1], g[2]));
		}
		h = hull(pts); n = h.length;
		for (i = 0; i < n; i++) {
			a = h[i]; b = h[(i + 1) % n]; len = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) || 1;
			// inside is to the right of each edge going round (the hull runs clockwise on the screen)
			e.push(-(b[1] - a[1]) / len, (b[0] - a[0]) / len, 0);
			e[e.length - 1] = -(e[e.length - 3] * a[0] + e[e.length - 2] * a[1]);
			x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]);
		}
		return { e: e, n: n, x0: Math.floor(x0) - 1, x1: Math.ceil(x1) + 1, y0: Math.floor(y0) - 1, y1: Math.ceil(y1) + 1, D0: D0, D1: D1, k: k, ytop: ytop, ybot: ybot };
	}
	// how far inside the shaft (x, y) is, in pixels (negative outside)
	function inShaft(B, x, y) {
		var i, d, m = 1e9, e = B.e;
		for (i = 0; i < B.n; i++) { d = e[3 * i] * x + e[3 * i + 1] * y + e[3 * i + 2]; if (d < m) { m = d; } }
		return m;
	}
	function makeShafts() {
		var out = [], k, i, j, th0, th1, D0, D1, cs, side, X0, X1, inset = 0.06;
		for (k = 0; k < GONE_V.length; k++) {
			i = GONE_V[k][0]; j = GONE_V[k][1];
			th0 = (i + inset) / NP * Math.PI; th1 = (i + 1 - inset) / NP * Math.PI; D0 = ROW0 + (j + 0.03) * ROWL; D1 = ROW0 + (j + 0.97) * ROWL;
			cs = [[Math.cos(th0) * CX, SPR + Math.sin(th0) * RISE, D0], [Math.cos(th1) * CX, SPR + Math.sin(th1) * RISE, D0], [Math.cos(th0) * CX, SPR + Math.sin(th0) * RISE, D1], [Math.cos(th1) * CX, SPR + Math.sin(th1) * RISE, D1]];
			out.push(shaft(cs, D0, D1, j === 3 && i < 5 ? 1.7 : 0.65));
		}
		for (k = 0; k < GONE_A.length; k++) {
			side = GONE_A[k][0]; i = GONE_A[k][1]; j = GONE_A[k][2];
			X0 = CX + i * 1.6 + 0.05; X1 = CX + (i + 1) * 1.6 - 0.05; D0 = ROW0 + (j + 0.03) * ROWL; D1 = ROW0 + (j + 0.97) * ROWL;
			cs = [[side * X0, SPR - (X0 - CX) * 0.25, D0], [side * X1, SPR - (X1 - CX) * 0.25, D0], [side * X0, SPR - (X0 - CX) * 0.25, D1], [side * X1, SPR - (X1 - CX) * 0.25, D1]];
			out.push(shaft(cs, D0, D1, 0.7));
		}
		return out;
	}
	// the air in the shafts glows; whatever stands in one (leaves, iron, a bench) is lit
	function sunShafts(P, S) {
		var B, k, x, y, d, i, zb = P.zb, c = P.c, m = P.m, base = S.base, top = P.top, a, zn, zf, lit, r, g, b, fade, j, lv;
		for (k = 0; k < S.shafts.length; k++) {
			B = S.shafts[k]; zn = zOf(B.D0); zf = zOf(B.D1);
			for (y = Math.max(top, B.y0); y <= Math.min(P.bot - 1, B.y1); y++) {
				fade = clamp((y - B.ytop) / Math.max(1, B.ybot - B.ytop), 0, 1);
				for (x = Math.max(0, B.x0); x <= Math.min(479, B.x1); x++) {
					d = inShaft(B, x + 0.5, y + 0.5); if (d <= 0) { continue; }
					i = (y - top) * 480 + x; if (!m[i] || zb[i] > zn) { continue; }
					j = i * 3; r = c[j]; g = c[j + 1]; b = c[j + 2];
					lit = zb[i] > zf && zb[i] < zn && (r !== base[j] || g !== base[j + 1] || b !== base[j + 2]);
					a = clamp(d / 2.5, 0, 1);
					if (lit) {
						// what faces the sun catches it: bright leaves glow, the gaps between stay dark
						lv = clamp(((r * 0.3 + g * 0.59 + b * 0.11) / 255 - 0.16) / 0.3, 0, 1) * clamp(d / 6, 0, 1) * 0.7;
						r = r + (Math.min(255, r * 1.6 + 70) - r) * lv; g = g + (Math.min(255, g * 1.3 + 46) - g) * lv; b = b + (Math.min(255, b * 1.05 + 16) - b) * lv;
					}
					a *= B.k * (0.15 - 0.06 * fade);
					c[j] = clamp(r + 255 * a, 0, 255); c[j + 1] = clamp(g + 226 * a, 0, 255); c[j + 2] = clamp(b + 140 * a, 0, 255);
					if (P.d[i] < 80) { P.d[i] = 80; }
				}
			}
		}
	}


	// ---------------------------------------------------------------- the deer
	// Sprites are DW x DH with the ground under the middle of the body at (DOX, DOY). The deer faces right; facing left is
	// the same sprite mirrored (its light comes from above, so the mirror still looks right).
	var DK = sc(7.4) * 0.95 / 21, DW = 75, DH = 82, DOX = 37, DOY = 78, STEP = 12.2;
	var DEER_LIT = { body: [0x7a4024, 0xb26a38, 0xe0a060], far: [0x58301e, 0x864c2c, 0xa8683c], belly: 0xdcc09c, legIn: 0xc49c78, cream: 0xead4ac, white: 0xf6f0e2, dark: 0x2a1a14, ear: 0xd8a47c, hoof: 0x3a2a22 };
	var DEER_SHADE = { body: [0x40302c, 0x6a4a3c, 0x8a644c], far: [0x30262a, 0x4c3a36, 0x5e483e], belly: 0x8c7a6a, legIn: 0x76665a, cream: 0x9e9484, white: 0xb8b6aa, dark: 0x1e1816, ear: 0x8a6a5a, hoof: 0x2a2220 };
	// Form for the body layer, read from its outline: a lit band along the back and neck, the mid flank, a shaded lower
	// flank, a pale belly and inner thigh along the underside, a white patch at the back of the haunch (left of rx) and a pale
	// throat down the front of the neck (right of tx, above ty).
	function deerForm(L, C, rx, tx, ty) {
		var w = L.w, h = L.h, m = L.m, c = L.c, bb = L._box(), x, y, i, up, dn, lf, rt, th, col;
		if (!bb) { return; }
		for (y = bb[1]; y <= bb[3]; y++) {
			for (x = bb[0]; x <= bb[2]; x++) {
				i = y * w + x; if (!m[i]) { continue; }
				up = 0; while (up < 6 && y - up > 0 && m[i - (up + 1) * w]) { up++; }
				dn = 0; while (dn < 6 && y + dn + 1 < h && m[i + (dn + 1) * w]) { dn++; }
				lf = 0; while (lf < 3 && x - lf > 0 && m[i - lf - 1]) { lf++; }
				rt = x + 1 < w && m[i + 1] ? 1 : 0;
				th = up + dn + 1;
				if (up === 0 || (up === 1 && th >= 7)) { col = C.body[2]; }
				else if (dn === 0) { col = th >= 3 ? C.belly : C.body[0]; }
				else if ((dn === 1 && th >= 6) || (dn === 2 && th >= 9)) { col = C.body[0]; }
				else { col = C.body[1]; }
				if (!rt && up >= 1 && x + L.ox >= tx && y + L.oy <= ty) { col = C.belly; }
				if (x + L.ox <= rx && up >= 2 && dn >= 2 && lf <= 1) { col = lf === 0 ? C.white : C.cream; }
				c[i * 3] = col >> 16 & 255; c[i * 3 + 1] = col >> 8 & 255; c[i * 3 + 2] = col & 255;
			}
		}
	}
	// the inside of an ear: every pixel with the ear all round it
	function earIn(L, col) {
		var w = L.w, m = L.m, c = L.c, bb = L._box(), x, y, i;
		if (!bb) { return; }
		for (y = bb[1] + 1; y < bb[3]; y++) {
			for (x = bb[0] + 1; x < bb[2]; x++) {
				i = y * w + x;
				if (m[i] && m[i - 1] && m[i + 1] && m[i - w] && m[i + w]) { c[i * 3] = col >> 16 & 255; c[i * 3 + 1] = col >> 8 & 255; c[i * 3 + 2] = col & 255; }
			}
		}
	}
	// two-bone reach: the joint between a root and a target, bending to the side dir (+1 or -1)
	function reach(ax, ay, tx, ty, l1, l2, dir) {
		var dx = tx - ax, dy = ty - ay, d = Math.sqrt(dx * dx + dy * dy) || 0.001, c, h, ux, uy;
		if (d > l1 + l2 - 0.05) { d = l1 + l2 - 0.05; }
		c = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = Math.sqrt(Math.max(0, l1 * l1 - c * c));
		ux = dx / Math.sqrt(dx * dx + dy * dy || 1); uy = dy / Math.sqrt(dx * dx + dy * dy || 1);
		return [ax + ux * c - uy * h * dir, ay + uy * c + ux * h * dir];
	}
	// One pose of the deer. p: { tilt: radians (front up is negative), lift: px the body is raised, neck: 0 head up .. 1 head
	// down grazing, nod: px the head dips, ears: 0 pricked .. 1 turned out, look: 0 in profile, 1 facing us, 2 looking back,
	// hoof: [[dx, dy] x 4] for near hind, near fore, far hind, far fore (from where each stands), tail: 1 flicked up }
	function deerPose(Q, p, C) {
		var tilt = p.tilt || 0, lift = p.lift || 0, cs = Math.cos(tilt), sn = Math.sin(tilt), hf = p.hoof || [[0, 0], [0, 0], [0, 0], [0, 0]], nk = p.neck || 0, o = { light: 1, ly: 2.6, keep: true };
		var K = C.k || DK;
		function T(x, y) { var yy = y + 17; return [DOX + (x * cs - yy * sn) * K, DOY + (-17 - lift + x * sn + yy * cs) * K]; }
		function leg(far, hind) {
			// a slender leg in flat colour: the far legs darker, the near ones with a shaded back edge
			var k = (hind ? 0 : 1) + (far ? 2 : 0), h = hf[k], base = hind ? (far ? -5 : -7) : (far ? 4 : 6), top, hx = DOX + (base + h[0]) * K, hy = DOY - 1 + h[1] * K, j, c = far ? C.far[1] : C.body[1], dk = far ? C.far[0] : C.body[0];
			if (hind) {
				top = T(-5 + (far ? 1.5 : 0) + h[0] * 0.2, -14);
				j = reach(top[0], top[1], hx, hy, 7.6 * K, 6.6 * K, 1);
				Q.line(top[0], top[1], j[0], j[1], c, 2);
				Q.line(j[0], j[1], hx, hy, c, 1);
				if (!far) { Q.line(top[0] - 1, top[1] + 1, j[0] - 1, j[1], dk, 1); Q.line(top[0] + 1, top[1] + 1, (top[0] + j[0]) / 2 + 1, (top[1] + j[1]) / 2, C.belly, 1); }
				else { Q.line(j[0], j[1], hx, hy, C.legIn, 1); }
			} else {
				top = T(5.5 + (far ? -1.5 : 0), -14);
				j = reach(top[0], top[1], hx, hy, 6.8 * K, 6.8 * K, -1);
				Q.line(top[0], top[1], j[0], j[1], c, 2);
				Q.line(j[0], j[1], hx, hy, c, 1);
				if (!far) { Q.line(top[0] - 1, top[1], j[0] - 1, j[1], dk, 1); Q.px(Math.round(j[0]) + 1, Math.round(j[1]), C.body[1]); }
				else { Q.line(j[0], j[1], hx, hy, C.legIn, 1); }
			}
			Q.rect(Math.round(hx) - 1, Math.round(hy), 2, 1, C.hoof);
		}
		// the head: a wedge round its skull at (hx, hy), muzzle pointing at angle ang; look 1: facing us
		function head(L, hx, hy, ang, look) {
			var pts = look === 1 ? [-2.1, -2.0, 2.1, -2.0, 2.4, 0.6, 1.0, 4.4, -1.0, 4.4, -2.4, 0.6] : [-2.5, -0.5, -1.5, -2.2, 1.1, -2.1, 5.0, -0.8, 5.6, 0.4, 4.7, 1.2, 1.0, 2.2, -1.9, 1.8], out = [], i, ca = Math.cos(ang), sa = Math.sin(ang), u, v;
			for (i = 0; i < pts.length; i += 2) {
				u = pts[i] * K; v = pts[i + 1] * K;
				if (look === 1) { out.push(hx + u, hy + v); } else { out.push(hx + u * ca - v * sa, hy + u * sa + v * ca); }
			}
			L.poly(out, 1);
		}
		function earPts(hx, hy, ang, ears, near, look) {
			// an ear: a leaf from the poll, pricked up and back, or turned out to listen
			var bu = -1.0 * K, bv = -1.9 * K, a, len = 5.4 * K, w = 1.15 * K, ca = Math.cos(ang), sa = Math.sin(ang), bx, by, dx, dy, nx, ny;
			if (look === 1) { bx = hx + (near ? 1.5 : -1.5) * K; by = hy - 1.8 * K; a = near ? -0.8 - ears * 0.5 : -2.34 + ears * 0.5; }
			else { bx = hx + bu * ca - bv * sa + (near ? 0 : 0.9 * K); by = hy + bu * sa + bv * ca - (near ? 0 : 0.3 * K); a = ang - 2.1 + (near ? 0 : 0.4) + ears * (near ? -0.8 : 0.45); if (ang > 0.9) { a = (near ? -1.25 : -1.95) + ears * (near ? 0.5 : -0.4); } }
			dx = Math.cos(a); dy = Math.sin(a); nx = -dy; ny = dx;
			if (near && ears > 0.5) { w = 1.6 * K; len = 4.6 * K; }
			return [bx - nx * w * 0.7, by - ny * w * 0.7, bx + dx * len * 0.5 - nx * w, by + dy * len * 0.5 - ny * w, bx + dx * len, by + dy * len, bx + dx * len * 0.5 + nx * w, by + dy * len * 0.5 + ny * w, bx + nx * w * 0.7, by + ny * w * 0.7];
		}
		// neck path and head placement: held up, or reaching down to the grass, or turned to look back
		var nb = T(6.5, -19), hx, hy, j1, ang, gy = DOY - (6 + lift) * K, ne;
		hx = nb[0] + (6.8 + nk * 2.6) * K; hy = nb[1] - 11.5 * K + nk * (gy - nb[1] + 11.5 * K) + (p.nod || 0) * K; ang = 0.4 + nk * 0.9;
		// the neck joins the head at the back of the jaw (up) or at the poll (head down)
		ne = [hx + (-1.5 * Math.cos(ang) - 1.0 * Math.sin(ang)) * K, hy + (-1.5 * Math.sin(ang) + 1.0 * Math.cos(ang)) * K];
		j1 = [nb[0] + (3.6 + nk * 2.6) * K, (nb[1] + ne[1]) / 2 + (-1 + nk * 2) * K];
		leg(true, true); leg(true, false);
		var BL = A.solid(Q, C.body, function (L) {
			var ch = T(4.4, -16.8), md = T(-0.8, -19.2), hn = T(-6.8, -18.6), wi = T(6.6, -19.8), bl = T(1.8, -16.6), md2 = T(-3.6, -19.4);
			// a deep chest, the belly tucked up toward the flank, a round haunch a little higher than the withers
			L.blobs([[md[0], md[1], 6.2 * K, 3.2 * K], [md2[0], md2[1], 3.6 * K, 3.2 * K], [ch[0], ch[1], 4.4 * K, 4.7 * K], [bl[0], bl[1], 3.4 * K, 2.8 * K], [hn[0], hn[1], 4.5 * K, 4.6 * K], [wi[0], wi[1], 2.8 * K, 2.8 * K]], 1);
			L.curve([nb[0], nb[1] + 1.5 * K, j1[0], j1[1], ne[0], ne[1]], 1, function (t) { return (5 - t * 2.4) * K; });
			head(L, hx, hy, ang, p.look);
			L.poly(earPts(hx, hy, ang, p.ears || 0, false, p.look), 1);
		}, o);
		deerForm(BL, C, T(-8.6, -18)[0], T(7, -19)[0], T(6, -19.5)[1]); Q.put(BL);
		// the near ear over the head, paler inside, then the markings
		BL = A.solid(Q, C.body, function (L) { L.poly(earPts(hx, hy, ang, p.ears || 0, true, p.look), 1); }, o);
		earIn(BL, C.ear); Q.put(BL);
		var r1 = T(-11.6, -20.5 - (p.tail ? 1.5 : 0)), r2 = T(-11.3, -18.2), bl = T(-5, -14), bl2 = T(3, -13.2), th, ca = Math.cos(ang), sa = Math.sin(ang), e, n, w, m;
		Q.rect(Math.round(r2[0]), Math.round(r2[1]) - 1, 1, 3, C.white); Q.px(Math.round(r2[0]) + 1, Math.round(r2[1]) - 1, C.cream);
		Q.px(Math.round(r1[0]), Math.round(r1[1]), p.tail ? C.white : C.dark); Q.px(Math.round(r1[0]), Math.round(r1[1]) + 1, C.white);
		Q.line(bl[0], bl[1], bl2[0], bl2[1], C.cream, 1);
		if (C.spots) { e = T(-3, -18.5); n = T(1.5, -19); w = T(-6, -17.5); Q.px(Math.round(e[0]), Math.round(e[1]), C.white); Q.px(Math.round(n[0]), Math.round(n[1]), C.white); Q.px(Math.round(w[0]), Math.round(w[1]), C.cream); }
		if (p.look === 1) {
			Q.px(Math.round(hx - 2 * K), Math.round(hy), C.dark); Q.px(Math.round(hx + 1.2 * K), Math.round(hy), C.dark);
			Q.rect(Math.round(hx - 1), Math.round(hy + 3.4 * K), 2, 1, C.dark); Q.px(Math.round(hx - 0.5), Math.round(hy + 1.2 * K), C.cream);
			Q.rect(Math.round(hx - 1), Math.round(hy + 4.5 * K), 2, 1, C.white);
		} else {
			th = function (u, v) { return [Math.round(hx + (u * ca - v * sa) * K), Math.round(hy + (u * sa + v * ca) * K)]; };
			e = th(0.5, -0.6); n = th(5.2, 0.1); w = th(3.6, 1.6); m = th(0.6, 1.9);
			Q.px(e[0] - 1, e[1], C.cream); Q.px(e[0], e[1] + 1, C.cream);
			Q.px(e[0], e[1], C.dark); Q.px(n[0], n[1], C.dark); Q.px(w[0], w[1], C.white); Q.px(m[0], m[1], C.cream);
		}
		leg(false, true); leg(false, false);
	}
	// every pose the story needs, in order; each becomes a sunlit and a shaded sprite
	var POSES = (function () {
		var out = [], k, ph, i, hf, S0 = [[0, 0], [0, 0], [0, 0], [0, 0]];
		function walk(ph) {
			var r = [], i, f, x, y, phase = [0, 0.25, 0.5, 0.75];
			for (i = 0; i < 4; i++) {
				f = (ph + phase[i]) % 1;
				if (f < 0.6) { x = 3 - f / 0.6 * 6; y = 0; } else { x = -3 + (f - 0.6) / 0.4 * 6; y = -2.6 * Math.sin(Math.PI * (f - 0.6) / 0.4); }
				r.push([x, y]);
			}
			return r;
		}
		out.push({ n: "graze", neck: 1, hoof: [[-1, 0], [1, 0], [1, 0], [-1, 0]] });
		out.push({ n: "nibble", neck: 1, nod: 1, ears: 0.2, hoof: [[-1, 0], [1, 0], [1, 0], [-1, 0]] });
		out.push({ n: "flick", neck: 1, ears: 0.9, tail: 1, hoof: [[-1, 0], [1, 0], [1, 0], [-1, 0]] });
		out.push({ n: "raise", neck: 0.5, hoof: [[-1, 0], [1, 0], [1, 0], [-1, 0]] });
		out.push({ n: "alert", neck: 0, hoof: S0 });
		out.push({ n: "listen", neck: 0, ears: 1, hoof: S0 });
		out.push({ n: "atus", neck: 0, look: 1, hoof: S0 });
		out.push({ n: "sniff", neck: 0.62, nod: 0, ears: 0.3, hoof: [[0, 0], [1, 0], [0, 0], [0, 0]] });
		for (k = 0; k < 6; k++) { out.push({ n: "walk" + k, neck: 0.18, nod: k % 3 === 0 ? 0 : 1, hoof: walk(k / 6) }); }
		// climbing onto the platform: front feet up, body tilting, then the hind feet
		out.push({ n: "up0", neck: 0.1, tilt: -0.12, lift: 1, hoof: [[1, 0], [4, -7], [-1, 0], [1, 0]] });
		out.push({ n: "up1", neck: 0.05, tilt: -0.24, lift: 5, hoof: [[1, 0], [8, -STEP], [0, 0], [7, -STEP]] });
		out.push({ n: "up2", neck: 0.15, tilt: -0.1, lift: 10, hoof: [[2.5, -13], [7, -STEP], [1.5, -12.5], [5, -STEP]] });
		out.push({ n: "up3", neck: 0.15, tilt: 0, lift: STEP, hoof: [[5, -STEP], [6, -STEP], [5, -STEP], [5, -STEP]] });
		// stepping down off it, facing the way it goes
		out.push({ n: "dn0", neck: 0.25, tilt: 0.1, lift: STEP, hoof: [[0, -STEP], [5, -6], [0, -STEP], [1, -STEP]] });
		out.push({ n: "dn1", neck: 0.3, tilt: 0.3, lift: 7, hoof: [[0, -STEP], [6, 0], [-0.5, -STEP], [4, 0]] });
		out.push({ n: "dn1b", neck: 0.25, tilt: 0.12, lift: 6, hoof: [[1, -11.5], [6, 0], [0.5, -11], [4, 0]] });
		out.push({ n: "dn2", neck: 0.2, tilt: 0.12, lift: 2, hoof: [[3, -3], [6, 0], [2, -5], [5, 0]] });
		return out;
	})();
	function poseIndex(n) { var k; for (k = 0; k < POSES.length; k++) { if (POSES[k].n === n) { return k; } } return 0; }
	function deerSprites(P, S, cols, rim) {
		var k, out = [];
		for (k = 0; k < POSES.length; k++) {
			(function (p) {
				out.push(P.sprite(DW, DH, function (Q) { deerPose(Q, p, cols); if (rim) { Q.edge(0, -1, 0xffe2a8, 0.65); } }));
			})(POSES[k]);
		}
		return out;
	}

	// ---------------------------------------------------------------- things left behind
	// A box seen from the eye, faces shaded by the light: col(face, X, H, D) gives the colour of the face that is nearest
	// there (0 the end facing us, 1 the side facing the tracks, 2 the top, or the underside when it is above the eye).
	function box(P, X0, X1, H0, H1, D0, D1, col) {
		var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i, k, X, H, D, cx, cy;
		for (i = 0; i < 8; i++) { X = i & 1 ? X1 : X0; H = i & 2 ? H1 : H0; D = i & 4 ? D1 : D0; cx = sx(X, D); cy = sy(H, D); x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy); }
		P.rect(Math.floor(x0), Math.floor(y0), Math.ceil(x1) - Math.floor(x0) + 1, Math.ceil(y1) - Math.floor(y0) + 1, function (x, y) {
			var a = (x + 0.5 - VX) / F, b = -(y + 0.5 - HZ) / F, best = 1e9, face = -1, D2, X2, H2, Xs, Ht;
			X2 = a * D0; H2 = EYE + b * D0; if (X2 >= X0 && X2 <= X1 && H2 >= H0 && H2 <= H1) { best = D0; face = 0; }
			Xs = X0 > 0 ? X0 : X1 < 0 ? X1 : null;
			if (Xs !== null && Math.abs(a) > 0.00001) { D2 = Xs / a; H2 = EYE + b * D2; if (D2 >= D0 && D2 <= D1 && H2 >= H0 && H2 <= H1 && D2 < best) { best = D2; face = 1; } }
			Ht = H1 < EYE ? H1 : H0 > EYE ? H0 : null;
			if (Ht !== null && Math.abs(b) > 0.00001) { D2 = (Ht - EYE) / b; X2 = a * D2; if (D2 >= D0 && D2 <= D1 && X2 >= X0 && X2 <= X1 && D2 < best) { best = D2; face = 2; } }
			if (face < 0) { return -1; }
			return col(face, a * best, EYE + b * best, best);
		});
	}
	// a colour for a face of something on the right platform: the top in whatever sun reaches it, the sides in shade
	function lit3(c, face, X, H, D) { return haze(light(c, face === 2 ? 2.2 : face === 1 ? 1.35 : 1.7, face === 2 ? sunAt(X, H, D) * 0.9 : face === 1 && X < 0 ? sunAt(X + 0.02, H, D) * 0.7 : 0), D); }
	function bench(P) {
		var X0 = 4.05, D0 = 7.05, D1 = 8.45, Hs = HP + 0.44, k, wood = [0x8a5a34, 0x7a4e2e, 0x96643a];
		P.z = zOf(D0) - 1;
		// cast iron ends
		for (k = 0; k < 2; k++) {
			(function (D) {
				box(P, X0 - 0.02, X0 + 0.5, HP, HP + 0.06, D, D + 0.06, function (f, X, H, D2) { return lit3(0x2a302c, f, X, H, D2); });
				box(P, X0 + 0.02, X0 + 0.06, HP, Hs, D, D + 0.06, function (f, X, H, D2) { return lit3(0x2a302c, f, X, H, D2); });
				box(P, X0 + 0.38, X0 + 0.44, HP, HP + 0.95, D, D + 0.06, function (f, X, H, D2) { return lit3(0x2a302c, f, X, H, D2); });
				box(P, X0, X0 + 0.42, Hs + 0.18, Hs + 0.22, D, D + 0.06, function (f, X, H, D2) { return lit3(0x2a302c, f, X, H, D2); });
			})(k ? D1 - 0.06 : D0);
		}
		// slats of the seat and the back, one missing
		for (k = 0; k < 4; k++) { if (k !== 2) { box(P, X0 + k * 0.1, X0 + k * 0.1 + 0.075, Hs, Hs + 0.035, D0, D1, function (f, X, H, D) { return lit3(wood[(k + (f === 2 ? 0 : 1)) % 3], f, X, H, D); }); } }
		for (k = 0; k < 3; k++) { box(P, X0 + 0.4, X0 + 0.43, Hs + 0.12 + k * 0.13, Hs + 0.21 + k * 0.13, D0, D1, function (f, X, H, D) { return lit3(f === 1 ? 0x7a4e2e : 0x5e3c26, f, X, H, D); }); }
	}
	function trolley(P) {
		var X0 = 2.75, X1 = 3.55, D0 = 4.5, D1 = 6.1, Hb = HP + 0.48, k, s = sc(5.3), wx, wy, r;
		P.z = zOf(D0) - 1;
		box(P, X0, X1, Hb - 0.08, Hb, D0, D1, function (f, X, H, D) { return lit3(f === 2 ? (frac(X * 7) < 0.12 ? 0x4a3424 : 0x7e5a3c) : 0x4a3a2e, f, X, H, D); });
		// the near wheel on its axle, spokes and an iron tyre
		wx = sx(X0 - 0.03, 5.3); wy = sy(HP + 0.27, 5.3); r = 0.27 * s;
		P.ellipse(wx, wy, r * 0.42, r, 0x1c201e);
		P.ellipse(wx, wy, r * 0.3, r * 0.82, haze(0x3a3430, 5.3));
		for (k = 0; k < 6; k++) { P.line(wx, wy, wx + Math.cos(k * 1.047) * r * 0.3, wy + Math.sin(k * 1.047) * r * 0.82, 0x1c201e, 1); }
		P.ellipse(wx, wy, 1.2, 1.4, 0x5a4a3c);
		// the handle reaching up at the near end
		P.line(sx(X0 + 0.1, D0), sy(Hb, D0), sx(X0 + 0.2, D0 - 0.5), sy(Hb + 0.62, D0 - 0.5), 0x2a2420, 2);
		P.line(sx(X0 + 0.2, D0 - 0.5), sy(Hb + 0.62, D0 - 0.5), sx(X0 + 0.7, D0 - 0.5), sy(Hb + 0.62, D0 - 0.5), 0x2a2420, 2);
		// the luggage nobody came back for: a leather case with straps, a hat box, a small trunk
		box(P, X0 + 0.08, X0 + 0.66, Hb, Hb + 0.2, D0 + 0.25, D0 + 0.95, function (f, X, H, D) { var c = f === 2 ? 0x8e5a32 : 0x6e4228; if (Math.abs(D - (D0 + 0.45)) < 0.03 || Math.abs(D - (D0 + 0.75)) < 0.03) { c = 0x3a2418; } if (f === 1 && Math.abs(H - Hb - 0.1) < 0.025) { c = 0xc0a060; } return lit3(c, f, X, H, D); });
		box(P, X0 + 0.15, X0 + 0.6, Hb + 0.2, Hb + 0.42, D0 + 1.05, D0 + 1.45, function (f, X, H, D) { return lit3(f === 2 ? 0x2e5a5a : 0x24484a, f, X, H, D); });
		box(P, X0 + 0.1, X0 + 0.7, Hb, Hb + 0.2, D0 + 1.0, D1 - 0.05, function (f, X, H, D) { var c = f === 2 ? 0x6a6a5e : 0x4e5048; if (frac(D * 5) < 0.1) { c = 0x8a7a50; } return lit3(c, f, X, H, D); });
		P.px(sx(X0 + 0.08, D0 + 0.6), sy(Hb + 0.12, D0 + 0.6), 0xd8b870);
	}
	function clockAndSign(P) {
		var D = 8.95, s = sc(D), cx = sx(3.25, D), cy = sy(4.55, D), r = 0.42 * s, bx0 = sx(CX - 0.15, D), by = sy(5.02, D), k, a, gy = sy(3.62, D), gw = 32, gx = Math.round(cx - gw / 2);
		P.z = zOf(D) + 1;
		// the bracket from the column, with a curl under it
		P.rect(Math.round(cx), Math.round(by), Math.round(bx0 - cx), 2, 0x1e2624);
		P.curve([bx0 - 2, by + 2, bx0 - 0.5 * s, by + 0.5 * s, bx0 - 1.1 * s, by + 0.2 * s, bx0 - 1.0 * s, by + 0.05 * s], 0x1e2624, 1);
		P.rect(Math.round(cx) - 1, Math.round(by), 2, Math.round(cy - r - by) + 1, 0x1e2624);
		// the clock: an iron rim, a pale face, stopped at a quarter to five
		P.circle(cx, cy, r + 1.6, 0x1a2220);
		P.circle(cx - 0.4, cy - 0.4, r + 0.6, 0x3a4640);
		P.circle(cx, cy, r, 0xe4e2d2);
		P.ellipse(cx + r * 0.35, cy - r * 0.35, r * 0.45, r * 0.3, 0xf4f2e6);
		for (k = 0; k < 12; k++) { a = k / 12 * 6.2832; P.px(Math.round(cx + Math.sin(a) * (r - 1.4)), Math.round(cy - Math.cos(a) * (r - 1.4)), k % 3 ? 0x8a8a80 : 0x2a2a28); }
		P.line(cx, cy, cx + Math.sin(4.75 / 12 * 6.2832) * r * 0.5, cy - Math.cos(4.75 / 12 * 6.2832) * r * 0.5, 0x1e1e1c, 1);
		P.px(Math.round(cx), Math.round(cy), 0x8a2a22);
		// the sign under it on two rods
		P.rect(gx + 4, Math.round(cy + r + 1), 1, Math.round(gy - cy - r), 0x1e2624); P.rect(gx + gw - 5, Math.round(cy + r + 1), 1, Math.round(gy - cy - r), 0x1e2624);
		P.rect(gx, Math.round(gy), gw, 11, 0x1a2a2c);
		P.rect(gx + 1, Math.round(gy) + 1, gw - 2, 9, 0x2c4a52);
		P.rect(gx + 1, Math.round(gy) + 1, gw - 2, 1, 0x4a6e74);
		P.text("TRACK 2", gx + 3, Math.round(gy) + 3, 0xe8e4d0, 1);
		P.rect(gx + gw - 7, Math.round(gy) + 7, 4, 2, 0x6a4a32);
	}
	function lamp(P, X, D) {
		var s = sc(D), x = Math.round(sx(X, D)), y0 = sy(HP, D), y1 = sy(4.0, D), lw = Math.max(3, Math.round(0.28 * s));
		P.z = zOf(D);
		P.rect(x - 1, Math.round(y1), 2, Math.round(y0 - y1), haze(0x222a28, D));
		P.rect(x - 2, Math.round(y0 - 0.4 * s), 4, Math.round(0.4 * s), haze(0x222a28, D));
		P.rect(x - (lw >> 1), Math.round(y1 - lw * 1.3), lw, Math.round(lw * 1.3), haze(0x1c2422, D));
		P.rect(x - (lw >> 1) + 1, Math.round(y1 - lw * 1.3) + 1, lw - 2, Math.round(lw * 1.3) - 2, haze(0x8a9a88, D));
		P.poly([x - (lw >> 1) - 1, y1 - lw * 1.3, x, y1 - lw * 1.9, x + (lw >> 1) + 1, y1 - lw * 1.3], haze(0x1c2422, D));
		P.rect(x - 3, Math.round(y1) + 2, 6, 1, haze(0x222a28, D));
	}
	function propsStep(P, S) {
		lamp(P, 4.9, 13.2);
		lamp(P, -6.6, 11.2);
		bench(P);
		clockAndSign(P);
		trolley(P);
		// willowherb flowering along the platform edge, and a few by track 1
		var r = PX.rng(77), k, D, X, x, y, h, j;
		for (k = 0; k < 18; k++) {
			D = 4.2 + r() * 11; X = k < 11 ? PE - 0.2 - r() * 0.25 : T1 + (r() - 0.5) * 2.2; if (X > -1.6 && D > 5.6 && D < 9.6 && X < 2.6) { continue; }
			P.z = zOf(D); x = sx(X, D); y = sy(0, D); h = (0.5 + r() * 0.4) * sc(D);
			P.line(x, y, x + (r() - 0.5) * 2, y - h, haze(0x3c5a32, D), 1);
			for (j = 0; j < h * 0.4; j++) { P.px(Math.round(x + (r() - 0.5) * 2.2), Math.round(y - h + j * 1.1), haze(j % 3 ? 0xc65a8a : 0xe88ab0, D)); }
		}
	}

	// ---------------------------------------------------------------- the puddle between the tracks
	var PUD_X = -1.85, PUD_D = 3.95;
	function puddle(P, S) {
		var o = { k: 0, D: 0, X: 0, H: 0 }, y0 = Math.floor(sy(0, PUD_D + 0.45)), y1 = Math.ceil(sy(0, PUD_D - 0.45)), pts = [];
		P.z = Z_PUDDLE;
		P.rect(60, y0, 160, y1 - y0 + 1, function (x, y) {
			var a = (x + 0.5 - VX) / F, b = -(y + 0.5 - HZ) / F, D = EYE / -b, X = a * D, e = (X - PUD_X) / 0.58, f = (D - PUD_D) / 0.34, c, rr;
			rr = e * e + f * f; if (rr > 1 + (noise(X * 4, D * 4, 9) - 0.5) * 0.9) { return -1; }
			// what the water sees: the roof, from the mirror image of the eye
			cast(X / D, EYE / D, -EYE, o);
			c = o.k === K_VAULT ? vaultCol(o, true) : o.k === K_AISLE ? aisleCol(o) : o.k === K_GIRD ? 0x27322f : o.k === K_LUN || o.k === K_OUT ? 0xe8eedc : 0x3a4440;
			if (rr < 0.5 && hash(x, y, 4) < 0.04) { pts.push([x, y]); }
			c = mix(PX.mul(c, 0xeaf6f2), 0x1e2e2c, 0.1);
			// a wet dark rim, and the water a touch darker nearest us where it looks down into the mud
			return mix(c, 0x0c1412, clamp((rr - 0.55) * 1.8, 0, 0.7) + clamp((PUD_D - 0.1 - D) * 0.8, 0, 0.2));
		});
		S.pudPts = pts; S.pudX = sx(PUD_X, PUD_D); S.pudY = sy(0, PUD_D);
	}

	// ---------------------------------------------------------------- the dark frame nearest the eye
	function strand(P, x, y, len, r, lf, sway) {
		var L = P.layer(Math.floor(x) - 8, Math.floor(y) - 2, 16, Math.ceil(len) + 6), n, ex = x + (r() - 0.5) * 6;
		L.curve([x, y, x + (r() - 0.5) * 4, y + len * 0.5, ex, y + len], 1, 1);
		for (n = 0; n < len / 3.5; n++) { L.ellipse(x + (ex - x) * n * 3.5 / len + (r() - 0.5) * 4, y + n * 3.5 + r() * 2, 1.2 + r() * 1.3, 0.9 + r() * 0.8, 1); }
		L.lock = true; L.rect(L.ox, L.oy, L.w, L.h, function (px, py) { return lf[(hash(px >> 1, py >> 1, 5) * 3) | 0]; }); L.lock = false;
		L.edge(0, 1, 0x4a6a3a, 0.7); L.edge(1, 0, 0x3e5a34, 0.4);
		return { s: P.sprite(L.trim()), tipX: ex, tipY: y + len };
	}
	function front(P, S) {
		var top = P.top, bot = P.bot, k, r = PX.rng(91), L, x, y, len, lf = [0x0c1412, 0x14201c, 0x1e3024, 0x34502c], v;
		P.z = 250;
		// ivy massed on the nearest girders, dark against the glass, edges caught by the light
		L = P.layer();
		L.rect(0, top, 70, 24 - top, function (px, py) { return py < 22 + (noise(px / 9, 1, 3) - 0.6) * 30 - px * 0.32 ? 1 : -1; });
		L.rect(396, top, 84, 10 - top, function (px, py) { return py < 8 + (noise(px / 7, 2, 4) - 0.5) * 16 - (480 - px) * 0.08 ? 1 : -1; });
		L.lock = true; L.rect(0, top, 480, bot - top, function (px, py) { return lf[(hash(px >> 1, py >> 1, 5) * 3) | 0]; }); L.lock = false;
		L.edge(0, 1, 0x4a6a3a, 0.7); L.edge(1, 0, 0x3e5a34, 0.4);
		P.put(L);
		// strands hanging from it, which the draught moves
		S.vines = [];
		for (k = 0; k < 9; k++) {
			x = r() * 100; y = top + r() * (30 - top) * 0.3; len = 24 + r() * 70 - x * 0.3 + (y - top) * 0.2;
			S.vines.push(strand(P, x, Math.max(y, top), len - Math.max(0, top - y), r, lf));
		}
		for (k = 0; k < 8; k++) { x = 412 + r() * 66; y = top + r() * 8; len = 10 + r() * 34 + (x - 410) * 0.45; S.vines.push(strand(P, x, y, len, r, lf)); }
		// the strand the drip runs down, over the puddle
		v = strand(P, S.pudX - 1, top, 96 - top, PX.rng(17), lf);
		S.vines.push(v); S.dripVine = v;
		// big ferns in the near corners
		P.z = 252;
		fern(P, 22, bot + 2, 70 + (bot - 270) * 0.3, 501, [0x0e1a14, 0x183024, 0x2c4a30]);
		fern(P, 92, bot + 10, 46, 502, [0x0e1a14, 0x1a3226, 0x2e4c32]);
		fern(P, 462, bot + 4, 58 + (bot - 270) * 0.3, 503, [0x0e1a14, 0x183024, 0x2c4a30]);
		// in the tall picture the near track comes much closer: frame it with ferns too
		if (bot > 300) {
			fern(P, 124, bot - 2, 86, 504, [0x101c16, 0x1e3a28, 0x3a6034]);
			fern(P, 392, bot - 4, 92, 505, [0x101c16, 0x1e3a28, 0x3a6034]);
			fern(P, 168, bot + 4, 50, 506, [0x0e1a14, 0x1a3226, 0x2e4c32]);
		}
	}

	// the edges of the picture fall into shade, so the eye goes to the light in the middle
	function vignette(P) {
		P.each(function (x, y, c) {
			var dx = (x - 250) / 300, dy = (y - 118) / 190, k = dx * dx * 0.9 + dy * dy * (y > 118 ? 1.3 : 0.5);
			k = clamp((k - 0.28) * 0.85, 0, 0.62);
			return k <= 0 ? -1 : mix(c, PX.mul(c, 0x3a5458), k);
		});
	}

	// ---------------------------------------------------------------- light that changes, and the small living things
	function lightSetup(P, S) {
		var k, B, x, y, d, i, zb = P.zb, top = P.top, n = 480 * (P.bot - P.top), dm = new Uint8Array(n), zn, zf, v, pts = [], j;
		S.P = P;
		// where the deer stands in the sun: the shafts that cross its distance
		for (k = 0; k < S.shafts.length; k++) {
			B = S.shafts[k];
			if (B.D0 > DEER_D + 0.3 || B.D1 < DEER_D - 0.3) { continue; }
			for (y = Math.max(top, B.y0); y <= Math.min(P.bot - 1, B.y1); y++) {
				for (x = Math.max(0, B.x0); x <= Math.min(479, B.x1); x++) {
					d = inShaft(B, x + 0.5, y + 0.5); if (d <= 0) { continue; }
					i = (y - top) * 480 + x; v = Math.round(clamp(d / 2, 0, 1) * 16); if (v > dm[i]) { dm[i] = v; }
				}
			}
		}
		// the glazing bars between neighbouring holes would print thin shadows on the deer that read as the rails behind
		// it; close those gaps
		var dm2 = new Uint8Array(n), row0, xx;
		for (y = 0; y < P.bot - top; y++) {
			row0 = y * 480;
			for (x = 0; x < 480; x++) { v = 0; for (xx = Math.max(0, x - 3); xx <= Math.min(479, x + 3); xx++) { if (dm[row0 + xx] > v) { v = dm[row0 + xx]; } } dm2[row0 + x] = v; }
		}
		S.deerMask = dm2;
		// passing cloud: everything the sun touches dims and cools a little
		S.cloud = P.light({ levels: 3, fn: function (c, amt) { return mix(c, PX.mul(c, 0x808c90), amt * 0.66); } }, function (Q, S2) {
			var k2, B2, x2, y2, d2, i2, z2 = S2.P.zb, qc = Q.c, qm = Q.m, t2 = Q.oy, zn2, zf2, v2, kd = S2.kind, nn = Q.w * Q.h;
			// the sunny world beyond the open end goes dull too
			for (i2 = 0; i2 < nn; i2++) { k2 = kd[i2]; if ((k2 === K_OUT || k2 === K_OUTG) && z2[i2] < 40) { qc[i2 * 3] = 85; qm[i2] = 255; } }
			for (k2 = 0; k2 < S2.shafts.length; k2++) {
				B2 = S2.shafts[k2]; zn2 = zOf(B2.D0); zf2 = zOf(B2.D1);
				for (y2 = Math.max(t2, B2.y0); y2 <= Math.min(t2 + Q.h - 1, B2.y1); y2++) {
					for (x2 = Math.max(0, B2.x0); x2 <= Math.min(479, B2.x1); x2++) {
						d2 = inShaft(B2, x2 + 0.5, y2 + 0.5); if (d2 <= 0) { continue; }
						i2 = (y2 - t2) * 480 + x2; if (z2[i2] > zn2) { continue; }
						v2 = (z2[i2] >= zf2 ? 1 : 0.4) * clamp(d2 / 2.5, 0, 1) * 255;
						if (v2 > qc[i2 * 3]) { qc[i2 * 3] = v2; qm[i2] = 255; }
					}
				}
			}
			// the last use of what each pixel's ray met
			S2.kind = null;
		});
		// leaves of the birch in the sun that glitter as they stir
		for (k = 0; k < S.shafts.length; k++) {
			B = S.shafts[k]; if (B.D0 < 11.5 || B.D0 > 12.5) { continue; }
			zn = zOf(B.D0); zf = zOf(B.D1);
			for (y = Math.max(top, B.y0); y <= Math.min(P.bot - 1, B.y1); y++) {
				for (x = Math.max(0, B.x0); x <= Math.min(479, B.x1); x++) {
					i = (y - top) * 480 + x; j = i * 3;
					if (zb[i] > zf && zb[i] < zn && P.c[j + 1] > 150 && P.c[j] > 110 && hash(x, y, 3) < 0.08 && inShaft(B, x + 0.5, y + 0.5) > 2) { pts.push([x, y]); }
				}
			}
		}
		S.glitter = pts;
		// glints only on glass that nothing painted later (the trolley, the near ferns) has covered
		S.shards = S.shards.filter(function (q) { return q[0] >= 0 && q[0] < 480 && q[1] >= top && q[1] < P.bot && zb[(q[1] - top) * 480 + q[0]] <= q[2]; });
	}
	var FAWN = { k: sc(13) * 0.62 / 21, spots: 1 };
	function hazeCols(C, D) {
		var o = {}, k;
		for (k in C) { if (C.hasOwnProperty(k)) { o[k] = typeof C[k] === "number" && k !== "k" && k !== "spots" ? haze(C[k], D) : C[k]; } }
		o.body = [haze(C.body[0], D), haze(C.body[1], D), haze(C.body[2], D)]; o.far = [haze(C.far[0], D), haze(C.far[1], D), haze(C.far[2], D)];
		return o;
	}
	function critters(P, S) {
		var fc = hazeCols({ body: [0x5e3a2a, 0x96603e, 0xc08458], far: [0x4a3024, 0x6e4a34, 0x8a5e40], belly: 0xd4b690, legIn: 0xa88464, cream: 0xe2ccaa, white: 0xf2ecdc, dark: 0x2a1c16, ear: 0xc89a78, hoof: 0x3a2a22, k: FAWN.k, spots: 1 }, 13);
		fc.k = FAWN.k; fc.spots = 1;
		S.fawn = {};
		["graze", "nibble", "raise", "alert", "listen"].forEach(function (name) {
			S.fawn[name] = P.sprite(DW, DH, function (Q) { deerPose(Q, POSES[poseIndex(name)], fc); });
		});
		var pg = { g: 0x7a7e8c, d: 0x3e4250, h: 0x5e6272, k: 0x4e7e72, m: 0x7a5a8a, b: 0x2a2a2e, f: 0xc06a6a, w: 0x9094a2 };
		S.pigeon = [
			P.sprite(["....hh.", "...hhhb", "..km...", ".wggggg", "ddwgggg", "d..ggg.", "...f.f."], pg),
			P.sprite(["......", "....hh.", "...khhb", ".wgmgg.", "ddwgggg", "d..ggg.", "...f.f."], pg),
			P.sprite(["...ww....", "..wwww...", "dgggggghb", "...ddd...", "........"], pg),
			P.sprite([".........", "........", "dgggggghb", "..wwww...", "...ww...."], pg),
			P.sprite([".........", ".wwwwww..", "dgggggghb", "........."], pg)
		];
		var bf = { y: 0xf4ee9c, Y: 0xd8c860, b: 0x3a3424, w: 0xf6f4ea, W: 0xc8c8be };
		S.fly = [
			[P.sprite(["yy.yy", "YybyY", ".y.y."], bf), P.sprite([".y.y.", ".yby.", "..y.."], bf), P.sprite(["..y..", "..b..", "..y.."], bf)],
			[P.sprite(["ww.ww", "WwbwW", ".w.w."], bf), P.sprite([".w.w.", ".wbw.", "..w.."], bf), P.sprite(["..w..", "..b..", "..w.."], bf)]
		];
		var fx = { o: haze(0xc06a34, 40), O: haze(0x8a4a2a, 40), w: haze(0xe8dcc8, 40), d: haze(0x3a2a22, 40) };
		S.fox = [P.sprite(["d.......", ".ooooo.o", "OoooooOw", ".O.O.O.."], fx), P.sprite(["d.......", ".ooooo.o", "OoooooOw", "..O.O..O"], fx)];
		S.leaf = [P.sprite(["yg"], { y: 0xc8c45a, g: 0x8aa040 }), P.sprite(["y", "g"], { y: 0xc8c45a, g: 0x8aa040 })];
	}

	function sceneSteps() {
		return [
			// the shell in bands of rows, so no one step holds the page up for long; the last runs to the foot of the picture
			shellRows(-200, -70), shellRows(-70, 0), shellRows(0, 50), shellRows(50, 100), shellRows(100, 140), shellRows(140, 180), shellRows(180, 230), shellRows(230, 290), shellRows(290, 1e4),
			function (P, S) { glowEnd(P); S.base = new Uint8ClampedArray(P.c); S.shafts = makeShafts(); bars(P); },
			function (P) { ribs(P); },
			function (P) { columns(P); },
			function (P, S) { rails(P, S); },
			function (P, S) { carriage(P, S); plantsFar(P, S); },
			function (P, S) { plantsMid(P, S); },
			function (P, S) { plantsNear(P, S); },
			function (P, S) { propsStep(P, S); },
			function (P, S) { sunShafts(P, S); S.base = null; },
			function (P, S) { vignette(P); puddle(P, S); front(P, S); },
			function (P, S) { lightSetup(P, S); critters(P, S); },
			function (P, S) { S.deerLit = deerSprites(P, S, DEER_LIT, true); },
			function (P, S) { S.deerShade = deerSprites(P, S, DEER_SHADE); }
		];
	}

	// a sprite drawn sunlit where the mask (0..16) says the sun reaches, while lev (the sun now) is on; in shade elsewhere
	function sprLit(R, sl, ss, x, y, flip, z, mask, lev) {
		var q1 = sl.q, q2 = ss.q, w = sl.w, h = sl.h, top = R.top, rows = R.bot - R.top, ib = R.ib, zb = R.zb, px0, py0, by, dx, i, k, v;
		x = Math.round(x); y = Math.round(y) - top;
		for (py0 = 0; py0 < h; py0++) {
			by = y + py0; if (by < 0 || by >= rows) { continue; }
			for (px0 = 0; px0 < w; px0++) {
				k = py0 * w + (flip ? w - 1 - px0 : px0); v = q1[k]; if (!v) { continue; }
				dx = x + px0; if (dx < 0 || dx >= 480) { continue; }
				i = by * 480 + dx; if (zb[i] > z) { continue; }
				ib[i] = lev && mask[i] > 8 ? v : (q2[k] || v);
			}
		}
	}

	function start(R, S) {
		var k, r = R.rnd;
		var wind = FX.wind(R, { base: 0.15, gust: 0.8, speed: 0.7 });
		var gy = Math.round(sy(0, DEER_D)), STEPPX = Math.round(STEP * DK), home = Math.round(sx(-0.1, DEER_D)), DZ = zOf(DEER_D) + 1;
		var shadowT = R.table(function (c) { return PX.mul(c, 0x8a96a0); });
		var I = { graze: poseIndex("graze"), nibble: poseIndex("nibble"), flick: poseIndex("flick"), raise: poseIndex("raise"), alert: poseIndex("alert"), listen: poseIndex("listen"), atus: poseIndex("atus"), sniff: poseIndex("sniff"), walk: poseIndex("walk0"), up: poseIndex("up0"), dn: poseIndex("dn0") };
		// The story: graze facing left; lift the head and listen; turn and walk to the platform; step up; look about (and
		// at us); turn, step down, walk back, graze again. Each step: [name, seconds, pose (or -1 = walk cycle), x from, x to, on the platform]
		var CLIMB = [["walkR", 0, -1, home, 276, 0], ["up", 0.38, I.up, 276, 277, 0], ["up", 0.42, I.up + 1, 277, 280, 0], ["up", 0.34, I.up + 2, 280, 289, 0], ["up", 0.3, I.up + 3, 289, 293, 0], ["walk", 1.1, -1, 293, 302, 1]];
		var LOOK = [["look", 1.3, I.alert], ["look", 1.1, I.listen], ["look", 0.9, I.alert], ["look", 2.6, I.atus], ["look", 0.7, I.alert], ["look", 1.8, I.sniff], ["look", 0.8, I.alert]];
		var DOWN = [["dn", 0.4, I.dn, 302, 300, 0], ["dn", 0.45, I.dn + 1, 300, 296, 0], ["dn", 0.25, I.dn + 2, 296, 292, 0], ["dn", 0.36, I.dn + 3, 292, 287, 0], ["walkL", 0, -1, 287, home, 0]];
		var deer = { st: "graze", tm: 0, len: 7 + r() * 4, x: home, face: -1, up: 0, pose: I.graze, chew: 0, flickAt: 2 + r() * 4, seq: null, si: 0, wph: 0, look: 0, fawnAlert: -1 };
		function play(seq) { deer.st = "seq"; deer.seq = seq; deer.si = 0; deer.tm = 0; }
		function walkPose(dt) { deer.wph += dt * 7.5; return I.walk + (Math.floor(deer.wph) % 6); }
		function stepDeer(dt) {
			var q, f, sp = 11;
			deer.tm += dt;
			if (deer.st === "graze") {
				// head down: nibbling in pulses, an ear or the tail flicking now and then
				deer.chew += dt;
				deer.pose = Math.floor(deer.chew * 2.4) % 3 === 2 ? I.nibble : I.graze;
				deer.flickAt -= dt; if (deer.flickAt < 0) { deer.pose = I.flick; if (deer.flickAt < -0.3) { deer.flickAt = 2.5 + r() * 5; } }
				if (deer.tm > deer.len) { deer.st = "raise"; deer.tm = 0; }
			} else if (deer.st === "raise") {
				deer.pose = I.raise; if (deer.tm > 0.35) { deer.st = "alert"; deer.tm = 0; deer.fawnAlert = 0.7; }
			} else if (deer.st === "alert") {
				deer.pose = deer.tm < 1.3 ? I.alert : deer.tm < 2.4 ? I.listen : deer.tm < 2.9 ? I.alert : deer.tm < 3.6 ? I.listen : I.alert;
				if (deer.tm > 4.1) { deer.face = 1; deer.wph = 0; play(CLIMB); }
			} else if (deer.st === "seq") {
				q = deer.seq[deer.si];
				if (q[0] === "walkR" || q[0] === "walkL") {
					deer.x += (q[4] > q[3] ? 1 : -1) * sp * dt; deer.pose = walkPose(dt); deer.up = q[5];
					if ((q[4] > q[3] && deer.x >= q[4]) || (q[4] < q[3] && deer.x <= q[4])) { deer.x = q[4]; next(); }
				} else if (q[0] === "look") {
					deer.pose = q[2]; deer.up = 1;
					if (deer.tm > q[1]) { next(); }
				} else {
					f = clamp(deer.tm / q[1], 0, 1); deer.x = q[3] + (q[4] - q[3]) * PX.ease.io(f); deer.up = q[5];
					deer.pose = q[2] < 0 ? walkPose(dt) : q[2];
					if (deer.tm > q[1]) { next(); }
				}
			} else if (deer.st === "lower") {
				deer.pose = I.raise; if (deer.tm > 0.4) { deer.st = "graze"; deer.tm = 0; deer.len = 8 + r() * 10; deer.chew = 0; }
			}
		}
		function next() {
			deer.si++; deer.tm = 0;
			if (deer.si < deer.seq.length) { return; }
			if (deer.seq === CLIMB) { play(LOOK); }
			else if (deer.seq === LOOK) { deer.face = -1; deer.wph = 0; play(DOWN); }
			else { deer.st = "lower"; deer.tm = 0; deer.up = 0; deer.x = home; }
		}
		// the fawn by the far end grazes, and looks up a moment after its mother does
		var fawn = { tm: 0, alert: 0, x: Math.round(sx(0.45, 13)), y: Math.round(sy(0, 13)), z: zOf(13) + 1 };
		// pigeons up in the ironwork: where they can sit
		var PERCH = [[Math.round(sx(-CX, 11.9)) + 1, Math.round(sy(SPR, 11.9)) - 7, zOf(11.9) + 1], [Math.round(sx(3.25, 8.95)) - 3, Math.round(sy(4.55, 8.95) - 0.42 * sc(8.95)) - 8, zOf(8.95) + 1],
			[Math.round(sx(CX, 11.9)) - 3, Math.round(sy(SPR, 11.9)) - 7, zOf(11.9) + 1], [Math.round(sx(CX, 15.2)) - 3, Math.round(sy(SPR, 15.2)) - 7, zOf(15.2) + 1], [Math.round(sx(-CX, 15.2)), Math.round(sy(SPR, 15.2)) - 7, zOf(15.2) + 1]];
		var pigs = [{ at: 0, face: 1, bob: 0 }, { at: 1, face: -1, bob: 1.3 }, { at: 3, face: -1, bob: 2.1 }], hop = R.every(14, 30);
		// the one pigeon in the air, if any (made once, reused for every flight)
		var flight = { on: false, p: pigs[0], from: PERCH[0], to: PERCH[0], dest: 0, f: 0.5, len: 1.5 };
		var flies = [{ x: 262, y: 150, p: 0, rest: 0, k: 0 }, { x: 318, y: 140, p: 3, rest: 0, k: 1 }];
		// dust and seeds in the shafts
		var motes = [], tot = 0, wsum = [], B;
		for (k = 0; k < S.shafts.length; k++) { B = S.shafts[k]; tot += (B.x1 - B.x0) * (B.y1 - B.y0) * B.k; wsum.push(tot); }
		for (k = 0; k < Math.round(90 * R.life); k++) {
			var pick = r() * tot, q2 = 0; while (wsum[q2] < pick) { q2++; }
			motes.push({ b: q2, u: r(), v: r(), p: r() * 6.28, s: 0.5 + r(), c: r() < 0.3 ? 1 : 0 });
		}
		var moteC = [R.col(0xd8d4a8), R.col(0xfff6d0)], dropC = R.col(0xdff0f0), glintC = R.col(0xffffff);
		var rings = FX.rings(R, { col: 0x8aa6a2, z: Z_PUDDLE, flat: 0.3 });
		var drip = { grow: 0, y: -1, v: 0, wait: 1.5 };
		var tw = FX.twinkle(R, S.glitter, { cols: [0xd8e070, 0xf8f4b0], speed: 1.6, rest: 0.55 });
		var pudTw = FX.twinkle(R, S.pudPts, { cols: [0xb8ccc8, 0xeef6f2], speed: 1.1, rest: 0.8, z: Z_PUDDLE });
		var glassTw = FX.twinkle(R, S.shards, { cols: [0xd8e8dc, 0xffffff], speed: 0.5, rest: 0.92 });
		var flock = FX.flock(R, { col: 0x6a7078, y0: P_TOPSKY(R), y1: 70, z: 5, every: [28, 70], speed: 22, n: [3, 6] });
		var grassA = FX.grass(R, { x0: 40, x1: 150, y: function (x) { return 238 + (150 - x) * 0.12; }, jitter: 18, n: 46, h: [6, 13], cols: [0x22402a, 0x355a32, 0x507a3a, 0x7a9a44], wind: wind, seed: 5, sway: 0.6 });
		// frames of each hanging strand swinging from where it is tied: the top row stays, the tip moves by each amount
		var VAMT = [-2, -1, 0, 1, 2];
		function hang(s, amounts, power) {
			var out = [], n, a, f, x, y, sh, pad = 0, q, w2;
			for (n = 0; n < amounts.length; n++) { pad = Math.max(pad, Math.ceil(Math.abs(amounts[n]))); }
			w2 = s.w + pad * 2;
			for (n = 0; n < amounts.length; n++) {
				a = amounts[n]; q = new Uint8Array(w2 * s.h);
				for (y = 0; y < s.h; y++) {
					f = y / Math.max(1, s.h - 1); sh = Math.round(a * Math.pow(f, power)) + pad;
					for (x = 0; x < s.w; x++) { if (s.q[y * s.w + x]) { q[y * w2 + x + sh] = s.q[y * s.w + x]; } }
				}
				out.push({ w: w2, h: s.h, x: s.x - pad, y: s.y, q: q });
			}
			return out;
		}
		var vines = S.vines.map(function (v) { return hang(v.s, VAMT, 1.2); });
		function vineFrame(j, t) { return clamp(2 + Math.round(wind.at(vines[j][2].x) * 1.6 + Math.sin(t * 0.7 + j) * 0.5), 0, 4); }
		var so = { flip: false, z: 0 };
		function spr(s, x, y, flip, z) { so.flip = flip; so.z = z; R.spr(s, x, y, so); }
		function perchTaken(m) { var n; for (n = 0; n < pigs.length; n++) { if (pigs[n].at === m) { return true; } } return false; }
		// the stopped clock: its minute hand is drawn live, because once in a long while it gives a tick and falls back
		var CLK = { x: sx(3.25, 8.95), y: sy(4.55, 8.95), r: 0.42 * sc(8.95) * 0.78, z: zOf(8.95) + 1, c: R.col(0x1e1e1c), wait: 95 + r() * 70, f: 0 };
		var cloud = { lv: 0, due: 18 + r() * 20, hold: 0, phase: 0 }, fox = { x: -1, wait: 42 + r() * 40, f: 0 }, leaf = { on: false, wait: 9 + r() * 12, x: 0, y: 0, vy: 0, p: 0, land: 0 };
		function P_TOPSKY(R2) { return Math.max(R2.top + 4, -60); }
		// Each part of the scene that moves has its own small function, so a rare event (the fox, a pigeon's flight) only
		// unsettles its own code and the busy loops get fast on their own.
		function foxStep(dt) {
			// a fox trots past beyond the open end now and then
			fox.wait -= dt;
			if (fox.wait < 0 && (fox.x >= 0 || R.life > 0)) {
				if (fox.x < 0) { fox.x = 176; }
				fox.x += dt * 7; fox.f += dt * 6;
				spr(S.fox[Math.floor(fox.f) % 2], fox.x, 127, false, 9);
				if (fox.x > 300) { fox.x = -1; fox.wait = 90 + r() * 80; }
			}
		}
		function cloudStep(dt) {
			// clouds over the roof now and then: the shafts dim and come back
			cloud.due -= dt;
			if (cloud.due < 0) {
				cloud.phase += dt;
				cloud.lv = cloud.phase < 3.5 ? PX.ease.io(cloud.phase / 3.5) : cloud.phase < 3.5 + cloud.hold ? 1 : 1 - PX.ease.io((cloud.phase - 3.5 - cloud.hold) / 4.5);
				if (cloud.phase > 8 + cloud.hold) { cloud.due = 30 + r() * 45; cloud.phase = 0; cloud.lv = 0; cloud.hold = 2 + r() * 6; }
			}
			if (cloud.lv > 0.02) { R.lit(S.cloud, cloud.lv); }
		}
		function clockStep(dt) {
			// the minute hand ticks on once in a long while
			var a = 0.75;
			CLK.wait -= dt;
			if (CLK.wait < 0) { CLK.f = -CLK.wait; a = CLK.f < 0.15 ? 0.75 + CLK.f / 0.15 / 60 : CLK.f < 1.6 ? 0.75 + 1 / 60 : CLK.f < 1.75 ? 0.75 + (1.75 - CLK.f) / 0.15 / 60 : 0.75; if (CLK.f > 1.8) { CLK.wait = 120 + r() * 90; } }
			R.line(CLK.x, CLK.y, CLK.x + Math.sin(a * 6.2832) * CLK.r, CLK.y - Math.cos(a * 6.2832) * CLK.r, CLK.c, CLK.z);
		}
		function pigeonStep(dt, t) {
			// pigeons: bobbing on their perches; one flies across to another now and then
			var j, q, m, f, x, y;
			if (!flight.on && hop(dt) && R.life > 0) {
				j = (r() * pigs.length) | 0; q = pigs[j];
				do { m = (r() * PERCH.length) | 0; } while (m === q.at || perchTaken(m));
				flight.on = true; flight.p = q; flight.from = PERCH[q.at]; flight.to = PERCH[m]; flight.dest = m; flight.f = 0; flight.len = 1.6 + r();
				q.at = -1;
			}
			for (j = 0; j < pigs.length; j++) {
				q = pigs[j]; if (q.at < 0) { continue; }
				m = PERCH[q.at]; q.bob += dt;
				spr(S.pigeon[Math.sin(q.bob * 1.7) > 0.75 || (Math.sin(q.bob * 0.37) > 0.9) ? 1 : 0], m[0], m[1], q.face < 0, m[2]);
			}
			if (flight.on) {
				flight.f += dt / flight.len; f = PX.ease.io(Math.min(1, flight.f));
				x = flight.from[0] + (flight.to[0] - flight.from[0]) * f; y = flight.from[1] + (flight.to[1] - flight.from[1]) * f - Math.sin(Math.PI * f) * 16;
				spr(S.pigeon[2 + (Math.floor(t * 9) % 3)], x - 1, y + 1, flight.to[0] < flight.from[0], Math.max(flight.from[2], flight.to[2]));
				if (flight.f >= 1) { flight.p.at = flight.dest; flight.p.face = flight.to[0] < flight.from[0] ? -1 : 1; flight.on = false; }
			}
		}
		function fawnStep(dt) {
			var pose;
			fawn.tm += dt;
			if (deer.fawnAlert >= 0) { deer.fawnAlert -= dt; if (deer.fawnAlert < 0) { fawn.alert = 5 + r() * 2; fawn.tm = 0; deer.fawnAlert = -1; } }
			if (fawn.alert > 0) {
				fawn.alert -= dt;
				pose = fawn.alert > 2.5 && fawn.alert < 3.6 ? "listen" : "alert";
				if (fawn.tm < 0.2 || fawn.alert < 0.3) { pose = "raise"; }
			} else { pose = Math.floor(fawn.tm * 1.9) % 4 === 3 ? "nibble" : "graze"; }
			spr(S.fawn[pose], fawn.x - DOX, fawn.y - DOY, true, fawn.z);
		}
		function deerDraw(lev) {
			// the deer, sunlit where the shaft reaches it, its shadow on the lit ground
			var x = Math.round(deer.x), y = gy - (deer.up ? STEPPX : 0), j, m, i;
			if (lev > 6 && !deer.up) {
				for (j = -16; j <= 8; j++) {
					for (m = -1; m <= 1; m++) {
						if (Math.abs(m) === 1 && (j < -13 || j > 5)) { continue; }
						i = (y + m - R.top) * 480 + x + j * (deer.face < 0 ? -1 : 1) - (deer.face < 0 ? 0 : 6);
						if (S.deerMask[i] > 8 && R.zb[i] <= DZ) { R.ib[i] = shadowT[R.ib[i]]; }
					}
				}
			}
			sprLit(R, S.deerLit[deer.pose], S.deerShade[deer.pose], x - DOX, y - DOY, deer.face < 0, DZ, S.deerMask, lev > 8);
		}
		function flyStep(dt) {
			// butterflies in the sun over the track
			var j, q;
			for (j = 0; j < flies.length; j++) {
				q = flies[j]; q.p += dt;
				if (q.rest > 0) { q.rest -= dt; spr(S.fly[q.k][Math.sin(q.p * 2) > 0.6 ? 0 : 2], q.x, q.y, false, zOf(6)); continue; }
				q.x += (noise(q.p * 0.4, j * 7, 3) - 0.5) * 34 * dt + Math.sin(q.p * 0.23 + j) * 6 * dt; q.y += (noise(q.p * 0.4, j * 7 + 3, 5) - 0.5) * 26 * dt + Math.sin(q.p * 3.1) * 7 * dt;
				q.x = clamp(q.x, 196, 340); q.y = clamp(q.y, 120, 178);
				if (r() < dt * 0.04) { q.rest = 2 + r() * 3; }
				spr(S.fly[q.k][Math.floor(q.p * 11) % 3], q.x, q.y, false, zOf(6));
			}
		}
		function moteStep(dt, t, lev) {
			// dust and seeds turning in the shafts
			var j, q, B2, x, y, d, i;
			for (j = 0; j < motes.length; j++) {
				q = motes[j]; B2 = S.shafts[q.b];
				q.u += (noise(q.p, t * 0.11 * q.s, 3) - 0.5) * 0.05 * dt; q.v += ((noise(q.p + 40, t * 0.11 * q.s, 5) - 0.5) * 0.05 + 0.006) * dt;
				q.u -= Math.floor(q.u); q.v -= Math.floor(q.v);
				x = B2.x0 + q.u * (B2.x1 - B2.x0); y = B2.y0 + q.v * (B2.y1 - B2.y0);
				d = inShaft(B2, x, y); if (d < 1.5) { continue; }
				if ((q.p * 100 | 0) % 16 >= lev) { continue; }
				i = (Math.round(y) - R.top) * 480 + Math.round(x);
				if (i < 0 || i >= R.ib.length || R.zb[i] > zOf(B2.D0)) { continue; }
				R.ib[i] = Math.sin(t * q.s * 1.7 + q.p) > 0.6 ? moteC[1] : moteC[q.c];
			}
		}
		function leafStep(dt) {
			// now and then a leaf comes down through the light
			leaf.wait -= dt;
			if (!leaf.on && leaf.wait < 0 && R.life > 0) { leaf.on = true; leaf.x = 150 + r() * 70; leaf.y = 20 + r() * 30; leaf.p = 0; leaf.land = 0; }
			if (!leaf.on) { return; }
			leaf.p += dt;
			if (leaf.land > 0) { leaf.land -= dt; spr(S.leaf[0], leaf.x, leaf.y, false, zOf(10)); if (leaf.land <= 0) { leaf.on = false; leaf.wait = 16 + r() * 22; } }
			else {
				leaf.y += dt * 9; leaf.x += (Math.sin(leaf.p * 2.1) * 9 + wind.at(leaf.x) * 5) * dt;
				spr(S.leaf[Math.floor(leaf.p * 5) % 2], leaf.x, leaf.y, false, zOf(11));
				if (leaf.y > sy(0, 11.5) - 1) { leaf.land = 6; }
			}
		}
		function dripStep(dt, t) {
			// the drip down the hanging strand into the puddle: it gathers at the tip of the frame on show
			var vx = Math.round(S.dripVine.tipX) + VAMT[vineFrame(vines.length - 1, t)];
			if (drip.y < 0) {
				drip.wait -= dt; drip.grow = clamp(1 - drip.wait / 1.2, 0, 1);
				if (drip.grow > 0.3) { R.px(vx, S.dripVine.tipY + 1, dropC); }
				if (drip.wait < 0) { drip.y = S.dripVine.tipY + 2; drip.v = 10; drip.x = vx; }
			} else {
				drip.v += 260 * dt; drip.y += drip.v * dt;
				if (drip.y >= S.pudY) { rings.add(drip.x, S.pudY, 5 + r() * 3, 1.3); drip.y = -1; drip.wait = 1.8 + r() * 3.4; }
				else { R.px(drip.x, drip.y, dropC); R.px(drip.x, drip.y - 1, dropC); }
			}
		}
		function vineStep(t) {
			var j, m;
			for (j = 0; j < vines.length; j++) { m = vines[j][vineFrame(j, t)]; if (m.x + m.w <= R.x0 || m.x >= R.x1) { continue; } R.spr(m, m.x, m.y); }
		}
		return function frame(dt, t) {
			var lev;
			wind.step(dt);
			flock.draw(dt);
			foxStep(dt);
			cloudStep(dt);
			lev = Math.round(16 * (1 - cloud.lv * 0.85));
			clockStep(dt);
			pigeonStep(dt, t);
			fawnStep(dt);
			stepDeer(dt);
			deerDraw(lev);
			flyStep(dt);
			moteStep(dt, t, lev);
			leafStep(dt);
			dripStep(dt, t);
			rings.draw(dt); pudTw.draw(dt); if (lev > 8) { glassTw.draw(dt); }
			if (lev > 8) { tw.draw(dt); }
			grassA.draw(dt);
			vineStep(t);
		};
	}

	PX.scene({
		id: "terminal", name: "The Empty Terminal", bg: 0x1d2a28, focus: [0.53, 0.55], tall: 0.5,
		palette: { keys: [0xf1f4e2, 0xb26a38, 0xe0a060, 0x7a4024, 0x6a4a3c, 0xf6f0e2, 0x2a1a14, 0xfff6d0, 0xf4ee9c, 0x7a7e8c, 0xc65a8a, 0xd9d8bc, 0xbcc0a8, 0xa3a994], size: 72 },
		paint: sceneSteps(),
		start: start
	});
})();
