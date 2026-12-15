/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Corner decorations. Paint the cords and glass once. Only the light spilling out of the bulbs twinkles.
(function () {
	"use strict";
	if (!window.SSO || !SSO.corners) { return; }
	var CK = SSO.corners, K = SSO.kit, TAU = Math.PI * 2;
	var looks = [
		["classic", "Classic Christmas string lights", "christmas", "retro", ["#ff0827", "#ffb300", "#26daff", "#ff1631", "#91e800", "#ff9c00", "#305bff", "#37f4ec", "#ff173d", "#ffe1a2"]],
		["copper", "Warm Christmas fairy lights", "christmas", "cozy", ["#ffb045", "#ffe1a0"]],
		["ice", "Christmas icicle lights", "christmas", "elegant", ["#80c9ff", "#edfaff"]],
		["peppermint", "Peppermint Christmas lights", "christmas", "cute", ["#fc1131", "#fff1cf"]],
		["champagne", "New Year champagne lights", "newyear", "elegant", ["#ffb64a", "#ffdda1"]],
		["stars", "New Year gold star lights", "newyear", "elegant", ["#ffc450", "#fff1b1"]],
		["disco", "New Year disco lights", "newyear", "retro", ["#76eaff", "#dc85ff"]],
		["sparklers", "New Year sparkler lights", "newyear", "elegant", ["#ffc575", "#fff1da"]]
	];

	function oval(g, x, y, w, h, col, angle) {
		g.fillStyle = col; g.beginPath(); g.ellipse(x, y, w, h, angle || 0, 0, TAU); g.fill();
	}
	function line(g, x, y, u, v, w, col) {
		g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke();
	}
	function metal(g, r, col) {
		var gr = g.createLinearGradient(-r, 0, r, 0);
		gr.addColorStop(0, K.shade(col, 0.32)); gr.addColorStop(0.19, col);
		gr.addColorStop(0.32, K.shade(col, 1.55)); gr.addColorStop(0.43, col);
		gr.addColorStop(0.78, K.shade(col, 0.41)); gr.addColorStop(0.94, K.shade(col, 1.18));
		gr.addColorStop(1, K.shade(col, 0.5));
		return gr;
	}
	function socket(g, col) {
		g.fillStyle = metal(g, 0.55, col);
		K.rr(g, -0.48, -0.15, 0.96, 1.23, 0.13); g.fill();
		for (var j = -3; j <= 3; j++) { line(g, j * 0.12, 0.13, j * 0.12, 0.77, 0.04, "rgba(0,0,0,.36)"); }
		oval(g, 0, 1.04, 0.59, 0.18, "#0d1314");
		K.rr(g, -0.59, 0.83, 1.18, 0.24, 0.06); g.fillStyle = metal(g, 0.59, K.shade(col, 0.75)); g.fill();
	}
	// C9 lamps. The rounded shoulder narrows to a soft point. The pigment is deepest at the
	// edges of the glass, with a warm centre and two cooler reflections from the room.
	function c9(g, col) {
		g.save();
		g.beginPath(); g.moveTo(-0.45, 1);
		g.bezierCurveTo(-1.31, 1.7, -1.11, 2.98, -0.1, 4.09);
		g.quadraticCurveTo(0, 4.19, 0.1, 4.09);
		g.bezierCurveTo(1.11, 2.98, 1.31, 1.7, 0.45, 1); g.closePath();
		g.clip();
		var gr = g.createRadialGradient(-0.14, 2.05, 0.03, 0, 2.36, 1.82);
		gr.addColorStop(0, K.shade(col, 1.84)); gr.addColorStop(0.18, K.shade(col, 1.26));
		gr.addColorStop(0.42, col); gr.addColorStop(0.85, K.shade(col, 0.76)); gr.addColorStop(1, col);
		g.fillStyle = gr; g.fillRect(-1.2, 0.9, 2.4, 3.4);
		gr = g.createLinearGradient(-1, 0, 1, 0);
		gr.addColorStop(0, "rgba(255,255,242,.65)"); gr.addColorStop(0.11, "rgba(48,2,7,.24)");
		gr.addColorStop(0.34, "rgba(0,0,0,0)"); gr.addColorStop(0.58, "rgba(0,0,0,0)");
		gr.addColorStop(0.84, "rgba(21,2,10,.34)"); gr.addColorStop(1, "rgba(255,255,255,.48)");
		g.fillStyle = gr; g.fillRect(-1, 1, 2, 3.2);
		oval(g, 0, 1.12, 0.62, 0.16, "rgba(0,0,0,.35)");
		oval(g, -0.46, 1.9, 0.16, 0.33, "rgba(255,255,245,.48)", 0.44);
		oval(g, -0.33, 1.9, 0.12, 0.16, "#fffff4", 0.26);
		oval(g, 0.65, 1.93, 0.062, 0.27, "rgba(204,230,255,.65)", -0.23);
		g.beginPath(); g.moveTo(0.74, 2.4); g.quadraticCurveTo(0.79, 3.09, 0.09, 4.03);
		g.quadraticCurveTo(0.98, 3.03, 0.74, 2.4); g.fillStyle = "rgba(255,249,214,.55)"; g.fill();
		g.restore();
		socket(g, "#3a5751");
	}

	// Small pin lights have a permanent glass bead and a second, dimmable pool of light.
	function pin(g, lights, x, y, r, col) {
		oval(g, x, y, r, r, col);
		oval(g, x, y, r * 0.68, r * 0.68, "#ffffef");
		lights.push({ x: x, y: y, r: r * 5.7, col: col, a: 0.88 });
	}
	// Two strands of insulated wire twist around the same curve. The sockets follow its tangent.
	function cord(g, y, width, thickness, col, other) {
		for (var j = 0; j < 2; j++) {
			var base = j && other ? other : col;
			g.beginPath();
			for (var x = -3; x <= width + 8; x += 0.5) {
				g.lineTo(x, y(x) + Math.sin(x * 0.62) * thickness * (j ? 0.52 : -0.52));
			}
			g.lineWidth = thickness; g.strokeStyle = K.shade(base, 0.55); g.stroke();
			g.lineWidth = thickness * 0.48; g.strokeStyle = K.shade(base, 1.18); g.stroke();
		}
	}

	// Clear globes show the wire supports and the hot loop inside. The peppermint
	// version has an opaque glass shell with bands curving round the sphere.
	function globe(g, col, candy) {
		g.save(); g.translate(0, -1.4); g.scale(0.46, 0.46); socket(g, candy ? "#dbaf60" : "#73502a"); g.restore();
		g.save(); g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.clip();
		var gr = g.createRadialGradient(-0.1, -0.08, 0.03, 0, 0, 1);
		if (candy) {
			g.fillStyle = col; g.fill();
			g.strokeStyle = "#fff4db"; g.lineWidth = 0.29;
			for (var j = -2; j <= 2; j++) {
				g.beginPath(); g.moveTo(-1.2, j * 0.82 - 0.93);
				g.bezierCurveTo(-0.4, j * 0.82 + 0.46, 0.65, j * 0.82 - 0.24, 1.2, j * 0.82 + 0.92); g.stroke();
			}
			gr.addColorStop(0, "rgba(255,249,220,.35)"); gr.addColorStop(0.44, "rgba(99,0,4,0)");
			gr.addColorStop(0.88, "rgba(68,4,4,.46)"); gr.addColorStop(1, "rgba(255,243,202,.25)");
		} else {
			gr.addColorStop(0, K.rgba(K.shade(col, 1.5), 0.9)); gr.addColorStop(0.36, K.rgba(col, 0.54));
			gr.addColorStop(0.75, K.rgba(K.shade(col, 0.54), 0.24)); gr.addColorStop(0.91, K.rgba(col, 0.53));
			gr.addColorStop(0.97, K.rgba(K.shade(col, 1.7), 0.86)); gr.addColorStop(1, K.shade(col, 0.56));
		}
		g.fillStyle = gr; g.fillRect(-1, -1, 2, 2);
		if (!candy) {
			for (var side = -1; side <= 1; side += 2) {
				line(g, side * 0.09, -1, side * 0.28, -0.18, 0.037, "#8c4c1f");
				line(g, side * 0.13, -0.91, side * 0.09, -0.42, 0.044, "#fff6c9");
			}
			g.beginPath(); g.moveTo(-0.28, -0.18); g.bezierCurveTo(-0.17, 0.58, 0.17, 0.58, 0.28, -0.18);
			g.strokeStyle = col; g.lineWidth = 0.19; g.stroke();
			g.strokeStyle = "#ffffef"; g.lineWidth = 0.088; g.stroke();
		}
		oval(g, -0.49, -0.55, 0.13, 0.28, "rgba(255,255,251,.81)", 0.74);
		oval(g, -0.18, -0.74, 0.055, 0.09, "#fffeef", 0.45);
		oval(g, 0.73, 0.27, 0.055, 0.22, "rgba(255,255,251,.7)", 0.4);
		g.restore();
	}
	function crystal(g, x, y, r, col) {
		g.save(); g.translate(x, y); g.scale(r, r);
		g.beginPath(); g.moveTo(0, -1); g.lineTo(0.7, 0); g.lineTo(0, 2.8); g.lineTo(-0.7, 0); g.closePath();
		g.fillStyle = metal(g, 0.7, col); g.fill();
		g.beginPath(); g.moveTo(-0.7, 0); g.lineTo(0, 0.29); g.lineTo(0, 2.8);
		g.fillStyle = "rgba(245,255,255,.67)"; g.fill();
		line(g, 0.7, 0, 0, 2.8, 0.1, "#ecffff"); g.restore();
	}

	// Folded metal stars. Light catches the ridges, and shines out through
	// a row of pinholes along each fold.
	var tips = [];
	for (var k = 0; k < 10; k++) {
		var angle = k * TAU / 10, radius = k % 2 ? 0.45 : 1;
		tips.push([radius * Math.sin(angle), -radius * Math.cos(angle)]);
	}
	var star = {
		w: 2.1, h: 2.1, mat: "gold", smooth: 0, height: CK.h.poly(tips, 0.75, 0.46, true),
		paint: function (g, o) {
			g.beginPath();
			tips.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.closePath();
			g.fillStyle = o.col; g.fill();
		},
		over: function (g) {
			for (var i = 0; i < 5; i++) {
				line(g, 0, -0.18, 0, -0.91, 0.023, "rgba(255,255,217,.7)");
				oval(g, 0, -0.48, 0.048, 0.048, "#ffffd6");
				oval(g, 0, -0.68, 0.035, 0.035, "#ffffd6");
				g.rotate(TAU / 5);
			}
		}
	};

	// Project each row of little mirrors onto the visible hemisphere. The horizon
	// and the two banks of colour break up into reflections on neighbouring tiles.
	function mirrorBall(g, B, cols) {
		oval(g, 0, 0, 1, 1, "#171533");
		g.save(); g.rotate(B.r(-0.3, 0.3));
		var step = Math.PI / 13;
		for (var j = 0; j < 13; j++) {
			var top = j * step, bottom = top + step * 0.91;
			var n = Math.max(3, Math.round(13 * Math.sin(top + step / 2)));
			for (var i = 0; i < n; i++) {
				var a = (i / n - 0.5) * Math.PI, b = a + 0.91 * Math.PI / n;
				var x = Math.sin((a + b) / 2) * Math.sin(top + step / 2), y = -Math.cos(top + step / 2);
				var tint = cols[x * y < 0 ? 0 : 1], f = B.r(0.1, 0.82) + 0.28 * Math.cos(8 * y + x * 3);
				var col = K.mix("#171639", tint, Math.min(1, Math.max(0, f)));
				if (B.rnd() < 0.25 || Math.abs(y + 0.36) < 0.13) { col = K.mix(col, "#ffffff", B.r(0.3, 1)); }
				g.fillStyle = col;
				g.beginPath(); g.moveTo(Math.sin(a) * Math.sin(top), -Math.cos(top));
				g.lineTo(Math.sin(b) * Math.sin(top), -Math.cos(top));
				g.lineTo(Math.sin(b) * Math.sin(bottom), -Math.cos(bottom));
				g.lineTo(Math.sin(a) * Math.sin(bottom), -Math.cos(bottom)); g.closePath(); g.fill();
			}
		}
		g.restore();
		oval(g, -0.39, -0.37, 0.12, 0.12, "#ffffff");
		oval(g, 0.47, 0.26, 0.08, 0.08, "#fffaff");
	}

	// A spray of LEDs on fine bent brass stems.
	function sparkler(g, B, lights, x, y, r, col) {
		for (var i = 0; i < 30; i++) {
			var a = i * TAU / 30 + B.r(-0.07, 0.07), length = r * B.r(0.82, 1.07) * (i % 2 ? 1 : 0.67);
			var dx = Math.cos(a) * length, dy = Math.sin(a) * length, bend = B.r(-0.1, 0.1);
			g.strokeStyle = K.rgba(col, 0.83); g.lineWidth = r * 0.021;
			g.beginPath(); g.moveTo(x, y);
			g.quadraticCurveTo(x + dx * 0.5 - dy * bend, y + dy * 0.5 + dx * bend, x + dx, y + dy); g.stroke();
			pin(g, lights, x + dx, y + dy, r * B.r(0.043, 0.067), col);
		}
		pin(g, lights, x, y, r * 0.16, col);
	}

	function dust(B, u, w, cols, snow) {
		for (var i = 0; i < Math.round(B.drift * 3); i++) {
			var s = B.drifter(null, 5 * u, 5 * u, {
				from: [B.mrnd() * w, B.top ? -3 : 100 - 48 * u], by: [u * (B.mrnd() - 0.5) * 16, 55 * u],
				dur: 8 + B.mrnd() * 6, sway: 2 * u, tip: 55, flip: snow ? 1 : -1
			});
			if (!s || !s.g) { continue; }
			if (snow) { B.glow(s, 0, 0, 1.5 * u, "#ffffff", 0.8); }
			else { oval(s.g, 0, 0, 0.44 * u, 0.84 * u, cols[i % cols.length]); }
		}
	}

	function* decorate(B) {
		var look = B.look, info = looks.filter(function (l) { return l[0] === look; })[0];
		var cols = info[4], a = B.col(1, ""), b = B.col(2, "");
		if (a || b) { cols = [a || cols[0], b || cols[1]]; }
		// Leave a gap on narrow screens. Grow the available space with the Size
		// control so even the longest strand can still grow near the upper end.
		var reach = B.right ? 141 : 107, size = B.c.size;
		var maxWidth = B.env.host.clientWidth * (0.30 + 0.08 * size);
		var maxHeight = B.env.host.clientHeight * (0.26 + 0.20 * size);
		var fit = Math.min(1, maxWidth / (B.S * reach / 100), maxHeight / B.S);
		var w = reach * fit, u = (B.right ? 1.12 : 0.92) * fit;
		var s = B.canvas(null, -3, B.top ? -4 : 100 - 65 * u, w + 14, 65 * u + 8), g = s.g;
		if (!g) { return; }
		g.lineCap = "round"; g.lineJoin = "round";
		var lights = [], start = Math.floor(B.rnd() * cols.length), count, i, j, x, y, cy, col, r;
		function colour(i) { return cols[(start + i) % cols.length]; }
		function strand(length, depth, sag, thickness, col, other) {
			var wave = B.r(0, TAU);
			if (!B.top) { depth += 4; sag += 4; }
			function y(x) {
				var t = x / length, dy = depth * (1 - t) + 4 * sag * t * (1 - t) + 0.28 * Math.sin(x * 0.17 + wave);
				return B.top ? dy * u : 100 - dy * u;
			}
			cord(g, y, length, thickness * u, col, other);
			return y;
		}
		function fairy(length, depth, sag, wire, count, r) {
			var y = strand(length, depth, sag, 0.22, wire);
			for (var i = 0; i < count; i++) {
				var x = length * (i + B.r(0.32, 0.68)) / count;
				pin(g, lights, x, y(x), r * u * B.r(0.75, 1.2), colour(i));
			}
		}

		// At the bottom edge, end with a pin light if there is no room for a full pendant.
		function usePin(x, y, bottom, col) {
			if (B.top || bottom < 100 - u) { return false; }
			pin(g, lights, x, y, 0.59 * u, col);
			return true;
		}
		if (look === "classic") {
			for (var row = 0; row < 2; row++) {
				var length = row ? w : 0.74 * w;
				var wire = strand(length, row ? 34 : 16, row ? 10.8 : 5, row ? 0.5 : 0.42, "#19332a");
				r = (row ? 2.83 : 2.46) * u;
				count = row ? 11 : 9;
				for (i = 0; i < count; i++) {
					x = length * (i + B.r(0.44, 0.56)) / count; y = wire(x); col = colour(i + row * 3);
					var rot = 0.72 * Math.atan((wire(x + 1) - wire(x - 1)) / 2) + B.r(-0.12, 0.12);
					if (usePin(x, y, y + 4.15 * r, col)) { continue; }
					g.save(); g.translate(x, y); g.rotate(rot); g.scale(r, r); c9(g, col); g.restore();
					lights.push({ x: x - Math.sin(rot) * r * 2.16, y: y + Math.cos(rot) * r * 2.16, r: r * 3.15, col: col, a: 0.41 });
					if (i % 5 === 4) { yield; }
				}
			}
		} else if (look === "copper") {
			fairy(w, 17, 8, "#bf692e", 21, 0.53);
			fairy(w * 0.65, 26, 5, "#eca25a", 14, 0.67);
			fairy(w * 0.89, 32, 12, "#d8823a", 16, 0.78);
		} else if (look === "ice") {
			var iceWire = strand(w, B.top ? 18 : 42, 6, 0.32, "#92b3ce");
			for (i = 0; i < 16; i++) {
				x = w * (i + 0.5) / 16; y = iceWire(x);
				var n = B.pick([2, 3, 4]) + (i % 3 === 0 ? 2 : 0);
				if (!B.top) { n = Math.min(n, Math.floor(((100 - y) / u - 7) / 4.8)); }
				if (n < 1) { pin(g, lights, x, y, 0.6 * u, colour(i)); continue; }
				var end = y + u * (n * 4.8 + 1), dx = u * B.r(-1, 1);
				line(g, x, y, x + dx, end, 0.24 * u, "rgba(193,223,243,.8)");
				line(g, x + 0.18 * u, y, x + dx + 0.18 * u, end, 0.13 * u, "rgba(53,85,111,.65)");
				for (j = 0; j < n; j++) {
					pin(g, lights, x + dx * j / n, y + j * u * 4.8, B.r(0.45, 0.7) * u, colour(i + j));
				}
				crystal(g, x + dx, end, 1.64 * u, colour(i));
				lights.push({ x: x + dx, y: end, r: 5 * u, col: colour(i), a: 0.76 });
				if (i % 4 === 3) { yield; }
			}
		} else if (look === "champagne" || look === "peppermint") {
			var candy = look === "peppermint";
			fairy(w * 0.79, B.top ? 12 : 43, 4, candy ? "#aa1f24" : "#cb8d50", 17, 0.59);
			var cable = strand(w, 28, 9, 0.47, candy ? "#bb0e24" : "#191715", candy ? "#fffad5" : "");
			count = candy ? 10 : 8;
			for (i = 0; i < count; i++) {
				x = w * (i + 0.5) / count; y = cable(x); col = colour(i);
				r = u * (i % 2 ? 2.94 : 4.14) * (candy ? 0.88 : 1);
				var drop = (candy ? 0.6 : B.r(1, 4)) * u;
				cy = y + drop + r * 1.4;
				if (usePin(x, y, cy + r, col)) { continue; }
				line(g, x, y, x, y + drop, 0.53 * u, candy ? "#ae1724" : "#392c21");
				g.save(); g.translate(x, cy); g.scale(r, r); globe(g, col, candy); g.restore();
				lights.push({ x: x, y: cy, r: r * 2.8, col: col, a: candy ? 0.28 : 0.54 });
				if (i % 3 === 2) { yield; }
			}
		} else {
			var disco = look === "disco", stars = look === "stars";
			var chain = disco ? "#989eb5" : "#dbac61";
			if (disco || stars) { fairy(w * 0.8, B.top ? 12 : 46, 5, chain, 18, 0.62); }
			var main = strand(w, B.top ? 21 : 36, 7, 0.31, chain);
			count = stars ? 7 : 5;
			for (i = 0; i < count; i++) {
				x = w * (i + 0.52) / count; y = main(x); col = colour(i);
				r = (i % 2 ? 0.68 : 1) * u * (stars ? 6.5 : disco ? 6.2 : 9.4);
				if (i > 0) {
					for (j = 1; j <= 3; j++) {
						var px = x - j * w / (4 * count);
						pin(g, lights, px, main(px), (j === 2 ? 0.85 : 0.46) * u, colour(i + j));
					}
				}
				cy = y + r + u * (i % 2 ? 2.8 : B.r(7, 11));
				if (!B.top) { cy = Math.max(y + r + u, Math.min(cy, 100 - 1.25 * r)); }
				if (usePin(x, y, cy + 1.07 * r, col)) { continue; }
				if (stars) {
					var tilt = B.r(-0.09, 0.09);
					line(g, x, y, x + Math.sin(tilt) * r, cy - 0.95 * r, 0.23 * u, chain);
					yield* B.inst(s, star, x, cy, { s: r, col: col, rot: tilt });
					pin(g, lights, x, cy, 0.17 * r, col);
					B.glint(null, x + 0.47 * r, cy - 0.15 * r, 0.56 * r, col);
				} else if (disco) {
					line(g, x, y, x, cy - r, 0.23 * u, chain);
					oval(g, x, cy - r, r * 0.16, r * 0.09, "#dedff4");
					g.save(); g.translate(x, cy); g.scale(r, r); mirrorBall(g, B, cols); g.restore();
					lights.push({ x: x - r * 0.39, y: cy - r * 0.37, r: r * 1.12, col: col, a: 0.86 });
					B.glint(null, x - r * 0.39, cy - r * 0.37, r * 0.98, "#edfeff");
				} else {
					line(g, x, y, x, cy, 0.23 * u, chain);
					sparkler(g, B, lights, x, cy, r, col);
				}
				yield;
			}
		}
		B.twinkles(lights, { groups: 4, dur: 3.8 / (B.c.twinklespeed || 1), lo: Math.max(0.12, 1 - B.motion * 0.72) });
		if (B.motion && B.drift) { dust(B, u, w, cols, info[2] === "christmas"); }
	}

	CK.theme({
		id: "lights", name: "String lights", colours: ["Main lights", "Second lights"],
		looks: looks.map(function (l) { return [l[0], l[1]]; }),
		presets: looks.map(function (l) {
			return { name: l[1], look: l[0], tags: [l[2], l[3], "simple", "string lights"], values: { where: "top", drift: 0 } };
		}),
		top: decorate, bottom: decorate
	});
})();
