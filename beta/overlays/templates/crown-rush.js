/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#130d2e", gold = "#ffcb43", light = "#fff5a5", white = "#fffdf7";
	SSO.heartScenes.crownrush = function (host, c) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var oval = a.oval, path = a.path, box = a.box, grad = a.gradient, label = a.label;
		var jade = c.court === "jade";
		var gem = jade ? "#2cf3ae" : "#fc59a1", top = jade ? "#117e76" : "#7337be", base = jade ? "#06404c" : "#361968";
		var state, leaders = [], tick, nextExpiry, changed = -5, hit = -5, turn = 0;
		var font = 'italic 900 # "Segoe UI",sans-serif';
		var seconds = Math.round(c.seconds);
		var icon = SSO.heartWords(c).icon;
		SSO.onCleanup(host, function () { clearTimeout(tick); });
		function tap(s, player, amount) {
			var now = Math.floor(Date.now() / 1000), item = s.players.get(player.key);
			if (!item) {
				item = { name: player.name, times: [], likes: 0 };
				s.players.set(player.key, item);
			}
			item.name = player.name;
			item.likes += amount;
			var tail = item.times[item.times.length - 1];
			if (tail && tail[0] === now) tail[1] += amount;
			else item.times.push([now, amount]);
		}
		// One bucket per active viewer per second. Only the next expiry needs a timer.
		function rank(quiet) {
			clearTimeout(tick);
			var now = Math.floor(Date.now() / 1000), rows = [];
			nextExpiry = Infinity;
			state.players.forEach(function (item, key) {
				var skip = 0;
				while (skip < item.times.length && item.times[skip][0] + seconds <= now) {
					item.likes -= item.times[skip++][1];
				}
				if (skip) item.times.splice(0, skip);
				if (!item.times.length) { state.players.delete(key); return; }
				nextExpiry = Math.min(nextExpiry, item.times[0][0] + seconds);
				var place = 0;
				while (place < rows.length && rows[place].likes >= item.likes) place++;
				if (place < 3) {
					rows.splice(place, 0, { key: key, name: item.name, likes: item.likes });
					if (rows.length > 3) rows.pop();
				}
			});
			if (nextExpiry < Infinity) tick = setTimeout(rank, Math.max(1, nextExpiry * 1000 - Date.now()));
			if (rows.length && (!leaders.length || rows[0].key !== leaders[0].key)) {
				changed = performance.now() / 1000;
				if (!quiet && window.SSNSound) SSNSound.cue(null, 3000);
			}
			leaders = rows;
			a.wake("Last " + seconds + " seconds. " + (rows.length ? rows.slice(0, c.rivals ? 3 : 1).map(function (p) { return p.name + " " + p.likes; }).join(", ") : "No leader"));
		}
		function star(x, y, r, col) {
			g.save();
			g.translate(x, y);
			g.scale(r / 10, r / 10);
			path("M0 -13Q1 -2 10 0Q1 2 0 13Q-1 2 -10 0Q-1 -2 0 -13Z", col);
			g.restore();
		}
		function jewel(x, y, r, col) {
			g.save(); g.translate(x, y); g.scale(r / 10, r / 10);
			path("M0 -14L12 0L0 14L-12 0Z", col, ink, 2);
			path("M0 -12L-10 0H0Z", "#ffffff99");
			path("M10 0L0 12L-10 0Z", "#42106955");
			path("M0 0V11L10 0Z", "#19135344");
			g.restore();
		}
		function crown(t, scale) {
			g.save();
			g.translate(270, 80 + Math.sin(t * 2) * 3);
			g.scale(scale, scale);
			[-1, 1].forEach(function (s) {
				g.save(); g.scale(s, 1);
				path("M42 -16L147 -39Q145 -22 118 -13L131 -13Q120 3 96 4L110 7Q89 24 48 19Z",
					grad(-35, 15, [white, light, gold, "#df7539"]), ink, 5);
				path("M64 -8L133 -31M76 1L111 -12M72 12L93 5", null, "#bc662e", 2);
				g.restore();
			});
			path("M-56 9L-72 -45L-31 -21L0 -67L31 -21L72 -45L56 9Z", grad(-60, 10, [light, "#ffdd4f", "#ee842b"]), ink, 5);
			path("M-54 5L-61 -30L-28 -9L0 -54L29 -9L60 -30L51 5Z", "#c96727", "#ffdb63", 3);
			path("M-43 1L-50 -16L-27 -2L0 -42L27 -2L50 -16L43 1Z", grad(-48, 3, [gold, light, gold]));
			box(-60, 2, 120, 21, 7, gold, ink, 5);
			box(-54, 5, 108, 5, 2, light);
			oval(0, -62, 9, 9, gold, ink, 3);
			[-1, 1].forEach(function (s) {
				oval(s * 71, -43, 7, 7, gold, ink, 3);
				jewel(s * 38, 12, 6, top);
			});
			jewel(0, -3, 18, gem);
			star(-9, -14, 7 + Math.sin(t * 5) * 3, white);
			star(92, -39, 9, light);
			star(-115, -41, 5, white);
			g.restore();
		}
		function banner() {
			[-1, 1].forEach(function (s) {
				g.save();g.translate(270, 92);g.scale(s, 1);
				path("M167 14H255L233 53L254 91H162Z", grad(14, 91, [top, base]), ink, 5);
				path("M185 22H241L219 53L240 82H187", null, gold, 2);
				path("M166 91L200 69H159Z", ink);
				g.restore();
			});
			path("M66 88Q270 59 474 88V165Q270 144 66 165Z", grad(73, 164, [top, base, ink]), ink, 7);
			path("M73 94Q270 66 467 94V158Q270 136 73 158Z", null, gold, 3);
			if (leaders.length) {
				var p = leaders[0];
				label(p.name, 270, 120, 37, white, 349);
			} else label("TAKE THE CROWN", 270, 121, 32, light, 347, font);
			box(104, 151, 332, 45, 22, ink, gold, 3);
			if (leaders.length) {
				var value = leaders[0].likes;
				label(value.toLocaleString() + " " + SSO.heartWords(c, value).unit, 191, 172, 22, light, 143);
				box(271, 162, 2, 22, 1, gold);
				label("Last " + seconds + "s", 352, 172, 20, white, 129);
			} else label("Most " + SSO.heartWords(c).unit + " in " + seconds + " seconds", 270, 172, 21, white, 298);
		}
		function rival(index) {
			var player = leaders[index], color = index === 1 ? "#dbe8ff" : "#ffac76";
			g.save();
			g.translate(index === 1 ? 150 : 390, 782);
			path("M-108 -29H104L113 5L87 44H-92L-113 6Z", grad(-33, 44, [base, ink]), ink, 7);
			path("M-105 -29H104L113 5L88 44H-92L-113 6Z", null, color, 2);
			box(-31, -51, 62, 27, 13, color, ink, 3);
			label("#" + (index + 1), 0, -37, 19, ink, 49, font);
			label(player ? player.name : "Open spot", 0, -4, 22, white, 196);
			label(player ? player.likes.toLocaleString() + " " + SSO.heartWords(c, player.likes).unit : SSO.heartWords(c).verb + " to join", 0, 24, 17, color, 153);
			g.restore();
		}
		function draw(time) {
			var t = a.reduced ? 1 : time, pulse = a.reduced ? 0 : K.ramp(1.25, .15, time - hit);
			var win = !leaders.length || a.reduced ? 0 : K.ramp(1.8, .2, time - changed);
			if (c.rivals) { rival(1); rival(2); }
			g.save();
			g.translate(0, 34);
			g.save();
			g.translate(0, 12);
			banner();
			g.restore();
			crown(t, 1 + .08 * win * Math.sin(10 * (time - changed)));
			g.restore();
			if (pulse || win) {
				g.globalAlpha = Math.max(win, pulse);
				for (var i = 0; i < 20; i++) {
					var x = 24 + Math.sin(t * 3 + i) * 7;
					var y = 710 - ((i * 171 + t * 172) % 450);
					if (i % 2) x = 540 - x;
					if (i % 3) star(x, y, 4 + i % 8, i % 2 ? gold : light);
					else {
						g.save();
						g.translate(x, y);
						g.scale(.8, .8);
						g.rotate(Math.sin(t * 2 + i) * .32);
						SSO.audienceSign(a, icon, 0, 0, 27, gem);
						g.restore();
					}
				}
				g.globalAlpha = 1;
			}
			return !a.reduced && (leaders.length || win || pulse);
		}
		return {
			continuous: true,
			tap: tap,
			update: function (s, delta) {
				if (s !== state) { leaders = []; turn = 0; }
				state = s;
				hit = delta ? performance.now() / 1000 : -5;
				rank(!delta);
			},
			preview: function (mode, s, sample) {
				if (mode === "init") [352, 292, 184, 95].forEach(sample);
				else if (mode === "finish") {
					sample((leaders.length ? leaders[0].likes : 0) + 12, turn++ % 5 + 1);
				} else if (mode === "test" || mode === "burst") sample(mode === "test" ? 1 : 120, turn++ % 6);
			}
		};
	};
})();
