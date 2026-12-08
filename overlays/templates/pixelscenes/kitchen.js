/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Kitchen Window. A grey, rainy afternoon seen over a warm kitchen counter: a red kettle on a small
   blue flame, two cups waiting with their tea bags, and through the wide window a narrow street with a bakery's
   striped awning, wet cobbles, a bicycle and a lamp post. Water gathers at the end of the awning and drops into a
   puddle, again and again; every half minute or so the kettle comes to the boil and settles again. Keep this
   Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, clamp = PX.clamp;
	var SIGN = "BAKERY";
	// the window glass and its middle bar, the sill, the counter (back edge, front edge), the lamp, the clock, the kettle
	var GX0 = 118, GX1 = 362, GY0 = 26, GY1 = 130, MX = 238, SILL = 134, TILE = 144, CB = 170, CF = 226;
	var LX = 286, LY = 30, CX = 196, CY = 10, KX = 320, KY = 198;
	// outside: the end of the awning where the water gathers, and the puddle below it
	var DRX = 161, DRY = 99, PDY = 117;
	// depths: outside from far to near, then the room
	var Z_SKY = 1, Z_FACADE = 3, Z_STREET = 4, Z_PUDDLE = 5, Z_POST = 6, Z_WALL = 10, Z_SILL = 12, Z_COUNTER = 20, Z_OBJ = 24, Z_FRONT = 30;

	// ---------------------------------------------------------------- small helpers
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
	// The plaster in the lamplight: ten gentle steps from cream by the lamp to a warm dusk far off, with a narrow dither
	// where one gives way to the next. The shade throws its light downward, so above it the light falls off faster.
	var RAMP = [0xe0b872, 0xd6aa66, 0xcc9e5e, 0xc09256, 0xb2864e, 0xa27846, 0x926a3e, 0x825c36, 0x724f2e, 0x624327];
	function wallCol(px, py) {
		var dx = (px - LX) / 240, dy = (py - LY - 10) / (py < LY + 10 ? 80 : 190), d = Math.pow(clamp(Math.sqrt(dx * dx + dy * dy) / 1.3, 0, 1), 0.85);
		var v = d * 9 + (PX.BAYER[(px & 3) | (py & 3) << 2] / 15 - 0.5) * 0.26;
		return RAMP[clamp(Math.round(v), 0, 9)];
	}
	// shadows on the wall behind things, thrown away from the lamp by o = [dx, dy] pixels: a polygon, a box, a round
	function dropPoly(P, o, pts, a) { var q = [], i; for (i = 0; i < pts.length; i += 2) { q.push(pts[i] + o[0], pts[i + 1] + o[1]); } P.shade(q, 0x2a180c, a == null ? 0.3 : a); }
	function dropBox(P, o, x0, y0, x1, y1, a) { dropPoly(P, o, [x0, y0, x1, y0, x1, y1, x0, y1], a); }
	function dropRound(P, o, cx, cy, rx, ry, a) { var q = [], k; for (k = 0; k < 12; k++) { q.push(cx + Math.cos(k / 12 * 6.2832) * rx, cy + Math.sin(k / 12 * 6.2832) * ry); } dropPoly(P, o, q, a); }
	function lampFall(px, py, near, far) { var dx = (px - LX) / 300, dy = (py - LY) / 200; return mix(near, far, clamp(Math.sqrt(dx * dx + dy * dy), 0, 1)); }
	// Rain beads on a window: like FX.pane, but drawn over every depth up to zmax inside the glass rectangle, so the
	// street seen through the glass can keep its own depths (for the puddle rings and the people behind the lamp post).
	function beads(R, o) {
		var list = [], i, r = R.rnd, cb2 = R.col(o.col), ct = R.col(o.trail), top = R.top, zb = R.zb, ib = R.ib, rows = R.bot - R.top;
		function fresh(b, anywhere) { b.x = o.x + 1 + r() * (o.w - 2); b.y = o.y + (anywhere ? r() : r() * 0.5) * o.h; b.wait = 0.5 + r() * 8; b.v = 0; b.len = 0; b.w = r() * 6.28; }
		function dot(x, y, c) { x = Math.round(x); y = Math.round(y) - top; if (x < o.x || x >= o.x + o.w || y < 0 || y >= rows || y + top >= o.y + o.h) { return; } var j = y * 480 + x; if (zb[j] <= o.zmax) { ib[j] = c; } }
		for (i = 0; i < o.n; i++) { list.push({}); fresh(list[i], true); }
		return {
			draw: function (dt) {
				var k, b, j;
				for (k = 0; k < list.length; k++) {
					b = list[k];
					if (b.wait > 0) { b.wait -= dt; dot(b.x, b.y, cb2); if (b.wait < 1.2) { dot(b.x, b.y + 1, ct); } continue; }
					b.v = Math.min(60, b.v + dt * 80); b.y += b.v * dt; b.len = Math.min(12, b.len + b.v * dt); b.x += Math.sin(b.y * 0.35 + b.w) * dt * 5;
					for (j = 2; j < b.len; j++) { if (j % 3) { dot(b.x, b.y - j, ct); } }
					dot(b.x, b.y, cb2); dot(b.x, b.y - 1, ct);
					if (b.y > o.y + o.h) { fresh(b, false); }
				}
			}
		};
	}

	// ---------------------------------------------------------------- outside: the street in the rain
	function outside(P, S) {
		var gw = GX1 - GX0, x, y, k;
		P.z = Z_SKY;
		P.grad(GX0, GY0, gw, 14, [[0, 0xa2b0b2], [1, 0xc8d2d0]]);
		// far roofs and chimneys in the rain, pale with distance
		P.rect(GX0, 28, gw, 8, function (px, py) { var h = 31 + Math.round(hash(px >> 4, 1, 21) * 3); if (hash(px >> 1, 2, 22) < 0.06) { h -= 3; } return py >= h ? 0xaab6b6 : -1; });
		// the building opposite: pale stucco, its roof edge and a chimney
		P.z = Z_FACADE;
		P.rect(GX0, 40, gw, 76, function (px, py) {
			var c = mix(0x96a4a0, 0x7e8e8c, clamp((py - 40) / 76, 0, 1));
			// rain marks run down from the cornice and the sills
			if (hash(px, 3, 7) < 0.1 && hash(px, py >> 3, 8) < 0.6) { c = mix(c, 0x6a7a7a, 0.25); }
			return c;
		});
		// its wet slate roof rising behind the cornice: rows of slate catching the sky, a dormer, a chimney stack
		P.rect(GX0, 30, gw, 8, function (px, py) {
			var r = py - 30, u = (px + (r & 2 ? 3 : 0)) % 6;
			if (r === 0) { return 0x3e4850; }
			if (r === 3 || r === 6) { return 0x3a444c; }
			if (u === 5) { return 0x46525a; }
			return (r === 1 || r === 4 || r === 7) && hash(px >> 2, r, 9) < 0.45 ? 0x8a9aa2 : 0x5a6670;
		});
		P.poly([186, 38, 186, 31, 196, 25, 206, 31, 206, 38], 0x5e6a72); P.line(186, 31, 196, 25, 0xa8b4b8); P.line(196, 25, 206, 31, 0x3e4850);
		P.rect(190, 31, 12, 7, 0x2e383e); P.rect(195, 31, 2, 7, 0x9aa6a8); P.rect(190, 34, 12, 1, 0x9aa6a8);
		P.rect(326, 30, 14, 8, 0x6e625c); P.rect(326, 30, 1, 8, 0x8a7e76); for (k = 0; k < 2; k++) { P.rect(326, 32 + k * 3, 14, 1, 0x5a4e48); }
		P.rect(324, 28, 18, 2, 0x5a524e); P.rect(328, 26, 3, 2, 0x8a5a48); P.rect(334, 26, 3, 2, 0x8a5a48);
		P.rect(GX0, 38, gw, 3, 0x48545a); P.rect(GX0, 38, gw, 1, 0x8a989c); P.rect(GX0, 41, gw, 1, 0x6a7678); P.rect(GX0, 42, gw, 1, 0xaab6b2);
		S.chimney = [329, 26]; S.gutter = [127, 41];
		// windows upstairs: the one on the right lit, with a cat on its sill
		function upWin(x0, lit) {
			P.rect(x0 - 2, 48, 30, 26, 0xc4ccc8);
			P.rect(x0, 50, 26, 22, lit ? 0xd8b070 : 0x4a5658);
			if (lit) { P.rect(x0, 50, 7, 22, 0xa86a48); P.rect(x0 + 19, 50, 7, 22, 0xa86a48); P.rect(x0 + 7, 50, 12, 3, 0xf0d098); }
			else { P.rect(x0, 50, 26, 4, 0x6a7676); P.line(x0 + 2, 70, x0 + 12, 54, 0x5e6a6c); }
			P.rect(x0 + 12, 50, 2, 22, 0xc4ccc8); P.rect(x0, 60, 26, 2, 0xc4ccc8);
			P.rect(x0 - 4, 72, 34, 3, 0xd0d6d2); P.rect(x0 - 4, 75, 34, 1, 0x5e6a6a);
		}
		upWin(146, false); upWin(288, true);
		// a dark side door beside the shop, painted before the awning so its end stays in front, and the drip shows against the door
		P.rect(149, 86, 18, 30, 0x24302e); P.rect(151, 88, 14, 28, 0x2e3e3a); P.rect(151, 88, 14, 1, 0x1a2422); P.rect(153, 91, 10, 9, 0x3a4e4a); P.rect(153, 103, 10, 9, 0x3a4e4a); P.px(163, 104, 0xb8a060);
		P.rect(147, 84, 22, 2, 0x5a6668);
		// the bakery: its sign, the striped awning, a lit window and the door
		P.rect(166, 76, 136, 9, 0x2e4a42); P.rect(166, 76, 136, 1, 0x4a6a5e); P.rect(166, 84, 136, 1, 0x1e322c);
		for (k = 0; k < SIGN.length; k++) { P.text(SIGN.charAt(k), 188 + k * 4, 78, 0xe8dcb0); }
		P.rect(170, 100, 92, 16, 0x3a4a44);
		P.rect(174, 102, 80, 13, function (px, py) { return mix(0xe8c890, 0xc89860, (py - 102) / 13); });
		for (k = 0; k < 4; k++) { P.rect(174, 105 + k * 3, 80, 1, 0x9a7a50); }
		for (k = 0; k < 9; k++) { x = 177 + k * 9; P.ellipse(x + 2, 104 + (k % 2) * 3, 3, 1.6, 0xb07838); P.px(x + 1, 103 + (k % 2) * 3, 0xe8b070); }
		P.line(180, 114, 196, 102, 0xf0dcb0); P.line(184, 114, 198, 104, 0xf0dcb0);
		P.rect(264, 98, 20, 18, 0x2e4a42); P.rect(267, 101, 14, 8, 0xd8b880); P.rect(267, 110, 14, 5, 0x24382f); P.px(279, 110, 0xd8c070);
		// the awning: stripes fanning out a little, a scalloped edge, its shadow on the shop front
		P.shade([166, 96, 304, 96, 302, 103, 168, 103], 0x1e2a28, 0.55);
		P.rect(160, 84, 148, 13, function (px, py) {
			var f = (py - 84) / 12, l = 168 - 8 * f, r = 300 + 8 * f, u, s;
			if (px < l || px > r) { return -1; }
			u = (px - l) / (r - l); s = Math.floor(u * 22);
			return mix((s & 1) ? 0xa84a3c : 0xe2d8c0, 0x3a3a3a, 0.08 + 0.18 * (1 - f));
		});
		P.rect(160, 96, 149, 3, function (px) { return (Math.floor((px - 160) / 6.7) & 1) ? 0x8a3a30 : 0xc8bea6; });
		for (x = 160; x < 309; x += 7) { P.px(x + 3, 99, (Math.floor((x - 160) / 6.7) & 1) ? 0x8a3a30 : 0xc8bea6); P.px(x + 2, 99, 0x6a6a64); P.px(x + 4, 99, 0x6a6a64); }
		P.rect(160, 84, 1, 15, 0x6a6a64); P.rect(308, 84, 1, 15, 0x6a6a64);
		// the bicycle leaning against the wall, the drainpipe
		P.rect(318, 42, 3, 74, 0x5a6668); P.rect(318, 42, 1, 74, 0x8a9898);
		bicycle(P, 290, 116);
		// the pavement, the kerb, the cobbles; the street wet and shining
		P.z = Z_STREET;
		P.rect(GX0, 116, gw, 4, function (px, py) { var c = (px % 14 === 0) ? 0x5e686a : 0x7a8688; if (px > 170 && px < 262) { c = mix(c, 0xd0a870, 0.35 - (py - 116) * 0.07); } return c; });
		P.rect(GX0, 120, gw, 1, 0xa8b2b0); P.rect(GX0, 121, gw, 1, 0x4e585a);
		P.rect(GX0, 122, gw, GY1 - 122, function (px, py) {
			var row = py - 122, h = 3, rr = (row / h) | 0, off = (rr & 1) * 3, cx = Math.floor((px + off) / 6), u = (px + off) - cx * 6, v = row - rr * h;
			var base = mix(0x6a7476, 0x56605f, hash(cx, rr, 4));
			if (u === 5 || v === h - 1) { return 0x3c4446; }
			if (u === 0 && v === 0) { return 0xa8b4b2; }
			if (px > 168 && px < 266 && hash(cx, rr, 5) < 0.5) { base = mix(base, 0xd0a870, 0.25); }
			return base;
		});
		// puddles: one under the end of the awning, a long one in the cobbles
		P.z = Z_PUDDLE;
		P.ellipse(DRX, PDY + 1, 9, 1.6, 0x9aa8a8); P.rect(DRX - 6, PDY + 1, 12, 1, 0xb8c4c2);
		P.ellipse(222, 126, 20, 3, function (px, py) { return py < 126 ? 0xb8c2c0 : (px > 206 && px < 238 ? 0xc8a878 : 0x8a9898); });
		P.rect(210, 125, 4, 1, 0xd8dcd8); P.rect(226, 127, 8, 1, 0xe0c090);
		// the lamp post on the far pavement, lit dimly in the gloom
		P.z = Z_POST;
		P.rect(345, 58, 2, 61, 0x2e3436); P.rect(345, 58, 1, 61, 0x5a6466); P.rect(343, 114, 6, 5, 0x2e3436);
		P.glow(346, 52, 12, 10, 0xffd890, 0.35, 1.6);
		P.rect(341, 46, 10, 10, 0x2e3436); P.rect(342, 48, 8, 7, 0xf0d898); P.rect(342, 48, 8, 1, 0xfff0c0); P.poly([339, 46, 346, 41, 353, 46], 0x2e3436);
		// the whole view hazed toward the grey of the rain
		P.wash(GX0, GY0, gw, GY1 - GY0, 0xa4b4b6, 0.18, 0.08);
		S.squall = P.light({ fn: function (c, a) { return mix(c, 0x56646c, 0.38 * a); }, levels: 2 }, function (Q) { Q.clip = P.zmask(Z_SKY, Z_POST); Q.rect(GX0, GY0, gw, GY1 - GY0, 0xffffff); Q.clip = null; });
		// a light going on in the dark window upstairs
		S.upLit = P.variant(function (Q) {
			Q.rect(146, 50, 26, 22, 0xd0a868); Q.rect(146, 50, 26, 4, 0xe8c888); Q.rect(158, 50, 2, 22, 0xc4ccc8); Q.rect(146, 60, 26, 2, 0xc4ccc8);
			Q.rect(147, 63, 6, 9, 0x8a6a48);
		});
	}
	function bicycle(P, x, y) {
		var c = 0x2a3032, w;
		for (w = 0; w < 2; w++) { P.circle(x + w * 20, y - 6, 6, c); P.circle(x + w * 20, y - 6, 5, 0x7e8c8a); P.px(x + w * 20, y - 6, c); }
		P.line(x, y - 6, x + 8, y - 12, c); P.line(x + 8, y - 12, x + 20, y - 6, c); P.line(x + 8, y - 12, x + 9, y - 6, c); P.line(x + 9, y - 6, x, y - 6, c);
		P.line(x + 9, y - 6, x + 18, y - 13, c); P.line(x + 8, y - 12, x + 18, y - 13, c); P.line(x + 18, y - 13, x + 20, y - 6, c);
		P.rect(x + 6, y - 14, 5, 1, 0x1a1a1c); P.line(x + 18, y - 13, x + 17, y - 17, c); P.rect(x + 15, y - 17, 5, 1, c);
		P.rect(x + 16, y - 16, 6, 3, 0x7a4a30); P.rect(x + 16, y - 16, 6, 1, 0x9a6a44);
	}

	// ---------------------------------------------------------------- the room: wall, window, tiles, shelves, clock
	function wall(P, S) {
		var top = P.top, x, y, k;
		P.z = Z_WALL;
		P.rect(0, top, 480, TILE - top, function (px, py) {
			if (px >= GX0 && px < GX1 && py >= GY0 && py < GY1) { return -1; }
			return wallCol(px, py);
		});
		P.grain(0.012, 11, 7, 3, 0, top, 480, TILE - top);
		// a copy of the bare plaster, so the room's glow (step glow) can leave it alone: it already holds the lamplight
		S.plaster = new Uint8Array(P.c);
		// ceiling with a beam, for tall frames
		if (top < -40) {
			P.rect(0, top, 480, -60 - top, function (px, py) { return mix(wallCol(px, py), 0x2a1c14, (-60 - py) < 20 ? 0.25 : 0.5); });
			P.rect(0, -64, 480, 6, function (px) { return lampFall(px, -64, 0x7a5230, 0x3a2414); });
			P.rect(0, -64, 480, 1, function (px) { return lampFall(px, -64, 0xa87448, 0x4a301c); });
			P.rect(0, -58, 480, 2, 0x2a1a10);
			// a plate rack high on the wall
			P.rect(150, -34, 190, 3, 0x6a4424); P.rect(150, -34, 190, 1, 0x9a6a3a);
			for (k = 0; k < 9; k++) {
				x = 160 + k * 20;
				solid(P, [0x8a8a86, 0xd8d8d0, 0xf4f2ea], function (L) { L.circle(x, -44, 8.5, 1); }, { hi: 1, lo: 2, light: 1 });
				P.circle(x, -44, 6, k % 3 === 1 ? 0x4a6a9a : k % 3 === 2 ? 0xa84a3c : 0x7a9a6a); P.circle(x, -44, 5, 0xe8e6de);
			}
			for (k = 0; k < 10; k++) { P.rect(152 + k * 20, -54, 1, 20, 0x5a3a20); }
			// a string of garlic and a bunch of herbs drying
			P.line(118, -58, 118, -22, 0x8a7a5a);
			for (k = 0; k < 7; k++) { P.line(118, -56 + k * 5, 118 + (k % 2 ? 4 : -4), -52 + k * 5, 0xb8a070); solid(P, [0x9a8a70, 0xe0d4bc, 0xfff6e0], function (L) { L.circle(118 + (k % 2 ? 4 : -4), -50 + k * 5, 3.6, 1); L.poly([118 + (k % 2 ? 4 : -4), -56 + k * 5, 117 + (k % 2 ? 4 : -4), -53 + k * 5, 119 + (k % 2 ? 4 : -4), -53 + k * 5], 1); }, { hi: 1, lo: 1, light: 1 }); P.px(118 + (k % 2 ? 4 : -4), -47 + k * 5, 0x8a7a5a); }
			P.line(372, -58, 372, -40, 0x8a7a5a);
			for (k = 0; k < 7; k++) { P.line(372, -40, 366 + k * 2, -20 + (k % 3) * 2, k % 2 ? 0x5a7040 : 0x7a8a4a); }
			P.rect(369, -42, 7, 3, 0x9a5a3a);
		}
		// the window: cream painted frame, a middle bar, a deep sill
		function wood(x0, y0, w, h, c) { P.rect(x0, y0, w, h, c); }
		wood(GX0 - 8, GY0 - 5, GX1 - GX0 + 16, 5, 0xd8ccb0); wood(GX0 - 8, GY0, 8, GY1 - GY0, 0xc8bca0); wood(GX1, GY0, 8, GY1 - GY0, 0xc0b498);
		wood(MX, GY0, 4, GY1 - GY0, 0xd8ccb0); wood(GX0, GY1, GX1 - GX0, 4, 0xb8ac90);
		P.rect(GX0 - 8, GY0 - 5, GX1 - GX0 + 16, 1, 0xf0e6d0); P.rect(GX0 - 1, GY0, 1, GY1 - GY0, 0x9a8e74); P.rect(GX1, GY0, 1, GY1 - GY0, 0xe8dcc4);
		P.rect(MX, GY0, 1, GY1 - GY0, 0xf0e6d0); P.rect(MX + 3, GY0, 1, GY1 - GY0, 0xa89c80);
		P.rect(MX - 2, 78, 8, 3, 0x9a8a5a); P.px(MX - 1, 78, 0xe0d0a0);
		// sill: the top catches the daylight
		P.rect(GX0 - 14, SILL, GX1 - GX0 + 28, 5, function (px) { return mix(0xe8e0cc, 0xc8bca0, Math.abs(px - 240) / 140); });
		P.rect(GX0 - 14, SILL + 5, GX1 - GX0 + 28, 5, 0x9a8a6a); P.rect(GX0 - 14, SILL + 5, GX1 - GX0 + 28, 1, 0xb8a882); P.rect(GX0 - 14, SILL + 10, GX1 - GX0 + 28, 1, 0x5a4a32);
		// tiles between the sill and the counter
		A.tiles(P, 0, TILE, 480, CB - TILE, { size: 8, cols: [0xe2d6b8, 0xd8cbaa, 0xe8dcc0, 0xd2c4a2], grout: 0xa89878, seed: 3 });
		P.rect(0, TILE, 480, CB - TILE, function (px, py) { var c = P.get(px, py); return mix(c, 0x3a2818, 0.22 + clamp((Math.abs(px - LX) - 90) / 260, 0, 0.45)); });
		P.shade([GX0 - 14, TILE, GX1 + 14, TILE, GX1 + 10, TILE + 3, GX0 - 10, TILE + 3], 0x3a2a18, 0.4);
		// the clock over the window, its shadow on the plaster first
		dropRound(P, [-3, -1], CX, CY, 9.5, 9.5, 0.35);
		solid(P, [0x4a2e1a, 0x7a4e2c, 0xa8723e], function (L) { L.circle(CX, CY, 9.5, 1); }, { hi: 1, lo: 1 });
		P.circle(CX, CY, 7.4, 0xf0e8d4);
		for (k = 0; k < 12; k++) { P.px(CX + Math.round(Math.sin(k / 12 * 6.283) * 6), CY - Math.round(Math.cos(k / 12 * 6.283) * 6), k % 3 ? 0x8a7a68 : 0x2a2420); }
		// twenty to four
		P.line(CX, CY, CX + 3, CY + 3, 0x2a2420); P.line(CX, CY, CX - 5, CY + 2, 0x2a2420); P.px(CX, CY, 0x1a1410);
		shelves(P, S);
	}
	// shelves and the rail of utensils to the left of the window, a shelf of bowls and tins to the right
	function shelves(P, S) {
		var k, x, cols;
		P.z = Z_WALL;
		// the shadows of everything on the walls first, cast away from the lamp
		var lt = [-3, 1], rt = [3, 1];
		for (k = 0; k < 5; k++) { dropBox(P, lt, 18 + k * 16, 36 + (k % 2) * 4, 29 + k * 16, 52); }
		dropBox(P, lt, 14, 52, 98, 57, 0.4); dropBox(P, lt, 20, 90, 102, 92, 0.35);
		dropBox(P, lt, 30, 92, 31, 117); dropRound(P, lt, 30, 121, 5, 4);
		dropBox(P, lt, 44, 92, 45, 104); dropPoly(P, lt, [41, 104, 47, 104, 49, 112, 44, 120, 39, 112]);
		dropBox(P, lt, 56, 92, 57, 110); dropBox(P, lt, 53, 110, 60, 122);
		dropBox(P, lt, 70, 92, 71, 102); dropRound(P, lt, 70, 111, 9, 9);
		dropBox(P, lt, 88, 92, 89, 105); dropRound(P, lt, 88, 112, 7, 7);
		dropBox(P, rt, 380, 64, 470, 69, 0.4); dropPoly(P, rt, [386, 64, 410, 64, 408, 52, 388, 52]); dropBox(P, rt, 420, 44, 434, 64);
		dropPoly(P, rt, [444, 52, 462, 52, 460, 64, 446, 64]); dropRound(P, rt, 453, 50, 11, 5); dropBox(P, rt, 392, 76, 403, 88); dropBox(P, rt, 414, 76, 425, 88);
		// left: a shelf with jars
		P.rect(14, 52, 84, 4, 0x7a4e2a); P.rect(14, 52, 84, 1, 0xb07a44); P.rect(14, 56, 84, 1, 0x3a2414);
		P.shade([14, 57, 98, 57, 98, 62, 14, 62], 0x3a2414, 0.35);
		cols = [[0x8a7a5a, 0xd0c4a0], [0x6a3a2a, 0xb0603a], [0x3a5a5a, 0x6a9a90], [0x7a6a3a, 0xc0a050]];
		for (k = 0; k < 5; k++) {
			x = 18 + k * 16;
			solid(P, [mix(cols[k % 4][0], 0x2a1a10, 0.3), cols[k % 4][0], cols[k % 4][1]], function (L) { L.rect(x, 36 + (k % 2) * 4, 11, 16 - (k % 2) * 4, 1); }, { hi: 1, lo: 1, light: 1 });
			P.rect(x, 35 + (k % 2) * 4, 11, 2, 0x5a4030); P.rect(x + 2, 44, 7, 4, 0xe8dcc0);
		}
		// the rail and what hangs from it: a ladle, a whisk, a fish slice, a little copper pan, a sieve
		P.rect(20, 90, 82, 2, 0x8a7a6a); P.rect(20, 90, 82, 1, 0xd8c8b0); P.circle(20, 91, 1.5, 0x5a4a3a); P.circle(102, 91, 1.5, 0x5a4a3a);
		P.line(30, 92, 30, 118, 0x9aa0a0); solid(P, [0x5a6064, 0x9aa0a4, 0xd8dcdc], function (L) { L.ellipse(30, 121, 5, 4, 1); }, { hi: 1, lo: 1 });
		P.line(44, 92, 44, 104, 0x9aa0a0); for (k = -2; k <= 2; k++) { P.curve([44, 104, 44 + k * 2.2, 112, 44, 120], 0xb8bcbc, 1); }
		P.line(56, 92, 56, 110, 0x5a3a20); solid(P, [0x5a6064, 0x9aa0a4, 0xd8dcdc], function (L) { L.rect(53, 110, 7, 12, 1); }, { hi: 1, lo: 1 });
		for (k = 0; k < 3; k++) { P.rect(54, 112 + k * 3, 5, 1, 0x5a6064); }
		P.line(70, 92, 70, 100, 0x5a3a20); solid(P, [0x7a3a1a, 0xc06a34, 0xf0a060], function (L) { L.circle(70, 111, 9, 1); }, { hi: 2, lo: 1 });
		P.circle(70, 111, 6, 0xa8562a);
		P.line(88, 92, 88, 104, 0x9aa0a0); solid(P, [0x5a6064, 0x8a9094, 0xc8cccc], function (L) { L.circle(88, 112, 7, 1); }, { hi: 1, lo: 1 });
		for (k = 0; k < 5; k++) { P.line(83 + k * 2.5, 107, 83 + k * 2.5, 117, 0x6a7074); }
		// right: a shelf with bowls, a tea tin and a trailing plant, hooks with two mugs below it
		P.rect(380, 64, 90, 4, 0x7a4e2a); P.rect(380, 64, 90, 1, 0xa87040); P.rect(380, 68, 90, 1, 0x2a1a0e);
		P.shade([380, 69, 470, 69, 470, 74, 380, 74], 0x2a1a0e, 0.35);
		for (k = 0; k < 3; k++) { solid(P, [0x3a4a5a, 0x5a7a8a, 0x8aa8b0], function (L) { L.poly([386, 64 - k * 4, 410, 64 - k * 4, 406, 60 - k * 4, 390, 60 - k * 4], 1); L.rect(388, 61 - k * 4, 20, 3, 1); }, { hi: 1, lo: 1 }); }
		solid(P, [0x5a1e1a, 0x9a2e26, 0xc84a3a], function (L) { L.rect(420, 46, 14, 18, 1); }, { hi: 1, lo: 1, light: 1 });
		P.rect(420, 44, 14, 3, 0x2a2420); P.rect(422, 52, 10, 6, 0xd8b860); P.rect(424, 54, 6, 2, 0x6a2a20);
		solid(P, [0x5a2e1e, 0x9a5434, 0xc8784a], function (L) { L.poly([444, 52, 462, 52, 460, 64, 446, 64], 1); }, { hi: 1, lo: 1 });
		A.bush(P, 453, 52, 22, 9, [0x1e3a24, 0x2e5a30, 0x4a8040, 0x7aa858], 21, { light: 1 });
		for (k = 0; k < 3; k++) { P.curve([448 + k * 6, 58, 446 + k * 7, 76 + k * 6, 450 + k * 5, 90 + k * 8], 0x2e5a30, 1); for (x = 66; x < 86 + k * 8; x += 6) { P.rect(446 + k * 6 + Math.round(Math.sin(x / 5 + k) * 2), x, 3, 2, k % 2 ? 0x4a8040 : 0x2e5a30); } }
		for (k = 0; k < 2; k++) {
			x = 392 + k * 22;
			P.rect(x + 4, 70, 1, 6, 0x8a7a5a);
			solid(P, k ? [0x6a5a1a, 0xc0a040, 0xe8cc70] : [0x2a4a5a, 0x4a7a8a, 0x8ab0b8], function (L) { L.rect(x, 76, 11, 12, 1); }, { hi: 1, lo: 1, light: 1 });
			P.curve([x + 10, 78, x + 14, 80, x + 10, 85], k ? 0x8a7020 : 0x2a4a5a, 1);
		}
	}

	// ---------------------------------------------------------------- the counter, the hob and the cupboards
	function counter(P, S) {
		var bot = P.bot, k, x;
		P.z = Z_COUNTER;
		// a wooden worktop seen from above, its strips running across
		P.rect(0, CB, 480, CF - CB, function (px, py) {
			var strip = Math.floor((py - CB) / (3 + (py - CB) / 14)), c = mix(0xb27c44, 0x8a5a2e, hash(strip, 2, 3) * 0.6);
			if (hash(strip, Math.floor(px / 70 + strip * 0.37), 4) < 0.08 && px % 70 < 1) { c = 0x5a3a1e; }
			if (Math.floor((py + 1 - CB) / (3 + (py + 1 - CB) / 14)) !== strip) { c = mix(c, 0x4a2e16, 0.45); }
			return lampFall(px, py - 60, c, mix(c, 0x2a1a0e, 0.7));
		});
		P.rect(0, CB, 480, 2, 0x4a2e16);
		// the front edge of the worktop
		P.rect(0, CF, 480, 6, function (px) { return lampFall(px, CF - 40, 0x7a4a24, 0x2a1a0e); });
		P.rect(0, CF, 480, 1, function (px) { return lampFall(px, CF - 60, 0xe0a868, 0x5a3a1e); });
		// the cupboards below in the shade of the worktop: panelled doors, a drawer left open with a cloth in it, the oven
		// with its dark glass and a pilot light, a hook with an oven glove
		P.z = Z_FRONT;
		var yb = 338;
		function face(px, py, c) { return mix(lampFall(px, py - 130, c, mix(c, 0x1e160e, 0.6)), 0x140e08, clamp((py - CF - 6) / 110, 0, 0.55)); }
		P.rect(0, CF + 6, 480, bot - CF - 6, function (px, py) { return face(px, py, 0x3a2e22); });
		function door(x0, x1, y0, y1, knob) {
			P.rect(x0, y0, x1 - x0, y1 - y0, function (px, py) { return face(px, py, 0xa8946c); });
			P.rect(x0, y0, x1 - x0, 1, function (px, py) { return face(px, py, 0xf0d8a8); });
			P.rect(x0 + 6, y0 + 6, x1 - x0 - 12, y1 - y0 - 12, function (px, py) { return face(px, py, 0x988462); });
			P.rect(x0 + 6, y0 + 6, x1 - x0 - 12, 1, function (px, py) { return face(px, py, 0x5a4a34); });
			P.rect(x0 + 6, y0 + 6, 1, y1 - y0 - 12, function (px, py) { return face(px, py, 0x6a5a40); });
			P.rect(x0 + 6, y1 - 7, x1 - x0 - 12, 1, function (px, py) { return face(px, py, 0xc8b48a); });
			P.rect(x1 - 1, y0, 1, y1 - y0, 0x1a120a);
			if (knob) { solid(P, [0x6a4a1a, 0xb08a3a, 0xf0d080], function (L) { L.circle(knob, y0 + 10, 1.8, 1); }, { hi: 1, lo: 1 }); }
		}
		door(2, 80, CF + 8, yb, 72);
		// drawers: the top one pulled out a little, a cloth hanging from it
		P.rect(82, CF + 8, 74, 3, 0x0e0a06);
		door(82, 156, CF + 10, CF + 30, 0); door(82, 156, CF + 32, CF + 62, 0); door(82, 156, CF + 64, yb, 0);
		for (k = 0; k < 3; k++) { P.rect(112, [CF + 18, CF + 44, CF + 80][k], 14, 2, 0xd0a850); P.rect(112, [CF + 18, CF + 44, CF + 80][k] + 2, 14, 1, 0x5a4020); }
		door(158, 236, CF + 8, yb, 230); door(238, 278, CF + 8, yb, 244);
		// the oven: a strip of knobs and a pilot light, the door with its bar handle and a window of dark glass
		P.rect(280, CF + 6, 112, yb - CF - 6, function (px, py) { return face(px, py, 0x2e2a28); });
		P.rect(280, CF + 6, 112, 10, function (px, py) { return face(px, py, 0x6a625a); }); P.rect(280, CF + 6, 112, 1, 0x9a9088);
		for (k = 0; k < 4; k++) { solid(P, [0x1a1816, 0x3a3634, 0x7a7470], function (L) { L.circle(300 + k * 18, CF + 11, 2.6, 1); }, { hi: 1, lo: 1 }); P.px(300 + k * 18, CF + 9, 0xd8d0c8); }
		P.rect(375, CF + 10, 2, 2, 0xff7a2a); P.px(375, CF + 10, 0xffc880);
		P.rect(288, CF + 20, 96, 3, 0xb8b4ae); P.rect(288, CF + 20, 96, 1, 0xf0ece4); P.rect(290, CF + 23, 2, 2, 0x5a5650); P.rect(380, CF + 23, 2, 2, 0x5a5650);
		P.rect(292, CF + 30, 88, Math.min(48, yb - CF - 34), function (px, py) { return mix(0x141618, 0x262a2e, clamp((px - 292) / 88 - (py - CF - 30) / 90, 0, 1)); });
		P.line(300, CF + 32, 312, CF + 32, 0x4a5054); P.line(300, CF + 33, 306, CF + 33, 0x3a4044);
		// an oven glove on a hook at the end
		door(394, 478, CF + 8, yb, 470);
		P.rect(256, CF + 12, 3, 2, 0xb08a3a);
		solid(P, [0x5a2a22, 0x9a4a3a, 0xc8705a], function (L) { L.poly([252, CF + 14, 264, CF + 14, 266, CF + 34, 262, CF + 40, 254, CF + 40, 251, CF + 30], 1); L.ellipse(250, CF + 28, 3, 5, 1); }, { hi: 1, lo: 2, light: -1 });
		P.rect(252, CF + 36, 13, 2, 0xe8dcc0); P.line(257, CF + 14, 257, CF + 12, 0x2a1a10);
		// a blue checked cloth caught in the open drawer
		solid(P, [0x2a3a5a, 0x5a72a0, 0x9ab0d8], function (L) { L.poly([88, CF + 9, 102, CF + 9, 101, CF + 22, 97, CF + 27, 91, CF + 25, 89, CF + 17], 1); }, { hi: 1, lo: 2, light: -1 });
		for (k = 0; k < 3; k++) { P.line(90, CF + 13 + k * 4, 100, CF + 13 + k * 4, 0xc8d4e8); }
		P.shade([0, CF + 6, 480, CF + 6, 480, CF + 10, 0, CF + 10], 0x0e0a06, 0.5);
		if (bot > 300) {
			// the kick board and the floor of red and cream tiles
			P.rect(0, 340, 480, 8, 0x1a120c);
			P.rect(0, 348, 480, bot - 348, function (px, py) { var q = py - 300, u = Math.floor((px - 240) / q * 4 + 100), v = Math.floor(900 / q); return mix((u + v) & 1 ? 0x8a3a2a : 0xc8b898, 0x1a120c, 0.45 - (py - 348) / 120); });
			// yellow wellies drying on a sheet of newspaper, a little water round them
			P.poly([288, 356, 356, 354, 362, 372, 284, 374], 0x9a968a); for (k = 0; k < 6; k++) { P.rect(292 + k * 10, 359 + (k % 2) * 6, 8, 1, 0x6a665e); }
			P.ellipse(322, 372, 30, 2.4, 0x4a5a5e);
			for (k = 0; k < 2; k++) {
				x = 300 + k * 26;
				solid(P, [0x8a6a10, 0xe0b828, 0xfff080], function (L) { L.rect(x, 338 + k * 2, 11, 26, 1); L.ellipse(x + 9, 366 + k * 2, 10, 4, 1); }, { hi: 1, lo: 2, light: -1 });
				P.rect(x, 338 + k * 2, 11, 2, 0xb08a18); P.rect(x - 1, 369 + k * 2, 21, 2, 0x3a3020);
			}
			P.px(306, 344, 0xffffff); P.px(332, 346, 0xffffff);
		}
		// the hob: a steel plate with two burners and their grates
		P.z = Z_COUNTER + 1;
		P.poly([292, 178, 382, 178, 388, 216, 286, 216], 0x2a2a2e); P.poly([292, 178, 382, 178, 383, 180, 291, 180], 0x6a6a70);
		P.rect(286, 216, 103, 2, 0x8a8a90);
		for (k = 0; k < 2; k++) {
			x = k ? 362 : KX;
			P.ellipse(x, KY + 2, 13, 4.5, 0x18181c); P.ellipse(x, KY + 1, 7, 2.4, 0x4a4a50); P.ellipse(x, KY + 1, 4, 1.4, 0x1e1e22);
			P.line(x - 13, KY + 2, x + 13, KY + 2, 0x3a3a40); P.line(x, KY - 2, x, KY + 6, 0x3a3a40);
		}
		P.rect(300, 212, 4, 3, 0x0e0e10); P.rect(370, 212, 4, 3, 0x0e0e10); P.px(301, 212, 0x8a8a90); P.px(371, 212, 0x8a8a90);
	}

	// ---------------------------------------------------------------- on the sill and the counter
	var KET = [0x6a1a14, 0xc4402c, 0xf2805c];
	function things(P, S) {
		var k, x, y;
		// plants and a bottle on the sill, dark against the daylight with a cool edge
		P.z = Z_SILL;
		solid(P, [0x6a3a22, 0xa45a34, 0xc87a4a], function (L) { L.poly([124, SILL - 12, 144, SILL - 12, 142, SILL, 126, SILL], 1); }, { hi: 1, lo: 1, light: 1 });
		P.rect(123, SILL - 13, 22, 2, 0xc07a4a);
		A.bush(P, 134, SILL - 13, 22, 13, [0x1a3a1e, 0x2e5e2e, 0x4a8a3e, 0x8ac060], 5, { light: 1 });
		solid(P, [0x4a5a6a, 0x7a9aa8, 0xc8dce0], function (L) { L.rect(270, SILL - 16, 7, 16, 1); L.rect(272, SILL - 22, 3, 6, 1); }, { hi: 1, lo: 1 });
		P.line(273, SILL - 22, 271, SILL - 34, 0x3a6a2e); P.rect(268, SILL - 34, 3, 2, 0x5a8a40); P.rect(272, SILL - 30, 3, 2, 0x5a8a40);
		solid(P, [0x5a4a3a, 0x9a8a6a, 0xd0c4a4], function (L) { L.poly([198, SILL - 8, 210, SILL - 8, 209, SILL, 199, SILL], 1); }, { hi: 1, lo: 1 });
		solid(P, [0x2a4a2a, 0x4a7a40, 0x7aa860], function (L) { L.ellipse(204, SILL - 13, 4, 6, 1); }, { hi: 1, lo: 1 });
		for (k = 0; k < 4; k++) { P.px(202 + (k % 2) * 3, SILL - 16 + k * 2, 0xe0e8c8); }
		// a pothos at the right end, trailing over the sill onto the tiles
		solid(P, [0x4a3a5a, 0x7a6a9a, 0xb0a0c8], function (L) { L.poly([326, SILL - 12, 344, SILL - 12, 342, SILL, 328, SILL], 1); }, { hi: 1, lo: 1 });
		A.bush(P, 335, SILL - 12, 28, 12, [0x1e3a24, 0x2e5a30, 0x4a8040, 0x88b860], 9, { light: 1 });
		for (k = 0; k < 3; k++) {
			x = 328 + k * 7;
			P.curve([x, SILL - 2, x + 2 - k, SILL + 14, x - 2 + k * 2, SILL + 24 + k * 4], 0x2e5a30, 1);
			for (y = SILL + 4; y < SILL + 22 + k * 4; y += 5) { P.rect(x - 1 + Math.round(Math.sin(y / 4 + k) * 2), y, 3, 2, (y / 5 | 0) % 2 ? 0x4a8040 : 0x88b860); }
		}
		// the kettle on the hob: red enamel, black handle, a cream rim to the lid
		P.z = Z_OBJ;
		P.shade([KX - 20, KY + 1, KX + 22, KY + 1, KX + 18, KY + 4, KX - 16, KY + 4], 0x0a0806, 0.5);
		solid(P, KET, function (L) {
			L.ellipse(KX, KY - 12, 19, 13, 1); L.rect(KX - 19, KY - 12, 38, 10, 1); L.ellipse(KX, KY - 2, 18, 3, 1);
			L.poly([KX - 15, KY - 12, KX - 22, KY - 16, KX - 29, KY - 25, KX - 31, KY - 24, KX - 26, KY - 15, KX - 17, KY - 5], 1);
		}, { hi: 2, lo: 2, light: -1, x: KX - 36, y: KY - 30, w: 60, h: 36 });
		P.rect(KX - 18, KY - 2, 36, 2, 0x3a0e0c); P.rect(KX - 31, KY - 25, 3, 1, 0x3a0e0c);
		// highlights: the window behind it on the dome, the lamp from above
		P.curve([KX - 10, KY - 22, KX - 2, KY - 24.5, KX + 8, KY - 23], 0xfff0e0, 1);
		P.rect(KX + 10, KY - 18, 2, 5, 0xf8b090); P.px(KX + 11, KY - 19, 0xfff0e0);
		P.curve([KX - 17, KY - 10, KX - 14, KY - 4], 0xd8e0e4, 1);
		// handle arching over
		P.curve([KX - 11, KY - 23, KX - 10, KY - 40, KX + 10, KY - 40, KX + 11, KY - 23], 0x1a1416, 3);
		P.curve([KX - 9, KY - 37, KX, KY - 41, KX + 8, KY - 38], 0x5a4a4e, 1);
		P.rect(KX - 12, KY - 25, 4, 3, 0x2a2024); P.rect(KX + 9, KY - 25, 4, 3, 0x2a2024);
		// the cups: a cream one with a blue band, a terracotta one; strings and tags over the rims
		cup(P, 244, 206, [0xa89a7a, 0xe8dcc0, 0xfff6e4], 0x4a6a9a, 1);
		cup(P, 266, 212, [0x7a3a22, 0xb85e3a, 0xe08a5a], 0xe8dcc0, -1);
		// a teaspoon, a sugar bowl, the tea caddy
		P.line(222, 214, 234, 211, 0xb8bcc0); P.ellipse(220, 214.5, 2.5, 1.4, 0xd8dcdc);
		solid(P, [0x6a6a6a, 0xc8ccd0, 0xf0f2f4], function (L) { L.ellipse(212, 196, 8, 6, 1); L.rect(204, 190, 16, 6, 1); }, { hi: 1, lo: 1, light: -1 });
		P.ellipse(212, 190, 8, 2, 0xf0f0ec); P.rect(210, 186, 4, 3, 0x9a9ea0);
		solid(P, [0x1e3a2e, 0x2e5a46, 0x4a8a6a], function (L) { L.rect(180, 178, 18, 22, 1); }, { hi: 1, lo: 1, light: -1 });
		P.rect(180, 176, 18, 3, 0x1a2a22); P.rect(182, 184, 14, 9, 0xd8c070); P.rect(184, 186, 10, 2, 0x8a3a2a); P.rect(184, 189, 10, 1, 0x6a5a30);
		// a chopping board with half a lemon and a knife
		solid(P, [0x8a6a3e, 0xc8a26a, 0xe8c890], function (L) { L.poly([150, 204, 198, 202, 202, 220, 146, 222], 1); }, { hi: 1, lo: 2, light: 1 });
		P.circle(147, 212, 2, 0x6a4a28);
		solid(P, [0xa88a10, 0xf0d030, 0xfff080], function (L) { L.ellipse(166, 210, 6, 4, 1); }, { hi: 1, lo: 1, light: 1 });
		P.ellipse(166, 209, 4.4, 2.6, 0xfff4b0); P.px(166, 209, 0xe8d060); P.line(163, 209, 169, 209, 0xf8e890);
		solid(P, [0xa88a10, 0xf0d030, 0xfff080], function (L) { L.ellipse(180, 211, 6, 4, 1); }, { hi: 1, lo: 1, light: 1 });
		P.line(176, 216, 196, 210, 0xc8ccd0); P.line(177, 217, 196, 211, 0x8a8e94); P.line(196, 210, 203, 208, 0x2a1e18); P.line(196, 211, 203, 209, 0x2a1e18);
		// on the left: a radio, a crock of spoons, the bread board
		solid(P, [0x5a3a22, 0x9a6a3e, 0xc8925a], function (L) { L.rect(30, 152, 52, 26, 1); }, { hi: 1, lo: 2, light: 1 });
		P.rect(34, 156, 22, 18, 0x5a4a3a); for (y = 157; y < 174; y += 2) { P.rect(34, y, 22, 1, 0x3a2e24); }
		P.rect(60, 157, 18, 7, 0xe8d8a8); P.rect(61, 160, 16, 1, 0x8a7a5a); P.px(70, 158, 0xd83030); P.px(70, 159, 0xd83030);
		P.circle(64, 170, 2.5, 0x3a2a1e); P.circle(74, 170, 2.5, 0x3a2a1e); P.px(63, 169, 0xc8a070); P.px(73, 169, 0xc8a070);
		P.line(78, 152, 92, 128, 0x6a6a6a);
		solid(P, [0x6a6a5a, 0xc8c0a8, 0xf0ead8], function (L) { L.rect(96, 158, 16, 22, 1); }, { hi: 1, lo: 1, light: 1 });
		P.rect(96, 165, 16, 3, 0x4a6a8a);
		for (k = 0; k < 4; k++) { P.line(98 + k * 4, 158, 96 + k * 5, 136 + (k % 2) * 6, 0x8a5a30); }
		P.ellipse(96, 136, 2, 3, 0x9a6a38); P.ellipse(111, 142, 3, 2, 0x9a6a38); P.ellipse(104, 136, 1.5, 4, 0x8a5a30);
		solid(P, [0x6a4220, 0xa87040, 0xd09a5a], function (L) { L.poly([30, 196, 120, 196, 126, 214, 24, 214], 1); }, { hi: 1, lo: 2, light: 1 });
		solid(P, [0x7a4a1e, 0xc0843c, 0xe8b468], function (L) { L.blobs([[64, 196, 26, 10]], 1); L.rect(38, 196, 52, 9, 1); }, { hi: 2, lo: 1, light: 1 });
		P.rect(88, 190, 3, 15, 0xf0dcb0); P.rect(89, 191, 1, 13, 0xd8b880);
		for (k = 0; k < 4; k++) { P.curve([48 + k * 10, 188, 52 + k * 10, 192], 0x8a5a24, 1); }
		for (k = 0; k < 8; k++) { P.px(96 + hash(k, 1, 2) * 24, 206 + hash(k, 2, 2) * 6, 0xe0c890); }
	}
	// a mug with a tea bag in it: the string over the rim and its tag hanging down the side
	function cup(P, x, y, cols, band, side) {
		var tx = side > 0 ? x + 15 : x - 2;
		P.shade([x - 2, y + 1, x + 17, y + 1, x + 15, y + 3, x, y + 3], 0x1a0e06, 0.5);
		solid(P, cols, function (L) { L.rect(x, y - 16, 15, 16, 1); L.ellipse(x + 7.5, y - 0.5, 7.5, 1.5, 1); }, { hi: 1, lo: 2, light: -1 });
		P.rect(x, y - 11, 15, 3, band);
		P.curve([x + (side > 0 ? 0 : 15), y - 13, x + (side > 0 ? -5 : 20), y - 11, x + (side > 0 ? -5 : 20), y - 6, x + (side > 0 ? 0 : 15), y - 4], cols[0], 2);
		P.ellipse(x + 7.5, y - 16, 7.5, 2, cols[2]); P.ellipse(x + 7.5, y - 15.5, 6, 1.4, 0x6a4a2a);
		P.line(x + 7, y - 16, tx, y - 16, 0xe8e4d8); P.line(tx, y - 16, tx + side, y - 7, 0xe8e4d8);
		P.rect(tx + side - 1, y - 7, 4, 4, 0xf0e8d0); P.px(tx + side, y - 6, 0xc83a2a); P.px(tx + side + 1, y - 6, 0xc83a2a);
	}

	// ---------------------------------------------------------------- the pendant lamp and its light, the tea towel
	// the lamplight over the room, before the things on the counter are put down, so they keep their own colours
	function glow(P, S) {
		var keep = P.clip;
		P.z = Z_FRONT;
		P.line(LX, P.top, LX, LY - 12, 0x2a1e18);
		// the plaster already holds the lamplight (wallCol); here it warms the things in the room and pools on the counter
		P.clip = P.zmask(Z_WALL, 255);
		P.dith = 0.14;
		var snap = S.plaster;
		P.each(function (x, y, c) {
			var j = ((y - P.oy) * P.w + x - P.ox) * 3, d = (x - LX) * (x - LX) / 40000 + (y - LY - 6) * (y - LY - 6) / 28900;
			if (d >= 1 || (snap[j] === (c >> 16 & 255) && snap[j + 1] === (c >> 8 & 255) && snap[j + 2] === (c & 255))) { return -1; }
			return PX.add(c, 0xff9a48, 0.35 * Math.pow(1 - d, 2.2));
		}, LX - 200, LY - 164, 400, 340);
		S.plaster = null;
		P.glow(LX, CB + 20, 120, 50, 0xffb060, 0.25, 1.8);
		// the daylight from the window on the sill, the tiles below it and the backs of things
		P.glow(240, SILL + 4, 150, 14, 0xb8d0d8, 0.14, 1.6);
		P.glow(240, CB + 6, 170, 22, 0xb8d0d8, 0.12, 1.6);
		P.clip = keep; P.dith = 0;
	}
	function lamp(P, S) {
		var k;
		P.z = Z_FRONT;
		// the shade: dark green enamel outside, white inside, the bulb glowing below
		solid(P, [0x1a2e26, 0x2e5040, 0x4e7a62], function (L) { L.poly([LX - 4, LY - 12, LX + 4, LY - 12, LX + 14, LY + 2, LX - 14, LY + 2], 1); L.ellipse(LX, LY - 10, 5, 3, 1); }, { hi: 1, lo: 2 });
		P.rect(LX - 14, LY + 2, 29, 2, 0xf8e8c0); P.rect(LX - 12, LY + 3, 25, 1, 0xfff6e0);
		P.ellipse(LX, LY + 5, 4, 2.4, 0xfffae8);
		P.rect(LX - 2, LY - 15, 4, 3, 0x3a3028);
		// a tea towel hanging over the front of the worktop: cream with red stripes
		P.z = Z_FRONT + 2;
		solid(P, [0x9a8a70, 0xe0d6c0, 0xf8f0e0], function (L) { L.poly([128, CF - 3, 156, CF - 4, 158, CF + 30, 130, CF + 32], 1); }, { hi: 1, lo: 2, light: 1 });
		P.rect(128, CF - 3, 29, 3, 0xd0c4a8);
		for (k = 0; k < 2; k++) { P.line(129, CF + 8 + k * 4, 157, CF + 7 + k * 4, 0xb83a2e); }
		P.line(131, CF + 28, 157, CF + 26, 0xb83a2e);
		P.curve([140, CF, 141, CF + 16, 139, CF + 31], 0xb0a488, 1);
		P.shade([130, CF + 33, 158, CF + 31, 160, CF + 34, 132, CF + 36], 0x0e0a06, 0.4);
	}

	// ---------------------------------------------------------------- the moving parts, made once
	var CAT = [0x1a1a20, 0x2e2e36, 0x4a4a56];
	function sprites(P, S) {
		var L, k;
		// the kettle's lid and knob, which rattles when it boils
		L = P.layer(KX - 12, KY - 32, 24, 10);
		A.solid(L, KET, function (Q) { Q.ellipse(KX, KY - 25, 9, 2.6, 1); }, { hi: 1, lo: 1, light: -1 });
		L.rect(KX - 9, KY - 25, 18, 1, 0xe8dcc0);
		A.solid(L, [0x0e0a0c, 0x2a2024, 0x5a4a50], function (Q) { Q.circle(KX, KY - 29, 2.2, 1); }, { hi: 1, lo: 1 });
		S.lid = P.sprite(L.trim());
		// the flame under it in three flickers, on the burner ring: the kettle hides its tips (drawn at the hob's depth)
		S.flame = [];
		for (k = 0; k < 3; k++) {
			L = P.layer(KX - 12, KY - 2, 24, 8);
			flame(L, k);
			S.flame.push(P.sprite(L.trim()));
		}
		// the cat on the sill over the road: sitting, looking along the street or at us; its tail hanging over the edge
		S.cat = [];
		for (k = 0; k < 4; k++) { S.cat.push(catSprite(P, k & 1, k >> 1)); }
		S.tail = [];
		for (k = 0; k < 3; k++) {
			L = P.layer(296, 70, 16, 14);
			L.curve([306, 71, 306 + (k - 1) * 1.5, 76, 305 + (k - 1) * 3, 80], CAT[1], 2);
			L.px(305 + (k - 1) * 3, 81, CAT[0]);
			S.tail.push(P.sprite(L.trim()));
		}
		// Two steps under the umbrella, including the passing and landing poses.
		S.walker = [];
		for (k = 0; k < 8; k++) { S.walker.push(walker(P, k)); }
	}
	function flame(L, k) {
		var x, h;
		for (x = -8; x <= 8; x += 2) {
			h = 2 + ((x + k * 3 + 16) % 5 === 0 ? 1 : 0) + (Math.abs(x) < 4 ? 1 : 0);
			L.rect(KX + x, KY + 4 - h, 1, h, 0x3a6aff); L.px(KX + x, KY + 4 - h, 0x8ac0ff);
			if (Math.abs(x) < 6) { L.px(KX + x, KY + 3, 0xd8f0ff); }
		}
	}
	function catSprite(P, look, ear) {
		var L = P.layer(292, 52, 24, 22), x = 304, y = 72;
		A.solid(L, CAT, function (Q) {
			// haunch and body, sitting side on, facing left
			Q.ellipse(x + 3, y - 4, 5.5, 4.5, 1); Q.poly([x - 3, y - 2, x - 2, y - 10, x + 3, y - 11, x + 6, y - 5, x + 8, y], 1);
			Q.rect(x - 3, y - 3, 11, 3, 1);
			// head: in profile looking along the street, or turned to us
			if (look) { Q.circle(x - 1, y - 13, 3.6, 1); Q.poly([x - 4, y - 15, x - 4, y - 19, x - 1.5, y - 16], 1); Q.poly([x + 2, y - 15, x + 2.5, y - 19, x - 0.5, y - 16], 1); }
			else { Q.circle(x - 1, y - 13, 3.4, 1); Q.poly([x - 4.5, y - 13, x - 6, y - 12, x - 4, y - 11], 1); Q.poly([x, y - 15, x + 1, y - 19 + ear, x + 2.5, y - 15], 1); Q.poly([x - 3, y - 15, x - 3.5, y - 19, x - 1, y - 16], 1); }
		}, { hi: 1, lo: 1, light: 1 });
		// the warm light of the room behind it along its back, its eyes
		L.edge(1, 0, 0xc8905a, 0.8);
		if (look) { L.px(x - 3, y - 13, 0xc8d060); L.px(x + 1, y - 13, 0xc8d060); L.px(x - 1, y - 11, 0x8a5a5a); }
		else { L.px(x - 4, y - 13, 0xc8d060); }
		L.rect(x - 3, y - 1, 3, 1, CAT[2]);
		return P.sprite(L.trim());
	}
	// The planted foot moves back two pixels per frame, matching the walk past the window.
	var WALK_FOOT = [4, 2, 0, -2, -4, -2, 1, 3], WALK_LIFT = [0, 0, 0, 0, 0, 2, 3, 1];
	function walker(P, step) {
		var L = P.layer(0, 70, 30, 52), x = 14, y = 116, other = (step + 4) % 8, nx = WALK_FOOT[step], fx = WALK_FOOT[other], nl = WALK_LIFT[step], fl = WALK_LIFT[other], bob = (step % 4 === 2) ? -1 : 0;
		A.person(L, { head: [x + 1, y - 27 + bob], sh: [x, y - 23 + bob], hip: [x, y - 13 + bob], face: 1,
			armN: [x + 2, y - 18 + bob, x + 4, y - 21 + bob], armF: [x - 1 + nx * 0.3, y - 18 + bob, x - 1 + nx * 0.65, y - 14 + bob],
			legN: [x + nx * 0.5 + nl, y - 7 - nl * 0.5, x + nx, y - nl], legF: [x + fx * 0.5 + fl, y - 7 - fl * 0.5, x + fx, y - fl] },
			{ skin: [0x8a5a48, 0xc08a68, 0xe0aa84], top: [0x1e3a4a, 0x2e5a6a, 0x4a7a8a], bottom: [0x1a1c22, 0x2a2c34, 0x3e404a], sleeve: 1, trouser: 1, shoe: [0x1a1414, 0x3a2a24, 0x5a4434], hair: [0x2a1a14, 0x4a3024, 0x6a4a34], style: "short", size: 2.4, light: 1 });
		// the umbrella: its shaft from the hand, a yellow dome with ribs and points
		L.line(x + 4, y - 21 + bob, x + 3, y - 33 + bob, 0x2a2420);
		// the canopy on a layer of its own, its underside cut flat, then laid over the walker and the shaft
		var C = P.layer(0, 70, 30, 52);
		A.solid(C, [0x9a7a1a, 0xe8b830, 0xfff0a0], function (Q) { Q.ellipse(x + 3, y - 32 + bob, 11, 5, 1); Q.rect(x - 8, y - 32 + bob, 23, 2, 1); }, { hi: 1, lo: 1 });
		C.eraser = true; C.rect(x - 9, y - 30 + bob, 25, 4, 1); C.eraser = false;
		L.put(C);
		L.px(x - 8, y - 31 + bob, 0x6a5010); L.px(x + 14, y - 31 + bob, 0x6a5010); L.px(x + 3, y - 31 + bob, 0x6a5010);
		L.line(x + 3, y - 37 + bob, x + 3, y - 38 + bob, 0x2a2420);
		return P.sprite(L);
	}

	// ---------------------------------------------------------------- the light of the flame on the kettle
	function lights(P, S) {
		S.flameLt = P.light({ col: 0x7aa0ff, k: 0.3, levels: 2 }, function (Q) {
			Q.glow(KX, KY - 2, 26, 12, 0xffffff, 1, 1.4);
			Q.each(function (px, py, c) { var v = (c >> 16 & 255) / 255 * 2, m = Math.round(v); return PX.rgb(m * 127, m * 127, m * 127); });
		});
	}

	// ---------------------------------------------------------------- the running scene
	function start(R, S) {
		var rain = FX.rain(R, { n: 70, col: 0xd8e0e0, far: 0xb0bcbc, z: Z_POST, x0: GX0 - 10, x1: GX1 + 20, y0: GY0 - 10, y1: GY1, slant: 0.12, speed: 170, len: 5, ground: function () { return 127; }, splash: 0xe0e8e8 });
		var heavy = FX.rain(R, { n: 50, col: 0xc8d2d2, far: 0xa8b4b4, z: Z_POST, x0: GX0 - 10, x1: GX1 + 20, y0: GY0 - 10, y1: GY1, slant: 0.2, speed: 220, len: 7 });
		var pane = beads(R, { x: GX0, y: GY0, w: GX1 - GX0, h: GY1 - GY0, n: 30, col: 0xf4f6f0, trail: 0x8a9c9e, zmax: Z_POST });
		var rings = FX.rings(R, { col: 0xe8eeec, z: Z_PUDDLE, flat: 0.25 });
		// steam: thin wisps from the spout all the time, curling in the warm air, and a plume when it boils
		var curlT = 0, curl = { at: function (x) { return Math.sin(curlT * 1.4 + x * 0.35) * 0.45; } };
		var wOpt = { x: KX - 30, y: KY - 26, rate: 3, rise: 9, drift: -2, spread: 1, life: 3.2, r0: 0.9, r1: 2.2, table: R.tint(0xffffff, 0.9), z: Z_FRONT + 4, wind: curl };
		var wisps = FX.puffs(R, wOpt);
		var sOpt = { x: KX - 30, y: KY - 26, rate: 0, rise: 11, wind: curl, drift: -4, spread: 1.5, life: 3.4, r0: 0.8, r1: 4, table: R.tint(0xffffff, 0.55), z: Z_FRONT + 4 };
		var steam = FX.puffs(R, sOpt);
		var lOpt = { x: KX, y: KY - 26, rate: 0, rise: 12, drift: 1, spread: 10, life: 1.6, r0: 0.8, r1: 3.2, table: R.tint(0xffffff, 0.5), z: Z_FRONT + 4 };
		var lidSteam = FX.puffs(R, lOpt);
		// smoke from the chimney over the road, leaning in the wind; the gutter dripping at its end
		var smoke = FX.puffs(R, { x: S.chimney[0] + 6, y: S.chimney[1] + 1, rate: 1.6, rise: 1.4, drift: 9, spread: 2, life: 4, r0: 1, r1: 4, table: R.tint(0xc4cccc, 0.5), z: Z_POST });
		var gut = -1, gutV = 0, gutDue = R.every(0.7, 2.2), gutSplash = 0;
		// the drip at the end of the awning: it gathers, swells, lets go and falls into the puddle
		var drip = 0, dripT = 1.5 + R.rnd() * 2, fall = -1, fallV = 0, dripC = R.col(0xf4f8f6), dripD = R.col(0xb8c8c8);
		// the kettle: 0 simmering, 1 coming to the boil, 2 boiling, 3 calming
		var kp = 0, kt = 0, kwait = 12 + R.rnd() * 8;
		// the passer-by, the cat, the moth, the squall, the light upstairs
		var walk = -1, wdir = 1, walkDue = R.every(14, 30), catLook = 0, lookDue = R.every(5, 12), earT = 0, earDue = R.every(6, 14), tailP = 0;
		var sq = -1, sqDue = R.every(45, 80), upT = -1, upDue = R.every(50, 100), rainRing = R.every(0.3, 0.9);
		var mothA = 0, mothDash = 0, dashDue = R.every(2, 5), mothC = R.col(0xfff4dc), mothW = R.col(0xd8c8a4);
		var secC = R.col(0xd83030), oWalk = { z: Z_STREET, flip: false }, oCat = { z: Z_POST }, oKet = { z: Z_FRONT + 3 }, oFlame = { z: Z_COUNTER + 1 };
		var flick = 0, fk = 0, fr = 0, gapC = R.col(0x3a0e0c);
		return function (dt, t) {
			var k, x, y, u, f, a;
			// ---- outside: the squall and the light upstairs
			if (sq < 0 && sqDue(dt)) { sq = 0; }
			if (upT < 0 && upDue(dt)) { upT = 0; }
			if (upT >= 0) { upT += dt; u = upT < 0.4 ? 0 : upT < 14 ? 1 : 0; if (upT > 14) { upT = -1; } if (u) { R.fade(S.upLit, 1); } }
			// the cat over the road: looks about, flicks an ear, its tail swinging slowly
			if (lookDue(dt)) { catLook = catLook ? 0 : 1; }
			if (earT <= 0 && earDue(dt)) { earT = 0.3; }
			if (earT > 0) { earT -= dt; }
			f = catLook + (earT > 0 && !catLook ? 2 : 0); R.spr(S.cat[f], S.cat[f].x, S.cat[f].y, oCat);
			tailP += dt;
			f = Math.sin(tailP * 0.9) + 0.4 * Math.sin(tailP * 2.3);
			k = f > 0.5 ? 2 : f < -0.5 ? 0 : 1;
			R.spr(S.tail[k], S.tail[k].x, S.tail[k].y, oCat);
			// someone walks past under an umbrella, now one way, now the other
			if (walk < 0 && R.life > 0 && walkDue(dt)) { walk = 0; wdir = R.rnd() < 0.5 ? 1 : -1; }
			if (walk >= 0) {
				walk += dt; x = wdir > 0 ? GX0 - 30 + walk * 17 : GX1 + 4 - walk * 17;
				if (wdir > 0 ? x > GX1 + 6 : x < GX0 - 34) { walk = -1; }
				else if (x + 30 > R.x0 && x < R.x1) { oWalk.flip = wdir < 0; f = Math.floor(walk * 17 / 2) % S.walker.length; R.spr(S.walker[f], Math.round(x), S.walker[f].y, oWalk); }
			}
			// rain rings in the puddles, while rain is falling
			if (R.life > 0 && rainRing(dt)) { if (R.rnd() < 0.6) { rings.add(206 + R.rnd() * 34, 125 + R.rnd() * 2, 3, 0.7); } else { rings.add(DRX - 5 + R.rnd() * 10, PDY + 1, 2, 0.5); } }
			// the drip: gathers at the corner of the awning (a pixel, two, a swelling bead), lets go and falls
			drip += dt;
			if (fall < 0) {
				f = drip / dripT;
				if (f > 0.15) { R.px(DRX, DRY, dripC, Z_POST); }
				if (f > 0.5) { R.px(DRX, DRY + 1, dripD, Z_POST); }
				if (f > 0.8) { R.px(DRX, DRY + 1, dripC, Z_POST); R.px(DRX, DRY + 2, dripC, Z_POST); R.px(DRX + 1, DRY + 2, dripD, Z_POST); }
				if (drip > dripT) { fall = DRY + 2; fallV = 10; drip = 0; dripT = 1.2 + R.rnd() * 3.6; }
			} else {
				fallV += dt * 300; fall += fallV * dt;
				if (fall >= PDY) { fall = -1; rings.add(DRX, PDY + 1, 6, 1.1); }
				else { R.px(DRX, fall, dripC, Z_POST); R.px(DRX, fall - 1, dripD, Z_POST); }
			}
			if (gut < 0 && gutDue(dt)) { gut = S.gutter[1] + 1; gutV = 20; }
			if (gut >= 0) { gutV += dt * 300; gut += gutV * dt; if (gut >= 115) { gut = -1; gutSplash = 0.16; } else { R.px(S.gutter[0], gut, dripC, Z_POST); } }
			if (gutSplash > 0) { gutSplash -= dt; R.px(S.gutter[0] - 1 - (gutSplash < 0.08 ? 1 : 0), 115, dripC, Z_POST); R.px(S.gutter[0] + 1 + (gutSplash < 0.08 ? 1 : 0), 115, dripC, Z_POST); }
			R.px(S.gutter[0], S.gutter[1] + 1, dripD, Z_POST);
			smoke.draw(dt);
			rings.draw(dt);
			rain.draw(dt);
			// a squall: the street goes greyer and the rain comes down harder for a while, then it clears
			if (sq >= 0) {
				sq += dt; u = sq < 3 ? sq / 3 : sq < 11 ? 1 : 1 - (sq - 11) / 4;
				if (sq > 15) { sq = -1; }
				else { heavy.draw(dt); R.lit(S.squall, PX.ease.io(clamp(u, 0, 1))); }
			}
			pane.draw(dt);
			// ---- inside: the clock's second hand ticks round
			a = Math.floor(t + 23) % 60 / 60 * 6.2832;
			R.line(CX, CY, CX + Math.sin(a) * 6, CY - Math.cos(a) * 6, secC);
			// the moth round the lamp: lazy loops and a dart now and then, wings beating
			mothA += dt * (1.6 + mothDash * 3);
			if (mothDash > 0) { mothDash -= dt; } else if (dashDue(dt)) { mothDash = 0.6; }
			x = LX + Math.sin(mothA) * 15 + Math.sin(mothA * 2.7) * 4; y = LY + 9 + Math.cos(mothA * 1.3) * 5 + Math.sin(mothA * 3.1) * 2;
			R.px(x, y, mothC);
			if ((t * 14 | 0) % 2) { R.px(x - 1, y - 1, mothW); R.px(x + 1, y - 1, mothW); } else { R.px(x - 1, y, mothW); R.px(x + 1, y, mothW); }
			// ---- the kettle: simmering, then up to the boil (more steam, the lid rattling), then it calms again
			kt += dt;
			if (kp === 0 && kt > kwait) { kp = 1; kt = 0; }
			else if (kp === 1 && kt > 5) { kp = 2; kt = 0; }
			else if (kp === 2 && kt > 4) { kp = 3; kt = 0; }
			else if (kp === 3 && kt > 6) { kp = 0; kt = 0; kwait = 16 + R.rnd() * 12; }
			u = kp === 0 ? 0 : kp === 1 ? PX.ease.io(kt / 5) : kp === 2 ? 1 : 1 - PX.ease.io(kt / 6);
			sOpt.rate = u * 8; sOpt.rise = 9 + u * 10; sOpt.r1 = 4 + u * 3; wOpt.rise = 9 + u * 6; curlT += dt;
			lOpt.rate = kp === 2 ? 5 : kp === 1 && kt > 3.5 ? 2 : 0;
			// the flame: a flicker of three shapes, its blue on the kettle's underside
			fk += dt; if (fk > 0.11) { fk = 0; fr = (fr + 1 + (R.rnd() * 2 | 0)) % 3; flick = 0.7 + R.rnd() * 0.3; }
			R.lit(S.flameLt, flick);
			R.spr(S.flame[fr], S.flame[fr].x, S.flame[fr].y, oFlame);
			y = S.lid.y;
			if (kp === 2 && (t * 11 | 0) % 3 !== 0) { y -= 1; R.hl(KX - 7, KX + 7, KY - 25, gapC); }
			R.spr(S.lid, S.lid.x, y, oKet);
			wisps.draw(dt);
			steam.draw(dt);
			lidSteam.draw(dt);
		};
	}

	PX.scene({
		id: "kitchen", name: "The Kitchen Window", bg: 0x2a1c12, focus: [0.5, 0.5], tall: 0.5,
		palette: { keys: [0xe0b872, 0xd6aa66, 0xcc9e5e, 0xc09256, 0xb2864e, 0xa27846, 0x926a3e, 0x825c36, 0x724f2e, 0x624327, 0xc4402c, 0xf2805c, 0x3a6aff, 0x8ac0ff, 0xd8f0ff, 0xe8b830, 0xd83030, 0xf4f6f0, 0xfffae8, 0x1a1a20, 0xa84a3c, 0xe2d8c0], size: 72 },
		paint: [outside, wall, counter, glow, things, lamp, sprites, lights],
		start: start
	});
})();
