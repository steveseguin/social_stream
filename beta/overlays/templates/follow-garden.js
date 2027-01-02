/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	SSO.heartScenes.followgarden = function (host, c, goal) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var path = a.path, oval = a.oval, grad = a.gradient, box = a.box, label = a.label;
		var pink = c.bloom === "cosmos", ink = pink ? "#3d2446" : "#153728";
		var cream = "#fff5cd", green = pink ? "#216451" : "#42692b", light = pink ? "#84dca4" : "#badb59";
		var honey = pink ? "#ffa4c6" : "#ffce38", orange = pink ? "#da427f" : "#fb851e";
		var words = SSO.heartWords(c, goal), count = 0, fill = 0, hit = -30, finish = -30;
		var name = "", prize = c.prize.trim() || "In full bloom", steps = 9, clock = 0;
		function leaf(x, y, angle, scale, shade) {
			g.save();
			g.translate(x, y);
			g.rotate(angle);
			g.scale(scale, scale);
			path("M0 0 Q0 -32 52 -25 Q35 13 0 0Z", shade ? green : light, ink, 2.8);
			path("M1 -1 Q22 -14 40 -20 M18 -11 L17 -18 M24 -14 L32 -11", null, shade ? light : green, 1.8);
			g.restore();
		}
		function bloom(x, y, s, turn, phase) {
			if (s < .005) return;
			g.save();
			g.translate(x, y);
			g.rotate(turn);
			g.scale(s, s);
			var petals = pink ? 8 : 13;
			var d = pink ? "M0 1 C-29 -21 -16 -44 -4 -39 L0 -35 Q16 -46 16 -28 Q17 -10 0 1Z" : "M0 -1 Q-20 -24 0 -43 Q18 -23 0 -1Z";
			var petal = grad(-43, -8, [pink ? "#ffddf3" : "#ffef90", honey, orange]);
			for (var i = 0; i < petals; i++) {
				g.rotate(K.TAU / petals);
				path(d, i % 3 === phase ? honey : petal, ink, 1.7);
				path("M0 -13 L-2 -31 M4 -14 L5 -24", null, orange, 1.3);
			}
			oval(0, 0, 17, 17, pink ? "#ffbc42" : "#784323", ink, 2.4);
			for (i = 0; i < 20; i++) {
				var r = 3 * Math.sqrt(i), angle = i * 2.4;
				oval(r * Math.cos(angle), r * Math.sin(angle), 1.4, 1.5, i % 2 ? "#ffdf7d" : "#e18634");
			}
			g.restore();
		}
		function bee(x, y, flip, t) {
			g.save();
			g.translate(x, y);
			g.scale(flip ? -1 : 1, 1);
			g.rotate(.23 * Math.cos(t * 4));
			oval(-11, -15, 8, 15, "#dcfaffef", ink, 2.3, -.7);
			oval(0, -15, 8, 16, "#dcfaffef", ink, 2.3, .36 + Math.sin(t * 32) * .28);
			path("M-15 -5 L-28 0 -16 6", ink);
			oval(0, 0, 20, 13, "#ffca3e", ink, 3);
			path("M-9 -10 Q-15 0 -9 10 M1 -11 Q-4 0 1 11", null, ink, 5);
			oval(12, -2, 2.8, 4, ink);
			oval(11, 4, 4, 2, "#f78752");
			path("M10 -12 Q10 -19 16 -17 M14 -10 Q18 -15 20 -12", null, ink, 2);
			g.restore();
		}
		function vine(right, t, pulse) {
			g.save();
			if (right) { g.translate(540, 0); g.scale(-1, 1); }
			var top = 766 - 674 * fill, base = right ? 738 : 760;
			var height = base - top;
			g.save();
			g.beginPath();
			g.rect(0, top, 140, 900);
			g.clip();
			for (var j = 0; j < 10; j++) {
				g.save();
				g.translate(0, 862 - j * 88);
				var d = "M42 0 C-11 -52 95 -52 42 -88";
				path(d, null, ink, 11);
				path(d, null, green, 7);
				path("M40 0 C-13 -52 93 -52 40 -88", null, light, 2);
				leaf(43, -47, -.13 + .055 * Math.sin(j + t), .79, j % 2);
				leaf(31, -24, -1.7, .48, !(j % 2));
				g.restore();
			}
			g.restore();
			for (j = 0; j < steps; j++) {
				var u = K.ramp(j, j + 1, fill * steps);
				if (u <= 0) break;
				var y = base - (j + 1) * 644 / steps;
				var x = j % 2 ? 40 : 61;
				var size = (j % 2 ? .71 : .94) * (right ? .89 : 1);
				var ty = Math.max(y, top);
				leaf(x, ty, -1.31, .52 * u, true);
				bloom(x, ty, size * u * (1 + pulse * .07), j * 1.3 + .1 * Math.sin(t + j) + (1 - u) * .6, j % 3);
			}
			if (height > 0) leaf(43, top + 13, -1.11, .72, false);
			leaf(67, 842, -1.42, 1.6, true);
			leaf(50, 827, -1.8, 1.23, false);
			leaf(66, 820, .21, 1.14, false);
			bloom(49, 792, .87, .26, 2);
			g.restore();
			return top;
		}
		function draw(t, dt) {
			var age = t - hit, win = count >= goal;
			if (!a.reduced) clock += dt;
			var pulse = a.reduced ? 0 : K.ramp(1, 0, age) * Math.sin(age * 12);
			fill = a.reduced ? count / goal : K.lerp(fill, count / goal, 1 - Math.exp(-dt * 4.5));
			if (Math.abs(fill - count / goal) < .0001) fill = count / goal;
			SSO.prizeConfetti(a, t - finish - .55, [orange, cream, honey, light]);
			var head = vine(false, clock, pulse);
			vine(true, clock, pulse);
			if (win) {
				for (var j = -3; j <= 3; j++) {
					var delay = .4 + (3 - Math.abs(j)) * .13;
					var open = a.reduced ? 1 : K.ease.back(K.ramp(delay, delay + .39, t - finish));
					if (!open) continue;
					leaf(270 + j * 55, 52 + 3 * j * j, j * .15, 1.27 * open, j % 2);
					bloom(270 + j * 55, 48 + j * j * 3, open * (j % 2 ? .52 : .74), clock * .1 + j + (1 - open), 1);
				}
			}
			var hop = a.reduced ? 0 : K.ramp(2.7, 0, age);
			var resting = K.smooth(235, 95, head);
			var left = K.lerp(114 + 45 * hop, 88, resting);
			bee(left + 12 * Math.cos(clock * 2), Math.max(198, head - 30) + 9 * Math.sin(clock * 4), false, clock);
			bee(416 + 24 * resting - 12 * Math.sin(clock * 2), K.clamp(head + 14, 211, 735) + 14 * Math.cos(clock * 3), true, clock + 1);
			g.save();
			g.translate(270, 857);
			var sign = "M-182 -60 H182 Q182 -38 211 -38 V38 Q181 38 181 60 H-181 Q-181 38 -211 38 V-38 Q-182 -38 -182 -60Z";
			path(sign, grad(-60, 60, [green, ink, ink]), ink, 6);
			g.save();
			g.scale(.967, .89);
			path(sign, null, cream, 2.5);
			g.restore();
			for (var i = -1; i <= 1; i += 2) {
				leaf(i * 178, 44, i === 1 ? -.17 : -2.1, 1.22, false);
				bloom(i * 196, 30, .65, i + pulse * .14, 0);
			}
			label(win ? prize : words.verb + " to grow", 0, -19, 28, cream, 325, "bold # Georgia,serif");
			SSO.audienceSign(a, words.icon, -148, 20, 28, honey);
			label(count.toLocaleString() + " / " + goal.toLocaleString() + " " + words.unit, 13, 20, 23, honey, 260);
			g.restore();
			if (name && age < 9) {
				var y = win ? 136 : 82;
				box(106, y - 30, 328, 60, 30, ink, cream, 3);
				label("Thanks, " + name + "!", 270, y, 23, cream, 298);
			}
			return !a.reduced && (fill !== count / goal || age < 3 || t - finish < 3.1);
		}
		var timer;
		SSO.onCleanup(host, function () { clearTimeout(timer); });
		function refresh() {
			a.wake(count + " / " + goal + " " + words.unit + (name ? ". Thanks, " + name : "") + (count >= goal ? ". " + prize : ""));
		}
		return {
			tap: function (s, player) { name = c.names && player && player.name || ""; },
			update: function (s, delta) {
				clearTimeout(timer);
				if (delta) {
					hit = performance.now() / 1000;
					if (s.total >= goal) {
						finish = hit;
					} else if (window.SSNSound && Math.floor(s.total * steps / goal) > Math.floor(count * steps / goal)) {
						SSNSound.cue("plip", 1400);
					}
					if (name) timer = setTimeout(function () { name = ""; refresh(); }, 9000);
				} else {
					fill = s.total / goal;
					hit = finish = -30;
					name = "";
				}
				count = s.total;
				refresh();
			}
		};
	};
})();
