/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	SSO.heartScenes.prizeladder = function (host, c, goal, steps) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var path = a.path, box = a.box, oval = a.oval, grad = a.gradient, label = a.label;
		var right = c.side === "right", pier = c.venue === "pier";
		var ink = pier ? "#113353" : "#231440", paper = pier ? "#ffecca" : "#f3e5ff";
		var base = pier ? "#075576" : "#462872", accent = pier ? "#ff9054" : "#ff75bb";
		var bright = pier ? "#ffce53" : "#d0fa50", won = pier ? "#65edde" : "#72eacf";
		var words = SSO.heartWords(c, goal), count = 0, next = 0, queue = [], stamp = -10, hit = -10;
		var layout = Math.min(115, 606 / steps.length);
		function gift(size, x, y, tilt, color, ribbon) {
			g.save();
			g.translate(x, y);
			g.rotate(tilt);
			g.scale(size / 48, size / 48);
			path("M0 -7 Q-9 -31 -19 -20 Q-28 -8 0 -7 Q27 -9 18 -21 Q8 -30 0 -7Z", null, ink, 9);
			path("M0 -7 Q-9 -31 -19 -20 Q-28 -8 0 -7 Q27 -9 18 -21 Q8 -30 0 -7Z", null, ribbon, 4);
			box(-21, -5, 42, 28, 4, color, ink, 3);
			box(-21, -2, 42, 9, 1, ink + "47");
			box(-24, -11, 48, 12, 3, color, ink, 3);
			box(-5, -10, 10, 32, 1, ribbon, ink, 2);
			g.restore();
		}
		function ticket(i, current, p) {
			var earned = i < next, active = i === next;
			var tint = earned ? won : active ? bright : paper;
			var x = right ? 437 : 103;
			g.save();
			g.translate(x, 741 - layout * i);
			g.rotate((right ? -1 : 1) * (active ? -.055 : .018));
			var s = (active ? 1.04 : .92) + (current ? Math.sin(p * Math.PI) * .09 : 0);
			g.scale(s, s);
			// Perforated ticket with a contrasting stub and a punched edge.
			var cut = "M-77 -44 H33 Q41 -31 49 -44 H77 Q89 -44 89 -32 V32 Q89 44 77 44 H49 Q41 31 33 44 H-77 Q-89 44 -89 32 V10 Q-70 0 -89 -10 V-32 Q-89 -44 -77 -44Z";
			g.save();
			g.translate(2, 6);
			path(cut, ink, ink, 5);
			g.restore();
			var mask = path(cut, tint, ink, 4);
			g.save();
			g.clip(mask);
			box(42, -45, 51, 90, 1, active ? accent : earned ? ink : base);
			for (var n = -31; n < 32; n += 8) box(38, n, 2, 4, 1, ink);
			g.restore();
			var item = steps[i];
			label(item.n.toLocaleString(), -20, -14, 25, ink, 106);
			label(item.title, -20, 14, 17, ink, 105);
			if (earned) {
				oval(65, 0, 16, 16, won);
				path("M56 0 L62 7 74 -7", null, ink, 5);
			} else if (active) gift(33, 65, 0, .1, paper, bright);
			else {
				path("M57 -4 V-10 A8 8 0 0 1 73 -10 V-4", null, paper, 4);
				box(53, -5, 24, 20, 4, paper);
				oval(65, 4, 3, 4, ink);
			}
			g.restore();
		}
		function draw(t) {
			var age = t - stamp;
			if (queue.length && age >= 2.7) {
				queue.shift();
				stamp = t;
				age = 0;
				if (queue.length && window.SSNSound) SSNSound.cue();
			}
			var win = next === steps.length, show = queue.length > 0, hero = show ? queue[0] : win ? next - 1 : next;
			var current = steps[hero], hue = show || win ? won : bright;
			var kick = a.reduced ? 0 : K.ramp(.6, 0, t - hit) * Math.sin(13 * (t - hit));
			var p = !a.reduced ? K.ramp(0, .4, age) : 1;
			if (show) SSO.prizeConfetti(a, age, [bright, won, accent, paper]);
			for (var i = 0; i < steps.length; i++) ticket(i, show && i === hero, p);
			g.save();
			g.translate(270, 95);
			g.rotate(-.025);
			g.scale(1 + .05 * Math.sin(p * Math.PI), 1 + .05 * Math.sin(p * Math.PI));
			box(-213, -55, 441, 131, 17, accent, ink, 5);
			box(-222, -64, 442, 130, 17, ink, ink, 6);
			box(-217, -59, 432, 120, 14, grad(-58, 61, [base, ink]), paper, 2);
			box(-113, -73, 274, 37, 8, hue, ink, 4);
			label(show ? "UNLOCKED" : win ? "ALL UNLOCKED" : "NEXT AT " + current.n.toLocaleString(), 24, -55, 21, ink, 251);
			gift(82, -171, 0, -.14 + kick * .18 + .38 * Math.sin(p * Math.PI), accent, hue);
			label(current.title, 34, -2, 36, paper, 302);
			var need = current.n - count;
			label(show || win ? current.n.toLocaleString() + " " + SSO.heartWords(c, current.n).unit :
				need.toLocaleString() + " more " + SSO.heartWords(c, need).unit, 34, 36, 20, hue, 294);
			g.restore();
			box(35, 827, 470, 99, 18, base, ink, 5);
			box(31, 819, 470, 99, 18, ink, ink, 4);
			box(41, 829, 67, 78, 11, hue);
			SSO.audienceSign(a, words.icon, 74, 868, 38 + kick * 9, ink);
			label(count.toLocaleString() + " " + SSO.heartWords(c, count).unit, 124, 848, 27, paper, 350, null, "left");
			label(win ? steps.length + " / " + steps.length + " unlocked" : words.verb + " to unlock", 124, 880, 18, hue, 295, null, "left");
			var n = win ? goal : steps[next].n, last = next ? steps[next - 1].n : 0;
			var ratio = win ? 1 : (count - last) / (n - last);
			box(124, 897, 351, 7, 3, base);
			if (ratio) box(124, 897, 351 * ratio, 7, 3, hue);
			return show || !a.reduced && (t - hit < .65 || age < .42);
		}
		return {
			update: function (s, delta) {
				var t = performance.now() / 1000;
				count = s.total;
				if (!delta) {
					next = 0;
					hit = stamp = -20;
					queue.length = 0;
				} else {
					hit = t;
					if (!queue.length && next < steps.length && count >= steps[next].n) {
						stamp = t;
						if (window.SSNSound) SSNSound.cue();
					}
				}
				while (next < steps.length && count >= steps[next].n) {
					if (delta) queue.push(next);
					next++;
				}
				a.wake(count + " / " + goal + " " + words.unit + ". " + next + " unlocked. " +
					(next < steps.length ? "Next " + steps[next].title : steps[next - 1].title));
			},
			preview: function (mode, s, sample) {
				var remaining = steps.filter(function (v) { return s.total < v.n; });
				if (!remaining.length) return;
				var gap = remaining[0].n - s.total;
				if (mode === "init") sample(Math.floor(((remaining[1] || remaining[0]).n - s.total) * .65));
				else sample(mode === "test" ? 1 : mode === "finish" ? gap : Math.ceil(gap / 3));
			}
		};
	};
})();
