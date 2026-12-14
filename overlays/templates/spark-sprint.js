/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	SSO.heartScenes.sparksprint = function (host, c, goal) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var path = a.path, box = a.box, grad = a.gradient, label = a.label;
		var solar = c.neon === "solar", ink = "#100f22", white = "#fffef5";
		var low = solar ? "#ff465f" : "#7279ff", mid = solar ? "#ff7a19" : "#00edff", top = solar ? "#fff245" : "#c6ff47";
		var words = SSO.heartWords(c, goal), font = 'italic 900 # "Arial Black", "Segoe UI", sans-serif';
		var seconds = Math.round(c.seconds), prize = c.prize.trim() || "Overdrive";
		var count = 0, best = 0, hit = -10, crossing = -10, fill = 0, timer;
		// Bucket adjacent taps so a long, busy stream never needs to keep individual messages.
		function expire(s, now) {
			while (s.charge.length && s.charge[0][0] + seconds * 1000 <= now) s.current -= s.charge.shift()[1];
		}
		function tap(s, player, amount) {
			var now = Date.now();
			if (!s.charge) {
				s.charge = [];
				s.current = 0;
			}
			expire(s, now);
			var slot = Math.floor(now / 100) * 100;
			var last = s.charge[s.charge.length - 1];
			if (last && last[0] === slot) last[1] += amount;
			else s.charge.push([slot, amount]);
			if (s.current < goal && s.current + amount >= goal) {
				crossing = performance.now() / 1000;
				if (window.SSNSound) SSNSound.cue(null, 2400);
			}
			s.current += amount;
			s.record = Math.max(s.current, s.record || 0);
		}
		function update(s, delta) {
			clearTimeout(timer);
			var now = Date.now();
			if (s.charge) expire(s, now);
			count = s.current || 0;
			best = s.record || 0;
			if (delta) hit = performance.now() / 1000;
			else if (!s.charge || s !== active) {
				fill = Math.min(count / goal, 1);
				crossing = hit = -10;
			}
			active = s;
			if (s.charge && s.charge.length) timer = setTimeout(function () { update(s, 0); }, Math.max(1, s.charge[0][0] + seconds * 1000 - now));
			a.wake(count + " / " + goal + " " + words.unit + " in " + seconds + "s. Best " + best + (count >= goal ? ". " + prize : ""));
		}
		var active;
		SSO.onCleanup(host, function () { clearTimeout(timer); });
		function bolt(x, y, scale, color) {
			g.save();
			g.translate(x, y);
			g.scale(scale, scale);
			path("M-2 -37 L-28 8 H-7 L-17 39 29 -10 H7 L24 -37Z", color, ink, 4);
			path("M0 -34 H16 L-20 3Z", "#ffffff8c");
			g.restore();
		}
		function rail(x, flip, t, win) {
			g.save();
			g.translate(x, 0);
			if (flip) g.scale(-1, 1);
			path("M0 168 L30 189 30 758 0 784Z", ink, low, 2);
			for (var i = 0; i < 24; i++) {
				var level = K.ramp(i, i + 1, fill * 24);
				var color = i >= 20 ? top : i >= 10 ? mid : low;
				g.save();
				g.translate(4, 768 - i * 24);
				g.transform(1, -.32, 0, 1, 0, 0);
				box(0, -16, 22, 16, 2, "#342f4c");
				if (level) {
					var size = level * (22 + (i % 4 === 3 ? 9 : 0) + (win ? 9 + Math.sin(t * 8 + i / 2) * 5 : 0));
					box(0, -16, size, 16, 2, color);
					box(0, -15, size, 3, 1, "#ffffff88");
					if (win) {
						g.globalAlpha = .76 * Math.pow(.5 + .5 * Math.cos(i * .65 - t * 6), 5);
						box(0, -16, size, 16, 2, white);
					}
				}
				g.restore();
			}
			if (fill > 0) bolt(24, 760 - 552 * fill, .69, win ? top : white);
			g.restore();
		}
		function draw(t, dt) {
			var win = count >= goal, target = Math.min(1, count / goal);
			fill = a.reduced ? target : K.lerp(fill, target, 1 - Math.exp(-dt * 9));
			if (Math.abs(target - fill) < .0005) fill = target;
			var age = t - crossing, boost = a.reduced ? 0 : K.ramp(.55, 0, t - hit), neon = win ? top : mid;
			var arc = grad(38, 500, [low, mid, top], true);
			if (!a.reduced && age < 1.7) {
				g.save();
				g.globalAlpha = K.ramp(1.7, .6, age);
				for (var j = 0; j < 16; j++) {
					bolt(j % 2 ? 75 + 28 * Math.sin(j) : 465 - 28 * Math.cos(j), 920 - age * 845 + j * 26, .32 + .02 * j, j % 3 ? top : low);
				}
				g.restore();
			}
			rail(5, false, a.reduced ? 0 : t, win);
			rail(535, true, a.reduced ? 0 : t, win);
			path("M19 62 L62 26 H520 L487 131 453 154 H57 L19 134Z", ink, low, 5);
			path("M25 68 L66 34 H507 L477 123 446 146 H68Z", grad(28, 148, ["#342a52", ink]));
			path("M25 69 L66 34 H500 M97 146 H445 L474 124", null, neon, 3);
			path("M19 85 L71 42 H144 L106 137 H28Z", arc);
			bolt(80, 88, 1.25 + boost * .12, white);
			label(win ? prize.toUpperCase() : "SPARK SPRINT", 305, 74, 38, white, 311, font);
			label(win ? "KEEP IT CHARGED!" : words.verb.toUpperCase() + " TO CHARGE", 295, 117, 19, neon, 301, font);
			for (var i = 0; i < 37; i++) {
				var h = (9 + 36 * fill) * (.5 + .5 * Math.sin(i * 3.9 + (a.reduced ? 0 : t * 6))) * (1 + boost);
				box(92 + i * 9.6, 825 - h, 6, h + 9, 2, i % 2 ? low : mid, ink, 1);
			}
			path("M53 812 H498 L470 895 H27Z", ink, arc, 5);
			path("M63 822 H136 L116 885 H42Z", neon);
			SSO.audienceSign(a, words.icon, 89, 854, 40, ink);
			label(count.toLocaleString() + " / " + goal.toLocaleString() + " " + words.unit, 299, 853, 31, white, 307, font);
			path("M141 895 H399 L380 933 H121Z", arc, ink, 4);
			label("BEST IN " + seconds + "s    " + best.toLocaleString(), 259, 913, 21, ink, 221, font);
			return !a.reduced && (fill !== target || win || boost > 0 || age < 1.8);
		}
		return {
			tap: tap, update: update, continuous: true,
			preview: function (mode, s, sample) {
				if (mode === "finish") sample(Math.max(1, goal - (s.current || 0)));
				else if (mode === "init") sample(Math.floor(goal * .67));
				else sample(mode === "test" ? 1 : Math.ceil(goal / 6));
			}
		};
	};
})();
