/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The CRT Repair Shop. Evening in a small, crammed television repair shop: shelves of old sets and radios,
   each showing its own picture and throwing its own colour, a workbench under a warm lamp with an oscilloscope and a
   soldering iron, a wall of clocks, and the street at dusk through the shop window behind its reversed letters. A
   ginger tabby sleeps on the warm set on the bench. Every half minute or so that set's picture starts to roll; the
   technician reaches over and turns the dial until it holds, then sits back. The cat does not care. Keep this
   Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, clamp = PX.clamp, Surface = PX.Surface, BAYER = PX.BAYER;
	// the wall's foot; the bench (back edge of its top, front edge, foot of the apron, its ends)
	var WALLB = 238, BT = 176, BF = 188, BA = 197, BX0 = 124, BX1 = 398;
	// the set on the bench: its cabinet, and the knob that holds the picture
	var TX0 = 218, TY0 = 132, TX1 = 272, TY1 = 180, KX = 265, KY = 155, CKY = 144;
	// the mouth of the bench lamp and the way it points
	var LX = 300, LY = 107, LDX = -0.23, LDY = 0.973;
	// the shop window: the glass, the bar across it
	var WX0 = 6, WX1 = 116, WY0 = 24, WY1 = 170, WT = 50;
	// depths: outside far to near, the glass, then the shop far to near
	var Z_SKY = 1, Z_OUT = 2, Z_OUTN = 3, Z_PASS = 4, Z_GLASS = 6, Z_NEON = 7, Z_WALL = 10, Z_SHELF = 12, Z_SCR = 13, Z_SET = 14;
	var Z_FLOOR = 16, Z_UNDER = 18, Z_BENCH = 20, Z_BOBJ = 22, Z_TVSCR = 23, Z_TV = 24, Z_OBJ = 26, Z_CSCR = 27, Z_CONSOLE = 28, Z_FRONT = 40;
	// the screens: x, y, w, h, depth, corner rounding
	var SCR = {
		cartoon: [222, 42, 17, 13, Z_SCR, 2],
		test: [258, 42, 22, 16, Z_SCR, 1],
		stat: [134, 87, 24, 18, Z_SCR, 2],
		weather: [414, 41, 26, 19, Z_SCR, 1],
		western: [413, 148, 38, 27, Z_CSCR, 2],
		bench: [223, 137, 34, 27, Z_TVSCR, 2]
	};
	var BAR = 6;
	// test card colours (also the accents elsewhere: the calendar's red, the scope's green)
	var BARS = [0xe8e4d8, 0xe0c040, 0x40b8c8, 0x58b050, 0xb04898, 0xc83c34, 0x3050b0];

	// ---------------------------------------------------------------- small helpers
	// A.solid given a box just big enough for the shape: draw() is first run against a stand-in that only measures what
	// it would paint (rect, circle, ellipse, poly, blobs, line, curve).
	function solid(S, cols, draw, o) {
		var b = [1e9, 1e9, -1e9, -1e9], q = {}, k;
		function grow(x, y) { if (x < b[0]) { b[0] = x; } if (y < b[1]) { b[1] = y; } if (x > b[2]) { b[2] = x; } if (y > b[3]) { b[3] = y; } }
		draw({
			rect: function (x, y, w, h) { grow(x, y); grow(x + w, y + h); },
			px: function (x, y) { grow(x, y); grow(x + 1, y + 1); },
			circle: function (x, y, r) { grow(x - r, y - r); grow(x + r, y + r); },
			ellipse: function (x, y, rx, ry) { grow(x - rx, y - ry); grow(x + rx, y + ry); },
			line: function (x0, y0, x1, y1) { grow(x0, y0); grow(x1, y1); },
			curve: function (p) { for (k = 0; k < p.length; k += 2) { grow(p[k] - 3, p[k + 1] - 3); grow(p[k] + 3, p[k + 1] + 3); } },
			poly: function (p) { for (k = 0; k < p.length; k += 2) { grow(p[k], p[k + 1]); } },
			blobs: function (l) { for (k = 0; k < l.length; k++) { grow(l[k][0] - l[k][2], l[k][1] - (l[k][3] || l[k][2])); grow(l[k][0] + l[k][2], l[k][1] + (l[k][3] || l[k][2])); } }
		});
		o = o || {};
		for (k in o) { if (o.hasOwnProperty(k)) { q[k] = o[k]; } }
		if (!q.w) { q.x = Math.floor(b[0]) - 3; q.y = Math.floor(b[1]) - 3; q.w = Math.ceil(b[2] - b[0]) + 8; q.h = Math.ceil(b[3] - b[1]) + 8; }
		return A.solid(S, cols, draw, q);
	}
	// a rectangle with its corners cut (r: 0, 1 or 2)
	function rbox(L, x, y, w, h, r, col) {
		if (!r) { L.rect(x, y, w, h, col); return; }
		L.rect(x + r, y, w - 2 * r, h, col); L.rect(x, y + r, w, h - 2 * r, col);
		if (r > 1) { L.px(x + 1, y + 1, col); L.px(x + w - 2, y + 1, col); L.px(x + 1, y + h - 2, col); L.px(x + w - 2, y + h - 2, col); }
	}
	// a light amount 0..1 as one of n steps, with a narrow ordered dither where one step gives way to the next
	function stepOf(a, px, py, n) { return clamp(Math.round(a * n + (BAYER[(px & 3) | (py & 3) << 2] / 15 - 0.5) * 0.2), 0, n); }
	// a shadow or a wash in flat colour (the kit's own soft edge would dither the whole area)
	function shade(P, pts, col, a) { var k = P.dith; P.dith = 0.01; P.shade(pts, col, a); P.dith = k; }
	function wash(P, x, y, w, h, col, a0, a1) { var k = P.dith; P.dith = 0.01; P.wash(x, y, w, h, col, a0, a1); P.dith = k; }
	// light or a tint in a soft round pool, in n clean steps: flat colour with a narrow ordered dither where one step meets
	// the next (a soft glow would leave the whole box dithered). test(x, y): false leaves a pixel alone.
	// a light amount as one of n flat steps; where a pixel's step is above any of its four neighbours', every other
	// pixel takes the step below: a one-pixel dithered seam and nothing wider
	function stepAt(a, n) { return clamp(Math.floor(a * n + 0.5), 0, n); }
	function seam(amt, x, y, n) {
		var s = stepAt(amt(x, y), n), m;
		if (!s || ((x + y) & 1)) { return s; }
		m = Math.min(stepAt(amt(x + 1, y), n), stepAt(amt(x - 1, y), n), stepAt(amt(x, y + 1), n), stepAt(amt(x, y - 1), n));
		return m < s ? s - 1 : s;
	}
	function pool(P, cx, cy, rx, ry, col, k, n, pow, test) {
		function amt(x, y) { var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy; return d >= 1 ? 0 : Math.pow(1 - Math.sqrt(d), pow || 1.4); }
		P.each(function (x, y, c) {
			var s;
			if (test && !test(x, y)) { return -1; }
			s = seam(amt, x, y, n);
			return s ? mix(c, col, k * s / n) : -1;
		}, cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);
	}
	// how much of the bench lamp reaches a point: a cone down onto the bench, and a little spill round the shade
	function lampAmt(px, py) {
		var vx = px - LX, vy = py - LY, d = Math.sqrt(vx * vx + vy * vy) || 1, c = (vx * LDX + vy * LDY) / d;
		var cone = clamp((c - 0.36) / 0.44, 0, 1), fall = clamp(1 - d / 165, 0, 1), g = clamp(1 - d / 44, 0, 1);
		return Math.max(cone * Math.pow(fall, 0.75), g * g * 0.7);
	}
	// mirrored text, as letters painted on the outside of the glass read from inside
	function backwards(P, str, x, y, col, size, edge) {
		var w = str.length * 4 * size + 2, L = P.layer(x - 1, y - 1, w, 5 * size + 2);
		L.text(str, x, y, col, size);
		if (edge != null) { L.outline(edge, 1); }
		L.flipX();
		P.put(L);
	}

	// ---------------------------------------------------------------- outside: the street at dusk through the window
	function outside(P, S) {
		var gw = WX1 - WX0, x, y, k, h;
		P.z = Z_SKY;
		P.grad(WX0, WY0, gw, 100, [[0, 0x161c40], [0.45, 0x2a2e62], [0.8, 0x584a7a], [1, 0x86607e]]);
		P.px(28, 31, 0x7a86b8); P.px(90, 36, 0xa8b0d8); P.px(58, 28, 0x6a76a8);
		// a thin moon
		P.circle(100, 40, 4, 0xe8e2c8); P.circle(98.6, 39.2, 3.6, 0x1c2246);
		P.z = Z_OUT;
		// across the street: a terrace of shops with flats over them, dark against the last of the light
		P.poly([WX0, 86, 26, 86, 26, 76, 48, 76, 48, 68, 66, 60, 84, 68, 84, 80, WX1, 80, WX1, 150, WX0, 150], 0x26284a);
		P.rect(32, 70, 4, 7, 0x26284a); P.rect(31, 69, 6, 1, 0x3a3a62); P.rect(96, 73, 5, 8, 0x26284a); P.rect(95, 72, 7, 1, 0x3a3a62);
		P.line(48, 68, 66, 60, 0x4a4672); P.line(66, 60, 84, 68, 0x34345a); P.rect(WX0, 86, 20, 1, 0x3a3a62); P.rect(84, 80, WX1 - 84, 1, 0x3a3a62);
		// windows upstairs: two lit, one blue with a television
		for (k = 0; k < 6; k++) {
			x = 12 + k * 17; y = k === 2 || k === 3 ? 84 : 92;
			P.rect(x, y, 7, 10, 0x181a30);
			if (k === 1 || k === 4) { P.rect(x + 1, y + 1, 5, 8, 0xd8a060); P.rect(x + 1, y + 1, 5, 3, 0xe8bc7a); P.rect(x + 3, y + 1, 1, 8, 0x8a5a3a); }
			else if (k === 3) { P.rect(x + 1, y + 1, 5, 8, 0x6a86c0); P.rect(x + 1, y + 6, 5, 3, 0x4a5a90); }
			P.rect(x - 1, y + 10, 9, 1, 0x3a3a5e);
		}
		P.rect(56, 72, 6, 7, 0x181a30); P.rect(57, 73, 4, 5, 0x3a3a60);
		// a launderette at street level, lit cold and white, its machines in a row
		P.rect(WX0, 116, gw, 3, 0x1e2038); P.rect(WX0, 119, gw, 27, 0x22243e);
		P.rect(22, 122, 56, 20, 0xa8c8d0); P.rect(22, 122, 56, 4, 0xc8e0e0);
		for (k = 0; k < 5; k++) { P.rect(25 + k * 11, 130, 9, 12, 0xdcdcd4); P.circle(29.5 + k * 11, 135.5, 2.6, 0x5a6a80); P.circle(29.5 + k * 11, 135.5, 1.6, 0x8aa4b8); }
		P.rect(22, 129, 56, 1, 0x8aa0aa);
		P.rect(84, 124, 14, 22, 0x14162a); P.rect(85, 125, 12, 9, 0x4a5a78);
		pool(P, 50, 147, 40, 7, 0xa8d0d8, 0.35, 3);
		// the far pavement, the kerb, the road, our own pavement at the bottom of the glass
		P.z = Z_OUTN;
		P.rect(WX0, 146, gw, 5, 0x4a4a6a); P.rect(WX0, 146, gw, 1, 0x5e5e80);
		P.rect(WX0, 151, gw, 1, 0x7a7a94); P.rect(WX0, 152, gw, 1, 0x26283e);
		P.rect(WX0, 153, gw, 13, function (px, py) { return mix(0x2a2c44, 0x22243a, (py - 153) / 13); });
		for (x = WX0 + 4; x < WX1; x += 16) { P.rect(x, 159, 6, 1, 0x56566e); }
		P.rect(WX0, 166, gw, WY1 - 166, 0x40425e); P.rect(WX0, 166, gw, 1, 0x5a5c78);
		// a parked car
		solid(P, [0x14162a, 0x1e2036, 0x34364e], function (L) { L.poly([12, 163, 14, 157, 22, 156, 27, 151, 42, 151, 47, 156, 56, 157, 57, 163], 1); }, { hi: 1, lo: 1 });
		P.rect(28, 152, 6, 4, 0x4a5276); P.rect(36, 152, 6, 4, 0x4a5276); P.rect(28, 152, 6, 1, 0x7a80a8);
		P.circle(19, 163, 2.6, 0x0c0c16); P.circle(50, 163, 2.6, 0x0c0c16); P.px(56, 159, 0xc83c34);
		// the street lamp on the far pavement, just come on
		P.z = Z_OUTN;
		pool(P, 92, 72, 16, 18, 0xf09868, 0.4, 3, 1.6);
		pool(P, 92, 149, 20, 4, 0xf0a070, 0.45, 2);
		P.rect(92, 74, 2, 74, 0x1a1a2c); P.rect(92, 74, 1, 74, 0x3a3450); P.rect(90, 146, 6, 2, 0x1a1a2c);
		P.rect(86, 70, 12, 2, 0x1a1a2c); P.rect(87, 72, 10, 2, 0xffd0a0); P.rect(88, 72, 8, 1, 0xfff0d0);
		S.streetLamp = [92, 73];
		// the whole view a little hazed toward the dusk
		wash(P, WX0, 60, gw, WY1 - 60, 0x34345e, 0.12, 0.22);
	}

	// ---------------------------------------------------------------- the shop: walls, window frame, ceiling
	function wallCol(px, py) { return mix(mix(0x26342f, 0x1c2624, clamp((py - 20) / 210, 0, 1)), 0x1a1e22, clamp((px - 150) / 330, 0, 0.35)); }
	function room(P, S) {
		var top = P.top, x, y, k, ceil = -78;
		P.z = Z_WALL;
		P.rect(0, top, 480, WALLB - top, function (px, py) {
			if (px >= WX0 && px < WX1 && py >= WY0 && py < WY1) { return -1; }
			return wallCol(px, py);
		});
		P.grain(0.05, 9, 6, 3, 0, top, 480, WALLB - top);
		// a dado of boards below the shelves
		A.planks(P, 0, 196, 480, WALLB - 196, { size: 4, dir: "v", cols: [0x1e1c18, 0x22201a, 0x1a1a16], gap: 0x121210, len: 300, seed: 5 });
		P.rect(0, 194, 480, 2, 0x2e2a22); P.rect(0, 194, 480, 1, 0x3e382c);
		// the ceiling, a beam, a pipe and a dead lamp for tall frames
		if (top < ceil) {
			P.rect(0, top, 480, ceil - top, function (px, py) { return mix(0x1c2220, 0x101414, clamp((ceil - py) / 60, 0, 1)); });
			A.planks(P, 0, top, 480, ceil - top - 6, { size: 7, cols: [0x1a1e1c, 0x1e2220, 0x181c1a], gap: 0x0e1010, len: 120, seed: 9 });
			P.rect(0, ceil - 6, 480, 6, 0x2a2420); P.rect(0, ceil - 6, 480, 1, 0x3e342a); P.rect(0, ceil - 1, 480, 1, 0x141010);
			P.rect(0, ceil + 4, 480, 3, 0x3a3e3a); P.rect(0, ceil + 4, 480, 1, 0x5a605a); for (x = 40; x < 480; x += 90) { P.rect(x, ceil + 2, 3, 7, 0x2a2e2a); }
			// an enamel shade on a cord, its bulb gone
			P.line(250, ceil, 250, ceil + 26, 0x0e0e0e);
			solid(P, [0x1e3028, 0x2e4a3e, 0x4a6a5a], function (L) { L.poly([240, ceil + 34, 244, ceil + 27, 256, ceil + 27, 260, ceil + 34], 1); }, { hi: 1, lo: 1, light: 1 });
			P.rect(240, ceil + 34, 20, 1, 0x101614); P.rect(248, ceil + 25, 4, 3, 0x3a3020);
		}
		// the window frame: dark painted wood, its inner edges catching the blue from outside
		P.rect(0, 18, WX0, WY1 - 18 + 2, 0x1e1a16); P.rect(WX1, 18, 8, WY1 - 18 + 2, 0x241e18);
		P.rect(0, 18, 124, WY0 - 18, 0x241e18); P.rect(0, 18, 124, 1, 0x3a3226);
		P.rect(WX0, WT, WX1 - WX0, 4, 0x241e18); P.rect(WX0, WT + 4, WX1 - WX0, 1, 0x3a4058); P.rect(WX0, WT - 1, WX1 - WX0, 1, 0x141210);
		P.rect(WX0 - 1, WY0, 1, WY1 - WY0, 0x3a4260); P.rect(WX1, WY0, 1, WY1 - WY0, 0x2e3450); P.rect(WX0, WY0 - 1, WX1 - WX0, 1, 0x3a4260);
		P.rect(59, WY0, 3, WT - WY0, 0x241e18); P.rect(59, WY0, 1, WT - WY0, 0x3a4260);
		// the deep sill, and the wall under the window
		P.rect(0, WY1, 126, 4, 0x4a3e30); P.rect(0, WY1, 126, 1, 0x6a5a48); P.rect(0, WY1 + 4, 126, 3, 0x2a221a); P.rect(0, WY1 + 7, 126, 1, 0x141010);
		// the light from the street on the sill
		pool(P, 60, WY1 + 1, 60, 6, 0x6a78a8, 0.5, 3, 1.2);
		// letters on the glass, back to front from in here
		backwards(P, "REPAIRS", 33, 60, 0xd0a048, 2, 0x4a3018);
		backwards(P, "TELEVISION", 41, 74, 0xc89440, 1);
		P.rect(30, 82, 62, 1, 0xa87a38);
		P.depth(28, 58, 70, 26, function (px, py) { var c = P.get(px, py); return c === 0xd0a048 || c === 0xc89440 || c === 0xa87a38 || c === 0x4a3018 ? Z_GLASS : -1; });
		// a cactus and a stack of manuals on the sill
		solid(P, [0x5a2a1c, 0x8a4a2e, 0xb06a40], function (L) { L.poly([12, WY1 - 9, 22, WY1 - 9, 21, WY1, 13, WY1], 1); }, { hi: 1, lo: 1 });
		solid(P, [0x1e3a28, 0x2e5a38, 0x4a7a4a], function (L) { L.ellipse(17, WY1 - 15, 3.4, 6.5, 1); L.ellipse(13, WY1 - 16, 1.6, 3, 1); L.rect(12, WY1 - 18, 2, 4, 1); }, { hi: 1, lo: 1, light: 1 });
		P.px(17, WY1 - 21, 0xe87a9a); P.px(16, WY1 - 21, 0xc85a7a);
		P.rect(98, WY1 - 6, 18, 3, 0x6a3a2a); P.rect(99, WY1 - 9, 16, 3, 0x2e4a5a); P.rect(97, WY1 - 12, 17, 3, 0x8a7a50); P.rect(98, WY1 - 6, 18, 1, 0x8a5a3a); P.rect(99, WY1 - 9, 16, 1, 0x4a6a7a); P.rect(97, WY1 - 12, 17, 1, 0xb0a070);
	}
	// the neon OPEN sign hanging in the window, seen from behind
	function neon(P, S) {
		var x0 = 66, y0 = 118, k, x, pts = [];
		P.z = Z_NEON;
		P.line(70, WT + 4, 70, y0 - 2, 0x2a2420); P.line(106, WT + 4, 106, y0 - 2, 0x2a2420);
		pool(P, 88, y0 + 6, 26, 12, 0xff5a7a, 0.3, 2, 2.2);
		P.rect(x0, y0 - 2, 44, 1, 0x1a1418); P.rect(x0, y0 + 13, 44, 1, 0x1a1418); P.rect(x0, y0 - 2, 1, 16, 0x1a1418); P.rect(x0 + 43, y0 - 2, 1, 16, 0x1a1418);
		// the letters back to front: N, E, P, O
		function tube(x1, y1, x2, y2) { P.line(x1, y1, x2, y2, 0xffb4c4); pts.push(x1, y1, x2, y2); }
		x = x0 + 3;
		tube(x, y0 + 1, x, y0 + 10); tube(x + 6, y0 + 1, x + 6, y0 + 10); tube(x, y0 + 10, x + 6, y0 + 1);
		x += 10;
		tube(x + 6, y0 + 1, x + 6, y0 + 10); tube(x, y0 + 1, x + 6, y0 + 1); tube(x + 1, y0 + 5, x + 6, y0 + 5); tube(x, y0 + 10, x + 6, y0 + 10);
		x += 10;
		tube(x + 6, y0 + 1, x + 6, y0 + 10); tube(x + 1, y0 + 1, x + 6, y0 + 1); tube(x + 1, y0 + 6, x + 6, y0 + 6); tube(x, y0 + 2, x, y0 + 5);
		x += 10;
		tube(x + 1, y0 + 1, x + 5, y0 + 1); tube(x + 1, y0 + 10, x + 5, y0 + 10); tube(x, y0 + 2, x, y0 + 9); tube(x + 6, y0 + 2, x + 6, y0 + 9);
		// the dark side of each tube
		for (k = 0; k < pts.length; k += 4) { P.line(pts[k] + 1, pts[k + 1] + 1, pts[k + 2] + 1, pts[k + 3] + 1, 0x8a2a4a, 1, 0.6); }
		for (k = 0; k < pts.length; k += 4) { P.line(pts[k], pts[k + 1], pts[k + 2], pts[k + 3], 0xff7c9c); }
		S.neonBox = [x0 + 1, y0, 42, 12];
	}

	// ---------------------------------------------------------------- shelves, sets and radios
	// a cabinet with a screen in it: wood is [shade, mid, light]; face is the colour round the glass
	function cabinet(P, x, y, w, h, wood, r) { solid(P, wood, function (L) { rbox(L, x, y, w, h, r || 1, 1); }, { hi: 1, lo: 2, light: 1 }); }
	function glass(P, name, col) {
		var s = SCR[name], keep = P.z;
		P.z = s[4];
		rbox(P, s[0], s[1], s[2], s[3], s[5], col);
		P.z = keep;
	}
	function knob(P, x, y, r, cols) { solid(P, cols, function (L) { L.circle(x, y, r, 1); }, { hi: 1, lo: 1, light: 1 }); }
	function shelves(P, S) {
		var top = P.top, x, k, y;
		P.z = Z_SHELF;
		// shelf boards: a long one high up, one over the bench, one on the left, and the uprights
		function board(x0, y0, w) { P.rect(x0, y0, w, 4, 0x3a2c20); P.rect(x0, y0, w, 1, 0x5a4430); P.rect(x0, y0 + 4, w, 1, 0x161210); shade(P, [x0, y0 + 5, x0 + w, y0 + 5, x0 + w, y0 + 9, x0, y0 + 9], 0x0c1010, 0.45); }
		board(124, 22, 356); board(212, 66, 268); board(124, 112, 90);
		if (top < -36) { board(124, -36, 356); }
		P.rect(210, 22, 4, 94, 0x2e2418); P.rect(210, 22, 1, 94, 0x4a3a28); P.rect(400, 22, 4, 114, 0x2a2016); P.rect(400, 22, 1, 114, 0x403226);
		if (top < -36) { P.rect(210, -36, 4, 58, 0x2e2418); P.rect(400, -36, 4, 58, 0x2a2016); }
		// high up: sets nobody came back for, and boxes of spares
		P.z = Z_SET;
		deadSet(P, 130, 22, 40, 26, 0); deadSet(P, 176, 22, 30, 20, 1); box(P, 216, 22, 26, 14, 0); box(P, 244, 22, 20, 18, 1); deadSet(P, 268, 22, 44, 30, 2);
		box(P, 316, 22, 22, 12, 2); box(P, 318, 10, 18, 12, 1); deadSet(P, 342, 22, 34, 24, 3); box(P, 380, 22, 18, 16, 0); deadSet(P, 406, 22, 40, 28, 1); box(P, 450, 22, 28, 20, 2);
		if (top < -36) {
			box(P, 130, -36, 30, 20, 1); deadSet(P, 164, -36, 40, 28, 2); box(P, 220, -36, 24, 16, 0); box(P, 222, -52, 20, 16, 2); backOff(P, 250, -36, 38, 26);
			box(P, 292, -36, 40, 22, 1); deadSet(P, 338, -36, 46, 34, 3); box(P, 410, -36, 30, 18, 0); deadSet(P, 444, -36, 32, 22, 1);
			// rabbit ears on one, a coil of flex on a box, a dust sheet over the big console, cobwebs in the corners
			P.line(178, -64, 170, -78, 0x8a8a90); P.line(182, -64, 192, -77, 0x6a6a70); P.rect(177, -65, 7, 2, 0x2a2a2e); P.px(170, -78, 0xc8c8d0); P.px(192, -77, 0xc8c8d0);
			coil(P, 312, -58);
			dustSheet(P, 336, -36, 50, 36);
			cobweb(P, 214, -31, 1); cobweb(P, 400, -31, -1);
			tag(P, 296, -51, 0xd8d0b8); tag(P, 228, -45, 0xe8c8a0);
			if (top < -78) { P.rect(124, -78, 356, 1, 0x101414); }
		}
		// labels tied on the sets waiting to be collected
		tag(P, 300, 8, 0xd8d0b8); tag(P, 364, 10, 0xe8dcc0); tag(P, 196, 12, 0xd0c8a8);
		// over the bench: a round-screened portable showing a cartoon, a portable with the test card, two radios, valve boxes
		cabinet(P, 216, 36, 30, 30, [0x5a2a22, 0x8a3e2e, 0xb8604a], 2);
		P.rect(219, 39, 24, 19, 0xd8ccb0); P.rect(219, 39, 24, 1, 0xf0e6d0);
		glass(P, "cartoon", 0x9a9a90);
		P.rect(221, 60, 20, 3, 0x6a2e24); for (k = 0; k < 5; k++) { P.rect(222 + k * 4, 61, 2, 1, 0x3a1a14); }
		P.rect(218, 34, 2, 2, 0x8a8a8a); P.line(219, 34, 214, 24, 0x9a9a9a); P.line(243, 34, 250, 26, 0x9a9a9a);
		cabinet(P, 252, 36, 42, 30, [0x2e2e34, 0x4a4a54, 0x707078], 1);
		P.rect(255, 39, 28, 22, 0x1a1a1e);
		glass(P, "test", 0x8a8a88);
		P.rect(285, 40, 6, 22, 0x3a3a42); knob(P, 288, 44, 2, [0x14141a, 0x2a2a30, 0x8a8a92]); knob(P, 288, 51, 1.6, [0x14141a, 0x2a2a30, 0x8a8a92]); for (k = 0; k < 3; k++) { P.rect(286, 56 + k * 2, 4, 1, 0x1a1a20); }
		P.rect(268, 34, 8, 2, 0x5a5a62);
		S.dials = [radio(P, 298, 66, 40, 24, [0x4a2a18, 0x6e4228, 0x9a6438], 0)];
		bakelite(P, 342, 66, 30, 22);
		box(P, 376, 66, 22, 12, 0); box(P, 378, 54, 18, 12, 2);
		// the right hand case: the weather on a little set, a reel of cable
		cabinet(P, 408, 36, 38, 30, [0x5a5048, 0x8a7e70, 0xb0a698], 1);
		P.rect(411, 38, 32, 24, 0x2a2826);
		glass(P, "weather", 0x3a64b8);
		P.rect(434, 62, 8, 2, 0x3a3630);
		solid(P, [0x2a1a10, 0x5a3a20, 0x8a5a30], function (L) { L.circle(462, 55, 11, 1); }, { hi: 1, lo: 2, light: 1 });
		P.circle(462, 55, 8, 0x8a4a2a); for (k = 0; k < 4; k++) { P.ellipse(462, 55, 8 - k * 1.6, 8 - k * 1.6, k % 2 ? 0xa8603a : 0x7a3e22); } P.circle(462, 55, 2.4, 0x2a1a10);
		// on the left: a set showing nothing but snow, a radio with its magic eye
		cabinet(P, 128, 80, 38, 32, [0x3a3a2e, 0x5a5a48, 0x86866a], 2);
		P.rect(131, 84, 30, 24, 0x18181a);
		glass(P, "stat", 0x7a7a80);
		P.rect(160, 86, 4, 20, 0x2e2e26); knob(P, 162, 92, 1.6, [0x101010, 0x3a3a3a, 0x9a9a9a]); knob(P, 162, 99, 1.6, [0x101010, 0x3a3a3a, 0x9a9a9a]);
		S.dials.push(radio(P, 170, 112, 38, 22, [0x3a2418, 0x5a3a24, 0x86583a], 1));
	}
	// a set high on a shelf with its screen dark: a dull grey-green glass with the shop's lights in it
	function deadSet(P, x, by, w, h, kind) {
		var y = by - h, cols = [[0x2a2018, 0x3e3024, 0x5a4634], [0x262a2a, 0x3a4040, 0x56605e], [0x3a2a1e, 0x58402c, 0x7a5a40], [0x2a2622, 0x423c34, 0x5e564a]][kind];
		cabinet(P, x, y, w, h, cols, kind === 1 ? 2 : 1);
		rbox(P, x + 3, y + 3, Math.round(w * 0.62), h - 7, 2, 0x1a2220);
		P.rect(x + 5, y + 4, 4, 1, 0x3a4a48); P.px(x + 4, y + 5, 0x34403e);
		P.rect(x + Math.round(w * 0.7), y + 4, 2, 2, cols[0]); P.rect(x + Math.round(w * 0.7), y + 8, 2, 2, cols[0]);
		if (kind === 3) { P.line(x + 8, y, x + 2, y - 8, 0x5a5a5a); P.line(x + w - 8, y, x + w - 2, y - 9, 0x5a5a5a); }
	}
	// a set turned round with its back off: the chassis, a row of valves, the wires
	function backOff(P, x, by, w, h) {
		var y = by - h, k, vx;
		cabinet(P, x, y, w, h, [0x2a2018, 0x3e3024, 0x5a4634], 1);
		P.rect(x + 3, y + 3, w - 6, h - 6, 0x0e0c0a);
		P.rect(x + 3, y + h - 8, w - 6, 3, 0x5a5a5e); P.rect(x + 3, y + h - 8, w - 6, 1, 0x8a8a90);
		for (k = 0; k < 5; k++) {
			vx = x + 6 + k * 6;
			P.rect(vx, y + h - 16 + (k & 1) * 2, 3, 8 - (k & 1) * 2, 0x5a6066); P.rect(vx, y + h - 16 + (k & 1) * 2, 1, 7 - (k & 1) * 2, 0x9aa4aa);
			P.rect(vx, y + h - 17 + (k & 1) * 2, 3, 1, 0x2a2e32); P.rect(vx, y + h - 9, 3, 1, 0x3a2a1a);
		}
		P.rect(x + w - 10, y + 5, 6, 6, 0x3a3a3e); P.circle(x + w - 7, y + 8, 2, 0x6a5a4a);
		P.curve([x + 6, y + 6, x + 12, y + 10, x + 10, y + 14], 0x8a2a24, 1); P.curve([x + 14, y + 5, x + 20, y + 9, x + 24, y + 6], 0x2a4a8a, 1);
	}
	function dustSheet(P, x, by, w, h) {
		var y = by - h;
		solid(P, [0x6a6458, 0x9a9282, 0xc0b8a6], function (L) { L.poly([x + 4, y + 2, x + w - 6, y, x + w + 1, by + 6, x + w - 8, by + 9, x + 16, by + 6, x - 2, by + 8], 1); }, { hi: 1, lo: 2, light: 1 });
		P.lock = true;
		P.line(x + 12, y + 4, x + 8, by + 6, 0x6a6458); P.line(x + 26, y + 2, x + 28, by + 7, 0x7a7262); P.line(x + 38, y + 2, x + w - 2, by + 6, 0x6a6458);
		P.line(x + 13, y + 4, x + 9, by + 5, 0xd0c8b6);
		P.lock = false;
	}
	function coil(P, x, y) {
		var k;
		for (k = 0; k < 3; k++) { P.ellipse(x, y + k, 9, 3, k === 1 ? 0x2a2a2e : 0x14141a); }
		P.eraser = false; P.ellipse(x, y + 1, 6, 1.6, 0x0a0a0c); P.curve([x - 9, y + 1, x - 12, y + 4, x - 11, y + 8], 0x14141a, 1);
		P.px(x - 4, y - 2, 0x5a5a64); P.px(x + 3, y - 2, 0x4a4a54);
	}
	// a cobweb in a corner: d = 1 opens to the right, -1 to the left
	function cobweb(P, x, y, d) {
		var k, c = 0x4a5650;
		for (k = 0; k < 4; k++) { P.line(x, y, x + d * (10 - k * 3), y + k * 3.4, c); }
		for (k = 1; k < 4; k++) { P.curve([x + d * k * 2.6, y, x + d * k * 2.2, y + k * 1.2, x, y + k * 2.4], c, 1); }
	}
	// a paper label on a string
	function tag(P, x, y, col) {
		P.line(x + 2, y - 3, x + 2, y, 0x6a6458); P.rect(x, y, 7, 4, col); P.rect(x, y + 3, 7, 1, mix(col, 0x3a3428, 0.4)); P.rect(x + 1, y + 1, 4, 1, 0x6a5a48);
	}
	function box(P, x, by, w, h, kind) {
		var y = by - h, cols = [[0x4a3a24, 0x6a5434, 0x8a7048], [0x3a3226, 0x54483a, 0x6e604c], [0x5a4a30, 0x7a6440, 0x9a8456]][kind];
		solid(P, cols, function (L) { L.rect(x, y, w, h, 1); }, { hi: 1, lo: 1, light: 1 });
		P.rect(x, y + 2, w, 1, cols[0]);
		P.rect(x + 3, y + 5, Math.min(10, w - 6), 4, 0xc8bc9c); P.rect(x + 4, y + 6, Math.min(7, w - 8), 1, 0x6a5a48);
	}
	// a wooden radio: a dial window glowing amber, a cloth grille, two knobs
	function radio(P, x, by, w, h, wood, eye) {
		var y = by - h, k;
		cabinet(P, x, y, w, h, wood, 2);
		P.rect(x + 3, y + 3, w - 6, Math.round(h * 0.42), 0x3a2c1e);
		for (k = 0; k < Math.round(h * 0.42); k += 2) { P.rect(x + 3, y + 3 + k, w - 6, 1, 0x4a3a28); }
		P.rect(x + 4, y + Math.round(h * 0.5) + 1, w - 14, 5, 0xe8b060); P.rect(x + 4, y + Math.round(h * 0.5) + 1, w - 14, 1, 0xffd890);
		for (k = 0; k < w - 16; k += 3) { P.px(x + 5 + k, y + Math.round(h * 0.5) + 3, 0x8a5a28); }
		P.rect(x + 4 + Math.round((w - 14) * 0.6), y + Math.round(h * 0.5) + 1, 1, 5, 0xc83c34);
		knob(P, x + w - 6, y + Math.round(h * 0.5) + 3, 2, [0x1a120c, 0x3a2a1e, 0x8a7050]);
		knob(P, x + 7, y + h - 4, 1.6, [0x1a120c, 0x3a2a1e, 0x8a7050]); knob(P, x + w - 7, y + h - 4, 1.6, [0x1a120c, 0x3a2a1e, 0x8a7050]);
		if (eye) { P.circle(x + w / 2, y + h - 4, 2, 0x1a3a24); P.circle(x + w / 2, y + h - 4, 1.2, 0x58d070); P.px(Math.floor(x + w / 2), y + h - 5, 0x0e1e14); }
		return [x + 4, y + Math.round(h * 0.5) + 1, w - 14, P.z];
	}
	// a little brown Bakelite set with a round dial
	function bakelite(P, x, by, w, h) {
		var y = by - h, k;
		solid(P, [0x1e120c, 0x3a2216, 0x6a4028], function (L) { L.blobs([[x + w / 2, y + 7, w / 2, 7]], 1); L.rect(x, y + 7, w, h - 7, 1); }, { hi: 1, lo: 2, light: 1 });
		for (k = 0; k < 4; k++) { P.rect(x + 4, y + 5 + k * 3, 12, 1, 0x140c08); }
		P.circle(x + w - 8, y + 11, 5, 0x2a1a10); P.circle(x + w - 8, y + 11, 4, 0xe0b070); P.circle(x + w - 8, y + 11, 1, 0x3a2410); P.line(x + w - 8, y + 11, x + w - 6, y + 8, 0x3a2410);
		knob(P, x + 6, y + h - 4, 1.6, [0x100a06, 0x2a1a10, 0x6a4a30]); knob(P, x + w - 6, y + h - 4, 1.6, [0x100a06, 0x2a1a10, 0x6a4a30]);
	}

	// ---------------------------------------------------------------- clocks, the calendar, the pegboard of tools
	var CLK = [148, 47, 10];
	function walls(P, S) {
		var k, a, x, y;
		P.z = Z_SET;
		// the wall of clocks, each telling its own time
		function face(cx, cy, r, rim, h, m) {
			solid(P, rim, function (L) { L.circle(cx, cy, r + 1.5, 1); }, { hi: 1, lo: 1, light: 1 });
			P.circle(cx, cy, r, 0xd8ceb4); P.circle(cx, cy, r - 1, 0xe4dcc4);
			for (k = 0; k < 12; k++) { a = k / 12 * 6.2832; P.px(cx + Math.round(Math.sin(a) * (r - 1.5)), cy - Math.round(Math.cos(a) * (r - 1.5)), k % 3 ? 0x8a8070 : 0x2a2420); }
			a = h / 12 * 6.2832; P.line(cx, cy, cx + Math.sin(a) * r * 0.5, cy - Math.cos(a) * r * 0.5, 0x1e1a16);
			a = m / 60 * 6.2832; P.line(cx, cy, cx + Math.sin(a) * r * 0.8, cy - Math.cos(a) * r * 0.8, 0x2a2420);
		}
		face(CLK[0], CLK[1], CLK[2], [0x2a2a2a, 0x4a4a4c, 0x8a8a8e], 7.2, 12);
		face(178, 38, 6, [0x5a3a1e, 0x8a5a2e, 0xc08848], 3, 40);
		// a sunburst round a small face
		for (k = 0; k < 16; k++) { a = k / 16 * 6.2832; P.line(178 + Math.sin(a) * 7, 38 - Math.cos(a) * 7, 178 + Math.sin(a) * (k % 2 ? 10 : 12), 38 - Math.cos(a) * (k % 2 ? 10 : 12), k % 2 ? 0x8a6a2e : 0xb89040); }
		face(178, 38, 6, [0x5a3a1e, 0x8a5a2e, 0xc08848], 3, 40);
		face(134, 70, 4.5, [0x6a2a24, 0xa8403a, 0xd86a5a], 10, 5);
		P.rect(131, 64, 2, 2, 0xa8403a); P.rect(136, 64, 2, 2, 0xa8403a); P.rect(131, 75, 1, 2, 0x4a1a14); P.rect(137, 75, 1, 2, 0x4a1a14);
		solid(P, [0x2a1e14, 0x4a3420, 0x6e5030], function (L) { L.rect(160, 58, 16, 16, 1); }, { hi: 1, lo: 1, light: 1 });
		face(168, 66, 5.5, [0x2a1e14, 0x4a3420, 0x6e5030], 1, 25);
		// the regulator: a long case with a glass door, the pendulum swinging inside it
		solid(P, [0x2a1a10, 0x4e321e, 0x7a5232], function (L) { L.rect(188, 28, 20, 52, 1); L.poly([186, 30, 198, 24, 210, 30], 1); L.rect(190, 80, 16, 3, 1); }, { hi: 1, lo: 2, light: 1 });
		face(198, 38, 6.5, [0x2a1a10, 0x4e321e, 0x7a5232], 9, 50);
		P.rect(191, 48, 14, 29, 0x120c08); P.rect(191, 48, 14, 1, 0x3a2818); P.rect(192, 49, 1, 27, 0x2e3a3a);
		S.pend = [198, 49, 19];
		// the calendar, with a picture of a lighthouse and the month's days, one ringed in red
		P.z = Z_SET;
		P.rect(215, 76, 24, 36, 0xd8d0b8); P.rect(215, 76, 24, 1, 0xf0e8d0); P.rect(238, 77, 1, 35, 0x9a9078);
		P.grad(217, 79, 20, 14, [[0, 0x5a7aa8], [1, 0xa8c0d0]]); P.rect(217, 89, 20, 4, 0x2a4a6a); P.rect(222, 82, 2, 8, 0xe8e0d0); P.rect(222, 84, 2, 1, 0xc83c34); P.rect(221, 81, 4, 1, 0x3a3a3a); P.rect(217, 90, 9, 3, 0x4a4a3a);
		P.text("DEC", 220, 95, 0x3a3430);
		for (y = 0; y < 4; y++) { for (x = 0; x < 6; x++) { P.px(217 + x * 3 + (y === 0 && x < 2 ? 0 : 0), 102 + y * 2, 0x6a6458); } }
		P.ellipse(226, 104, 2, 1.4, 0xc83c34); P.px(226, 104, 0x6a6458);
		P.px(226, 77, 0x8a8a8a);
		// a pegboard of tools behind the bench, under the high shelf
		P.rect(276, 78, 72, 50, 0x5a4630);
		for (y = 80; y < 127; y += 4) { for (x = 278; x < 347; x += 4) { P.px(x, y, 0x2e2418); } }
		P.rect(276, 78, 72, 1, 0x7a6446); P.rect(276, 127, 72, 1, 0x2a2016); P.rect(347, 78, 1, 50, 0x2a2016);
		// pliers, cutters, screwdrivers by size, a coil of wire, a meter with a needle
		function tool(x0, y0, len, handle) { P.rect(x0, y0, 1, len, 0x9aa0a8); P.rect(x0 + 1, y0, 1, len, 0x5a6068); P.rect(x0 - 1, y0 + len, 4, 6, handle); P.rect(x0 - 1, y0 + len, 1, 6, mix(handle, 0xffffff, 0.3)); P.px(x0, y0 - 1, 0x2e2418); }
		tool(282, 84, 10, 0xc83c34); tool(287, 84, 12, 0xe0c040); tool(292, 84, 8, 0xc83c34); tool(297, 84, 14, 0x3050b0);
		P.line(305, 84, 302, 100, 0x6a7078); P.line(307, 84, 310, 100, 0x8a9098); P.rect(301, 100, 3, 8, 0xc83c34); P.rect(309, 100, 3, 8, 0xc83c34); P.circle(306, 85, 1.5, 0x9aa0a8);
		P.line(317, 84, 315, 96, 0x6a7078); P.line(319, 84, 321, 96, 0x8a9098); P.rect(314, 96, 2, 6, 0xe0c040); P.rect(320, 96, 2, 6, 0xe0c040);
		P.ellipse(334, 92, 7, 6, 0xb06a30); P.ellipse(334, 92, 5, 4, 0x5a4630); P.ellipse(334, 92, 6, 5, 0x8a5428); P.ellipse(334, 92, 4, 3, 0x5a4630); P.curve([329, 88, 334, 86, 339, 89], 0xe0904a, 1);
		solid(P, [0x141414, 0x262628, 0x48484c], function (L) { L.rect(282, 106, 20, 18, 1); }, { hi: 1, lo: 1, light: 1 });
		P.rect(284, 108, 16, 8, 0xd8d0a8); P.curve([285, 115, 292, 110, 299, 115], 0x6a6050, 1); P.line(292, 115, 296, 110, 0xc83c34); P.circle(292, 120, 2, 0x3a3a3c); P.px(286, 121, 0xc83c34); P.px(298, 121, 0x2a2a2a);
		P.curve([286, 124, 288, 132, 276, 142], 0xc83c34, 1); P.curve([298, 124, 300, 134, 312, 146], 0x1a1a1a, 1);
		P.rect(308, 108, 14, 3, 0x7a6a50); P.rect(310, 106, 10, 2, 0x8a7a5a); P.rect(326, 106, 18, 16, 0x3a3020); P.rect(327, 107, 16, 3, 0xa89870); P.rect(327, 112, 16, 8, 0x2a2418);
		for (x = 0; x < 4; x++) { P.rect(328 + x * 4, 113, 2, 6, [0xc8a050, 0x8a8a90, 0xa86a3a, 0x7a8a6a][x]); }
	}

	// ---------------------------------------------------------------- the bench and what is on it
	var MAT = [0x223a32, 0x2a4438];
	function bench(P, S) {
		var x, k, y;
		P.z = Z_UNDER;
		// under the bench: deep shade, boxes of spares, a crate of valves
		P.rect(BX0, BA, BX1 - BX0, WALLB - BA, 0x0e1312);
		box(P, 140, WALLB, 36, 22, 2); box(P, 150, WALLB - 22, 24, 12, 0); box(P, 182, WALLB, 28, 16, 1);
		solid(P, [0x2a1e14, 0x4a3420, 0x6a4c30], function (L) { L.rect(340, 214, 44, 24, 1); }, { hi: 1, lo: 1, light: 1 });
		for (k = 0; k < 6; k++) { P.rect(343 + k * 7, 210, 4, 5, 0x6a7a80); P.rect(344 + k * 7, 207, 2, 3, 0x8a9aa0); P.px(344 + k * 7, 208, 0xd0d8dc); }
		P.rect(340, 222, 44, 1, 0x2a1e14);
		wash(P, BX0, BA, BX1 - BX0, WALLB - BA, 0x060a0a, 0.55, 0.15);
		// the bench: a worn top with a rubber mat, its front edge, the apron with a drawer, stout legs
		P.z = Z_BENCH;
		P.rect(BX0, BT, BX1 - BX0, BF - BT, function (px, py) { var c = mix(0x3a2c20, 0x4a3a2a, (py - BT) / (BF - BT)); return hash(px >> 2, py, 3) < 0.12 ? mix(c, 0x221a14, 0.4) : c; });
		P.rect(BX0, BT, BX1 - BX0, 1, 0x2a2018);
		P.rect(196, BT + 2, 140, BF - BT - 3, function (px, py) { return py === BT + 2 ? MAT[1] : MAT[0]; });
		P.rect(BX0, BF, BX1 - BX0, 2, 0x6a5038); P.rect(BX0, BF, BX1 - BX0, 1, 0x8a6a4a);
		P.rect(BX0, BF + 2, BX1 - BX0, BA - BF - 2, 0x3a2a1e); P.rect(BX0, BA - 1, BX1 - BX0, 1, 0x1a1410);
		P.rect(150, BF + 3, 46, BA - BF - 5, 0x34261a); P.rect(150, BF + 3, 46, 1, 0x4a3828); P.rect(170, BF + 5, 6, 2, 0x8a7a5a);
		P.rect(BX0, BA, 6, WALLB - BA, 0x2a2018); P.rect(BX0 + 5, BA, 1, WALLB - BA, 0x3e3024); P.rect(BX1 - 6, BA, 6, WALLB - BA, 0x221a14);
		// the oscilloscope: grey-green case, its round screen ruled in squares, knobs
		P.z = Z_BOBJ;
		solid(P, [0x2a322c, 0x46524a, 0x6e7a6e], function (L) { L.rect(150, 140, 54, 39, 1); }, { hi: 1, lo: 2, light: 1 });
		P.rect(150, 140, 54, 1, 0x8a968a);
		solid(P, [0x1a1e1a, 0x2a302a, 0x3a443a], function (L) { rbox(L, 153, 143, 30, 24, 2, 1); }, { hi: 1, lo: 1 });
		rbox(P, 155, 145, 26, 20, 2, 0x0e2216);
		for (x = 158; x < 181; x += 5) { P.rect(x, 146, 1, 18, 0x163a24); }
		for (y = 149; y < 165; y += 5) { P.rect(156, y, 24, 1, 0x163a24); }
		P.rect(156, 155, 24, 1, 0x1e4a2c); P.rect(168, 146, 1, 18, 0x1e4a2c);
		S.scope = [156, 146, 24, 18];
		for (k = 0; k < 3; k++) { knob(P, 191, 148 + k * 8, 2.2, [0x101010, 0x2a2a2a, 0x7a7a7a]); P.px(191, 146 + k * 8, 0xd8d8d0); }
		knob(P, 199, 148, 1.6, [0x5a1a14, 0x9a2e24, 0xd8604a]); knob(P, 199, 156, 1.6, [0x101010, 0x2a2a2a, 0x7a7a7a]);
		P.rect(156, 170, 24, 4, 0x2a322c); for (k = 0; k < 4; k++) { P.rect(158 + k * 6, 171, 3, 2, 0x8a8a80); }
		P.rect(196, 170, 4, 4, 0x1a1a1a); P.px(197, 171, 0xc8a050);
		// its probe lead across the mat to the set
		P.curve([198, 172, 204, 184, 216, 186, 232, 184, 250, 186, 268, 182, 274, 176], 0x141414, 1);
		P.curve([199, 172, 205, 183], 0x3a3a3a, 1);
		// a mug of tea between them
		solid(P, [0x7a7068, 0xb8aca0, 0xe8dcd0], function (L) { L.rect(204, 168, 8, 10, 1); }, { hi: 1, lo: 1, light: 1 });
		P.rect(212, 170, 2, 1, 0xb8aca0); P.rect(213, 170, 1, 5, 0x8a8070); P.rect(212, 174, 2, 1, 0x8a8070);
		P.rect(205, 168, 6, 1, 0x4a2e1c); P.rect(204, 171, 8, 2, 0x2e5a8a);
		S.tea = [208, 166];
		// the set on the bench, wood cabinet, its mask round the screen, knobs down the right
		P.z = Z_TV;
		shade(P, [TX0 - 2, TY1, TX1 + 8, TY1, TX1 + 4, TY1 + 4, TX0 - 6, TY1 + 4], 0x0a0c0a, 0.5);
		solid(P, [0x3a1e12, 0x5e3420, 0x8a5430], function (L) { rbox(L, TX0, TY0, TX1 - TX0, TY1 - TY0, 2, 1); }, { hi: 1, lo: 2, light: 1 });
		P.rect(TX0 + 1, TY0 + 1, TX1 - TX0 - 2, 1, 0xa86a3c);
		rbox(P, 220, 134, 40, 33, 2, 0x8a8478); P.rect(220, 134, 40, 1, 0xa8a294); P.rect(220, 166, 40, 1, 0x5a564e);
		glass(P, "bench", 0x2a3050);
		P.rect(TX0 + 3, 169, 38, 9, 0x3a2418); for (k = 0; k < 9; k++) { P.rect(TX0 + 4 + k * 4, 170, 2, 7, 0x24140c); }
		P.rect(TX0 + 15, 172, 10, 3, 0xc8b070); P.rect(TX0 + 16, 173, 8, 1, 0x6a5a30);
		P.rect(259, 136, 11, 40, 0x4a2a18); P.rect(259, 136, 1, 40, 0x2a160c);
		knob(P, KX, CKY, 3.2, [0x14100c, 0x2e2620, 0x8a7a68]); P.px(KX, CKY - 2, 0xe0d8c8);
		knob(P, KX, KY, 2.4, [0x14100c, 0x2e2620, 0x8a7a68]);
		knob(P, KX, 164, 2, [0x14100c, 0x2e2620, 0x8a7a68]); P.px(KX + 1, 163, 0xe0d8c8);
		for (k = 0; k < 3; k++) { P.rect(261, 169 + k * 2, 7, 1, 0x24140c); }
		P.rect(TX0 + 4, TY1, 3, 1, 0x1a100a); P.rect(TX1 - 7, TY1, 3, 1, 0x1a100a);
		// the soldering iron in its coil, the sponge tray, a reel of solder
		P.z = Z_BOBJ;
		P.rect(324, 178, 24, 4, 0x2a2a2c); P.rect(324, 178, 24, 1, 0x5a5a5e); P.rect(326, 176, 10, 3, 0xc8b048); P.rect(326, 176, 10, 1, 0xe8d070);
		for (k = 0; k < 6; k++) { P.ellipse(341, 166 + k * 2, 4, 1.2, k % 2 ? 0x8a8a92 : 0x5a5a62); }
		P.line(337, 162, 327, 150, 0x6a6a72); P.line(338, 163, 328, 151, 0xb0b0b8);
		P.line(343, 168, 352, 158, 0x1e1e22); P.line(344, 168, 353, 158, 0x3a3a40); P.rect(350, 154, 5, 5, 0xc83c34); P.rect(351, 154, 2, 5, 0xe86a54);
		P.curve([354, 156, 366, 150, 378, 160, 384, 176], 0x1a1a1a, 1);
		P.px(326, 149, 0xffb040); P.px(327, 150, 0xd87a30);
		S.iron = [326, 148];
		P.circle(358, 178, 4, 0x8a8a90); P.circle(358, 178, 2.6, 0xc8c8d0); P.circle(358, 178, 1, 0x3a3a3a);
		// the drawers of valves: a small cabinet, brass pulls, labels
		solid(P, [0x2a1a10, 0x4a3020, 0x6a4a30], function (L) { L.rect(364, 132, 32, 46, 1); }, { hi: 1, lo: 2, light: 1 });
		for (y = 0; y < 6; y++) { for (x = 0; x < 3; x++) { P.rect(366 + x * 10, 134 + y * 7, 9, 6, 0x5a3a24); P.rect(366 + x * 10, 134 + y * 7, 9, 1, 0x7a5a38); P.rect(368 + x * 10, 135 + y * 7, 5, 2, 0xd8ccb0); P.px(370 + x * 10, 138 + y * 7, 0xc8a050); } }
		P.rect(376, 148, 9, 6, 0x1a100a); P.rect(377, 149, 7, 1, 0x2a1a10); P.rect(378, 145, 3, 4, 0x8a9aa0); P.px(379, 144, 0xd8e0e4);
		// a valve or two lying out on the bench, a magnifier, a screw tin
		for (k = 0; k < 2; k++) { P.rect(352 + k * 5, 183, 3, 2, 0x9aa8b0); P.px(353 + k * 5, 183, 0xe0e8ec); P.rect(352 + k * 5, 185, 3, 1, 0x3a3a3a); }
		P.circle(140, 183, 3, 0x8a8a8a); P.circle(140, 183, 2, 0x5a6a7a); P.line(143, 184, 148, 185, 0x2a1a10);
	}

	// ---------------------------------------------------------------- the console on the floor at the right, the floor
	function consoleSet(P, S) {
		var k, x;
		P.z = Z_CONSOLE;
		shade(P, [402, WALLB, 480, WALLB, 480, WALLB + 6, 400, WALLB + 6], 0x060808, 0.6);
		solid(P, [0x2a160c, 0x4a2a16, 0x7a4a26], function (L) { rbox(L, 404, 138, 72, 94, 2, 1); }, { hi: 1, lo: 2, light: 1 });
		P.rect(404, 138, 72, 1, 0x9a6a3a);
		rbox(P, 408, 143, 48, 37, 2, 0x2a1e16); rbox(P, 410, 145, 44, 33, 2, 0x8a7e6a);
		glass(P, "western", 0xc87838);
		P.rect(459, 146, 12, 30, 0x3a2010); knob(P, 465, 152, 2.6, [0x14100c, 0x3a2a1e, 0xb09878]); knob(P, 465, 161, 2.6, [0x14100c, 0x3a2a1e, 0xb09878]); knob(P, 465, 170, 2, [0x14100c, 0x3a2a1e, 0xb09878]);
		// the speaker cloth below, in a woven pattern
		P.rect(410, 186, 60, 40, function (px, py) { return ((px + py) % 4 === 0 || (px - py) % 4 === 0) ? 0x4a3422 : 0x5a4028; });
		P.rect(410, 186, 60, 1, 0x2a160c); P.rect(410, 225, 60, 1, 0x7a4a26);
		for (k = 0; k < 3; k++) { P.rect(424 + k * 16, 186, 1, 40, 0x3a2416); }
		P.rect(408, 232, 4, 6, 0x1e1008); P.rect(468, 232, 4, 6, 0x140a06);
		// on top: a small radio and a photograph in a frame
		S.dials.push(radio(P, 410, 138, 30, 18, [0x3a3a40, 0x5a5a64, 0x8a8a96], 0));
		P.rect(450, 124, 14, 14, 0x8a6a3a); P.rect(452, 126, 10, 10, 0x6a7a8a); P.rect(452, 131, 10, 5, 0x5a6a4a); P.circle(457, 129, 2, 0xd0b090); P.rect(450, 124, 14, 1, 0xb08a50);
	}
	function floor(P, S) {
		var bot = P.bot, k;
		P.z = Z_FLOOR;
		// boards running away from us, worn paler in a path along the bench
		P.rect(0, WALLB, 480, bot - WALLB, function (px, py) {
			var q = py - 150, u = (px - 262) / q * 11, s = Math.floor(u), f = u - s, d = 1400 / q, row = Math.floor(d / 5 + hash(s, 1, 4) * 4), c;
			c = mix(0x2c231c, 0x251e19, hash(s, row, 5));
			if (f < 0.6 / q * 11 * 1.6) { return mix(c, 0x120e0c, 0.55); }
			if (Math.floor((1400 / (q + 1)) / 5 + hash(s, 1, 4) * 4) !== row) { return mix(c, 0x120e0c, 0.4); }
			if (Math.abs(px - 300) < 70 + (py - WALLB) * 0.8) { c = mix(c, 0x3e3226, 0.35 * clamp(1 - (py - WALLB) / 120, 0, 1)); }
			return c;
		});
		wash(P, 0, WALLB, 480, 6, 0x0a0808, 0.6, 0);
		shade(P, [BX0, WALLB, BX1, WALLB, BX1 + 8, WALLB + 5, BX0 - 4, WALLB + 5], 0x080606, 0.55);
		// a rug in front of the bench for tall frames
		if (bot > 300) {
			P.rect(150, 300, 220, 64, function (px, py) {
				var u = Math.abs(px - 260) / 110, v = Math.abs(py - 332) / 32, b = Math.max(u, v);
				if (b > 0.96) { return 0x4a2a22; }
				if (b > 0.86) { return 0x8a6a3a; }
				if (b > 0.8) { return 0x4a2a22; }
				return (Math.abs(u - v) < 0.05 || (u + v) % 0.4 < 0.04) ? 0x6a4a2e : mix(0x5a2622, 0x3a1a1a, v);
			});
			P.rect(150, 364, 220, 2, 0x0e0a08);
		}
	}

	// ---------------------------------------------------------------- the lamp's light over everything, then the lamp
	function lamplight(P, S) {
		var zb = P.zb, top = P.top;
		P.z = Z_OBJ;
		// three flat steps of lamp light on the surfaces under it: strongest on the bench top, weaker on the wall
		P.each(function (x, y, c) {
			var z = zb[(y - top) * 480 + x], n, f;
			if (z < Z_WALL || z === Z_SCR || z === Z_TVSCR || z === Z_CSCR || z === Z_UNDER || z === Z_FLOOR || (y >= BA && z <= Z_BENCH)) { return -1; }
			f = z === Z_WALL ? 0.55 : y >= BF ? 0.5 : (z === Z_BENCH || z === Z_BOBJ) ? 1.15 : 0.9;
			n = seam(function (px, py) { return lampAmt(px, py) * f; }, x, y, 3);
			return n ? mix(c, 0xffb458, n / 3 * 0.55) : -1;
		}, 150, 60, 290, WALLB - 60);
		// shadows the lamp throws: the set's on the wall behind it, the lamp arm's on the pegboard, the stool's on the floor
		shade(P, [TX0 - 12, TY0 + 6, TX0, TY0, TX0, TY1 - 2, TX0 - 10, TY1 - 2], 0x0a0e0c, 0.45);
		shade(P, [356, 128, 360, 128, 324, 104, 320, 104], 0x1a1208, 0.35);
		shade(P, [286, WALLB + 2, 318, WALLB + 2, 324, WALLB + 8, 280, WALLB + 8], 0x060404, 0.5);
		// the screens' own glow on what stands round them
		pool(P, 250, 54, 46, 22, 0xc8c8b8, 0.2, 2);
		pool(P, 146, 98, 32, 22, 0xc0c4d0, 0.18, 2);
		pool(P, 427, 52, 32, 22, 0x5a8ad8, 0.24, 2);
		pool(P, 432, 166, 44, 32, 0xe89050, 0.24, 2, 1.4, function (x, y) { var z = zb[(y - top) * 480 + x]; return z !== Z_CSCR && z >= Z_WALL; });
		pool(P, 240, 174, 38, 14, 0x8aa0e0, 0.24, 2, 1.4, function (x, y) { var z = zb[(y - top) * 480 + x]; return z === Z_BENCH || z === Z_BOBJ || z === Z_TV; });
		pool(P, 168, 156, 26, 20, 0x58d070, 0.2, 2);
		// the cool light from the street on the near side of things by the window
		pool(P, 116, 160, 64, 96, 0x5a6c9c, 0.3, 3, 1.6);
	}
	function lamp(P, S) {
		var k;
		P.z = Z_OBJ;
		// the clamp on the back of the bench, two arms with their springs, the shade
		P.rect(338, 170, 8, 7, 0x1a2a22); P.rect(338, 170, 8, 1, 0x4a6a58); P.rect(340, 176, 4, 3, 0x14201a);
		P.line(342, 170, 354, 128, 0x2a3a32); P.line(343, 170, 355, 128, 0x5a7a68);
		for (k = 0; k < 12; k++) { P.px(345 + Math.round(k * 0.95), 166 - k * 3.4, k % 2 ? 0x8a9a90 : 0x4a5a50); }
		P.circle(354.5, 127.5, 2, 0x2a3a32); P.px(355, 126, 0x8aa090);
		P.line(354, 127, 316, 99, 0x2a3a32); P.line(354, 126, 316, 98, 0x5a7a68);
		for (k = 0; k < 10; k++) { P.px(350 - k * 3.6, 129 - k * 2.6, k % 2 ? 0x8a9a90 : 0x4a5a50); }
		solid(P, [0x1a3026, 0x2e5040, 0x5a8a6e], function (L) { L.poly([306, 92, 316, 94, 318, 101, 310, 110, 292, 112, 294, 106, 300, 98], 1); }, { hi: 1, lo: 2, light: 1 });
		P.line(306, 92, 316, 94, 0x8ab89a);
		// the mouth of the shade and the bulb inside it
		P.poly([292, 112, 310, 110, 308, 113, 294, 115], 0xffe8b0);
		P.line(293, 113, 308, 111, 0xfff8e0);
		pool(P, 301, 113, 13, 7, 0xffd890, 0.5, 3, 1.4);
		P.line(292, 112, 310, 110, 0x5a8a6e);
	}

	// ---------------------------------------------------------------- near things: a stack of old sets by the window
	function front(P, S) {
		var bot = P.bot;
		P.z = Z_FRONT;
		solid(P, [0x0e0e10, 0x18181c, 0x2a2a32], function (L) { L.rect(-4, 206, 62, bot - 206 + 4, 1); }, { hi: 1, lo: 1, light: 1 });
		solid(P, [0x14100c, 0x221a14, 0x3a2c22], function (L) { rbox(L, 4, 180, 48, 28, 2, 1); }, { hi: 1, lo: 1, light: 1 });
		rbox(P, 8, 184, 30, 20, 2, 0x161c1e); P.rect(10, 185, 5, 1, 0x34404a); P.rect(42, 186, 6, 2, 0x0a0808); P.rect(42, 192, 6, 2, 0x0a0808);
		// the lower set: a dead screen in a dark bezel that holds the window and the neon in its glass
		rbox(P, 2, 212, 44, 32, 3, 0x1e1e24); rbox(P, 5, 215, 38, 26, 3, 0x0e1216);
		P.curve([9, 219, 14, 217, 22, 217], 0x3a4a64, 1); P.px(9, 220, 0x2a364c); P.px(8, 222, 0x22304a);
		P.rect(30, 218, 3, 1, 0x6a3048); P.rect(34, 218, 2, 1, 0x5a2a40);
		P.circle(51, 220, 2, 0x0a0a0c); P.px(50, 219, 0x3a3a44); P.circle(51, 230, 2, 0x0a0a0c); P.px(50, 229, 0x3a3a44);
		P.rect(4, 248, 50, 1, 0x26262e); P.rect(6, 252, 46, 4, 0x141418); P.rect(8, 253, 4, 1, 0x2a2a34);
		// the window's light catches their tops and near edges
		P.rect(4, 180, 48, 1, 0x6a7aa4); P.rect(5, 181, 46, 1, 0x3a4664); P.rect(4, 181, 1, 26, 0x4a5a80); P.rect(51, 181, 1, 26, 0x2e3854);
		P.rect(-4, 206, 62, 1, 0x5a6a94); P.rect(57, 207, 1, bot - 207, 0x3a4668);
		// the upper set's glass holding the window, its knobs, and a price tag hung on it
		P.curve([11, 188, 15, 186, 22, 186], 0x4a5a80, 1); P.px(10, 190, 0x34405e); P.rect(30, 199, 4, 1, 0x2a3450);
		P.circle(45, 188, 2, 0x0a0a0c); P.px(44, 187, 0x5a6684); P.px(46, 188, 0x2a2a34);
		P.circle(45, 195, 2, 0x0a0a0c); P.px(44, 194, 0x5a6684); P.px(46, 195, 0x2a2a34);
		P.rect(42, 201, 7, 2, 0x0a0a0c); P.rect(43, 201, 5, 1, 0x3a3e4a);
		P.line(36, 181, 33, 186, 0x8a8478); P.rect(29, 186, 9, 6, 0xd8d0b8); P.rect(29, 191, 9, 1, 0x9a9280); P.px(29, 186, 0x9a9280);
		P.text("15", 30, 187, 0xb03028, 1); P.px(31, 186, 0x4a4640);
		// a coil of flex hanging off the stack
		P.curve([56, 214, 62, 226, 58, 238, 64, 250], 0x0a0a0a, 2);
		if (bot > 290) {
			solid(P, [0x14100c, 0x2a2016, 0x4a3a28], function (L) { L.rect(390, bot - 46, 70, 50, 1); }, { hi: 1, lo: 1, light: 1 });
			P.rect(398, bot - 38, 30, 6, 0xc8bc9c); P.rect(400, bot - 36, 20, 1, 0x6a5a48);
			// the cat's bowls
			P.ellipse(214, 286, 9, 3, 0x7a2a24); P.ellipse(214, 285, 7, 2, 0xb84a3a); P.ellipse(214, 285, 5, 1.2, 0x6a4a2a);
			P.ellipse(236, 288, 8, 3, 0x2a4a6a); P.ellipse(236, 287, 6, 2, 0x4a7a9a); P.ellipse(236, 287, 4.5, 1.2, 0x6a8aa8);
		}
	}

	// ---------------------------------------------------------------- what plays on each screen
	// every show paints into a surface the size of its screen, in its own pixels
	function testCard(Q, w, h) {
		var cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.44, x, y;
		Q.rect(0, 0, w, h, 0x7a7a78);
		for (x = 1; x < w; x += 4) { Q.rect(x, 0, 1, h, 0xa8a8a2); }
		for (y = 1; y < h; y += 4) { Q.rect(0, y, w, 1, 0xa8a8a2); }
		Q.circle(cx, cy, r + 1, 0x1a1a1c);
		Q.ellipse(cx, cy, r, r, function (px, py) {
			var u = (px + 0.5 - (cx - r)) / (2 * r), v = (py + 0.5 - (cy - r)) / (2 * r);
			if (v < 0.24) { return ((px >> 1) & 1) ? 0xe8e4d8 : 0x1a1a1c; }
			if (v > 0.76) { return u < 0.5 ? 0x1a1a1c : 0xe8e4d8; }
			return BARS[clamp((u * 7) | 0, 0, 6)];
		});
		Q.rect(0, 0, 2, h, 0x1a1a1c); Q.rect(w - 2, 0, 2, h, 0xe8e4d8);
	}
	function snowFrame(Q, w, h, f) {
		Q.rect(0, 0, w, h, function (px, py) {
			var v = hash(px, py, f * 13 + 5) * 0.7 + hash(px >> 2, py, f * 7 + 1) * 0.3;
			return v < 0.28 ? 0x1a1a1e : v < 0.5 ? 0x4a4a52 : v < 0.72 ? 0x8e8e96 : v < 0.9 ? 0xc8c8d0 : 0xf0f0f4;
		});
	}
	function weatherFrame(Q, w, h, f) {
		var k, x;
		Q.rect(0, 0, w, h, function (px, py) { return mix(0x4070c0, 0x2a4c98, py / h); });
		// an island with its coast
		Q.blobs([[10, 9, 6, 5], [14, 13, 5, 4], [8, 15, 3, 2.6], [17, 7, 3, 2.2]], 0x4a8a40);
		Q.lock = true; Q.blobs([[11, 8, 4.4, 3.6], [14, 12, 3.4, 2.8], [17, 7, 2, 1.4]], 0x6aaa50); Q.lock = false;
		// isobars round a low to the north-west
		Q.curve([0, 6, 5, 8, 10, 6, 13, 2, 14, 0], 0xc8d8f0, 1);
		Q.curve([0, 10, 7, 12, 15, 9, 19, 3, 20, 0], 0x9ab4e0, 1);
		Q.text("L", 3, 1, 0xe8e4d8);
		// a sun, and clouds coming in from the west
		Q.circle(21, 14, 2.2, 0xe0c040); for (k = 0; k < 8; k++) { Q.px(21 + Math.round(Math.cos(k * 0.785) * 3.6), 14 + Math.round(Math.sin(k * 0.785) * 3.6), 0xe0c040); }
		x = -6 + f * 2;
		Q.blobs([[x, 10, 3, 2], [x + 3, 9, 3, 2.4], [x + 6, 10.5, 2.4, 1.6]], 0xe8e4d8);
		Q.blobs([[x - 8, 4, 2.4, 1.6], [x - 5, 3.4, 2.8, 2]], 0xc8ccd0);
		if (f > 2) { for (k = 0; k < 3; k++) { Q.px(x + 1 + k * 2, 13, 0x40b8c8); Q.px(x + k * 2, 14, 0x40b8c8); } }
		Q.rect(w - 9, h - 5, 9, 5, 0x1a1a1c); Q.text("12", w - 8, h - 5, 0xe8e4d8);
	}
	// the western: a sepia sunset over mesas (a rider crosses it), or a close shot of the rider under his hat
	function westernBack(Q, w, h) {
		Q.grad(0, 0, w, 20, [[0, 0x6a3420], [0.6, 0xc07838], [1, 0xe8b060]]);
		Q.circle(24, 18, 4, 0xf8e0a0);
		Q.poly([0, 20, 0, 13, 4, 13, 6, 11, 11, 11, 12, 14, 16, 15, 18, 20], 0x5a2c18);
		Q.poly([28, 20, 30, 12, 36, 12, 37, 9, w, 9, w, 20], 0x4a2414);
		Q.rect(0, 20, w, h - 20, function (px, py) { return mix(0x9a5428, 0x6a3420, (py - 20) / (h - 20)); });
		Q.rect(0, 20, w, 1, 0xc07838);
		Q.rect(8, 15, 1, 6, 0x2a1810); Q.rect(6, 16, 1, 3, 0x2a1810); Q.rect(10, 17, 1, 2, 0x2a1810); Q.px(7, 18, 0x2a1810); Q.px(9, 19, 0x2a1810);
	}
	function westernClose(Q, w, h, blink) {
		Q.grad(0, 0, w, h, [[0, 0xc07838], [1, 0xe8b060]]);
		// hat, face in shadow under the brim, a neckerchief
		Q.poly([10, 26, 12, 16, 16, 14, 22, 14, 26, 16, 28, 26], 0x3a1c10);
		Q.ellipse(19, 12, 6, 6, 0xb06a38); Q.rect(13, 12, 12, 6, 0xb06a38);
		Q.rect(13, 9, 12, 2, 0x2a1408);
		Q.ellipse(19, 9, 11, 1.6, 0x2a1408); Q.rect(14, 3, 10, 6, 0x3a1c10); Q.rect(15, 2, 8, 1, 0x3a1c10); Q.rect(14, 7, 10, 1, 0x6a3420);
		if (!blink) { Q.rect(16, 13, 2, 1, 0x1a0c06); Q.rect(21, 13, 2, 1, 0x1a0c06); } else { Q.rect(16, 13, 2, 1, 0x8a4a28); Q.rect(21, 13, 2, 1, 0x8a4a28); }
		Q.rect(18, 15, 2, 1, 0x7a3e20); Q.rect(17, 17, 4, 1, 0x5a2c18);
		Q.poly([13, 20, 25, 20, 19, 25], 0xc83c34);
	}
	// a rider at the gallop, small, in four poses
	function rider(Q, f) {
		var b = f % 2 ? 1 : 0, c = 0x24120a, k;
		Q.rect(2, 4 + b, 7, 3, c); Q.rect(8, 2 + b, 2, 3, c); Q.px(10, 2 + b, c); Q.px(1, 4 + b, c); Q.px(0, 5 + b, c);
		k = [[2, 7, 1, 9, 8, 7, 9, 9], [3, 7, 3, 9, 7, 7, 8, 9], [2, 7, 0, 8, 8, 7, 10, 8], [3, 7, 4, 9, 7, 7, 6, 9]][f];
		Q.line(k[0], k[1] + b, k[2], k[3], c); Q.line(k[4], k[5] + b, k[6], k[7], c);
		Q.rect(4, 1 + b, 2, 3, c); Q.rect(3, 0 + b, 4, 1, c);
	}
	// an old cartoon: a round little character with pie eyes and big shoes, bouncing on the spot
	function cartoonFrame(Q, w, h, f) {
		var b = [0, 1, 0, -1][f], x = 8, y = 4 + b, k;
		Q.rect(0, 0, w, h, 0xc8c8be);
		Q.rect(0, h - 3, w, 3, 0x9a9a92); Q.rect(0, h - 3, w, 1, 0x6a6a64);
		for (k = 0; k < 3; k++) { Q.rect(2 + k * 6, 2, 3, 3, 0xb0b0a6); }
		Q.circle(x, y, 2.6, 0x1a1a1c); Q.circle(x - 2.4, y - 2.4, 1.3, 0x1a1a1c); Q.circle(x + 2.4, y - 2.4, 1.3, 0x1a1a1c);
		Q.px(x - 1, y - 1, 0xe8e4d8); Q.px(x + 1, y - 1, 0xe8e4d8); Q.rect(x - 1, y + 1, 3, 1, 0xd8a890);
		Q.ellipse(x, y + 4.5, 2.2, 2, 0x1a1a1c);
		Q.px(x - 3, y + 3 + (f % 2), 0xf0f0ea); Q.px(x + 3, y + 3 - (f % 2), 0xf0f0ea);
		Q.line(x - 1, y + 6, x - 2 + (f % 2), h - 4, 0x1a1a1c); Q.line(x + 1, y + 6, x + 2 - (f % 2), h - 4, 0x1a1a1c);
		Q.rect(x - 4 + (f % 2), h - 4, 3, 1, 0x1a1a1c); Q.rect(x + 2 - (f % 2), h - 4, 3, 1, 0x1a1a1c);
		if (f === 1) { Q.px(13, 3, 0xf0f0ea); Q.px(13, 4, 0xf0f0ea); }
		if (f === 3) { Q.px(4, 6, 0x6a6a64); Q.px(4, 7, 0x6a6a64); Q.px(4, 8, 0x6a6a64); }
	}
	// the news on the bench set: a reader at a desk, the station's globe behind
	function newsFrame(Q, w, h, f) {
		var x = 19, y = 9;
		Q.rect(0, 0, w, h, function (px, py) { return mix(0x5a6a94, 0x3a4670, py / h); });
		Q.ellipse(7, 9, 4.5, 4.5, 0x7a8ab4); Q.ellipse(7, 9, 2, 4.5, 0x5a6a94); Q.rect(2, 9, 10, 1, 0x5a6a94);
		Q.rect(0, 21, w, h - 21, 0x8a9ac0); Q.rect(0, 21, w, 1, 0xb8c8e0);
		// shoulders and suit
		Q.poly([x - 9, 22, x - 7, 16, x - 3, 14, x + 3, 14, x + 7, 16, x + 9, 22], 0x1e2438);
		Q.poly([x - 2, 14, x + 2, 14, x, 19], 0xd8e0ee); Q.rect(x, 15, 1, 4, 0x2a3048);
		// head
		Q.ellipse(x, y, 3.6, 4.4, 0xa8b8d4); Q.rect(x - 1, y + 3, 3, 3, 0x9aaccc);
		Q.ellipse(x, y - 3, 3.8, 2, 0x2a3048); Q.rect(x - 4, y - 3, 1, 3, 0x2a3048); Q.rect(x + 4, y - 3, 1, 3, 0x2a3048);
		if (f !== 2) { Q.px(x - 1, y, 0x1a2038); Q.px(x + 1, y, 0x1a2038); }
		Q.rect(x - 1, y + 2, 3, 1, f === 1 ? 0x2a3048 : 0x7a8ab0);
		// papers on the desk
		Q.rect(x - 6, 22, 5, 2, 0xe8eef8); Q.rect(x + 3, 22, 4, 2, 0xd0d8ea);
	}
	// what all screens share: the edge of the tube a little darker, a glint of the lamp on the glass
	function tube(Q, w, h, glint) {
		Q.each(function (x, y, c) { var e = Math.min(x, y, w - 1 - x, h - 1 - y); return e === 0 ? mix(c, 0x0a0c10, 0.45) : e === 1 ? mix(c, 0x0a0c10, 0.15) : -1; });
		if (glint) { Q.px(w - 4, 2, 0xf0f0ea); Q.px(w - 5, 2, 0xc8c8c0); Q.px(w - 3, 3, 0xc8c8c0); }
	}
	function show(P, name, fn, n, glint, extra) {
		var s = SCR[name], out = [], k, w = s[2], h = s[3] * (extra || 1);
		for (k = 0; k < n; k++) {
			(function (f) { out.push(P.sprite(w, h, function (Q) { fn(Q, w, h, f); if (!extra) { tube(Q, w, h, glint); } })); })(k);
		}
		return out;
	}
	function screens(P, S) {
		var s;
		P.z = Z_SCR;
		S.shows = {};
		S.shows.test = show(P, "test", testCard, 1, true);
		S.shows.stat = show(P, "stat", snowFrame, 6, false, 2);
		S.shows.weather = show(P, "weather", weatherFrame, 10, true);
		S.shows.cartoon = show(P, "cartoon", cartoonFrame, 4, true);
		S.shows.news = show(P, "bench", newsFrame, 3, false);
		S.shows.west = [P.sprite(38, 27, function (Q) { westernBack(Q, 38, 27); tube(Q, 38, 27, true); }), P.sprite(38, 27, function (Q) { westernClose(Q, 38, 27, false); tube(Q, 38, 27, true); }), P.sprite(38, 27, function (Q) { westernClose(Q, 38, 27, true); tube(Q, 38, 27, true); })];
		S.rider = [0, 1, 2, 3].map(function (f) { return P.sprite(11, 10, function (Q) { rider(Q, f); }); });
		// the first frame of each onto the picture
		stampShow(P, "test", S.shows.test[0]); stampShow(P, "weather", S.shows.weather[0]); stampShow(P, "cartoon", S.shows.cartoon[0]);
		stampShow(P, "bench", S.shows.news[0]); stampShow(P, "western", S.shows.west[0]);
		s = SCR.stat;
		P.z = s[4]; P.rect(s[0], s[1], s[2], s[3], function (px, py) { return P.zb[(py - P.top) * 480 + px] !== s[4] ? -1 : (hash(px, py, 3) < 0.5 ? 0x4a4a52 : 0x8e8e96); });
		P.clip = null;
	}
	function stampShow(P, name, sp) {
		var s = SCR[name], keep = P.z, x, y, i, src = sp.src;
		P.z = s[4];
		for (y = 0; y < s[3]; y++) {
			for (x = 0; x < s[2]; x++) {
				i = y * src.w + x;
				if (!src.m[i]) { continue; }
				if (P.zb[(s[1] + y - P.top) * 480 + s[0] + x] !== s[4]) { continue; }
				P.px(s[0] + x, s[1] + y, src.c[i * 3] << 16 | src.c[i * 3 + 1] << 8 | src.c[i * 3 + 2]);
			}
		}
		P.z = keep;
	}

	// ---------------------------------------------------------------- the technician
	var SKIN = [0x8a4a3a, 0xc27c5c, 0xeaa882], COAT = [0x2e2a22, 0x585038, 0x8a7c56], TROUS = [0x14161c, 0x262a34, 0x3e4452];
	var SHOE = [0x120a06, 0x3a2212, 0x6a4024], HAIR = [0x6a6a70, 0x9a9aa0, 0xd0d0d4], RIM = 0xd8a868;
	// his head, facing left (x is 7 left of the head's centre): crown lit by the lamp (h), skin (s), shade (d), fringe
	// (g, G, q), glasses (k rim, w glint), eye (e), ear (r, n), mouth (m)
	var HEAD = [
		".....hhhhh....",
		"...hhhhhhhhh..",
		"..hhsssshhhhh.",
		".hssssssssshgg",
		".sssssssssgGGq",
		".kkkksssssgGGq",
		"kwesksssrrnGGq",
		"ssssssssrrGGqq",
		"dsssssssdGGGq.",
		".ssssssssGGq..",
		".mmsssssdqq...",
		"..sssssdd.....",
		"..ddsddd......"
	];
	var HEADMAP = { h: 0xf4c090, s: 0xc27c5c, d: 0x8a4a3a, g: 0xd8d8dc, G: 0xa0a0a6, q: 0x6a6a72, k: 0x3a2a22, w: 0xd8e4f0, e: 0x2a1e28, r: 0xd08a66, n: 0x8a4a3a, m: 0x7a3430 };
	var LOOK = { skin: SKIN, top: COAT, bottom: TROUS, sleeve: 1, trouser: 1, shoe: SHOE, hair: null, size: 6, light: 1 };
	var HIP = [304, 186], LEGN = [286, 189, 290, 206], LEGF = [289, 187, 294, 205];
	var POSE = {
		idle: { head: [290.5, 152], sh: [296, 161], hip: HIP, face: -1, armF: [293, 175, 286, 182], legN: LEGN, legF: LEGF },
		lean: { head: [284.5, 155], sh: [291, 163.5], hip: HIP, face: -1, armF: [289, 177, 283, 183], legN: LEGN, legF: LEGF },
		back: { head: [302.5, 149], sh: [304, 160], hip: HIP, face: -1, armF: [306, 174, 298, 184], legN: LEGN, legF: LEGF }
	};
	// the near arm: which body it goes with, the elbow and hand, and what the hand holds
	var ARMS = {
		work: ["idle", 292, 176, 281, 170, 1],
		work2: ["idle", 292, 176, 281, 171, 2],
		lift: ["idle", 289, 173, 281, 163, 3],
		reach: ["lean", 279.5, 164, 269, 157, 4],
		turn: ["lean", 279.5, 164.5, 269, 158, 5],
		nudge: ["lean", 279.7, 163.2, 273, 153, 6],
		rest: ["back", 300, 174, 293, 184, 0]
	};
	// The technician from the side, facing the set on his left: a dark shop coat over the whole of him down to the lap,
	// bald on top with a grey fringe, glasses, a pencil behind his ear. The lamp above and behind him puts a warm rim on his
	// head and shoulders.
	function techBody(Q, name) {
		var J = POSE[name], hx = J.head[0], hy = J.head[1], sh = J.sh, dx = HIP[0] - sh[0], dy = HIP[1] - sh[1], len = Math.sqrt(dx * dx + dy * dy), ux = dx / len, uy = dy / len, nx = uy, ny = -ux, k, p = [], pts;
		if (nx > 0) { nx = -nx; ny = -ny; }
		function at(t, kk) { return [sh[0] + dx * t + nx * kk, sh[1] + dy * t + ny * kk]; }
		A.person(Q, J, LOOK, "armF legF legN");
		// the coat: hunched shoulders, round back, its skirt over the lap and hanging behind over the seat
		pts = [at(-0.08, 1.5), at(0.04, 5.2), at(0.45, 6.6), at(0.9, 6.4), [LEGN[0] + 5, LEGN[1] - 4.5], [LEGN[0] + 4, LEGN[1] + 2.5], [HIP[0] + 3, HIP[1] + 4.5], [HIP[0] + 8, HIP[1] + 3], at(0.95, -6.8), at(0.5, -7), at(0.08, -6), at(-0.1, -2.5)];
		for (k = 0; k < pts.length; k++) { p.push(pts[k][0], pts[k][1]); }
		solid(Q, COAT, function (L) { L.poly(p, 1); }, { hi: 1, lo: 2, light: 1 });
		// folds: across the waist where he bends, and where the coat bunches over his lap
		Q.lock = true;
		pts = at(0.6, 6); p = at(0.66, -6.5); Q.line(pts[0], pts[1], p[0], p[1], COAT[0]);
		pts = at(0.56, 5); p = at(0.6, -2); Q.line(pts[0] + 1, pts[1] - 1, p[0] + 1, p[1] - 1, COAT[2]);
		Q.line(LEGN[0] + 6, LEGN[1] - 5, LEGN[0] + 12, LEGN[1] - 2, COAT[0]); Q.line(LEGN[0] + 7, LEGN[1] - 1, LEGN[0] + 13, LEGN[1] + 1, COAT[0]);
		Q.line(LEGN[0] + 6, LEGN[1] - 4, LEGN[0] + 11, LEGN[1] - 1.5, mix(COAT[1], COAT[2], 0.5));
		// a seam down the back and the hem's shadow
		pts = at(0.1, -4.5); p = at(0.85, -5); Q.line(pts[0], pts[1], p[0], p[1], mix(COAT[1], COAT[0], 0.5));
		Q.lock = false;
		// the breast pocket with three pens in it
		pts = at(0.26, 3.6); k = Math.round(pts[0]); p = Math.round(pts[1]);
		Q.rect(k, p, 5, 4, COAT[0]); Q.rect(k, p, 5, 1, mix(COAT[0], COAT[1], 0.5)); Q.rect(k + 1, p + 1, 3, 2, COAT[1]);
		Q.rect(k + 1, p - 2, 1, 3, 0xc83c34); Q.rect(k + 2, p - 3, 1, 4, 0x2a50b0); Q.rect(k + 3, p - 2, 1, 3, 0xe8e4d8); Q.px(k + 2, p - 3, 0xd8d8e0);
		// the collar: his shirt's, white, and the coat's turned over it
		pts = at(-0.06, 2.6); p = at(-0.02, -3.4);
		solid(Q, [0xa8a8a0, 0xe0dcd0, 0xfffcf0], function (L) { L.poly([pts[0] - 2, pts[1] - 1, pts[0] + 1.5, pts[1] - 2, pts[0] + 1, pts[1] + 1.5, pts[0] - 2.5, pts[1] + 1.2], 1); }, { hi: 1, lo: 1, light: 1 });
		solid(Q, COAT, function (L) { L.poly([p[0] - 2.5, p[1] - 2, p[0] + 2, p[1] - 0.5, p[0] + 1, p[1] + 3, p[0] - 3, p[1] + 2], 1); }, { hi: 1, lo: 1, light: 1 });
		// the neck, then the head: a grid of pixels, facing left, lamp-lit on the crown, a grey fringe round the back
		A.limb(Q, [hx + 0.5, hy + 4, sh[0] + nx * 0.5 + 0.5, sh[1] - 1.5], 3.6, 4, SKIN, { light: 1 });
		Q.put(PX.grid(HEAD, HEADMAP), Math.round(hx) - 7, Math.round(hy) - 7);
		// a pencil behind the ear
		Q.line(Math.round(hx + 3), Math.round(hy - 4), Math.round(hx + 6), Math.round(hy - 2), 0xe0b040); Q.px(Math.round(hx + 3), Math.round(hy - 4), 0x4a3424);
	}
	function techArm(Q, name) {
		var a = ARMS[name], J = POSE[a[0]], j = { head: null, sh: J.sh, hip: J.hip, face: -1, armN: [a[1], a[2], a[3], a[4]] }, hx = a[3], hy = a[4], t = a[5], ex, ey, ux, uy, d;
		// what is in the hand first, the hand over it
		if (t === 1) { P_tool(Q, hx - 1, hy - 1, hx - 9, hy - 4); }
		if (t === 2) { P_tool(Q, hx - 1, hy - 1, hx - 9, hy - 3); }
		if (t === 3) { P_tool(Q, hx, hy - 1, hx - 3, hy - 9); }
		if (t === 4 || t === 5) { P_tool(Q, hx + 1, hy, hx + 6, hy + 6); }
		if (t === 6) { P_tool(Q, hx - 1, hy - 1, hx - 10, hy - 8); }
		A.person(Q, j, LOOK, "armN");
		// the elbow's fold, a white shirt cuff at the wrist
		ex = a[1]; ey = a[2]; ux = hx - ex; uy = hy - ey; d = Math.sqrt(ux * ux + uy * uy) || 1; ux /= d; uy /= d;
		Q.lock = true;
		Q.line(ex - uy * 1.5 + ux, ey + ux * 1.5 + uy, ex + uy * 1.5 + ux * 2, ey - ux * 1.5 + uy * 2, COAT[0]);
		Q.px(Math.round(ex + 0.5), Math.round(ey - 2), COAT[2]);
		Q.lock = false;
		Q.line(hx - ux * 3.2 - uy * 1.6, hy - uy * 3.2 + ux * 1.6, hx - ux * 3.2 + uy * 1.6, hy - uy * 3.2 - ux * 1.6, 0xf0ece0);
		Q.line(hx - ux * 2.4 - uy * 1.4, hy - uy * 2.4 + ux * 1.4, hx - ux * 2.4 + uy * 1.4, hy - uy * 2.4 - ux * 1.4, 0xb8b0a0);
		// the hand, dark-edged so it reads against the cabinet
		Q.ellipse(hx - 0.3, hy - 0.3, 2.9, 2.7, 0x4a2418);
		solid(Q, SKIN, function (L) { L.ellipse(hx, hy, 2.4, 2.2, 1); }, { hi: 1, lo: 1, light: 1 });
		Q.px(Math.round(hx - 1), Math.round(hy - 1), SKIN[2]);
		if (t === 4) { Q.px(Math.round(hx - 2), Math.round(hy - 1), SKIN[2]); Q.px(Math.round(hx - 2), Math.round(hy + 1), SKIN[0]); }
		if (t === 5) { Q.px(Math.round(hx - 2), Math.round(hy), SKIN[2]); Q.px(Math.round(hx - 1), Math.round(hy - 2), SKIN[0]); }
	}
	// a screwdriver: the yellow handle in the fist, the shaft out to the tip
	function P_tool(Q, x0, y0, x1, y1) {
		Q.line(x0 + 0.7, y0 + 0.7, x1 + 0.7, y1 + 0.7, 0x22262c); Q.line(x0, y0, x1, y1, 0xd8e0e8); Q.px(Math.round(x1), Math.round(y1), 0xffffff);
		Q.rect(Math.round(x0) - 2, Math.round(y0) - 2, 4, 4, 0x6a4a10); Q.rect(Math.round(x0) - 1, Math.round(y0) - 1, 3, 3, 0xe0c040); Q.px(Math.round(x0) - 1, Math.round(y0) - 1, 0xfff0a0);
	}
	// the pixels of a figure nearest its front edge (the side turned to the screen): n pixels in from the leftmost of
	// each row above yMax
	function frontOf(P, sp, n, yMax) {
		var src = sp.src, L = new Surface(src.w, src.h, src.ox, src.oy), x, y, k, i, c;
		for (y = 0; y < Math.min(src.h, yMax - src.oy); y++) {
			for (x = 0; x < src.w; x++) { if (src.m[y * src.w + x]) { break; } }
			for (k = 0; k < n && x + k < src.w; k++) {
				i = y * src.w + x + k;
				if (src.m[i]) { c = src.c[i * 3] << 16 | src.c[i * 3 + 1] << 8 | src.c[i * 3 + 2]; L.px(src.ox + x + k, src.oy + y, k ? mix(c, 0x7a96d8, 0.22) : mix(c, 0x9ab4f0, 0.5)); }
			}
		}
		return P.sprite(L.trim());
	}
	// the lamp behind him: a warm edge on the top of each column and the back of each row, above the seat
	function rimBack(L, yMax) {
		var x, y, i, c, w = L.w, h = L.h, k;
		for (y = 0; y < Math.min(h, yMax - L.oy); y++) {
			for (x = w - 1; x >= 0; x--) { if (L.m[y * w + x]) { break; } }
			for (k = 0; k < 2 && x - k >= 0; k++) { i = y * w + x - k; if (L.m[i]) { c = L.c[i * 3] << 16 | L.c[i * 3 + 1] << 8 | L.c[i * 3 + 2]; L.px(L.ox + x - k, L.oy + y, mix(c, 0xffc080, k ? 0.18 : 0.42)); } }
		}
		for (x = 0; x < w; x++) {
			for (y = 0; y < h; y++) { if (L.m[y * w + x]) { break; } }
			if (y < h && L.oy + y < yMax - 22) { i = y * w + x; c = L.c[i * 3] << 16 | L.c[i * 3 + 1] << 8 | L.c[i * 3 + 2]; L.px(L.ox + x, L.oy + y, mix(c, 0xffd8a0, 0.45)); }
		}
	}
	function technician(P, S) {
		var k, n, L;
		S.tech = {}; S.techF = {}; S.arm = {};
		for (k in POSE) {
			if (POSE.hasOwnProperty(k)) {
				L = new Surface(70, 100, 256, 136);
				techBody(L, k);
				rimBack(L, 190);
				S.tech[k] = P.sprite(L.trim());
				S.techF[k] = frontOf(P, S.tech[k], 2, 196);
			}
		}
		for (n in ARMS) {
			if (ARMS.hasOwnProperty(n)) { L = new Surface(56, 50, 252, 140); techArm(L, n); S.arm[n] = P.sprite(L.trim()); }
		}
		// the stool: a round seat, three legs and a ring for the feet
		L = new Surface(40, 60, 284, 184);
		solid(L, [0x2a2a2e, 0x46464c, 0x7a7a82], function (Q) { Q.rect(292, 190, 4, 3, 1); }, { hi: 1, lo: 1, light: 1 });
		L.line(298, 192, 288, WALLB, 0x3a3a40); L.line(310, 192, 318, WALLB, 0x2a2a30); L.line(304, 192, 304, WALLB, 0x4a4a52); L.line(305, 192, 305, WALLB, 0x6a6a72);
		L.ellipse(303, 207, 12, 2, 0x4a4a52); L.eraser = true; L.ellipse(303, 207, 10, 1, 1); L.eraser = false; L.rect(292, 206, 22, 1, 0x7a7a82);
		L.ellipse(304, 189, 13, 2.4, 0x5a2a22); L.ellipse(304, 188.4, 12, 1.6, 0x8a4232); L.rect(292, 190, 25, 1, 0x3a1a14);
		S.stool = P.sprite(L.trim());
		// blinks: the eye shut, for each body
		S.blink = {};
		for (k in POSE) {
			if (POSE.hasOwnProperty(k)) {
				(function (J) {
					S.blink[k] = P.sprite(["s", "d"], { s: SKIN[1], d: 0x6a3a2e });
					S.blink[k].x = Math.round(J.head[0]) - 5; S.blink[k].y = Math.round(J.head[1]) - 1;
				})(POSE[k]);
			}
		}
	}

	// ---------------------------------------------------------------- the cat on the set
	var CAT = [0x8a4426, 0xd08038, 0xf0b060], CAT_ST = 0x9a4e24, CAT_CR = [0xb8987a, 0xe8d4b4, 0xfff0d8];
	function catBody(Q, breath) {
		var b = breath, k, x;
		// a curled loaf: shoulders, a rounder haunch, flat where it lies on the warm cabinet
		solid(Q, CAT, function (L) { L.blobs([[239, 126.5 - b * 0.5, 11, 6 + b * 0.5], [252, 125.4 - b * 0.6, 10.5, 7.2 + b * 0.6], [260.5, 127, 6.4, 5.6]], 1); L.rect(230, 128, 35, 5, 1); }, { hi: 1, lo: 2, light: 1 });
		// stripes: short, curving back over the spine, a ring round the haunch
		Q.lock = true;
		for (k = 0; k < 6; k++) { x = 233.5 + k * 4.4 + (k > 3 ? 1 : 0); Q.curve([x, 116, x + 1.4, 119.5, x + 0.6, 122.5 + (k & 1) * 1.5], CAT_ST, 1); }
		Q.curve([255, 120.5, 259, 119.5, 263, 122], CAT_ST, 1); Q.curve([257, 124, 260.5, 123.5, 263, 125.5], CAT_ST, 1);
		Q.lock = false;
		// the body turns away from the lamp underneath
		Q.lock = true; Q.rect(236, 130, 27, 2, 0xb06430); Q.rect(244, 129, 17, 1, 0xb06430); Q.lock = false;
		// a dark seam where fur meets the cabinet, the pale belly and the front paws tucked under the chin
		Q.rect(232, 132, 30, 1, CAT[0]);
		solid(Q, CAT_CR, function (L) { L.ellipse(231.5, 131.6, 5, 1.6, 1); }, { hi: 1, lo: 1, light: 1 });
		Q.px(229, 132, CAT_CR[0]); Q.px(232, 132, CAT_CR[0]);
	}
	function catHead(Q, ear, yawn) {
		var hy = 124.5;
		solid(Q, CAT, function (L) {
			L.ellipse(229, hy, 6, 5.2, 1);
			L.poly([223.2, hy - 1.5, 223.8, hy - 8.8, 228, hy - 4.4], 1);
			if (ear) { L.poly([230.4, hy - 4.4, 236.6, hy - 7, 234.8, hy - 1.6], 1); } else { L.poly([230.2, hy - 4.4, 234.2, hy - 8.8, 234.8, hy - 1.5], 1); }
		}, { hi: 1, lo: 1, light: 1 });
		Q.lock = true;
		// the tabby M, inner ears
		Q.px(227, hy - 4, CAT_ST); Q.px(229, hy - 5, CAT_ST); Q.px(231, hy - 4, CAT_ST); Q.px(229, hy - 3, CAT_ST);
		Q.px(224, hy - 6, 0xd88a78); Q.px(224, hy - 5, 0xb86a58); if (!ear) { Q.px(233, hy - 6, 0xd88a78); }
		// a pale muzzle and chin
		Q.ellipse(229.5, hy + 2.8, 2.8, 1.9, CAT_CR[1]); Q.px(227, hy + 4, CAT_CR[0]); Q.px(232, hy + 4, CAT_CR[0]);
		Q.lock = false;
		if (yawn) {
			Q.rect(226, hy - 1, 2, 1, 0x5a2a18); Q.rect(231, hy - 1, 2, 1, 0x5a2a18);
			Q.ellipse(229.5, hy + 3, 1.8, 2, 0x5a1a1a); Q.px(229, hy + 4, 0xd87a8a); Q.px(228, hy + 1, 0xffffff); Q.px(231, hy + 1, 0xffffff);
		} else {
			// eyes shut: two short lids that droop at the outer end
			Q.px(225, hy - 1, 0x5a2a18); Q.px(226, hy, 0x4a2014); Q.px(227, hy, 0x4a2014);
			Q.px(233, hy - 1, 0x5a2a18); Q.px(232, hy, 0x4a2014); Q.px(231, hy, 0x4a2014);
			Q.px(229, hy + 2, 0xc8706a); Q.px(230, hy + 2, 0xc8706a); Q.px(229, hy + 3, 0x8a4a3a);
		}
		Q.px(224, hy + 2, 0xfff0d8); Q.px(235, hy + 2, 0xfff0d8);
	}
	// the tail: 0 curled along the front, 1 its tip lifted, 2 slipping off the front, 3 hanging over the screen,
	// 4 hanging with the tip curled, 5 being lifted back
	function catTail(Q, k) {
		var p = [[265, 129, 262, 133.5, 252, 134, 242, 133.5], [265, 129, 262, 133.5, 252, 134, 244, 132, 241, 130], [265, 129, 262, 134, 258, 138, 255, 141], [265, 129, 262, 134, 257, 141, 254.5, 148, 252.5, 153], [265, 129, 262, 134, 257, 141, 254.5, 147, 256, 151.5], [265, 129, 263.5, 134, 260, 140, 257, 143, 254, 143]][k];
		solid(Q, CAT, function (L) { L.curve(p, 1, function (t) { return 3.2 - t * 1.2; }); }, { hi: 1, lo: 1, light: 1 });
		Q.lock = true; Q.px(p[p.length - 2], p[p.length - 1], CAT_ST); Q.lock = false;
		Q.px(Math.round(p[p.length - 2]), Math.round(p[p.length - 1]), CAT[0]);
		if (k >= 3 && k <= 4) { Q.lock = true; Q.rect(256, 140, 3, 1, CAT_ST); Q.rect(254, 145, 3, 1, CAT_ST); Q.lock = false; }
	}
	function cat(P, S) {
		var k;
		S.cat = []; S.catHead = []; S.catTail = [];
		for (k = 0; k < 2; k++) { (function (b) { var L = new Surface(52, 30, 220, 108); catBody(L, b); S.cat.push(P.sprite(L.trim())); })(k); }
		for (k = 0; k < 3; k++) { (function (e) { var L = new Surface(24, 24, 218, 110); catHead(L, e === 1, e === 2); S.catHead.push(P.sprite(L.trim())); })(k); }
		for (k = 0; k < 6; k++) { (function (e) { var L = new Surface(32, 36, 236, 124); catTail(L, e); S.catTail.push(P.sprite(L.trim())); })(k); }
	}

	// ---------------------------------------------------------------- small moving things
	function critters(P, S) {
		var k;
		// the moth round the lamp
		S.moth = [P.sprite(["a.a", ".b."], { a: 0xc8b890, b: 0x6a5a40 }), P.sprite([".b.", "aba"], { a: 0xa89870, b: 0x6a5a40 }), P.sprite(["aba"], { a: 0x8a7a5a, b: 0x5a4a30 })];
		// someone walking past outside, four steps of the walk, in a long coat and a hat
		S.walker = [];
		for (k = 0; k < 4; k++) {
			(function (f) {
				var L = new Surface(18, 36, 0, 0), sw = [3, 1, -3, -1][f], J = { head: [9, 5], sh: [8.6, 10], hip: [8.8, 21], face: 1, armN: [8 - sw * 0.5, 16, 8 - sw * 0.9, 21], armF: [9 + sw * 0.5, 16, 9 + sw * 0.9, 21], legN: [9 + sw * 0.7, 27, 9 + sw, 33], legF: [9 - sw * 0.7, 27, 9 - sw, 33] };
				A.person(L, J, { skin: [0x4a3436, 0x6a4c48, 0x8a6458], top: [0x1e1e30, 0x2e2e46, 0x4a4a68], bottom: [0x141420, 0x1e1e2e, 0x30304a], sleeve: 1, trouser: 1, shoe: [0x0e0e14, 0x1a1a22, 0x2a2a36], hair: [0x1a141a, 0x2a2028, 0x3a3038], style: "short", size: 2.8, light: 1 });
				// the coat's skirt to the knee, swinging with the stride, and a trilby
				solid(L, [0x1e1e30, 0x2e2e46, 0x4a4a68], function (M) { M.poly([5.6, 18, 12.4, 18, 13.2 + sw * 0.25, 28, 4.8 + sw * 0.25, 28], 1); }, { hi: 1, lo: 1, light: 1 });
				L.rect(6, 0, 6, 3, 0x2a2430); L.rect(6, 0, 6, 1, 0x3a3444); L.rect(4, 3, 10, 1, 0x1e1a24); L.rect(6, 2, 6, 1, 0x4a3a2a);
				S.walker.push(P.sprite(L.trim()));
			})(k);
		}
	}

	// ---------------------------------------------------------------- lights that change while it runs
	function lights(P, S) {
		var n, s, m, x, y;
		// the pixels of each screen as the finished picture shows them
		S.mask = {};
		for (n in SCR) {
			if (SCR.hasOwnProperty(n)) {
				s = SCR[n]; m = new Uint8Array(s[2] * s[3]);
				for (y = 0; y < s[3]; y++) { for (x = 0; x < s[2]; x++) { if (P.zb[(s[1] + y - P.top) * 480 + s[0] + x] === s[4]) { m[y * s[2] + x] = 1; } } }
				S.mask[n] = m;
			}
		}
		// each screen's flicker on what is near it, cut off by the cabinet it sits in
		function glowOf(cx, cy, rx, ry, col, kk, cut) {
			return P.light({ col: col, k: kk, levels: 2, blend: true, soft: 0 }, function (Q) {
				Q.glow(cx, cy, rx, ry, 0xffffff, 1, 1.3);
				if (cut) { Q.rect(cut[0], cut[1], cut[2], cut[3], 0); }
			});
		}
		S.lt = {
			stat: glowOf(146, 100, 30, 20, 0xd8dcf0, 0.3, SCR.stat),
			test: glowOf(269, 56, 30, 18, 0xe8e4d8, 0.22, SCR.test),
			cartoon: glowOf(230, 54, 22, 16, 0xe8e4d8, 0.22, SCR.cartoon),
			weather: glowOf(427, 56, 28, 16, 0x6a9ae8, 0.28, SCR.weather),
			west: glowOf(432, 178, 46, 38, 0xffa050, 0.3, SCR.western)
		};
		// the set on the bench lights the mat and the lead in front of it
		S.lt.bench = P.light({ levels: 3, soft: 0, fn: function (c, a) { return PX.add(mix(c, 0x9ab4ff, 0.2 * a), 0x101830, a); } }, function (Q) {
			Q.clip = P.zmask(Z_BENCH, Z_BOBJ);
			Q.glow(242, 182, 56, 14, 0xffffff, 1, 1.2);
			Q.clip = null;
		});
		// the neon sign
		S.lt.neon = P.light({ col: 0xff5a7a, k: 0.3, levels: 2, blend: true, soft: 0 }, function (Q) { Q.glow(88, 124, 30, 18, 0xffffff, 1, 1.8); Q.rect(S.neonBox[0], S.neonBox[1], S.neonBox[2], S.neonBox[3], 0); });

	}

	// smoke or steam from a point, like FX.puffs but in fixed typed arrays (FX.puffs makes an object for every puff).
	// o: x, y, n (most at once), rate, rise, drift, spread, life, r0, r1, sway, table, z
	function puffer(R, o) {
		var N = o.n || 16, X = new Float32Array(N), Y = new Float32Array(N), V = new Float32Array(N), A = new Float32Array(N), L = new Float32Array(N), acc = 0, r = R.rnd;
		return {
			on: true,
			draw: function (dt, t) {
				var k, f, rad;
				if (this.on) { acc += dt * o.rate * R.life; }
				while (acc >= 1) {
					acc -= 1;
					for (k = 0; k < N && L[k] > 0; k++) { }
					if (k < N) { X[k] = o.x + (r() - 0.5) * o.spread; Y[k] = o.y; V[k] = o.drift + (r() - 0.5) * 3; A[k] = 0; L[k] = o.life * (0.75 + r() * 0.5); }
				}
				for (k = 0; k < N; k++) {
					if (L[k] <= 0) { continue; }
					A[k] += dt; if (A[k] >= L[k]) { L[k] = 0; continue; }
					f = A[k] / L[k];
					Y[k] -= o.rise * dt * (1 - f * 0.4); X[k] += (V[k] + Math.sin(t * 1.9 + k * 1.7 + Y[k] * 0.3) * (o.sway || 0)) * dt;
					rad = o.r0 + (o.r1 - o.r0) * f;
					R.disc(X[k], Y[k], rad, rad * 0.85, o.table, f < 0.12 ? 0.5 + f * 4 : 1 - (f - 0.12) / 0.88, o.z);
				}
			}
		};
	}

	// ---------------------------------------------------------------- the running picture
	function start(R, S) {
		var top = R.top, ib = R.ib, W = 480, i, k;
		// where each screen's pixels sit in the frame, and which pixel of a show's frame each one shows
		function plan(name) {
			var s = SCR[name], m = S.mask[name], n = 0, x, y, d, l;
			for (k = 0; k < m.length; k++) { if (m[k]) { n++; } }
			d = new Int32Array(n); l = new Int32Array(n); n = 0;
			for (y = 0; y < s[3]; y++) { for (x = 0; x < s[2]; x++) { if (m[y * s[2] + x]) { d[n] = (s[1] + y - top) * W + s[0] + x; l[n] = y * s[2] + x; n++; } } }
			return { d: d, l: l, x: s[0], y: s[1], w: s[2], h: s[3], m: m };
		}
		var SP = { test: plan("test"), stat: plan("stat"), weather: plan("weather"), cartoon: plan("cartoon"), west: plan("western"), bench: plan("bench") };
		function blit(p, q) { var d = p.d, l = p.l, n = d.length, j, v; for (j = 0; j < n; j++) { v = q[l[j]]; if (v) { ib[d[j]] = v; } } }
		// a frame shown with its rows moved down by off (wrapping round every period rows; rows past the picture are the
		// black bar between one frame and the next), and the rows near the bar pulled sideways
		var black = R.col(0x0a0c10), barCol = R.col(0x16181e);
		function rolled(p, q, off, period, tear, sh) {
			var d = p.d, l = p.l, n = d.length, j, ly, lx, sy, v, w = p.w, h = sh || p.h, sx;
			for (j = 0; j < n; j++) {
				ly = (l[j] / w) | 0; lx = l[j] - ly * w;
				sy = ((ly + off) % period + period) % period;
				if (sy >= h) { ib[d[j]] = sy === h || sy === period - 1 ? barCol : black; continue; }
				sx = lx;
				if (tear) { sx = lx + Math.round(Math.sin(sy * 0.9 + off * 0.3) * tear * (sy < 4 ? (4 - sy) / 4 : 0)); if (sx < 0) { sx = 0; } else if (sx >= w) { sx = w - 1; } }
				v = q[sy * w + sx]; if (v) { ib[d[j]] = v; }
			}
		}
		// a sprite drawn inside a screen only (the rider crossing the western)
		function inside(p, sp, x, y) {
			var sx, sy, lx, ly, v, q = sp.q;
			for (sy = 0; sy < sp.h; sy++) {
				ly = y + sy - p.y; if (ly < 0 || ly >= p.h) { continue; }
				for (sx = 0; sx < sp.w; sx++) {
					lx = x + sx - p.x; if (lx < 0 || lx >= p.w || !p.m[ly * p.w + lx]) { continue; }
					v = q[sy * sp.w + sx]; if (v) { ib[(p.y + ly - top) * W + p.x + lx] = v; }
				}
			}
		}
		// a light cut down to the columns on show (a tall source shows 270 of 480): R.lit walks its whole box every frame
		var cropX0 = -1, cropX1 = -1, LT = {}, ltNames = ["stat", "test", "cartoon", "weather", "west", "bench", "neon"];
		function crop(L) {
			var a = Math.max(L.x, R.x0), b = Math.min(L.x + L.w, R.x1), w = Math.max(0, b - a), m = new Uint8Array(Math.max(1, w * L.h)), y, x;
			for (y = 0; y < L.h; y++) { for (x = 0; x < w; x++) { m[y * w + x] = L.mask[y * L.w + a - L.x + x]; } }
			return { x: a, y: L.y, w: w, h: L.h, mask: m, tables: L.tables, levels: L.levels };
		}
		var TV = S.lt.bench;
		function tb(lv) { lv = clamp(lv, 0, 3) | 0; return lv ? TV.tables[lv] : null; }

		// ---- the shows: their own clocks
		var statF = 0, statOff = 0, statTick = -1, weatherF = 0, weatherT = 0, cartF = 0, cartT = 0, iris = -1, irisDue = R.every(50, 90);
		var westShot = 0, westT = 0, westLen = 9, riderX = -12, riderF = 0, blinkW = 0, hum = 0, humTb = R.tint(0x000000, 0.18);
		var newsF = 0, newsT = 0, talk = 0;
		var scopeCol = R.col(0x9af0a0), scopeDim = R.col(0x3a9a58), scopeHot = R.col(0xe8ffe8);
		// ---- the story: the bench set's picture rolls; the technician turns the hold until it locks
		var beat = { st: 0, t: 0, next: 9 + R.rnd() * 6, off: 0, v: 0, lockAt: 0, tw: 0 };
		var PER = SCR.bench[3] + BAR;
		// ---- the cat
		var breathT = 0, earDue = R.every(7, 15), ear = 0, tipDue = R.every(5, 11), tip = 0, yawnDue = R.every(70, 120), yawn = -1;
		var tail = { st: 0, t: 0, next: 26 + R.rnd() * 20 };
		// ---- the technician's small habits
		var blinkDue = R.every(2.5, 6), shut = 0, twistDue = R.every(2.5, 5), twist = 0, nod = 0;
		// ---- the rest: moth, smoke, steam, the pendulum, the clocks, passers-by, headlights, neon
		var moth = { x: LX, y: LY + 14, rest: 0, restDue: R.every(25, 50), a: 0 }, mothT = 0;
		var smoke = puffer(R, { x: S.iron[0], y: S.iron[1], n: 14, rate: 3.2, rise: 7, drift: -0.8, spread: 0.6, life: 3.4, r0: 0.5, r1: 1.7, sway: 3, table: R.tint(0xc8c0b0, 0.4), z: Z_OBJ });
		var steam = puffer(R, { x: S.tea[0], y: S.tea[1], n: 6, rate: 0.9, rise: 6, drift: 0.4, spread: 2, life: 3, r0: 0.6, r1: 2.4, sway: 1.5, table: R.tint(0xe8dcd0, 0.3), z: Z_OBJ });
		var motes = FX.motes(R, { x0: 252, y0: 112, x1: 330, y1: 176, n: 12, cols: [0xa8804a, 0xffd890], speed: 3, z: Z_OBJ });
		var brass = R.col(0xd8b050), brassD = R.col(0x8a6a2a), red = R.col(0xc83c34);
		var walker = { x: -30, v: 0, wait: 6 + R.rnd() * 8, ph: 0 }, oWalk = { z: Z_PASS, flip: false, table: null }, warmTb = R.tint(0xf0a070, 0.3);
		var carDue = R.every(40, 80), car = -1, carDir = 1, carTb = R.lighten(0xd8e0ff, 0.12), carTb2 = R.lighten(0xd8e0ff, 0.06), carBody = R.col(0x101018), carLamp = R.col(0xfff0c0), carTail = R.col(0xc83c34);
		var neonDue = R.every(9, 22), neonT = -1, neonDim = R.col(0x8a3a52), neonPx = [], dialGlow = R.col(0xffd890);
		var oF = { table: null }, oArm = { table: null };
		var nx, ny;
		// the pixels of the neon letters, so one can stutter
		for (ny = S.neonBox[1]; ny < S.neonBox[1] + S.neonBox[3]; ny++) { for (nx = S.neonBox[0] + 9; nx < S.neonBox[0] + 19; nx++) { i = (ny - top) * W + nx; if (R.base[i] === R.col(0xff7c9c) || R.base[i] === R.col(0xffb4c4)) { neonPx.push(i); } } }
		neonPx = new Int32Array(neonPx);

		// is any of a screen in the columns on show
		function seen(p) { return p.x < R.x1 && p.x + p.w > R.x0; }
		function showsDraw(dt, t) {
			var f, u;
			// the test card, with the slow dark band of mains hum rolling down it
			blit(SP.test, S.shows.test[0].q);
			hum = (hum + dt * 3) % 26;
			R.map(SP.test.x, SP.test.y + Math.round(hum) - 4, SP.test.w, 3, humTb, Z_SCR, true);
			// snow: a new grain ten times a second, at a new height
			if ((t * 10 | 0) !== statTick) { statTick = t * 10 | 0; statF = (R.rnd() * 6) | 0; statOff = (R.rnd() * 18) | 0; }
			rolled(SP.stat, S.shows.stat[statF].q, statOff, SCR.stat[3] * 2, 0, SCR.stat[3] * 2);
			// the weather: the clouds come in over the island, then the loop starts again
			weatherT += dt;
			while (weatherT > (weatherF === 9 ? 2.4 : 0.7)) { weatherT -= weatherF === 9 ? 2.4 : 0.7; weatherF = (weatherF + 1) % 10; }
			if (seen(SP.weather)) { blit(SP.weather, S.shows.weather[weatherF].q); }
			// the cartoon bounces six times a second; now and then the iris closes on it and opens on the next reel
			cartT += dt; while (cartT > 0.16) { cartT -= 0.16; cartF = (cartF + 1) % 4; }
			blit(SP.cartoon, S.shows.cartoon[cartF].q);
			if (iris < 0 && irisDue(dt)) { iris = 0; }
			if (iris >= 0) {
				iris += dt; u = iris < 1 ? 1 - iris : iris < 1.6 ? 0 : iris < 2.6 ? iris - 1.6 : 1;
				if (iris > 2.6) { iris = -1; } else { irisMask(SP.cartoon, u); }
			}
			// the western: the rider crosses the sunset; a close shot of him under his hat; again
			westT += dt;
			if (westT > westLen) { westT = 0; westShot = westShot ? 0 : 1; westLen = westShot ? 4 + R.rnd() * 2 : 9; riderX = -12; }
			if (westShot === 0) {
				riderX += dt * 5.5; riderF = (t * 9 | 0) % 4;
				if (seen(SP.west)) { blit(SP.west, S.shows.west[0].q); inside(SP.west, S.rider[riderF], SP.west.x + Math.round(riderX), SP.west.y + 12); }
			} else {
				blinkW = westT % 3.1 > 2.9 ? 2 : 1;
				if (seen(SP.west)) { blit(SP.west, S.shows.west[blinkW].q); }
			}
			void f;
		}
		var irisCol = R.col(0x0a0c10);
		function irisMask(p, u) {
			var j, ly, lx, dx, dy, r = u * 11;
			for (j = 0; j < p.d.length; j++) { ly = (p.l[j] / p.w) | 0; lx = p.l[j] - ly * p.w; dx = lx - p.w / 2 + 0.5; dy = (ly - p.h / 2 + 0.5) * 1.2; if (dx * dx + dy * dy > r * r) { ib[p.d[j]] = irisCol; } }
		}
		function scopeDraw(t, wild) {
			var x, y, yy, sc = S.scope, cy = sc[1] + sc[3] / 2, a = 5.5, ph = t * 3.2, last = -1, hot = (t * 11 | 0) % (sc[2] - 2) + 1, hy = -1;
			for (x = 1; x < sc[2] - 1; x++) {
				y = Math.sin(x * 0.55 + ph) * a;
				if (wild > 0) { y = y * (1 - wild) + wild * (Math.sin(x * 1.7 + t * 23) * 4 + Math.sin(x * 0.31 - t * 9) * 3); }
				if (SSO.mic) y = SSO.mic.wave(x / sc[2],0) * a;
				yy = Math.round(cy + y);
				if (yy < sc[1] + 1) { yy = sc[1] + 1; } else if (yy > sc[1] + sc[3] - 2) { yy = sc[1] + sc[3] - 2; }
				R.px(sc[0] + x, yy, scopeCol);
				if (last >= 0 && Math.abs(yy - last) > 1) { R.line(sc[0] + x, last, sc[0] + x, yy, scopeDim); R.px(sc[0] + x, yy, scopeCol); }
				last = yy;
				if (x === hot) { hy = yy; }
			}
			if (hy >= 0) { R.px(sc[0] + hot, hy, scopeHot); }
		}
		function beatStep(dt) {
			var b = beat, rem;
			b.t += dt; b.next -= dt;
			if (b.st === 0) {
				if (b.next <= 0 && tail.st === 0) { b.st = 1; b.t = 0; b.v = 0; b.next = 20 + R.rnd() * 10; }
			} else if (b.st === 1) {
				// the picture slips, then rolls faster
				b.v = Math.min(14, b.v + dt * 10);
				if (b.t > 2.4) { b.st = 2; b.t = 0; b.tw = 0; }
			} else if (b.st === 2) {
				// each small turn of the knob slows the roll
				b.tw += dt;
				b.v = Math.max(2.2, 14 - b.t * 4);
				if (b.t > 2.8) { b.st = 3; b.t = 0; b.lockAt = Math.ceil((b.off + 3) / PER) * PER; }
			} else if (b.st === 3) {
				// the frame drifts into place and holds
				rem = b.lockAt - b.off;
				b.v = Math.max(0.6, rem * 1.6);
				if (rem <= 0.3) { b.off = 0; b.v = 0; b.st = 4; b.t = 0; }
			} else if (b.st === 4 && b.t > 7.5) { b.st = 5; b.t = 0; }
			else if (b.st === 5 && b.t > 0.6) { b.st = 0; b.t = 0; }
			if (b.st >= 1 && b.st <= 3) { b.off += b.v * dt; if (b.st < 3 && b.off > PER * 40) { b.off -= PER * 40; } }
		}
		function tailStep(dt) {
			var a = tail;
			a.t += dt; a.next -= dt;
			if (a.st === 0) { if (a.next <= 0 && beat.st === 0 && beat.next > 10) { a.st = 1; a.t = 0; a.next = 40 + R.rnd() * 30; } }
			else if (a.st === 1 && a.t > 2.2) { a.st = 2; a.t = 0; }
			else if (a.st === 2 && a.t > 4.5) { a.st = 3; a.t = 0; }
			else if (a.st === 3 && a.t > 2) { a.st = 0; a.t = 0; }
		}

		return function (dt, t) {
			var pose = "idle", arm = "work", tailF = 0, lean = 0, f, lvB, u, b = beat, x;
			// ---- outside: someone walks past now and then; a car's lamps sweep the shop
			if (walker.v === 0) {
				walker.wait -= dt;
				if (walker.wait <= 0 && R.life > 0) { walker.v = R.rnd() < 0.5 ? 9 : -9; walker.x = walker.v > 0 ? -20 : 124; walker.wait = 25 + R.rnd() * 30; }
			} else {
				walker.x += walker.v * dt; walker.ph += Math.abs(walker.v) * dt;
				if (walker.v > 0 ? walker.x > 124 : walker.x < -20) { walker.v = 0; }
				else {
					oWalk.flip = walker.v < 0; oWalk.table = Math.abs(walker.x + 6 - 92) < 14 ? warmTb : null;
					f = S.walker[(walker.ph / 4.5 | 0) % 4];
					R.spr(f, Math.round(walker.x), 150 - f.h, oWalk);
				}
			}
			if (car < 0 && R.life > 0 && carDue(dt)) { car = 0; carDir = R.rnd() < 0.5 ? 1 : -1; }
			if (car >= 0) {
				car += dt / 3.2;
				if (car > 1) { car = -1; }
				else {
					x = carDir > 0 ? -40 + car * 200 : 160 - car * 200;
					R.rect(x, 155, 30, 7, carBody, Z_OUTN); R.rect(x + 6, 151, 16, 4, carBody, Z_OUTN);
					R.px(carDir > 0 ? x + 29 : x, 158, carLamp, Z_OUTN); R.px(carDir > 0 ? x : x + 29, 158, carTail, Z_OUTN);
					sweep(car, carDir);
				}
			}
			// the neon hums; now and then a letter stutters
			if (neonT < 0 && neonDue(dt)) { neonT = 0; }
			u = 1;
			if (neonT >= 0) { neonT += dt; if (neonT > 0.7) { neonT = -1; } else if (Math.sin(neonT * 47) + Math.sin(neonT * 19) > 0.3) { u = 0.6; for (i = 0; i < neonPx.length; i++) { ib[neonPx[i]] = neonDim; } } }
			R.lit(LTc("neon"), u * (0.88 + 0.14 * Math.sin(t * 5.3) * Math.sin(t * 1.3)));

			// ---- every screen
			showsDraw(dt, t);
			beatStep(dt);
			if (b.st >= 1 && b.st <= 3) { rolled(SP.bench, S.shows.news[newsF].q, Math.round(b.off), PER, b.st < 3 ? 3 : 1); }
			else {
				newsT += dt; while (newsT > 0.25) { newsT -= 0.25; talk = (talk + 1) % 9; newsF = talk === 8 ? 2 : (talk % 3 === 1 ? 1 : 0); }
				blit(SP.bench, S.shows.news[newsF].q);
			}
			// the radio dials breathe a little
			for (i = 0; i < S.dials.length; i++) { if (Math.sin(t * 0.7 + i * 2) > 0.6) { R.rect(S.dials[i][0], S.dials[i][1], S.dials[i][2], 1, dialGlow, S.dials[i][3]); } }
			// their light on what is near them
			R.lit(LTc("stat"), 0.75 + 0.25 * Math.sin(t * 17) * Math.sin(t * 5.1));
			R.lit(LTc("test"), 0.9);
			R.lit(LTc("cartoon"), iris >= 0 ? 0.3 : 0.8 + 0.2 * Math.sin(t * 9));
			R.lit(LTc("weather"), 0.85);
			R.lit(LTc("west"), westShot ? 0.45 : 1);
			// the oscilloscope: steady, then wild while the picture rolls, then clean again
			scopeDraw(t, b.st >= 1 && b.st <= 2 ? 0.8 : b.st === 3 ? 0.4 : 0);
			// the pendulum, and the second hand on the big clock
			u = Math.sin(t * 3.927) * 0.3;
			R.line(S.pend[0], S.pend[1], S.pend[0] + Math.sin(u) * S.pend[2], S.pend[1] + Math.cos(u) * S.pend[2], brassD);
			R.rect(Math.round(S.pend[0] + Math.sin(u) * S.pend[2]) - 1, Math.round(S.pend[1] + Math.cos(u) * S.pend[2]) - 1, 3, 3, brass);
			u = (Math.floor(t) % 60) * (2 * Math.PI / 60);
			R.line(CLK[0], CLK[1], CLK[0] + Math.sin(u) * (CLK[2] - 1.5), CLK[1] - Math.cos(u) * (CLK[2] - 1.5), red);

			// the set's light on the bench, and dust in the lamp light, behind the cat and the technician
			cropAll();
			R.lit(LT.bench, b.st >= 1 && b.st <= 3 ? 0.55 + 0.45 * ((t * 6 | 0) % 2) : 0.85 + 0.15 * Math.sin(t * 1.3));
			motes.draw(dt);
			// ---- the cat: breathing, an ear, the tip of the tail, the tail that slips down over the screen
			tailStep(dt);
			breathT += dt;
			if (ear <= 0 && earDue(dt)) { ear = 0.45; }
			if (ear > 0) { ear -= dt; }
			if (tip <= 0 && tipDue(dt)) { tip = 0.6; }
			if (tip > 0) { tip -= dt; }
			if (yawn < 0 && R.life > 0 && yawnDue(dt)) { yawn = 0; }
			if (yawn >= 0) { yawn += dt; if (yawn > 2.2) { yawn = -1; } }
			if (tail.st === 1) { tailF = tail.t < 1.1 ? 2 : 3; }
			else if (tail.st === 2) { tailF = tail.t % 1.6 > 1.3 ? 4 : 3; }
			else if (tail.st === 3) { tailF = tail.t < 0.4 ? 3 : tail.t < 1.4 ? 5 : 0; }
			else { tailF = tip > 0 && tip < 0.45 ? 1 : 0; }
			f = Math.sin(breathT * 1.6) > 0 ? 1 : 0;
			R.spr(S.cat[f], S.cat[f].x, S.cat[f].y);
			R.spr(S.catHead[yawn > 0.3 && yawn < 1.9 ? 2 : (ear > 0.3 || (ear > 0 && ear < 0.12)) ? 1 : 0], S.catHead[0].x, S.catHead[0].y + (yawn > 0.3 && yawn < 1.9 ? -1 : 0));
			R.spr(S.catTail[tailF], S.catTail[tailF].x, S.catTail[tailF].y);

			// ---- the technician
			if (b.st === 0) {
				if (tail.st === 3 && tail.t < 1.6) { pose = "lean"; arm = tail.t < 0.3 ? "lift" : "nudge"; if (tail.t < 0.3) { pose = "idle"; } }
				else {
					if (twist <= 0 && twistDue(dt)) { twist = 0.5; }
					if (twist > 0) { twist -= dt; }
					arm = twist > 0.25 ? "work2" : "work";
				}
			} else if (b.st === 1) {
				// looks up, takes the screwdriver out, reaches for the hold
				if (b.t < 0.9) { arm = "work"; } else if (b.t < 1.5) { arm = "lift"; } else { pose = "lean"; arm = "reach"; }
			} else if (b.st === 2 || b.st === 3) {
				pose = "lean"; arm = (b.st === 2 && (b.tw * 2.6 | 0) % 2) ? "turn" : "reach";
			} else if (b.st === 4) {
				if (b.t < 0.5) { pose = "lean"; arm = "reach"; } else if (b.t < 1) { arm = "lift"; } else { pose = "back"; arm = "rest"; if (b.t > 3 && b.t < 3.5) { nod = 1; } }
			} else { arm = "lift"; }
			R.spr(S.stool, S.stool.x, S.stool.y);
			lvB = 1 + (b.st >= 1 && b.st <= 3 ? ((t * 7 | 0) % 3 === 0 ? 1 : 0) : 1);
			f = S.tech[pose];
			R.spr(f, f.x, f.y + (pose === "back" && nod && b.t < 3.5 ? 0 : 0));
			u = b.st >= 1 && b.st <= 3 && lvB > 1 ? 1 : 0;
			oF.table = u ? tb(1) : null; R.spr(S.techF[pose], S.techF[pose].x, S.techF[pose].y, oF);
			if (shut <= 0 && blinkDue(dt)) { shut = 0.14; }
			if (shut > 0) { R.spr(S.blink[pose], S.blink[pose].x, S.blink[pose].y); shut -= dt; }
			oArm.table = u ? tb(1) : null;
			R.spr(S.arm[arm], S.arm[arm].x, S.arm[arm].y, oArm);
			nod = 0;
			// the knob's mark turns with the hand
			if (b.st === 2) { u = b.tw * 1.4; R.px(Math.round(KX + Math.sin(u) * 1.6), Math.round(KY - Math.cos(u) * 1.6), dialGlow); }

			// ---- smoke off the iron, steam off the tea, dust in the lamp, the moth
			smoke.draw(dt, t);
			steam.draw(dt, t);
			mothDraw(dt, t);
			void lean;
		};
		function LTc(n) { cropAll(); return LT[n]; }
		function cropAll() {
			var j;
			if (R.x0 === cropX0 && R.x1 === cropX1) { return; }
			cropX0 = R.x0; cropX1 = R.x1;
			for (j = 0; j < ltNames.length; j++) { LT[ltNames[j]] = crop(S.lt[ltNames[j]]); }
		}
		// a band of headlight thrown through the window, sliding along the back wall and the high shelves
		function sweep(u, dir) {
			var y, x0, w, e = PX.ease.io(u), a, bnd;
			for (y = Math.max(R.top, -40); y < 172; y++) {
				x0 = dir > 0 ? 120 + e * 360 - (172 - y) * 0.35 : 480 - e * 360 + (172 - y) * 0.35;
				w = 22;
				a = Math.max(x0, R.x0, 122); bnd = Math.min(x0 + w, R.x1);
				if (bnd > a) { R.map(a, y, bnd - a, 1, (y & 1) ? carTb : carTb2, Z_SET); }
			}
		}
		function mothDraw(dt, t) {
			var m = moth, sp;
			mothT += dt;
			if (m.rest > 0) { m.rest -= dt; R.spr(S.moth[2], 304, 96); return; }
			if (m.restDue(dt)) { m.rest = 4 + R.rnd() * 5; }
			m.x = LX + Math.sin(mothT * 1.3) * 12 + Math.sin(mothT * 3.1) * 4;
			m.y = LY + 12 + Math.sin(mothT * 1.9 + 1) * 6 + Math.sin(mothT * 4.3) * 2;
			sp = S.moth[(mothT * 12 | 0) % 2];
			R.spr(sp, Math.round(m.x) - 1, Math.round(m.y) - 1);
		}
	}

	PX.scene({
		id: "crt", name: "The CRT Repair Shop", bg: 0x141a18, focus: [0.58, 0.5], tall: 0.5,
		palette: { keys: [0xffd890, 0xffb458, 0xe8e4d8, 0xe0c040, 0x40b8c8, 0x58b050, 0xb04898, 0xc83c34, 0x3050b0, 0x9af0a0, 0xff7c9c, 0xd08038, 0xf0b060, 0xc27c5c, 0x9e8a56, 0x2a3050, 0x5a6a94, 0xa8b8d4], size: 72 },
		paint: [outside, room, neon, shelves, walls, bench, consoleSet, floor, lamplight, lamp, front, screens, technician, cat, critters, lights],
		start: start
	});
})();
