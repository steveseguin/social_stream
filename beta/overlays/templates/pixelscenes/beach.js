/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: Five More Minutes. Lying on a striped towel at the top of the beach on a bright late morning, looking past
   your own feet at the sea. Sheets of water wash up the sand, each a different reach, and slide back; a sandpiper runs
   down after them and back up ahead of the next one, and now and then one reaches your toes. Keep this Chrome 80
   friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp;
	// the horizon, the sun (above the frame, upper left), the towel's far end and the line it converges on
	var HZ = 86, SUNX = 170, SUNY = -86, TEND = 252, TCX = 314, TK = 0.52;
	// depths
	var Z_SKY = 1, Z_CLOUD = 2, Z_FAR = 4, Z_SEA = 10, Z_SAND = 12, Z_DUNE = 14, Z_PROP = 20, Z_TOWEL = 30, Z_LEG = 34, Z_FOOT = 40;
	// the ankles: where each foot stands on the end of the towel
	var ANK = [[284, 253], [346, 253]];

	// The water's edge: the row where the still sea meets the sand in each column. The beach curves away to the right.
	function shoreAt(x) { return 160 - 0.075 * x - Math.pow(Math.max(0, x - 280), 2) * 0.0007 + (noise(x / 31, 2.5, 7) - 0.5) * 2.4; }
	var SH = (function () { var a = new Float32Array(480), x; for (x = 0; x < 480; x++) { a[x] = shoreAt(x + 0.5); } return a; })();
	function shore() { return SH; }
	// a row on the beach by its distance as a share of the distance to the water's edge (1 = the edge, smaller = nearer us)
	function rowAt(x, d) { return HZ + (shore()[x] - HZ) / d; }
	function towelL(y) { return TCX - TK * (y - HZ); }
	function towelR(y) { return TCX + TK * (y - HZ); }

	// ---------------------------------------------------------------- sky
	var SKY = [[0, 0x3b97d6], [0.45, 0x63b8e6], [0.8, 0xa4daf0], [0.94, 0xcdeef6], [1, 0xe2f6f8]];
	function sky(P, S) {
		P.z = Z_SKY;
		A.sky(P, SKY, HZ, 0x2a78c0);
		// the sun is high to the upper left: the sky pales toward it
		P.wash(0, P.top, 480, HZ - P.top, 0xd8f0fa, 0.3, 0, true);
		if (P.top < -40) {
			// the tall frame shows the sun itself: a white disc with a tight glare round it
			P.glow(SUNX, SUNY, 26, 26, 0xf4fcff, 0.7, 3, true);
			P.circle(SUNX, SUNY, 6.5, 0xffffff);

		}
		// a haze along the horizon
		P.wash(0, HZ - 14, 480, 14, 0xeaf8fa, 0, 0.55);
		P.z = Z_CLOUD;
		S.clouds = [
			{ s: P.sprite(A.cloud(null, 0, 0, 44, 11, [0xa9c8de, 0xe4f1f8, 0xffffff], 3).trim()), x: 60, y: 34, v: 1.2 },
			{ s: P.sprite(A.cloud(null, 0, 0, 30, 8, [0xa9c8de, 0xe4f1f8, 0xffffff], 7).trim()), x: 250, y: 52, v: 0.9 },
			{ s: P.sprite(A.cloud(null, 0, 0, 22, 6, [0xb4d0e2, 0xe4f1f8, 0xffffff], 11).trim()), x: 400, y: 26, v: 1.5 },
			{ s: P.sprite(A.cloud(null, 0, 0, 52, 12, [0xa9c8de, 0xe4f1f8, 0xffffff], 15).trim()), x: 330, y: -40, v: 0.7 },
			{ s: P.sprite(A.cloud(null, 0, 0, 26, 7, [0xb4d0e2, 0xe4f1f8, 0xffffff], 19).trim()), x: 200, y: -100, v: 1.1 }
		];
	}

	// ---------------------------------------------------------------- the headland across the bay, and its lighthouse
	function headTop(x) {
		var u = x - 360, h;
		if (u < 0) { return 999; }
		h = u < 8 ? u * 2.2 : 17.6 + Math.min(1, (u - 8) / 60) * 9 + Math.sin((u - 8) / 22) * 2 - Math.max(0, u - 90) * 0.08;
		return HZ - h - (noise(x / 7, 1.5, 9) - 0.5) * 2.2;
	}
	function farTop(x) { return HZ - Math.min(1, Math.max(0, x - 312) / 34) * 7 - Math.max(0, x - 346) * 0.03 - (noise(x / 16, 3.5, 13) - 0.5) * 2.4 + 0.5; }
	function far(P, S) {
		var x, t, c, L = P.layer(280, 40, 200, HZ - 40);
		P.z = Z_FAR;
		// a lower, paler ridge further round the coast
		L.rect(306, 60, 174, HZ - 60, function (px, py) { return py < farTop(px) ? -1 : mix(0xa8c8d2, 0x92b6c8, clamp((py - farTop(px)) / 6, 0, 1)); });
		L.wash(306, 60, 174, HZ - 60, 0xdcf0f6, 0.4, 0.55);
		L.rect(356, 40, 124, HZ - 40, function (px, py) {
			var t2 = Math.round(headTop(px)), d = py - t2, u = px - 360, cliff = 17 - d * 0.25 + (noise(py / 3, 1.5, 15) - 0.5) * 4;
			if (d < 0) { return -1; }
			// turf on top, a pale cliff face toward the light with ledges, the shaded flank toward us
			if (d < 2 + (hash(px, 1, 4) < 0.4 ? 1 : 0)) { return d === 0 ? 0xa6cba8 : 0x86b092; }
			if (u < cliff) { return (py % 5 === 0 && hash(px >> 1, py, 5) < 0.7) ? 0xa9b8b6 : u > cliff - 2 ? 0xb8c4c0 : 0xdde2d8; }
			if (u < cliff + 3) { return 0x7c9c98; }
			// fields and hedges on the flank, darker scrub along the cliff top
			if (u < cliff + 9 && d < 6) { return hash(px >> 1, py, 19) < 0.5 ? 0x5e8878 : 0x6c9482; }
			c = noise(px / 11, py / 4, 21);
			c = c > 0.62 ? 0x9cbe92 : c > 0.42 ? 0x86ac8a : 0x76a084;
			if ((py + Math.round(px * 0.2)) % 7 === 0 && hash(px >> 2, py, 22) < 0.7) { c = 0x5e8676; }
			return mix(c, 0x6a8ea0, clamp(d / 26, 0, 0.7));
		});
		// white water at the foot of the cliff
		L.rect(356, HZ - 2, 20, 2, function (px, py) { return hash(px, py, 17) < 0.5 ? 0xf2fafa : -1; });
		// the lighthouse on the cliff top, and the keeper's cottage
		x = 371; t = Math.round(headTop(x)) + 1;
		L.rect(x, t - 12, 3, 12, 0xf8f8f4); L.rect(x + 2, t - 12, 1, 12, 0xc6d0d6);
		L.rect(x, t - 8, 3, 2, 0xd8574e); L.px(x + 2, t - 8, 0xa94448); L.px(x + 2, t - 7, 0xa94448);
		L.rect(x - 1, t - 13, 5, 1, 0x40505e); L.rect(x, t - 15, 3, 2, 0x5a6a76); L.px(x + 1, t - 15, 0xfff2b0); L.px(x + 1, t - 16, 0x40505e);
		L.rect(x + 5, t - 3, 7, 3, 0xeef0ea); L.rect(x + 10, t - 3, 2, 3, 0xc4ccd0); L.rect(x + 4, t - 4, 9, 1, 0xc0645a); L.px(x + 7, t - 2, 0x6a7a86);
		// distance: the whole headland takes the colour of the haze
		L.wash(356, 40, 124, HZ - 40, 0xd8eef4, 0.22, 0.42);
		P.put(L);
	}

	// ---------------------------------------------------------------- the sea
	function sea(P, S) {
		var SHr = shore(), g = PX.grad([[0, 0x1b5594], [0.16, 0x226ca8], [0.42, 0x2a8fbc], [0.7, 0x33adc4], [0.86, 0x4cc6c8], [1, 0x86ddd0]]);
		var r = PX.rng(23), k, y, x, n, len, v, s;
		P.z = Z_SEA;
		P.dith = PX.SOFT;
		P.rect(0, HZ, 480, 172 - HZ, function (px, py) { var sh = SHr[px]; if (py + 0.5 >= sh) { return -1; } return g((py + 0.5 - HZ) / (sh - HZ)); });
		P.dith = 0;

		// streaks: sky-coloured on the far water, troughs nearer in
		for (y = HZ + 1; y < 166; y++) {
			n = 7 - (y - HZ) * 0.05;
			while (n > 0) {
				if (n < 1 && r() > n) { break; }
				n--; x = r() * 480; s = SHr[Math.min(479, Math.max(0, x | 0))];
				if (y > s - 3) { continue; }
				v = clamp((y - HZ) / (s - HZ), 0, 1); len = 2 + r() * (3 + v * 14);
				P.rect(x, y, len, 1, r() < 0.5 ? mix(0x9fd2ea, 0xa8ece4, v) : mix(0x184c88, 0x2b94b4, v), 0.5);
			}
		}
		// the sun's glitter, thicker toward the upper left
		for (k = 0; k < 260; k++) {
			x = r() * 480; y = HZ + 1 + Math.pow(r(), 1.6) * 50; s = SHr[x | 0];
			if (y > s - 4 || r() > 1 - x / 700) { continue; }
			P.rect(x, y, 1 + (r() * 2.5 | 0), 1, 0xe8fbff, 0.8);
		}
	}

	// ---------------------------------------------------------------- the beach
	function sandCol(x, y, d) {
		var c, n, sl, rp;
		if (d > 0.935) {
			// the strip the sea keeps wet: dark, glossy, it holds the sky
			c = mix(0xa28c70, 0x9cb4bc, 0.45 + (noise(x / 9, y / 2, 31) - 0.5) * 0.4);
			return c;
		}
		if (d > 0.62) {
			// damp sand, drying toward us, with broken ripple marks parallel to the shore
			c = mix(0xc4aa82, 0xe4cea4, Math.pow(clamp((0.935 - d) / 0.31, 0, 1), 0.8));
			rp = Math.sin((y - shore()[x]) * (0.9 - d * 0.4) + noise(x / 14, 3.5, 43) * 5);
			if (rp > 0.9 && noise(x / 6, y / 3, 44) > 0.45) { c = mix(c, 0xa88e6a, 0.35); } else if (rp < -0.94 && noise(x / 6, y / 3, 45) > 0.5) { c = mix(c, 0xf2e2c0, 0.3); }
			return c;
		}
		// dry sand: soft hollows, and ripples of the wind running along the beach, each a pale face toward the sun and a
		// shaded back; they get smaller with distance and fade where they would be finer than a pixel
		n = fbm(x / (8 + (y - HZ) * 0.16), y / (3 + (y - HZ) * 0.05), 2, 41);
		c = mix(0xf2e0ba, 0xdcc49a, clamp((0.45 - n) * 2.2, 0, 0.6));
		rp = d / 0.0105 + noise(x / 23, d * 9, 46) * 2.2 + noise(x / 7, d * 30, 47) * 0.5;
		// how many rows one ripple takes here: they fade out where that gets near two
		sl = 0.0105 * (y + 0.5 - HZ) * (y + 0.5 - HZ) / (shore()[x] - HZ);
		sl = clamp((sl - 2.4) / 2.5, 0, 1) * (0.5 + 0.5 * noise(x / 19, y / 9, 48));
		rp = rp - Math.floor(rp);
		if (rp < 0.22) { c = mix(c, 0xfaf0d8, 0.75 * sl); } else if (rp < 0.34) { c = mix(c, 0xd2b88e, 0.55 * sl); }
		return c;
	}
	function sandRows(y0, y1) {
		return function (P, S) {
			var SHr = shore(), end = Math.min(y1, P.bot);
			P.z = Z_SAND;
			if (end <= y0) { return; }
			P.dith = PX.SOFT;
			P.rect(0, y0, 480, end - y0, function (x, y) {
				var s = SHr[x];
				if (y + 0.5 < s) { return -1; }
				return sandCol(x, y, (s - HZ) / (y + 0.5 - HZ));
			});
			P.dith = 0;
			// grains: a few darker and lighter specks, only where the sand is dry
			P.rect(0, y0, 480, end - y0, function (x, y) {
				var s = SHr[x], d = (s - HZ) / (y + 0.5 - HZ), h;
				if (y + 0.5 < s || d > 0.66) { return -1; }
				h = hash(x, y, 51);
				return h < 0.012 ? 0xc9ad84 : h > 0.992 ? 0xfff6e2 : -1;
			});
		};
	}
	// the dune on the right where the beach curves away, marram grass along its crest
	function duneFoot(x) { return HZ + (shore()[Math.min(479, x)] - HZ) / 0.42; }
	function duneTop(x) { return duneFoot(x) - Math.min(16, Math.max(0, x - 396) * 0.24) + (noise(x / 12, 4.5, 61) - 0.5) * 3 * Math.min(1, Math.max(0, x - 396) / 30); }
	function dune(P, S) {
		var x, t, L = P.layer(396, 84, 84, 88);
		P.z = Z_DUNE;
		L.dith = PX.SOFT;
		L.rect(396, 84, 84, 88, function (px, py) {
			var t2 = duneTop(px), d = py - t2, f;
			if (d < 0 || py > duneFoot(px)) { return -1; }
			f = clamp(d / Math.max(1, duneFoot(px) - t2), 0, 1);
			// the slope toward the sun is pale, the foot melts into the beach
			return mix(mix(0xf6e8c8, 0xe2cb9e, clamp((px - 404) / 90 + (noise(px / 8, py / 4, 62) - 0.5) * 0.5, 0, 1)), 0xecd8b0, f);
		});
		L.dith = 0;
		L.wash(396, 84, 84, 88, 0xe8f2f0, 0.3, 0);
		for (x = 414; x < 486; x += 6) {
			t = duneTop(x);
			A.tufts(L, { x0: x - 3, x1: x + 3, y: t + 1.5, n: 2, h: [2, 6], cols: [0xa4a46a, 0xc2b878, 0x8a9a62, 0x7a8a56], seed: x });
		}
		P.put(L);
	}

	// ---------------------------------------------------------------- things on the sand
	function props(P, S) {
		var k, x, y, L;
		P.z = Z_SAND;
		// footprints coming down from the left toward the water, the last ones already washed away
		for (k = 0; k < 9; k++) {
			x = 18 + k * 7.5 + (k % 2) * 5; y = 266 - k * 7.2;
			P.ellipse(x, y, 2.2 - k * 0.12, 1.3 - k * 0.05, 0xd8bf96); P.px(Math.round(x) - 1, Math.round(y) - 1, 0xc4a880); P.px(Math.round(x), Math.round(y) + 1, 0xfbeed6);
		}
		// a crab's hole and the sand it threw out
		P.ellipse(430, 215.5, 4, 1.4, 0xf8ecd2); P.ellipse(418, 215, 2.6, 1, 0xf6e6c8); P.px(429, 214, 0xfffaee);
		P.ellipse(424, 214.5, 3, 1.6, 0xb89c74); P.rect(422, 214, 4, 1, 0x6a5440); P.rect(423, 215, 2, 1, 0x4a3a30); P.px(421, 214, 0x8a7258); P.px(426, 214, 0x8a7258);
		// shells
		P.rect(150, 238, 4, 2, 0xf4d6cc); P.px(151, 237, 0xfbe8e0); P.px(152, 237, 0xfbe8e0); P.rect(150, 240, 4, 1, 0xc7a08e); P.px(149, 239, 0xd9b2a4);
		P.rect(204, 226, 2, 1, 0xffffff); P.px(206, 226, 0xd8d2cc);
		P.rect(410, 250, 3, 2, 0xead2b6); P.px(413, 251, 0xc9a07a); P.px(411, 250, 0xfff0dc); P.px(409, 251, 0xb89070);
		P.rect(64, 222, 2, 1, 0xf0e6e0); P.px(118, 230, 0xe8c8be);
		// a strand of weed the tide left
		P.line(222, 210, 230, 208, 0x5a6a3e); P.line(230, 208, 235, 209, 0x76844a); P.px(226, 211, 0x4a5a34);
		// a bleached stick of driftwood and its shadow
		P.z = Z_SAND;
		P.shade([386, 198, 418, 193, 421, 196, 389, 201], 0xa08468, 0.5);
		P.z = Z_PROP;
		A.limb(P, [383, 196, 398, 194, 416, 190], 3.2, 2, [0x9a8a7c, 0xcabcae, 0xf2eadc], { light: -1, w: 50, h: 20, x: 376, y: 184 });
		P.line(398, 194, 404, 188, 0xb4a698); P.px(405, 187, 0xd8ccbe); P.px(390, 195, 0x8a7a6e); P.px(408, 192, 0x8a7a6e);
		P.z = Z_SAND;
		// the sandcastle: two towers turned out of the bucket, a moat round them, a paper flag
		P.z = Z_PROP;
		L = A.solid(null, [0xc9a87c, 0xe6cda2, 0xf8ead0], function (Q) {
			Q.poly([86, 207, 87, 198, 95, 198, 96, 207], 1);
			Q.poly([97, 208, 98, 200, 105, 200, 106, 208], 1);
			Q.rect(84, 205, 24, 4, 1);
			Q.rect(87, 196, 2, 2, 1); Q.rect(91, 196, 2, 2, 1); Q.rect(94, 196, 1, 2, 1);
			Q.rect(98, 198, 2, 2, 1); Q.rect(103, 198, 2, 2, 1);
		}, { light: -1, ly: 0.7, keep: true, w: 40, h: 24, x: 76, y: 192 });
		L.lock = true;
		L.rect(76, 200, 40, 1, 0xd4b88e); L.rect(76, 203, 40, 1, 0xd4b88e);
		L.lock = false;
		P.shadowOf(L, 3, 1, 0xb89c78, 0.5);
		P.put(L);
		P.z = Z_SAND;
		P.ellipse(96, 209.5, 15, 3.2, 0xbca07a); P.ellipse(96, 209, 12, 2, 0xc8ae88);
		P.z = Z_PROP;
		P.put(L);
		P.rect(91, 189, 1, 8, 0x8a6a4a); P.px(91, 188, 0x6a4a3a);
		S.flag = [92, 189];
		// the bucket and spade
		L = A.solid(null, [0xd08a24, 0xf4bf38, 0xffe27a], function (Q) {
			Q.poly([40, 234, 58, 234, 56, 252, 42, 252], 1);
			Q.rect(39, 233, 21, 2, 1);
		}, { light: -1, ly: 0.4, hi: 2, lo: 2, keep: true, w: 40, h: 30, x: 30, y: 226 });
		L.ellipse(49.5, 234, 9.4, 1.6, 0x9e5a1c); L.ellipse(49.5, 234.6, 8, 1, 0xb8742a);
		L.rect(41, 240, 16, 1, 0xe6a02e); L.rect(41, 241, 1, 1, 0xfff0a8);
		L.curve([40, 235, 49, 226, 59, 235], 0xd8d4c8, 1);
		P.z = Z_SAND;
		P.ellipse(53, 252, 11, 2.4, 0xcdb286);
		P.z = Z_PROP;
		P.put(L);
		// the spade stuck in the sand beside it, leaning
		A.solid(P, [0x2a5aa8, 0x3c7fd6, 0x7ab0f0], function (Q) { Q.poly([66, 238, 72, 238, 73, 248, 69, 251, 65, 248], 1); }, { light: -1, w: 20, h: 20, x: 60, y: 234 });
		P.line(70, 238, 77, 224, 0xe0574a); P.line(71, 238, 78, 224, 0xb03c40); P.rect(76, 222, 4, 2, 0xe0574a);
		P.z = Z_SAND;
		P.ellipse(72, 251, 6, 1.4, 0xcdb286);
		// a beach ball resting on the sand to the right
		P.ellipse(452, 236, 10, 2.4, 0xd2b68c);
		P.z = Z_PROP;
		L = A.solid(null, [0x2a5aa8, 0x3c7fd6, 0x7ab0f0], function (Q) { Q.circle(446, 227, 9.5, 1); }, { light: -1, ly: 1, hi: 2, lo: 2, keep: true, w: 24, h: 24, x: 434, y: 215 });
		L.lock = true;
		L.rect(434, 215, 24, 24, function (px, py) {
			var a = Math.atan2(py + 0.5 - 227, (px + 0.5 - 446) * 1.6), k = Math.floor((a + Math.PI) / (Math.PI / 3)), c = L.get(px, py), lit = (px - 446) * -0.6 + (py - 227) * -0.8, dd = Math.sqrt((px + 0.5 - 446) * (px + 0.5 - 446) + (py + 0.5 - 223) * (py + 0.5 - 223));
			var base = k % 3 === 0 ? 0xe4524a : 0xffffff;
			// every third panel keeps the blue it was painted
			if (k % 3 === 2) { return -1; }
			if (dd < 3) { return 0xffffff; }
			return lit > 4 ? mix(base, 0xffffff, 0.3) : lit < -4 ? mix(base, 0x5a3a6a, 0.3) : base;
		});
		L.lock = false;
		L.px(442, 221, 0xffffff); L.px(443, 220, 0xffffff); L.px(441, 222, 0xffffff);
		P.put(L);
		if (P.bot > 290) {
			// beside you, only in a tall frame: a tube of sun cream and a starfish
			A.solid(P, [0xc8c2b8, 0xf6f2ea, 0xffffff], function (Q) { Q.poly([166, 300, 192, 292, 194, 298, 168, 306], 1); }, { light: -1, ly: 1, w: 40, h: 20, x: 160, y: 288 });
			P.rect(170, 299, 14, 2, 0xf08a3a); P.line(171, 301, 186, 296, 0xf2a85a); P.rect(193, 293, 4, 5, 0xe4524a); P.px(196, 294, 0xa83a40);
			P.z = Z_SAND; P.shade([168, 307, 196, 299, 200, 302, 172, 309], 0x9a7a6a, 0.35); P.z = Z_PROP;
			A.solid(P, [0xb8502a, 0xf08a3a, 0xffb870], function (Q) {
				var k, a;
				for (k = 0; k < 5; k++) { a = -Math.PI / 2 + 0.3 + k * Math.PI * 2 / 5; Q.line(158, 332, 158 + Math.cos(a) * 8, 332 + Math.sin(a) * 6, 1, 3); }
				Q.circle(158, 332, 3, 1);
			}, { light: -1, w: 30, h: 24, x: 144, y: 320 });
			P.px(158, 331, 0xffd8a0); P.px(156, 333, 0xffd8a0); P.px(160, 333, 0xffd8a0); P.px(163, 329, 0xffd8a0); P.px(152, 330, 0xffd8a0);
			P.z = Z_SAND;
			P.rect(150, 340, 3, 2, 0xf4d6cc); P.px(151, 339, 0xfbe8e0); P.rect(232, 296, 2, 1, 0xffffff);
		}
	}

	// ---------------------------------------------------------------- the towel, and your legs on it
	function towelCol(x, y) {
		var dist = 193 / (y + 0.5 - HZ), k = Math.floor(dist / 0.11), u = dist / 0.11 - k, m = k % 4;
		// wide coral bands and cream ones with a thin navy line, getting narrower with distance
		if (m === 0 || m === 1) { return 0xe4524a; }
		if (m === 3 && u > 0.38 && u < 0.62) { return 0x2c4a7c; }
		return 0xf8eedc;
	}
	function towel(P, S) {
		var bot = P.bot, L = P.layer(150, TEND - 6, 330, bot - TEND + 8), y, xl, xr, wob;
		P.z = Z_TOWEL;
		for (y = TEND; y < bot; y++) {
			wob = Math.sin(y * 0.4) * 0.4;
			xl = towelL(y) + wob; xr = towelR(y) - wob;
			L.rect(Math.round(xl), y, Math.round(xr) - Math.round(xl), 1, function (px, py) { return towelCol(px, py); });
		}
		// the far end turned up a little, its hem a shade darker
		L.lock = true;
		L.rect(150, TEND, 330, 1, function (px) { return hash(px, 2, 3) < 0.5 ? 0xd2c2ae : 0xbfae9c; });
		// a few long creases where you lay down on it: lit on the side toward the sun, shaded beyond
		L.rect(150, TEND + 1, 330, bot - TEND, function (px, py) {
			var k, u, cx, c = L.get(px, py), dx;
			if (c < 0) { return -1; }
			for (k = 0; k < 3; k++) {
				u = k === 0 ? -0.62 : k === 1 ? 0.04 : 0.66;
				cx = TCX + u * TK * (py - HZ) + Math.sin(py * 0.09 + k * 2) * 3 * (py - TEND) / 60;
				dx = px - cx;
				if (dx >= 0 && dx < 1) { return mix(c, 0xffffff, 0.16); }
				if (dx >= 1 && dx < 2.5 + (py - TEND) * 0.04) { return mix(c, 0x6a3a5a, 0.18); }
			}
			return -1;
		});
		L.lock = false;
		P.shadowOf(L, 2, -1, 0xc4a880, 0.35);
		P.put(L);
		S.fringe = [];
		for (y = Math.ceil(towelL(TEND)) + 1; y < towelR(TEND) - 1; y += 2) { S.fringe.push(y); }
	}
	var SKIN = [0xa8605c, 0xdc9270, 0xf6bf94], SKIN_LIT = 0xeaa882, SKIN_SH = 0xc27a66, NAIL = 0xff6e6e;
	function legs(P, S) {
		var bot = P.bot, k, a, L, y, cx, w, top;
		P.z = Z_LEG;
		for (k = 0; k < 2; k++) {
			a = ANK[k];
			L = A.solid(null, SKIN, function (Q) {
				for (y = a[1] + 2; y < bot + 2; y++) {
					cx = a[0] + (k ? 1 : -1) * (y - a[1]) * 0.3; w = 20 + (y - a[1]) * 0.34;
					Q.rect(Math.round(cx - w / 2), y, Math.round(w), 1, 1);
				}
			}, { light: -1, ly: 0.2, hi: 3, lo: 4, keep: true, w: 140, h: bot - a[1] + 10, x: a[0] - 70, y: a[1] - 6 });
			// the ridge of the shin catching the sun
			L.lock = true;
			for (y = a[1] - 1; y < bot; y++) { cx = a[0] + (k ? 1 : -1) * (y - a[1]) * 0.3 - 3 - (y - a[1]) * 0.05; L.px(Math.round(cx), y, hash(3, y >> 2, k) < 0.7 ? 0xffdcb6 : SKIN[2]); }
			L.lock = false;
			// the shadow each leg throws on the towel beside it
			P.z = Z_TOWEL;
			P.shadowOf(L, 4, -2, 0x8a4a66, 0.32);
			P.z = Z_LEG;
			P.put(L);
		}
		// heels on the towel: a short shadow to the right of each foot
		P.z = Z_TOWEL;
		for (k = 0; k < 2; k++) { P.shade([ANK[k][0] + 4, ANK[k][1] - 2, ANK[k][0] + 16, ANK[k][1] - 4, ANK[k][0] + 18, ANK[k][1] + 1, ANK[k][0] + 6, ANK[k][1] + 3], 0x7a4a66, 0.3); }
		top = 0;
	}

	// ---------------------------------------------------------------- the feet
	// A foot seen from your own head: toes up, the top of the foot toward you. side -1 = left foot (big toe on its right),
	// 1 = right foot. lean: radians (positive tips the toes to the right). curl: 0 .. 1 toes clenched. The ankle is at
	// (22, 46) in the sprite.
	var FW = 64, FH = 76, FAX = 32, FAY = 64;
	function footPaint(Q, side, lean, curl) {
		var cs = Math.cos(lean), sn = Math.sin(lean), inner = -side, ci = curl * 3.2;
		function T(u, v) { u = u * inner; return [FAX + u * cs + v * sn, FAY - v * cs + u * sn]; }
		function poly(list) { var out = [], k, q; for (k = 0; k < list.length; k += 2) { q = T(list[k], list[k + 1]); out.push(q[0], q[1]); } return out; }
		function dot(u, v, col) { var q = T(u, v); Q.px(Math.round(q[0] - 0.5), Math.round(q[1] - 0.5), col); }
		// toes from the little one (outer) to the big one (inner): [centre across, centre height, half width, half height]
		var toes = [[-12.8, 36.6, 2.5, 3.4], [-7.8, 40.8, 2.8, 4.1], [-2.4, 43.8, 2.9, 4.5], [3.2, 45.8, 3, 4.7], [10.8, 47.4, 4.7, 5.8]], k, p, q2, tv, L;
		L = A.solid(null, SKIN, function (Q2) {
			// heel and ankle, the top of the foot widening to the ball, a short piece of the shin below
			Q2.poly(poly([-9.6, -6, -9.8, 4, -11.8, 14, -14.6, 25, -15.6, 32, -14.6, 36, -6, 41, 3, 44, 9.6, 44, 15.6, 41, 16.4, 33, 14.6, 24, 11.8, 12, 10.2, 4, 10, -6]), 1);
			for (k = 0; k < toes.length; k++) {
				tv = toes[k][1] - ci * (k === 4 ? 0.8 : 1);
				p = T(toes[k][0], tv); Q2.ellipse(p[0], p[1], toes[k][2] + 0.3, toes[k][3] * (1 - curl * 0.3), 1);
			}
			// the ankle bones, low bumps on either side
			p = T(-10.4, 5); Q2.ellipse(p[0], p[1], 1.6, 3, 1); p = T(10.6, 7.5); Q2.ellipse(p[0], p[1], 1.4, 2.6, 1);
		}, { light: -1, ly: 0.9, hi: 2, lo: 2, keep: true, w: FW, h: FH, x: 0, y: 0 });
		// form: the top of the foot is rounded, so the half toward the sun is lighter and the far half drops into shade
		L.lock = true;
		L.rect(0, 0, FW, FH, function (px, py) {
			var dx = px + 0.5 - FAX, dy = py + 0.5 - FAY, u = (dx * cs + dy * sn) * inner, v = -(dy * cs) + dx * sn, w = 10 + Math.min(v, 34) * 0.17, f = -u * inner / w, cc = L.get(px, py);
			if (cc !== SKIN[1] || v > 34) { return -1; }
			return f > 0.3 ? SKIN_LIT : f < -0.45 ? SKIN_SH : -1;
		});
		// the cut at the bottom joins the shin: take the edge shading off it
		L.rect(0, FAY + 3, FW, FH - FAY - 3, function (px) { return px < FAX - 4 ? SKIN[2] : px > FAX + 4 ? SKIN[0] : SKIN[1]; });
		L.lock = false;
		L.eraser = true; L.rect(0, FAY + 5, FW, FH, 1); L.eraser = false;
		Q.put(L);
		// each toe: a dark gap on its shaded side, a lit edge on its sunny side, a crease at its root
		for (k = 0; k < toes.length; k++) {
			tv = toes[k][1] - ci * (k === 4 ? 0.8 : 1);
			if (k < toes.length - 1) {
				p = T(toes[k][0] + toes[k][2] + 0.2, tv - 1.2); q2 = T(toes[k][0] + toes[k][2] + 0.2, tv + toes[k][3] * 0.55);
				Q.line(p[0], p[1], q2[0], q2[1], k === 3 ? 0x8a4e56 : 0xa05e62);
			}
			if (k > 0) { dot(toes[k][0] - toes[k][2] + 1.3, tv + 0.8, SKIN_LIT); dot(toes[k][0] - toes[k][2] + 1.3, tv + 2, SKIN_LIT); }
			p = T(toes[k][0] - toes[k][2] * 0.6, tv - toes[k][3] * 0.75); q2 = T(toes[k][0] + toes[k][2] * 0.5, tv - toes[k][3] * 0.8);
			Q.line(p[0], p[1], q2[0], q2[1], 0xc47e6c);
		}
		// painted nails (tucked out of sight when the toes curl)
		if (curl < 0.5) {
			for (k = 0; k < toes.length; k++) {
				tv = toes[k][1];
				if (k === 4) {
					Q.poly(poly([7.4, tv + 1, 7.6, tv + 4, 10, tv + 5.4, 12.4, tv + 4, 12.6, tv + 1]), NAIL);
					dot(8.6, tv + 3.6, 0xffb8b0); dot(12, tv + 1.4, 0xc0485a);
				} else {
					p = T(toes[k][0] - 0.2, tv + toes[k][3] - 1.6); Q.rect(Math.round(p[0] - 1), Math.round(p[1] - 0.5), 2, k > 1 ? 2 : 1, 0xec5c68); Q.px(Math.round(p[0] - 1), Math.round(p[1] - 0.5), 0xffa0a0);
				}
			}
		} else {
			// toes gripping: the knuckles come up into the light
			for (k = 0; k < toes.length; k++) { p = T(toes[k][0] - 0.6, toes[k][1] - ci + 1); Q.rect(Math.round(p[0] - 0.5), Math.round(p[1]), k === 4 ? 3 : 2, 1, 0xffd0aa); }
		}
		// the tendon to the big toe, faint
		p = T(9.4, 36); q2 = T(5.2, 18); Q.line(p[0], p[1], q2[0], q2[1], inner > 0 ? 0xc87e68 : 0xeaa682);
	}
	// the shorebird, a sanderling, side on and facing right; its feet on the bottom row
	var BIRD = { k: 0x26252c, d: 0x5a5d68, G: 0x878b95, g: 0xadb1b8, h: 0xd4d7dc, w: 0xffffff, W: 0xd4dae4, b: 0x8e9098 };
	var BIRD_POSES = {
		stand: ["..........hh...", ".........hhhg..", ".........wkhgkk", "....hhhhhwwwg..", "..hhgggggwwwW..", "hhgdGGGGgwwwW..", ".GdGGGGgwwwwW..", "..GGWwwwwwwW...", "....WWWWWWW....", "......k..k.....", ".....kk.kk....."],
		look: [".........hh....", "........hhhg...", "........wkhgkk.", "....hhhhwwwg...", "..hhgggggwwW...", "hhgdGGGGgwwwW..", ".GdGGGGgwwwwW..", "..GGWwwwwwwW...", "....WWWWWWW....", "......k..k.....", ".....kk.kk....."],
		peck1: ["...............", "...............", "..hh...........", ".hhhhhhh.hh....", "hgdgggghhhhg...", ".GdGGGGgwwkhg..", "..GGGgwwwwwwg..", "...WWwwwwwwW.k.", "....WWWWWWW..k.", "......k..k.....", ".....kk.kk....."],
		peck2: ["...............", "...............", "...............", "..hh...........", "hhhhhhhh.......", "hgdggggghhh....", ".GdGGGGgwhhhg..", "..GGGgwwwwkhg..", "...WWWwwwwwWW..", "......k..k..k..", ".....kk.kk..k.."]
	};
	// Four foot positions under the same plumage: reach, pass, opposite reach and pass.
	var BIRD_RUN = ["run1", "run2", "run3", "run4"];
	var BIRD_LEGS = [
		["......d..k.....", ".....d....k....", "....dd....kk..."],
		["......d..k.....", "......dd.k.....", ".......kkk....."],
		["......k..d.....", ".....k....dd...", "....kk........."],
		["......k..d.....", "......kkd......", "........dd....."]
	];
	// a ghost crab, the colour of the dry sand, seen from above and in front
	var CRAB = { k: 0x1e1a1a, s: 0xf6e2b8, m: 0xcaa678, d: 0x8e6c4c, C: 0xf0d6a8, c: 0xb08a62, l: 0x9a7650 };
	var CRAB_POSES = {
		a: ["...k.....k...", "...m.....m...", "CC..sssss..CC", "Cc.smmmmms.cC", ".lddmmmmmddl.", "l.l.ddddd.l.l", "..l.......l.."],
		b: ["...k.....k...", "...m.....m...", "CC..sssss..CC", "Cc.smmmmms.cC", "lddmmmmmmmddl", "..l.ddddd.l..", ".l.........l."],
		up: [".C.k.....k.C.", "CcCm.....mCcC", ".c..sssss..c.", "..dsmmmmmsd..", ".lddmmmmmddl.", "l.l.ddddd.l.l", "..l.......l.."],
		peek: ["...k.....k...", "...m.....m..."]
	};
	var GULL = { w: 0xffffff, W: 0xd6e0ea, g: 0xa8b4c2, G: 0x7c8898, k: 0x2a2c36, y: 0xf0c040 };
	var GULL_POSES = {
		up: ["k.............k", "Gg...........gG", ".gg.........gg.", "..ggW.....Wgg..", "....WwwwwwW....", "......Wwwwky...", "..............."],
		mid: ["...............", "...............", "kGgg.......gggGk", "...ggWwwwwWgg...", "......wwwwky....", "...............", "..............."],
		down: ["...............", "...............", "......WwwwW....", "....gWwwwwwky..", "..ggg.....ggg..", ".Gg.........gG.", "k.............k"]
	};
	var BOAT = { w: 0xffffff, W: 0xd2dce6, r: 0xd8574e, k: 0x3a4250, h: 0x8a96a6 };
	var DOLPHIN = { k: 0x2c3e58, m: 0x48607e, h: 0x7c94ae };
	function sprites(P, S) {
		var k, j, lean = [[-0.24, -0.17, -0.1], [0.1, 0.17, 0.24]], n;
		S.foot = [[], []];
		for (k = 0; k < 2; k++) {
			for (j = 0; j < 3; j++) {
				(function (side, a) {
					S.foot[side < 0 ? 0 : 1].push(P.sprite(FW, FH, function (Q) { footPaint(Q, side, a, 0); }));
					S.foot[side < 0 ? 0 : 1].push(P.sprite(FW, FH, function (Q) { footPaint(Q, side, a, 1); }));
				})(k ? 1 : -1, lean[k][j]);
			}
		}
		S.bird = {};
		for (n in BIRD_POSES) { if (BIRD_POSES.hasOwnProperty(n)) { S.bird[n] = P.sprite(BIRD_POSES[n], BIRD); } }
		for (k = 0; k < BIRD_RUN.length; k++) { S.bird[BIRD_RUN[k]] = P.sprite(BIRD_POSES.stand.slice(0, 9).concat(BIRD_LEGS[k]), BIRD); }
		S.crab = {};
		for (n in CRAB_POSES) { if (CRAB_POSES.hasOwnProperty(n)) { S.crab[n] = P.sprite(CRAB_POSES[n], CRAB); } }
		S.gull = [P.sprite(GULL_POSES.up, GULL), P.sprite(GULL_POSES.mid, GULL), P.sprite(GULL_POSES.down, GULL)];
		S.boat = P.sprite(["...w...", "...wW..", "..wwW..", "..wwWW.", ".wwwWW.", ".wwwWWW", "wwwwWWW", "...k...", "rkkkkkk", ".hhhhh."], BOAT);
		// a far walker and a dog, facing left
		var WK = { k: 0x3a2a2a, s: 0xd8946e, w: 0xf6f2ea, W: 0xc8ccd8, b: 0x3a5a8a, d: 0x8a5a36, D: 0xc08a52 };
		S.walker = [P.sprite(['.k.', 'ks.', '.s.', 'wwW', 'wwW', 'bbb', 's.s', 's.s'], WK), P.sprite(['.k.', 'ks.', '.s.', 'wwW', 'wwW', 'bbb', '.s.', 's.s'], WK)];
		S.dog = [P.sprite(['D....', 'DdddD', 'd.d.d'], WK), P.sprite(['D....', 'DdddD', '.dd.d'], WK)];
		S.dolphin = [P.sprite(["..k..", ".kk..", "kkmk."], DOLPHIN), P.sprite(["....kk....", "..kkmmkk..", ".kmhhhmkk.", "kk......kk"], DOLPHIN), P.sprite(["k...k", ".kmk.", "..k.."], DOLPHIN)];
		// The colours the moving water needs (sand under a film of water, wet sand, the sheen, a lit wave face): never drawn,
		// listed so the palette keeps them.
		S.swatch = P.sprite(48, 8, function (Q) {
			var i, c;
			for (i = 0; i < 48; i++) {
				c = mix(0xc4aa82, 0xf6e8c8, i / 47);
				Q.px(i, 0, waterOver(c)); Q.px(i, 1, wetOf(c)); Q.px(i, 2, sheenOf(c)); Q.px(i, 3, thinOver(c)); Q.px(i, 4, deepOver(c)); Q.px(i, 7, filmOver(c));
				c = mix(0x2a8fbc, 0x86ddd0, i / 47);
				Q.px(i, 5, faceOf(c)); Q.px(i, 6, PX.mul(c, 0xa8c0d8));
			}
		});
	}
	// what the sand looks like under the moving water, and after it
	function waterOver(c) { return mix(c, 0x8cdcd2, 0.3); }
	function deepOver(c) { return mix(PX.mul(c, 0xd4ecea), 0x6ccac8, 0.52); }
	function thinOver(c) { return mix(c, 0xfff4dc, 0.3); }
	function filmOver(c) { return mix(c, 0xc4ecdc, 0.2); }
	function wetOf(c) { return mix(c, PX.mul(c, 0xd8cec2), 0.85); }
	function sheenOf(c) { return mix(c, 0xe2f2ee, 0.3); }
	function faceOf(c) { return mix(c, 0x72e2d6, 0.5); }

	// ---------------------------------------------------------------- what moves
	function start(R, S) {
		var r = R.rnd, SHr = shore(), top = R.top, rows = R.bot - R.top, ib = R.ib, zb = R.zb, i, k, x;
		var PAT = new Uint8Array(4096), BF = new Float32Array(480), DRY = new Float32Array(480), WET = new Float32Array(480), DD = new Float32Array(480);
		for (i = 0; i < 4096; i++) { PAT[i] = (hash(i & 63, i >> 6, 77) * 255) | 0; }
		for (x = 0; x < 480; x++) {
			DD[x] = SHr[x] - HZ;
			// how far up the beach the water can climb here, and how fast the sand dries
			BF[x] = (0.7 + 0.3 * clamp(x / 290, 0, 1)) * (1 - 0.42 * Math.pow(clamp((x - 330) / 150, 0, 1), 1.5));
			DRY[x] = 0.011 * (0.7 + 0.6 * noise(x / 17, 6.5, 81));
			WET[x] = 0.93;
		}
		var tSheet = R.table(waterOver), tDeep = R.table(deepOver), tThin = R.table(thinOver), tFilm = R.table(filmOver), tWet = R.table(wetOf), tSheen = R.table(sheenOf), tFace = R.table(faceOf);
		var tTrough = R.table(function (c) { return PX.mul(c, 0xa8c0d8); }), tLipShade = R.table(function (c) { return PX.mul(c, 0xb4aca8); });
		var glintT = 0, cFoam = R.col(0xffffff), cFoam2 = R.col(0xe4f6f4);
		// Waves: each has a size (how far up the sand it can get, as a share of the way from the water's edge to you) and a
		// profile along the beach. Times: TA the swell coming in, TB breaking, TU running up, TH standing, TD sliding back.
		function mkWave() { return { on: false, t: 0, F: 0, prof: new Float32Array(480), mr: new Float32Array(480), lc: new Float32Array(NL), lw: new Float32Array(NL), la: new Float32Array(NL), ld: new Float32Array(NL), TA: 3, TB: 0.5, TU: 2, TH: 0.3, TD: 3, seed: 0, end: 0, toes: false }; }
		// the tongue that reaches you: rounded lobes over the sheet, [middle, half width, the row its tip reaches, delay]
		var NL = 6, LOBES = [[314, 105, 259, 0], [268, 80, 227, 0.3], [362, 86, 230, 0.15], [228, 67, 205, 0.5], [404, 62, 199, 0.6], [186, 51, 188, 0.7]], LG = new Float32Array(NL), TX = new Float32Array(480), WA = new Float32Array(480);
		var waves = [mkWave(), mkWave(), mkWave()], nextWave = 0.6, count = 0, toesIn = 24 + r() * 6;
		function freeSlot() { var j; for (j = 0; j < waves.length; j++) { if (!waves[j].on) { return true; } } return false; }
		function spawn(F, toes) {
			var W = null, j, s1 = r() * 50, s2 = r() * 50, b;
			for (j = 0; j < waves.length; j++) { if (!waves[j].on) { W = waves[j]; break; } }
			if (!W) { return false; }
			W.on = true; W.t = 0; W.F = F; W.seed = (r() * 4000) | 0; W.toes = toes;
			for (x = 0; x < 480; x++) {
				W.prof[x] = (0.8 + (noise(x / 62 + s1, 1.5, 3) - 0.5) * 0.7 + (noise(x / 19 + s2, 2.5, 5) - 0.5) * 0.22) * BF[x];
				W.prof[x] = Math.min(0.74, (toes ? 0.46 : F) * W.prof[x]);
				W.mr[x] = 0;
			}
			// one tongue of it runs on, up to the towel: lobes a little different each time
			for (j = 0; toes && j < NL; j++) {
				W.lc[j] = LOBES[j][0] + (r() - 0.5) * 12; W.lw[j] = LOBES[j][1] * (0.9 + r() * 0.2); W.ld[j] = LOBES[j][3];
				b = W.lc[j] | 0; W.la[j] = Math.max(0, LOBES[j][2] + (j ? (r() - 0.5) * 10 : 0) - (HZ + DD[b] / (1 - W.prof[b])));
			}
			W.TA = 2.6 + r() * 0.8; W.TB = 0.4; W.TU = 1.3 + F * 2.6; W.TH = 0.25 + F * 0.5; W.TD = 1.8 + F * 2.8;
			W.end = W.TA + W.TB + W.TU + W.TH + W.TD + 6;
			return true;
		}
		// how far each lobe of the tongue has grown: quickly out, a breath at the top, back slowly then faster
		function tongue(W, t2) {
			var k, d, a = 0, run = W.TU, hold = W.TH, back = W.TD;
			for (k = 0; k < NL; k++) {
				d = W.ld[k];
				if (t2 < run) { a = clamp((t2 - d) / Math.max(0.3, run - d), 0, 1); a = 1 - (1 - a) * (1 - a); }
				else if (t2 < run + hold) { a = 1 + 0.03 * Math.sin((t2 - run) * 7 + k * 2); }
				else if (t2 < run + hold + back) { a = clamp((t2 - run - hold - d * 0.5) / Math.max(0.3, back - d * 0.5), 0, 1); a = 1 - a * a; }
				else { a = 0; }
				LG[k] = a;
			}
			tongueRows(W);
		}
		// the tongue's front in each column: how far the highest lobe stands out beyond the sheet
		function tongueRows(W) {
			var k, x2 = 0, xa = 0, xb = 0, u = 0, v = 0, c = 0, hw = 0;
			for (x2 = 0; x2 < 480; x2++) { TX[x2] = 0; }
			for (k = 0; k < NL; k++) {
				c = W.lc[k]; hw = W.lw[k];
				xa = Math.max(0, Math.floor(c - hw) + 1); xb = Math.min(479, Math.ceil(c + hw) - 1);
				for (x2 = xa; x2 <= xb; x2++) {
					// a dome with soft shoulders: round at its tip, meeting the sheet without a corner
					u = (x2 - c) / hw; u = 1 - u * u;
					if (u <= 0) { continue; }
					v = W.la[k] * u * Math.sqrt(u) * LG[k];
					if (v > TX[x2]) { TX[x2] = v; }
				}
			}
		}
		// state of each wave this frame, shared with the bird and the feet
		var lipAt = new Float32Array(480);
		// map a run of one column through a table, only where the painted picture is sand (or the sea)
		function col(x2, y0, y1, tb, z) {
			var a = Math.max(0, Math.ceil(y0) - top), b = Math.min(rows - 1, Math.floor(y1) - top), j2;
			for (j2 = a * 480 + x2; a <= b; a++, j2 += 480) { if (zb[j2] === z) { ib[j2] = tb[ib[j2]]; } }
		}
		// the same, thinning out with a dither from full at y0 to nothing at y1
		function fadeCol(x2, y0, y1, tb, z) {
			var a = Math.max(0, y0 - top), b = Math.min(rows - 1, y1 - top), n = Math.max(1, y1 - y0 + 1), j2;
			for (j2 = a * 480 + x2; a <= b; a++, j2 += 480) { if (zb[j2] === z && PX.BAYER[(x2 & 3) | ((a + top) & 3) << 2] < 16 - (a + top - y0) * 16 / n) { ib[j2] = tb[ib[j2]]; } }
		}
		function dot(x2, y2, c, z) {
			var yy = Math.round(y2) - top, j2;
			if (yy < 0 || yy >= rows) { return; }
			j2 = yy * 480 + x2;
			if (zb[j2] === z) { ib[j2] = c; }
		}
		function drawWave(W, dt) {
			var t2 = W.t, u = 0, e = 0, ph = 0;
			// the swell: a darker trough and a lit face that steepen as it comes in
			if (t2 < W.TA) { waveSwell(W, t2 / W.TA); return; }
			t2 -= W.TA;
			// it breaks: a band of white water
			if (t2 < W.TB) { waveBreak(W, t2 / W.TB); return; }
			t2 -= W.TB;
			if (W.toes) { tongue(W, t2); }
			// where it is in its run: the same for every column
			if (t2 < W.TU) { u = t2 / W.TU; e = 1 - (1 - u) * (1 - u); ph = 0; }
			else if (t2 < W.TU + W.TH) { ph = 1; u = 1; }
			else if (t2 < W.TU + W.TH + W.TD) { u = (t2 - W.TU - W.TH) / W.TD; e = u * u; ph = 2; }
			else { ph = 3; u = 1; }
			waveRun(W, t2, ph, u, e);
		}
		function waveSwell(W, u) {
			var x2 = 0, D = 0, ly = 0, thick = 0, y2 = 0, dl = 1.75 - 0.63 * u;
			for (x2 = R.x0; x2 < R.x1; x2++) {
				D = DD[x2]; ly = HZ + D / dl; thick = ((u * 2.4 * (0.6 + W.prof[x2])) + 0.5 | 0);
				y2 = ((ly) + 0.5 | 0);
				col(x2, y2 - thick, y2, tFace, Z_SEA);
				col(x2, y2 + 1, y2 + 1 + (u > 0.5 ? 1 : 0), tTrough, Z_SEA);
				if (u > 0.7 && PAT[(x2 & 63) | ((W.seed & 63) << 6)] < (u - 0.7) * 700 * W.prof[x2]) { dot(x2, y2 - thick - 1, cFoam, Z_SEA); }
			}
		}
		function waveBreak(W, u) {
			var x2 = 0, D = 0, ly = 0, j2 = 0, dl = 1.12;
			for (x2 = R.x0; x2 < R.x1; x2++) {
				D = DD[x2]; ly = HZ + D / dl;
				for (j2 = -3; j2 <= 1; j2++) { if (PAT[((x2 + j2 * 7) & 63) | (((W.seed + j2) & 63) << 6)] < 150 + u * 100) { dot(x2, ((ly + j2 + u) + 0.5 | 0), j2 > -2 ? cFoam : cFoam2, Z_SEA); } }
			}
		}
		function waveRun(W, t2, ph, u, e) {
			var dl = 0, D = 0, x2 = 0, ly = 0, sh = 0, thick = 0, j2 = 0, y2 = 0, lace = 0, mr = 0, w = 0, pv = 0, q = 0;
			for (x2 = 0; x2 < 480; x2++) {
				D = DD[x2]; sh = SHr[x2]; mr = HZ + D / (1 - W.prof[x2]);
				dl = ph === 0 ? 1.12 + (1 - W.prof[x2] - 1.12) * e : ph === 1 ? 1 - W.prof[x2] : ph === 2 ? 1 - W.prof[x2] * (1 - e) : 1;
				ly = HZ + D / dl;
				if (W.toes) {
					ly += TX[x2]; dl = D / Math.max(0.5, ly - HZ);
					if (ph < 2 && ly > W.mr[x2]) { W.mr[x2] = ly; }
					mr = Math.max(W.mr[x2], ly);
				}
				if (ph < 3 && ly > lipAt[x2]) { lipAt[x2] = ly; }
				if (ph < 2 && dl < WET[x2] + 0.004) { WET[x2] = Math.min(WET[x2], dl); WA[x2] = 0; }
				if (x2 < R.x0 || x2 >= R.x1) { continue; }
				// the white water left behind on the sea, fading
				if (t2 < 2.5) { seaFoam(x2, ((HZ + D / 1.12 - 1) + 0.5) | 0, Math.ceil(sh) | 0, Math.ceil(200 * (1 - t2 / 2.5)) | 0, W.seed); }
				if (ph === 3) {
					// only the lace is left, dissolving
					lace = 1 - (t2 - W.TU - W.TH - W.TD) / 5;
					if (lace > 0) { drawLace(x2, ((mr) + 0.5 | 0), ((lace * 128) + 0.5 | 0), W.seed); }
					continue;
				}
				// the sheet on the sand: thicker water behind, a thin bright film just behind its edge
				if (ly > sh) { sheet(x2, ((ly * 8) + 0.5 | 0), W.seed); }
				if (W.toes && ly - sh > 12) {
					for (j2 = 0; j2 < 2; j2++) {
						q = 0.84 - 0.5 * Math.min(1, t2 / (W.TU + W.TH + W.TD)) - j2 * 0.25;
						y2 = (sh + (ly - sh) * q + 0.5) | 0;
						if (y2 < ly - 4 && PAT[((x2 + j2 * 23) & 63) | (((y2 + W.seed + j2 * 7) & 63) << 6)] < 130 - j2 * 30) { dot(x2, y2, cFoam2, Z_SAND); }
					}
				}
				if (ph === 0) {
					// running up: a rolling lip of foam, and foam carried along behind it
					thick = 1 + (((1 - e) * 2.2) + 0.5 | 0);
					for (j2 = 0; j2 <= thick; j2++) { pv = PAT[((x2 + j2 * 11) & 63) | (((W.seed + j2 * 3) & 63) << 6)]; if (j2 < 2 || pv < 190) { y2 = ((ly) + 0.5 | 0) - j2; dot(x2, y2, j2 === 0 && pv < 70 ? cFoam2 : cFoam, Z_SAND); dot(x2, y2, cFoam, Z_SEA); } }
					col(x2, ((ly) + 0.5 | 0) + 1, ((ly) + 0.5 | 0) + 1, tLipShade, Z_SAND);
					w = 4 + e * 10;
					for (j2 = thick + 1; j2 < thick + w; j2++) {
						pv = PAT[((x2 + ((j2 * 7) | 0) + W.seed) & 63) | (((((ly) + 0.5 | 0) - j2) & 63) << 6)];
						if (pv < 120 * (1 - (j2 - thick) / w)) { y2 = ((ly) + 0.5 | 0) - j2; dot(x2, y2, cFoam2, Z_SAND); dot(x2, y2, cFoam2, Z_SEA); }
					}
				} else {
					// standing, then sliding back: a clean edge; the lace stays where the lip stopped
					dot(x2, ((ly) + 0.5 | 0), cFoam2, Z_SAND);
					lace = ph === 1 ? 1 : 1 - u * 0.4;
					drawLace(x2, ((mr) + 0.5 | 0), ((lace * 255) + 0.5 | 0), W.seed);
					if (ph === 2) {
						// the sand just uncovered holds the sky for a moment
						fadeCol(x2, ((ly) + 0.5 | 0) + 1, (Math.min(mr - 1, ly + 2 + (ly - HZ) * 0.06) + 0.5) | 0, tSheen, Z_SAND);
					}
				}
			}
		}
		// white water left on the sea after a break, fading: rows y0 to y1 - 1, lim how much of it is left
		function seaFoam(x2, y0, y1, lim, seed) {
			var y2, pv;
			for (y2 = y0; y2 < y1; y2++) { pv = PAT[((x2 + y2 * 5) & 63) | (((y2 + seed) & 63) << 6)]; if (pv < lim) { dot(x2, y2, pv < 90 ? cFoam : cFoam2, Z_SEA); } }
		}
		// the sheet of water on the sand: deeper and bluer near the sea, a thin bright film behind its edge, streaks of sky
		// riding along with it
		function sheet(x2, l8, seed) {
			var sh = SHr[x2], ly = l8 / 8, a = Math.max(0, Math.ceil(sh) - top), b = Math.min(rows - 1, Math.floor(ly) - top), span = Math.max(1, ly - sh), lr = ((ly) + 0.5 | 0), j2, f = 0, y2 = 0, pv = 0, tb;
			for (j2 = a * 480 + x2; a <= b; a++, j2 += 480) {
				if (zb[j2] !== Z_SAND) { continue; }
				y2 = a + top; f = (y2 - sh) / span + (PX.BAYER[(x2 & 3) | (y2 & 3) << 2] - 7.5) / 90;
				tb = f < 0.18 ? tDeep : ly - y2 < 2.5 ? tThin : f < 0.5 ? tSheet : tFilm;
				pv = PAT[(((x2 + ((y2 * 7) & 7)) >> 3) & 63) | (((y2 - lr + seed) & 63) << 6)];
				if (pv < 26 && ly - y2 > 3 && f > 0.15) { tb = tThin; }
				ib[j2] = tb[ib[j2]];
				// the sun glinting on the moving film
				if (pv > 250 && ((x2 * 7 + y2 * 3 + glintT) & 15) === 0) { ib[j2] = cFoam; }
			}
		}
		function drawLace(x2, mr, a255, seed) {
			var j2, pv, a = a255 / 255;
			for (j2 = -1; j2 <= 6; j2++) {
				pv = PAT[((x2 + j2 * 13) & 63) | (((seed + j2 * 5 + (x2 >> 6)) & 63) << 6)];
				if (pv < (j2 === 0 ? 230 : j2 === 2 ? 160 : j2 < 0 ? 60 : 70) * a) { dot(x2, mr - j2, j2 === 0 ? cFoam : cFoam2, Z_SAND); }
			}
		}
		// the wet sand the water leaves, drying slowly from its top edge back toward the sea
		function drawWet(dt) {
			var x2, D = 0, y0 = 0, y1 = 0, j2, by;
			for (x2 = 0; x2 < 480; x2++) {
				WET[x2] = Math.min(0.93, WET[x2] + DRY[x2] * dt);
				if (WET[x2] >= 0.929 || x2 < R.x0 || x2 >= R.x1) { continue; }
				D = DD[x2]; y0 = HZ + D / 0.93; y1 = HZ + D / WET[x2];
				col(x2, ((y0) + 0.5 | 0), ((y1 - 2) + 0.5 | 0), tWet, Z_SAND);
				// fresh, it still holds the sky in a band along its edge
				WA[x2] += dt;
				if (WA[x2] < 5) {
					for (j2 = 1; j2 <= 4; j2++) {
						by = ((y1 - 1 - j2) + 0.5 | 0) - top;
						if (by >= 0 && by < rows && zb[by * 480 + x2] === Z_SAND && PX.BAYER[(x2 & 3) | ((by + top) & 3) << 2] < (1 - WA[x2] / 5) * (13 - j2 * 2.5)) { ib[by * 480 + x2] = tSheen[ib[by * 480 + x2]]; }
					}
				}
				// a dithered edge two rows deep
				for (j2 = 1; j2 <= 2; j2++) {
					by = ((y1 - 2 + j2) + 0.5 | 0) - top;
					if (by < 0 || by >= rows) { continue; }
					if (zb[by * 480 + x2] === Z_SAND && PX.BAYER[(x2 & 3) | ((by + top) & 3) << 2] < (j2 === 1 ? 10 : 5)) { ib[by * 480 + x2] = tWet[ib[by * 480 + x2]]; }
				}
			}
		}

		// ---- a soft shadow blob (a cloud's shadow): mapped through a table, its rim dithered
		function blob(cx, cy, rx, ry, tb, zMin) {
			var y2, dy = 0, hw = 0, xa, xb, x2, by, j2, dd = 0, e = 0;
			for (y2 = Math.ceil(cy - ry); y2 <= Math.floor(cy + ry); y2++) {
				by = y2 - top; if (by < 0 || by >= rows) { continue; }
				dy = (y2 + 0.5 - cy) / ry; if (dy <= -1 || dy >= 1) { continue; }
				hw = rx * Math.sqrt(1 - dy * dy); xa = Math.max(R.x0, Math.ceil(cx - hw)); xb = Math.min(R.x1 - 1, Math.floor(cx + hw));
				for (x2 = xa, j2 = by * 480 + xa; x2 <= xb; x2++, j2++) {
					if (zb[j2] < zMin) { continue; }
					e = (x2 + 0.5 - cx) / rx; dd = e * e + dy * dy;
					if (dd > 0.6 && PX.BAYER[(x2 & 3) | (y2 & 3) << 2] >= (1 - dd) / 0.4 * 16) { continue; }
					ib[j2] = tb[ib[j2]];
				}
			}
		}
		var wind = FX.wind(R, { base: 0.25, gust: 0.8, speed: 0.8 });
		var flock = FX.flock(R, { col: 0x5a6a80, y0: 14, y1: 60, z: Z_CLOUD, every: [24, 50], n: [3, 6], speed: 14 });
		var glints = FX.ripples(R, { x0: 0, x1: 470, y0: HZ + 2, y1: 160, z: Z_SEA, n: 90, cols: [0xe8fbff, 0x9fe0f0, 0x1b5594], near: 7, speed: 0.9 });
		var gl = [], gx, gy;
		for (k = 0; k < 90; k++) { gx = Math.pow(r(), 1.4) * 330; gy = HZ + 2 + Math.pow(r(), 1.5) * 40; if (gy < SHr[gx | 0] - 6) { gl.push([Math.round(gx), Math.round(gy)]); } }
		var glitter = FX.twinkle(R, gl, { cols: [0xbfeaf8, 0xffffff], speed: 2.6, rest: 0.55, z: Z_SEA });
		var rings = FX.rings(R, { col: 0xe4f6f4, z: Z_SEA, flat: 0.25 });
		var tCloud = R.table(function (c) { return mix(PX.mul(c, 0xb8c8dc), c, 0.25); });
		var tBirdRef = R.table(function (c) { return mix(c, 0xb8b0a0, 0.62); }), tShadow = R.table(function (c) { return PX.mul(c, 0xc0b4b8); });
		var cFr = [R.col(0xf8eedc), R.col(0xe4524a), R.col(0xd2c2ae)], cFlag = [R.col(0xe4524a), R.col(0xffffff)], cPole = R.col(0x8a6a4a);
		// The sanderling works the edge of the water: it runs down after a wave as it slides back, pecks, and runs back up
		// ahead of the next one. y is the row its feet are on.
		var bird = { x: 196, y: 180, st: 0, tm: 0, face: 1, stride: 0, pk: 0, n: 0, last: 0 };
		var BST_PECK = 0, BST_FLEE = 1, BST_FOLLOW = 2, BST_LOOK = 3;
		// the prints its feet leave in the wet sand, until a wave smooths them away
		var prints = [], np = 0;
		for (k = 0; k < 48; k++) { prints.push({ on: false, x: 0, y: 0 }); }
		var cPrint = R.col(0xa48a68), flagPh = 0;
		var crab = { st: 0, tm: 0, wait: 9 + r() * 8, x: 424, y: 214, dir: -1, go: 0 };
		var feet = [{ lean: 1, curl: 0, wait: 6 + r() * 6, hold: 0, touch: 9 }, { lean: 1, curl: 0, wait: 10 + r() * 8, hold: 0, touch: 9 }];
		// the end of the towel soaks up the water that reaches it, and dries
		var towelWet = 0, tTowelWet = R.table(function (c) { return PX.mul(c, 0xc4b0b0); });
		// someone walking a dog along the far shore, once in a long while
		var walk = { wait: 40 + r() * 40, t: -1, x: 0, dir: -1, pause: 0, dx: 0 }, oWalk = { z: Z_SAND, flip: false }, oDog = { z: Z_SAND, flip: false };
		var gull = { on: false, wait: 12 + r() * 10, x: 0, y: 0, v: 0, p: 0 };
		var boat = { x: 150 }, dol = { wait: 50 + r() * 40, t: -1, x: 0, y: 0, ring: [-1, -1, -1] }, shadow = { wait: 30 + r() * 20, x: -200, y: 0, v: 0 };
		var oFoot = { z: Z_FOOT }, oCloud = { z: Z_CLOUD }, oBird = { z: Z_PROP, flip: false }, oBirdR = { z: Z_SAND, flip: false, table: null }, oCrab = { z: Z_PROP }, oGull = { z: Z_CLOUD, flip: false }, oDol = { z: Z_SEA };
		oBirdR.table = tBirdRef;
		var birdRef = {};
		for (k in S.bird) { if (S.bird.hasOwnProperty(k)) { birdRef[k] = flipV(S.bird[k]); } }
		function flipV(s) { var q = new Uint8Array(s.q.length), y2, x2; for (y2 = 0; y2 < s.h; y2++) { for (x2 = 0; x2 < s.w; x2++) { q[(s.h - 1 - y2) * s.w + x2] = s.q[y2 * s.w + x2]; } } return { w: s.w, h: s.h, x: s.x, y: s.y, q: q }; }
		function water(x2) { x2 = clamp(Math.round(x2), 0, 479); return Math.max(SHr[x2], lipAt[x2]); }
		function birdStep(dt) {
			var b = bird, wr = water(b.x), gap = 4 + (wr - HZ) * 0.05, sp, want, lo, hi;
			b.tm += dt;
			if (b.st === BST_FLEE) {
				// the water is on its heels: run up the beach until there is room
				want = wr + gap + 5; sp = 30 + (b.y - HZ) * 0.12;
				b.y = Math.min(want, b.y + sp * dt); b.x += b.face * 9 * dt;
				if (b.y >= want - 0.5 && b.tm > 0.3) { b.st = BST_LOOK; b.tm = 0; }
			} else if (b.st === BST_FOLLOW) {
				// chase the water down as it slides back
				want = wr + gap; sp = 22 + (b.y - HZ) * 0.08;
				b.y = Math.max(want, b.y - sp * dt); b.x += b.face * 7 * dt;
				if (b.y <= want + 0.5) { b.st = BST_PECK; b.tm = 0; b.n = 2 + ((r() * 4) | 0); }
			} else {
				if (wr > b.y - 2) { b.st = BST_FLEE; b.tm = 0; if (r() < 0.4) { b.face = -b.face; } }
				else if (b.y > wr + gap + 7 && wr < b.last - 0.02 && b.tm > 0.25) { b.st = BST_FOLLOW; b.tm = 0; if (r() < 0.3) { b.face = -b.face; } }
				else if (b.y > wr + gap + 16 && b.tm > 2.5) { b.st = BST_FOLLOW; b.tm = 0; }
			}
			// its stretch of the beach, kept inside the columns on show (a narrow frame gets the middle of what it shows)
			lo = Math.max(120, R.x0 + 12); hi = Math.min(252, R.x1 - 12);
			if (lo > hi) { lo = Math.min(R.x0 + 8, (R.x0 + R.x1) >> 1); hi = Math.max(R.x1 - 8, lo); }
			if (b.x < lo) { b.x = lo; b.face = 1; } else if (b.x > hi) { b.x = hi; b.face = -1; }
			b.last = wr;
		}
		function birdPose() {
			var b = bird, ph;
			if (b.st === BST_FLEE || b.st === BST_FOLLOW) { return BIRD_RUN[Math.floor(b.stride / 2)]; }
			if (b.st === BST_LOOK) { if (b.tm > 0.9) { b.st = BST_PECK; b.tm = 0; b.n = 1 + ((r() * 3) | 0); } return "look"; }
			// pecking: a quick jab or two, a pause, again
			ph = b.tm % 1.1;
			if (ph < 0.12) { return "peck1"; }
			if (ph < 0.32) { return "peck2"; }
			if (ph < 0.42) { return "peck1"; }
			return "stand";
		}
		function crabStep(dt) {
			var c = crab;
			c.tm += dt;
			if (c.st === 0) { c.wait -= dt; if (c.wait < 0) { c.st = 1; c.tm = 0; } return null; }
			if (c.st === 1) { if (c.tm > 1.6) { c.st = 2; c.tm = 0; c.go = 2 + r() * 2; c.dir = r() < 0.5 ? -1 : 1; } return S.crab.peek; }
			if (c.st === 2) {
				// out, sidling one way with stops, claws up now and then
				if (c.tm < c.go) { c.x += c.dir * 7 * dt; return Math.floor(c.tm * 10) % 2 ? S.crab.a : S.crab.b; }
				if (c.tm < c.go + 1.4) { return c.tm - c.go > 0.4 && c.tm - c.go < 1.1 ? S.crab.up : S.crab.a; }
				if (Math.abs(c.x - 424) < 1 || r() < 0.5) { c.st = 3; c.tm = 0; } else { c.tm = 0; c.go = 1 + r() * 1.5; c.dir = c.x > 424 ? -1 : 1; }
				return S.crab.a;
			}
			// back to the hole, then down it
			if (Math.abs(c.x - 424) > 0.6) { c.x += clamp(424 - c.x, -10 * dt, 10 * dt); return Math.floor(c.tm * 12) % 2 ? S.crab.a : S.crab.b; }
			c.x = 424; c.st = 0; c.wait = 18 + r() * 20;
			return null;
		}
		// the sailboat: rows above the horizon go behind the far coast, rows on the water are part of the sea
		function boatDraw(sp, x0, y0) {
			var sx, sy, v, i2, by, z, q = sp.q;
			if (x0 + sp.w <= R.x0 || x0 >= R.x1) { return; }
			for (sy = 0; sy < sp.h; sy++) {
				by = y0 + sy - top; if (by < 0 || by >= rows) { continue; }
				z = y0 + sy >= HZ ? Z_SEA : Z_FAR - 1;
				for (sx = 0; sx < sp.w; sx++) {
					v = q[sy * sp.w + sx]; if (!v || x0 + sx < 0 || x0 + sx > 479) { continue; }
					i2 = by * 480 + x0 + sx; if (zb[i2] <= z) { ib[i2] = v; }
				}
			}
		}
		// draw a sprite only if some of it is in the columns on show
		function spr(sp, x2, y2, o) { if (x2 + sp.w > R.x0 && x2 < R.x1) { R.spr(sp, x2, y2, o); } }
		function skyLife(dt, t) {
			var k2 = 0, f, a = 0;
			for (k2 = 0; k2 < S.clouds.length; k2++) {
				f = S.clouds[k2]; f.x += f.v * dt; if (f.x > 520) { f.x = -70; }
				spr(f.s, f.x, f.y, oCloud);
			}
			flock.draw(dt);
			// a gull crossing now and then, flapping and gliding
			if (!gull.on) { gull.wait -= dt; if (gull.wait < 0 && R.life > 0) { gull.on = true; gull.v = r() < 0.5 ? 13 : -13; gull.x = gull.v > 0 ? -20 : 500; gull.y = 20 + r() * 40; gull.p = 0; } }
			else {
				gull.p += dt; gull.x += gull.v * dt; gull.y += Math.sin(gull.p * 0.7) * 3 * dt;
				a = Math.sin(gull.p * 0.45) > 0.2 ? Math.floor(gull.p * 5) % 4 : 1;
				oGull.flip = gull.v < 0;
				spr(S.gull[a === 3 ? 1 : a], gull.x, gull.y, oGull);
				if (gull.v > 0 ? gull.x > 500 : gull.x < -20) { gull.on = false; gull.wait = 25 + r() * 30; }
			}
			// the sailboat creeping along the horizon
			boat.x += dt * 0.45; if (boat.x > 368) { boat.x = -10; }
			boatDraw(S.boat, Math.round(boat.x), HZ - 9 + (Math.sin(t * 0.9) > 0.85 ? 1 : 0));
			glints.draw(dt); glitter.draw(dt);
		}
		function dolphins(dt) {
			var j = 0, k2 = 0, a = 0, x2 = 0;
			// dolphins far out, once in a long while: two leaps each, a ring as each one goes in
			if (dol.t < 0) { dol.wait -= dt; if (dol.wait < 0 && R.life > 0) { dol.t = 0; dol.x = 70 + r() * 220; dol.y = HZ + 9 + r() * 8; dol.ring[0] = dol.ring[1] = dol.ring[2] = -1; } }
			else {
				dol.t += dt;
				for (j = 0; j < 3; j++) {
					a = dol.t - j * 0.9;
					if (a < 0 || a >= 5.2) { continue; }
					k2 = Math.floor(a / 2.6);
					if (a - k2 * 2.6 >= 0.35 && dol.ring[j] !== k2) { dol.ring[j] = k2; rings.add(dol.x + j * 13 + dol.t * 5, dol.y, 5, 1.2); }
				}
			}
			rings.draw(dt);
			if (dol.t >= 0) {
				for (j = 0; j < 3; j++) {
					a = dol.t - j * 0.9;
					if (a < 0 || a >= 5.2) { continue; }
					a = a % 2.6; x2 = dol.x + j * 13 + dol.t * 5;
					if (a < 0.35) { spr(S.dolphin[0], x2, dol.y - 2, oDol); }
					else if (a < 0.9) { spr(S.dolphin[1], x2 - 2, dol.y - 3, oDol); }
					else if (a < 1.2) { spr(S.dolphin[2], x2 + 3, dol.y - 2, oDol); }
				}
				if (dol.t > 7.5) { dol.t = -1; dol.wait = 70 + r() * 60; }
			}
		}
		function walkStep(dt) {
			if (walk.t < 0) { walk.wait -= dt; if (walk.wait < 0 && R.life > 0) { walk.t = 0; walk.x = 488; walk.dir = -1; walk.pause = 0; } }
			else {
				walk.t += dt;
				if (walk.pause > 0) { walk.pause -= dt; if (walk.pause <= 0) { walk.dir = 1; } }
				else { walk.x += walk.dir * 3.2 * dt; if (walk.dir < 0 && walk.x < 392) { walk.pause = 6 + r() * 4; } }
				walk.dx = (walk.pause > 0 ? -10 - Math.sin(walk.t * 1.3) * 6 : walk.dir * (7 + Math.sin(walk.t * 0.9) * 4));
				if (walk.dir > 0 && walk.x > 492) { walk.t = -1; walk.wait = 110 + r() * 80; }
			}
		}
		function wavesStep(dt, t) {
			var k2 = 0, W;
			// the waves: a big one every 9 to 12 s, a small lap between, and every 40 to 55 s one that reaches your feet
			glintT = Math.floor(t * 9);
			nextWave -= dt; toesIn -= dt;
			if (nextWave <= 0 && freeSlot()) {
				count++;
				if (count % 2) { if (toesIn <= 0) { spawn(0.72, true); toesIn = 38 + r() * 16; } else { spawn(0.22 + r() * 0.3, false); } nextWave = 4.6 + r() * 1.4; }
				else { spawn(0.07 + r() * 0.1, false); nextWave = 4 + r() * 1.2; }
			}
			for (x = 0; x < 480; x++) { lipAt[x] = 0; }
			drawWet(dt);
			for (k2 = 0; k2 < waves.length; k2++) {
				W = waves[k2];
				if (!W.on) { continue; }
				W.t += dt;
				if (W.t > W.end) { W.on = false; continue; }
				drawWave(W, dt);
			}
		}
		function walkDraw() {
			var y2 = 0, a = 0;
			// someone walking a dog along the far shore: drawn over the water at their feet
			if (walk.t >= 0) {
				y2 = HZ + DD[clamp(Math.round(walk.x), 0, 479)] / 0.86;
				oWalk.flip = walk.dir > 0; oDog.flip = walk.dir > 0;
				spr(S.walker[walk.pause > 0 ? 0 : Math.floor(walk.t * 3) % 2], Math.round(walk.x) - 1, Math.round(y2) - 8, oWalk);
				// the dog runs ahead, to the water's edge and back
				a = clamp(Math.round(walk.x + walk.dx), 0, 479);
				spr(S.dog[Math.floor(walk.t * 6) % 2], Math.round(walk.x + walk.dx) - 2, Math.round(HZ + DD[a] / (walk.pause > 0 ? 0.97 : 0.9)) - 3, oDog);
			}
		}
		function birdLife(dt) {
			var pose, bx, by, x2, f, j, dx = bird.x, dy = bird.y, lastFoot = Math.floor(bird.stride / 4);
			// the sanderling, its shadow and, on wet sand, its reflection
			birdStep(dt);
			dx = bird.x - dx; dy = bird.y - dy;
			bird.stride = (bird.stride + Math.sqrt(dx * dx + dy * dy)) % 8;
			pose = birdPose();
			bx = Math.round(bird.x) - 7; by = Math.round(bird.y) + 1 - S.bird[pose].h;
			oBird.flip = bird.face < 0; oBirdR.flip = oBird.flip;
			x2 = clamp(Math.round(bird.x), 0, 479);
			if (bird.y < HZ + DD[x2] / WET[x2] + 1 || bird.y < lipAt[x2] + 1) { spr(birdRef[pose], bx, by + S.bird[pose].h, oBirdR); }
			if (Math.floor(bird.stride / 4) !== lastFoot && bird.y < HZ + DD[x2] / WET[x2] - 1) {
				f = prints[np]; np = (np + 1) % prints.length; f.on = true;
				f.x = Math.round(bird.x) + (lastFoot ? 3 : -2) * bird.face; f.y = Math.round(bird.y);
			}
			for (j = 0; j < prints.length; j++) {
				f = prints[j];
				if (!f.on) { continue; }
				if (lipAt[f.x] > f.y - 1) { f.on = false; continue; }
				dot(f.x, f.y, cPrint, Z_SAND); dot(f.x + 1, f.y, cPrint, Z_SAND);
			}
			blob(bird.x + 2, bird.y + 0.5, 4, 1, tShadow, Z_SAND);
			spr(S.bird[pose], bx, by, oBird);
		}
		function crabLife(dt) {
			var sp;
			// the crab
			sp = crabStep(dt);
			if (sp) {
				if (sp !== S.crab.peek) { blob(crab.x + 1, crab.y + 1, 6, 1.2, tShadow, Z_SAND); }
				spr(sp, Math.round(crab.x) - 6, sp === S.crab.peek ? 212 : Math.round(crab.y) - 6, oCrab);
			}
		}
		function breeze(dt, t) {
			var j = 0, x2 = 0, a = 0, fs = 0;
			// the towel's fringe and the castle's flag in the breeze
			for (j = 0; j < S.fringe.length; j++) {
				x2 = S.fringe[j]; a = wind.at(x2) + Math.sin(t * 5 + j) * 0.3;
				R.line(x2, TEND - 1, x2 + Math.round(a * 1.6), TEND - 3 - (j % 3 === 0 ? 1 : 0) + (a > 0.6 ? 1 : 0), cFr[j % 2 ? 0 : 2], Z_TOWEL);
			}
			a = wind.at(S.flag[0]);
			flagPh = (flagPh + dt * (4 + a * 4)) % 3;
			fs = Math.floor(flagPh);
			R.rect(S.flag[0], S.flag[1], 3 + (fs === 1 ? 1 : 0), 1, cFlag[0], Z_PROP); R.rect(S.flag[0], S.flag[1] + 1, 3 - (fs === 2 ? 1 : 0), 1, cFlag[fs ? 1 : 0], Z_PROP);
		}
		function feetLife(dt, t) {
			var j = 0, f, a = 0, x2 = 0, y2 = 0;
			// your feet: they rock now and then, and the toes curl when the water gets to them
			for (j = 0; j < 2; j++) {
				f = feet[j];
				a = 0;
				for (x2 = ANK[j][0] - 14; x2 <= ANK[j][0] + 14; x2 += 4) { if (lipAt[x2] > ANK[j][1] - 5) { a = 1; } }
				if (a) { if (f.curl <= 0) { f.lean = j ? 2 : 0; f.hold = 2.5; } if (f.touch > 1.5) { f.touch = 0; } f.curl = 2.2; towelWet = 1; }
				f.touch += dt;
				// a collar of foam where the water meets the heel
				if (a || f.touch < 1.2) {
					for (x2 = ANK[j][0] - 15; x2 <= ANK[j][0] + 15; x2++) {
						y2 = ANK[j][1] - 1 - Math.round(Math.sqrt(Math.max(0, 1 - (x2 - ANK[j][0]) * (x2 - ANK[j][0]) / 225)) * 3);
						if (PAT[(x2 & 63) | (((y2 + Math.floor(t * 6)) & 63) << 6)] < (a ? 170 : 170 * (1 - f.touch / 1.2))) { dot(x2, y2, cFoam, Z_SAND); dot(x2, y2 + 1, cFoam2, Z_SAND); }
					}
				}
				f.curl -= dt;
				f.wait -= dt;
				if (f.hold > 0) { f.hold -= dt; if (f.hold <= 0) { f.lean = 1; } }
				else if (f.wait < 0) { f.lean = r() < 0.5 ? 0 : 2; f.hold = 1.5 + r() * 2.5; f.wait = 8 + r() * 10; }
			}
			if (towelWet > 0) {
				towelWet = Math.max(0, towelWet - dt / 30);
				for (x2 = Math.ceil(towelL(TEND)); x2 < towelR(TEND); x2++) {
					for (j = 0; j < 4; j++) {
						y2 = TEND + j - top;
						if (zb[y2 * 480 + x2] === Z_TOWEL && PX.BAYER[(x2 & 3) | ((y2 + top) & 3) << 2] < towelWet * (16 - j * 4 - (hash(x2 >> 2, 1, 9) * 6))) { ib[y2 * 480 + x2] = tTowelWet[ib[y2 * 480 + x2]]; }
					}
				}
			}
			for (j = 0; j < 2; j++) { f = feet[j]; spr(S.foot[j][f.lean * 2 + (f.curl > 0 ? 1 : 0)], ANK[j][0] - FAX, ANK[j][1] - FAY, oFoot); }
		}
		function cloudShadow(dt) {
			// a cloud's shadow crossing the beach now and then
			if (shadow.v === 0) { shadow.wait -= dt; if (shadow.wait < 0) { shadow.v = 9 + r() * 4; shadow.x = -90; shadow.y = 150 + r() * 50; } }
			else {
				shadow.x += shadow.v * dt;
				blob(shadow.x, shadow.y, 80 + (shadow.y - 150) * 0.6, 12 + (shadow.y - 150) * 0.2, tCloud, Z_SEA);
				if (shadow.x > 600) { shadow.v = 0; shadow.wait = 45 + r() * 35; }
			}
		}
		return function (dt, t) {
			wind.step(dt);
			skyLife(dt, t); dolphins(dt); walkStep(dt);
			wavesStep(dt, t); walkDraw();
			birdLife(dt); crabLife(dt); breeze(dt, t); feetLife(dt, t); cloudShadow(dt);
		};
	}

	PX.scene({
		id: "beach", name: "Five More Minutes", bg: 0x3b97d6, focus: [0.56, 0.5], tall: 0.6,
		palette: { keys: [0xffffff, 0xe4524a, 0xf4bf38, 0xdc9270, 0xf6bf94, 0xa8605c, NAIL, 0x2c4a7c, 0x33adc4, 0xe4f6f4, 0xb8dee0, 0xc8e6d8, 0xb0dcd0, 0x9cd2ca, 0xe0f2e8, 0xd2bc96, 0xbea47e, 0xa88e6a, 0xb49a74, 0xc6ae88], size: 72 },
		paint: [sky, far, sea, sandRows(90, 180), sandRows(180, 300), sandRows(300, 9999), dune, props, towel, legs, sprites],
		start: start
	});
})();
