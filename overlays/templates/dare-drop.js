/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#361932", milk = "#fff7d6", cherry = "#ff5375";
	var colors = ["#fa638a", "#68ebcd", "#958aff", "#ffbd39", "#62ccff"];
	SSO.heartScenes.daredrop = function (host, c, goal) {
		var a = SSO.heartArt(host, 488, 524, draw), g = a.g;
		var path = a.path, oval = a.oval, box = a.box, label = a.label, grad = a.gradient;
		var mint = c.palette === "mint", base = mint ? "#54e4c7" : "#ffbc34", edge = mint ? "#1388af" : "#f76833";
		var choices = c.dares.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
		if (!choices.length) choices = ["Chat picks!"];
		var state, produced, progress, hit = -5, chosen, current, pack, bag, timer;
		var duration = c.hold * 1000;
		SSO.onCleanup(host, function () { clearTimeout(timer); });
		// Queue by time and sequence number. Even very large totals need just one timestamp and one shuffled list.
		function tap(s, player, n) {
			var before = Math.floor(s.total / goal), after = Math.floor((s.total + n) / goal);
			if (before === after) return;
			if (!s.seed) s.seed = Date.now() + ":" + Math.random();
			if (!before || Date.now() >= s.start + (before - s.first + 1) * duration) {
				s.start = Date.now();
				s.first = before + 1;
			}
		}
		function pick(index) {
			var group = Math.floor((index - 1) / choices.length);
			if (pack !== group) {
				pack = group;
				var rnd = K.seeded(state.seed + "|" + group);
				bag = choices.slice();
				for (var i = bag.length - 1; i > 0; i--) {
					var j = Math.floor(rnd() * (i + 1)), temp = bag[i];
					bag[i] = bag[j];
					bag[j] = temp;
				}
			}
			return bag[(index - 1) % bag.length];
		}
		function capsule(x, y, r, color, angle) {
			g.save();
			g.translate(x, y);
			g.rotate(angle);
			g.scale(r / 30, r / 30);
			oval(0, 0, 30, 30, grad(-30, 30, ["#ffffff", milk, "#ccb9da"]), ink, 3);
			path("M-30 -1Q0 9 30 -1A30 30 0 0 1 -30 -1Z", grad(0, 30, [color, color, K.shade(color, .66)]), ink, 2);
			path("M-27 4Q0 12 27 4", null, "#ffffff70", 2);
			oval(-12, -17, 10, 4, "#fff", null, 0, -.54);
			oval(0, 4, 9, 9, color, ink, 2);
			oval(0, 4, 4, 4, milk);
			g.restore();
		}
		function machine(t, turn, shake) {
			// Bunny ears, glass hopper and the two rows of loose capsules.
			[-1, 1].forEach(function (s) {
				g.save();
				g.translate(244 + s * 89, 55);
				g.rotate(s * (.45 + .12 * shake));
				oval(0, 0, 26, 57, milk, ink, 6);
				oval(0, 0, 12, 43, "#ff9ba4");
				g.restore();
			});
			box(47, 273, 394, 232, 64, edge, ink, 7);
			box(55, 264, 378, 205, 47, grad(255, 459, [milk, base, base, edge]), ink, 5);
			box(74, 79, 340, 201, 52, grad(82, 277, ["#236d99", "#77dcf7", "#e1ffff"]), ink, 6);
			g.save();
			g.clip();
			for (var i = 0; i < 23; i++) {
				var behind = i < 12;
				var x = 106 + (i % 6) * 55 + (i % 12 > 5 ? 19 : 0);
				var y = 187 + Math.floor(i / 6) * 32 + 21 * Math.sin(i * 3.28);
				if (behind) y -= 4;
				var jump = Math.sin(t * 17 + i * 3.1);
				capsule(x + jump * shake * 13, y - (1 + jump) * 16 * shake, behind ? 27 : 30,
					colors[(i * 3) % 5], i * 1.12 + shake * jump);
			}
			path("M87 158Q94 115 130 112L101 287L78 245ZM149 112H166L124 288H114Z", "#ffffff48");
			path("M392 154Q401 174 398 210", null, "#ffffffad", 8);
			g.restore();
			box(61, 260, 366, 25, 12, edge, ink, 5);
			box(64, 261, 360, 12, 6, base);
			box(105, 45, 278, 84, 39, edge, ink, 6);
			box(109, 41, 270, 78, 37, base, ink, 5);
			box(126, 52, 236, 56, 27, ink);
			label("DARE", 188, 79, 32, milk, 102);
			label("DROP", 297, 79, 32, mint ? base : "#ff89a6", 99);
			oval(244, 39, 19, 19, base, ink, 4);
			path("M244 35C233 22 221 41 244 51C267 41 255 22 244 35Z", cherry, ink, 1.5);
			oval(154, 355, 62, 61, edge, ink, 5);
			oval(154, 350, 54, 54, milk, ink, 4);
			g.save();
			g.translate(154, 350);
			g.rotate(-.43 + turn * K.TAU);
			oval(0, 0, 42, 42, "#ff6b88", ink, 4);
			box(-17, -47, 34, 94, 15, "#e53162", ink, 4);
			box(-17, -48, 28, 89, 14, cherry, ink, 3);
			box(-10, -40, 8, 38, 4, "#ffacc3");
			g.restore();
			box(250, 304, 139, 100, 30, milk, ink, 5);
			box(261, 314, 117, 80, 23, ink);
			box(265, 343, 109, 47, 20, "#612b50");
			if (turn > .15) {
				g.save();
				K.rr(g, 262, 315, 115, 77, 22);
				g.clip();
				var r = K.ease.bounce(K.ramp(.15, .86, turn));
				capsule(317, 279 + 82 * r, 30, colors[current % 5], turn * 4);
				g.restore();
			} else label("?", 318, 352, 49, milk, 60);
			[-1, 1].forEach(function (s) {
				g.save();
				g.translate(244, 0); g.scale(s, 1);
				path("M-169 166L-203 147L-201 176L-224 186L-202 199L-206 226L-169 208Z", base, ink, 4);
				oval(-186, 187, 6, 6, milk);
				g.restore();
			});
		}
		function ticket(item, number, reveal) {
			g.save();
			g.translate(244, 196);
			g.scale(reveal, reveal);
			box(-225, -74, 450, 158, 23, "#a52d56", ink, 5);
			box(-225, -78, 450, 152, 22, milk, ink, 5);
			g.setLineDash([6, 7]);
			box(-215, -68, 430, 132, 16, null, cherry, 2);
			g.setLineDash([]);
			box(-117, -88, 234, 34, 17, ink);
			label("CHALLENGE #" + number.toLocaleString(), 0, -71, 18, milk, 206);
			var words = item.split(/\s+/), lines = [""];
			g.font = '900 31px "Segoe UI",sans-serif';
			words.forEach(function (word) {
				var i = lines.length - 1, line = lines[i] ? lines[i] + " " + word : word;
				if (lines[i] && i < 2 && g.measureText(line).width > 365) lines.push(word);
				else lines[i] = line;
			});
			lines.forEach(function (line, i) {
				label(line, 0, 6 + (i - (lines.length - 1) / 2) * 32, lines.length === 3 ? 27 : 32, ink, 390);
			});
			g.restore();
		}
		function draw(t) {
			var now = Date.now(), n = produced ? Math.min(produced, state.first + Math.floor(Math.max(0, now - state.start) / duration)) : 0;
			var age = n ? (now - state.start - (n - state.first) * duration) / 1000 : 0;
			if (n !== current) {
				if (n && current !== null && age < 1 && window.SSNSound) SSNSound.cue();
				current = n;
				chosen = n ? pick(n) : "";
			}
			var active = n && age < c.hold;
			var reveal = !active ? 0 : a.reduced ? 1 : K.ease.back(K.ramp(.74, 1.16, age)) * K.smooth(c.hold, c.hold - .4, age);
			var turn = !active ? 0 : a.reduced ? 1 : K.smooth(0, 1, age);
			var shake = a.reduced ? 0 : Math.max(K.ramp(.64, 0, t - hit), n ? K.ramp(.82, .45, age) : 0);
			machine(t, turn, shake);
			if (reveal > 0) ticket(chosen, n, reveal);
			box(32, 425, 424, 84, 35, ink, ink, 6);
			box(32, 422, 424, 79, 34, ink, milk, 3);
			var title = produced > n ? (produced - n).toLocaleString() + " queued" : SSO.heartWords(c).verb + " to play";
			label(title, 138, 448, 22, milk, 172);
			label(progress.toLocaleString() + " / " + goal.toLocaleString(), 338, 448, 22, base, 177);
			box(61, 469, 366, 15, 7, "#643957");
			if (progress) box(61, 469, Math.max(4, 366 * progress / goal), 15, 7, base);
			var summary = progress + " / " + goal + ". " + produced + " unlocked" + (active ? ". #" + n + " " + chosen : "");
			g.canvas.setAttribute("aria-label", summary);
			if (shake > 0 || active && !a.reduced && (age < 1.3 || age >= c.hold - .42)) return true;
			if (active) {
				clearTimeout(timer);
				timer = setTimeout(function () { a.wake(summary); }, (c.hold - age - (a.reduced ? 0 : .42)) * 1000);
			}
			return false;
		}
		return {
			continuous: true,
			tap: tap,
			update: function (s, delta) {
				clearTimeout(timer);
				if (s !== state) pack = current = null;
				state = s;
				produced = Math.floor(s.total / goal);
				progress = s.total % goal;
				hit = delta ? performance.now() / 1000 : -5;
				a.wake("Dare Drop");
			}
		};
	};
})();
