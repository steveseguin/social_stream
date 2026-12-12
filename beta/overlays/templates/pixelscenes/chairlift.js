/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: The Last Chairlift. A foggy winter afternoon at the bottom station of an old chairlift. Empty red chairs
   come down out of the fog, swing round the bullwheel and go back up into it; a fox trots across the snow under the
   cable, stops to look up at a chair and goes on; the attendant pours tea in the hut. Keep this Chrome 80 friendly and
   ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp;

	// The view is a real perspective: a camera F pixels deep, looking level, its eye on row HY. Positions are in metres:
	// x to the right, y up from the eye, z away from us.
	var F = 300, HX = 240, HY = 168;
	// everything goes toward the fog colour with distance
	var FOG = 0xebe8f0, FZ0 = 16, FZD = 38;
	// The lift line: the bullwheel's centre W, the line running up the mountain along D, LAT straight across it (level),
	// DN along it (level). HALF: half the gap between the two strands (the bullwheel's radius). CAB: the cable's height
	// over the snow. GROUND: the snow at the station, below the eye.
	var W = [8.2, 5.4, 25], D = [-0.5, 0.3, 0.81], LAT = [0.851, 0, 0.525], DN = [-0.525, 0, 0.851];
	var HALF = 1.5, CAB = 7.4, GROUND = -2.2, TOWERS = [0, 34, 84, 140, 210, 290, 380], SAG = 0.016;
	var CHH = 2.5, NCH = 64, SPEED = 1.15, DMAX = 380, ARC = Math.PI * 1.5, LOOP = 2 * 380 + Math.PI * 1.5;
	// the hut (screen rows and columns) and the fox's path
	var HUT = { x0: 386, x1: 450, y0: 159, gy: 199, peak: 126 }, FOXY = 226;

	function fogz(z) { return clamp(1 - Math.exp(-(z - FZ0) / FZD), 0, 1); }
	function fogc(c, f) { return mix(c, FOG, f); }
	// depth for the kit's depth test: nearer is larger
	function zq(z) { return clamp(Math.round(232 - 38 * Math.log(Math.max(1, z))), 2, 250); }
	function sx(x, z) { return HX + F * x / z; }
	function sy(y, z) { return HY - F * y / z; }
	// how far the cable hangs below the straight line between its supports, d metres up the line
	function sag(d) {
		var k, a, b, s;
		for (k = 0; k < TOWERS.length - 1; k++) {
			a = TOWERS[k]; b = TOWERS[k + 1];
			if (d >= a && d <= b) { s = (d - a) / (b - a); return 4 * SAG * (b - a) * s * (1 - s); }
		}
		return 0;
	}
	// a point d metres up the line and l metres across it (negative: our side), h metres above the cable -> out [x, y, z]
	function onLine(d, l, h, out) {
		out[0] = W[0] + d * D[0] + l * LAT[0]; out[1] = W[1] + d * D[1] + h; out[2] = W[2] + d * D[2] + l * LAT[2];
		return out;
	}

	// ------------------------------------------------------------------ sky
	function sky(P, S) {
		P.z = 0;
		A.sky(P, [[0, 0xcdc9da], [0.35, 0xdad6e4], [0.7, 0xe5e2ec], [1, FOG]], 150, 0xb4b0c8);
		P.rect(0, 150, 480, P.bot - 150, FOG);
		// the low sun, a pale disc behind the fog
		P.glow(214, 40, 150, 100, 0xfff2dc, 0.2, 1.5);
		P.glow(214, 40, 40, 34, 0xfff6e8, 0.3, 1.3);
		P.circle(214, 40, 9.5, 0xfaf5ec);
		// when the fog thins, the sun's glow spreads (a light the scene raises now and then)
		S.sun = P.light({ levels: 6, fn: function (c, a) { return mix(c, 0xfff6e6, a * 0.55); } }, function (Q) {
			Q.glow(214, 40, 150, 110, 0xffffff, 0.75, 1.6); Q.glow(214, 40, 26, 24, 0xffffff, 1, 1.2);
		});
		// the high summit with its head out of the fog (a tall frame shows all of it), then a lower range, very faint
		P.z = 1;
		P.dith = PX.SOFT;
		P.poly([282, 92, 330, 6, 352, -52, 366, -74, 374, -66, 392, -40, 418, 2, 470, 92], function (px, py) {
			var spine = 366 + (py + 74) * 0.32, n = fbm(px / 7, py / 9, 2, 8), c;
			c = px + 0.5 < spine + (n - 0.5) * 8 ? 0xe2dfea : 0xcac5d9;
			if (px > spine && n > 0.62 && ((py + px * 0.6) % 9) < 3) { c = 0xb9b3cb; }
			if (px < spine && n < 0.3 && ((py - px * 0.5) % 11) < 2) { c = 0xd2cedf; }
			return mix(c, FOG, clamp((py + 20) / 90, 0, 1) * 0.9);
		});
		P.dith = 0;
		A.ridge(P, { y: 104, amp: 58, len: 96, seed: 6, lit: 0xdbd7e5, shade: 0xc8c3d8, mid: 0xd2cedf, bottom: 110, light: 0, snow: { depth: 34, lit: 0xe7e4ee, shade: 0xcfcadc } });
		P.wash(0, 56, 480, 56, FOG, 0, 1);
	}

	// ------------------------------------------------------------------ a fir loaded with snow, standing on (x, by), h tall,
	// faded toward the fog by f: tiers of drooping boughs, each with a dark underside and pillows of snow along its top
	// mist: how much extra fog lies round the foot of the tree (0..1); the lower part of the tree fades into it
	function fir(P, x, by, h, f, seed, mist) {
		var r = PX.rng(seed), w = h * (0.3 + r() * 0.16), n, top, i, tiers = [], t1, yB, yT, hw, fine = f < 0.4 && h > 26, load = 0.7 + r() * 0.5, mtop, mk = mist || 0;
		var cD = 0x132530, cM = 0x203a3d, cL = 0x33544f, s0 = 0xb3abd0, s1 = 0xe2dfec, s2 = 0xffffff;
		x = Math.round(x) + 0.5; by = Math.round(by); top = by - h; mtop = by - h * 0.55;
		function fo(c, py) { var m = py > mtop ? Math.pow((py - mtop) / (by - mtop), 1.4) * mk : 0; return mix(c, FOG, f + (1 - f) * m); }
		if (h < 7) {
			P.poly([x, top - 0.5, x + w / 2 + 0.6, by + 0.5, x - w / 2 - 0.6, by + 0.5], function (px, py) { return fo((py + 0.5 - top) / h < 0.45 ? (px < x ? s1 : s0) : cM, py); });
			return;
		}
		n = clamp(Math.round(h / (fine ? 6 : 7.5)), 3, 16);
		for (i = 0; i < n; i++) {
			t1 = (i + 1) / n; yB = top + h * Math.pow(t1, 0.95); yT = i ? top + h * Math.pow(i / n, 0.95) - h / n * 0.6 : top;
			hw = Math.max(1.5, w / 2 * Math.pow(t1, 0.8) * (0.78 + r() * 0.42));
			tiers.push([yT, yB, hw]);
		}
		for (i = n - 1; i >= 0; i--) { tier(tiers[i][0], tiers[i][1], tiers[i][2], i); }
		function tier(yT, yB, hw, i) {
			var th = yB - yT, droop = Math.min(2.5, th * 0.3), pts = [x, yT], q, m = Math.max(2, Math.round(hw / 2.6)), up = Math.max(1, Math.round(th * 0.26)), k, K, side, tt, ex, ey, rx, ry, pts2 = [], j, sl = (0.36 + r() * 0.12) * load;
			pts.push(x + hw * 0.5, yT + th * 0.5, x + hw, yB + droop);
			for (q = 1; q < m; q++) { pts.push(x + hw - 2 * hw * q / m, yB + (q % 2 ? -Math.min(1.5, th * 0.2) : 0.4)); }
			pts.push(x - hw, yB + droop, x - hw * 0.5, yT + th * 0.5);
			if (!fine) {
				// far and misty: a cap of snow over a dark skirt, nothing finer
				P.poly(pts, function (px, py) {
					var u = (px + 0.5 - x) / hw, dd = (py + 0.5 - yT - th * Math.abs(u) * 0.9) / th;
					return fo(dd < sl - u * 0.1 ? (u < 0.1 ? s1 : s0) : dd > 0.62 ? cD : (u < -0.3 ? cM : cD), py);
				});
				return;
			}
			P.poly(pts, function (px, py) { return fo(cD, py); });
			// the needles above the dark underside, lit on the left
			for (j = 0; j < pts.length; j += 2) { pts2.push(x + (pts[j] - x) * 0.92, pts[j + 1] - up); }
			P.poly(pts2, function (px, py) { return fo(px + 0.5 < x - hw * 0.3 ? cL : px + 0.5 > x + hw * 0.35 ? cD : cM, py); });
			// pillows of snow along both slopes and on the tips
			K = Math.max(1, Math.round(hw / 3.4));
			for (side = -1; side <= 1; side += 2) {
				for (k = 0; k < K; k++) {
					if (r() > load) { continue; }
					tt = (k + 0.75) / K;
					ex = x + side * hw * tt * 0.92; ey = yT + th * tt * 0.86 - th * 0.08;
					rx = Math.max(1.1, th * 0.28 + hw * 0.1) * (0.8 + r() * 0.4); ry = Math.max(0.9, th * 0.2 + 0.3);
					pillow(ex, ey, rx, ry, side);
				}
			}
			pillow(x, yT + th * 0.18, Math.max(1, th * 0.24 + 0.3), Math.max(0.9, th * 0.2), -1);
		}
		function pillow(ex, ey, rx, ry, side) {
			P.ellipse(ex, ey, rx, ry, function (px, py) {
				var v = (py + 0.5 - (ey - ry)) / (2 * ry), u = (px + 0.5 - ex) / rx;
				if (v > 0.66) { return fo(s0, py); }
				if (side < 0) { return fo(v < 0.45 && u < 0.4 ? s2 : s1, py); }
				return fo(v < 0.35 && u < -0.2 ? s1 : (v < 0.5 ? s1 : s0), py);
			});
		}
	}

	// The near fir at the left edge: a dark trunk and long boughs drooping under their snow, with needles hanging below.
	function bigFir(P, x0, seed) {
		var r = PX.rng(seed), y, len, L, k, bough = [], top = P.top, bot = P.bot, i, n;
		// the trunk, lit faintly on its right edge by the fog
		L = P.layer();
		L.poly([x0 - 10, top - 2, x0 + 4, top - 2, x0 + 6, bot + 2, x0 - 12, bot + 2], 0x2b2229);
		L.lock = true;
		L.rect(x0 - 12, top, 20, bot - top, function (px, py) { var hh = hash(px, (py + px * 5) / 9 | 0, 4); return hh < 0.18 ? 0x3a2e34 : hh > 0.9 ? 0x1d171c : -1; });
		L.lock = false;
		L.edge(1, 0, 0x8a7c96, 0.7); L.edge(1, 0, 0x5c4e60, 0.4, 2);
		P.put(L);
		// boughs on the far side of the trunk first (paler, in a little fog), then the near ones: long and heavy at the top,
		// short and sparse lower down where the old tree has lost its lower branches
		bough = [[8, 70, 14, 0.24], [40, 52, 12, 0.24], [76, 62, 16, 0.24], [112, 40, 12, 0.24], [158, 30, 10, 0.3],
			[-6, 128, 34, 0], [22, 74, 22, 0], [52, 98, 30, 0], [90, 58, 22, 0], [126, 44, 16, 0], [176, 26, 12, 0], [214, 18, 8, 0]];
		for (y = -30; y > top - 20; y -= 30) { bough.push([y, 60 + r() * 50, 14 + r() * 10, 0]); }
		for (i = 0; i < bough.length; i++) { drawBough(P, x0, bough[i][0], bough[i][1], bough[i][2], bough[i][3], r); }
	}


	// a tall frame: the big fir's upper limbs reach in over the top-left, a heavy snow-laden mass; the paler ones behind
	// first, then the near ones, long at the top and shorter lower down
	function overheadFar(P) {
		var k, r = PX.rng(71), top = P.top, L, b = [[-4, 170, 28], [26, 128, 24], [56, 90, 20]];
		if (top >= -40) { return; }
		P.z = 226;
		// the shadowed body of needles behind the near boughs, ragged where it hangs down
		L = P.layer(170, top, 190, 140);
		L.rect(170, top, 190, 140, function (px, py) {
			var e = top + 100 - (px - 176) * 0.62 + Math.sin(px / 9) * 4 + Math.sin(px / 3.7) * 2 + (hash(px, 3, 21) < 0.4 ? hash(px, 5, 22) * 9 : 0), hh;
			if (py > e) { return -1; }
			hh = hash(px, (py / 4) | 0, 23);
			return hh < 0.2 ? fogc(0x24403f, 0.18) : hh > 0.9 ? fogc(0x0d1c24, 0.18) : fogc(0x152a31, 0.18);
		});
		L.edge(0, -1, fogc(0x2a4846, 0.2), 1, 2);
		P.put(L);
		P.z = 228;
		for (k = 0; k < b.length; k++) { drawBough(P, 186 + k * 3, top + b[k][0], b[k][1], b[k][2], 0.22, r); }
	}
	function overheadNear(P) {
		var k, r = PX.rng(73), b = [[-22, 232, 44], [-6, 206, 40], [12, 180, 36], [30, 152, 32], [48, 124, 28], [66, 98, 24], [84, 72, 20], [100, 50, 16], [116, 30, 10]];
		if (P.top >= -40) { return; }
		P.z = 230;
		for (k = 0; k < b.length; k++) { drawBough(P, 174 + (k % 2) * 5, P.top + b[k][0], b[k][1], b[k][2], 0, r); }
	}

	// the stove smoke: a steady column of puffs a little darker and bluer than the fog, so it reads against the fog
	// and the trees alike; a fixed set of puffs recycled in turn (nothing made while it runs)
	function smokeColumn(R, x, y, z) {
		var n = 15, life = 6.5, list = [], k, tA = R.tint(0x8e90b8, 0.55), tB = R.tint(0x8486ae, 0.7), r = R.rnd;
		for (k = 0; k < n; k++) { list.push({ a: k / n * life, vx: (r() - 0.5) * 1.6, s: 0.8 + r() * 0.4 }); }
		return {
			draw: function (dt) {
				var k, p, f, rad, lv;
				for (k = 0; k < n; k++) {
					p = list[k]; p.a += dt;
					if (p.a >= life) { p.a -= life; p.vx = (r() - 0.5) * 1.6; p.s = 0.8 + r() * 0.4; }
					f = p.a / life; rad = (1.6 + 4.4 * f) * p.s;
					lv = f < 0.06 ? f / 0.06 : f < 0.45 ? 1 : 1 - (f - 0.45) / 0.55;
					R.disc(x + (1.8 + p.vx) * p.a + Math.sin(p.a * 1.3 + p.s * 9) * 1.4 * f, y - 1 - 7 * p.a * (1 - f * 0.3), rad, rad * 0.85, f < 0.3 ? tB : tA, lv, z);
				}
			}
		};
	}

	// one bough from (x0, y0), len long, its tip droop lower; fg: how much fog is on it
	function drawBough(P, x0, y0, len, droop, fg, r) {
		var bx = x0 - 14, byy = Math.floor(y0 - 14), bw = Math.ceil(len + 30), bh = Math.ceil(droop + 44), FL = P.layer(bx, byy, bw, bh), SL, t, px2, py2, rx, ry, pts = [], q, wob = r() * 6, cur, thick = 0.75 + r() * 0.5;
		for (t = 0; t <= 1.0001; t += 0.04) { pts.push([x0 + 2 + len * t, y0 - 3 * Math.sin(t * 2.4) + droop * Math.pow(t, 1.7) + Math.sin(t * 7 + wob) * 1.1]); }
		// needles: a curtain of branchlets hanging from the bough, ragged at the bottom
		for (q = 0; q < pts.length; q++) {
			t = q / (pts.length - 1); px2 = pts[q][0]; py2 = pts[q][1];
			rx = (6 - t * 3.5) * thick; ry = (4.5 - t * 2.6) * thick;
			cur = (11 - t * 7) * thick * (0.75 + 0.35 * Math.sin(q * 1.3 + wob)) * (fg ? 0.7 : 1);
			FL.ellipse(px2, py2 + ry * 0.4, rx, ry, 1);
			FL.rect(px2 - rx * 0.7, py2, rx * 1.4, cur, 1);
			FL.ellipse(px2, py2 + cur, rx * 0.7, Math.max(1, ry * 0.6), 1);
			if (r() < 0.85) { FL.line(px2 + (r() - 0.5) * rx, py2 + cur, px2 + (r() - 0.5) * rx - 0.5, py2 + cur + 1.5 + r() * 4 * (1 - t * 0.5), 1); }
		}
		FL.lock = true;
		FL.rect(FL.ox, FL.oy, FL.w, FL.h, fogc(0x152a31, fg));
		// hanging branchlets: lighter strands down the curtain
		FL.rect(FL.ox, FL.oy, FL.w, FL.h, function (px, py) { var hh = hash(px, (py / 5) | 0, 13); return hh < 0.22 ? fogc(0x24403f, fg) : hh > 0.93 ? fogc(0x0d1c24, fg) : -1; });
		FL.lock = false;
		FL.edge(0, -1, fogc(0x2a4846, fg), 1, 2);
		FL.edge(-1, 0, fogc(0x3c5e56, fg), 0.6);
		P.put(FL);
		// the branch itself, where it shows
		P.curve([pts[0][0] - 2, pts[0][1] + 1, pts[6][0], pts[6][1] + 1, pts[14][0], pts[14][1] + 1], 0x2b2229, 1);
		// snow along the top, heavy near the trunk
		SL = P.layer(bx, byy, bw, bh);
		for (q = 1; q < pts.length; q++) {
			t = q / (pts.length - 1); if (r() < 0.1) { continue; }
			SL.ellipse(pts[q][0], pts[q][1] - 1.6, 5.4 - t * 2.6 + r(), 3.4 - t * 1.6 + Math.sin(t * 3.14) * 0.8, 1);
		}
		SL = A.solid(null, [fogc(0xb7afd2, fg), fogc(0xe8e5f0, fg), 0xffffff], function (Q) { Q.put(SL); }, { w: bw, h: bh, x: bx, y: byy, hi: 1, lo: 1, keep: true });
		SL.edge(0, 1, fogc(0x9d94bd, fg), 0.6);
		P.put(SL);
	}

	// ------------------------------------------------------------------ the ground: a flat apron round the station, then
	// the cleared slope of the lift line rising into the fog
	var NX = LAT[1] * D[2] - LAT[2] * D[1], NY = LAT[2] * D[0] - LAT[0] * D[2], NZ = LAT[0] * D[1] - LAT[1] * D[0];
	function groundZ(x, y) {
		// distance to the snow along the ray through pixel (x, y): the nearer of the apron and the slope
		var rx = (x + 0.5 - HX) / F, ry = -(y + 0.5 - HY) / F, ta = ry < 0 ? GROUND / ry : 1e9, tb, dn;
		dn = rx * NX + ry * NY + NZ;
		tb = Math.abs(dn) > 1e-6 ? (W[0] * NX + (W[1] - CAB) * NY + W[2] * NZ) / dn : 1e9;
		if (tb <= 0) { tb = 1e9; }
		return Math.min(ta, tb);
	}
	// the snow in two steps (far rows, then near rows and the tracks); S.gz keeps the depth each snow pixel was painted at
	function ground(P, S) {
		S.gz = new Uint8Array(P.w * P.h);
		// a mask of the pixels where the snow still shows (nothing nearer painted over it), for shadows on the snow
		S.groundMask = function () { var g = S.gz, m = new Uint8Array(g.length), k; for (k = 0; k < g.length; k++) { if (g[k] && P.zb[k] === g[k]) { m[k] = 255; } } return m; };
		groundRows(P, S.gz, 80, Math.round((80 + P.bot) / 2));
	}
	function groundNear(P, S) {
		var gz = S.gz, w = P.w, ox = P.ox, oy = P.oy, x, y, z, i;
		groundRows(P, gz, Math.round((80 + P.bot) / 2), P.bot);
		// a skier's tracks from earlier, down the slope and round onto the apron: marks on the snow, so they take the
		// snow's own depth (mist and shadows then treat them as snow)
		var a = [0, 0, 0], t, dd, ll, q;
		for (q = 0; q < 2; q++) {
			for (t = 0; t < 1; t += 0.002) {
				dd = 70 - t * 82; ll = -3 + Math.sin(t * 9) * 3.5 + t * 4 + q * 0.35;
				onLine(dd, ll, -CAB, a);
				if (dd < 0) { a[1] = GROUND; }
				z = a[2]; if (z < 8) { continue; }
				x = Math.round(sx(a[0], z)); y = Math.round(sy(a[1], z));
				if (x < 0 || x >= 480 || y < oy || y >= oy + P.h) { continue; }
				i = (y - oy) * w + x - ox; if (!gz[i]) { continue; }
				P.z = gz[i];
				P.px(x, y, fogc(0xc4bdd8, fogz(z) * 0.9));
			}
		}
	}
	function groundRows(P, gz, y0, y1) {
		var x, y, z, f, c, i, lx, lz, l, d, n, w = P.w, zb = P.zb, ox = P.ox, oy = P.oy, al;
		for (y = y0; y < y1; y++) {
			for (x = 0; x < 480; x++) {
				z = groundZ(x, y);
				if (z > 600) { continue; }
				// where on the snow this is: across (l) and up (d) the line
				lx = (x + 0.5 - HX) / F * z - W[0]; lz = z - W[2];
				l = lx * LAT[0] + lz * LAT[2]; d = lx * DN[0] + lz * DN[2];
				f = fogz(z);
				n = fbm(l / 7 + 3, d / 11, 2, 4);
				c = mix(0xfbfaf9, 0xdcd7e8, clamp((n - 0.5) * 3, 0, 1) * 0.8);
				// groomed corduroy up the cleared line, fading out up the slope
				al = Math.abs(l);
				if (d > 4 && al < 10 && (Math.floor(l / 0.45) % 3) === 0) { c = mix(c, 0xd6d1e4, clamp((z - 28) / 40, 0, 0.22)); }
				// the forest's edge throws a soft blue shade on the snow
				if (al > 10) { c = mix(c, 0xc6c0da, clamp((al - 10) / 7, 0, 0.55)); }
				c = fogc(c, f);
				P.px(x, y, c);
				i = (y - oy) * w + x - ox;
				zb[i] = gz[i] = zq(z);
			}
		}
	}

	// ------------------------------------------------------------------ the forest on both sides of the cleared line
	function forest(P, S) {
		var r = PX.rng(91), list = [], d, l, p = [0, 0, 0], h, z, x, by, side, step, dens;
		for (side = -1; side <= 1; side += 2) {
			for (d = side < 0 ? 16 : -16; d < 360; d += step) {
				step = 3.4 + d * 0.03;
				for (l = 12.5 + r() * 2; l < 90; l += 3.4 + r() * 3 + d * 0.015) {
					dens = fbm(l / 16 + side * 5, d / 22, 2, 17);
					if (r() > clamp((dens - 0.3) * 2.6, 0.05, 1) && l > 14) { continue; }
					onLine(d + (r() - 0.5) * step, side * l, -CAB, p);
					z = p[2];
					if (z < 9 || z > 260) { continue; }
					h = 8 + r() * 8;
					x = sx(p[0], z); by = sy(p[1], z);
					if (x < -60 || x > 540) { continue; }
					list.push([z, x, by, F * h / z, (r() * 100000) | 0]);
				}
			}
		}
		list.sort(function (a, b) { return b[0] - a[0]; });
		S.trees = list;
	}
	function forestPaint(a, b) {
		return function (P, S) {
			var k, t, n = S.trees.length, i0 = Math.floor(n * a), i1 = Math.floor(n * b);
			for (k = i0; k < i1; k++) {
				t = S.trees[k];
				P.z = zq(t[0]);
				fir(P, t[1], t[2], t[3], fogz(t[0]), t[4], clamp((t[0] - 18) / 40, 0.15, 0.8));
			}
		};
	}

	// ------------------------------------------------------------------ towers and cable
	function towers(P, S) {
		var k, d, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], e = [0, 0, 0], z, f, xa, ya, xb, yb, xc, yc, xe, ye, wd, col, lit, dk, sn;
		var zb = P.zb, W2 = P.w, OX = P.ox, OY = P.oy, H2 = P.h, clip = new Uint8Array(zb.length), bx0, bx1, by0, by1, i, x, y, zt;
		// paint order is not depth order: a tower or the cable is only painted where nothing nearer is there already
		function clipBox(x0, y0, x1, y1, zz, on) {
			x0 = Math.max(0, Math.floor(x0) - OX); x1 = Math.min(W2 - 1, Math.ceil(x1) - OX); y0 = Math.max(0, Math.floor(y0) - OY); y1 = Math.min(H2 - 1, Math.ceil(y1) - OY);
			for (y = y0; y <= y1; y++) { for (x = x0, i = y * W2 + x0; x <= x1; x++, i++) { clip[i] = on && zb[i] <= zz ? 255 : 0; } }
		}
		for (k = TOWERS.length - 1; k >= 1; k--) {
			d = TOWERS[k];
			onLine(d, 0, 0.6, a); onLine(d, 0, -CAB, b); onLine(d, -HALF - 0.2, 0.3, c); onLine(d, HALF + 0.2, 0.3, e);
			z = a[2]; f = fogz(z);
			if (f > 0.985) { continue; }
			P.z = zq(z);
			xa = sx(a[0], a[2]); ya = sy(a[1], a[2]); xb = sx(b[0], b[2]); yb = sy(b[1], b[2]);
			xc = sx(c[0], c[2]); yc = sy(c[1], c[2]); xe = sx(e[0], e[2]); ye = sy(e[1], e[2]);
			wd = Math.max(1, Math.round(F * 0.45 / z));
			col = fogc(0x465066, f); lit = fogc(0x8d96ac, f); dk = fogc(0x262c3c, f); sn = fogc(0xffffff, f);
			bx0 = Math.min(xa, xb, xc, xe) - wd * 3 - 3; bx1 = Math.max(xa, xb, xc, xe) + wd * 3 + 3; by0 = Math.min(ya, yc, ye) - 3; by1 = yb + wd + 3;
			clipBox(bx0, by0, bx1, by1, P.z, true); P.clip = clip;
			// the column, lit on the left, in a mound of snow
			P.rect(Math.round(xa - wd / 2), Math.round(ya), wd, Math.round(yb - ya) + 1, col);
			if (wd > 1) { P.rect(Math.round(xa - wd / 2), Math.round(ya), 1, Math.round(yb - ya) + 1, lit); }
			P.ellipse(xb + 0.5, yb + 0.5, wd * 2.2 + 1, Math.max(1, wd * 0.7), fogc(0xf4f2f7, f));
			// the crossarm with its sheave trains at both ends, snow along the top
			P.line(xc, yc, xe, ye, dk, Math.max(1, Math.round(F * 0.22 / z)));
			P.rect(Math.round(xc - wd * 1.5), Math.round(yc), wd * 3, Math.max(1, Math.round(wd * 0.8)), dk);
			P.rect(Math.round(xe - wd * 1.5), Math.round(ye), wd * 3, Math.max(1, Math.round(wd * 0.8)), dk);
			P.line(xc, yc - 1, xe, ye - 1, sn, 1);
			P.clip = null; clipBox(bx0, by0, bx1, by1, 0, false);
		}
		// the cable, both strands, with its sag; the chairs hang from the same numbers
		S.cable = [[], []];
		// the trees' soft shadows on the snow in front of them
		P.clip = S.groundMask();
		for (k = 0; k < S.trees.length; k++) {
			var tr = S.trees[k], vx, vy, vl, ln, tw;
			if (tr[0] > 60 || tr[2] < 150 || tr[1] < -30 || tr[1] > 510) { continue; }
			vx = tr[1] - 214; vy = Math.max(30, tr[2] - 110); vl = Math.sqrt(vx * vx + vy * vy); vx /= vl; vy /= vl;
			ln = tr[3] * 0.7; tw = tr[3] * 0.18;
			P.shade([tr[1] - tw, tr[2], tr[1] + tw, tr[2], tr[1] + vx * ln + tw * 0.6, tr[2] + vy * ln, tr[1] + vx * ln - tw * 0.6, tr[2] + vy * ln], 0xb0a7d0, 0.3 * (1 - fogz(tr[0])));
		}
		P.clip = null;
		for (k = 0; k < 2; k++) {
			for (d = 0; d < DMAX; d += Math.max(0.12, d * 0.005)) {
				onLine(d, k ? HALF : -HALF, -sag(d), a);
				z = a[2]; f = fogz(z);
				if (f > 0.97) { break; }
				P.z = zq(z) + (k ? -1 : 1);
				x = Math.round(sx(a[0], z)); y = Math.round(sy(a[1], z));
				if (x < 0 || x >= 480 || y < OY || y >= OY + H2) { continue; }
				zt = zb[(y - OY) * W2 + x - OX]; if (zt > P.z) { continue; }
				P.px(x, y, fogc(0x2e3344, f));
			}
		}
	}

	// ------------------------------------------------------------------ the bottom station: bullwheel, column, hut
	function station(P, S) {
		var k, x, y, z = W[2], f = fogz(z), xw = Math.round(sx(W[0], z)), yw = Math.round(sy(W[1], z)), gy = Math.round(sy(GROUND, z)), rx = Math.round(F * HALF / z);
		var steel = [fogc(0x262c3c, f), fogc(0x465066, f), fogc(0x8d96ac, f)], snow = [fogc(0xbdb6d6, f), fogc(0xeceaf2, f), fogc(0xffffff, f)], red = [fogc(0x6a2230, f), fogc(0x9c3238, f), fogc(0xc8564a, f)];
		S.wheel = { x: xw, y: yw };
		// the column stands at the wheel's centre: chairs on the far strand pass behind it, on the near strand in front
		P.z = zq(z) + 1;
		// the column: a lattice box girder, wider at the foot, a ladder up its side
		A.solid(P, steel, function (Q) { Q.poly([xw - 3, yw - 2, xw + 3, yw - 2, xw + 5, gy + 1, xw - 5, gy + 1], 1); });
		P.lock = true;
		for (y = yw + 4; y < gy - 2; y += 6) { P.line(xw - 4, y, xw + 4, y + 5, steel[0]); P.line(xw + 4, y, xw - 4, y + 5, steel[0]); }
		P.lock = false;
		for (y = yw + 6; y < gy; y += 3) { P.rect(xw + 5 + Math.round((y - yw) / 40), y, 3, 1, steel[1]); }
		P.line(xw + 5, yw + 5, xw + 6, gy, steel[0]); P.line(xw + 8, yw + 5, xw + 9, gy, steel[0]);
		P.z = zq(z);
		// the bullwheel, seen from below: a dark rim and spokes
		A.solid(P, steel, function (Q) { Q.ellipse(xw + 0.5, yw + 0.5, rx + 1, 4.6, 1); Q.eraser = true; Q.ellipse(xw + 0.5, yw + 0.5, rx - 2, 2.6, 1); Q.eraser = false; }, { hi: 1, lo: 1 });
		P.line(xw - rx + 3, yw, xw + rx - 3, yw + 1, steel[0]); P.line(xw - rx + 6, yw + 2, xw + rx - 6, yw - 1, steel[0]);
		// the drive house over the wheel, red boards under a cap of snow
		A.solid(P, red, function (Q) { Q.rect(xw - 9, yw - 12, 19, 9, 1); });
		P.rect(xw - 9, yw - 4, 19, 1, steel[0]);
		for (x = xw - 7; x < xw + 9; x += 4) { P.rect(x, yw - 11, 1, 7, red[0]); }
		P.rect(xw + 2, yw - 10, 4, 3, fogc(0x3a3040, f)); P.px(xw + 2, yw - 10, fogc(0x6a6a80, f));
		A.solid(P, snow, function (Q) { Q.poly([xw - 13, yw - 11, xw - 6, yw - 18, xw + 7, yw - 18, xw + 14, yw - 11, xw + 12, yw - 9, xw - 11, yw - 9], 1); Q.blobs([[xw - 5, yw - 18, 4, 2], [xw + 2, yw - 19, 5, 2], [xw + 8, yw - 18, 4, 1.6], [xw - 12, yw - 10, 2, 2], [xw + 13, yw - 10, 2, 2]], 1); }, { hi: 1, lo: 1 });
		// the beacon lamp on its little mast
		P.rect(xw + 9, yw - 24, 1, 6, steel[1]); P.rect(xw + 8, yw - 26, 3, 2, 0xc8723a);
		S.beaconXY = [xw + 8, yw - 26];
		S.beacon = P.light({ levels: 2, fn: function (c, a) { return mix(c, 0xf4b480, a * 0.45); } }, function (Q) { Q.glow(xw + 9.5, yw - 25, 9, 7, 0xffffff, 1, 1.4); });

		// ---- the hut: plank walls, a deep snow roof, a big lit window looking at the lift, a door
		var H = HUT, hz = 20.5, hf = fogz(hz), cx = (H.x0 + H.x1) / 2, L, wx0, wx1, wy0, wy1, dx0, dy0;
		P.z = zq(hz);
		S.hutZ = zq(hz);
		// the side wall, in the light from the left, going back toward the vanishing point
		L = P.layer();
		L.poly([H.x0 - 14, H.y0 + 2, H.x0, H.y0, H.x0, H.gy, H.x0 - 14, H.gy - 3], 1);
		L.lock = true;
		A.planks(L, H.x0 - 15, H.y0 - 2, 16, H.gy - H.y0 + 4, { size: 3, dir: "v", cols: [fogc(0xa06e4e, hf), fogc(0xab7958, hf), fogc(0x986848, hf)], gap: fogc(0x6c4838, hf), len: 80, seed: 5 });
		L.wash(H.x0 - 15, H.y0, 16, H.gy - H.y0, fogc(0x584050, hf), 0, 0.25);
		L.lock = false;
		P.put(L);
		// the front wall, facing us, half in shade
		A.planks(P, H.x0, H.y0, H.x1 - H.x0, H.gy - H.y0, { size: 4, dir: "v", cols: [fogc(0x6e4a3a, hf), fogc(0x795240, hf), fogc(0x674536, hf)], gap: fogc(0x452f2b, hf), len: 90, grain: fogc(0x5c3e33, hf), seed: 6 });
		P.rect(H.x0, H.y0, 1, H.gy - H.y0, fogc(0xb88a64, hf));
		// the gable
		L = P.layer();
		L.poly([H.x0 - 1, H.y0 + 0.5, cx, H.peak + 5, H.x1 + 1, H.y0 + 0.5], 1);
		L.lock = true;
		A.planks(L, H.x0 - 1, H.peak, H.x1 - H.x0 + 2, H.y0 - H.peak + 1, { size: 3, dir: "h", cols: [fogc(0x684636, hf), fogc(0x5f4033, hf)], gap: fogc(0x40292a, hf), len: 30, seed: 7 });
		L.lock = false;
		P.put(L);
		// a vent in the gable
		P.rect(cx - 3, H.peak + 16, 6, 4, fogc(0x3a2a2a, hf)); P.rect(cx - 3, H.peak + 17, 6, 1, fogc(0x6a4838, hf)); P.rect(cx - 3, H.peak + 19, 6, 1, fogc(0x6a4838, hf));
		// the window, warm inside
		wx0 = H.x0 + 5; wx1 = H.x0 + 38; wy0 = H.y0 + 6; wy1 = H.y0 + 25;
		S.win = { x0: wx0, x1: wx1, y0: wy0, y1: wy1 };
		P.z = zq(hz) - 4;
		P.grad(wx0, wy0, wx1 - wx0, wy1 - wy0, [[0, 0xdf9a58], [0.45, 0xf0b264], [1, 0xc27c48]]);
		P.glow(wx0 + 18.5, wy0 + 5, 12, 10, 0xfff0c0, 0.4, 1.4);
		// a shelf with jars and tins, a lamp, a calendar
		P.rect(wx0, wy0 + 6, 14, 1, 0x8a4e34);
		for (k = 0; k < 4; k++) { P.rect(wx0 + 1 + k * 3, wy0 + 3 + (k % 2), 2, 3 - (k % 2), [0x6a5a8a, 0x3f7068, 0xe6dcb0, 0xa84838][k]); }
		P.rect(wx0 + 2, wy0 + 9, 5, 6, 0xf2e6cc); P.rect(wx0 + 2, wy0 + 9, 5, 1, 0xb8483a);
		P.rect(wx0 + 18, wy0, 1, 2, 0x5a3a2a); P.rect(wx0 + 16, wy0 + 2, 5, 2, 0x6e3a26); P.rect(wx0 + 17, wy0 + 2, 3, 1, 0x9a5432); P.rect(wx0 + 17, wy0 + 4, 3, 1, 0xfff4cc);
		// a clock on the back wall
		P.circle(wx0 + 10.5, wy0 + 11.5, 2.5, 0xf4ead0); P.px(wx0 + 10, wy0 + 10, 0x3a2a2a); P.px(wx0 + 10, wy0 + 11, 0x3a2a2a); P.px(wx0 + 11, wy0 + 11, 0x3a2a2a);
		// the sill inside and the counter
		P.rect(wx0, wy1 - 3, wx1 - wx0, 3, 0x7a4a30); P.rect(wx0, wy1 - 3, wx1 - wx0, 1, 0xb07448);
		P.z = zq(hz);
		// frame and mullion, snow on the sill
		P.rect(wx0 - 2, wy0 - 2, wx1 - wx0 + 4, 2, fogc(0xe3d6bc, hf)); P.rect(wx0 - 3, wy1, wx1 - wx0 + 6, 3, fogc(0xcdbfa4, hf));
		P.rect(wx0 - 2, wy0, 2, wy1 - wy0, fogc(0xd8caae, hf)); P.rect(wx1, wy0, 2, wy1 - wy0, fogc(0x9a8a76, hf));
		P.rect(wx0 + 13, wy0, 2, wy1 - wy0, fogc(0xc4b69c, hf)); P.px(wx0 + 14, wy0, fogc(0x9a8a76, hf));
		P.rect(wx0 - 4, wy1 - 1, wx1 - wx0 + 8, 2, 0xffffff); P.rect(wx0 - 3, wy1 + 1, wx1 - wx0 + 6, 1, 0xd8d2e6);
		// the door
		dx0 = H.x1 - 8 - 12; dy0 = H.y0 + 8;
		A.solid(P, [fogc(0x5e2328, hf), fogc(0x8e3634, hf), fogc(0xb4564a, hf)], function (Q) { Q.rect(dx0, dy0, 13, H.gy - dy0, 1); });
		P.rect(dx0 - 1, dy0 - 1, 15, 1, fogc(0xd8caae, hf));
		P.rect(dx0 + 3, dy0 + 4, 7, 6, 0xdf9a58); P.rect(dx0 + 3, dy0 + 4, 7, 1, 0xa86a40); P.rect(dx0 + 6, dy0 + 4, 1, 6, 0x7a4a30);
		P.px(dx0 + 10, dy0 + 19, 0xe8d08a); P.px(dx0 + 10, dy0 + 20, 0x8a6a40);
		// a lift number plate and a thermometer by the door
		P.rect(H.x1 - 6, H.y0 + 9, 4, 13, fogc(0xe8e2d4, hf)); P.rect(H.x1 - 5, H.y0 + 11, 2, 9, fogc(0x9a9aa8, hf)); P.rect(H.x1 - 5, H.y0 + 16, 2, 4, 0xc8323a);
		// the roof's snow: a thick slab along the two front edges, a band along the side eave going back
		L = P.layer();
		L.poly([H.x0 - 15, H.y0 + 1, H.x0 - 8, H.y0 + 3, H.x0 - 8, H.y0 + 7, H.x0 - 15, H.y0 + 5], 1);
		L.poly([H.x0 - 9, H.y0 + 3, cx, H.peak - 1, H.x1 + 9, H.y0 + 3, H.x1 + 8, H.y0 + 7, cx, H.peak + 7, H.x0 - 8, H.y0 + 7], 1);
		L.blobs([[cx, H.peak + 1, 6, 3], [cx - 15, H.peak + 10, 4, 2.6], [cx + 15, H.peak + 10, 4, 2.6], [H.x0 - 6, H.y0 + 4, 3.4, 3.2], [H.x1 + 6, H.y0 + 4, 3.4, 3.2], [H.x0 - 13, H.y0 + 3, 3, 2.4]], 1);
		L = A.solid(null, snow, function (Q) { Q.put(L); }, { hi: 2, lo: 2, w: 480, h: P.bot - P.top, x: 0, y: P.top, keep: true });
		P.put(L); L = null;
		// the dark edge of the roof boards under the snow, then icicles
		P.line(H.x0 - 7, H.y0 + 8, cx, H.peak + 8, fogc(0x3a2626, hf)); P.line(cx, H.peak + 8, H.x1 + 7, H.y0 + 8, fogc(0x3a2626, hf));
		P.line(H.x0 - 15, H.y0 + 6, H.x0 - 8, H.y0 + 8, fogc(0x3a2626, hf));
		for (k = 0; k < 9; k++) { x = H.x0 - 14 + k * 2 + (k > 3 ? 4 : 0); y = x < H.x0 - 8 ? H.y0 + 7 + Math.round((x - H.x0 + 15) * 0.25) : H.y0 + 8 - Math.round((x - H.x0 + 7) * 0.6); if (x < H.x0 + 2) { P.line(x, y, x, y + 1 + (k % 3), 0xf6f9fc); } }
		for (k = 0; k < 5; k++) { x = H.x1 + 6 - k * 3; P.line(x, H.y0 + 8 - k * 2, x, H.y0 + 10 + (k % 2) * 2 - k * 2, 0xf6f9fc); }
		// the stovepipe
		P.rect(H.x1 - 12, H.peak + 4, 3, 10, fogc(0x3a3436, hf)); P.rect(H.x1 - 13, H.peak + 2, 5, 2, fogc(0x2a2628, hf)); P.rect(H.x1 - 13, H.peak + 1, 5, 1, 0xf4f2f6);
		S.smokeXY = [H.x1 - 10.5, H.peak];
		// firewood stacked along the side wall, a cap of snow on it
		P.z = zq(hz) + 1;
		for (y = H.gy - 12; y < H.gy - 1; y += 3) { for (x = H.x0 - 13; x < H.x0 - 1; x += 3) { P.rect(x, y + Math.round((H.x0 - x) * 0.18), 3, 3, fogc(0x5e4030, hf)); P.px(x + 1, y + 1 + Math.round((H.x0 - x) * 0.18), fogc(0xc89a6a, hf)); } }
		P.poly([H.x0 - 14, H.gy - 12, H.x0 - 1, H.gy - 14, H.x0 - 1, H.gy - 12, H.x0 - 14, H.gy - 9], 0xfbfbfd);
		// a pair of skis and poles leaning on the side wall
		P.z = zq(hz) + 2;
		for (k = 0; k < 2; k++) {
			x = H.x0 - 22 + k * 3;
			P.line(x, H.y0 + 6, x + 3, H.gy - 1, fogc(k ? 0xd8a83a : 0xc8962e, hf), 2); P.line(x + 1, H.y0 + 6, x + 4, H.gy - 1, fogc(0xf4d27a, hf), 1);
			P.rect(x - 1, H.y0 + 4, 2, 3, fogc(0xd8a83a, hf)); P.px(x - 1, H.y0 + 3, fogc(0xf4d27a, hf)); P.rect(x + 1, H.y0 + 22, 3, 2, fogc(0x2a2a30, hf));
		}
		P.line(H.x0 - 14, H.y0 + 8, H.x0 - 18, H.gy - 1, fogc(0x3a3a48, hf)); P.line(H.x0 - 11, H.y0 + 9, H.x0 - 17, H.gy - 1, fogc(0x3a3a48, hf));
		P.ellipse(H.x0 - 17.5, H.gy - 5, 2, 0.8, fogc(0x2a2a30, hf));
		P.z = zq(hz);
		// a shovel stuck in the drift by the door, and a broom leaning on the wall
		P.line(H.x1 + 4, H.gy - 18, H.x1 + 6, H.gy - 1, fogc(0x8a6038, hf)); P.rect(H.x1 + 3, H.gy - 20, 4, 2, fogc(0x2a2a30, hf));
		P.poly([H.x1 + 4, H.gy - 3, H.x1 + 9, H.gy - 3, H.x1 + 9, H.gy + 3, H.x1 + 4, H.gy + 3], fogc(0x6a7488, hf));
		// drifted snow along the foot of the hut and the column
		P.z = zq(19);
		A.solid(P, snow, function (Q) { Q.blobs([[H.x0 - 9, H.gy, 10, 3], [H.x0 + 9, H.gy + 1, 13, 3], [H.x1 - 8, H.gy + 1, 12, 3.4], [H.x1 + 9, H.gy, 10, 3], [xw, gy + 1, 11, 2.6]], 1); }, { hi: 1, lo: 1 });
		// the window's warm light on the snow and the hut
		// the window's light thrown forward onto the snow, the mullion's shadow down its middle
		S.winLight = P.light({ levels: 3, fn: function (c, a) { return mix(c, 0xffcf98, a * 0.5); } }, function (Q) {
			var y0 = H.gy + 1, y1 = H.gy + 19, mx = wx0 + 14;
			Q.poly([wx0 - 1, y0, wx1 + 1, y0, wx1 + 13, y1, wx0 - 9, y1], function (px, py) {
				var t = (py - y0) / (y1 - y0), m = mx + t * 3;
				return Math.abs(px + 0.5 - m) < 1 + t ? -1 : (Math.round(255 * (1 - t * 0.75)) * 65793);
			});
			Q.glow((wx0 + wx1) / 2, (wy0 + wy1) / 2, 22, 14, 0xffffff, 0.35, 2);
		});
		// the low sun is behind everything: soft shadows run from each thing toward us
		P.clip = S.groundMask();
		P.shade([xw - 4, gy + 1, xw + 5, gy + 1, xw + 22, gy + 44, xw + 10, gy + 46], 0xb3aad2, 0.22);
		P.shade([H.x0 - 15, H.gy - 3, H.x1 + 2, H.gy + 1, H.x1 + 34, H.gy + 36, H.x0 + 8, H.gy + 38], 0xb3aad2, 0.18);
		P.clip = null;
		// its last use: let it (and the picture it reads) go
		S.groundMask = null; S.gz = null;
	}

	// ------------------------------------------------------------------ the foreground: a snowbank, bamboo poles and a rope
	// fence, the trail sign, the big fir on the left
	function front(P, S) {
		var bot = P.bot, k, x, y, j, xa, xb, ya, yb, t, L, r = PX.rng(23);
		P.z = 200;
		function bank(px) { return 251 + Math.sin(px / 41) * 3 + Math.sin(px / 15 + 1) * 1.2 - (px < 130 ? (130 - px) * 0.2 : 0); }
		P.dith = PX.SOFT;
		function bankCol(px, py) {
			var t2 = Math.round(bank(px)), sl = bank(px + 3) - bank(px - 3);
			if (py < t2) { return -1; }
			if (py === t2) { return sl > 0.6 ? 0xeeecf4 : 0xffffff; }
			return mix(mix(0xf8f6f9, 0xd6d0e4, clamp(sl * 0.35, 0, 0.8)), 0xc3bbd8, clamp((py - t2) / 50, 0, 1) * (py > 270 ? 0.75 : 1));
		}
		P.rect(0, 200, 480, bot - 200, bankCol);
		P.dith = 0;
		if (bot > 280) {
			// a tall frame shows more of the bank: wind-carved drifts with soft lilac lee sides, a sled left in the snow
			P.dith = PX.SOFT;
			S.crest = [];
			for (k = 0; k < 3; k++) {
				(function (y0, xa, xb, ph, amp) {
					S.crest.push([xa, xb, y0, ph, amp]);
					P.rect(xa, y0 - 10, xb - xa, 40, function (px, py) {
						var u = (px - xa) / (xb - xa), e = Math.sin(Math.PI * u), c = y0 - e * amp + Math.sin(px / 23 + ph) * 1.5 * e, d = py - c;
						if (d < -1 || d > 26) { return -1; }
						if (d < 0) { return mix(bankCol(px, py), 0xffffff, e); }
						return mix(bankCol(px, py), 0xaaa2c8, e * Math.pow(1 - d / 26, 1.6) * 0.6);
					});
				})(296 + k * 30 + r() * 6, 130 + r() * 80 + k * 20, 360 + r() * 120, r() * 6, 5 + r() * 4);
			}
			P.dith = 0;
			y = 318; x = 420;
			A.solid(P, [0x6a3e2a, 0x9a6440, 0xc8905a], function (Q) { Q.poly([x - 22, y + 2, x + 18, y - 4, x + 20, y - 1, x - 20, y + 6], 1); Q.curve([x + 17, y - 4, x + 22, y - 9, x + 19, y - 12], 1, 2); }, { light: 0 });
			P.line(x - 18, y + 6, x + 18, y + 1, 0x4a2c22); P.line(x + 18, y - 11, x + 6, y + 8, 0x8a7a6a);
			P.ellipse(x - 2, y - 1, 12, 1.6, 0xffffff);
			P.shade([x - 24, y + 7, x + 20, y + 2, x + 30, y + 8, x - 16, y + 12], 0xb0a8cc, 0.35);
		}
		// bamboo poles with a rope between them
		var poles = [176, 262, 348, 434];
		for (k = 0; k < poles.length; k++) {
			x = poles[k]; y = Math.round(bank(x));
			P.rect(x, y - 16, 2, 20, 0xc8a050); P.rect(x + 1, y - 16, 1, 20, 0x8a6a34);
			for (j = y - 12; j < y; j += 6) { P.px(x, j, 0x8a6a34); }
			P.rect(x - 1, y - 17, 4, 2, 0xffffff);
		}
		for (k = 0; k < poles.length - 1; k++) {
			xa = poles[k] + 1; xb = poles[k + 1] + 1; ya = bank(xa) - 12; yb = bank(xb) - 12;
			for (x = xa; x <= xb; x++) { t = (x - xa) / (xb - xa); P.px(x, ya + (yb - ya) * t + Math.sin(t * Math.PI) * 3, (x & 4) ? 0xe2453c : 0xf4f0ea); }
		}
		// the trail sign on its post
		x = 214; y = Math.round(bank(x));
		P.rect(x, y - 40, 3, 44, 0x6a4a34); P.rect(x, y - 40, 1, 44, 0x9a7050);
		P.rect(x - 14, y - 40, 30, 11, 0xeee6d4); P.rect(x - 14, y - 30, 30, 1, 0xa89a86); P.rect(x - 14, y - 40, 30, 1, 0xffffff);
		P.circle(x - 8.5, y - 34.5, 3.2, 0x3e8a4e); P.rect(x - 2, y - 37, 6, 6, 0x2f5fa8); P.poly([x + 9.5, y - 38, x + 13, y - 34.5, x + 9.5, y - 31, x + 6, y - 34.5], 0x22222a);
		P.rect(x - 14, y - 42, 31, 2, 0xffffff); P.px(x - 14, y - 40, 0xffffff); P.px(x + 16, y - 41, 0xe0dcea);
		// dry grass poking out of the bank, capped with snow; each clump a sprite so it can sway
		S.grass = [];
		var clumps = [[196, 0], [292, 0], [384, 0], [470, 0], [150, 0]], c2;
		if (S.crest) { for (k = 0; k < S.crest.length; k++) { c2 = S.crest[k]; x = Math.round(c2[0] + (c2[1] - c2[0]) * (0.3 + k * 0.17)); t = Math.sin(Math.PI * (x - c2[0]) / (c2[1] - c2[0])); clumps.push([x, Math.round(c2[2] - t * c2[4] + Math.sin(x / 23 + c2[3]) * 1.5 * t) + 1]); } }
		for (k = 0; k < clumps.length; k++) {
			x = clumps[k][0]; y = clumps[k][1] || Math.round(bank(x)) + 2;
			L = P.layer(x - 14, y - 26, 28, 30);
			for (j = 0; j < 6; j++) {
				var h = 6 + r() * 11, bend = (r() - 0.4) * h * 0.5, sx2 = x + (r() - 0.5) * 7, col = r() < 0.5 ? 0xb08a58 : 0x8a6a44;
				L.curve([sx2, y, sx2 + bend * 0.3, y - h * 0.6, sx2 + bend, y - h], col, 1);
				if (j < 2) { L.rect(Math.round(sx2 + bend) - 1, Math.round(y - h) - 1, 2, 2, 0x7a5a3a); L.px(Math.round(sx2 + bend) - 1, Math.round(y - h) - 2, 0xffffff); }
			}
			S.grass.push(P.sprite(L.trim()));
		}
		// the big fir on the left, the nearest thing
		P.z = 230;
		bigFir(P, 8, 77);
	}

	// ------------------------------------------------------------------ sprites: chairs at every size, faded by distance
	function chairShape(Q, s, ang, f, gx, gy) {
		var c = Math.cos(ang), sn = Math.sin(ang), red = [fogc(0x701c2c, f), fogc(0xc2333a, f), fogc(0xec6a52, f)], st = [fogc(0x1e2232, f), fogc(0x3c4458, f), fogc(0x7e88a0, f)], snow = [fogc(0xc4bcda, f), fogc(0xf1eff5, f), fogc(0xffffff, f)];
		function R(pts) { var out = [], i, x, y; for (i = 0; i < pts.length; i += 2) { x = pts[i] * s; y = pts[i + 1] * s; out.push(gx + x * c - y * sn, gy + x * sn + y * c); } return out; }
		var o = { hi: 1, lo: 1 }, p;
		if (s < 0.3) {
			Q.line(gx, gy, gx - sn * 22 * s, gy + c * 22 * s, st[1], 1);
			Q.poly(R([-6, 21, 6, 21, 6, 28, -6, 28]), red[1]);
			Q.poly(R([-5, 19, 5, 19, 5, 22, -5, 22]), snow[1]);
			return;
		}
		// the grip on the cable and the hanger bar
		A.solid(Q, st, function (L) { L.poly(R([-2.4, -1.4, 2.4, -1.4, 2.4, 2.4, -2.4, 2.4]), 1); }, o);
		A.solid(Q, st, function (L) { L.curve(R([0, 1, 0, 14, -1.5, 19.5, -5.5, 21.5, -6.5, 26]), 1, Math.max(1, Math.round(1.5 * s))); }, o);
		// backrest and seat (seen from the side, facing right), the armrest bar
		A.solid(Q, red, function (L) { L.poly(R([-9, 16.5, -5.5, 16.5, -4.5, 27, -8, 27]), 1); L.poly(R([-8, 24.5, 7.5, 24.5, 8.2, 28.2, -7.5, 28.2]), 1); }, { hi: 1, lo: Math.max(1, Math.round(s)) });
		A.solid(Q, st, function (L) { L.curve(R([-5, 21, 6, 21, 7.5, 24.5]), 1, 1); }, o);
		// snow on the seat and on top of the backrest
		A.solid(Q, snow, function (L) {
			p = R([0.5, 23.6]); L.ellipse(p[0], p[1], 6 * s, 1.7 * s, 1);
			p = R([-4.5, 23.4]); L.ellipse(p[0], p[1], 3 * s, 1.4 * s, 1);
			p = R([-7.2, 16]); L.ellipse(p[0], p[1], 2.6 * s, 1.3 * s, 1);
		}, o);
	}
	// ------------------------------------------------------------------ the fox, side on, facing right, drawn by hand in a
	// cell of 46 x 26 pixels with its paws on row 24. The trunk, the brush and the head with its neck are separate grids, so
	// the head can lift and drop, the brush can hang, and each can ride the trot a beat behind the trunk. The legs are thin
	// and never still, so they are drawn from their joints. The light is the pale sky: the back is lit, the belly in shade.
	var FOXC = { O: 0xd2602a, L: 0xf28c46, D: 0x9a3d22, W: 0xf4eeee, w: 0xd4cad6, K: 0x2a2026 }, FOXFAR = 0x7a3020, FOXGY = 24;
	var FOXBODY = { x: 12, y: 10, g: [
		"...LLLL........LLLLL..",
		"..LLLLLLLLLLLLLLLLLLL.",
		".OOOLLOOOOOOOOOOLLOOOO",
		"OOOOOOOOOOOOOOOOOOOOOO",
		"OOOOOOOOOOOOOOOOOOOOOO",
		".OOOOOODDDDDDDDOOOOOOO",
		"..OOOOD........DOOOOO.",
		"..DOOD..........DDDD.."
	] };
	// The brush streams behind the fox at the trot.
	var FOXTAIL = [{ x: 0, y: 11, g: [
		"........LLLL..",
		"....LLLLOOOOOO",
		".WWLOOOOOOOOOO",
		"WWWOOOOOOOOOO.",
		"WWwDOOOOODDD..",
		".wwDDDDDD.....",
		"...DDD........"
	] }];
	// The neck meets the same shoulder when trotting, watching a chair or sniffing the snow.
	var FOXHEAD = [{ x: 28, y: 2, g: [
		"........K..K......",
		"........KL.KK.....",
		".......KOLKKO.....",
		".......OOLLOO.....",
		"......LOOOLOKOO...",
		".....LLDOOWWWOOK..",
		"....LLOODWWWWWW...",
		"...LLOOOOWWW......",
		"..LLOOOOWWW.......",
		".LOOOOOOWW........",
		".OOOOOOWWW........",
		"..OOOOOWW.........",
		"...OOOOWW.........",
		"....DDDww........."
	] }, { x: 29, y: 0, g: [
		".....K..K........",
		".....KL.KK....K..",
		".....KOLLO..OOK..",
		".....LOLOKOOWW...",
		"....LOOOOWWWW....",
		"....LOOOOWWW.....",
		"...LLOOOWW.......",
		"...LOOOOWW.......",
		"..LLOOOWWW.......",
		"..LOOOOWWW.......",
		".LOOOOOWW........",
		".OOOOOOWW........",
		".OOOOODww........",
		"..OOODDw.........",
		"..DDDDw.........."
	] }, { x: 28, y: 11, g: [
		"......K..K.......",
		"......KL.KL......",
		"...LLLOLOOL......",
		"..LLOOOLOOLL.....",
		".LOOOOOOOLOO.....",
		".OOOOOWOOOOOO....",
		".OOOOwwWWOOKO....",
		"..OODwwWWWWOOL...",
		"...DDwwWWWWWOOO..",
		".......wWWWWWOOO.",
		".........wWWWWOOK",
		"............wwWK."
	] }];
	// Where a two-boned leg bends: from a to the toe t, bones l1 and l2 long, the joint on the side dir (1: behind, a hock;
	// -1: in front, a wrist). A toe out of reach gets a straight leg.
	function foxBend(ax, ay, tx, ty, l1, l2, dir, out) {
		var dx = tx - ax, dy = ty - ay, d = Math.sqrt(dx * dx + dy * dy) || 1, u, h;
		if (d >= l1 + l2) { out[0] = ax + dx * l1 / (l1 + l2); out[1] = ay + dy * l1 / (l1 + l2); return out; }
		u = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = Math.sqrt(Math.max(0, l1 * l1 - u * u));
		out[0] = ax + dx * u / d - dir * h * dy / d; out[1] = ay + dy * u / d + dir * h * dx / d;
		return out;
	}
	// The toe of a leg at step i of the 16-step trot, x0 being where it lands: eight steps on the snow, sliding back one
	// pixel a step (the fox moves one pixel a step, so a planted paw stays where it is), then eight in the air.
	var FOXSWX = [-8, -8, -7, -5, -3, -1, 0, 1], FOXSWY = [1, 2, 3, 4, 4, 3, 2, 1];
	function foxToe(i, x0, out) {
		i &= 15;
		if (i < 8) { out[0] = x0 - i; out[1] = FOXGY; } else { out[0] = x0 + FOXSWX[i - 8]; out[1] = FOXGY - FOXSWY[i - 8]; }
		return out;
	}
	// One leg: a (where it leaves the trunk) and the toe t. The top of it is in the coat's colour, the rest a black stocking.
	function foxLeg(Q, ax, ay, tx, ty, hind, far) {
		var j = foxBend(ax, ay, tx, ty, hind ? 4.4 : 4, hind ? 3.8 : 3.6, hind ? 1 : -1, [0, 0]), coat = far ? FOXFAR : FOXC.O, k = hind ? 0.75 : 0.5;
		var mx = ax + (j[0] - ax) * k, my = ay + (j[1] - ay) * k;
		Q.line(ax, ay, j[0], j[1], FOXC.K); Q.line(j[0], j[1], tx, ty, FOXC.K);
		Q.line(ax, ay, mx, my, coat, hind ? 2 : 1); if (!hind) { Q.line(ax - 1, ay, mx - 1, my, coat, 1); }
		// the paw points forward when it is down or nearly
		if (ty >= FOXGY - 1) { Q.px(tx + 1, ty, FOXC.K); }
	}
	// The head, body and brush bob at slightly different times during the trot.
	function foxSprite(P, o) {
		return P.sprite(46, 26, function (Q) {
			var b = o.bob || 0, t = [0, 0], k, far, hind, ph, ax, x0, H = FOXHEAD[o.head || 0], T = FOXTAIL[o.tail || 0], G;
			function legs(farSide) {
				for (k = 0; k < 2; k++) {
					hind = k === 0; far = farSide;
					ax = (hind ? 17 : 30) + (far ? 1 : 0); x0 = (hind ? 20 : 34) + (far ? 1 : 0);
					// near fore and far hind move together, the other two half a stride later
					ph = (hind !== far) ? 8 : 0;
					if (o.step == null) { t[0] = x0 - (far ? 6 : 3); t[1] = FOXGY; }
					else { foxToe(o.step + ph, x0, t); }
					foxLeg(Q, ax, 17 - b, t[0], t[1], hind, far);
				}
			}
			legs(true);
			G = PX.grid(T.g, FOXC); Q.put(G, T.x, T.y - (o.tb || 0));
			G = PX.grid(FOXBODY.g, FOXC); Q.put(G, FOXBODY.x, FOXBODY.y - b);
			legs(false);
			G = PX.grid(H.g, FOXC); Q.put(G, H.x, H.y - (o.hb || 0));
		});
	}
	function foxSprites(P, S) {
		var k, T = S.fox = { trot: [], stand: null };
		function up(i) { i &= 7; return i === 7 || i < 2 ? 1 : 0; }
		for (k = 0; k < 16; k++) { T.trot.push(foxSprite(P, { step: k, bob: up(k), hb: up(k - 1), tb: up(k - 2) })); }
		T.stand = foxSprite(P, {});
		T.look = foxSprite(P, { head: 1 });
		T.sniff = foxSprite(P, { head: 2 });
	}

	// ------------------------------------------------------------------ the attendant behind the window: an old lift man in a
	// green knitted hat with a bobble, a grey beard and a blue anorak, sitting at the counter and looking out at the lift (to
	// the left). Drawn by hand in the pixels of the window's right pane: 18 x 16, ATT is its top left corner, the counter is
	// under row 15. The lamp hangs to his left, so what faces left is lit and his back is in shade.
	var ATT = [406, 165];
	var ATC = { R: 0x2a6454, r: 0x183e3a, o: 0x44886c, W: 0xffffff, w: 0xf2e8d4, v: 0xc9b9a6, l: 0xf8c49a, s: 0xe09a72, d: 0xa8604e, k: 0x2e2230,
		g: 0xe9e1da, G: 0xb7aba8, h: 0x857a7c, b: 0x5a86ac, M: 0x3a6088, N: 0x2a4a68, n: 0x182c42 };
	// the body without its near arm: a rounded back, the chest leaning on the counter
	var ATBODY = [
		"..................",
		"..................",
		"..................",
		"..................",
		"..................",
		"..................",
		"..................",
		"..................",
		"...........NNNn...",
		"..........bNNNNn..",
		".........bNNNNNNn.",
		".........bNNNNNNn.",
		".........bNNNNNNn.",
		".........bNNNNNn..",
		".........bNNNNNn..",
		".........bNNNNNn.."
	];
	// the head, looking out; and tipped back (to drink, or to look up at a chair)
	var ATHEAD = [
		"..................",
		"...........WW.....",
		"..........oRRr....",
		".........oRRRRr...",
		".........wwwwvv...",
		"..........lksdh...",
		".........llssdh...",
		"..........gggGd...",
		"...........gGG...."
	];
	var ATHEADUP = [
		"..................",
		"............WW....",
		"...........oRRr...",
		"..........oRRRRr..",
		"..........wwwwvv..",
		".........llksdh...",
		"..........lssdh...",
		"..........gggGd...",
		"...........gGG...."
	];
	// The near arm is the one piece of him that moves: shoulder to elbow to hand, two pixels thick, lit along its top.
	// sh, el: top left of the two-pixel dot at the shoulder and the elbow; hd: top left of the hand.
	function attArm(Q, sh, el, hd) {
		var L = Q.layer();
		L.line(sh[0], sh[1], el[0], el[1], 1, 2); L.line(el[0], el[1], hd[0] + (hd[0] < el[0] ? 1 : -1), hd[1], 1, 2);
		L.lock = true; L.rect(0, 0, 18, 16, ATC.M); L.lock = false;
		L.edge(0, 1, ATC.N); L.edge(0, -1, ATC.b);
		Q.put(L);
		Q.rect(hd[0], hd[1], 2, 2, ATC.s); Q.px(hd[0], hd[1], ATC.l);
	}
	// the vacuum flask, standing (x, y: its top left) or tipped to pour (x, y: its base, the mouth 4 right and 4 down)
	function flask(Q, x, y, tilt) {
		if (!tilt) { Q.rect(x, y, 2, 7, 0x2f6a5a); Q.rect(x, y, 1, 7, 0x4f9a80); Q.rect(x, y - 1, 2, 1, 0xc8ccd4); Q.rect(x, y + 2, 2, 1, 0x1f4a40); return; }
		Q.line(x, y, x + 3, y + 3, 0x2f6a5a, 2); Q.line(x, y, x + 3, y + 3, 0x4f9a80, 1); Q.px(x + 5, y + 4, 0xc8ccd4);
	}
	function mug(Q, x, y) { Q.rect(x, y, 3, 3, 0xe8e4dc); Q.rect(x, y, 3, 1, 0xc8323a); Q.px(x + 2, y + 2, 0xb8b0a8); }
	function attSprites(P, S) {
		var T = S.att = {}, SH = [13, 9], SHL = [12, 9];
		function arm(sh, el, hd, extra) { return P.sprite(18, 16, function (Q) { if (extra) { extra(Q); } attArm(Q, sh, el, hd); }); }
		T.body = P.sprite(ATBODY, ATC);
		T.head = P.sprite(ATHEAD, ATC);
		T.headUp = P.sprite(ATHEADUP, ATC);
		T.flask = P.sprite(18, 16, function (Q) { flask(Q, 2, 9, false); });
		T.mug = P.sprite(18, 16, function (Q) { mug(Q, 5, 13); });
		// 0 at rest on the counter, 1 reaching, 2 a hand on the flask, 3 and 4 lifting it, 5 pouring; 6 a hand on the mug,
		// 7 and 8 raising it, 9 at his lips
		T.arm = [
			arm(SH, [13, 13], [8, 14]),
			arm(SH, [12, 13], [6, 13]),
			arm(SHL, [9, 12], [4, 11]),
			arm(SHL, [9, 11], [4, 10], function (Q) { flask(Q, 2, 8, false); }),
			arm(SHL, [9, 11], [5, 9], function (Q) { flask(Q, 3, 7, false); }),
			arm(SHL, [9, 11], [4, 8], function (Q) { flask(Q, 1, 7, true); }),
			arm(SH, [13, 13], [8, 13]),
			arm(SH, [13, 13], [8, 11], function (Q) { mug(Q, 5, 10); }),
			arm(SH, [12, 12], [9, 9], function (Q) { mug(Q, 6, 7); }),
			arm(SH, [12, 12], [9, 7], function (Q) { mug(Q, 7, 5); })
		];
	}

	// ------------------------------------------------------------------ a mountain hare in its white winter coat (black ear
	// tips) and a raven. Hare sprites are 18 x 16 facing right, paws on row 15.
	// Drawn on an 18 x 16 grid scaled by HS (sprite 23 x 21, paws on row 20).
	var HS = 1.25, HOY = 1.4;
	function hare(Q, pose) {
		var L = Q.layer(), LF = Q.layer(), ears = [], k, e, K = 0x2a2228;
		function el(x, y, rx, ry) { L.ellipse(x * HS, y * HS + HOY, rx * HS, ry * HS, 1); }
		function ln(x0, y0, x1, y1, w) { L.line(x0 * HS, y0 * HS + HOY, x1 * HS, y1 * HS + HOY, 1, w * HS); }
		function ear(ax, ay, bx, by, w) {
			var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy), nx = -dy / d, ny = dx / d, pts = [];
			ax *= HS; ay = ay * HS + HOY; bx *= HS; by = by * HS + HOY; w *= HS;
			pts.push(ax + nx * w / 2, ay + ny * w / 2, ax + dx * HS * 0.6 + nx * w * 0.55, ay + dy * HS * 0.6 + ny * w * 0.55, bx + nx * w * 0.2, by + ny * w * 0.2,
				bx - nx * w * 0.2, by - ny * w * 0.2, ax + dx * HS * 0.6 - nx * w * 0.5, ay + dy * HS * 0.6 - ny * w * 0.5, ax - nx * w / 2, ay - ny * w / 2);
			(ears.length ? L : LF).poly(pts, 1); ears.push([ax, ay, bx, by]);
		}
		if (pose === 0) { // sitting up, ears high
			el(6.4, 12.2, 4.4, 2.9); el(9, 9.8, 3.1, 3.8); el(12, 6.2, 2.6, 2.1);
			ear(12, 5, 13.4, -0.4, 1.7); ear(10.6, 5, 8.8, -0.6, 1.8); L.rect(11 * HS, 12 * HS + HOY, 2, 3.4 * HS, 1); L.rect(4 * HS, 14 * HS + HOY, 6 * HS, 1.6, 1); el(2.4, 11.6, 1.4, 1.3);
		} else if (pose === 1) { // crouched before the jump, ears back
			el(8, 12.2, 5.8, 2.8); el(13.4, 10.8, 2.5, 2);
			ear(13.4, 9.2, 12.8, 3.8, 1.7); ear(12.4, 9.4, 8.6, 5.2, 1.8); L.rect(3 * HS, 14 * HS + HOY, 7 * HS, 1.6, 1); L.rect(13 * HS, 13 * HS + HOY, 2.4, 2 * HS, 1); el(2.6, 11.8, 1.4, 1.3);
		} else if (pose === 2) { // stretched in the air
			el(9, 9.4, 6.4, 2.3); el(15, 8, 2.3, 1.9);
			ear(14.8, 6.6, 13.6, 1.4, 1.7); ear(14, 6.8, 9.8, 3, 1.8); ln(4, 10.4, 0.3, 12.8, 2); ln(14.4, 10.2, 17.4, 12.6, 1.3);
		} else { // landing on the front paws, hind legs swinging under
			el(9.4, 11, 5.6, 2.6); el(14.6, 10.4, 2.4, 2);
			ear(14.4, 8.6, 13.6, 3, 1.7); ear(13.6, 8.8, 9.6, 4.4, 1.8); ln(13.8, 12.2, 14.8, 15, 1.3); ln(6, 12.6, 9.6, 14.6, 2);
		}
		LF.lock = true; LF.rect(0, 0, LF.w, LF.h, 0xdcd6e8); LF.lock = false; LF.outline(0xa49cc0, 1);
		Q.put(LF);
		L.lock = true;
		L.rect(0, 0, L.w, L.h, 0xf6f4f9);
		L.lock = false;
		L.bevel(-1, -0.7, 1, 1, 0xffffff, 0xc6bedb);
		L.outline(0xaaa2c6, 1);
		L.edge(0, 1, 0x857da6, 1);
		Q.put(L);
		// black ear tips
		for (k = 0; k < ears.length; k++) { e = ears[k]; Q.px(Math.floor(e[2]), Math.floor(e[3]), K); Q.px(Math.floor(e[2] + (e[0] - e[2]) * 0.16), Math.floor(e[3] + (e[1] - e[3]) * 0.16), K); }
		e = [[13, 6], [14, 11], [16, 8], [15, 10.6]][pose];
		Q.px(Math.round(e[0] * HS), Math.round(e[1] * HS + HOY) - 1, K); Q.px(Math.round(e[0] * HS) + 2, Math.round(e[1] * HS + HOY), 0xb08890);
	}
	// raven sprites 20 x 14 facing right, seen from the side; wing 0 up, 1 half up, 2 down, 3 gliding
	function raven(Q, wing) {
		var K = 0x221e28, KW = 0x2e2a38, KE = 0x4a4458;
		var W = [[9, 6.6, 12.6, 6.6, 8.4, 0.2, 5.6, 0.8], [8.6, 6.6, 12.6, 6.6, 5, 2.6, 3, 3.6], [9, 7.2, 12.6, 7.2, 9.6, 13.4, 7, 12.8], [7, 6.2, 13, 6, 6.6, 4.4, 2.4, 5]][wing];
		// the far wing, a little behind
		if (wing < 3) { Q.poly([W[0] + 1.4, W[1], W[2] + 1, W[3], W[4] + 2.2, W[5] + (wing === 2 ? -1.4 : 1), W[6] + 2, W[7] + (wing === 2 ? -1.2 : 1)], 0x3a3644); }
		Q.ellipse(10, 7, 4.6, 1.7, K); Q.ellipse(15, 6.4, 1.7, 1.5, K);
		Q.poly([16.2, 5.8, 19, 6.8, 16.2, 7.4], 0x3a3640);
		Q.poly([6, 6.2, 1.2, 5.4, 1, 8.8, 6, 7.9], K);
		Q.poly(W, KW);
		Q.line(W[0], W[1], W[6], W[7], KE, 1);
		// the spread primaries at the wing tip
		if (wing === 0) { Q.px(5, 0, KW); Q.px(7, 0, KW); }
		if (wing === 2) { Q.px(7, 13, KW); Q.px(9, 14, KW); }
		Q.px(15, 6, 0x6a6470);
	}

	function sprites(P, S) {
		var heights = [31, 28, 25, 22, 20, 18, 16, 14, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3], k, j, h, z, f, s, angs = [-0.16, -0.08, 0, 0.08, 0.16], sz;
		foxSprites(P, S);
		attSprites(P, S);
		S.hare = [0, 1, 2, 3].map(function (k) { return P.sprite(23, 21, function (Q) { hare(Q, k); }); });
		S.raven = [0, 1, 2, 3].map(function (k) { return P.sprite(20, 15, function (Q) { raven(Q, k); }); });
		S.chairs = []; S.chairH = heights;
		for (k = 0; k < heights.length; k++) {
			h = heights[k]; z = F * CHH / h; f = fogz(z); s = h / 30; sz = [];
			for (j = 0; j < (h >= 14 ? angs.length : 1); j++) {
				(function (a) {
					var w = Math.ceil(22 * s) + 10, hh = Math.ceil(32 * s) + 5;
					var sp = P.sprite(w, hh, function (Q) { chairShape(Q, s, a, f, Math.round(w / 2), 2); });
					sp.gx = Math.round(w / 2); sp.gy = 2;
					sz.push(sp);
				})(h >= 14 ? angs[j] : 0);
			}
			S.chairs.push(sz);
		}
	}

	// ------------------------------------------------------------------ drifting mist (the kit has no veil: this one pales
	// whatever lies behind it, and only pixels painted farther away than its own depth). A band w wide (it wraps round the
	// frame seamlessly) and h tall, thickest along its middle; tables: [light veil, thicker veil].
	function mistBand(R, w, h, seed, z, tables, thick) {
		var m = new Uint8Array(w * h), x, y, e, v, n0, n1, u, ib = R.ib, zb = R.zb, top = R.top, rows = R.bot - R.top, B = PX.BAYER;
		for (y = 0; y < h; y++) {
			for (x = 0; x < w; x++) {
				u = x / w; e = Math.sin(Math.PI * (y + 0.5) / h);
				n0 = fbm(x / 34, y / 5, 3, seed); n1 = fbm((x - w) / 34, y / 5, 3, seed);
				v = e * e * (0.25 + 1.3 * (n0 * (1 - u) + n1 * u - 0.35)) * (thick || 1);
				v = v * 2.4 + (B[(x & 3) | (y & 3) << 2] + 0.5) / 16 - 0.5;
				m[y * w + x] = v < 0.5 ? 0 : v < 1.5 ? 1 : 2;
			}
		}
		return function (x0, y0) {
			var x, y, by, bx, i, v, row, xa = R.x0, xb = R.x1;
			x0 = Math.round(x0); y0 = Math.round(y0);
			for (y = 0; y < h; y++) {
				by = y0 + y - top; if (by < 0 || by >= rows) { continue; }
				row = by * 480;
				// only the columns on show
				for (x = xa; x < xb; x++) {
					bx = x - x0; bx = ((bx % w) + w) % w;
					v = m[y * w + bx]; if (!v) { continue; }
					i = row + x; if (zb[i] > z) { continue; }
					ib[i] = tables[v - 1][ib[i]];
				}
			}
		};
	}

	function start(R, S) {
		var p = [0, 0, 0], ord = [], cz = new Float32Array(NCH), cxs = new Float32Array(NCH), cys = new Float32Array(NCH), cface = new Int8Array(NCH), cs = new Float32Array(NCH), k, j;
		var swing = new Float32Array(NCH), swv = new Float32Array(NCH), heights = S.chairH, lut = new Int16Array(64);
		for (k = 0; k < 64; k++) { j = 0; while (j < heights.length - 1 && heights[j + 1] >= k) { j++; } lut[k] = j; }
		for (k = 0; k < NCH; k++) { ord.push(k); cs[k] = k * LOOP / NCH; }
		var snowFar = FX.snow(R, { n: 90, cols: [0xffffff, 0xf3f1f7], speed: 9, drift: -2, z: zq(40) });
		var snowNear = FX.snow(R, { n: 50, cols: [0xffffff], speed: 16, drift: -3 });
		var smoke = smokeColumn(R, S.smokeXY[0], S.smokeXY[1], S.hutZ + 3);
		var oFoxR = { z: 199 }, oFoxL = { z: 199, flip: true }, oHareR = { z: 130 }, oHareL = { z: 130, flip: true };
		var oRavenR = { z: 120 }, oRavenL = { z: 120, flip: true }, oChair = { z: 0, flip: false };
		var beaconOn = R.col(0xffc070), beaconOff = R.col(0xc8723a);
		var veil = [R.tint(FOG, 0.3), R.tint(FOG, 0.55)], wind = FX.wind(R, { base: 0.1, gust: 0.8, speed: 0.7 });
		var grass = S.grass.map(function (g) { return R.lean(g, [-2, -1, 0, 1, 2], 1.6); });
		var mists = [
			{ f: mistBand(R, 480, 22, 31, zq(34), veil, 1), y: 118, v: 1.6, x: 0 },
			{ f: mistBand(R, 480, 18, 47, zq(30), veil, 1.1), y: 150, v: -2.3, x: 140 },
			{ f: mistBand(R, 480, 14, 59, zq(27), veil, 0.9), y: 186, v: 3.1, x: 300 }
		];
		// Sprites do not write depth, so the depth-tested effects are drawn at their place among the chairs, far to near:
		// the far snow, the three mist bands, the stove smoke. LZ: their depths; LO: their order.
		var LZ = [zq(40), zq(34), zq(30), zq(27), S.hutZ + 3], LO = [0, 1, 2, 3, 4], mistT = 0;
		LO.sort(function (a2, b2) { return LZ[a2] - LZ[b2]; });
		function layerDraw(n, dt) {
			var q;
			if (n === 0) { snowFar.draw(dt); }
			else if (n === 4) { smoke.draw(dt); }
			else { q = mists[n - 1]; q.f(q.x, q.y + Math.sin(mistT * 0.13 + (n - 1) * 2) * 2); }
		}
		// The fox: away (waiting), coming (trotting in, easing to a stop under the cable), looking (stands, looks up at the
		// chairs, sniffs the snow), going (trotting on and out). It comes from alternate sides.
		var fox = { st: 0, x: -60, dir: -1, v: 0, ph: 0, wait: 3, gone: 0, t: 0, stopX: 0, trav: 0, pr: 0 }, VTROT = 30, NPR = 80;
		var prX = new Float32Array(NPR), prY = new Float32Array(NPR), prA = new Float32Array(NPR), prN = 0;
		var prC = [R.col(0xb4abcc), R.col(0xc8c1dc), R.col(0xdcd7e8)], foxShade = R.tint(0xa69cc4, 0.35);
		for (k = 0; k < NPR; k++) { prA[k] = 999; }
		function foxDraw(dt) {
			var f = fox, sp, k, a, fr;
			for (k = 0; k < NPR; k++) {
				a = prA[k] += dt;
				if (a > 60) { continue; }
				R.rect(prX[k], prY[k], 2, 1, prC[a < 22 ? 0 : a < 44 ? 1 : 2], 199);
			}
			// every 30 to 45 s from one entrance to the next: the wait runs through the visit (a visit is about 30 s, so it
			// stays out of sight for at least 6 s before it comes back)
			f.wait -= dt;
			if (f.st === 0) {
				f.gone -= dt;
				if (f.wait > 0 || f.gone > 0) { return; }
				f.dir = -f.dir; f.x = f.dir > 0 ? -50 : 530; f.st = 1; f.v = VTROT; f.stopX = 236 + R.rnd() * 60 + (f.dir > 0 ? 0 : 20);
				f.wait = 30 + R.rnd() * 15;
			}
			if (f.st === 1 || f.st === 3) {
				if (f.st === 1) {
					// ease to a stop over the last 40 px
					a = (f.stopX - f.x) * f.dir;
					f.v = VTROT * clamp(a / 40, 0.12, 1);
					if (a <= 0.5) { f.st = 2; f.t = 0; f.v = 0; }
				} else {
					f.v = Math.min(VTROT, f.v + VTROT * dt);
					if (f.dir > 0 ? f.x > 540 : f.x < -60) { f.st = 0; f.gone = 6; return; }
				}
				f.x += f.v * f.dir * dt;
				f.ph = (f.ph + f.v * dt) % S.fox.trot.length;
				f.trav += f.v * dt;
				if (f.trav >= 8) { f.trav -= 8; f.pr ^= 1; prX[prN] = Math.round(f.x + f.dir * 6); prY[prN] = FOXY + f.pr; prA[prN] = 0; prN = (prN + 1) % NPR; }
				fr = Math.floor(f.ph);
				sp = S.fox.trot[fr];
			} else {
				f.t += dt;
				sp = f.t < 0.8 ? S.fox.stand : f.t < 4.8 ? S.fox.look : f.t < 5.4 ? S.fox.stand : f.t < 7 ? S.fox.sniff : S.fox.stand;
				if (f.t > 7.6) { f.st = 3; }
			}
			R.disc(f.x + f.dir * 2, FOXY + 0.5, 13, 1.4, foxShade, 1, 199);
			R.spr(sp, Math.round(f.x) - 22, FOXY - 24, f.dir < 0 ? oFoxL : oFoxR);
		}
		// The attendant: sits looking out; every so often reaches for the flask, pours, puts it back and drinks; sips now and
		// then while the tea is hot (steam rises from the mug); between times he tips his head back to watch a chair go over.
		// An act is a list of steps: [arm, head (0 looking out, 1 tipped back, 2 bent to his hands), lean, seconds, flask on
		// the counter, mug on the counter]. The short steps are the in-betweens, so the arm eases out of one hold into the next.
		var POUR = [[1, 0, 0, 0.13, 1, 1], [2, 2, 1, 0.45, 1, 1], [3, 2, 1, 0.13, 0, 1], [4, 2, 1, 0.3, 0, 1], [5, 2, 1, 2.6, 0, 1], [4, 2, 1, 0.3, 0, 1], [3, 2, 1, 0.13, 0, 1], [2, 2, 1, 0.4, 1, 1], [1, 0, 0, 0.13, 1, 1], [0, 0, 0, 1.4, 1, 1]];
		var SIP = [[6, 2, 0, 0.35, 1, 1], [7, 0, 0, 0.12, 1, 0], [8, 0, 0, 0.12, 1, 0], [9, 1, 0, 1.7, 1, 0], [8, 0, 0, 0.14, 1, 0], [7, 0, 0, 0.12, 1, 0], [6, 2, 0, 0.4, 1, 1]];
		var REST = [0, 0, 0, 0, 1, 1];
		var at = { act: null, i: 0, t: 0, next: 9, hot: 0, sip: 6, look: 5, up: 0 }, AT = S.att, steamC = R.col(0xffe6bc), stream = R.col(0xb8702a), ZW = S.hutZ - 3, oW = { z: ZW };
		function attDraw(dt, t) {
			var a = at, x = ATT[0], y = ATT[1], st = REST, head, k, u;
			a.next -= dt; a.hot = Math.max(0, a.hot - dt);
			if (!a.act) {
				a.sip -= dt; a.look -= dt; a.up -= dt;
				// a pour every 25 to 40 s, counted from the start of the last one
				if (a.next <= 0) { a.act = POUR; a.i = 0; a.t = 0; a.next = 25 + R.rnd() * 15; a.up = 0; }
				else if (a.hot > 0 && a.sip <= 0) { a.act = SIP; a.i = 0; a.t = 0; a.sip = 7 + R.rnd() * 6; a.up = 0; }
				else if (a.look <= 0) { a.look = 8 + R.rnd() * 9; a.up = 1.6 + R.rnd() * 1.8; }
			}
			if (a.act) {
				a.t += dt;
				while (a.act && a.t >= a.act[a.i][3]) {
					a.t -= a.act[a.i][3]; a.i++;
					if (a.i >= a.act.length) {
						// the tea is poured: it stays hot for a while, and the first sip follows
						if (a.act === POUR) { a.act = SIP; a.i = 0; a.hot = 26; } else { a.act = null; }
					}
				}
				if (a.act) { st = a.act[a.i]; }
			}
			head = a.act ? st[1] : a.up > 0 ? 1 : 0;
			R.spr(AT.body, x - st[2], y, oW);
			R.spr(head === 1 ? AT.headUp : AT.head, x - st[2], y + (head === 2 ? 1 : 0), oW);
			if (st[4]) { R.spr(AT.flask, x, y, oW); }
			if (st[5]) { R.spr(AT.mug, x, y, oW); }
			R.spr(AT.arm[st[0]], x, y, oW);
			// the tea running into the mug
			if (st[0] === 5 && a.t > 0.3 && a.t < st[3] - 0.3) { R.rect(x + 6, y + 12, 1, 2, stream, ZW); }
			// steam off the mug while the tea is hot: three wisps that rise in turn, curl and thin out
			if (a.hot > 0 && st[5]) {
				for (k = 0; k < 3; k++) {
					u = (t * 0.4 + k / 3) % 1;
					if (u < Math.min(0.8, a.hot / 5)) { R.rect(x + 6 + Math.round(Math.sin(u * 5 + k * 2.1) * 0.9), y + 11 - Math.floor(u * 6), 1, u < 0.45 ? 2 : 1, steamC, ZW); }
				}
			}
		}
		// Surprises. A hare hops across the apron, sitting up twice to look round; a raven flies over; snow slides off one of
		// the big fir's boughs in a powdery puff; the fog thins and the sun's glow spreads, then closes in again.
		function inAir(u) { var n = Math.floor(u); return n * 0.35 + Math.min(u - n, 0.35); }
		var hr = { on: false, x: 0, dir: 1, hop: 0, sit: 0, stops: 0, next: 0 }, hareDue = R.every(70, 120), HY = 214, hareShade = R.tint(0xa69cc4, 0.3);
		function hareDraw(dt, t) {
			var h = hr, sp, u, y = HY;
			if (!h.on) {
				if (!hareDue(dt)) { return; }
				if (R.life <= 0) { return; }
			h.on = true; h.dir = R.rnd() < 0.5 ? 1 : -1; h.x = h.dir > 0 ? -14 : 494; h.hop = 0; h.sit = 0; h.stops = 2;
				h.next = 120 + R.rnd() * 220;
			}
			if (h.sit > 0) {
				h.sit -= dt; sp = S.hare[h.sit > 0.25 ? 0 : 1];
				if (h.sit <= 0) { h.hop = 0; }
			} else {
				// a hop is 0.42 s, the first 35% of it in the air: move by the share of this step spent in the air, so a
				// long step (a slow machine, a fast speed) still carries it across
				u = h.hop + dt / 0.42;
				h.x += h.dir * (inAir(u) - inAir(h.hop)) * 34;
				h.hop = u - Math.floor(u);
				if (u >= 1 && h.stops > 0 && (h.x - h.next) * h.dir > 0) { h.stops--; h.sit = 1.4 + R.rnd() * 2.2; h.next = h.x + h.dir * (90 + R.rnd() * 80); h.hop = 0; }
				u = h.hop;
				if (h.sit > 0) { sp = S.hare[0]; }
				else if (u < 0.35) { sp = S.hare[2]; y = HY - Math.round(Math.sin(u / 0.35 * Math.PI) * 3); }
				else if (u < 0.5) { sp = S.hare[3]; }
				else { sp = S.hare[1]; }
			}
			if (h.dir > 0 ? h.x > 500 : h.x < -20) { h.on = false; return; }
			// in front of the snow it stands on (the ground rises toward us), the shadow's bottom row included
			oHareR.z = oHareL.z = zq(groundZ(clamp(Math.round(h.x), 0, 479), HY + 2));
			R.disc(h.x, HY + 0.5, 8, 1.2, hareShade, 1, oHareR.z);
			R.spr(sp, Math.round(h.x) - 11, y - 20, h.dir < 0 ? oHareL : oHareR);
		}
		var FLAP = [0, 1, 2, 1], rv = { on: false, x: 0, y: 0, dir: 1, ph: 0, flap: 0 }, ravenDue = R.every(55, 100);
		function ravenDraw(dt, t) {
			var r = rv, w;
			if (!r.on) {
				if (!ravenDue(dt) || R.life <= 0) { return; }
				r.on = true; r.dir = R.rnd() < 0.5 ? 1 : -1; r.x = r.dir > 0 ? -16 : 496; r.y = 44 + R.rnd() * 40; r.ph = 0; r.flap = 1.6;
			}
			r.x += r.dir * 38 * dt; r.ph += dt;
			r.flap -= dt;
			if (r.flap < -1.3) { r.flap = 1.2 + R.rnd() * 1.4; }
			w = r.flap > 0 ? FLAP[((r.ph * 9) | 0) % 4] : 3;
			if (r.x < -20 || r.x > 500) { r.on = false; return; }
			R.spr(S.raven[w], Math.round(r.x) - 10, Math.round(r.y + Math.sin(r.ph * 1.3) * 3) - 7, r.dir < 0 ? oRavenL : oRavenR);
		}
		var NSN = 26, snX = new Float32Array(NSN), snY = new Float32Array(NSN), snVX = new Float32Array(NSN), snVY = new Float32Array(NSN), snA = new Float32Array(NSN), snG = new Float32Array(NSN);
		// the snow slides off one of the big fir's boughs; in a tall source, off one of the boughs overhead (the fir itself
		// is out of the picture there). A tip is only used if it is among the columns on show.
		var slideDue = R.every(40, 75), TIPS = [[93, 69], [75, 33], [118, 14], [62, 94]], snC = [R.col(0xffffff), R.col(0xe6e2ee), R.col(0xd2cce0)];
		for (k = 0; k < NSN; k++) { snA[k] = 99; }
		if (R.top < -40) { TIPS.push([258, R.top + 6], [246, R.top + 16], [234, R.top + 32], [224, R.top + 48]); }
		function slideDraw(dt) {
			var k, tp = null, a, c;
			if (slideDue(dt)) {
				for (k = 0; k < 12 && !tp; k++) { c = TIPS[(R.rnd() * TIPS.length) | 0]; if (c[0] - 11 >= R.x0 && c[0] - 11 < R.x1 && c[1] >= R.top + 4) { tp = c; } }
			}
			if (tp) {
				for (k = 0; k < NSN; k++) {
					snA[k] = -R.rnd() * 0.5; snX[k] = tp[0] - R.rnd() * 22; snY[k] = tp[1] + R.rnd() * 2;
					snG[k] = k < 6 ? 140 : 22 + R.rnd() * 20; snVX[k] = (R.rnd() - 0.3) * (k < 6 ? 8 : 20); snVY[k] = k < 6 ? 0 : R.rnd() * 6;
				}
			}
			for (k = 0; k < NSN; k++) {
				a = snA[k]; if (a > 6) { continue; }
				snA[k] = a + dt; if (a < 0) { continue; }
				snVY[k] += snG[k] * dt; snVY[k] *= k < 6 ? 1 : 1 - Math.min(0.9, 2.2 * dt); snVX[k] *= 1 - Math.min(0.9, 1.2 * dt);
				snX[k] += snVX[k] * dt; snY[k] += snVY[k] * dt;
				if (snY[k] > 262) { snA[k] = 99; continue; }
				if (k < 6) { R.rect(snX[k], snY[k], 2, 2, snC[0], 231); }
				else { R.px(snX[k], snY[k], snC[a < 2 ? 0 : a < 4 ? 1 : 2], 231); }
			}
		}
		var sunDue = R.every(50, 90), sunT = -1;
		function sunLevel(dt) {
			if (sunT < 0) { if (sunDue(dt)) { sunT = 0; } return 0; }
			sunT += dt;
			if (sunT > 24) { sunT = -1; return 0; }
			return sunT < 7 ? PX.ease.io(sunT / 7) : sunT < 14 ? 1 : 1 - PX.ease.io((sunT - 14) / 10);
		}
		function place(i, s) {
			var d, a, ca, sa, z;
			if (s < DMAX) { d = DMAX - s; onLine(d, -HALF, -sag(d), p); cface[i] = 1; }
			else if (s < DMAX + ARC) {
				a = (s - DMAX) / HALF; ca = Math.cos(a); sa = Math.sin(a);
				p[0] = W[0] + HALF * (-ca * LAT[0] - sa * DN[0]); p[1] = W[1]; p[2] = W[2] + HALF * (-ca * LAT[2] - sa * DN[2]);
				cface[i] = a < 1.57 ? 1 : -1;
			} else { d = s - DMAX - ARC; onLine(d, HALF, -sag(d), p); cface[i] = -1; }
			z = p[2]; cz[i] = z; cxs[i] = sx(p[0], z); cys[i] = sy(p[1], z);
		}
		return function (dt, t) {
			var k, i, j, s, sp, set, h, n, q, b;
			R.lit(S.sun, sunLevel(dt));
			ravenDraw(dt, t);
			mistT = t;
			for (k = 0; k < mists.length; k++) { q = mists[k]; q.x += q.v * dt; if (q.x > 480) { q.x -= 480; } else if (q.x < 0) { q.x += 480; } }
			for (k = 0; k < NCH; k++) {
				s = cs[k] + SPEED * dt; if (s >= LOOP) { s -= LOOP; }
				// a chair swings when it rides over a tower's sheaves and round the bullwheel
				if ((s >= DMAX && cs[k] < DMAX) || (s >= DMAX + ARC && cs[k] < DMAX + ARC)) { swv[k] += 0.25; }
				for (j = 1; j < TOWERS.length; j++) { q = DMAX - TOWERS[j]; if (s >= q && cs[k] < q) { swv[k] += 0.12; } q = DMAX + ARC + TOWERS[j]; if (s >= q && cs[k] < q) { swv[k] -= 0.12; } }
				cs[k] = s;
				swv[k] += (-swing[k] * 3.2 - swv[k] * 0.35) * dt; swing[k] += swv[k] * dt;
				place(k, s);
			}
			// far to near
			for (k = 1; k < NCH; k++) { i = ord[k]; j = k - 1; while (j >= 0 && cz[ord[j]] < cz[i]) { ord[j + 1] = ord[j]; j--; } ord[j + 1] = i; }
			var li = 0, cq;
			for (k = 0; k < NCH; k++) {
				i = ord[k]; cq = zq(cz[i]);
				while (li < 5 && LZ[LO[li]] < cq) { layerDraw(LO[li], dt); li++; }
				if (fogz(cz[i]) > 0.97) { continue; }
				h = Math.round(F * CHH / cz[i]); set = S.chairs[lut[clamp(h, 0, 63)]];
				n = set.length > 1 ? clamp(Math.round(swing[i] / 0.08) + 2, 0, 4) : 0;
				sp = set[cface[i] > 0 ? n : 4 - n] || set[0];
				oChair.z = cq; oChair.flip = cface[i] < 0;
				R.spr(sp, Math.round(cxs[i]) - (cface[i] > 0 ? sp.gx : sp.w - 1 - sp.gx), Math.round(cys[i]) - sp.gy, oChair);
			}
			while (li < 5) { layerDraw(LO[li], dt); li++; }
			// the beacon on the station pulses slowly
			b = Math.max(0, Math.sin(t * 1.3));
			R.lit(S.beacon, b);
			R.rect(S.beaconXY[0], S.beaconXY[1], 3, 2, b > 0.5 ? beaconOn : beaconOff);
			foxDraw(dt);
			hareDraw(dt, t);
			R.lit(S.winLight, 0.85 + 0.15 * Math.sin(t * 5.3) * Math.sin(t * 1.7));
			// the attendant after the lamplight, so its dither stays off his few pixels
			attDraw(dt, t);
			wind.step(dt);
			for (k = 0; k < grass.length; k++) { q = grass[k]; sp = q[clamp(2 + Math.round(wind.at(q[2].x) * 2), 0, 4)]; R.spr(sp, sp.x, sp.y); }
			slideDraw(dt);
			snowNear.draw(dt);
		};
	}

	PX.scene({
		id: "chairlift", name: "The Last Chairlift", bg: FOG, focus: [0.677, 0.6], tall: 0.5,
		palette: { keys: [0xc2333a, 0xec6a52, 0x701c2c, 0xffffff, 0xffb35a, 0xffc070, 0xd8642a, 0xf09048, 0x2a2228, 0xb6b8d4, 0x9a9cc0], size: 70 },
		paint: [sky, ground, groundNear, forest, forestPaint(0, 0.5), forestPaint(0.5, 0.8), forestPaint(0.8, 1), towers, station, front, overheadFar, overheadNear, sprites],
		start: start
	});
})();
