/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	var lines = [[0,1,2], [3,4,5], [6,7,8], [0,3,6], [1,4,7], [2,5,8], [0,4,8], [2,4,6]];
	SSO.heartScenes.luckylines = function (host, c, goal) {
		var a = SSO.heartArt(host, 540, 960, draw), g = a.g;
		var path = a.path, box = a.box, oval = a.oval, grad = a.gradient, label = a.label;
		var mint = c.ink === "mint", ink = mint ? "#1b3143" : "#401d52", paper = "#fff4d8", yellow = "#ffca48";
		var red = mint ? "#e55644" : "#ff4a81", blue = mint ? "#39cba5" : "#8f64ea", light = mint ? "#adf9d2" : "#edcaff";
		var words = SSO.heartWords(c, goal), prize = c.prize.trim() || "Bingo!";
		var seed, deck, cycle, current, previous, won = -20, hit = -20, marked = -20, dealt = -20, timer;
		function shuffle(rnd) {
			var cells = [0,1,2,3,4,5,6,7,8];
			for (var i = 8; i > 0; i--) {
				var j = Math.floor(rnd() * (i + 1)), tmp = cells[j];
				cells[j] = cells[i];
				cells[i] = tmp;
			}
			return cells;
		}
		// Each card ends on the first completed line. A large room update can skip entire decks in constant time.
		function build(value) {
			seed = value;
			var rnd = K.seeded("bingo" + seed);
			deck = [];
			cycle = 0;
			for (var i = 0; i < 128; i++) {
				var order = shuffle(rnd);
				var line, n = 2;
				do {
					n++;
					line = lines.find(function (l) { return l.every(function (pos) { return order.indexOf(pos) < n; }); });
				} while (!line);
				deck.push({ order: order, size: n, line: line, end: cycle + n });
				cycle += n;
			}
		}
		function position(s) {
			if (seed !== s.deck || !deck) build(s.deck);
			var stamps = Math.floor(s.total / goal), offset = stamps % cycle;
			var i = deck.findIndex(function (v) { return v.end > offset; });
			return { card: deck[i], last: deck[(i + deck.length - 1) % deck.length], progress: s.total % goal,
				wins: Math.floor(stamps / cycle) * deck.length + i, drawn: offset - deck[i].end + deck[i].size, stamps: stamps };
		}
		function tile(x, y, cell, selected, last, age, winner) {
			g.save();
			g.translate(x, y);
			box(-42, -40, 84, 84, 17, "#110f244f");
			box(-42, -43, 84, 82, 17, selected ? light : paper, ink, 3);
			if (selected) {
				var bounce = last && !a.reduced ? Math.sin(Math.PI * K.ramp(0, .37, age)) : 0;
				g.scale(1 + .29 * bounce, 1 + .29 * bounce);
				g.rotate((cell % 3 - 1) * .1);
				oval(1, 2, 36, 36, ink);
				oval(0, -3, 35, 35, winner ? yellow : red, ink, 3);
				oval(0, -3, 28, 28, null, winner ? ink : paper, 2.5);
				SSO.audienceSign(a, words.icon, 0, -3, 33, winner ? ink : paper);
				oval(-16, -27, 7, 2.6, "#ffffffaa", null, 0, -.69);
			} else {
				label(String(cell + 1), 0, -1, 43, ink, 50);
				oval(27, 23, 4, 4, blue);
			}
			g.restore();
		}
		function draw(t) {
			var age = t - won, pulse = a.reduced ? 0 : K.ramp(.6, 0, t - hit);
			var card = previous || current.card, end = !!previous;
			var n = end ? card.size : current.drawn;
			var num = n ? card.order[n - 1] + 1 : 0;
			if (end) SSO.prizeConfetti(a, age - .25, [red, blue, yellow, paper]);
			g.save();
			g.translate(270, 92);
			g.rotate(-.035);
			box(-216, -47, 432, 112, 42, blue, ink, 5);
			box(-216, -56, 432, 110, 42, paper, ink, 5);
			box(-204, -45, 408, 88, 33, null, red, 2.5);
			g.save();
			g.translate(-162, -4);
			g.rotate(-.11 + pulse * .38);
			oval(0, 4, 56, 56, ink);
			oval(0, 0, 55, 55, grad(-52, 55, [yellow, red]), ink, 4);
			oval(0, 0, 38, 38, paper, ink, 3);
			oval(-29, -34, 11, 4, "#ffffffaa", null, 0, -.62);
			if (num) label(num, 0, -2, 51, ink, 53);
			else SSO.audienceSign(a, words.icon, 0, 0, 47, red);
			g.restore();
			label(end ? prize : "Lucky Lines", 35, -20, 36, ink, 250);
			label(end ? "ROUND " + current.wins.toLocaleString() + " WON" : "GET THREE IN A ROW", 35, 19, 17, ink, 249);
			g.restore();
			g.save();
			var deal = a.reduced ? 0 : end ? K.smooth(2.84, 3.2, age) : K.ease.back(K.ramp(0, .48, t - dealt)) - 1;
			g.translate(270 - 525 * deal, 714);
			g.rotate(-.2 * deal);
			box(-166, -157, 332, 368, 38, ink, ink, 5);
			box(-166, -164, 332, 368, 38, grad(-160, 188, [light, blue, blue]), ink, 5);
			box(-153, -152, 306, 298, 26, ink);
			for (var i = 0; i < 9; i++) {
				var index = card.order.indexOf(i);
				tile((i % 3 - 1) * 95, (Math.floor(i / 3) - 1) * 94, i, index < n, index === n - 1, t - marked, end && card.line.indexOf(i) >= 0);
			}
			if (end) {
				var from = card.line[0], to = card.line[2];
				var angle = Math.atan2(Math.floor(to / 3) - Math.floor(from / 3), to % 3 - from % 3);
				g.save();
				g.translate((from % 3 + to % 3 - 2) * 47.5, (Math.floor(from / 3) + Math.floor(to / 3) - 2) * 47);
				g.rotate(angle);
				var span = from % 3 !== to % 3 && Math.floor(from / 3) !== Math.floor(to / 3) ? 177 : 137;
				if (!a.reduced && age < .56) {
					g.beginPath();
					g.rect(-span - 6, -50, (2 * span + 12) * K.smooth(.14, .56, age), 100);
					g.clip();
				}
				box(-span, -43, span * 2, 86, 43, null, ink, 10);
				box(-span, -43, span * 2, 86, 43, null, yellow, 6);
				g.restore();
			}
			box(-124, -192, 248, 46, 16, yellow, ink, 4);
			label(end ? prize : words.verb + " to stamp", 0, -170, 21, ink, 220);
			box(-144, 152, 288, 41, 18, paper, ink, 3);
			label((end ? goal : current.progress).toLocaleString() + " / " + goal.toLocaleString() + " " + words.unit, 0, 172, 23, ink, 266);
			for (var j = -1; j <= 1; j += 2) {
				oval(180 * j, -150, 35, 35, ink);
				oval(180 * j, -154, 34, 34, red, ink, 4);
				if (j < 0) {
					label("WINS", -180, -166, 13, paper, 49);
					label(current.wins.toLocaleString(), -180, -143, 25, paper, 45);
				} else SSO.audienceSign(a, words.icon, 180, -154, 35, paper);
			}
			g.restore();
			return !a.reduced && (pulse > 0 || end || t - dealt < .5);
		}
		SSO.onCleanup(host, function () { clearTimeout(timer); });
		function refresh() {
			a.wake(current.progress + " / " + goal + " " + words.unit + ". Stamps " + current.drawn + ". Wins " + current.wins + (previous ? ". " + prize : ""));
		}
		return {
			continuous: true,
			tap: function (s) {
				if (s.deck == null) s.deck = Math.floor(Math.random() * 1000000000);
			},
			update: function (s, delta) {
				var next = position(s);
				if (!delta) {
					clearTimeout(timer);
					previous = null;
					won = hit = marked = dealt = -20;
				} else {
					hit = performance.now() / 1000;
					if (next.wins > current.wins) {
						won = marked = hit;
						previous = next.last;
						if (window.SSNSound) SSNSound.cue(null, 2000);
						clearTimeout(timer);
						timer = setTimeout(function () {
							previous = null;
							dealt = performance.now() / 1000;
							refresh();
						}, 3200);
					} else if (!previous && next.stamps > current.stamps) {
						marked = hit;
						if (window.SSNSound) SSNSound.cue("ink", 650);
					}
				}
				current = next;
				refresh();
			},
			preview: function (mode, s, sample) {
				if (mode === "init") s.deck = 42;
				var p = position(s);
				if (mode === "init") sample((p.card.size - 1) * goal + Math.floor(.52 * goal));
				else if (mode === "finish") sample((p.card.size - p.drawn) * goal - p.progress);
				else sample(mode === "test" ? 1 : goal);
			}
		};
	};
})();
