/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scene kit: painted pixel-art pictures that stay alive. Keep this Chrome 80 friendly and ASCII only.
   A scene is 480 x 270 art pixels (4 screen pixels each at 1080p). It is made in two halves:
   - PAINT, once: the scene's paint steps draw in full colour onto a Surface (shapes, gradients, light, texture). The kit
     then picks a palette for the finished picture (the scene's own key colours plus the ones the picture needs), and
     turns the picture into one byte per pixel through that palette, with a narrow ordered dither where a gradient
     crosses from one colour to the next. Every pixel also keeps a depth number (the z that was current when it was
     painted), so things that move can pass behind the things in front.
   - RUN, every frame: the frame starts as a copy of the painted picture; the scene then draws its moving things into
     it as palette numbers (sprites, rain, ripples, light changes through look-up tables), and the kit shows it.
   Tall sources (9:16) get extra rows above and below the 270 (P.top is negative, P.bot is more than 270) and show
   270 columns round the scene's focus, so a scene fills to P.top / P.bot wherever it fills to the frame edge. */
(function () {
	"use strict";
	if (!window.SSO) { window.SSO = {}; }
	var SSO = window.SSO, PX = {}, AW = 480, AH = 270;
	var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
	var HERE = (function () { var s = (document.currentScript && document.currentScript.src) || ""; return s.replace(/[^\/]*$/, ""); })();
	var VER = (function () { var s = (document.currentScript && document.currentScript.src) || "", m = /[?&]v=([^&]+)/.exec(s); return m ? m[1] : ""; })();
	PX.W = AW; PX.H = AH; PX.BAYER = BAYER;
	// how wide the dithered band between two colours is, for gradients and for light (0 = a hard edge, 1 = dither all the way)
	PX.SOFT = 0.34;

	// ---------------------------------------------------------------- numbers and colours (a colour is 0xRRGGBB)
	function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
	function cb(v) { return v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0; }
	function numAsc(a, b) { return a - b; }
	// A segment cut down to a rectangle, as [x0, y0, x1, y1], or null when none of it is inside. Segments that are already
	// near the rectangle are handed back untouched, so ordinary lines keep exactly the pixels they always had.
	var SEG = new Float64Array(4);
	function clipSeg(x0, y0, x1, y1, xa, ya, xb, yb) {
		var t0 = 0, t1 = 1, dx = x1 - x0, dy = y1 - y0, p, q, r, k;
		SEG[0] = x0; SEG[1] = y0; SEG[2] = x1; SEG[3] = y1;
		if (x0 >= xa - 64 && x0 <= xb + 64 && x1 >= xa - 64 && x1 <= xb + 64 && y0 >= ya - 64 && y0 <= yb + 64 && y1 >= ya - 64 && y1 <= yb + 64) { return SEG; }
		if (!(x0 === x0 && y0 === y0 && x1 === x1 && y1 === y1)) { return null; }
		for (k = 0; k < 4; k++) {
			p = k === 0 ? -dx : k === 1 ? dx : k === 2 ? -dy : dy; q = k === 0 ? x0 - xa : k === 1 ? xb - x0 : k === 2 ? y0 - ya : yb - y0;
			if (p === 0) { if (q < 0) { return null; } continue; }
			r = q / p;
			if (p < 0) { if (r > t1) { return null; } if (r > t0) { t0 = r; } } else { if (r < t0) { return null; } if (r < t1) { t1 = r; } }
		}
		SEG[0] = x0 + dx * t0; SEG[1] = y0 + dy * t0; SEG[2] = x0 + dx * t1; SEG[3] = y0 + dy * t1;
		return SEG;
	}
	function rgb(r, g, b) { return cb(r) << 16 | cb(g) << 8 | cb(b); }
	function mix(a, b, t) {
		if (t <= 0) { return a; }
		if (t >= 1) { return b; }
		var ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255;
		return ((ar + ((b >> 16 & 255) - ar) * t + 0.5) | 0) << 16 | ((ag + ((b >> 8 & 255) - ag) * t + 0.5) | 0) << 8 | ((ab + ((b & 255) - ab) * t + 0.5) | 0);
	}
	// a plus k times b (light added to a surface)
	function add(a, b, k) { return cb((a >> 16 & 255) + (b >> 16 & 255) * k) << 16 | cb((a >> 8 & 255) + (b >> 8 & 255) * k) << 8 | cb((a & 255) + (b & 255) * k); }
	// a multiplied by the colour b (a tinted shadow or a coloured light on a surface); k = how much of it (default all)
	function mul(a, b, k) {
		var r = (a >> 16 & 255) * (b >> 16 & 255) / 255, g = (a >> 8 & 255) * (b >> 8 & 255) / 255, bl = (a & 255) * (b & 255) / 255;
		return k == null || k >= 1 ? rgb(r, g, bl) : mix(a, rgb(r, g, bl), k);
	}
	function scale(a, k) { return cb((a >> 16 & 255) * k) << 16 | cb((a >> 8 & 255) * k) << 8 | cb((a & 255) * k); }
	function lum(a) { return ((a >> 16 & 255) * 0.299 + (a >> 8 & 255) * 0.587 + (a & 255) * 0.114) / 255; }
	function toHsl(c) {
		var r = (c >> 16 & 255) / 255, g = (c >> 8 & 255) / 255, b = (c & 255) / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo, h = 0, s = 0;
		if (d > 0.0001) {
			s = l > 0.5 ? d / (2 - hi - lo) : d / (hi + lo);
			h = hi === r ? (g - b) / d + (g < b ? 6 : 0) : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
			h *= 60;
		}
		return [h, s, l];
	}
	function hsl(h, s, l) {
		h = ((h % 360) + 360) % 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
		var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
		if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
		else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
		return rgb((r + m) * 255, (g + m) * 255, (b + m) * 255);
	}
	// turn the hue by dh degrees, multiply the saturation by ks, add dl to the lightness
	function shift(c, dh, ks, dl) { var a = toHsl(c); return hsl(a[0] + (dh || 0), a[1] * (ks == null ? 1 : ks), a[2] + (dl || 0)); }
	// n colours from lo to hi (through mid if given)
	function ramp(lo, hi, n, mid) {
		var out = [], i, t;
		for (i = 0; i < n; i++) {
			t = n > 1 ? i / (n - 1) : 0;
			out.push(mid == null ? mix(lo, hi, t) : t < 0.5 ? mix(lo, mid, t * 2) : mix(mid, hi, t * 2 - 1));
		}
		return out;
	}
	// stops: [[0, colour], [0.4, colour], [1, colour]] -> function (t) -> colour
	function grad(stops) {
		return function (t) {
			var i, a, b;
			if (t <= stops[0][0]) { return stops[0][1]; }
			for (i = 1; i < stops.length; i++) {
				if (t <= stops[i][0]) { a = stops[i - 1]; b = stops[i]; return mix(a[1], b[1], (t - a[0]) / Math.max(0.00001, b[0] - a[0])); }
			}
			return stops[stops.length - 1][1];
		};
	}
	function rng(seed) {
		var s = (seed >>> 0) || 1;
		return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
	}
	function hash(x, y, s) {
		var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s | 0) + 1, 1442695041)) | 0;
		h = Math.imul(h ^ (h >>> 13), 1274126177);
		return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
	}
	function noise(x, y, s) {
		var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, a, b, c, d;
		fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
		a = hash(xi, yi, s); b = hash(xi + 1, yi, s); c = hash(xi, yi + 1, s); d = hash(xi + 1, yi + 1, s);
		return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
	}
	function fbm(x, y, oct, s) {
		var v = 0, a = 0.5, n = 0, i;
		for (i = 0; i < (oct || 3); i++) { v += noise(x, y, (s | 0) + i * 17) * a; n += a; x *= 2; y *= 2; a *= 0.5; }
		return v / n;
	}
	function strHash(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 16777619); } return h >>> 0; }
	var EASE = {
		io: function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); },
		out: function (t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); },
		in: function (t) { t = clamp(t, 0, 1); return t * t; }
	};
	PX.clamp = clamp; PX.rgb = rgb; PX.mix = mix; PX.add = add; PX.mul = mul; PX.scale = scale; PX.lum = lum; PX.hsl = hsl; PX.toHsl = toHsl; PX.shift = shift;
	PX.ramp = ramp; PX.grad = grad; PX.rng = rng; PX.hash = hash; PX.noise = noise; PX.fbm = fbm; PX.ease = EASE;

	// ---------------------------------------------------------------- a tiny 3 x 5 font for signs
	var FONT = {
		A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111", F: "111100110100100",
		G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
		M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100", Q: "010101101110011", R: "110101110101101",
		S: "011100010001110", T: "111010010010010", U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
		Y: "101101010010010", Z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
		"4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111", "9": "111101111001110",
		"-": "000000111000000", ".": "000000000000010", ":": "000010000010000", "!": "010010010000010", "/": "001001010100100", "'": "010010000000000",
		"+": "000010111010000", "?": "110001010000010", ">": "100010001010100", "<": "001010100010001", "=": "000111000111000"
	};

	// ---------------------------------------------------------------- Surface: full-colour pixels being painted
	// c: colour, m: 255 where something has been painted, d: how wide the dither is there, zb: the depth it was painted at.
	// Coordinates are the scene's (x 0..479, y 0..269; a surface may start elsewhere: ox, oy). State you set and reset:
	//   .z     depth written by everything painted from now on (0..255, larger is nearer)
	//   .dith  dither width for what is painted from now on (0 = clean flat colour; gradients use PX.SOFT when this is 0)
	//   .lock  true: only pixels that are already painted can be painted (texture and shading that stay inside a shape)
	//   .clip  another same-size surface's .m (or any Uint8Array of that size): paint only where it is set
	//   .eraser true: every shape rubs out instead of painting
	// A colour argument is 0xRRGGBB, or a function (x, y) returning one (return -1 to leave that pixel alone).
	// Every surface made while a picture is being painted is noted here, so its pixels can be let go once the picture is
	// finished: a scene that keeps a layer or a painter in a closure then holds a few numbers, not megabytes.
	var MADE = null;
	function Surface(w, h, ox, oy) {
		if (MADE) { MADE.push(this); }
		this.w = w; this.h = h; this.ox = ox || 0; this.oy = oy || 0;
		this.c = new Uint8ClampedArray(w * h * 3); this.m = new Uint8Array(w * h); this.d = new Uint8Array(w * h); this.zb = new Uint8Array(w * h);
		this.z = 0; this.dith = 0; this.clip = null; this.lock = false; this._t = null;
	}
	var SP = Surface.prototype;
	SP._span = function (by, x0, x1, col, a) {
		if (by < 0 || by >= this.h) { return; }
		if (x0 < 0) { x0 = 0; }
		if (x1 >= this.w) { x1 = this.w - 1; }
		if (x1 < x0) { return; }
		var c = this.c, m = this.m, d = this.d, zb = this.zb, clip = this.clip, lock = this.lock, fn = typeof col === "function", z = this.z;
		var dv = Math.round(this.dith * 255), ox = this.ox, y = by + this.oy, i = by * this.w + x0, j = i * 3, x, v, r = 0, g = 0, b = 0;
		if (a == null) { a = 1; }
		if (a <= 0 && !this.eraser) { return; }
		if (!fn) { r = col >> 16 & 255; g = col >> 8 & 255; b = col & 255; }
		for (x = x0; x <= x1; x++, i++, j += 3) {
			if ((clip && !clip[i]) || (lock && !m[i])) { continue; }
			if (this.eraser) { m[i] = 0; continue; }
			if (fn) { v = col(x + ox, y); if (v < 0) { continue; } r = v >> 16 & 255; g = v >> 8 & 255; b = v & 255; }
			if (a >= 1 || !m[i]) { c[j] = r; c[j + 1] = g; c[j + 2] = b; }
			else { c[j] += (r - c[j]) * a; c[j + 1] += (g - c[j + 1]) * a; c[j + 2] += (b - c[j + 2]) * a; }
			m[i] = 255; d[i] = dv; zb[i] = z;
		}
	};
	SP.fill = function (col) { this.rect(this.ox, this.oy, this.w, this.h, col); return this; };
	SP.rect = function (x, y, w, h, col, a) {
		x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
		for (var k = 0; k < h; k++) { this._span(y + k - this.oy, x - this.ox, x + w - 1 - this.ox, col, a); }
		return this;
	};
	SP.px = function (x, y, col, a) { x = Math.round(x) - this.ox; this._span(Math.round(y) - this.oy, x, x, col, a); return this; };
	// pts: [x0, y0, x1, y1, ...]; a pixel is filled when its centre is inside
	SP.poly = function (pts, col, a) {
		var n = pts.length >> 1, lo = Infinity, hi = -Infinity, i, j, y, yc, xs = [], x0, y0, x1, y1, k, ya, yb;
		for (i = 0; i < n; i++) { lo = Math.min(lo, pts[2 * i + 1]); hi = Math.max(hi, pts[2 * i + 1]); }
		ya = Math.max(Math.ceil(lo - 0.5), this.oy); yb = Math.min(Math.ceil(hi - 0.5) - 1, this.oy + this.h - 1);
		for (y = ya; y <= yb; y++) {
			yc = y + 0.5; xs.length = 0;
			for (i = 0, j = n - 1; i < n; j = i++) {
				x0 = pts[2 * j]; y0 = pts[2 * j + 1]; x1 = pts[2 * i]; y1 = pts[2 * i + 1];
				if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) { xs.push(x0 + (yc - y0) / (y1 - y0) * (x1 - x0)); }
			}
			xs.sort(numAsc);
			for (k = 0; k + 1 < xs.length; k += 2) { this._span(y - this.oy, Math.ceil(xs[k] - 0.5) - this.ox, Math.ceil(xs[k + 1] - 0.5) - 1 - this.ox, col, a); }
		}
		return this;
	};
	SP.ellipse = function (cx, cy, rx, ry, col, a) {
		var y, dy, hw, ya = Math.max(Math.ceil(cy - ry - 0.5), this.oy), yb = Math.min(Math.ceil(cy + ry - 0.5) - 1, this.oy + this.h - 1);
		for (y = ya; y <= yb; y++) {
			dy = (y + 0.5 - cy) / ry; if (dy <= -1 || dy >= 1) { continue; }
			hw = rx * Math.sqrt(1 - dy * dy);
			this._span(y - this.oy, Math.ceil(cx - hw - 0.5) - this.ox, Math.ceil(cx + hw - 0.5) - 1 - this.ox, col, a);
		}
		return this;
	};
	SP.circle = function (cx, cy, r, col, a) { return this.ellipse(cx, cy, r, r, col, a); };
	// --- shapes made of many overlapping marks are gathered in a scratch mask first, so the colour goes on once
	SP._mb = function () {
		if (!this._t) { this._t = new Uint8Array(this.w * this.h); }
		this._x0 = this.w; this._y0 = this.h; this._x1 = -1; this._y1 = -1;
	};
	SP._mp = function (bx, by) {
		if (bx < 0 || by < 0 || bx >= this.w || by >= this.h) { return; }
		this._t[by * this.w + bx] = 1;
		if (bx < this._x0) { this._x0 = bx; } if (bx > this._x1) { this._x1 = bx; }
		if (by < this._y0) { this._y0 = by; } if (by > this._y1) { this._y1 = by; }
	};
	// a round dot wd pixels across with its top-left-of-centre pixel at bx, by
	SP._md = function (bx, by, wd) {
		// a width between 1 and 2 would fit no pixel in the round dot below: it is one pixel up to 1.5 and two from there
		if (wd < 1.5) { this._mp(bx, by); return; }
		if (wd < 2) { wd = 2; }
		var c = (wd - 1) / 2, r2 = wd * wd / 4 - 0.5 + (wd === 2 ? 0.01 : 0), lo = Math.floor(c), i, j;
		for (j = 0; j < wd; j++) { for (i = 0; i < wd; i++) { if ((i - c) * (i - c) + (j - c) * (j - c) <= r2) { this._mp(bx + i - lo, by + j - lo); } } }
	};
	SP._ml = function (x0, y0, x1, y1, wd) {
		var far = clipSeg(x0, y0, x1, y1, this.ox - wd - 2, this.oy - wd - 2, this.ox + this.w + wd + 2, this.oy + this.h + wd + 2);
		if (!far) { return; }
		x0 = far[0]; y0 = far[1]; x1 = far[2]; y1 = far[3];
		x0 = Math.round(x0) - this.ox; y0 = Math.round(y0) - this.oy; x1 = Math.round(x1) - this.ox; y1 = Math.round(y1) - this.oy;
		var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy, e2, guard = 0;
		while (guard++ < 4000) {
			this._md(x0, y0, wd);
			if (x0 === x1 && y0 === y1) { break; }
			e2 = 2 * e;
			if (e2 >= dy) { e += dy; x0 += sx; }
			if (e2 <= dx) { e += dx; y0 += sy; }
		}
	};
	SP._me = function (col, a) {
		var t = this._t, w = this.w, by, bx, s;
		for (by = this._y0; by <= this._y1; by++) {
			s = -1;
			for (bx = this._x0; bx <= this._x1 + 1; bx++) {
				if (bx <= this._x1 && t[by * w + bx]) { if (s < 0) { s = bx; } t[by * w + bx] = 0; }
				else if (s >= 0) { this._span(by, s, bx - 1, col, a); s = -1; }
			}
		}
	};
	// a line wd pixels thick (default 1)
	SP.line = function (x0, y0, x1, y1, col, wd, a) { this._mb(); this._ml(x0, y0, x1, y1, wd || 1); this._me(col, a); return this; };
	// a smooth curve through the points [x0, y0, x1, y1, ...]; wd may be a function (t 0..1) for a tapering stroke
	SP.curve = function (pts, col, wd, a) {
		var n = pts.length >> 1, i, k, steps, t, t2, t3, ax, ay, bx, by, cx, cy, dx, dy, px, py, qx, qy, wf = typeof wd === "function", done = 0, total = Math.max(1, n - 1);
		if (n < 2) { return this; }
		this._mb();
		px = pts[0]; py = pts[1];
		for (i = 0; i < n - 1; i++) {
			ax = pts[2 * Math.max(0, i - 1)]; ay = pts[2 * Math.max(0, i - 1) + 1]; bx = pts[2 * i]; by = pts[2 * i + 1];
			cx = pts[2 * (i + 1)]; cy = pts[2 * (i + 1) + 1]; dx = pts[2 * Math.min(n - 1, i + 2)]; dy = pts[2 * Math.min(n - 1, i + 2) + 1];
			steps = Math.max(2, Math.ceil((Math.abs(cx - bx) + Math.abs(cy - by)) / 2));
			for (k = 1; k <= steps; k++) {
				t = k / steps; t2 = t * t; t3 = t2 * t;
				qx = 0.5 * (2 * bx + (cx - ax) * t + (2 * ax - 5 * bx + 4 * cx - dx) * t2 + (3 * bx - ax - 3 * cx + dx) * t3);
				qy = 0.5 * (2 * by + (cy - ay) * t + (2 * ay - 5 * by + 4 * cy - dy) * t2 + (3 * by - ay - 3 * cy + dy) * t3);
				this._ml(px, py, qx, qy, wf ? Math.max(1, Math.round(wd((done + t) / total))) : (wd || 1));
				px = qx; py = qy;
			}
			done++;
		}
		this._me(col, a);
		return this;
	};
	// several ellipses as one shape: [[cx, cy, r], [cx, cy, rx, ry], ...]
	SP.blobs = function (list, col, a) {
		var n, e, y, dy, hw, x, rx, ry, xa, xb;
		this._mb();
		for (n = 0; n < list.length; n++) {
			e = list[n]; rx = e[2]; ry = e.length > 3 ? e[3] : e[2];
			for (y = Math.ceil(e[1] - ry - 0.5); y <= Math.ceil(e[1] + ry - 0.5) - 1; y++) {
				dy = (y + 0.5 - e[1]) / ry; if (dy <= -1 || dy >= 1) { continue; }
				hw = rx * Math.sqrt(1 - dy * dy); xa = Math.ceil(e[0] - hw - 0.5); xb = Math.ceil(e[0] + hw - 0.5) - 1;
				for (x = xa; x <= xb; x++) { this._mp(x - this.ox, y - this.oy); }
			}
		}
		this._me(col, a);
		return this;
	};
	// --- per-pixel work on what is already painted
	// fn(x, y, colour) -> new colour (or -1 to leave it). The rectangle defaults to everything.
	SP.each = function (fn, x, y, w, h) {
		var x0 = x == null ? 0 : Math.max(0, Math.round(x) - this.ox), y0 = y == null ? 0 : Math.max(0, Math.round(y) - this.oy);
		var x1 = w == null ? this.w - 1 : Math.min(this.w - 1, Math.round(x) + Math.round(w) - 1 - this.ox), y1 = h == null ? this.h - 1 : Math.min(this.h - 1, Math.round(y) + Math.round(h) - 1 - this.oy);
		var c = this.c, m = this.m, d = this.d, clip = this.clip, dv = Math.round(this.dith * 255), bx, by, i, j, v;
		for (by = y0; by <= y1; by++) {
			i = by * this.w + x0; j = i * 3;
			for (bx = x0; bx <= x1; bx++, i++, j += 3) {
				if (!m[i] || (clip && !clip[i])) { continue; }
				v = fn(bx + this.ox, by + this.oy, c[j] << 16 | c[j + 1] << 8 | c[j + 2]);
				if (v < 0) { continue; }
				c[j] = v >> 16 & 255; c[j + 1] = v >> 8 & 255; c[j + 2] = v & 255;
				if (dv > d[i]) { d[i] = dv; }
			}
		}
		return this;
	};
	function soft(S, fn) { var keep = S.dith; if (!keep) { S.dith = PX.SOFT; } fn(); S.dith = keep; }
	// light added in a soft round pool: k = strength at the centre, pow shapes the falloff (default 2; larger = tighter).
	// blend: true = blend toward col instead of adding it (added light goes grey on dark walls and white on pale ones;
	// a blend keeps the light's own colour: a neon sign, lamplight in fog)
	SP.glow = function (cx, cy, rx, ry, col, k, pow, blend) {
		var S = this; pow = pow || 2; k = k == null ? 1 : k;
		soft(S, function () {
			S.each(function (x, y, c) {
				var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dd = dx * dx + dy * dy;
				return dd >= 1 ? -1 : blend ? mix(c, col, k * Math.pow(1 - dd, pow)) : add(c, col, k * Math.pow(1 - dd, pow));
			}, cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);
		});
		return this;
	};
	// Set the depth of pixels that are already painted, without repainting them. z: a number, or function (x, y) -> depth
	// (return -1 to leave that pixel's depth alone): ground that recedes, a wall with a doorway in it.
	SP.depth = function (x, y, w, h, z) {
		var x0 = Math.max(0, Math.round(x) - this.ox), y0 = Math.max(0, Math.round(y) - this.oy), x1 = Math.min(this.w - 1, Math.round(x) + Math.round(w) - 1 - this.ox), y1 = Math.min(this.h - 1, Math.round(y) + Math.round(h) - 1 - this.oy);
		var fn = typeof z === "function", bx, by, i, v;
		for (by = y0; by <= y1; by++) {
			for (bx = x0, i = by * this.w + x0; bx <= x1; bx++, i++) {
				if (!this.m[i] || (this.clip && !this.clip[i])) { continue; }
				v = fn ? z(bx + this.ox, by + this.oy) : z;
				if (v >= 0) { this.zb[i] = v > 255 ? 255 : v; }
			}
		}
		return this;
	};
	// blend toward col: a0 at the top (or left) of the rectangle, a1 at the bottom (or right). Fog, dusk, a floor falling into shade.
	SP.wash = function (x, y, w, h, col, a0, a1, sideways) {
		var S = this; a1 = a1 == null ? a0 : a1;
		soft(S, function () {
			S.each(function (px, py, c) { var t = sideways ? (px - x) / Math.max(1, w - 1) : (py - y) / Math.max(1, h - 1); return mix(c, col, a0 + (a1 - a0) * t); }, x, y, w, h);
		});
		return this;
	};
	// a filled gradient: stops [[0, c], [1, c]], top to bottom (or left to right)
	SP.grad = function (x, y, w, h, stops, sideways) {
		var S = this, g = grad(stops);
		soft(S, function () { S.rect(x, y, w, h, function (px, py) { return g(sideways ? (px - x) / Math.max(1, w - 1) : (py - y) / Math.max(1, h - 1)); }); });
		return this;
	};
	// Light or shadow in the shape of a polygon, on what is already painted: a cast shadow, a shaft of sun, the patch a
	// window throws on a floor. mode: "mix" (toward col by a, the default), "add" (col times a added) or "mul" (multiplied
	// by col, a = how much of that).
	SP.shade = function (pts, col, a, mode) {
		var S = this, n = pts.length >> 1, lo = Infinity, hi = -Infinity, i, j, y, yc, xs = [], x0, y0, x1, y1, k, xa, xb;
		a = a == null ? 0.5 : a;
		for (i = 0; i < n; i++) { lo = Math.min(lo, pts[2 * i + 1]); hi = Math.max(hi, pts[2 * i + 1]); }
		soft(S, function () {
			for (y = Math.max(Math.ceil(lo - 0.5), S.oy); y <= Math.min(Math.ceil(hi - 0.5) - 1, S.oy + S.h - 1); y++) {
				yc = y + 0.5; xs.length = 0;
				for (i = 0, j = n - 1; i < n; j = i++) {
					x0 = pts[2 * j]; y0 = pts[2 * j + 1]; x1 = pts[2 * i]; y1 = pts[2 * i + 1];
					if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) { xs.push(x0 + (yc - y0) / (y1 - y0) * (x1 - x0)); }
				}
				xs.sort(numAsc);
				for (k = 0; k + 1 < xs.length; k += 2) {
					xa = Math.ceil(xs[k] - 0.5); xb = Math.ceil(xs[k + 1] - 0.5) - 1;
					if (xb >= xa) { S.each(function (px, py, c) { return mode === "add" ? add(c, col, a) : mode === "mul" ? mul(c, col, a) : mix(c, col, a); }, xa, y, xb - xa + 1, 1); }
				}
			}
		});
		return this;
	};
	// brightness mottled by soft noise (sx, sy = size of the mottling in pixels): plaster, stone, soil, cloth
	SP.grain = function (amt, sx, sy, seed, x, y, w, h) {
		return this.each(function (px, py, c) { return scale(c, 1 + (fbm(px / sx, py / (sy || sx), 2, seed || 1) - 0.5) * 2 * amt); }, x, y, w, h);
	};
	// single pixels scattered at the given density (0..1)
	SP.speckle = function (x, y, w, h, col, density, seed, a) {
		return this.rect(x, y, w, h, typeof col === "function" ? function (px, py) { return hash(px, py, seed || 7) < density ? col(px, py) : -1; } : function (px, py) { return hash(px, py, seed || 7) < density ? col : -1; }, a);
	};
	// the box round what is painted on a surface, in its own pixels: [x0, y0, x1, y1], or null when it is empty
	var BOX = [0, 0, 0, 0];
	SP._box = function () {
		var w = this.w, h = this.h, m = this.m, y0 = 0, y1 = h - 1, x0 = w, x1 = -1, i, by, n;
		for (i = 0, n = w * h; i < n && !m[i]; i++) { /* first painted pixel */ }
		if (i >= n) { return null; }
		y0 = (i / w) | 0;
		for (i = n - 1; i >= 0 && !m[i]; i--) { /* last painted pixel */ }
		y1 = (i / w) | 0;
		for (by = y0; by <= y1; by++) {
			n = by * w;
			for (i = 0; i < x0; i++) { if (m[n + i]) { x0 = i; break; } }
			for (i = w - 1; i > x1; i--) { if (m[n + i]) { x1 = i; break; } }
		}
		BOX[0] = x0; BOX[1] = y0; BOX[2] = x1; BOX[3] = y1;
		return BOX;
	};
	function filled(S, bx, by) { return bx >= 0 && by >= 0 && bx < S.w && by < S.h && S.m[by * S.w + bx] !== 0; }
	// tint the pixels on the edge that faces (dx, dy): edge(0, -1, light, 0.5) is a highlight along every top edge.
	// depth > 1 reaches further in and fades.
	SP.edge = function (dx, dy, col, a, depth) {
		var w = this.w, h = this.h, c = this.c, m = this.m, bx, by, i, j, k, s, r = col >> 16 & 255, g = col >> 8 & 255, b = col & 255;
		var bb = this._box(), bx0, by0, bx1, by1;
		if (!bb) { return this; }
		bx0 = bb[0]; by0 = bb[1]; bx1 = bb[2]; by1 = bb[3];
		depth = depth || 1; a = a == null ? 1 : a;
		for (by = by0; by <= by1; by++) {
			for (bx = bx0; bx <= bx1; bx++) {
				i = by * w + bx; if (!m[i]) { continue; }
				for (k = 1; k <= depth; k++) { if (!filled(this, bx + dx * k, by + dy * k)) { break; } }
				if (k > depth) { continue; }
				s = a * (1 - (k - 1) / depth); j = i * 3;
				c[j] += (r - c[j]) * s; c[j + 1] += (g - c[j + 1]) * s; c[j + 2] += (b - c[j + 2]) * s;
			}
		}
		return this;
	};
	// a one-pixel line round the outside of what is painted (diag: also across corners)
	SP.outline = function (col, a, diag) {
		var w = this.w, h = this.h, hit = [], bx, by, n, bb = this._box(), bx0, by0, bx1, by1;
		if (!bb) { return this; }
		bx0 = Math.max(0, bb[0] - 1); by0 = Math.max(0, bb[1] - 1); bx1 = Math.min(w - 1, bb[2] + 1); by1 = Math.min(h - 1, bb[3] + 1);
		for (by = by0; by <= by1; by++) {
			for (bx = bx0; bx <= bx1; bx++) {
				if (this.m[by * w + bx]) { continue; }
				if (filled(this, bx - 1, by) || filled(this, bx + 1, by) || filled(this, bx, by - 1) || filled(this, bx, by + 1) ||
					(diag && (filled(this, bx - 1, by - 1) || filled(this, bx + 1, by - 1) || filled(this, bx - 1, by + 1) || filled(this, bx + 1, by + 1)))) { hit.push(bx, by); }
			}
		}
		for (n = 0; n < hit.length; n += 2) { this._span(hit[n + 1], hit[n], hit[n], col, a); }
		return this;
	};
	// roundness from the outline alone: pixels near the edge facing the light (lx, ly points TO the light, e.g. -1, -1 for
	// top left) go toward hi, pixels near the far edge go toward lo. depth = how many pixels in the shading reaches.
	SP.volume = function (lx, ly, depth, hi, lo, aHi, aLo) {
		var w = this.w, h = this.h, c = this.c, m = this.m, bx, by, i, j, k, s, col, len = Math.sqrt(lx * lx + ly * ly) || 1;
		var bb = this._box(), bx0, by0, bx1, by1;
		if (!bb) { return this; }
		bx0 = bb[0]; by0 = bb[1]; bx1 = bb[2]; by1 = bb[3];
		lx /= len; ly /= len; aHi = aHi == null ? 0.6 : aHi; aLo = aLo == null ? 0.6 : aLo;
		for (by = by0; by <= by1; by++) {
			for (bx = bx0; bx <= bx1; bx++) {
				i = by * w + bx; if (!m[i]) { continue; }
				j = i * 3;
				for (k = 1; k <= depth; k++) { if (!filled(this, Math.round(bx + lx * k), Math.round(by + ly * k))) { break; } }
				if (k <= depth && hi != null) {
					s = aHi * (1 - (k - 1) / depth); col = hi;
					c[j] += ((col >> 16 & 255) - c[j]) * s; c[j + 1] += ((col >> 8 & 255) - c[j + 1]) * s; c[j + 2] += ((col & 255) - c[j + 2]) * s;
				}
				for (k = 1; k <= depth; k++) { if (!filled(this, Math.round(bx - lx * k), Math.round(by - ly * k))) { break; } }
				if (k <= depth && lo != null) {
					s = aLo * (1 - (k - 1) / depth); col = lo;
					c[j] += ((col >> 16 & 255) - c[j]) * s; c[j + 1] += ((col >> 8 & 255) - c[j + 1]) * s; c[j + 2] += ((col & 255) - c[j + 2]) * s;
				}
			}
		}
		return this;
	};
	// The same idea with clean steps instead of a blend: pixels within nHi of the edge facing the light become hi, pixels
	// within nLo of the far edge become lo, the rest stay. Three flat tones, as a pixel artist would shade a limb or a hull.
	SP.bevel = function (lx, ly, nHi, nLo, hi, lo) {
		var w = this.w, h = this.h, c = this.c, m = this.m, bx, by, i, j, k, col, len = Math.sqrt(lx * lx + ly * ly) || 1, hit = [], n;
		var bb = this._box(), bx0, by0, bx1, by1;
		if (!bb) { return this; }
		bx0 = bb[0]; by0 = bb[1]; bx1 = bb[2]; by1 = bb[3];
		lx /= len; ly /= len;
		for (by = by0; by <= by1; by++) {
			for (bx = bx0; bx <= bx1; bx++) {
				i = by * w + bx; if (!m[i]) { continue; }
				col = -1;
				for (k = 1; k <= nLo; k++) { if (!filled(this, Math.round(bx - lx * k), Math.round(by - ly * k))) { col = lo; break; } }
				for (k = 1; k <= nHi; k++) { if (!filled(this, Math.round(bx + lx * k), Math.round(by + ly * k))) { col = hi; break; } }
				if (col >= 0 && col != null) { hit.push(i, col); }
			}
		}
		for (n = 0; n < hit.length; n += 2) { j = hit[n] * 3; col = hit[n + 1]; c[j] = col >> 16 & 255; c[j + 1] = col >> 8 & 255; c[j + 2] = col & 255; }
		return this;
	};
	// --- surfaces onto surfaces
	// a new empty surface: the same size and place as this one, or the rectangle given
	SP.layer = function (x, y, w, h) { return new Surface(w == null ? this.w : Math.max(0, Math.round(w)), h == null ? this.h : Math.max(0, Math.round(h)), x == null ? this.ox : Math.round(x), y == null ? this.oy : Math.round(y)); };
	// paint L onto this, moved by (dx, dy), at opacity a. The pixels take this surface's current .z.
	SP.put = function (L, dx, dy, a) {
		dx = Math.round(dx || 0); dy = Math.round(dy || 0); a = a == null ? 1 : a;
		var sx, sy, i, j, bx, by, k, n, c = this.c, lc = L.c, clip = this.clip, lock = this.lock, bb = L._box(), sx0, sy0, sx1, sy1;
		if (!bb) { return this; }
		sx0 = bb[0]; sy0 = bb[1]; sx1 = bb[2]; sy1 = bb[3];
		for (sy = sy0; sy <= sy1; sy++) {
			by = sy + L.oy + dy - this.oy; if (by < 0 || by >= this.h) { continue; }
			for (sx = sx0; sx <= sx1; sx++) {
				i = sy * L.w + sx; if (!L.m[i]) { continue; }
				bx = sx + L.ox + dx - this.ox; if (bx < 0 || bx >= this.w) { continue; }
				k = by * this.w + bx;
				if ((clip && !clip[k]) || (lock && !this.m[k])) { continue; }
				j = i * 3; n = k * 3;
				if (a >= 1 || !this.m[k]) { c[n] = lc[j]; c[n + 1] = lc[j + 1]; c[n + 2] = lc[j + 2]; }
				else { c[n] += (lc[j] - c[n]) * a; c[n + 1] += (lc[j + 1] - c[n + 1]) * a; c[n + 2] += (lc[j + 2] - c[n + 2]) * a; }
				this.m[k] = 255; this.d[k] = L.d[i]; this.zb[k] = this.z;
			}
		}
		return this;
	};
	// darken this where L, moved by (dx, dy), would cover it: the shadow L casts
	SP.shadowOf = function (L, dx, dy, col, a) {
		dx = Math.round(dx || 0); dy = Math.round(dy || 0);
		var sx, sy, bx, by, k, n, c = this.c, r = col >> 16 & 255, g = col >> 8 & 255, b = col & 255, bb = L._box(), sx0, sy0, sx1, sy1;
		if (!bb) { return this; }
		sx0 = bb[0]; sy0 = bb[1]; sx1 = bb[2]; sy1 = bb[3];
		for (sy = sy0; sy <= sy1; sy++) {
			by = sy + L.oy + dy - this.oy; if (by < 0 || by >= this.h) { continue; }
			for (sx = sx0; sx <= sx1; sx++) {
				if (!L.m[sy * L.w + sx]) { continue; }
				bx = sx + L.ox + dx - this.ox; if (bx < 0 || bx >= this.w) { continue; }
				k = by * this.w + bx; if (!this.m[k] || (this.clip && !this.clip[k])) { continue; }
				n = k * 3; c[n] += (r - c[n]) * a; c[n + 1] += (g - c[n + 1]) * a; c[n + 2] += (b - c[n + 2]) * a;
			}
		}
		return this;
	};
	SP.clone = function () {
		var S = new Surface(this.w, this.h, this.ox, this.oy);
		S.c.set(this.c); S.m.set(this.m); S.d.set(this.d); S.zb.set(this.zb); S.z = this.z;
		return S;
	};
	// a copy cut down to what is painted (it remembers where it was: ox, oy)
	SP.trim = function () {
		var w = this.w, x0, y0, x1, y1, bx, by, S, i, j, bb = this._box();
		if (!bb) { return new Surface(1, 1, this.ox, this.oy); }
		x0 = bb[0]; y0 = bb[1]; x1 = bb[2]; y1 = bb[3];
		S = new Surface(x1 - x0 + 1, y1 - y0 + 1, this.ox + x0, this.oy + y0);
		for (by = y0; by <= y1; by++) {
			for (bx = x0; bx <= x1; bx++) {
				i = by * w + bx; j = (by - y0) * S.w + bx - x0;
				S.m[j] = this.m[i]; S.d[j] = this.d[i]; S.zb[j] = this.zb[i]; S.c[j * 3] = this.c[i * 3]; S.c[j * 3 + 1] = this.c[i * 3 + 1]; S.c[j * 3 + 2] = this.c[i * 3 + 2];
			}
		}
		return S;
	};
	// mirrored left to right, in place
	SP.flipX = function () {
		var w = this.w, by, a, b, t, k, arr = [this.m, this.d, this.zb], q;
		for (by = 0; by < this.h; by++) {
			for (a = by * w, b = a + w - 1; a < b; a++, b--) {
				for (q = 0; q < 3; q++) { t = arr[q][a]; arr[q][a] = arr[q][b]; arr[q][b] = t; }
				for (k = 0; k < 3; k++) { t = this.c[a * 3 + k]; this.c[a * 3 + k] = this.c[b * 3 + k]; this.c[b * 3 + k] = t; }
			}
		}
		return this;
	};
	// the colour at a pixel, or -1 where nothing is painted
	SP.get = function (x, y) {
		x = Math.round(x) - this.ox; y = Math.round(y) - this.oy;
		if (x < 0 || y < 0 || x >= this.w || y >= this.h || !this.m[y * this.w + x]) { return -1; }
		var j = (y * this.w + x) * 3;
		return this.c[j] << 16 | this.c[j + 1] << 8 | this.c[j + 2];
	};
	// A still reflection: the rows above yLine copied upside down into the h rows below it, blended at a0 (first row)
	// fading to a1, toward tint (by tintA) if given. o: { squash, a0, a1, tint, tintA, x0, x1, only: change just the pixels
	// painted at that depth (the water), skip: do not copy pixels painted at that depth }
	SP.mirror = function (yLine, h, o) {
		o = o || {};
		var k, by, sy, bx, i, j, n, a, sq = o.squash || 1, a0 = o.a0 == null ? 0.6 : o.a0, a1 = o.a1 == null ? 0 : o.a1, c = this.c, r, g, b, t = o.tint, ta = o.tintA == null ? 0.3 : o.tintA;
		var x0 = Math.max(0, Math.round(o.x0 == null ? this.ox : o.x0) - this.ox), x1 = Math.min(this.w - 1, Math.round(o.x1 == null ? this.ox + this.w - 1 : o.x1) - this.ox);
		for (k = 0; k < h; k++) {
			by = Math.round(yLine) + k - this.oy; sy = Math.round(yLine) - 1 - Math.floor(k * sq) - this.oy;
			if (by < 0 || by >= this.h || sy < 0 || sy >= this.h) { continue; }
			a = a0 + (a1 - a0) * k / Math.max(1, h - 1);
			for (bx = x0; bx <= x1; bx++) {
				i = by * this.w + bx; n = sy * this.w + bx;
				if (!this.m[i] || !this.m[n] || (o.only != null && this.zb[i] !== o.only) || (o.skip != null && this.zb[n] === o.skip)) { continue; }
				j = i * 3; n *= 3; r = c[n]; g = c[n + 1]; b = c[n + 2];
				if (t != null) { r += ((t >> 16 & 255) - r) * ta; g += ((t >> 8 & 255) - g) * ta; b += ((t & 255) - b) * ta; }
				c[j] += (r - c[j]) * a; c[j + 1] += (g - c[j + 1]) * a; c[j + 2] += (b - c[j + 2]) * a;
				if (!this.d[i]) { this.d[i] = Math.round(PX.SOFT * 255); }
			}
		}
		return this;
	};
	// a mask (for .clip) of the pixels whose depth is between za and zb
	SP.zmask = function (za, zb) {
		var out = new Uint8Array(this.w * this.h), i;
		zb = zb == null ? za : zb;
		for (i = 0; i < out.length; i++) { if (this.m[i] && this.zb[i] >= za && this.zb[i] <= zb) { out[i] = 255; } }
		return out;
	};
	// tiny capitals and digits, 3 x 5 pixels each times size
	SP.text = function (str, x, y, col, size, a) {
		var i, g, r, k, s = size || 1;
		str = String(str).toUpperCase(); x = Math.round(x); y = Math.round(y);
		for (i = 0; i < str.length; i++) {
			g = FONT[str.charAt(i)];
			if (g) { for (r = 0; r < 5; r++) { for (k = 0; k < 3; k++) { if (g.charAt(r * 3 + k) === "1") { this.rect(x + k * s, y + r * s, s, s, col, a); } } } }
			x += 4 * s;
		}
		return this;
	};
	PX.Surface = Surface;
	// A picture typed as rows of letters. map: { a: 0x112233, ... }; "." and " " are empty.
	PX.grid = function (rows, map) {
		var h = rows.length, w = 0, y, x, ch, S, col;
		for (y = 0; y < h; y++) { w = Math.max(w, rows[y].length); }
		S = new Surface(w, h, 0, 0);
		for (y = 0; y < h; y++) {
			for (x = 0; x < rows[y].length; x++) {
				ch = rows[y].charAt(x); if (ch === "." || ch === " ") { continue; }
				col = map[ch];
				if (col == null) { throw new Error("pixel grid: no colour for '" + ch + "' (row " + y + ")"); }
				S._span(y, x, x, col, 1);
			}
		}
		return S;
	};

	// ---------------------------------------------------------------- palette
	var LIN = (function () { var t = new Float32Array(256), i, u; for (i = 0; i < 256; i++) { u = i / 255; t[i] = u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); } return t; })();
	function lab(r, g, b, out, o) {
		var lr = LIN[r], lg = LIN[g], lb = LIN[b];
		var l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb), m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb), s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
		out[o] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s; out[o + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s; out[o + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	}
	function Hist() { this.n = new Float64Array(32768); this.r = new Float64Array(32768); this.g = new Float64Array(32768); this.b = new Float64Array(32768); }
	Hist.prototype.add = function (r, g, b, wt) { var k = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3); this.n[k] += wt; this.r[k] += r * wt; this.g[k] += g * wt; this.b[k] += b * wt; };
	Hist.prototype.surface = function (S, wt, from, to) { var i, j, n = to == null ? S.m.length : Math.min(S.m.length, to); for (i = from || 0, j = i * 3; i < n; i++, j += 3) { if (S.m[i]) { this.add(S.c[j], S.c[j + 1], S.c[j + 2], wt); } } };
	// keys (exact colours that must be in the palette) plus the colours the picture needs, up to size
	function buildPalette(hist, keys, size) {
		var n = 0, k, i, c, pl, pw, pr, cl, cn = 0, fixed, md, best, bs, d, a, it, sum, cnt, out = [], t = new Float32Array(3), score;
		for (k = 0; k < 32768; k++) { if (hist.n[k] > 0) { n++; } }
		pl = new Float32Array(n * 3); pw = new Float32Array(n); pr = new Float32Array(n * 3);
		for (k = 0, i = 0; k < 32768; k++) {
			if (!(hist.n[k] > 0)) { continue; }
			pr[i * 3] = hist.r[k] / hist.n[k]; pr[i * 3 + 1] = hist.g[k] / hist.n[k]; pr[i * 3 + 2] = hist.b[k] / hist.n[k];
			lab(cb(pr[i * 3]), cb(pr[i * 3 + 1]), cb(pr[i * 3 + 2]), pl, i * 3);
			pw[i] = Math.sqrt(hist.n[k]); i++;
		}
		size = clamp(size || 56, 2, 255);
		// a key listed twice is one colour
		keys = keys.filter(function (v, at) { return keys.indexOf(v) === at; });
		cl = new Float32Array(size * 3); fixed = Math.min(keys.length, size);
		for (c = 0; c < fixed; c++) { lab(keys[c] >> 16 & 255, keys[c] >> 8 & 255, keys[c] & 255, cl, c * 3); }
		cn = fixed;
		md = new Float32Array(n);
		for (i = 0; i < n; i++) {
			md[i] = 1e9;
			for (c = 0; c < cn; c++) { d = (pl[i * 3] - cl[c * 3]) * (pl[i * 3] - cl[c * 3]) + (pl[i * 3 + 1] - cl[c * 3 + 1]) * (pl[i * 3 + 1] - cl[c * 3 + 1]) + (pl[i * 3 + 2] - cl[c * 3 + 2]) * (pl[i * 3 + 2] - cl[c * 3 + 2]); if (d < md[i]) { md[i] = d; } }
		}
		while (cn < size && n > 0) {
			best = -1; bs = 0;
			for (i = 0; i < n; i++) { score = (cn ? md[i] : 1) * pw[i]; if (score > bs) { bs = score; best = i; } }
			if (best < 0 || (cn && md[best] < 0.000004)) { break; }
			cl[cn * 3] = pl[best * 3]; cl[cn * 3 + 1] = pl[best * 3 + 1]; cl[cn * 3 + 2] = pl[best * 3 + 2];
			for (i = 0; i < n; i++) { d = (pl[i * 3] - cl[cn * 3]) * (pl[i * 3] - cl[cn * 3]) + (pl[i * 3 + 1] - cl[cn * 3 + 1]) * (pl[i * 3 + 1] - cl[cn * 3 + 1]) + (pl[i * 3 + 2] - cl[cn * 3 + 2]) * (pl[i * 3 + 2] - cl[cn * 3 + 2]); if (d < md[i]) { md[i] = d; } }
			cn++;
		}
		a = new Uint16Array(n);
		function assign() {
			var p, q, bd, dd, bi;
			for (p = 0; p < n; p++) {
				bd = 1e9; bi = 0;
				for (q = 0; q < cn; q++) { dd = (pl[p * 3] - cl[q * 3]) * (pl[p * 3] - cl[q * 3]) + (pl[p * 3 + 1] - cl[q * 3 + 1]) * (pl[p * 3 + 1] - cl[q * 3 + 1]) + (pl[p * 3 + 2] - cl[q * 3 + 2]) * (pl[p * 3 + 2] - cl[q * 3 + 2]); if (dd < bd) { bd = dd; bi = q; } }
				a[p] = bi;
			}
		}
		for (it = 0; it < 7; it++) {
			assign();
			sum = new Float32Array(cn * 3); cnt = new Float32Array(cn);
			for (i = 0; i < n; i++) { c = a[i]; cnt[c] += pw[i]; sum[c * 3] += pl[i * 3] * pw[i]; sum[c * 3 + 1] += pl[i * 3 + 1] * pw[i]; sum[c * 3 + 2] += pl[i * 3 + 2] * pw[i]; }
			for (c = fixed; c < cn; c++) { if (cnt[c] > 0) { cl[c * 3] = sum[c * 3] / cnt[c]; cl[c * 3 + 1] = sum[c * 3 + 1] / cnt[c]; cl[c * 3 + 2] = sum[c * 3 + 2] / cnt[c]; } }
		}
		assign();
		sum = new Float32Array(cn * 3); cnt = new Float32Array(cn);
		for (i = 0; i < n; i++) { c = a[i]; d = pw[i] * pw[i]; cnt[c] += d; sum[c * 3] += pr[i * 3] * d; sum[c * 3 + 1] += pr[i * 3 + 1] * d; sum[c * 3 + 2] += pr[i * 3 + 2] * d; }
		for (c = 0; c < cn; c++) {
			if (c < fixed) { out.push(keys[c]); }
			else if (cnt[c] > 0) { out.push(rgb(sum[c * 3] / cnt[c], sum[c * 3 + 1] / cnt[c], sum[c * 3 + 2] / cnt[c])); }
		}
		out.sort(function (x, y) { return lum(x) - lum(y); });
		t = null;
		out.keys = keys.slice(0, fixed);
		return out;
	}
	// The palette as the kit uses it: entry 0 is "nothing here", colours are 1..n.
	function Palette(list) {
		var n = list.length, i;
		this.n = n; this.rgb = new Int32Array(n + 1); this.lab = new Float32Array((n + 1) * 3); this.u32 = new Uint32Array(256); this.lut = new Uint16Array(32768);
		for (i = 0; i < n; i++) {
			this.rgb[i + 1] = list[i]; lab(list[i] >> 16 & 255, list[i] >> 8 & 255, list[i] & 255, this.lab, (i + 1) * 3);
			this.u32[i + 1] = (255 << 24 | (list[i] & 255) << 16 | (list[i] >> 8 & 255) << 8 | (list[i] >> 16 & 255)) >>> 0;
		}
		this.u32[0] = 0xff000000;
		this._t = new Float32Array(3);
		this.exact = {}; this.keyCell = new Uint8Array(32768);
		for (i = 0; list.keys && i < list.keys.length; i++) { this.exact[list.keys[i]] = list.indexOf(list.keys[i]) + 1; this.keyCell[(list.keys[i] >> 19 & 31) << 10 | (list.keys[i] >> 11 & 31) << 5 | (list.keys[i] >> 3 & 31)] = 1; }
	}
	// the nearest two colours to a 5-bit-per-channel cell: nearest | second << 8
	Palette.prototype.pair = function (cell) {
		var v = this.lut[cell], t, i, d, b1 = 1e9, b2 = 1e9, c1 = 1, c2 = 1, L = this.lab;
		if (v) { return v; }
		t = this._t; lab(((cell >> 10) << 3) + 4, ((cell >> 5 & 31) << 3) + 4, ((cell & 31) << 3) + 4, t, 0);
		for (i = 1; i <= this.n; i++) {
			d = (t[0] - L[i * 3]) * (t[0] - L[i * 3]) + (t[1] - L[i * 3 + 1]) * (t[1] - L[i * 3 + 1]) + (t[2] - L[i * 3 + 2]) * (t[2] - L[i * 3 + 2]);
			if (d < b1) { b2 = b1; c2 = c1; b1 = d; c1 = i; } else if (d < b2) { b2 = d; c2 = i; }
		}
		if (this.n < 2) { c2 = c1; }
		v = c1 | c2 << 8; this.lut[cell] = v;
		return v;
	};
	Palette.prototype.near = function (c) { var cell = (c >> 19 & 31) << 10 | (c >> 11 & 31) << 5 | (c >> 3 & 31); return (this.keyCell[cell] && this.exact[c]) || (this.pair(cell) & 255); };
	// a look-up table: what each palette colour becomes after fn(colour)
	Palette.prototype.table = function (fn) {
		var t = new Uint8Array(256), i;
		for (i = 1; i <= this.n; i++) { t[i] = this.near(fn(this.rgb[i]) & 0xffffff); }
		return t;
	};
	// from, to: do only that run of pixels (so a big picture can be done a slice at a time)
	Palette.prototype.quantize = function (S, out, from, to) {
		var w = S.w, n = w * S.h, i, j, r, g, b, v, c1, c2, p1, p2, dv, dr, dg, db, len, t, val, x, y, P = this.rgb, cell, kc = this.keyCell, ex = this.exact;
		out = out || new Uint8Array(n);
		if (to != null && to < n) { n = to; }
		for (i = from || 0, j = i * 3; i < n; i++, j += 3) {
			if (!S.m[i]) { out[i] = 0; continue; }
			r = S.c[j]; g = S.c[j + 1]; b = S.c[j + 2];
			cell = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3);
			if (kc[cell]) { v = ex[r << 16 | g << 8 | b]; if (v) { out[i] = v; continue; } }
			v = this.pair(cell); c1 = v & 255; dv = S.d[i];
			if (dv) {
				c2 = v >> 8;
				if (c2 !== c1) {
					// always measure from the lower palette number to the higher, so the pattern keeps its sense where the
					// nearest and second nearest swap places
					if (c2 < c1) { t = c1; c1 = c2; c2 = t; }
					p1 = P[c1]; p2 = P[c2];
					dr = (p2 >> 16 & 255) - (p1 >> 16 & 255); dg = (p2 >> 8 & 255) - (p1 >> 8 & 255); db = (p2 & 255) - (p1 & 255);
					len = dr * dr + dg * dg + db * db;
					t = len ? ((r - (p1 >> 16 & 255)) * dr + (g - (p1 >> 8 & 255)) * dg + (b - (p1 & 255)) * db) / len : 0;
					val = 0.5 + (t - 0.5) * 255 / dv; x = i % w + S.ox; y = ((i / w) | 0) + S.oy;
					if (val > (BAYER[(x & 3) | (y & 3) << 2] + 0.5) / 16) { c1 = c2; }
				}
			}
			out[i] = c1;
		}
		return out;
	};

	// ---------------------------------------------------------------- baking a scene
	var SCENES = {}, WAIT = {};
	// def: { id, name, bg: 0x.., focus: [0.5, 0.5], tall: 0.5, palette: { keys: [0x..], size: 56 },
	//        paint: [function (P, S) {...}, ...], start: function (R, S) { return function (dt, t) {...}; } }
	PX.scene = function (def) {
		SCENES[def.id] = def;
		var w = WAIT[def.id], i;
		if (w) { delete WAIT[def.id]; for (i = 0; i < w.length; i++) { if (w[i].ok) { w[i].ok(def); } } }
	};
	PX.scenes = SCENES;
	// The kit's version also refreshes scene scripts, including the radio and CRT audio meters.
	// Calls back with the scene's definition, fetching templates/pixelscenes/<id>.js the first time. fail() is called
	// instead if the file cannot be had. Returns a function that withdraws the request (the callbacks are let go).
	PX.need = function (id, cb, fail) {
		var rec = { ok: cb, fail: fail || null }, s;
		function drop() { rec.ok = rec.fail = null; }
		if (SCENES[id]) { cb(SCENES[id]); return drop; }
		if (WAIT[id]) { WAIT[id].push(rec); return drop; }
		WAIT[id] = [rec];
		s = document.createElement("script");
		s.src = (PX.base || HERE + "pixelscenes/") + id + ".js" + (VER ? "?v=" + VER : "");
		function lost() {
			var w = WAIT[id], i;
			if (!w) { return; }
			delete WAIT[id];
			if (s.parentNode) { s.parentNode.removeChild(s); }
			if (window.console && console.error) { console.error("pixel scene not found: " + id); }
			for (i = 0; i < w.length; i++) { if (w[i].fail) { w[i].fail(); } }
		}
		s.onerror = lost;
		// a file that arrives but never registers its scene (it threw) is as lost as one that never arrives
		s.onload = function () { if (WAIT[id]) { lost(); } };
		document.head.appendChild(s);
		return drop;
	};
	function Bake(def, top, rows) {
		var B = this, P = new Surface(AW, rows, 0, top);
		B.def = def; B.top = top; B.rows = rows; B.P = P; B.S = {}; B.sprites = []; B.lights = []; B.variants = []; B.steps = []; B.at = 0; B.done = false; B.made = [P];
		P.top = top; P.bot = top + rows; P.W = AW; P.H = AH; P.rnd = rng(strHash(def.id) + 11);
		// P.sprite(surface) | P.sprite(w, h, function (Q) {...}) | P.sprite(rows, map): something the scene will draw while it
		// runs. The returned object gets .q (palette numbers, 0 = empty), .w, .h and .x, .y (where the surface was).
		P.sprite = function (a, b, fn) {
			var src = a instanceof Surface ? a : typeof a === "number" ? new Surface(a, b, 0, 0) : PX.grid(a, b), sp;
			if (typeof a === "number" && fn) { fn(src); }
			sp = { w: src.w, h: src.h, x: src.ox, y: src.oy, src: src, q: null };
			B.sprites.push(sp);
			return sp;
		};
		// P.light({ col, k, levels }, function (Q) {...}): light the scene can turn up and down while it runs. Paint where
		// it falls in white on Q (Q.glow(...) with 0xffffff; black shapes cut it off). col and k: its colour and strength at
		// full; levels: steps of falloff (default 4); soft: how much of each step is a dithered band into the next (0 = clean
		// steps, 1 = dither all the way, default 0.5); blend: true = blend toward col by k instead of adding it (see
		// Surface.glow). Or give fn: function (colour, amount 0..1) -> colour. A light changes colours into ones the palette
		// may not hold: if a lit or dimmed tone snaps to the wrong colour, list that tone in the scene's palette keys.
		P.light = function (o, paint) {
			var L = { o: o, paint: paint, levels: o.levels || 4, x: 0, y: 0, w: 0, h: 0, mask: null, tables: null };
			B.lights.push(L);
			return L;
		};
		// P.variant(function (Q) {...}): another state of the finished picture (a lamp lit, a door open). Q starts as a copy
		// of the picture as it is when every paint step has run; change it. The scene cross-fades to it with R.fade().
		P.variant = function (paint) {
			var V = { paint: paint, x: 0, y: 0, w: 0, h: 0, q: null };
			B.variants.push(V);
			return V;
		};
		var paint = def.paint || [], i, SLICE = AW * 56, hist = null;
		function step(fn) { B.steps.push(fn); }
		// steps to run straight after the one that is running now
		function next(list) { Array.prototype.splice.apply(B.steps, [B.at, 0].concat(list)); }
		function slices(n, fn) { var out = [], a; for (a = 0; a < n; a += SLICE) { out.push((function (from) { return function () { fn(from, Math.min(n, from + SLICE)); }; })(a)); } return out; }
		P.rect(0, top, AW, rows, def.bg || 0);
		for (i = 0; i < paint.length; i++) { (function (fn) { step(function () { P.z = 0; P.dith = 0; P.clip = null; P.lock = false; fn(P, B.S); }); })(paint[i]); }
		// the other states of the picture and its lights, one at a time
		step(function () {
			var list = [];
			B.variants.forEach(function (V) { list.push(function () { var Q = P.clone(); Q.top = P.top; Q.bot = P.bot; Q.W = AW; Q.H = AH; V.paint(Q, B.S); V.src = Q; }); });
			B.lights.forEach(function (Lt) { list.push(function () { var Q = new Surface(AW, rows, 0, top); Q.rect(0, top, AW, rows, 0); Q.top = P.top; Q.bot = P.bot; Q.W = AW; Q.H = AH; Lt.paint(Q, B.S); Lt.src = Q; }); });
			next(list);
		});
		// count the colours everything needs, then choose the palette
		step(function () {
			var list, keys = (def.palette && def.palette.keys) || [];
			hist = new Hist();
			list = slices(P.m.length, function (from, to) { hist.surface(P, 1, from, to); });
			// In-between poses can reuse the scene palette without giving the same costume extra weight.
			list.push(function () { var k; for (k = 0; k < B.sprites.length; k++) { if (!B.sprites[k].reusePalette) { hist.surface(B.sprites[k].src, 3); } } });
			B.variants.forEach(function (Vr) {
				list.push(function () { var V = Vr.src, i2, j; for (i2 = 0, j = 0; i2 < V.m.length; i2++, j += 3) { if (V.m[i2] && (V.c[j] !== P.c[j] || V.c[j + 1] !== P.c[j + 1] || V.c[j + 2] !== P.c[j + 2])) { hist.add(V.c[j], V.c[j + 1], V.c[j + 2], 1); } } });
			});
			B.lights.forEach(function (Lt) {
				list.push(function () {
					var o = Lt.o, fnl = lightFn(o), i2, j, x, y, th, v, lv, c, sf = o.soft == null ? 0.5 : clamp(o.soft, 0, 1);
					Lt.fn = fnl; Lt.lv = new Uint8Array(AW * rows);
					for (i2 = 0, j = 0; i2 < Lt.lv.length; i2++, j += 3) {
						if (!Lt.src.c[j]) { continue; }
						x = i2 % AW; y = (i2 / AW) | 0; th = (BAYER[(x & 3) | (y & 3) << 2] + 0.5) / 16;
						// whole steps of light, with a narrow dithered band where one step gives way to the next
						v = Lt.src.c[j] / 255 * Lt.levels; lv = Math.floor(v); if (v - lv > (1 - sf) / 2 + th * sf) { lv++; }
						lv = clamp(lv, 0, Lt.levels); Lt.lv[i2] = lv;
						if (lv) { c = fnl(P.c[j] << 16 | P.c[j + 1] << 8 | P.c[j + 2], lv / Lt.levels); hist.add(c >> 16 & 255, c >> 8 & 255, c & 255, 0.5); }
					}
				});
			});
			list.push(function () { B.pal = new Palette(buildPalette(hist, keys, (def.palette && def.palette.size) || 56)); hist = null; });
			next(list);
		});
		// the picture, its sprites, variants and lights as palette numbers
		step(function () {
			var list;
			B.base = new Uint8Array(AW * rows);
			list = slices(B.base.length, function (from, to) { B.pal.quantize(P, B.base, from, to); });
			list.push(function () { var k, sp; for (k = 0; k < B.sprites.length; k++) { sp = B.sprites[k]; sp.q = B.pal.quantize(sp.src); sp.src = null; } });
			B.variants.forEach(function (V) {
				list.push(function () {
					var q = B.pal.quantize(V.src), x0 = AW, y0 = rows, x1 = -1, y1 = -1, i2, x, y, blank = B.pal.near(def.bg || 0);
					for (i2 = 0; i2 < q.length; i2++) {
						// a pixel rubbed out in the variant shows the scene's background colour (0 means "as the picture")
						if (!q[i2]) { q[i2] = blank; }
						if (q[i2] === B.base[i2]) { q[i2] = 0; continue; }
						x = i2 % AW; y = (i2 / AW) | 0; if (x < x0) { x0 = x; } if (x > x1) { x1 = x; } if (y < y0) { y0 = y; } if (y > y1) { y1 = y; }
					}
					cut(V, q, x0, y0, x1, y1); V.q = V.cut; V.cut = null; V.src = null;
				});
			});
			B.lights.forEach(function (Lt) {
				list.push(function () {
					var x0 = AW, y0 = rows, x1 = -1, y1 = -1, i2, x, y, l;
					for (i2 = 0; i2 < Lt.lv.length; i2++) { if (Lt.lv[i2]) { x = i2 % AW; y = (i2 / AW) | 0; if (x < x0) { x0 = x; } if (x > x1) { x1 = x; } if (y < y0) { y0 = y; } if (y > y1) { y1 = y; } } }
					cut(Lt, Lt.lv, x0, y0, x1, y1); Lt.mask = Lt.cut; Lt.cut = null; Lt.lv = null; Lt.src = null;
					Lt.tables = [null];
					for (l = 1; l <= Lt.levels; l++) { Lt.tables.push(B.pal.table((function (amt, f) { return function (c) { return f(c, amt); }; })(l / Lt.levels, Lt.fn))); }
				});
			});
			// finished: keep the depths, let the full-colour picture and the steps go
			list.push(function () { B.zb = P.zb; B.P = null; B.steps = []; B.at = 0; B.done = true; });
			next(list);
		});
		function cut(T, src, x0, y0, x1, y1) {
			var x, y;
			if (x1 < x0) { T.x = 0; T.y = 0; T.w = 0; T.h = 0; T.cut = new Uint8Array(0); return; }
			T.x = x0; T.y = y0; T.w = x1 - x0 + 1; T.h = y1 - y0 + 1; T.cut = new Uint8Array(T.w * T.h);
			for (y = 0; y < T.h; y++) { for (x = 0; x < T.w; x++) { T.cut[y * T.w + x] = src[(y + y0) * AW + x + x0]; } }
		}
	}
	function lightFn(o) {
		if (o.fn) { return o.fn; }
		var col = o.col == null ? 0xffffff : o.col, k = o.k == null ? 0.5 : o.k;
		return o.blend ? function (c, amt) { return mix(c, col, k * amt); } : function (c, amt) { return add(c, col, k * amt); };
	}
	// runs paint steps for about ms milliseconds; true when the picture is finished
	Bake.prototype.work = function (ms) {
		var t0 = performance.now();
		MADE = this.made;
		try {
			while (!this.done && this.at < this.steps.length) {
				this.steps[this.at++]();
				if (performance.now() - t0 > ms) { break; }
			}
		} finally { MADE = null; }
		return this.done;
	};
	// Lets go of the pixels of everything painted for this picture (called once the scene has started: its start function
	// may still read a layer, its frames may not). The depth of the finished picture is kept: the runtime tests against it.
	Bake.prototype.release = function () {
		var list = this.made, i, s;
		if (!list) { return; }
		for (i = 0; i < list.length; i++) { s = list[i]; s.c = null; s.m = null; s.d = null; s.clip = null; s._t = null; if (s.zb !== this.zb) { s.zb = null; } }
		this.made = null;
	};

	// ---------------------------------------------------------------- the running picture
	// R draws palette numbers into the frame. Coordinates are the scene's; anything off the picture is skipped.
	// z (where a call takes one): the pixel is only drawn where the painted picture's depth is not nearer than z.
	var RING = new Int32Array(2048);
	function Runtime(B, o) {
		var R = this, rows = B.rows, top = B.top, ib = new Uint8Array(AW * rows), base = B.base, zb = B.zb, pal = B.pal;
		// R.x0 .. R.x1 - 1 are the columns on show (a tall or squarer source shows fewer than 480): the whole picture is
		// still drawn, but a loop over every pixel of a band can stop at them. They change when the source changes shape.
		R.x0 = 0; R.x1 = AW;
		R.W = AW; R.H = AH; R.top = top; R.bot = top + rows; R.ib = ib; R.base = base; R.zb = zb; R.pal = pal; R.t = 0; R.dt = 0;
		if (o.puppy) R.puppy = o.puppy;
		R.life = o.life == null ? 1 : o.life; R.rnd = rng(strHash(B.def.id) + (o.seed || 0) * 977 + 5); R.S = B.S;
		// the palette number nearest to a colour
		R.col = function (c) { return pal.near(c); };
		// a table for R.map / sprites: what every colour becomes after fn(colour). R.tint: blended toward col by t.
		R.table = function (fn) { return pal.table(fn); };
		R.tint = function (col, t) { return pal.table(function (c) { return mix(c, col, t); }); };
		R.lighten = function (col, k) { return pal.table(function (c) { return add(c, col, k); }); };
		R.get = function (x, y) { x = Math.round(x); y = Math.round(y) - top; return x < 0 || y < 0 || x >= AW || y >= rows ? 0 : ib[y * AW + x]; };
		R.px = function (x, y, ci, z) {
			x = Math.round(x); y = Math.round(y) - top;
			if (x < 0 || y < 0 || x >= AW || y >= rows) { return; }
			var i = y * AW + x;
			if (z != null && zb[i] > z) { return; }
			ib[i] = ci;
		};
		R.rect = function (x, y, w, h, ci, z) {
			x = Math.round(x); y = Math.round(y) - top; w = Math.round(w); h = Math.round(h);
			var x0 = Math.max(0, x), x1 = Math.min(AW - 1, x + w - 1), y0 = Math.max(0, y), y1 = Math.min(rows - 1, y + h - 1), bx, by, i;
			for (by = y0; by <= y1; by++) { for (bx = x0, i = by * AW + x0; bx <= x1; bx++, i++) { if (z == null || zb[i] <= z) { ib[i] = ci; } } }
		};
		R.hl = function (x0, x1, y, ci, z) { R.rect(Math.min(x0, x1), y, Math.abs(Math.round(x1) - Math.round(x0)) + 1, 1, ci, z); };
		R.line = function (x0, y0, x1, y1, ci, z) {
			var far = clipSeg(x0, y0, x1, y1, -1, top - 1, AW, top + rows);
			if (!far) { return; }
			x0 = far[0]; y0 = far[1]; x1 = far[2]; y1 = far[3];
			x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
			var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy, e2, guard = 0;
			while (guard++ < 2000) {
				R.px(x0, y0, ci, z);
				if (x0 === x1 && y0 === y1) { break; }
				e2 = 2 * e;
				if (e2 >= dy) { e += dy; x0 += sx; }
				if (e2 <= dx) { e += dx; y0 += sy; }
			}
		};
		// a sprite with its top left at x, y. o: { flip: true, z: depth, table: look-up table }
		R.spr = function (s, x, y, o2) {
			if (!s || !s.q) { return; }
			x = Math.round(x); y = Math.round(y) - top;
			var q = s.q, w = s.w, h = s.h, flip = o2 && o2.flip, z = o2 && o2.z != null ? o2.z : -1, tb = o2 && o2.table, sx, sy, by, dx, i, v, row;
			for (sy = 0; sy < h; sy++) {
				by = y + sy; if (by < 0 || by >= rows) { continue; }
				row = by * AW;
				for (sx = 0; sx < w; sx++) {
					v = q[sy * w + (flip ? w - 1 - sx : sx)]; if (!v) { continue; }
					dx = x + sx; if (dx < 0 || dx >= AW) { continue; }
					i = row + dx; if (z >= 0 && zb[i] > z) { continue; }
					ib[i] = tb ? tb[v] : v;
				}
			}
		};
		// pass every pixel of a rectangle through a table (a shadow, a tint, a brighter patch)
		R.map = function (x, y, w, h, table, z, only) {
			x = Math.round(x); y = Math.round(y) - top; w = Math.round(w); h = Math.round(h);
			var x0 = Math.max(0, x), x1 = Math.min(AW - 1, x + w - 1), y0 = Math.max(0, y), y1 = Math.min(rows - 1, y + h - 1), bx, by, i;
			for (by = y0; by <= y1; by++) {
				for (bx = x0, i = by * AW + x0; bx <= x1; bx++, i++) { if (z == null || (only ? zb[i] === z : zb[i] <= z)) { ib[i] = table[ib[i]]; } }
			}
		};
		// a filled ellipse through a table or as one colour; level 0..1 thins it out in an ordered pattern (smoke, mist, dust)
		R.disc = function (cx, cy, rx, ry, ci, level, z) {
			var tb = typeof ci === "number" ? null : ci, lv = level == null ? 16 : level * 16, y, dy, hw, xa, xb, x, i, by;
			for (y = Math.ceil(cy - ry - 0.5); y <= Math.ceil(cy + ry - 0.5) - 1; y++) {
				by = y - top; if (by < 0 || by >= rows) { continue; }
				dy = (y + 0.5 - cy) / ry; if (dy <= -1 || dy >= 1) { continue; }
				hw = rx * Math.sqrt(1 - dy * dy); xa = Math.max(0, Math.ceil(cx - hw - 0.5)); xb = Math.min(AW - 1, Math.ceil(cx + hw - 0.5) - 1);
				for (x = xa, i = by * AW + xa; x <= xb; x++, i++) {
					if (lv < 16 && BAYER[(x & 3) | (y & 3) << 2] >= lv) { continue; }
					if (z != null && zb[i] > z) { continue; }
					ib[i] = tb ? tb[ib[i]] : ci;
				}
			}
		};
		// the outline of an ellipse (a ripple ring); level thins it as in R.disc
		R.ring = function (cx, cy, rx, ry, ci, level, z, only) {
			var n = Math.max(8, Math.ceil((rx + ry) * 3.2)), k, x, y, i, j, lv = level == null ? 16 : level * 16, tb = typeof ci === "number" ? null : ci, seen = 0;
			if (n > 2000) { n = 2000; }
			for (k = 0; k < n; k++) {
				x = Math.round(cx + Math.cos(k / n * 6.2832) * rx); y = Math.round(cy + Math.sin(k / n * 6.2832) * ry);
				if (x < 0 || x >= AW || y - top < 0 || y - top >= rows) { continue; }
				if (lv < 16 && BAYER[(x & 3) | (y & 3) << 2] >= lv) { continue; }
				i = (y - top) * AW + x;
				if (z != null && (only ? zb[i] !== z : zb[i] > z)) { continue; }
				if (tb) {
					// a table must touch each pixel of the outline once, however many samples land on it
					for (j = seen > 256 ? seen - 256 : 0; j < seen; j++) { if (RING[j] === i) { break; } }
					if (j < seen) { continue; }
					if (seen < RING.length) { RING[seen++] = i; }
				}
				ib[i] = tb ? tb[ib[i]] : ci;
			}
		};
		// cross-fade toward a variant of the picture: level 0 (none of it) .. 1 (all of it), in an ordered pattern
		R.fade = function (V, level) {
			if (!V || !V.w || level <= 0) { return; }
			var lv = level * 16, x, y, by, v, q = V.q;
			for (y = 0; y < V.h; y++) {
				by = V.y + y;
				for (x = 0; x < V.w; x++) {
					v = q[y * V.w + x];
					if (v && (lv >= 16 || BAYER[((x + V.x) & 3) | ((by + top) & 3) << 2] < lv)) { ib[by * AW + V.x + x] = v; }
				}
			}
		};
		// turn a painted light up: k 0 (off) .. 1 (full). Everything already in the frame under it is lit, sprites too.
		R.lit = function (Lt, k) {
			if (!Lt || !Lt.w || k <= 0) { return; }
			var x, y, i, l, m = Lt.mask, tb = Lt.tables, n = Lt.levels, kk = Math.min(1, k);
			for (y = 0; y < Lt.h; y++) {
				i = (Lt.y + y) * AW + Lt.x;
				for (x = 0; x < Lt.w; x++, i++) {
					l = m[y * Lt.w + x]; if (!l) { continue; }
					l = (l * kk + 0.5) | 0; if (l > n) { l = n; }
					if (l) { ib[i] = tb[l][ib[i]]; }
				}
			}
		};
		// Water that mirrors what is above it. o: { y: first water row, h: rows, x0, x1, z: the water's depth (only pixels
		// painted at exactly that depth are changed), table: what a mirrored colour becomes (R.tint(waterColour, 0.5)),
		// squash: picture rows per water row (default 1), amp: sideways wobble in pixels (default 1.2), freq, speed,
		// gap: leave every gap-th row as painted (default 0 = none), level: 0..1 how much of the water takes the mirror,
		// solid: true = mirror only things standing in the water (sprites, and painted pixels that are not water and not
		// nearer than zmax), so open water keeps its own colours }
		R.reflect = function (o2) {
			var y = Math.round(o2.y) - top, h = o2.h, x0 = Math.max(0, Math.round(o2.x0 == null ? 0 : o2.x0)), x1 = Math.min(AW - 1, Math.round(o2.x1 == null ? AW - 1 : o2.x1)), z = o2.z, tb = o2.table;
			var sq = o2.squash || 1, amp = o2.amp == null ? 1.2 : o2.amp, fr = o2.freq || 0.55, spd = o2.speed || 1.6, gap = o2.gap || 0, lv = o2.level == null ? 16 : o2.level * 16, solid = !!o2.solid, zmax = o2.zmax == null ? 255 : o2.zmax, k, by, sy, off, x, i, sx, v, si, sz;
			for (k = 0; k < h; k++) {
				by = y + k; if (by < 0 || by >= rows) { continue; }
				if (gap && k % gap === gap - 1) { continue; }
				sy = y - 1 - Math.floor(k * sq); if (sy < 0 || sy >= rows) { break; }
				off = Math.round(Math.sin(k * fr + R.t * spd) * amp * (0.35 + 0.65 * k / h));
				for (x = x0, i = by * AW + x0; x <= x1; x++, i++) {
					if (zb[i] !== z) { continue; }
					if (lv < 16 && BAYER[(x & 3) | (by & 3) << 2] >= lv) { continue; }
					sx = x + off; if (sx < 0) { sx = 0; } else if (sx >= AW) { sx = AW - 1; }
					si = sy * AW + sx; v = ib[si];
					if (solid && v === base[si]) { sz = zb[si]; if (sz === z || sz > zmax) { continue; } }
					ib[i] = tb ? tb[v] : v;
				}
			}
		};
		// frames of a sprite leaning over: its bottom row stays, the top row moves by each amount in px ([-2, -1, 0, 1, 2])
		R.lean = function (s, amounts, power) {
			var out = [], n, a, f, x, y, sh, pad = 0, q;
			for (n = 0; n < amounts.length; n++) { pad = Math.max(pad, Math.ceil(Math.abs(amounts[n]))); }
			for (n = 0; n < amounts.length; n++) {
				a = amounts[n]; q = new Uint8Array((s.w + pad * 2) * s.h);
				for (y = 0; y < s.h; y++) {
					f = 1 - y / Math.max(1, s.h - 1); sh = Math.round(a * Math.pow(f, power || 1.6)) + pad;
					for (x = 0; x < s.w; x++) { if (s.q[y * s.w + x]) { q[y * (s.w + pad * 2) + x + sh] = s.q[y * s.w + x]; } }
				}
				out.push({ w: s.w + pad * 2, h: s.h, x: s.x - pad, y: s.y, q: q });
			}
			return out;
		};
		// a timer for things that happen now and then: var due = R.every(4, 9); ... if (due(dt)) {...}
		R.every = function (a, b) {
			var left = a + (b - a) * R.rnd();
			return function (dt) { left -= dt; if (left > 0) { return false; } left += a + (b - a) * R.rnd(); if (left < 0) { left = 0; } return true; };
		};
	}

	// ---------------------------------------------------------------- putting it on screen
	// Whether OBS is showing this source. Kept for the whole page, so a scene that starts late knows it is hidden.
	var SEEN = { visible: true, subs: [] };
	if (SSO.obs && SSO.obs.on) {
		SSO.obs.on("obsSourceVisibleChanged", function (e) {
			if (!e || typeof e.visible !== "boolean" || e.visible === SEEN.visible) { return; }
			SEEN.visible = e.visible;
			SEEN.subs.slice().forEach(function (fn) { fn(); });
		});
	}
	// PX.start(def, host, o) -> { stop }. o: { speed, life, seed }
	PX.start = function (def, host, o) {
		o = o || {};
		var wrap = document.createElement("div"), cv = document.createElement("canvas"), g = cv.getContext("2d", { alpha: false }), big = null, bg = null;
		var alive = true, broken = false, frameId = null, last = null, bake = null, B = null, R = null, tick = null, img = null, u32 = null, reveal = 0, need = true;
		// view: the layout the canvas has now; want: the one the host asks for (they differ while a new picture is baked)
		var view = null, want = null, period = 1000 / 30, nextPaint = null, speed = o.speed == null ? 1 : +o.speed;
		var bgc = def.bg || 0, api = { stop: stop, def: def };
		if (!(speed >= 0)) { speed = 1; }
		wrap.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;background:#" + ("000000" + bgc.toString(16)).slice(-6) + ";";
		cv.style.cssText = "position:absolute;display:block;image-rendering:pixelated;image-rendering:crisp-edges;image-rendering:pixelated;";
		wrap.appendChild(cv); host.appendChild(wrap);
		// false while the host has no size (a hidden source): there is nothing to bake or draw for yet
		function layout() {
			var hw = host.clientWidth, hh = host.clientHeight, a, s, w, h, extra, tp, fx = def.focus ? def.focus[0] : 0.5, fy = def.focus ? def.focus[1] : 0.5, v;
			if (!hw || !hh) { return false; }
			if (want && hw === want.hw && hh === want.hh) { return true; }
			a = hw / hh;
			if (a >= 16 / 9) { s = hw / AW; w = AW; h = clamp(Math.ceil(hh / s - 0.001), 1, AH); extra = 0; }
			else if (a >= 1) { s = hh / AH; h = AH; w = clamp(Math.ceil(hw / s - 0.001), 1, AW); extra = 0; }
			else {
				s = hw / AH; w = AH; h = Math.ceil(hh / s - 0.001);
				if (h > AH * 2) { h = AH * 2; s = hh / h; w = Math.max(16, Math.min(AH, Math.ceil(hw / s - 0.001))); }
				extra = h - AH;
			}
			tp = extra ? -Math.round(extra * (def.tall == null ? 0.5 : def.tall)) : 0;
			v = { hw: hw, hh: hh, w: w, h: h, s: s, top: tp, rows: AH + extra, vx: clamp(Math.round(fx * AW - w / 2), 0, AW - w), vy: extra ? 0 : clamp(Math.round(fy * AH - h / 2), 0, AH - h) };
			want = v;
			if (B && B.top === v.top && B.rows === v.rows) { bake = B; }
			else if (!bake || bake.top !== v.top || bake.rows !== v.rows) { bake = new Bake(def, v.top, v.rows); }
			// the picture on show keeps its own layout until its replacement is ready
			if (!B || bake === B) { apply(v); }
			return true;
		}
		function apply(v) {
			var w = v.w, h = v.h, s = v.s, sd = s * (window.devicePixelRatio || 1), n = Math.round(sd), direct = Math.abs(sd - n) < 0.01 || sd < 1;
			view = v;
			if (R) { R.x0 = v.vx; R.x1 = v.vx + v.w; }
			if (!direct) {
				// not a whole number of screen pixels per art pixel: enlarge by the next whole number here and let the browser
				// shrink that smoothly, so every art pixel keeps the same width (uneven pixels make dither patterns crawl)
				n = Math.ceil(sd);
				while (n > 1 && w * n * h * n > 2600000) { n--; }
				if (n < sd) { direct = true; }
			}
			cv.width = w; cv.height = h;
			if (direct) {
				if (big) { wrap.removeChild(big); big = null; bg = null; }
				cv.style.display = "block";
				cv.style.imageRendering = sd < 1 ? "auto" : "pixelated";
				place(cv, w * s, h * s, v.hw, v.hh);
			} else {
				if (!big) { big = document.createElement("canvas"); big.style.cssText = "position:absolute;display:block;"; wrap.appendChild(big); bg = big.getContext("2d", { alpha: false }); }
				cv.style.display = "none";
				big.width = w * n; big.height = h * n; bg.imageSmoothingEnabled = false;
				place(big, w * s, h * s, v.hw, v.hh);
			}
			need = true;
		}
		function place(el, w, h, hw, hh) { el.style.width = w + "px"; el.style.height = h + "px"; el.style.left = Math.round((hw - w) / 2) + "px"; el.style.top = Math.round((hh - h) / 2) + "px"; }
		function adopt() {
			// a scene always starts at time 0, also when a change of shape bakes it again: its start() sets every timer and
			// position for a fresh scene, and a clock that had already run for hours would leave those timers long overdue
			B = bake; R = new Runtime(B, o); tick = null;
			R.x0 = want.vx; R.x1 = want.vx + want.w;
			img = g.createImageData(AW, B.rows); u32 = new Uint32Array(img.data.buffer);
			try { tick = def.start ? def.start(R, B.S) : null; } catch (err) { fail(err); }
			B.release();
			if (want !== view) { apply(want); }
			need = true;
			api.R = R; api.B = B;
		}
		function fail(err) { tick = null; if (window.console && console.error) { console.error("pixel scene stopped after an error", err); } }
		function step(dt) {
			R.dt = dt; R.t += dt;
			R.ib.set(R.base);
			if (tick) { try { tick(dt, R.t); } catch (err) { fail(err); } }
		}
		function present() {
			var x0 = view.vx, x1 = view.vx + view.w, y0 = view.vy, y1 = view.vy + view.h, x, y, i, ib = R.ib, p = B.pal.u32, lv = reveal * 16, dark = p[0];
			if (y1 > B.rows) { y1 = B.rows; }
			for (y = y0; y < y1; y++) {
				i = y * AW + x0;
				if (lv >= 16) { for (x = x0; x < x1; x++, i++) { u32[i] = p[ib[i]]; } }
				else { for (x = x0; x < x1; x++, i++) { u32[i] = BAYER[(x & 3) | (y & 3) << 2] < lv ? p[ib[i]] : dark; } }
			}
			g.putImageData(img, -x0, -y0, x0, y0, view.w, y1 - y0);
			if (bg) { bg.drawImage(cv, 0, 0, big.width, big.height); }
		}
		function frame(now) {
			if (!alive || broken) { return; }
			frameId = requestAnimationFrame(frame);
			if (nextPaint !== null && now < nextPaint - 1) { return; }
			nextPaint = nextPaint === null || now - nextPaint >= period ? now + period : nextPaint + period;
			var gap = last === null ? 33 : now - last, dt, fresh = false;
			last = now;
			if (!layout()) { return; }
			if (bake && !bake.done) {
				try { bake.work(B ? 6 : 14); }
				catch (err) { fail(err); if (!B) { broken = true; cancelAnimationFrame(frameId); frameId = null; return; } bake = B; want = view; }
			}
			if (bake && bake.done && bake !== B) { adopt(); reveal = Math.min(reveal, 0.0001); }
			if (!B || !R) { return; }
			dt = Math.min(0.1, Math.max(0, gap / 1000)) * speed;
			if (dt > 0 || need) { step(dt); fresh = true; }
			if (reveal < 1) { reveal = Math.min(1, reveal + gap / 700); fresh = true; }
			// a still picture is drawn once, not thirty times a second
			if (fresh) { present(); }
			need = false;
		}
		function sync() {
			if (frameId != null) { cancelAnimationFrame(frameId); frameId = null; }
			last = null; nextPaint = null;
			if (alive && !broken && SEEN.visible && !document.hidden) { frameId = requestAnimationFrame(frame); }
		}
		SEEN.subs.push(sync);
		document.addEventListener("visibilitychange", sync);
		function stop() {
			if (!alive) { return; }
			alive = false; cancelAnimationFrame(frameId); frameId = null;
			var at = SEEN.subs.indexOf(sync);
			if (at >= 0) { SEEN.subs.splice(at, 1); }
			document.removeEventListener("visibilitychange", sync);
			if (wrap.parentNode) { wrap.parentNode.removeChild(wrap); }
			B = R = bake = img = u32 = tick = big = bg = null;
			api.R = api.B = api.canvas = null;
			if (PX.last === api) { PX.last = null; }
		}
		if (SSO.onCleanup) { SSO.onCleanup(host, stop); }
		// for tests and screenshots: run the picture forward by so many seconds at once
		api.advance = function (sec) {
			if (!alive || (!layout() && !view)) { return; }
			while (bake && !bake.done) { bake.work(50); }
			if (bake && bake.done && bake !== B) { adopt(); }
			if (!R) { return; }
			var n = Math.round(sec * 30), i;
			for (i = 0; i < n; i++) { step(1 / 30); }
			if (!n) { step(0); }
			reveal = 1; present(); need = false;
		};
		api.canvas = cv;
		layout();
		sync();
		PX.last = api;
		return api;
	};

	SSO.px = PX;
})();
