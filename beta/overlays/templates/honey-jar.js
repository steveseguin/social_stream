/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, brown = "#563021", dark = "#37202a", honey = "#ffb115", light = "#fff6ca";
	SSO.heartScenes.honeyjar = function (host, c, goal) {
		var cv = K.canvas(1080, 720), g = cv.getContext("2d"), fall = c.season === "maple";
		var leaf = fall ? "#bd4a25" : "#237354", lime = fall ? "#ffb22d" : "#9eca45";
		var green = fall ? "#db6e28" : "#51a555", moss = fall ? "#8d342a" : "#194e41";
		var reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
		cv.style.cssText = "display:block;width:100%;height:100%;object-fit:contain";
		cv.setAttribute("role", "img");
		host.appendChild(cv);
		g.scale(2, 2);
		g.lineJoin = g.lineCap = "round";
		function fill(col, edge, weight) {
			if (col) { g.fillStyle = col; g.fill(); }
			if (edge) { g.strokeStyle = edge; g.lineWidth = weight || 3; g.stroke(); }
		}
		function oval(x, y, rx, ry, col, edge, weight, tilt) {
			g.beginPath();
			g.ellipse(x, y, rx, ry, tilt || 0, 0, Math.PI * 2);
			fill(col, edge, weight);
		}
		function box(x, y, w, h, r, col, edge, weight) {
			K.rr(g, x, y, w, h, r);
			fill(col, edge, weight);
		}
		function path(d, col, edge, weight) {
			var shape = new Path2D(d);
			if (col) { g.fillStyle = col; g.fill(shape); }
			if (edge) { g.strokeStyle = edge; g.lineWidth = weight || 3; g.stroke(shape); }
			return shape;
		}
		function gradient(y1, y2, a, b) {
			var grad = g.createLinearGradient(0, y1, 0, y2);
			grad.addColorStop(0, a);
			grad.addColorStop(1, b);
			return grad;
		}
		function label(value, x, y, size, color, width) {
			g.textBaseline = "middle";
			g.textAlign = "center";
			g.font = '900 ' + size + 'px "Arial Rounded MT Bold","Segoe UI",sans-serif';
			g.fillStyle = color;
			g.fillText(value, x, y, width || 450);
		}
		function flower(x, y, r, color) {
			for (var i = 0; i < 7; i++) {
				var a = i * Math.PI * 2 / 7;
				oval(x + Math.cos(a) * r * .61, y + Math.sin(a) * r * .61, r * .53, r * .29, color, null, 0, a);
			}
			oval(x, y, r * .4, r * .4, "#f6881c");
			oval(x, y - r * .1, r * .33, r * .29, "#ffdc37");
		}
		function sprig(x, y, a, scale) {
			g.save();
			g.translate(x, y);
			g.rotate(a);
			g.scale(scale, scale);
			path("M0 0 Q-18 -44 9 -86", null, moss, 3);
			for (var i = 0; i < 5; i++) {
				var xx = (i - 2) * (i - 2) * 2 - 7, yy = -12 - i * 13, side = i % 2 ? -1 : 1;
				oval(xx + side * 11, yy - 9, 17, 9, i % 2 ? green : lime, moss, 2, -side * .75);
				oval(xx + side * 11, yy - 13, 10, 2, "#fff89a75", null, 0, -side * .75);
			}
			flower(10, -85, 15, fall ? "#ffdd62" : light);
			g.restore();
		}
		function meadow() {
			var rng = SSO.seeded("honey meadow");
			// The outer edge follows the hedge and the overhanging flowers, leaving the OBS corners clear.
			oval(265, 161, 214, 155, gradient(5, 210, fall ? "#ffa661" : "#8fdfed", "#fff8c4"), moss, 5);
			oval(305, 70, 38, 38, "#ffef9b");
			oval(305, 70, 29, 29, "#fffbd8");
			[[158,99],[381,98],[222,50]].forEach(function (xy) {
				oval(xy[0], xy[1], 43, 10, "#fffbe5");
				oval(xy[0] - 12, xy[1] - 9, 16, 15, "#fffbe5");
				oval(xy[0] + 9, xy[1] - 11, 15, 22, "#fffbe5");
			});
			for (var j = 0; j < 2; j++) {
				for (var i = 0; i < 13; i++) {
					var x = 77 + 32 * i, y = 171 + Math.sin(i * 1.4) * 16 + 30 * j;
					oval(x, y, 37, 60, j ? green : lime, leaf, 3);
				}
			}
			oval(268, 241, 237, 68, leaf, moss, 6);
			oval(270, 237, 232, 60, green);
			for (var n = 0; n < 240; n++) {
				var xx = rng() * 470 + 33, yy = 227 + rng() * 43;
				oval(xx, yy, 2 + rng() * 3, 2, n % 3 ? lime : "#fff78f", null, 0, rng() - .5);
			}
			sprig(89, 205, -.53, 1.2);
			sprig(447, 215, .44, 1.28);
			sprig(73, 226, -.91, .88);
			sprig(465, 226, .91, .73);
			oval(181, 246, 123, 21, "#45232055");
			oval(378, 246, 83, 16, "#45232055");
		}
		meadow();
		var field = K.canvas(cv.width, cv.height);
		field.getContext("2d").drawImage(cv, 0, 0);
		function bear(time, awake, win, urgent) {
			var breath = Math.sin(time * (urgent ? 4.2 : 2.3));
			var fur = gradient(95, 242, "#ef9f4e", "#a34425");
			oval(165, 212, 104, 46, fur, brown, 5);
			// Face the jar. The forepaws stay on the grass while the sleeping head rises and falls.
			g.save();
			g.translate(174, (awake ? 138 : 162) + breath * 3);
			g.rotate(awake ? -.07 : .095 + breath * .017);
			function ear(x) {
				oval(x, -57, 31, 29, "#c3612e", brown, 5);
				oval(x, -55, 20, 18, "#77331e");
				oval(x, -53, 13, 13, "#ff9967");
			}
			ear(-67);
			ear(67);
			var face = gradient(-76, 68, "#ffbc59", "#c4632c");
			path("M-91 17 Q-94 -58 -29 -71 Q5 -80 36 -68 Q91 -55 95 12 C108 88 -103 98 -91 17Z", face, brown, 5);
			path("M-38 -54 Q-18 -66 10 -62 L0 -55 L24 -56 Q14 -47 -11 -43 L-8 -51 Z", "#ffdb82");
			oval(-54, 27, 17, 9, "#fc7959");
			oval(65, 24, 14, 8, "#fc7959");
			oval(8, 34, 39, 30, "#ffe2a1");
			oval(11, 21, 14, 9, dark);
			oval(7, 18, 5, 2, "#ffffff80");
			if (awake) {
				oval(-32, 3, 8, 12, dark);
				oval(48, 3, 8, 12, dark);
				oval(-34, -1, 3, 4, light);
				oval(46, -1, 3, 4, light);
				oval(12, 42, 7, 8, brown);
				path("M-44 -18l17 -5 M39 -22l15 5", null, brown, 4);
			} else {
				path(win ? "M-46 8Q-33 -9 -20 8 M36 8Q48 -9 61 8" :
					"M-46 4Q-33 17 -20 4 M36 4Q48 17 61 4", null, dark, 5);
				path("M11 28V34 M-2 34Q4 44 11 34 Q18 44 24 34", null, brown, 3);
			}
			flower(-69, -48, 15, "#fff9de");
			g.restore();
			[-1, 1].forEach(function (side) {
				g.save();
				g.translate(174 + side * 58, 232 + (win ? breath * 5 : 0));
				g.rotate(-side * .08);
				oval(0, 0, 43, 24, "#d77938", brown, 5);
				oval(-5, -7, 29, 11, "#f49b45");
				path("M-15 21q0 -7 3 -10 M1 23q0 -7 3 -10 M15 21q0 -7 3 -10", null, brown, 3);
				g.restore();
			});
			if (!awake && !win) {
				for (var i = 0; i < 3; i++) {
					var z = (time * .32 + i / 3) % 1;
					g.globalAlpha = Math.sin(z * Math.PI);
					label("Z", 251 + z * 44, 95 - z * 62, 13 + z * 14, dark);
				}
				g.globalAlpha = 1;
			}
		}
		function bee(x, y, scale, time) {
			g.save();
			g.translate(x, y);
			g.scale(scale, scale);
			g.rotate(.22 * Math.sin(time * 3));
			var tilt = .36 + .27 * Math.cos(time * 39);
			oval(-9, -13, 8, 14, "#efffff", "#4d4250", 2, -tilt);
			oval(5, -14, 8, 14, "#cff9ff", "#4d4250", 2, tilt);
			oval(0, 0, 19, 13, "#ffcc27", dark, 3);
			path("M-11 -9Q-5 0 -12 9 M-3 -11Q3 0 -4 11", null, dark, 5);
			oval(11, -2, 2.5, 3.4, dark);
			oval(10, 4, 3, 2, "#ff8660");
			g.restore();
		}
		function jar(time, level, bounce, win) {
			g.save();
			g.translate(376, 251);
			g.scale(1 + bounce * .035, 1 - bounce * .04);
			var shape = path("M-51 -150 L-51 -133Q-73 -119 -73 -89L-70 -32Q-69 -1 -40 0H40Q69 -1 70 -32L73 -89Q73 -119 51 -133V-150Z",
				gradient(-150, 0, "#fcfeffdd", "#a9ebe9e8"), brown, 5);
			g.save();
			g.clip(shape);
			var top = -4 - 137 * level;
			if (level > 0) {
				g.beginPath();
				g.moveTo(-76, 4);
				for (var x = -76; x <= 76; x += 2) g.lineTo(x, top + Math.sin(x * .064 + time * 4) * (2 + 4 * bounce));
				g.lineTo(76, 4);
				fill(gradient(top, 3, "#ffdc33", "#f4780e"), "#ac4c1d", 3);
				for (var n = 0; n < 14; n++) {
					var y = -((n * 26 + time * 11) % 140);
					if (y < top + 9) continue;
					oval(Math.sin(31 * n) * 54, y, n % 3 + 1, n % 3 + 1, "#fff698ad");
				}
			}
			for (var i = 1; i <= 3; i++) box(45, -6 - i * 34, 30, 4, 2, "#613612ad");
			path("M-59 -48L-60 -80Q-62 -108 -46 -117 M-57 -35L-55 -29", null, "#ffffffb9", 7);
			path("M40 -12H-26", null, "#fffede7d", 5);
			g.restore();
			box(-64, -163, 128, 18, 8, "#fffbdb", brown, 5);
			box(-60, -147, 120, 11, 6, "#fd7155", brown, 3);
			oval(1, -154, 52, 4, "#b05e2d");
			if (win) {
				path("M-56 -158Q-69 -136 -55 -135 C-47 -136 -52 -121 -43 -119 C-29 -119 -45 -151 -26 -144 C-19 -143 -20 -122 -10 -122 C2 -122 -8 -140 8 -140 C26 -137 17 -108 30 -110 C44 -112 30 -141 48 -140 Q68 -139 56 -158Z", honey, "#b5571e", 2);
			}
			// Wax seal.
			oval(0, -74, 34, 34, "#ffec9a", brown, 3);
			oval(0, -74, 29, 29, null, "#da8e37", 2);
			path("M0 -56 C-32 -75 -12 -99 0 -84 C12 -99 32 -75 0 -56Z", "#ff5c55", brown, 2.5);
			oval(-9, -82, 4, 2.5, "#ffdfbe", null, 0, -.5);
			g.restore();
		}
		function plaque(state, seconds, ratio, urgent, win, awake) {
			box(42, 259, 456, 86, 33, "#8a4829", dark, 6);
			box(44, 254, 452, 84, 31, "#ffc04a", brown, 5);
			box(51, 261, 438, 70, 26, "#4d2d27", "#fff2a7", 3);
			flower(50, 286, 25, light);
			flower(490, 286, 25, light);
			var unit = SSO.heartWords(c, goal).unit;
			var action = state.end ? "Fill the jar!" : SSO.heartWords(c).verb + " to start!";
			if (urgent) action = "Hurry!";
			if (win) action = "Jar filled!";
			if (awake) action = "Bear's awake!";
			label(action, 169, 285, 26, win ? "#ffe051" : light, 188);
			label((state.result ? state.finished : state.total) + " / " + goal + " " + unit, 362, 285, 22, "#ffda64", 188);
			box(88, 305, 364, 13, 7, "#261922");
			if (ratio > 0) {
				box(90, 307, 360 * ratio, 9, 4, urgent ? "#ff8060" : "#9add67");
				box(92, 308, 356 * ratio, 3, 1, "#fffde285");
			}
			box(47, 15, 136, 46, 23, brown, dark, 4);
			oval(71, 38, 24, 24, urgent ? "#ff7054" : "#ffce45", brown, 4);
			oval(71, 38, 17, 17, light, brown, 2);
			g.beginPath();
			g.moveTo(71, 27);
			g.lineTo(71, 38);
			g.lineTo(71 + 11 * Math.sin((1 - ratio) * 6.28), 38 - 11 * Math.cos((1 - ratio) * 6.28));
			fill(null, brown, 3);
			label(Math.floor(seconds / 60) + ":" + SSO.pad(seconds % 60), 136, 37, 26, light, 74);
			box(345, 15, 148, 46, 23, brown, dark, 4);
			g.save();
			g.translate(367, 37);
			path("M0 -21L7 -9L22 -7L11 4L14 19L0 12L-14 19L-11 4L-22 -7L-7 -9Z", "#ffcf38", "#a45125", 3);
			path("M0 -14L3 -6L-11 -4L-4 -8Z", light);
			g.restore();
			label(state.streak + (state.streak === 1 ? " win" : " wins"), 434, 37, 23, light, 90);
		}
		var state, frame, previous = 0, level = 0, hit = -1000, bees = [], lastBee = -800, lastLabel;
		function update(next, delta) {
			state = next;
			if (!delta || reduced) {
				level = (state.result ? state.finished : state.total) / goal;
				bees = [];
				hit = -1000;
			} else {
				hit = performance.now();
				if (hit - lastBee > 185) {
					lastBee = hit;
					bees.push({ start: hit, side: Math.random() < .5 ? -1 : 1 });
				}
			}
			if (!frame) frame = requestAnimationFrame(draw);
		}
		function draw(now) {
			frame = requestAnimationFrame(draw);
			if (now - previous < (reduced ? 200 : 32)) return;
			var dt = Math.min(.1, (now - previous) / 1000);
			previous = now;
			var t = reduced ? 0 : now / 1000;
			var win = state.result === "win", awake = state.result === "timeout";
			var seconds = awake ? 0 : state.end ? SSO.clamp((state.end - Date.now()) / 1000, 0, c.seconds) : c.seconds;
			var ratio = seconds / c.seconds;
			var urgent = state.end && seconds <= Math.min(10, c.seconds * .25);
			var jump = Math.max(0, 1 - (now - hit) / 530);
			var shown = state.result ? state.finished : state.total;
			var target = shown / goal;
			level = (reduced || level > target) ? target : level + (target - level) * Math.min(1, dt * 9);
			g.clearRect(0, 0, 540, 360);
			g.drawImage(field, 0, 0, 540, 360);
			bear(t, awake, win, urgent);
			jar(t, level, jump * Math.cos(t * 17), win);
			bee(320 + 24 * Math.cos(t * 1.65), 66 + Math.sin(t * 2.95) * 9, .84, t);
			bee(464 + 15 * Math.cos(t * 1.32), 96 + Math.sin(t * 3) * 12, -.64, t);
			bees = bees.filter(function (b) {
				var f = (now - b.start) / 785;
				if (f >= 1) return false;
				var x = 376 + (1 - f) * (b.side < 0 ? -176 : 138), y = 89 - Math.sin(f * Math.PI) * 54;
				bee(x, y - 10, -b.side * .7, t);
				label("♥", x, y + 6, 18, "#fa3958");
				return true;
			});
			sprig(72, 276, -1.09, .61);
			sprig(464, 272, .78, .7);
			flower(93, 247, 12, "#ffb2a7");
			flower(440, 251, 16, "#ffdb67");
			plaque(state, Math.ceil(seconds), ratio, urgent, win, awake);
			if (win && !reduced) {
				for (var n = 0; n < 23; n++) {
					var xx = 41 + (n * 101 + 14 * Math.sin(n + t * 4)) % 454;
					var yy = (n * 57 + t * 108) % 235;
					oval(xx, yy, 3 + Math.cos(t * 7), 7, n % 2 ? "#ffce24" : "#ff7f47", null, 0, n + t * 3);
				}
			}
			var text = shown + " / " + goal + ", " + (state.result || (state.end ? Math.ceil(seconds) + " seconds" : "ready")) + ", streak " + state.streak;
			if (text !== lastLabel) { cv.setAttribute("aria-label", text); lastLabel = text; }
		}
		SSO.onCleanup(host, function () { cancelAnimationFrame(frame); });
		return { update: update };
	};
})();
