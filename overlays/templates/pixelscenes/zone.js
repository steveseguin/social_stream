/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Old Exclusion Zone. A still, misty morning beyond an evacuation gate: a straight road runs away from us
   under a hand's depth of water, and a grey heron wades along it a slow step at a time, freezing, striking and
   swallowing. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp, BAYER = PX.BAYER;
	// The view: an eye EYE metres above the water and CAMX metres right of the road's centre line, looking down the road.
	// A point X metres right of the centre line, H metres up and D metres away is drawn at
	// x = VX + (X - CAMX) * F / D, y = HZ + (EYE - H) * F / D.
	var HZ = 146, VX = 236, F = 170, EYE = 1.25, CAMX = 1.0;
	var SUNX = 364, SUNY = 99, FOG = 0xdfe1d4, WX = 382, WY = 110, WR = 30;
	// depths (larger is nearer)
	var Z_SKY = 1, Z_SUN = 2, Z_FAR = 4, Z_WATER = 10, Z_FARMID = 11, Z_MIDFAR = 12, Z_MID = 16, Z_HERON = 24, Z_GATE = 40, Z_NEAR = 50;
	// the depth band of a thing standing in the water D metres away
	function zOf(D) { return D < 20 ? Z_MID : D < 31 ? Z_MIDFAR : Z_FARMID; }
	function sx(X, D) { return VX + (X - CAMX) * F / D; }
	function sy(H, D) { return HZ + (EYE - H) * F / D; }
	// how far away the water is at row y
	function dOfY(y) { return EYE * F / Math.max(0.25, y + 0.5 - HZ); }
	// colours go toward the mist with distance
	function fogc(c, D) { return mix(c, FOG, clamp(1 - Math.exp(-(D - 1.5) / 24), 0, 0.93)); }
	// how much the water mirrors at row y: little at our feet, where we see the road through it, nearly all far off
	function mirrorK(y) { var D = dOfY(y), s = EYE / Math.sqrt(EYE * EYE + D * D); return clamp(0.15 + 0.82 * Math.pow(1 - s, 1.6), 0, 0.97); }
	function skyUp(y) { return mix(0x9fb2b2, 0x8a9fa3, Math.min(1, -y / 180)); }
	// the heron wades this far away: its feet are on row FEET
	var HER_D = 2.9, FEET = Math.round(sy(0, HER_D));

	// Paints the still reflection of a layer standing in the water: each column is turned over about the row where it meets
	// the water (base: a row, or function (x) -> row) and blended in by the water's mirror strength there.
	function reflect(P, L, base, k, tint, ta) {
		var bb = L._box(), bx, by, x, y, i, j, dy, di, dj, a, b, r, g, bl, bf = typeof base === "function", tr, tg, tbl;
		if (!bb) { return; }
		ta = ta == null ? 0.22 : ta; tint = tint == null ? 0x8e9b93 : tint;
		tr = tint >> 16 & 255; tg = tint >> 8 & 255; tbl = tint & 255;
		for (bx = bb[0]; bx <= bb[2]; bx++) {
			x = bx + L.ox; if (x < 0 || x >= 480) { continue; }
			b = Math.round(bf ? base(x) : base);
			for (by = bb[1]; by <= bb[3]; by++) {
				i = by * L.w + bx; if (!L.m[i]) { continue; }
				y = by + L.oy; if (y >= b) { continue; }
				dy = 2 * b - 1 - y;
				if (dy < P.top || dy >= P.bot) { continue; }
				di = (dy - P.top) * 480 + x;
				if (!P.m[di] || P.zb[di] !== Z_WATER) { continue; }
				a = k * mirrorK(dy); j = i * 3; dj = di * 3;
				r = L.c[j] + (tr - L.c[j]) * ta; g = L.c[j + 1] + (tg - L.c[j + 1]) * ta; bl = L.c[j + 2] + (tbl - L.c[j + 2]) * ta;
				P.c[dj] += (r - P.c[dj]) * a; P.c[dj + 1] += (g - P.c[dj + 1]) * a; P.c[dj + 2] += (bl - P.c[dj + 2]) * a;
			}
		}
	}
	// Puts a layer of a thing D metres away into the picture, leaving out its pixels where something nearer is already
	// painted (S.vd holds the nearest distance painted so far, in sixteenths of a metre), so the order of painting is free.
	function putD(P, S, L, D) {
		var bb = L._box(), x, y, i, j, X, Y, v = Math.round(D * 16), vd;
		if (!bb) { return; }
		if (!S.vd) { S.vd = new Uint16Array(480 * (P.bot - P.top)); S.vd.fill(65535); }
		vd = S.vd;
		for (y = bb[1]; y <= bb[3]; y++) {
			Y = y + L.oy; if (Y < P.top || Y >= P.bot) { continue; }
			for (x = bb[0]; x <= bb[2]; x++) {
				i = y * L.w + x; if (!L.m[i]) { continue; }
				X = x + L.ox; if (X < 0 || X >= 480) { continue; }
				j = (Y - P.top) * 480 + X;
				if (vd[j] < v) { L.m[i] = 0; } else { vd[j] = v; }
			}
		}
		P.z = zOf(D);
		P.put(L);
	}
	// Removes what a layer has below the water line (a sagging rail, the foot of a reed): it is under the water.
	function sink(L, base) {
		var bb = L._box(), bx, by, x, b, bf = typeof base === "function";
		if (!bb) { return; }
		for (bx = bb[0]; bx <= bb[2]; bx++) {
			x = bx + L.ox; b = Math.round(bf ? base(x) : base);
			for (by = Math.max(bb[1], b - L.oy); by <= bb[3]; by++) { L.m[by * L.w + bx] = 0; }
		}
	}
	// A box seen from the eye, its faces shaded by col(face, X, H, D): 0 the end facing us, 1 the side facing the road,
	// 2 the top (or the underside, when it is above the eye).
	function box(P, X0, X1, H0, H1, D0, D1, col) {
		var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, i, X, H, D, cx, cy;
		for (i = 0; i < 8; i++) { X = i & 1 ? X1 : X0; H = i & 2 ? H1 : H0; D = i & 4 ? D1 : D0; cx = sx(X, D); cy = sy(H, D); x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy); }
		P.rect(Math.floor(x0), Math.floor(y0), Math.ceil(x1) - Math.floor(x0) + 1, Math.ceil(y1) - Math.floor(y0) + 1, function (x, y) {
			var a = (x + 0.5 - VX) / F, b = -(y + 0.5 - HZ) / F, best = 1e9, face = -1, D2, X2, H2, Xs, Ht;
			X2 = CAMX + a * D0; H2 = EYE + b * D0; if (X2 >= X0 && X2 <= X1 && H2 >= H0 && H2 <= H1) { best = D0; face = 0; }
			Xs = X0 > CAMX ? X0 : X1 < CAMX ? X1 : null;
			if (Xs !== null && Math.abs(a) > 1e-6) { D2 = (Xs - CAMX) / a; H2 = EYE + b * D2; if (D2 >= D0 && D2 <= D1 && H2 >= H0 && H2 <= H1 && D2 < best) { best = D2; face = 1; } }
			Ht = H1 < EYE ? H1 : H0 > EYE ? H0 : null;
			if (Ht !== null && Math.abs(b) > 1e-6) { D2 = (Ht - EYE) / b; X2 = CAMX + a * D2; if (D2 >= D0 && D2 <= D1 && X2 >= X0 && X2 <= X1 && D2 < best) { best = D2; face = 2; } }
			if (face < 0) { return -1; }
			return col(face, CAMX + a * best, EYE + b * best, best);
		});
	}
	// two-bone reach: the joint between a root and a target, bent to the side dir
	function reach(ax, ay, tx, ty, l1, l2, dir) {
		var dx = tx - ax, dy = ty - ay, d = Math.sqrt(dx * dx + dy * dy) || 0.001, c, h, ux, uy;
		if (d > l1 + l2 - 0.05) { d = l1 + l2 - 0.05; }
		c = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = Math.sqrt(Math.max(0, l1 * l1 - c * c));
		ux = dx / Math.sqrt(dx * dx + dy * dy || 1); uy = dy / Math.sqrt(dx * dx + dy * dy || 1);
		return [ax + ux * c - uy * h * dir, ay + uy * c + ux * h * dir];
	}

	// ---------------------------------------------------------------- sky and the far town
	function sky(P) {
		P.z = Z_SKY;
		A.sky(P, [[0, 0x9fb2b2], [0.38, 0xbecac3], [0.76, 0xd7dccf], [1, 0xe3e2d1]], HZ, 0x8a9fa3);
		P.z = Z_SUN;
		// the sun, a pale lemon disc in the haze, and the brighter haze round it
		P.glow(SUNX, SUNY + 14, 230, 130, 0xeee8c4, 0.55, 1.6, true);
		P.glow(SUNX, SUNY, 60, 52, 0xf4eec9, 0.65, 1.3, true);
		P.circle(SUNX, SUNY, 8, 0xf5efcf);
		P.circle(SUNX + 0.3, SUNY - 0.3, 6.4, 0xfbf7e1);
		// thin bars of haze across the sky, two across the sun
		P.z = Z_SKY;
		A.strata(P, 300, 440, SUNY + 3, 0xebe6cb, 1, 5, 0.6);
		A.strata(P, 320, 420, SUNY - 5, 0xece7cb, 1, 6, 0.45);
		A.strata(P, 20, 280, 62, 0xd2d9cd, 3, 9, 0.45);
		A.strata(P, 330, 480, 40, 0xd0d7cb, 2, 13, 0.45);
		A.strata(P, 60, 250, 106, 0xdde1d3, 2, 17, 0.55);
		if (P.top < -30) {
			// a tall frame shows the moon not yet set, faint in the haze
			P.circle(176, P.top + 46, 6.5, 0xd8ded8);
			P.circle(179, P.top + 44, 6, skyUp(P.top + 44));
			A.strata(P, 90, 300, P.top + 70, 0xa6b6b5, 2, 21, 0.5);
		}
	}
	// a slab of flats nearly square on: rows of dark windows, a lit end wall, a frame on the roof
	function flats(P, x0, x1, top, side, seed, roof) {
		var x, y, base = HZ + 1, c = 0xb2bbb4, k;
		P.rect(x0, top, x1 - x0, base - top, c);
		P.rect(x1, top + 1, side, base - top - 1, 0xc8cbbd);
		P.rect(x0, top, x1 - x0, 1, 0xbcc4bb);
		for (y = top + 3; y < base - 3; y += 3) {
			for (x = x0 + 2; x < x1 - 1; x += 3) {
				k = hash(x, y, seed);
				if (k < 0.86) { P.rect(x, y, 2, 1, k < 0.1 ? 0x9aa49f : 0xa7b0aa); }
			}
		}
		// balconies down the end wall
		for (y = top + 4; y < base - 3; y += 3) { P.px(x1 + side - 2, y, 0xb5bbb0); }
		if (roof) {
			// the iron frame of an old slogan on the roof
			P.rect(x0 + 6, top - 6, x1 - x0 - 12, 1, 0xa9b2ac);
			for (x = x0 + 6; x < x1 - 6; x += 4) { P.line(x, top - 6, x + 2, top - 1, 0xaab3ad); P.px(x, top - 5, 0xa9b2ac); }
			P.rect(x0 + 6, top - 6, 1, 6, 0xa9b2ac); P.rect(x1 - 7, top - 6, 1, 6, 0xa9b2ac);
		}
	}
	function wheel(P) {
		var k, a, x, y, n = 18, c = 0xa9b2ad, cl = 0xbec4b8, cg = 0xc0bb9f, pts = [], pin = [];
		// the A-frames from the hub down to the ground
		P.line(WX, WY, WX - 18, HZ, c, 2); P.line(WX, WY, WX + 18, HZ, cl, 2);
		P.line(WX - 9, (WY + HZ) / 2, WX + 9, (WY + HZ) / 2, c, 1);
		for (k = 0; k <= 72; k++) { a = k / 72 * 6.2832; pts.push(WX + Math.cos(a) * WR, WY + Math.sin(a) * WR); pin.push(WX + Math.cos(a) * (WR - 2.6), WY + Math.sin(a) * (WR - 2.6)); }
		P.curve(pts, c, 1); P.curve(pin, c, 1);
		for (k = 0; k < n; k++) { a = k / n * 6.2832 + 0.09; P.line(WX + Math.cos(a) * 2, WY + Math.sin(a) * 2, WX + Math.cos(a) * WR, WY + Math.sin(a) * WR, c, 1); }
		P.circle(WX, WY, 2.6, 0x9ea8a3);
		// the cabins hang under the rim; a few are gone
		for (k = 0; k < n; k++) {
			a = k / n * 6.2832 + 0.09; if (hash(k, 3, 5) < 0.17) { continue; }
			x = Math.round(WX + Math.cos(a) * WR); y = Math.round(WY + Math.sin(a) * WR);
			P.px(x, y + 1, c); P.rect(x - 2, y + 2, 5, 3, cg); P.rect(x - 2, y + 2, 5, 1, 0xd2cdb2); P.px(x - 2, y + 4, 0xaaa78f);
		}
	}
	function far(P, S) {
		P.z = Z_FAR;
		// the far shore: woods in soft bands
		A.treeline(P, HZ, { x0: -8, x1: 488, h: 9, col: 0xc9cdc0, kind: "round", seed: 5, fill: 1, gap: 0.15 });
		// the town: slabs of flats and the fairground wheel, faint in the haze
		flats(P, 24, 58, 112, 5, 3, false);
		flats(P, 196, 216, 128, 3, 5, false);
		flats(P, 252, 294, 108, 7, 7, true);
		flats(P, 300, 322, 124, 4, 9, false);
		P.rect(232, 118, 3, 28, 0xb4bcb5); P.rect(233, 116, 1, 2, 0xa6afa9);
		wheel(P);
		A.treeline(P, HZ + 1, { x0: -8, x1: 488, h: 6, col: 0xbcc4b6, kind: "mixed", seed: 9, fill: 1, gap: 0.25 });
		// mist lies on the far shore and swallows the feet of everything
		P.wash(0, HZ - 30, 480, 31, FOG, 0, 0.82);
		S.far = true;
	}

	// ---------------------------------------------------------------- the flooded road
	function under(X, D) {
		var ax = Math.abs(X), c, n;
		if (ax > 3.3) {
			n = fbm(X * 1.1, D * 0.45, 2, 41);
			return n > 0.53 ? 0x4b5a43 : n < 0.42 ? 0x3a473a : 0x435140;
		}
		n = fbm(X * 0.8, D * 0.3, 3, 43);
		c = n > 0.58 ? 0x5f635b : n < 0.4 ? 0x494e49 : 0x545952;
		if (Math.abs(fbm(X * 0.5 + 3, D * 0.22, 3, 47) - 0.5) < 0.013 * clamp(D / 6, 0.2, 1)) { c = 0x373d3a; }
		if (fbm(X * 1.6, D * 0.8, 2, 49) > 0.67) { c = 0x5c6948; }
		if (ax < 0.085 && (D / 6) - Math.floor(D / 6) < 0.37) { c = 0xc4c3ad; }
		if (Math.abs(ax - 3.05) < 0.07) { c = 0xb6b6a0; }
		return c;
	}
	function waterRows(y0, y1) {
		return function water(P) {
			var ya = Math.max(HZ, y0), yb = Math.min(P.bot, y1);
			if (yb <= ya) { return; }
			P.z = Z_WATER;
			P.dith = PX.SOFT;
			P.rect(0, ya, 480, yb - ya, function (x, y) {
				var D = dOfY(y), X = CAMX + (x + 0.5 - VX) * D / F, m = mirrorK(y), y2 = 2 * HZ - 1 - y, mc, u, pt;
				mc = y2 >= P.top ? P.get(x, y2) : -1;
				if (mc < 0) { mc = skyUp(y2); }
				mc = mix(mc, 0xa3b0a6, 0.16);
				u = D < 12 ? under(X, D) : 0x4e554e;
				// the white paint of the road keeps its brightness under the water; the dark road is darkened by it
				pt = u === 0xc4c3ad || u === 0xb6b6a0;
				if (D > 8 && D < 12) { u = mix(u, 0x4e554e, (D - 8) / 4); }
				u = mix(u, 0x31403b, pt ? 0.08 : 0.3);
				return mix(u, mc, m);
			});
			P.dith = 0;
		};
	}
	function waterTop(P) {
		var r = PX.rng(33), k, x, y, len;
		P.z = Z_WATER;
		// faint bands where the still water catches the haze, and mist lying on the far water
		for (k = 0; k < 26; k++) {
			y = HZ + 1 + Math.floor(Math.pow(r(), 1.6) * 40); x = r() * 480; len = 10 + r() * 60 * (1 - (y - HZ) / 60);
			P.rect(x, y, len, 1, r() < 0.7 ? 0xe7e6d6 : 0xbcc5bb, 0.4);
		}
		P.wash(0, HZ, 480, 12, FOG, 0.6, 0);
		// the sun's path: a soft lemon column under its mirror image
		P.glow(SUNX, 2 * HZ - SUNY, 18, 46, 0xf7f1d2, 0.3, 1.4, true);
	}

	// ---------------------------------------------------------------- things standing in the water
	var POLES = [[-4.4, 10, -0.045], [-4.6, 27, 0.03], [-4.3, 44, -0.025], [-4.5, 61, 0.05], [-4.6, 78, -0.02], [-4.4, 95, 0.035], [-4.5, 112, 0]];
	function poles(P, S) {
		var k, p, s, x0, y0, x1, y1, hgt = 7.6, w, L, ca, hw, c0, c1, c2, D, X, lean, q, j, a, b;
		S.poles = [];
		for (k = POLES.length - 1; k >= 0; k--) {
			X = POLES[k][0]; D = POLES[k][1]; lean = POLES[k][2]; s = F / D;
			x0 = sx(X, D); y0 = sy(0, D); x1 = x0 + lean * hgt * s; y1 = sy(hgt, D);
			w = Math.max(1, Math.round(0.24 * s)); hw = 0.8 * s;
			c0 = fogc(0x4a4840, D); c1 = fogc(0x67645a, D); c2 = fogc(0xb4ab8c, D);
			L = P.layer(Math.floor(Math.min(x0, x1) - hw - 4), Math.floor(y1 - 6), Math.ceil(hw * 2 + Math.abs(x1 - x0) + 10), Math.ceil(y0 - y1 + 8));
			L.line(x0, y0, x1, y1, c1, w);
			ca = [x0 + (x1 - x0) * 0.93, y0 + (y1 - y0) * 0.93];
			L.line(ca[0] - hw, ca[1] + lean * hw, ca[0] + hw, ca[1] - lean * hw, c1, Math.max(1, Math.round(0.13 * s)));
			if (w > 1) { L.edge(1, 0, c2, 0.8); L.edge(-1, 0, c0, 0.7); }
			q = [];
			for (j = -1; j <= 1; j++) { a = ca[0] + j * hw * 0.8; b = ca[1] - j * lean * hw * 0.8 - Math.max(1, 0.12 * s); q.push(a, b); L.rect(Math.round(a), Math.round(b), 1, Math.max(1, Math.round(0.1 * s)), fogc(0xd9dacd, D)); }
			putD(P, S, L, D);
			reflect(P, L, y0, 0.85);
			S.poles.unshift({ D: D, ins: q, top: [x1, y1], arm: ca, hw: hw, lean: lean });
		}
		// the wires sag from pole to pole; from the nearest they run off toward us
		for (k = 0; k < S.poles.length; k++) {
			p = S.poles[k];
			for (j = 0; j < 3; j++) {
				a = p.ins[j * 2]; b = p.ins[j * 2 + 1];
				if (k + 1 < S.poles.length) {
					q = S.poles[k + 1].ins;
					P.z = Z_MIDFAR;
					P.curve([a, b, (a + q[j * 2]) / 2, (b + q[j * 2 + 1]) / 2 + 0.55 * F / ((p.D + S.poles[k + 1].D) / 2), q[j * 2], q[j * 2 + 1]], fogc(0x56554e, (p.D + S.poles[k + 1].D) / 2), 1);
				}
				if (k === 0) {
					P.z = Z_MID;
					P.curve([a, b, a - 60 - j * 8, b - 10 + j * 3, a - 200 - j * 30, b - 120], fogc(0x4b4a44, 6), 1);
				}
			}
		}
	}
	// A crack willow on the drowned verge: a leaning bole under a dome of leaves let down in a curtain of strands,
	// lit on the side toward the sun, dark inside the skirt, ragged where the strands end.
	function willow(P, S, x, base, h, w, D, seed) {
		var r = PX.rng(seed), lf = [fogc(0x34443a, D), fogc(0x4c604c, D), fogc(0x687e64, D), fogc(0x8ea084, D)], tk = [fogc(0x2a2b27, D), fogc(0x42403a, D), fogc(0x625e50, D)];
		var top = base - h, rx = w / 2, cy = top + h * 0.34, ry = h * 0.32, L = P.layer(Math.floor(x - rx - 6), Math.floor(top - 4), Math.ceil(w + 12), Math.ceil(h + 6));
		var k, u, px, py, c, lean = (r() - 0.5) * w * 0.1, lx = SUNX > x ? 1 : -1, t0, b0, v, s, cx = x + lean;
		A.limb(L, [x, base + 1, x + lean * 0.5, base - h * 0.22, cx, base - h * 0.45], Math.max(2, w * 0.075), Math.max(2, w * 0.05), tk, { light: lx });
		for (k = 0; k < 3; k++) { u = (k - 1) * 0.9; A.limb(L, [cx, base - h * 0.42, cx + u * rx * 0.3, cy + ry * 0.3, cx + u * rx * 0.55, cy - ry * 0.4], Math.max(1, w * 0.035), 1, tk, { light: lx }); }
		// the crown is a few overlapping domes; each column of it hangs down to a ragged end
		var lobes = [], nl = 5 + Math.floor(r() * 2), lb, a, best, lt, sh, dd;
		for (k = 0; k < nl; k++) { a = (k / (nl - 1) - 0.5) * 2; lobes.push([cx + a * rx * 0.62 + (r() - 0.5) * rx * 0.12, cy - ry * (0.5 - a * a * 0.3) + (r() - 0.5) * ry * 0.25, rx * (0.32 + r() * 0.1), ry * (0.6 - Math.abs(a) * 0.15)]); }
		for (px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
			u = (px + 0.5 - cx) / rx; if (u <= -1 || u >= 1) { continue; }
			best = 1e9; lt = 0;
			for (k = 0; k < nl; k++) { lb = lobes[k]; a = (px + 0.5 - lb[0]) / lb[2]; if (a > -1 && a < 1) { v = lb[1] - lb[3] * Math.sqrt(1 - a * a); if (v < best) { best = v; lt = a; } } }
			if (best > 1e8) { continue; }
			s = hash(px, 7, seed);
			t0 = best + (hash(px >> 1, 3, seed) - 0.5) * 2.4;
			b0 = base - 2 - h * (0.12 + 0.3 * Math.pow(1 - Math.abs(u), 1.3)) - s * h * 0.12 + Math.abs(u) * h * 0.04;
			for (py = Math.round(t0); py < b0; py++) {
				v = (py - t0) / Math.max(1, b0 - t0); dd = py - t0;
				if (v > 0.8 && hash(px, py >> 1, seed + 1) < (v - 0.8) * 2) { continue; }
				// light from the sun's side of each dome, shade below and inside the skirt
				sh = lt * lx * 0.6 + u * lx * 0.4 - v * 0.9;
				c = dd < 2 && lt * lx > -0.5 ? lf[3] : sh > 0.05 ? lf[3] : sh > -0.35 ? lf[2] : lf[1];
				if (v > 0.4 && Math.abs(u) < 0.7 - (v - 0.4) * 0.4) { c = lf[0]; }
				if (v > 0.3 && s < 0.22 && c !== lf[0]) { c = c === lf[3] ? lf[2] : lf[1]; }
				L.px(px, py, c);
			}
		}
		putD(P, S, L, D);
		reflect(P, L, base, 0.75);
	}
	// A birch: a pale trunk marked with black, a few branches climbing out of it, and the leaves in separate hanging
	// masses at their ends, each lit on the side toward the sun, so the tree reads through the haze.
	function birch(P, S, x, base, h, D, seed, lean, S2) {
		var r = PX.rng(seed), lx = SUNX > x ? 1 : -1, lf = [fogc(0x46583a, D), fogc(0x627a46, D), fogc(0x86a05e, D), fogc(0xb2c280, D)];
		var bk = [fogc(0x222428, D), fogc(0x8a8a80, D), fogc(0xe2e0d2, D)], brc = fogc(0x3a3a34, D), twc = fogc(0x5a5a50, D);
		var w = h * 0.42, L = S2 || P.layer(Math.floor(x - w * 1.7 - 8 + Math.min(0, lean * h)), Math.floor(base - h * 1.1 - 8), Math.ceil(w * 3.4 + 16 + Math.abs(lean * h)), Math.ceil(h * 1.1 + 10));
		var tw = Math.max(1, Math.round(h * 0.026)), k, t, bx, by, ex, ey, side, len, j, y, tx, masses = [], m, bl, c, nb, a;
		function trunkX(t2) { return x + lean * h * t2 + Math.sin(t2 * 3.4 + seed) * h * 0.012; }
		// the branches climb out and up, one side then the other, each with a twig or two
		for (k = 0; k < 6; k++) {
			t = 0.34 + k * 0.1 + r() * 0.04; side = (k % 2 ? 1 : -1) * (r() < 0.15 ? -1 : 1);
			len = w * (0.8 - k * 0.09) * (0.8 + r() * 0.3);
			bx = trunkX(t); by = base - h * t; ex = bx + side * len; ey = by - len * (0.4 + r() * 0.3);
			L.curve([bx, by, bx + side * len * 0.45, by - len * 0.1, ex, ey], brc, h > 80 && k < 2 ? 2 : 1);
			for (j = 0; j < 2; j++) {
				a = 0.45 + j * 0.3;
				L.line(bx + (ex - bx) * a, by + (ey - by) * a, bx + (ex - bx) * a + side * len * 0.22, by + (ey - by) * a - len * (0.25 + r() * 0.15), twc, 1);
			}
			masses.push([ex + side * len * 0.05, ey + len * 0.12, len * 0.46 + 2, len * 0.3 + 2]);
		}
		masses.push([trunkX(0.95), base - h * 0.92, w * 0.3 + 2, w * 0.2 + 2]);
		// the trunk: white, a grey shaded side, ringed with black marks, black and fissured at the foot
		for (y = Math.round(base - h * 0.97); y <= base; y++) {
			t = (base - y) / h; tx = Math.round(trunkX(t)); nb = Math.max(1, Math.round(tw * (1.2 - t * 0.7)));
			for (j = 0; j < nb; j++) {
				c = (lx > 0 ? j === 0 : j === nb - 1) && nb > 1 ? bk[1] : bk[2];
				if (nb === 1 && hash(tx, y, seed + 5) < 0.3) { c = bk[1]; }
				if (t < 0.1 && hash(tx + j, y, seed) < 0.6 - t * 4) { c = bk[0]; }
				if (hash(0, y >> 1, seed + 3) < 0.22 && hash(j, y, 1) < 0.75) { c = bk[0]; }
				L.px(tx + j, y, c);
			}
		}
		// each mass of leaves: a few overlapping clumps, shaded from the sun's side, with tassels hanging from its lower edge
		for (k = 0; k < masses.length; k++) {
			m = masses[k]; bl = [];
			nb = 4 + Math.floor(r() * 3);
			for (j = 0; j < nb; j++) { bl.push([m[0] + (r() - 0.5) * m[2] * 1.3, m[1] + (r() - 0.5) * m[3] * 1.1, m[2] * (0.34 + r() * 0.2), m[3] * (0.4 + r() * 0.25)]); }
			(function (bl2, m2, k2) {
				var Lm = A.solid(L, [lf[0], lf[1], lf[2]], function (Q) { Q.blobs(bl2, 1); }, { light: lx, ly: 1.1, hi: 2, lo: 2, keep: true });
				var bb = Lm._box(), px, py, i, dn;
				if (!bb) { return; }
				// a little brighter light along the top on the sun's side, and leaf texture breaking the edges
				Lm.lock = true;
				Lm.rect(Lm.ox, Lm.oy, Lm.w, Lm.h, function (px2, py2) {
					var hsh = hash(px2, py2, seed + k2);
					if (Lm.get(px2, py2) === lf[2] && hsh < 0.3) { return lf[3]; }
					if (hsh > 0.93) { return lf[0]; }
					return -1;
				});
				Lm.lock = false;
				L.put(Lm);
				// tassels: short strands below the bottom edge of each column
				for (px = bb[0]; px <= bb[2]; px++) {
					for (py = bb[3]; py >= bb[1]; py--) { i = py * Lm.w + px; if (Lm.m[i]) { break; } }
					if (py < bb[1] || hash(px + Lm.ox, 3, seed + k2) < 0.45) { continue; }
					dn = 1 + Math.floor(hash(px + Lm.ox, 4, seed + k2) * 4);
					for (j = 1; j <= dn; j++) { L.px(px + Lm.ox, py + Lm.oy + j, j < dn ? lf[1] : lf[0]); }
				}
			})(bl, m, k);
		}
		if (S2) { return L; }
		putD(P, S, L, D);
		reflect(P, L, base, 0.75);
		return L;
	}
	function shelter(P, S) {
		var L = P.layer(150, 120, 50, 44), D0 = 20, X0 = -7.7, X1 = -6.1;
		// a concrete bus shelter on the verge: an end wall, the back wall with its faded mosaic, a roof slab
		box(L, X0, X1, 0, 2.55, D0, D0 + 0.25, function (f, X, H, D) { var c = f === 2 ? 0x8a8c84 : 0xb6b6aa; if (f === 0 && fbm(X * 4, H * 1.5, 2, 3) > 0.6) { c = 0x9c9c90; } if (f === 0 && H < 0.5) { c = 0x8f9286; } return fogc(c, D); });
		box(L, X0, X0 + 0.25, 0, 2.55, D0 + 0.25, D0 + 4, function (f, X, H, D) {
			var c = 0xa3a49a, u = (D - D0 - 0.4) / 3.4, v = H / 2.4;
			if (f === 1 && u > 0.05 && u < 0.95 && v > 0.3 && v < 0.92) {
				c = (u - 0.5) * (u - 0.5) + (v - 0.62) * (v - 0.62) < 0.05 ? 0xd2a356 : fbm(u * 6, v * 4, 2, 7) > 0.5 ? 0x5f8f92 : 0x8fb0a6;
				if (Math.abs(v - 0.62 - (u - 0.5) * 0.3) < 0.04) { c = 0xa95c46; }
			}
			return fogc(c, D);
		});
		box(L, X0 - 0.2, X1 + 0.4, 2.55, 2.8, D0 - 0.3, D0 + 4.3, function (f, X, H, D) { return fogc(f === 2 ? 0x7c7e77 : 0xc2c1b4, D); });
		box(L, X0 + 0.25, X0 + 0.7, 0.38, 0.45, D0 + 0.3, D0 + 3.6, function (f, X, H, D) { return fogc(0x5a4f44, D); });
		putD(P, S, L, D0);
		reflect(P, L, Math.round(sy(0, D0)), 0.8);
	}
	// A Lada left on the verge, sunk to its sills: we see its back and its left side.
	var CX0 = 5.0, CX1 = 6.6, CD0 = 8.0, CD1 = 12.2;
	function carBase(x) { var D = x >= sx(CX0, CD0) ? CD0 : (CX0 - CAMX) * F / Math.max(1, x + 0.5 - VX); return sy(0, clamp(D, CD0, CD1)); }
	function car(P, S) {
		// tall enough for the birch growing out of the bonnet
		var L = P.layer(280, 96, 84, 82), sap, mid = (CX0 + CX1) / 2;
		function rust(X, H, D) { return fbm(X * 3.1 + D * 2.3, H * 4.2 + D * 0.7, 3, 61) + (0.35 - H) * 0.35; }
		box(L, CX0, CX1, -0.3, 0.8, CD0, CD1, function (f, X, H, D) {
			var n = rust(X, H, D), c, e, dw;
			if (f === 2) {
				// the boot lid and the bonnet, faded nearly white, with leaf litter and moss in the dips
				c = n > 0.6 ? 0x9a6a46 : 0xb4c6c1;
				if (fbm(X * 6, D * 3, 2, 9) > 0.62) { c = 0x8d9a64; }
				if (Math.abs(D - (CD0 + 0.92)) < 0.05 || Math.abs(D - (CD1 - 1.22)) < 0.05) { c = 0x5e6e6c; }
				return fogc(c, D);
			}
			if (f === 0) {
				c = n > 0.62 ? 0x6e4430 : n > 0.53 ? 0x93603c : 0x86a2a6;
				if (H > 0.68 && (X - CX0 < 0.07 || CX1 - X < 0.07)) { return -1; }
				if (Math.abs(H - 0.74) < 0.02) { c = 0x5c6a6a; }
				if (H > 0.47 && H < 0.66 && (X - CX0 < 0.34 || CX1 - X < 0.34)) { c = (X - CX0 < 0.12 || CX1 - X < 0.12) ? 0x8a5a3e : (X - CX0 < 0.22 || CX1 - X < 0.22) ? 0x9c463c : 0xb98a52; if (H < 0.5 || H > 0.63) { c = 0x4e4a44; } }
				if (Math.abs(X - mid) < 0.24 && H > 0.32 && H < 0.45) { c = H > 0.43 ? 0x8a8878 : 0xc9c7b5; }
				if (H > 0.17 && H < 0.29) { c = H > 0.26 ? 0xa3a59c : n > 0.55 ? 0x5a3a2a : 0x6b6c66; }
				return fogc(c, D);
			}
			// the left side: wheel arches, door seams, a trim strip, rust working up from the sills
			c = n > 0.6 ? 0x6a412e : n > 0.5 ? 0x8f5c3a : 0x7794a0;
			dw = Math.min(Math.sqrt((D - (CD0 + 0.85)) * (D - (CD0 + 0.85)) + (H - 0.2) * (H - 0.2)), Math.sqrt((D - (CD1 - 0.82)) * (D - (CD1 - 0.82)) + (H - 0.2) * (H - 0.2)));
			if (dw < 0.38) { return fogc(0x2a2a28, D); }
			if (dw < 0.45) { return fogc(0x5a3a2a, D); }
			e = Math.abs(D - (CD0 + 1.9)) < 0.03 || Math.abs(D - (CD0 + 2.95)) < 0.03 || Math.abs(H - 0.12) < 0.02;
			if (e) { c = 0x4c5656; }
			if (Math.abs(H - 0.5) < 0.025) { c = 0xa4b0ac; }
			if (Math.abs(H - 0.62) < 0.02 && (Math.abs(D - (CD0 + 2.1)) < 0.1 || Math.abs(D - (CD0 + 3.15)) < 0.1)) { c = 0xc2c6bc; }
			return fogc(c, D);
		});
		box(L, CX0 + 0.1, CX1 - 0.1, 0.8, 1.38, CD0 + 0.95, CD1 - 1.25, function (f, X, H, D) {
			var c = 0x7f9ca2, inset = (H - 0.8) / 0.58 * 0.16, g;
			if (f === 0) {
				if (X < CX0 + 0.1 + inset || X > CX1 - 0.1 - inset) { return -1; }
				g = H > 0.88 && H < 1.3 && X > CX0 + 0.22 + inset && X < CX1 - 0.22 - inset;
				if (g) {
					// the rear window holds the white sky; a corner of it is smashed
					c = Math.abs((X - CX0) - (H - 0.8) * 1.6 - 0.3) < 0.07 ? 0x9eaaa6 : 0xc9d2ca;
					if (X > CX1 - 0.55 && H < 1.05) { c = 0x2e3434; }
				}
				return fogc(c, D);
			}
			if (f === 1) {
				g = H > 0.88 && H < 1.3 && D > CD0 + 1.08 && D < CD1 - 1.4 && Math.abs(D - (CD0 + 2.0)) > 0.07;
				if (g) { c = H > 1.18 ? 0x8e9c98 : 0x3c4646; if (fbm(D * 5, H * 9, 2, 4) > 0.64) { c = 0x66726e; } }
				return fogc(c, D);
			}
			return fogc(0xaabcba, D);
		});
		// a little light along the roof and the top of the boot
		L.edge(0, -1, fogc(0xdcdcc8, 9), 0.45);
		// a birch has grown up out of the bonnet
		birch(null, null, sx(5.75, 11.7), sy(0.82, 11.7), 46, 11.7, 77, 0.06, L);
		sink(L, carBase);
		putD(P, S, L, 9);
		reflect(P, L, carBase, 0.8);
		S.car = true;
	}
	// the striped road posts along both edges
	function posts(P, S) {
		var k, D, s, x, y0, y1, w, L, side;
		for (k = 13; k >= 0; k--) {
			D = 4 + k * 6.5; s = F / D;
			for (side = -1; side <= 1; side += 2) {
				x = sx(side * 3.65, D); y0 = sy(0, D); y1 = sy(0.82, D); w = Math.max(1, Math.round(0.12 * s));
				if (x < -10 || x > 490) { continue; }
				L = P.layer(Math.floor(x) - 2, Math.floor(y1) - 2, w + 4, Math.ceil(y0 - y1) + 4);
				L.rect(Math.round(x), Math.round(y1), w, Math.round(y0 - y1), fogc(0xd8d8cc, D));
				L.rect(Math.round(x), Math.round(y1 + (y0 - y1) * 0.18), w, Math.max(1, Math.round((y0 - y1) * 0.16)), fogc(0x34342f, D));
				if (w > 2) { L.rect(Math.round(x), Math.round(y1), 1, Math.round(y0 - y1), fogc(0xa9aa9e, D)); L.rect(Math.round(x) + w - 1, Math.round(y1), 1, Math.round(y0 - y1), fogc(0xf2efd9, D)); }
				putD(P, S, L, D);
				reflect(P, L, y0, 0.85);
			}
		}
	}
	// grass and sedge poking out of the drowned verges
	function tufts(P, S) {
		var r = PX.rng(91), k, D, X, s, x, y, L, n, j, hgt, bend, c;
		for (k = 0; k < 40; k++) {
			D = 3.2 + Math.pow(r(), 1.4) * 40; X = (r() < 0.5 ? -1 : 1) * (3.5 + r() * 4);
			if (X < 0 && D < 6) { continue; }
			s = F / D; x = sx(X, D); y = sy(0, D);
			if (x < -10 || x > 490) { continue; }
			L = P.layer(Math.floor(x) - 14, Math.floor(y - 0.6 * s) - 4, 28, Math.ceil(0.6 * s) + 6);
			n = 3 + Math.floor(r() * 5);
			for (j = 0; j < n; j++) {
				hgt = (0.15 + r() * 0.4) * s; bend = (r() - 0.5) * hgt * 0.8;
				c = fogc(r() < 0.5 ? 0x56663f : 0x76844c, D);
				L.curve([x + (r() - 0.5) * 0.3 * s, y, x + bend * 0.3, y - hgt * 0.6, x + bend, y - hgt], c, 1);
			}
			putD(P, S, L, D);
			reflect(P, L, y, 0.8);
		}
	}
	function mid1(P, S) {
		P.z = Z_MIDFAR;
		willow(P, S, 196, Math.round(sy(0, 34)), 46, 58, 34, 13);
		willow(P, S, 120, Math.round(sy(0, 27)), 72, 96, 27, 11);
		willow(P, S, 44, Math.round(sy(0, 15)), 104, 112, 15, 17);
		shelter(P, S);
		poles(P, S);
	}
	function mid2(P, S) {
		P.z = Z_MIDFAR;
		birch(P, S, 302, Math.round(sy(0, 36)), 62, 36, 21, 0.02);
		birch(P, S, 318, Math.round(sy(0, 30)), 76, 30, 22, -0.04);
		birch(P, S, 336, Math.round(sy(0, 25)), 94, 25, 23, 0.03);
		birch(P, S, 432, Math.round(sy(0, 28)), 80, 28, 24, -0.02);
		birch(P, S, 452, Math.round(sy(0, 22)), 104, 22, 25, 0.05);
		car(P, S);
		posts(P, S);
		tufts(P, S);
		// the last of the things standing in the water: the distances can go
		S.vd = null;
	}

	// ---------------------------------------------------------------- the gate
	// The left leaf swung half open: its hinge post stands off the left edge, its free end on the road.
	var G0X = -3.5, G0D = 2.3, G1X = -1.3, G1D = 4.9, GL = Math.sqrt((G1X - G0X) * (G1X - G0X) + (G1D - G0D) * (G1D - G0D));
	function gd(s) { return G0D + (G1D - G0D) * s; }
	function gpt(s, H) { return [sx(G0X + (G1X - G0X) * s, gd(s)), sy(H, gd(s))]; }
	function gBot(s) { return 0.07 - 0.24 * Math.pow(s, 1.7); }
	function gTop(s) { return 1.95 - 0.17 * Math.pow(s, 1.7); }
	// the share of the way along the leaf that column x looks at
	function gS(x) { var a = 0, b = 1, k, m; for (k = 0; k < 22; k++) { m = (a + b) / 2; if (gpt(m, 0)[0] < x) { a = m; } else { b = m; } } return (a + b) / 2; }
	function gBase(x) { return sy(0, gd(clamp(gS(x), 0, 1))); }
	function gate(P, S) {
		var M = P.layer(0, 70, 178, 190), T = P.layer(0, 70, 178, 190), k, n, i, v, u, s, p, prev, vb, vt, cw = 0.105, fam;
		function wire(f) { return function (x, y) { var g = fbm(x / 7, y / 6, 2, 3 + f); return g > 0.63 ? (f ? 0x7a5440 : 0x8e6044) : f ? 0x848d88 : 0x545c5a; }; }
		fam = [wire(1), wire(0)];
		// the mesh: two families of wires at 45 degrees across the leaf; a hole has been cut low down
		for (n = 0; n < 2; n++) {
			for (k = -24; k < 52; k++) {
				prev = null;
				for (i = 0; i <= 48; i++) {
					v = -0.3 + i / 48 * 2.6; u = n ? cw * k + v : cw * k - v; s = u / GL;
					if (s < 0 || s > 1) { prev = null; continue; }
					vb = gBot(s) + 0.03; vt = gTop(s) - 0.03;
					if (v < vb || v > vt || ((u - 1.35) / 0.44) * ((u - 1.35) / 0.44) + ((v - 0.5) / 0.32) * ((v - 0.5) / 0.32) < 1) { prev = null; continue; }
					p = gpt(s, v);
					if (prev) { M.line(prev[0], prev[1], p[0], p[1], fam[n], 1); }
					prev = p;
				}
			}
		}
		// the cut wires curl at the edge of the hole
		for (k = 0; k < 14; k++) { u = 1.35 + Math.cos(k / 14 * 6.2832) * 0.46; v = 0.5 + Math.sin(k / 14 * 6.2832) * 0.34; p = gpt(u / GL, v); M.px(p[0], p[1], 0x7c8480); }
		// the frame: rails, the stile at the free end, a diagonal brace
		function rail(fn, wd) {
			var pts = [], j, q;
			for (j = 0; j <= 30; j++) { q = gpt(j / 30, fn(j / 30)); pts.push(q[0], q[1]); }
			T.curve(pts, 1, function (t) { return Math.max(1, wd * F / gd(t)); });
		}
		rail(gTop, 0.05); rail(gBot, 0.05); rail(function (s2) { return (gTop(s2) + gBot(s2)) / 2; }, 0.035);
		p = gpt(1, gBot(1)); prev = gpt(1, gTop(1) + 0.03);
		T.line(p[0], p[1], prev[0], prev[1], 1, Math.max(2, Math.round(0.05 * F / G1D)));
		(function () { var pts = [], j, q; for (j = 0; j <= 20; j++) { q = gpt(0.02 + j / 20 * 0.96, gBot(0.02) + (gTop(0.98) - gBot(0.02)) * j / 20 - 0.05 * Math.sin(j / 20 * Math.PI)); pts.push(q[0], q[1]); } T.curve(pts, 1, function (t) { return Math.max(1, 0.032 * F / gd(t)); }); })();
		// arms on top carrying a strand of barbed wire
		for (k = 0; k <= 3; k++) { s = k / 3; p = gpt(s, gTop(s)); prev = gpt(s, gTop(s) + 0.22); T.line(p[0], p[1], prev[0] + 1, prev[1], 1, 1); }
		(function () {
			var j, q, pts = [];
			for (j = 0; j <= 30; j++) { q = gpt(j / 30, gTop(j / 30) + 0.2 - 0.06 * Math.sin(j / 30 * 3.1416)); pts.push(q[0], q[1]); }
			M.curve(pts, 0x5c625e, 1);
			for (j = 1; j < 30; j += 2) { q = gpt(j / 30, gTop(j / 30) + 0.2 - 0.06 * Math.sin(j / 30 * 3.1416)); M.px(q[0] - 1, q[1] - 1, 0x5c625e); M.px(q[0] + 1, q[1] + 1, 0x5c625e); }
		})();
		T.lock = true;
		T.rect(T.ox, T.oy, T.w, T.h, function (x, y) { return fbm(x / 9, y / 4, 2, 13) > 0.62 ? 0x8a6a50 : 0x7b8480; });
		T.lock = false;
		T.bevel(1, -1, 1, 1, 0xc9ccbf, 0x464e4c);
		// rust weeping down from the joints
		T.lock = true; T.rect(T.ox, T.oy, T.w, T.h, function (x, y) { return hash(x, y >> 2, 31) < 0.07 ? 0x9a6440 : -1; }); T.lock = false;
		sink(M, gBase); sink(T, gBase);
		P.z = Z_GATE;
		P.put(M); P.put(T);
		reflect(P, M, gBase, 0.7, 0x6f7c76, 0.3);
		reflect(P, T, gBase, 0.8, 0x6f7c76, 0.3);
		// bindweed climbing the mesh by the hinge, with a few white trumpets
		(function () {
			var V = P.layer(0, 90, 90, 160), r = PX.rng(5), j, q, a, pts, b;
			for (b = 0; b < 3; b++) {
				pts = []; a = 0.05 + b * 0.07;
				for (j = 0; j <= 16; j++) { q = gpt(a + Math.sin(j * 0.9 + b) * 0.025 + j * 0.004, -0.05 + j / 16 * (1.0 + b * 0.25)); pts.push(q[0], q[1]); }
				V.curve(pts, 0x3e5238, 1);
				for (j = 2; j <= 16; j += 2) { q = gpt(a + Math.sin(j * 0.9 + b) * 0.025 + j * 0.004, -0.05 + j / 16 * (1.0 + b * 0.25)); V.ellipse(q[0] + (j % 4 ? 2 : -2), q[1], 1.8 + r(), 1.4, r() < 0.5 ? 0x4c6545 : 0x5d7853); V.px(q[0] + (j % 4 ? 2.6 : -1.4), q[1] - 1, 0x91a87a); }
			}
			for (j = 0; j < 4; j++) { q = gpt(0.08 + j * 0.05, 0.6 + j * 0.22); V.rect(Math.round(q[0]) + 2, Math.round(q[1]) - 1, 2, 2, 0xf2eee6); V.px(Math.round(q[0]) + 2, Math.round(q[1]) + 1, 0xd9b8c0); }
			sink(V, gBase);
			P.z = Z_GATE + 1;
			P.put(V);
			reflect(P, V, gBase, 0.7, 0x6f7c76, 0.3);
		})();
		// where the sign and the chain hang (they are sprites, so they can swing)
		S.signAt = gpt(0.8, gTop(0.8) - 0.04);
		S.lockAt = gpt(1, 1.02);
		S.signBase = gBase(S.signAt[0] + 7);
	}
	function post(P) {
		var D = 2.3, x = Math.round(sx(3.5, D)), y0 = Math.round(sy(0, D)), y1 = Math.round(sy(2.12, D)), L = P.layer(x - 8, y1 - 6, 24, y0 - y1 + 10), k, y;
		// the other gate post: its leaf is gone, the hinge pins and a rag of wire left on it
		L.rect(x, y1, 6, y0 - y1, 1);
		L.ellipse(x + 3, y1, 3.6, 2.2, 1);
		for (k = 0; k < 2; k++) { y = Math.round(sy(k ? 1.7 : 0.35, D)); L.rect(x - 4, y, 4, 3, 1); L.rect(x - 5, y - 2, 2, 6, 1); }
		L.lock = true; L.rect(L.ox, L.oy, L.w, L.h, function (px, py) { return fbm(px / 5, py / 9, 2, 19) > 0.6 ? 0x8d6a4e : 0x737c79; }); L.lock = false;
		L.bevel(1, -0.4, 2, 2, 0xc4c8bb, 0x3f4745);
		L.lock = true; L.rect(L.ox, L.oy, L.w, L.h, function (px, py) { return hash(px, py >> 3, 41) < 0.08 ? 0x9a6440 : -1; }); L.lock = false;
		for (k = 0; k < 6; k++) { L.line(x - 5, y1 + 30 + k * 3, x - 12 + (k % 3) * 2, y1 + 34 + k * 4, 0x6a726f, 1); }
		P.z = Z_GATE;
		P.put(L);
		reflect(P, L, y0, 0.8, 0x6f7c76, 0.3);
	}
	function gateStep(P, S) { gate(P, S); post(P); }

	// ---------------------------------------------------------------- near things
	function near(P, S) {
		var bot = P.bot, top = P.top, k, L, x, j, r = PX.rng(61), y, n, len, c, cs = [0x45533f, 0x55644a, 0x687758];
		// reeds in the water at the near corners
		for (k = 0; k < 5; k++) {
			x = k < 3 ? 372 + k * 30 : 6 + (k - 3) * 40;
			L = P.layer(x - 30, 170, 80, bot - 170);
			A.reeds(L, x, 268, { n: 6 + k, h: [26, 58], stem: cs[k % 3], head: 0x5a4a3c, spread: 36, seed: 40 + k });
			L.edge(1, 0, 0xd8d3a8, 0.55);
			sink(L, function (px) { return 268; });
			P.z = Z_NEAR;
			P.put(L);
			reflect(P, L, 268, 0.7, 0x5d6a62, 0.3);
		}
		// a willow we stand under lets its curtain down into the top right corner: strands of narrow leaves, dark against
		// the mist, the leaves on the side toward the sun (the left) catching the light
		L = P.layer(352, top, 128, 240 - top);
		(function () {
			var d = [0x2c372b, 0x3b4838, 0x52604a, 0x76845e, 0xa9ad82], k2, x0, ye, lean, ph, py, rx2, j, side, ll, dk, c;
			for (k2 = 0; k2 < 34; k2++) {
				x0 = 391 + Math.pow(r(), 0.6) * 96; ye = 30 + (x0 - 391) * 1.25 + r() * 30; lean = (r() - 0.45) * 0.08; ph = r() * 6.28; if (x0 < 412 && lean < 0) { lean = -lean * 0.3; }
				if (r() < 0.15) { ye = top + (ye - top) * 0.55; }
				// strands toward the open sky are thinner and paler
				dk = x0 < 404 ? 1 : 0;
				for (py = top; py < ye; py++) {
					rx2 = x0 + lean * (py - top) + Math.sin((py - top) * 0.035 + ph) * 1.4;
					L.px(rx2, py, d[1 - dk + 1]);
					if ((py + k2) % 2) { continue; }
					side = ((py + k2) >> 1) % 2 ? -1 : 1; ll = py > ye - 10 ? 2 : 3 + (dk ? 0 : 1);
					c = side < 0 ? d[3 - (hash(k2, py >> 3, 4) < 0.4 ? 1 : 0)] : d[dk ? 1 : 0];
					for (j = 1; j <= ll; j++) { L.px(rx2 + side * j, py + j * 0.7, c); }
					if (side < 0 && hash(k2, py, 9) < 0.12) { L.px(rx2 - 1, py, d[4]); }
				}
			}
		})();
		P.z = Z_NEAR;
		P.put(L);
		// leaves and seed fluff floating on the near water
		for (k = 0; k < 14; k++) {
			x = r() * 480; y = 226 + Math.pow(r(), 0.8) * (bot - 228);
			c = r() < 0.6 ? 0x8a7a4c : 0x6b7b4f;
			P.z = Z_WATER + 1;
			P.rect(Math.round(x), Math.round(y), 2 + (y > 250 ? 1 : 0), 1, c); P.px(Math.round(x) + 1, Math.round(y) - 1, 0xb8b08a);
		}
		if (bot > 300) {
			// a tall frame also shows a clump of last year's grass breaking the water in the bottom right corner
			(function () {
				var gb = bot - 24, Lg = P.layer(300, gb - 90, 92, 96), k2, bx, hgt, bend, c2, dead = [0x5e5a44, 0x7a7050, 0x9a8c62, 0xb8a878];
				for (k2 = 0; k2 < 30; k2++) {
					bx = 336 + (r() - 0.4) * 44; hgt = 26 + r() * 52; bend = -(0.2 + r() * 0.5) * hgt * (r() < 0.2 ? -0.6 : 1);
					c2 = dead[(r() * 4) | 0];
					if (r() < 0.25) {
						// a broken stem folded over at a kink
						Lg.line(bx, gb + 2, bx + bend * 0.1, gb - hgt * 0.6, c2, 1);
						Lg.line(bx + bend * 0.1, gb - hgt * 0.6, bx + bend * 0.7, gb - hgt * 0.35, c2, 1);
					} else {
						Lg.curve([bx, gb + 2, bx + bend * 0.15, gb - hgt * 0.55, bx + bend, gb - hgt], c2, hgt > 60 ? 2 : 1);
					}
					if (r() < 0.18) { Lg.ellipse(bx + bend, gb - hgt, 1.2, 3, 0x6a5a44); }
				}
				Lg.edge(1, 0, 0xd8d3a8, 0.45);
				sink(Lg, gb);
				P.z = Z_NEAR;
				P.put(Lg);
				reflect(P, Lg, gb, 0.7, 0x5d6a62, 0.3);
			})();
			// a tall frame looks down into the water at our feet: the road sign that fell in, under a hand of water
			P.each(function (px, py, c2) {
				var dx = px - 214, dy = py - 318, t = (dx + dy * 0.7) / 26, q = (-dx * 0.7 + dy) / 18;
				if (t < -1 || t > 1 || q < -0.9 || q > 1) { return -1; }
				if (q > 0.85 - Math.abs(t) * 1.8) { return -1; }
				var col = q > 0.62 - Math.abs(t) * 1.8 || q < -0.7 || Math.abs(t) > 0.82 ? 0x8a4a40 : 0xb9b3a0;
				if (Math.abs(t) < 0.1 && q > -0.4 && q < 0.25) { col = 0x3a3634; }
				return mix(c2, col, 0.55);
			}, 170, 280, 100, 80);
		}
	}

	// ---------------------------------------------------------------- the heron
	// Sprites are HW x HH before trimming. Facing right, the legs hang from the hip at (HX, HY) and the water line is row
	// HWL. The rig is drawn in units that HS turns into pixels.
	var HS = 1.45, HW = 104, HH = 104, HX = 42, HY = 56, HWL = 84, FS = 6;
	var HB = [0x6a7686, 0x96a1ac, 0xc2c8ca], HP = [0xa7b0b5, 0xd6dad6, 0xf2f2e9], HBL = [0xa47a32, 0xd6ad4c, 0xeed37c];
	var HK = 0x2a2e36, HD = 0x535c6a, HF = 0x5c6574, HLG = [0x625840, 0x938454, 0xb6a46e], HLF = [0x5a5444, 0x766d52];
	// the body round the hip (u forward, v down)
	var BODY = [-13, -5, -9, -8.6, -3.5, -11.4, 2, -12.4, 6.8, -12, 10, -9.6, 12, -6.2, 11.8, -2.6, 9, 0.4, 4, 1.6, -1, 1.4, -6, -0.4, -10, -2.6];
	var WING = [9.8, -10, 6.8, -12.4, 2, -12.8, -3.6, -11.8, -9.4, -9, -15, -5.4, -16.6, -3.8, -10.6, -3.2, -4, -2.8, 2.4, -4, 7.6, -6.2];
	// upper poses: name, tilt (front up), drop (the body sinks as the knees bend), neck points from the shoulder, head centre,
	// bill angle (down +), and where a swallowed fish is on its way down the neck
	var UPPER = [
		["stand", 0.38, 0, [2, -4.5, 0, -10, 2.4, -14.5], [4.5, -16.6], 0.12],
		["look", 0.36, 0, [2.5, -4.5, 1.5, -9.5, 4, -13], [6.2, -14], 0.55],
		["tall", 0.46, 0, [1.5, -6, 0.8, -12.5, 1.8, -18], [3.4, -20.2], 0.04],
		["walkA", 0.3, 0, [3, -4.5, 2.6, -10, 5.2, -13.4], [7.4, -15], 0.26],
		["walkB", 0.3, 0, [3.2, -4.2, 3.6, -9.4, 6.6, -12.4], [8.8, -13.6], 0.3],
		["stalk", 0.16, 1, [1, -3.6, -1.8, -6.6, 0.6, -9.4], [3.8, -10], 0.5],
		["aim", 0.08, 1, [2.4, -3.2, 0.6, -6.2, 3.8, -8.2], [6.8, -8.2], 0.72],
		["down1", 0.0, 1, [3.4, -2.6, 4.4, -4.6, 7.6, -4.4], [10.2, -3.0], 0.86],
		["down2", -0.2, 2, [4.6, -0.8, 8.2, 1.8, 11, 5], [13, 8], 1.0],
		["strike2", -0.45, 3, [5.5, 3.5, 10, 8.5, 13, 13.5], [14.4, 16.4], 1.12],
		["up1", -0.12, 2, [4.6, -1.4, 7.6, -1.8, 9.6, 0.4], [11.6, 2.6], 0.55],
		["rise", 0.24, 0, [3, -4.2, 4.2, -9.4, 6.4, -12.4], [8.6, -13.6], 0.12],
		["gulp1", 0.38, 0, [1, -5, -0.2, -10.4, 0.8, -15], [1.8, -17.2], -1.05, 0.82],
		["gulp2", 0.38, 0, [1.2, -5, 0, -10.2, 1.2, -14.8], [2.4, -17], -0.62, 0.48],
		["gulp3", 0.38, 0, [2, -4.5, 0, -10, 2.4, -14.5], [4.5, -16.6], 0.0, 0.18]
	];
	// a point along a polyline, share t of its length: [x, y, dx, dy]
	function along(pts, t) {
		var tot = 0, k, seg, d, acc = 0;
		for (k = 0; k + 3 < pts.length; k += 2) { tot += Math.sqrt((pts[k + 2] - pts[k]) * (pts[k + 2] - pts[k]) + (pts[k + 3] - pts[k + 1]) * (pts[k + 3] - pts[k + 1])); }
		d = t * tot;
		for (k = 0; k + 3 < pts.length; k += 2) {
			seg = Math.sqrt((pts[k + 2] - pts[k]) * (pts[k + 2] - pts[k]) + (pts[k + 3] - pts[k + 1]) * (pts[k + 3] - pts[k + 1]));
			if (acc + seg >= d || k + 4 >= pts.length) { t = seg ? (d - acc) / seg : 0; return [pts[k] + (pts[k + 2] - pts[k]) * t, pts[k + 1] + (pts[k + 3] - pts[k + 1]) * t, (pts[k + 2] - pts[k]) / (seg || 1), (pts[k + 3] - pts[k + 1]) / (seg || 1)]; }
			acc += seg;
		}
		return [pts[0], pts[1], 0, -1];
	}
	function heronUpper(Q, p, f, tips) {
		var t = p[1], ct = Math.cos(t), st = Math.sin(t), dr = p[2] * HS, ba = p[5], i, sh, pts, hx, hy, cb = Math.cos(ba), sb = Math.sin(ba), q, n, W2, o = { light: 1, ly: 1.2, hi: 1, lo: 1 }, fw = f ? -1 : 1;
		function mx(x) { return f ? HW - x : x; }
		function bp(u, v) { return [HX + HS * (u * ct + v * st), HY + dr - HS * (u * st - v * ct)]; }
		function poly(arr) { var out = [], k, b; for (k = 0; k < arr.length; k += 2) { b = bp(arr[k], arr[k + 1]); out.push(mx(b[0]), b[1]); } return out; }
		function hp(u, v) { return [mx(hx + HS * (u * cb - v * sb)), hy + HS * (u * sb + v * cb)]; }
		function hpoly(arr) { var out = [], k, b; for (k = 0; k < arr.length; k += 2) { b = hp(arr[k], arr[k + 1]); out.push(b[0], b[1]); } return out; }
		function ln(a, b, c) { Q.line(a[0], a[1], b[0], b[1], c, 1); }
		function bm(u, v) { var b = bp(u, v); return [mx(b[0]), b[1]]; }
		// pale breast and belly, then the folded grey wing over them
		A.solid(Q, HP, function (L) { L.poly(poly(BODY), 1); }, { light: 1, ly: 1.2, hi: 1, lo: 2 });
		W2 = A.solid(Q, HB, function (L) { L.poly(poly(WING), 1); }, { light: 1, ly: 1.5, hi: 1, lo: 2, keep: true });
		W2.lock = true;
		// dark flight feathers along the lower back edge, long pale plumes along the back
		W2.poly(poly([-5, -4.4, -17, -4, -15.6, -3, -10.6, -2.9, -4, -2.5]), HF);
		W2.poly(poly([-3, -4, -9, -3.5, -9, -3, -3, -3.2]), HD);
		q = bm(0, -10.6); n = bm(-12, -6.4); W2.line(q[0], q[1], n[0], n[1], HB[2], 1);
		q = bm(4, -9.2); n = bm(-7, -6); W2.line(q[0], q[1], n[0], n[1], 0xaab3b8, 1);
		W2.lock = false;
		Q.put(W2);
		// the black patch at the bend of the wing, the black stripe down the side of the breast
		Q.poly(poly([7.4, -10.4, 10, -10, 10.2, -6.6, 7.8, -7]), HK);
		ln(bm(5, -2.6), bm(10.4, -4.4), HK);
		// the neck: up from the shoulder through its S to the back of the head
		sh = bp(8.8, -10.4);
		hx = sh[0] + p[4][0] * HS; hy = sh[1] + p[4][1] * HS;
		pts = [mx(sh[0]), sh[1]];
		for (i = 0; i < p[3].length; i += 2) { pts.push(mx(sh[0] + p[3][i] * HS), sh[1] + p[3][i + 1] * HS); }
		q = hp(-1.4, 0.6); pts.push(q[0], q[1]);
		A.limb(Q, pts, 5.8, 3.2, HP, o);
		// the plumes hanging over the breast from the base of the neck
		q = along(pts, 0.1); n = bm(11.6, -2.2);
		Q.line(q[0] + fw * 1.5, q[1], n[0], n[1], HP[2], 1);
		Q.line(q[0] + fw * 2.5, q[1] + 1, n[0] - fw, n[1] + 2, HP[1], 1);
		// a line of dark streaks down the front of the neck
		for (i = 0; i < 7; i++) {
			q = along(pts, 0.1 + i * 0.09);
			Q.px(q[0] - fw * q[3] * 1.9, q[1] + fw * q[2] * 1.9, i % 2 ? HD : 0x3a404a);
		}
		if (p[6]) {
			// a fish going down the throat
			q = along(pts, p[6]);
			A.solid(Q, HP, function (L) { L.ellipse(q[0] + fw * 1.8, q[1], 2.6, 3.4, 1); }, { light: 1, ly: 0.8, hi: 1, lo: 2 });
		}
		// the head and the dagger of a bill
		A.solid(Q, HP, function (L) { L.poly(hpoly([-3, -0.6, -1.6, -2.4, 1.2, -2.5, 2.9, -1.2, 2.9, 1.2, 1, 2.3, -2.2, 1.7]), 1); }, o);
		A.solid(Q, HBL, function (L) { L.poly(hpoly([2.3, -1.3, 11.6, 0.1, 11.8, 0.4, 2.3, 1.3]), 1); }, { light: 1, ly: 1.5, hi: 1, lo: 1 });
		ln(hp(3, 0.15), hp(8.5, 0.35), HBL[0]);
		// the black crown stripe from the eye back into the plume
		ln(hp(1.6, -1.6), hp(-2.6, -1.7), HK);
		ln(hp(-2.6, -1.4), hp(-8.4, 0.2), HK);
		ln(hp(-2.8, -0.6), hp(-6.2, 1.4), HD);
		q = hp(1.3, -0.4); Q.px(q[0], q[1], 0xe8d466);
		// the tip of the bill, or where the bill goes into the water when the tip is under it
		q = hp(11.7, 0.3); n = hp(2.3, 0);
		if (q[1] > HWL - 0.5 && n[1] < HWL - 0.5) { sh = (HWL - 0.5 - n[1]) / (q[1] - n[1]); q = [n[0] + (q[0] - n[0]) * sh, HWL - 1]; }
		tips[p[0] + f] = [Math.round(q[0]), Math.round(q[1])];
		// what is below the water line is under the water
		Q.eraser = true; Q.rect(0, HWL, HW, HH - HWL, 1); Q.eraser = false;
	}
	// the legs: near and far foot x (from the hip), how high each is lifted, and drop (the hip sinks as the knees bend)
	function heronLegs(Q, fn, ff, hn, hf, dr, f) {
		function mx(x) { return f ? HW - x : x; }
		function leg(fx, h, far) {
			var rx = HX + (far ? -1.2 : 1), ry = HY + dr * HS - 0.6, tx = HX + fx, ty = HWL - 0.5 - h, j = reach(rx, ry, tx, ty, 9.2 * HS, 10.6 * HS, 1), c = far ? HLF : HLG, m;
			// grey-feathered thigh, the bare shank, the heel bending back, the long bare foot
			m = [rx + (j[0] - rx) * 0.32, ry + (j[1] - ry) * 0.32];
			Q.line(mx(rx), ry, mx(m[0]), m[1], far ? 0x7c8692 : HB[1], 2);
			Q.line(mx(m[0]), m[1], mx(j[0]), j[1], c[1], 1);
			if (!far) { Q.line(mx(m[0] + 1), m[1], mx(j[0] + 1), j[1] - 1, c[2], 1); }
			Q.line(mx(j[0]), j[1], mx(tx), ty, c[1], 1);
			Q.px(mx(j[0]), j[1], c[0]); Q.px(mx(j[0]) + (f ? 1 : -1), j[1] + 1, c[0]);
			if (h > 0.5) {
				// toes hang from a lifted foot: trailing as it leaves the water, reaching as it comes forward
				if (tx < rx) { Q.line(mx(tx), ty, mx(tx - 2), ty + 3, c[0], 1); Q.line(mx(tx), ty, mx(tx + 0.8), ty + 3.2, c[1], 1); }
				else { Q.line(mx(tx), ty, mx(tx + 3), ty + 2, c[1], 1); Q.line(mx(tx), ty, mx(tx + 0.6), ty + 3, c[0], 1); }
			} else {
				// the water dimples round a leg that stands in it
				Q.px(mx(tx - 1), HWL - 1, 0xc9cfc6); Q.px(mx(tx + 1), HWL - 1, 0xe4e6dc);
			}
		}
		leg(ff, hf, true); leg(fn, hn, false);
		Q.eraser = true; Q.rect(0, HWL, HW, HH - HWL, 1); Q.eraser = false;
	}
	// the walk: per frame, how far the hip has moved, how far the swinging foot has gone, and how high it is
	var STRIDE = 12, WK_HIP = [0, 0, 1, 2, 5, 7, 11, 12], WK_FX = [0, 0.05, 0.28, 0.6, 0.86, 1, 1, 1], WK_FH = [0, 5, 8, 8, 5, 0, 0, 0];
	function heronSprites(P, S) {
		var f, k, s, d, j;
		S.hUp = [{}, {}]; S.hStance = [[[], []], [[], []]]; S.hWalk = [[[], []], [[], []]]; S.hTip = {};
		// each pose is painted on the full frame, then trimmed to what it holds (its .x, .y keep where that was)
		function spr(fn) { var Q = new PX.Surface(HW, HH, 0, 0); fn(Q); return P.sprite(Q.trim()); }
		for (f = 0; f < 2; f++) {
			for (k = 0; k < UPPER.length; k++) {
				(function (p, ff) { S.hUp[ff][p[0]] = spr(function (Q) { heronUpper(Q, p, ff, S.hTip); }); })(UPPER[k], f);
			}
			for (s = 0; s < 2; s++) {
				for (d = 0; d < 4; d++) {
					(function (ss, dd, ff) { S.hStance[ff][ss].push(spr(function (Q) { heronLegs(Q, ss ? FS : -FS, ss ? -FS : FS, 0, 0, dd, ff); })); })(s, d, f);
				}
				for (j = 0; j < 8; j++) {
					(function (ss, kk, ff) {
						var sw = -FS + 2 * STRIDE * WK_FX[kk] - WK_HIP[kk], st2 = FS - WK_HIP[kk], h = WK_FH[kk];
						S.hWalk[ff][ss].push(spr(function (Q) { if (ss) { heronLegs(Q, st2, sw, 0, h, 0, ff); } else { heronLegs(Q, sw, st2, h, 0, 0, ff); } }));
					})(s, j, f);
				}
			}
		}
		// a small silver fish, two wriggles
		S.fish = [P.sprite([".kk.", "kggk", "kwgk", "kwwk", ".ww.", ".kk.", "k..."], { w: 0xdfe6e0, g: 0xfafaf0, k: 0x4e5c62 }), P.sprite([".kk.", "kggk", "kwgk", "kwwk", ".ww.", ".kk.", "...k"], { w: 0xdfe6e0, g: 0xfafaf0, k: 0x4e5c62 })];
	}

	// ---------------------------------------------------------------- other sprites
	// a hooded crow: black head, wings and tail, an ash-grey body
	var CROW = { k: 0x1c1f26, e: 0x4a505c, b: 0x2a2c31, g: 0x80868d, G: 0x9da2a6, w: 0x242830, s: 0x3a4252, l: 0x2a2a2e };
	function otherSprites(P, S) {
		S.crow = {
			perch: P.sprite([
				"........kkk.",
				".......kkkkb",
				".......kekbb",
				".......kkk..",
				"......gkk...",
				".....ggGG...",
				"....sggGG...",
				"...swwgGG...",
				"..swwwwg....",
				".wwwwl.l....",
				"ww...l.l...."], CROW),
			caw: P.sprite([
				".........kb.",
				"........kkkb",
				".......kekk.",
				".......kkkbb",
				"......gkk...",
				".....ggGG...",
				"....sggGG...",
				"...swwgGG...",
				"..swwwwg....",
				".wwwwl.l....",
				"ww...l.l...."], CROW),
			preen: P.sprite([
				"............",
				"............",
				"............",
				"......kkk...",
				".....gkekk..",
				".....gkkkb..",
				"....sggGG...",
				"...swwgGG...",
				"..swwwwg....",
				".wwwwl.l....",
				"ww...l.l...."], CROW),
			fly: [P.sprite([
				"....ww.......",
				".....ww......",
				"......ww.....",
				"..wwggggkkb..",
				"wwwwwgggkk...",
				".............",
				"............."], CROW), P.sprite([
				".............",
				".............",
				".............",
				"..wwggggkkb..",
				"wwwwsssgkk...",
				"....www......",
				"............."], CROW), P.sprite([
				".............",
				".............",
				".............",
				"..wwggggkkb..",
				"wwwwwgggkk...",
				".....ww......",
				"......ww....."], CROW)]
		};
		// leaves afloat: a birch leaf gone yellow and a narrow willow leaf, each with its shadow on the water
		S.leaf = [P.sprite([".yY..", "yYYyy", ".yyd.", "..dd."], { y: 0xb89a48, Y: 0xd8be62, d: 0x48504a }), P.sprite(["..gGG.", "gGGgg.", ".dddd."], { g: 0x6e7a46, G: 0x92a05c, d: 0x48504a })];
		S.duck = [P.sprite(["..gg...", ".ygbbkk", "..bbbb."], { g: 0x3d5a48, y: 0xc4a650, b: 0x7f7a6e, k: 0x4a4a48 }), P.sprite(["..hh...", ".yhhhkk", "..hhhh."], { h: 0x8a7a62, y: 0x6a5a40, k: 0x5a5040 })];
		// the sign hanging on the gate, crooked on its last wire: three swings of it
		S.sign = [-0.09, 0, 0.09].map(function (a) {
			return P.sprite(18, 18, function (Q) {
				var ca = Math.cos(a), sa = Math.sin(a);
				Q.rect(0, 0, 18, 18, function (x, y) {
					var u = (x + 0.5 - 1) * ca + (y + 0.5 - 1) * sa, v = -(x + 0.5 - 1) * sa + (y + 0.5 - 1) * ca, du, dv, rr, an, c;
					if (u < 0 || u > 15 || v < 0 || v > 15) { return -1; }
					c = v < 1 ? 0xe9dca4 : 0xd7c47b;
					if (u < 0.9 || u > 14.1 || v < 0.9 || v > 14.1) { c = 0x6f6148; }
					du = u - 7.5; dv = v - 8.1; rr = Math.sqrt(du * du + dv * dv); an = Math.atan2(dv, du);
					if (rr < 1.4) { c = 0x5c3a4a; }
					else if (rr > 2.4 && rr < 6.2 && Math.cos(3 * (an - 1.5708)) > 0.5) { c = 0x5c3a4a; }
					if (v > 12 && v < 14 && u > 2 && u < 13) { c = c === 0x6f6148 ? c : 0xc9b56c; }
					if (hash(Math.floor(u), Math.floor(v * 0.5), 7) < 0.07 && v > 2) { c = 0x9a6a44; }
					if (u > 11.6 && v > 10.5) { c = mix(c, 0x8a6040, 0.6); }
					return c;
				});
				Q.edge(0, 1, 0x8c7c52, 0.6);
				Q.px(1, 1, 0x3a3a38);
			});
		});
		// the chain and the padlock, open, hanging off the free end
		S.lock = [0, 1, 2].map(function (k) {
			return P.sprite(9, 16, function (Q) {
				var j, x, y;
				for (j = 0; j < 9; j++) { x = 2 + Math.sin(j * 0.35) * (k - 1) * 0.7 + j * 0.12; y = j + 1; Q.px(x, y, j % 2 ? 0x8a8e88 : 0x4e5450); }
				x = Math.round(2 + (k - 1) * 0.8 + 1);
				A.solid(Q, [0x6a5634, 0x9c8048, 0xc6a864], function (L) { L.rect(x - 1, 11, 5, 4, 1); }, { light: 1 });
				Q.px(x - 1, 10, 0x8a8e88); Q.px(x - 1, 9, 0x8a8e88); Q.px(x, 8, 0x8a8e88); Q.px(x + 1, 8, 0x8a8e88);
				Q.px(x + 1, 13, 0x3a2e22);
			});
		});
	}
	function sprites(P, S) { heronSprites(P, S); otherSprites(P, S); }

	// ---------------------------------------------------------------- alive
	function start(R, S) {
		var r = R.rnd, life = R.life, ib = R.ib, zb = R.zb, base = R.base, rows = R.bot - R.top;
		var rings = FX.rings(R, { col: 0xe6e9df, z: Z_WATER, flat: 0.3 });
		var glint = FX.ripples(R, { x0: -10, x1: 490, y0: HZ + 2, y1: R.bot - 1, z: Z_WATER, n: 40, cols: [0xf4f0d6, 0xcfd6cc, 0x8f9d94], near: 10, speed: 0.35 });
		var mists = [
			FX.mist(R, { y: HZ - 18, h: 24, z: Z_MIDFAR, col: FOG, a: [0.22, 0.45], v: 1.1, seed: 3, thick: 1.1 }),
			FX.mist(R, { y: HZ + 2, h: 16, z: Z_MID, col: FOG, a: [0.18, 0.36], v: -1.7, seed: 7, x: 160 }),
			FX.mist(R, { y: 168, h: 18, z: Z_MID, col: FOG, a: [0.14, 0.28], v: 2.3, seed: 11, x: 320, thick: 0.8 })
		];
		var birds = FX.flock(R, { col: 0x8a9692, y0: 26, y1: 80, z: Z_SUN, every: [50, 110], speed: 11, n: [4, 7] });
		var wetA = R.tint(0x7a8a82, 0.34), wetB = R.tint(0x8c9a92, 0.5), duckW = R.col(0xe9eadf), duckD = R.col(0x6f7d76), seedA = R.col(0xfafaf0), seedB = R.col(0xd6dbd2), splash = R.col(0xf4f4ec);
		var tipRise = [S.hTip.rise0, S.hTip.rise1], tipUp = [S.hTip.up10, S.hTip.up11], tipHit = [S.hTip.strike20, S.hTip.strike21];
		var oHer = { z: Z_HERON }, oCrow = { z: Z_MID + 1, flip: false }, oCrowL = { z: Z_MID + 1, flip: true }, oDuck = { z: Z_FARMID, flip: false }, oGate = { z: Z_GATE + 2 }, oFish = { z: Z_HERON, flip: false }, oFishL = { z: Z_HERON, flip: true };
		var pole = S.poles[0], perch = [Math.round(pole.arm[0] - 3), Math.round(pole.arm[1] - 10)];
		var her = { n: 0, x: 244, face: 1, st: "stand", tm: 0, len: 3.5, swing: 0, k: 0, ft: 0, steps: 0, pose: "stand", lookT: 2, drop: 0, fish: false, hold: 0, spl: -1, sx: 0, sy: 0, hit: false };
		var crow = { st: "perch", tm: 0, len: 24 + r() * 20, x: perch[0], y: perch[1], face: -1, spr: null, act: 0, caws: 0, vx: 0, vy: 0, preen: 0 };
		var ducks = { on: false, x: 0, y: 0, v: 0, due: R.every(60, 140), first: 22 + r() * 20 };
		var fishDue = R.every(12, 26), jump = { a: -1, x: 0, y: 0 };
		S._dbg = { her: her, crow: crow, ducks: ducks, jump: jump, sheet: null }; // DBG
		// a few leaves floating on the near water drift slowly along with the current
		// (the leaves' and the seeds' numbers live in typed arrays: place, speed, phase)
		var k, nLf = Math.round(3 * life), LX = new Float64Array(nLf), LY = new Float64Array(nLf), LV = new Float64Array(nLf), LP = new Float64Array(nLf), oLeaf = { z: Z_WATER + 1, flip: false };
		for (k = 0; k < nLf; k++) { LX[k] = R.x0 + r() * (R.x1 - R.x0); LY[k] = 232 + r() * (R.bot - 240); LV[k] = 0.8 + r() * 0.9; LP[k] = r() * 6.28; }
		// willow seeds
		var n = Math.round(16 * life), SX = new Float64Array(n), SY = new Float64Array(n), SP2 = new Float64Array(n), SS = new Float64Array(n), SB = new Uint8Array(n);
		for (k = 0; k < n; k++) { SX[k] = r() * 480; SY[k] = HZ - 70 + r() * 170; SP2[k] = r() * 6.28; SS[k] = 0.6 + r() * 0.8; SB[k] = r() < 0.4 ? 1 : 0; }
		// water that ripples the picture in it sideways by a pixel, row by row (the still painted reflections shimmer)
		function shimmer(y0, y1, amp, t) {
			var y, off, row, x, i, j, xa = R.x0, xb = R.x1;
			for (y = y0; y < y1; y++) {
				off = Math.round(Math.sin((y - y0) * 0.83 + t * 1.15) * amp + Math.sin((y - y0) * 0.21 - t * 0.6) * 0.4);
				if (!off || y - R.top < 0 || y - R.top >= rows) { continue; }
				row = (y - R.top) * 480;
				for (x = xa; x < xb; x++) {
					i = row + x; j = i + off;
					if (zb[i] !== Z_WATER || x + off < 0 || x + off >= 480 || zb[j] !== Z_WATER) { continue; }
					ib[i] = base[j];
				}
			}
		}
		// a sprite turned over about the heron's water line, onto the water only, broken a little further down
		function mirror(s, x, y, t) {
			var q = s.q, w = s.w, h = s.h, r2, sy0, dy, by, rr, off, row, c, dx, i, v, ca, cb;
			x = Math.round(x + s.x); y = Math.round(y + s.y);
			for (r2 = 0; r2 < h; r2++) {
				sy0 = y + r2; if (sy0 >= FEET) { break; }
				dy = 2 * FEET - 1 - sy0; rr = dy - FEET; by = dy - R.top;
				if (by < 0 || by >= rows) { continue; }
				off = Math.round(Math.sin(rr * 0.21 - t * 1.3) * Math.min(1, rr / 16));
				row = by * 480;
				// only the columns in view
				ca = Math.max(0, R.x0 - x - off); cb = Math.min(w, R.x1 - x - off);
				for (c = ca; c < cb; c++) {
					v = q[r2 * w + c]; if (!v) { continue; }
					dx = x + c + off;
					i = row + dx; if (zb[i] !== Z_WATER) { continue; }
					ib[i] = rr < 12 ? wetA[v] : wetB[v];
				}
			}
		}
		// open water round a jumping fish: nothing standing in the water where its arc goes
		function openWater(x, y) {
			var k2, i, px2, py2;
			for (k2 = 0; k2 <= 6; k2++) {
				px2 = x + k2 - 1; py2 = y - (k2 % 3) * 2 - 1;
				if (px2 < 0 || px2 >= 480 || py2 - R.top < 0 || py2 - R.top >= rows) { return false; }
				i = (py2 - R.top) * 480 + px2;
				if (zb[i] !== Z_WATER) { return false; }
			}
			return true;
		}
		var cur = { leg: null, up: null, x: 0, y: 0, bob: 0 };
		// ---- the heron's day
		function choose() {
			// stand a while, then either walk a few steps or hunt
			her.st = "stand"; her.tm = 0; her.len = 5 + r() * 9; her.pose = "stand"; her.drop = 0;
		}
		function heron(dt, t) {
			var fi = her.face > 0 ? 0 : 1, w, tip, lx, hipOff = 0, tm0 = her.tm;
			her.tm += dt;
			if (her.st === "stand") {
				her.lookT -= dt;
				if (her.lookT < 0) { w = r(); her.pose = w < 0.5 ? "stand" : w < 0.8 ? "look" : "tall"; her.lookT = 1.4 + r() * 4; }
				if (her.tm > her.len) {
					// the first time it walks, the second it hunts (and catches); after that it is up to it
					w = her.n === 0 ? 0 : her.n === 1 ? 1 : r(); her.n++;
					if (w < 0.58) {
						her.steps = 2 + (r() < 0.5 ? 1 : 0);
						if ((her.face > 0 && her.x + STRIDE * her.steps > 296) || (her.face < 0 && her.x - STRIDE * her.steps < 200)) { her.st = "turn"; her.tm = 0; her.pose = "tall"; }
						else { her.st = "walk"; her.k = 0; her.ft = 0; her.hold = 0.6 + r() * 0.8; }
					} else { her.st = "stalk"; her.tm = 0; her.len = 1.6 + r() * 2.6; her.pose = "stalk"; her.drop = 1; }
				}
			} else if (her.st === "turn") {
				if (tm0 <= 0.7 && her.tm > 0.7) { her.face = -her.face; fi = 1 - fi; }
				if (her.tm > 1.5) { her.st = "walk"; her.k = 0; her.ft = 0; her.hold = 0.5 + r() * 0.6; }
			} else if (her.st === "walk") {
				her.ft += dt;
				if (her.k === 3 && her.hold > 0) { her.hold -= dt; her.ft = 0; }
				while (her.ft >= 0.18) {
					her.ft -= 0.18; her.k++;
					if (her.k === 1) { rings.add(Math.round(her.x - her.face * FS), FEET, 6, 1.4); }
					if (her.k === 5) { rings.add(Math.round(her.x + her.face * (2 * STRIDE - FS)), FEET + 1, 14, 2.6); }
					if (her.k > 7) {
						her.x += her.face * STRIDE; her.k = 0; her.swing = 1 - her.swing; her.steps--;
						if (her.steps <= 0) { choose(); her.len = 3 + r() * 5; break; }
					}
				}
				if (her.st === "walk") { her.pose = her.k >= 1 && her.k <= 4 ? "walkB" : "walkA"; hipOff = WK_HIP[her.k]; }
			} else if (her.st === "stalk") {
				if (her.tm > her.len * 0.6) { her.pose = "aim"; }
				if (her.tm > her.len) { her.st = "strike"; her.tm = 0; her.pose = "down1"; her.drop = 1; her.hit = false; }
			} else if (her.st === "strike") {
				// the neck uncoils in two quick frames, the bill goes in and holds, and comes out through one more
				if (her.tm < 0.05) { her.pose = "down1"; her.drop = 1; }
				else if (her.tm < 0.1) { her.pose = "down2"; her.drop = 2; }
				else if (her.tm < 0.46) { her.pose = "strike2"; her.drop = 3; }
				else { her.pose = "up1"; her.drop = 2; }
				if (!her.hit && her.tm >= 0.1) {
					// the bill goes in: once per strike, however the frames fall
					her.hit = true; tip = tipHit[fi];
					her.sx = Math.round(her.x) - (fi ? HW - HX : HX) + tip[0]; her.sy = FEET;
					rings.add(her.sx, FEET + 1, 14, 2.8); her.spl = 0;
					her.fish = her.n <= 2 || r() < 0.55;
				}
				if (her.tm > 0.58) { her.st = "rise"; her.tm = 0; her.pose = "rise"; her.drop = 0; rings.add(her.sx, FEET + 1, 8, 2); }
			} else if (her.st === "rise") {
				if (her.tm > 1.0) {
					if (her.fish) { her.st = "gulp"; her.tm = 0; her.pose = "gulp1"; }
					else { choose(); her.pose = "look"; her.len = 4 + r() * 5; }
				}
			} else if (her.st === "gulp") {
				her.pose = her.tm < 0.5 ? "gulp1" : her.tm < 1.0 ? "gulp2" : "gulp3";
				if (her.tm > 1.6) { her.fish = false; choose(); }
			}
			fi = her.face > 0 ? 0 : 1;
			cur.leg = her.st === "walk" ? S.hWalk[fi][her.swing][her.k] : S.hStance[fi][her.swing][her.drop];
			cur.up = S.hUp[fi][her.pose];
			cur.x = Math.round(her.x + her.face * hipOff) - (fi ? HW - HX : HX); cur.y = FEET - HWL;
			cur.bob = (her.st === "walk" && her.k >= 2 && her.k <= 4) ? 1 : 0;
		}
		// ---- the crow on the near pole
		function crowStep(dt, t) {
			crow.tm += dt;
			if (life <= 0) { crow.spr = null; return; }
			if (crow.st === "perch") {
				crow.act -= dt;
				crow.spr = S.crow.perch;
				if (crow.caws > 0) {
					crow.spr = (crow.act % 0.7) < 0.35 ? S.crow.caw : S.crow.perch;
					if (crow.act < 0) { crow.caws--; crow.act = 0.7; }
				} else if (crow.act < 0 && crow.preen <= 0) {
					w = r();
					if (w < 0.3) { crow.face = -crow.face; crow.act = 2 + r() * 4; }
					else if (w < 0.55) { crow.caws = 2 + ((r() * 2) | 0); crow.act = 0.7; }
					else if (w < 0.75) { crow.act = 1.6; crow.preen = 1.6; }
					else { crow.act = 2 + r() * 3; }
				}
				if (crow.preen > 0) { crow.preen -= dt; crow.spr = S.crow.preen; if (crow.preen <= 0) { crow.act = 1 + r() * 2; } }
				if (crow.tm > crow.len) { crow.st = "leave"; crow.tm = 0; crow.face = -1; crow.vx = -26; crow.vy = -9; }
			} else if (crow.st === "leave") {
				crow.x += crow.vx * dt; crow.y += crow.vy * dt; crow.vy += 2 * dt;
				crow.spr = S.crow.fly[((t * 9) | 0) % 3];
				if (crow.x < -30) { crow.st = "away"; crow.tm = 0; crow.len = 30 + r() * 50; crow.spr = null; }
			} else if (crow.st === "away") {
				crow.spr = null;
				if (crow.tm > crow.len) { crow.st = "come"; crow.tm = 0; crow.x = -24; crow.y = perch[1] - 34; crow.face = 1; }
			} else if (crow.st === "come") {
				var dx = perch[0] - crow.x, dy = perch[1] - crow.y, d = Math.sqrt(dx * dx + dy * dy), stp = 30 * dt;
				crow.spr = d < 10 ? S.crow.fly[1] : S.crow.fly[((t * 9) | 0) % 3];
				// within one step of the perch it lands on it, however far apart the frames are
				if (d <= stp || d < 1.2) { crow.x = perch[0]; crow.y = perch[1]; crow.st = "perch"; crow.tm = 0; crow.len = 25 + r() * 40; crow.act = 1; crow.caws = 0; crow.spr = S.crow.perch; }
				else { crow.x += dx / d * stp; crow.y += dy / d * stp; }
			}
		}
		var w;
		function drawDucks() {
			var j, k, x, y;
			if (!ducks.on || ducks.x > R.x1 + 30 || ducks.x < R.x0 - 40) { return; }
			for (j = 0; j < 2; j++) {
				x = Math.round(ducks.x + j * 9); y = ducks.y + j;
				// the wake opens out behind each duck and fades
				for (k = 2; k < 22; k++) { if (BAYER[(k & 3) | ((y & 3) << 2)] < 16 - k * 0.7) { R.px(x + 5 + k, y + 2 - Math.round(k * 0.12), k % 3 ? duckW : duckD, Z_WATER); R.px(x + 4 + k, y + 2 + Math.round(k * 0.22), duckD, Z_WATER); } }
				R.spr(S.duck[j], x, y - 1, oDuck);
			}
		}
		return function (dt, t) {
			var j, q, x, y, a, fi;
			shimmer(HZ + 1, HZ + 64, 1, t);
			shimmer(HZ + 64, R.bot, 0.6, t * 0.8);
			// the haze thins now and then, and the sun comes through brighter
			a = Math.sin(t * 0.045) * 0.6 + Math.sin(t * 0.017 + 1) * 0.4;
			R.lit(S.sunL, clamp(0.35 + a * 0.65, 0, 1));
			// a pair of ducks crossing the flooded field far off, leaving a wake: farther than the mist, so drawn before it
			if (life > 0) {
				if (!ducks.on && ((ducks.first > 0 && (ducks.first -= dt) <= 0) || (ducks.first <= 0 && ducks.due(dt)))) { ducks.on = true; ducks.x = 500; ducks.y = Math.round(sy(0, 30)); ducks.v = -7; }
				if (ducks.on) { ducks.x += ducks.v * dt; if (ducks.x < -40) { ducks.on = false; } }
			}
			drawDucks();
			for (j = 0; j < mists.length; j++) { mists[j].draw(dt); }
			birds.draw(dt);
			if (life > 0) {
				// a fish rings the water now and then, and sometimes jumps, but only where it has open water round it
				if (fishDue(dt)) {
					a = Math.round(sy(0, 6 + r() * 24)); x = Math.round(R.x0 + 10 + r() * (R.x1 - R.x0 - 24));
					if (Math.abs(x - her.x) > 30) { rings.add(x, a, 7, 2.2); if (r() < 0.35 && openWater(x, a)) { jump.a = 0; jump.x = x; jump.y = a; } }
				}
				if (jump.a >= 0) {
					jump.a += dt;
					q = jump.a / 0.5;
					if (q >= 1) { rings.add(jump.x + 4, jump.y, 6, 1.8); jump.a = -1; }
					else { x = Math.floor(jump.x + q * 4 + 0.5) | 0; y = Math.floor(jump.y - Math.sin(q * 3.1416) * 4 + 0.5) | 0; R.px(x, y, splash, Z_WATER); R.px(x - 1, y + 1, duckD, Z_WATER); }
				}
			}
			// the crow
			crowStep(dt, t);
			if (crow.spr) { R.spr(crow.spr, Math.round(crow.x) - 6, Math.round(crow.y), crow.face > 0 ? oCrow : oCrowL); }
			// the heron, its reflection, the rings round its legs, and its legs again over them
			heron(dt, t);
			fi = her.face > 0 ? 0 : 1;
			mirror(cur.leg, cur.x, cur.y, t);
			mirror(cur.up, cur.x, cur.y + cur.bob, t);
			rings.draw(dt);
			glint.draw(dt);
			R.spr(cur.leg, cur.x + cur.leg.x, cur.y + cur.leg.y, oHer);
			R.spr(cur.up, cur.x + cur.up.x, cur.y + cur.up.y + cur.bob, oHer);
			if (her.fish && (her.st === "rise" || her.pose === "up1")) {
				q = her.st === "rise" ? tipRise[fi] : tipUp[fi];
				R.spr(S.fish[((t * 6) | 0) % 2], cur.x + q[0] - 2, cur.y + q[1], fi ? oFishL : oFish);
			}
			if (her.spl >= 0) {
				her.spl += dt;
				if (her.spl > 0.4) { her.spl = -1; }
				else { for (j = 0; j < 5; j++) { R.px(Math.floor(her.sx + (j - 2) * (1 + her.spl * 6) + 0.5) | 0, Math.floor(her.sy - 1 - Math.sin(her.spl / 0.4 * 3.1416) * (2 + j % 3) + 0.5) | 0, splash); } }
			}
			// the sign on the gate turns a little on its wire; the padlock sways
			a = Math.sin(t * 0.7) * 0.6 + Math.sin(t * 0.23 + 2) * 0.5;
			R.spr(S.sign[a < -0.45 ? 0 : a > 0.45 ? 2 : 1], S.signAt[0] - 1, S.signAt[1] + 2, oGate);
			R.spr(S.lock[a < -0.3 ? 0 : a > 0.3 ? 2 : 1], S.lockAt[0] - 2, S.lockAt[1], oGate);
			// the leaves on the water
			for (j = 0; j < nLf; j++) {
				LX[j] += LV[j] * dt;
				if (LX[j] > R.x1 + 6) { LX[j] -= R.x1 - R.x0 + 12; }
				R.spr(S.leaf[j % 2], Math.floor(LX[j] + 0.5) | 0, Math.floor(LY[j] + Math.sin(t * 0.9 + LP[j]) * 0.6 + 0.5) | 0, oLeaf);
			}
			// willow seeds drifting through
			for (j = 0; j < n; j++) {
				a = SS[j];
				SX[j] += (3.2 + Math.sin(t * 0.5 * a + SP2[j]) * 2.2) * a * dt; SY[j] += (Math.sin(t * 0.37 * a + SP2[j] * 2) * 2.6 + 0.6) * dt;
				if (SX[j] > 490) { SX[j] = -10; SY[j] = HZ - 70 + r() * 170; }
				if (SY[j] > R.bot) { SY[j] = HZ - 70; }
				x = Math.floor(SX[j] + 0.5) | 0; y = Math.floor(SY[j] + 0.5) | 0;
				R.px(x, y, seedA);
				if (SB[j]) { R.px(x - 1, y, seedB); R.px(x + 1, y, seedB); R.px(x, y - 1, seedB); }
			}
			if (S._dbg.sheet) { S._dbg.sheet(R, S); } // DBG
		};
	}

	function lights(P, S) {
		// the haze round the sun and its path on the water brighten when the mist thins
		S.sunL = P.light({ col: 0xfff6d4, k: 0.32, levels: 3, blend: true, soft: 0.6 }, function (Q) {
			Q.glow(SUNX, SUNY, 74, 62, 0xffffff, 1, 1.5);
			Q.glow(SUNX, 2 * HZ - SUNY + 4, 24, 58, 0xffffff, 0.8, 1.5);
			// it falls on the sky, the far haze and the water, not on what stands in front of them
			Q.each(function (x, y) { return P.zb[(y - P.top) * 480 + x] > Z_WATER ? 0 : -1; });
		});
	}

	PX.scene({
		id: "zone", name: "The Old Exclusion Zone", bg: FOG, focus: [0.52, 0.62], tall: 0.5,
		palette: { keys: [0xf2f2e9, 0x96a1ac, 0x2a2e36, 0xd6ad4c, 0xd7c47b, 0x5c3a4a, 0x1c1f27, 0xfbf7e1, 0xe6e9df, 0x6a7686, 0xc2c8ca], size: 68 },
		paint: [sky, far, waterRows(-999, 200), waterRows(200, 280), waterRows(280, 999), waterTop, mid1, mid2, gateStep, near, lights, sprites],
		start: start
	});
})();
