/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: Morning at the Swimming Dock. A swimmer sits on the last plank with their feet in the lake at sunrise; the
   rings from their feet reach a moored rowboat a moment later. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, clamp = PX.clamp;
	var HZ = 130, WL = 211, DECK = 190, END = 262, SUNX = 356, SUNY = 112;
	// depths
	var Z_SKY = 1, Z_SUN = 2, Z_FAR = 3, Z_WATER = 10, Z_PAD = 11, Z_DOCK = 20, Z_FRONT = 40;
	var POSTS = [20, 80, 140, 200, 256];

	function sky(P, S) {
		P.z = Z_SKY;
		A.sky(P, [[0, 0x33456f], [0.34, 0x5a6b9a], [0.58, 0x9488b2], [0.78, 0xd99c98], [0.92, 0xf6c999], [1, 0xfde3b0]], HZ, 0x18223f);
		A.strata(P, 30, 230, 74, 0xe9a9a0, 3, 4, 0.75);
		A.strata(P, 250, 470, 88, 0xf4bd9c, 3, 6, 0.8);
		A.strata(P, 120, 330, 99, 0xf8d2a6, 2, 8, 0.8);
		A.strata(P, 300, 480, 58, 0xb79ab8, 3, 11, 0.7);
		A.strata(P, 0, 150, 50, 0x8f8ab4, 2, 13, 0.6);
		P.z = Z_SUN;
		A.orb(P, SUNX, SUNY, 8, 0xfff6d6, 0xffb96e, 0.5);
		// clouds drift, so they are sprites rather than part of the picture
		S.clouds = [
			{ s: P.sprite(A.cloud(null, 0, 0, 58, 14, [0x6d74a3, 0xa497bd, 0xeab7a6], 3, { light: 1 }).trim()), x: 250, y: 30, v: 1.1 },
			{ s: P.sprite(A.cloud(null, 0, 0, 40, 10, [0x6d74a3, 0xa497bd, 0xeab7a6], 5, { light: 1 }).trim()), x: 420, y: 46, v: 0.8 },
			{ s: P.sprite(A.cloud(null, 0, 0, 30, 7, [0x5f6c9c, 0x8d8db6, 0xcfa5ae], 8, { light: 1 }).trim()), x: 140, y: 18, v: 0.6 }
		];
		if (P.top < -30) {
			// a tall frame shows the night still leaving: stars and a thin moon high up
			P.z = Z_SKY;
			S.stars = A.stars(P, 0, P.top, 480, -P.top - 24, 46, [0x9aa6cf, 0xdfe6ff, 0x7482b4], 21);
			P.circle(210, P.top + 46, 7, 0xe9ecf7); P.circle(213, P.top + 44, 6.4, 0x1b2644);
		}
	}
	function far(P, S) {
		P.z = Z_FAR;
		A.ridge(P, { y: HZ - 1, amp: 36, len: 120, seed: 14, lit: 0xb49bb6, shade: 0x8480ae, mid: 0x9a8cb2, haze: [0xf3c9a6, 0.7], bottom: HZ, light: 1 });
		A.ridge(P, { y: HZ, amp: 21, len: 64, seed: 31, lit: 0x8f7fa8, shade: 0x5d6294, mid: 0x746f9d, haze: [0xe9b49e, 0.5], bottom: HZ, light: 1 });
		A.treeline(P, HZ, { h: 11, col: 0x2e3c60, rim: 0x7c6d92, kind: "mixed", seed: 7, fill: 1, light: 1 });

		// morning mist lying on the far shore
		P.wash(0, HZ - 7, 480, 7, 0xf8d5ae, 0, 0.5);
		// a cabin on the far shore, someone already up
		P.rect(96, HZ - 7, 16, 7, 0x4a4468); P.rect(96, HZ - 7, 16, 1, 0x35324f);
		P.poly([94, HZ - 7, 104, HZ - 14, 114, HZ - 7], 0x5e587f); P.line(104, HZ - 14, 113, HZ - 8, 0xc4a3aa); P.line(95, HZ - 7, 104, HZ - 14, 0x403c5e);
		P.rect(108, HZ - 15, 2, 5, 0x35324f); P.px(109, HZ - 15, 0xc4a3aa);
		P.rect(99, HZ - 5, 3, 3, 0xffd27a); P.px(100, HZ - 4, 0xfff3c4); P.rect(106, HZ - 5, 3, 5, 0x2a2944);
		P.rect(88, HZ - 1, 30, 1, 0x403c5e);
		// the lamp in the cabin window, which flickers a little
		S.lamp = P.light({ col: 0xffb85c, k: 0.45, levels: 2 }, function (Q) { Q.glow(100.5, HZ - 3.5, 5, 4, 0xffffff, 1, 1.2); Q.glow(100.5, HZ + 5, 2.5, 7, 0xffffff, 0.8, 1.2); });
	}
	function water(P) {
		var bot = P.bot, g = PX.grad([[0, 0xf6cf9f], [0.045, 0xeaa78c], [0.15, 0xb090ae], [0.34, 0x6079a3], [0.62, 0x37527f], [1, 0x1f3256], [1.9, 0x131f3a]]), r = PX.rng(71), k, y, n, x, len, v, hw, dx;
		P.z = Z_WATER;
		P.dith = PX.SOFT;
		P.rect(0, HZ, 480, bot - HZ, function (px, py) { return g((py - HZ) / (270 - HZ)); });
		P.dith = 0;
		// the far shore and the hills, upside down and faint
		P.mirror(HZ, 34, { a0: 0.8, a1: 0.05, only: Z_WATER, tint: 0x56689a, tintA: 0.25 });
		// long calm streaks: sky-coloured above, trough-coloured below
		for (k = 0; k < bot - HZ; k++) {
			y = HZ + k; v = clamp(k / (270 - HZ), 0, 1); n = 5.5 - v * 3;
			while (n > 0) {
				if (n < 1 && r() > n) { break; }
				n--; x = r() * 480; len = 3 + r() * (4 + v * 26);
				P.rect(x, y, len, 1, r() < 0.55 ? mix(0xfbdcb0, 0x8fa3c9, clamp(v * 1.5, 0, 1)) : mix(0xb48fa8, 0x15233f, clamp(v * 1.4, 0, 1)), 0.55);
			}
		}
		// the sun's path on the water
		for (k = 0; k < 120; k++) {
			y = HZ + k; hw = 3 + k * 0.17;
			for (dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
				x = SUNX + dx;
				if (hash(x >> 1, y, 5) < (0.95 - k / 150) * Math.pow(1 - Math.abs(dx) / (hw + 0.5), 0.8)) { P.px(x, y, mix(0xfff3cc, 0xf3b889, clamp(k / 90, 0, 1))); }
			}
		}
		// mist on the far water
		P.wash(0, HZ, 480, 5, 0xf8d5ae, 0.5, 0);
		for (k = 0; k < 7; k++) { x = r() * 430; P.rect(x, HZ + 3 + ((r() * 8) | 0), 30 + r() * 70, 1, 0xf7d6b4, 0.5); }
		// lily pads
		P.z = Z_PAD;
		var pads = [[318, 240, 7], [334, 246, 6], [352, 239, 5], [300, 251, 6], [372, 250, 7], [344, 256, 5], [392, 243, 4], [283, 243, 4]];
		for (k = 0; k < pads.length; k++) {
			P.ellipse(pads[k][0], pads[k][1], pads[k][2], pads[k][2] * 0.38, 0x2c5650);
			P.ellipse(pads[k][0] + 1, pads[k][1] - 0.6, pads[k][2] * 0.72, pads[k][2] * 0.22, 0x47786a);
			P.px(pads[k][0] + pads[k][2] - 2, pads[k][1] - 1, 0x86ad86);
		}
		P.rect(333, 243, 3, 2, 0xf3a3b7); P.px(334, 242, 0xfde3e6); P.px(332, 244, 0xd7748f); P.px(336, 244, 0xd7748f);
	}
	function dock(P) {
		var k, x, y, D = DECK;
		P.z = Z_DOCK;
		// cross braces and posts under the deck, in its shade
		for (k = 0; k < POSTS.length - 1; k++) {
			P.line(POSTS[k] + 6, D + 9, POSTS[k + 1] - 1, WL - 3, 0x45313a);
			P.line(POSTS[k] + 6, WL - 3, POSTS[k + 1] - 1, D + 9, 0x3a2b37);
		}
		for (k = 0; k < POSTS.length; k++) {
			x = POSTS[k];
			P.rect(x, D + 8, 6, WL - D - 7, 0x5b3d3f); P.rect(x + 4, D + 8, 2, WL - D - 7, 0x93624d); P.rect(x, D + 8, 1, WL - D - 7, 0x41303a);
			P.rect(x + 5, D + 8, 1, WL - D - 7, 0xc08a5f);
			// wet and green at the waterline
			P.rect(x, WL - 4, 6, 5, 0x3a3941); P.rect(x + 4, WL - 4, 2, 4, 0x5b6a58); P.px(x + 2, WL - 5, 0x4b5548); P.px(x + 4, WL - 5, 0x6f8068);
		}
		// deck: boards seen end on, a lit top, a shaded edge board
		P.rect(-6, D, END + 6, 1, 0xf6cd94);
		P.rect(-6, D + 1, END + 6, 2, 0xcf9665);
		for (x = -3; x < END; x += 8) { P.rect(x, D, 1, 3, 0x9c6b50); P.px(x + 1, D, 0xffe0aa); P.px(x + 4, D + 2, 0xb98258); }
		P.rect(-6, D + 3, END + 6, 4, 0x8a5a4a);
		P.rect(-6, D + 3, END + 6, 1, 0xa87355);
		P.rect(-6, D + 7, END + 6, 1, 0x553a3c);
		for (x = 5; x < END; x += 24) { P.rect(x, D + 3, 1, 4, 0x6c4742); P.px(x + 9, D + 5, 0x6c4742); P.px(x + 15, D + 4, 0xb98258); }
		P.rect(END - 1, D, 1, 8, 0xe9b27c);
		// posts standing above the deck, with lit caps
		for (k = 0; k < POSTS.length - 1; k++) {
			x = POSTS[k];
			P.rect(x, D - 9, 6, 9, 0x7f5343); P.rect(x + 4, D - 9, 2, 9, 0xd39a68); P.rect(x, D - 9, 1, 9, 0x4d3438); P.rect(x + 5, D - 9, 1, 9, 0xf0bd84);
			P.rect(x - 1, D - 10, 8, 1, 0xf8d39b); P.rect(x - 1, D - 9, 8, 1, 0xa87355);
		}
		// life ring on a post
		A.solid(P, [0xb9aeb0, 0xeee6d8, 0xffffff], function (L) { L.circle(143, D + 13, 6.5, 1); L.eraser = true; L.circle(143, D + 13, 3, 1); L.eraser = false; }, { light: 1 });
		P.rect(137, D + 12, 3, 3, 0xd3493f); P.rect(147, D + 12, 3, 3, 0xe4634f); P.rect(142, D + 7, 3, 3, 0xe4634f); P.rect(142, D + 17, 3, 3, 0xa93548);
		// a folded towel, a flask and sandals
		P.rect(206, D - 4, 15, 4, 0xf1e3c2); P.rect(206, D - 3, 15, 1, 0xe2685a); P.rect(206, D - 1, 15, 1, 0xd8c4a4); P.rect(220, D - 4, 1, 4, 0xfff6dd); P.rect(206, D - 4, 15, 1, 0xfff4d8);
		P.rect(224, D - 8, 4, 8, 0x4f7396); P.rect(226, D - 8, 2, 8, 0x9cc3da); P.rect(224, D - 9, 4, 1, 0xdfe4ee); P.rect(224, D - 5, 4, 1, 0x35526f);
		P.rect(190, D - 1, 5, 1, 0x3f8f96); P.rect(196, D - 1, 5, 1, 0x3f8f96); P.px(194, D - 2, 0x2b6d78); P.px(200, D - 2, 0x2b6d78);
		// ladder on the near side
		for (y = D + 6; y < WL; y += 4) { P.rect(165, y, 8, 1, 0xa9b2ca); }
		P.line(164, D - 8, 164, WL + 1, 0x7f89a6); P.line(173, D - 8, 173, WL + 1, 0xd7ddea);
		P.line(164, D - 8, 167, D - 11, 0x7f89a6); P.line(173, D - 8, 176, D - 11, 0xd7ddea); P.rect(168, D - 11, 2, 1, 0x7f89a6); P.rect(177, D - 11, 2, 1, 0xd7ddea);
	}
	var LEAF = [0x101827, 0x18263a, 0x24394a, 0x3d5458];
	function bank(x2) { return 203 + Math.pow(Math.max(0, x2) / 128, 2.2) * 74 + (PX.fbm(x2 / 14, 1.5, 2, 3) - 0.5) * 5; }
	// the bank on the left
	function shore(P, S) {
		var bot = P.bot, k;
		S.bank = bank;
		P.z = Z_FRONT;
		P.rect(0, 196, 150, bot - 196, function (px, py) {
			var d = py - Math.round(bank(px));
			if (d < 0) { return -1; }
			if (d === 0) { return 0xc98862; }
			if (d === 1) { return hash(px, py, 2) < 0.5 ? 0x6b5a58 : 0x2d3d45; }
			return mix(0x223540, 0x121c2b, clamp(d / 40, 0, 1));
		});
		P.speckle(0, 200, 150, bot - 200, function (px, py) { return py > bank(px) + 2 ? 0x30474c : -1; }, 0.07, 9);
		A.tufts(P, { x0: 0, x1: 118, y: bank, n: 46, h: [4, 11], cols: [0x16222f, 0x1f3038, 0x2c4444], seed: 4, lean: 0.25 });
		// a few flowers
		for (k = 0; k < 9; k++) { P.px(14 + k * 11 + (k % 3) * 2, bank(14 + k * 11) - 2 - (k % 2), k % 3 ? 0xf6e7c8 : 0xf3a3b7); }
	}
	// the old tree leaning in from the left edge
	function tree(P) {
		var bot = P.bot, top = P.top, L = P.layer(0, top, 160, bot - top);
		P.z = Z_FRONT;
		L.poly([-4, bot + 2, -4, top - 2, 13, top - 2, 15, 60, 19, 120, 22, 170, 30, bot + 2], 0x141b2b);
		L.curve([10, 78, 44, 52, 92, 40, 150, 46], 0x141b2b, function (t) { return 7 - t * 5; });
		L.curve([12, 34, 50, 18, 96, 8], 0x141b2b, function (t) { return 5 - t * 3; });
		L.curve([70, 45, 96, 60, 118, 70], 0x141b2b, 2);
		L.lock = true;
		L.rect(0, top, 40, bot - top, function (px, py) { var hh = hash(px, (py + px * 3) / 11 | 0, 4); return hh < 0.16 ? 0x1d2739 : hh > 0.9 ? 0x0e1422 : -1; });
		L.lock = false;
		L.edge(1, 0, 0xb0745c, 0.85); L.edge(1, 1, 0x6a4b4f, 0.5);
		P.put(L);
	}
	// leaves hanging along the branches
	function leaves(P, S) {
		var top = P.top, k, L, leaf = LEAF;
		S.leaves = [];
		P.z = Z_FRONT;
		var clumps = [[18, top + 8, 70, 40], [70, 14, 76, 34], [128, 38, 60, 30], [150, 54, 40, 22], [96, 60, 44, 22], [36, 60, 40, 26], [118, 76, 30, 16], [0, 100, 26, 30]];
		for (k = 0; k < clumps.length; k++) {
			L = A.bush(null, clumps[k][0], clumps[k][1] + clumps[k][3] / 2, clumps[k][2], clumps[k][3], leaf, 40 + k, { light: 1 });
			L.edge(1, 0, 0xd48e63, 0.5); L.edge(0, 1, 0x0c111d, 0.6);
			// the clumps nearest the trunk stay put; the ones out on the branches ride the wind
			if (clumps[k][0] > 60) { S.leaves.push(P.sprite(L.trim())); } else { P.put(L); }
		}
		if (top < 0) { P.rect(0, top, 120, -top + 4, function (px, py) { return px < 96 + (noise(py / 9, 1.5, 3) - 0.5) * 40 ? leaf[(hash(px >> 2, py >> 2, 5) * 2.4) | 0] : -1; }); }
	}
	// reeds in the near corner
	function rushes(P, S) {
		var bot = P.bot, k, L;
		S.reeds = [];
		P.z = Z_FRONT;
		for (k = 0; k < 4; k++) {
			// The tips stay at lake level as the stems extend to the bottom of a tall view.
			L = P.layer(398 + k * 24 - 44, 174, 92, bot + 6 - 174);
			A.reeds(L, 398 + k * 24, bot + 4, { n: k ? 8 : 5, h: [(k ? 46 : 28) + (bot - 270), (k ? 84 : 46) + (bot - 270)], stem: k % 2 ? 0x16212f : 0x1b2a38, head: 0x2b2330, spread: 30, seed: 12 + k });
			L.edge(1, 0, 0xcf8c60, 0.6);
			S.reeds.push(P.sprite(L.trim()));
		}
	}
	var SKIN = [0xa5625f, 0xdc9274, 0xf6bf95], FARSKIN = [0x86505a, 0xb5746a, 0xcc8a72];
	// The swimmer, seated on the last plank and facing the sun: drawn by hand, a pixel at a time. The sun is low on the
	// right, so every edge that faces it is warm and her back is in shade. The boards are under row 33 of the body.
	var FIG = { S: 0x86505a, s: 0xa5625f, m: 0xdc9274, l: 0xf6bf95, L: 0xffdcb0, d: 0x8a2c44, r: 0xcf4a48, o: 0xf07c5e, c: 0xa8a5c4, w: 0xe6e3ea, W: 0xffffff, g: 0x2b3550, G: 0x7fd0d6, k: 0x2e2230, p: 0xb5525a };
	var BODY = [
		"............................",
		"............................",
		"............................",
		"............................",
		"............................",
		"............................",
		"............................",
		"............................",
		".............Ssmm...........",
		".............Ssmml..........",
		"............Sssmml..........",
		"...........Ssmmmrml.........",
		"..........smmllmrrml........",
		".........smmlllmrroml.......",
		".........smmmlmddrroll......",
		".........smmmlmddrrroo......",
		"..........smmlsddrrrro......",
		"..........smmlsddrrrro......",
		"..........ssmlsddrrro.......",
		"...........smmsddrrro.......",
		"...........smmlsdrrro.......",
		"..........smmmlsdrrro.......",
		"..........smmlsddrrrro......",
		".........smmlsddrrrroo......",
		".........smmlsddrrrroo......",
		"........smml.dddrrrrooll....",
		"........sml..ddrrrromlllll..",
		".......smml.ddrrrrommllllll.",
		".......sml..ddrrrommmmllllll",
		"......smml.Sdddrrsmmmmmmmmml",
		"......sml..Sdddssmmmmmmmmssl",
		"....ssmml..Sddsssssmmmmss...",
		"...smmlll..SSsssssssss......"
	];
	// the head is its own sprite so it can rise and fall with her breathing: swim cap, goggles pushed up
	var HEAD = [
		"............wWWW............",
		"..........cwWWWWW...........",
		".........cwwWWWWWW..........",
		".........cgggggggGG.........",
		".........cwwcsmmmml.........",
		".........ccmslmmkml.........",
		"..........ccssmmmmmL........",
		"...........cssmmmlp.........",
		"............Sssmmml.........",
		".............Ssmmm.........."
	];
	// a lower leg hanging from the knee at (6, 2), swung by the angle a; it is cut off where it meets the water
	function shin(Q, a, cols) {
		var ex = 6 + Math.sin(a) * 26, ey = 2 + Math.cos(a) * 26;
		A.solid(Q, cols, function (L) {
			L.circle(6.5, 2.5, 2.6, 1);
			L.curve([6, 2, ex, ey], 1, function (t) { return 4.6 + (2.8 - 4.6) * t + 0.7 * Math.sin(Math.min(1, t * 2.6) * Math.PI); });
		}, { light: 1, hi: 1, lo: 1, ly: 0.2 });
	}
	function sprites(P, S) {
		var k, ang = [-0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4];
		S.body = P.sprite(BODY, FIG);
		S.head = P.sprite(HEAD, FIG);
		S.near = []; S.farLeg = [];
		for (k = 0; k < ang.length; k++) {
			(function (a) {
				S.near.push(P.sprite(20, WL - DECK + 2, function (Q) { shin(Q, a, SKIN); }));
				S.farLeg.push(P.sprite(20, WL - DECK + 2, function (Q) { shin(Q, a, FARSKIN); }));
			})(ang[k]);
		}
		// the rowboat, bow to the right
		S.boat = P.sprite(74, 20, function (Q) {
			A.solid(Q, [0x8d8497, 0xdccdbb, 0xf9eed8], function (L) { L.poly([2, 6, 60, 5, 73, 2, 68, 10, 59, 17, 10, 17, 4, 13], 1); }, { light: 1, hi: 1, lo: 3, ly: 1.2 });
			Q.lock = true;
			Q.rect(0, 8, 74, 2, function (x, y) { return x > 62 ? 0x58b1b3 : 0x3f8f96; });
			Q.rect(0, 14, 60, 3, 0x7d7690);
			Q.lock = false;
			// inside, seen over the near gunwale
			Q.poly([4, 5, 60, 4, 70, 2, 60, 3, 5, 4], 0x4a3540);
			Q.rect(20, 3, 5, 2, 0xb98d63); Q.rect(40, 3, 5, 2, 0xb98d63); Q.rect(20, 3, 5, 1, 0xe2b98a); Q.rect(40, 3, 5, 1, 0xe2b98a);
			Q.line(2, 6, 60, 5, 0xe9c08a); Q.line(60, 5, 73, 2, 0xffe2b0); Q.line(3, 5, 3, 13, 0xb98d63);
			// an oar shipped across the seats
			Q.line(14, 2, 52, 0, 0xc59a6b); Q.rect(8, 1, 7, 2, 0xe9c896); Q.px(30, 4, 0x2b3550); Q.px(31, 3, 0x8e98b3);
		});
		// a loon, low in the water: dagger bill, white collar, checkered back
		S.loon = P.sprite(["........kk..", ".......kkkkb", ".......kwk..", "..kkkkkkkk..", "kkwkwkwkww..", ".kkkkkkkk..."], { k: 0x232a45, w: 0xd9dcec, b: 0x8e98b3 });
		S.dragon = P.sprite(["wbw", ".b."], { w: 0xdfe9f2, b: 0x4fc3c8 });
		S.dragon2 = P.sprite([".b.", "wbw"], { w: 0xdfe9f2, b: 0x4fc3c8 });
	}

	function start(R, S) {
		var wind = FX.wind(R, { base: 0.15 }), birds = FX.flock(R, { col: 0x3b4468, y0: 30, y1: 86, z: Z_SUN, every: [14, 30] });
		var rip = FX.ripples(R, { x0: -10, x1: 490, y0: HZ + 8, y1: R.bot - 1, z: Z_WATER, n: 110, cols: [0xfbe0b6, 0x9fb0d0, 0x7c93bd, 0x17253f], near: 18, speed: 0.8 });
		var rings = FX.rings(R, { col: 0xb9c6e0, z: Z_WATER });
		var glints = [], i, k, hw, wet = R.tint(0x243a60, 0.42), fish = R.every(9, 20), rope = R.col(0xd8c39a), ropeD = R.col(0x8a745f);
		for (i = 0; i < 70; i++) { k = 4 + R.rnd() * 110; hw = 3 + k * 0.17; glints.push([Math.round(SUNX + (R.rnd() - 0.5) * 2 * hw), HZ + Math.round(k)]); }
		var tw = FX.twinkle(R, glints, { cols: [0xf6c796, 0xfff3cc, 0xffffff], speed: 2.2, rest: 0.45, z: Z_WATER });
		var flies = [{ x: 430, y: 214, p: 0 }, { x: 384, y: 226, p: 2 }], boatX = 300, SX = END - 24, SY = DECK - 33, last = [0, 0], push = 0;
		var smoke = FX.puffs(R, { x: 109, y: HZ - 16, rate: 1.4, rise: 5, drift: 2.5, spread: 1, life: 4.5, r0: 0.8, r1: 3.2, table: R.tint(0xf1d3c0, 0.45), z: Z_SUN, wind: wind });
		var grass = FX.grass(R, { x0: 2, x1: 116, y: S.bank, n: 70, h: [4, 11], cols: [0x16222f, 0x1f3038, 0x2c4444, 0xc98862], wind: wind, seed: 4 });
		var reeds = S.reeds.map(function (s) { return R.lean(s, [-3, -2, -1, 0, 1, 2, 3], 1.8); });
		var stars = S.stars ? FX.twinkle(R, S.stars, { cols: [0x9aa6cf, 0xdfe6ff, 0xffffff], speed: 1.3, rest: 0.5, z: Z_SKY }) : null;
		var loon = { x: -40, v: 5, wait: 6 }, wake = R.col(0xc9b6c4), pushAt = -1;
		var oSun = { z: Z_SUN }, oDock = { z: Z_DOCK }, oLoon = { z: Z_WATER, flip: false }, oLoonBack = { z: Z_WATER, flip: true };
		var mirror = { y: WL + 1, h: 58, z: Z_WATER, table: wet, amp: 1.6, freq: 0.5, speed: 1.5, gap: 4, solid: true, zmax: Z_DOCK };
		function leg(v) { return clamp(Math.round((v + 0.2) / 0.1), 0, 6); }
		return function (dt, t) {
			var bob = Math.sin(t * 1.1) * 0.8 + Math.sin(t * 0.47 + 1) * 0.6 + push * Math.sin(t * 3), by = WL - 16 + Math.round(bob), bx = boatX + Math.round(Math.sin(t * 0.23) * 2), f, j, k, sag;
			// kicking comes and goes
			var env = clamp(Math.sin(t * 0.21) * 1.6 + 0.5, 0, 1), a = 0.08 + env * 0.22 * Math.sin(t * 1.5), b = 0.08 + env * 0.22 * Math.sin(t * 1.5 + 2.6), breath = Math.sin(t * 0.9) > 0.55 ? 1 : 0;
			push = Math.max(0, push - dt * 0.4);
			wind.step(dt);
			if (stars) { stars.draw(dt); }
			for (j = 0; j < S.clouds.length; j++) {
				f = S.clouds[j]; f.x += f.v * dt; if (f.x > 520) { f.x = -80; }
				R.spr(f.s, f.x, f.y, oSun);
			}
			smoke.draw(dt);
			R.lit(S.lamp, 0.8 + 0.2 * Math.sin(t * 7) * Math.sin(t * 2.3));
			birds.draw(dt);
			// a loon working along the far shore
			loon.wait -= dt;
			if (loon.wait < 0) {
				loon.x += loon.v * dt;
				if (loon.v > 0 ? loon.x > 500 : loon.x < -30) { loon.v = -loon.v; loon.wait = 12 + R.rnd() * 25; }
				R.spr(S.loon, loon.x, HZ + 18, loon.v < 0 ? oLoonBack : oLoon);
				for (j = 2; j < 16; j += 2) { R.px(loon.x + (loon.v > 0 ? -j : 12 + j), HZ + 23 + ((j / 5) | 0), wake, Z_WATER); R.px(loon.x + (loon.v > 0 ? -j - 1 : 13 + j), HZ + 24 - ((j / 9) | 0), wake, Z_WATER); }
			}
			// the rope from the last post to the bow, and the boat riding on it
			sag = 4 + Math.round(bob);
			for (j = 0; j < 8; j++) {
				f = j / 8;
				R.line(END - 2 + (bx + 4 - END + 2) * f, DECK + 5 + (by + 5 - DECK - 5) * f + Math.sin(f * Math.PI) * sag, END - 2 + (bx + 4 - END + 2) * (f + 0.125), DECK + 5 + (by + 5 - DECK - 5) * (f + 0.125) + Math.sin((f + 0.125) * Math.PI) * sag, j % 2 ? rope : ropeD, Z_DOCK);
			}
			R.spr(S.boat, bx, by, oDock);
			// the swimmer: far leg, body, head, near leg
			R.spr(S.farLeg[leg(b)], SX + 19, DECK - 2, oDock);
			R.spr(S.body, SX, SY, oDock);
			R.spr(S.head, SX, SY - breath, oDock);
			R.spr(S.near[leg(a)], SX + 20, DECK - 1, oDock);
			// a kick sends a ring out; the boat rocks when it gets there
			if (a > 0.25 && last[0] <= 0.25) { rings.add(END + 8, WL + 2, 26 + R.rnd() * 6, 3.2); if (pushAt < 0) { pushAt = t + 1.5; } }
			if (pushAt >= 0 && t >= pushAt) { push = 0.5; pushAt = -1; }
			if (b > 0.25 && last[1] <= 0.25) { rings.add(END + 5, WL + 1, 10 + R.rnd() * 5, 2.4); }
			last[0] = a; last[1] = b;
			if (fish(dt)) { rings.add(60 + R.rnd() * 330, HZ + 18 + R.rnd() * 30, 6, 2); }
			R.reflect(mirror);
			rip.draw(dt);
			tw.draw(dt);
			rings.draw(dt);
			// glints and rings belong to the water: the hull and the legs go back on top of them
			R.spr(S.boat, bx, by, oDock);
			R.spr(S.farLeg[leg(b)], SX + 19, DECK - 2, oDock);
			R.spr(S.near[leg(a)], SX + 20, DECK - 1, oDock);
			grass.draw(dt);
			for (j = 0; j < S.leaves.length; j++) { f = S.leaves[j]; R.spr(f, f.x + Math.round(wind.at(f.x) * 1.4), f.y + Math.round(Math.sin(t * 0.8 + j * 1.7) * 0.6)); }
			for (j = 0; j < reeds.length; j++) { f = reeds[j]; k = f[clamp(3 + Math.round(wind.at(400 + j * 24) * 3), 0, 6)]; R.spr(k, k.x, k.y); }
			for (j = 0; j < flies.length; j++) {
				f = flies[j]; f.p += dt;
				R.spr((t * 14 | 0) % 2 ? S.dragon : S.dragon2, f.x + Math.sin(f.p * 0.9 + j) * 16 + Math.sin(f.p * 2.3) * 4, f.y + Math.sin(f.p * 1.4 + j * 2) * 7);
			}
		};
	}

	PX.scene({
		id: "dock", name: "Morning at the Swimming Dock", bg: 0x1f3256, focus: [0.645, 0.66], tall: 0.5,
		palette: { keys: [0xfff6d6, 0xd3493f, 0xe6d8c2, 0x141b2b, 0x4fc3c8, 0xf3a3b7], size: 60 },
		paint: [sky, far, water, dock, shore, tree, leaves, rushes, sprites],
		start: start
	});
})();
