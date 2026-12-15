/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Transparent New Year show artwork. Scene coordinates are centred on an 800 x 560 stage.
   t is signed seconds from midnight. The ball, hands and signs follow it even if frames skip. */
(function () {
	"use strict";
	var K = SSO.kit, tau = K.TAU, sin = Math.sin, cos = Math.cos, abs = Math.abs;
	var white = "#ffffff", ink = "#0a1023", gold = "#ffd581", ice = "#97faff", pink = "#ff55aa";
	var sans = "Arial, sans-serif", serif = "Georgia, 'Times New Roman', serif", heavy = "Impact, 'Arial Black', sans-serif";
	SSO.midnightScene = function (g, look, palette) {
		var t, year, city, value, greeting, hit, accent = palette[0], rnd = K.seeded(look);
		var stars = [], towers = [], i;
		for (i = 0; i < 110; i++) { stars.push([rnd(), rnd(), rnd(), rnd()]); }
		for (i = 0; i < 48; i++) { towers.push([rnd(), rnd(), rnd()]); }

		function colour(grad, stops) {
			stops.forEach(function (s, i) { grad.addColorStop(i / (stops.length - 1), s); });
			return grad;
		}
		function vertical(y, h, stops) { return colour(g.createLinearGradient(0, y, 0, y + h), stops); }
		function metal(x, w) { return colour(g.createLinearGradient(x, 0, x + w, 0), ["#b66d37", "#fff6c2", "#e9a748", "#fff3bb", "#8e5127"]); }
		function stroke(c, w) { g.lineWidth = w || 1; g.strokeStyle = c; g.stroke(); }
		function fill(c) { g.fillStyle = c; g.fill(); }
		function box(x, y, w, h, r, c, edge, weight) {
			K.rr(g, x, y, w, h, r); if (c) { fill(c); } if (edge) { stroke(edge, weight); }
		}
		function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
		function disk(x, y, r, c, edge, weight) {
			g.beginPath(); g.arc(x, y, r, 0, tau);
			if (c) { fill(c); } if (edge) { stroke(edge, weight); }
		}
		function path(p, c, edge, weight) {
			g.beginPath(); g.moveTo(p[0], p[1]);
			for (var j = 2; j < p.length; j += 2) { g.lineTo(p[j], p[j + 1]); }
			if (c) { g.closePath(); fill(c); } if (edge) { stroke(edge, weight); }
		}
		function line(x, y, X, Y, c, w) { path([x, y, X, Y], null, c, w); }
		function glow(x, y, r, c, a) {
			g.save(); g.globalAlpha *= a; g.drawImage(K.glow(c, 128, 0.1), x - r, y - r, r * 2, r * 2); g.restore();
		}
		function gem(x, y, r, c) {
			path([x, y - r, x + r * 0.17, y - r * 0.18, x + r * 0.77, y, x + r * 0.17, y + r * 0.18, x, y + r, x - r * 0.17, y + r * 0.18, x - r * 0.77, y, x - r * 0.17, y - r * 0.18], c);
		}
		function sparkle(x, y, r, c) { glow(x, y, r * 2.8, c, 0.7); gem(x, y, r, white); }
		function mirror(fn) { for (var j = -1; j <= 1; j += 2) { g.save(); g.scale(j, 1); fn(j); g.restore(); } }
		function label(text, x, y, size, max, c, font, weight, outline) {
			g.font = (weight || 700) + " " + size + "px " + (font || sans);
			g.textAlign = "center"; g.textBaseline = "alphabetic";
			var b = g.measureText(text);
			y += ((b.actualBoundingBoxAscent || size * 0.71) - (b.actualBoundingBoxDescent || 0)) / 2;
			if (outline) { g.lineWidth = outline; g.strokeStyle = ink; g.strokeText(text, x, y, max); }
			g.fillStyle = c; g.fillText(text, x, y, max);
		}
		function number(x, y, h, w, c, font) {
			var f = t < 0 ? 1 - (t - Math.floor(t)) : 0;
			var fractional = value.indexOf(".") >= 0;
			var scale = 1 + (fractional ? 0 : 0.065 * Math.pow(f, 5)) + hit * 0.1;
			g.save(); g.translate(x, y); g.scale(scale, scale);
			if (fractional) {
				// Fixed cells prevent the fast digits from shifting the seconds. Keep
				// the fraction smaller, on the same baseline as the whole seconds.
				var split = value.indexOf("."), size = Math.min(h, w / (split * 0.62 + 1.53));
				var x0 = -size * (split * 0.62 + 1.53) / 2;
				for (var j = 0; j < value.length; j++) {
					var small = j >= split, cell = size * (j === split ? 0.21 : small ? 0.44 : 0.62);
					var x1 = x0 + cell / 2;
					if (value[j] === ".") { disk(x1, size * 0.3, size * 0.058, c, ink, 1.6); }
					else if (value[j] === ":") {
						disk(x1, size * 0.17, size * 0.06, c); disk(x1, -size * 0.13, size * 0.06, c);
					} else { label(value[j], x1, small ? size * 0.125 : 0, size * (small ? 0.66 : 1), cell, c, sans, 900, 3.4); }
					x0 += cell;
				}
			} else { label(value, 0, 0, value.length > 4 ? Math.min(h, w / 3) : h, w, c, font || heavy, font === serif ? 700 : 900, 4); }
			g.restore();
		}
		function ribbon(y, width, colour, background) {
			box(-width / 2, y - 22, width, 44, 22, background || ink, colour, 1.6);
			label(city, 0, y, 22, width - 52, white);
			mirror(function () { gem(width / 2 - 14, y, 7, colour); });
		}
		function dust(w, h, y, c) {
			stars.forEach(function (s, i) {
				var light = 0.55 + 0.45 * sin(s[2] * 60 + t * (1 + s[3]));
				var x = (s[0] - 0.5) * w, v = s[1] * h + y;
				if (i % 10) { disk(x, v, 0.5 + s[2] * 1.45, K.rgba(c, light)); }
				else { gem(x, v, 2 + light * 5, c); }
			});
		}
		// Orthographic projection of rotating glass facets or mirrored tiles. Reflections
		// change with the surface normal while the top and bottom foreshorten to a point.
		function ball(y, r, disco) {
			g.save(); g.translate(0, y);
			glow(0, 0, r * 1.9, disco ? pink : ice, 0.56);
			disk(0, 0, r + 1, "#142340", white, 2);
			var rows = disco ? 15 : 10, step = tau / (disco ? 32 : 20), spin = (t * 0.41) % step;
			function point(a, b) { return [r * cos(b) * sin(K.clamp(a, -tau / 4, tau / 4)), r * sin(b)]; }
			for (var j = 0; j < rows; j++) {
				var b = tau * (j / rows - 0.5) / 2, d = b + tau / (2 * rows);
				for (var a = -tau / 4 - 2 * step + spin; a < tau / 4; a += step) {
					if (a + step <= -tau / 4) { continue; }
					var p = point(a, b), q = point(a + step, b), u = point(a + step, d), v = point(a, d);
					var m = a + step / 2, glint = Math.pow(Math.max(0, cos(m * 5 + b * 2) * cos(b * 4 - 1)), 4);
					var shine = 0.55 + 0.24 * sin(m * 16 + j * 8) + glint + 0.24 * cos(b * 9);
					var base = disco ? (cos(m * 4 - b) > 0 ? pink : "#74e6ff") : (sin(m * 4 + b) > 0.45 ? "#ffd784" : "#82d8ff");
					var col = K.shade(base, 0.3 + shine);
					if (disco) { path(p.concat(q, u, v), col, "#190c39", 0.85); }
					else {
						var mid = point(m, (b + d) / 2);
						path(p.concat(q, mid), K.shade(base, shine + 0.88), "#ffffff99", 0.45);
						path(q.concat(u, mid), col);
						path(u.concat(v, mid), K.shade(base, shine * 0.8));
						path(v.concat(p, mid), K.shade(base, 1.32 - shine * 0.4));
					}
				}
			}
			disk(0, 0, r, colour(g.createRadialGradient(-r * 0.32, -r * 0.4, 1, 0, 0, r), ["#ffffffcb", "#ffffff00", "#170b3844", "#ffffff66"]));
			for (var f = 0; f < 6; f++) {
				var angle = f * 2.4 + t * 0.17;
				sparkle(cos(angle) * r * 0.75, sin(angle) * r * 0.75, 3 + Math.pow(0.5 + 0.5 * sin(t * 3 + f * 4), 4) * 19, white);
			}
			g.restore();
		}
		function skyline(base, height, dark, lit, ny) {
			towers.forEach(function (s, j) {
				var x = -333 + 14 * j, h = height * (0.12 + s[0] * 0.88) * (ny ? 0.42 + 0.58 * abs(sin(x * 0.008)) : 1);
				var w = 13 + Math.floor(s[1] * 13), top = base - h;
				rect(x, top, w, h, dark);
				if (s[2] > 0.7) { rect(x + 4, top - 6, w - 8, 7, dark); line(x + 7, top, x + 7, top - 16, dark, 2); }
				for (var k = 3; k < w - 2; k += 5) {
					for (var l = 5; l < h - 3; l += 8) {
						if (sin(k * 13 + l * 7 + j * 13) > 0.25) { rect(x + k, top + l, 2.1, 3.5, lit); }
					}
				}
			});
		}
		function drop(disco) {
			var stage = disco ? "#200832" : "#101931", trim = disco ? ice : metal(-260, 520);
			var y = -184 + 40 * K.ramp(-60, -10, t) + 98 * K.ramp(-10, 0, t);
			if (disco) {
				y = -175 + 127 * K.ramp(-15, 0, t);
				for (var i = -4; i <= 4; i++) {
					var x = i * 86 + sin(t * 1.2 + i) * 34;
					path([0, y, x - 39, 126, x + 39, 126], vertical(y, 126 - y, ["#eb39ff00", i % 2 ? "#ff48e58c" : "#62dcffa6"]));
				}
				mirror(function () {
					for (var j = 0; j < 14; j++) {
						var h = 4 + Math.round(9 + 6 * sin(t * 3 + j * 0.4) + 3 * sin(j * 3 - t * 8));
						for (var k = 0; k < h; k++) { box(153 + j * 14, 112 - k * 9, 11, 6.5, 2, K.mix(ice, pink, k / 22)); }
					}
				});
			} else {
				skyline(134, 152, stage, "#ffc56b", true);
				mirror(function () {
					for (var j = 0; j < 5; j++) {
						var x = 174 + 5 * j, top = 13 - 21 * j;
						rect(x, top, 66 - 10 * j, 106 + 21 * j, stage);
						line(x, top, x + 66 - j * 10, top, gold, 1.8);
						line(x, top, x, 78, gold, 1);
					}
					for (var k = 0; k < 5; k++) { rect(200 + k * 4, -62, 2, 95, "#a7e9ff"); }
					line(207, -68, 207, -126, gold, 3); sparkle(207, -126, 7, gold);
				});
			}
			dust(568, 184, -204, disco ? ice : gold);
			rect(-6, -244, 12, 300, disco ? "#232140" : metal(-6, 12));
			disk(0, -244, 10, stage, trim, 2); sparkle(0, -244, 13, disco ? ice : gold);
			for (var n = 0; n < 24; n++) { disk(0, -241 + n * 12, 2, white); }
			ball(y, disco ? 70 : 66, disco);
			box(-250, 31, 500, 152, disco ? 48 : 12, stage, trim, 6);
			box(-241, 40, 482, 134, disco ? 42 : 8, vertical(40, 134, [disco ? "#622677" : "#2f4269", stage, "#0b0d20"]), disco ? pink : gold, 1.6);
			for (var j = 0; j < 18; j++) {
				var x = (j - 8.5) * 24, c = disco ? (j % 2 ? ice : pink) : gold;
				for (var k = 0; k < 2; k++) {
					var v = 49 + k * 116;
					disk(x, v, 2.3, c); if (sin(t * 4 - j) > 0.55) { glow(x, v, 11, c, 1); }
				}
			}
			number(0, 107, 102, 388, vertical(-42, 86, [white, white, disco ? "#ed97ff" : gold]));
			if (value.length < 3) {
				mirror(function () {
					for (var m = 0; m < 3; m++) {
						var sx = 124 + 27 * m;
						if (disco) { path([sx, 88, sx - 15, 107, sx, 126], null, m % 2 ? ice : pink, 5); }
						else { gem(sx, 107, m === 1 ? 20 : 11, gold); }
					}
				});
			}
			ribbon(195, 382, accent);
			if (t >= 0) { box(-171, -8, 342, 43, 11, accent); label(greeting, 0, 14, 24, 309, ink); }
		}

		function mountains(base, offset, c, snow) {
			var p = [-380, 270];
			for (var x = -380; x <= 380; x += 4) {
				var y = base - abs(x) * 0.25 + K.fbm2(x * 0.016 + offset, offset, 5) * 94;
				p.push(x, y);
			}
			p.push(380, 270); path(p, c);
			if (snow) {
				for (var j = 2; j < p.length - 4; j += 2) {
					var w = Math.max(0, (base + 29 - p[j + 1]) * (0.35 + 0.27 * sin(j * 9)));
					if (w > 0) { path([p[j], p[j + 1], p[j + 2], p[j + 3], p[j] - w * 0.8, p[j + 1] + w], "#cbebff99"); }
				}
			}
		}
		function bridge() {
			var tower = "#102035";
			for (var i = 0; i < 2; i++) {
				var x = 172 + i * 133;
				rect(x - 4, -15 - i * 21, 8, 158 + i * 21, tower);
				rect(x - 1, -15 - i * 21, 2, 147 + i * 21, "#c0e7ed");
				sparkle(x, -18 - i * 21, 5, "#ff7149");
			}
			for (var k = 60; k < 355; k += 4) {
				var f = (k - 172) / 133, d = f - Math.floor(f);
				var y = -8 - f * 21 + 284 * d * (1 - d);
				line(k, y, k, 93, "#152843", 1);
				disk(k, y, 1.4, white);
			}
			rect(54, 90, 310, 9, tower);
			line(54, 91, 355, 91, gold, 2.3);
			for (var j = -245; j < -42; j += 26) {
				path([j, 127, j + 2, 95 - abs(j % 3) * 14, j + 27, 127], "#fae8d2", "#a6efff", 1.8);
			}
		}
		function lantern(x, y, f) {
			g.save(); g.translate(x, y); g.scale(f, f); g.rotate(0.08 * sin(t * 1.75 + x));
			line(0, 0, 0, 32, "#b13f2e", 4);
			glow(0, 0, 61, "#ff7b38", 0.86);
			box(-19, -25, 38, 50, 18, colour(g.createLinearGradient(-19, 0, 19, 0), ["#aa2532", "#ff7338", "#ffdd73", "#ff7338", "#b32437"]), "#5f192a", 1.5);
			for (var j = -3; j < 4; j++) { line(-17, j * 5, 17, j * 5, "#aa382885", 1.2); }
			for (var i = -1; i <= 1; i += 2) { box(-10, i * 24 - 3, 20, 6, 2, "#2f1528", gold); }
			g.restore();
		}
		function panorama() {
			var north = look === "aurora", japan = look === "lantern";
			var sky = north ? ["#0d1332", "#163566", "#48b8b5", "#ffc3b7"] : japan ? ["#1b0e2d", "#662443", "#fd7b49", "#ffd293"] : ["#0c1741", "#283f79", "#ee8676", "#ffc994"];
			// Arched glass opening with a broad waterline, fading reflections and a dark lip.
			g.save(); g.beginPath(); g.moveTo(-336, 153); g.lineTo(-336, 72);
			g.bezierCurveTo(-336, -302, 336, -302, 336, 72); g.lineTo(336, 153);
			g.quadraticCurveTo(0, 238, -336, 153); g.closePath(); fill(vertical(-220, 369, sky)); stroke(ink, 9); stroke(accent, 3); g.clip();
			dust(670, 261, -220, white);
			if (north) {
				for (var j = -336; j < 336; j += 3) {
					var y = -74 + sin(j * 0.016 + t * 0.32) * 46 + 14 * cos(j * 0.046 - t * 0.5);
					var a = 0.5 + 0.5 * sin(j * 0.08 + t);
					rect(j, y - 155, 3.1, 158, vertical(y - 155, 158, ["#6b7dff00", "#68fccc33", K.rgba("#51ffb6", 0.46 + a * 0.39), "#5efad100"]));
				}
			}
			glow(japan ? 202 : -175, japan ? -51 : -88, 83, "#ffdb93", 0.62);
			disk(japan ? 202 : -175, japan ? -51 : -88, japan ? 17 : 27, "#fff1c8");
			mountains(6, 39, north ? "#5362a1" : japan ? "#974760" : "#5d5884", !japan);
			mountains(58, 202, north ? "#17335c" : japan ? "#5e2647" : "#243962", false);
			if (japan) {
				for (var j = 0; j < 4; j++) {
					var v = 99 - j * 38, w = 57 - j * 6;
					rect(-224 - w * 0.63, v - 21, w * 1.26, 43, "#20142b");
					for (var l = -2; l <= 2; l++) { rect(-226 + l * 10, v - 9, 6, 13, gold); }
					path([-224 - w, v - 25, -224 - w * 0.55, v - 29, -224, v - 48, -224 + w * 0.55, v - 29, -224 + w, v - 25, -224 + w * 0.76, v - 14, -224 - w * 0.76, v - 14], "#190e27", "#ff9465", 1.4);
				}
				line(-224, -65, -224, -103, ink, 3);
				rect(179, -3, 12, 132, "#45172a"); rect(269, -3, 12, 132, "#45172a");
				rect(160, 16, 140, 9, "#441429");
				path([144, -26, 166, -18, 298, -18, 316, -26, 307, -6, 155, -6], "#30122a", "#ffa563", 2);
				line(228, 22, 228, 35, ink, 2); lantern(228, 45, 0.63);
			} else if (north) {
				for (var k = 0; k < 40; k++) {
					var x = -346 + k * 18, h = (0.3 + stars[k][1] * 0.8) * abs(x) * 0.6 + 16;
					for (var f = 1; f < 6; f++) {
						var side = h * (0.06 + f * 0.026), level = 127 - h * (1 - f * 0.145);
						path([x, level - h * 0.27, x + side, level + 14, x + 1, level + 8, x - side, level + 14], "#071a32");
						line(x, level - h * 0.27, x - side, level + 14, "#caeaff", 1.2);
					}
				}
			} else { skyline(132, 101, "#12203f", "#ffe1a7", false); bridge(); }
			rect(-339, 123, 678, 84, vertical(123, 84, [north ? "#6bc4ce" : "#2c3561", ink]));
			stars.forEach(function (s, i) {
				var v = s[1] * 58;
				rect((s[0] - 0.5) * 680 + sin(t * 2 + i) * 6, 126 + v, 6 + s[2] * 18, 1.3, K.rgba(i % 3 ? accent : white, (1 - v / 58) * 0.76));
			});
			g.restore();
			if (japan) {
				mirror(function () {
					g.beginPath(); g.moveTo(67, -202); g.quadraticCurveTo(207, -105, 334, -162); stroke("#34172d", 4);
					[0.26, 0.49, 0.71, 0.93].forEach(function (f, j) {
						var x = 67 + 280 * f - 13 * f * f, y = -202 + 194 * f - 154 * f * f;
						var scale = 0.68 + j * 0.28;
						line(x, y, x, y + 16, ink, 2); lantern(x, y + 13 + 22 * scale, scale);
					});
				});
			}
			if (north) {
				stars.forEach(function (s, i) {
					var x = s[0] * 655 - 327;
					if (abs(x) > 145) { disk(x + 9 * sin(t + i), ((s[1] * 325 + t * (12 + s[3] * 24)) % 325 + 325) % 325 - 150, 0.7 + s[2] * 1.6, white); }
				});
			}
			label(t < 0 ? String(year) : greeting, 0, -122, 26, 248, white, sans, 800, 5);
			number(0, -19, 148, 345, vertical(-90, 142, [white, white, accent]), japan ? serif : heavy);
			ribbon(136, 346, accent);
		}

		// A brass station dial with independently swept hands.
		function dial() {
			var brass = metal(-220, 440);
			mirror(function () {
				for (var i = 0; i < 6; i++) {
					var y = -83 + i * 26, x = 347 - i * 16;
					path([136, y, x, y, x - 21, y + 20, 136, y + 20], ink, brass, 2);
					line(190, y + 10, x - 25, y + 10, gold);
				}
			});
			disk(0, -19, 222, brass, "#221624", 5);
			g.save(); g.translate(0, -19);
			disk(0, 0, 212, vertical(-200, 400, ["#183149", ink, "#1c2535"]), gold, 2);
			disk(0, 0, 161, null, brass, 1.4);
			for (var i = 0; i < 60; i++) {
				var a = i * tau / 60;
				g.save(); g.rotate(a); line(0, -206, 0, i % 5 ? -197 : -192, gold, i % 5 ? 1.5 : 4); g.restore();
				if (!(i % 5)) { label(String(i ? i / 5 : 12), 178 * sin(a), -178 * cos(a), 24, 34, "#fff0c2", serif); }
			}
			for (var j = 0; j < 72; j++) {
				g.save(); g.rotate(j * tau / 72); line(0, 37, 0, 155, "#ffd47024", 1); g.restore();
			}
			[43200, 3600, 60].forEach(function (period, i) {
				var h = [84, 124, 154][i], w = [9, 6, 2][i];
				g.save(); g.rotate(t * tau / period);
				path([0, 26, -w, -h * 0.74, 0, -h, w, -h * 0.74], i === 2 ? "#ff7865" : gold, i === 2 ? "#ff9d80" : white, 1);
				g.restore();
			});
			disk(0, 0, 12, gold, ink, 2); disk(0, 0, 6, "#b9432a");
			number(0, 65, 88, 212, "#fff2c8", serif);
			g.restore();
			ribbon(191, 376, gold);
			if (t >= 0) { box(-132, 90, 264, 33, 4, brass); label(greeting, 0, 107, 21, 242, ink, serif); }
			sparkle(149 * cos(t * 0.37), -19 + 149 * sin(t * 0.37), 9, gold);
		}

		function wing(x, y) {
			g.save(); g.translate(x, y); g.rotate(-0.48);
			path([-25, -2, -19, -2, -24, -12, -20, -12, -11, -3, -2, -3, -11, -22, -5, -22, 8, -4, 20, -4, 26, 0, 20, 4, 8, 4, -5, 22, -11, 22, -2, 3, -11, 3, -20, 12, -24, 12, -19, 2, -25, 2], ink);
			g.restore();
		}
		function flap() {
			var z = "#ffc051";
			mirror(function () { box(241, -197, 17, 106, 3, "#242831", "#59606a", 2); rect(245, -195, 3, 68, "#848d98"); });
			box(-337, -142, 674, 314, 19, "#131721", "#4a535d", 6);
			box(-325, -130, 650, 66, 9, z);
			wing(-276, -98);
			label(city, 14, -97, 33, 486, ink, sans, 900);
			var str = value;
			if (t < 0 && value.length === 1) { str = "0" + value; }
			var w = Math.min(119, 609 / str.length), p = Math.min(1, (t - Math.floor(t)) * 5.8);
			var prior = t < 0 ? SSO.pad(Math.ceil(-t) + 1) : "0000";
			for (var j = 0; j < str.length; j++) {
				var x = (j - (str.length - 1) / 2) * w;
				var flip = t < 0 && str.indexOf(".") < 0 && str.length === prior.length && str[j] !== prior[j] && p < 1;
				box(x - w / 2 + 1, -49, w - 2, 146, 7, "#06090f");
				for (var side = 0; side < 2; side++) {
					g.save(); g.beginPath(); g.rect(x - w / 2, side ? 24 : -48, w, 72); g.clip();
					box(x - w / 2 + 4, -46, w - 8, 139, 7, side ? "#2a313c" : vertical(-46, 70, ["#525b6a", "#353e4c"]));
					if (str[j] === "." || str[j] === ":") {
						if (side || str[j] === ":") { disk(x, side ? 61 : -13, 9, "#f3f2e6"); }
					} else { label(flip && side ? prior[j] : str[j], x, 22, 130, w - 16, "#f3f2e6", heavy, 900); }
					g.restore();
				}
				if (flip) {
					var angle = cos(p * Math.PI);
					g.save(); g.translate(x, 24); g.scale(1, abs(angle));
					g.beginPath(); g.rect(-w / 2 + 4, angle > 0 ? -70 : 0, w - 8, 70); g.clip();
					rect(-w / 2, -70, w, 140, angle > 0 ? "#495462" : "#272e39");
					label(angle > 0 ? prior[j] : str[j], 0, -2, 130, w - 16, white, heavy, 900);
					g.restore();
				}
				rect(x - w / 2 + 3, 22, w - 6, 3, "#06090fd4");
			}
			for (var k = 0; k < 3; k++) { disk(-299 + k * 16, 135, 4.5, k === Math.floor(t * 4 + 2400) % 3 ? white : z); }
			label(t < 0 ? "ARRIVING  /  " + year : greeting, 0, 134, 24, 427, z);
			for (var code = 0; code < 6; code++) { rect(264 + 8 * code, 124, code % 2 ? 2 : 5, 22, "#a4adbc"); }
		}
		function arcade() {
			var cyan = "#39fbdc", plum = "#251340";
			var y = Math.round((-172 + 115 * K.ramp(-10, 0, t)) / 3) * 3;
			dust(564, 216, -208, gold);
			mirror(function () {
				for (var k = 0; k < 5; k++) {
					var x = 150 + k * 36, h = 64 + (4 - k) * 26;
					rect(x, 88 - h, 36, h, plum);
					rect(x, 88 - h, 35, 7, cyan); rect(x + 5, 97 - h, 23, 6, "#187fa6");
					for (var j = 0; j < 4; j++) { rect(x + 9, 106 - h + j * 9, 17, 4, "#693386"); }
				}
				for (var n = 0; n < 3; n++) {
					var a = 76 + n * 52, b = Math.round(-93 - n * 25 + 11 * sin(t * 3 + n));
					rect(a - 5, b - 16, 10, 32, "#fe5782"); rect(a - 16, b - 5, 32, 10, "#fe5782"); rect(a - 5, b - 5, 10, 10, white);
				}
			});
			g.save(); g.translate(0, y); g.scale(0.32 + 0.68 * abs(cos(Math.min(0, t) * 2)), 1);
			for (var j = -7; j <= 7; j++) {
				var w = Math.round(Math.sqrt(58 - j * j)) * 9;
				rect(-w, j * 9 - 4, w * 2, 9.5, plum);
				if (abs(j) < 7) { rect(-w + 8, j * 9 - 4, w * 2 - 16, 9.5, j < -4 ? "#fff68d" : "#ffad17"); }
				if (abs(j) < 6) { rect(-w + 19, j * 9 - 4, w * 2 - 38, 9.5, "#e46917"); }
			}
			["0001000", "0011100", "1111111", "0111110", "0111110", "0100010"].forEach(function (row, j) {
				row.split("").forEach(function (cell, k) { if (cell === "1") { rect((k - 3.5) * 9, (j - 3) * 9, 9, 9, "#fff9a2"); } });
			});
			g.restore();
			rect(-248, 21, 496, 179, plum); rect(-256, 36, 512, 149, plum);
			rect(-237, 29, 474, 6, "#ff497e"); rect(-237, 145, 474, 6, cyan);
			for (var n = -225; n <= 225; n += 18) { rect(n, 187, 9, 6, n % 4 === 1 ? pink : "#7044ad"); }
			var pixels = {
				"0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14], "2": [14, 17, 1, 6, 8, 16, 31],
				"3": [30, 1, 1, 14, 1, 1, 30], "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 16, 30, 1, 1, 30],
				"6": [6, 8, 16, 30, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8], "8": [14, 17, 17, 14, 17, 17, 14],
				"9": [14, 17, 17, 15, 1, 2, 12], ".": [0, 0, 0, 0, 0, 0, 4], ":": [0, 4, 4, 0, 4, 4, 0]
			};
			var size = Math.min(13, 437 / (6 * value.length - 1));
			value.split("").forEach(function (digit, n) {
				pixels[digit].forEach(function (bits, row) {
					for (var bit = 0; bit < 5; bit++) {
						if (!(bits & (16 >> bit))) { continue; }
						var x = size * (6 * n + bit - (6 * value.length - 1) / 2), y = 87 + size * (row - 3.5);
						rect(x, y + 5, size + 0.2, size + 0.2, "#be3169");
						rect(x, y, size + 0.2, size + 0.2, row < 3 ? "#fffddb" : "#ffda4b");
					}
				});
			});
			label(t < 0 ? city : greeting, 0, 170, 24, 427, white, "Consolas, monospace");
			if (t >= 0) { ribbon(223, 328, cyan, plum); }
		}

		function neon() {
			glow(0, -30, 246, pink, 0.65);
			g.save(); disk(0, -46, 163, vertical(-211, 314, ["#ffe880", "#ff704c", "#fa209d", "#5b1bc6"])); g.clip();
			for (var i = 0; i < 14; i++) {
				var y = -62 + i * 14 + (t - Math.floor(t)) * 14;
				rect(-164, y, 328, i * 0.8 + 1, "#2a1049");
			}
			g.restore();
			mirror(function (side) {
				g.save(); g.translate(242, 65); g.scale(side < 0 ? 1 : 0.82, side < 0 ? 1 : 0.82);
				path([0, 0, -2, -90, 17, -171, 24, -171, 10, -90, 19, 0], "#1c0736", pink, 2);
				g.translate(21, -169);
				mirror(function (dir) {
					[-1.12, -0.55, -0.1, 0.5].forEach(function (a, j) {
						g.save(); g.rotate(a + 0.07 * dir + sin(t * 1.45 + j) * 0.039);
						var r = j === 2 ? 1.15 : j === 1 ? 0.96 : 0.77;
						g.scale(r, r); g.beginPath(); g.moveTo(0, 0);
						g.bezierCurveTo(29, -43, 86, -31, 101, 31);
						for (var k = 8; k > 0; k--) {
							var y = k * (k - 6) * 1.15 + 8;
							g.lineTo(k * 11, y); g.lineTo(k * 11 - 6, y - 11);
						}
						g.closePath(); fill("#240b44"); stroke("#fe53bd", 1.85); g.restore();
					});
				});
				g.restore();
			});
			path([-251, 51, 251, 51, 357, 174, -357, 174], vertical(50, 127, ["#622891", "#210d44"]), ice, 2);
			for (var x = -9; x <= 9; x++) { line(x * 17, 51, x * 39, 174, "#be72f8", 1.7); }
			for (var j = 0; j < 8; j++) {
				var v = Math.pow((j + t - Math.floor(t)) / 8, 2);
				line(-251 - v * 106, 51 + 123 * v, 251 + v * 106, 51 + 123 * v, ice, 1.5);
			}
			g.save(); g.transform(1, 0, -0.16, 1, 0, 0);
			number(0, -15, 159, 396, vertical(-76, 123, [white, "#78f4ff", "#141243", "#ee4fae", white]));
			g.restore();
			ribbon(128, 382, pink, "#250d44");
			if (t >= 0) { label(greeting, 0, -120, 31, 317, white, sans, 900, 6); }
		}

		function stadium() {
			var lime = accent;
			g.save(); g.transform(1, 0, -0.16, 1, 0, 0);
			for (var i = 0; i < 3; i++) {
				var x = -341 - i * 14 - sin(t * tau) * 6;
				rect(x, -73, 7, 154, K.rgba(lime, 1 - i * 0.3));
				rect(-x, -73, 7, 154, K.rgba(lime, 1 - i * 0.3));
			}
			rect(-324, -90, 648, 190, "#050a14"); rect(-319, -85, 638, 180, vertical(-85, 180, ["#203140", "#0d1423"]));
			for (var j = 0; j < 16; j++) {
				var active = j < Math.ceil(16 * K.ramp(-60, 0, t));
				rect(-309 + j * 39, 72, 33, 12, active ? lime : "#485871");
			}
			rect(-261, -143, 522, 59, lime);
			label(city, 0, -114, 32, 475, ink, sans, 900);
			rect(-193, 97, 386, 54, "#101826");
			label(t >= 0 ? greeting : "COUNTDOWN   /   " + year, 0, 124, 24, 355, white, sans, 800);
			for (var k = 0; k < 5; k++) {
				rect(214 + k * 16, 108, 10, 28, lime); rect(-222 - k * 16, 108, 10, 28, lime);
			}
			g.restore();
			number(0, -6, 144, 570, white, heavy);
		}

		// Four dots per hex digit, sampled from the Studio map (thirdparty/world-110m.json).
		var land = [
				"00000000000000000000", "00000efff10000020000", "0002c6eff00008081000",
				"000e4f0f700001bff930", "1ffffb3e100fffffffff", "0ffff00600cfffffffff",
				"00cff850088cffffff01", "000ffbf004cfffffff80", "000fff7000ffffffff10",
				"000eff7000776ffff700", "000eff00085bffff7100", "000eff000060efff7800",
				"0008f3000cf2fffff200", "000874000effffff7000", "000064000efff3ff3000",
				"0000c9000effd16e8000", "000002000eff702c1000", "000000700cfff0440100",
				"000008f100cf70004000", "000008f1008f30086000", "00000cff008f10080850",
				"000008ff108f10004120", "000000ff008fb0000600", "000000ef008f50000f10",
				"000000e7000f4000cf30", "000000e3000f0000cf70", "000000e100060000cf30",
				"000000f0000000000830", "00000070000000000008", "00000030000000000004",
				"00000010000000000000", "00000030000000000000", "00000000000000000000",
				"00000000000000000000", "000000200000838fff10", "000040500cfffffffff7",
				"00ffff10cffffffffff1", "08ffff10effffffffff0", "f7ffffffffffffffffff"
		];
		function orbit() {
			g.save(); g.rotate(-0.34);
			g.beginPath(); g.ellipse(0, 0, 334, 94, 0, 0, tau); stroke("#84c7ff", 2);
			dust(610, 302, -150, white);
			glow(110, -120, 167, "#ff9a4d", 0.97);
			glow(0, 0, 268, "#407cff", 0.8);
			disk(0, 0, 185, colour(g.createRadialGradient(97, -148, 2, 0, 0, 185), ["#fdcb96", "#3b94d8", "#0e3671", "#080f2a"]), "#c5eeff", 3);
			g.save(); g.clip();
			for (var j = -19; j <= 19; j++) {
				var b = j * tau / 80, w = cos(b) * 184, y = sin(b) * 184;
				if (j % 4 === 0) { line(-w, y, w, y, "#88ccff54"); }
				for (var k = 0; k < 80; k++) {
					var a = (k - 40) * tau / 80 + t * 0.084 - 0.29;
					if (cos(a) <= 0 || !(parseInt(land[j + 19][k >> 2], 16) & (1 << (k % 4)))) { continue; }
					disk(w * sin(a), y, 1.5 + cos(a) * cos(b) * 2.5, "#8beaffaa");
				}
			}
			for (var l = -5; l <= 5; l++) {
				g.beginPath(); g.ellipse(0, 0, abs(184 * sin(l * 0.3 + t * 0.084)) + 1, 184, 0, 0, tau); stroke("#99e6ff35", 1);
			}
			g.restore();
			g.beginPath(); g.ellipse(0, 0, 334, 94, 0, 0, Math.PI); stroke("#b8d6ff", 1.7);
			var a = t * 0.68 + 0.9;
			sparkle(334 * cos(a), 94 * sin(a), 14, white);
			sparkle(105, -151, 25, "#ffdbac");
			g.restore();
			number(0, -26, 132, 317, white, sans);
			ribbon(128, 348, ice);
			if (t >= 0) { label(greeting, 0, -115, 24, 260, white, sans, 800, 5); }
		}
		function toast() {
			var clink = K.smooth(-0.86, 0, t) * (1 - K.smooth(0.12, 1.14, t));
			mirror(function () {
				g.save(); g.translate(258 - clink * 126, 113); g.rotate(-0.21 - 0.145 * clink + sin(t * 1.46) * 0.027);
				var glass = colour(g.createLinearGradient(-42, 0, 42, 0), ["#ffc388c9", "#fff9eecc", "#b9755b5e", "#fff6d070", "#ffffffed"]);
				box(-47, -6, 94, 10, 6, glass, "#fff4df", 2);
				rect(-5, -110, 10, 105, glass);
				g.beginPath(); g.moveTo(-40, -267); g.bezierCurveTo(-42, -172, -35, -117, 0, -95);
				g.bezierCurveTo(35, -117, 42, -172, 40, -267); g.closePath(); fill(glass); stroke("#fff9e6", 2.5);
				g.save(); g.clip(); g.translate(0, -224 + 3 * sin(3 * t)); g.rotate(0.23 + 0.17 * clink);
				rect(-70, 0, 140, 152, vertical(0, 148, ["#ffe58f", "#efa030", "#c26620"]));
				line(-60, 2, 60, 2, "#fff0bc", 4);
				for (var j = 0; j < 42; j++) {
					var v = ((stars[j][1] * 146 - t * (22 + 39 * stars[j][2])) % 146 + 146) % 146;
					disk(stars[j][0] * 90 - 32, v, 1 + stars[j][2] * 2, "#fffae9cb");
				}
				g.restore();
				g.beginPath(); g.moveTo(-32, -254); g.quadraticCurveTo(-31, -138, -12, -126); stroke("#ffffffd1", 4);
				g.beginPath(); g.ellipse(0, -266, 40, 7, 0, 0, tau); stroke(white, 2.5);
				g.restore();
			});
			dust(662, 259, -201, "#ffe6a7");
			if (clink > 0) { sparkle(0, -120, clink * 34, gold); }
			box(-174, -75, 348, 167, 80, "#31192af5", metal(-170, 340), 3);
			number(0, 7, 119, 293, vertical(-57, 125, ["#fffadc", "#ffeaad", "#ebb05b"]), serif);
			ribbon(160, 368, gold, "#30182b");
			if (t >= 0) { label(greeting, 0, -188, 36, 362, "#fff3d4", serif, 700, 5); }
		}

		function names(event, time) {
			var list = event.names;
			if (list.length > 3 || list.join(" ").length > 28) {
				return list[((Math.floor(time / 3000) % list.length) + list.length) % list.length].toUpperCase();
			}
			return list.join("  +  ").toUpperCase();
		}
		function show(W, H, seconds, event, digits, message, opacity, size) {
			t = seconds; year = event.year; city = names(event, t * 1000);
			greeting = message.toUpperCase(); value = t >= 0 ? String(year) : digits;
			hit = t < 0 ? 0 : Math.exp(-5 * t) * sin(10 * t);
			var s = Math.min(W / 800, H / 570) * (0.9 + 0.1 * opacity) * (size || 1);
			g.save(); g.translate(W / 2, H / 2); g.scale(s, s); g.lineJoin = "round"; g.lineCap = "round";
			switch (look) {
				case "crystal": case "disco": drop(look === "disco"); break;
				case "arcade": arcade(); break;
				case "harbour": case "lantern": case "aurora": panorama(); break;
				case "deco": dial(); break;
				case "flap": flap(); break;
				case "neon": neon(); break;
				case "stadium": stadium(); break;
				case "orbit": orbit(); break;
				case "toast": toast(); break;
			}
			g.restore();
		}
		function panel(W, H, now, events, clock, c) {
			var w = c.ms ? 539 : 468, h = 50 + events.length * 49;
			var s = Math.min(W * (W > H ? 0.37 : 0.88) / w, H / 775);
			var gap = Math.min(W, H) * 0.038;
			s = Math.min(s * (c.clocksize || 1), (W - gap * 2) / w, (H - gap * 2) / h);
			var x = c.corner[1] === "r" ? W - w * s - gap : gap, top = c.corner[0] === "b" ? H - h * s - gap : gap;
			g.save(); g.translate(x, top); g.scale(s, s);
			box(0, 0, w, h, 15, "#070f20ef", "#ffffff40", 1);
			gem(25, 23, 11, accent);
			label("MIDNIGHT   /   " + events[0].year, 123, 23, 17, 158, accent, sans, 800);
			line(220, 23, w - 18, 23, K.rgba(accent, 0.45), 1.2);
			events.forEach(function (e, i) {
				var y = 66 + i * 49, ms = e.time - now;
				if (!i) { box(8, y - 22, w - 16, 44, 9, K.rgba(accent, 0.15)); }
				var textColor = i ? "#dee8f7" : white;
				if (e.names.length === 3) {
					label(e.names.slice(0, 2).join(" + ").toUpperCase(), 121, y - 9, 17, 200, textColor);
					label(e.names[2].toUpperCase(), 121, y + 10, 17, 200, textColor);
				} else { label(names(e, now), 121, y, 21, 200, textColor); }
				var width = w - 242, text = clock(ms, c.ms);
				label(text, 226 + width / 2, y, i ? 27 : 32, width - 10, i ? white : accent, "Consolas, monospace");
			});
			g.restore();
			return { x: Math.floor(x) - 2, y: Math.floor(top) - 2, w: Math.ceil(w * s) + 5, h: Math.ceil(h * s) + 5 };
		}
		return { show: show, panel: panel };
	};
})();
