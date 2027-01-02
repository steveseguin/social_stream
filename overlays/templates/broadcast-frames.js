/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Camera surrounds, standalone lower rails and their editable nameplates. */
(function () {
	"use strict";
	// A source can be resized independently in OBS. Lay out the shell in camera
	// coordinates and keep its hardware at a uniform scale on both axes.
	function cameraGeometry(G) {
		var unit = Math.min(G.w, G.h) / 350;
		return { unit: unit, w: G.w / unit, h: G.h / unit, weight: Math.max(0.35, Math.min(2.8, G.wd / 9)), cut: Math.min(G.r / unit, 80) };
	}
	function cameraSpace(g, G, st, cfg) {
		g.translate(G.x, G.y);
		g.scale(st.unit, st.unit);
		var w = st.w,
			h = st.h;
		if (cfg.camtrim === "lower") {
			g.beginPath();
			g.rect(0, h - (18 + 20 * st.weight), w, 18 + 20 * st.weight);
			g.clip();
		} else if (cfg.camtrim === "open") {
			g.beginPath();
			g.rect(0, 0, w * 0.26, h * 0.21);
			g.rect(w * 0.74, 0, w * 0.26, h * 0.21);
			g.rect(0, h * 0.74, w, h * 0.26);
			g.clip();
		}
	}
	function polygon(g, points) {
		g.beginPath();
		g.moveTo(points[0], points[1]);
		for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
		g.closePath();
	}
	function plate(g, points, fill) {
		polygon(g, points);
		g.fillStyle = fill;
		g.fill();
	}
	function finish(g, x1, y1, x2, y2, stops) {
		var gradient = g.createLinearGradient(x1, y1, x2, y2);
		stops.forEach(function (stop) {
			gradient.addColorStop(stop[0], stop[1]);
		});
		return gradient;
	}
	function cutRect(g, w, h, inset, cut) {
		var a = inset,
			b = w - a,
			c = h - a,
			r = Math.max(1, cut - 0.55 * a);
		polygon(g, [a + r, a, b - r, a, b, a + r, b, c - r, b - r, c, a + r, c, a, c - r, a, a + r]);
	}
	function mountPlate(tag, c) {
		var tx = tag.textContent;
		tag.textContent = "";
		var text = document.createElement("span");
		text.textContent = tx;
		text.style.cssText = "min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
		var symbol = document.createElement("i");
		symbol.setAttribute("aria-hidden", "true");
		symbol.style.cssText =
			"display:block;flex:none;width:1.04em;height:.72em;background:" +
			SSO.color(c.color) +
			";clip-path:polygon(0 100%,28% 0,52% 0,32% 69%,49% 69%,70% 0,100% 0,72% 100%)";
		tag.appendChild(symbol);
		tag.appendChild(text);
		tag.style.cssText +=
			";display:flex;align-items:center;gap:.52em;box-sizing:border-box;line-height:1.05;padding:.29em .95em .32em .62em;border-radius:0;letter-spacing:.04em;max-width:74%;font-size:min(" +
			c.fontsize +
			"px,7vmin);box-shadow:inset 0 -2px 0 rgba(0,0,0,.4);background-image:linear-gradient(157deg,rgba(255,255,255,.12),transparent 52%);border-top:1px solid " +
			SSO.color(c.color2) +
			";clip-path:polygon(.35em 0,100% 0,calc(100% - .42em) 100%,0 100%,0 .35em)";
		var side = c.tagpos.split("-");
		var inset = "min(" + c.inset + "px, 20vmin)";
		tag.style[side[0]] = "calc(" + inset + " + .15em)";
		if (side[1] !== "center") tag.style[side[1]] = "calc(" + inset + " + 4%)";
	}
	function marshalShell(g, G, st, c) {
		g.save();
		cameraSpace(g, G, st, c);
		var w = st.w,
			h = st.h,
			k = st.weight,
			r = 4 + st.cut,
			n = 5.8 * k,
			a = G.col,
			b = G.col2;
		var alloy = finish(g, 0, 0, w * 0.72, h, [
			[0, "#f3ede4"],
			[0.12, b],
			[0.26, "#323c47"],
			[0.48, "#121721"],
			[0.72, b],
			[0.81, "#46515b"],
			[1, "#b9c3ca"]
		]);
		g.save();
		if (c.camtrim !== "lower") {
			// Back the chamfer with gunmetal so a rectangular camera cannot leak out through its corners.
			for (var j = 0; j < 4; j++) {
				g.save();
				g.translate(j === 1 || j === 2 ? w : 0, j >= 2 ? h : 0);
				g.scale(j === 1 || j === 2 ? -1 : 1, j >= 2 ? -1 : 1);
				plate(g, [0, 0, r + 1, 0, 0, r + 1], "#141d27");
				g.restore();
			}
			cutRect(g, w, h, 1, r);
			g.lineWidth = 1.8;
			g.strokeStyle = "#10151c";
			g.stroke();
			g.clip();
			cutRect(g, w, h, n / 2 + 1, r);
			g.lineWidth = n;
			g.strokeStyle = alloy;
			g.stroke();
			cutRect(g, w, h, n + 0.8, r);
			g.lineWidth = 2.1;
			g.strokeStyle = "#080c12";
			g.stroke();
			var lengths = [w * 0.35, w * 0.23, w * 0.42, w * 0.29];
			for (var i = 0; i < 4; i++) {
				var right = i === 1 || i === 2,
					bottom = i >= 2,
					len = lengths[i];
				g.save();
				g.translate(right ? w : 0, bottom ? h : 0);
				g.scale(right ? -1 : 1, bottom ? -1 : 1);
				var d = 10 * k,
					elbow = Math.max(r + 9, 26),
					tip = Math.max(elbow + 15, len);
				plate(
					g,
					[
						0,
						r + 2,
						r,
						0,
						tip + 17,
						0,
						tip + 4,
						3.3 * k,
						tip - 11,
						3.3 * k,
						tip - 19,
						d,
						elbow + 6,
						d,
						8 * k,
						elbow + 5,
						8 * k,
						h * 0.29,
						3 * k,
						h * 0.29 + 13,
						0,
						h * 0.29 + 13
					],
					"#18202a"
				);
				plate(g, [1, r, r, 1, tip + 11, 1, tip + 3, 3, elbow + 4, 3, 3, elbow + 4, 3, h * 0.21, 1, h * 0.21 + 4], alloy);
				// The folded enamel tab follows the metal round the bend.
				var span = i === 0 || i === 2 ? 0.69 : 0.36,
					end = elbow + (tip - elbow) * span;
				plate(g, [3, r + 3, r + 3, 3, end, 3, end - 9, d - 1, elbow, d - 1, 6.3 * k, elbow + 7, 3, elbow + 13], a);
				plate(g, [4, r + 3, r + 4, 4, end - 7, 4, end - 10, 5.3, r + 5, 5.3], "rgba(255,255,255,.64)");
				for (var tick = 0; tick < 4; tick++) {
					var x = elbow + tick * 5.6;
					if (x + 6 < end - 8) plate(g, [x, 3, x + 2.6, 3, x - 1, d - 1, x - 3.6, d - 1], "rgba(17,22,33,.68)");
				}
				g.restore();
			}
			// Flush top heat shield and milled vents. Vents taper out toward the camera.
			var start = w * 0.34,
				end = w * 0.67,
				drop = 8 + 5 * k;
			plate(
				g,
				[
					start,
					0,
					end + 16,
					0,
					end + 5,
					drop * 0.55,
					end - 16,
					drop * 0.55,
					end - 23,
					drop,
					start + 20,
					drop,
					start + 12,
					drop * 0.52,
					start + 5,
					drop * 0.52
				],
				"#101823"
			);
			plate(
				g,
				[start + 9, 1, end + 9, 1, end - 3, 6, end - 23, 6, end - 28, drop - 2, start + 22, drop - 2],
				finish(g, start, 0, end, drop, [
					[0, "#52606a"],
					[0.32, "#313c47"],
					[0.85, "#202b37"],
					[1, b]
				])
			);
			for (var u = 0; u < 18; u++) {
				var px = start + 25 + u * 5;
				if (px > end - 30) break;
				plate(g, [px, 4, px + 2, 4, px - 0.3, 8, px - 2.3, 8], "#0d1520");
			}
			// One knurled side grip balances the offset nameplate.
			g.save();
			g.translate(w, h * 0.42);
			plate(g, [0, -28, -3, -25, -8 * k, -16, -8 * k, 21, -4, 26, 0, 30], "#141b25");
			g.strokeStyle = b;
			g.lineWidth = 1;
			for (var rib = 0; rib < 7; rib++) {
				g.beginPath();
				g.moveTo(-6 * k, -15 + rib * 5);
				g.lineTo(-2, -17 + rib * 5);
				g.stroke();
			}
			g.restore();
		}
		g.restore();
		// Deep lower carrier, floating fastener and a segmented enamel inlay.
		var depth = 10 + 9 * k;
		var rail = finish(g, 0, h - depth, 0, h, [
			[0, "#555e69"],
			[0.12, "#222c36"],
			[0.46, "#323a45"],
			[0.51, "#252d38"],
			[1, "#10161d"]
		]);
		if (c.camtrim === "lower") {
			plate(
				g,
				[
					0,
					h - 1,
					10,
					h - depth + 2,
					w * 0.31,
					h - depth + 2,
					w * 0.34,
					h - depth * 0.58,
					w * 0.93,
					h - depth * 0.58,
					w * 0.96,
					h - depth * 0.95,
					w,
					h - depth * 0.95,
					w - 8,
					h
				],
				"#19212b"
			);
			plate(g, [7, h - 3, 14, h - depth + 6, w * 0.18, h - depth + 6, w * 0.16, h - 3], a);
		}
		plate(
			g,
			[
				w * 0.1,
				h,
				w * 0.15,
				h - depth * 0.57,
				w * 0.38,
				h - depth * 0.57,
				w * 0.4,
				h - depth,
				w * 0.83,
				h - depth,
				w * 0.86,
				h - depth * 0.5,
				w * 0.94,
				h - depth * 0.5,
				w * 0.96,
				h,
				w * 0.1,
				h
			],
			rail
		);
		plate(g, [w * 0.4, h - depth, w * 0.82, h - depth, w * 0.81, h - depth + 2, w * 0.405, h - depth + 2], b);
		for (var j = 0; j < 6; j++) {
			var tx = w * 0.71 + j * 5;
			plate(g, [tx, h - depth + 5, tx + 3.4, h - depth + 5, tx - 1, h - 5, tx - 4.4, h - 5], j < 4 ? a : "#7f8993");
		}
		g.fillStyle = "#aab4ba";
		[w * 0.46, w * 0.91].forEach(function (x) {
			g.beginPath();
			g.arc(x, h - 5, 1.6, 0, Math.PI * 2);
			g.fill();
		});
		g.restore();
	}
	function marshalMotion(g, G, st, t, c) {
		var phase = (t % 5.8) / 5.8;
		if (phase > 0.42) return;
		g.save();
		cameraSpace(g, G, st, c);
		var w = st.w,
			h = st.h,
			y = h - (10 + 9 * st.weight) + 1;
		var x = w * (0.43 + (0.25 * phase) / 0.42);
		g.fillStyle = finish(g, x - 15, 0, x + 15, 0, [
			[0, "rgba(255,255,255,0)"],
			[0.55, "#fff"],
			[1, "rgba(255,255,255,0)"]
		]);
		g.globalAlpha = Math.sin((Math.PI * phase) / 0.42);
		g.fillRect(x - 15, y, 30, 2);
		g.restore();
	}
	function stationTag(tag, c) {
		var side = c.tagpos.split("-"),
			inset = "min(" + c.inset + "px,20vmin)";
		tag.style.cssText +=
			";box-sizing:border-box;max-width:70%;overflow:hidden;text-overflow:ellipsis;line-height:1.05;padding:.28em .75em .32em 1.38em;font-size:min(" +
			c.fontsize +
			"px,6.8vmin);letter-spacing:.07em;font-weight:600;border:1px solid " +
			SSO.color(c.color2) +
			";border-radius:.13em .54em .13em .54em;background-image:linear-gradient(176deg,rgba(255,255,255,.15),transparent 52%);box-shadow:0 .10em .12em rgba(0,0,0,.58)";
		var lamp = document.createElement("i");
		lamp.setAttribute("aria-hidden", "true");
		lamp.style.cssText =
			"position:absolute;left:.55em;top:calc(50% - .14em);width:.28em;height:.28em;border-radius:50%;background:" +
			SSO.color(c.color) +
			";box-shadow:0 0 .3em " +
			SSO.color(c.color);
		tag.appendChild(lamp);
		var carrier = (24 + 10 * Math.max(0.35, Math.min(2.8, c.width / 9))) / 350;
		tag.style[side[0]] =
			side[0] === "bottom"
				? "calc(" + inset + " + " + 100 * carrier + "vmin - " + 2 * carrier * c.inset + "px - 1px)"
				: "calc(" + inset + " + .15em)";
		if (side[1] !== "center") tag.style[side[1]] = "calc(" + inset + " + 4%)";
	}
	function frequencyDisplay(g, number, accent, x, y, width, height) {
		var digits = number.toFixed(1);
		var masks = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111];
		// Bit order: top, upper left/right, middle, lower left/right, bottom.
		var segments = [
			[1, 1, 7, 1],
			[0, 2, 0, 7],
			[8, 2, 8, 7],
			[1, 8, 7, 8],
			[0, 9, 0, 14],
			[8, 9, 8, 14],
			[1, 15, 7, 15]
		];
		var size = Math.min(height / 17, width / ((digits.length - 1) * 12 + 4));
		g.save();
		g.translate(x, y + (height - 16 * size) / 2);
		g.scale(size, size);
		g.lineWidth = 1.75;
		g.lineCap = "round";
		for (var i = 0; i < digits.length; i++) {
			if (digits[i] === ".") {
				g.fillStyle = accent;
				g.fillRect(-0.4, 13.4, 2.2, 2.2);
				g.translate(4, 0);
				continue;
			}
			var mask = masks[Number(digits[i])];
			segments.forEach(function (line, bit) {
				g.strokeStyle = mask & (1 << bit) ? accent : "#363236";
				g.beginPath();
				g.moveTo(line[0], line[1]);
				g.lineTo(line[2], line[3]);
				g.stroke();
			});
			g.translate(12, 0);
		}
		g.restore();
	}
	function tunerShell(g, G, st, c) {
		var w = st.w,
			h = st.h,
			k = st.weight,
			a = G.col,
			b = G.col2,
			depth = 24 + 10 * k;
		var r = Math.min(66, 5 + st.cut),
			y = h - depth,
			dialLeft = w * 0.23,
			dialRight = w * 0.85;
		g.save();
		cameraSpace(g, G, st, c);
		if (c.camtrim !== "lower") {
			// Back-painted glass with a pair of gas tubes following offset returns.
			var rails = finish(g, 0, 0, w, h, [
				[0, "#161927"],
				[0.11, b],
				[0.25, "#424657"],
				[0.51, "#121822"],
				[0.78, "#434357"],
				[1, a]
			]);
			[false, true].forEach(function (right) {
				g.save();
				g.translate(right ? w : 0, 0);
				g.scale(right ? -1 : 1, 1);
				plate(g, [0, 0, r + 4, 0, 0, r + 4], "#202532");
				var span = w * (right ? 0.42 : 0.29);
				plate(
					g,
					[
						0,
						r + 11,
						r + 10,
						0,
						span + 13,
						0,
						span + 7,
						4,
						span,
						8 * k,
						r + 10,
						8 * k,
						8 * k,
						r + 10,
						8 * k,
						h * 0.26,
						4 * k,
						h * 0.26 + 8,
						2 * k,
						r + 13
					],
					finish(g, 0, 0, span, 9, [
						[0, "#4f3b55"],
						[0.22, right ? b : a],
						[0.52, "#554961"],
						[1, "#192231"]
					])
				);
				g.restore();
			});
			cutRect(g, w, h, 3 * k, r);
			g.strokeStyle = "#191e2b";
			g.lineWidth = 5.8 * k;
			g.stroke();
			cutRect(g, w, h, 2.3 * k, r);
			g.strokeStyle = rails;
			g.lineWidth = 1.6 * k;
			g.stroke();
			[false, true].forEach(function (right) {
				var span = w * (right ? 0.39 : 0.26);
				g.save();
				g.translate(right ? w : 0, 0);
				g.scale(right ? -1 : 1, 1);
				g.beginPath();
				g.moveTo(5 * k, h * (right ? 0.48 : 0.3));
				g.lineTo(5 * k, r + 9);
				g.quadraticCurveTo(5 * k, r + 6, 7 * k, r + 4);
				g.lineTo(r + 3, 7 * k);
				g.quadraticCurveTo(r + 6, 5 * k, r + 10, 5 * k);
				g.lineTo(span, 5 * k);
				g.quadraticCurveTo(span + 5, 5 * k, span + 7, 7 * k);
				g.lineTo(span + 11, 10 * k);
				g.lineCap = "round";
				g.strokeStyle = right ? b : a;
				g.shadowColor = g.strokeStyle;
				g.shadowBlur = 7;
				g.lineWidth = 4 * k;
				g.stroke();
				g.shadowBlur = 0;
				g.strokeStyle = "#fff7e1";
				g.lineWidth = 1.05 * k;
				g.stroke();
				// Ceramic stand-offs over the tube break the continuous glow.
				g.fillStyle = "#393746";
				g.fillRect(span * 0.64, 2 * k, 3, 6 * k);
				g.fillRect(2 * k, r + 23, 6 * k, 3);
				g.restore();
			});
		}
		var rim = finish(g, 0, y, 0, h, [
			[0, "#f1c9ab"],
			[0.055, "#554352"],
			[0.13, "#131827"],
			[0.31, "#3c3545"],
			[0.71, "#241f2e"],
			[0.88, "#5b4a54"],
			[1, "#101420"]
		]);
		var fascia = [0, y + 4, 7, y, w * 0.185, y, w * 0.195, y + 3, w * 0.86, y + 3, w * 0.87, y, w - 8, y, w, y + 8, w, h - 4, w - 5, h, 4, h, 0, h - 4];
		plate(g, fascia, rim);
		var glass = finish(g, 0, y + 4, w * 0.15, h - 4, [
			[0, "#293c4a"],
			[0.28, "#192432"],
			[0.54, "#0e1b28"],
			[0.8, "#1f3342"],
			[1, "#111b26"]
		]);
		plate(g, [dialLeft - 7, y + 6, dialRight, y + 6, dialRight - 3, h - 5, dialLeft - 11, h - 5], glass);
		// Divisions and numbers share the cursor's scale, including both endpoints.
		var lo = dialLeft,
			hi = dialRight - 12,
			span = hi - lo,
			freq = Math.round(c.camfreq * 10) / 10;
		g.fillStyle = b;
		g.font = "6.8px monospace";
		g.textAlign = "center";
		g.textBaseline = "middle";
		for (var i = 0; i <= 80; i++) {
			var x = lo + (span * i) / 80,
				major = i % 16 === 0,
				medium = i % 4 === 0;
			g.fillRect(x, h - 7 - (major ? 8 : medium ? 5 : 2.8), major ? 1.2 : 0.8, major ? 8 : medium ? 5 : 2.8);
			if (major) g.fillText(String(88 + i / 4), x, y + 11);
		}
		x = lo + (span * (freq - 88)) / 20;
		g.fillStyle = a;
		g.fillRect(x - 1, y + 7, 2, depth - 13);
		plate(g, [x - 4, y + 6, x + 4, y + 6, x, y + 11], a);
		g.strokeStyle = "rgba(240,253,255,.34)";
		g.lineWidth = 0.8;
		g.beginPath();
		g.moveTo(dialLeft - 6, y + 6);
		g.lineTo(dialRight - 1, y + 6);
		g.stroke();
		// A broad diagonal reflection stays inside the dial glass.
		plate(g, [lo + span * 0.25, y + 7, lo + span * 0.41, y + 7, lo + span * 0.36, h - 6, lo + span * 0.2, h - 6], "rgba(211,241,244,.055)");
		g.fillStyle = "#151a24";
		g.fillRect(9, y + 5, w * 0.177 - 8, depth - 10);
		frequencyDisplay(g, freq, a, 14, y + 5, w * 0.128 - 6, depth - 10);
		g.textAlign = "left";
		g.fillStyle = b;
		g.font = "bold " + Math.min(12, Math.max(8, 6 / st.unit)) + "px sans-serif";
		g.fillText("FM", w * 0.155, y + depth * 0.54, w * 0.028);
		// A turned metal tuning wheel, seen under a raking light.
		var cx = w * 0.928,
			cy = y + depth * 0.52,
			kr = Math.min(depth * 0.35, w * 0.04);
		g.fillStyle = "#0c111a";
		g.beginPath();
		g.arc(cx, cy + 1, kr + 2, 0, Math.PI * 2);
		g.fill();
		var metal = g.createRadialGradient(cx - kr * 0.33, cy - kr * 0.48, 0, cx, cy, kr);
		metal.addColorStop(0, "#e0dbcf");
		metal.addColorStop(0.5, "#9da5aa");
		metal.addColorStop(0.82, "#535a69");
		metal.addColorStop(1, "#aeb0b0");
		g.fillStyle = metal;
		g.beginPath();
		g.arc(cx, cy, kr, 0, Math.PI * 2);
		g.fill();
		for (var tooth = 0; tooth < 24; tooth++) {
			var angle = (tooth * Math.PI) / 12;
			g.strokeStyle = "rgba(15,19,29,.62)";
			g.lineWidth = 0.8;
			g.beginPath();
			g.moveTo(cx + Math.cos(angle) * kr * 0.84, cy + Math.sin(angle) * kr * 0.84);
			g.lineTo(cx + Math.cos(angle) * kr, cy + Math.sin(angle) * kr);
			g.stroke();
		}
		var pos = ((freq - 88) / 20) * Math.PI * 1.48 + Math.PI * 0.76;
		g.beginPath();
		g.moveTo(cx + Math.cos(pos) * kr * 0.28, cy + Math.sin(pos) * kr * 0.28);
		g.lineTo(cx + Math.cos(pos) * kr * 0.78, cy + Math.sin(pos) * kr * 0.78);
		g.strokeStyle = "#14222b";
		g.lineWidth = 2;
		g.stroke();
		g.restore();
	}
	function tunerMotion(g, G, st, t, c) {
		var phase = (t % 9) / 9;
		if (phase > 0.43) return;
		g.save();
		cameraSpace(g, G, st, c);
		var x = st.w * (0.27 + (0.52 * phase) / 0.43),
			y = st.h - (24 + 10 * st.weight) + 7;
		g.fillStyle = finish(g, x - 14, 0, x + 14, 0, [
			[0, "rgba(255,255,255,0)"],
			[0.5, "#e3ffff"],
			[1, "rgba(255,255,255,0)"]
		]);
		g.globalAlpha = 0.6 * Math.sin((Math.PI * phase) / 0.43);
		g.fillRect(x - 14, y, 28, 1.2);
		g.restore();
	}
	function ink(g, d, fill, stroke, width) {
		var shape = new Path2D(d);
		if (fill) {
			g.fillStyle = fill;
			g.fill(shape);
		}
		if (stroke) {
			g.strokeStyle = stroke;
			g.lineWidth = width;
			g.stroke(shape);
		}
	}
	// A heron stalking the water, with a folded wing built from three feather groups.
	function wadingHeron(g, gold) {
		g.lineJoin = "round";
		g.lineCap = "round";
		ink(g, "M41 57Q44 65 41 71L32 82L39 83M48 58L51 70L48 83L54 84M48 83L43 85", null, "#142925", 3.4);
		ink(g, "M41 57Q44 65 41 71L32 82L39 83M48 58L51 70L48 83L54 84M48 83L43 85", null, gold, 1.4);
		ink(
			g,
			"M7 59Q17 54 26 41Q35 30 51 40Q64 46 70 39Q74 35 64 30Q49 25 54 16Q58 9 68 9Q76 8 82 14L80 18Q75 20 68 17Q62 15 61 19Q61 21 67 23Q85 27 82 40Q80 51 67 54Q62 56 56 63Q49 69 40 62Q28 64 17 62L4 66L14 58Z",
			"#e8e8d7",
			"#183335",
			1.45
		);
		ink(g, "M9 60L28 43Q37 31 52 41Q57 44 60 49Q48 47 42 51Q27 60 9 64Z", "#688784");
		ink(g, "M8 63Q25 52 35 47Q43 43 52 46Q37 48 29 55L15 61ZM15 65Q32 58 43 50Q49 47 57 48Q44 52 37 58Z", "#334e54");
		ink(g, "M24 51Q38 34 52 43M31 52Q43 41 51 43M52 56Q61 52 64 47", null, "#b3cdbe", 1.25);
		ink(g, "M56 18Q61 7 74 10L79 13L69 12Q64 13 60 17Q53 17 46 22Q49 17 56 14Z", "#293d41");
		ink(g, "M57 13Q64 5 73 9L69 11Q62 10 54 15Z", gold);
		ink(g, "M80 13L103 20L80 17Z", gold, "#5d5542", 0.65);
		ink(g, "M74 17Q69 14 64 15M60 20Q60 24 67 27Q77 29 78 35", null, "#a3b7aa", 0.85);
		g.fillStyle = "#14282a";
		g.beginPath();
		g.arc(76.8, 13.5, 1.35, 0, Math.PI * 2);
		g.fill();
	}
	function reedClump(g, col, light) {
		ink(g, "M3 50Q9 29 2 13Q14 27 10 45Q16 16 26 3Q21 20 14 41Q28 24 40 21Q23 34 15 48Q28 38 34 39L22 50Z", col);
		ink(g, "M8 49Q11 29 6 19M12 47Q18 23 25 7M17 46Q27 31 36 25", null, light, 0.85);
		ink(g, "M8 48Q1 30 3 1M15 50Q21 19 35 11", null, col, 1.3);
		ink(g, "M3 11Q0 3 3 -1Q5 -2 5 1L5 9ZM32 14Q33 9 38 7Q40 8 38 11Z", light);
	}
	function lacquerTag(tag, c) {
		var side = c.tagpos.split("-"),
			inset = "min(" + c.inset + "px,20vmin)";
		tag.style.cssText +=
			";box-sizing:border-box;max-width:67%;overflow:hidden;text-overflow:ellipsis;padding:.22em .86em .3em;border-radius:2px;letter-spacing:.055em;font-size:min(" +
			c.fontsize +
			"px,6vmin);font-weight:500;line-height:1.14;border:1px solid " +
			SSO.color(c.color2) +
			";box-shadow:inset 0 0 0 2px " +
			SSO.color(c.tagbg) +
			",inset 0 0 0 3px rgba(245,222,163,.24)";
		tag.style[side[0]] = "calc(" + inset + " + .25em)";
		if (side[1] !== "center") tag.style[side[1]] = "calc(" + inset + " + 4%)";
	}
	function marshShell(g, G, st, c, loop) {
		var w = st.w,
			h = st.h,
			k = st.weight,
			a = G.col,
			b = G.col2,
			depth = 12 + k * 5,
			lower = c.camtrim === "lower";
		g.save();
		cameraSpace(g, G, st, c);
		g.lineCap = "round";
		g.lineJoin = "round";
		var lacquer = finish(g, 0, 0, w, h, [
			[0, "#192e31"],
			[0.25, a],
			[0.51, "#1c2e32"],
			[0.72, a],
			[1, "#12272a"]
		]);
		if (!lower) {
			var box = { x: 0, y: 0, w: w, h: h, r: Math.max(3, st.cut) };
			loop(g, box, 2.6 * k);
			g.lineWidth = 4.8 * k;
			g.strokeStyle = lacquer;
			g.stroke();
			loop(g, box, 4.5 * k);
			g.lineWidth = 1;
			g.strokeStyle = b;
			g.stroke();
			// A twig occupies the opposite corner, suspended above the waterline.
			g.save();
			g.translate(w - 1, 1);
			g.scale(-1, 1);
			ink(g, "M0 7Q29 2 54 16Q69 25 111 20Q82 30 56 22Q31 13 15 17L0 26Z", lacquer);
			ink(g, "M6 11Q31 8 55 19Q79 29 109 20M40 15Q55 10 69 10M23 14Q29 29 44 36", null, b, 1.05);
			ink(
				g,
				"M39 32Q30 35 31 46Q39 43 39 32ZM45 35Q45 44 55 48Q54 39 45 35ZM53 14Q50 3 44 2Q44 11 53 14ZM75 24Q79 34 90 34Q87 26 75 24ZM64 11Q69 4 79 5Q75 12 64 11Z",
				a,
				b,
				0.7
			);
			ink(g, "M14 17Q15 28 9 37M53 20Q67 35 80 38M86 24Q101 17 127 18", null, b, 0.8);
			ink(g, "M13 25Q7 22 5 16Q12 17 13 25ZM70 33Q75 43 85 47Q84 39 70 33ZM101 19Q108 12 117 13Q114 20 101 19Z", "#7e9780", b, 0.6);
			// Pale magnolia petals echo the bird's breast across the aperture.
			[
				[24, 20, 1],
				[59, 15, 0.74],
				[92, 23, 0.6]
			].forEach(function (bud) {
				g.save();
				g.translate(bud[0], bud[1]);
				g.scale(bud[2], bud[2]);
				ink(g, "M0 0Q-9 1 -12 -7Q-5 -7 -1 -4Q-7 -12 -4 -16Q2 -13 3 -6Q4 -12 10 -12Q10 -5 4 -1Z", "#e6e5cf", "#556d63", 0.75);
				ink(g, "M0 -1L-8 -6M1 -2L-3 -11M3 -2L8 -9", null, b, 0.8);
				g.restore();
			});
			g.restore();
		}
		// Two banks, linked by a pool of dark lacquer and irregular gilded ripples.
		g.save();
		g.translate(0, h);
		g.scale(w / 600, 1);
		ink(g, "M270 -10Q290 -14 311 -17Q329 -21 342 -19Q357 -27 367 -24Q374 -22 384 -23Q401 -20 416 -18Q435 -18 454 -11V0H270Z", "#637970");
		ink(
			g,
			"M0 -33Q26 -37 51 -30T112 -24Q146 -28 183 -19Q218 -14 255 -20Q284 -23 310 -13Q345 -5 384 -13Q422 -24 451 -17Q491 -11 532 -21Q564 -26 600 -23V0H0Z",
			a
		);
		ink(g, "M0 -20Q40 -26 84 -17Q130 -9 164 -16Q195 -20 226 -12Q269 -3 312 -10Q373 -21 415 -11Q455 -5 497 -13T600 -17V0H0Z", lacquer);
		ink(g, "M0 -9Q63 -13 111 -7Q165 -3 210 -8T309 -5Q362 -3 416 -8T510 -6Q549 -3 600 -10V0H0Z", "#12252a");
		ink(
			g,
			"M2 -19Q34 -23 61 -18M116 -13Q139 -11 158 -14M221 -12Q240 -8 267 -9M357 -13Q379 -15 397 -12M463 -11Q478 -11 490 -13M536 -20Q560 -23 583 -21",
			null,
			b,
			1
		);
		ink(g, "M18 -6Q44 -8 68 -5M85 -7H105M174 -6Q183 -7 193 -6M325 -6H344M406 -4Q431 -7 449 -5M495 -8H511", null, "#96b9a6", 0.85);
		// Fine broken contours follow the banks like lines in a woodblock print.
		ink(
			g,
			"M9 -29Q31 -32 46 -29M75 -23Q91 -19 117 -21M97 -18Q127 -21 143 -19M188 -14Q216 -11 239 -15M330 -12Q348 -10 369 -16M383 -16Q396 -18 410 -16M525 -17Q547 -22 563 -22",
			null,
			"#b1bd99",
			0.72
		);
		ink(g, "M52 -11Q70 -14 92 -11M54 -9Q74 -11 86 -9M256 -8Q268 -9 279 -8M463 -5Q476 -6 487 -5", null, b, 0.75);
		g.restore();
		var s = Math.min(1, w / 570);
		g.save();
		g.translate(0, h);
		g.scale(s, s);
		if (!lower) {
			g.save();
			g.translate(2, -62);
			reedClump(g, "#25473d", b);
			g.restore();
			g.save();
			g.translate(15, -93);
			wadingHeron(g, b);
			g.restore();
			g.save();
			g.translate(1, -49);
			g.scale(0.83, 0.83);
			reedClump(g, a, "#c3c499");
			g.restore();
		} else {
			g.save();
			g.translate(28, -32);
			g.scale(0.31, 0.31);
			wadingHeron(g, b);
			g.restore();
		}
		g.restore();
		if (!lower) {
			// A small windswept pine on the far bank keeps the landscape asymmetrical.
			g.save();
			g.translate(w - w * 0.17, h - 16);
			g.scale(s * 0.67, s * 0.67);
			ink(g, "M-6 2Q2 -2 -2 -9Q-8 -18 3 -23Q14 -28 8 -37Q15 -32 12 -25Q8 -19 1 -18Q-4 -14 0 -10Q4 -5 4 1Z", "#293e3b", b, 0.8);
			ink(g, "M-1 -10Q-13 -19 -25 -15Q-17 -19 -9 -17M5 -22Q19 -20 29 -28M8 -33Q0 -36 -10 -32", null, "#304742", 2);
			ink(
				g,
				"M-36 -14Q-32 -21 -25 -19Q-23 -26 -13 -22Q-3 -23 0 -17Q-17 -18 -22 -15Z M5 -25Q9 -33 18 -32Q23 -39 33 -35Q43 -35 48 -29Q32 -31 26 -27Q15 -24 5 -25Z M-18 -31Q-16 -38 -6 -37Q-3 -42 5 -40Q14 -42 21 -35Q8 -36 2 -33Z",
				a,
				"#344c44",
				0.7
			);
			ink(g, "M-32 -18Q-26 -21 -23 -20M12 -30Q23 -34 30 -33M-12 -36Q-4 -38 2 -37", null, b, 1);
			g.restore();
		}
		g.save();
		g.translate(w - 2, h - 4);
		g.scale(-s * 0.72, s * (lower ? 0.52 : 0.72));
		g.translate(0, -48);
		reedClump(g, "#355447", b);
		g.restore();
		// Sparse flecks of powdered gold are printed into the paint.
		for (var i = 0; i < 95; i++) {
			var fx = G.R() * w,
				fy = h - G.R() * Math.min(depth, 10),
				sz = 0.4 + G.R() * 1.05;
			g.globalAlpha = 0.18 + G.R() * 0.38;
			g.fillStyle = b;
			g.fillRect(fx, fy, sz * 1.6, sz * 0.65);
		}
		g.restore();
	}
	function marshMotion(g, G, st, t, c) {
		var w = st.w,
			h = st.h;
		g.save();
		cameraSpace(g, G, st, c);
		for (var i = 0; i < 3; i++) {
			var x = w * (0.24 + i * 0.22) + 4 * Math.sin(t * 0.6 + i),
				y = h - 17 - 3 * Math.cos(t * 0.7 + i);
			g.globalAlpha = Math.pow((1 + Math.sin(t * 1.18 + i * 2)) / 2, 2) * 0.84;
			g.fillStyle = G.col2;
			g.shadowColor = G.col2;
			g.shadowBlur = 4;
			g.beginPath();
			g.ellipse(x, y, 2.1, 0.8, 0, 0, Math.PI * 2);
			g.fill();
		}
		g.restore();
	}
	// Bent neon tubes follow the motel sign's metal backing. Cache the metalwork and
	// glass, then repaint only the little bulbs' highlights on the animation pass.
	function motelShell(g, G, st, c) {
		g.save();
		cameraSpace(g, G, st, c);
		var w = st.w, h = st.h, k = st.weight, bend = 6 + st.cut * .55;
		var edge = 4.4 + k * 2.1;
		var nickel = finish(g, 0, 0, w, h, [[0, "#ecc6a0"], [.23, "#81574f"], [.45, "#dfb48b"], [.72, "#556465"], [1, "#cf9e82"]]);
		function rail(inset, width, color) {
			cutRect(g, w, h, inset, bend);
			g.lineWidth = width;
			g.strokeStyle = color;
			g.stroke();
		}
		g.lineJoin = "round";
		rail(edge + 1, edge * 2 + 1, nickel);
		rail(edge + 1, edge * 2 - 1, "#1d3940");
		rail(edge, edge * 1.3, "#0b292e");
		g.shadowBlur = 3;
		g.shadowColor = G.col;
		rail(edge * .68, 1.2 + k, G.col);
		g.shadowBlur = 0;
		rail(edge * .68, .65, "#d2fff4");
		rail(edge * 1.63, .9, G.col2);

		// The chrome fins disappear under the enamel wherever the sign overlaps them.
		function fins(x, y, reverse) {
			g.save();
			g.translate(x, y);
			if (reverse) g.rotate(Math.PI);
			for (var i = 0; i < 3; i++) {
				var length = 38 - i * 8;
				plate(g, [0, i * 3.4, length, i * 3.4, length - 4, i * 3.4 + 2.1, 0, i * 3.4 + 2.1], i === 1 ? G.col2 : nickel);
			}
			g.restore();
		}
		fins(10, 8, false);
		fins(w - 72, h - 6, true);

		// Cast star with a raised centre and one highlight on each enamel ray.
		if (c.camtrim !== "lower") {
			g.save();
			g.translate(w - 23, 23);
			g.rotate(.12);
			for (var j = 0; j < 8; j++) {
				var reach = j % 2 ? 13 : j % 4 ? 18 : 22;
				plate(g, [-4, 2, 0, -reach, 4, 2], "#713d39");
				plate(g, [-3, 1, 0, -reach + 1, 2, 1], G.col2);
				plate(g, [-1, 0, 0, -reach + 3, 1, 0], "#ffdec1");
				g.rotate(Math.PI / 4);
			}
			g.beginPath(); g.arc(0, 0, 3, 0, Math.PI * 2); g.fillStyle = "#ffe4c0"; g.fill();
			g.restore();
		}

		// Small sunset medallion and an enamel arrow on the lower fascia.
		var left = w - 78, base = h - 29;
		g.translate(left, base);
		plate(g, [-5, 11, 63, 0, 70, 20, 7, 29, -3, 24], "#a77a63");
		plate(g, [-3, 12, 62, 2, 67, 18, 8, 26, 0, 23], "#173438");
		g.save();
		g.translate(21, 15);
		g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2);
		g.fillStyle = finish(g, 0, -8, 0, 7, [[0, "#ffdf99"], [.48, G.col2], [1, "#c26575"]]); g.fill();
		ink(g, "M-14 10Q-5 4 5 7L14 8L12 10Z M-5 8Q-3 1-5-3L-4-4Q-1 0-2 8Z M-5-3Q-10-9-12-4Q-8-5-5-2Q-11-3-11 1Q-7-2-4-2Q-3-7 2-6Q-1-6-3-3Q2-6 5-2Q1-4-3-1Z", "#173438");
		g.restore();
		ink(g, "M38 12l12-2-2-3 10 3-7 7-1-3-12 2z", G.col);
		g.restore();
	}

	function motelLamps(g, G, st, t, c) {
		g.save();
		cameraSpace(g, G, st, c);
		for (var i = 0; i < 5; i++) {
			var intensity = .26 + .74 * Math.pow((1 + Math.cos(t * 2.3 - i * .72)) / 2, 3);
			g.globalAlpha = intensity;
			g.fillStyle = "#ffe7ae"; g.shadowColor = G.col2; g.shadowBlur = 3;
			g.beginPath(); g.arc(st.w - 66 + i * 10.5, st.h - 6.7 - i * 1.54, 1.05, 0, Math.PI * 2); g.fill();
		}
		g.restore();
	}

	function motelTag(tag, c) {
		var side = c.tagpos.split("-");
		var inset = "min(" + c.inset + "px,20vmin)";
		tag.style.cssText += ";box-sizing:border-box;max-width:62%;overflow:hidden;text-overflow:ellipsis;text-transform:uppercase;font-style:italic;font-weight:800;letter-spacing:.11em;padding:.1em .88em .18em;line-height:1.13;border-radius:.16em;border:1px solid " +
			SSO.color(c.color) + ";box-shadow:inset 0 0 0 2px " + SSO.color(c.tagbg) + ",inset 0 -.12em 0 " + SSO.color(c.color2) + ";font-size:min(" + c.fontsize + "px,6vmin);background-image:radial-gradient(circle at .35em 51%,#f3d0a2 0 1px,transparent 1.5px),radial-gradient(circle at calc(100% - .35em) 51%,#f3d0a2 0 1px,transparent 1.5px),linear-gradient(165deg,#ffffff16,transparent 60%);";
		tag.style[side[0]] = "calc(" + inset + " + .06em)";
		if (side[1] !== "center") tag.style[side[1]] = "calc(" + inset + " + 3.5%)";
	}
	// The postcard front, chrome spear and sun medallion are one casting. Keep it at
	// the camera's foot even when the source changes from landscape to portrait.
	function marqueeShell(g, G, st, c) {
		g.save();
		cameraSpace(g, G, st, c);
		var w = st.w, h = st.h, edge = 2.4 + st.weight * 1.4, corner = 6 + st.cut;
		var brass = finish(g, 0, 0, w, h, [[0, "#ffda98"], [.28, "#775d51"], [.62, "#d6ad78"], [1, "#edc586"]]);
		g.lineJoin = g.lineCap = "round";
		cutRect(g, w, h, edge, corner);
		g.strokeStyle = "#1b373a"; g.lineWidth = edge * 2; g.stroke();
		g.strokeStyle = brass; g.lineWidth = edge * .78; g.stroke();
		cutRect(g, w, h, edge * 1.82, corner);
		g.strokeStyle = G.col; g.lineWidth = Math.max(1, edge * .34); g.stroke();

		g.translate(0, h);
		if (c.camtrim !== "lower") {
			g.save(); g.translate(w, -h);
			ink(g, "M-116 1H-13L-1 13V45L-11 23L-41 16L-66 17L-56 12Z", brass);
			ink(g, "M-106 3H-14L-4 14V32L-11 20L-45 13L-61 14L-52 10Z", G.col2);
			ink(g, "M-93 5L-20 6L-12 12L-39 9Z", "#ffe7ba");
			ink(g, "M-67 18L-44 17L-20 23L-31 23Z", G.col);
			g.restore();
		}
		// The continuous sweep contrasts with the stepped, chrome tail fins.
		plate(g, [2,-11, w*.52,-17, w-7,-9, w-13,-1, 12,-1], brass);
		plate(g, [7,-10, w*.52,-14, w-10,-8, w-15,-4, 14,-4], "#204c4d");
		plate(g, [w*.53,-14, w-9,-10, w-33,-7, w*.55,-10], G.col);
		plate(g, [w*.64,-10, w-48,-7, w-61,-5, w*.66,-8], "#ffe4aa");
		for (var i = 0; i < 3; i++) {
			var end = w - 6 - i * 8, y = -15 - i * 4;
			plate(g, [end-68+i*10,y+2,end-9,y-3,end,y-7,end-3,y,end-54,y+4], i === 1 ? G.col2 : brass);
		}

		var k = c.camtrim === "lower" ? Math.min(.8, (17 + 20 * st.weight) / 61) : 1;
		g.scale(k, k);
		// Lacquered roadside arrow, with a separate bright bevel on its upper edge.
		ink(g, "M2 -37L53 -50 118 -41 154 -52 142 -32 113 -22 124 -17 29 -3 8 -9Z", brass);
		ink(g, "M5 -35L54 -47 119 -38 147 -47 139 -34 105 -22 115 -17 29 -6 11 -11Z", "#123c41");
		ink(g, "M53 -45L119 -37 146 -46 139 -36 118 -29 123 -34 75 -34Z", G.col2);
		ink(g, "M81 -31L117 -28 105 -24 71 -25Z", "#f5d5a2");
		ink(g, "M54 -18L102 -20 90 -15 52 -9Z", G.col);
		g.translate(39, -32);
		g.beginPath(); g.arc(0, 0, 27, 0, Math.PI * 2); g.fillStyle = "#173b3b"; g.fill(); g.strokeStyle = brass; g.lineWidth = 2.7; g.stroke();
		g.save(); g.beginPath(); g.arc(0, 0, 23.4, 0, Math.PI * 2); g.clip();
		g.fillStyle = finish(g, 0, -24, 5, 25, [[0, "#ffe6a0"], [.41, "#ffb878"], [.77, G.col2], [1, "#b95c65"]]);
		g.fillRect(-25,-25,50,50);
		g.fillStyle = "#854956"; g.fillRect(-26,10,52,1.2); g.fillRect(-26,14,52,2);
		ink(g,"M-27 17Q-15 11 -8 14Q0 16 8 15Q14 14 26 17V27H-27Z M-5 16Q-4 5 -9 -7Q-1 2 -1 14Z M6 17Q10 9 13 1Q12 10 10 17Z","#163d3c");
		ink(g,"M-9 -7Q-20 -17 -24 -6Q-19 -10 -10 -5Q-21 -6 -21 2Q-16 -4 -8 -4Q-15 0 -13 6Q-9 -1 -6 -5Q4 -10 7 -4Q4 -12 -6 -8Q-1 -17 5 -17Q-5 -18 -9 -9Q-10 -19 -16 -19Q-12 -14 -9 -7Z M13 1Q7 -6 3 -1Q8 -3 12 2Q4 1 5 6Q9 3 13 3Q17 -2 22 1Q19 -5 14 0Q16 -6 20 -8Q14 -7 13 1Z","#163d3c");
		g.restore();
		g.restore();
	}

	function marqueeBulbs(g, G, st, t, c) {
		g.save(); cameraSpace(g, G, st, c); g.translate(0, st.h);
		var k = c.camtrim === "lower" ? Math.min(.8, (17 + 20 * st.weight) / 61) : 1;
		g.scale(k, k);
		for (var i = 0; i < 7; i++) {
			var x = 63 + 7 * i, y = -12 - (x - 63) * .14;
			g.fillStyle = Math.cos(t * 2.1 - i * .86) > .12 ? "#fff0b2" : "#946a52";
			g.beginPath(); g.arc(x, y, 1.25, 0, Math.PI * 2); g.fill();
		}
		g.restore();
	}

	function marqueeTag(tag, c) {
		motelTag(tag, c);
		if (c.tagpos === "bottom-left") tag.style.left = "calc(min(" + c.inset + "px,20vmin) + " + (c.camtrim === "lower" ? 14 : 20) + "vmin)";
		tag.style.cssText += ";border-radius:.2em .8em .2em .8em;padding:.06em .96em .26em;letter-spacing:.015em;font-style:normal;font-weight:400;text-transform:none;line-height:1.24;text-shadow:.05em .07em 0 #133336;font-size:min(" + c.fontsize + "px,8.5vmin);box-shadow:inset 0 -.1em 0 " + SSO.color(c.color) + ",0 .08em 0 #966c4f";
	}
	function vesperShell(g, G, st, c) {
		g.save();
		cameraSpace(g, G, st, c);
		var w = st.w, h = st.h, edge = 2 + 1.65 * st.weight;
		var brass = finish(g, 0, 0, w, h, [[0, "#c39254"], [.19, "#fff0bd"], [.48, "#896441"], [.76, "#d7ad6b"], [1, "#ffdfa0"]]);
		var glass = finish(g, 0, 0, w, h, [[0, G.col], [.48, "#ebe3c9"], [1, G.col2]]);
		g.lineJoin = "round";
		cutRect(g, w, h, edge, 6 + st.cut);
		g.lineWidth = edge * 2; g.strokeStyle = "#39302b"; g.stroke();
		g.lineWidth = edge * 1.35; g.strokeStyle = brass; g.stroke();
		g.lineWidth = edge * .69; g.strokeStyle = glass; g.stroke();
		for (var i = 0; i < 4; i++) {
			g.save();
			g.translate(i % 2 ? w : 0, i > 1 ? h : 0);
			g.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1);
			var scale = Math.min(1.18, .78 + st.weight * .22);
			g.scale(scale, scale);
			// Brass leading separates the three curved panes and doubles back into the stile.
			ink(g, "M1 2H117C78 5 73 20 46 14Q21 9 14 29Q6 47 4 72L1 80Z", "#45392e", brass, 1.5);
			ink(g, "M8 6Q27 3 49 9Q32 10 17 19Q12 13 8 6Z", G.col, brass, 1.3);
			ink(g, "M21 6Q49 3 80 6Q63 17 46 12Z", G.col2, brass, 1.25);
			ink(g, "M6 11Q17 21 10 36L5 54Z", "#e6dbb7", brass, 1.15);
			ink(g, "M5 64Q17 20 42 18Q59 17 83 24Q65 18 48 21Q23 22 13 44Z", brass);
			ink(g, "M54 19Q70 16 77 23Q64 27 54 19Z", G.col, brass, 1);
			g.restore();
		}
		g.restore();
	}
	function vesperTag(tag, c) {
		tag.style.cssText += ";box-sizing:border-box;border:.08em solid #e1c38a;border-radius:1em .16em;padding:.13em .96em .19em;line-height:1.1;letter-spacing:.05em;max-width:66%;overflow:hidden;text-overflow:ellipsis;font-size:min(" + c.fontsize + "px,6.7vmin);box-shadow:inset 0 0 0 .1em " + SSO.color(c.tagbg) + ",inset 0 0 0 .15em " + SSO.color(c.color) + ";";
	}
	function pirateShell(g, G, st, c) {
		g.save();
		cameraSpace(g, G, st, c);
		var w = st.w, h = st.h, edge = 2 + st.weight * 2.5, black = "#100e10";
		g.lineJoin = "bevel";
		cutRect(g, w, h, edge, st.cut + 1);
		g.lineWidth = edge * 2;
		g.strokeStyle = black;
		g.stroke();
		g.lineWidth = edge * .46;
		g.strokeStyle = G.col2;
		g.stroke();
		// The two runs of ink break up into dry brush streaks at different lengths.
		function swash(length, depth) {
			plate(g, [0,0, length,0, length*.62,depth*.24, length*.85,depth*.28, length*.32,depth*.59, length*.56,depth*.6, 0,depth], G.col);
			for (var i = 0; i < 16; i++) {
				var x = G.R() * length * .55, y = G.R() * depth * .5;
				plate(g, [x,y,x+length*(.025+G.R()*.11),y-.6,x+1,y+1], black);
			}
		}
		swash(w * .58, 24 + st.weight * 4);
		g.save();
		g.translate(w, h);
		g.scale(-1,-1);
		swash(w * .66, 27 + st.weight * 5);
		g.restore();
		// A broken aerial and two lightning bolts share the skull's printed silhouette.
		if (c.camtrim !== "lower") {
			g.save();
			g.translate(2, 2);
			var mark = 1.02 + .13 * st.weight;
			g.scale(mark, mark);
			ink(g, "M0 2L73 0 66 9 87 5 69 18 79 17 49 37 39 51 25 51 18 43 7 44 14 27 0 32 7 18Z", black);
			ink(g, "M8 15L0 10 22 11 13 3 33 8 30 13 18 13 24 20Z M48 10L58 2 53 10 69 5 55 17 46 17Z", G.col);
			ink(g, "M18 23Q19 13 34 12Q49 10 54 18L51 27 46 29 45 34 40 36 37 42 33 41 33 37 30 42 26 40 27 36 23 39 21 36 23 31 18 30Z", G.col2);
			ink(g, "M20 22L32 25 28 30 22 28Z M37 24L50 18 47 26 39 28Z M34 28L36 33 30 33Z M35 13L31 19 35 18 32 23 40 16 36 17 40 12Z", black);
			g.restore();
		}
		// A piece of the broadcast waveform is reversed out of the lower ink pass.
		g.save();
		g.translate(w - 108, h - 11);
		g.beginPath();
		g.moveTo(-8, 4);
		var samples = [4,4,2,6,-2,9,-7,2,1,-13,9,-2,5,-5,5,3,4,3,4];
		for (var j = 0; j < samples.length; j++) g.lineTo(j * 4.2, samples[j]);
		g.lineWidth = 4.6; g.strokeStyle = black; g.stroke();
		g.lineWidth = 1.7; g.strokeStyle = G.col2; g.stroke();
		g.restore();
		g.restore();
	}
	function pirateTag(tag, c) {
		var pos = c.tagpos.split("-");
		tag.style.cssText += ";box-sizing:border-box;max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:0;padding:.12em .72em .16em .47em;line-height:1.02;font-weight:700;text-transform:uppercase;letter-spacing:.025em;box-shadow:none;text-shadow:none;border-left:.18em solid " + SSO.color(c.color2) + ";clip-path:polygon(0 0,100% 0,96% 100%,0 96%);font-size:min(" + c.fontsize + "px,7.4vmin)";
		if (c.font === "Roboto Mono") tag.style.fontFamily = "'Roboto Mono',Consolas,monospace";
		tag.style[pos[0]] = "min(" + c.inset + "px,25vmin)";
		if (pos[1] !== "center") tag.style[pos[1]] = "calc(min(" + c.inset + "px,25vmin) + " + (pos[0] === "top" && pos[1] === "left" ? "16" : "2") + "vmin)";
	}
	SSO.addBroadcastFrames = function (register, loop, def) {
		var presets = [];
		register("cam-pirateair", "Pirate Air", { build: cameraGeometry, still: pirateShell, tag: pirateTag });
		register("cam-vesper", "Vesper stained glass", { build: cameraGeometry, still: vesperShell, tag: vesperTag });
		register("cam-palmpostcard", "Palm Run roadside marquee", { build: cameraGeometry, still: marqueeShell, frame: marqueeBulbs, fps: 9, tag: marqueeTag });
		register("cam-palmrun", "Palm Run motor inn", { build: cameraGeometry, still: motelShell, frame: motelLamps, fps: 12, tag: motelTag });
		register("cam-marshal", "Grid marshal", { build: cameraGeometry, still: marshalShell, frame: marshalMotion, fps: 16, tag: mountPlate });
		presets.push({
			name: "Grid marshal",
			tags: ["gaming", "pro", "esports"],
			thumbnail: "thumbs/frames/marshal.webp",
			motionPreview: true,
			values: {
				style: "cam-marshal",
				color: "ff643b",
				color2: "d2d9de",
				width: 9,
				radius: 14,
				inset: 9,
				tag: "Player one",
				tagbg: "151e27",
				tagfg: "ffffff",
				font: "Barlow Condensed",
				fontsize: 22
			}
		});
		register("cam-velvetfm", "Velvet FM", { build: cameraGeometry, still: tunerShell, frame: tunerMotion, fps: 15, tag: stationTag });
		presets.push({
			name: "Velvet FM",
			tags: ["retro", "analog", "cyber", "music"],
			thumbnail: "thumbs/frames/velvetfm.webp",
			motionPreview: true,
			values: {
				style: "cam-velvetfm",
				color: "ff9975",
				color2: "92e5d8",
				width: 8,
				radius: 17,
				inset: 9,
				tag: "After hours",
				tagbg: "172735",
				tagfg: "fff1d8",
				font: "Barlow Condensed",
				fontsize: 21
			}
		});
		register("cam-nightheron", "Night heron", {
			build: cameraGeometry,
			still: function (g, G, st, c) {
				marshShell(g, G, st, c, loop);
			},
			frame: marshMotion,
			fps: 15,
			tag: lacquerTag
		});
		presets.push({
			name: "Night heron",
			tags: ["elegant", "cozy", "botanical"],
			thumbnail: "thumbs/frames/nightheron.webp",
			motionPreview: true,
			values: {
				style: "cam-nightheron",
				color: "50776a",
				color2: "dcbf80",
				width: 7,
				radius: 8,
				inset: 8,
				tagpos: "bottom-center",
				tagbg: "1c3737",
				tagfg: "f9ead0",
				font: "Cinzel",
				fontsize: 19
			}
		});
		def.fields.splice(
			1,
			0,
			{
				key: "camtrim",
				label: "Frame layout",
				type: "select",
				group: "Style",
				default: "full",
				show: { style: ["cam-marshal", "cam-velvetfm", "cam-nightheron", "cam-palmrun", "cam-palmpostcard", "cam-vesper", "cam-pirateair"] },
				options: [
					["full", "Full surround"],
					["open", "Open sides"],
					["lower", "Lower rail"]
				]
			},
			{
				key: "camfreq",
				label: "FM dial (MHz)",
				type: "range",
				group: "Style",
				default: 96.4,
				min: 88,
				max: 108,
				step: 0.1,
				show: { style: "cam-velvetfm" }
			}
		);
		return presets;
	};
})();
