/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: One More Episode. A couple curled up under one blanket on a rainy night, their faces in the changing
   light of an old television, one warm lamp behind them and the wet city through the big window. Now and then she
   lifts the blanket so he can tuck his cold feet under. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, clamp = PX.clamp, fbm = PX.fbm;
	// the window glass, the wall's foot, the lamp shade's centre, the screen, the horizon of the floor
	var GX0 = 134, GX1 = 346, GY0 = 26, GY1 = 142, TRY = 50, WALLB = 198, LX = 104, LY = 96, TVX = 390, TVY = 160, HOR = 104;
	// depths
	var Z_SKY = 1, Z_GLASS = 2, Z_WALL = 10, Z_FLOOR = 12, Z_COUCH = 20, Z_LEGS = 22, Z_BLANKET = 24, Z_TABLE = 30, Z_FRONT = 40;

	// the outline of the hair on a head in profile (in the head's own units, facing right)
	var HAIR_BUN = [[-8.9, 1], [-8.6, -4], [-6, -7.9], [-1.4, -9.5], [3.4, -9.1], [6.8, -6.9], [7.5, -5.2], [5, -5.6], [3.2, -5.0], [2.4, -3.6], [1.6, -1.2], [1.4, 1.8], [0.2, 4.2], [-2.6, 5.6], [-6.6, 7.2], [-8.4, 5]];
	var HAIR_SHORT = [[-8.8, 0.4], [-8.3, -4], [-5.6, -7.8], [-1.2, -9.4], [3.4, -8.9], [6.6, -6.8], [7.3, -5.1], [5.1, -5.5], [2.9, -4.8], [1.6, -3.4], [0.8, -1.0], [0.6, 2.2], [-0.6, 3.8], [-2.6, 4.4], [-5.6, 5.6], [-7.9, 4.1]];

	// ---------------------------------------------------------------- small helpers
	// a horizontal colour ramp: the lamp side on the left, the dark side on the right
	// A.solid given a box just big enough for the shape: draw() is first run against a stand-in that only measures what
	// it would paint (rect, circle, ellipse, poly, blobs, line).
	function solid(S, cols, draw, o) {
		var b = [1e9, 1e9, -1e9, -1e9], q = {}, k;
		function grow(x, y) { if (x < b[0]) { b[0] = x; } if (y < b[1]) { b[1] = y; } if (x > b[2]) { b[2] = x; } if (y > b[3]) { b[3] = y; } }
		draw({
			rect: function (x, y, w, h) { grow(x, y); grow(x + w, y + h); },
			circle: function (x, y, r) { grow(x - r, y - r); grow(x + r, y + r); },
			ellipse: function (x, y, rx, ry) { grow(x - rx, y - ry); grow(x + rx, y + ry); },
			line: function (x0, y0, x1, y1) { grow(x0, y0); grow(x1, y1); },
			poly: function (p) { for (k = 0; k < p.length; k += 2) { grow(p[k], p[k + 1]); } },
			blobs: function (l) { for (k = 0; k < l.length; k++) { grow(l[k][0] - l[k][2], l[k][1] - l[k][3]); grow(l[k][0] + l[k][2], l[k][1] + l[k][3]); } }
		});
		for (k in o) { if (o.hasOwnProperty(k)) { q[k] = o[k]; } }
		if (!q.w) { q.x = Math.floor(b[0]) - 3; q.y = Math.floor(b[1]) - 3; q.w = Math.ceil(b[2] - b[0]) + 8; q.h = Math.ceil(b[3] - b[1]) + 8; }
		return A.solid(S, cols, draw, q);
	}
	function across(x, warm, cool) { return mix(warm, cool, clamp((x - 40) / 360, 0, 1)); }
	// The floor lamp. lampAmt: how much of its light reaches a point on the wall behind it, 0..1: a soft pool round the
	// shade and the two fans its open top and bottom throw up and down the wall. lampStep: that in n gentle steps, with a
	// narrow ordered dither where one gives way to the next. WLIT: the plaster at each step (they are palette keys).
	function lampAmt(px, py) {
		var dx = px - LX, r = Math.sqrt(dx * dx / 2704 + (py - 97) * (py - 97) / 3600), g = r < 1 ? Math.pow(1 - r, 1.5) : 0, h, u, c;
		if (py < 86) { h = 86 - py; u = 1 - Math.abs(dx) / (10 + h * 0.5); if (u > 0) { c = Math.min(1, u * 1.6) * Math.max(0, 1 - h / 110) * 0.85; if (c > g) { g = c; } } }
		if (py > 107) { h = py - 107; u = 1 - Math.abs(dx) / (14 + h * 0.45); if (u > 0) { c = Math.min(1, u * 1.6) * Math.max(0, 1 - h / 130) * 0.7; if (c > g) { g = c; } } }
		return g;
	}
	function lampStep(a, px, py, n) { return clamp(Math.round(a * n + (PX.BAYER[(px & 3) | (py & 3) << 2] / 15 - 0.5) * 0.7), 0, n); }
	var WLIT = [0x383240, 0x463a42, 0x544244, 0x664c46, 0x7a5848, 0x90644a, 0xa6724e, 0xbc8254, 0xd09258];
	var SHELF = [44, 78, 112, 148, 190];
	// the lamp on the bookcase beside it: its near side lit, falling off fast to the left; the shelves below the shade
	// throw a short shadow over the books under them, those above it show a lit underside
	function bookLight(x, y, c) {
		var dx = (92 - x) / 72, dy = (y - 97) / 84, r = Math.sqrt(dx * dx + dy * dy), a = r < 1 ? Math.pow(1 - r, 1.3) : 0, k, b, lv;
		if (x >= 81) { a = Math.max(a, 0.95 * Math.max(0, 1 - Math.abs(y - 97) / 95)); }
		for (k = 0; k < 5; k++) {
			b = SHELF[k] + 3;
			if (b > 100 && y >= b && y < b + 2 + Math.round((b - 97) / 14 + (86 - x) / 22)) { a *= 0.25; break; }
			if (b < 100 && y === b) { a = Math.min(1, a * 1.6); }
		}
		lv = lampStep(a, x, y, 6);
		return lv ? mix(c, 0xffb466, lv / 6 * 0.7) : -1;
	}
	// A head in profile, facing right, painted onto L. o: { x, y: centre of the skull, s: scale (1 is about 19 px tall),
	// rot: tilt in radians (positive tips the chin down), skin, hair: [shade, mid, light], style: "short" | "bun",
	// glasses, brow (colour) }. Lit by the lamp from behind on the left; the face is left in half shade for the screen
	// to light. Returns the list of points on the face's front edge.
	function profileHead(L, o) {
		var s = o.s, ca = Math.cos(o.rot || 0), sa = Math.sin(o.rot || 0), k, a, pts;
		function T(px, py) { return [o.x + (px * ca - py * sa) * s, o.y + (px * sa + py * ca) * s]; }
		function poly(list) { var out = [], i, q; for (i = 0; i < list.length; i++) { q = T(list[i][0], list[i][1]); out.push(q[0], q[1]); } return out; }
		function dot(px, py, c, w, h) { var q = T(px, py); L.rect(Math.round(q[0]), Math.round(q[1]), w || 1, h || 1, c); }
		var skull = [];
		for (k = 0; k < 28; k++) { a = k / 28 * Math.PI * 2; skull.push([Math.cos(a) * 8, Math.sin(a) * 8.4]); }
		var face = [[3.4, -7.4], [6.4, -5.2], [7.5, -2.8], [7.1, -1.3], [7.9, 0.6], [9.7, 3.0], [9.4, 3.8], [8.1, 4.1], [8.5, 5.0], [7.9, 5.8], [8.3, 6.4], [7.6, 7.2], [7.9, 8.6], [6.8, 9.7], [3.4, 9.5], [0.4, 7.6], [-1.6, 4], [0, 0]];
		var neck = [[-1.4, 6], [4, 9], [4.8, 15], [-3.2, 15], [-3.6, 9]];
		A.solid(L, [mix(o.skin[0], 0x100c14, 0.25), o.skin[0], o.skin[1]], function (Q) { Q.poly(poly(neck), 1); }, { hi: 1, lo: 1 });
		A.solid(L, o.skin, function (Q) { Q.poly(poly(skull), 1); Q.poly(poly(face), 1); }, { hi: 1, lo: 2 });
		// the shadow under the jaw
		L.lock = true; L.shade(poly([[-1.6, 5.4], [3.4, 9.5], [6.8, 9.7], [5.2, 11], [-1.4, 11]]), o.skin[0], 1); L.lock = false;
		// hair
		var hs = o.style === "bun" ? HAIR_BUN : HAIR_SHORT;
		A.solid(L, o.hair, function (Q) {
			Q.poly(poly(hs), 1);
			if (o.style === "bun") { var b = T(-6.6, -6.8); Q.circle(b[0], b[1], 3.9 * s, 1); }
		}, { hi: 1, lo: 1 });
		// strands: a few darker lines combed back, and the lamp catching the back of the hair
		L.lock = true;
		L.line.apply(L, poly([[4.6, -6.6], [-3, -6.4]]).concat([o.hair[0]]));
		L.line.apply(L, poly([[1.8, -3.2], [-5.4, -2.4]]).concat([o.hair[0]]));
		L.line.apply(L, poly([[-0.6, 1.2], [-6.4, 2.6]]).concat([o.hair[0]]));
		L.lock = false;
		// ear in front of the hair
		A.solid(L, o.skin, function (Q) { var e = T(-0.5, 1.6); Q.ellipse(e[0], e[1], 1.7 * s, 2.5 * s, 1); }, { hi: 1, lo: 1 });
		dot(-0.2, 1.4, o.skin[0], 1, 2);
		// eye, brow, nostril, mouth
		dot(5.6, -0.8, 0x1e1418, Math.max(1, Math.round(s)), 1); dot(5.6, -0.2, mix(o.skin[0], 0x1e1418, 0.3));
		dot(4.4, -2.6, o.brow == null ? o.hair[0] : o.brow, 3, 1);
		dot(8.3, 3.5, o.skin[0]);
		dot(7.6, 5.7, mix(o.skin[0], 0x3a1418, 0.4), 2, 1);
		if (o.glasses) {
			// thin frames: a heavier top rim, the lens edge facing the screen, the arm back to the ear, and a glint
			pts = poly([[3.9, -2.2], [8.1, -2.2], [8.1, 0.9], [4.6, 0.9]]);
			L.line(pts[0], pts[1], pts[2], pts[3], 0x140e12); L.line(pts[2], pts[3], pts[4], pts[5], 0x3a2e30); L.line(pts[4], pts[5], pts[6], pts[7], 0x5a4440);
			pts = poly([[3.9, -1.6], [0.4, -0.8]]); L.line(pts[0], pts[1], pts[2], pts[3], 0x241a1e);
			dot(7.2, -1.2, 0xc8d4e0);
		}
		return poly(face);
	}
	// the pixels of L near the face's front edge: n pixels in from the rightmost skin pixel of each row above yMax
	function faceFront(L, n, yMax, minLum) {
		var F = L.layer(), x, y, xr, c;
		for (y = L.oy; y < Math.min(yMax, L.oy + L.h); y++) {
			xr = -1;
			for (x = L.ox + L.w - 1; x >= L.ox; x--) { c = L.get(x, y); if (c >= 0 && PX.lum(c) >= minLum) { xr = x; break; } }
			if (xr < 0) { continue; }
			for (x = xr; x > xr - n; x--) { c = L.get(x, y); if (c >= 0 && PX.lum(c) >= minLum) { F.px(x, y, c); } }
		}
		return F;
	}

	// ---------------------------------------------------------------- outside: the city in the rain, seen through the glass
	function outside(P, S) {
		var r = PX.rng(31), x, y, k, w, top, bx, c, gw = GX1 - GX0, gh = GY1 - GY0;
		// the sky and its cloud at their own depth, behind the buildings (for the plane and the lightning)
		P.z = Z_SKY;
		P.grad(GX0, GY0, gw, gh, [[0, 0x10142a], [0.35, 0x1c2040], [0.72, 0x3a3256], [1, 0x5a405e]]);
		// low rain cloud, lit from below by the city
		P.rect(GX0, GY0, gw, 50, function (px, py) {
			var n = fbm(px / 34, py / 9, 3, 5) + (py - GY0) / 110;
			return n > 0.6 ? mix(0x262848, 0x52405e, clamp((n - 0.6) * 3.5, 0, 1)) : -1;
		});
		P.z = Z_GLASS;
		// far towers in the haze, two of them tall
		x = GX0 - 4;
		while (x < GX1) {
			w = 8 + r() * 14; top = 64 + r() * 30;
			P.rect(x, top, w, GY1 - top, 0x3a3254);
			if (r() < 0.25) { P.rect(x + w / 2 - 1, top - 6 - r() * 6, 1, 8, 0x3a3254); }
			for (y = top + 3; y < GY1; y += 3) { for (bx = x + 2; bx < x + w - 1; bx += 2) { if (hash(bx, y, 3) < 0.14) { P.px(bx, y, hash(bx, y, 4) < 0.6 ? 0x84665c : 0x666c86); } } }
			x += w + r() * 3;
		}
		P.rect(204, 40, 12, GY1 - 40, 0x342e50); P.poly([204, 40, 210, 32, 216, 40], 0x342e50); P.rect(209, 24, 1, 9, 0x342e50);
		for (y = 44; y < GY1; y += 3) { for (bx = 206; bx < 215; bx += 2) { if (hash(bx, y, 13) < 0.18) { P.px(bx, y, 0x8a705e); } } }
		P.wash(GX0, 50, gw, GY1 - 50, 0x46385a, 0.3, 0.55);
		// a nearer tower with a red light on its mast
		P.rect(298, 46, 16, GY1 - 46, 0x28243e); P.rect(305, 30, 2, 16, 0x28243e); P.rect(298, 46, 16, 1, 0x48405e); P.rect(298, 47, 1, GY1 - 47, 0x3a3452);
		for (y = 51; y < GY1; y += 4) { for (bx = 300; bx < 313; bx += 3) { if (hash(bx, y, 9) < 0.32) { P.rect(bx, y, 2, 2, hash(bx, y, 10) < 0.7 ? 0xc0905a : 0x8aa0c0); } } }
		S.beacon = [305, 29];
		// nearer blocks with more windows lit
		x = GX0 + 44;
		while (x < GX1 + 4) {
			w = 14 + r() * 20; top = 90 + r() * 22;
			if (x > 292 && x < 318) { x = 318; continue; }
			P.rect(x, top, w, GY1 - top, 0x211d34);
			P.rect(x, top, w, 1, 0x3c3254); P.rect(x + 1, top - 2, 3, 2, 0x211d34);
			for (y = top + 4; y < GY1 - 1; y += 5) {
				for (bx = x + 2; bx < x + w - 2; bx += 4) {
					k = hash(bx, y, 11);
					if (k < 0.36) { c = k < 0.12 ? 0xf2c47a : k < 0.24 ? 0xd9935a : 0x9fb8d0; P.rect(bx, y, 2, 2, c); P.px(bx + 1, y + 1, mix(c, 0x211d34, 0.45)); }
				}
			}
			x += w + 2 + r() * 6;
		}
		// a water tower on a roof
		P.rect(268, 92, 10, 9, 0x241f34); P.poly([267, 92, 273, 86, 279, 92], 0x241f34); P.line(269, 101, 268, 108, 0x241f34); P.line(277, 101, 278, 108, 0x241f34);
		P.rect(268, 92, 1, 9, 0x463a58); P.rect(267, 95, 12, 1, 0x3a3050);
		// the elevated line low across the view
		P.rect(GX0, 124, gw, 3, 0x17151f); P.rect(GX0, 123, gw, 1, 0x3a3048);
		for (x = GX0 + 6; x < GX1; x += 22) { P.rect(x, 127, 2, 15, 0x17151f); }
		// the building across the street on the left: brick, a fire escape, and the hotel's sign
		A.bricks(P, GX0, 30, 46, GY1 - 30, { bw: 6, bh: 3, cols: [0x2e2030, 0x34232f, 0x2a1d2b], mortar: 0x221827, seed: 4, chip: 0.1 });
		P.rect(GX0 + 45, 30, 1, GY1 - 30, 0x1a1220);
		for (y = 34; y < GY1; y += 19) {
			P.rect(GX0 + 4, y, 10, 12, 0x140f1c);
			if (y === 53 || y === 110) { P.rect(GX0 + 5, y + 1, 8, 10, 0xe0a060); P.rect(GX0 + 5, y + 1, 8, 4, 0xb87048); P.rect(GX0 + 9, y + 5, 2, 6, 0x6a3a38); }
			P.rect(GX0 + 19, y, 10, 12, 0x140f1c);
			if (y === 72) { P.rect(GX0 + 20, y + 1, 8, 10, 0x8fb0c8); P.rect(GX0 + 20, y + 7, 8, 4, 0x6a88a8); }
			// fire escape landing and stair
			P.rect(GX0 + 15, y + 12, 18, 1, 0x0c0a12); P.rect(GX0 + 15, y + 9, 18, 1, 0x0c0a12);
			for (k = 0; k < 18; k += 3) { P.px(GX0 + 15 + k, y + 10, 0x0c0a12); P.px(GX0 + 15 + k, y + 11, 0x0c0a12); }
			P.line(GX0 + 31, y + 13, GX0 + 17, y + 27, 0x0c0a12);
		}
		// the vertical sign, HOTEL in pink neon on a dark board, its light on the bricks and in the rain
		P.glow(GX0 + 44, 74, 30, 34, 0xff4f9a, 0.45, 1.6);
		P.rect(GX0 + 39, 55, 9, 35, 0x1a1020);
		P.rect(GX0 + 39, 55, 9, 1, 0x6a2a50); P.rect(GX0 + 39, 89, 9, 1, 0x3a1a30); P.rect(GX0 + 37, 60, 2, 1, 0x3a2a3a); P.rect(GX0 + 37, 84, 2, 1, 0x3a2a3a);
		for (k = 0; k < 5; k++) { P.text("HOTEL".charAt(k), GX0 + 42, 58 + k * 6, 0xff8ac0); }
		S.sign = [GX0 + 42, 58];
		// city haze low down and the street's glow coming up
		P.wash(GX0, 96, gw, GY1 - 96, 0x6a4a5e, 0, 0.42);
		P.glow(250, GY1 + 12, 170, 30, 0xff9a58, 0.22, 1.4);
		// cloud for the lightning to light up from inside
		S.storm = P.light({ col: 0xb9b2ff, k: 0.4, levels: 2 }, function (Q) {
			// only the sky through the glass (the buildings stand dark against it), brightest where the cloud is thickest
			Q.clip = P.zmask(Z_SKY, Z_SKY);
			Q.glow(214, 36, 110, 30, 0xffffff, 1, 1.2);
			Q.clip = null;
			Q.each(function (px, py, c) { var n = fbm(px / 34, py / 9, 3, 5) + (py - GY0) / 110; return py > 74 ? 0 : n > 0.6 ? c : mix(c, 0, 0.45); });
			tight(Q, 2, 8);
		});
	}

	// ---------------------------------------------------------------- the room: wall, window, curtains, shelves, coat
	function wall(P, S) {
		var top = P.top, x, y, k;
		P.z = Z_WALL;
		// plaster, a cool slate in the dark
		P.rect(0, top, 480, WALLB - top, function (px, py) {
			if (px >= GX0 && px < GX1 && py >= GY0 && py < GY1) { return -1; }
			var lv = px < 200 ? lampStep(lampAmt(px, py), px, py, 8) : 0;
			return lv ? WLIT[lv] : across(px, 0x3a3440, 0x1e202c);
		});
		P.grain(0.035, 9, 7, 3, 0, top, 480, WALLB - top);
		// ceiling and its moulding for tall frames, and a paper lantern that is not lit
		if (top < -40) {
			P.rect(0, top, 480, -48 - top, function (px, py) { return mix(across(px, 0x2e2830, 0x18181f), 0x101016, clamp((-48 - py) / 50, 0, 0.6)); });
			P.rect(0, -48, 480, 3, function (px) { return across(px, 0x6a5a50, 0x2e2e3a); });
			P.rect(0, -45, 480, 1, function (px) { return across(px, 0x2a2228, 0x141418); });
			P.rect(0, -44, 480, 1, function (px) { return across(px, 0x52463e, 0x26262f); });
			P.line(250, top, 250, -84, 0x0e0e12);
			solid(P, [0x5a4a48, 0x8a7a70, 0xc8b098], function (L) { L.circle(250, -72, 12, 1); }, { hi: 2, lo: 3 });
			for (k = -82; k < -62; k += 4) { P.rect(239, k, 22, 1, 0x6a5a54, 0.35); }
			P.rect(246, -85, 8, 2, 0x2a2224);
		}
		// skirting board
		P.rect(0, WALLB - 6, 480, 6, function (px, py) { return mix(across(px, 0x4a4048, 0x1c1e28), 0xffb466, lampStep(lampAmt(px, py), px, py, 6) / 6 * 0.6); });
		P.rect(0, WALLB - 6, 480, 1, function (px) { return across(px, 0x6a5e60, 0x30323e); });
		// window frame: painted wood round the glass, a bar across and one down the middle, a deep sill
		function wood(x0, y0, w, h) { P.rect(x0, y0, w, h, function (px) { return across(px, 0x9a8e88, 0x3e4254); }); }
		wood(GX0 - 7, GY0 - 7, GX1 - GX0 + 14, 7); wood(GX0 - 7, GY0, 7, GY1 - GY0); wood(GX1, GY0, 7, GY1 - GY0);
		wood(GX0, TRY, GX1 - GX0, 4); wood(238, GY0, 4, GY1 - GY0);
		P.rect(GX0 - 7, GY0 - 7, GX1 - GX0 + 14, 1, function (px) { return across(px, 0xc8b8a8, 0x50546a); });
		P.rect(GX0, TRY + 3, GX1 - GX0, 1, function (px) { return across(px, 0x5a4e50, 0x26283a); });
		P.rect(GX0, GY0, GX1 - GX0, 1, function (px) { return across(px, 0x4a4048, 0x202232); });
		P.rect(241, GY0, 1, GY1 - GY0, function (px) { return across(px, 0x5a4e50, 0x26283a); });
		P.rect(GX0 - 1, GY0, 1, GY1 - GY0, 0x4a4048); P.rect(GX1, GY0, 1, GY1 - GY0, 0x222434);
		P.rect(GX0 - 7, GY0 - 7, 1, GY1 - GY0 + 7, 0xb0a098);
		// the latch
		P.rect(236, 98, 8, 3, 0x8a7a60); P.px(237, 98, 0xd0c098);
		// sill
		P.rect(GX0 - 11, GY1, GX1 - GX0 + 22, 3, function (px) { return across(px, 0xb8aca0, 0x4c5064); });
		P.rect(GX0 - 11, GY1 + 3, GX1 - GX0 + 22, 3, function (px) { return across(px, 0x6a5e5c, 0x262838); });
		P.rect(GX0 - 11, GY1 + 6, GX1 - GX0 + 22, 2, 0x141218);
		// curtain rod and the curtains, gathered at the sides
		P.rect(90, 13, 300, 2, function (px) { return across(px, 0x9a7a50, 0x3a3440); });
		P.rect(90, 12, 300, 1, function (px) { return across(px, 0xd8b080, 0x4a4450); });
		P.circle(90, 13.5, 2.5, 0x9a7a4a); P.circle(390, 13.5, 2.5, 0x2a2834);
		function curtain(x0, w, side, seed) {
			P.rect(x0, 15, w, WALLB - 15 - 2, function (px, py) {
				var u = (px - x0 + Math.sin(py / 31 + seed) * 1.4) / 5.2, f = Math.sin(u * Math.PI + seed), base = across(px, 0x2e4a40, 0x16222a);
				var dx, dy, r, lv;
				if (py > WALLB - 24) { base = mix(base, 0x0c1012, (py - WALLB + 24) / 40); }
				base = f > 0.6 ? mix(base, 0x7aa088, 0.18) : f < -0.45 ? mix(base, 0x080c10, 0.5) : base;
				if (side > 0) { return base; }
				// the lamp lights the folds nearest it, the crests most
				dx = (px - 110) / 30; dy = (py - 97) / 84; r = Math.sqrt(dx * dx + dy * dy);
				lv = r < 1 ? lampStep(Math.pow(1 - r, 1.2) * (f > 0.6 ? 1 : f < -0.45 ? 0.3 : 0.7), px, py, 6) : 0;
				return lv ? mix(base, 0xffb060, lv / 6 * 0.6) : base;
			});
			P.rect(x0, 15, w, 2, 0x0e1416);
			for (k = x0 + 2; k < x0 + w; k += 5) { P.px(k, 15, 0x6a6458); }
		}
		curtain(112, 26, -1, 0.3); curtain(GX1 + 1, 30, 1, 1.9);
		// fairy lights draped along the rod
		S.bulbs = [];
		P.curve([96, 16, 118, 24, 141, 16, 165, 24, 188, 16, 212, 24, 236, 16, 259, 24, 283, 16, 306, 24, 330, 16, 353, 24, 377, 16], 0x1a1614, 1);
		for (x = 99; x < 376; x += 7) {
			y = 16 + Math.round(Math.abs(Math.sin((x - 96) / 47 * Math.PI)) * 8);
			S.bulbs.push([x, y + 1]);
			P.glow(x + 0.5, y + 1.5, 4, 4, 0xff9a40, 0.3, 1.5);
			P.px(x, y + 1, 0xffd080); P.px(x, y, 0x1a1614);
		}
	}
	// the things on the walls: shelves, the coat, a print, the radiator
	function furnish(P, S) {
		var x;
		P.z = Z_WALL;
		bookcase(P, S);
		coat(P, S);
		// a framed print above the set: a mountain lake at dusk
		P.rect(418, 30, 50, 40, 0x18141a); P.rect(419, 31, 48, 38, 0x2e2830);
		P.rect(422, 34, 42, 32, 0xb8ac98);
		P.grad(426, 38, 34, 24, [[0, 0x6a5878], [0.6, 0xc88a7a], [1, 0xe8b890]]);
		P.poly([426, 54, 436, 44, 442, 49, 450, 41, 460, 52, 460, 56, 426, 56], 0x3a3450);
		P.rect(426, 56, 34, 6, 0x4a5a78); P.rect(430, 58, 10, 1, 0xd8a890); P.circle(448, 47, 2.5, 0xf0d8a8);
		P.rect(418, 70, 50, 1, 0x0e0c10);
		// radiator under the coat
		for (x = 378; x < 406; x += 3) {
			P.rect(x, 160, 2, 32, function (px, py) { return px % 3 === 1 ? 0x3a3e4e : 0x2a2e3c; });
			P.rect(x, 160, 2, 1, 0x50546a);
		}
		P.rect(377, 164, 30, 2, 0x1e2230); P.rect(377, 186, 30, 2, 0x1e2230); P.rect(405, 170, 3, 4, 0x4a4e60);
	}
	function bookcase(P, S) {
		var x0 = 10, x1 = 84, y0 = 44, k, x, y, w, h, c, r = PX.rng(17), shelves = [44, 78, 112, 148, 190], books = [0x6a2a28, 0x2a3e5a, 0x9a7834, 0x365e52, 0xb0a084, 0x4e3450, 0x7a5034, 0x26344a, 0x8a4232];
		P.rect(x0, y0, x1 - x0, WALLB - y0, 0x2a201e);
		P.rect(x0 + 3, y0 + 3, x1 - x0 - 6, WALLB - y0 - 9, 0x141012);
		for (k = 0; k < shelves.length; k++) { P.rect(x0, shelves[k], x1 - x0, 3, 0x4a3426); P.rect(x0, shelves[k], x1 - x0, 1, 0x7a5a40); }
		P.rect(x0, y0, 3, WALLB - y0, 0x5a4030); P.rect(x0 + 2, y0, 1, WALLB - y0, 0x3a2a22); P.rect(x1 - 3, y0, 3, WALLB - y0, 0x6a4a36); P.rect(x1 - 1, y0, 1, WALLB - y0, 0x9a7050);
		for (k = 0; k < 4; k++) {
			x = x0 + 4; y = shelves[k + 1];
			while (x < x1 - 6) {
				if (k === 1 && x > 50 && x < 70) { x += 1; continue; }
				if (k === 2 && x > 18 && x < 36) { x += 1; continue; }
				if (k === 3) { break; }
				w = 2 + ((r() * 3) | 0); h = 17 + ((r() * 10) | 0); c = books[(r() * books.length) | 0];
				if (r() < 0.12 && x < x1 - 16) {
					for (y = shelves[k + 1] - 3; y > shelves[k + 1] - 12; y -= 3) { c = books[(r() * books.length) | 0]; P.rect(x, y, 11, 3, c); P.rect(x, y, 11, 1, mix(c, 0xffffff, 0.2)); }
					x += 12; continue;
				}
				if (r() < 0.08) { P.poly([x, shelves[k + 1], x + w, shelves[k + 1], x + w + 5, shelves[k + 1] - h + 2, x + 5 - w + w, shelves[k + 1] - h + 1], c); x += w + 5; continue; }
				P.rect(x, shelves[k + 1] - h, w, h, c);
				P.rect(x + w - 1, shelves[k + 1] - h, 1, h, mix(c, 0xffe0b0, 0.22));
				if (h > 20) { P.rect(x, shelves[k + 1] - h + 3, w, 1, mix(c, 0xe0c070, 0.45)); P.rect(x, shelves[k + 1] - 4, w, 1, mix(c, 0xe0c070, 0.3)); }
				x += w + (r() < 0.15 ? 1 : 0);
			}
		}
		// a framed photo, a small jug, records and a player
		P.rect(52, 94, 14, 16, 0x7a5a40); P.rect(54, 96, 10, 12, 0x3a4a5a); P.rect(54, 102, 10, 6, 0x5a6a4a); P.circle(59, 99, 2, 0xd0b090); P.px(52, 94, 0xb08a60);
		P.rect(20, 128, 8, 16, 0x2f5a6a); P.rect(21, 126, 6, 2, 0x2f5a6a); P.rect(26, 128, 2, 16, 0x5a8a98); P.rect(28, 132, 2, 6, 0x2f5a6a);
		for (x = 16; x < 80; x += 1) { if (x % 2) { P.rect(x, 168, 1, 22, x % 4 === 1 ? 0x18181c : 0x26262c); } }
		P.rect(48, 170, 22, 20, 0x7a3030); P.rect(48, 170, 22, 1, 0xa85040); P.circle(59, 180, 6, 0x141418); P.circle(59, 180, 1.5, 0xc8a060); P.rect(47, 170, 1, 20, 0x4a1e1e);
		// a trailing plant on top
		P.rect(28, 34, 14, 10, 0x8a4a2e); P.rect(27, 34, 16, 2, 0xa8603a); P.rect(40, 36, 2, 8, 0xb87048);
		var leaf = [0x14281c, 0x23462a, 0x3a7038, 0x70a050];
		A.bush(P, 35, 34, 26, 12, leaf, 8, { light: 1 });
		for (k = 0; k < 3; k++) {
			x = 72 - k * 10;
			P.curve([x - 26 + k * 4, 38, x - 20, 52 + k * 9, x - 22 + k * 3, 70 + k * 16], 0x23402a, 1);
			for (y = 44; y < 68 + k * 16; y += 5) { P.rect(x - 22 + k * 3 + Math.round(Math.sin(y / 6 + k) * 3), y, 3, 2, leaf[1 + (y / 5 | 0) % 3]); }
		}
		P.each(bookLight, x0, 30, x1 - x0, WALLB - 30);
	}
	function coat(P, S) {
		var y, C = [0x4a3416, 0x7a5c20, 0xa88232];
		// a hook, a wooden hanger, a raincoat hung by its shoulders with the hood folded behind, a scarf over it
		P.rect(390, 46, 2, 4, 0x4a4450); P.px(390, 46, 0x7a7484);
		P.line(391, 50, 391, 54, 0x5a5460);
		solid(P, C, function (L) { L.blobs([[391, 58, 7, 5]], 1); }, { hi: 1, lo: 1 });
		solid(P, C, function (L) {
			L.poly([380, 60, 386, 57, 396, 57, 402, 60, 405, 66, 404, 96, 407, 136, 393, 139, 377, 136, 379, 96, 378, 66], 1);
		}, { hi: 1, lo: 2 });
		// sleeves hanging down the sides, a cuff each
		solid(P, C, function (L) { L.poly([378, 62, 382, 64, 381, 118, 376, 118, 375, 70], 1); L.poly([403, 62, 407, 68, 408, 116, 403, 116, 402, 64], 1); }, { hi: 1, lo: 1 });
		P.rect(376, 116, 5, 3, 0x5a4218); P.rect(403, 114, 5, 3, 0x4a3414);
		// collar, front edge with toggles, pockets
		P.poly([386, 58, 391, 66, 396, 58, 394, 58, 391, 62, 388, 58], 0x3a2a10);
		P.line(391, 66, 392, 138, 0x4a3414); P.line(392, 66, 393, 138, 0x9a7a30);
		for (y = 74; y < 132; y += 13) { P.rect(390, y, 4, 1, 0xd0c098); }
		P.rect(382, 104, 7, 1, 0x4a3414); P.rect(396, 104, 7, 1, 0x3a2a10);
		P.line(380, 136, 393, 139, 0x3a2a10);
		// the scarf
		P.rect(385, 59, 3, 44, function (px, py) { return (py >> 2) % 2 ? 0x5a2024 : 0x8a8070; });
		P.rect(385, 103, 3, 2, 0x8a8070); P.px(385, 105, 0x6a6258); P.px(387, 105, 0x6a6258);
	}

	// ---------------------------------------------------------------- the floor: boards in perspective and a woven rug
	function floor(P, S) {
		var bot = P.bot;
		P.z = Z_FLOOR;
		P.rect(0, WALLB, 480, bot - WALLB, function (px, py) {
			var q = py - HOR + 0.5, d = 900 / q, u = (px - 240) / q * 9, row = Math.floor(d / 0.42), off = hash(row, 1, 3) * 40, seam = Math.floor((u + off) / 20), fu = (u + off) - seam * 20, base, rv, ru;
			base = mix(across(px, 0x4a3026, 0x1e1820), 0x120c10, clamp((d - 6.5) / 4, 0, 0.5));
			if (Math.floor(900 / (q + 1) / 0.42) !== row) { return mix(base, 0x0c080a, 0.6); }
			if (fu < 0.14 * 9 / q * 10) { return mix(base, 0x0c080a, 0.45); }
			base = mix(base, 0x000000, hash(row, seam, 5) * 0.16);
			if (hash(row, seam, 6) > 0.8 && Math.floor(900 / (q - 1) / 0.42) !== row) { base = mix(base, 0xffd0a0, 0.08); }
			rv = (8.7 - d) / 4.6; ru = Math.abs(u) / 10.5;
			if (rv > 0 && rv < 1 && ru < 1) { return rug(ru, rv, px, py, u); }
			return base;
		});
		function rug(ru, rv, px, py, u) {
			var b = Math.min(1 - ru, Math.min(rv, 1 - rv) * 2.2), c, fu, fv;
			if (b < 0.02) { c = 0x8a7c68; }
			else if (b < 0.085) { c = 0x5a2424; }
			else if (b < 0.1) { c = 0x8a7c68; }
			else {
				c = 0x1e2638;
				fu = Math.abs(u) / 5.5; fv = Math.abs(rv - 0.5) * 3;
				if (fu + fv < 1) { c = fu + fv < 0.5 ? (fu + fv < 0.22 ? 0x8a6e40 : 0x5a2424) : 0x4a2228; if (Math.abs(fu + fv - 0.5) < 0.05) { c = 0x8a7c68; } }
			}
			c = mix(across(px, c, mix(c, 0x141622, 0.55)), 0x000000, 0.15);
			return hash(px, py >> 1, 8) < 0.05 ? mix(c, 0x000000, 0.2) : c;
		}
	}

	// ---------------------------------------------------------------- the couch, and the blanket over the two of them
	var RUST = [0x3e1a1c, 0x6a2e26, 0x94482f];
	function couch(P, S) {
		var k;
		P.z = Z_COUCH;
		// the back: a frame and two big cushions
		solid(P, RUST, function (L) { L.poly([142, 156, 148, 148, 334, 148, 342, 156, 344, 184, 140, 184], 1); }, { hi: 1, lo: 2 });
		solid(P, RUST, function (L) { L.blobs([[198, 157, 46, 10], [290, 157, 46, 10]], 1); L.rect(152, 157, 184, 26, 1); }, { hi: 2, lo: 2 });
		P.line(244, 150, 244, 182, 0x2e1214); P.line(245, 150, 245, 182, 0x5a2620);
		// rolled arms
		solid(P, RUST, function (L) { L.blobs([[144, 166, 13, 7]], 1); L.rect(131, 166, 26, 38, 1); }, { hi: 2, lo: 2 });
		solid(P, RUST, function (L) { L.blobs([[338, 166, 13, 7]], 1); L.rect(325, 166, 26, 38, 1); }, { hi: 1, lo: 3 });
		P.rect(132, 173, 24, 1, 0x4a1e1c); P.rect(326, 173, 24, 1, 0x3a1618);
		P.curve([134, 166, 140, 162, 148, 162, 152, 167], 0x3a1618, 1);
		// seat front and base
		solid(P, RUST, function (L) { L.rect(156, 184, 170, 13, 1); }, { hi: 1, lo: 2 });
		P.rect(131, 197, 220, 8, 0x2a1214); P.rect(131, 197, 220, 1, 0x4e2220);
		P.rect(137, 205, 4, 4, 0x1e1210); P.rect(341, 205, 4, 4, 0x140c0c); P.rect(137, 205, 1, 4, 0x5a3e28);
		// a cushion in the left corner
		solid(P, [0x14302e, 0x22504a, 0x3e7a6a], function (L) { L.poly([157, 158, 178, 153, 186, 177, 159, 182], 1); }, { hi: 1, lo: 2 });
		for (k = 0; k < 4; k++) { P.rect(164 + k * 4, 160 + k * 4, 2, 2, 0xa88a50); }
		// the couch under the part of the blanket that lifts, kept as it is before the blanket goes on: it is drawn back
		// under each raised pose, so the resting blanket (its hem and fringe) does not show through the gaps
		var U = P.layer(262, 176, 64, 31);
		U.rect(262, 176, 64, 31, function (px, py) { return P.get(px, py); });
		S.under = P.sprite(U.trim());
		// the blanket as it lies most of the time, his feet out on the table
		P.z = Z_BLANKET;
		blanket(P, 0, false);
		P.z = Z_FLOOR;
		P.shade([129, 207, 353, 207, 360, 214, 122, 214], 0x08060a, 0.6);
	}
	// the blanket: knees drawn up on her side, his lap on the right. state 0: his shins come out from under the front;
	// 1, 2: the front edge lifted by her hand; 3: his knees up under it.
	var BLK = [0x2a3e44, 0x46666a, 0x6e9290], BLK_SH = 0x30484e, BLK_HI = 0x86a8a2, BLK_DEEP = 0x18242c, BAND = [0xc8b890, 0x9a4a2e];
	// The blanket's outline. tent: the front edge over his legs lifted by that many pixels (her hand holds it up by her
	// side); knees: his knees drawn up under it, two points with a fold between.
	var BL_LEFT = [156, 196, 157, 184, 162, 171, 172, 160, 184, 153, 192, 151, 199, 152, 208, 157, 216, 163, 226, 166, 236, 163, 246, 165, 258, 167, 272, 166];
	var BL_BACK = [258, 203, 246, 200, 232, 203, 218, 201, 204, 203, 190, 200, 176, 202, 164, 200];
	// the front edge over his legs, from the blanket's end back to her hand (raised by t)
	function hem(t) { return [318, 199 - t * 0.9, 306, 202 - t, 296, 200 - t, 284, 203 - t * 0.9, 272, 201 - t * 0.6]; }
	function blanketShape(L, tent, grip, knees) {
		var t = tent || 0, top;
		if (knees) { top = [286, 167, 295, 164, 301, 161, 305, 159, 308, 161, 310, 163, 313, 160, 317, 159, 321, 163, 324, 175, 323, 189]; }
		else { top = [286, 167 - t * 0.5, 298, 170 - t * 0.8, 308, 176 - t, 314, 186 - t]; }
		L.poly(BL_LEFT.concat(top, hem(t), BL_BACK), 1);
	}
	function blanket(Q, lift, knees, grip) {
		var L = A.solid(null, BLK, function (L2) { blanketShape(L2, lift, grip, knees); }, { w: 190, h: 66, x: 146, y: 148, hi: 1, lo: 2, keep: true }), k, y;
		L.lock = true;
		// the light from the lamp falls on her knees; the far side of them and the overhang are in shade
		L.glow(182, 160, 30, 16, 0xa88050, 0.55, 1.4);
		L.shade([197, 152, 210, 158, 218, 164, 228, 168, 232, 202, 206, 202, 202, 176], BLK_SH, 0.55);
		L.shade([146, 189, 330, 189, 330, 214, 146, 214], BLK_DEEP, 0.3);
		// soft folds hanging over the front of the seat: a shaded crease up from each high point of the hem
		for (k = 0; k < 5; k++) {
			y = 190 + k * 28;
			if ((lift || knees) && y > 280) { continue; }
			L.curve([y, 201, y + 1, 194, y - 1, 186], BLK_DEEP, 1);
			L.curve([y - 7, 202, y - 6, 196], BLK_HI, 1);
		}
		// folds falling from her knees and across his lap, each with a lit lip on the lamp side
		L.curve([190, 155, 182, 172, 177, 190], BLK_SH, 1); L.curve([189, 155, 181, 172], BLK_HI, 1);
		L.curve([197, 156, 203, 174, 205, 190], BLK_DEEP, 1);
		L.curve([228, 168, 236, 182, 238, 196], BLK_DEEP, 1);
		L.curve([252, 167, 258, 182, 256, 196], BLK_SH, 1); L.curve([251, 167, 257, 181], 0x5a7a7a, 1);
		if (knees) {
			// the lit tops of his two knees, the deep fold between them, the cloth falling from the far knee
			L.curve([301, 162, 305, 160, 308, 162], BLK_HI, 1); L.curve([313, 161, 317, 160, 320, 163], BLK_HI, 1);
			L.curve([309, 163, 309, 171], BLK_DEEP, 1); L.curve([309, 171, 310, 184, 312, 198], BLK_SH, 1);
		} else if (grip && lift > 3) {
			// the cloth drawn up from her hand toward his feet
			L.curve([274, 198 - lift * 0.6, 279, 192 - lift * 0.6, 285, 188 - lift * 0.6], BLK_SH, 1); L.curve([276, 197 - lift * 0.6, 281, 192 - lift * 0.6], BLK_HI, 1);
		} else { L.curve([278, 166, 288, 180, 292, 199], BLK_SH, 1); }
		L.lock = false;
		L.edge(0, -1, BLK_HI, 0.7);
		// fringe along the hem
		for (k = 160; k < 315; k += 2) {
			y = 200 + ((k >> 1) % 2) + (k > 302 ? 1 : 0) - (lift && k > 262 ? Math.round(lift * Math.min(1, (k - 262) / 18)) : 0);
			L.px(k, y + 1, 0x8a8070); if ((k >> 1) % 3) { L.px(k, y + 2, 0x5a5450); }
		}
		if (Q) { Q.put(L); }
		return L;
	}

	// ---------------------------------------------------------------- the low table and what is on it
	// ---------------------------------------------------------------- the floor in front, seen only in tall frames
	function clutter(P, S) {
		var k, x, y, leaf = [0x14281c, 0x23462a, 0x3a7038, 0x70a050];
		if (P.top < -40) {
			// a planter hung from the ceiling in a knotted cord sling, a vine spilling over
			P.z = Z_WALL;
			for (k = -1; k <= 1; k++) { P.line(176, P.top, 176 + k * 9, -30, 0x8a7458); }
			P.px(176, -60, 0xb89a70); P.px(171, -44, 0xb89a70); P.px(181, -44, 0xb89a70);
			solid(P, [0x5a2e1e, 0x9a5434, 0xc8784a], function (L) { L.poly([165, -30, 187, -30, 184, -16, 168, -16], 1); }, { hi: 1, lo: 2 });
			P.rect(165, -31, 22, 2, 0xd08a58);
			A.bush(P, 176, -31, 26, 10, leaf, 13, { light: 1 });
			for (k = 0; k < 3; k++) {
				x = 166 + k * 9;
				P.curve([x, -24, x - 3 + k * 2, -8 + k * 4, x + 1, 4 + k * 6], 0x23402a, 1);
				for (y = -20; y < 2 + k * 6; y += 5) { P.rect(x - 2 + k + Math.round(Math.sin(y / 5 + k) * 2), y, 3, 2, leaf[1 + ((y + 40) / 5 | 0) % 3]); }
			}
		}
		if (P.bot < 280) { return; }
		P.z = Z_TABLE + 1;
		// her slippers, kicked off: dusty pink, fleece round the opening
		function slipper(x, y, r) {
			P.shade([x - 9, y + 3, x + 10, y + 3, x + 9, y + 6, x - 8, y + 6], 0x08060a, 0.55);
			solid(P, [0x6a3a44, 0xa8687a, 0xd898a4], function (L) { L.blobs([[x, y, 10, 4.6]], 1); }, { hi: 2, lo: 1 });
			P.ellipse(x - 3 * r, y - 0.5, 4.5, 2.2, 0x2a1820); P.ellipse(x - 3 * r, y - 1.5, 4.5, 1.2, 0x4a2a34);
			P.curve([x - 8 * r, y - 1, x - 3 * r, y - 4, x + 2 * r, y - 1], 0xf0e0d0, 1);
		}
		slipper(178, 298, 1); slipper(200, 306, -1);
		// last night's pizza box, lid up, one crust left
		P.shade([290, 322, 362, 322, 368, 328, 286, 328], 0x08060a, 0.55);
		P.poly([304, 282, 350, 282, 352, 304, 300, 304], 0x5a4028); P.line(304, 282, 350, 282, 0x8a6a44);
		P.ellipse(326, 293, 14, 6, 0x6a4a2c); P.ellipse(326, 293, 11, 4.4, 0x5a4028);
		P.poly([300, 304, 352, 304, 360, 322, 292, 322], 0xb08a58);
		P.poly([303, 306, 349, 306, 355, 319, 297, 319], 0xc8a46a);
		P.ellipse(326, 312, 22, 6, 0xa87a48); P.ellipse(326, 312, 19, 4.6, 0xb88c56);
		for (k = 0; k < 7; k++) { P.px(312 + hash(k, 1, 7) * 28, 309 + hash(k, 2, 7) * 6, 0x8a4a24); }
		solid(P, [0x8a4a1c, 0xc8803a, 0xe8b060], function (L) { L.poly([318, 312, 336, 309, 338, 312, 320, 315], 1); }, { hi: 1, lo: 1 });
		P.rect(292, 322, 68, 2, 0x6a4a2c);
		// the games pad on the rug, its lead running off to the set
		P.curve([252, 332, 300, 340, 370, 328, 420, 300, 432, 252], 0x0e0e12, 1);
		solid(P, [0x14141a, 0x2a2a34, 0x4a4a58], function (L) { L.blobs([[242, 334, 6, 3.5], [254, 334, 6, 3.5]], 1); L.rect(242, 331, 12, 5, 1); }, { hi: 1, lo: 1 });
		P.px(244, 333, 0x8a8a9a); P.px(252, 332, 0xd8434a); P.px(254, 334, 0x4a90d8); P.px(250, 334, 0xf2c14e);
		// a cushion that slid off the couch
		solid(P, [0x14302e, 0x22504a, 0x3e7a6a], function (L) { L.poly([82, 340, 112, 334, 120, 350, 88, 358], 1); }, { hi: 1, lo: 2 });
		for (k = 0; k < 5; k++) { P.rect(90 + k * 5, 342 + k * 2 - k, 2, 2, 0xa88a50); }
		P.shade([86, 358, 122, 351, 124, 356, 90, 362], 0x08060a, 0.5);
	}
	function table(P, S) {
		P.z = Z_TABLE;
		P.shade([164, 230, 344, 230, 358, 258, 152, 258], 0x06040a, 0.55);
		P.rect(168, 220, 174, 5, function (px) { return across(px, 0x7a5238, 0x2e2428); });
		P.rect(168, 220, 174, 1, function (px) { return across(px, 0xb08058, 0x463840); });
		P.rect(166, 225, 178, 5, function (px) { return across(px, 0x4a3022, 0x1c1418); });
		P.rect(166, 225, 178, 1, function (px) { return across(px, 0x6a4430, 0x2a2026); });
		P.rect(172, 230, 5, 24, 0x3a2418); P.rect(172, 230, 1, 24, 0x5a3c28); P.rect(333, 230, 5, 24, 0x18121a);
		P.rect(181, 230, 3, 17, 0x24180f); P.rect(325, 230, 3, 17, 0x120c10);
		// a mug of tea for her (steaming), a coaster and another for him
		mug(P, 202, 210, [0x6a2a1e, 0xa84a32, 0xd8784e]);
		P.rect(262, 219, 14, 2, 0x4a3a30);
		mug(P, 264, 210, [0x1e3448, 0x2e5470, 0x4a7a9a]);
		// the remote, a paperback, a phone lying face down
		P.rect(180, 217, 13, 3, 0x1c1c22); P.rect(180, 217, 13, 1, 0x3a3a46); P.px(182, 218, 0xa03838); P.px(185, 218, 0x6a6a74); P.px(188, 218, 0x6a6a74);
		P.rect(222, 216, 18, 4, 0xc8b898); P.rect(222, 216, 18, 1, 0xe0d0b0); P.rect(222, 219, 18, 1, 0x6a3434); P.rect(238, 216, 2, 4, 0x7a4234);
		P.rect(244, 218, 8, 2, 0x14141a); P.rect(244, 218, 8, 1, 0x2e2e3a);
		S.phone = [244, 218];
	}
	function mug(P, x, y, cols) {
		solid(P, cols, function (L) { L.rect(x, y, 8, 9, 1); }, { hi: 1, lo: 2 });
		P.rect(x + 8, y + 2, 3, 1, cols[1]); P.rect(x + 10, y + 2, 1, 4, cols[0]); P.rect(x + 8, y + 5, 3, 1, cols[0]);
		P.rect(x + 1, y, 6, 1, 0x2a1810); P.px(x, y, cols[2]); P.rect(x + 2, y, 3, 1, 0x4a2a18);
	}

	// ---------------------------------------------------------------- the television and its stand, near us on the right
	function tv(P, S) {
		var x, y;
		P.z = Z_FRONT;
		solid(P, [0x140e10, 0x241a1a, 0x4a3428], function (L) { L.rect(380, 204, 104, 46, 1); }, { hi: 1, lo: 2 });
		P.rect(380, 204, 104, 1, 0x6a4c36);
		P.rect(386, 214, 94, 1, 0x0e080a); P.rect(386, 232, 94, 1, 0x0e080a);
		P.rect(390, 222, 26, 6, 0x0c0c10); P.rect(390, 222, 26, 1, 0x30303a); S.consoleLed = [413, 225];
		P.rect(422, 226, 14, 4, 0x121216); P.rect(422, 226, 14, 1, 0x2e2e36); S.router = [424, 228];
		P.rect(396, 238, 30, 10, 0x1a1214); for (x = 396; x < 426; x += 3) { P.rect(x, 239, 2, 9, 0x2e2222); }
		P.rect(384, 250, 4, 8, 0x0e080a); P.rect(474, 250, 4, 8, 0x080506);
		// the old set, seen past its left shoulder: the screen faces the couch
		solid(P, [0x0e0c10, 0x18151a, 0x2e282e], function (L) { L.poly([392, 138, 418, 132, 486, 140, 486, 200, 418, 206, 392, 202], 1); }, { hi: 1, lo: 1 });
		P.poly([386, 136, 396, 134, 396, 206, 386, 203], 0x221e24);
		P.rect(386, 136, 1, 67, 0x3a3640);
		S.screen = [388, 138, 6, 64];
		P.rect(388, 138, 6, 64, 0x5a70a0);
		for (y = 148; y < 196; y += 4) { P.line(434, y, 468, y + 1, 0x08060a); }
		P.line(418, 132, 418, 206, 0x221e24);
		// the rabbit ears
		P.rect(434, 126, 12, 6, 0x141216); P.rect(434, 126, 12, 1, 0x3a3640);
		P.line(437, 126, 414, 84, 0x7a7a88); P.line(443, 126, 466, 78, 0x4a4a58);
		P.circle(414, 84, 1.5, 0xc0c0d0); P.circle(466, 78, 1.5, 0x6a6a78);
		P.curve([484, 206, 470, 216, 478, 230], 0x08060a, 1);
		// a cheese plant in a pot beside the set
		P.z = Z_TABLE;
		P.rect(360, 186, 22, 18, 0x4a2a20); P.rect(358, 184, 26, 3, 0x6a3a28); P.rect(360, 187, 3, 17, 0x6a3c28);
		var leaf = [0x0a1612, 0x142a22, 0x22443a, 0x3e6a52];
		P.curve([370, 186, 366, 160, 352, 140], 0x142a22, 1); P.curve([372, 186, 376, 154, 390, 136], 0x142a22, 1); P.curve([371, 186, 370, 166, 364, 152], 0x142a22, 1);
		monstera(P, 351, 140, 12, leaf, -1); monstera(P, 390, 134, 13, leaf, 1); monstera(P, 362, 152, 9, leaf, -1); monstera(P, 382, 162, 10, leaf, 1);
	}
	// a split leaf of a cheese plant
	function monstera(P, cx, cy, r, leaf, dir) {
		var L = A.solid(null, [leaf[0], leaf[1], leaf[2]], function (Q) {
			Q.ellipse(cx, cy, r, r * 0.78, 1);
			Q.eraser = true;
			Q.line(cx, cy, cx - dir * r, cy - r * 0.45, 1); Q.line(cx, cy, cx - dir * r * 0.6, cy + r * 0.8, 1); Q.line(cx + dir * 2, cy, cx + dir * r * 0.4, cy - r, 1);
			Q.eraser = false;
		}, { w: 2 * r + 8, h: 2 * r + 8, x: cx - r - 4, y: cy - r - 4, keep: true, light: 1 });
		L.lock = true; L.line(cx, cy, cx + dir * r, cy + r * 0.1, leaf[3]); L.lock = false;
		P.put(L);
	}

	// ---------------------------------------------------------------- the lamp, and its light over everything painted
	function lamp(P, S) {
		var keep = P.clip;
		P.z = Z_WALL;
		P.rect(103, 110, 2, 88, 0x2a1e18); P.rect(103, 110, 1, 88, 0x7a5a40);
		// a pool of light on the floorboards under it, in gentle steps
		P.clip = P.zmask(Z_FLOOR, Z_FLOOR);
		P.each(function (x, y, c) {
			var dx = (x - LX) / 96, dy = (y - WALLB - 1) / 30, r = Math.sqrt(dx * dx + dy * dy), lv = r < 1 ? lampStep(Math.pow(1 - r, 1.3), x, y, 6) : 0;
			return lv ? mix(c, 0xffa860, lv / 6 * 0.68) : -1;
		}, LX - 97, WALLB, 194, 32);
		// and a softer warmth on the furniture near it
		P.clip = P.zmask(Z_FLOOR + 1, 255);
		P.dith = 0.2;
		P.glow(LX + 10, LY + 16, 130, 100, 0xffa050, 0.55, 1.5, true);
		P.clip = keep; P.dith = 0;
		solid(P, [0x1a1210, 0x3a2a20, 0x8a6a48], function (L) { L.ellipse(LX, WALLB + 1, 7, 2, 1); }, { hi: 1, lo: 1 });
		// the shade: glowing fabric, brighter low down
		P.z = Z_COUCH - 1;
		solid(P, [0xc07a38, 0xf4c888, 0xffecc0], function (L) { L.poly([94, 85, 114, 85, 118, 108, 90, 108], 1); }, { hi: 1, lo: 1 });
		P.rect(91, 104, 27, 4, function (px, py) { return mix(0xffe2a8, 0xfff2d0, (py - 104) / 3); });
		P.rect(90, 108, 29, 1, 0xa86a30); P.rect(94, 85, 21, 1, 0xfff0d0); P.rect(97, 84, 15, 1, 0x8a5a30);
		P.rect(103, 81, 2, 3, 0x6a4a30);
		P.rect(97, 109, 15, 1, 0xfff6e0);
	}

	// ---------------------------------------------------------------- the people, the cat, and other moving things
	var SKA = [0xa05e4c, 0xdc9c7a, 0xf8caa2], SKB = [0x5e3628, 0x8e5c40, 0xb8825c];
	var JUMPER = [0x5e2e40, 0x9a5266, 0xc8828a], HOOD = [0x1a1e30, 0x2e3652, 0x4c5680];
	var HAIRA = [0x341610, 0x5e2a1a, 0x8e4426], HAIRB = [0x120e12, 0x221a20, 0x3a2e34];
	var HB = { head: [279, 111], sh: [275, 131], hip: [274, 170], face: 1 }, LB = { skin: SKB, hair: HAIRB, style: "short", size: 8.6 };
	var HA = { head: [262, 136], sh: [256, 153], hip: [240, 184], face: 1 }, LA = { skin: SKA, hair: HAIRA, style: "bun", size: 8 };
	function sprites(P, S) {
		var L;
		// him: hoodie, its strings
		L = P.layer(242, 108, 66, 66);
		A.solid(L, HOOD, function (Q) { Q.poly([253, 146, 257, 133, 266, 126, 286, 126, 293, 131, 298, 146, 300, 168, 251, 168], 1); }, { hi: 1, lo: 2 });
		// the hood bunched behind his neck
		A.solid(L, [0x10141f, 0x1e2438, 0x343c5a], function (Q) { Q.poly([262, 127, 265, 119, 272, 116, 276, 122, 282, 126, 276, 130, 266, 130], 1); }, { hi: 1, lo: 1 });
		L.px(274, 131, 0xc8c0b0); L.px(281, 131, 0xc8c0b0); L.line(274, 132, 273, 146, 0xa8a090); L.line(281, 132, 282, 144, 0xa8a090);
		S.him = P.sprite(L.trim());
		// her: the jumper's shoulders above the blanket
		L = P.layer(224, 140, 54, 32);
		A.solid(L, JUMPER, function (Q) { Q.poly([230, 166, 234, 154, 246, 148, 262, 147, 270, 152, 272, 166], 1); }, { hi: 1, lo: 2 });
		L.line(256, 149, 263, 156, 0x7a3a50);
		S.her = P.sprite(L.trim());
		// a roll neck up to her jaw (over her neck, so its own sprite)
		L = P.layer(242, 134, 26, 22);
		A.solid(L, JUMPER, function (Q) { Q.poly([249, 141, 256, 140, 261, 144, 261, 150, 249, 151, 247, 146], 1); }, { hi: 1, lo: 1 });
		L.line(250, 144, 259, 143, 0x7a3a50); L.line(250, 147, 260, 146, 0x7a3a50);
		S.collar = P.sprite(L.trim());
		S.headB = headB(P, 0); S.headB2 = headB(P, 1);
		S.headA = headA(P, 0); S.headA2 = headA(P, 1);
		// his arm round her shoulders
		L = P.layer(224, 126, 40, 36);
		A.limb(L, [255, 136, 245, 145, 238, 152], 7, 6, HOOD);
		A.solid(L, SKB, function (Q) { Q.ellipse(236, 153, 4, 3, 1); }, { hi: 1, lo: 1 });
		L.px(233, 154, SKB[0]); L.px(234, 155, SKB[0]);
		S.hug = P.sprite(L.trim());
		// His wrist clears the rim of the bowl before turning in toward his lips.
		var reach = [[304, 150, 291, 160], [306, 146, 296, 136], [303, 136, 289, 120], [303, 135, 287, 116]];
		var steps = [8, 6, 2], section, step, u, a, b, sp;
		S.arm = [];
		for (section = 0; section < steps.length; section++) {
			a = reach[section]; b = reach[section + 1];
			for (step = section ? 1 : 0; step <= steps[section]; step++) {
				u = step / steps[section];
				sp = arm(P, [297, 134, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u,
					a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u]);
				sp.reusePalette = section === 2 || (step > 0 && step < steps[section]);
				S.arm.push(sp);
			}
		}
		// the bowl on his lap
		L = P.layer(268, 144, 40, 28);
		A.solid(L, [0x6a2a20, 0xa8483a, 0xd87a5a], function (Q) { Q.poly([276, 160, 302, 160, 298, 167, 280, 167], 1); }, { hi: 1, lo: 1 });
		L.rect(277, 160, 24, 1, 0xf0a080);
		A.solid(L, [0xb08a50, 0xe8cc8a, 0xfff0c8], function (Q) { Q.blobs([[283, 158, 4, 3], [289, 156, 5, 4], [295, 158, 4, 3]], 1); }, { hi: 1, lo: 1 });
		L.lock = true; L.speckle(276, 150, 26, 12, 0xfff8e0, 0.16, 5); L.speckle(276, 150, 26, 12, 0xa87840, 0.1, 6); L.lock = false;
		S.bowl = P.sprite(L.trim());
	}
	function arm(P, pts) {
		var L = P.layer(276, 108, 40, 62), sp;
		A.limb(L, pts, 6.5, 5.2, HOOD);
		A.solid(L, SKB, function (Q) { Q.ellipse(pts[4], pts[5], 3.2, 2.8, 1); }, { hi: 1, lo: 1 });
		sp = P.sprite(L.trim()); sp.tipX = Math.round(pts[4]) - 2; sp.tipY = Math.round(pts[5]) - 2;
		return sp;
	}
	// the cat asleep on the arm of the couch, curled with its tail round its nose. breath: 1 = the back a pixel higher,
	// ear: 1 = the near ear turned back
	var CAT = [0x3a3238, 0x6a6068, 0x9a8e90], CAT_LIT = 0xe0b890, CAT_STRIPE = 0x463e46;
	function cat(P, S) {
		var k;
		S.cat = [];
		for (k = 0; k < 4; k++) {
			(function (breath, ear) {
				var L = new PX.Surface(40, 22, 124, 142), b = breath, j;
				// body: a domed loaf, the haunch at the back
				A.solid(L, CAT, function (Q) { Q.blobs([[139, 155 - b * 0.5, 11, 6.2 + b * 0.5], [132.5, 156, 5.6, 4.8]], 1); Q.rect(128, 156, 24, 5, 1); }, { w: 40, h: 22, x: 124, y: 142, hi: 1, lo: 1 });
				for (j = 0; j < 4; j++) { L.lock = true; L.curve([131 + j * 4.4, 149 - b + (j === 0 ? 3 : j === 3 ? 1 : 0), 133 + j * 4.4, 153, 132 + j * 4.4, 158], CAT_STRIPE, 1); L.lock = false; }
				// the head, tucked low at the front, with its ears up
				A.solid(L, CAT, function (Q) {
					Q.circle(152.5, 155, 4.6, 1);
					Q.poly([148.2, 153, 149.2, 147, 152.6, 151], 1);
					if (ear) { Q.poly([153, 151.2, 158.6, 149.6, 157, 153.4], 1); } else { Q.poly([152.8, 151, 156.2, 147, 157.4, 152.6], 1); }
				}, { w: 40, h: 22, x: 124, y: 142, hi: 1, lo: 1 });
				L.lock = true;
				L.px(150, 150, 0xb87a7a); L.px(150, 151, 0x8a5a5a); if (!ear) { L.px(155, 150, 0xb87a7a); }
				L.line(150, 152, 152, 152, CAT_STRIPE); L.px(151, 153, CAT_STRIPE);
				L.lock = false;
				// muzzle and chest pale, closed eye, pink nose
				L.rect(155, 156, 3, 3, 0xd8ccc4); L.px(157, 155, 0xc0b4ae); L.px(157, 156, 0xb87a78);
				L.line(153, 155, 154, 156, 0x241c22);
				// the tail wrapped round the front, its tip by the nose
				L.curve([128, 158, 134, 161, 146, 161, 154, 160], CAT[0], 2);
				L.curve([129, 158, 135, 160, 145, 160], CAT[1], 1);
				L.rect(153, 159, 2, 2, CAT[0]);
				L.rect(155, 159, 3, 2, 0xd8ccc4); L.px(157, 160, 0xa89890);
				// the lamp's light along the top of the back and head
				L.edge(0, -1, CAT_LIT, 0.8); L.edge(-1, 0, CAT_LIT, 0.45);
				S.cat.push(P.sprite(L.trim()));
			})(k & 1, k >> 1);
		}
	}
	// his legs: shins out from under the blanket to the table and his socks on it, or drawn up half way
	var SWEAT = [0x262632, 0x444454, 0x66667c], SOCK = [0x8a2428, 0xd8434a, 0xf07068], SOCK_BAND = 0xf2c14e;
	function legs(P, S) {
		var L, k;
		// his shins go in under the blanket (drawn behind it), his socks rest on the table, toes curled or not
		L = P.layer(288, 176, 56, 52); shins(L); S.shins = P.sprite(L.trim());
		S.feet = [];
		for (k = 0; k < 2; k++) { L = P.layer(306, 198, 44, 32); feet(L, k); S.feet.push(P.sprite(L.trim())); }
	}
	function beat(P, S) {
		// the moment with the blanket, frame by frame. She takes hold of it by her lap and lifts it; it rises in a soft
		// tent while he draws his feet in under it; it settles over his knees. Each frame is the blanket, his feet and the
		// dark under its raised edge put together. beatFrame(tent, feet, knees, grip): feet 1 on the table, 2 on the way
		// in, 3 under the edge, 4 tucked up with the toes showing
		S.beat = [beatFrame(P, 2, 1, false, 1), beatFrame(P, 6, 2, false, 1), beatFrame(P, 10, 3, false, 1), beatFrame(P, 3, 4, true, 1), beatFrame(P, 0, 4, true, 0)];
		// her hand at the front edge by her side: taking hold, then holding it up
		S.reach = [reach(P, 2), reach(P, 8)];
	}
	function shins(L) {
		A.limb(L, [306, 186, 320, 202, 333, 216], 7.5, 6, [mix(SWEAT[0], 0x0c0a12, 0.3), SWEAT[0], SWEAT[1]], { light: 1 });
		A.limb(L, [298, 188, 312, 204, 324, 219], 7.5, 6, SWEAT, { light: 1 });
	}
	function feet(L, curl) { foot(L, 334, 220, curl, 1); foot(L, 325, 223, curl, 0); }
	var DIM_SOCK = [0x3a1a20, 0x6a2a30, 0x9a4044];
	function beatFrame(P, tent, legs, knees, grip) {
		var L = P.layer(140, 144, 212, 92), h = hem(tent);
		if (tent) {
			// the dark under the raised edge, and the lining just inside it
			L.poly([318, 199, 306, 202, 296, 200, 284, 203, 268, 203].concat(h.slice(8, 10), h.slice(6, 8), h.slice(4, 6), h.slice(2, 4), h.slice(0, 2)), 0x0c0e12);
			L.line(h[8], h[9] + 1, h[4], h[5] + 1, BLK_DEEP); L.line(h[4], h[5] + 1, h[0] - 2, h[1] + 1, BLK_DEEP);
		}
		if (legs === 1) { shins(L); feet(L, 0); }
		if (legs === 2) {
			// lifted off the table, sliding back toward the seat
			A.limb(L, [306, 188, 313, 197, 318, 205], 7.5, 6, [mix(SWEAT[0], 0x0c0a12, 0.3), SWEAT[0], SWEAT[1]], { light: 1 });
			A.limb(L, [298, 190, 305, 199, 310, 207], 7.5, 6, SWEAT, { light: 1 });
			foot(L, 320, 210, 1, 1); foot(L, 312, 212, 1, 0);
		}
		if (legs === 3) {
			// in the dark under the edge, only the socks catch a little light
			A.solid(L, DIM_SOCK, function (Q) { Q.ellipse(311, 198, 4.5, 2.6, 1); Q.ellipse(303, 200, 4.5, 2.6, 1); }, { hi: 1, lo: 1, light: 1 });
		}
		if (legs === 4) {
			// tucked up under the blanket, two toes peeping out at its end
			A.solid(L, SOCK, function (Q) { Q.ellipse(321, 198 - tent * 0.6, 4, 2.4, 1); Q.ellipse(318, 201 - tent * 0.6, 3.6, 2.2, 1); }, { hi: 1, lo: 1, light: 1 });
			L.lock = true; L.rect(323, 196 - tent * 0.6, 3, 4, SOCK_BAND); L.lock = false;
		}
		L.put(blanket(null, tent, knees, grip));
		return P.sprite(L.trim());
	}
	// her near hand come out from under the blanket by her side, fingers over its front edge, holding it up by t
	function reach(P, t) {
		var L = P.layer(258, 186, 22, 24), fx = 271, fy = Math.round(202 - t * 0.6);
		// the cuff of her sleeve in the dark under the edge, then the hand
		A.limb(L, [263, fy + 6, 267, fy + 4, fx - 2, fy + 2], 5.6, 4.6, [0x2a1420, 0x4a2434, 0x6a3a4a], { light: 1 });
		A.solid(L, SKA, function (Q) { Q.ellipse(fx, fy, 3.2, 2.6, 1); }, { hi: 1, lo: 1, light: 1 });
		// knuckles curled over the cloth, the thumb in front
		L.px(fx - 2, fy - 2, SKA[0]); L.px(fx, fy - 2, SKA[0]); L.px(fx + 2, fy - 1, SKA[0]); L.px(fx + 2, fy + 1, SKA[2]);
		return P.sprite(L.trim());
	}
	// a socked foot with its heel at (x, y), toes up and to the right; curl: toes bent over
	function foot(L, x, y, curl, far) {
		var cols = far ? [mix(SOCK[0], 0x140c14, 0.35), mix(SOCK[0], SOCK[1], 0.4), SOCK[1]] : SOCK;
		A.solid(L, cols, function (Q) {
			Q.poly([x - 3, y - 2, x - 1, y + 1, x + 3, y + 1, x + 6, y - 4, x + 7, y - 10 + curl, x + 5, y - 13 + curl, x + 2, y - 13 + curl, x, y - 11, x - 1, y - 7, x - 4, y - 6], 1);
		}, { hi: 1, lo: 1, light: 1 });
		L.lock = true;
		// mustard toe and heel, a stripe across the foot, the cuff at the ankle
		L.rect(x - 1, y - 14 + curl, 9, 3, SOCK_BAND);
		L.rect(x - 2, y - 7, 10, 1, SOCK_BAND);
		L.rect(x - 3, y - 1, 4, 3, SOCK_BAND);
		L.line(x - 4, y - 5, x - 2, y - 7, mix(SOCK_BAND, 0x402010, 0.3));
		L.lock = false;
	}
	// ---- the two heads, drawn a pixel at a time. Each has a second grid the same size that says how the screen lights
	// it: 1 = the planes turned toward the set, 2 = the edges that catch it most (brow, nose, lips, chin).
	// him: k K c e hair (e = the lamp on the back of it), d f h i skin, g m the glasses, j the glint on a lens
	var HIMC = { k: 0x100e13, K: 0x181419, c: 0x251a1b, e: 0x3b313b, d: 0x4a2c23, f: 0x5e3628, h: 0x8e5c40, i: 0xbc8254, g: 0x544244, j: 0xdfeaff };
	var HEAD_B = [
		".......eeeee.........",
		"...eeeeeccccce.......",
		"...eccccccccccc......",
		"..eecckkkkkkkkkc.....",
		".eecccccccckkkckk....",
		"eecccccccckkhhhf.....",
		"eccccccccckhhhhhf....",
		"ecckkkkkkkkkhhhhhf...",
		"ecccccccckhhcckkkkkk.",
		"ecccccciiccchhhKfjk..",
		"eccccccihfhhhhhdfjk..",
		"ecccccKihfhhhhgggggf.",
		"ecKKKKcihfhhhhhhhhhhf",
		"eccccKKiffhhhhhhhhhhf",
		".KKKKKhhhhhhhhhhhhhff",
		"..ihhhhhhhhhhhhhhdf..",
		"...hhhhfhhhhhhhhhhf..",
		"....ffhffhhhhhhhddd..",
		"......hfffhhhhhhhhf..",
		".....hhfffhhhhhhhf...",
		".....hffffffhhhhhf...",
		".....hfffffffffff....",
		".....hffffffdd.......",
		".....hffffffd........",
		".....hffffffd........",
		".....hddddddd........"
	];
	var LIT_B = [
		".....................",
		".....................",
		".....................",
		".....................",
		".....................",
		".............112.....",
		"............11122....",
		"............111122...",
		".....................",
		"................1....",
		"................1....",
		"...................2.",
		".............11111122",
		".............11111122",
		".............1111112.",
		"..............111.2..",
		"..............11112..",
		"...............1.....",
		"...............1112..",
		"..............1112...",
		"...............112...",
		".....................",
		".....................",
		".....................",
		".....................",
		"....................."
	];
	// her: K the eye, k c e hair (e = the lamp on it), f g h skin, r the cheek, p the lips, t the tie round her bun
	var HERC = { K: 0x181419, k: 0x2b1314, c: 0x5e3628, e: 0x8a4734, f: 0xa05e4c, g: 0xdc9c7a, h: 0xf1ca8d, r: 0xc88a78, p: 0x8a4a40, t: 0xf2c14e };
	var HEAD_A = [
		"..eee................",
		".ecccce..............",
		"ecckkcc..eeeeee......",
		"eckccccteecccccce....",
		"eccccckteccckkkkkk...",
		".eccckkcccckkgggg....",
		"..ekkccccccckggggg...",
		"..eccccccccckggggg...",
		"..cccccccckkkggccc...",
		"..ccckkkkcckgggkKg...",
		"..eccccccchhgggffgg..",
		"..ecccccchhfkggggggg.",
		"..ecccccchgfkggrrgggg",
		"..ecccccchgfcgggggfg.",
		"...cccckkcffcggggggg.",
		"...eckkcckkfcgggggpp.",
		"...ecccckkgfgggggggg.",
		"....cckkggffgggggfgg.",
		".....kk.ffffffggggg..",
		".........ggfffffff...",
		".........gfffffff....",
		".........gffffffe....",
		".........gfffffff....",
		"..........fffffffe...",
		"..........gfffeeee...",
		"..........geeee......"
	];
	var LIT_A = [
		".....................",
		".....................",
		".....................",
		".....................",
		".....................",
		"..............112....",
		"..............1122...",
		"..............1122...",
		".....................",
		".................2...",
		"...............1112..",
		"...............11122.",
		"..............1111222",
		"..............111112.",
		"..............111122.",
		"...............11111.",
		"...............11122.",
		"...............11122.",
		"...............1112..",
		".....................",
		".....................",
		".....................",
		".....................",
		".....................",
		".....................",
		"....................."
	];
	// a grid as a layer with its top left at (x, y)
	function grid(rows, map, x, y) { var G = PX.grid(rows, map); G.ox = x; G.oy = y; return G; }
	// the pixels of a grid where its light map holds a digit from lo up
	function zone(G, lit, lo) {
		var F = G.layer(), x, y, v;
		for (y = 0; y < lit.length; y++) {
			for (x = 0; x < lit[y].length; x++) { v = lit[y].charCodeAt(x) - 48; if (v >= lo && v <= 9 && G.get(G.ox + x, G.oy + y) >= 0) { F.px(G.ox + x, G.oy + y, G.get(G.ox + x, G.oy + y)); } }
		}
		return F;
	}
	// a head as three sprites: all of it, the part the screen lights, the part it lights most. edits: [x, y, letter] pixels
	// changed first (a closed eye)
	function head(P, rows, map, lit, x, y, edits) {
		var G = grid(rows, map, x, y), k;
		for (k = 0; edits && k < edits.length; k++) { G.px(x + edits[k][0], y + edits[k][1], map[edits[k][2]]); }
		return { s: P.sprite(G.trim()), g: P.sprite(zone(G, lit, 1).trim()), f: P.sprite(zone(G, lit, 2).trim()) };
	}
	function headB(P, blink) { return head(P, HEAD_B, HIMC, LIT_B, 267, 98, blink ? [[15, 9, "h"], [15, 10, "d"], [14, 10, "d"]] : null); }
	function headA(P, blink) { return head(P, HEAD_A, HERC, LIT_A, 248, 123, blink ? [[16, 8, "g"], [16, 9, "k"], [15, 9, "k"]] : null); }
	function lights(P, S) {
		// the pixels of the screen as the finished picture shows them, so leaves in front of it are left alone
		var list = [], x, y;
		for (y = S.screen[1]; y < S.screen[1] + S.screen[3]; y++) { for (x = S.screen[0]; x < S.screen[0] + S.screen[2]; x++) { if (P.get(x, y) === 0x5a70a0) { list.push(x, y); } } }
		S.scrPx = new Int16Array(list);
		// the screen's light in several colours, one per kind of picture; the same reach for each
		var cols = [[0xa8c8ff, 0.38], [0x5a78ff, 0.36], [0xffa458, 0.34], [0x78f0d0, 0.28]], k, made = null;
		S.tv = [];
		for (k = 0; k < cols.length; k++) {
			S.tv.push(P.light({ col: cols[k][0], k: cols[k][1], levels: 3 }, function (Q) {
				// painted once, then copied for the other colours
				if (made) { Q.c.set(made.c); return; }
				Q.glow(TVX + 14, TVY + 10, 240, 160, 0xffffff, 1, 1.5);
				Q.rect(GX0, GY0, GX1 - GX0, GY1 - GY0, 0);
				Q.rect(396, 126, 94, 84, 0); Q.rect(380, 204, 104, 60, 0);
				Q.rect(88, 82, 34, 28, 0);
				tight(Q, 3, 8);
				made = Q;
			}));
		}
	}
	// Snaps a light's reach to whole steps (n of them, the light made with levels: n), leaving only a narrow dithered
	// edge between one step and the next: a broad, gentle glow otherwise sits half way between two steps over a wide
	// area and dithers all over it. sharp: how much narrower the edge gets.
	function tight(Q, n, sharp) {
		Q.each(function (x, y, c) {
			var v = (c >> 16 & 255) / 255 * n, m = Math.round(v), d = v - m, w = 0.5 / sharp, e = clamp((Math.abs(d) - 0.5 + w) / w * 0.5, 0, 0.5), o = clamp((m + (d < 0 ? -e : e)) / n, 0, 1) * 255;
			return PX.rgb(o, o, o);
		});
	}

	function start(R, S) {
		var rain = FX.rain(R, { n: 90, col: 0x7a7ea6, far: 0x4c4a70, z: Z_GLASS, x0: GX0 - 10, x1: GX1 + 30, y0: GY0 - 10, y1: GY1 + 4, slant: 0.18, speed: 190, len: 6 });
		var pane = FX.pane(R, { x: GX0, y: GY0, w: GX1 - GX0, h: GY1 - GY0, n: 34, col: 0xb8c0e0, trail: 0x5a5c84, zmax: Z_GLASS });
		var steam = FX.puffs(R, { x: 206, y: 208, rate: 1.1, rise: 6, drift: 0.6, spread: 2, life: 3.4, r0: 0.6, r1: 2.6, table: R.tint(0xe8dcd0, 0.28), z: Z_TABLE + 5 });
		// the screen: a new shot every few seconds, each with its own colour and brightness
		var shot = 0, left = 4, scr = [R.col(0xc8dcff), R.col(0x5a78e8), R.col(0xffb870), R.col(0x8af0d8)];
		var shots = [[0, 1], [1, 0.8], [2, 0.85], [0, 0.6], [3, 0.7], [1, 0.45]];
		// the blanket: 0 his feet out on the table, 1 she lifts it and he tucks them under, 2 tucked in, 3 he stretches out again
		var phase = 0, bt = 0, idle = 6 + R.rnd() * 6, hold = 10, wig = R.every(4, 8), wiggle = 0;
		// little things: blinks, popcorn, the cat
		var blinkA = R.every(2.6, 6.5), blinkB = R.every(2.2, 5.5), shutA = 0, shutB = 0, pop = R.every(7, 13), popT = -1;
		var kernel = R.col(0xfff0c8), kernelShade = R.col(0xe8cc8a);
		var breath = 0, earDue = R.every(8, 18), ear = 0, tailDue = R.every(12, 24), tail = 0;
		// now and then: a car passing below, a train across the view, far lightning, a plane, the phone, the sign
		var carDue = R.every(9, 20), car = -1, carDir = 1, trainDue = R.every(28, 50), train = -1, trainDir = 1;
		var boltDue = R.every(45, 95), bolt = -1, planeDue = R.every(30, 60), plane = -1, phoneDue = R.every(50, 90), phone = -1;
		var signDue = R.every(7, 16), sign = -1, catTail = R.col(CAT[0]), bulbTick = -1, bulbState = new Uint8Array(S.bulbs.length), ledTick = -1, ledOn = new Uint8Array(3);
		var warmBulb = R.col(0xffe6a8), dimBulb = R.col(0xb8763a), red = R.col(0xff4a3a), redDim = R.col(0x6a2830), white = R.col(0xf4f0ff);
		var ledG = R.col(0x6aff9a), ledA = R.col(0xffb84a), ledOff = R.col(0x18181e), carTb = R.lighten(0xfff0d8, 0.16), carTb2 = R.lighten(0xfff0d8, 0.08);
		var signOff = R.tint(0x1a1020, 0.8), phoneTb = R.lighten(0x9ab8ff, 0.22), trainBody = R.col(0x15131c), trainWin = R.col(0xf2d8a0), trainWin2 = R.col(0xc8d8e8);
		// options for sprites, made once: the screen's light on the bodies, the hands, the face fronts; legs behind the blanket
		var oBody = { table: null }, oHand = { table: null }, oG = { table: null }, oF = { table: null }, oLegs = { z: Z_LEGS }, oUnder = { z: Z_BLANKET };
		function tb(c, lv) { lv = clamp(lv, 0, 3) | 0; return lv ? S.tv[c].tables[lv] : null; }
		// a head: as painted, then its face in the screen's light, brightest at the very front
		function head(H, c, lv, dx, dy) {
			R.spr(H.s, H.s.x + dx, H.s.y + dy);
			oG.table = tb(c, lv); R.spr(H.g, H.g.x + dx, H.g.y + dy, oG);
			oF.table = tb(c, lv + 1); R.spr(H.f, H.f.x + dx, H.f.y + dy, oF);
		}
		function ease(u) { return PX.ease.io(clamp(u, 0, 1)); }
		// where the screen's pixels sit in the frame
		var scrAt = new Int32Array(S.scrPx.length >> 1), si;
		for (si = 0; si < scrAt.length; si++) { scrAt[si] = (S.scrPx[si * 2 + 1] - R.top) * R.W + S.scrPx[si * 2]; }
		// a light cut down to the columns on show (a tall source shows 270 of 480): R.lit walks its whole box every frame
		var tvIn = [], cropX0 = -1, cropX1 = -1;
		function crop(L) {
			var a = Math.max(L.x, R.x0), b = Math.min(L.x + L.w, R.x1), w = Math.max(0, b - a), m = new Uint8Array(Math.max(1, w * L.h)), y, x;
			for (y = 0; y < L.h; y++) { for (x = 0; x < w; x++) { m[y * w + x] = L.mask[y * L.w + a - L.x + x]; } }
			return { x: a, y: L.y, w: w, h: L.h, mask: m, tables: L.tables, levels: L.levels };
		}
		// a band of headlight thrown up through the window, sliding across the wall above it and the ceiling
		function span(x, y, w, tb) { var a = Math.max(x, R.x0), b = Math.min(x + w, R.x1); if (b > a) { R.map(a, y, b - a, 1, tb, Z_WALL); } }
		function sweep(u) {
			var y, x, w, y0 = R.top, y1 = GY0 - 8, e = ease(u);
			for (y = y0; y < y1; y++) {
				x = 420 - e * 380 * carDir - (carDir > 0 ? 0 : 380) + (y1 - y) * 0.5 * carDir;
				w = 26 + (y1 - y) * 0.25;
				if (x + w <= R.x0 || x >= R.x1) { continue; }
				span(x, y, w, carTb2); span(x + w * 0.3, y, w * 0.4, carTb);
			}
		}
		return function (dt, t) {
			var sh, k, lvB, f, i, x, y, u, fr = -1, rc = -1, lean = 0, feetUp = 0, closedA, closedB;
			left -= dt;
			if (left < 0) { shot = (shot + 1 + ((R.rnd() * 3) | 0)) % shots.length; left = 2.5 + R.rnd() * 6; }
			sh = shots[shot]; k = sh[1] * (0.92 + 0.08 * Math.sin(t * 1.7) * Math.sin(t * 0.63));

			// ---- outside: lightning far off inside the cloud, a train, a plane, the sign, the mast light
			if (bolt < 0 && boltDue(dt)) { bolt = 0; }
			if (bolt >= 0) {
				bolt += dt;
				u = bolt < 0.1 ? 1 : bolt < 0.2 ? 0.35 : bolt < 0.32 ? 0.9 : 0.9 * (1 - (bolt - 0.32) / 0.7);
				if (u > 0) { R.lit(S.storm, u); } else { bolt = -1; }
			}
			if (train < 0 && R.life > 0 && trainDue(dt)) { train = 0; trainDir = R.rnd() < 0.5 ? 1 : -1; }
			if (train >= 0) {
				train += dt;
				x = trainDir > 0 ? GX0 - 90 + train * 58 : GX1 + 10 - train * 58;
				if (x > GX1 + 100 || x < GX0 - 100) { train = -1; }
				else {
					for (i = 0; i < 80; i++) {
						f = Math.round(x) + i; if (f < GX0 + 46 || f >= GX1) { continue; }
						R.rect(f, 116, 1, 7, trainBody, Z_GLASS);
						if (i % 26 > 1 && i % 4 < 2) { R.rect(f, 118, 1, 2, i % 26 > 14 ? trainWin2 : trainWin, Z_GLASS); }
					}
				}
			}
			if (plane < 0 && R.life > 0 && planeDue(dt)) { plane = 0; }
			if (plane >= 0) {
				plane += dt; x = GX1 - plane * 9; y = 36 - plane * 0.25;
				if (x < GX0) { plane = -1; }
				else { R.px(x, y, (t % 1.1) < 0.12 ? white : redDim, Z_SKY); if ((t % 1.1) > 0.5 && (t % 1.1) < 0.6) { R.px(x + 1, y, red, Z_SKY); } }
			}
			R.px(S.beacon[0], S.beacon[1], (t % 1.8) < 0.6 ? red : redDim, Z_WALL);
			if (sign < 0 && signDue(dt)) { sign = 0; }
			if (sign >= 0) {
				sign += dt;
				if (sign > 0.9) { sign = -1; }
				else if (Math.sin(sign * 41) + Math.sin(sign * 17) > 0) { R.map(S.sign[0] - 1, S.sign[1] + 17, 5, 6, signOff, Z_GLASS); }
			}
			rain.draw(dt);
			pane.draw(dt);

			// ---- headlights from the street sliding across the ceiling
			if (car < 0 && R.life > 0 && carDue(dt)) { car = 0; carDir = R.rnd() < 0.6 ? 1 : -1; }
			if (car >= 0) { car += dt / 1.8; if (car > 1) { car = -1; } else { sweep(car); } }

			// ---- the cat: breathing, an ear now and then, the tip of the tail
			breath += dt;
			if (ear <= 0 && earDue(dt)) { ear = 0.5; }
			if (ear > 0) { ear -= dt; }
			f = (Math.sin(breath * 1.75) > 0 ? 1 : 0) + (ear > 0.32 || (ear > 0 && ear < 0.12) ? 2 : 0);
			R.spr(S.cat[f], S.cat[0].x, S.cat[0].y);
			if (tail <= 0 && tailDue(dt)) { tail = 1.2; }
			if (tail > 0) { tail -= dt; if (Math.sin(tail * 9) > 0) { R.px(155, 158, catTail); R.px(156, 158, catTail); } }

			// ---- the blanket and his feet
			bt += dt;
			if (phase === 0 && bt > idle) { phase = 1; bt = 0; }
			else if (phase === 1 && bt > 6.4) { phase = 2; bt = 0; hold = 9 + R.rnd() * 5; }
			else if (phase === 2 && bt > hold) { phase = 3; bt = 0; }
			else if (phase === 3 && bt > 0.9) { phase = 0; bt = 0; idle = 11 + R.rnd() * 6; }
			if (phase === 0) {
				if (wiggle <= 0 && wig(dt)) { wiggle = 0.5; }
				if (wiggle > 0) { wiggle -= dt; feetUp = (wiggle * 8 | 0) & 1; }
			} else if (phase === 1) {
				// cold toes, she lifts the edge, his feet go under, the edge comes down, they settle
				if (bt < 1.6) { feetUp = (bt * 7 | 0) & 1; }
				else if (bt < 2.1) { fr = 0; rc = 0; }
				else if (bt < 3.3) { fr = 1; rc = 1; }
				else if (bt < 4.1) { fr = 2; rc = 1; }
				else if (bt < 4.6) { fr = 3; rc = 0; }
				else { fr = 4; }
				if (bt > 5.2) { lean = 1; }
				if (bt > 5.5 && bt < 5.9) { shutB = 0.1; }
				if (bt > 6.0 && bt < 6.3) { shutA = 0.1; }
			} else if (phase === 2) { fr = 4; lean = 1; }
			else { fr = bt < 0.45 ? 3 : 0; lean = bt < 0.3 ? 1 : 0; }
			if (fr < 0) {
				R.spr(S.shins, S.shins.x, S.shins.y, oLegs);
				R.spr(S.feet[feetUp], S.feet[feetUp].x, S.feet[feetUp].y);
			} else { R.spr(S.under, S.under.x, S.under.y, oUnder); R.spr(S.beat[fr], S.beat[fr].x, S.beat[fr].y); }

			// ---- the screen's light over everything so far, then the two of them in it
			if (R.x0 !== cropX0 || R.x1 !== cropX1) { cropX0 = R.x0; cropX1 = R.x1; for (i = 0; i < S.tv.length; i++) { tvIn[i] = crop(S.tv[i]); } }
			R.lit(tvIn[sh[0]], k);
			f = scr[sh[0]]; for (i = 0; i < scrAt.length; i++) { R.ib[scrAt[i]] = f; }
			lvB = Math.round(2 * k);
			if (shutA <= 0 && blinkA(dt)) { shutA = 0.14; }
			if (shutB <= 0 && blinkB(dt)) { shutB = 0.14; }
			// the pose is chosen before the timers run down, so even a long frame shows a closed eye
			closedA = shutA > 0; closedB = shutB > 0;
			shutA -= dt; shutB -= dt;
			oBody.table = tb(sh[0], lvB - 1); oHand.table = tb(sh[0], lvB);
			R.spr(S.him, S.him.x, S.him.y, oBody);
			R.spr(S.her, S.her.x, S.her.y, oBody);
			head(closedB ? S.headB2 : S.headB, sh[0], lvB, 0, 0);
			head(closedA ? S.headA2 : S.headA, sh[0], lvB, lean, lean);
			R.spr(S.collar, S.collar.x, S.collar.y, oBody);
			R.spr(S.hug, S.hug.x, S.hug.y, oBody);
			R.spr(S.bowl, S.bowl.x, S.bowl.y, oBody);
			// his hand to the bowl and up to his mouth
			if (popT < 0 && pop(dt)) { popT = 0; }
			f = 0;
			if (popT >= 0) {
				popT += dt;
				f = Math.round((S.arm.length - 1) * ease(Math.min(popT / 0.5, (1.3 - popT) / 0.5)));
				if (popT > 1.3) { popT = -1; }
			}
			R.spr(S.arm[f], S.arm[f].x, S.arm[f].y, oHand);
			if (popT > 0 && popT < 0.56) {
				R.px(S.arm[f].tipX, S.arm[f].tipY, oHand.table ? oHand.table[kernel] : kernel);
				R.px(S.arm[f].tipX + 1, S.arm[f].tipY, oHand.table ? oHand.table[kernelShade] : kernelShade);
			}
			if (rc >= 0) { R.spr(S.reach[rc], S.reach[rc].x, S.reach[rc].y, oHand); }
			steam.draw(dt);

			// ---- lights in the room: the string along the rod, the set-top box, the phone buzzing face down
			// each bulb drifts brighter and dimmer on two slow waves; worked out five times a second, drawn every frame
			if ((t * 5 | 0) !== bulbTick) {
				bulbTick = t * 5 | 0;
				for (i = 0; i < S.bulbs.length; i++) { u = Math.sin(t * 0.9 + i * 2.39) + Math.sin(t * 0.37 + i * 0.7); bulbState[i] = u > 1.5 ? 1 : u < -1.6 ? 2 : 0; }
			}
			for (i = 0; i < S.bulbs.length; i++) { if (bulbState[i]) { R.px(S.bulbs[i][0], S.bulbs[i][1], bulbState[i] === 1 ? warmBulb : dimBulb); } }
			R.px(S.consoleLed[0], S.consoleLed[1], ledG);
			if ((t * 7 | 0) !== ledTick) { ledTick = t * 7 | 0; for (i = 0; i < 3; i++) { u = Math.sin(Math.floor(t * 7 + i * 3.1) * 12.9898 + i) * 43758.5; ledOn[i] = u - Math.floor(u) < 0.6 ? 1 : 0; } }
			for (i = 0; i < 3; i++) { R.px(S.router[0] + i * 3, S.router[1], ledOn[i] ? (i ? ledG : ledA) : ledOff); }
			if (phone < 0 && phoneDue(dt)) { phone = 0; }
			if (phone >= 0) {
				phone += dt;
				if (phone > 2.4) { phone = -1; }
				else if (phone % 0.8 < 0.5) { R.disc(S.phone[0] + 5, S.phone[1] + 1, 11, 3, phoneTb, 1, Z_TABLE + 2); }
			}
		};
	}

	PX.scene({
		id: "episode", name: "One More Episode", bg: 0x16141c, focus: [0.54, 0.5], tall: 0.5,
		palette: { keys: [0xfff0c8, 0xff8ac0, 0xd8434a, 0xf2c14e, 0xdfeaff, 0x7a90c0, 0x5e3628, 0x8e5c40, 0x4a2c23, 0xa05e4c, 0xdc9c7a, 0x463a42, 0x544244, 0x664c46, 0x7a5848, 0x90644a, 0xa6724e, 0xbc8254, 0xd09258], size: 72 },
		paint: [outside, wall, furnish, floor, couch, table, clutter, tv, lamp, sprites, cat, legs, beat, lights],
		start: start
	});
})();
