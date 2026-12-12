/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: Reserved Parking. A blazing midday on a small-town main street: a hardware store, a coin laundry and a
   barber's across the road, and in the parking space between a cream station wagon and a blue pickup, a sunbather on a
   lawn chair on a square of fake turf, with a radio, a cooler and a drink with a paper umbrella. The meter beside the
   chair runs down; just before its flag comes up the sunbather notices, takes a coin from a jar on the kerb, reaches up
   to the meter without getting up, feeds it and settles back. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, clamp = PX.clamp;

	// The street, seen from across the road and a little above. Rows: the shop fronts stand on FB; the far pavement runs
	// to the kerb top at KB; the parking lane is LN0 .. LN1 and the parked cars' tyres touch row CG; the road's centre
	// line is on YC; the near kerb (tall pictures only) on NK.
	var FB = 156, KB = 180, LN0 = 188, LN1 = 227, CG = 214, YC = 252, NK = 330;
	// the station wagon's tail and the pickup's nose: the space is between them
	var WX = 140, PKX = 352;
	// the meter: its post, the top of its head
	var MX = 170, MY = 131;
	// depths (larger is nearer)
	var Z_SKY = 1, Z_FAR = 3, Z_WALL = 10, Z_SHOP = 12, Z_WALK = 20, Z_POST = 24, Z_KERB = 26, Z_LANE = 30, Z_TURF = 32, Z_BACK = 34, Z_CHAIR = 36, Z_RAIL = 40, Z_CAR = 44, Z_ROAD = 50, Z_PASS = 60, Z_FRONT = 80;

	// ---------------------------------------------------------------- colours
	var SKIN = [0x8a4634, 0xc67650, 0xeca878], SHIRT = [0x1a6474, 0x2a9aa4, 0x74d6cc], TRUNKS = [0x9a2234, 0xe0403a, 0xff7c5c];
	var CHROME = [0x7a8494, 0xc4ccd8, 0xffffff], TYRE = 0x24232a;
	var WALK = 0xdcd3c0, WALK_SH = 0x8f8ca6, ASPH = 0x77727a, ROAD = 0x6c6871, LINE = 0xefece2, YEL = 0xe8bc3c;
	var SHADOW = 0x2e2c40, DEEP = 0x3a3858;

	// ---------------------------------------------------------------- sky and the far side of town
	function sky(P, S) {
		var top = P.top, x = 196, k;
		P.z = Z_SKY;
		A.sky(P, [[0, 0x2f78d8], [0.45, 0x4a96e6], [0.8, 0x86c2f0], [1, 0xb4dcf4]], 62, 0x2262c4);
		// small heaped clouds, drifting
		S.clouds = [
			{ s: P.sprite(A.cloud(null, 0, 0, 34, 9, [0xb4c8e4, 0xe6f0fa, 0xffffff], 4, { light: 1 }).trim()), x: 150, y: 22, v: 1.2 },
			{ s: P.sprite(A.cloud(null, 0, 0, 22, 6, [0xb8cce6, 0xeaf2fa, 0xffffff], 9, { light: 1 }).trim()), x: 300, y: 12, v: 0.8 },
			{ s: P.sprite(A.cloud(null, 0, 0, 46, 11, [0xb0c4e2, 0xe4eefa, 0xffffff], 13, { light: 1 }).trim()), x: 40, y: top < -20 ? Math.round(top / 2) : 6, v: 0.5 }
		];
		P.z = Z_FAR;
		// treetops of the streets behind, pale with distance
		P.blobs([[132, 44, 12, 6], [150, 41, 10, 7], [168, 45, 9, 5], [236, 43, 13, 6], [256, 40, 9, 7], [276, 44, 12, 5], [300, 42, 10, 6], [322, 45, 11, 5]], 0x8fbcc4);
		P.blobs([[136, 41, 6, 4], [152, 37, 5, 4], [240, 40, 6, 4], [258, 37, 4, 3], [302, 39, 5, 3]], 0xa8d0d2);
		// the town's water tower
		for (k = 0; k < 4; k++) { P.line(x - 9 + k * 6, 22, x - 11 + k * 7.3, 46, k < 2 ? 0x86a6c0 : 0x9cbad0); }
		P.line(x - 10, 34, x + 10, 34, 0x8eaec6); P.line(x - 9, 28, x + 9, 40, 0x8eaec6); P.line(x + 9, 28, x - 9, 40, 0x8eaec6);
		A.solid(P, [0x86a2bc, 0xa4c0d6, 0xc8e0ee], function (L) { L.rect(x - 12, 10, 24, 13, 1); L.ellipse(x, 23, 12, 2, 1); L.poly([x - 13, 11, x, 1, x + 13, 11], 1); }, { light: 1, hi: 2, lo: 2 });
		P.rect(x - 13, 10, 26, 1, 0xd8eaf2); P.rect(x - 12, 15, 24, 1, 0x9ab6cc); P.rect(x, 0, 1, 2, 0x86a2bc);
		// a church spire beyond the roofs
		P.poly([318, 44, 322, 16, 326, 44], 0xa2c0d2); P.line(322, 16, 325, 44, 0xbcd6e2); P.rect(318, 32, 8, 12, 0x9ab8cc); P.rect(322, 12, 1, 4, 0x8eaec6);
	}

	// ---------------------------------------------------------------- the shops
	// an opening in a wall lit from the upper right: its top and right-hand reveal in shade
	function recess(P, x, y, w, h, col) { P.rect(x, y, w, 2, col); P.rect(x + w - 2, y, 2, h, col); }
	function sash(P, x, y, w, h, frame, sill) {
		P.rect(x - 2, y - 2, w + 4, h + 4, frame);
		P.grad(x, y, w, h, [[0, 0x9ccbea], [0.5, 0x5a86ac], [1, 0x34506e]]);
		P.rect(x, y + Math.round(h / 2) - 1, w, 2, frame);
		recess(P, x, y, w, h, 0x283c52);
		P.line(x + 2, y + h - 3, x + w - 6, y + 3, 0xb8dcf2, 1, 0.45);
		P.rect(x - 4, y + h + 2, w + 8, 2, sill);
		P.shade([x - 4, y + h + 4, x + w + 4, y + h + 4, x + w + 2, y + h + 7, x - 4, y + h + 6], 0x3a2840, 0.35);
	}
	function hardware(P, S) {
		var top = P.top, x, k;
		P.z = Z_WALL;
		A.bricks(P, -2, top, 128, FB - top, { bw: 8, bh: 4, cols: [0xa84c3a, 0xb4553f, 0x9c4636, 0xb85c46], mortar: 0xc9a68e, seed: 3, chip: 0.25 });
		P.wash(-2, top, 128, FB - top, 0xf0b088, 0.18, 0, false);
		P.rect(122, top, 3, FB - top, 0x7a3a32);
		if (top < -20) { P.rect(-2, -26, 128, 6, 0xd8c4a8); P.rect(-2, -20, 128, 2, 0x8a6a5a); P.rect(-2, -27, 128, 1, 0xf4e6cc); P.shade([-2, -18, 124, -18, 124, -14, -2, -14], 0x3a2840, 0.3); }
		P.rect(-2, 52, 128, 4, 0xd8c4a8); P.rect(-2, 52, 128, 1, 0xf2e2c6); P.rect(-2, 56, 128, 1, 0x7a4e42);
		P.shade([-2, 57, 124, 57, 124, 59, -2, 59], 0x3a2840, 0.3);
		// upstairs: two sash windows, one with a box fan
		sash(P, 14, 8, 26, 34, 0xf0eadc, 0xe2d6c0); sash(P, 74, 8, 26, 34, 0xf0eadc, 0xe2d6c0);
		if (top < -10) { sash(P, 14, -62, 26, 34, 0xf0eadc, 0xe2d6c0); sash(P, 74, -62, 26, 34, 0xf0eadc, 0xe2d6c0); }
		P.rect(78, 28, 18, 13, 0x3a4048); P.circle(87, 34.5, 5.5, 0x5c646e); P.circle(87, 34.5, 1.5, 0x9aa4ae); P.line(83, 31, 91, 38, 0x4a525a); P.line(91, 31, 83, 38, 0x4a525a);
		S.fan = [87, 34.5];
		// the sign board
		P.rect(10, 58, 100, 13, 0x23503a); P.rect(10, 58, 100, 1, 0x4a8060); P.rect(10, 70, 100, 1, 0x153024);
		P.text("HARDWARE", 29, 61, 0x153024, 2); P.text("HARDWARE", 28, 60, 0xf4e8c4, 2);
		P.shade([10, 71, 110, 71, 109, 74, 9, 74], 0x3a2840, 0.4);
		// the shop window and door under a green and white awning
		P.z = Z_SHOP;
		P.rect(4, 86, 80, 56, 0xe8e2d2); P.rect(88, 84, 26, 72, 0xe8e2d2);
		P.grad(6, 88, 76, 52, [[0, 0x2a3a40], [1, 0x3e4e50]]);
		P.grad(90, 86, 22, 70, [[0, 0x283840], [1, 0x3a4a4e]]);
		// in the window: paint tins stacked, a rake and a spade, a watering can
		for (k = 0; k < 6; k++) { x = 12 + k * 9; A.solid(P, k % 3 === 0 ? [0xa8342c, 0xd84a36, 0xf07a5a] : k % 3 === 1 ? [0x2a6aa8, 0x3a8ad8, 0x7ab8f0] : [0xc89a20, 0xf0c430, 0xfff080], function (L) { L.rect(x, 124, 7, 14, 1); }, { light: 1 }); P.rect(x, 124, 7, 1, 0xd8dce2); P.rect(x + 1, 129, 5, 3, 0xf4f0e4); }
		for (k = 0; k < 3; k++) { x = 18 + k * 9; A.solid(P, [0xb8862a, 0xf0b638, 0xffd870], function (L) { L.rect(x, 112, 7, 11, 1); }, { light: 1 }); P.rect(x, 112, 7, 1, 0xd8dce2); }
		P.line(68, 94, 72, 138, 0xb08850); P.rect(64, 92, 10, 3, 0x8a929c); for (k = 0; k < 5; k++) { P.px(64 + k * 2, 95, 0x8a929c); }
		P.line(77, 100, 78, 138, 0xa07a44); P.poly([74, 128, 81, 128, 80, 138, 75, 138], 0x9aa4b0);
		A.solid(P, [0x1e6a3a, 0x2e9a4a, 0x6ad070], function (L) { L.rect(44, 102, 12, 9, 1); L.ellipse(50, 102, 6, 2, 1); L.poly([56, 104, 62, 98, 63, 99, 57, 107], 1); }, { light: 1 });
		P.line(44, 103, 40, 98, 0x2e9a4a); P.line(40, 98, 46, 98, 0x2e9a4a);
		P.line(8, 136, 40, 92, 0x8aaab8, 1, 0.35); P.line(30, 138, 66, 90, 0x8aaab8, 1, 0.25);
		P.rect(90, 116, 22, 2, 0xc8ccd0); P.rect(108, 118, 2, 6, 0xd8b048);
		// the awning: its sloped top in the sun, the valance, the shadow it throws on the glass
		P.poly([2, 70, 116, 70, 120, 84, -2, 84], 0xf2efe6);
		P.rect(-2, 70, 124, 15, function (px, py) { return (Math.floor((px + 2) / 8) & 1) && py <= 84 && py >= 70 ? (py < 74 ? 0x3c9a5e : 0x2f7e4c) : -1; });
		P.rect(-2, 70, 124, 1, 0xffffff, 0.5);
		P.rect(-2, 84, 124, 4, function (px, py) { var k2 = Math.floor((px + 2) / 8), u = (px + 2) - k2 * 8; if (py === 87 && (u === 0 || u === 7)) { return -1; } return (k2 & 1) ? 0x235e3a : 0xd8d4c8; });
		P.shade([0, 88, 118, 88, 114, 102, 0, 100], 0x101828, 0.55);
	}
	function laundry(P, S) {
		var x, y, k, j;
		P.z = Z_WALL;
		// mint stucco, a parapet, and the fascia with its sign
		P.rect(125, 40, 213, FB - 40, 0xa6dccb);
		P.grain(0.035, 5, 3, 31, 125, 40, 213, FB - 40);
		P.rect(125, 40, 213, 2, 0xe6f6ec); P.rect(125, 42, 213, 2, 0x8cc4b6);
		P.wash(125, 44, 213, 60, 0xe8fff4, 0.25, 0);
		P.shade([125, 44, 338, 44, 338, 46, 125, 46], 0x3a5a6a, 0.25);
		P.rect(170, 50, 124, 18, 0xf6f6ee); P.rect(170, 50, 124, 1, 0xffffff); P.rect(170, 67, 124, 1, 0x7aa6a0); P.rect(292, 50, 2, 18, 0xc0d0cc);
		P.rect(172, 52, 120, 1, 0xe8587e); P.rect(172, 65, 120, 1, 0xe8587e);
		P.text("COIN LAUNDRY", 184, 54, 0xe04a74, 2);
		P.shade([170, 68, 294, 68, 292, 72, 168, 72], 0x3a5a6a, 0.35);
		// windows: aluminium frames, the glass over a room in shade with two rows of machines
		P.z = Z_SHOP;
		P.rect(130, 74, 162, 66, 0xd4dcdc);
		P.rect(132, 76, 158, 62, 0x4e7c7e);
		P.wash(132, 76, 158, 62, 0x2e4e56, 0, 0.5);
		for (j = 0; j < 2; j++) {
			for (k = 0; k < 6; k++) {
				x = 137 + k * 25; y = j ? 112 : 84;
				P.rect(x, y, 22, 22, j ? 0xd2dcd8 : 0xc6d2d0); P.rect(x, y, 22, 1, 0xe8f0ee); P.rect(x + 21, y, 1, 22, 0x8a9c9c); P.rect(x, y + 21, 22, 1, 0x7e9090);
				P.circle(x + 11, y + 11, 7.5, 0x9aa8ac); P.circle(x + 11, y + 11, 6.5, 0xe6eef0); P.circle(x + 11, y + 11, 5, 0x24343a);
				P.rect(x + 2, y + 2, 4, 1, 0x6a7a7c);
			}
		}
		// the drums that are going round
		S.drums = [[148, 95, 0], [173, 95, 1], [223, 95, 2], [198, 123, 1], [248, 123, 0], [273, 95, 2]];
		P.rect(210, 74, 4, 66, 0xd4dcdc); P.rect(212, 74, 1, 66, 0xf4f8f8);
		recess(P, 132, 76, 158, 62, 0x2a3e46);
		// the OPEN sign, hung on two chains in the window where nothing stands in front of it
		P.line(229, 76, 229, 79, 0x8a9898); P.line(247, 76, 247, 79, 0x8a9898);
		P.rect(226, 79, 24, 11, 0x241c22); P.rect(226, 79, 24, 1, 0x4a3a44); P.text("OPEN", 228, 82, 0xff5a78, 1);
		P.shade([227, 90, 250, 90, 249, 92, 226, 92], 0x1a2a30, 0.4);
		S.openAt = [226, 79, 24, 11];
		// the glass catches the sky and the street in long slants
		P.shade([132, 120, 178, 76, 196, 76, 150, 138, 132, 138], 0xd8eef2, 0.16);
		P.shade([222, 138, 278, 76, 286, 76, 230, 138], 0xd8eef2, 0.14);
		P.rect(130, 138, 162, 2, 0xb8c4c4);
		// the door: glass, a push bar, the OPEN sign, a little air conditioner over it
		P.rect(296, 76, 32, 80, 0xd4dcdc); P.rect(299, 79, 26, 77, 0x4a7476); P.wash(299, 79, 26, 77, 0x2a4850, 0, 0.5);
		recess(P, 299, 79, 26, 77, 0x24383e);
		P.rect(301, 116, 22, 2, 0xe8ecec); P.rect(301, 118, 22, 1, 0x8a9898);
		P.rect(301, 124, 22, 7, 0xf4f2ea); P.rect(301, 124, 22, 1, 0xffffff); P.rect(303, 126, 18, 1, 0x9a9890); P.rect(303, 128, 12, 1, 0x9a9890);
		P.shade([299, 150, 318, 79, 325, 79, 306, 150], 0xd8eef2, 0.12);
		P.rect(300, 66, 24, 8, 0xd8ddd8); P.rect(300, 66, 24, 1, 0xf4f8f4); P.rect(300, 73, 24, 1, 0x8a9490); for (k = 0; k < 6; k++) { P.rect(302 + k * 3, 68, 1, 4, 0x9aa4a0); }
		P.shade([300, 74, 324, 74, 323, 77, 299, 77], 0x24383e, 0.4);
		S.drip = [321, 75];
		// the low wall under the windows: small tiles
		A.tiles(P, 125, 140, 170, 16, { size: 4, cols: [0x86c8b8, 0x7cbcae, 0x92d0c0], grout: 0xd8eee6, seed: 5 });
		P.rect(125, 140, 170, 1, 0xf0fcf6);
		P.rect(334, 40, 4, FB - 40, 0x80b4a8);
	}
	function barber(P, S) {
		var top = P.top, k, x;
		P.z = Z_WALL;
		P.rect(338, top, 150, FB - top, 0xf0d898);
		P.grain(0.04, 6, 3, 41, 338, top, 150, FB - top);
		P.wash(338, top, 150, FB - top, 0xfff2c8, 0.22, 0);
		P.rect(338, top, 2, FB - top, 0xc8a870);
		if (top < -20) { P.rect(338, -24, 150, 5, 0xfaf0d0); P.rect(338, -19, 150, 2, 0xb89a68); P.shade([338, -17, 488, -17, 488, -13, 338, -13], 0x6a4a40, 0.25); }
		sash(P, 358, 6, 28, 38, 0xfffaf0, 0xf4e4b8); sash(P, 424, 6, 28, 38, 0xfffaf0, 0xf4e4b8);
		if (top < -10) { sash(P, 358, -66, 28, 38, 0xfffaf0, 0xf4e4b8); sash(P, 424, -66, 28, 38, 0xfffaf0, 0xf4e4b8); }
		// a window unit air conditioner upstairs
		P.rect(426, 32, 24, 12, 0xd8d6cc); P.rect(426, 32, 24, 1, 0xf4f2ea); P.rect(426, 43, 24, 1, 0x8a8678); for (k = 0; k < 7; k++) { P.rect(428 + k * 3, 34, 1, 8, 0xa4a094); }
		P.shade([426, 44, 450, 44, 448, 49, 424, 48], 0x6a4a40, 0.35);
		S.acDrip = [447, 45];
		P.z = Z_SHOP;
		// the window with gold letters, the door, the pole
		P.rect(346, 100, 80, 46, 0xfaf4e0); P.rect(348, 102, 76, 42, 0x3a3a48); P.wash(348, 102, 76, 42, 0x24242e, 0, 0.5);
		P.rect(352, 106, 68, 14, 0x6a7a88); P.rect(352, 106, 68, 1, 0x9aaab6);
		A.solid(P, [0x7a1e24, 0xb8333a, 0xe0605a], function (L) { L.rect(376, 118, 14, 10, 1); L.rect(378, 110, 9, 10, 1); }, { light: 1 });
		P.rect(380, 128, 4, 10, 0xb8c0c8); P.rect(374, 138, 16, 2, 0xc8d0d8);
		P.text("BARBER", 362, 125, 0x8a6020, 2); P.text("BARBER", 362, 124, 0xf0c050, 2);
		recess(P, 348, 102, 76, 42, 0x1e1e28);
		P.shade([348, 140, 380, 102, 392, 102, 360, 144, 348, 144], 0xf0f0e0, 0.12);
		P.rect(432, 98, 28, 58, 0xfaf4e0); P.rect(435, 101, 22, 55, 0x34343e); P.rect(452, 126, 3, 2, 0xd8b048);
		recess(P, 435, 101, 22, 55, 0x1e1e28);
		P.shade([435, 150, 450, 101, 456, 101, 441, 150], 0xf0f0e0, 0.1);
		// the striped pole is drawn while it turns: its caps here
		P.rect(463, 104, 7, 3, 0xd8dce4); P.rect(463, 104, 7, 1, 0xffffff); P.rect(463, 126, 7, 3, 0xb8bcc4); P.rect(464, 107, 5, 19, 0xe8e8ee);
		P.shade([462, 129, 470, 129, 468, 133, 460, 132], 0x6a4a40, 0.35);
		S.pole = [464, 107, 5, 19];
		// the red and white awning
		P.poly([344, 82, 484, 82, 488, 94, 340, 94], 0xf6f2ea);
		P.rect(340, 82, 148, 13, function (px, py) { return (Math.floor((px - 340) / 8) & 1) ? (py < 86 ? 0xe85a48 : 0xd2443a) : -1; });
		P.rect(340, 82, 148, 1, 0xffffff, 0.5);
		P.rect(340, 94, 148, 4, function (px, py) { var k2 = Math.floor((px - 340) / 8), u = (px - 340) - k2 * 8; if (py === 97 && (u === 0 || u === 7)) { return -1; } return (k2 & 1) ? 0xb8343a : 0xe8e0d0; });
		P.shade([342, 98, 486, 98, 482, 114, 342, 112], 0x201828, 0.5);
		P.rect(338, 146, 150, 10, 0xe0c88a); P.rect(338, 146, 150, 1, 0xfff0c0);
	}

	// ---------------------------------------------------------------- the far pavement and the kerb
	function pavement(P, S) {
		var x, k, y;
		P.z = Z_WALK;
		P.rect(-2, FB, 484, KB - FB, function (px, py) { return mix(0xcfc6b4, WALK, (py - FB) / (KB - FB)); });
		P.grain(0.03, 7, 2, 51, 0, FB, 480, KB - FB);
		for (k = -1; k < 13; k++) { x = k * 40 + 8; P.line(x + (x - 240) * 0.04, FB + 1, x + (x - 240) * 0.1, KB - 1, 0xb0a898); }
		P.rect(0, 167, 480, 1, 0xc0b8a8);
		// the awnings' shade on the pavement in front of the hardware store and the barber's
		P.shade([-2, FB, 122, FB, 118, 166, -2, 167], WALK_SH, 0.6);
		P.shade([342, FB, 488, FB, 486, 165, 340, 165], WALK_SH, 0.55);
		// the kerb: its top in the sun, its face, the gutter
		P.z = Z_KERB;
		P.rect(-2, KB, 484, 2, 0xf0eadc);
		P.rect(-2, KB + 2, 484, 3, 0xbab3a4); P.rect(-2, KB + 4, 484, 1, 0xa49e90);
		P.rect(-2, KB + 5, 484, 3, 0xa8a398);
		for (x = 0; x < 480; x += 23 + ((hash(x, 3, 5) * 9) | 0)) { P.rect(x, KB, 1, 5, 0xc8c2b4); }
		for (k = 0; k < 40; k++) { x = (hash(k, 1, 61) * 480) | 0; y = FB + 2 + ((hash(k, 2, 61) * (KB - FB - 4)) | 0); P.px(x, y, hash(k, 3, 61) < 0.5 ? 0xb4ac9c : 0xa49c8e); }
	}
	// things standing on the pavement: the planter tree, the hydrant, the meter and its jar of coins
	var TREE = [0x1c4628, 0x2a6a32, 0x4a9a3c, 0xa2d464];
	function furniture(P, S) {
		var x, k, L;
		// brooms leaning by the hardware store's door
		P.z = Z_SHOP;
		for (k = 0; k < 3; k++) { P.line(116 + k * 2, 132, 114 + k * 3, 168, 0xc8a060); P.rect(112 + k * 3, 166, 4, 5, k ? 0xd8b850 : 0xc84a3a); }
		P.shade([110, 171, 124, 171, 123, 173, 109, 173], WALK_SH, 0.5);
		// the traffic light on the corner, facing across the road
		P.z = Z_POST;
		x = 474;
		P.rect(x, 64, 3, KB - 62, 0x3a4a3e); P.rect(x + 2, 64, 1, KB - 62, 0x6a7a6a); P.rect(x - 1, KB - 3, 5, 3, 0x2e3a30);
		A.solid(P, [0x1e2a20, 0x2e3e30, 0x4a5c4a], function (L) { L.rect(x - 6, 34, 14, 31, 1); }, { light: 1 });
		for (k = 0; k < 3; k++) { P.rect(x - 5, 36 + k * 10, 12, 2, 0x18201a); P.circle(x + 1, 41 + k * 10, 3.6, [0x4a1e1e, 0x4a3a18, 0x1e3a28][k]); }
		S.lamps = [[x + 1, 41], [x + 1, 51], [x + 1, 61]];
		// the hydrant: red, with a white cap, by the kerb
		x = 330;
		P.shade([x - 9, 177, x + 4, 177, x + 2, 181, x - 11, 181], SHADOW, 0.45);
		A.solid(P, [0x8a1c20, 0xcc3430, 0xf06a50], function (Q) { Q.rect(x - 4, 162, 8, 16, 1); Q.ellipse(x, 162, 4, 3, 1); Q.rect(x - 6, 167, 12, 4, 1); Q.rect(x - 5, 176, 10, 3, 1); }, { light: 1 });
		P.rect(x - 3, 158, 6, 2, 0xf4f0e8); P.px(x, 157, 0xf4f0e8); P.rect(x - 1, 168, 2, 2, 0xf4d0a0);
		// the planter and its tree
		x = 302;
		P.z = Z_WALK;
		P.shade([x - 34, 157, x + 22, 157, x + 28, 166, x - 30, 168], WALK_SH, 0.45);
		P.z = Z_POST;
		P.shade([x - 16, 172, x + 8, 172, x + 6, 178, x - 18, 178], SHADOW, 0.35);
		A.solid(P, [0x8a8274, 0xc8c0ae, 0xece6d6], function (Q) { Q.rect(x - 10, 160, 20, 14, 1); }, { light: 1, hi: 1, lo: 2 });
		P.rect(x - 11, 159, 22, 2, 0xf4f0e4); P.rect(x - 9, 161, 18, 1, 0x5a4a3a);
		A.limb(P, [x, 161, x - 1, 136, x + 2, 108], 3.6, 2.4, [0x4a3a30, 0x6e5a48, 0x9a826a], { light: 1 });
		P.line(x + 1, 124, x + 12, 108, 0x5e4c3e); P.line(x - 1, 120, x - 10, 104, 0x5e4c3e);
		S.crown = [];
		var cl = [[x - 4, 104, 44, 30], [x - 18, 98, 30, 22], [x + 14, 96, 30, 24], [x, 84, 34, 22]];
		for (k = 0; k < cl.length; k++) {
			L = A.bush(null, cl[k][0], cl[k][1] + cl[k][3] / 2, cl[k][2], cl[k][3], TREE, 30 + k, { light: 1 });
			L.edge(1, -1, 0xd8f080, 0.4); L.edge(-1, 1, 0x143a22, 0.5);
			if (k === 0) { P.put(L); } else { S.crown.push(P.sprite(L.trim())); }
		}
		// the meter: a post and a grey head with its window, the needle and flag are drawn as it runs
		P.shade([MX - 8, 178, MX + 3, 178, MX + 1, 181, MX - 10, 181], SHADOW, 0.4);
		P.rect(MX - 1, MY + 19, 3, KB - MY - 20, 0x4a5650); P.rect(MX + 1, MY + 19, 1, KB - MY - 20, 0x7c8a82); P.rect(MX - 2, KB - 3, 5, 2, 0x3a443e);
		A.solid(P, [0x5a6470, 0x9aa6b4, 0xd8e2ec], function (Q) { Q.ellipse(MX + 0.5, MY + 6, 7, 6, 1); Q.rect(MX - 6, MY + 6, 14, 13, 1); }, { light: 1, hi: 1, lo: 2 });
		P.rect(MX - 4, MY + 6, 10, 8, 0x404a56); P.rect(MX - 3, MY + 7, 8, 6, 0xeef2e8); P.rect(MX + 3, MY + 7, 2, 2, 0xf0a8a0);
		P.px(MX - 3, MY + 7, 0xb8c0b8); P.px(MX + 4, MY + 12, 0xb8c0b8);
		P.rect(MX + 5, MY + 15, 1, 3, 0x1a2028); P.rect(MX + 6, MY + 15, 1, 3, 0xe8eef4);
		P.rect(MX - 5, MY + 19, 13, 1, 0x404a56);
		S.dial = [MX + 1, MY + 12];
		// the jar of coins brought for it, on the kerb
		P.z = Z_KERB + 1;
		P.shade([MX - 2, KB + 1, MX + 9, KB + 1, MX + 7, KB + 3, MX - 4, KB + 3], SHADOW, 0.35);
		L = P.layer(MX + 1, KB - 12, 10, 14);
		L.rect(MX + 2, KB - 9, 8, 10, 0xc8e0e8); L.rect(MX + 2, KB - 6, 8, 7, 0xb89a5a);
		L.rect(MX + 2, KB - 11, 8, 2, 0xd84a3a); L.rect(MX + 2, KB - 11, 8, 1, 0xf07a5a);
		for (k = 0; k < 10; k++) { L.px(MX + 3 + (k % 6), KB - 6 + ((k / 6) | 0) * 2 + (k & 1), k % 3 ? 0xe0c070 : 0xd0d8e0); }
		L.rect(MX + 9, KB - 9, 1, 10, 0xffffff); L.px(MX + 3, KB - 8, 0xffffff);
		P.put(L);
		S.jar = [MX + 6, KB - 9];
	}

	// ---------------------------------------------------------------- the street
	function street(P, S) {
		var bot = P.bot, x, k, y, j;
		P.z = Z_LANE;
		P.rect(-2, LN0, 484, LN1 - LN0, function (px, py) { return mix(ASPH, 0x6e6a72, (py - LN0) / (LN1 - LN0)); });
		P.z = Z_ROAD;
		P.rect(-2, LN1, 484, Math.min(NK, bot) - LN1, function (px, py) { return mix(0x716d76, ROAD, clamp((py - LN1) / 80, 0, 1)); });
		P.speckle(0, LN0, 480, Math.min(NK, bot) - LN0, function (px, py) { return hash(px, py, 4) < 0.5 ? 0x8a8690 : 0x5c5960; }, 0.05, 71);
		P.z = Z_LANE;
		P.curve([20, 198, 60, 202, 96, 196, 120, 203], 0x4e4b54);
		P.curve([360, 192, 400, 199, 452, 194, 490, 200], 0x4e4b54);
		P.z = Z_ROAD;
		P.curve([-4, 238, 70, 242, 140, 236, 230, 241, 300, 238, 380, 244, 490, 239], 0x55525b);
		P.curve([170, 262, 220, 266, 280, 261], 0x55525b);
		P.rect(380, 258, 60, 10, 0x625e68); P.rect(380, 258, 60, 1, 0x56525c); P.rect(380, 267, 60, 1, 0x7a7680);
		// the lines: the lane's edge, the space's ends, the centre of the road
		P.z = Z_LANE;
		for (j = 0; j < 2; j++) {
			x = j ? PKX - 6 : WX + 6;
			for (y = LN0; y < LN1; y++) { P.rect(Math.round(x + (x - 240) * (y - LN0) * 0.0012) - 1, y, 3, 1, hash(x, y, 9) < 0.08 ? 0xb4b0a8 : LINE); }
		}
		P.z = Z_ROAD;
		P.rect(-2, LN1, 484, 2, function (px, py) { return hash(px >> 1, py, 13) < 0.1 ? 0x9e9a96 : LINE; });
		P.rect(-2, YC, 484, 1, YEL); P.rect(-2, YC + 3, 484, 1, YEL);
		P.rect(-2, YC + 1, 484, 1, 0xa88a44, 0.3);
		// a manhole cover in the road
		P.ellipse(400, 240, 15, 3.6, 0x58545c); P.ellipse(400, 240, 13, 2.8, 0x6a6670);
		for (k = -1; k <= 1; k++) { P.rect(390, 240 + k, 21, 1, 0x5e5a64, 0.7); }
		if (bot > NK) {
			// the near half of the road: a patch of newer asphalt with its tarred seams, a manhole, the bike lane and its
			// painted bicycle, an oil stain where a car stood
			P.z = Z_ROAD;
			P.poly([148, 276, 206, 273, 208, 291, 146, 293], function (px, py) { return hash(px, py, 21) < 0.1 ? 0x6a6670 : 0x5c5862; });
			P.curve([148, 276, 206, 273, 208, 291, 146, 293, 148, 276], 0x2e2c34);
			P.curve([96, 302, 124, 306, 150, 301, 178, 308, 196, 305], 0x34323a);
			P.curve([330, 282, 352, 279, 372, 286], 0x34323a);
			P.ellipse(300, 298, 16, 4.4, 0x46424c); P.ellipse(300, 298, 14, 3.6, 0x5e5a64);
			for (k = 0; k < 7; k++) { P.rect(289 + k * 3, 296, 2, 1, 0x4a4650); P.rect(290 + k * 3, 299, 2, 1, 0x4a4650); }
			P.curve([287, 296, 294, 294.5, 306, 294.5, 313, 296], 0x8e8a94); P.curve([286, 300, 294, 302, 306, 302, 314, 300], 0x36323c);
			P.rect(-2, NK - 16, 484, 2, function (px, py) { return hash(px >> 1, py, 19) < 0.12 ? 0xa8a4a0 : LINE; });
			x = 318; y = NK - 8;
			P.ellipse(x - 6, y, 4.5, 1.8, LINE); P.ellipse(x - 6, y, 3, 0.9, 0x6c6871); P.ellipse(x + 6, y, 4.5, 1.8, LINE); P.ellipse(x + 6, y, 3, 0.9, 0x6c6871);
			P.line(x - 6, y, x - 1, y - 2, LINE); P.line(x - 1, y - 2, x + 6, y, LINE); P.line(x - 3, y - 2, x + 3, y - 2, LINE); P.line(x + 3, y - 2, x + 4, y - 3, LINE);
			P.rect(x - 1, y - 6, 2, 4, LINE); P.rect(x - 1, y - 8, 2, 2, LINE);
			P.poly([x + 18, y - 4, x + 26, y, x + 18, y + 4, x + 21, y], LINE);
			P.ellipse(352, NK - 24, 10, 2.6, 0x3a3640, 0.55); P.ellipse(347, NK - 23, 6, 1.8, 0x2e2a34, 0.5); P.ellipse(360, NK - 25, 3, 1, 0x2e2a34, 0.5);
			P.px(349, NK - 25, 0x6a4a8a); P.px(353, NK - 24, 0x3a7a72); P.px(356, NK - 23, 0x8a6a3a);
			// the near kerb and our own pavement
			P.z = Z_FRONT - 4;
			P.rect(-2, NK, 484, 3, 0xa8a398); P.rect(-2, NK + 3, 484, 2, 0xc4beb0); P.rect(-2, NK + 5, 484, 2, 0xeee8da);
			P.rect(-2, NK + 7, 484, bot - NK - 7, function (px, py) { return mix(0xe2dac8, 0xcfc6b4, clamp((py - NK) / 60, 0, 1)); });
			P.grain(0.03, 7, 2, 53, 0, NK + 7, 480, bot - NK - 7);
			for (k = 0; k < 13; k++) { x = k * 44 - 10; P.line(x, NK + 8, x + (x - 240) * 0.12, bot, 0xb8b0a0); }
			P.rect(206, NK + 2, 46, 6, 0x2a282e); for (k = 0; k < 11; k++) { P.rect(208 + k * 4, NK + 3, 2, 4, 0x56525a); }
	// a can someone stood on, and a bottle cap
	x = 340;
	P.shade([x + 1, NK + 18, x + 11, NK + 18, x + 10, NK + 20, x, NK + 20], SHADOW, 0.35);
	P.poly([x, NK + 15, x + 8, NK + 14, x + 10, NK + 18, x + 1, NK + 19], 0xc8302a); P.line(x + 1, NK + 16, x + 8, NK + 15, 0xf07060);
	P.rect(x + 7, NK + 15, 3, 3, 0xc8ccd4); P.px(x + 9, NK + 15, 0xffffff); P.line(x + 3, NK + 17, x + 6, NK + 18, 0x8a1c20); P.px(x + 4, NK + 16, 0xffffff);
	P.rect(318, NK + 30, 2, 1, 0xd8b048); P.px(318, NK + 29, 0xfff0a0);
		}
	}

	// ---------------------------------------------------------------- the parked cars
	// a car's side in the sun: a hot line on the shoulder, the upper half holding the sky, a crisp reflected horizon, the
	// lower half the darker street, the sill tucked under in shade. c: [deep, shade, mid, light, hot]
	function paintSide(L, x0, x1, yTop, yHor, yBot, c) {
		L.lock = true;
		L.rect(x0, yTop, x1 - x0, yBot - yTop + 1, function (px, py) {
			if (py <= yTop) { return c[4]; }
			if (py < yHor) { return py < yTop + 3 ? c[3] : mix(c[3], c[2], (py - yTop) / (yHor - yTop)); }
			if (py === yHor) { return c[4]; }
			if (py > yBot - 3) { return c[0]; }
			return mix(c[2], c[1], (py - yHor) / (yBot - yHor));
		});
		L.lock = false;
	}
	// Window glass you can see into: the sky held in its top edge, the dim inside of the car below it with what is in
	// there (inside(G) paints it, only on the glass), and the far side's windows letting the bright street through.
	function glass(L, pts, x0, y0, w, h, inside) {
		var G = L.layer(x0 - 1, y0 - 1, w + 2, h + 2);
		G.poly(pts, function (px, py) { var v = (py - y0) / h; return v < 0.18 ? mix(0xd2eefa, 0x9ccbe6, v / 0.18) : mix(0x5a7a98, 0x22303e, Math.min(1, (v - 0.18) * 1.6)); });
		G.lock = true;
		// the far windows: the street over the road, pale and hazy, cut by the far pillars
		G.rect(x0, y0 + Math.round(h * 0.3), w, Math.round(h * 0.34), function (px, py) { return hash(px >> 3, 1, 17) < 0.16 ? -1 : mix(0x8ab0c8, 0x6a90ac, (py - y0) / h); });
		if (inside) { inside(G); }
		// the sky sliding across the glass in two slants
		G.line(x0 + w * 0.12, y0 + h, x0 + w * 0.12 + h * 0.8, y0, 0xe8f6fc, 2, 0.55);
		G.line(x0 + w * 0.55, y0 + h, x0 + w * 0.55 + h * 0.8, y0, 0xe8f6fc, 1, 0.4);
		G.lock = false;
		L.put(G);
	}
	// inside a car: a seat back with its headrest (x: its middle, y: its top), a steering wheel, the mirror
	function seat(G, x, y, w, h) {
		G.rect(x - w / 2, y + 3, w, h, 0x2e221e); G.rect(x - w / 2, y + 3, w, 1, 0x6a5044); G.rect(x + w / 2 - 1, y + 3, 1, h, 0x4a382e);
		G.rect(x - 2, y, 4, 3, 0x2e221e); G.rect(x - 2, y, 4, 1, 0x6a5044);
	}
	// the wheel seen nearly edge on, tilted back, on its column
	function steer(G, x, y) { G.line(x - 1, y - 4, x + 1, y + 3, 0x14141a); G.line(x, y - 4, x + 2, y + 3, 0x3a3a46); G.px(x, y - 4, 0x6a6a78); G.line(x + 1, y, x + 5, y + 2, 0x14141a); }
	function mirror(G, x, y) { G.rect(x, y, 1, 2, 0x14141a); G.rect(x - 1, y + 2, 4, 2, 0x1a1a22); G.px(x + 1, y + 2, 0x8aa0b4); }
	// a tyre and hubcap in the sun from the upper right: the rubber's shoulder catching it, the hubcap's dome a ball
	function wheel(L, cx, cy, wall) {
		L.circle(cx, cy, 12, TYRE);
		L.circle(cx, cy, 11, function (px, py) { var l = ((px - cx) - (py - cy)) / 15.5; return l > 0.5 ? 0x56555f : l < -0.45 ? 0x1c1b22 : 0x34333c; });
		L.circle(cx, cy, 9.6, 0x2a2930);
		if (wall) { L.circle(cx, cy, 8.5, function (px, py) { var l = ((px - cx) - (py - cy)) / 12; return l > 0.4 ? 0xfffaf0 : l < -0.4 ? 0xb4aea2 : 0xe6e0d2; }); L.circle(cx, cy, 6.5, 0x2a2930); }
		L.circle(cx, cy, 5.5, function (px, py) { var l = ((px - cx) - (py - cy)) / 7.8; return l > 0.35 ? 0xf0f4f8 : l < -0.35 ? 0x7a8490 : 0xbcc4ce; });
		L.circle(cx, cy, 2, 0xdae0e8); L.px(cx - 1, cy + 1, 0x8a94a0);
		L.px(cx, cy - 4, 0x5a6470); L.px(cx + 4, cy, 0x5a6470); L.px(cx, cy + 4, 0x4a5460); L.px(cx - 4, cy, 0x4a5460);
		L.px(cx + 2, cy - 3, 0xffffff); L.px(cx + 3, cy - 2, 0xffffff); L.px(cx + 1, cy - 1, 0xffffff);
		L.rect(cx - 9, cy + 10, 19, 2, 0x141418);
	}
	function wagon(P, S) {
		var L = P.layer(-60, 150, 210, 72), g = CG, k;
		P.z = Z_LANE;
		P.shade([-60, g - 4, WX - 4, g - 4, WX - 6, g + 3, -60, g + 4], SHADOW, 0.86);
		P.shade([-60, g + 3, WX - 8, g + 3, WX - 10, g + 4, -60, g + 5], SHADOW, 0.45);
		P.z = Z_CAR;
		A.solid(L, [0xb8a888, 0xe8dcc0, 0xfff4dc], function (Q) {
			Q.poly([-60, 180, WX - 12, 180, WX - 3, 183, WX, 188, WX + 1, 200, WX - 2, 207, WX - 10, 209, -60, 209], 1);
		}, { light: 1, hi: 1, lo: 1, ly: 1 });
		paintSide(L, -60, WX + 2, 180, 186, 209, [0x8a7c64, 0xc2b494, 0xe6dabe, 0xf8eed6, 0xffffff]);
		// the wood panel along the side
		L.rect(-60, 188, WX + 48, 13, 0x8e5c34);
		L.rect(-60, 188, WX + 48, 13, function (px, py) { var h = hash(px >> 3, py, 7); return h < 0.18 ? 0x7a4c2c : h > 0.86 ? 0xa46e40 : -1; });
		L.rect(-60, 188, WX + 48, 1, 0xd8b884); L.rect(-60, 200, WX + 48, 1, 0x5e3a22); L.rect(WX - 11, 188, 1, 13, 0xd8b884); L.rect(WX - 12, 188, 1, 13, 0x6a4428);
		L.rect(14, 188, 1, 13, 0x6a4428); L.rect(15, 188, 1, 13, 0xd8b884);
		// the greenhouse: roof, pillars, glass
		A.solid(L, [0xb8a888, 0xe8dcc0, 0xfff4dc], function (Q) { Q.poly([-60, 162, WX - 16, 162, WX - 7, 165, WX - 4, 170, WX - 4, 181, -60, 181], 1); }, { light: 1, hi: 1, lo: 1, ly: 1 });
		L.rect(-60, 159, WX + 44, 3, 0xfff8e6); L.rect(-60, 159, WX + 44, 1, 0xffffff);
		// through the glass: the front seat, the back seat, a beach umbrella and a cool box in the back
		glass(L, [-60, 165, WX - 18, 165, WX - 9, 168, WX - 7, 179, -60, 179], -60, 165, WX + 60, 15, function (G) {
			seat(G, -24, 168, 12, 9); seat(G, 4, 168, 10, 9); seat(G, 40, 169, 14, 8);
			G.line(68, 176, 120, 171, 0x2a7ab8, 2); G.line(68, 175, 120, 170, 0xf4f0e4, 1); G.rect(96, 172, 18, 7, 0xd84a3a); G.rect(96, 172, 18, 1, 0xf07a5a);
			steer(G, -46, 171); mirror(G, -52, 165);
		});
		glass(L, [WX - 6, 169, WX - 4, 171, WX - 4, 179, WX - 6, 179], WX - 6, 169, 3, 11);
		L.rect(-6, 164, 6, 17, 0xe6d9bc); L.rect(-6, 164, 1, 17, 0xfff4dc); L.rect(54, 164, 7, 17, 0xe6d9bc); L.rect(60, 164, 1, 17, 0xb8a888);
		// the chrome belt under the windows
		L.rect(-60, 180, WX + 50, 1, CHROME[1]); L.rect(-60, 179, WX + 50, 1, 0xffffff, 0.6);
		// the roof rack
		L.rect(-60, 156, WX + 52, 1, 0xd8dee6); L.rect(-60, 157, WX + 52, 1, 0x7a8494);
		for (k = 0; k < 4; k++) { L.rect(-40 + k * 50, 157, 2, 3, 0x6a7484); }
		// door line, handle, the tail light, the bumper
		L.rect(54, 181, 1, 26, 0x9a8c70); L.rect(40, 184, 8, 2, CHROME[1]); L.rect(40, 184, 8, 1, 0xffffff); L.rect(40, 186, 8, 1, 0x8a7c64);
		L.rect(-14, 184, 8, 2, CHROME[1]); L.rect(-14, 184, 8, 1, 0xffffff); L.rect(-14, 186, 8, 1, 0x8a7c64);
		L.rect(WX - 3, 184, 3, 12, 0xc8302a); L.rect(WX - 2, 185, 1, 4, 0xff7a64); L.rect(WX - 3, 196, 3, 1, 0x8a1c1c);
		L.rect(WX - 26, 202, 30, 5, CHROME[1]); L.rect(WX - 26, 202, 30, 1, 0xffffff); L.rect(WX - 26, 206, 30, 1, CHROME[0]); L.rect(WX + 3, 203, 2, 3, CHROME[0]);
		L.rect(-60, 202, WX + 24, 2, CHROME[1]); L.rect(-60, 202, WX + 24, 1, 0xffffff);
		L.rect(WX - 20, 208, 4, 2, 0x2a2a30);
		L.eraser = true; L.ellipse(100, 203, 15, 14, 1); L.eraser = false;
		L.ellipse(100, 203, 15, 14, function (px, py) { return py < 203 ? 0x1c1b22 : -1; });
		wheel(L, 100, 202, true);
		P.put(L);
	}
	// A stepside pickup from the fifties, nose to the left: round front wing with the headlamp in it, the cab, the
	// running board, and the bed with its own round rear wing.
	var PU = [0x4a7698, 0x86b6d4, 0xc0e2f2], PUSIDE = [0x3a5c7a, 0x6a96b4, 0x8cbcd8, 0xb4dcee, 0xeefaff];
	function pickup(P, S) {
		var x = PKX, L = P.layer(x - 8, 146, 140, 76), g = CG, k;
		P.z = Z_LANE;
		P.shade([x + 4, g - 4, 540, g - 4, 540, g + 4, x, g + 3], SHADOW, 0.86);
		P.shade([x - 2, g + 3, 540, g + 3, 540, g + 5, x - 4, g + 4], SHADOW, 0.45);
		P.z = Z_CAR;
		// the bed and its rear wing, behind the cab
		A.solid(L, PU, function (Q) { Q.rect(x + 92, 178, 50, 22, 1); Q.ellipse(x + 132, 199, 26, 13, 1); Q.rect(x + 104, 199, 40, 6, 1); }, { light: 1, hi: 1, lo: 2, ly: 1 });
		paintSide(L, x + 90, x + 140, 178, 184, 211, PUSIDE);
		L.rect(x + 92, 176, 50, 2, 0xd4eef8); L.rect(x + 92, 176, 50, 1, 0xf2fcff);
		L.ellipse(x + 132, 187, 25, 2, 0xd8f0fa, 0.6);
		// the running board
		L.rect(x + 84, 200, 24, 4, 0x2e3a44); L.rect(x + 84, 200, 24, 1, 0x8a9aa8);
		// the cab: a rounded roof, the door, the glass
		A.solid(L, PU, function (Q) { Q.rect(x + 50, 166, 42, 42, 1); Q.ellipse(x + 71, 166, 21, 10, 1); }, { light: 1, hi: 1, lo: 2, ly: 1 });
		paintSide(L, x + 48, x + 94, 158, 185, 207, PUSIDE);
		// through the glass: the wheel, the mirror, the bench seat's back, the far door's window
		glass(L, [x + 56, 177, x + 58, 164, x + 64, 159, x + 87, 159, x + 88, 177], x + 56, 158, 34, 20, function (G) {
			G.rect(x + 76, 166, 12, 11, 0x2e221e); G.rect(x + 76, 166, 12, 1, 0x6a5044); G.rect(x + 61, 172, 14, 5, 0x2e221e);
			steer(G, x + 64, 170); mirror(G, x + 66, 159);
		});
		L.rect(x + 72, 159, 3, 18, PU[1]); L.rect(x + 74, 159, 1, 18, PU[2]);
		L.rect(x + 56, 178, 34, 1, CHROME[1]); L.rect(x + 56, 177, 34, 1, 0xffffff, 0.5);
		L.rect(x + 54, 179, 1, 27, PU[0]); L.rect(x + 91, 166, 1, 41, PU[0]); L.rect(x + 82, 184, 6, 2, CHROME[1]); L.rect(x + 82, 184, 6, 1, 0xffffff); L.rect(x + 82, 186, 6, 1, PUSIDE[0]);
		L.rect(x + 52, 170, 4, 4, PU[1]); L.rect(x + 52, 170, 4, 1, 0xd4eef8); L.rect(x + 55, 174, 1, 3, PU[0]);
		// the hood and the round front wing
		A.solid(L, PU, function (Q) { Q.rect(x + 8, 177, 46, 14, 1); Q.ellipse(x + 24, 196, 25, 16, 1); Q.rect(x + 2, 196, 52, 12, 1); }, { light: 1, hi: 1, lo: 2, ly: 1 });
		paintSide(L, x - 2, x + 56, 177, 186, 211, PUSIDE);
		L.rect(x + 8, 175, 46, 2, 0xd4eef8); L.rect(x + 10, 175, 42, 1, 0xf2fcff);
		L.ellipse(x + 24, 184, 22, 1.5, 0xe0f4fc, 0.6);
		// headlamp in the wing's nose, the chrome grille's edge, the bumper
		L.circle(x + 5, 186, 3.6, CHROME[1]); L.circle(x + 5, 186, 2.4, 0xfff6d8); L.px(x + 5, 185, 0xffffff); L.px(x + 3, 188, CHROME[0]);
		for (k = 0; k < 6; k++) { L.rect(x + 1, 190 + k * 2, 3, 1, k & 1 ? CHROME[0] : 0xffffff); }
		L.rect(x - 5, 202, 26, 5, CHROME[1]); L.rect(x - 5, 202, 26, 1, 0xffffff); L.rect(x - 5, 206, 26, 1, CHROME[0]); L.rect(x - 6, 203, 1, 3, CHROME[0]);
		// the bed's load: a ladder lying across, a mower's handle
		L.rect(x + 94, 168, 50, 1, 0xd8c080); L.rect(x + 94, 172, 50, 1, 0xd8c080); for (k = 0; k < 5; k++) { L.rect(x + 96 + k * 10, 168, 1, 5, 0xc8b070); }
		L.line(x + 112, 176, x + 118, 164, 0x3a3a44); L.line(x + 118, 164, x + 126, 164, 0x3a3a44); L.rect(x + 124, 163, 3, 2, 0x1e1e24);
		// wheel arches and wheels
		L.eraser = true; L.ellipse(x + 30, 203, 14, 13, 1); L.ellipse(x + 132, 203, 14, 13, 1); L.eraser = false;
		L.ellipse(x + 30, 203, 14, 13, function (px, py) { return py < 203 ? 0x1c1b22 : -1; });
		L.ellipse(x + 132, 203, 14, 13, function (px, py) { return py < 203 ? 0x1c1b22 : -1; });
		wheel(L, x + 30, 202, true); wheel(L, x + 132, 202, true);
		P.put(L);
	}

	// ---------------------------------------------------------------- the space: turf, chair, cooler, radio
	function space(P, S) {
		var x, y, k, L;
		// the square of fake turf, a little curled at the corners
		P.z = Z_TURF;
		L = P.layer(166, 189, 150, 40);
		L.poly([174, 191, 306, 191, 312, 225, 168, 225], 0x42a83a);
		L.lock = true;
		L.rect(166, 189, 150, 40, function (px, py) {
			var h = hash(px, py >> 1, 17), v = (py - 191) / 34;
			if (h < 0.22) { return mix(0x5cc44a, 0x6ad452, v); }
			if (h > 0.84) { return 0x339032; }
			return -1;
		});
		L.rect(166, 189, 150, 40, function (px, py) { return (px + py * 3) % 7 === 0 && hash(px, py, 3) < 0.5 ? 0x78dc5a : -1; });
		L.lock = false;
		P.put(L);
		P.rect(169, 225, 143, 1, 0x2a6a2a); P.rect(170, 226, 141, 1, 0x3a3a3e);
		P.rect(174, 191, 132, 1, 0x7ad860);
		P.px(168, 224, 0x7ad860); P.px(311, 224, 0x7ad860); P.px(169, 223, 0x5cc44a);
		// shadows on it: under the chair, the cooler, the radio (the sun is high and a little to the right)
		P.shade([184, 200, 292, 199, 290, 207, 178, 208], 0x1e5a2a, 0.58);
		P.shade([284, 218, 310, 218, 309, 225, 280, 225], 0x1e5a2a, 0.5);
		P.shade([168, 214, 186, 214, 185, 219, 166, 219], 0x1e5a2a, 0.5);
		// the lawn chair: the far rails and the webbing first; the person lies on it; then the near rails
		P.z = Z_BACK;
		P.line(191, 165, 222, 196, 0x7a8494); P.line(222, 196, 293, 196, 0x7a8494);
		for (k = 0; k < 34; k++) {
			x = 192 + k * 3; y = x < 222 ? 166 + (x - 192) * 1.03 : 197;
			if (x > 294) { break; }
			P.rect(Math.round(x), Math.round(y) - 1, 2, 2, k % 2 ? 0x2f9a56 : 0xf2f2e8);
		}
		// a striped towel folded over the foot of the chair
		L = P.layer(280, 192, 18, 22);
		L.poly([282, 195, 295, 195, 296, 211, 283, 212], 0xf4c430);
		L.lock = true; L.rect(280, 192, 18, 22, function (px, py) { var u = ((py - 195) / 3) | 0; return u % 3 === 0 ? 0xf08a2e : u % 3 === 1 ? 0xfaf2dc : -1; }); L.lock = false;
		for (k = 0; k < 7; k++) { L.px(283 + k * 2, 212, 0xfaf2dc); }
		L.edge(1, -1, 0xfff0b0, 0.45); L.edge(-1, 0, 0xa8541c, 0.5);
		P.z = Z_RAIL - 1;
		P.put(L);
		// legs
		P.z = Z_RAIL;
		P.line(204, 182, 198, 208, 0x8a94a4); P.line(205, 182, 199, 208, 0xd8e0ea);
		P.line(248, 198, 248, 208, 0xa8b2c0); P.line(290, 198, 291, 208, 0xa8b2c0);
		P.rect(197, 208, 4, 1, 0x6a7484); P.rect(246, 208, 4, 1, 0x6a7484); P.rect(289, 208, 4, 1, 0x6a7484);
		// the near rail, hot in the sun
		P.line(189, 166, 221, 198, 0xc4ccd8); P.line(221, 199, 294, 199, 0xc4ccd8); P.line(222, 198, 294, 198, 0xffffff);
		P.line(190, 165, 220, 195, 0xf8fcff, 1, 0.5);
		P.rect(294, 196, 2, 4, 0xd8e0ea); P.rect(188, 164, 3, 2, 0xd8e0ea);
		// the radio on the turf by the chair's head
		P.z = Z_RAIL + 1;
		A.solid(P, [0x1e7a7a, 0x38aaa4, 0x7ad8cc], function (Q) { Q.rect(170, 204, 17, 12, 1); }, { light: 1 });
		P.rect(172, 206, 7, 8, 0xe8e2d0); for (k = 0; k < 9; k++) { P.px(173 + (k % 3) * 2, 207 + ((k / 3) | 0) * 2, 0x8a8478); }
		P.rect(181, 207, 3, 3, 0xd8b048); P.px(182, 208, 0xfff0a0); P.rect(181, 212, 4, 1, 0x1e5a5a);
		P.rect(171, 203, 15, 1, 0x2a3a3a); P.rect(174, 201, 9, 2, 0x2a3a3a);
		P.line(185, 204, 176, 187, 0xc8d0d8); P.px(176, 186, 0xffffff);
		S.radio = [178, 196];
		// the cooler: blue, with a white lid, sun cream and a paperback on top
		A.solid(P, [0x1a4a9a, 0x2c6ad0, 0x6a9cf0], function (Q) { Q.rect(286, 206, 24, 14, 1); }, { light: 1, hi: 1, lo: 2 });
		P.rect(285, 203, 26, 4, 0xf2f2ec); P.rect(285, 203, 26, 1, 0xffffff); P.rect(285, 206, 26, 1, 0xb8c0c8);
		P.rect(291, 210, 14, 2, 0xe8ecf0); P.rect(291, 212, 14, 1, 0x1a4a9a);
		A.solid(P, [0xc05a18, 0xf08a30, 0xffc070], function (Q) { Q.rect(288, 195, 5, 9, 1); }, { light: 1 });
		P.rect(289, 194, 3, 1, 0xf2f2ec);
		P.rect(296, 200, 13, 3, 0xe84a5a); P.rect(296, 200, 13, 1, 0xff8a8a); P.rect(297, 202, 11, 1, 0xf4f0e4);
		// flip-flops left on the asphalt
		P.z = Z_LANE + 1;
		P.ellipse(156, 219, 3, 1.6, 0xe85a8a); P.ellipse(162, 220, 3, 1.6, 0xd84a7a); P.px(156, 218, 0xffffff); P.px(162, 219, 0xffffff);
	}

	// ---------------------------------------------------------------- the tree on our side of the road
	// We stand in its shade: a branch and its leaves hang into the top left, and its shadow lies over the near half of the
	// road, with flecks of sun through it.
	var LEAF = [0x08160f, 0x0e2218, 0x183424, 0x3e6a38];
	// the canopy's shadow: one broad patch with leafy lobes round its edge (flattened: it lies on the road), filled into
	// m (480 wide, from row y0) one ellipse at a time
	function shadeEll(m, y0, h, cx, cy, rx, ry) {
		var y, x, dy, hw, xa, xb;
		for (y = Math.max(y0, Math.ceil(cy - ry)); y <= Math.min(y0 + h - 1, Math.floor(cy + ry)); y++) {
			dy = (y - cy) / ry; hw = rx * Math.sqrt(Math.max(0, 1 - dy * dy));
			xa = Math.max(0, Math.ceil(cx - hw)); xb = Math.min(479, Math.floor(cx + hw));
			for (x = xa; x <= xb; x++) { m[(y - y0) * 480 + x] = 1; }
		}
	}
	function shadeMask(y0, h) {
		var m = new Uint8Array(480 * h), k, cx, cy, rr;
		shadeEll(m, y0, h, 70, 318, 230, 64);
		for (k = 0; k < 46; k++) {
			cx = -30 + Math.pow(hash(k, 1, 91), 1.25) * 330; cy = 250 + hash(k, 2, 91) * 90; rr = 7 + hash(k, 3, 91) * 16;
			if (Math.pow((cx - 70) / 250, 2) + Math.pow((cy - 318) / 74, 2) < 1.05) { shadeEll(m, y0, h, cx, cy, rr, rr * 0.42); }
		}
		return m;
	}
	function fleck(x, y) { return PX.fbm(x / 7, y / 3, 2, 23) > 0.72; }
	function near(P, S) {
		var top = P.top, k, L, b = P.layer(-4, top - 4, 190, 90);
		P.z = Z_FRONT;
		S.leaves = [];
		// the branch, dark against the wall, its upper side catching a little light
		b.curve([-4, top + 30, 40, top + 18, 90, top + 8, 150, top - 2], 0x0c1812, function (t2) { return 6 - t2 * 4; });
		b.curve([60, top + 13, 84, top + 26, 104, top + 30], 0x0c1812, 2);
		b.edge(0, -1, 0x4a5a3a, 0.7);
		P.put(b);
		var clumps = [[-14, top - 10, 70, 44], [36, top - 6, 64, 34], [92, top - 14, 60, 28], [130, top - 12, 40, 22], [58, top + 20, 46, 20], [100, top + 24, 34, 16], [8, top + 24, 40, 20]];
		// in a tall picture the canopy runs on over the top of it
		if (top < -20) {
			clumps = [];
			for (k = 0; k < 9; k++) { clumps.push([-24 + k * 40, top - 30 + hash(k, 1, 33) * 8 + k * 1.5, 74 - k * 2, 50 + hash(k, 2, 33) * 10 - k * 2]); }
			clumps.push([52, top + 22, 48, 22], [122, top + 26, 44, 20], [188, top + 22, 42, 18], [248, top + 18, 36, 16], [6, top + 26, 40, 20]);
		}
		for (k = 0; k < clumps.length; k++) {
			L = A.bush(null, clumps[k][0] + clumps[k][2] / 2, clumps[k][1] + clumps[k][3], clumps[k][2], clumps[k][3], LEAF, 60 + k, { light: 1 });
			L.edge(1, -1, 0x9ac868, 0.55); L.edge(0, 1, 0x040c08, 0.7);
			if (k >= clumps.length - 5) { S.leaves.push(P.sprite(L.trim())); } else { P.put(L); }
		}
	}
	// the tree's shade on the road: cool and blue, the flecks of sun left as they were
	// (S.shMask keeps where it falls, for the cars that drive through it)
	function shadeRoad(P, S) {
		var h = P.bot - LN1, m = shadeMask(LN1, h), x, y;
		for (y = 0; y < h; y++) { for (x = 0; x < 480; x++) { if (m[y * 480 + x] && fleck(x, y + LN1)) { m[y * 480 + x] = 0; } } }
		S.shMask = m;
		P.z = Z_ROAD;
		P.each(function (px, py, c) { return px >= 0 && px < 480 && m[(py - LN1) * 480 + px] ? mix(PX.mul(c, 0x8a8cb8), DEEP, 0.32) : -1; }, 0, LN1, 480, h);
	}

	// ---------------------------------------------------------------- the sunbather
	// joints on the screen: lying back, facing right; the far hand behind the head, the near hand holding the drink
	var LOOK = { skin: SKIN, top: SHIRT, bottom: TRUNKS, sleeve: 0.27, size: 5.6, light: 1 };
	var SH0 = [204, 173], SH1 = [202, 169];
	var J0 = { head: [196, 162], sh: SH0, hip: [226, 194], face: 1, legN: [251, 188], legF: [249, 186], armN: [212, 189, 219, 183], armF: [188, 162, 195, 158] };
	function pose(o) { var J = {}, k; for (k in J0) { if (J0.hasOwnProperty(k)) { J[k] = J0[k]; } } for (k in o) { if (o.hasOwnProperty(k)) { J[k] = o[k]; } } return J; }
	function spriteOf(P, fn, x, y, w, h) { var L = P.layer(x, y, w, h); fn(L); return P.sprite(L.trim()); }
	// The open camp shirt hangs off the back of the chair and bunches at his waistband.
	function shirt(Q, J) {
		var sh = J.sh, dx = J.hip[0] - sh[0], dy = J.hip[1] - sh[1], len = Math.sqrt(dx * dx + dy * dy);
		function panel(p, col) {
			var pts = [], i;
			for (i = 0; i < p.length; i += 2) { pts.push(sh[0] + dx * p[i] + dy / len * p[i + 1], sh[1] + dy * p[i] - dx / len * p[i + 1]); }
			Q.poly(pts, col);
		}
		panel([-0.13, 1, -0.08, -4, 0.16, -7, 0.55, -7, 0.88, -5, 1.03, -6, 1.05, 5, 0.90, 8, 0.71, 10, 0.55, 9, 0.34, 8, 0.15, 9, -0.04, 6], SHIRT[0]);
		panel([-0.07, 0, 0.07, -5, 0.28, -6, 0.6, -4, 0.81, -5, 0.97, -3, 0.92, 4, 0.68, 6, 0.34, 3], SHIRT[1]);
		panel([-0.08, 3, 0.02, 7, 0.21, 8, 0.41, 7, 0.62, 9, 0.74, 9, 0.9, 7, 0.87, 4, 0.63, 4, 0.34, 4], SKIN[1]);
		panel([0.03, 6, 0.18, 8, 0.32, 7, 0.27, 5], SKIN[2]);
		panel([0.63, 7, 0.71, 9, 0.8, 8, 0.83, 6], SKIN[2]);
		panel([-0.09, 1, 0.03, -1, 0.23, 2, 0.14, 3, 0.25, 4, 0.08, 5], SHIRT[2]);
		panel([0.68, -5, 0.76, -2, 0.81, 3, 0.77, -3], SHIRT[0]);
		panel([0.91, -5, 0.97, -5, 1.02, 5, 0.92, 7], TRUNKS[0]);
		panel([0.94, -4, 0.98, -4, 1, 5, 0.94, 6], TRUNKS[1]);
		var blooms = [[0.38, -3], [0.54, 1], [0.75, -2], [0.85, 2]], i, t, n, x, y;
		for (i = 0; i < blooms.length; i++) {
			t = blooms[i][0]; n = blooms[i][1];
			x = Math.round(sh[0] + dx * t + dy / len * n); y = Math.round(sh[1] + dy * t - dx / len * n);
			Q.line(x - 1, y + 1, x + 1, y - 1, SHIRT[2]); Q.px(x - 1, y - 1, 0xbcece0); Q.px(x + 1, y + 1, 0xbcece0);
		}
	}
	function hat(Q, hx, hy, face) {
		A.solid(Q, [0x9a7838, 0xd2ae66, 0xf4da98], function (L) { L.rect(hx - 5, hy - 12, 10, 6, 1); L.ellipse(hx, hy - 12, 5, 1.5, 1); L.rect(hx - 8, hy - 7, 16, 2, 1); }, { light: 1 });
		Q.rect(hx - 5, hy - 8, 10, 1, 0x283868); Q.px(hx + face * 3, hy - 8, 0xc83848);
		Q.rect(hx - 8, hy - 5, 16, 1, 0x7a5030, 0.5);
	}
	function shades(Q, hx, hy, face) {
		if (face > 0) { Q.rect(hx + 1, hy - 2, 6, 2, 0x18161e); Q.px(hx + 5, hy - 2, 0x6ab8f0); Q.line(hx + 1, hy - 2, hx - 3, hy - 2, 0x18161e); }
		else { Q.rect(hx - 6, hy - 2, 6, 2, 0x18161e); Q.px(hx - 5, hy - 2, 0x6ab8f0); Q.line(hx, hy - 2, hx + 3, hy - 2, 0x18161e); }
	}
	// a 1 px shadow under a limb where it lies over the body: the body is painted on B first to know where it is
	function overShadow(L, B) {
		var x, y, x0 = L.ox, y0 = L.oy, c, hit = [];
		for (y = y0; y < y0 + L.h; y++) {
			for (x = x0; x < x0 + L.w; x++) {
				if (L.get(x, y) >= 0) { continue; }
				c = B.get(x, y);
				if (c < 0) { continue; }
				if (L.get(x + 1, y - 1) >= 0 || L.get(x, y - 1) >= 0 || L.get(x + 1, y) >= 0) { hit.push(x, y, c); }
			}
		}
		for (x = 0; x < hit.length; x += 3) { L.px(hit[x], hit[x + 1], mix(hit[x + 2], 0x3a1a2a, 0.5)); }
	}
	function head(Q, J, face, tipped) {
		var hx = J.head[0], hy = J.head[1];
		var profile = PX.grid([
			"..hhhhhhhhhh...", ".hhhhhhaammms..", ".hhhhhammllls..", ".hhhaasmmllll..",
			".hhahasmmmmmml.", "..hhssmmmmmllls", "..hhsmsmmmlls..", "...hssmmmmmmss.",
			"....hssmmmsmm..", ".....asssmmm...", ".....asmssm....", ".....smm......."
		], { h: 0x493124, a: 0x72503a, s: SKIN[0], m: SKIN[1], l: SKIN[2] });
		Q.poly([hx - 3, hy + 3, hx + 2, hy + 4, J.sh[0] + 3, J.sh[1] - 2, J.sh[0], J.sh[1] + 1, hx - 4, hy + 6], SKIN[0]);
		if (face < 0) { profile.flipX(); }
		Q.put(profile, hx - 7, hy - 5);
		hat(Q, hx + (tipped ? 1 : 0), hy, face);
		shades(Q, hx, hy, face);
	}
	function sleeve(Q, sh, a) {
		var x = sh[0], y = sh[1], ex = x + (a[0] - x) * 0.57, ey = y + (a[1] - y) * 0.57;
		Q.poly([x - 3, y - 2, x + 1, y - 3, x + 4, y, ex + 3, ey - 1, ex + 3, ey + 1, ex - 3, ey + 4, x - 4, y + 3], SHIRT[0]);
		Q.poly([x - 2, y - 2, x + 1, y - 2, x + 3, y, ex + 2, ey, ex - 2, ey + 2, x - 3, y + 2], SHIRT[1]);
		Q.line(ex - 2, ey + 2, ex + 2, ey, SHIRT[2]);
		Q.rect(x - 1, y + 1, 3, 1, 0xbcece0); Q.rect(x, y, 1, 3, 0xf4fff8);
	}
	function drinkArm(P, sh, a, sip) {
		return spriteOf(P, function (Q) {
			var B = P.layer(180, 150, 60, 60), J = pose({ sh: sh, armN: a });
			shirt(B, J);
			A.person(Q, J, LOOK, "armN");
			sleeve(Q, sh, a);
			overShadow(Q, B);
			drink(Q, a[2] + 1, a[3] + 1, sip);
		}, 180, 140, 60, 70);
	}
	function sprites(P, S) {
		var k, J1 = pose({ head: [194, 158], sh: SH1 });
		// legs: the far one out straight, its foot up; the near one with the knee up, its foot flat on the webbing (the
		// second frame lifts its toes, tapping)
		S.legs = [];
		for (k = 0; k < 2; k++) {
			(function (tip) {
				S.legs.push(spriteOf(P, function (Q) {
					var B = P.layer(212, 168, 82, 38), N = P.layer(212, 168, 82, 38);
					leg(B, [224, 191, 251, 190, 276, 192], [dim(SKIN)[0], SKIN[1], SKIN[2]], dim(TRUNKS), 0, false);
					leg(N, [227, 194, 251, 184, 270, 195], SKIN, TRUNKS, 1, tip);
					overShadow(N, B);
					Q.put(B); Q.put(N);
				}, 212, 168, 82, 38));
			})(k === 1);
		}
		S.torso = [
			spriteOf(P, function (Q) { shirt(Q, J0); }, 190, 160, 50, 46),
			spriteOf(P, function (Q) { shirt(Q, J1); }, 190, 156, 50, 50)
		];
		// the head: at rest, tipped forward to the straw, turned to the meter, and the same leaning over
		S.head = [
			spriteOf(P, function (Q) { head(Q, J0, 1, false); }, 180, 140, 36, 40),
			spriteOf(P, function (Q) { head(Q, pose({ head: [198, 164] }), 1, true); }, 180, 140, 36, 40),
			spriteOf(P, function (Q) { head(Q, pose({ face: -1 }), -1, false); }, 180, 140, 36, 40),
			spriteOf(P, function (Q) { head(Q, pose({ head: [194, 158], sh: SH1, face: -1 }), -1, false); }, 178, 136, 36, 40)
		];
		// the near arm holding the drink: on the belly, half way up, at the mouth
		var near = [[212, 189, 219, 183], [210, 186, 214, 176], [210, 182, 206, 172]];
		S.drinkArm = [];
		for (k = 0; k < near.length; k++) {
			S.drinkArm.push(drinkArm(P, SH0, near[k], k === 2));
		}
		S.leanArm = drinkArm(P, SH1, [209, 186, 219, 183], false);
		S.leanArm.reusePalette = true;
		// the far arm: behind the head, down to the jar, two digs, up with the coin, at the slot
		var far = [[185, 166, 193, 160], [189, 175, 177, 169], [189, 176, 176, 171], [190, 175, 178, 170], [188, 164, 178, 156], [186, 158, 177, 147]];
		S.farArm = [];
		for (k = 0; k < far.length; k++) {
			(function (a, lean) { S.farArm.push(spriteOf(P, function (Q) { A.person(Q, pose({ sh: lean ? SH1 : SH0, armF: a }), LOOK, "armF"); }, 170, 136, 50, 50)); })(far[k], k >= 4);
		}
		S.far = far;
	}
	// colours for the far side of the body, a little in its own shade
	function dim(c) { return [mix(c[0], 0x141428, 0.25), mix(c[1], c[0], 0.65), mix(c[2], c[1], 0.7)]; }
	// A bare leg from the side: a full thigh narrowing to the knee, the calf swelling under the shin and tapering to the
	// ankle, a foot. p: [hip, knee, ankle] as x, y pairs. flat: 0 = the foot stands up on its heel, toes to the sky;
	// 1 = the sole is flat on the chair (tip lifts the toes). The trunks' leg hole is drawn over the top of the thigh.
	function leg(Q, p, cols, cloth, flat, tip) {
		var hx = p[0], hy = p[1], kx = p[2], ky = p[3], ax = p[4], ay = p[5], c = [], nx = [], up = [3.8, 3.1, 2.3, 2.4, 1.3], dn = [4.4, 3.6, 2.5, 3.5, 1.5], i, d, e, pts = [], f, t, mx, my;
		c.push(hx, hy, (hx + kx) / 2, (hy + ky) / 2, kx, ky, kx + (ax - kx) * 0.35, ky + (ay - ky) * 0.35, ax, ay);
		function unit(x0, y0, x1, y1) { var l = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)) || 1; return [(x1 - x0) / l, (y1 - y0) / l]; }
		d = unit(hx, hy, kx, ky); e = unit(kx, ky, ax, ay);
		nx.push(d, d, unit(0, 0, d[0] + e[0], d[1] + e[1]), e, e);
		for (i = 0; i < 5; i++) { pts.push(c[i * 2] + nx[i][1] * up[i], c[i * 2 + 1] - nx[i][0] * up[i]); }
		for (i = 4; i >= 0; i--) { pts.push(c[i * 2] - nx[i][1] * dn[i], c[i * 2 + 1] + nx[i][0] * dn[i]); }
		if (!flat) {
			f = [ax - 2, ay - 1.5, ax - 1.5, ay + 2.5, ax + 3, ay + 3, ax + 6, ay - 2, ax + 6.5, ay - 6.5, ax + 4.5, ay - 8, ax + 2.5, ay - 4.5, ax + 1, ay - 2];
		} else {
			t = tip ? 2 : 0;
			f = [ax - 3, ay - 0.5, ax - 3, ay + 3.5, ax + 4, ay + 3.5, ax + 9.5, ay + 3.5 - t, ax + 10, ay + 1.5 - t, ax + 8, ay - 0.2 - t * 0.6, ax + 2, ay - 2.5];
		}
		A.solid(Q, cols, function (L) { L.poly(pts, 1); L.circle(kx, ky, 2.6, 1); L.poly(f, 1); }, { light: 1, ly: 0.9, hi: 1, lo: flat ? 1 : 2 });
		// the kneecap and the shin catching the sun, the crease behind a bent knee, the ankle bone
		Q.px(kx + nx[2][1] * 1.6, ky - nx[2][0] * 1.6 - 0.5, mix(cols[2], 0xffffff, 0.35));
		Q.px(kx + nx[2][1] * 1.6 + 1, ky - nx[2][0] * 1.6, cols[2]);
		for (i = 1; i < 4; i++) { mx = kx + (ax - kx) * i / 5; my = ky + (ay - ky) * i / 5; Q.px(mx + e[1] * 1.4, my - e[0] * 1.4, cols[2]); }
		if (flat) { Q.px(kx - nx[2][1] * 2, ky + nx[2][0] * 2 + 1, cols[0]); Q.px(kx - nx[2][1] * 2 - 1, ky + nx[2][0] * 2 + 1, cols[0]); }
		Q.px(ax, ay - (flat ? 0 : 1), cols[2]);
		// toes: little rounded tips with a dark line between each
		if (!flat) {
			Q.px(ax + 4, ay - 8, cols[2]); Q.px(ax + 5, ay - 7, cols[1]); Q.px(ax + 6, ay - 6, cols[2]); Q.px(ax + 6, ay - 4, cols[1]);
			Q.px(ax + 5, ay - 8, mix(cols[0], 0x3a1a2a, 0.3)); Q.px(ax + 6, ay - 7, mix(cols[0], 0x3a1a2a, 0.3)); Q.px(ax + 6, ay - 5, cols[0]);
		} else {
			for (i = 0; i < 4; i++) { Q.px(ax + 9 - i * 1.4, ay + 1.6 - t + i * 0.1 - (i === 0 ? 0 : 0.4), i & 1 ? cols[1] : cols[2]); }
			Q.px(ax + 8, ay + 2 - t, cols[0]); Q.px(ax + 6, ay + 2 - t, cols[0]);
			Q.rect(ax - 2, ay + 3, 11, 1, cols[0]);
		}
		// the trunks' leg hole
		A.solid(Q, cloth, function (L) {
			var a = 0.38, bx = hx + (kx - hx) * a, by = hy + (ky - hy) * a;
			L.poly([hx + d[1] * 4.6 - d[0] * 2, hy - d[0] * 4.6 - d[1] * 2, bx + d[1] * 3.9, by - d[0] * 3.9, bx - d[1] * 4.4, by + d[0] * 4.4, hx - d[1] * 5.2 - d[0] * 2, hy + d[0] * 5.2 - d[1] * 2], 1);
		}, { light: 1, ly: 0.9, hi: 1, lo: 2 });
		mx = hx + (kx - hx) * 0.38; my = hy + (ky - hy) * 0.38;
		Q.line(mx + d[1] * 3.6, my - d[0] * 3.6, mx - d[1] * 4, my + d[0] * 4, cloth[0]);
	}
	// the drink: a tall glass of something orange with a paper umbrella and a straw, the fingers round it
	function drink(Q, x, y, sip) {
		Q.rect(x - 2, y - 11, 5, 12, 0xd8eef4); Q.rect(x - 2, y - 8, 5, 9, 0xf2782a); Q.rect(x - 2, y - 8, 5, 1, 0xffb060); Q.rect(x + 2, y - 11, 1, 12, 0xffffff); Q.px(x - 1, y - 4, 0xffd8a0);
		if (sip) { Q.line(x - 1, y - 10, x - 5, y - 13, 0xf8f0f0); Q.px(x - 5, y - 13, 0xe83a4a); }
		else { Q.line(x, y - 10, x + 3, y - 17, 0xf8f0f0); Q.px(x + 3, y - 17, 0xe83a4a); }
		Q.poly([x - 4, y - 12, x + 1, y - 17, x + 5, y - 12], 0xf060a0); Q.line(x - 4, y - 12, x + 5, y - 12, 0xc03a7a); Q.px(x + 1, y - 16, 0xffb0d0); Q.line(x + 1, y - 12, x + 1, y - 10, 0xf4f0e0);
		Q.rect(x - 3, y - 2, 2, 3, SKIN[1]); Q.px(x - 3, y - 2, SKIN[2]); Q.rect(x - 3, y + 1, 5, 1, SKIN[0]);
	}

	// ---------------------------------------------------------------- visitors: the warden, a pigeon, a paper cup, cars going by
	var WLOOK = { skin: [0x5a3226, 0x8a5038, 0xb87454], top: [0x4a6aa0, 0x7a9ed6, 0xb4d4f6], bottom: [0x161c30, 0x242e4c, 0x34426a], sleeve: 0.5, trouser: 1, shoe: [0x0e0e12, 0x22222a, 0x383842], hair: [0x141010, 0x241c18, 0x342a24], style: "short", size: 4.7, light: 1 };
	// the warden's feet on his own sprite: x 22, y 70; WK scales the joints from his first, smaller drawing
	var WK = 1.2;
	function cap(Q, hx, hy, face) {
		var x = Math.round(hx), y = Math.round(hy);
		A.solid(Q, [0x10162c, 0x1c2440, 0x3a4a78], function (L) { L.rect(x - 5, y - 9, 11, 5, 1); L.ellipse(x, y - 9, 5.5, 1.6, 1); }, { light: 1 });
		Q.rect(x - 5, y - 4, 11, 1, 0xf0c838); Q.rect(x - 5, y - 3, 11, 1, 0x1c2440);
		if (face > 0) { Q.rect(x + 3, y - 3, 6, 1, 0x0a0e1c); Q.rect(x + 3, y - 2, 4, 1, 0x0a0e1c, 0.5); Q.rect(x + 1, y - 7, 2, 2, 0xf0d060); }
		else { Q.rect(x - 8, y - 3, 6, 1, 0x0a0e1c); Q.rect(x - 2, y - 7, 2, 2, 0xf0d060); }
	}
	function warden(P, kind, step) {
		var L = P.layer(0, 0, 44, 74), x = 22, y = 70, J, p, s, b, face = 1, k = WK;
		function j(a) { var o = [], i; for (i = 0; i < a.length; i += 2) { o.push(x + a[i] * k, y + a[i + 1] * k); } return o; }
		if (kind === 0) {
			p = step / 4 * Math.PI * 2; s = Math.sin(p); b = Math.abs(Math.cos(p)) > 0.7 ? 0 : -1;
			J = { head: j([1, -44 + b]), sh: j([0, -37 + b]), hip: j([0, -21 + b]), face: 1,
				armN: j([-s * 3, -29 + b, -s * 5, -22 + b]), armF: j([s * 3, -29 + b, s * 5, -22 + b]),
				legN: j([s * 4, -11, s * 7, 0]), legF: j([-s * 4, -11, -s * 7, 0]) };
		} else if (kind === 1) {
			// bent a little over the meter, reading it, the pad up in one hand and the pen in the other
			J = { head: j([4, -42]), sh: j([1.5, -36.5]), hip: j([0, -21]), face: 1, armN: j([4, -28, 9, -32]), armF: j([3, -29, 7, -33]), legN: j([1.5, -11, 2, 0]), legF: j([-1.5, -11, -2, 0]) };
		} else {
			// looking down over the kerb at the chair, hands behind his back
			J = { head: j([3, -41]), sh: j([0.5, -37]), hip: j([0, -21]), face: 1, armN: j([-2, -29, -4, -23]), armF: j([-1, -29, -4, -24]), legN: j([1.5, -11, 2, 0]), legF: j([-1.5, -11, -2, 0]) };
		}
		A.person(L, J, WLOOK, kind === 1 ? "armF legF torso head legN" : null);
		cap(L, J.head[0], J.head[1], face);
		if (kind === 1) {
			// the ticket pad: white, its card cover, held up to the meter
			p = J.armF; L.rect(p[2] - 1, p[3] - 7, 6, 8, 0xf4f2ea); L.rect(p[2] - 1, p[3] - 7, 6, 2, 0x2a4a8a); L.rect(p[2] + 4, p[3] - 5, 1, 6, 0xb8b4a8);
			L.rect(p[2], p[3] - 3, 4, 1, 0x9a9890); L.rect(p[2], p[3] - 1, 3, 1, 0x9a9890);
			A.person(L, J, WLOOK, "armN");
			p = J.armN; L.line(p[2], p[3], p[2] + 3, p[3] - 3, 0x1a1a22); L.px(p[2] + 3, p[3] - 3, 0xe0e0e0);
		}
		// the ticket machine on its strap at the hip
		L.line(x - 2, y - 44, x + 3, y - 29, 0x1a1a22); L.rect(x + 1, y - 30, 6, 7, 0x2a2a32); L.rect(x + 1, y - 30, 6, 1, 0xf0c838); L.px(x + 5, y - 28, 0x8ae0a0);
		return P.sprite(L);
	}
	var PIG = { H: 0x747c92, E: 0xe0702a, W: 0xf4f4f0, B: 0x2e2e36, N: 0x3aa880, M: 0xa05ab0, L: 0xc4cad8, K: 0x34364a, G: 0xa0a6b8, D: 0x6e7486, T: 0x4a4e5e, F: 0xe85a6a };
	// standing, walking with the head thrust forward then drawn back (the neck's green and purple trading places as it
	// turns), pecking, and two of flight; the feet on row 12
	var PIG_BODY = ["....LLLLLLGNNMGG...", "..LLKKLLLLGGGGGGG..", "TLLLLKKLLLGGGGGGG..", "TTTLLLLKKLGGGGGGD..", ".TTTTLLLLDDDGGGDD..", "......DDDDDDDDDD..."];
	var PIG_HEAD = [".............HHH...", "............HHHEW..", "............HHHHBB.", "............NMNH...", "...........MNNMN..."];
	function pigShift(rows, n) { var o = [], i; for (i = 0; i < rows.length; i++) { o.push(n > 0 ? ".".repeat(n) + rows[i].slice(0, rows[i].length - n) : rows[i].slice(-n) + "."); } return o; }
	function pigSwap(rows) { var o = [], i; for (i = 0; i < rows.length; i++) { o.push(rows[i].replace(/N/g, "x").replace(/M/g, "N").replace(/x/g, "M")); } return o; }
	var PIGS2 = [
		PIG_HEAD.concat(PIG_BODY, [".........F...F.....", "........FF..FF....."]),
		pigShift(PIG_HEAD, 1).concat(PIG_BODY, [".........F..F......", "........FF...FF...."]),
		pigSwap(pigShift(PIG_HEAD, -1)).concat(pigSwap(PIG_BODY), ["..........F........", ".........FFF......."]),
		["...................", "...................", "...................", "...................", "....LLLLLL.........", "..LLKKLLLLGGGG.....", "TLLLLKKLLLGGGGGG...", "TTTLLLLKKLGGGGGGNM.", ".TTTTLLLLDDDGGGMNN.", "......DDDDDDDDDDNMH", "...............HHHH", ".........F...F.HHEW", "........FF..FF..HBB"],
		["....LL.............", ".....LLL...........", "......LLL...HH.....", "......LKLLHHHEW....", "...TTLLLKLNMHHBB...", "TTTTGGGGGGGNM......", "...DDDDDDDGG.......", "...................", "...................", "...................", "...................", "...................", "..................."],
		["...................", "...................", "............HH.....", "...........HHHEW...", "...TTGGGGGNMHHBB...", "TTTTGGLLLLLGMN.....", "...DDDLKKLLL.......", "......LLLL.........", ".......LL..........", "...................", "...................", "...................", "..................."]
	];
	var CUPS = [["..WWWWWW", "WWWRRWWK", "WWWWWWWK", "..DDDDDD"], ["..WWWWWW", "WWWWWWWK", "WWWRRWWK", "..DDDDDD"], ["..WWWWWW", "WWWWWWWK", "WWWWWWWK", "..DRRDDD"]];
	// a car going by in the near lane, nose to the right, its tyres on row 58 of its sprite
	function carSprite(P, c, side, taxi) {
		var L = P.layer(0, 0, 184, 64);
		A.solid(L, c, function (Q) {
			Q.poly([8, 29, 60, 26, 134, 26, 166, 30, 177, 36, 179, 48, 175, 54, 6, 54, 3, 48, 3, 33], 1);
			if (taxi) { Q.poly([40, 28, 58, 10, 118, 10, 136, 28], 1); } else { Q.poly([18, 29, 48, 9, 114, 9, 134, 28], 1); }
		}, { light: 1, hi: 1, lo: 1, ly: 1 });
		paintSide(L, 2, 181, 30, 38, 54, side);
		if (taxi) {
			glass(L, [44, 27, 60, 12, 116, 12, 131, 27], 44, 12, 88, 16, function (G) { seat(G, 62, 14, 12, 10); seat(G, 98, 14, 10, 10); steer(G, 118, 21); mirror(G, 112, 12); });
			L.rect(80, 12, 4, 16, c[1]); L.rect(80, 12, 1, 16, c[2]);
			L.rect(74, 3, 20, 7, 0xf8f4e0); L.rect(74, 3, 20, 1, 0xffffff); L.rect(74, 9, 20, 1, 0xb8b090); L.text("TAXI", 76, 4, 0x2a2a30, 1);
			L.rect(6, 40, 172, 4, function (px, py) { return ((px >> 2) + (py >> 1)) & 1 ? 0x1e1e24 : 0xf8f4e0; });
		} else {
			glass(L, [24, 27, 50, 12, 112, 12, 128, 27], 24, 12, 106, 16, function (G) { seat(G, 50, 14, 14, 10); seat(G, 96, 14, 10, 10); steer(G, 114, 21); mirror(G, 110, 12); });
			L.rect(84, 12, 4, 16, c[1]); L.rect(84, 12, 1, 16, c[2]);
		}
		L.rect(14, 28, 122, 1, CHROME[1]); L.rect(14, 27, 122, 1, 0xffffff, 0.5);
		L.rect(88, 30, 1, 24, side[0]); L.rect(130, 28, 1, 26, side[0]); L.rect(114, 34, 7, 2, CHROME[1]); L.rect(114, 34, 7, 1, 0xffffff); L.rect(66, 34, 7, 2, CHROME[1]); L.rect(66, 34, 7, 1, 0xffffff);
		L.rect(173, 34, 5, 5, 0xfff6d8); L.rect(173, 34, 5, 1, 0xffffff); L.rect(3, 34, 4, 6, 0xc8302a); L.px(4, 35, 0xff7a64);
		L.rect(150, 47, 31, 4, CHROME[1]); L.rect(150, 47, 31, 1, 0xffffff); L.rect(1, 47, 28, 4, CHROME[1]); L.rect(1, 47, 28, 1, 0xffffff);
		L.eraser = true; L.ellipse(40, 47, 15, 14, 1); L.ellipse(144, 47, 15, 14, 1); L.eraser = false;
		L.ellipse(40, 47, 15, 14, function (px, py) { return py < 47 ? 0x1c1b22 : -1; });
		L.ellipse(144, 47, 15, 14, function (px, py) { return py < 47 ? 0x1c1b22 : -1; });
		wheel(L, 40, 46, false); wheel(L, 144, 46, false);
		// the same car going the other way: mirrored, with its roof sign put back the right way round
		var right = P.sprite(L.clone().trim());
		L.flipX();
		if (taxi) { L.rect(90, 3, 20, 7, 0xf8f4e0); L.rect(90, 3, 20, 1, 0xffffff); L.rect(90, 9, 20, 1, 0xb8b090); L.text("TAXI", 92, 4, 0x2a2a30, 1); }
		return [right, P.sprite(L.trim())];
	}
	function actors(P, S) {
		var k;
		S.warden = [];
		for (k = 0; k < 4; k++) { S.warden.push(warden(P, 0, k)); }
		S.warden.push(warden(P, 1, 0), warden(P, 2, 0));
		S.pig = [];
		for (k = 0; k < PIGS2.length; k++) { S.pig.push(P.sprite(PIGS2[k], PIG)); }
		S.cup = [];
		for (k = 0; k < CUPS.length; k++) { S.cup.push(P.sprite(CUPS[k], { W: 0xf4f2ec, R: 0xe0403a, K: 0x5a4a44, D: 0xb8b4b0 })); }
		S.cars = [
			carSprite(P, [0x8a1c20, 0xd03a32, 0xf47a5a], [0x6a1418, 0xa82a28, 0xd8443a, 0xf06a50, 0xffc0a0], false),
			carSprite(P, [0xa87810, 0xf0b828, 0xffe070], [0x8a6008, 0xc89418, 0xf0b828, 0xffd858, 0xfff4c0], true)
		];
	}

	// ---------------------------------------------------------------- what moves
	var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
	// heat shimmer: rows above the car roofs, round the parked cars' wheels, along the kerb and over the road [y0, y1, x0, x1]
	// The fifth number: the nearest depth a band may move (0 = any). The kerb band runs behind the chair, and moving a rail's
	// pixel without its depth would let the rider paint over it.
	var SHIM = [[146, 157, 0, 124, 0], [147, 157, 398, 448, 0], [196, 222, 0, 130, 0], [196, 222, 356, 480, 0], [178, 189, 150, 340, Z_LANE], [229, 262, 0, 480, 0]];
	var FLICK = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1];
	function start(R, S) {
		var r = R.rnd, top = R.top, rows = R.bot - R.top, ib = R.ib, zb = R.zb, lf = Math.max(0.5, R.life);
		var oChair = { z: Z_CHAIR }, oBack = { z: Z_BACK }, oSky = { z: Z_SKY + 1 }, oPost = { z: Z_POST + 3 };
		var oWard = { z: Z_WALK + 1 }, oWardL = { z: Z_WALK + 1, flip: true }, oPig = { z: Z_RAIL + 2 }, oPigL = { z: Z_RAIL + 2, flip: true }, oFly = { z: Z_FRONT - 1 }, oFlyL = { z: Z_FRONT - 1, flip: true }, oCup = { z: Z_KERB + 1 };
		var cNeedle = R.col(0x1a2028), cFlag = R.col(0xe02828), cCoin = R.col(0xffffff), cCoin2 = R.col(0xc4ccd8), cDrop = R.col(0xe0f4ff), cDrop2 = R.col(0x9ac0d8), cBlade = R.col(0x8a929c);
		var cLamp = [R.col(0xff4630), R.col(0xffc23a), R.col(0x58f08c)], cLampHi = R.col(0xffffff);
		var cloth = [R.col(0xf060a0), R.col(0xffffff), R.col(0x2a9aa4), R.col(0xe8bc3c), R.col(0xe0403a)];
		var tShadow = R.table(function (c) { return mix(PX.mul(c, 0x6a6c90), SHADOW, 0.4); });
		var tTree = R.table(function (c) { return mix(PX.mul(c, 0x8a8cb8), DEEP, 0.32); });
		var tCloud = R.table(function (c) { return mix(PX.mul(c, 0xc8c8dc), c, 0.3); });
		var tWet = R.table(function (c) { return mix(c, 0x7a7268, 0.3); });
		var tOff = R.table(function (c) { return c === 0xff5a78 ? 0x4a2430 : c; });
		var tTurf = R.table(function (c) { return mix(c, 0x1e5a2a, 0.5); });
		// the barber's pole: red, white and blue, each in three tones across the pole
		var POLE = new Uint8Array(9), POLEC = [0, 1, 2, 2, 1];
		(function () { var cs = [[0x9a1e24, 0xd8303a, 0xff6a6a], [0xb8bcc8, 0xe8e8ee, 0xffffff], [0x1a2a6a, 0x2a4ab0, 0x5a7ae0]], a, b; for (a = 0; a < 3; a++) { for (b = 0; b < 3; b++) { POLE[a * 3 + b] = R.col(cs[a][b]); } } })();
		var DRUMV = new Float32Array([2.6, 3.1, 0, 2.2, 2.9, 0]), DRUMA = new Float32Array(6);
		var wind = FX.wind(R, { base: 0.1, gust: 0.6, speed: 0.6 });
		var flock = FX.flock(R, { col: 0x4a5266, y0: 8, y1: 40, z: Z_FAR, every: [60 / lf, 130 / lf], speed: 26, n: [4, 8] });
		// the meter: the share of its time left; the beat runs from when the sunbather notices
		var meter = { left: 0.42, dur: 24 }, beat = { t: -1 }, sip = { t: -1, wait: 6 + r() * 6 }, tap = { t: -1, wait: 3 + r() * 5 };
		var fan = { a: 0 }, open = { t: -1 }, openDue = R.every(9, 22);
		var drips = [{ x: S.drip[0], y: S.drip[1], g: FB + 3, wet: 0, w: 2, f: 0, v: 0, s: -1, z: Z_WALK }, { x: S.acDrip[0], y: S.acDrip[1], g: 82, wet: -1, w: 5, f: 0, v: 0, s: -1, z: -1 }];
		var cloud = { on: false, x: 0, v: 0, w: 0, p: 0 }, cloudDue = R.every(40, 80);
		var ward = { on: false, x: 0, dir: 1, ph: 0, st: 0, t: 0 }, wardDue = R.every(30 / lf, 70 / lf), wantWard = false;
		var pig = { on: false, t: 0, x: 0, y: 0, x0: 0, y0: 0, dir: -1 }, pigDue = R.every(40 / lf, 90 / lf);
		var pig2 = { on: false, x: 0, c: 0, d: 1, st: 0, t: 0 }, oPv = [{ z: Z_FRONT - 3 }, { z: Z_FRONT - 3, flip: true }, { z: Z_FRONT - 3, table: tTree }, { z: Z_FRONT - 3, flip: true, table: tTree }];
		var car = { on: false, x: 0, v: 0, k: 0 }, carDue = R.every(20 / lf, 50 / lf);
				function needle() {
			var a = meter.left, ang = Math.PI * (0.92 - 0.84 * (1 - a)), cx = S.dial[0], cy = S.dial[1], f;
			R.line(cx, cy, cx + Math.round(Math.cos(ang) * 4), cy - Math.round(Math.sin(ang) * 4), cNeedle, Z_POST + 2);
			// the red flag rises into the window as the time runs out
			f = clamp((0.16 - a) / 0.12, 0, 1);
			if (f > 0) { R.rect(S.dial[0] + 2, S.dial[1] - Math.round(f * 4), 2, Math.round(f * 4), cFlag, Z_POST + 2); }
		}
		// which pose the sunbather is in
		var st = { head: 0, near: 0, far: 0, lean: 0, coin: false, legs: 0, nod: 0, sigh: 0 };
		function sunbather(dt) {
			var bt;
			st.head = 0; st.near = 0; st.far = 0; st.lean = 0; st.coin = false; st.legs = 0; st.nod = 0; st.sigh = 0;
			if (beat.t < 0) {
				meter.left = Math.max(0, meter.left - dt / meter.dur);
				if (meter.left < 0.1 && sip.t < 0) { beat.t = 0; tap.t = -1; }
			}
			if (beat.t >= 0) {
				beat.t += dt; bt = beat.t;
				if (bt < 1.1) { st.head = 2; }
				else if (bt < 1.5) { st.head = 2; st.far = 1; }
				else if (bt < 2.7) { st.head = 2; st.far = 2 + (Math.floor(bt * 6) & 1); }
				else if (bt < 3.1) { st.head = 2; st.far = 1; st.coin = true; }
				else if (bt < 3.5) { st.head = 3; st.far = 4; st.lean = 1; st.coin = true; }
				else if (bt < 4.5) { st.head = 3; st.far = 5; st.lean = 1; st.coin = bt < 4; }
				else if (bt < 4.9) { st.head = 3; st.far = 4; st.lean = 1; }
				else if (bt < 5.6) { st.head = 2; }
				else if (bt > 6 && bt < 6.6) { st.sigh = -1; }
				if (bt >= 4 && meter.left < 1) { meter.left = Math.min(1, meter.left + dt * 2.2); }
				if (bt > 7.5) { beat.t = -1; meter.dur = 20 + r() * 15; meter.left = 1; }
				return;
			}
			// a sip now and then
			if (sip.t < 0) { sip.wait -= dt; if (sip.wait < 0 && meter.left > 0.25 && tap.t < 0) { sip.t = 0; } }
			else {
				sip.t += dt;
				st.near = sip.t < 0.4 ? 1 : sip.t < 2 ? 2 : sip.t < 2.4 ? 1 : 0;
				if (sip.t >= 0.4 && sip.t < 2) { st.head = 1; }
				if (sip.t > 2.4) { sip.t = -1; sip.wait = 9 + r() * 10; }
				return;
			}
			// toes tapping to the radio, the head nodding along
			if (tap.t < 0) { tap.wait -= dt; if (tap.wait < 0) { tap.t = 0; } }
			else {
				tap.t += dt;
				st.legs = Math.floor(tap.t * 4) & 1; st.nod = st.legs;
				if (tap.t > 4) { tap.t = -1; tap.wait = 8 + r() * 12; }
			}
		}
		function drawSunbather() {
			var s, h, d = st.sigh;
			s = S.farArm[st.far]; R.spr(s, s.x, s.y + d, oBack);
			if (st.coin) { h = S.far[st.far]; R.px(h[2] + 1, h[3] - 1, cCoin, Z_CHAIR); R.px(h[2] + 2, h[3] - 1, cCoin2, Z_CHAIR); }
			s = S.legs[st.legs]; R.spr(s, s.x, s.y, oChair);
			s = S.torso[st.lean]; R.spr(s, s.x, s.y + d, oChair);
			s = S.head[st.head]; R.spr(s, s.x, s.y + d + st.nod, oChair);
			s = st.lean ? S.leanArm : S.drinkArm[st.near]; R.spr(s, s.x, s.y + d, oChair);
		}
		// heat coming off the asphalt and the roofs: rows slip a pixel sideways, the bands rising
		function shimmer(t) {
			var b, y, v, sh, xa, xb, i0, band, zm, x, i;
			for (b = 0; b < SHIM.length; b++) {
				band = SHIM[b]; xa = Math.max(R.x0, band[2]); xb = Math.min(R.x1, band[3]);
				if (xb - xa < 3) { continue; }
				for (y = band[0]; y <= band[1]; y++) {
					v = Math.sin(y * 1.7 + t * 5.3) + Math.sin(y * 0.61 - t * 3.1 + b * 1.3) * 0.7;
					sh = v > 1.3 ? 1 : v < -1.3 ? -1 : 0;
					if (!sh || y < top || y >= R.bot) { continue; }
					i0 = (y - top) * 480; zm = band[4];
					if (!zm) { if (sh > 0) { ib.copyWithin(i0 + xa + 1, i0 + xa, i0 + xb - 1); } else { ib.copyWithin(i0 + xa, i0 + xa + 1, i0 + xb); } continue; }
					if (sh > 0) { for (x = xb - 1; x > xa; x--) { i = i0 + x; if (zb[i] <= zm && zb[i - 1] <= zm) { ib[i] = ib[i - 1]; } } }
					else { for (x = xa; x < xb - 1; x++) { i = i0 + x; if (zb[i] <= zm && zb[i + 1] <= zm) { ib[i] = ib[i + 1]; } } }
				}
			}
		}
		function town(dt, t) {
			var j, d, a, x, y, c, u, ph;
			// the traffic light, changing for nobody
			ph = t % 25; j = ph < 12 ? 2 : ph < 15 ? 1 : 0;
			R.disc(S.lamps[j][0], S.lamps[j][1], 3.1, 3.1, cLamp[j]); R.px(S.lamps[j][0] - 1, S.lamps[j][1] - 1, cLampHi);
			// the barber's pole
			ph = (t * 20) | 0;
			for (x = 0; x < 5; x++) { for (y = 0; y < S.pole[3]; y++) { u = (y * 5 + x * 4 + ph) % 30; R.px(S.pole[0] + x, S.pole[1] + y, POLE[((u / 10) | 0) * 3 + POLEC[x]]); } }
			// the dryers going round
			for (j = 0; j < 6; j++) {
				d = S.drums[j];
				if (!DRUMV[j]) { R.rect(d[0] - 3, d[1] + 2, 6, 2, cloth[(j + 2) % 5]); continue; }
				a = (DRUMA[j] + DRUMV[j] * dt) % 6.283185307179586; DRUMA[j] = a;
				for (c = 0; c < 3; c++) { R.rect(d[0] - 1 + Math.round(Math.cos(a + c * 2.1) * 2.6), d[1] - 1 + Math.round(Math.sin(a + c * 2.1) * 2.6 + 0.8), 2, 2, cloth[(j + c) % 5]); }
				R.px(d[0] - 2, d[1] - 3, cLampHi);
			}
			// the box fan upstairs
			fan.a = (fan.a + dt * 11) % 6.283185307179586;
			x = Math.round(Math.cos(fan.a) * 4); y = Math.round(Math.sin(fan.a) * 4); a = 87; c = 35;
			R.line(a - x, c - y, a + x, c + y, cBlade); R.line(a + y, c - x, a - y, c + x, cBlade);
			// the OPEN sign stutters now and then
			if (open.t < 0) { if (openDue(dt)) { open.t = 0; } }
			else { open.t += dt; j = (open.t * 14) | 0; if (j >= FLICK.length) { open.t = -1; } else if (FLICK[j]) { R.map(S.openAt[0], S.openAt[1], S.openAt[2], S.openAt[3], tOff); } }
			// the air conditioners drip
			for (j = 0; j < 2; j++) {
				d = drips[j];
				if (d.wet > 0) { d.wet = Math.max(0, d.wet - dt * 0.012); R.disc(d.x, d.g + 1, 2 + Math.round(d.wet * 5), 1 + Math.round(d.wet * 1.4), tWet, 1, d.z); }
				if (d.s >= 0) {
					d.s += dt;
					if (d.s < 0.08) { R.px(d.x, d.g - 1, cDrop); } else if (d.s < 0.18) { R.px(d.x - 1, d.g - 1, cDrop); R.px(d.x + 1, d.g - 1, cDrop); } else if (d.s < 0.26) { R.px(d.x - 2, d.g, cDrop2); R.px(d.x + 2, d.g, cDrop2); } else { d.s = -1; d.w = 2.5 + r() * 4; }
					continue;
				}
				if (d.w > 0) {
					d.w -= dt;
					if (d.w < 1.4) { R.px(d.x, d.y, cDrop2); } if (d.w < 0.5) { R.px(d.x, d.y + 1, cDrop); }
					if (d.w <= 0) { d.f = 1; d.v = 0; }
					continue;
				}
				d.v += 320 * dt; d.f += d.v * dt;
				if (d.y + d.f >= d.g) { d.s = 0; if (d.wet >= 0) { d.wet = Math.min(1, d.wet + 0.06); } continue; }
				y = Math.round(d.y + d.f); R.px(d.x, y, cDrop, d.z < 0 ? null : d.z); R.px(d.x, y - 1, cDrop2, d.z < 0 ? null : d.z);
			}
		}
		// a cloud's shadow drifting across the street now and then: it takes the edge off everything but the sky
		function cloudShadow(dt) {
			var y, cx, hw, xa, xb, x, i, row, e;
			if (!cloud.on) { if (cloudDue(dt)) { cloud.on = true; cloud.v = 12 + r() * 8; cloud.w = 60 + r() * 40; cloud.x = -cloud.w - 80; cloud.p = r() * 6; } return; }
			cloud.x += cloud.v * dt;
			if (cloud.x - cloud.w - 120 > R.x1) { cloud.on = false; return; }
			for (y = top; y < R.bot; y++) {
				cx = cloud.x + (y - 135) * 0.3 + Math.sin(y * 0.05 + cloud.p) * 5 + Math.sin(y * 0.13 + cloud.p * 3) * 3;
				hw = cloud.w * (0.8 + 0.2 * Math.sin(y * 0.021 + cloud.p * 2)) + 6;
				xa = Math.max(R.x0, Math.ceil(cx - hw)); xb = Math.min(R.x1 - 1, Math.floor(cx + hw));
				if (xa > xb) { continue; }
				row = (y - top) * 480;
				for (x = xa; x <= xb; x++) {
					i = row + x;
					if (zb[i] <= Z_FAR) { continue; }
					e = Math.min(x - cx + hw, cx + hw - x);
					if (e < 8 && BAYER4[(x & 3) | (y & 3) << 2] >= e * 2) { continue; }
					ib[i] = tCloud[ib[i]];
				}
			}
		}
		// the warden on his round: walks up, reads the meter, looks at the chair, finds nothing to write, walks on
		function stroll(dt) {
			var s, o;
			if (!ward.on) {
				if (R.life > 0 && !wantWard && wardDue(dt)) { wantWard = true; ward.dir = r() < 0.5 ? 1 : -1; }
				// he only comes when the meter will still be in order when he has read it and gone
				if (wantWard && beat.t < 0 && meter.left * meter.dur > (ward.dir > 0 ? 170 : 350) / 26 + 9) { wantWard = false; ward.on = true; ward.x = ward.dir > 0 ? -20 : 500; ward.st = 0; ward.t = 0; ward.ph = 0; }
				return;
			}
			ward.t += dt;
			if (ward.st === 0 || ward.st === 3) {
				ward.x += ward.dir * 26 * dt; ward.ph += dt * 26 / 6;
				if (ward.st === 0 && (ward.dir > 0 ? ward.x >= 150 : ward.x <= 150)) { ward.x = 150; ward.st = 1; ward.t = 0; }
				if (ward.st === 3 && (ward.dir > 0 ? ward.x > 520 : ward.x < -40)) { ward.on = false; return; }
				s = S.warden[Math.floor(ward.ph) & 3]; o = (ward.st === 3 ? ward.dir : ward.dir) > 0 ? oWard : oWardL;
			} else if (ward.st === 1) {
				s = S.warden[4]; o = oWard;
				if (ward.t > 2.6) { ward.st = 2; ward.t = 0; }
			} else {
				s = S.warden[ward.t < 2.4 ? 5 : 4]; o = oWard;
				if (ward.t > 3) { ward.st = 3; ward.t = 0; }
			}
			if (ward.x + 22 < R.x0 || ward.x - 22 > R.x1) { return; }
			R.spr(s, ward.x - 22, 172 - 70, o);
		}
		// the pigeon: drops in, walks about in front of the chair, pecks, looks up at it, pecks, goes
		function pigeon(dt) {
			var t, f, s, o, x, y;
			// it comes in from past the right edge of the picture, gliding down
			if (!pig.on) { if (R.life > 0 && pigDue(dt) && beat.t < 0) { pig.on = true; pig.t = 0; pig.x0 = R.x1 + 14; pig.y0 = 70 + r() * 40; pig.x = 268; pig.y = 222; } return; }
			pig.t += dt; t = pig.t;
			if (t < 2.4) {
				f = PX.ease.out(t / 2.4); x = pig.x0 + (268 - pig.x0) * f; y = pig.y0 + (222 - pig.y0) * f - Math.sin(f * Math.PI) * 18;
				R.spr(S.pig[4 + (Math.floor(t * 9) & 1)], Math.round(x) - 9, Math.round(y) - 12, oFlyL); return;
			}
			// walking bobs the head; pecking dips it
			if (t < 2.8) { s = 0; pig.dir = -1; }
			else if (t < 5.8) { s = 1 + (Math.floor(t * 5) & 1); pig.x = 268 - (t - 2.8) * 6; }
			else if (t < 7.6) { s = Math.floor(t * 3.4) & 1 ? 3 : 0; }
			else if (t < 9.6) { s = 0; pig.dir = 1; }
			else if (t < 11.6) { s = 1 + (Math.floor(t * 5) & 1); pig.x = 250 + (t - 9.6) * 6; }
			else if (t < 12.8) { s = Math.floor(t * 3.4) & 1 ? 3 : 0; }
			else if (t < 15) {
				f = PX.ease.in((t - 12.8) / 2.2); x = pig.x + (-40 - pig.x) * f; y = pig.y - f * 170 - Math.sin(f * Math.PI) * 10;
				R.spr(S.pig[4 + (Math.floor(t * 10) & 1)], Math.round(x) - 9, Math.round(y) - 12, oFlyL); return;
			} else { pig.on = false; return; }
			R.disc(Math.round(pig.x), pig.y + 1, 6, 1.2, tTurf, 1, Z_TURF);
			o = pig.dir > 0 ? oPig : oPigL;
			R.spr(S.pig[s], Math.round(pig.x) - 9, pig.y - 12, o);
		}
		// a second pigeon about our own pavement in a tall picture, walking up and down, pecking at crumbs
		function pigeon2(dt) {
			var f, y = NK + 22, m = S.shMask, sh;
			if (R.bot < NK + 32 || R.life <= 0) { return; }
			if (!pig2.on) { pig2.on = true; pig2.c = Math.round((R.x0 + R.x1) / 2) + 30; pig2.x = pig2.c; }
			pig2.t += dt;
			if (pig2.st === 0) { f = 0; if (pig2.t > 1.2) { pig2.st = 1; pig2.t = 0; } }
			else if (pig2.st === 1) {
				f = 1 + (Math.floor(pig2.t * 5) & 1); pig2.x += pig2.d * 6 * dt;
				if (pig2.t > 2.4) { pig2.st = 2; pig2.t = 0; }
			} else {
				f = Math.floor(pig2.t * 3.4) & 1 ? 3 : 0;
				if (pig2.t > 1.8) { pig2.st = 0; pig2.t = 0; pig2.d = pig2.x > pig2.c + 24 ? -1 : pig2.x < pig2.c - 24 ? 1 : r() < 0.3 ? -pig2.d : pig2.d; }
			}
			f = S.pig[f]; sh = m[(y - LN1) * 480 + clamp(Math.round(pig2.x), 0, 479)];
			R.disc(Math.round(pig2.x), y + 1, 6, 1.2, tShadow, 1, Z_FRONT - 4);
			R.spr(f, Math.round(pig2.x) - 9, y - 12, oPv[(pig2.d < 0 ? 1 : 0) + (sh ? 2 : 0)]);
		}
		// the paper cup in the gutter, rolling a little with the gusts
		function paperCup() {
			var x = Math.round(326 + wind.at(326) * 9), k = Math.floor((x - 326) / 2) % 3;
			R.spr(S.cup[k < 0 ? k + 3 : k], x - 4, KB + 4, oCup);
		}
		// a car going by in the near lane, in and out of the tree's shade
		function passing(dt) {
			var s, x, y, sx, sy, by, dx, i, v, w, h, q, m = S.shMask, tb, sa, sb;
			if (!car.on) { if (R.life > 0 && carDue(dt) && beat.t < 0) { car.on = true; car.k = r() < 0.5 ? 0 : 1; car.v = (r() < 0.5 ? 1 : -1) * (110 + r() * 50); s = S.cars[car.k][0]; car.x = car.v > 0 ? -s.w - 10 : 490; } return; }
			s = S.cars[car.k][car.v < 0 ? 1 : 0]; car.x += car.v * dt;
			if (car.v > 0 ? car.x > 500 : car.x < -s.w - 20) { car.on = false; return; }
			x = Math.round(car.x); y = 300 - 58; w = s.w; h = s.h; q = s.q;
			// only the columns that are in the picture
			sa = Math.max(0, R.x0 - x); sb = Math.min(w, R.x1 - x);
			if (sa >= sb) { return; }
			R.map(Math.max(x + 6, R.x0), y + 52, Math.min(x + w - 6, R.x1) - Math.max(x + 6, R.x0), 9, tShadow, Z_ROAD);
			for (sy = 0; sy < h; sy++) {
				by = y + s.y + sy - top; if (by < 0 || by >= rows) { continue; }
				for (sx = sa; sx < sb; sx++) {
					v = q[sy * w + sx]; if (!v) { continue; }
					dx = x + sx;
					i = by * 480 + dx; if (zb[i] > Z_PASS) { continue; }
					tb = by + top >= LN1 && m[(by + top - LN1) * 480 + dx];
					ib[i] = tb ? tTree[v] : v;
				}
			}
		}
		return function (dt, t) {
			var j, f;
			wind.step(dt);
			shimmer(t);
			for (j = 0; j < S.clouds.length; j++) { f = S.clouds[j]; f.x += f.v * dt; if (f.x > 520) { f.x = -60; } R.spr(f.s, f.x, f.y, oSky); }
			flock.draw(dt);
			town(dt, t);
			for (j = 0; j < S.crown.length; j++) { f = S.crown[j]; R.spr(f, f.x + Math.round(wind.at(f.x) * 1.1), f.y, oPost); }
			stroll(dt);
			paperCup();
			sunbather(dt);
			needle();
			drawSunbather();
			pigeon(dt);
			pigeon2(dt);
			passing(dt);
			cloudShadow(dt);
			for (j = 0; j < S.leaves.length; j++) { f = S.leaves[j]; R.spr(f, f.x + Math.round(wind.at(f.x) * 1.2), f.y); }
		};
	}

	PX.scene({
		id: "parking", name: "Reserved Parking", bg: 0x6c6871, focus: [0.51, 0.62], tall: 0.5,
		palette: { keys: [0xffffff, 0xe0403a, 0xf2782a, 0xf060a0, 0x18161e, 0x42a83a, 0xe02828, 0x1a2028, 0xc67650, 0xeca878, 0x8a4634, 0x2a9aa4, 0xff5a78, 0xe8bc3c, 0xff4630, 0xffc23a, 0x58f08c], size: 72 },
		paint: [sky, hardware, laundry, barber, pavement, furniture, street, wagon, pickup, space, near, shadeRoad, sprites, actors],
		start: start
	});
})();
