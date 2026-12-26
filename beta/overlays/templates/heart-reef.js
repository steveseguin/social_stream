/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#0b253b", pearl = "#ffffef", gold = "#ffd95c";
	var fish = [
		["#ff9f43", "#ee4c37", "#fff3bd"], ["#76f4fb", "#2f84e2", "#213982"],
		["#ffe763", "#fd9135", "#f8595b"], ["#ffa9e0", "#d14cca", "#fff6ba"],
		["#b5f45a", "#19af8b", "#06546c"], ["#baa9ff", "#7953ee", "#fff4ea"]
	];
	SSO.heartScenes.heartreef = function (host, c, goal) {
		var a = SSO.heartArt(host, 800, 344, draw), g = a.g;
		var path = a.path, oval = a.oval, box = a.box, grad = a.gradient, label = a.label;
		var deep = c.water === "deep", cache, viewers = [], last, turn = 0;
		var turquoise = deep ? "#b9a1ff" : "#69ffe0";
		function coral(x, y, size, color, angle) {
			g.save();
			g.translate(x, y);
			g.scale(size, size);
			g.rotate(angle);
			var shape = "M0 18Q6 -29 -7 -77M0 -10Q-30 -13 -32 -54M-2 -36Q18 -40 22 -83M18 -56Q39 -56 37 -76M-4 -61Q-17 -60 -20 -97M-28 -37Q-47 -34 -50 -57";
			path(shape, null, ink, 15);
			path(shape, null, color, 10);
			g.translate(-1, -2);
			path(shape, null, "#ffffff42", 3);
			g.restore();
		}
		function reef() {
			var rnd = K.seeded("tidal pool");
			box(5, 10, 790, 330, 46, ink, ink, 6);
			box(5, 5, 790, 329, 46, grad(5, 332, deep ? ["#47308f", "#243974", "#0e1845"] : ["#34dfd8", "#0578a8", "#043968"]), turquoise, 5);
			g.save();
			g.clip();
			g.fillStyle = grad(0, 290, ["#d9fffd48", "#ffffff00"]);
			for (var i = 0; i < 14; i++) {
				var x = rnd() * 960, width = 12 + rnd() * 48;
				g.beginPath();
				g.moveTo(x, 0); g.lineTo(x + width, 0); g.lineTo(x - 142 + width, 310); g.lineTo(x - 150, 310);
				g.fill();
			}
			for (i = 0; i < 140; i++) oval(rnd() * 800, 40 + rnd() * 265, 1.3, 1.3, "#ffffff56");
			for (i = 0; i < 46; i++) {
				x = rnd() * 800;
				var y = 308 - rnd() * 50;
				oval(x, y + 40, 25, 48, deep ? "#1c1e58" : "#05547a", null, 0, rnd() - .5);
				path("M" + x + " 328q-30 -38 5 -60t5 -40", null, deep ? "#2c2770" : "#095675", 6);
			}
			coral(51, 319, 1.5, deep ? "#8c62dc" : "#ff7577", -.21);
			coral(749, 301, 1.48, deep ? "#f260cd" : "#22d6bf", .21);
			coral(504, 344, .65, "#cc69b8", .23);
			coral(233, 351, .75, "#55da9f", -.27);
			path("M-4 283Q120 344 263 307T500 309T805 279V348H-4Z", deep ? "#45437e" : "#228896", ink, 3);
			for (i = 0; i < 52; i++) {
				x = rnd() * 813;
				oval(x, 326 + rnd() * 15 - Math.cos(x / 52) * 7, 8 + rnd() * 15, 9, [ink, "#3c7798", "#1f527e"][i % 3], ink, 2);
			}
			for (i = 0; i < 5; i++) {
				g.save();
				g.translate(42 + 176 * i, 310 + i % 2 * 8);
				g.rotate(i);
				path("M0 -16L5 -5L18 -4L8 4L10 16L0 10L-11 16L-8 3L-17 -5L-5 -5Z", i % 2 ? gold : "#ff8070", ink, 2);
				oval(-1, -3, 2, 2, pearl);
				g.restore();
			}
			g.restore();
			box(22, 16, 216, 46, 23, ink, turquoise, 2);
			path("M52 34C42 17 25 36 52 51C79 36 62 17 52 34Z", "#ff5f7c", pearl, 2);
			label("Heart Reef", 147, 38, 28, pearl, 155);
			box(258, 18, 519, 41, 21, "#061d39dd");
		}
		function swimmer(item, slot, t) {
			var ratio = Math.min(1, item.likes / goal), p = fish[item.color];
			var f = t * .77 + item.seed, direction = slot % 2 ? -1 : 1;
			var x = 120 + (slot % 4) * 187 + 19 * Math.sin(f), y = (slot < 4 ? 121 : 245) + Math.sin(f * 2) * 3;
			var pulse = a.reduced ? 0 : K.ramp(.76, 0, t - item.hit);
			var scale = (.56 + .35 * Math.sqrt(ratio)) * (1 + .07 * pulse);
			g.save();
			g.translate(x, y);
			g.scale(direction * scale, scale);
			g.rotate(Math.sin(f) * .06);
			g.save();
			g.translate(-35, 0);
			g.rotate(Math.cos(f * 6) * .19);
			path("M5 -6Q-31 -39 -38 -28Q-30 0 -38 27Q-33 38 5 7Z", p[1], ink, 4);
			path("M-6 -2L-29 -18M-7 4L-31 15", null, p[0], 4);
			g.restore();
			path("M-22 -19Q-15 -48 19 -42L27 -15M-23 19Q-17 42 11 39L18 18", p[1], ink, 4);
			oval(1, 0, 46, 32, grad(-32, 32, [p[0], p[0], p[1]]), ink, 4);
			g.save();
			g.clip();
			if (item.color % 3 === 0) {
				path("M-22 -31Q-39 -6 -25 26M4 -36Q-5 -9 8 32", null, ink, 15);
				path("M-22 -31Q-39 -6 -25 26M4 -36Q-5 -9 8 32", null, p[2], 10);
			} else if (item.color % 3 === 1) {
				path("M-46 0Q-15 -21 13 -18Q-11 -6 -5 17Q-15 4 -45 10Z", p[2]);
				oval(-10, -11, 9, 4, p[0]);
			} else {
				for (var j = 0; j < 9; j++) oval(j % 3 * 11 - 28, Math.floor(j / 3) * 12 - 17, 3.8, 4, p[2]);
			}
			oval(10, 33, 38, 14, "#fff9d1ab");
			g.restore();
			oval(-8, 7, 17, 10, p[1], ink, 3, -.48 + .18 * Math.sin(t * 5));
			path("M-19 -22Q-3 -29 10 -25", null, "#ffffff88", 4);
			if (!a.reduced && f % 4 < .08) path("M17 -3Q25 -12 31 -3", null, ink, 4);
			else {
				oval(24, -4, 11, 13, pearl, ink, 2.5);
				oval(26, -4, 7, 9, ink);
				oval(28, -8, 2.8, 3, "#fff");
			}
			oval(20, 11, 8, 4, "#ff8c81");
			path("M33 9Q38 16 42 8", null, ink, 3);
			if (ratio === 1) {
				g.translate(7, -27);
				g.rotate(.18);
				path("M-17 0L-23 -23L-9 -14L0 -29L9 -14L23 -23L17 0Z", gold, ink, 3);
				box(-18, -6, 36, 7, 3, "#f59c20", ink, 2);
				oval(0, -10, 4, 4, "#fa3372");
			}
			g.restore();
			if (c.names) {
				box(x - 72, y + 34, 144, 27, 13, ink, pulse ? gold : p[0], 2);
				label(item.name, x, y + 47, 17, pearl, 123);
			}
			if (pulse) {
				g.globalAlpha = pulse;
				label("+" + item.delta.toLocaleString(), x - direction * 56, y - 32 - (1 - pulse) * 14, 21, gold, 65);
				g.globalAlpha = 1;
			}
		}
		function draw(time) {
			var t = a.reduced ? 1 : time;
			if (!cache) {
				cache = K.canvas(1600, 688);
				reef();
				cache.getContext("2d").drawImage(g.canvas, 0, 0);
			} else g.drawImage(cache, 0, 0, 800, 344);
			for (var j = 0; j < 24; j++) {
				var y = 292 - (t * (13 + j % 5 * 5) + j * 19) % 217;
				var x = 22 + j * 51 % 746 + Math.sin(t + j) * 11;
				var r = 3 + j % 6;
				oval(x, y, r, r, "#ffffff18", "#daffff88", 1.5);
				oval(x - r * .32, y - r * .37, r * .23, r * .16, "#fff");
			}
			if (last) {
				label(c.names ? last.name : "Latest fish", 375, 38, 20, pearl, 195);
				label(last.likes.toLocaleString() + " " + SSO.heartWords(c, last.likes).unit, 560, 38, 20, gold, 143);
				label(goal.toLocaleString() + " to crown", 705, 38, 17, turquoise, 119);
				viewers.forEach(function (item, i) { swimmer(item, i, t); });
			} else {
				label(goal.toLocaleString() + " " + SSO.heartWords(c, goal).unit + " for a crown", 518, 38, 22, gold, 440);
				box(206, 124, 388, 62, 31, ink, turquoise, 3);
				label(SSO.heartWords(c).verb + " to add your fish", 400, 154, 30, pearl, 342);
			}
			return !a.reduced;
		}
		// Only the eight most recently active fish need a swimming lane. Keep the score of every visitor.
		var hits = new Map();
		return {
			continuous: true,
			tap: function (s, player, amount) {
				var item = s.players.get(player.key);
				if (!item) item = { likes: 0, color: s.players.size % fish.length, seed: K.seeded(player.key)() * 4 };
				if (item.likes < goal && item.likes + amount >= goal && window.SSNSound) SSNSound.cue(null, 1800);
				item.likes += amount;
				item.name = player.name;
				s.players.set(player.key, item);
				if (!s.lanes) s.lanes = [];
				if (!s.recent) s.recent = [];
				var i = s.recent.indexOf(player.key);
				if (i >= 0) s.recent.splice(i, 1);
				else if (s.lanes.length < 8) s.lanes.push(player.key);
				else s.lanes[s.lanes.indexOf(s.recent.shift())] = player.key;
				s.recent.push(player.key);
				hits.set(player.key, (hits.get(player.key) || 0) + amount);
			},
			update: function (s, delta) {
				if (!delta) turn = 0;
				viewers = (s.lanes || []).map(function (key, i) {
					var before = viewers[i], n = hits.get(key);
					var hit = delta && n ? performance.now() / 1000 : delta && before ? before.hit : -1;
					return Object.assign({ hit: hit, delta: n || (before && before.delta) }, s.players.get(key));
				});
				hits.clear();
				last = s.recent && s.players.get(s.recent[s.recent.length - 1]);
				a.wake(s.players.size + " fish" + (last ? ". " + (c.names ? last.name : "Latest fish") + " " + last.likes + " / " + goal : ""));
			},
			preview: function (mode, s, sample) {
				if (mode === "init") [1, .21, .67, .14, .3, .84, 1, .58].forEach(function (f, i) { sample(Math.max(1, Math.round(f * goal)), i); });
				else if (mode === "finish") sample(goal, 8);
				else if (mode === "test" || mode === "burst") sample(mode === "test" ? 1 : Math.ceil(goal / 3), (turn++ + 1) % 10);
			}
		};
	};
})();
