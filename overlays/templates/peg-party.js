/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#271540", cream = "#fff9db", gold = "#ffda54";
	var values = [3, 1, 2, 5, 2, 1, 3];
	var left = 45, right = 395, step = 1 / 120, pins = [], routes = [];
	for (var row = 0; row < 8; row++) {
		for (var x = row % 2 ? 70 : 95; x < right; x += 50) pins.push([x, 132 + 34 * row]);
	}

	// Solve each drop at a fixed step, including rebounds off the rails and the rounded pocket dividers.
	// The outcome can be saved at release even when OBS suspends the animation before it lands.
	function launch(start, velocity) {
		var x = start, y = 91, vx = velocity, vy = 25, samples = [], hits = [];
		function bounce(px, py, r, pin) {
			var dx = x - px, dy = y - py, d = Math.sqrt(dx * dx + dy * dy);
			if (d >= r || !d) return;
			dx /= d;
			dy /= d;
			x = px + dx * r;
			y = py + dy * r;
			var normal = dx * vx + dy * vy;
			if (normal >= 0) return;
			vx -= 1.57 * normal * dx;
			vy -= 1.57 * normal * dy;
			if (pin >= 0) hits.push([samples.length, pin]);
		}
		for (var j = 0; j < 405; j++) {
			samples.push([x, y]);
			vy += 910 * step;
			vx *= .998;
			x += vx * step;
			y += vy * step;
			for (var i = 0; i < pins.length; i++) {
				if (Math.abs(pins[i][1] - y) < 18) bounce(pins[i][0], pins[i][1], 17, i);
			}
			if (y > 385) for (i = 95; i < right; i += 50) bounce(i, Math.max(400, y), 14, -1);
			if (x < left + 11) { x = left + 11; vx = Math.abs(vx) * .76; }
			if (x > right - 11) { x = right - 11; vx = -Math.abs(vx) * .76; }
			if (y >= 421) return { samples: samples, hits: hits, slot: Math.floor((x - left) / 50) };
		}
	}
	function buildRoutes() {
		if (routes.length) return;
		var rng = K.seeded("party pins");
		for (var n = 0; n < 256 && routes.length < 64; n++) {
			var route = launch(60 + rng() * 320, rng() * 214 - 107);
			if (route) routes.push(route);
		}
	}

	SSO.heartScenes.pegparty = function (host, c, goal) {
		buildRoutes();
		var a = SSO.heartArt(host, 440, 560, draw), g = a.g;
		var path = a.path, oval = a.oval, box = a.box, label = a.label, grad = a.gradient;
		var cosmic = c.machine === "cosmic";
		var frame = cosmic ? ["#73f9ff", "#4580ff", "#6627b9"] : ["#ffd78c", "#ff6875", "#ce2366"];
		var bg = cosmic ? ["#101444", "#2d2480", "#16327d"] : ["#25113e", "#5a2177", "#321e5b"];
		var candy = ["#74f9f0", "#ff728c", "#b9a0ff", "#ffdd50"];
		var scores = [candy[0], candy[2], candy[1], candy[3], candy[1], candy[2], candy[0]];
		var drops = [], sparks = [], points = 0, shown = 0, up = 0, cache, demo = false;
		var limit = 36;
		function star(x, y, r, color) {
			g.save();
			g.translate(x, y);
			g.scale(r / 12, r / 12);
			path("M0 -14L4 -4L13 0L4 4L0 14L-4 4L-13 0L-4 -4Z", color);
			g.restore();
		}
		function bevel(x, y, w, h, r, col) {
			box(x, y + 4, w, h, r, K.shade(col, .55), ink, 3);
			box(x, y, w, h, r, col, ink, 3);
			box(x + 5, y + 4, w - 10, 4, 2, "#ffffff5e");
		}
		function marquee() {
			var title = "PEGPARTY";
			path("M50 65L64 31L220 11L377 31L391 65L341 81H96Z", ink, ink, 7);
			for (var i = 0; i < title.length; i++) {
				g.save();
				var x = (i - 3.5) * 36 + (i < 3 ? -6 : 6);
				g.translate(211 + x, 41 + x * x * .00057);
				g.rotate(x * .0013);
				g.font = 'italic 1000 52px "Arial Black","Segoe UI",sans-serif';
				g.textAlign = "center";
				g.textBaseline = "middle";
				g.lineWidth = 9;
				g.strokeStyle = ink;
				g.strokeText(title[i], 0, 0, 41);
				g.fillStyle = i < 3 ? "#ed5c37" : frame[1];
				g.fillText(title[i], 0, 5, 41);
				g.fillStyle = grad(-24, 17, i < 3 ? ["#fffec6", gold, "#ffaf20"] : ["#ffffff", cream, "#ffdda9"]);
				g.fillText(title[i], 0, 0, 41);
				g.restore();
			}
			star(42, 56, 15, cream);
			star(398, 56, 15, cream);
		}
		function cabinet() {
			box(13, 40, 414, 513, 42, frame[2], ink, 7);
			box(12, 30, 416, 511, 40, grad(27, 540, frame), ink, 6);
			box(18, 36, 404, 498, 35, null, "#ffffff77", 3);
			box(38, 66, 364, 400, 22, frame[2], ink, 4);
			box(left, 75, 350, 381, 15, grad(79, 439, bg), ink, 4);
			g.save();
			g.clip();
			var rng = K.seeded("peg galaxy");
			for (var j = 0; j < 32; j++) {
				var angle = j * K.TAU / 32;
				g.save();
				g.translate(220, 425);
				g.rotate(angle);
				path("M0 0L-24 -420H24Z", "#ffffff06");
				g.restore();
			}
			for (j = 0; j < 120; j++) {
				var x = 45 + rng() * 350, y = 70 + rng() * 330;
				if (j < 15) star(x, y, 6, "#ffffff55");
				else oval(x, y, 1.3, 1.3, "#ffffff44");
			}
			g.restore();
			for (j = 0; j < 7; j++) {
				x = left + j * 50;
				if (j) box(x - 3, 400, 6, 43, 3, frame[1], ink, 1);
				bevel(x + 2, 418, 46, 35, 9, scores[j]);
				label(values[j] + "x", x + 25, 435, 23, ink, 39);
			}
			pins.forEach(function (pin) {
				var x = pin[0], y = pin[1];
				oval(x, y + 3, 7, 7, "#0b082d88");
				oval(x, y, 6, 6, grad(y - 6, y + 6, ["#fffffa", "#eccdff", "#9a7adc"]), ink, 1.5);
				oval(x - 1.6, y - 1.8, 2.8, 2.6, "#ffffff");
			});
			for (j = 0; j < 14; j++) {
				[28, 412].forEach(function (x) {
					var y = 94 + j * 27;
					oval(x, y, 6.5, 6.5, j % 2 ? gold : cream, frame[2], 2);
					oval(x - 1, y - 2, 3, 2, "#ffffff");
				});
			}
			marquee();
			box(36, 475, 368, 59, 19, ink, frame[0], 3);
			bevel(45, 482, 104, 41, 14, gold);
		}
		function marble(x, y, color, amount) {
			g.save();
			g.translate(x, y);
			oval(0, 2, 12, 12, "#15154488");
			oval(0, 0, 11, 11, grad(-11, 11, ["#fff", color, K.shade(color, .48)]), "#fff", 1.4);
			path("M0 -2C-5 -8 -10 -1 0 6C10 -1 5 -8 0 -2Z", cream);
			oval(-5, -6, 3, 1.6, "#ffffff", null, 0, -.55);
			if (amount > 1) {
				var str = amount.toLocaleString(), w = Math.min(64, 14 + str.length * 9);
				var offset = K.clamp(0, 43 - x + w / 2, 397 - x - w / 2);
				box(offset - w / 2, -32, w, 19, 7, ink, color, 1.6);
				label(str, offset, -23, 14, cream, w - 6);
			}
			g.restore();
		}
		function flight(drop, t) {
			var route = drop.route, index = Math.floor((t - drop.at) / step);
			if (index < 0) return;
			var color = candy[drop.id % 4], p = route.samples[Math.min(index, route.samples.length - 1)];
			for (var i = 0; i < route.hits.length; i++) {
				var hit = route.hits[i], age = index - hit[0];
				if (age >= 0 && age < 22) {
					var pin = pins[hit[1]];
					g.globalAlpha = 1 - age / 22;
					oval(pin[0], pin[1], 7 + age * .48, 7 + age * .48, null, color, 2);
					g.globalAlpha = 1;
				}
			}
			for (i = 15; i > 0; i -= 3) {
				var trail = route.samples[index - i];
				if (!trail) continue;
				g.globalAlpha = .5 - i * .026;
				oval(trail[0], trail[1], 10 - i / 2, 10 - i / 2, color);
			}
			g.globalAlpha = 1;
			marble(p[0], p[1], color, drop.amount);
		}
		function impact(drop, t) {
			var slot = drop.route.slot, f = (t - drop.end) / .82;
			var x = left + slot * 50 + 25, y = 394 - 30 * K.ease.out(f);
			g.globalAlpha = K.ramp(1, .6, f);
			box(x - 21, 417, 42, 36, 9, null, cream, 3);
			box(x - 24, y - 14, 48, 28, 13, ink, scores[slot], 2);
			label("+" + drop.points.toLocaleString(), x, y, 20, cream, 42);
			star(x - 24 + f * 32, y - 14 - f * 19, 7, gold);
			star(x + 17, y + 17 + f * 8, 5, cream);
			g.globalAlpha = 1;
		}
		function draw(t) {
			if (!cache) {
				cache = K.canvas(880, 1120);
				cabinet();
				cache.getContext("2d").drawImage(g.canvas, 0, 0);
			} else g.drawImage(cache, 0, 0, 440, 560);
			var score = points;
			for (var i = drops.length - 1; i >= 0; i--) {
				var drop = drops[i];
				if (t >= drop.end) {
					drops.splice(i, 1);
					if (t - drop.end < .82) sparks[drop.route.slot] = drop;
				} else {
					flight(drop, t);
					score -= drop.points;
				}
			}
			var level = Math.floor(score / goal);
			if (level > Math.floor(shown / goal)) {
				up = t + 1.25;
				if (window.SSNSound) SSNSound.cue(null, 1400);
			}
			shown = score;
			var visible = false;
			sparks.forEach(function (drop) {
				if (t - drop.end < .82) { impact(drop, t); visible = true; }
			});
			if (!drops.length && !visible && t >= up) {
				var action = SSO.heartWords(c).verb;
				label(action + " to drop a marble", 220, 101, 20, cream, 295);
			}
			label("LV " + (level + 1).toLocaleString(), 97, 502, 25, ink, 88);
			label((score % goal).toLocaleString() + " / " + goal.toLocaleString() + " pts", 274, 495, 22, cream, 218);
			box(163, 512, 221, 11, 5, "#634778");
			if (score % goal) box(163, 512, Math.max(3, 221 * (score % goal) / goal), 11, 5, candy[0]);
			if (up > t) {
				g.save();
				g.translate(220, 234);
				if (!a.reduced) {
					g.rotate(-.1);
					var size = K.ease.back((1.25 - up + t) * 4);
					g.scale(size, size);
				}
				bevel(-118, -33, 236, 66, 17, gold);
				label("LEVEL UP!", 0, 0, 36, ink, 191);
				star(-131, -18, 18, cream);
				star(130, 20, 18, cream);
				g.restore();
			}
			return drops.length || visible || up > t;
		}
		function tap(s, player, amount) {
			var id = s.drops || 0;
			var route = routes[id % routes.length], earned = values[route.slot] * amount;
			// A running frame can paint before the next coalesced display update.
			points = s.points = (s.points || 0) + earned;
			s.drops = id + 1;
			if (a.reduced) return;
			// Only animations are capped. All points, including off-screen drops, are accounted for.
			var at = performance.now() / 1000 + Math.min(.48, drops.length * .065);
			var duration = route.samples.length * step;
			if (demo) at -= duration * (id % 7) / 7;
			if (drops.length >= limit) drops.shift();
			drops.push({ route: route, id: id, at: at, end: at + duration, amount: amount, points: earned });
		}
		return {
			continuous: true,
			tap: tap,
			update: function (s, delta) {
				points = s.points || 0;
				if (!delta) {
					up = 0;
					shown = points;
					if (!s.total) { drops = []; sparks = []; }
				}
				a.wake(points.toLocaleString() + (points === 1 ? " point" : " points") + ". Level " + (1 + Math.floor(points / goal)));
			},
			preview: function (mode, s, sample) {
				if (mode === "init") {
					demo = true;
					sample(Math.max(1, Math.floor(goal / 7)));
					drops = [];
					for (var i = 0; i < 6; i++) sample(i === 3 ? 12 : 1);
					demo = false;
				} else if (mode === "finish") {
					var next = routes[(s.drops || 0) % routes.length];
					sample(Math.ceil((goal - (s.points || 0) % goal) / values[next.slot]));
				} else if (mode === "burst") {
					for (var j = 0; j < 8; j++) sample(j === 7 ? Math.ceil(goal / 25) : 1);
				} else if (mode === "test") sample(1);
			}
		};
	};
})();
