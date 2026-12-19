/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene art: ready-made painters (sky, cloud, mountain, tree, water, brick, timber) and moving things (rain, snow,
   steam, ripples, wind, birds) for pixelkit.js scenes. Keep this Chrome 80 friendly and ASCII only.
   Painters are A.name(surface, ...): they paint onto the surface and hand back the layer they made, so a scene can also
   keep it as a sprite. Give null as the surface to get the layer without painting it anywhere.
   Light comes from the upper left unless a painter is told light: 1 (upper right). */
(function () {
	"use strict";
	var PX = window.SSO && window.SSO.px;
	if (!PX) { return; }
	var A = {}, FX = {}, mix = PX.mix, scale = PX.scale, rng = PX.rng, hash = PX.hash, noise = PX.noise, fbm = PX.fbm, clamp = PX.clamp, Surface = PX.Surface, BAYER = PX.BAYER, AW = PX.W;
	function pick(r, list) { return list[Math.min(list.length - 1, (r() * list.length) | 0)]; }
	function lightX(o) { return o && o.light === 1 ? 1 : -1; }

	// ================================================================ painters
	// Sky from the top of the surface down to yBot. stops run 0 (y = 0) to 1 (yBot); rows above y = 0 (tall frames) fade
	// from the first colour to up (default: a deeper shade of it).
	A.sky = function (P, stops, yBot, up) {
		var g = PX.grad(stops), c0 = stops[0][1], upc = up == null ? scale(c0, 0.78) : up, keep = P.dith;
		if (!keep) { P.dith = PX.SOFT; }
		P.rect(P.ox, P.oy, P.w, yBot - P.oy, function (x, y) { return y >= 0 ? g(y / Math.max(1, yBot - 1)) : mix(c0, upc, Math.min(1, -y / 180)); });
		P.dith = keep;
	};
	// stars: returns [{x, y, c}] so the scene can make them twinkle
	A.stars = function (P, x, y, w, h, n, cols, seed) {
		var r = rng(seed || 3), out = [], i, sx, sy, c;
		for (i = 0; i < n; i++) {
			sx = Math.round(x + r() * w); sy = Math.round(y + Math.pow(r(), 1.3) * h); c = pick(r, cols);
			P.px(sx, sy, c); out.push({ x: sx, y: sy, c: c });
		}
		return out;
	};
	// a disc with soft rings of light round it (sun, moon, lamp globe)
	A.orb = function (P, cx, cy, r, col, halo, k) {
		if (halo != null) { P.glow(cx, cy, r * 5, r * 5, halo, (k || 0.5) * 0.5, 2.2); P.glow(cx, cy, r * 2.4, r * 2.4, halo, k || 0.5, 1.5); }
		P.circle(cx, cy, r, col);
	};
	// A heaped cloud with a flat underside at y = cy. cols: [shade, body, light]
	A.cloud = function (S, cx, cy, w, h, cols, seed, o) {
		if (!(w > 0) || !(h > 0)) { return S || new Surface(1, 1, Math.round(cx), Math.round(cy)); }
		var r = rng(seed || 1), lx = lightX(o), L = new Surface(Math.ceil(w + h * 1.2 + 8), Math.ceil(h * 1.7 + 8), Math.round(cx - w / 2 - h * 0.6 - 4), Math.round(cy - h * 1.7 - 4));
		var puffs = [], n = Math.max(3, Math.round(w / (h * 0.62))), i, u, pr, px, py, p, band = Math.max(1, Math.round(h * 0.1));
		for (i = 0; i < n; i++) {
			u = n > 1 ? i / (n - 1) : 0.5;
			pr = h * (0.26 + 0.36 * Math.pow(Math.sin(Math.PI * (0.1 + 0.8 * u)), 0.9)) * (0.82 + r() * 0.36);
			px = cx - w / 2 + u * w + (r() - 0.5) * h * 0.22; py = cy - pr * (0.72 + r() * 0.2);
			puffs.push([px, py, pr]);
			if (pr > h * 0.4 && r() < 0.85) { puffs.push([px + (r() - 0.5) * pr * 0.9, py - pr * (0.55 + r() * 0.3), pr * (0.5 + r() * 0.22)]); }
		}
		L.blobs(puffs, cols[0]);
		L.eraser = true; L.rect(L.ox, Math.round(cy), L.w, L.h, 0); L.eraser = false;
		L.lock = true;
		for (i = 0; i < puffs.length; i++) { p = puffs[i]; L.ellipse(p[0] + lx * p[2] * 0.14, p[1] - p[2] * 0.2, p[2] * 0.9, p[2] * 0.86, cols[1]); }
		for (i = 0; i < puffs.length; i++) { p = puffs[i]; if (p[2] > 2.2) { L.ellipse(p[0] + lx * p[2] * 0.32, p[1] - p[2] * 0.4, p[2] * 0.6, p[2] * 0.5, cols[2]); } }
		L.rect(L.ox, Math.round(cy) - band, L.w, band, function (x, y) { return y >= cy - band + (hash(x >> 1, 5, seed) < 0.35 ? 1 : 0) ? cols[0] : -1; });
		L.lock = false;
		if (S) { S.put(L); }
		return L;
	};
	// thin streaks of high cloud between x0 and x1 around row y
	A.strata = function (P, x0, x1, y, col, rows, seed, a) {
		var r = rng(seed || 2), k, n, s, e, len = x1 - x0;
		for (k = 0; k < (rows || 3); k++) {
			n = 1 + ((r() * 2) | 0);
			while (n--) { s = x0 + r() * len * 0.6; e = s + len * (0.15 + r() * 0.5); P.rect(s, y + k, Math.min(e, x1) - s, 1, col, a); }
		}
	};
	// A range of mountains. o: { y: where the range stands, amp: peak height, len: width of a peak, seed, lit, shade,
	//   bottom: fill down to this row, skew: how far the faces lean (default 0.55), snow: { depth, lit, shade },
	//   haze: [colour, strength at the foot] }. Returns function (x) -> the top row there.
	A.ridge = function (P, o) {
		var amp = o.amp || 40, len = o.len || 70, seed = o.seed || 1, lx = lightX(o), skew = (o.skew == null ? 0.55 : o.skew) * -lx, bottom = o.bottom == null ? o.y + 4 : o.bottom, tops = new Float32Array(AW + 800), x, i, v;
		function rdg(q, s) { return 1 - Math.abs(2 * fbm(q, 0.5, 3, s) - 1); }
		for (i = 0; i < tops.length; i++) {
			x = i - 400;
			v = 0.62 * Math.pow(rdg(x / len, seed), 1.5) + 0.26 * rdg(x / (len * 0.31), seed + 5) + 0.12 * noise(x / 3.2, 1.5, seed + 9);
			tops[i] = o.y - amp * v;
		}
		function top(q) { q = clamp(Math.round(q) + 400, 0, tops.length - 1); return tops[q]; }
		P.rect(P.ox, Math.floor(o.y - amp - 2), P.w, bottom - Math.floor(o.y - amp - 2), function (px, py) {
			var t = top(px), depth = py - t, xs, sl, sn, face;
			if (depth < 0) { return -1; }
			xs = px + depth * skew + (noise(px / 5, py / 5, seed + 3) - 0.5) * 5;
			sl = (top(xs + 2) - top(xs - 2)) * lx;
			face = sl > 0.35 ? 1 : sl < -0.6 ? -1 : 0;
			if (o.snow) {
				sn = o.snow.depth * (0.55 + 0.9 * noise(px / 9, 2.5, seed + 21)) - Math.max(0, t - (o.y - amp * 0.62)) * 0.9;
				if (depth < sn) { return face >= 0 ? o.snow.lit : o.snow.shade; }
			}
			return face > 0 ? o.lit : face < 0 ? o.shade : (o.mid == null ? mix(o.lit, o.shade, 0.5) : o.mid);
		});
		if (o.haze) { P.wash(P.ox, o.y - amp * 0.5, P.w, bottom - (o.y - amp * 0.5), o.haze[0], 0, o.haze[1]); }
		return top;
	};
	// Rolling ground. o: { y, amp, len, seed, col, dark (the colour low down), rim (a lighter line along the top),
	//   bottom, flecks: [colours], fleck: density }. Returns function (x) -> the top row there.
	A.hill = function (P, o) {
		var seed = o.seed || 1, bottom = o.bottom == null ? P.oy + P.h : o.bottom, amp = o.amp || 0, len = o.len || 90, keep = P.dith, dark = o.dark == null ? scale(o.col, 0.72) : o.dark, span;
		function top(x) { return o.y + (amp ? (fbm(x / len, 3.7, 2, seed) - 0.5) * 2 * amp : 0) + (o.slope || 0) * (x - AW / 2); }
		span = Math.max(8, bottom - o.y);
		if (!keep) { P.dith = PX.SOFT; }
		P.rect(P.ox, Math.floor(o.y - amp - Math.abs(o.slope || 0) * AW / 2 - 1), P.w, bottom - Math.floor(o.y - amp - Math.abs(o.slope || 0) * AW / 2 - 1), function (px, py) {
			var t = Math.round(top(px)), d = py - t;
			if (d < 0) { return -1; }
			if (o.rim != null && d === 0) { return o.rim; }
			return mix(o.col, dark, clamp(d / span, 0, 1));
		});
		P.dith = keep;
		if (o.flecks) {
			P.rect(P.ox, Math.floor(o.y - amp - 1), P.w, bottom - Math.floor(o.y - amp - 1), function (px, py) {
				var t = Math.round(top(px)), d = py - t, hh;
				if (d < 1) { return -1; }
				hh = hash(px >> 1, py, seed + 31);
				return hh < (o.fleck || 0.06) * (1 - 0.5 * clamp(d / span, 0, 1)) ? o.flecks[(hash(px, py, seed + 37) * o.flecks.length) | 0] : -1;
			});
		}
		return top;
	};
	// leafy mass: clusters lit from one side. leaf: [darkest, dark, mid, light]
	function crown(L, cx, cy, w, h, leaf, r, lx, n, seed) {
		var cl = [], sil = [], i, a, d, cr, px, py, p, k;
		cl.push([cx, cy, Math.min(w, h) * 0.3]);
		for (i = 0; i < n; i++) {
			a = r() * 6.2832; d = Math.sqrt(r()); cr = Math.max(2.5, Math.min(w, h) * (0.16 + r() * 0.12));
			px = cx + Math.cos(a) * d * Math.max(0, w / 2 - cr); py = cy + Math.sin(a) * d * Math.max(0, h / 2 - cr);
			cl.push([px, py, cr]);
		}
		for (i = 0; i < cl.length; i++) {
			p = cl[i]; sil.push(p);
			for (k = 0; k < 5; k++) { a = r() * 6.2832; sil.push([p[0] + Math.cos(a) * p[2], p[1] + Math.sin(a) * p[2] * 0.95, 1.2 + r() * 1.6]); }
		}
		L.blobs(sil, leaf[0]);
		cl.sort(function (u, v) { return (v[0] * lx + v[1]) - (u[0] * lx + u[1]); });
		L.lock = true;
		for (i = 0; i < cl.length; i++) {
			p = cl[i];
			L.ellipse(p[0] + lx * p[2] * 0.15, p[1] - p[2] * 0.2, p[2] * 0.92, p[2] * 0.86, leaf[1]);
			L.ellipse(p[0] + lx * p[2] * 0.34, p[1] - p[2] * 0.42, p[2] * 0.6, p[2] * 0.52, leaf[2]);
			if (p[2] > 3.5) {
				(function (q) {
					L.ellipse(q[0] + lx * q[2] * 0.46, q[1] - q[2] * 0.58, q[2] * 0.36, q[2] * 0.28, function (x, y) { return hash(x, y, seed + 3) < 0.62 ? leaf[3] : -1; });
				})(p);
			}
		}
		// leaves: flecks of the neighbouring shade break up the flat patches
		L.each(function (x, y, c) {
			var hh = hash(x, y >> 1, seed + 11);
			if (c === leaf[2]) { return hh < 0.1 ? leaf[1] : hh > 0.95 ? leaf[3] : -1; }
			if (c === leaf[1]) { return hh < 0.09 ? leaf[0] : hh > 0.94 ? leaf[2] : -1; }
			if (c === leaf[0]) { return hh > 0.95 ? leaf[1] : -1; }
			return -1;
		});
		L.lock = false;
	}
	// A broad-leaved tree standing on (x, baseY). o: { h, w, leaf: [4 shades dark to light], trunk: [dark, mid, light],
	//   seed, lean, trunkH (share of h, default 0.42), crownH (default 0.66), clusters }
	A.tree = function (S, x, baseY, o) {
		var h = o.h || 60, w = o.w || h * 0.8, r = rng(o.seed || 1), tk = o.trunk || [0x33241e, 0x52392b, 0x77573f], lx = lightX(o), pad = 6;
		var L = new Surface(Math.ceil(w + pad * 2 + 10), Math.ceil(h + pad + 2), Math.round(x - w / 2 - pad - 5 + Math.min(0, o.lean || 0)), Math.round(baseY - h - pad + 1));
		var th = h * (o.trunkH || 0.42), tw = Math.max(2, Math.round(h * (o.trunkW || 0.07))), cx = x + (o.lean || 0), ch = h * (o.crownH || 0.66), cy = baseY - h + ch / 2, i, bx, by, T;
		T = new Surface(L.w, L.h, L.ox, L.oy);
		T.poly([x - tw * 0.95, baseY + 1, x - tw * 0.5, baseY - th * 0.45, cx - tw * 0.36, baseY - th - ch * 0.25, cx + tw * 0.36, baseY - th - ch * 0.25, x + tw * 0.5, baseY - th * 0.45, x + tw * 0.95, baseY + 1], tk[1]);
		for (i = 0; i < 3; i++) {
			bx = cx + (r() - 0.5) * w * 0.55; by = cy + (r() - 0.3) * ch * 0.3;
			T.line(cx + (r() - 0.5) * tw * 0.4, baseY - th * (0.72 + r() * 0.25), bx, by, tk[1], tw > 4 ? 2 : 1);
		}
		T.edge(lx, 0, tk[2], 1, Math.max(1, (tw / 3) | 0)); T.edge(-lx, 0, tk[0], 1, Math.max(1, (tw / 3) | 0));
		T.lock = true; T.speckle(T.ox, T.oy, T.w, T.h, function (px, py) { return hash(px, py >> 2, (o.seed || 1) + 5) < 0.5 ? tk[0] : -1; }, 0.16, (o.seed || 1) + 6); T.lock = false;
		L.put(T);
		crown(L, cx, cy, w, ch, o.leaf, r, lx, o.clusters || Math.round(7 + w / 8), o.seed || 1);
		// the trunk just under the leaves is in their shade
		L.each(function (px, py, c) { return (c === tk[1] || c === tk[2]) && py < baseY - th * 0.55 ? tk[0] : -1; });
		if (S) { S.put(L); }
		return L;
	};
	// a bush or hedge clump sitting on baseY
	A.bush = function (S, x, baseY, w, h, leaf, seed, o) {
		var r = rng(seed || 1), L = new Surface(Math.ceil(w + 14), Math.ceil(h + 10), Math.round(x - w / 2 - 7), Math.round(baseY - h - 6));
		crown(L, x, baseY - h / 2, w, h, leaf, r, lightX(o), Math.round(5 + w / 7), seed || 1);
		L.eraser = true; L.rect(L.ox, baseY + 1, L.w, 12, 0); L.eraser = false;
		if (S) { S.put(L); }
		return L;
	};
	// A conifer. o: { h, w, cols: [dark, mid, light], trunk, tier (rows per tier, default 8), snow: [shade, lit], seed }
	A.pine = function (S, x, baseY, o) {
		var h = o.h || 50, w = o.w || h * 0.44, c = o.cols, r = rng(o.seed || 1), lx = lightX(o), n = Math.max(3, Math.round(h / (o.tier || 8))), seed = o.seed || 1;
		var L = new Surface(Math.ceil(w) + 8, Math.ceil(h) + 4, Math.round(x - w / 2) - 4, Math.round(baseY - h - 2)), trunkH = Math.max(2, Math.round(h * 0.09)), top = baseY - h, H = h - trunkH, k;
		L.rect(x - Math.max(1, Math.round(w * 0.05)), baseY - trunkH - 1, Math.max(2, Math.round(w * 0.1)), trunkH + 2, o.trunk || 0x45301f);
		for (k = n - 1; k >= 0; k--) {
			(function (k2) {
				var th = H / n, yA = top + th * k2 - (k2 ? th * 0.55 : 0), yB = top + th * (k2 + 1), hw = Math.max(1.5, (w / 2) * (k2 + 1) / n * (0.86 + r() * 0.2)), pts = [x + (r() - 0.5), yA], q, m = Math.max(2, Math.round(hw / 1.6));
				for (q = 0; q <= m; q++) { pts.push(x + hw - 2 * hw * q / m, yB - (q % 2 ? 0 : Math.min(2.2, th * 0.3))); }
				L.poly(pts, function (px, py) {
					var u = (px + 0.5 - x) / hw * lx, v = (py - yA) / Math.max(1, yB - yA), j = (hash(px, py, seed + k2) - 0.5) * 0.3;
					if (o.snow && v < 0.42 + u * 0.2 + j && u < 0.55) { return u < 0.1 + j ? o.snow[1] : o.snow[0]; }
					if (v > 0.78 + j * 0.6) { return c[0]; }
					return u < -0.22 + j ? c[2] : u > 0.18 + j ? c[0] : c[1];
				});
			})(k);
		}
		if (S) { S.put(L); }
		return L;
	};
	// A shape shaded from its outline in three flat tones. cols: [shade, mid, light]. draw(L) paints the shape on the
	// layer L in any colour (parts painted in other colours keep them: paint details after). o: { hi, lo: how many pixels
	// of light and shade (default 1 and 1), light: 1, ly: how much from above (default 0.6), x, y, w, h: the layer's box }
	// Without a box the shape is painted on one scratch layer the size of S that S keeps for this, and what comes back is
	// a copy trimmed to the shape: forty small shapes then cost one picture of memory, not forty. Give a box anyway when
	// you know it: it is quicker still.
	A.solid = function (S, cols, draw, o) {
		o = o || {};
		var own = !!o.w || !!S._busy, L = o.w ? new Surface(o.w, o.h, o.x || 0, o.y || 0) : own ? S.layer() : (S._scr || (S._scr = S.layer())), lx = lightX(o), bb, out, x0, y0, x1, y1, y, a;
		if (!own) { S._busy = true; }
		draw(L);
		bb = L._box();
		if (!bb) { if (!own) { S._busy = false; return new Surface(1, 1, S.ox, S.oy); } return L; }
		L.lock = true; L.rect(L.ox + bb[0], L.oy + bb[1], bb[2] - bb[0] + 1, bb[3] - bb[1] + 1, cols[1]); L.lock = false;
		L.bevel(lx, -(o.ly == null ? 0.6 : o.ly), o.hi == null ? 1 : o.hi, o.lo == null ? 1 : o.lo, cols[2], cols[0]);
		if (S && !o.keep) { S.put(L); }
		if (own) { return L; }
		out = L.trim();
		// leave the scratch layer as a new layer would be
		bb = L._box(); x0 = bb[0]; y0 = bb[1]; x1 = bb[2]; y1 = bb[3];
		for (y = y0; y <= y1; y++) { a = y * L.w; L.m.fill(0, a + x0, a + x1 + 1); L.d.fill(0, a + x0, a + x1 + 1); L.zb.fill(0, a + x0, a + x1 + 1); L.c.fill(0, (a + x0) * 3, (a + x1 + 1) * 3); }
		L.z = 0; L.dith = 0; L.clip = null; L.lock = false; L.eraser = false;
		S._busy = false;
		return out;
	};
	// A tapering, shaded stroke through points: an arm, a leg, a tail, a neck, a hose. w0, w1: thickness at each end.
	A.limb = function (S, pts, w0, w1, cols, o) {
		return A.solid(S, cols, function (L) { L.curve(pts, 1, function (t) { return w0 + (w1 - w0) * t; }); }, o);
	};
	// A person from the side (or from behind), drawn from joints so any pose is a few numbers. All in the surface's
	// coordinates. J: { head: [x, y] (centre), sh: [x, y] (shoulder), hip: [x, y], face: 1 (looks right), -1 (left) or
	//   0 (seen from behind), armN, armF: [elbowX, elbowY, handX, handY] (near and far arm), legN, legF: [kneeX, kneeY,
	//   footX, footY] (give only the knee to stop at the knee; the foot point is the ankle), tilt: radians the head is
	//   tipped (positive = chin down) }
	// look: { skin, top, bottom: [shade, mid, light] each, sleeve: 0..1 how much of the arm the top covers, trouser: 0..1
	//   how much of the leg, shoe: [shade, mid, light] or null (bare feet), hair: [shade, mid, light] or null,
	//   style: "short" | "long" | "bun" | "cap", size: head radius (default 4.6, a figure about 62 px tall standing),
	//   light: 1 if the light is on the right, eye, lip: colours, build: 1 = average (0.85 slight .. 1.2 heavy) }
	// only: optional list of the parts to draw, e.g. "legN" or "torso head armN" (parts: armF legF torso head legN armN)
	// Limbs are two straight bones that meet at a joint, with a hand or a foot on the end; a foot lies flat when the shin
	// is near upright and square to the shin otherwise (someone lying down has their toes in the air).
	var HEAD_FACE = [[2, -4.4], [3.7, -3.1], [4.3, -1.7], [4.1, -0.8], [4.6, 0.3], [5.6, 1.7], [5.4, 2.3], [4.7, 2.5], [4.9, 3], [4.6, 3.5], [4.8, 3.8], [4.4, 4.3], [4.6, 5], [3.9, 5.7], [2, 5.6], [0.2, 4.5], [-1, 2.4], [0, 0]];
	var HEAD_HAIR = {
		short: [[-5.1, 0.3], [-4.9, -2.4], [-3.3, -4.6], [-0.7, -5.5], [2, -5.3], [3.9, -4], [4.3, -3], [3, -3.3], [1.7, -2.9], [0.9, -2], [0.5, -0.6], [0.4, 1.3], [-0.4, 2.2], [-1.5, 2.6], [-3.3, 3.3], [-4.6, 2.4]],
		bun: [[-5.2, 0.6], [-5, -2.4], [-3.5, -4.6], [-0.8, -5.6], [2, -5.3], [4, -4], [4.4, -3], [2.9, -3.3], [1.9, -2.9], [1.4, -2.1], [0.9, -0.7], [0.8, 1], [0.1, 2.4], [-1.5, 3.3], [-3.8, 4.2], [-4.9, 2.9]],
		long: [[-5.2, 0.3], [-4.9, -2.4], [-3.3, -4.6], [-0.7, -5.5], [2, -5.3], [3.9, -4], [4.3, -3], [3, -3.3], [1.7, -2.9], [0.9, -2], [0.5, -0.6], [0.5, 2], [-0.2, 4.4], [-0.6, 7.2], [-1.6, 9.4], [-4.6, 9.6], [-5.6, 6.4], [-5.5, 3]],
		cap: [[-4.9, 1.7], [-5, -1.6], [-3.6, -4.4], [-0.9, -5.5], [1.9, -5.3], [3.8, -4.1], [4.5, -2.6], [4.3, -1.7], [1.2, -1.3], [-0.6, 0.3], [-1.6, 2.2], [-3.4, 2.9]]
	};
	A.person = function (Q, J, look, only) {
		var s = (look.size || 4.6) / 4.6, face = J.face == null ? 1 : J.face, fs = face || 1, bd = look.build || 1;
		var skin = look.skin, top = look.top || skin, bottom = look.bottom || top, hair = look.hair, want = only ? " " + only + " " : null;
		function dim(c) { return [mix(c[0], 0x141428, 0.25), mix(c[1], c[0], 0.65), mix(c[2], c[1], 0.7)]; }
		function has(n) { return !want || want.indexOf(" " + n + " ") >= 0; }
		// how a shape w pixels thick is shaded: a thin limb gets no highlight line (three stripes read as a tube)
		function tone(w) { w *= s; return { light: look.light, hi: w >= 4.3 ? 1 : 0, lo: w >= 9 ? 2 : 1 }; }
		// a straight bone from a to b, w0 thick tapering to w1, swelling by bulge near its start (a calf, a forearm)
		function bone(L, ax, ay, bx, by, w0, w1, bulge) {
			if (Math.abs(bx - ax) + Math.abs(by - ay) < 0.5) { return; }
			L.curve([ax, ay, bx, by], 1, function (t) { return (w0 + (w1 - w0) * t + (bulge ? bulge * Math.sin(Math.min(1, t * 2.4) * Math.PI) : 0)) * s; });
		}
		function limb(a, j, arm, bare, cloth, cover, farSide, foot) {
			var two = j.length > 3, sk = farSide ? dim(bare) : bare, cl = farSide ? dim(cloth) : cloth, k = farSide ? 0.94 : 1;
			var W = arm ? [3.7 * k * bd, 3.1 * k * bd, 2.3 * k] : [6.4 * k * bd, 4.8 * k * bd, 3 * k], ex = two ? j[2] : j[0], ey = two ? j[3] : j[1];
			var lx = ex - j[0], ly = ey - j[1], ll = Math.sqrt(lx * lx + ly * ly) || 1, hand = arm && two ? 1.75 * s : 0, f, g, tx, ty;
			A.solid(Q, sk, function (L) {
				bone(L, a[0], a[1], j[0], j[1], W[0], W[1], 0);
				if (two) { bone(L, j[0], j[1], ex, ey, W[1], W[2], arm ? 0.25 : 0.55); }
				if (hand) { L.ellipse(ex + lx / ll * 0.5 * s, ey + ly / ll * 0.5 * s, hand, hand * 0.92, 1); }
			}, tone(W[1]));
			if (cover > 0) {
				A.solid(Q, cl, function (L) {
					f = Math.min(1, cover * 2);
					bone(L, a[0], a[1], a[0] + (j[0] - a[0]) * f, a[1] + (j[1] - a[1]) * f, W[0] + 0.8, W[0] + (W[1] - W[0]) * f + 0.8, 0);
					if (two && cover > 0.5) {
						// a full sleeve stops at the wrist, a full trouser leg at the ankle
						g = Math.min((cover - 0.5) * 2, arm ? Math.max(0, 1 - 2.4 * s / ll) : 1);
						bone(L, j[0], j[1], j[0] + lx * g, j[1] + ly * g, W[1] + 0.8, W[1] + (W[2] - W[1]) * g + 0.8, arm ? 0.2 : 0.4);
					}
				}, tone(W[1] + 0.8));
			}
			if (foot && two) {
				// the sole is 2 px beyond the ankle; toes point the way the person faces
				lx /= ll; ly /= ll;
				if (ly > 0.8) { lx = 0; ly = 1; }
				tx = fs * ly; ty = -fs * lx;
				A.solid(Q, look.shoe ? (farSide ? dim(look.shoe) : look.shoe) : sk, function (L) {
					var p = look.shoe ? [-2.1, -0.9, 1.2, -1.5, 3.4, -0.1, 5.4, 0.5, 5.6, 2.2, -2.1, 2.2] : [-1.9, -0.7, 1.2, -1.4, 3.2, 0, 5, 0.9, 5.2, 2.1, -1.9, 2.1], out = [], i;
					for (i = 0; i < p.length; i += 2) { out.push(ex + (tx * p[i] + lx * p[i + 1]) * s, ey + (ty * p[i] + ly * p[i + 1]) * s); }
					L.poly(out, 1);
				}, tone(3));
			}
		}
		var sh = J.sh, hip = J.hip, dx = hip[0] - sh[0], dy = hip[1] - sh[1], len = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / len, ny = dx / len;
		// (nx, ny) is square to the spine and points the way the person faces
		if ((nx * fs) < 0) { nx = -nx; ny = -ny; }
		function at(t, k) { return [sh[0] + dx * t + nx * k * s * bd, sh[1] + dy * t + ny * k * s * bd]; }
		function shape(L, list) { var p = [], i; for (i = 0; i < list.length; i++) { p.push(list[i][0], list[i][1]); } L.poly(p, 1); }
		if (J.armF && has("armF")) { limb(face ? [sh[0] + nx * 0.8 * s, sh[1] + ny * 0.8 * s + 1.4 * s] : [sh[0] - 5 * s, sh[1] + 1.2 * s], J.armF, true, skin, top, look.sleeve || 0, face !== 0); }
		if (J.legF && has("legF")) { limb([hip[0] + nx * 0.6 * s, hip[1] + ny * 0.6 * s], J.legF, false, skin, bottom, look.trouser || 0, true, true); }
		if (has("torso")) {
			A.solid(Q, top, function (L) {
				// from the side: the back of the neck, shoulder blade, the hollow of the back, seat; then belly, chest, collar
				shape(L, face ? [at(-0.07, -2.2), at(0.05, -4), at(0.28, -4.5), at(0.6, -3.7), at(0.86, -4.2), at(1.06, -4.5), at(1.06, 4.2), at(0.82, 4.1), at(0.58, 3.9), at(0.3, 5), at(0.1, 4.4), at(-0.07, 2.6)]
					: [at(-0.06, -3.4), at(0, -5.9), at(0.16, -6.2), at(0.5, -4.9), at(0.8, -4.9), at(1.05, -5.3), at(1.05, 5.3), at(0.8, 4.9), at(0.5, 4.9), at(0.16, 6.2), at(0, 5.9), at(-0.06, 3.4)]);
			}, { light: look.light, hi: Math.max(1, Math.round(1.2 * s)), lo: Math.max(1, Math.round(2 * s)) });
			if (bottom !== top) {
				A.solid(Q, bottom, function (L) {
					shape(L, face ? [at(0.78, 4.2), at(1.07, 4.4), at(1.07, -4.6), at(0.78, -4.1)] : [at(0.78, 5), at(1.07, 5.4), at(1.07, -5.4), at(0.78, -5)]);
				}, tone(8));
			}
		}
		if (J.head && has("head")) {
			var hx = J.head[0], hy = J.head[1], ca = Math.cos(J.tilt || 0), sa = Math.sin(J.tilt || 0);
			// a point of the head, in head units from its centre, facing right
			var H = function (px, py) { return [hx + fs * (px * ca - py * sa) * s, hy + (px * sa + py * ca) * s]; };
			var hpts = function (list) { var p = [], i, q; for (i = 0; i < list.length; i++) { q = H(list[i][0], list[i][1]); p.push(q[0], q[1]); } return p; };
			var dot = function (px, py, c, w, h) { var q = H(px, py); Q.rect(Math.floor(q[0]) - (fs < 0 ? (w || 1) - 1 : 0), Math.floor(q[1]), w || 1, h || 1, c); };
			var st = look.style || "short", q0 = H(-0.6, 3.2), q1, big = s >= 0.85;
			// the neck, in the shade of the jaw
			A.solid(Q, [mix(skin[0], 0x1a1020, 0.2), mix(skin[1], skin[0], 0.55), skin[1]], function (L) { L.curve([q0[0], q0[1], sh[0] + nx * 0.5 * s, sh[1] - 0.4 * s], 1, function (t) { return (3.5 + 1 * t) * s * (0.5 + 0.5 * bd); }); }, tone(3.6));
			if (face) {
				A.solid(Q, skin, function (L) { L.ellipse(hx, hy, 4.6 * s, 4.9 * s, 1); L.poly(hpts(HEAD_FACE), 1); }, { light: look.light, hi: 1, lo: 1 });
				dot(3.1, -0.7, look.eye == null ? 0x2e2230 : look.eye, Math.max(1, Math.round(s * 0.8)), Math.max(1, Math.round(s * 0.8)));
				if (big) {
					dot(2.3, -2, hair ? hair[0] : mix(skin[0], 0x201418, 0.5), Math.max(2, Math.round(1.7 * s)), 1);
					dot(3.7, 3.3, look.lip == null ? mix(skin[0], 0x7a2430, 0.45) : look.lip, 1, 1);
					dot(4.3, 1.9, mix(skin[1], skin[0], 0.6));
				}
			} else {
				A.solid(Q, skin, function (L) { L.ellipse(hx, hy, 4.6 * s, 5.2 * s, 1); }, { light: look.light, hi: 1, lo: 1 });
			}
			if (hair) {
				A.solid(Q, hair, function (L) {
					if (face) {
						L.poly(hpts(HEAD_HAIR[st] || HEAD_HAIR.short), 1);
						if (st === "bun") { q1 = H(-4.6, -3.6); L.circle(q1[0], q1[1], 2.3 * s, 1); }
					} else {
						L.ellipse(hx, hy - 1 * s, 5 * s, 4.9 * s, 1);
						if (st === "long") { L.rect(Math.round(hx - 5 * s), Math.round(hy), Math.ceil(10 * s), Math.ceil(8 * s), 1); }
						if (st === "bun") { L.circle(hx, hy - 5.4 * s, 2.4 * s, 1); }
					}
				}, { light: look.light, hi: 1, lo: 1 });
			}
			// the ear, in front of the hair
			if (face && big && st !== "long" && st !== "cap") { dot(-0.9, 0, mix(skin[1], skin[2], 0.4), Math.max(1, Math.round(1.2 * s)), Math.max(2, Math.round(1.9 * s))); dot(-0.9, 0.2, skin[0], 1, Math.max(1, Math.round(s))); }
		}
		if (J.legN && has("legN")) { limb([hip[0] - nx * 0.4 * s, hip[1] - ny * 0.4 * s], J.legN, false, skin, bottom, look.trouser || 0, false, true); }
		if (J.armN && has("armN")) { limb(face ? [sh[0] - nx * 0.6 * s, sh[1] + 1.2 * s] : [sh[0] + 5 * s, sh[1] + 1.2 * s], J.armN, true, skin, top, look.sleeve || 0, false); }
	};
	// A distant wood as a band of tree shapes standing on row y. o: { x0, x1, h, col, rim (lit edge colour), seed,
	//   kind: "pine" | "round" | "mixed", fill: rows filled solid below y, gap: share of gaps (0..1) }
	A.treeline = function (P, y, o) {
		var r = rng(o.seed || 1), x = o.x0 == null ? -8 : o.x0, x1 = o.x1 == null ? AW + 8 : o.x1, h = o.h || 14, kind = o.kind || "pine", lx = lightX(o), th, tw, row, hw, isPine;
		if (!(h > 0) || !(x1 > x)) { return; }
		// the wood's solid body, then the tops
		P.rect(x, Math.round(y - h * 0.3), x1 - x, Math.ceil(h * 0.3) + (o.fill || 0), o.col);
		while (x < x1) {
			isPine = kind === "pine" || (kind === "mixed" && r() < 0.65);
			th = h * (0.6 + r() * 0.4);
			if (isPine) {
				tw = Math.max(2, th * (0.3 + r() * 0.12));
				for (row = 0; row < th; row++) {
					hw = Math.max(0.5, (row / th) * tw * (0.55 + 0.45 * ((row % 3) / 2)));
					P.rect(Math.round(x - hw), Math.round(y - th + row), Math.max(1, Math.round(hw * 2)), 1, o.col);
				}
				if (o.rim != null) { for (row = 1; row < th * 0.7; row += 2) { P.px(Math.round(x + lx * Math.max(0, (row / th) * tw - 1)), Math.round(y - th + row), o.rim); } }
				x += Math.max(1, tw * (0.75 + r() * 0.7));
			} else {
				tw = th * (0.55 + r() * 0.3);
				P.blobs([[x, y - th * 0.55, tw * 0.6, th * 0.45], [x - tw * 0.4, y - th * 0.4, tw * 0.42, th * 0.32], [x + tw * 0.4, y - th * 0.42, tw * 0.42, th * 0.34]], o.col);
				if (o.rim != null) { P.ellipse(x + lx * tw * 0.25, y - th * 0.74, tw * 0.3, th * 0.13, o.rim); }
				x += Math.max(1, tw * (0.7 + r() * 0.6));
			}
			if (r() < (o.gap || 0)) { x += h * (0.5 + r()); }
		}
	};
	// blades of grass along a line. o: { x0, x1, y: number or function (x), n, h: [min, max], cols, seed, lean }
	A.tufts = function (P, o) {
		var r = rng(o.seed || 1), i, k, x, by, hgt, bend, yf = typeof o.y === "function" ? o.y : function () { return o.y; }, hh = o.h || [3, 7];
		for (i = 0; i < o.n; i++) {
			x = o.x0 + r() * (o.x1 - o.x0); by = yf(x) + (o.jitter ? r() * o.jitter : 0);
			for (k = 2 + ((r() * 3) | 0); k > 0; k--) {
				hgt = hh[0] + r() * (hh[1] - hh[0]); bend = (r() - 0.5 + (o.lean || 0)) * hgt * 0.9;
				P.curve([x + (r() - 0.5) * 3, by, x + bend * 0.3, by - hgt * 0.6, x + bend, by - hgt], pick(r, o.cols), 1);
			}
		}
	};
	// reeds / cattails. o: { n, h: [min, max], stem, head, spread, seed }
	A.reeds = function (P, x, baseY, o) {
		var r = rng(o.seed || 1), i, sx, hgt, bend, hh = o.h || [14, 26];
		for (i = 0; i < o.n; i++) {
			sx = x + (r() - 0.5) * (o.spread || 20); hgt = hh[0] + r() * (hh[1] - hh[0]); bend = (r() - 0.5) * hgt * 0.3;
			P.curve([sx, baseY, sx + bend * 0.4, baseY - hgt * 0.6, sx + bend, baseY - hgt], o.stem, 1);
			if (o.head != null && r() < 0.6) { P.rect(Math.round(sx + bend) - (bend > 0 ? 0 : 1), Math.round(baseY - hgt - 1), 2, Math.max(3, Math.round(hgt * 0.2)), o.head); }
			else { P.curve([sx + 1, baseY - hgt * 0.3, sx + bend * 0.5 + 3, baseY - hgt * 0.75, sx + bend + 5, baseY - hgt * 0.8], o.stem, 1); }
		}
	};
	// A boulder sitting on baseY. cols: [dark, mid, light]. o: { moss: colour }
	A.rock = function (S, cx, baseY, w, h, cols, seed, o) {
		var r = rng(seed || 1), lx = lightX(o), L = new Surface(Math.ceil(w) + 6, Math.ceil(h) + 5, Math.round(cx - w / 2) - 3, Math.round(baseY - h) - 3), n = 7 + ((r() * 3) | 0), i, a, pts = [], rr;
		for (i = 0; i <= n; i++) {
			a = Math.PI * (1 - i / n); rr = 0.82 + r() * 0.3;
			pts.push(cx + Math.cos(a) * w / 2 * rr, baseY - Math.sin(a) * h * (i === 0 || i === n ? 0 : rr));
		}
		L.poly(pts, function (px, py) {
			var u = (px - cx) / (w / 2) * lx, v = (baseY - py) / h, plane = v * 1.15 - u * 0.55 + (fbm(px / 6, py / 5, 2, seed) - 0.5) * 0.7;
			return plane > 0.62 ? cols[2] : plane < 0.12 ? cols[0] : cols[1];
		});
		for (i = 0; i < 1 + w / 16; i++) { a = cx + (r() - 0.5) * w * 0.6; L.lock = true; L.line(a, baseY - h * (0.2 + r() * 0.6), a + (r() - 0.5) * 6, baseY - h * r() * 0.3, cols[0], 1); L.lock = false; }
		L.edge(0, -1, mix(cols[2], 0xffffff, 0.25), 0.8);
		if (o && o.moss != null) { L.lock = true; L.rect(L.ox, L.oy, L.w, L.h, function (px, py) { return (baseY - py) / h > 0.55 + (noise(px / 4, py / 3, seed + 4) - 0.5) * 0.5 && hash(px, py, seed) < 0.75 ? o.moss : -1; }); L.lock = false; }
		if (S) { S.put(L); }
		return L;
	};
	// Still water: a gradient with streaks of sky and trough. o: { stops, light, dark, n (streaks per row per 100 px),
	//   near (longest streak at the bottom), seed, a }
	A.water = function (P, x, y, w, h, o) {
		var r = rng(o.seed || 1), k, v, n, len, sx;
		P.grad(x, y, w, h, o.stops);
		for (k = 0; k < h; k++) {
			v = k / Math.max(1, h - 1); n = (o.n == null ? 1 : o.n) * w / 100 * (1.2 - v * 0.6);
			while (n > 0) {
				if (n < 1 && r() > n) { break; }
				n--; sx = x + r() * w; len = Math.min(2 + r() * (2 + v * (o.near || 16)), x + w - sx);
				if (len < 1) { continue; }
				P.rect(Math.floor(sx), y + k, Math.floor(len), 1, r() < 0.55 ? o.light : o.dark, o.a == null ? 0.7 : o.a);
			}
		}
	};
	// Brickwork. o: { bw, bh, cols: [shades], mortar, seed, chip: share of bricks with a lit top edge }
	A.bricks = function (S, x, y, w, h, o) {
		var bw = o.bw || 8, bh = o.bh || 4, seed = o.seed || 1, cols = o.cols;
		S.rect(x, y, w, h, function (px, py) {
			var row = Math.floor((py - y) / bh), off = (row & 1) ? (bw >> 1) : 0, col = Math.floor((px - x + off) / bw), ix = (px - x + off) - col * bw, iy = (py - y) - row * bh, hh;
			if (iy === bh - 1 || ix === bw - 1) { return o.mortar; }
			hh = hash(col, row, seed);
			if (iy === 0 && hash(col, row, seed + 3) < (o.chip == null ? 0.3 : o.chip)) { return mix(cols[(hh * cols.length) | 0], 0xffffff, 0.14); }
			return cols[(hh * cols.length) | 0];
		});
	};
	// Boards. o: { size, cols, gap (the dark line between boards), dir: "h" (boards run sideways, default) or "v",
	//   len: board length (default 46), seed, grain: colour of the grain flecks }
	A.planks = function (S, x, y, w, h, o) {
		var size = o.size || 6, seed = o.seed || 1, cols = o.cols, v = o.dir === "v", len = o.len || 46;
		S.rect(x, y, w, h, function (px, py) {
			var a = v ? px - x : py - y, b = v ? py - y : px - x, row = Math.floor(a / size), ia = a - row * size, shift = Math.floor(hash(row, 1, seed) * len), col = Math.floor((b + shift) / len), ib = (b + shift) - col * len, hh;
			if (ia === size - 1) { return o.gap; }
			if (ib === 0) { return o.gap; }
			hh = hash(row, col, seed + 2);
			if (o.grain != null && hash(v ? px : px >> 2, v ? py >> 2 : py, seed + 5) < 0.07) { return o.grain; }
			if (ia === 0 && hh < 0.5) { return mix(cols[(hh * 2 * cols.length) | 0], 0xffffff, 0.1); }
			return cols[(hash(row, col, seed + 9) * cols.length) | 0];
		});
	};
	// Square tiles. o: { size, cols, grout, seed }
	A.tiles = function (S, x, y, w, h, o) {
		var size = o.size || 8, seed = o.seed || 1, cols = o.cols;
		S.rect(x, y, w, h, function (px, py) {
			var cx = Math.floor((px - x) / size), cy = Math.floor((py - y) / size);
			if ((px - x) % size === size - 1 || (py - y) % size === size - 1) { return o.grout; }
			return cols[(hash(cx, cy, seed) * cols.length) | 0];
		});
	};
	// Roof shingles or tiles in rows. o: { size (row height), bw (width of one), cols, shade (the line under each row), seed }
	A.shingles = function (S, x, y, w, h, o) {
		var size = o.size || 4, bw = o.bw || 6, seed = o.seed || 1, cols = o.cols;
		S.rect(x, y, w, h, function (px, py) {
			var row = Math.floor((py - y) / size), off = (row & 1) ? (bw >> 1) : 0, col = Math.floor((px - x + off) / bw), ix = (px - x + off) - col * bw, iy = (py - y) - row * size;
			if (iy === size - 1) { return o.shade; }
			if (ix === bw - 1 && iy > 0) { return o.shade; }
			return cols[(hash(col, row, seed) * cols.length) | 0];
		});
	};

	// ================================================================ moving things
	// Each maker returns an object with draw(dt): call it once a frame, in the order things should overlap.
	// Wind as travelling gusts. w.step(dt) once a frame; w.at(x) is -1..1 there.
	// a coordinate as the whole number R.line would round it to: whole numbers pass between functions for free, the
	// others each cost the browser a small allocation, and a field of grass makes thousands of them a second
	function ri(v) { return Math.floor(v + 0.5) | 0; }
	FX.wind = function (R, o) {
		o = o || {};
		var t = 0, sp = o.speed || 1, base = o.base == null ? 0.2 : o.base, gust = o.gust == null ? 1 : o.gust;
		return {
			step: function (dt) { t += dt * sp; },
			at: function (x) { return clamp(base + gust * (Math.sin(x * 0.021 - t * 0.9) * 0.45 + Math.sin(x * 0.047 - t * 1.7 + 1.3) * 0.25 + Math.sin(t * 0.31 + x * 0.004) * 0.4), -1, 1); }
		};
	};
	// Rain. o: { n, col, far (colour of the far drops), z, slant (sideways px per px of fall, default 0.25), speed, len,
	//   x0, x1, y0, y1, ground: function (x) -> row where a drop lands (splash), splash: colour }
	FX.rain = function (R, o) {
		var n = Math.round((o.n == null ? 90 : o.n) * R.life), drops = [], sp = [], i, ci = R.col(o.col), cf = R.col(o.far == null ? o.col : o.far), cs = R.col(o.splash == null ? o.col : o.splash);
		var x0 = o.x0 == null ? -20 : o.x0, x1 = o.x1 == null ? AW + 20 : o.x1, y0 = o.y0 == null ? R.top : o.y0, y1 = o.y1 == null ? R.bot : o.y1, slant = o.slant == null ? 0.25 : o.slant, r = R.rnd;
		function fresh(d, anywhere) {
			d.near = r() < 0.4; d.x = x0 + r() * (x1 - x0); d.y = anywhere ? y0 + r() * (y1 - y0) : y0 - r() * 30;
			d.v = (o.speed || 250) * (d.near ? 1 : 0.7) * (0.85 + r() * 0.3); d.len = (o.len || 6) * (d.near ? 1 : 0.6);
			d.end = o.ground ? o.ground(d.x) + (d.near ? r() * 10 : -r() * 6) : y1;
		}
		for (i = 0; i < n; i++) { drops.push({}); fresh(drops[i], true); }
		return {
			draw: function (dt) {
				var d, k, s;
				for (k = 0; k < drops.length; k++) {
					d = drops[k]; d.y += d.v * dt; d.x -= d.v * dt * slant;
					if (d.y > d.end) { if (o.ground && sp.length < 60) { sp.push({ x: d.x, y: d.end, a: 0 }); } fresh(d, false); continue; }
					R.line(ri(d.x), ri(d.y), ri(d.x + d.len * slant), ri(d.y - d.len), d.near ? ci : cf, o.z);
				}
				for (k = sp.length - 1; k >= 0; k--) {
					s = sp[k]; s.a += dt;
					if (s.a > 0.24) { sp.splice(k, 1); continue; }
					if (s.a < 0.08) { R.px(s.x, s.y, cs, o.z); }
					else if (s.a < 0.16) { R.px(s.x - 1, s.y - 1, cs, o.z); R.px(s.x + 1, s.y - 1, cs, o.z); }
					else { R.px(s.x - 2, s.y, cs, o.z); R.px(s.x + 2, s.y, cs, o.z); }
				}
			}
		};
	};
	// Snow. o: { n, cols: [colours], z, speed (px a second), drift, x0, x1, y0, y1 }
	FX.snow = function (R, o) {
		var n = Math.round((o.n == null ? 80 : o.n) * R.life), fl = [], i, r = R.rnd, cis = (o.cols && o.cols.length ? o.cols : [0xffffff]).map(R.col), x0 = o.x0 == null ? -10 : o.x0, x1 = o.x1 == null ? AW + 10 : o.x1, y0 = o.y0 == null ? R.top : o.y0, y1 = o.y1 == null ? R.bot : o.y1, t = 0;
		for (i = 0; i < n; i++) { fl.push({ x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0), v: (o.speed || 16) * (0.5 + r()), p: r() * 6.28, big: r() < 0.25, c: cis[(r() * cis.length) | 0] }); }
		return {
			draw: function (dt) {
				var k, f, x;
				t += dt;
				for (k = 0; k < fl.length; k++) {
					f = fl[k]; f.y += f.v * dt * (f.big ? 1.4 : 1); f.x += (o.drift || 0) * dt;
					if (f.y > y1) { f.y = y0 - 2; f.x = x0 + r() * (x1 - x0); }
					if (f.x > x1) { f.x = x0; } else if (f.x < x0) { f.x = x1; }
					x = f.x + Math.sin(t * 1.3 + f.p) * (f.big ? 3 : 2);
					R.px(x, f.y, f.c, o.z);
					if (f.big) { R.px(x + 1, f.y, f.c, o.z); }
				}
			}
		};
	};
	// Steam or smoke rising from a point. o: { x, y, rate (puffs a second), rise (px a second), drift, spread, life,
	//   r0, r1 (radius from, to), col (a colour: drawn solid) or table (R.tint(...): drawn as a veil), z, wind }
	// o is read every frame, so the scene can change rate, rise, r1 and the rest while it runs (a kettle coming to the
	// boil); the returned object's .x, .y move the source and .on switches it.
	FX.puffs = function (R, o) {
		var list = [], acc = 0, r = R.rnd, ci = o.table || R.col(o.col == null ? 0xffffff : o.col);
		var em = {
			x: o.x, y: o.y, on: true,
			draw: function (dt) {
				var k, p, f, rad;
				if (em.on) { acc += dt * (o.rate == null ? 3 : o.rate) * R.life; }
				while (acc >= 1) { acc -= 1; list.push({ x: em.x + (r() - 0.5) * (o.spread || 2), y: em.y, vx: (o.drift || 0) + (r() - 0.5) * 3, a: 0, life: (o.life || 2.6) * (0.75 + r() * 0.5), s: 0.8 + r() * 0.4 }); }
				for (k = list.length - 1; k >= 0; k--) {
					p = list[k]; p.a += dt;
					if (p.a >= p.life) { list.splice(k, 1); continue; }
					f = p.a / p.life; p.y -= (o.rise || 9) * dt * (1 - f * 0.4); p.x += (p.vx + (o.wind ? o.wind.at(p.x) * 8 : 0)) * dt;
					rad = ((o.r0 || 1.5) + ((o.r1 || 5) - (o.r0 || 1.5)) * f) * p.s;
					R.disc(p.x, p.y, rad, rad * 0.85, ci, f < 0.12 ? 0.5 + f * 4 : 1 - (f - 0.12) / 0.88, o.z);
				}
			}
		};
		return em;
	};
	// A band of mist that drifts sideways and pales what lies behind it, and only what was painted at depth z or farther,
	// so near things stand clear of it. o: { y: top row, h: rows (thickest along its middle), z, col: the mist's colour,
	//   a: [thin, thick] how far it pales (default [0.3, 0.55]), v: px a second (negative = leftward), seed, thick: 0.5..2,
	//   x: where it starts }. It wraps round the frame without a seam.
	FX.mist = function (R, o) {
		var w = AW, h = Math.max(1, Math.round(o.h || 18)), m = new Uint8Array(w * h), x, y, e, v, u, ib = R.ib, zb = R.zb, top = R.top, rows = R.bot - R.top, seed = o.seed || 1;
		var a = o.a || [0.3, 0.55], col = o.col == null ? 0xffffff : o.col, tables = [R.tint(col, a[0]), R.tint(col, a[1])], off = o.x || 0, z = o.z == null ? 255 : o.z, y0 = Math.round(o.y);
		for (y = 0; y < h; y++) {
			for (x = 0; x < w; x++) {
				u = x / w; e = Math.sin(Math.PI * (y + 0.5) / h);
				v = e * e * (0.25 + 1.3 * (fbm(x / 34, y / 5, 3, seed) * (1 - u) + fbm((x - w) / 34, y / 5, 3, seed) * u - 0.35)) * (o.thick || 1);
				v = v * 2.4 + (BAYER[(x & 3) | (y & 3) << 2] + 0.5) / 16 - 0.5;
				m[y * w + x] = v < 0.5 ? 0 : v < 1.5 ? 1 : 2;
			}
		}
		return {
			draw: function (dt) {
				var xx, yy, by, bx, i, lv, row, x0;
				off += (o.v == null ? 2 : o.v) * dt; if (off >= w) { off -= w; } else if (off < 0) { off += w; }
				x0 = Math.round(off);
				for (yy = 0; yy < h; yy++) {
					by = y0 + yy - top; if (by < 0 || by >= rows) { continue; }
					row = by * AW;
					for (xx = R.x0; xx < R.x1; xx++) {
						bx = (((xx - x0) % w) + w) % w;
						lv = m[yy * w + bx]; if (!lv) { continue; }
						i = row + xx; if (zb[i] > z) { continue; }
						ib[i] = tables[lv - 1][ib[i]];
					}
				}
			}
		};
	};
	// Rain on a window pane: beads that sit, swell and run down leaving a trail. o: { x, y, w, h, n, col (bead),
	//   trail (its track), z: the glass's depth (only pixels painted at exactly that depth are drawn on), or zmax: draw
	//   on anything painted at that depth or farther (a window with a whole street behind it) }
	FX.pane = function (R, o) {
		var list = [], i, r = R.rnd, n = Math.round((o.n == null ? 24 : o.n) * (0.5 + 0.5 * R.life)), cb2 = R.col(o.col), ct = R.col(o.trail == null ? o.col : o.trail), top = R.top, zb = R.zb, ib = R.ib, rows = R.bot - R.top;
		function fresh(b, anywhere) { b.x = o.x + 1 + r() * (o.w - 2); b.y = o.y + (anywhere ? r() : r() * 0.5) * o.h; b.wait = 0.5 + r() * 7; b.v = 0; b.len = 0; b.w = r() * 6.28; }
		function dot(x, y, c) { x = Math.round(x); y = Math.round(y) - top; if (x < 0 || x >= AW || y < 0 || y >= rows) { return; } var j = y * AW + x; if (o.zmax != null ? zb[j] <= o.zmax : zb[j] === o.z) { ib[j] = c; } }
		for (i = 0; i < n; i++) { list.push({}); fresh(list[i], true); }
		return {
			draw: function (dt) {
				var k, b, j;
				for (k = 0; k < list.length; k++) {
					b = list[k];
					if (b.wait > 0) { b.wait -= dt; dot(b.x, b.y, cb2); if (b.wait < 1.2) { dot(b.x, b.y + 1, cb2); } continue; }
					b.v = Math.min(70, b.v + dt * 90); b.y += b.v * dt; b.len = Math.min(14, b.len + b.v * dt); b.x += Math.sin(b.y * 0.35 + b.w) * dt * 5;
					for (j = 2; j < b.len; j++) { if (j % 3) { dot(b.x, b.y - j, ct); } }
					dot(b.x, b.y, cb2); dot(b.x, b.y - 1, cb2);
					if (b.y > o.y + o.h) { fresh(b, false); }
				}
			}
		};
	};
	// Glints that slide and stretch on water. o: { x0, x1, y0, y1, z (only pixels painted at exactly this depth), n,
	//   cols: [colours], near (longest, at y1), speed }
	FX.ripples = function (R, o) {
		// (kept in plain number arrays, not a list of objects: with several sets in one scene the browser kept re-compiling
		// the loop over objects and made garbage every frame)
		var i, r = R.rnd, n = Math.round((o.n == null ? 60 : o.n) * (0.5 + 0.5 * R.life)), cis = (o.cols && o.cols.length ? o.cols : [0xffffff]).map(R.col), v, top = R.top, zb = R.zb, ib = R.ib, rows = R.bot - R.top, t = 0;
		var X = new Float64Array(n), Y = new Int32Array(n), LEN = new Float64Array(n), PH = new Float64Array(n), SPD = new Float64Array(n), DR = new Float64Array(n), C = new Uint8Array(n);
		for (i = 0; i < n; i++) {
			v = Math.pow(r(), 0.8);
			X[i] = o.x0 + r() * (o.x1 - o.x0); Y[i] = Math.round(o.y0 + v * (o.y1 - o.y0)); LEN[i] = 2 + v * (o.near || 12) * (0.4 + r() * 0.6);
			PH[i] = r() * 6.28; SPD[i] = (0.5 + r()) * (o.speed || 1); C[i] = cis[(r() * cis.length) | 0]; DR[i] = (r() - 0.5) * 3;
		}
		return {
			draw: function (dt) {
				var k, len, x, xa, xb, by, j, z = o.z, c;
				t += dt;
				for (k = 0; k < n; k++) {
					len = LEN[k] * (0.5 + 0.5 * Math.sin(t * SPD[k] + PH[k]));
					if (len < 1) { continue; }
					x = X[k] + Math.sin(t * 0.3 * SPD[k] + PH[k] * 2) * 3 + DR[k] * t % 7;
					by = Y[k] - top; if (by < 0 || by >= rows) { continue; }
					xa = Math.max(0, Math.round(x - len / 2)); xb = Math.min(AW - 1, Math.round(x + len / 2));
					c = C[k];
					for (j = by * AW + xa; xa <= xb; xa++, j++) { if (zb[j] === z) { ib[j] = c; } }
				}
			}
		};
	};
	// Rings spreading on water. rings.add(x, y, size, life); o: { col, z, flat (height / width, default 0.32) }
	FX.rings = function (R, o) {
		var list = [], ci = R.col(o.col);
		return {
			add: function (x, y, size, life) { if (list.length < 40) { list.push({ x: x, y: y, r: size || 8, a: 0, life: life || 1.6 }); } },
			draw: function (dt) {
				var k, q, f;
				for (k = list.length - 1; k >= 0; k--) {
					q = list[k]; q.a += dt; f = q.a / q.life;
					if (f >= 1) { list.splice(k, 1); continue; }
					R.ring(q.x, q.y, 1 + q.r * f, (1 + q.r * f) * (o.flat || 0.32), ci, 1 - f * f, o.z, true);
				}
			}
		};
	};
	// Stars or glints that come and go. pts: [{x, y, c}] (from A.stars) or [[x, y], ...]. o: { cols: [dim..bright], speed, z }
	FX.twinkle = function (R, pts, o) {
		var cis = (o.cols && o.cols.length ? o.cols : [0xffffff]).map(R.col), list = [], i, r = R.rnd, t = 0;
		for (i = 0; i < pts.length; i++) { list.push({ x: pts[i].x == null ? pts[i][0] : pts[i].x, y: pts[i].y == null ? pts[i][1] : pts[i].y, p: r() * 6.28, s: (0.4 + r() * 1.4) * (o.speed || 1) }); }
		return {
			draw: function (dt) {
				var k, q, v;
				t += dt;
				for (k = 0; k < list.length; k++) {
					q = list[k]; v = Math.sin(t * q.s + q.p);
					if (v < (o.rest == null ? 0.2 : o.rest)) { continue; }
					R.px(q.x, q.y, cis[clamp(((v - 0.2) / 0.8 * cis.length) | 0, 0, cis.length - 1)], o.z);
				}
			}
		};
	};
	// Far birds crossing in a loose group. o: { col, y0, y1, z, every: [min, max] seconds, speed, n: [min, max] }
	FX.flock = function (R, o) {
		var ci = R.col(o.col), birds = [], due = R.every(o.every ? o.every[0] : 9, o.every ? o.every[1] : 22), r = R.rnd, first = true;
		function launch() {
			var dir = r() < 0.5 ? 1 : -1, n = (o.n ? o.n[0] + r() * (o.n[1] - o.n[0]) : 3 + r() * 4) | 0, y = o.y0 + r() * (o.y1 - o.y0), i, sp = (o.speed || 16) * (0.8 + r() * 0.4);
			for (i = 0; i < n; i++) { birds.push({ x: (dir > 0 ? -8 : AW + 8) - dir * (i * 7 + r() * 5), y: y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 4 + r() * 3, v: sp * dir, p: r() * 6.28, dy: (r() - 0.5) * 2 }); }
		}
		return {
			draw: function (dt) {
				var k, b, up;
				if ((first && R.life > 0) || (due(dt) && R.life > 0)) { first = false; if (birds.length < 12) { launch(); } }
				for (k = birds.length - 1; k >= 0; k--) {
					b = birds[k]; b.x += b.v * dt; b.y += b.dy * dt; b.p += dt * 7;
					if (b.v > 0 ? b.x > AW + 30 : b.x < -30) { birds.splice(k, 1); continue; }
					up = Math.sin(b.p) > 0;
					R.px(b.x, b.y, ci, o.z);
					R.px(b.x - 1, b.y + (up ? -1 : 0), ci, o.z); R.px(b.x + 1, b.y + (up ? -1 : 0), ci, o.z);
					if (up) { R.px(b.x - 2, b.y - 1, ci, o.z); R.px(b.x + 2, b.y - 1, ci, o.z); } else { R.px(b.x - 2, b.y + 1, ci, o.z); R.px(b.x + 2, b.y + 1, ci, o.z); }
				}
			}
		};
	};
	// Specks adrift in the air: dust in a sunbeam, pollen, fireflies. o: { x0, y0, x1, y1, n, cols: [dim, bright], z,
	//   speed, blink: true (fireflies pulse), rise }
	FX.motes = function (R, o) {
		var list = [], i, r = R.rnd, cis = (o.cols && o.cols.length ? o.cols : [0xffffff]).map(R.col), n = Math.round((o.n == null ? 20 : o.n) * R.life), t = 0, w = o.x1 - o.x0, h = o.y1 - o.y0;
		for (i = 0; i < n; i++) { list.push({ x: r() * w, y: r() * h, p: r() * 6.28, s: 0.5 + r(), q: r() * 100 }); }
		return {
			draw: function (dt) {
				var k, m, x, y, v;
				t += dt;
				for (k = 0; k < list.length; k++) {
					m = list[k];
					m.x += (noise(m.q, t * 0.12 * m.s, 3) - 0.5) * (o.speed || 6) * dt * 2; m.y += ((noise(m.q + 40, t * 0.12 * m.s, 5) - 0.5) * (o.speed || 6) * 2 - (o.rise || 0)) * dt;
					m.x = ((m.x % w) + w) % w; m.y = ((m.y % h) + h) % h;
					x = o.x0 + m.x; y = o.y0 + m.y;
					if (o.blink) { v = Math.sin(t * 1.1 * m.s + m.p); if (v < 0.1) { continue; } R.px(x, y, cis[v > 0.7 ? cis.length - 1 : 0], o.z); }
					else { R.px(x, y, cis[(m.q | 0) % cis.length], o.z); }
				}
			}
		};
	};
	// Grass that bends with the wind. o: { x0, x1, y: number or function (x), n, h: [min, max], cols, z, wind, seed, sway }
	FX.grass = function (R, o) {
		var r = PX.rng(o.seed || 9), list = [], i, x, cis = o.cols.map(R.col), yf = typeof o.y === "function" ? o.y : function () { return o.y; }, hh = o.h || [3, 7], t = 0;
		for (i = 0; i < o.n; i++) { x = o.x0 + r() * (o.x1 - o.x0); list.push({ x: x, y: yf(x) + (o.jitter ? r() * o.jitter : 0), h: hh[0] + r() * (hh[1] - hh[0]), c: cis[(r() * cis.length) | 0], b: (r() - 0.5) * 0.5, p: r() * 6.28 }); }
		list.sort(function (a, b) { return a.y - b.y; });
		return {
			draw: function (dt) {
				var k, g, bend, w, mx = 0, my = 0;
				t += dt;
				for (k = 0; k < list.length; k++) {
					g = list[k]; w = o.wind ? o.wind.at(g.x) : Math.sin(t + g.p) * 0.3;
					bend = (g.b + w * (o.sway == null ? 0.55 : o.sway) + Math.sin(t * 2.3 + g.p) * 0.06) * g.h;
					mx = ri(g.x + bend * 0.35); my = ri(g.y - g.h * 0.55);
					R.line(ri(g.x), ri(g.y), mx, my, g.c, o.z);
					R.line(mx, my, ri(g.x + bend), ri(g.y - g.h), g.c, o.z);
				}
			}
		};
	};

	PX.art = A; PX.fx = FX;
})();
