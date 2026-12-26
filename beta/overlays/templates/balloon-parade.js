/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	SSO.heartScenes.balloonparade = function (host, c, goal) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var path = a.path, oval = a.oval, label = a.label, box = a.box, grad = a.gradient;
		var night = c.sky === "night", ink = night ? "#251749" : "#572642", cream = "#fff8dc", honey = "#ffcc59";
		var sky = night ? "#5347a7" : "#ffab7a", cloud = night ? "#9796ec" : "#ffe3b4";
		var paints = night ? ["#8062ed", "#ff82bd", "#32cee1", "#ec62c9"] : ["#fa546d", "#36c7bd", "#ff933e", "#4687e6"];
		var words = SSO.heartWords(c, goal), title = c.prize.trim() || "We took flight!";
		var count = 0, hit = -30, done = -30, fleet = [], latest = "", level = 0, tick = 0, lane = 0;
		function balloon(x, y, scale, i, t) {
			var color = paints[i % 4];
			g.save();
			g.translate(x, y);
			g.rotate(.065 * Math.sin(i * 3 + t * 1.4));
			g.scale(scale, scale);
			path("M-22 32 L-15 78 H15 L22 32 M-9 41 L-6 70 M9 41 L6 70", null, ink, 3);
			path("M-19 69 H19 L14 89 Q0 94 -14 89Z", "#cd663c", ink, 4);
			box(-20, 65, 40, 9, 3, honey, ink, 3);
			path("M-11 77 L-8 85 M-3 77 L-1 86 M6 77 L5 86 M14 77 L11 85", null, honey, 2);
			path("M-20 47 C-30 28 -65 4 -64 -35 C-63 -112 63 -112 64 -35 C65 4 30 28 20 47Z", color, ink, 5);
			path("M-15 46 C-53 -25 -53 -82 0 -90 C53 -82 53 -25 15 46Z", cream, ink, 2.2);
			path("M-6 46 C-23 -60 -15 -89 0 -90 C15 -89 23 -60 6 46Z", color);
			path("M-63 -26 Q-53 -8 -35 -19 Q-22 -5 -12 -16 Q0 -3 12 -16 Q22 -5 35 -19 Q53 -8 63 -26 C54 7 28 31 20 47 H-20 C-28 31 -54 7 -63 -26Z", ink + "30");
			path("M-63 -26 Q-53 -8 -35 -19 Q-22 -5 -12 -16 Q0 -3 12 -16 Q22 -5 35 -19 Q53 -8 63 -26", null, honey, 4);
			oval(-43, -61, 7, 13, "#ffffff8f", null, 0, .58);
			oval(0, -31, 26, 26, honey, ink, 3);
			oval(0, -31, 21, 21, cream);
			SSO.audienceSign(a, words.icon, 0, -31, 28, ink);
			box(-22, 37, 44, 12, 4, honey, ink, 3);
			g.restore();
		}
		function mist(x, y, scale) {
			g.save();
			g.translate(x, y);
			g.scale(scale, scale);
			path("M-60 16 C-93 16 -94 -27 -58 -26 C-48 -66 -3 -55 3 -36 C20 -48 47 -40 51 -21 C94 -28 92 16 67 16Z", grad(-49, 17, [cream, cloud]), ink, 3.5);
			path("M-68 5 H-27 M35 5 H57", null, cream, 4);
			g.restore();
		}
		function banner(t, win) {
			var day = night ? "#44347e" : "#fff2cb";
			g.save();
			g.translate(270, 103);
			path("M-253 -77 Q0 27 253 -77", null, ink, 5);
			for (var i = -6; i <= 6; i++) {
				g.save();
				var x = i * 39;
				g.translate(x, -25 - 52 * x * x / 64009);
				g.rotate(-x / 613 + Math.sin(i * .9 + t * 2) * .05);
				path("M-16 0 H16 L0 31Z", i % 2 ? paints[Math.abs(i) % 4] : honey, ink, 2.5);
				g.restore();
			}
			path("M-158 -45 L-239 -30 -215 4 -228 47 -151 33 M158 -45 L239 -30 215 4 228 47 151 33", paints[0], ink, 4);
			path("M-184 -40 Q0 -79 184 -40 L175 48 Q0 19 -175 48Z", day, ink, 5);
			path("M-174 -32 Q0 -66 174 -32 M-164 38 Q0 12 164 38", null, sky, 3);
			label(win ? title : words.verb + " to lift off", 0, -7, 30, night ? cream : ink, 329);
			g.restore();
		}
		function draw(t, dt) {
			var age = t - hit, win = count >= goal;
			if (!a.reduced) tick += dt;
			level = a.reduced ? count / goal : K.lerp(level, count / goal, 1 - Math.exp(-dt * 3.8));
			var h = 675 - 418 * level;
			if (win) SSO.prizeConfetti(a, t - done, paints.concat(honey));
			mist(48, 311, .56);
			mist(480, 557, .68);
			mist(55, 701, .64);
			for (var i = 0; i < 10; i++) {
				var x = i % 2 ? 506 : 34, y = 214 + i * 53;
				g.save();
				g.translate(x, y);
				g.rotate(i);
				SSO.audienceSign(a, "✦", 0, 0, 15 + 5 * Math.sin(tick * 3 + i), i % 3 ? cream : honey);
				g.restore();
			}
			fleet = fleet.filter(function (b) {
				var u = (t - b.start) / b.time;
				if (u >= 1) return false;
				if (u >= 0) {
					g.save();
					g.globalAlpha = K.smooth(0, .12, u) * K.smooth(1, .84, u);
					balloon(b.x + 12 * Math.sin(u * 6 + b.i), 855 - u * 789, b.size, b.i, tick);
					g.restore();
				}
				return true;
			});
			balloon(68 + Math.sin(tick) * 5, h + 6 * Math.cos(tick), .87, 0, tick);
			balloon(467 + Math.sin(tick + 2) * 5, 188 + h * .72 + 8 * Math.sin(tick), .7, 1, tick);
			banner(tick, win);
			mist(108, 850, 1.16);
			mist(431, 858, 1.11);
			mist(257, 841, 1.75);
			box(69, 803, 402, 106, 48, sky, ink, 5);
			box(76, 796, 388, 104, 46, night ? "#35286e" : cream, ink, 4);
			var fg = night ? cream : ink;
			var show = latest && age < 9;
			label(show ? "Welcome, " + latest + "!" : "Balloon Parade", 270, 828, 22, night ? honey : "#a12b46", 328);
			label(count.toLocaleString() + " / " + goal.toLocaleString() + " " + words.unit, 270, 865, 28, fg, 327);
			return !a.reduced && (fleet.length || Math.abs(level - count / goal) > .0001 || age < 2 || t - done < 3);
		}
		var timer;
		SSO.onCleanup(host, function () { clearTimeout(timer); });
		function refresh() {
			a.wake(count + " / " + goal + " " + words.unit + (latest ? ". Welcome, " + latest : "") + (count >= goal ? ". " + title : ""));
		}
		return {
			tap: function (s, player) {
				latest = c.names && player && player.name || "";
			},
			update: function (s, delta) {
				var t = performance.now() / 1000;
				clearTimeout(timer);
				if (!delta) {
					hit = done = -30;
					latest = "";
					fleet.length = 0;
					lane = 0;
					level = s.total / goal;
				} else {
					hit = t;
					var win = s.total >= goal;
					if (win) done = t;
					if (!win && window.SSNSound) SSNSound.cue("puff", 2200);
					if (latest) timer = setTimeout(function () { latest = ""; refresh(); }, 9000);
					if (!a.reduced) {
						if (win) fleet.length = 0;
						// Stagger repeated launches in each lane. The two large balloons own the outside edges.
						var n = win ? 12 : Math.min(5, delta);
						var last = fleet.length ? fleet[fleet.length - 1].start : -1;
						for (var i = 0; i < n && (win || last < t + 1); i++) {
							var index = lane++;
							last = Math.max(t, last + (win ? .16 : .32));
							fleet.push({ start: last, time: 3.8, size: .39 + .06 * (index % 3),
								x: win ? [148, 311, 228, 392][index % 4] : index % 2 ? 153 : 387, i: index });
						}
					}
				}
				count = s.total;
				refresh();
			}
		};
	};
})();
