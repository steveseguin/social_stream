/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#301f2a", cream = "#fff2cd", gold = "#ffca43";
	SSO.heartScenes.pandaclimb = function (host, c, goal) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var path = a.path, oval = a.oval, box = a.box, grad = a.gradient, label = a.label;
		var pink = c.season === "pink", leaf = pink ? "#ba3673" : "#167453", light = pink ? "#ffb2d3" : "#94db4b";
		var mid = pink ? "#ef729c" : "#50b562", moss = pink ? "#692550" : "#154e46";
		var value, level = 0, last = 0, hit = -5, pops = [], backdrop;
		var unit = SSO.heartWords(c, goal).unit;
		function sprig(x, y, angle, size) {
			g.save();
			g.translate(x, y);
			g.rotate(angle);
			g.scale(size, size);
			path("M0 0Q-15 -37 12 -68Q24 -29 0 0Z", mid, ink, 3);
			path("M0 -2Q-1 -29 12 -66Q19 -27 0 -2", light);
			path("M0 0Q6 -43 54 -37Q20 -30 0 0Z", leaf, ink, 3);
			path("M0 0Q-4 -39 -36 -41Q-31 -13 0 0Z", leaf, ink, 3);
			path("M-2 -4L-23 -31", null, light, 3);
			g.restore();
		}
		function flower(x, y, size) {
			g.save();
			g.translate(x, y);
			g.scale(size, size);
			for (var i = 0; i < 5; i++) {
				g.rotate(K.TAU / 5);
				oval(0, -13, 10, 14, pink ? "#fff1fa" : "#fff9ce", ink, 2);
				oval(0, -9, 5, 9, pink ? "#ffadcb" : "#ffce59");
			}
			oval(0, 0, 8, 8, "#ff9652", ink, 2);
			g.restore();
		}
		function peach(x, y, size, which) {
			g.save();
			g.translate(x, y);
			g.scale(size, size);
			var col = ["#ff696a", "#ffb339", "#d578ff", "#ff5d92"][which % 4];
			path("M0 -9Q-4 -32 -22 -29Q-21 -12 0 -9Z", "#83d53e", ink, 3);
			path("M0 -8Q1 -26 12 -29", null, ink, 5);
			path("M0 -15C-28 -28 -34 11 0 22C34 11 28 -28 0 -15Z", grad(-17, 22, [cream, col, col]), ink, 3);
			path("M0 -14Q9 -3 1 11", null, "#98154b77", 2.5);
			oval(-11, -7, 6, 3, "#fff", null, 0, -.55);
			g.restore();
		}
		function bamboo() {
			for (var i = 0; i < 11; i++) {
				var y = 98 + i * 66;
				box(24, y, 37, 76, 14, grad(24, 61, [moss, mid, light, leaf, moss], true), ink, 4);
				box(21, y + 4, 43, 10, 5, light, ink, 3);
				box(46, y + 23, 5, 28, 2, "#ffffde80");
				if (i % 2 === 1) sprig(40, y + 11, i % 4 === 1 ? -.8 : .7, .54);
			}
			sprig(38, 102, -.25, .88);
			sprig(58, 97, 1.08, .91);
			flower(40, 101, .92);
			for (i = 0; i < 6; i++) sprig(16 + 14 * i, 805 + 8 * Math.sin(i), -.5 + .35 * i, .86);
			flower(73, 779, .84);
			flower(32, 789, 1.12);
			flower(103, 803, .53);
		}
		function panda(x, y, t, climb, win) {
			g.save();
			g.translate(x, y);
			g.scale(.87, .87);
			// Curling banded tail behind the back paws.
			g.save();
			g.translate(21, 14);
			g.rotate(.12 * Math.sin(t * 3));
			var tail = path("M-3 0C37 -22 61 20 43 55C35 75 4 89 -8 71C-15 56 14 53 8 35L-8 23Z", "#e87528", ink, 5);
			g.clip(tail);
			path("M19 -5L12 16M10 30L52 17M11 45L43 58M0 57L10 80", null, "#793734", 13);
			g.restore();
			var phase = Math.sin(t * 16) * climb;
			oval(-16, 27 + phase * 9, 23, 12, "#6e3833", ink, 4, -.44);
			oval(2, 7, 32, 42, "#a83c26", ink, 5);
			oval(-8, 17, 26, 27, "#713838", ink, 3);
			oval(-31, 30 - phase * 8, 22, 13, "#84402d", ink, 4, -.5);
			g.save();
			g.translate(0, -29 + 2 * Math.sin(t * 4) + phase * 3);
			g.rotate(.05 * Math.sin(t * 2));
			[-1, 1].forEach(function (s) {
				g.save();
				g.scale(s, 1);
				path("M14 -18Q25 -49 43 -43Q52 -27 39 -3Z", cream, ink, 4);
				path("M24 -20Q32 -37 39 -35L37 -11Z", "#60302a");
				g.restore();
			});
			path("M-46 8Q-44 -30 -8 -31H8Q44 -30 46 8Q48 38 0 39Q-48 38 -46 8Z", grad(-36, 38, ["#fa9836", "#d75126", "#a03a29"]), ink, 5);
			[-1, 1].forEach(function (s) {
				g.save(); g.scale(s, 1);
				path("M7 15Q29 9 39 -11Q52 6 41 22Q34 31 15 32Z", cream);
				oval(19, 9, 12, 13, "#71312d");
				oval(19, -10, 10, 5, cream, null, 0, -.43);
				if (win || !a.reduced && t % 4 < .14) path("M13 7Q19 -1 25 7", null, ink, 4);
				else {
					oval(18, 7, 6.8, 8, ink);
					oval(20, 4, 2.7, 2.7, "#fff");
				}
				oval(32, 18, 7, 4, "#fe8b70");
				g.restore();
			});
			oval(0, 23, 17, 13, cream);
			oval(0, 17, 6, 4, ink);
			path("M-7 23Q0 32 7 23", null, ink, 2.7);
			g.restore();
			oval(-36, 4 + phase * 11, 18, 12, "#7e4132", ink, 4, .28);
			oval(-24, 17 - phase * 10, 19, 12, "#9e4e2f", ink, 4, -.3);
			if (win) {
				g.translate(0, -51);
				path("M-23 1L-29 -25L-12 -16L0 -34L12 -16L29 -25L23 1Z", gold, ink, 4);
				oval(0, -9, 6, 6, "#ff4b69", ink, 2);
			}
			g.restore();
		}
		function sign(x, y, width) {
			g.save();
			g.translate(x, y);
			box(-width / 2, -30, width, 72, 23, "#7d3e26", ink, 5);
			box(-width / 2, -35, width, 68, 22, grad(-32, 33, ["#ffdd89", "#d68742"]), ink, 4);
			box(-width / 2 + 9, -27, width - 18, 52, 17, moss, ink, 3);
			for (var s = -1; s <= 1; s += 2) {
				sprig(s * (width / 2 - 5), 12, s * .82, .63);
				flower(s * (width / 2 - 6), -3, .77);
			}
			g.restore();
		}
		function draw(time, dt) {
			var t = a.reduced ? 1 : time, target = value / goal;
			if (Math.abs(target - level) < .00025 || a.reduced) level = target;
			else level = K.lerp(level, target, 1 - Math.exp(-dt * 8));
			var climb = a.reduced ? 0 : K.ramp(1, .28, t - hit);
			var win = level === 1;
			g.save();
			if (c.side === "right") { g.translate(540, 0); g.scale(-1, 1); }
			if (!backdrop) {
				backdrop = K.canvas(320, 1920);
				bamboo();
				var sx = c.side === "right" ? 760 : 0;
				backdrop.getContext("2d").drawImage(g.canvas, -sx, 0);
			} else {
				g.save();
				if (c.side === "right") { g.translate(160, 0); g.scale(-1, 1); }
				g.drawImage(backdrop, 0, 0, 160, 960);
				g.restore();
			}
			var y = 728 - 519 * level;
			box(35, 205, 14, 527, 7, moss, ink, 2);
			if (level > 0) box(38, y, 8, Math.max(4, 728 - y), 4, gold);
			for (var i = 1; i <= 4; i++) {
				var cy = 728 - i / 4 * 519;
				if (level < i / 4) {
					oval(42, cy, 26, 26, moss, ink, 4);
					peach(42, cy + 3 + Math.sin(t * 2 + i) * 2, .86, i - 1);
				} else {
					oval(42, cy, 16, 16, gold, ink, 3);
					g.save(); g.translate(42, cy);
					path("M-8 0L-2 6L9 -6", null, ink, 4);
					g.restore();
				}
			}
			if (!a.reduced) {
				for (i = 0; i < pops.length; i++) {
					var elapsed = time - pops[i].at;
					if (elapsed < 0 || elapsed > 1.1) continue;
					g.globalAlpha = K.ramp(1.1, .55, elapsed);
					peach(96 + 81 * Math.sin(elapsed * 2.7), pops[i].y - 92 * elapsed, .87, pops[i].kind);
					g.globalAlpha = 1;
				}
			}
			panda(82, y + 3 * Math.sin(t * 2), t, climb, win);
			g.restore();
			var title = c.prize.trim();
			if (title && !c.high) {
				sign(270, 76, 328);
				label(title, 270, 73, 27, cream, 255);
			}
			var top = c.high && title, scoreY = c.high ? 76 : 820;
			sign(270, scoreY, c.high ? 346 : 380);
			if (top) label(title, 270, 63, 21, cream, 281);
			label(win ? "Goal reached!" : value.toLocaleString() + " / " + goal.toLocaleString() + " " + unit,
				270, top ? 87 : scoreY - 2, top ? 18 : 26, win || top ? gold : cream, c.high ? 273 : 304);
			for (i = 0; i < 4; i++) {
				oval(210 + i * 40, scoreY + 58, 19, 19, moss, ink, 3);
				if (value / goal >= (i + 1) / 4) peach(210 + i * 40, scoreY + 60, .67, i);
				else oval(210 + i * 40, scoreY + 58, 8, 8, ink);
			}
			return !a.reduced;
		}
		return {
			update: function (s, delta) {
				last = value || 0;
				value = Math.min(goal, s.total);
				if (!delta) {
					level = value / goal;
					hit = -5;
					pops = [];
				} else {
					hit = performance.now() / 1000;
					for (var i = 1; i <= 4; i++) {
						if (last / goal < i / 4 && value / goal >= i / 4) {
							pops.push({ y: 728 - 519 * i / 4, kind: i - 1, at: hit + .13 * (i - 1) });
						}
					}
				}
				a.wake(value + " / " + goal + " " + unit + ". Fruit " + Math.floor(value / goal * 4) + " / 4");
			}
		};
	};
})();
