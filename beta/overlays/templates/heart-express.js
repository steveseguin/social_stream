/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var A = SSO.arcade, ink = "#211c3b", cream = "#fff5d1", gold = "#ffd461";
	function landscape(night) {
		var layer = document.createElement("canvas");
		layer.width = 400;
		layer.height = 108;
		var g = layer.getContext("2d"), rng = SSO.seeded("Alpine valley");
		function box(x, y, w, h, color) { A.rect(g, color, x, y, w, h); }
		var sky = night ? ["#19164b", "#2c276b", "#42398a", "#6753ad", "#a170bd", "#ed9aba"] :
			["#4599d6", "#55b1e4", "#70c8e9", "#93def1", "#b8edf6", "#fff4db"];
		sky.forEach(function (col, i) {
			box(0, i * 8, 400, 40, col);
			for (var j = 0; j < 25; j++) box(rng() * 400, i * 8 - 1, 1 + rng() * 6, 1, col);
		});
		if (night) for (var s = 0; s < 85; s++) box(rng() * 400, rng() * 30, 1, 1, s % 3 ? "#958ddb" : "#fffed6");
		// A stepped disc against the morning or evening sky.
		for (var dy = -10; dy <= 10; dy++) {
			var radius = Math.round(Math.sqrt(111 - dy * dy));
			box(306 - radius, 16 + dy, radius * 2, 1, night ? "#fff7d8" : dy < 3 ? "#fffacc" : "#ffe791");
			if (night && dy < 8) {
				var cut = Math.round(Math.sqrt(100 - (dy + 2) * (dy + 2)));
				box(311 - cut, 16 + dy, Math.min(306 + radius - (311 - cut), 2 * cut), 1, sky[Math.floor((16 + dy) / 8)]);
			}
		}
		[[6,19,42],[87,8,32],[155,24,56],[244,12,27],[326,24,35],[368,7,18]].forEach(function (cloud) {
			var x = cloud[0], y = cloud[1], w = cloud[2], light = night ? "#645aa6" : "#fffdf0";
			box(x, y, w, 3, night ? "#514790" : "#bfe6ff");
			box(x + 3, y - 2, w - 7, 4, light);
			box(x + 7, y - 5, w / 2, 3, light);
			box(x + 10, y - 7, w / 3, 3, light);
			box(x - 6, y + 1, 4, 1, light);
		});
		// Layered snow faces, shadows, ridges and tree line.
		[[15,32,47],[70,14,63],[110,25,52],[187,18,65],[223,5,68],[273,29,57],[333,21,51],[384,14,48]].forEach(function (peak) {
			for (var i = -peak[2]; i <= peak[2]; i++) {
				var x = peak[0] + i, t = Math.abs(i / peak[2]);
				var height = peak[1] + Math.floor(t * 47 + Math.sin(i * 0.44) * 1.2 + rng() * 1.5);
				var cap = Math.max(0, Math.round(14 - t * 49 + 3 * Math.sin(x * 0.61) + rng() * 2));
				var shade = i > 0;
				box(x, height, 1, 73 - height, night ? shade ? "#413c7b" : "#7164aa" : shade ? "#5385ae" : "#88baca");
				if (cap) box(x, height, 1, cap, night ? shade ? "#a497da" : "#ffe5c4" : shade ? "#cde8f9" : "#fff7dd");
				if (i % 5 < 2) box(x, height + cap + 2, 1, 2 + rng() * 5, night ? "#635992" : "#6ea4bf");
			}
		});
		for (var k = 0; k < 400; k++) {
			var y = Math.floor(41 + 5 * Math.sin(k / 20) + 5 * Math.cos(k / 32) - rng() * 3);
			box(k, y, 1, 74 - y, night ? "#35366b" : "#3c8c94");
			box(k, y + 9 + rng() * 5, 1, 24, night ? "#242953" : "#236679");
		}
		box(0, 58, 400, 19, night ? "#655d9d" : "#7ecde1");
		for (var w = 0; w < 140; w++) box(rng() * 400, 58 + rng() * 15, 1 + rng() * 6, 1, night ? "#9392d2" : "#d0fcfa");
		for (var n = 0; n < 2; n++) {
			for (var j = 0; j < 400; j += 2 + Math.floor(rng() * 6)) {
				var ground = 62 + n * 9, h = 7 + Math.round(7 * Math.sin(j / 23) + rng() * 16);
				if ((j > 117 && j < 175) || (j > 281 && j < 325)) continue;
				for (var a = 0; a < h; a++) {
					var wid = Math.floor(a * 0.21 + (a % 6) * 0.46);
					box(j - wid, ground - h + a, wid * 2 + 1, 1, night ? n ? "#191d41" : "#26244f" : n ? "#18455a" : "#236879");
					if (a % 6 > 2) box(j - wid, ground - h + a, Math.ceil(wid * 0.8), 1, night ? "#3f4378" : n ? "#2a8664" : "#4ca875");
				}
			}
		}
		// Station, striped awning, brass clock and a little lit ticket office.
		box(355, 37, 36, 27, ink);
		box(357, 39, 32, 23, "#a15444");
		for (var f = 0; f < 10; f++) box(357, 41 + f * 2, 32, 1, "#c3704b");
		box(380, 23, 6, 13, ink);
		box(381, 23, 3, 11, "#b95144");
		for (var r = 0; r < 10; r++) {
			box(360 - r, 30 + r, 26 + 2 * r, 1, ink);
			if (r && r < 8) box(362 - r, 30 + r, 22 + r * 2, 1, r % 3 ? "#c1304a" : "#ff6849");
		}
		for (var b = 0; b < 3; b++) {
			box(359 + b * 10, 47, 8, b === 1 ? 17 : 10, ink);
			box(361 + b * 10, 49, 4, 5, gold);
			box(361 + b * 10, 49, 2, 3, cream);
		}
		box(352, 41, 42, 4, "#692b40");
		for (var m = 0; m < 10; m++) box(353 + m * 4, 41, 4, 3, m % 2 ? cream : "#ff584d");
		box(367, 30, 12, 12, ink);
		box(369, 32, 8, 8, cream);
		box(372, 33, 1, 4, ink);
		box(372, 36, 3, 1, ink);
		box(0, 64, 400, 2, cream);
		box(0, 66, 400, 4, ink);
		for (var p = 0; p < 400; p += 6) box(p, 67, 4, 2, "#9d5b49");
		box(0, 70, 400, 1, "#704455");
		for (var v = 4; v < 400; v += 25) {
			box(v, 71, 5, 9, ink);
			A.line(g, ink, v, 76, v - 6, 70, 2);
			A.line(g, ink, v + 4, 76, v + 10, 70, 2);
		}
		box(0, 76, 400, 32, ink);
		box(40, 78, 309, 5, "#494366");
		for (var tie = 0; tie < 5; tie++) {
			box(6 + tie * 6, 79, 3, 3, "#625575");
			box(363 + tie * 6, 79, 3, 3, "#625575");
		}
		return layer;
	}
	var paint = { k: ink, d: "#643149", r: "#da2444", h: "#ff614b", w: cream, g: gold, o: "#f58632", s: "#7ecfe4", t: "#3375a4" };
	var engine = A.stamp([
		"kkkkkkkkkkkkkkk..........kkkkkkk..",
		"khhhhhhhhhhhhhk..........kgggggk..",
		"krrrrrrrrrrrrrk..........koooook..",
		".kkkkkkkkkkkkk.....kkk....kkkkk...",
		"..krkwwssskrk.....kgggk...kdddk...",
		"..krkwssstkrok....koook...kdddk...",
		"..krksssttkrkkkkkkkkkkkkkkkkkkkk..",
		"..krksssttkrkhhhhhgghhhhhgghhhhk..",
		"..krkkkkkkkrkrrrrrggrrrrrggrrrrkkk",
		"..khhhrrrhhhkrrrrroorrrrroorrrrkwk",
		"..krgggggggrkrdddroorddddooddddkok",
		"..krooooooorkddddddddddddddddddkkk",
		".kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.",
		".kggggggggggggggggggggggggggggggk.",
		".kooooooooooooooooooooooooooooook.",
		"kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk",
		"..kdddk........kdddk........krkrk.",
		"..kkkkk........kkkkk........kkrkrk",
		"............................kkkkkk"
	], paint);
	var wheel = A.stamp(["..kkkkk..",".kgggggk.","kgooooogk","kgodddogk","kgodwdogk","kgodddogk","kgooooogk",".kgggggk.","..kkkkk.."], paint);
	var heart = A.stamp([".kkk.kkk.","kwwhkhhhk","kwhhhhhhk","khhhhhhhr","krhhhhhrk",".krrrrrk.","..krrrk..","...krk...","....k...."], paint);
	var trophy = A.stamp(["..wwgggggg..","ggwwgggggggg","g.wwgggggg.g","g.wggggggo.g",".gggggggoog.","...ggggoo...","....goo.....",".....g......","....ggg.....","..ggggggg...","..ooooooo..."], paint);
	SSO.heartScenes.heartexpress = function (host, c, goal) {
		var cv = document.createElement("canvas"), g = cv.getContext("2d");
		cv.width = 400;
		cv.height = 108;
		cv.style.cssText = "display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated";
		cv.setAttribute("role", "img");
		host.appendChild(cv);
		g.imageSmoothingEnabled = false;
		var night = c.sky === "night", layer = landscape(night), frame, last = 0;
		var target = 0, position = 0, count = 0, steam = [], puffAt = 0, flash = -5000, arrival = -5000, milestone = 0;
		var reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
		var unit = SSO.heartWords(c, goal).unit.toUpperCase();
		function update(state, delta) {
			var now = performance.now();
			count = Math.min(goal, state.total);
			target = count / goal;
			if (!delta || reduced) {
				position = target;
				milestone = Math.floor(target * 4);
				steam = [];
				flash = arrival = -5000;
			} else flash = now;
			cv.setAttribute("aria-label", count + " / " + goal + " " + unit + ". " + c.prize);
			if (!frame) frame = requestAnimationFrame(draw);
		}
		function draw(now) {
			frame = 0;
			if (!reduced && now - last < 38) { frame = requestAnimationFrame(draw); return; }
			var dt = Math.min(0.1, (now - last) / 1000);
			last = now;
			var moving = target > position;
			position = Math.min(target, position + Math.max(0.09, (target - position) * 3.8) * dt);
			var x = Math.round(40 + position * 309), i, j;
			g.drawImage(layer, 0, 0);
			if (!reduced) {
				for (j = 0; j < 3; j++) {
					var bx = Math.round(410 - (now * .011 + 112 + j * 10) % 430), by = Math.round(11 + 2 * Math.sin(j * 4 + now / 870));
					var wing = Math.round(Math.cos(now / 130 + j) * 2);
					A.line(g, ink, bx - 3, by + wing, bx, by);
					A.line(g, ink, bx, by, bx + 3, by + wing);
				}
			}
			// Flags at each quarter. Unfurl them as the engine passes.
			for (i = 1; i <= 4; i++) {
				var pole = Math.round(40 + i * 309 / 4), lit = position >= i / 4;
				A.rect(g, ink, pole - 1, 29, 3, 35);
				A.rect(g, cream, pole, 29, 1, 35);
				A.rect(g, ink, pole - 2, 27, 5, 4);
				A.rect(g, lit ? gold : "#b9dcde", pole - 1, 28, 3, 2);
				if (lit) {
					for (j = 0; j < 12; j++) {
						var yy = 31 + (reduced ? 0 : Math.round(Math.sin(j / 3 - now / 210)));
						A.rect(g, ink, pole - 2 - j, yy, 1, 10);
						if (j < 11) A.rect(g, j % 4 > 1 ? "#ff4754" : gold, pole - 2 - j, yy + 1, 1, 8);
					}
				} else g.drawImage(heart, pole - 4, 32);
			}
			if (Math.floor(position * 4) > milestone) {
				milestone = Math.floor(position * 4);
				arrival = now;
				for (j = 0; j < 13; j++) steam.push({ x: x, y: 44, born: now, dx: j * 5 - 30, dy: -42 - 22 * Math.sin(j * 3.4), pop: true });
			}
			if (!reduced && now >= puffAt && steam.length < 50) {
				var hot = moving || now - flash < 720;
				steam.push({ born: now, x: x - 8, y: 39, dx: hot ? -24 : -14, dy: -29, heart: hot });
				puffAt = now + (hot ? 125 : 500);
			}
			steam = steam.filter(function (p) {
				var t = (now - p.born) / 1320;
				if (t > 1) return false;
				var px = Math.round(p.x + p.dx * t), py = Math.round(p.y + p.dy * t + (p.pop ? 36 * t * t : 0));
				g.globalAlpha = Math.min(1, (1 - t) * 3);
				if (p.heart || p.pop) g.drawImage(heart, px - 4, py, p.pop ? 6 : 9, p.pop ? 6 : 9);
				else {
					var size = Math.round(2 + t * 4);
					A.rect(g, "#fff9e1", px - size, py, size * 2, size);
					A.rect(g, "#fff9e1", px - size + 2, py - 2, size, size + 4);
				}
				g.globalAlpha = 1;
				return true;
			});
			// The wheel pins and connecting rod turn with distance, even during a burst.
			var angle = position * 309 / 4;
			g.drawImage(engine, x - 35, 43 - (moving && Math.sin(angle) > .5 ? 1 : 0));
			for (i = 0; i < 3; i++) g.drawImage(wheel, x - 32 + i * 9, 55);
			A.rect(g, cream, x - 28 + 2 * Math.cos(angle), 59 + 2 * Math.sin(angle), 19, 1);
			A.rect(g, position === 1 ? gold : "#ff4060", 40, 78, x - 40, 5);
			A.rect(g, position === 1 ? cream : "#ff9a89", 40, 78, x - 40, 2);
			for (i = 0; i <= 4; i++) {
				var stop = Math.round(40 + 309 * i / 4);
				A.rect(g, ink, stop - 4, 76, 9, 9);
				A.rect(g, i / 4 <= position ? gold : "#8e87af", stop - 2, 78, 5, 5);
			}
			if (position === 1 && now - arrival < 3000) {
				for (j = 0; j < 78; j++) {
					A.rect(g, [gold, cream, "#ff5476", "#4cecdc"][j % 4], (j * 47 + now / 55) % 400, (now - arrival) * .056 - (j * 13) % 69, 2, 3);
				}
			}
			var digits = String(count).length + String(goal).length;
			var scale = digits <= 9 ? 2 : 1, y = scale === 2 ? 91 : 94;
			var slash = 31 + String(count).length * 6 * scale;
			g.drawImage(heart, 8, 88, 16, 16);
			A.label(g, count, 29, y, cream, scale);
			A.line(g, "#bda8d7", slash, y + 6 * scale, slash + 4 * scale, y, scale);
			A.label(g, goal, slash + 7 * scale, y, cream, scale);
			var unitX = 36 + (digits * 6 + 7) * scale;
			if (/^[A-Z ]+$/.test(unit) && unitX + unit.length * 6 < 204) A.label(g, unit, unitX, 94, "#ff93a3", 1);
			else {
				g.save();
				g.fillStyle = "#ff93a3";
				g.font = "bold 9px sans-serif";
				g.fillText(unit, unitX, 100, 204 - unitX);
				g.restore();
			}
			var prize = position === 1 && (now - arrival < 3000 || !c.prize) ? "ARRIVED!" : c.prize;
			if (prize) {
				g.drawImage(trophy, 208, 92);
				A.label(g, Array.from(prize).slice(0, 26).join(""), 391, 91, gold, 2, "right", 164);
			}
			if (!reduced) frame = requestAnimationFrame(draw);
		}
		SSO.onCleanup(host, function () { cancelAnimationFrame(frame); });
		return { update: update };
	};
})();
