/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	SSO.heartScenes.pennyrain = function (host, c, goal) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var path = a.path, box = a.box, oval = a.oval, grad = a.gradient, label = a.label;
		var gold = c.metal === "gold", ink = gold ? "#1a1744" : "#541733", dark = gold ? "#302476" : "#ac294c";
		var rim = gold ? "#ffba30" : "#ff884d", cream = "#fff5cd", pink = gold ? "#a49bff" : "#ff969d";
		var shine = gold ? "#dbdaff" : "#ffd1b9", words = SSO.heartWords(c, goal);
		var amount = 0, fill = 0, hit = -20, impact = -20, done = -20, drops = [], dropSide = 1;
		var prize = c.prize.trim() || "Penny drop", face = c.coin.trim() || "1¢";
		function coin(x, y, r, turn, tilt) {
			g.save();
			g.translate(x, y);
			g.rotate(tilt);
			g.scale(r / 40, r / 40);
			var w = .14 + .86 * Math.abs(Math.cos(turn)), depth = 2 + 9 * (1 - w);
			oval(depth, 2, 40 * w, 40, "#a34a1e", ink, 3);
			for (var i = -3; i < 4; i++) {
				g.fillStyle = rim;
				g.fillRect(Math.sqrt(1600 - i * i * 100) * w, i * 10, depth, 3);
			}
			g.scale(w, 1);
			oval(0, 0, 40, 40, grad(-40, 40, [cream, "#ffd05c", rim, "#fff47e", rim]), ink, 2.8);
			oval(0, 0, 33, 33, null, "#bf5723", 2);
			oval(0, 1, 29, 29, grad(-26, 24, [rim, "#ffc350", "#ffe992"]), cream, 1.5);
			g.rotate(-.48);
			box(-26, -8, 52, 8, 4, "#ffffff44");
			box(-23, -13, 46, 2, 1, cream);
			g.rotate(.48);
			label(face, 0, 3, 37, cream, 49);
			label(face, 0, 0, 37, "#9c401d", 49);
			g.restore();
		}
		function bank(pulse, win) {
			g.save();
			g.translate(270, 811);
			g.scale(1 + pulse * .07, 1 - pulse * .06);
			for (var i = -1; i <= 1; i += 2) {
				g.save();
				g.scale(i, 1);
				path("M46 -109 Q60 -141 92 -144 Q114 -145 92 -80Z", shine, ink, 5);
				path("M59 -111 Q74 -131 93 -132 L83 -95Z", dark);
				box(45, -37, 45, 46, 15, pink, ink, 5);
				box(54, -10, 28, 11, 5, dark);
				g.restore();
			}
			path("M95 -56 C159 -59 126 -107 115 -86 C104 -62 154 -66 152 -100", null, ink, 13);
			path("M95 -56 C159 -59 126 -107 115 -86 C104 -62 154 -66 152 -100", null, pink, 6);
			oval(0, -62, 111, 76, grad(-133, 14, [shine, pink, pink, dark]), ink, 5);
			oval(-68, -104, 17, 7, "#fffbefac", null, 0, -.57);
			box(-39, -132, 78, 11, 6, ink, shine, 2);
			for (var s = -1; s <= 1; s += 2) {
				oval(73 * s, -53, 19, 10, dark + "80");
				if (win) {
					g.save();
					g.translate(60 * s, -72);
					path("M-11 4 Q0 -14 11 4", null, ink, 6);
					g.restore();
				} else {
					oval(59 * s, -72, 8, 12, ink);
					oval(59 * s - 2, -77, 3, 4, "#fff");
				}
			}
			path("M-16 -29 Q0 -7 16 -29", ink, ink, 4);
			oval(0, -47, 44, 29, dark, ink, 4);
			oval(0, -52, 43, 25, grad(-78, -26, [cream, pink]), ink, 3);
			oval(-16, -50, 7, 12, ink);
			oval(16, -50, 7, 12, ink);
			g.restore();
		}
		function draw(t, dt) {
			var win = amount >= goal, age = t - done;
			var pulse = a.reduced ? 0 : K.ramp(.55, 0, t - hit) * Math.sin((t - hit) * 13);
			fill = a.reduced ? amount / goal : K.lerp(fill, amount / goal, 1 - Math.exp(-dt * 9));
			if (win) {
				SSO.prizeConfetti(a, age - .37, [rim, pink, cream, "#ffd141", "#6bffcc"]);
				var fall = a.reduced ? 1 : K.ramp(0, .98, age);
				var at = 101 + 431 * K.ease.bounce(fall);
				var shine = a.reduced ? 1 : K.ease.back(K.ramp(.35, .68, age));
				for (var ray = 0; ray < 14 && shine; ray++) {
					g.save();
					g.translate(270, at);
					g.rotate(ray * K.TAU / 14 + .18 * Math.min(age, 3));
					g.translate(0, -105);
					g.scale(shine, shine);
					path("M-6 -2 L0 -30 L6 -2Z", cream, rim, 2);
					g.restore();
				}
				coin(270, at, 22 + 76 * K.smooth(0, .36, fall), K.smooth(0, .58, fall) * K.TAU, -.1);
			}
			var trim = grad(32, 151, [cream, rim, "#fff1a5", rim]);
			box(48, 40, 444, 123, 37, dark, ink, 6);
			box(48, 33, 444, 123, 37, trim, ink, 5);
			box(59, 44, 422, 101, 29, grad(44, 148, [dark, ink]), ink, 3);
			for (var i = 0; i < 9; i++) {
				var bulb = win || i + 1 <= fill * 9;
				oval(113 + 39 * i, 150, 5, 5, bulb ? "#fff" : dark, ink, 1.5);
			}
			label(win ? "UNLOCKED" : words.verb.toUpperCase() + " TO UNLOCK", 270, 70, 19, "#ffde81", 306);
			label(prize, 270, 113, 40, ink, 330);
			label(prize, 270, 109, 40, cream, 330);
			for (var side = 0; side < 2; side++) {
				var x = side ? 510 : 30;
				coin(x + (side ? -22 : 22), 96, 36, 0, side ? .29 : -.29);
				for (i = 0; i < 10; i++) {
					var y = 729 - i * 58;
					if (i < Math.floor(fill * 10 + .001)) coin(x, y, 18, 0, side ? .18 : -.18);
					else oval(x, y, 8, 8, ink, rim, 3);
				}
			}
			drops = drops.filter(function (d) {
				var u = (t - d.at) / .85;
				if (u < 0) return true;
				if (u >= 1) {
					if (t - impact > .28) impact = t;
					return false;
				}
				coin(270 + d.side * 199 * (1 - K.smooth(.45, 1, u)), 180 + 515 * u * u, 17 + u * 9, u * 9, d.side * .23);
				return true;
			});
			box(55, 799, 430, 116, 33, dark, ink, 5);
			var bounce = a.reduced ? 0 : win ? age - .36 : t - impact;
			bank(bounce > 0 ? K.ramp(.52, 0, bounce) * Math.sin(bounce * 15) : 0, win);
			box(55, 806, 430, 114, 32, grad(807, 922, [cream, rim, cream]), ink, 5);
			box(64, 815, 412, 96, 25, ink);
			SSO.audienceSign(a, words.icon, 105, 853, 36 + pulse * 6, pink);
			label(amount.toLocaleString() + " / " + goal.toLocaleString() + " " + words.unit, 289, 853, 25, cream, 315);
			box(92, 880, 356, 14, 7, dark);
			if (fill) box(92, 880, Math.max(6, 356 * fill), 14, 7, grad(880, 894, [cream, rim]));
			return !a.reduced && (drops.length || age < 3 || bounce < .55 || Math.abs(fill - amount / goal) > .00005);
		}
		return {
			update: function (s, delta) {
				var t = performance.now() / 1000;
				if (!delta) {
					fill = s.total / goal;
					drops.length = 0;
					hit = impact = done = -20;
				} else {
					hit = t;
					if (s.total >= goal && amount < goal) {
						drops.length = 0;
						done = t;
					} else if (!a.reduced) {
						var n = Math.min(Math.ceil(Math.sqrt(delta)), 10);
						var last = drops.length ? drops[drops.length - 1].at : -1;
						for (var i = 0; i < n && last < t + .68; i++) {
							last = Math.max(t, last + .09);
							dropSide = -dropSide;
							drops.push({ at: last, side: dropSide });
						}
					}
				}
				amount = s.total;
				a.wake(amount + " / " + goal + " " + words.unit + ". " + prize + (amount >= goal ? " unlocked" : ""));
			}
		};
	};
})();
