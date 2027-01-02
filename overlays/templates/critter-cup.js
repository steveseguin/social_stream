/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#131430", white = "#fffdf4", gold = "#ffda51";
	var italic = 'italic 900 # "Segoe UI",sans-serif';
	SSO.heartScenes.crittercup = function (host, c, goal) {
		var art = SSO.heartArt(host, 760, 300, draw), g = art.g;
		var path = art.path, oval = art.oval, box = art.box, grad = art.gradient, label = art.label;
		var neon = c.track === "neon", names = ["Cats", "Dogs"];
		var colors = neon ? ["#27fff5", "#ff6aff"] : ["#54eeff", "#ff8054"];
		var deep = neon ? ["#0360ca", "#ac15e2"] : ["#057be6", "#ed2b3c"];
		var race, current, progress = [0, 0], flash = [0, 0], previous = [0, 0], backdrop;
		var raceStart = 0, lastWin = 0, previewDriver = 0;

		function start() {
			return { score: [0, 0], wins: [0, 0], drivers: ["", ""], winner: -1, until: 0 };
		}
		function tap(s, player, amount) {
			if (!s.cup) s.cup = start();
			var r = s.cup;
			if (!s.players.has(player.key)) s.players.set(player.key, s.players.size % 2);
			var team = s.players.get(player.key);
			r.drivers[team] = player.name;
			r.score[team] += amount;
			if (r.score[team] >= goal) {
				if (window.SSNSound) SSNSound.cue(null, 2900);
				r.winner = team;
				r.wins[team] += Math.floor(r.score[team] / goal);
				r.finish = r.score.slice();
				r.finish[team] = goal;
				r.podium = r.drivers.slice();
				r.score[team] %= goal;
				r.score[1 - team] = 0;
				r.until = Date.now() + 2900;
			}
		}
		function checkers(x, y, cols, rows, d) {
			g.fillStyle = white;
			g.fillRect(x, y, cols * d, rows * d);
			g.fillStyle = ink;
			for (var j = 0; j < rows; j++) for (var i = j % 2; i < cols; i += 2) g.fillRect(x + d * i, y + d * j, d, d);
		}
		function track() {
			box(6, 10, 748, 284, 24, ink, ink, 7);
			box(6, 6, 748, 282, 24, ink, neon ? "#ab88ff" : "#ffefb9", 3);
			g.save();
			g.clip();
			var sky = neon ? ["#180e52", "#6223bb", "#ff3baf"] : ["#ec597e", "#ff925f", "#ffe784"];
			box(6, 5, 750, 72, 0, grad(6, 70, sky));
			oval(600, 64, 48, 48, neon ? "#ff62de" : "#fff5ad");
			g.fillStyle = sky[1];
			for (var i = 1; i < 6; i++) g.fillRect(543, 25 + i * 7, 120, i * .6);
			var rnd = K.seeded("stadium");
			for (i = 0; i < 760; i += 14) {
				var h = 5 + rnd() * 15 + 32 * Math.pow(Math.cos(i * .022), 4);
				box(i, 69 - h, 16, h + 2, 0, neon ? "#422081" : "#c85666");
				for (var j = 0; j < h - 8; j += 5) if (rnd() > .4) {
					box(i + 4, 73 - h + j, 7, 2, 0, neon ? "#ed88ff" : "#ffb369");
				}
			}
			path("M0 24L112 51L259 66L456 45L646 63L760 29V72H0Z", neon ? "#272055" : "#823955");
			[0, 1].forEach(function (k) {
				var y = 72 + 106 * k;
				box(8, y, 744, 101, 0, grad(y, y + 101, neon ? ["#12112b", "#28204f", "#352363"] : ["#292b43", "#423c5a", "#4f4664"]));
				for (var u = 200; u < 745; u += 52) {
					box(u, y + 50, 25, 3, 1, "#ffffff40");
					box(u, y + 96, 25, 3, 1, colors[k]);
					box(u, y + 3, 25, 3, 1, colors[k]);
				}
				checkers(683, y + 1, 3, 9, 11);
				for (u = 0; u < 3; u++) {
					g.save(); g.translate(718 + 10 * u, y + 50);
					path("M0 -10L7 0L0 10", null, colors[k], 4);
					g.restore();
				}
				path("M0 " + y + "h193l-18 101H0Z", ink, ink, 3);
				g.save();
				g.translate(0, y);
				path("M0 0H192L186 31H0Z", grad(0, 140, [colors[k], colors[k], deep[k]], true));
				path("M187 0L170 100M193 0L176 100", null, colors[k], 2);
				path("M20 8h-8v4q0 10 13 10M35 8h8v4q0 10-13 10", null, ink, 2);
				path("M19 5H36Q36 20 29 20V23H35V26H20V23H26V20Q19 20 19 5Z", ink);
				label(names[k].toUpperCase(), 127, 15, 22, ink, 90, italic);
				g.restore();
			});
			checkers(0, 62, 127, 1, 6);
			checkers(0, 282, 127, 1, 6);
			g.restore();
		}

		function driver(team, t) {
			var fur = team ? "#c8713d" : "#8079aa", pale = team ? "#ffcb79" : "#c5c1ec";
			var edge = team ? "#59312b" : "#38294a";
			if (team) {
				path("M7 -47Q17 -71 30 -46L26 -25L12 -34Z", fur, ink, 3);
				path("M1 -42Q25 -65 29 -43Q32 -26 26 -25Q17 -23 10 -34Z", "#7d423a", ink, 3);
			} else {
				path("M0 -49Q21 -78 23 -60L24 -34Z", fur, ink, 3);
				path("M10 -50L20 -60L21 -44Z", "#ff91a2");
			}
			path("M-36 -25Q-38 -48 -16 -52Q13 -57 20 -35Q29 -28 25 -18Q19 -7 -3 -8Q-32 -9 -36 -25Z", pale, ink, 4);
			if (team) {
				path("M-14 -46Q-36 -62 -44 -37Q-48 -17 -34 -18Q-15 -22 -14 -46Z", fur, ink, 3);
				path("M-22 -46Q-36 -49 -38 -35", null, "#efa269");
			} else {
				path("M-33 -34Q-42 -74 -28 -62L-10 -49", fur, ink);
				path("M-30 -40L-32 -57L-19 -48Z", "#ff92ac");
				path("M-6 -51L-3 -43L0 -51M3 -50L6 -44L8 -48", edge, edge, 1.5);
				path("M-23 -25L-39 -29M-22 -21L-38 -19", null, ink, 2);
			}
			oval(8, -23, 16, 10, white);
			oval(14, -27, 4, 2.7, edge);
			path("M14 -25Q12 -18 7 -22M14 -25Q15 -20 19 -22", null, edge, 1.7);
			path("M-30 -41L-13 -36L20 -41", null, ink, 6);
			[-5, 15].forEach(function (x) {
				oval(x, -35, 9, 8, ink, ink, 2);
				oval(x, -35, 7, 6, grad(-41, -29, ["#fff", colors[team], deep[team]]));
				path("M" + (x - 4) + " -35l5 -4", null, white, 2);
			});
			g.save();
			g.translate(-17, -14);
			g.rotate(Math.sin(t * 15) * .08);
			path("M0 -5Q-12 -9 -22 -6L-41 -11L-36 -4L-42 1Q-34 5 -21 3Q-9 -1 2 6Z", colors[team], ink, 2.5);
			g.restore();
		}
		function kart(k, x, y, t, speed) {
			g.save();
			g.translate(x, y);
			oval(0, 26, 60, 7, "#0b081f88");
			if (speed > 0) {
				g.save();
				g.translate(-44, 5);
				g.scale(speed * (1 + Math.cos(t * 35) * .2), speed);
				path("M0 -10L-53 -8L-30 -1L-67 4L-41 8L-51 13L0 10Z", deep[k]);
				path("M0 -6L-26 -5L-19 1L-47 6L0 5Z", colors[k]);
				path("M0 -3L-20 3H0Z", white);
				g.restore();
			}
			g.save();
			g.translate(0, Math.cos(t * 20) * 1.4 * speed + 3);
			g.rotate(-speed * .055);
			driver(k, t);
			path("M23 -2L31 -19M25 -21L38 -15", null, ink, 5);
			oval(24, -12, 6, 6, white, ink, 2);
			path("M-43 -6L-48 -18H-56L-59 -25H-34L-28 -6Z", colors[k], ink, 3);
			path("M-48 -12H17L30 -9L48 -8Q60 -7 59 11L52 16H-47Q-56 10 -48 -12Z", grad(-12, 15, [colors[k], deep[k], deep[k]]), ink, 4);
			path("M-46 -7H14L7 2H-44Z", colors[k]);
			path("M12 -8H23L6 11H-6Z", white);
			path("M47 -5Q56 -5 56 3H44Z", "#ffff92", ink, 1.8);
			path("M-52 12H58", null, ink, 5);
			g.restore();
			[-32, 34].forEach(function (v) {
				g.save();
				g.translate(v, 14);
				g.rotate(progress[k] * 32);
				oval(0, 0, 16, 16, "#302e48", "#0b0920", 4);
				oval(0, 0, 9, 9, ink, white, 2);
				for (var j = 0; j < 5; j++) {
					path("M0 0V-8", null, colors[k], 3);
					g.rotate(K.TAU / 5);
				}
				oval(0, 0, 4, 4, ink, white, 1.3);
				g.restore();
			});
			g.restore();
		}
		function heading(win) {
			g.save();
			g.translate(380, 36);
			path("M-270 -21H280L245 23H-296Z", ink, ink, 4);
			path("M-283 -21L-309 23M289 -21L263 23", null, white, 7);
			path("M-297 -21L-323 23M303 -21L277 23", null, gold, 7);
			if (win) {
				label(names[race.winner].toUpperCase() + " WIN!", c.drivers ? -123 : 0, -1, 34, colors[race.winner], 260, italic);
				if (c.drivers) label(race.podium[race.winner], 117, 0, 24, white, 235);
			} else {
				label("CRITTER", -187, 0, 33, white, 148, italic);
				label("CUP", -68, 0, 33, gold, 76, italic);
				g.transform(1, 0, -.45, 1, 0, 0);
				checkers(-16, -12, 4, 3, 8);
				g.transform(1, 0, .45, 1, 0, 0);
				label(goal.toLocaleString() + " " + SSO.heartWords(c, goal).unit.toUpperCase() + " TO WIN", 136, 1, 23, white, 208, italic);
			}
			g.restore();
		}
		function draw(t, dt) {
			if (!backdrop) {
				backdrop = K.canvas(1520, 600);
				// Paint once with the canvas helpers, then cache the static circuit.
				track();
				backdrop.getContext("2d").drawImage(g.canvas, 0, 0);
			} else g.drawImage(backdrop, 0, 0, 760, 300);
			var now = Date.now(), win = race.until > now, moving = false;
			var scores = win ? race.finish : race.score;
			if (lastWin && (lastWin !== race.until || !win)) {
				progress = [0, 0];
				raceStart = now;
			}
			lastWin = win ? race.until : 0;
			heading(win);
			for (var k = 0; k < 2; k++) {
				var y = 72 + 106 * k, target = scores[k] / goal;
				var speed = art.reduced ? 0 : K.ramp(750, 120, now - Math.max(raceStart, flash[k]));
				if (art.reduced || Math.abs(target - progress[k]) < .0004) progress[k] = target;
				else progress[k] += (target - progress[k]) * (1 - Math.exp(-dt * 9));
				moving = moving || progress[k] !== target || speed > 0;
				label(race.wins[k].toLocaleString(), 62, y + 15, 20, ink, 33);
				label(scores[k].toLocaleString(), 91, y + (c.drivers ? 52 : 62), 34, white, 146, italic);
				if (c.drivers) {
					var driverName = win ? race.podium[k] : race.drivers[k];
					label(driverName || SSO.heartWords(c).verb + " to join", 89, y + 82, 17, speed > .3 ? white : colors[k], 150);
				}
				kart(k, 252 + 436 * progress[k], y + 63, art.reduced ? 0 : t, speed);
			}
			if (win && !art.reduced) {
				for (var i = 0; i < 58; i++) {
					var f = (2900 - (race.until - now)) / 2900;
					var x = 686 - (50 + (i * 137) % 630) * f, yy = 125 + race.winner * 106 - f * (i * 71 % 550) + 540 * f * f;
					if (yy < 72 || yy > 275 || x < 210) continue;
					g.save();
					g.translate(x, yy);
					g.rotate(i + t * 6);
					box(-3, -6, 6, 12, 1, [colors[race.winner], gold, white][i % 3]);
					g.restore();
				}
			}
			return moving || win;
		}
		return {
			continuous: true,
			tap: tap,
			update: function (s, delta) {
				race = s.cup || start();
				if (current !== s) {
					current = s;
					progress = race.score.map(function (n) { return n / goal; });
					flash = [0, 0];
					lastWin = previewDriver = 0;
				}
				for (var k = 0; k < 2; k++) {
					if (delta && (race.score[k] !== previous[k] || race.winner === k && race.until > Date.now())) flash[k] = Date.now();
				}
				previous = race.score.slice();
				art.wake("Cats " + race.score[0] + ", Dogs " + race.score[1] + ". Wins " + race.wins.join(" to "));
			},
			preview: function (mode, s, sample) {
				if (mode === "init" && goal > 1) {
					sample(Math.max(1, Math.floor(goal * .63)), 0);
					sample(Math.max(1, Math.floor(goal * .38)), 1);
				} else if (mode === "finish") {
					var team = s.cup && s.cup.score[1] > s.cup.score[0] ? 1 : 0;
					sample(goal - (s.cup ? s.cup.score[team] : 0), team);
				} else if (mode === "test" || mode === "burst") {
					sample(mode === "test" ? 1 : Math.ceil(goal / 5), previewDriver++ % 6);
				}
			}
		};
	};
})();
