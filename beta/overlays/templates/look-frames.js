/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Seven bold styles for the "Webcam frame" template, one for each Studio look (looks.js): a broadcast name bar,
   flowing glass, a two-ink print, a Swiss side bar, a puffy tube, angular esports slabs and bent neon tubes.
   Everything is drawn from the frame's own colour fields, so each one recolours. frames2.js calls SSO.addLookFrames
   with its style registrar. Chrome 80 friendly. */
(function () {
	"use strict";
	var TAU = Math.PI * 2, INK = "#12131a", PAPER = "#f6f5f0";
	function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

	// ---------------------------------------------------------------- colour
	var probe = document.createElement("canvas").getContext("2d"), rgbCache = {};
	function rgb(col) {
		var key = String(col);
		if (rgbCache[key]) { return rgbCache[key]; }
		probe.fillStyle = "#888888"; probe.fillStyle = key;
		var v = probe.fillStyle, out = [136, 136, 136], m = /^#([0-9a-f]{6})$/i.exec(v);
		if (m) { var n = parseInt(m[1], 16); out = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
		else if ((m = /rgba?\(([^)]+)\)/.exec(v))) { var p = m[1].split(","); out = [Math.round(+p[0]), Math.round(+p[1]), Math.round(+p[2])]; }
		return (rgbCache[key] = out);
	}
	function alpha(col, a) { return "rgba(" + rgb(col).join(",") + "," + a + ")"; }
	function mix(a, b, k) { var x = rgb(a), y = rgb(b); return "rgb(" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * k); }).join(",") + ")"; }
	// The same hue pushed further from grey, for a charm that should stand out from the frame it sits on.
	function vivid(col, k) { var c = rgb(col), m = (c[0] + c[1] + c[2]) / 3; return "rgb(" + c.map(function (v) { return Math.round(clamp(m + (v - m) * k, 0, 255)); }).join(",") + ")"; }
	function lum(col) { var c = rgb(col); return (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255; }

	// ---------------------------------------------------------------- geometry
	function rr(g, x, y, w, h, r) {
		r = Math.max(0, Math.min(r, w / 2, h / 2));
		g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
		g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
	}
	function loop(g, G, a) { g.beginPath(); rr(g, G.x + a, G.y + a, G.w - a * 2, G.h - a * 2, Math.max(0, G.r - a)); }
	function ring(g, G, a, b) { g.beginPath(); rr(g, G.x + a, G.y + a, G.w - a * 2, G.h - a * 2, Math.max(0, G.r - a)); rr(g, G.x + b, G.y + b, G.w - b * 2, G.h - b * 2, Math.max(0, G.r - b)); }
	// Points round the frame, clockwise from the top-left, for things that travel along it.
	function perimeter(G, a, step) {
		var x = G.x + a, y = G.y + a, w = G.w - a * 2, h = G.h - a * 2, r = Math.max(0, Math.min(G.r - a, w / 2, h / 2)), pts = [];
		function line(x0, y0, x1, y1) { var n = Math.max(1, Math.round((Math.abs(x1 - x0) + Math.abs(y1 - y0)) / step)); for (var i = 0; i < n; i++) { pts.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); } }
		function arc(cx, cy, a0) { if (r < 0.5) { return; } var n = Math.max(1, Math.round(r * Math.PI / 2 / step)); for (var i = 0; i < n; i++) { var q = a0 + Math.PI / 2 * i / n; pts.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); } }
		line(x + r, y, x + w - r, y); arc(x + w - r, y + r, -Math.PI / 2);
		line(x + w, y + r, x + w, y + h - r); arc(x + w - r, y + h - r, 0);
		line(x + w - r, y + h, x + r, y + h); arc(x + r, y + h - r, Math.PI / 2);
		line(x, y + h - r, x, y + r); arc(x + r, y + r, Math.PI);
		return pts;
	}
	function at(P, k) { k = ((k % 1) + 1) % 1; return P[Math.floor(k * P.length) % P.length]; }
	// A soft dot of light, painted once per colour and stamped.
	var glowCache = {};
	function glow(col) {
		if (glowCache[col]) { return glowCache[col]; }
		var c = document.createElement("canvas"); c.width = c.height = 64;
		var g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32), k = rgb(col).join(",");
		gr.addColorStop(0, "rgba(" + k + ",1)"); gr.addColorStop(0.25, "rgba(" + k + ",.55)"); gr.addColorStop(0.6, "rgba(" + k + ",.14)"); gr.addColorStop(1, "rgba(" + k + ",0)");
		g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
		return (glowCache[col] = c);
	}
	function light(g, x, y, r, col, a) { if (a <= 0.01) { return; } g.globalAlpha = Math.min(1, a); g.drawImage(glow(col), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
	function sheet(G) {
		var c = document.createElement("canvas"); c.width = Math.max(2, Math.round(G.W * G.d)); c.height = Math.max(2, Math.round(G.H * G.d));
		var b = c.getContext("2d"); b.scale(G.d, G.d);
		return { cv: c, b: b };
	}
	// Keeps a name tag placed by its style when the source is resized.
	function keepPlaced(tag, place) {
		var root = tag.parentNode;
		place(root);
		function again() { if (tag.parentNode) { place(tag.parentNode); } }
		window.addEventListener("resize", again);
		if (SSO.fontsReady) { SSO.fontsReady(again); }
		if (SSO.onCleanup && root) { SSO.onCleanup(root, function () { window.removeEventListener("resize", again); }); }
	}
	function sourceSize(root) { return [root.clientWidth || window.innerWidth, root.clientHeight || window.innerHeight]; }
	function insetOf(c, W, H) { return Math.min(c.inset, Math.min(W, H) * 0.25); }
	function tagSide(c) { return String(c.tagpos || "").split("-"); }

	// ---------------------------------------------------------------- Signal: the name bar is part of the frame
	function signalDims(c, W, H) {
		var inset = insetOf(c, W, H), w = Math.max(8, W - inset * 2), h = Math.max(8, H - inset * 2), wd = Math.max(1, Math.min(c.width, Math.min(w, h) * 0.2));
		var bar = Math.round(Math.min(h * 0.24, Math.max(wd * 4.4, c.tag ? c.fontsize * 1.95 : wd * 2.8)));
		return { inset: inset, w: w, h: h, bar: bar, block: Math.round(bar * 1.08), top: tagSide(c)[0] === "top" };
	}

	// ---------------------------------------------------------------- Swiss: one loud side bar with the name running up it
	function swissDims(c, W, H) {
		var inset = insetOf(c, W, H), w = Math.max(8, W - inset * 2), h = Math.max(8, H - inset * 2), wd = Math.max(1, Math.min(c.width, Math.min(w, h) * 0.2));
		var bar = Math.round(Math.min(w * 0.2, Math.max(wd * 4, c.tag ? c.fontsize * 2 : wd * 2.6)));
		return { inset: inset, w: w, h: h, bar: bar, right: tagSide(c)[1] === "right" };
	}

	// ---------------------------------------------------------------- Marshmallow: inflated charms
	function starPath(g, s) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? s * 0.52 : s; if (i) { g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } else { g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } } g.closePath(); }
	function heartPath(g, s) { g.beginPath(); g.moveTo(0, s * 0.82); g.bezierCurveTo(-s * 1.3, -s * 0.02, -s * 0.66, -s * 1.02, 0, -s * 0.36); g.bezierCurveTo(s * 0.66, -s * 1.02, s * 1.3, -s * 0.02, 0, s * 0.82); g.closePath(); }
	function puff(size, d, col, shape) {
		var half = size * 1.6, cv = document.createElement("canvas");
		cv.width = cv.height = Math.max(2, Math.ceil(half * 2 * d));
		var g = cv.getContext("2d");
		g.scale(d, d); g.translate(half, half); g.lineJoin = "round";
		function body() { shape(g, size * 0.74); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = size * 0.4; g.stroke(); g.fill(); }
		body();
		// light from the upper left, laid only over the shape itself
		g.globalCompositeOperation = "source-atop";
		var gr = g.createRadialGradient(-size * 0.4, -size * 0.45, size * 0.05, 0, 0, size * 1.35);
		gr.addColorStop(0, "rgba(255,255,255,.62)"); gr.addColorStop(0.42, "rgba(255,255,255,0)"); gr.addColorStop(1, alpha(mix(col, "#3a1040", 0.75), 0.42));
		g.fillStyle = gr; g.fillRect(-half, -half, half * 2, half * 2);
		g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.ellipse(-size * 0.36, -size * 0.44, size * 0.2, size * 0.1, -0.62, 0, TAU); g.fill();
		// shadow goes underneath afterwards, so the shading never lands on it
		g.globalCompositeOperation = "destination-over";
		g.shadowColor = "rgba(48,18,58,.4)"; g.shadowBlur = size * 0.2; g.shadowOffsetY = size * 0.1 * d;
		body();
		return cv;
	}
	function stamp(g, cv, x, y, size, rot, k) { var h = size * 1.6 * k; g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(cv, -h, -h, h * 2, h * 2); g.restore(); }
	function twinkle(g, x, y, s, a) {
		if (a <= 0.02) { return; }
		g.globalAlpha = Math.min(1, a); g.fillStyle = "#ffffff";
		g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill();
		g.globalAlpha = 1;
	}

	// ---------------------------------------------------------------- Apex: two cut corners
	function apexPath(g, G, a, ch) {
		var x = G.x + a, y = G.y + a, w = G.w - a * 2, h = G.h - a * 2, c = Math.max(0, ch - a * 0.59);
		g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x, y + h); g.lineTo(x, y + c); g.closePath();
	}

	// ---------------------------------------------------------------- Neon: one tube, lit, with its own halo
	function tube(G, wd, col, build) {
		var s = sheet(G), b = s.b;
		b.lineCap = "round"; b.lineJoin = "round";
		b.save(); b.shadowColor = col; b.shadowBlur = wd * 3.2 + 8; b.strokeStyle = alpha(col, 0.55); b.lineWidth = wd * 1.5; build(b); b.stroke(); b.restore();
		b.save(); b.shadowColor = col; b.shadowBlur = wd * 1.1 + 3; b.strokeStyle = col; b.lineWidth = wd; build(b); b.stroke(); b.restore();
		b.strokeStyle = alpha(mix(col, "#ffffff", 0.82), 0.95); b.lineWidth = Math.max(1, wd * 0.36); build(b); b.stroke();
		return s.cv;
	}

	SSO.addLookFrames = function (style) {
		style("lk-signal", "Signal name bar (animated)", {
			fps: 15,
			build: function (G, c) { return { D: signalDims(c, G.W, G.H) }; },
			still: function (b, G, st) {
				var D = st.D, lw = Math.max(2, G.wd * 0.5), y0 = D.top ? G.y : G.y + G.h - D.bar;
				var flag = clamp(Math.min(G.w, G.h) * 0.15, 16, 110), thick = Math.max(4, G.wd * 1.5);
				b.save(); b.shadowColor = "rgba(0,0,0,.5)"; b.shadowBlur = 12; b.shadowOffsetY = 3; b.lineWidth = lw; b.strokeStyle = PAPER; loop(b, G, lw / 2); b.stroke(); b.restore();
				b.save(); loop(b, G, 0); b.clip();
				b.fillStyle = alpha(G.col2, 0.96); b.fillRect(G.x, y0, G.w, D.bar);
				b.fillStyle = G.col;
				b.beginPath(); b.moveTo(G.x, y0); b.lineTo(G.x + D.block + D.bar * 0.36, y0); b.lineTo(G.x + D.block, y0 + D.bar); b.lineTo(G.x, y0 + D.bar); b.closePath(); b.fill();
				b.restore();
				b.lineWidth = lw; b.strokeStyle = PAPER; loop(b, G, lw / 2); b.stroke();
				// a short corner flag opposite the name block balances the bar
				var fy = D.top ? G.y + G.h - thick : G.y, fy2 = D.top ? G.y + G.h - flag : G.y;
				b.save(); loop(b, G, 0); b.clip(); b.fillStyle = G.col;
				b.fillRect(G.x + G.w - flag, fy, flag, thick); b.fillRect(G.x + G.w - thick, fy2, thick, flag);
				b.restore();
			},
			frame: function (g, G, st, t) {
				var D = st.D, y0 = D.top ? G.y : G.y + G.h - D.bar, cx = G.x + D.block * 0.5, cy = y0 + D.bar / 2, r = D.bar * 0.15, k = (t % 2) / 2;
				var ink = lum(G.col) > 0.62 ? INK : "#ffffff";
				g.strokeStyle = alpha(ink, (0.75 * (1 - k)).toFixed(3)); g.lineWidth = Math.max(1.5, r * 0.34);
				g.beginPath(); g.arc(cx, cy, r * (1 + k * 1.45), 0, TAU); g.stroke();
				g.globalAlpha = 0.74 + 0.26 * Math.cos(t * Math.PI); g.fillStyle = ink; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.globalAlpha = 1;
				// a sheen crosses the bar every few seconds
				var s = (t % 7) / 1.2;
				if (s < 1) {
					var x0 = G.x + D.block + D.bar * 0.36, span = G.w - D.block, x = x0 + span * s, gr = g.createLinearGradient(x - D.bar, 0, x + D.bar, 0);
					gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,.16)"); gr.addColorStop(1, "rgba(255,255,255,0)");
					g.save(); loop(g, G, 0); g.clip(); g.fillStyle = gr; g.fillRect(x0, y0, span, D.bar); g.restore();
				}
			},
			tag: function (tag, c) {
				keepPlaced(tag, function (root) {
					var size = sourceSize(root), D = signalDims(c, size[0], size[1]), s = tag.style, center = tagSide(c)[1] === "center", pad = D.block + D.bar * 0.55;
					s.background = "transparent"; s.boxShadow = "none"; s.borderRadius = "0"; s.padding = "0"; s.transform = "none";
					s.textTransform = "uppercase"; s.letterSpacing = ".05em"; s.fontWeight = "800"; s.overflow = "hidden"; s.textOverflow = "ellipsis";
					s.fontSize = Math.min(c.fontsize, D.bar * 0.6) + "px"; s.height = s.lineHeight = D.bar + "px";
					s.top = D.top ? D.inset + "px" : "auto"; s.bottom = D.top ? "auto" : D.inset + "px"; s.right = "auto";
					s.left = D.inset + pad + "px"; s.width = Math.max(0, D.w - pad * (center ? 2 : 1) - D.bar * 0.4) + "px"; s.textAlign = center ? "center" : tagSide(c)[1] === "right" ? "right" : "left";
				});
			}
		});

		style("lk-aurora", "Aurora glass (animated)", {
			fps: 24,
			build: function (G) { return { P: perimeter(G, G.wd / 2, 4), mid: mix(G.col, G.col2, 0.5) }; },
			still: function (b, G, st) {
				b.save(); b.shadowColor = alpha(st.mid, 0.95); b.shadowBlur = G.wd * 2 + 8; b.lineWidth = G.wd; b.strokeStyle = alpha(st.mid, 0.9); loop(b, G, G.wd / 2); b.stroke(); b.restore();
			},
			frame: function (g, G, st, t) {
				var cx = G.x + G.w / 2, cy = G.y + G.h / 2, half = Math.sqrt(G.w * G.w + G.h * G.h) / 2, a = t * 0.42, dx = Math.cos(a) * half, dy = Math.sin(a) * half;
				var gr = g.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
				gr.addColorStop(0, G.col); gr.addColorStop(0.3, G.col2); gr.addColorStop(0.52, mix(G.col2, "#ffffff", 0.5)); gr.addColorStop(0.78, mix(G.col, "#ff5fa8", 0.5)); gr.addColorStop(1, G.col);
				ring(g, G, 0, G.wd); g.fillStyle = gr; g.fill("evenodd");
				g.lineWidth = Math.max(1, G.wd * 0.14); g.strokeStyle = "rgba(255,255,255,.6)"; loop(g, G, G.wd * 0.24); g.stroke();
				g.lineWidth = 1.5; g.strokeStyle = "rgba(6,8,20,.5)"; loop(g, G, G.wd + 0.75); g.stroke();
				g.save(); g.globalCompositeOperation = "lighter";
				for (var k = 0; k < 2; k++) { var p = at(st.P, t * 0.045 + k * 0.5); light(g, p[0], p[1], G.wd * 1.7 + 4, "#ffffff", 0.6); }
				g.restore();
			},
			tag: function (tag, c) {
				var s = tag.style, dot = document.createElement("i");
				s.background = alpha(SSO.color(c.tagbg, "#0c0e1e"), 0.74); s.webkitBackdropFilter = s.backdropFilter = "blur(10px)"; s.border = "1px solid rgba(255,255,255,.3)";
				s.borderRadius = "999px"; s.padding = ".34em 1em .34em .8em"; s.fontWeight = "600"; s.boxShadow = "0 .3em 1em rgba(0,0,0,.35)";
				dot.style.cssText = "display:inline-block;width:.62em;height:.62em;margin-right:.5em;border-radius:50%;vertical-align:.02em;background:linear-gradient(135deg," + SSO.color(c.color, "#7c5cff") + "," + SSO.color(c.color2, "#22e3c4") + ");";
				tag.insertBefore(dot, tag.firstChild);
			}
		});

		style("lk-riso", "Two-ink print (animated)", {
			fps: 10,
			build: function (G) {
				var bw = Math.max(8, G.wd), s = clamp(bw * 0.62, 6, 18), reach = Math.min(G.w, G.h) * 0.66, band = [], pic = [], x, y, j = 0;
				// A 45 degree lattice. Tone falls away from the lower-left and upper-right corners.
				for (y = G.y - s; y < G.y + G.h + s; y += s / 2, j++) {
					for (x = G.x - s + (j % 2 ? s / 2 : 0); x < G.x + G.w + s; x += s) {
						var d = Math.min(Math.abs(x - G.x) + Math.abs(y - G.y - G.h), Math.abs(x - G.x - G.w) + Math.abs(y - G.y)), f = 1 - d / reach;
						if (f <= 0.1) { continue; }
						var inside = x > G.x + bw && x < G.x + G.w - bw && y > G.y + bw && y < G.y + G.h - bw;
						if (inside && f < 0.6) { continue; }
						(inside ? pic : band).push(x, y, f, d);
					}
				}
				return { bw: bw, s: s, band: new Float32Array(band), pic: new Float32Array(pic) };
			},
			still: function (b, G, st) {
				var bw = st.bw, off = Math.round(bw * 0.4), line = Math.max(1.5, bw * 0.13);
				b.save(); b.translate(off, off); ring(b, G, 0, bw); b.fillStyle = G.col2; b.fill("evenodd"); b.restore();
				ring(b, G, 0, bw); b.fillStyle = PAPER; b.fill("evenodd");
				b.lineWidth = line; b.strokeStyle = INK; loop(b, G, line / 2); b.stroke(); loop(b, G, bw - line / 2); b.stroke();
			},
			frame: function (g, G, st, t) {
				function dots(list, floor) {
					g.beginPath();
					for (var i = 0; i < list.length; i += 4) {
						var f = list[i + 2], r = st.s * 0.57 * Math.sqrt(Math.max(0, f - floor)) * (0.88 + 0.12 * Math.sin(t * 1.3 - list[i + 3] * 0.03));
						if (r > 0.4) { g.moveTo(list[i] + r, list[i + 1]); g.arc(list[i], list[i + 1], r, 0, TAU); }
					}
					g.fill();
				}
				g.fillStyle = G.col;
				g.save(); ring(g, G, 0, st.bw); g.clip("evenodd"); dots(st.band, 0); g.restore();
				g.save(); g.beginPath(); rr(g, G.x + st.bw, G.y + st.bw, G.w - st.bw * 2, G.h - st.bw * 2, Math.max(0, G.r - st.bw)); g.clip(); dots(st.pic, 0.5); g.restore();
			},
			tag: function (tag, c) {
				var s = tag.style, center = tagSide(c)[1] === "center";
				s.borderRadius = "2px"; s.padding = ".2em .75em"; s.textTransform = "uppercase"; s.letterSpacing = ".04em"; s.fontWeight = "800";
				s.border = ".1em solid " + INK; s.boxShadow = ".22em .22em 0 " + SSO.color(c.color, "#ff4f8b");
				s.transform = (center ? "translateX(-50%) " : "") + "rotate(-2.5deg)";
			}
		});

		style("lk-swiss", "Swiss side bar (animated)", {
			fps: 4,
			build: function (G, c) { return { D: swissDims(c, G.W, G.H) }; },
			still: function (b, G, st) {
				var D = st.D, lw = Math.max(2, G.wd * 0.45), x0 = D.right ? G.x + G.w - D.bar : G.x;
				b.save(); b.shadowColor = "rgba(0,0,0,.45)"; b.shadowBlur = 10; b.shadowOffsetY = 3; b.lineWidth = lw; b.strokeStyle = G.col2; loop(b, G, lw / 2); b.stroke(); b.restore();
				b.save(); loop(b, G, 0); b.clip(); b.fillStyle = G.col; b.fillRect(x0, G.y, D.bar, G.h); b.restore();
				// one thin rule under the dot keeps the bar from reading as a plain block
				var ink = lum(G.col) > 0.62 ? INK : "#ffffff";
				b.fillStyle = ink; b.fillRect(x0 + D.bar * 0.26, G.y + D.bar * 1.08, D.bar * 0.48, Math.max(2, D.bar * 0.045));
			},
			frame: function (g, G, st, t) {
				var D = st.D, x0 = D.right ? G.x + G.w - D.bar : G.x;
				g.globalAlpha = t % 2 < 1 ? 1 : 0.35; g.fillStyle = lum(G.col) > 0.62 ? INK : "#ffffff";
				g.beginPath(); g.arc(x0 + D.bar / 2, G.y + D.bar * 0.62, D.bar * 0.2, 0, TAU); g.fill(); g.globalAlpha = 1;
			},
			tag: function (tag, c) {
				keepPlaced(tag, function (root) {
					var size = sourceSize(root), D = swissDims(c, size[0], size[1]), s = tag.style, fs = Math.min(c.fontsize, D.bar * 0.5);
					s.background = "transparent"; s.boxShadow = "none"; s.borderRadius = "0"; s.padding = "0"; s.fontSize = fs + "px";
					s.webkitWritingMode = s.writingMode = "vertical-rl"; s.transform = "rotate(180deg)"; s.lineHeight = D.bar + "px"; s.width = D.bar + "px";
					s.textTransform = "uppercase"; s.letterSpacing = ".08em"; s.fontWeight = "800"; s.overflow = "hidden"; s.textAlign = "left";
					var room = Math.max(0, D.h - D.bar * 1.9); s.maxHeight = "none";
					if (tag.offsetHeight > room && room > 0) { s.fontSize = Math.max(fs * 0.5, fs * room / tag.offsetHeight) + "px"; }
					s.maxHeight = room + "px"; s.top = "auto"; s.bottom = D.inset + D.bar * 0.42 + "px";
					s.left = D.right ? "auto" : D.inset + "px"; s.right = D.right ? D.inset + "px" : "auto";
				});
			}
		});

		style("lk-puffy", "Marshmallow (animated)", {
			fps: 20,
			build: function (G) {
				var u = Math.max(8, G.wd), size = clamp(u * 1.5, 16, 64);
				return { u: u, size: size, star: puff(size, G.d, G.col2, starPath), heart: puff(size, G.d, vivid(G.col, 1.7), heartPath) };
			},
			still: function (b, G, st) {
				var u = st.u, m = u / 2, deep = mix(G.col, "#3a1040", 0.5);
				var lightGr = b.createLinearGradient(G.x, G.y, G.x + G.w * 0.75, G.y + G.h * 0.75), darkGr = b.createLinearGradient(G.x + G.w * 0.25, G.y + G.h * 0.25, G.x + G.w, G.y + G.h);
				lightGr.addColorStop(0, "rgba(255,255,255,.95)"); lightGr.addColorStop(0.55, "rgba(255,255,255,.3)"); lightGr.addColorStop(1, "rgba(255,255,255,0)");
				darkGr.addColorStop(0, alpha(deep, 0)); darkGr.addColorStop(1, alpha(deep, 0.5));
				b.lineJoin = "round";
				b.save(); b.shadowColor = "rgba(48,18,58,.4)"; b.shadowBlur = u * 0.6 + 4; b.shadowOffsetY = u * 0.22; b.lineWidth = u; b.strokeStyle = G.col; loop(b, G, m); b.stroke(); b.restore();
				b.lineWidth = u * 0.42; b.strokeStyle = darkGr; loop(b, G, u * 0.74); b.stroke();
				b.lineWidth = u * 0.2; b.lineCap = "round"; b.strokeStyle = lightGr; loop(b, G, u * 0.27); b.stroke();
			},
			frame: function (g, G, st, t) {
				var u = st.u, s = st.size, bob = Math.sin(t * 1.7), bob2 = Math.sin(t * 1.3 + 1.9), tw = Math.pow(Math.max(0, Math.sin(t * 2.1)), 4), tw2 = Math.pow(Math.max(0, Math.sin(t * 1.6 + 2.2)), 4);
				var sx = G.x + G.w - u * 0.7, sy = G.y + u * 0.7, hx = G.x + u * 0.7, hy = G.y + G.h - u * 0.7;
				stamp(g, st.star, sx, sy + bob * u * 0.13, s, 0.2 + bob * 0.07, 1);
				stamp(g, st.heart, hx, hy + bob2 * u * 0.13, s, -0.22 + bob2 * 0.06, 1);
				stamp(g, st.star, G.x + u * 0.5 + s * 1.9, G.y + u * 0.42 - bob2 * u * 0.1, s, -0.3 - bob2 * 0.08, 0.62);
				twinkle(g, sx - s * 1.25, sy + s * 0.55, s * (0.2 + tw * 0.22), 0.25 + tw * 0.75);
				twinkle(g, hx + s * 1.2, hy - s * 0.7, s * (0.17 + tw2 * 0.2), 0.25 + tw2 * 0.75);
			},
			tag: function (tag) {
				var s = tag.style;
				s.borderRadius = "999px"; s.padding = ".3em 1.15em .34em"; s.fontWeight = "700";
				s.boxShadow = "inset 0 -.2em 0 rgba(60,20,70,.14),inset 0 .14em 0 rgba(255,255,255,.75),0 .22em .5em rgba(48,18,58,.32)";
			}
		});

		style("lk-apex", "Apex cut corners (animated)", {
			fps: 20,
			build: function (G) {
				var ch = clamp(G.r, 0, Math.min(G.w, G.h) * 0.3), slab = Math.max(4, G.wd * 1.45), reach = clamp(Math.min(G.w, G.h) * 0.2, 20, 150);
				return { ch: ch, slab: slab, reach: reach, run: Math.min(G.w * 0.34, reach * 2.4) };
			},
			still: function (b, G, st) {
				var ch = st.ch, T = st.slab, lw = Math.max(2, G.wd * 0.36), x = G.x, y = G.y, w = G.w, h = G.h, diag = ch * Math.SQRT2;
				b.lineJoin = "miter";
				b.save(); b.shadowColor = "rgba(0,0,0,.5)"; b.shadowBlur = 10; b.shadowOffsetY = 3; b.lineWidth = lw; b.strokeStyle = G.col2; apexPath(b, G, lw / 2, ch); b.stroke(); b.restore();
				// Slabs are a fat stroke along the outline with its outer half clipped away, so they follow the cut corners.
				b.save(); apexPath(b, G, 0, ch); b.clip(); b.lineWidth = T * 2; b.strokeStyle = G.col; b.lineCap = "butt";
				b.setLineDash([st.reach + diag + st.reach * 1.5, T * 0.8, T * 1.3, 1e5]);
				b.beginPath(); b.moveTo(x, y + ch + st.reach); b.lineTo(x, y + ch); b.lineTo(x + ch, y); b.lineTo(x + ch + st.reach * 1.5 + T * 2.2, y); b.stroke();
				b.setLineDash([st.reach + diag + st.run, T * 0.8, T * 1.3, 1e5]);
				b.beginPath(); b.moveTo(x + w, y + h - ch - st.reach); b.lineTo(x + w, y + h - ch); b.lineTo(x + w - ch, y + h); b.lineTo(x + w - ch - st.run - T * 2.2, y + h); b.stroke();
				b.setLineDash([]); b.restore();
			},
			frame: function (g, G, st, t) {
				var T = st.slab, x1 = G.x + G.w - st.ch - T * 0.5, y = G.y + G.h - T / 2, step = T * 1.5, n = Math.max(3, Math.floor((st.run - T) / step)), head = (t * 4) % (n + 4);
				var ink = lum(G.col) > 0.62 ? INK : "#ffffff";
				g.lineWidth = Math.max(1.5, T * 0.26); g.lineCap = "butt"; g.lineJoin = "miter";
				for (var i = 0; i < n; i++) {
					var cx = x1 - (i + 0.8) * step, k = clamp(1 - Math.abs(head - i) / 2.2, 0, 1);
					g.strokeStyle = alpha(ink, (0.22 + 0.78 * k).toFixed(3));
					g.beginPath(); g.moveTo(cx + T * 0.26, y - T * 0.3); g.lineTo(cx - T * 0.16, y); g.lineTo(cx + T * 0.26, y + T * 0.3); g.stroke();
				}
				// a glint runs along the open top edge
				var s = (t % 5) / 1.4;
				if (s < 1) { var x0 = G.x + st.ch + st.reach * 1.5 + T * 3; g.save(); g.globalCompositeOperation = "lighter"; light(g, x0 + (G.x + G.w - x0) * s, G.y + 1, T * 2.4 + 6, "#ffffff", Math.sin(s * Math.PI) * 0.8); g.restore(); }
			},
			tag: function (tag, c) {
				var s = tag.style, center = tagSide(c)[1] === "center", cut = "polygon(.62em 0,100% 0,calc(100% - .62em) 100%,0 100%)";
				s.borderRadius = "0"; s.boxShadow = "none"; s.padding = ".2em 1.5em .22em"; s.textTransform = "uppercase"; s.fontStyle = "italic"; s.fontWeight = "800"; s.letterSpacing = ".05em";
				s.webkitClipPath = s.clipPath = cut;
				if (!center && tagSide(c)[0] === "bottom") { s.left = "calc(" + c.inset + "px + .6em)"; }
			}
		});

		style("lk-neon", "Neon tubes (animated)", {
			fps: 20,
			build: function (G) {
				var wd = Math.max(2, G.wd * 0.62), gap = wd * 2.6, arm = clamp(Math.min(G.w, G.h) * 0.32, 30, 260), r2 = Math.max(0, G.r - gap);
				var x = G.x + gap, y = G.y + gap, w = G.w - gap * 2, h = G.h - gap * 2;
				return {
					wd: wd, gap: gap,
					outer: tube(G, wd, G.col, function (b) { loop(b, G, wd); }),
					// the second colour is two short bends in opposite corners, like an accent tube
					inner: tube(G, wd * 0.82, G.col2, function (b) {
						b.beginPath();
						b.moveTo(x, y + arm); b.lineTo(x, y + r2); b.arcTo(x, y, x + r2, y, r2); b.lineTo(x + arm * 1.5, y);
						b.moveTo(x + w, y + h - arm); b.lineTo(x + w, y + h - r2); b.arcTo(x + w, y + h, x + w - r2, y + h, r2); b.lineTo(x + w - arm * 1.5, y + h);
					})
				};
			},
			still: function (b, G, st) {
				// small dark clips hold the tube to the wall
				var P = perimeter(G, st.wd, 6), n = Math.max(6, Math.round(P.length / 26) * 2), s = st.wd * 1.5;
				b.fillStyle = "rgba(10,10,18,.85)";
				for (var i = 0; i < n; i++) { var p = at(P, (i + 0.5) / n); b.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); }
			},
			frame: function (g, G, st, t) {
				// the accent tube stutters now and then; the main one only breathes
				var beat = t % 9, flick = beat > 7.6 && beat < 8.3 ? (Math.sin(t * 61) > 0.1 ? 1 : 0.25) : 1;
				g.globalAlpha = 0.9 + 0.1 * Math.sin(t * 1.9); g.drawImage(st.outer, 0, 0, G.W, G.H);
				g.globalAlpha = flick * (0.92 + 0.08 * Math.sin(t * 2.6 + 1)); g.drawImage(st.inner, 0, 0, G.W, G.H);
				g.globalAlpha = 1;
			},
			tag: function (tag, c) {
				var s = tag.style, col = SSO.color(c.color2, "#22e3ff");
				s.background = "rgba(10,8,22,.72)"; s.border = ".1em solid " + col; s.borderRadius = ".5em"; s.padding = ".22em .9em .26em";
				s.boxShadow = "0 0 .7em " + col + ",inset 0 0 .5em " + alpha(col, 0.45); s.textShadow = "0 0 .35em " + col; s.fontWeight = "600";
			}
		});
	};
})();
