/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#251733", pearl = "#fff8ce", gold = "#ffca54";
	// Name, scales, shadow, belly and horns. Every fifth egg has a star crown.
	var babies = [
		["Pip", "#88e86b", "#14835f", "#fff090", "#eb9146"],
		["Cinder", "#ff9952", "#c33a55", "#ffe58d", "#ffe565"],
		["Ripple", "#59edec", "#2978ce", "#d3ffdf", "#fff198"],
		["Petal", "#ff9fce", "#b34391", "#ffecb5", "#a5e648"],
		["Nova", "#b48aff", "#5832b8", "#fff590", "#ffc33e"]
	];
	SSO.heartScenes.dragonhatch = function (host, c, goal) {
		var a = SSO.heartArt(host, 500, 440, draw), g = a.g;
		var path = a.path, oval = a.oval, box = a.box, label = a.label, grad = a.gradient;
		var cold = c.habitat === "frost", leaves = cold ? ["#274997", "#479ed9", "#9df9ff"] : ["#115051", "#1e986d", "#98df4c"];
		var stones = cold ? ["#422783", "#745df7", "#fac6ff"] : ["#2d6b78", "#38cfc1", "#eeffd7"];
		var unit = SSO.heartWords(c, goal).unit;
		var cracks = "L-57 128L-32 152L-8 126L19 152L46 126L63 147L88 127";
		var opened = 0, progress = 0, bump = 0, hatch = 0, until = 0, cache, displayed = 0;
		function star(x, y, r, color, stroke) {
			g.save();
			g.translate(x, y);
			g.scale(r / 10, r / 10);
			path("M0 -13Q1 -2 10 0Q1 2 0 13Q-1 2 -10 0Q-1 -2 0 -13Z", color, stroke, 1.6);
			g.restore();
		}
		function crystal(x, y, scale, angle) {
			g.save();
			g.translate(x, y);
			g.rotate(angle);
			g.scale(scale, scale);
			path("M-13 -2L-18 -66L0 -101L19 -65L16 -5Z", stones[1], ink, 4);
			path("M-18 -65L0 -99L-3 -52L-12 -8Z", stones[2]);
			path("M-3 -52L17 -65L15 -6L-12 -5Z", stones[0]);
			path("M-14 -32L15 -56L-3 -51L-17 -65Z", "#ffffff77");
			path("M-13 -14L17 -40L16 -32Z", "#ffffff55");
			path("M-13 -67L-3 -86", null, pearl, 3);
			g.restore();
		}
		function leaf(x, y, scale, angle) {
			g.save();
			g.translate(x, y);
			g.rotate(angle);
			g.scale(scale, scale);
			path("M0 0Q-40 -22 -6 -66Q29 -42 0 0Z", leaves[1], ink, 4);
			path("M0 0Q-31 -25 -6 -63Q-1 -28 0 0Z", leaves[2]);
			path("M0 -3L-5 -43M-2 -15L6 -29", null, leaves[0], 3);
			g.restore();
		}
		function nest() {
			var rng = K.seeded("glade");
			oval(250, 188, 195, 169, grad(20, 295, cold ? ["#222058", "#3e83cb", "#bedfff"] : ["#18324c", "#147479", "#ffe08f"]), ink, 6);
			g.save();
			g.clip();
			for (var i = 0; i < 56; i++) {
				var r = 1 + rng() * 2;
				oval(rng() * 404 + 48, rng() * 250 + 20, r, r, "#ffffff88");
			}
			for (i = 0; i < 18; i++) {
				var x = 35 + i * 24;
				var h = 90 + Math.abs(x - 250) * .57 + rng() * 60;
				g.beginPath();
				g.moveTo(x - 43, 300);
				g.lineTo(x, 300 - h);
				g.lineTo(x + 45, 300);
				a.paint("#1a213953");
			}
			var halo = g.createRadialGradient(250, 180, 5, 250, 180, 162);
			halo.addColorStop(0, "#fffdbf");
			halo.addColorStop(.6, "#ffffe962");
			halo.addColorStop(1, "#fffada00");
			oval(250, 180, 162, 162, halo);
			g.restore();
			[-1, 1].forEach(function (sign) {
				g.save();
				g.translate(250, 0);
				g.scale(sign, 1);
				for (var i = 0; i < 7; i++) leaf(152, 244, 1.1, i * .43 - .7);
				crystal(141, 256, 1.35, .29);
				crystal(115, 255, 1, -.17);
				crystal(163, 261, .85, .96);
				for (i = 0; i < 10; i++) leaf(136 + i * 4, 295, .92, i * .33 - 1.1);
				g.restore();
			});
			oval(250, 281, 184, 49, leaves[0], ink, 5);
			oval(250, 270, 154, 33, "#482536", ink, 4);
		}
		function branch() {
			for (var i = -6; i <= 6; i++) leaf(250 + 25 * i, 310 - i * i, .68, i * .26);
			path("M100 259Q212 320 406 261Q364 316 260 316Q140 309 100 259Z", "#92472d", ink, 4);
			path("M112 268Q229 331 390 269M163 289L154 274M340 286L352 270", null, "#ffb05c", 5);
		}
		function wing(p, t) {
			g.save();
			g.rotate(-.1 + Math.sin(t * 7) * .17);
			path("M40 80Q43 22 115 10Q95 33 111 54Q91 50 79 76Q60 68 40 80Z", p[2], ink, 5);
			path("M47 72Q68 40 98 29Q85 42 86 54Q78 53 72 64Z", p[3]);
			path("M50 59Q58 27 108 15", null, p[1], 6);
			g.restore();
		}
		function dragon(which, t, full, tiny) {
			var p = babies[which], s;
			if (full) {
				for (s = -1; s <= 1; s += 2) {
					g.save();
					g.scale(s, 1);
					wing(p, t);
					g.restore();
				}
				oval(0, 76, 53, 54, p[2], ink, 5);
				oval(0, 78, 35, 44, p[3], ink, 3);
				path("M-29 75Q0 85 29 75M-28 90Q0 100 28 90", null, "#d29058", 3);
			}
			for (s = -1; s <= 1; s += 2) {
				g.save();
				g.scale(s, 1);
				path("M34 -39Q67 -54 71 -83Q96 -59 61 -23Z", grad(-81, -30, [pearl, p[4]]), ink, 5);
				path("M63 -56L76 -51M55 -47L68 -41", null, "#a352457e", 3);
				path("M56 -33Q83 -47 99 -35Q94 -13 66 -5Z", p[2], ink, 4);
				path("M68 -28Q78 -35 90 -33L67 -15Z", p[3]);
				g.restore();
			}
			var crest = [
				"M0 -42Q-27 -55 -18 -82Q9 -77 0 -42Q-4 -73 23 -74Q33 -53 0 -42Z",
				"M-22 -43Q-33 -57 -11 -76L-7 -63L6 -87Q34 -64 18 -44Z",
				"M-22 -44Q-24 -74 7 -76Q-9 -57 24 -63L17 -44Z",
				"M-18 -42Q-50 -72 -17 -64Q-20 -89 0 -86Q22 -84 17 -64Q43 -72 18 -41Z",
				"M-23 -46L-29 -78L-11 -66L0 -93L12 -66L29 -78L23 -46Z"
			];
			path(crest[which], which === 4 ? gold : p[1], ink, 4);
			path("M-73 3Q-72 -52 -13 -53H13Q72 -52 73 3C83 64 -82 64 -73 3Z", grad(-41, 46, [p[1], p[1], p[2]]), ink, tiny ? 8 : 5);
			path("M-56 -26Q-42 -42 -22 -43", null, "#ffffff88", 6);
			oval(0, 24, 35, 22, p[3]);
			star(0, -27, 10, p[3]);
			for (s = -1; s <= 1; s += 2) {
				oval(s * 51, 19, 13, 6, "#ff8977");
				if (!tiny && !a.reduced && t % 3.3 < .11) {
					oval(s * 38, 2, 12, 3, ink);
				} else {
					oval(s * 38, 0, 13, 17, ink);
					oval(s * 38 - 3, -6, 5.5, 6, "#fff");
					oval(s * 38 + 4, 6, 3.3, 3, p[1]);
				}
				oval(s * 9, 13, 2.6, 4, ink, null, 0, s * .48);
			}
			if (full) {
				path("M-15 23Q0 29 15 23Q12 42 0 40Q-13 42 -15 23Z", ink);
				oval(0, 35, 8, 4, "#ff6675");
			} else path("M-13 25Q0 36 13 25", null, ink, 4);
		}
		function shell(p, open, depth) {
			var outline = open ? "M-92 138" + cracks + "Q97 221 0 236Q-100 232 -92 138Z" :
				"M-92 138C-90 75 -47 0 0 0C47 0 90 75 92 138C100 270 -100 270 -92 138Z";
			g.save();
			var shape = path(outline, grad(-93, 94, [p[2], p[1], p[3], p[1], p[2]], true), ink, 5);
			g.clip(shape);
			[[-46, 90, 17], [10, 57, 25], [53, 105, 13], [-55, 186, 26], [18, 164, 19], [64, 202, 22], [-7, 220, 10]].forEach(function (v) {
				oval(v[0], v[1], v[2], v[2] * 1.15, p[2]);
				star(v[0], v[1], v[2] * .7, p[3]);
			});
			path("M-60 70Q-45 39 -25 30", null, "#ffffffab", 11);
			oval(-68, 88, 5, 7, "#ffffffab");
			path("M-115 145Q0 274 111 141V270H-115Z", "#080b502b");
			g.restore();
			if (!open && depth > 0) {
				var d = "M-92 138L-57 128L-32 152L-8 126" + (depth >= .25 ? "L19 152L46 126L63 147L91 127M-8 126L-14 95L10 89" : "");
				path(d, null, ink, 7);
				path(d, null, pearl, 3);
			}
		}
		function collection() {
			if (!c.collection) return;
			box(77, 354, 346, 66, 33, ink, "#a26545", 4);
			for (var i = 0; i < 5; i++) {
				var x = 118 + i * 66, found = i < opened;
				oval(x, 394, 30, 30, found ? babies[i][2] : "#332349", ink, 5);
				oval(x, 394, 28, 28, null, found ? gold : "#796089", 3);
				if (found) {
					g.save();
					g.translate(x, 400);
					g.scale(.256, .256);
					dragon(i, 1, false, true);
					g.restore();
				} else if (i === 4) star(x, 394, 13, "#baa6d8");
				else label("?", x, 394, 24, "#baa6d8");
			}
		}
		function sign(celebrate, which) {
			var p = babies[which];
			box(52, 293, 396, 75, 29, "#613348", ink, 6);
			box(54, 288, 392, 73, 24, grad(288, 360, ["#422e5b", ink]), gold, 4);
			[-1, 1].forEach(function (side) {
				var x = 250 + side * 193;
				oval(x, 324, 13, 17, "#913d39", gold, 3);
				star(x, 324, 10, p[1]);
			});
			var message = celebrate ? p[0] + " hatched!" : "Egg #" + (opened + 1).toLocaleString();
			var score = celebrate ? "Egg #" + opened.toLocaleString() : progress.toLocaleString() + " / " + goal.toLocaleString() + " " + unit;
			label(message, 159, 311, 24, pearl, 156);
			label(score, 332, 311, 19, p[1], 170);
			box(80, 331, 340, 17, 8, ink, "#785178", 2);
			var width = Math.round(334 * (celebrate ? 1 : displayed / goal));
			if (width) {
				box(83, 334, Math.max(width, 3), 11, 5, grad(334, 345, [pearl, p[1], p[2]]));
				star(83 + width, 339, 10, pearl);
			}
		}
		function draw(time, dt) {
			var t = a.reduced ? 1 : time;
			var now = Date.now(), celebrate = now < until;
			var which = (opened - (celebrate ? 1 : 0)) % 5, p = babies[which];
			var open = celebrate || progress / goal >= .45;
			var shake = a.reduced ? 0 : K.ramp(.56, 0, time - bump);
			var age = (now - hatch) / 1000;
			var jump = celebrate && !a.reduced ? K.ease.back(age * 2) : 1;
			displayed = a.reduced || Math.abs(displayed - progress) < .1 ? progress : K.lerp(displayed, progress, 1 - Math.exp(-dt * 10));
			g.save();
			if (!c.collection) g.translate(0, 27);
			if (!cache) {
				cache = K.canvas(1000, 880);
				nest();
				cache.getContext("2d").drawImage(g.canvas, 0, 0);
			} else g.drawImage(cache, 0, c.collection ? 0 : -27, 500, 440);
			for (var i = 0; i < 10; i++) {
				var theta = i * 2.5;
				star(250 + Math.cos(theta) * 148, 162 + Math.sin(theta) * 100 + 6 * Math.cos(t + i), 6 + 4 * Math.cos(t * 3 + i), pearl);
			}
			g.save();
			g.translate(250, 270);
			g.rotate(Math.sin(t * 32) * shake * .09);
			g.translate(0, -226);
			if (open) {
				var lift = celebrate ? 46 + 21 * jump : 46 + K.smooth(.45, .95, progress / goal) * 12;
				var y = 142 - lift + 3 * Math.sin(t * 3);
				oval(0, 153, 85, 36, "#492240", ink);
				g.save();
				g.translate(0, y);
				g.rotate(.035 * Math.cos(t * 3));
				dragon(which, t, celebrate, false);
				g.restore();
			}
			g.save();
			if (celebrate) g.translate(0, 64 * jump);
			shell(p, open, progress / goal);
			if (open) {
				for (var s = -1; s <= 1; s += 2) {
					oval(s * 47, 142, 18, 13, p[1], ink, 4);
					for (var n = -1; n <= 1; n++) oval(s * 47 + n * 9, 149, 3, 5, p[3]);
				}
			}
			g.restore();
			g.restore();
			branch();
			collection();
			sign(celebrate, which);
			if (celebrate && !a.reduced && age < 1.55) {
				for (var j = 0; j < 22; j++) {
					var side = (j % 2 ? -1 : 1);
					var x = 250 + side * (66 + age * (40 + j * 7));
					var yy = 157 - (120 + j * 15) * age + 272 * age * age;
					if (yy < 290 && x > 10 && x < 490) star(x, yy, 5 + j % 7, j % 3 ? gold : pearl, ink);
				}
			}
			g.restore();
			return !a.reduced || celebrate;
		}
		return {
			continuous: true,
			update: function (s, delta) {
				var count = Math.floor(s.total / goal);
				progress = s.total % goal;
				if (!delta) {
					displayed = progress;
					hatch = until = 0;
					bump = -1;
				} else {
					bump = performance.now() / 1000;
					if (count > opened) {
						if (window.SSNSound) SSNSound.cue(null, 3000);
						hatch = Date.now();
						until = hatch + 3500;
					}
					if (count !== opened) displayed = 0;
				}
				opened = count;
				a.wake(opened + (opened === 1 ? " dragon" : " dragons") + " hatched. " + progress + " / " + goal + " " + unit);
			},
			preview: function (mode, s, sample) {
				if (mode === "init") sample(goal * 2 + Math.floor(goal * .61));
				else if (mode === "finish") sample(goal - s.total % goal);
				else if (mode === "test" || mode === "burst") sample(mode === "test" ? 1 : Math.ceil(goal / 8));
			}
		};
	};
})();
