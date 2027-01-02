/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#100e27", pale = "#fff8ce", gold = "#ffe18e", bronze = "#9f693c";
	SSO.heartScenes.moonlitgate = function (host, c, goal) {
		var a = SSO.heartArt(host, 540, 960, draw, true), g = a.g;
		var oval = a.oval, path = a.path, box = a.box, label = a.label, grad = a.gradient;
		var sun = c.glass === "sun";
		var p = sun ? ["#2c1533", "#68244a", "#b52e52", "#fa6447", "#ffad38", "#fff393"] :
			["#111438", "#252962", "#3b3f9a", "#5167db", "#21bcd1", "#b3fff8"];
		var value, revealed = 0, target = 0, hit = -5, start = 0, leaf, w, h;
		var unit = SSO.heartWords(c, goal).unit;
		host.style.background = ink;
		function brass(y1, y2) {
			return grad(y1, y2, [bronze, gold, pale, bronze, gold]);
		}
		function star(x, y, r, fill) {
			g.save();
			g.translate(x, y);
			g.scale(r, r);
			path("M0 -1.46Q.1 -.1 1 0Q.1 .1 0 1.46Q-.1 .1 -1 0Q-.1 -.1 0 -1.46Z", fill);
			g.restore();
		}
		function diamond(x, y, r, col) {
			g.save();
			g.translate(x, y);
			g.scale(r / 10, r / 10);
			path("M0 -15L10 0L0 15L-10 0Z", col, ink, 2);
			path("M0 -12V0H-8Z", pale);
			path("M0 0H8L0 12Z", "#00072f66");
			g.restore();
		}
		function tracery() {
			// Long pointed arches at the crown of the window.
			path("M-4 0H270V494H-4Z", grad(0, 384, [p[1], p[0], p[2]]));
			path("M28 386Q31 109 270 22V56Q52 141 43 404Z", brass(29, 408), ink, 5);
			for (var i = 0; i < 5; i++) {
				var x = 43 + i * 42, y = 354 - Math.sqrt(1 - Math.pow((x - 270) / 241, 2)) * 281;
				g.save();
				g.translate(x, y);
				path("M0 278V97Q0 27 39 -14V266Z", grad(0, 300, [p[2], p[i % 2 ? 4 : 3], p[1]]), ink, 4);
				path("M0 143L39 84L0 24M0 143L39 197V84", null, ink, 3);
				path("M0 139L35 84L0 27", null, bronze, 1);
				diamond(21, 84, 7, gold);
				g.restore();
			}
			path("M49 459Q59 168 270 91Q70 212 80 434Z", ink, bronze, 2);
			path("M34 119V37H141Q78 51 34 119Z", p[3], bronze, 2);
			path("M51 81V50H90Z", ink, gold, 2);
		}
		function landscape() {
			path("M0 420H270V965H0Z", grad(425, 946, [p[1], p[4], p[3], p[1]]));
			for (var j = 0; j < 6; j++) {
				var x = j * 45;
				path("M" + x + " 458l45 205l-49 -18Z", p[2], ink, 3);
			}
			path("M0 765V591L87 648L159 582L274 705V795Z", p[2], ink, 4);
			path("M160 584L193 708L139 669L118 702L125 620Z", p[4], ink, 4);
			path("M0 640L64 598L190 768L270 673V879H0Z", p[1], ink, 5);
			path("M64 598L72 672L133 731L181 755Z", p[3], ink, 3);
			path("M0 856Q99 681 278 727V953H0Z", p[0], ink, 4);
			path("M24 822Q127 693 283 727M37 842Q138 718 277 743", null, gold, 1.6);
			path("M31 898Q133 946 270 942V973H26Z", p[3], ink, 3);
			path("M64 861L164 904L270 876L252 961Z", p[2], ink, 4);
			path("M23 882L196 949L115 958L24 921Z", p[1], ink, 3);
			path("M24 930L93 948M82 886L206 940L123 944", null, bronze, 3);
		}
		function rose() {
			g.save();
			g.translate(270, 425);
			oval(0, 0, 232, 232, p[0], ink, 12);
			oval(0, 0, 232, 232, null, brass(-227, 227), 6);
			oval(0, 0, 223, 223, null, gold, 1.5);
			for (var i = 0; i < 24; i++) {
				g.save();
				g.rotate(i * Math.PI / 12);
				path("M0 -38Q-52 -142 0 -215Q52 -142 0 -38Z", grad(-218, -48, [p[2], p[i % 2 ? 4 : 3], p[0]]), ink, 4);
				path("M0 -209L-15 -159L0 -127L15 -159Z", p[i % 2 ? 1 : 3], ink, 3);
				path("M0 -200V-131", null, gold, 1.3);
				if (i % 2) diamond(0, -160, 9, p[5]);
				path("M0 -91L-11 -148L0 -132L11 -148Z", p[5], ink, 2);
				g.restore();
			}
			oval(0, 0, 122, 122, p[1], ink, 9);
			oval(0, 0, 122, 122, null, brass(-123, 123), 5);
			for (i = 0; i < 12; i++) {
				g.rotate(K.TAU / 12);
				path("M0 -84L-30 -56L-13 -106L0 -118L13 -106L30 -56Z", p[3], ink, 3);
				path("M0 -117L10 -104L0 -77L-10 -104Z", i % 3 ? p[4] : gold, ink, 2);
			}
			oval(0, 0, 85, 85, grad(-85, 85, [p[0], p[1], p[2]]), ink, 8);
			oval(0, 0, 85, 85, null, gold, 2);
			if (sun) {
				for (i = 0; i < 16; i++) {
					g.rotate(Math.PI / 8);
					path("M0 -81L14 -42L0 -36L-14 -42Z", i % 2 ? p[4] : gold, ink, 2);
				}
				oval(0, 0, 44, 44, grad(-44, 44, [pale, gold, p[4]]), ink, 4);
			} else {
				path("M-31 -56C-54 -6 2 41 53 5C45 64 -39 81 -59 22Q-76 -21 -31 -56Z", brass(-65, 57), ink, 3);
				star(15, -26, 22, pale);
				star(41, -45, 7, p[5]);
				star(-7, -54, 5, gold);
			}
			g.restore();
		}
		function panel() {
			g.save();
			g.beginPath();
			g.rect(0, 0, 270, 960);
			g.clip();
			tracery();
			landscape();
			box(0, 0, 28, 960, 0, grad(0, 28, [ink, p[1], p[3], ink], true), ink, 3);
			box(5, 5, 12, 950, 0, null, gold, 2);
			box(20, 5, 8, 950, 0, null, bronze, 3);
			for (var j = 0; j < 7; j++) diamond(21, j * 144 + 46, 14, p[4]);
			path("M14 13H270M15 945H270M262 0V960", null, gold, 3);
			path("M257 0V960", null, ink, 4);
			path("M265 0V960", null, bronze, 3);
			g.restore();
		}
		// Cache the backlit glass once per size. The panels split on an exact pixel boundary.
		function glass() {
			w = g.canvas.width;
			h = g.canvas.height;
			leaf = K.canvas(w, h);
			g.fillStyle = ink;
			g.fillRect(-2, -2, 544, 964);
			panel();
			g.save();
			g.translate(540, 0);
			g.scale(-1, 1);
			panel();
			g.restore();
			rose();
			path("M270 0V960", null, "#130c2a9e", 2);
			var rng = K.seeded("celestial");
			for (var i = 0; i < 200; i++) {
				var x = 32 + rng() * 476, y = 20 + rng() * 910;
				if (Math.pow(x - 270, 2) + Math.pow(y - 425, 2) < 222 * 222) continue;
				star(x, y, rng() * 3, "#fffbe5ce");
			}
			leaf.getContext("2d").drawImage(g.canvas, 0, 0);
			g.clearRect(-3, -3, 546, 966);
		}
		function seal(x, y, index, t) {
			var unlocked = value * 6 >= goal * index;
			g.save();
			g.translate(x, y);
			if (unlocked) {
				var aura = g.createRadialGradient(0, 0, 17, 0, 0, 63);
				aura.addColorStop(0, gold);
				aura.addColorStop(1, "#ffe15900");
				oval(0, 0, 63, 63, aura);
			}
			oval(0, 0, 31, 31, brass(-30, 30), ink, 5);
			oval(0, 0, 26, 26, unlocked ? grad(-26, 26, [pale, gold, "#f3922e"]) : ink, ink, 3);
			if (unlocked) {
				diamond(0, 0, 14, p[4]);
				star(-12, -11, 6 + Math.sin(t * 4 + index) * 4, "#fff");
			} else {
				path("M-9 0V-7A9 9 0 0 1 9 -7V0", null, pale, 4);
				box(-14, -3, 28, 19, 5, gold);
				oval(0, 4, 3.5, 3.5, ink);
				box(-2, 4, 4, 8, 1, ink);
				var amount = value * 6 / goal - index + 1;
				if (amount > 0) {
					g.beginPath();
					g.arc(0, 0, 33, -Math.PI / 2, K.TAU * amount - Math.PI / 2);
					a.paint(null, p[5], 5);
				}
			}
			g.restore();
		}
		function plaque(t) {
			var outline = "M-193 -52H-64Q-18 -54 0 -76Q18 -54 64 -52H193Q198 -28 222 -24V32Q199 34 193 58H-193Q-199 34 -222 32V-24Q-198 -28 -193 -52Z";
			path(outline, grad(-70, 64, [p[1], ink, ink]), ink, 12);
			path(outline, null, brass(-70, 64), 4);
			diamond(0, -55, 13, p[4]);
			diamond(-199, 3, 11, p[5]); diamond(199, 3, 11, p[5]);
			var title = c.title.trim();
			if (title) label(title, 0, -14, 35, pale, 354, "bold # Georgia,serif");
			label(value.toLocaleString() + " / " + goal.toLocaleString() + " " + unit, 0, title ? 23 : 2, 24, gold, 331);
			box(-154, 46, 308, 5, 2, p[1]);
			if (value) {
				var width = 308 * value / goal;
				box(-154, 46, width, 5, 2, p[5]);
				star(-154 + width, 48, 7 + 1.4 * Math.sin(t * 6), pale);
			}
		}
		function draw(time, dt) {
			host.style.background = "";
			if (!leaf || g.canvas.width !== w || g.canvas.height !== h) glass();
			var t = a.reduced ? 1 : time;
			var age = time - hit, won = value >= goal;
			if (won) {
				revealed = a.reduced ? 1 : K.lerp(start, 1, K.smooth(.35, 1.92, age));
				if (revealed >= 1) return false;
			} else revealed = Math.abs(target - revealed) < .0002 || a.reduced ? target : K.lerp(revealed, target, 1 - Math.exp(-dt * 10));
			var d = 310 * revealed;
			if (!d) g.drawImage(leaf, 0, 0, 540, 960);
			else {
				var cut = Math.floor(w / 2);
				g.drawImage(leaf, 0, 0, cut, h, -d, 0, 270, 960);
				g.drawImage(leaf, cut, 0, w - cut, h, 270 + d, 0, 270, 960);
				for (var s = -1; s <= 1; s += 2) box(268 + s * d, 0, 4, 960, 0, brass(0, 960));
			}
			for (var i = 0; i < 6; i++) {
				var theta = (i - 1) * Math.PI / 3;
				seal(270 + 194 * Math.cos(theta) + (Math.cos(theta) < 0 ? -d : d), 425 + 194 * Math.sin(theta), i + 1, t);
			}
			g.save();
			g.translate(270, 805 + (won ? 245 * K.smooth(.43, 1.19, age) : 0));
			plaque(t);
			g.restore();
			if (!a.reduced && age < .98) {
				g.save();
				g.translate(270, 425);
				g.globalAlpha = K.ramp(.98, .1, age);
				for (i = 0; i < 16; i++) {
					g.rotate(K.TAU / 16);
					star(0, 76 + age * (130 + 9 * i), 5 + i % 6, pale);
				}
				g.restore();
			}
			return won || target !== revealed || !a.reduced && age < 1;
		}
		return {
			update: function (s, delta) {
				value = Math.min(s.total, goal);
				target = c.unlock === "half" ? .72 * Math.max(0, 2 * value / goal - 1) : 0;
				if (!delta) {
					revealed = value === goal ? 1 : target;
					hit = -5;
				} else hit = performance.now() / 1000;
				start = revealed;
				a.wake("Reveal " + value + " / " + goal + ". Seals " + Math.floor(value * 6 / goal) + " / 6");
			},
			preview: function (mode, s, sample) {
				if (mode === "init" && goal > 1) sample(Math.floor(goal * (c.unlock === "half" ? .74 : .56)));
				else if (mode === "finish" && s.total < goal) sample(goal - s.total);
				else if (mode === "test" || mode === "burst") sample(mode === "test" ? 1 : Math.ceil(goal / 6));
			}
		};
	};
})();
