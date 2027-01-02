/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#44202a", cream = "#fff1c0", gold = "#ffcc31", red = "#f14648";
	SSO.heartScenes.snackstack = function (host, c, goal) {
		var a = SSO.heartArt(host, 640, 340, draw), g = a.g;
		var oval = a.oval, box = a.box, label = a.label, path = a.path, grad = a.gradient;
		var cake = c.menu === "cake", trim = cake ? "#884d9b" : red, wall = cake ? "#f6bdd6" : "#95ebd3";
		var units = SSO.heartWords(c, goal).unit;
		var state, served, progress, drops = [], stack = 0, cache, timer, lastHit = -5;
		SSO.onCleanup(host, function () { clearTimeout(timer); });
		function star(x, y, r, color) {
			g.save(); g.translate(x, y); g.scale(r, r);
			path("M0 -17L6 -6L18 -4L9 5L11 17L0 11L-11 17L-9 5L-18 -4L-6 -6Z", color, ink, 3);
			path("M-10 -2L-4 -3L0 -10", null, "#fff6c2", 2);
			g.restore();
		}
		function diner() {
			box(9, 11, 622, 320, 31, "#9b4350", ink, 6);
			box(13, 11, 614, 308, 26, grad(34, 239, [wall, cream]), ink, 5);
			g.save();
			g.clip();
			for (var x = 0; x < 640; x += 42) {
				box(x, 50, 21, 192, 0, "#ffffff38");
				for (var j = 0; j < 3; j++) box(x + (j % 2) * 21, 164 + j * 21, 21, 21, 0, "#5928311a");
			}
			for (var i = 0; i < 14; i++) {
				var col = i % 2 ? cream : trim;
				box(12 + i * 44, -20, 44, 80, 22, col, ink, 3);
				box(19 + i * 44, -16, 29, 60, 12, "#ffffff45");
			}
			box(0, 216, 640, 110, 0, "#ac5130", ink, 5);
			box(0, 216, 640, 36, 0, "#ffbc73", ink, 4);
			for (i = 0; i < 17; i++) box(4 + i * 40, 227 + i % 2 * 10, 30, 3, 1, "#ffebaa");
			g.restore();
			box(205, 6, 230, 57, 27, ink, ink, 4);
			box(206, 4, 228, 53, 25, trim, cream, 4);
			label("SNACK STACK", 320, 29, 27, "#fffbe9", 200, 'italic 900 # "Segoe UI",sans-serif');
			oval(444, 238, 149, 18, "#8e381c8a");
			oval(444, 229, 146, 22, "#91cde5", ink, 4);
			oval(444, 222, 145, 18, "#fff", ink, 3);
			oval(444, 222, 118, 11, "#c8edec");
		}
		function guest(which, t, happy) {
			var fur = ["#ffad51", "#bd9483", "#9992ca", "#ee8c64"][which];
			var dark = ["#db5a27", "#81463d", "#57476c", "#ab3a38"][which];
			g.save(); g.translate(153, 158 + 3 * Math.sin(t * 3));
			if (happy) g.translate(0, -8 * Math.abs(Math.sin(t * 8)));
			[-1, 1].forEach(function (s) {
				g.save();
				g.scale(s, 1);
				if (which === 1 || which === 2) {
					oval(57, -34, 30, 30, fur, ink, 5);
					oval(58, -32, 17, 18, dark);
				} else {
					path("M30 -34Q87 -93 76 -8Z", fur, ink, 5);
					path("M48 -33L69 -51L68 -17Z", "#f56670");
				}
				g.restore();
			});
			oval(0, 6, 82, 61, fur, ink, 5);
			oval(0, 34, 59, 28, cream);
			if (which % 2 === 0) path("M-15 -51L-11 -36M0 -52V-30M15 -51L11 -36", null, dark, 6);
			if (which === 2) {
				oval(-39, 0, 35, 22, dark, null, 0, -.2);
				oval(39, 0, 35, 22, dark, null, 0, .2);
			}
			[-1, 1].forEach(function (s) {
				g.save();g.scale(s, 1);
				oval(50, 23, 16, 7, "#ff7168");
				if (happy || !a.reduced && t % 3.4 < .12) path("M20 5Q31 -14 43 5", null, ink, 6);
				else {
					oval(32, 2, 10, 14, ink);
					oval(35, -3, 4, 5, "#fff");
				}
				oval(59, 65, 22, 14, fur, ink, 4);
				path("M52 77V71M63 77V71", null, dark, 3);
				g.restore();
			});
			oval(0, 14, 8, 5, ink);
			if (happy) {
				path("M-19 23Q0 29 19 23Q16 46 0 46Q-16 47 -19 23Z", ink);
				oval(0, 39, 10, 5, "#ff7791");
				star(-91, -23, .75, gold); star(95, -35, .97, gold);
			} else {
				path("M-12 22Q-6 30 0 20Q6 30 12 22", null, ink, 4);
				oval(14, 30, 4, 7, "#8cd9f6", ink, 1.5);
			}
			g.restore();
		}
		function burger(i) {
			if (!i) {
				box(-102, -18, 204, 33, 16, "#d57532", ink, 4);
				box(-102, -18, 204, 24, 11, "#ffbb54", ink, 3);
			} else if (i === 1 || i === 5) {
				for (var k = -4; k <= 4; k++) oval(k * 24, Math.sin(k * 20) * 4, 21, 13, "#62b936", ink, 4);
				path("M-97 -2Q-78 -8 -54 0T0 -3T59 2T94 -6", null, "#a7e84a", 7);
			} else if (i === 2) {
				box(-109, -14, 218, 33, 16, "#803823", ink, 4);
				for (var j = -4; j < 5; j++) oval(j * 22, -2 + 4 * Math.cos(j * 5), 6, 3, "#bb5c32", null, 0, .4);
			} else if (i === 3) {
				path("M-116 -1L-81 -19H83L117 -3L79 3L55 20L29 4L-32 5L-71 22L-97 4Z", "#ffcc22", ink, 4);
				path("M-103 -1L-63 -9H80", null, "#fff481", 5);
			} else if (i === 4) {
				box(-105, -11, 210, 23, 12, "#ed3835", ink, 4);
				box(-89, -6, 163, 6, 3, "#ff805e");
			} else {
				path("M-110 5Q-103 -49 0 -50Q103 -48 110 5Q112 20 88 20H-88Q-113 20 -110 5Z", grad(-50, 20, ["#ffda75", "#ffae38", "#d3672b"]), ink, 4);
				for (var n = 0; n < 18; n++) {
					var x = n * 53 % 170 - 85;
					oval(x, -33 + n * 11 % 31 + x * x / 270, 5, 2, cream, null, 0, Math.sin(n));
				}
			}
		}
		function pancake(i) {
			if (i === 6) {
				path("M-104 4Q-102 -11 0 -9Q102 -12 104 3Q115 16 88 12Q78 9 75 29Q69 54 61 29L58 14Q35 7 20 18L15 56Q5 71 -2 55L-5 19Q-18 8 -55 16L-60 37Q-70 48 -76 29L-81 11Q-112 17 -104 4Z", "#c96219", ink, 3);
				path("M-90 1Q0 -13 84 0", null, "#ffb230", 5);
				box(-30, -24, 63, 25, 7, gold, ink, 4);
				box(-26, -22, 55, 10, 4, "#ffffa2");
				[-62, 55, 75].forEach(function (x) {
					oval(x, -12, 12, 12, "#705dc7", ink, 3);
					oval(x - 3, -16, 4, 3, "#bcbeff");
				});
				return;
			}
			box(-103, -12, 206, 26, 13, "#f2a044", ink, 4);
			box(-102, -13, 204, 18, 9, "#ffe2a3", ink, 3);
			box(-97, -13, 194, 12, 6, "#cc722e");
			box(-87, -10, 108, 4, 2, "#ffb653");
		}
		function tap(s, player, n) {
			var now = Date.now(), orders = Math.floor((s.total % goal + n) / goal);
			if (!s.orderStart) s.orderStart = Math.max(now, s.until);
			if (!orders) return;
			if (window.SSNSound) SSNSound.cue(null, 2200);
			// Only the first completed order in a batch can already have been waiting.
			var earned = orders - (now > s.orderStart + c.rush * 1000 ? 1 : 0);
			s.stars = (s.stars || 0) + earned;
			s.bonus = earned > 0;
			s.until = now + 2200;
			s.orderStart = (s.total + n) % goal ? s.until : 0;
		}
		function draw(time) {
			var t = a.reduced ? 1 : time;
			var now = Date.now(), happy = now < state.until;
			var left = !state.orderStart ? c.rush : Math.max(0, Math.ceil((state.orderStart + c.rush * 1000 - now) / 1000));
			if (!cache) {
				cache = K.canvas(1280, 680);
				diner();
				cache.getContext("2d").drawImage(g.canvas, 0, 0);
			} else g.drawImage(cache, 0, 0, 640, 340);
			guest((served - (happy ? 1 : 0)) % 4, t, happy);
			box(46, 57, 214, 39, 19, ink, cream, 3);
			var timeLabel = happy ? state.bonus ? "Star earned!" : "Served!" : left ? left + "s for a star" : "Keep going!";
			label(timeLabel, 165, 76, 19, cream, 164);
			star(69, 76, .76, left || happy && state.bonus ? gold : "#bea294");
			var stage = happy ? 6 : Math.floor(progress * 6 / goal);
			if (stage < stack) drops = [];
			if (stage > stack && !a.reduced && time - lastHit < 1) {
				var start = Math.max(time, (drops[stack] || -1) + .065);
				for (var k = stack + 1; k <= stage; k++) drops[k] = start + .065 * (k - stack - 1);
			}
			stack = stage;
			for (var i = 0; i <= stage; i++) {
				var offset = 0;
				if (drops[i]) {
					var phase = K.ramp(0, .43, time - drops[i]);
					offset = 296 * (1 - K.ease.bounce(phase));
				}
				g.save();
				g.translate(444 + Math.sin(i * 3.6) * 3, 213 - i * (cake ? 19 : 16) - offset);
				if (offset) g.rotate(offset * .0008);
				if (cake) pancake(i); else burger(i);
				g.restore();
			}
			if (happy) {
				for (i = 0; i < 5; i++) {
					var angle = i * .79;
					star(445 + Math.cos(angle) * 146, 201 - Math.sin(angle) * 125, .58 + .1 * Math.sin(t * 5 + i), gold);
				}
			}
			box(22, 256, 596, 59, 20, ink);
			label("Served " + served.toLocaleString(), 115, 285, 22, cream, 153);
			star(220, 284, .79, gold);
			label((state.stars || 0).toLocaleString(), 266, 285, 23, gold, 55);
			label((happy ? goal : progress).toLocaleString() + " / " + goal.toLocaleString() + " " + units, 461, 275, 21, cream, 255);
			box(325, 295, 267, 9, 4, "#8d5851");
			if (happy || progress) {
				var width = Math.max(3, 267 * (happy ? 1 : progress / goal));
				box(325, 295, width, 9, 4, wall);
				if (!a.reduced && !happy && time - lastHit < .45) star(325 + width, 299, .55 * K.ramp(.45, 0, time - lastHit), gold);
			}
			if (a.reduced && (happy || progress && left)) {
				clearTimeout(timer);
				timer = setTimeout(function () { a.wake(g.canvas.getAttribute("aria-label")); }, happy ? state.until - now : 1000);
			}
			return !a.reduced;
		}
		return {
			continuous: true,
			tap: tap,
			update: function (s, delta) {
				clearTimeout(timer);
				state = s;
				progress = s.total % goal;
				served = Math.floor(s.total / goal);
				if (!delta) { drops = []; stack = 0; }
				lastHit = delta ? performance.now() / 1000 : -5;
				a.wake(progress + " / " + goal + ". Served " + served + ". Stars " + (s.stars || 0));
			},
			preview: function (mode, s, sample) {
				if (mode === "init" && goal > 1) sample(Math.floor(goal * .73));
				else if (mode === "finish") sample(goal - s.total % goal);
				else if (mode === "test" || mode === "burst") sample(mode === "test" ? 1 : Math.ceil(goal / 6));
			}
		};
	};
})();
