/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene: Under the Beach Umbrella. A hot afternoon seen from a towel in the deep shade of a big striped umbrella:
   its glowing underside, ribs and scalloped edge across the top; a paperback, a straw hat, sunglasses, a drink and a
   radio in the cool blue-violet shade; beyond the edge of the shade, bleached sand, a bright sea, far umbrellas, a
   lifeguard chair and a kite. Every half minute or so a breeze comes off the sea: the umbrella's edge flaps, the shade
   shifts on the sand, the hat rocks and a page of the book turns over. Keep this Chrome 80 friendly and ASCII only. */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = PX.art, FX = PX.fx, mix = PX.mix, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp;

	// The camera: the eye is EYE m above the sand, looking out to sea. A point X m to the right, Y m above the eye and
	// Z m ahead lands at column CX + F * X / Z, row HZ - F * Y / Z; the sand Z m ahead is on row HZ + EYE * F / Z.
	var HZ = 118, CX = 240, F = 250, EYE = 0.8;
	var Z_SKY = 1, Z_HILL = 3, Z_SEA = 6, Z_SAND = 10, Z_FAR = 11, Z_TOWEL = 14, Z_PROP = 20, Z_CANOPY = 50, Z_POLE = 60;
	// rows of sand beyond the edge of the shade whose sunlit colours are kept, so the edge can move; rows the umbrella's
	// hanging edge can grow by when it flaps
	var BAND = 7, RET = 3, NONE = 30000;
	function colX(X, Z) { return CX + F * X / Z; }
	function rowY(Y, Z) { return HZ - F * Y / Z; }
	function rowG(Z) { return HZ + EYE * F / Z; }
	function distG(y) { return EYE * F / (y - HZ); }
	function norm3(x, y, z) { var l = Math.sqrt(x * x + y * y + z * z); return [x / l, y / l, z / l]; }

	// The umbrella. Its pole stands in the sand ahead and to the right and leans toward the sun; the canopy is a shallow
	// cone of eight panels (red straight ahead, then cream, red...) with a scalloped band hanging from its rim.
	var BASE = [0.42, -EYE, 1.42], HUB = [0.24, 1.12, 1.66], RAD = 2.05, DROP = 0.42, VAL = 0.11, NP = 8, PW = Math.PI * 2 / NP;
	var AX = norm3(HUB[0] - BASE[0], HUB[1] - BASE[1], HUB[2] - BASE[2]);
	var VV = norm3(-AX[0] * AX[2], -AX[1] * AX[2], 1 - AX[2] * AX[2]);
	var UU = [AX[1] * VV[2] - AX[2] * VV[1], AX[2] * VV[0] - AX[0] * VV[2], AX[0] * VV[1] - AX[1] * VV[0]];
	var K2 = 1 + (RAD / DROP) * (RAD / DROP);
	// the sun: high, ahead and to the left
	var SUN = norm3(-0.05, 0.91, 0.36);
	// how squarely each panel (and each part of the hanging edge) faces the sun, 0..1: the sun shines through the cloth
	var FACE = [], FACEV = [];
	(function () {
		var j, ph, rx, ry, rz, n, lo = 9, hi = -9, lo2 = 9, hi2 = -9, a = [], b = [];
		for (j = 0; j < NP; j++) {
			ph = j * PW; rx = Math.sin(ph) * UU[0] + Math.cos(ph) * VV[0]; ry = Math.sin(ph) * UU[1] + Math.cos(ph) * VV[1]; rz = Math.sin(ph) * UU[2] + Math.cos(ph) * VV[2];
			n = norm3(AX[0] * RAD + rx * DROP, AX[1] * RAD + ry * DROP, AX[2] * RAD + rz * DROP);
			a.push(n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]); b.push(rx * SUN[0] + ry * SUN[1] + rz * SUN[2]);
			lo = Math.min(lo, a[j]); hi = Math.max(hi, a[j]); lo2 = Math.min(lo2, b[j]); hi2 = Math.max(hi2, b[j]);
		}
		for (j = 0; j < NP; j++) { FACE.push((a[j] - lo) / (hi - lo)); FACEV.push((b[j] - lo2) / (hi2 - lo2)); }
	})();
	function panelOf(phi) { var j = Math.round(phi / PW); return ((j % NP) + NP) % NP; }
	function across(phi) { return phi / PW - Math.round(phi / PW) + 0.5; }
	function scallop(phi) { return VAL * (0.42 + 0.58 * Math.sqrt(Math.sin(Math.PI * across(phi)))); }
	function phiAt(qx, qy, qz) { return Math.atan2(qx * UU[0] + qy * UU[1] + qz * UU[2], qx * VV[0] + qy * VV[1] + qz * VV[2]); }
	// Does the ray from (ox, oy, oz) along (dx, dy, dz) meet the canopy (1) or its hanging edge (2)? out gets
	// [kind, distance along the ray, height below the top along the pole (negative), angle round the pole]
	function hit(out, ox, oy, oz, dx, dy, dz) {
		var wx = ox - HUB[0], wy = oy - HUB[1], wz = oz - HUB[2];
		var wa = wx * AX[0] + wy * AX[1] + wz * AX[2], da = dx * AX[0] + dy * AX[1] + dz * AX[2];
		var dd = dx * dx + dy * dy + dz * dz, wd = wx * dx + wy * dy + wz * dz, ww = wx * wx + wy * wy + wz * wz;
		var qa = dd - K2 * da * da, qb = 2 * (wd - K2 * wa * da), qc = ww - K2 * wa * wa, disc, r, t1, t2, t, k, aa, ph;
		out[0] = 0;
		disc = qb * qb - 4 * qa * qc;
		if (disc >= 0 && Math.abs(qa) > 1e-9) {
			r = Math.sqrt(disc); t1 = (-qb - r) / (2 * qa); t2 = (-qb + r) / (2 * qa);
			if (t1 > t2) { t = t1; t1 = t2; t2 = t; }
			for (k = 0; k < 2; k++) {
				t = k ? t2 : t1;
				if (t <= 1e-4) { continue; }
				aa = wa + t * da;
				if (aa <= 0 && aa >= -DROP) { out[0] = 1; out[1] = t; out[2] = aa; out[3] = phiAt(wx + t * dx, wy + t * dy, wz + t * dz); return 1; }
			}
		}
		// the scalloped band hanging from the rim
		qa = dd - da * da; qb = 2 * (wd - wa * da); qc = ww - wa * wa - RAD * RAD;
		disc = qb * qb - 4 * qa * qc;
		if (disc < 0 || qa < 1e-9) { return 0; }
		r = Math.sqrt(disc); t1 = (-qb - r) / (2 * qa); t2 = (-qb + r) / (2 * qa);
		for (k = 0; k < 2; k++) {
			t = k ? t2 : t1;
			if (t <= 1e-4) { continue; }
			aa = wa + t * da;
			if (aa > -DROP || aa < -DROP - VAL) { continue; }
			ph = phiAt(wx + t * dx, wy + t * dy, wz + t * dz);
			if (aa >= -DROP - scallop(ph)) { out[0] = 2; out[1] = t; out[2] = aa; out[3] = ph; return 2; }
		}
		return 0;
	}

	// The water's edge: the row where the sea meets the sand in each column. The beach runs away to the left, its far
	// end meeting the horizon; to the right the water comes nearer.
	var WL = (function () {
		var a = new Float32Array(480), x, d, s, Z, w;
		for (x = 0; x < 480; x++) {
			d = 52 * (x + 0.5 - CX) + 35 * F; w = HZ;
			if (d > 1) {
				s = (5 * F - 8 * (x + 0.5 - CX)) / d; Z = 8 + 52 * s;
				if (Z > 0 && Z < 1e5) { w = rowG(Z); w += (noise(x / 17, 1.5, 4) - 0.5) * Math.min(2.2, (w - HZ) * 0.12); }
			}
			a[x] = w;
		}
		return a;
	})();

	// colours in the umbrella's shade: cool blue-violet, warmed a little where the light came through a red panel
	// (k 3), paler under a cream one (k 1), between the two at 2
	function shadeC(c, k) {
		var s = mix(PX.mul(c, 0x7e78c4), 0x34327c, 0.26), w = (k - 1) / 2;
		return mix(mix(s, 0x9c4a74, 0.18 * w), 0xb4a6c8, 0.12 * (1 - w));
	}
	// a cloud over the sun: the sunlit world dims and cools
	function dimC(c) { return mix(PX.mul(c, 0xc8ccd8), c, 0.34); }
	// the colour a painted pixel takes where it is: shaded if the umbrella shades that spot of sand. Pixels just beyond
	// the edge keep their sunlit colour in S.SUN; rec = false for things that are not part of the picture (sprites).
	function inShade(S, x, y, c, rec) {
		var i = (y - S.top) * 480 + x, k, e;
		if (x < 0 || x > 479 || i < 0 || i >= S.SM.length) { return c; }
		k = S.SM[i]; e = y - S.SE[x];
		if (rec !== false && e >= 0 && e < BAND) { S.SUN[e * 480 + x] = c; }
		if (!k) { return c; }
		c = shadeC(c, k);
		// the sunlit sand just beyond the edge throws warm light back into the shade; deeper in, less of it reaches
		if (e >= 0 && e < 12) { return mix(c, 0xc6a4a0, 0.15 * (1 - e / 12)); }
		return e > 14 ? mix(c, 0x24225a, 0.24 * Math.min(1, (e - 14) / 110)) : c;
	}
	var WARM = 0xf0c8a4;

	// ---------------------------------------------------------------- sky and the far hills
	var SKY = [[0, 0xa6d0ec], [0.55, 0xc6e3f0], [0.88, 0xe0f0f2], [1, 0xf2f7ee]];
	function sky(P, S) {
		var L, k, x, y, w;
		P.z = Z_SKY;
		A.sky(P, SKY, HZ, 0x8cc0e6);
		// the sun is high, ahead and to the left: the sky is bleached white on that side
		P.wash(0, P.top, 480, HZ - P.top, 0xf6faf4, 0.35, 0.1, true);
		// hills behind the far end of the beach, pale with distance; a town of white walls along their foot
		P.z = Z_HILL;
		L = P.layer(0, HZ - 26, 140, 27);
		L.rect(0, HZ - 26, 140, 27, function (px, py) {
			var far = HZ - 4 - Math.max(0, 132 - px) * 0.14 - (noise(px / 15, 0.5, 21) - 0.5) * 4, near = HZ - Math.max(0, 96 - px) * 0.085 - (noise(px / 8, 1.5, 22) - 0.5) * 2.2;
			if (py + 0.5 >= near) { return hash(px >> 1, py, 23) < 0.25 ? 0x9cb8a8 : 0xaec8b8; }
			if (py + 0.5 >= far) { return py + 0.5 < far + 1.5 ? 0xd4e2e0 : 0xc4d8d6; }
			return -1;
		});
		// (houses: a white wall or two under a tiled roof, in loose rows up the slope)
		L.lock = true;
		for (k = 0; k < 26; k++) {
			x = 3 + Math.floor(hash(k, 1, 25) * 84); y = HZ - 2 - Math.floor(hash(k, 2, 25) * hash(k, 3, 25) * (4 + (88 - x) * 0.07)); w = 2 + (hash(k, 4, 25) < 0.4 ? 1 : 0);
			L.rect(x, y, w, 2, 0xfaf8f0); L.rect(x, y - 1, w, 1, 0xdc9c84); L.px(x + w - 1, y + 1, 0xcdd6da);
		}
		L.lock = false;
		L.wash(0, HZ - 26, 140, 27, 0xe4eeec, 0.5, 0.2);
		P.put(L);
	}

	// ---------------------------------------------------------------- the sea
	var SEA = PX.grad([[0, 0x88dccf], [0.22, 0x5ccacc], [0.45, 0x3eb0ca], [0.7, 0x4aa6c6], [0.88, 0x92cad8], [1, 0xd8eeec]]);
	function sea(P, S) {
		var r = PX.rng(41), glit = [], k, x, y, w;
		P.z = Z_SEA;
		P.dith = PX.SOFT;
		P.rect(0, HZ, 480, 40, function (px, py) {
			var w2 = WL[px], Z, s, c, q, path, d;
			if (py + 0.5 >= w2) { return -1; }
			Z = distG(py + 0.5);
			s = clamp((Math.log(Z) - Math.log(6)) / (Math.log(170) - Math.log(6)), 0, 1);
			c = SEA(s);
			q = (py + 0.5 - HZ) / Math.max(1, w2 - HZ);
			// the swell: long low ridges, lighter on their faces
			c = mix(c, 0xa6eae6, 0.16 * Math.pow(Math.max(0, Math.sin(Z * 1.7 + noise(px / 40, Z / 3, 5) * 3)), 3) * (1 - s));
			// shallow water over the sand near the edge
			if (q > 0.78) { c = mix(c, 0xaee8d6, (q - 0.78) / 0.22 * 0.55); }
			// the sun's glare on the water, ahead and to the left, widening toward us
			path = 10 + (py - HZ) * 3.2; d = Math.abs(px - 206 - (py - HZ) * 0.2) / path;
			if (d < 1) { c = mix(c, 0xeefcfa, 0.42 * (1 - d * d)); }
			return py === HZ ? 0xe2f2f0 : c;
		});
		P.dith = 0;
		// sparkles in the glare: kept for the twinkling, a few painted in
		for (k = 0; k < 260; k++) {
			y = HZ + 1 + Math.floor(Math.pow(r(), 1.3) * 26); x = Math.round(206 + (y - HZ) * 0.2 + (r() - 0.5) * 2 * (10 + (y - HZ) * 3.2) * Math.pow(r(), 0.6));
			if (x < 0 || x > 479 || y + 1 >= WL[x]) { continue; }
			if (k % 3 === 0) { P.px(x, y, 0xffffff); } else { glit.push([x, y]); }
		}
		// a line of white where the water meets the sand
		for (x = 0; x < 480; x++) {
			w = WL[x];
			if (w - HZ < 1.5) { continue; }
			if (hash(x >> 1, 3, 44) < 0.35 + (w - HZ) * 0.03) { P.px(x, Math.floor(w) - 1, 0xffffff); }
		}
		S.glit = glit;
	}

	// ---------------------------------------------------------------- the sand, lit or shaded by the umbrella
	function sandSun(x, y, X, Z, w) {
		var below = y + 0.5 - w, near = clamp(1.4 - Z * 0.1, 0.2, 1) * clamp(Z / 1.8, 0.3, 1), c, h, h2, sl;
		// right at the water: wet and darker, holding the sky; then damp
		if (below < 1.2 + (w - HZ) * 0.05) { return 0xc8c2ac; }
		if (below < 2.5 + (w - HZ) * 0.14) { return 0xe4d4b4; }
		c = Z > 12 ? mix(0xf8ecd4, 0xf2ece2, clamp((Z - 12) / 30, 0, 1)) : 0xf9ecd0;
		// trodden sand: soft hollows and heaps, the faces turned to the sun bright, the others a touch darker
		h = fbm(X / 0.21, Z / 0.21, 3, 9); h2 = fbm(X / 0.21, (Z + 0.05) / 0.21, 3, 9); sl = (h2 - h) * 5 * near;
		return sl < 0 ? mix(c, 0xfffcf2, Math.min(1, -sl) * 0.85) : mix(c, 0xdcc49e, Math.min(1, sl) * 0.75);
	}
	function groundRows(y0, y1) {
		return function (P, S) {
			var a = Math.max(y0, HZ), b = Math.min(y1, P.bot), out = [0, 0, 0, 0], BY = PX.BAYER, i;
			P.z = Z_SAND;
			if (!S.SM) {
				S.top = P.top; S.SM = new Uint8Array(480 * (P.bot - P.top)); S.SE = new Int16Array(480); S.SUN = new Int32Array(480 * BAND);
				for (i = 0; i < 480; i++) { S.SE[i] = NONE; }
				for (i = 0; i < S.SUN.length; i++) { S.SUN[i] = -1; }
			}
			if (b <= a) { return; }
			P.rect(0, a, 480, b - a, function (x, y) {
				var w = WL[x], Z, X, c, u;
				if (y + 0.5 < w) { return -1; }
				Z = distG(y + 0.5); X = (x + 0.5 - CX) * Z / F;
				c = sandSun(x, y, X, Z, w);
				if (Z > 6 || !hit(out, X, -EYE, Z, SUN[0], SUN[1], SUN[2])) { return inShade(S, x, y, c); }
				// how much of the light came through a red panel: soft, the cloth scatters it
				u = 0.5 + 0.5 * Math.cos(Math.PI * out[3] / PW);
				if (S.SE[x] === NONE) {
					// the first shaded row: half of it in the sun, a soft edge
					S.SE[x] = y;
					if (BY[(x & 3) | (y & 3) << 2] < 8) { return inShade(S, x, y, c); }
				}
				S.SM[(y - S.top) * 480 + x] = 1 + Math.floor(u * 2 + (BY[(x & 3) | (y & 3) << 2] + 0.5) / 16);
				return inShade(S, x, y, c);
			});
		};
	}

	// ---------------------------------------------------------------- far along the beach
	// The far end of the beach is drawn by hand, at the sizes distance gives things: on the sand row y a standing adult
	// is FOLKH * (y - HZ) rows tall and an umbrella PARW * (y - HZ) columns across. Letters: h hair, s skin, c and b what
	// they wear, t the towel they sit on.
	var FOLKH = 1.7 / EYE, PARW = 1.9 / EYE, FARSH = 0xc2b5b7;
	var STAND = [
		[".hh.", ".hs.", ".cc.", "sccs", "sccs", "sbbs", ".bb.", ".ss.", ".ss.", ".s.s", ".s.s"],
		[".h.", ".s.", "ccc", "scs", "sbs", ".b.", ".s.", ".s.", ".s."],
		[".h.", ".s.", "ccc", ".c.", ".b.", ".s.", ".s."],
		["h", "c", "c", "s", "s"],
		["h", "c", "s"]
	];
	var SIT = [
		[".hh....", ".hs....", ".cc....", "scc....", "tbbssst"],
		[".h...", ".c...", "tbsst"],
		["h..", "cst"]
	];
	// the one flying the kite, an arm up to the line; two wading
	var FLYER = [".h..s", ".s.s.", "ccc..", "scs..", ".b...", ".b...", ".s...", ".s...", ".s..."];
	var WADE = [[".h.", ".s.", "scs", ".c."], ["h", "s", "c"]];
	var SKINS = [0xdc9870, 0xa9694a], HAIRS = [0x382238, 0x664b48, 0x22222a];
	// what they wear and the umbrellas' colours, each with its tone in shade
	var BRIGHT = [0xe8483c, 0x3a7ad8, 0xf6c83c, 0x48aac1, 0xf0508a, 0xffffff, 0xf06a4c, 0x2a52a8], DULL = [0xb13a46, 0x2f67ba, 0xcaa78a, 0x4099b6, 0xc44446, 0xb4c3ca, 0xc97b6d, 0x30337e];
	// a figure from its grid, its bottom row on row y and its left column at x
	function stamp(P, rows, x, y, map, flip) {
		var j, i, ch, w = rows[0].length;
		for (j = 0; j < rows.length; j++) {
			for (i = 0; i < w; i++) {
				ch = rows[j].charAt(flip ? w - 1 - i : i);
				if (ch !== ".") { P.px(x + i, y - rows.length + 1 + j, map[ch]); }
			}
		}
	}
	// who: [skin, hair, top, bottom, towel] as numbers into the lists
	function folk(P, rows, x, y, who, flip) {
		stamp(P, rows, x, y, { h: HAIRS[who[1]], s: SKINS[who[0]], c: BRIGHT[who[2]], b: BRIGHT[who[3]], t: BRIGHT[who[4] || 0] }, flip);
	}
	function tier(list, y, per) { var h = FOLKH * (y - HZ) * per, k; for (k = 0; k < list.length - 1; k++) { if (list[k].length <= h + 0.6) { break; } } return list[k]; }
	// a beach umbrella: a dome in one colour or two with its rim in shade, a pole, its shade on the sand
	function parasol(P, x, y, c, c2) {
		var w = Math.max(3, Math.round(PARW * (y - HZ))), rx = w / 2, ry = Math.max(2, Math.round(w * 0.36)), ph = Math.max(2, Math.round(w * 0.62)), cy = Math.round(y) - ph, cx = x + 0.5, n = w > 8 ? 6 : 4;
		y = Math.round(y);
		P.rect(x - Math.round(rx * 0.7), y, Math.round(rx * 1.5) + 1, 1, FARSH);
		P.rect(x, cy, 1, ph + 1, 0xa0a0ab);
		P.rect(Math.floor(cx - rx) - 1, cy - ry, w + 3, ry, function (px, py) {
			var dx = (px + 0.5 - cx) / rx, dy = (py + 0.5 - cy) / ry, k;
			if (dx * dx + dy * dy >= 1) { return -1; }
			k = c2 >= 0 && (Math.floor((Math.asin(dx) / Math.PI + 0.5) * n) & 1) ? c2 : c;
			return py === cy - 1 && ry > 2 ? DULL[k] : BRIGHT[k];
		});
		if (w > 7) { P.px(x, cy - ry - 1, 0xb4c3ca); }
	}
	// The lifeguard's chair, lit from above and seen against the light: a tall white frame, a seat with the lifeguard on
	// it under a red roof, the pole of a flag
	var CHAIR = [
		".........p....",
		".........p....",
		".........p....",
		".........p....",
		".RRRRRRRRp....",
		"rrrrrrrrrrr...",
		"..g.....gp....",
		"..g.hh..g.....",
		"..g.hs..g.....",
		"..g.cc..g.....",
		"..gsccs.g.....",
		".WWWWWWWWW....",
		".ggssgggggg...",
		"..g.ss..g.....",
		"..gg.s.gg.....",
		"..g.g.g.g.....",
		"..g..g..g.....",
		"..g.g.g.g.....",
		"..gg...gg.....",
		".gWWWWWWWg....",
		".g.......g....",
		".g.......g....",
		".g.......g....",
		".g.......g....",
		"gg.......gg..."
	];
	var CHAIRC = { p: 0xb4c3ca, R: 0xf06a4c, r: 0xb13a46, W: 0xffffff, g: 0xa0a0ab, h: 0x382238, s: 0xdc9870, c: 0xe8483c };
	function far(P, S) {
		var k, a, x, y, w;
		// camps along the beach, far ones first: [column of the pole, row of the sand, colour, second colour or -1]
		var camps = [[58, 119.9, 4, -1], [38, 120.2, 5, 1], [92, 120.4, 6, -1], [72, 121.3, 2, -1], [84, 122.5, 0, 5], [8, 122.8, 3, 5], [50, 123.4, 1, -1]];
		// who is with each: [columns from the pole, sitting (0) or standing (2), [skin, hair, top, bottom, towel], flip]
		var crowd = [
			[[2, 2, [0, 0, 1, 1]]], [[-2, 2, [1, 1, 0, 0]]], [[2, 2, [0, 0, 5, 1]]], [[-4, 0, [0, 0, 3, 3, 0]], [3, 2, [1, 2, 5, 0]]],
			[[-5, 0, [0, 1, 1, 1, 2]], [5, 2, [0, 0, 2, 7]]], [[-5, 0, [1, 2, 6, 6, 1], true], [5, 2, [0, 1, 4, 1]]],
			[[-6, 0, [0, 1, 0, 0, 5]], [7, 2, [1, 0, 5, 3]], [10, 2, [0, 1, 2, 0], true]]
		];
		// people out in the sun between them, far off
		var loose = [[20, 120.6, [0, 0, 0, 0]], [29, 119.9, [0, 0, 1, 1]], [66, 120.1, [1, 2, 2, 2]], [79, 120.0, [0, 1, 5, 5]], [16, 119.6, [0, 0, 3, 3]], [46, 119.7, [0, 0, 2, 0]]];
		P.z = Z_FAR;
		for (k = 0; k < loose.length; k++) { folk(P, tier(STAND, loose[k][1], 1), loose[k][0], Math.round(loose[k][1]), loose[k][2], false); }
		for (k = 0; k < camps.length; k++) {
			x = camps[k][0]; y = camps[k][1];
			for (a = 0; a < crowd[k].length; a++) { w = crowd[k][a]; if (w[1] === 2) { P.rect(x + w[0] + 1, Math.round(y), 3, 1, FARSH); } }
			parasol(P, x, y, camps[k][2], camps[k][3]);
			for (a = 0; a < crowd[k].length; a++) {
				w = crowd[k][a];
				folk(P, w[1] ? tier(STAND, y, a > 1 ? 0.7 : 1) : tier(SIT, y, 0.5), x + w[0], Math.round(y), w[2], w[3]);
			}
		}
		// the one with the kite
		P.rect(27, 122, 3, 1, FARSH);
		folk(P, FLYER, 26, 122, [0, 0, 5, 1], false);
		S.hand = [30, 114];
		// two walking the water's edge, two in the shallows
		P.rect(129, 123, 9, 1, 0xa0a0ab);
		folk(P, STAND[0], 128, 123, [1, 2, 5, 1], false); folk(P, STAND[1], 133, 123, [0, 1, 0, 3], true);
		folk(P, WADE[0], 116, 121, [0, 0, 2, 2], false); folk(P, WADE[1], 97, 119, [1, 2, 0, 0], false);
		// the lifeguard's chair
		x = Math.round(colX(-18, 34)); y = Math.round(rowG(34));
		P.rect(x - 4, y, 11, 1, FARSH);
		stamp(P, CHAIR, x - 6, y, CHAIRC, false);
		S.flag = [x + 4, y - 24];
	}

	// ---------------------------------------------------------------- the sunlit sand between us and the water
	function middle(P, S) {
		var r = PX.rng(73), x, y, Z, X, k, h, c, L, side;
		P.z = Z_SAND;
		// the line the last high tide left: dried weed, bits of shell
		for (x = 0; x < 480; x++) {
			if (WL[x] - HZ < 2.5) { continue; }
			Z = distG(WL[x]) - 2.2 - noise(x / 23, 2.5, 75) * 0.45;
			if (Z < 2.2) { continue; }
			y = Math.round(rowG(Z) + (noise(x / 9, 3.5, 76) - 0.5) * 2);
			h = hash(x, 1, 77) / (0.15 + 1.7 * Math.max(0, noise(x / 9, 2.5, 78) - 0.38));
			if (h < 0.5) { P.px(x, y, inShade(S, x, y, h < 0.15 ? 0x7a6c4a : h < 0.3 ? 0x988a62 : 0xb4a47c)); }
			if (h < 0.1) { P.px(x + 1, y - 1, inShade(S, x + 1, y - 1, 0x8a7c56)); }
			if (h > 0.97) { P.px(x, y + 1, inShade(S, x, y + 1, 0xffffff)); }
		}
		// someone's footprints, from near the shade down to the water and back
		for (k = 0; k < 40; k++) {
			side = k & 1 ? 1 : -1; Z = 2.9 + k * 0.17; X = -0.2 + k * 0.06 + Math.sin(k * 0.3) * 0.12 + side * 0.06;
			if (k > 26) { Z = 2.9 + (52 - k) * 0.17; X += 0.9; }
			print(P, S, X, Z);
		}
		// an orange frisbee lying in the glare
		x = colX(0.95, 4.6); y = rowG(4.6);
		P.shade([x - 6, y + 1, x + 1, y + 3, x + 9, y + 2, x + 4, y], 0xc8b48c, 0.6);
		P.z = Z_PROP;
		P.ellipse(x, y, 6.5, 2.2, 0xd85a1c); P.ellipse(x, y - 0.6, 5.5, 1.6, 0xf47a2a); P.ellipse(x - 1, y - 0.8, 3, 0.8, 0xffa860); P.px(x - 3, y - 1, 0xffe0c0);
		// an empty deck chair in the sun, its striped sling sagging, its shadow on the sand
		x = Math.round(colX(3.3, 5.6)); y = Math.round(rowG(5.6));
		P.z = Z_SAND;
		P.shade([x - 9, y, x + 9, y, x + 16, y + 5, x - 2, y + 6], 0xb8a07c, 0.55);
		P.z = Z_PROP;
		L = P.layer(x - 14, y - 30, 30, 32);
		// the sling: blue and white stripes across, darker where it sags
		L.poly([x - 8, y - 26, x + 6, y - 26, x + 8, y - 13, x + 7, y - 8, x - 7, y - 8, x - 8, y - 13], 0xffffff);
		L.lock = true;
		L.rect(x - 9, y - 27, 19, 20, function (px, py) { var v = (py - y + 27) / 19, b = Math.floor((px - x + 9) / 3) & 1; return mix(b ? 0x2f6fc8 : 0xfafaf4, 0x283a6a, Math.pow(Math.max(0, v - 0.45), 1.5) * 0.9); });
		L.lock = false;
		// the wooden frame: back rails, the front legs, the cross bars
		L.line(x - 9, y - 28, x - 7, y, 0xc8905a); L.line(x + 7, y - 28, x + 9, y, 0xa87040);
		L.line(x - 9, y - 12, x - 12, y + 1, 0xb07a48); L.line(x + 9, y - 12, x + 12, y + 1, 0x8a5a34);
		L.line(x - 9, y - 28, x + 7, y - 28, 0xe0a870); L.line(x - 9, y - 12, x + 9, y - 12, 0xc08a52);
		L.edge(-1, -1, 0xfff0d8, 0.35);
		P.put(L);
	}
	// one footprint: a small hollow, its far wall in shadow, its near wall catching the sun
	function print(P, S, X, Z) {
		var x = colX(X, Z), y = rowG(Z), rx = F * 0.05 / Z, ry = Math.max(0.6, F * 0.11 / Z * EYE / Z * 0.9);
		if (rx < 0.8) { return; }
		P.rect(x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 + 2, function (px, py) {
			var dx = (px + 0.5 - x) / rx, dy = (py + 0.5 - y) / ry, c;
			if (dx * dx + dy * dy >= 1) { return -1; }
			c = dy < -0.2 ? 0xe8d6b4 : dy > 0.4 ? 0xfffaee : -1;
			if (c < 0) { return -1; }
			return inShade(S, px, py, c);
		});
	}

	// ---------------------------------------------------------------- the towel
	var TX0 = -0.78, TX1 = 0.24, TZ1 = 2.55;
	// deep blue stays blue in the shade, cream goes lavender, red goes wine
	var TB = 0x2a52a8, TC = 0xf4e8d2, TR = 0xd23c48;
	var TOWEL = [[0, TB], [0.09, TC], [0.14, TR], [0.28, TC], [0.33, TB], [0.5, TC], [0.55, TR], [0.68, TC], [0.73, TB], [0.92, TC], [0.97, TR], [1.01, 0]];
	function towelStripe(u) { var k; for (k = TOWEL.length - 2; k >= 0; k--) { if (u >= TOWEL[k][0]) { return TOWEL[k][1]; } } return TOWEL[0][1]; }
	// the rumples: a height in metres at each spot of the towel
	function rumple(X, Z) {
		var a = X * 0.62 + Z * 0.78 - 0.06 * Math.sin(Z * 5 + X * 3), b = X * 0.8 - Z * 0.5 + 0.05 * Math.sin(X * 7);
		return 0.015 * Math.exp(-Math.pow((a - 1.1) / 0.08, 2)) * clamp((Z - 1.3) * 3, 0, 1) + 0.011 * Math.exp(-Math.pow((b + 1.2) / 0.07, 2)) * clamp((Z - 1.4) * 3, 0, 1) + (fbm(X / 0.2, Z / 0.28, 2, 31) - 0.5) * 0.012;
	}
	function edgeL(Z) { return TX0 + (noise(Z / 0.3, 0.5, 33) - 0.5) * 0.03; }
	function edgeR(Z) { return TX1 + (noise(Z / 0.3, 1.5, 33) - 0.5) * 0.03; }
	function towel(P, S) {
		var y0 = Math.floor(rowG(TZ1)) - 1, zn = distG(P.bot - 0.5), xa = Math.max(0, Math.floor(colX(TX0 - 0.03, zn))), xb = Math.min(480, Math.ceil(colX(TX1 + 0.03, zn)) + 1);
		var L = P.layer(xa, y0, xb - xa, P.bot - y0), x, k, n, prev = new Float32Array(480), cur = new Float32Array(480), ly = -9, Z = 1, dZ = 1, eL = 0, eR = 0;
		P.z = Z_TOWEL;
		L.rect(xa, y0, xb - xa, P.bot - y0, function (px, py) {
			var X, u, c, h, hx, hz, end, sw;
			if (py !== ly) {
				// a new row: how far away it is, where the towel's edges are; the heights found on the row above kept for the slope
				sw = prev; prev = cur; cur = sw;
				if (py !== ly + 1) { for (x = 0; x < 480; x++) { prev[x] = NaN; } }
				for (x = 0; x < 480; x++) { cur[x] = NaN; }
				ly = py; Z = distG(py + 0.5); dZ = distG(py - 0.5) - Z; eL = edgeL(Z); eR = edgeR(Z);
			}
			X = (px + 0.5 - CX) * Z / F;
			if (Z > TZ1 + 0.012 || X < eL || X > eR) { return -1; }
			u = (X - TX0) / (TX1 - TX0);
			c = towelStripe(u);
			// the hem across the far end
			end = TZ1 - Z;
			if (end < 0.018) { c = mix(c, 0xffffff, 0.25); } else if (end < 0.03) { c = PX.mul(c, 0xd8d0c8); }
			// rumples, lit from the bright sand ahead and the sky
			h = rumple(X, Z); cur[px] = h;
			hx = cur[px - 1] === cur[px - 1] ? (h - cur[px - 1]) / (Z / F) : 0; hz = prev[px] === prev[px] ? (prev[px] - h) / dZ : 0;
			return hx - hz * 0.8 < 0 ? mix(c, 0xfff6ea, Math.min(0.38, (hz * 0.8 - hx) * 1.6)) : mix(c, 0x14102a, Math.min(0.36, (hx - hz * 0.8) * 1.6));
		});
		L.each(function (px, py, c) { return inShade(S, px, py, c); });
		P.put(L);
		// the fringe at the far end: knotted tassels with gaps between, their tips lit by the sand beyond
		y0 = Math.floor(rowG(TZ1));
		for (x = Math.ceil(colX(TX0, TZ1)) + 1; x < colX(TX1, TZ1) - 1; x += 2) {
			n = 2 + (hash(x, 4, 35) < 0.5 ? 1 : 0);
			for (k = 1; k <= n; k++) { P.px(x, y0 - k, mix(inShade(S, x, y0 - k, k === 1 ? 0xcfc2ae : 0xf2e8d6), 0xf8dcc0, k === n ? 0.45 : 0.15)); }
			P.px(x + 1, y0 - 1, inShade(S, x + 1, y0 - 1, 0x8a7c90));
		}
	}

	// ---------------------------------------------------------------- things in the shade
	// a soft dark patch where something sits on the sand or the towel
	function contact(P, cx, cy, rx, ry, a) {
		var k, s, x, y;
		for (k = 0; k < 3; k++) {
			// three nested patches: the shadow is softest at its rim
			s = 1.4 - k * 0.3; x = rx * s; y = ry * s;
			P.shade([cx - x, cy, cx - x * 0.7, cy - y * 0.7, cx, cy - y, cx + x * 0.7, cy - y * 0.7, cx + x, cy, cx + x * 0.7, cy + y * 0.7, cx, cy + y, cx - x * 0.7, cy + y * 0.7], 0x24224c, a * (k ? 0.42 : 0.3));
		}
	}
	// a colour in the shade, warmed by the light the sunlit sand throws in: k how much reaches it
	var BOUNCE = 0xf6dcc4;
	function lifted(S, x, y, c, k) { return mix(inShade(S, x, y, c, false), BOUNCE, k); }
	// finish a prop: shade it where it stands, light its top edges with the glow of the sand beyond, put it down
	function settle(P, S, L, rim) {
		L.each(function (px, py, c) { return inShade(S, px, py, c); });
		if (rim) { L.edge(0, -1, 0xfad6ae, Math.min(0.75, rim * 1.8)); }
		P.put(L);
	}
	function props(P, S) {
		var x, y, L, k, a;
		// the drink: a glass of pink lemonade pushed into the sand, ice, a slice of lemon and a striped straw
		x = Math.round(colX(0.42, 2.1)); y = Math.round(rowG(2.1));
		P.z = Z_SAND; contact(P, x + 1, y, 7, 2.2, 0.35);
		P.z = Z_PROP;
		L = P.layer(x - 8, y - 32, 22, 34);
		L.poly([x - 4, y - 18, x + 5, y - 18, x + 4.4, y + 0.5, x - 3.4, y + 0.5], 0xcfe2ec);
		L.lock = true;
		L.rect(x - 4, y - 15, 10, 16, function (px, py) { return mix(0xffa0a0, 0xd85068, (py - y + 15) / 16); });
		L.rect(x - 4, y - 15, 10, 1, 0xffc4b8);
		L.rect(x - 2, y - 14, 3, 3, 0xfff0ee); L.rect(x + 1, y - 11, 2, 2, 0xffe0dc); L.rect(x - 3, y - 9, 2, 2, 0xffd8d4);
		L.rect(x - 4, y - 18, 1, 19, 0xffffff, 0.75); L.rect(x + 4, y - 18, 2, 19, 0x8a6a88, 0.35);
		L.rect(x - 4, y - 18, 10, 3, 0xe8f6fc, 0.8);
		L.lock = false;
		L.line(x - 4, y - 18, x + 5, y - 18, 0xffffff);
		for (k = 0; k < 12; k++) { L.px(x - 1 + Math.round(k * 0.42), y - 15 - k, (k >> 1) % 2 ? 0xffffff : 0xe83c3c); }
		L.ellipse(x + 4.5, y - 18.5, 2.6, 2.3, 0xf2c62e); L.ellipse(x + 4.5, y - 18.2, 1.4, 1.2, 0xfff4a8); L.px(x + 4, y - 19, 0xffffff);
		// beads of water on the cold glass
		L.px(x - 2, y - 6, 0xffffff); L.px(x + 2, y - 4, 0xffe8e8); L.px(x, y - 9, 0xffffff); L.px(x + 3, y - 13, 0xffeaea); L.px(x - 3, y - 2, 0xffe8e8);
		// the sand heaped round its foot
		L.ellipse(x + 0.5, y + 0.5, 5.5, 1.6, 0xf4e4c4); L.ellipse(x + 0.5, y, 3.5, 0.8, 0xfff0d4);
		settle(P, S, L, 0.35);
		P.rect(x - 3, y - 14, 7, 1, 0xf89a98); P.rect(x - 3, y - 13, 1, 9, 0xe0707e); P.px(x + 2, y - 12, 0xf8a8a4); P.px(x + 1, y - 9, 0xe8808a);
		S.glass = [x, y];
		// sunglasses lying folded on the towel
		x = Math.round(colX(-0.28, 2.35)); y = Math.round(rowG(2.35));
		P.z = Z_TOWEL; contact(P, x, y + 1, 9, 1.6, 0.3);
		P.z = Z_PROP;
		L = P.layer(x - 10, y - 8, 20, 10);
		L.line(x - 6, y - 3, x - 1, y - 6, 0xd08838); L.line(x + 1, y - 3, x + 6, y - 6, 0xb8702c);
		L.ellipse(x - 3.6, y - 1.4, 3.6, 2.6, 0xd88a3a); L.ellipse(x + 3.6, y - 1.4, 3.6, 2.6, 0xc87830);
		L.px(x - 6, y - 2, 0x7a3c1c); L.px(x - 2, y, 0x7a3c1c); L.px(x + 5, y - 3, 0x7a3c1c); L.px(x + 1, y, 0x8a4820);
		L.ellipse(x - 3.6, y - 1.4, 2.4, 1.5, 0x1c1c2a); L.ellipse(x + 3.6, y - 1.4, 2.4, 1.5, 0x1c1c2a);
		L.rect(x - 1, y - 2, 2, 1, 0xe8a050);
		settle(P, S, L, 0.4);
		// the lenses still hold the glare from outside
		P.px(x - 5, y - 1, 0x8ac0dc); P.px(x - 4, y - 2, 0xd8f2fa); P.px(x - 3, y - 3, 0x8ac0dc); P.px(x + 2, y - 1, 0x8ac0dc); P.px(x + 3, y - 2, 0xd8f2fa); P.px(x + 4, y - 3, 0x8ac0dc);
		// a sandwich in a plastic bag, half buried in the sand
		x = Math.round(colX(1.62, 2.75)); y = Math.round(rowG(2.75));
		P.z = Z_SAND; contact(P, x, y, 11, 2, 0.3);
		P.z = Z_PROP;
		L = P.layer(x - 12, y - 10, 24, 12);
		L.poly([x - 10, y - 1, x - 7, y - 7, x + 8, y - 8, x + 10, y - 2, x + 7, y + 1, x - 8, y + 1], 0xdfe9ee);
		L.lock = true;
		L.poly([x - 6, y - 1, x - 3, y - 6, x + 7, y - 6, x + 6, y - 1], 0xe8bc72);
		L.line(x - 5, y - 2, x + 6, y - 2, 0x86c24a); L.line(x - 4, y - 3, x + 6, y - 3, 0xf4d054); L.px(x - 1, y - 4, 0xe04a3a); L.px(x + 3, y - 4, 0xe04a3a);
		L.line(x - 3, y - 6, x + 7, y - 6, 0xb47a3a);
		L.line(x - 9, y - 1, x - 7, y - 7, 0x6ab0e0);
		L.lock = false;
		L.px(x + 5, y - 7, 0xffffff); L.px(x + 6, y - 7, 0xffffff); L.px(x - 4, y - 5, 0xffffff);
		// sand drifted over its left end
		L.ellipse(x - 7, y, 6, 2.6, 0xf6e8cc); L.ellipse(x - 8, y - 1, 3, 1.4, 0xfff2da);
		settle(P, S, L, 0.3);
		S.bag = [x, y];
		// the radio: red case, cream face, round speaker, a dial; its aerial is drawn as it sways
		x = Math.round(colX(1.25, 2.3)); y = Math.round(rowG(2.3));
		P.z = Z_SAND; contact(P, x, y, 16, 2.4, 0.4);
		P.z = Z_PROP;
		L = A.solid(null, [0x9c2e2c, 0xd8473a, 0xf47c5c], function (Q) {
			Q.poly([x - 13, y - 13, x + 11, y - 13, x + 13, y - 11, x + 13, y - 1, x + 12, y, x - 12, y, x - 13, y - 1], 1);
		}, { light: -1, ly: 1, hi: 1, lo: 1, keep: true, w: 32, h: 26, x: x - 15, y: y - 22 });
		L.rect(x - 12, y - 13, 24, 3, 0xf07060);
		L.rect(x - 11, y - 9, 22, 8, 0xf2e6c8); L.rect(x - 11, y - 2, 22, 1, 0xc8b89a);
		L.circle(x - 6, y - 5.5, 3.6, 0xc4b494);
		for (k = 0; k < 16; k++) { L.px(x - 8 + (k & 3) * 1.4, y - 8 + (k >> 2) * 1.4, 0x6a5a4e); }
		L.circle(x + 5.5, y - 5.5, 3, 0xd4a83a); L.circle(x + 5.5, y - 5.5, 2, 0xfff4d8); L.line(x + 5.5, y - 5.5, x + 6.8, y - 7, 0xd8402c);
		L.rect(x - 1, y - 8, 4, 1, 0xa8a098); L.rect(x - 1, y - 6, 3, 1, 0xa8a098);
		L.rect(x - 12, y - 14, 24, 1, 0xe8ecf0);
		L.line(x - 9, y - 14, x - 7, y - 19, 0x4a2c22); L.line(x - 7, y - 19, x + 5, y - 19, 0x4a2c22); L.line(x + 5, y - 19, x + 7, y - 14, 0x4a2c22);
		settle(P, S, L, 0.4);
		S.aerial = [x + 11, y - 14];
		// flip-flops kicked off where the shade ends, one in the sun
		x = 150; y = S.SE[x] < NONE ? S.SE[x] : 196;
		flipflop(P, S, x - 5, y + 2, 0.15);
		flipflop(P, S, x + 6, y, -0.25);
		// the hat's shadow on the towel (the hat itself is drawn as it rocks)
		x = Math.round(colX(-0.5, 1.95)); y = Math.round(rowG(1.95));
		P.z = Z_TOWEL; contact(P, x + 2, y + 2, 26, 9, 0.35);
		S.hatAt = [x, y];
		// the book, open on the towel (a loose page is drawn as it turns)
		x = Math.round(colX(BKX, BKZ)); y = Math.round(rowG(BKZ));
		P.z = Z_TOWEL; contact(P, x + 2, y + 2, 28, 9, 0.5); contact(P, x + 1, Math.round(rowG(BKZ - BKL - BKM)) + 1, 24, 2.2, 0.55);
		P.z = Z_PROP;
		L = P.layer(x - 32, y - 20, 64, 34); bookPaint(L, S, -1, 0); L.edge(0, -1, 0xfad6ae, 0.45); P.put(L);
		S.bookAt = [x, y];
		// further down the towel (the tall picture only): sun cream and a couple of shells
		if (P.bot > 290) {
			x = Math.round(colX(0.1, 1.02)); y = Math.round(rowG(1.02));
			contact(P, x, y + 2, 26, 5, 0.35);
			P.z = Z_PROP;
			L = A.solid(null, [0xc8a420, 0xf8e070, 0xfff6c0], function (Q) { Q.poly([x - 24, y - 4, x + 14, y - 9, x + 17, y - 2, x - 21, y + 3], 1); }, { light: -1, ly: 1, hi: 1, lo: 2, keep: true, w: 50, h: 20, x: x - 27, y: y - 13 });
			L.poly([x + 14, y - 9, x + 22, y - 10, x + 24, y - 3, x + 17, y - 2], 0xe8483c);
			L.line(x - 12, y - 4, x + 6, y - 7, 0x3a8ad8); L.line(x - 11, y - 2, x + 2, y - 4, 0x3a8ad8);
			settle(P, S, L, 0.3);
			for (k = 0; k < 3; k++) {
				a = [[-0.62, 1.2], [-0.2, 0.9], [-0.7, 0.8]][k]; x = Math.round(colX(a[0], a[1])); y = Math.round(rowG(a[1]));
				P.z = Z_PROP;
				L = P.layer(x - 6, y - 6, 12, 8);
				L.ellipse(x, y - 2, 4.5, 3, 0xf6d8c8); L.ellipse(x, y - 1, 3, 1.6, 0xe8b8a4);
				for (a = -3; a <= 3; a += 2) { L.line(x, y + 0.5, x + a, y - 4, 0xd89a88); }
				settle(P, S, L, 0.3);
			}
			// a child's bucket on the sand with a spade stuck in it
			x = Math.round(colX(0.52, 1.2)); y = Math.round(rowG(1.2));
			P.z = Z_SAND; contact(P, x + 2, y, 15, 3.5, 0.45);
			P.z = Z_PROP;
			L = A.solid(null, [0x1e5aa8, 0x2f86d8, 0x6ab8f0], function (Q) { Q.poly([x - 12, y - 24, x + 12, y - 24, x + 9, y + 0.5, x - 9, y + 0.5], 1); }, { light: -1, ly: 0.4, hi: 2, lo: 2, keep: true, w: 34, h: 52, x: x - 17, y: y - 50 });
			L.rect(x - 11, y - 7, 21, 1, 0x6ab8f0); L.rect(x - 11, y - 6, 21, 1, 0x1e5aa8);
			L.ellipse(x, y - 24, 12.4, 3.2, 0x2f86d8); L.ellipse(x, y - 24, 10.6, 2.4, 0x18386e); L.ellipse(x, y - 23.3, 9.6, 1.6, 0xead6ae);
			L.line(x - 12, y - 24, x - 1, y - 26.5, 0x8ed0f8);
			// the spade: a yellow handle leaning out of it
			L.line(x + 2, y - 24, x + 8, y - 44, 0xf6c443); L.line(x + 3, y - 24, x + 9, y - 44, 0xc89a20); L.rect(x + 5, y - 47, 7, 2, 0xf6c443); L.px(x + 5, y - 47, 0xfff0a0);
			// the handle of the bucket
			L.line(x - 12, y - 22, x - 9, y - 31, 0xd8dce8); L.line(x - 9, y - 31, x + 9, y - 31, 0xd8dce8); L.line(x + 9, y - 31, x + 12, y - 22, 0xb8bcd0);
			settle(P, S, L, 0.35);
		}
	}
	function flipflop(P, S, x, y, turn) {
		var L = P.layer(x - 8, y - 9, 16, 13), cs = Math.cos(turn), sn = Math.sin(turn);
		function T(u, v, o) { o[0] = x + u * cs - v * sn * 1.6; o[1] = y + (u * sn * 0.4 + v * cs) * 0.62; return o; }
		var p = [0, 0], q = [0, 0], pts = [], k, a;
		// the sole: a foot shape, a darker edge under it
		for (k = 0; k < 16; k++) { a = k / 16 * Math.PI * 2; T(Math.cos(a) * (Math.sin(a) < 0 ? 3.4 : 2.7), Math.sin(a) * 6.5, p); pts.push(p[0], p[1]); }
		L.poly(pts.map(function (v, i) { return i % 2 ? v + 1 : v; }), 0x4c8a2c);
		L.poly(pts, 0x96d04a);
		L.lock = true; L.poly(pts.map(function (v, i) { return i % 2 ? v - 0.7 : v + 0.5; }), 0xb2e06a); L.poly(pts, 0x96d04a, 0.5); L.lock = false;
		// the strap from the toe post back to either side
		T(0, -4.2, p); T(-2.6, 0.6, q); L.line(p[0], p[1], q[0], q[1], 0xf0508a);
		T(2.6, 0.6, q); L.line(p[0], p[1], q[0], q[1], 0xf0508a);
		L.px(p[0], p[1], 0xff8ab4);
		P.z = Z_SAND;
		settle(P, S, L, 0);
	}

	// ---------------------------------------------------------------- the pole
	function pole(P, S) {
		var y, t, X, Y, Z, x, w, k, yb = Math.round(rowG(BASE[2])), yh = Math.round(rowY(HUB[1], HUB[2])), xs, cx, top = Math.max(P.top, yh);
		P.z = Z_POLE;
		// the mound of sand round its foot and a dark ring where it goes in
		x = colX(BASE[0], BASE[2]);
		P.z = Z_SAND; contact(P, x, yb + 1, 12, 3, 0.55);
		P.z = Z_POLE;
		for (y = top; y <= yb; y++) {
			// the point of the pole on this row
			t = (y - yh) / Math.max(1, yb - yh);
			X = HUB[0] + (BASE[0] - HUB[0]) * t; Y = HUB[1] + (BASE[1] - HUB[1]) * t; Z = HUB[2] + (BASE[2] - HUB[2]) * t;
			cx = colX(X, Z); w = Math.max(3, F * 0.036 / Z); xs = Math.round(cx - w / 2);
			for (k = 0; k < Math.round(w); k++) {
				x = xs + k;
				P.px(x, y, k === 0 ? 0xd8c8cc : k === 1 ? 0xa8a2c8 : k >= Math.round(w) - 1 ? 0x4a4672 : k >= Math.round(w) - 2 ? 0x6a6698 : 0x8a86b6);
			}
			// the tilt joint, about half way up, and the runner the ribs' struts hang from near the top
			t = 1 - t;
			if (Math.abs(t - 0.53) < 0.012 || Math.abs(t - 0.88) < 0.016) { P.rect(xs - 1, y, Math.round(w) + 2, 1, Math.abs(t - 0.53) < 0.004 || Math.abs(t - 0.88) < 0.005 ? 0xb8b0d0 : 0x55507a); }
		}
		x = colX(BASE[0], BASE[2]);
		P.z = Z_PROP;
		P.ellipse(x, yb - 0.5, 6, 2, inShade(S, Math.round(x), yb, 0xf6e6c8, false));
		P.ellipse(x, yb - 1, 3.5, 1, inShade(S, Math.round(x), yb, 0xfff2d8, false));
		P.z = Z_POLE;
		y = Math.round(rowY(HUB[1] + (BASE[1] - HUB[1]) * 0.47, HUB[2] + (BASE[2] - HUB[2]) * 0.47));
		x = colX(HUB[0] + (BASE[0] - HUB[0]) * 0.47, HUB[2] + (BASE[2] - HUB[2]) * 0.47);
		P.rect(x + 3, y - 1, 2, 3, 0x3c3860);
		// the runner the struts hang from, and the cap on top
		x = colX(HUB[0] - AX[0] * 0.5, HUB[2] - AX[2] * 0.5); y = rowY(HUB[1] - AX[1] * 0.5, HUB[2] - AX[2] * 0.5);
		P.ellipse(x, y, 4.5, 3.2, 0x3a2a44); P.px(x - 2, y - 1, 0x8a7898);
		x = colX(HUB[0], HUB[2]); y = rowY(HUB[1], HUB[2]);
		P.circle(x, y, 4.5, 0x2e2034); P.circle(x - 1, y - 1, 1.5, 0x6a5068);
	}

	// ---------------------------------------------------------------- the canopy
	var GR = PX.grad([[0, 0x4a1a3e], [0.35, 0x942c46], [0.68, 0xc84446], [1, 0xf47458]]);
	var GC = PX.grad([[0, 0x6a5470], [0.35, 0xae8c80], [0.68, 0xdcb890], [1, 0xfae4b8]]);
	var GRV = PX.grad([[0, 0x4a1834], [0.5, 0x9c3048], [1, 0xe0604e]]);
	var GCV = PX.grad([[0, 0x6c5866], [0.5, 0xbc9e86], [1, 0xf4dab0]]);
	function canopyCol(kind, a, phi) {
		var j = panelOf(phi), u = across(phi), red = !(j & 1), rr, f;
		if (kind === 1) {
			rr = -a / DROP;
			f = 0.12 + 0.36 * FACE[j] + 0.26 * rr * rr + 0.07 * Math.sin(Math.PI * u) - (rr < 0.14 ? (0.14 - rr) * 2.5 : 0);
			if (u < 0.045 || u > 0.955) { f -= 0.08; }
			f = clamp(f, 0, 1);
			return red ? GR(f) : GC(f);
		}
		f = clamp(0.18 + 0.5 * FACEV[j] + 0.12 * Math.sin(Math.PI * u), 0, 1);
		return red ? GRV(f) : GCV(f);
	}
	function hemCol(phi) { return (panelOf(phi) & 1) ? 0x8a6a66 : 0x4a1630; }
	function canopyRows(y0, y1) {
		return function (P, S) {
			var a = Math.max(y0, P.top), b = Math.min(y1, HZ), out = [0, 0, 0, 0], out2 = [0, 0, 0, 0], i;
			P.z = Z_CANOPY;
			if (!S.VB) {
				S.VB = new Int16Array(480); S.VK = new Uint8Array(480); S.VC = new Int32Array(480); S.VH = new Int32Array(480);
				for (i = 0; i < 480; i++) { S.VB[i] = -NONE; }
			}
			if (b <= a) { return; }
			P.dith = PX.SOFT;
			P.rect(0, a, 480, b - a, function (x, y) {
				var dx = (x + 0.5 - CX) / F, dy = -(y + 0.5 - HZ) / F, k = hit(out, 0, 0, 0, dx, dy, 1), c;
				if (!k) { return -1; }
				c = canopyCol(k, out[2], out[3]);
				if (k === 2) {
					S.VK[x] = Math.min(255, S.VK[x] + 1);
					// the last few rows of the hanging edge are left off the picture: drawn as it flaps
					if (hit(out2, 0, 0, 0, dx, -(y + RET + 0.5 - HZ) / F, 1) !== 2) { S.VC[x] = c; S.VH[x] = hemCol(out[3]); return -1; }
					S.VB[x] = Math.max(S.VB[x], y);
				}
				return c;
			});
			P.dith = 0;
		};
	}
	// the ribs and their struts, the seam along the rim, the cap on top
	function rp(s, ph, o) {
		// a point s of the way from the top of the canopy to the rim at angle ph, onto the screen
		var rx = Math.sin(ph) * UU[0] + Math.cos(ph) * VV[0], ry = Math.sin(ph) * UU[1] + Math.cos(ph) * VV[1], rz = Math.sin(ph) * UU[2] + Math.cos(ph) * VV[2];
		var X = HUB[0] + s * (RAD * rx - DROP * AX[0]), Y = HUB[1] + s * (RAD * ry - DROP * AX[1]), Z = HUB[2] + s * (RAD * rz - DROP * AX[2]);
		o[0] = colX(X, Z); o[1] = rowY(Y, Z); o[2] = Z;
		return o;
	}
	function ribs(P, S) {
		var j, s, ph, p = [0, 0, 0], q = [0, 0, 0], rn, k;
		P.z = Z_CANOPY;
		for (j = 0; j < NP; j++) {
			ph = (j + 0.5) * PW;
			rp(0.03, ph, q);
			for (s = 0.06; s <= 1.001; s += 0.03) {
				rp(s, ph, p);
				if (p[2] > 0.15 && q[2] > 0.15 && p[1] > P.top - 40 && q[1] > P.top - 40) { P.line(q[0], q[1], p[0], p[1], s < 0.3 ? 0x3a2436 : 0x4e3044); }
				q[0] = p[0]; q[1] = p[1]; q[2] = p[2];
			}
		}
		// the seam where the canopy meets its hanging edge
		rp(1, -Math.PI, q);
		for (k = 1; k <= 240; k++) {
			rp(1, -Math.PI + k / 240 * Math.PI * 2, p);
			if (p[2] > 0.3 && q[2] > 0.3) { P.line(q[0], q[1], p[0], p[1], 0x5a2a3e, 1, 0.55); }
			q[0] = p[0]; q[1] = p[1]; q[2] = p[2];
		}
		// struts from the runner on the pole up to each rib
		rn = [colX(HUB[0] - AX[0] * 0.5, HUB[2] - AX[2] * 0.5), rowY(HUB[1] - AX[1] * 0.5, HUB[2] - AX[2] * 0.5)];
		for (j = 0; j < NP; j++) {
			rp(0.4, (j + 0.5) * PW, p);
			if (p[2] > 0.2) { P.line(rn[0], rn[1], p[0], p[1], 0x34203a); }
		}
	}

	// ---------------------------------------------------------------- moving things, painted once
	// the straw hat lying on the towel, crown up; tilt -1, 0, 1 rocks it on its brim
	function hatPaint(Q, S, tilt) {
		var c = S.hatAt, cx = c[0], cy = c[1];
		Q.rect(cx - 30, cy - 24, 60, 36, function (px, py) {
			var lx = px + 0.5 - cx, ly = py + 0.5 - cy + tilt * lx / 25 * 3, bx = lx / 25, by = ly / 10, cb, ct, band, v;
			lx -= tilt * 1.3 * Math.max(0, -ly) / 12;
			cb = (lx / 12.5) * (lx / 12.5);
			// the crown: a dome standing on the brim
			if (cb < 1) {
				ct = -7 - 7.5 * Math.sqrt(1 - cb);
				band = 3.8 * Math.sqrt(1 - cb);
				if (ly >= ct && ly <= band) {
					if (ly > band - 3.2) { return lx > 7 && ly > band - 2.6 ? 0x1e3270 : 0x2c4690; }
					v = (lx + 12.5) / 25;
					return ((px + (py >> 1)) & 1) ? mix(0xfae8b0, 0xc49a58, v * 0.75) : mix(0xf0d898, 0xb88c4c, v * 0.75);
				}
			}
			// the brim
			if (bx * bx + by * by < 1) {
				if (bx * bx + (by - 0.12) * (by - 0.12) > 0.86 && by > 0) { return 0xa8844c; }
				v = Math.sqrt(bx * bx + by * by);
				return ((px + py) & 1) ? mix(0xfcecb8, 0xd8b878, v * 0.6) : mix(0xf4e0a4, 0xccac6c, v * 0.6);
			}
			return -1;
		});
		// the ribbon's bow and tails on the brim
		Q.ellipse(cx + 9, cy + 1.5 - tilt * 0.7, 2.4, 1.6, 0x2c4690); Q.ellipse(cx + 12.5, cy + 1 - tilt * 0.9, 2.4, 1.6, 0x2c4690);
		Q.line(cx + 10, cy + 2 - tilt, cx + 13, cy + 7 - tilt, 0x1e3270); Q.line(cx + 11, cy + 2 - tilt, cx + 16, cy + 5 - tilt, 0x2c4690);
		Q.px(cx + 10.5, cy + 1 - tilt, 0x5a78c8);
		Q.each(function (px, py, col) { return mix(mix(inShade(S, px, py, col, false), col, 0.22), 0xf4dcb2, 0.24); });
		Q.edge(0, -1, 0xfad6ae, 0.65);
	}
	// The paperback, lying open face up on the towel with its spine running away from us: a coral cover, two blocks of
	// cream pages curving up from the gutter, a red ribbon. bookPaint draws the book (page < 0), or only a loose page
	// standing off it: page is the angle of its root, from lying to the right (0) to lying to the left (PI); dir the way
	// it turns (1: right to left), which decides the way its free edge trails.
	var BKX = 0.03, BKZ = 1.56, BKB = 0.28, BKL = 0.088, BKW = 0.118, BKM = 0.015;
	var BKS = [Math.sin(BKB), Math.cos(BKB)], BKA = [Math.cos(BKB), -Math.sin(BKB)], BLB = norm3(0.2, 0.55, 1);
	// it lifts, flutters, then goes over
	var PAGE = [0.12, 0.3, 0.5, 0.38, 0.56, 0.86, 1.25, 1.7, 2.15, 2.55, 2.86, 3.02];
	// the height of the pages at s, the share of the way from the gutter to the edge
	function bkH(s) { return 0.006 + 0.017 * (1 - Math.exp(-s * 7)) - 0.004 * s; }
	function bk(al, ac, up, o, k) {
		var X = BKX + al * BKS[0] + ac * BKA[0], Z = BKZ + al * BKS[1] + ac * BKA[1];
		o[k] = colX(X, Z); o[k + 1] = rowY(-EYE + up, Z);
	}
	// how squarely a piece of the book faces the light from the sunlit sand: its normal given across the book and up
	function facing(nac, nup) {
		var l = Math.sqrt(nac * nac + nup * nup);
		return (nac * BKA[0] * BLB[0] + nup * BLB[1] + nac * BKA[1] * BLB[2]) / l;
	}
	// a colour on the book where it is, in the shade and warmed by that light: f how squarely it faces the light,
	// keep how much of its own colour a strong colour holds against the blue of the shade
	function bkCol(S, c, al, ac, up, f, o, keep) {
		bk(al, ac, up, o, 0);
		if (keep) { return mix(mix(inShade(S, Math.round(o[0]), Math.round(o[1]), c, false), c, keep), BOUNCE, clamp(0.1 + 0.2 * f, 0, 0.3)); }
		return mix(mix(inShade(S, Math.round(o[0]), Math.round(o[1]), c, false), c, 0.3), 0xf4dcb2, clamp(0.4 + 0.36 * f, 0, 0.78));
	}
	function bookPaint(Q, S, page, dir) {
		var q = [0, 0, 0, 0, 0, 0, 0, 0], o = [0, 0], p2 = [0, 0, 0, 0], N = 12, sd, k, i, s0, s1, h0, h1, m, c, c2, al, ac, up, ac1, up1, th, lag;
		if (page < 0) {
			// the cover, a little bigger than the pages, its edges darker
			bk(-BKL - BKM, -BKW - BKM, 0.003, q, 0); bk(BKL + BKM, -BKW - BKM, 0.003, q, 2); bk(BKL + BKM, BKW + BKM, 0.003, q, 4); bk(-BKL - BKM, BKW + BKM, 0.003, q, 6);
			Q.poly(q, bkCol(S, 0xf26a4a, 0, 0, 0.003, 0.8, o, 0.62));
			c = bkCol(S, 0xb83c34, -BKL, 0, 0, 0.1, o, 0.5);
			bk(-BKL - BKM, -BKW - BKM, 0.001, q, 0); bk(-BKL - BKM, BKW + BKM, 0.001, q, 2); bk(BKL + BKM, -BKW - BKM, 0.001, q, 4);
			Q.line(q[0], q[1], q[2], q[3], c); Q.line(q[0], q[1], q[4], q[5], c);
			// the outer edge of the left block: the edges of its pages
			bk(-BKL, -BKW, 0.004, q, 0); bk(BKL, -BKW, 0.004, q, 2); bk(BKL, -BKW, bkH(1), q, 4); bk(-BKL, -BKW, bkH(1), q, 6);
			Q.poly(q, bkCol(S, 0xe2d4ba, 0, -BKW, 0.01, 0.35, o));
			for (sd = -1; sd <= 1; sd += 2) {
				// the pages, strip by strip from the gutter out: brighter where they turn up to the light, dark deep in the gutter
				for (k = 0; k < N; k++) {
					s0 = k / N; s1 = (k + 1) / N; h0 = bkH(s0); h1 = bkH(s1); m = (h1 - h0) / (BKW / N) * sd;
					bk(-BKL, sd * BKW * s0, h0, q, 0); bk(BKL, sd * BKW * s0, h0, q, 2); bk(BKL, sd * BKW * s1, h1, q, 4); bk(-BKL, sd * BKW * s1, h1, q, 6);
					c = bkCol(S, 0xfbf4e4, 0, sd * BKW * (s0 + s1) / 2, (h0 + h1) / 2, facing(-m, 1), o);
					if (s0 < 0.12) { c = mix(c, 0x2a2650, 0.42 * (1 - s0 / 0.12)); }
					Q.poly(q, c);
				}
				// lines of print across each page, the last one short
				c = mix(bkCol(S, 0xfbf4e4, 0, sd * BKW * 0.5, 0.02, 0.5, o), 0x4a4670, 0.22);
				for (i = 0; i < 6; i++) {
					al = -BKL * 0.72 + i * BKL * 0.28;
					for (k = 0; k < 8; k++) {
						s0 = 0.16 + k * 0.09; s1 = s0 + 0.09;
						if (s1 > 0.9 || (i === 5 && s1 > 0.55)) { break; }
						bk(al, sd * BKW * s0, bkH(s0) + 0.001, q, 0); bk(al, sd * BKW * s1, bkH(s1) + 0.001, q, 2);
						Q.line(q[0], q[1], q[2], q[3], c);
					}
				}
				// the end of the block toward us: the edges of the pages in fine lines
				c = bkCol(S, 0xeee2ca, -BKL, sd * BKW * 0.5, 0.01, 0.15, o); c2 = mix(c, 0x6a6078, 0.25);
				for (k = 0; k < N; k++) {
					s0 = k / N; s1 = (k + 1) / N;
					bk(-BKL, sd * BKW * s0, bkH(s0), q, 0); bk(-BKL, sd * BKW * s1, bkH(s1), q, 2); bk(-BKL, sd * BKW * s1, 0.004, q, 4); bk(-BKL, sd * BKW * s0, 0.004, q, 6);
					Q.poly(q, function (px, py) { return py & 1 ? c2 : c; });
				}
			}
			// the ribbon, out of the gutter and down over the end toward us
			bk(BKL * 0.4, 0.003, bkH(0) + 0.001, q, 0); bk(-BKL, 0.003, bkH(0) + 0.001, q, 2); bk(-BKL - 0.005, 0.008, 0.002, q, 4); bk(-BKL - 0.03, 0.022, 0.001, q, 6);
			c = bkCol(S, 0xe62a3e, 0, 0, 0.01, 0.4, o, 0.55);
			Q.line(q[0], q[1], q[2], q[3], c); Q.line(q[2], q[3], q[4], q[5], c); Q.line(q[4], q[5], q[6], q[7], c);
			return;
		}
		// one loose page from the gutter: strip by strip out to its free edge, which trails behind as it turns
		lag = 0.9 * Math.sin(page) * dir; ac = 0; up = bkH(0) + 0.001; c = 0;
		for (k = 0; k < 10; k++) {
			th = page - lag * (k + 0.5) / 10;
			ac1 = ac + BKW / 10 * Math.cos(th); up1 = up + BKW / 10 * Math.sin(th);
			// lying on a block it rests on it, never in it
			up1 = Math.max(up1, bkH(Math.min(1, Math.abs(ac1) / BKW)) + 0.0015);
			bk(-BKL * 0.97, ac, up, q, 0); bk(BKL * 0.97, ac, up, q, 2); bk(BKL * 0.97, ac1, up1, q, 4); bk(-BKL * 0.97, ac1, up1, q, 6);
			c = bkCol(S, 0xfdf8ec, 0, (ac + ac1) / 2, (up + up1) / 2, 0.15 + Math.abs(facing(-Math.sin(th), Math.cos(th))), o);
			Q.poly(q, c);
			// while it lies nearly flat the print on its face shows
			if (k > 1 && k < 9 && (k & 1) && (page < 0.9 || page > 2.25)) {
				for (i = 0; i < 5; i++) { bk(-BKL * 0.7 + i * BKL * 0.3, ac, up + 0.001, p2, 0); bk(-BKL * 0.7 + i * BKL * 0.3, ac1, up1 + 0.001, p2, 2); Q.line(p2[0], p2[1], p2[2], p2[3], mix(c, 0x4a4670, 0.2)); }
			}
			Q.line(q[6], q[7], q[0], q[1], mix(c, 0x5a5478, 0.28));
			ac = ac1; up = up1;
		}
		// its free edge, a fine darker line
		Q.line(q[4], q[5], q[6], q[7], mix(c, 0x5a5478, 0.4));
	}
	// The herring gull, side on and facing left: white head and body, grey back, black wing tips, yellow bill with a red
	// spot, pink legs. pose: 0 standing, 1 and 2 walking, 3 peering forward, 4 hopping with its wings up.
	function gullPaint(Q, pose) {
		var hx = pose === 3 ? 5.5 : 7, hy = pose === 3 ? 9.5 : 7, by = pose === 4 ? 12 : 13.5, L, W, f1 = 11.5, f2 = 16.5, fy = 23;
		if (pose === 1) { f1 = 9.5; f2 = 17; } else if (pose === 2) { f1 = 13; f2 = 18.5; }
		if (pose === 4) { fy = 20; }
		Q.line(13, by + 3, f1, fy, 0xe8a090); Q.line(16, by + 3, f2, fy, 0xd08878);
		Q.rect(f1 - 1.5, fy, 3, 1, 0xc87868); Q.rect(f2 - 1, fy, 3, 1, 0xb87060);
		L = A.solid(null, [0xb4b8c6, 0xeef0f2, 0xffffff], function (B) {
			B.ellipse(15, by, 7.6, 4.6, 1);
			B.ellipse(hx + 2, hy + 2.6, 3, 3.8, 1);
			B.circle(hx, hy, 3.4, 1);
			B.poly([20, by - 2.5, 26, by - 4, 25.5, by - 1.8, 20.5, by + 1.8], 1);
		}, { light: -1, ly: 0.8, hi: 1, lo: 2, w: 30, h: 26, x: 0, y: 0 });
		Q.put(L);
		W = A.solid(null, [0x727c8c, 0x98a3b2, 0xbcc6d2], function (B) {
			if (pose === 4) { B.poly([10, by - 2, 14, by - 11, 20, by - 13, 24, by - 9, 21, by - 1], 1); }
			else { B.poly([9.5, by - 3.4, 16, by - 4.8, 22, by - 4, 26.5, by - 1.6, 21, by + 1, 11.5, by + 1.6], 1); }
		}, { light: -1, ly: 1, hi: 1, lo: 1, w: 30, h: 26, x: 0, y: 0 });
		Q.put(W);
		if (pose === 4) { Q.poly([20, by - 13, 25, by - 11, 24, by - 9, 21, by - 10], 0x22222a); Q.px(22, by - 11, 0xffffff); }
		else { Q.poly([22, by - 4, 27, by - 1.8, 25, by + 0.2, 21.5, by - 0.8], 0x22222a); Q.px(24, by - 2, 0xffffff); Q.line(12, by + 1, 20, by + 0.6, 0xf4f6f8); }
		Q.poly([hx - 2.8, hy + 0.4, hx - 6.6, hy + 1.2, hx - 6.6, hy + 2.3, hx - 2.6, hy + 2.2], 0xf2c43a);
		Q.px(hx - 6, hy + 2, 0xe04030);
		Q.px(hx - 1, hy - 1, 0x1c1c22); Q.px(hx - 1, hy - 2, 0xf8f0a0);
	}

	function sprites(P, S) {
		var k, out = [], LYB = { R: 0xe2302c, K: 0x1a1414, k: 0x141010, w: 0xf4f4f0, W: 0xc8d4e4 };
		P.z = Z_PROP;
		// the hat, rocking: 0 still, 1 and 2 tipped either way
		for (k = 0; k < 3; k++) { (function (tl) { var L = P.layer(S.hatAt[0] - 32, S.hatAt[1] - 26, 64, 40); hatPaint(L, S, tl); out.push(P.sprite(L.trim())); })([0, -1, 1][k]); }
		S.hat = out;
		// a loose page of the book turning over, right to left and left to right
		S.book = { rl: [], lr: [] };
		function bf(pg, dir) { var L = P.layer(S.bookAt[0] - 32, S.bookAt[1] - 36, 64, 50); bookPaint(L, S, pg, dir); return P.sprite(L.trim()); }
		for (k = 0; k < PAGE.length; k++) { S.book.rl.push(bf(PAGE[k], 1)); S.book.lr.push(bf(Math.PI - PAGE[k], -1)); }
		// the gull
		S.gull = [];
		for (k = 0; k < 5; k++) { (function (pose) { S.gull.push(P.sprite(30, 26, function (Q) { gullPaint(Q, pose); })); })(k); }
		// a ladybird: walking, wing cases open, flying
		S.lady = [P.sprite([".RRR..", "RRKRkw", "RKRRkk", ".RRR.."], LYB), P.sprite(["R..R..", "RKKRkw", "RKKKkk", "R..R.."], LYB), P.sprite(["W.W...", "WRRkk.", ".RRkk.", "W.W..."], LYB)];
		// the kite, tipped three ways
		S.kite = [];
		for (k = 0; k < 3; k++) {
			(function (a) {
				S.kite.push(P.sprite(18, 20, function (Q) {
					var cs = Math.cos(a), sn = Math.sin(a), c = [9, 9], o = [[0, -8], [5.5, -2], [0, 8], [-5.5, -2]], p = [], i;
					for (i = 0; i < 4; i++) { p.push(c[0] + o[i][0] * cs - o[i][1] * sn, c[1] + o[i][0] * sn + o[i][1] * cs); }
					Q.poly([p[0], p[1], p[2], p[3], c[0], c[1]], 0xe8463a); Q.poly([p[2], p[3], p[4], p[5], c[0], c[1]], 0x3a7ad8);
					Q.poly([p[4], p[5], p[6], p[7], c[0], c[1]], 0xf6c83c); Q.poly([p[6], p[7], p[0], p[1], c[0], c[1]], 0xffffff);
					Q.line(p[0], p[1], p[4], p[5], 0x5a4a40); Q.line(p[2], p[3], p[6], p[7], 0x5a4a40);
				}));
			})([-0.22, 0, 0.22][k]);
		}
		// a small plane towing a blank banner, and a motor boat
		S.plane = P.sprite(["......kb.....kkkkkkkkkkkkkkkkkkkkk", "wbbbbbbbb----kWWWWWWWWWWWWWWWWWWWk", ".kkk.k.......kWrrWrWrrrWWrrWrWrrWk", ".............kWWWWWWWWWWWWWWWWWWWk", ".............kkkkkkkkkkkkkkkkkkkkk"], { W: 0xfffaf0, r: 0xe8483c, k: 0x5a5a6a, b: 0x3a6ab8, w: 0xd8dce4, "-": 0x9aa0aa });
		S.boat = P.sprite(["...k...", "..kD...", "WWRWWWw", ".bbbbb."], { k: 0x4a3028, D: 0xd89070, W: 0xffffff, R: 0xe8483c, w: 0xd8e0e8, b: 0x3a6ab8 });
		// a cloud over the sun: the sunlit world and the glow of the canopy dim
		S.dim = P.variant(function (Q) {
			var SM = S.SM;
			Q.each(function (px, py, c) {
				var z = Q.zb[(py - Q.oy) * Q.w + px - Q.ox];
				if (z >= Z_CANOPY && z < Z_POLE) { return PX.mul(c, 0xc4bcc8); }
				if (z === Z_SKY) { return mix(c, 0xd8e2e6, 0.3); }
				if (z >= Z_POLE || (py >= HZ && SM[(py - S.top) * 480 + px])) { return -1; }
				return dimC(c);
			});
		});
	}

	// ---------------------------------------------------------------- what moves
	function start(R, S) {
		var r = R.rnd, top = R.top, rows = R.bot - R.top, ib = R.ib, zb = R.zb, BY = PX.BAYER, io = PX.ease.io, i, k, x;
		var tShade = R.table(function (c) { return shadeC(c, 2); }), tDim = R.table(dimC), tSwash = R.table(function (c) { return mix(PX.mul(c, 0xc4dce0), 0x9ad8d4, 0.4); });
		var tWet = R.table(function (c) { return PX.mul(c, 0xd8d0c4); }), tSunShadow = R.table(function (c) { return PX.mul(c, 0xc0b8cc); });
		var SE = S.SE, SEn = new Int16Array(480), SUNI = new Uint8Array(480 * BAND), VB = S.VB, VK = S.VK, VCi = new Uint8Array(480), VHi = new Uint8Array(480);
		for (i = 0; i < SUNI.length; i++) { SUNI[i] = S.SUN[i] >= 0 ? R.col(S.SUN[i]) : 0; }
		var VCd = new Uint8Array(480), VHd = new Uint8Array(480);
		for (x = 0; x < 480; x++) { SEn[x] = SE[x]; if (VB[x] > -NONE) { VCi[x] = R.col(S.VC[x]); VHi[x] = R.col(S.VH[x]); VCd[x] = R.col(PX.mul(S.VC[x], 0xc4bcc8)); VHd[x] = R.col(PX.mul(S.VH[x], 0xc4bcc8)); } }
		S.SUN = null; S.SM = null; S.VC = null; S.VH = null;
		var PAT = new Uint8Array(4096), ROW = new Uint8Array(480);
		for (i = 0; i < 4096; i++) { PAT[i] = (hash(i & 63, i >> 6, 91) * 255) | 0; }
		var cFoam = R.col(0xffffff), cFoam2 = R.col(0xe2f4f2), cWave = R.col(0xd6f2f0), cLine = R.col(0xc8d0d8), cTail = [R.col(0xe8463a), R.col(0xf6c83c)];
		var cHair = [R.col(0x3a2820), R.col(0x6a4a30), R.col(0xe8c050)], cSkin = R.col(0xd8946e), cAer = R.col(0x9a96bc), cAerTip = R.col(0xe0dcf0), cAerDk = R.col(0x5a5684);
		var cDrop = R.col(0xffffff), cDrop2 = R.col(0xffc8c8), cFlag = [R.col(0xe8483c), R.col(0xff7a64)];
		var wind = FX.wind(R, { base: 0.1, gust: 0.5, speed: 0.5 });
		var glitter = FX.twinkle(R, S.glit, { cols: [0xd8f4f4, 0xffffff], speed: 3.2, rest: 0.45, z: Z_SEA });
		var glints = FX.ripples(R, { x0: 80, x1: 480, y0: HZ + 2, y1: 146, z: Z_SEA, n: 70, cols: [0xffffff, 0xc8f0f0], near: 6, speed: 0.8 });
		var rings = FX.rings(R, { col: 0xe8f8f8, z: Z_SEA, flat: 0.3 });
		var flock = FX.flock(R, { col: 0x8a96a8, y0: 70, y1: 104, z: Z_SKY, every: [30, 60], n: [2, 4], speed: 10 });
		// the breeze off the sea, the story of the scene: it begins every 24 to 34 seconds
		var bz = { t: -1, next: 8 + r() * 4 }, g = 0, tb = 0;
		// a cloud over the sun now and then
		var cl = { t: -1, next: 46 + r() * 20, hold: 5, lv: 0 };
		// the book: which side the loose page lies on, and its turn
		var book = { side: 0, t: -1, due: false }, oBook = { z: Z_PROP }, oHat = { z: Z_PROP };
		// the gull that wants the sandwich
		var gull = { st: 0, wait: 14 + r() * 8, x: 500, y: 0, tm: 0, tries: 0, face: 1, hx: 0, hop: 0 }, GX = 456, GY = 189;
		// the ladybird crossing the towel
		var lb = { st: 0, x: 148, y: 263, tm: 0, wait: 0, stop: 6 + r() * 4, vx: 0, vy: 0 }, oLady = { z: Z_TOWEL + 1, table: null };
		oLady.table = R.table(function (c) { return mix(shadeC(c, 2), c, 0.45); });
		// far swimmers, the kite, the boat and the plane
		var sw = [[262, 124, 0], [281, 127, 1.7], [372, 126, 3.1], [394, 131, 4.4]], swT = [0, 0, 0, 0];
		var kite = { x: 44, y: 91 }, oKite = { z: Z_SKY + 2, table: null }, KA = S.hand;
		var boat = { t: -1, wait: 60 + r() * 50, x: 0, v: 0 }, oBoat = { z: Z_SEA, flip: false }, plane = { t: -1, wait: 90 + r() * 60, x: 0 }, oPlane = { z: Z_SKY };
		var drop = { t: -1, wait: 3 + r() * 3, x: 0 }, flagPh = 0;
		var waves = [0, 0.34, 0.68], moved = false;
		// whole-number tables for the loops that run along every column: the water's edge, how far the wash runs up, how far
		// the umbrella's hanging edge moves, a sine
		var WLi = new Int16Array(480), D16 = new Int16Array(480), SW16 = new Int16Array(480), VA16 = new Int16Array(480), SIN = new Int16Array(1024);
		for (x = 0; x < 480; x++) {
			WLi[x] = Math.floor(WL[x]); D16[x] = Math.round((WL[x] - HZ) * 16); SW16[x] = Math.round((1 + (WL[x] - HZ) * 0.09) * 16);
			VA16[x] = Math.round(clamp(VK[x] * 0.3, 1, 4.5) * 16);
		}
		for (i = 0; i < 1024; i++) { SIN[i] = Math.round(Math.sin(i / 1024 * Math.PI * 2) * 256); }
		function vis(sp, x2) { return x2 + sp.w > R.x0 && x2 < R.x1; }
		// a gull's pixels shaded where they stand in the umbrella's shade
		function gullDraw(sp, x2, y2, flip) {
			var w = sp.w, h = sp.h, q = sp.q, sx, sy, v, px2, py2, i2;
			if (!vis(sp, x2)) { return; }
			for (sy = 0; sy < h; sy++) {
				py2 = y2 + sy - top; if (py2 < 0 || py2 >= rows) { continue; }
				for (sx = 0; sx < w; sx++) {
					v = q[sy * w + (flip ? w - 1 - sx : sx)]; if (!v) { continue; }
					px2 = x2 + sx; if (px2 < 0 || px2 > 479) { continue; }
					i2 = py2 * 480 + px2; if (zb[i2] > Z_PROP) { continue; }
					ib[i2] = y2 + sy >= SEn[px2] + (BY[(px2 & 3) | ((y2 + sy) & 3) << 2] < 8 ? 1 : 0) ? tShade[v] : cl.t >= 0 ? tDim[v] : v;
				}
			}
		}
		function bookFrame() {
			if (book.t < 0) { return null; }
			return (book.side ? S.book.lr : S.book.rl)[Math.min(PAGE.length - 1, Math.floor(book.t / 2.45 * PAGE.length))];
		}

		// the breeze and the cloud: timers, start to start
		function weather(dt) {
			var a;
			bz.next -= dt; cl.next -= dt;
			if (bz.t < 0 && bz.next <= 0 && cl.t < 0) { bz.t = 0; bz.next = 24 + r() * 10; book.due = true; }
			if (bz.t >= 0) { bz.t += dt; if (bz.t > 8) { bz.t = -1; } }
			tb = bz.t < 0 ? 0 : bz.t;
			g = bz.t < 0 ? 0 : tb < 1.2 ? io(tb / 1.2) : tb < 4 ? 1 : 1 - io((tb - 4) / 4);
			if (cl.t < 0 && cl.next <= 0 && bz.t < 0) { cl.t = 0; cl.next = 55 + r() * 25; cl.hold = 4.5 + r() * 2.5; }
			if (cl.t >= 0) {
				cl.t += dt;
				a = cl.t < 1 ? cl.t : cl.t < 1 + cl.hold ? 1 : 2 + cl.hold - cl.t;
				if (a <= 0) { cl.t = -1; cl.lv = 0; } else { R.fade(S.dim, a); cl.lv = (a * 16) | 0; }
			}
		}
		// far off: the plane, birds, the kite
		function sky2(dt, t) {
			var a, j, x2, y2, sp;
			if (plane.t < 0) { plane.wait -= dt; if (plane.wait < 0 && R.life > 0) { plane.t = 0; plane.x = 500; } }
			else {
				plane.t += dt; plane.x -= 16 * dt;
				if (vis(S.plane, plane.x)) { R.spr(S.plane, plane.x, 96 + Math.round(Math.sin(plane.t * 0.8)), oPlane); }
				if (plane.x < -40) { plane.t = -1; plane.wait = 110 + r() * 70; }
			}
			flock.draw(dt);
			a = wind.at(kite.x);
			kite.x = 44 + Math.sin(t * 0.37) * 6 + Math.sin(t * 1.1) * 1.5 + g * 7;
			kite.y = 91 + Math.sin(t * 0.53) * 3 - g * 6 + Math.sin(t * 2.3) * a;
			oKite.table = cl.t >= 0 ? tDim : null;
			x2 = Math.round(kite.x); y2 = Math.round(kite.y);
			if (x2 - 12 > R.x1 || Math.max(x2, KA[0]) + 12 < R.x0) { return; }
			R.line(x2 - 1, y2 + 6, KA[0], KA[1], cLine, Z_SAND);
			for (j = 0; j < 9; j++) { R.px(x2 + Math.round(Math.sin(t * 5 - j * 0.8) * (1 + j * 0.25)) - (j >> 2), y2 + 8 + j, cTail[(j >> 1) & 1], Z_SAND); }
			sp = S.kite[a + g > 0.7 || Math.sin(t * 1.9) > 0.6 ? 2 : Math.sin(t * 1.3) < -0.7 ? 0 : 1];
			R.spr(sp, x2 - 9, y2 - 9, oKite);
		}
		// swells rolling in, breaking and washing up the sand
		function seaWaves(dt, t) {
			var j, x2, y2, a, f, k, thr, c, en, n, row, ry, dry, tq = (Math.floor(t * 8) & 63) << 6, x0 = Math.max(R.x0, 80), x1 = R.x1;
			for (j = 0; j < 3; j++) {
				waves[j] += dt / 7; if (waves[j] >= 1) { waves[j] -= 1; }
				a = waves[j];
				if (a < 0.72) {
					// a swell line coming in
					f = a / 0.72; k = Math.round((0.3 + a * 0.97) * 256); thr = (40 + f * 150) | 0; c = f > 0.6 ? cFoam2 : cWave;
					for (x2 = x0; x2 < x1; x2++) {
						if (D16[x2] < 48) { continue; }
						y2 = HZ + ((D16[x2] * k + 2048) >> 12);
						if (y2 < WLi[x2] - 1 && PAT[(x2 & 63) | (((j * 21) & 63) << 6)] < thr) { R.px(x2, y2, c, Z_SEA); }
					}
					continue;
				}
				// breaking at the edge and running up the sand, then back, leaving wet sand that dries
				f = (a - 0.72) / 0.28; k = Math.round(Math.sin(Math.PI * Math.min(1, f * 1.3)) * 256); dry = f > 0.6 ? ((1 - f) * 40) | 0 : 0;
				for (x2 = x0; x2 < x1; x2++) {
					if (D16[x2] < 48) { continue; }
					y2 = WLi[x2]; en = (k * SW16[x2] + 2048) >> 12;
					for (n = 0; n <= en; n++) {
						ry = y2 + n - top; if (ry < 0 || ry >= rows) { continue; }
						row = ry * 480 + x2; if (zb[row] !== Z_SAND) { continue; }
						ib[row] = n === en || PAT[((x2 + n * 7) & 63) | (((j * 13 + n) & 63) << 6)] < 40 ? cFoam : tSwash[ib[row]];
					}
					for (n = en + 1; dry > 0 && n * 16 <= SW16[x2]; n++) {
						ry = y2 + n - top; if (ry < 0 || ry >= rows) { continue; }
						row = ry * 480 + x2;
						if (zb[row] === Z_SAND && BY[(x2 & 3) | ((y2 + n) & 3) << 2] < dry) { ib[row] = tWet[ib[row]]; }
					}
					if (f < 0.4) { for (n = -1; n >= -2; n--) { if (PAT[((x2 * 3 + n) & 63) | tq] < 120) { R.px(x2, y2 + n, cFoam, Z_SEA); } } }
				}
			}
		}
		// swimmers bobbing, a boat crossing far out, the lifeguard's flag
		function swimmers(dt, t) {
			var j, x2, y2, a;
			for (j = 0; j < sw.length; j++) {
				swT[j] -= dt;
				if (swT[j] < 0 && sw[j][0] >= R.x0 && sw[j][0] < R.x1) { swT[j] = 5 + r() * 6; rings.add(sw[j][0] + 0.5, sw[j][1] + 1, 3, 1.3); }
			}
			rings.draw(dt);
			for (j = 0; j < sw.length; j++) {
				x2 = sw[j][0]; y2 = sw[j][1] + (Math.sin(t * 1.3 + sw[j][2]) > 0.55 ? 1 : 0);
				if (x2 < R.x0 || x2 >= R.x1) { continue; }
				R.px(x2, y2, cHair[j % 3], Z_SEA); R.px(x2 + 1, y2, cSkin, Z_SEA);
				if (swT[j] > 4.2 && R.life > 0) { R.px(x2 + (j & 1 ? 3 : -2), y2 - (swT[j] > 4.6 ? 1 : 0), cFoam, Z_SEA); }
			}
			if (boat.t < 0) { boat.wait -= dt; if (boat.wait < 0 && R.life > 0) { boat.t = 0; boat.v = r() < 0.5 ? 7 : -7; boat.x = boat.v > 0 ? 70 : 490; } }
			else {
				boat.t += dt; boat.x += boat.v * dt; oBoat.flip = boat.v < 0;
				x2 = Math.round(boat.x);
				for (j = 1; j < 14; j++) { if ((j + Math.floor(t * 6)) & 3) { R.px(x2 + (boat.v > 0 ? -j : 6 + j), 122 + (j > 6 ? 1 : 0), j < 5 ? cFoam : cFoam2, Z_SEA); } }
				if (vis(S.boat, x2)) { R.spr(S.boat, x2, 118, oBoat); }
				if (boat.v > 0 ? boat.x > 500 : boat.x < 60) { boat.t = -1; boat.wait = 80 + r() * 60; }
			}
			a = wind.at(S.flag[0]) + g;
			if (S.flag[0] + 4 > R.x0 && S.flag[0] < R.x1) {
				flagPh = (flagPh + dt * (3 + a * 5)) % 2; j = Math.floor(flagPh);
				R.rect(S.flag[0], S.flag[1], 3 + j, 1, cFlag[0], Z_SAND); R.rect(S.flag[0], S.flag[1] + 1, 3 - j, 1, cFlag[j], Z_SAND);
			}
		}
		// heat shimmer over the far sand and the water's edge: rows slide a pixel and back
		function shimmer(t) {
			var y2, s, row, x2, a, b, x0 = Math.max(R.x0 + 1, 1), x1 = Math.min(R.x1 - 1, 479);
			for (y2 = HZ + 1; y2 < HZ + 13; y2++) {
				s = Math.round(0.85 * Math.sin(y2 * 2.3 + t * 7.1) * Math.sin(t * 0.83 + y2 * 0.37));
				if (!s) { continue; }
				row = (y2 - top) * 480;
				for (x2 = R.x0; x2 < R.x1; x2++) { ROW[x2] = ib[row + x2]; }
				for (x2 = x0; x2 < x1; x2++) {
					a = zb[row + x2]; b = zb[row + x2 - s];
					if (a >= Z_SEA && a <= Z_SAND && b >= Z_SEA && b <= Z_SAND) { ib[row + x2] = ROW[x2 - s]; }
				}
			}
		}
		// the shade's edge on the sand: still, or moving with the umbrella in the breeze
		function shadeEdge() {
			var x2, y2, se, o, row, b, j, A0, A1;
			if (g <= 0) { if (moved) { for (x2 = 0; x2 < 480; x2++) { SEn[x2] = SE[x2]; } moved = false; } return; }
			moved = true;
			A0 = Math.round(g * 3.4 * Math.sin(tb * 2.3) * 4096); A1 = Math.round(g * 1.5 * Math.sin(tb * 1.6 + 1) * 4096 / 180);
			for (x2 = R.x0; x2 < R.x1; x2++) {
				se = SE[x2];
				if (se === NONE) { continue; }
				o = (A0 + A1 * (x2 - 300) + 2048) >> 12;
				SEn[x2] = se - o;
				if (o > 0) {
					// the shade reaches further out: rows beyond the old edge go into shade
					for (y2 = se - o; y2 <= se; y2++) {
						row = (y2 - top) * 480 + x2;
						if (y2 - top < 0 || y2 - top >= rows || zb[row] < Z_SAND || zb[row] > Z_PROP) { continue; }
						b = BY[(x2 & 3) | (y2 & 3) << 2] < 8;
						if (y2 === se - o ? !b : y2 < se || b) { ib[row] = tShade[ib[row]]; }
					}
				} else if (o < 0) {
					// it draws back: rows inside the old edge come into the sun
					for (y2 = se; y2 <= se - o && y2 - se < BAND; y2++) {
						row = (y2 - top) * 480 + x2;
						if (y2 - top < 0 || y2 - top >= rows || zb[row] < Z_SAND || zb[row] > Z_PROP) { continue; }
						if (y2 < se - o || BY[(x2 & 3) | (y2 & 3) << 2] < 8) { j = SUNI[(y2 - se) * 480 + x2]; if (j) { ib[row] = j; } }
					}
				}
			}
		}
		// the gull: in from the right, creeping into the shade toward the sandwich, startled back by the breeze
		function gullStep(dt) {
			var a, x2, y2, ground, lift, sp;
			if (gull.st === 0) { gull.wait -= dt; if (gull.wait < 0 && R.life > 0) { gull.st = 1; gull.x = 500; gull.tries = 0; gull.tm = 0; } return; }
			gull.tm += dt;
			sp = S.gull[0];
			if (gull.st === 1) {
				// walking in
				gull.x -= 11 * dt; sp = S.gull[1 + (Math.floor(gull.tm * 6) & 1)];
				if (gull.x <= GX) { gull.x = GX; gull.st = 2; gull.tm = 0; gull.wait = 1.5 + r() * 2; }
			} else if (gull.st === 2) {
				// standing, looking about
				sp = Math.sin(gull.tm * 2.2) > 0.6 ? S.gull[3] : S.gull[0];
				if (gull.tm > gull.wait) { gull.tm = 0; gull.st = gull.tries < 2 ? 3 : 5; }
			} else if (gull.st === 3) {
				// creeping toward the bag: a few steps, a pause, a few steps
				a = gull.tm % 1.6;
				if (a < 1 && gull.x > S.bag[0] + 22) { gull.x -= 6 * dt; sp = S.gull[1 + (Math.floor(gull.tm * 6) & 1)]; } else { sp = S.gull[3]; }
				if (g > 0.4) { gull.st = 4; gull.tm = 0; gull.hx = gull.x; gull.tries++; }
			} else if (gull.st === 4) {
				// a startled hop back, wings up
				gull.hop = Math.min(1, gull.tm / 0.6);
				gull.x = gull.hx + (GX + 8 - gull.hx) * io(gull.hop);
				sp = gull.hop < 1 ? S.gull[4] : S.gull[0];
				if (gull.tm > 1.2) { gull.st = 2; gull.tm = 0; gull.wait = 3 + r() * 4; }
			} else {
				// off it goes
				gull.x += 11 * dt; sp = S.gull[1 + (Math.floor(gull.tm * 6) & 1)];
				if (gull.x > 505) { gull.st = 0; gull.wait = 40 + r() * 35; }
			}
			x2 = Math.round(gull.x); ground = GY + (GX - gull.x) * 0.09;
			lift = gull.st === 4 ? Math.sin(Math.PI * gull.hop) : 0;
			y2 = Math.round(ground - lift * 7);
			if (Math.round(ground) < SEn[Math.max(0, Math.min(479, x2))]) { R.disc(x2, Math.round(ground) + 0.5, 6 - 2 * lift, 1.3, tSunShadow, 1, Z_SAND); }
			gullDraw(sp, x2 - 14, y2 - 23, gull.st === 5);
		}
		// on the towel and round it: the ladybird, the hat, the book, the drink, the radio's aerial
		function towelLife(dt) {
			var a, j, x2, y2, sp;
			if (lb.st === 0) { lb.wait -= dt; if (lb.wait < 0 && R.life > 0) { lb.st = 1; lb.x = 140 + r() * 20; lb.y = 262 + r() * 4; lb.tm = 0; lb.stop = 5 + r() * 5; } }
			else {
				lb.tm += dt; sp = S.lady[0];
				if (lb.st === 1) {
					// walking, with a stop now and then
					if (lb.tm % 4 < 3) { lb.x += 5 * dt; lb.y -= 1.2 * dt; }
					if (lb.tm > lb.stop + 4 || lb.x > 206) { lb.st = 2; lb.tm = 0; }
				} else {
					// wing cases open, then away
					sp = S.lady[lb.tm < 0.8 ? 1 : 2];
					if (lb.tm > 0.8) { lb.x += 30 * dt; lb.y -= 26 * dt; }
					if (lb.y < 150) { lb.st = 0; lb.wait = 25 + r() * 25; }
				}
				if (lb.st && vis(sp, Math.round(lb.x))) { R.spr(sp, Math.round(lb.x), Math.round(lb.y) - (lb.st === 1 && Math.floor(lb.tm * 8) % 4 === 0 ? 1 : 0), oLady); }
			}
			// the hat rocks while the breeze is strong
			j = 0;
			if (g > 0.3) { a = Math.sin(tb * 8.5); j = a > 0.35 ? 1 : a < -0.35 ? 2 : 0; }
			sp = S.hat[j]; if (vis(sp, sp.x)) { R.spr(sp, sp.x, sp.y, oHat); }
			// the book: at the height of the breeze a half lifts and a page goes over
			if (book.due && bz.t > 1) { book.due = false; book.t = 0; }
			if (book.t >= 0) { book.t += dt; if (book.t > 2.45) { book.t = -1; book.side = 1 - book.side; } }
			sp = bookFrame(); if (sp && vis(sp, sp.x)) { R.spr(sp, sp.x, sp.y, oBook); }
			// the cold glass: now and then a drop runs down it
			if (drop.t < 0) { drop.wait -= dt; if (drop.wait < 0) { drop.t = 0; drop.x = S.glass[0] - 3 + Math.floor(r() * 2.99) * 3; } }
			else {
				drop.t += dt; a = Math.min(1, drop.t / 1.8);
				y2 = Math.round(S.glass[1] - 14 + a * a * 13);
				if (drop.x >= R.x0 && drop.x < R.x1) { R.px(drop.x, y2, cDrop, Z_PROP); R.px(drop.x, y2 - 1, cDrop2, Z_PROP); }
				if (a >= 1) { drop.t = -1; drop.wait = 4 + r() * 5; }
			}
			// the radio's aerial, swaying a little
			x2 = S.aerial[0]; y2 = S.aerial[1];
			if (x2 + 14 < R.x0 || x2 >= R.x1) { return; }
			a = Math.round(g * Math.sin(tb * 11) * 2.2 + wind.at(x2) * 0.6);
			R.line(x2, y2, x2 + 10 + a, y2 - 31, cAer, Z_PROP);
			R.line(x2 + 1, y2, x2 + 11 + a, y2 - 31, cAerDk, Z_PROP);
			R.px(x2 + 10 + a, y2 - 32, cAerTip, Z_PROP); R.px(x2 + 11 + a, y2 - 32, cAerTip, Z_PROP);
		}
		// the umbrella's hanging edge: a gentle stir, and in the breeze a wave running along it
		function valance(t) {
			var x2, y2, b, e, term, G = Math.round(g * 256), M = Math.round((0.2 + 0.2 * Math.sin(t * 0.23)) * 256);
			var P1 = Math.round(-((tb * 1466.8) % 1024) * 256), P2 = Math.round(-((t * 179.3) % 1024) * 256);
			for (x2 = R.x0; x2 < R.x1; x2++) {
				b = VB[x2];
				if (b <= -NONE) { continue; }
				term = (G * (((SIN[((x2 * 3129 + P1) >> 8) & 1023] * 359) >> 8) - 179) + M * SIN[((x2 * 2086 + P2) >> 8) & 1023]) >> 8;
				e = RET + ((VA16[x2] * term + 2048) >> 12);
				e = e < 0 ? 0 : e > RET + 4 ? RET + 4 : e;
				for (y2 = b + 1; y2 < b + e; y2++) { R.px(x2, y2, cl.lv > 0 && (cl.lv >= 16 || BY[(x2 & 3) | (y2 & 3) << 2] < cl.lv) ? VCd[x2] : VCi[x2], Z_CANOPY); }
				y2 = b + e; R.px(x2, y2, cl.lv > 0 && (cl.lv >= 16 || BY[(x2 & 3) | (y2 & 3) << 2] < cl.lv) ? VHd[x2] : VHi[x2], Z_CANOPY);
			}
		}

		return function (dt, t) {
			wind.step(dt);
			weather(dt);
			sky2(dt, t);
			glints.draw(dt); glitter.draw(dt);
			seaWaves(dt, t);
			swimmers(dt, t);
			shimmer(t);
			shadeEdge();
			gullStep(dt);
			towelLife(dt);
			valance(t);
		};
	}

	PX.scene({
		id: "umbrella", name: "Under the Beach Umbrella", bg: 0xc6e3f0, focus: [0.56, 0.5], tall: 0.4,
		palette: { keys: [0xdc9870, 0xa9694a, 0xffffff, 0xe8483c, 0xf06a4c, 0x2a52a8, 0x2c4690, 0xf2c43a, 0x22222a, 0xe2302c, 0x141010, 0xf6c83c, 0x3a7ad8, 0xe8463a, 0x96d04a, 0xf0508a, 0xd84e48, 0xe8cc9e, 0x6a6698, 0x8a86b6], size: 72 },
		paint: [sky, sea, groundRows(HZ, 180), groundRows(180, 240), groundRows(240, 310), groundRows(310, 9999), far, middle, towel, props, canopyRows(-9999, 30), canopyRows(30, HZ), ribs, pole, sprites],
		start: start
	});
})();
