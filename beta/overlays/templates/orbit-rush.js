/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, ink = "#0a0e2e", gold = "#ffdf55", ice = "#effaff";
	SSO.heartScenes.orbitrush = function (host, c, goal) {
		var a = SSO.heartArt(host, 436, 544, draw), g = a.g;
		var path = a.path, oval = a.oval, box = a.box, label = a.label, grad = a.gradient;
		var hot = c.planet === "lava", aqua = hot ? "#ffb351" : "#53f6ff";
		var shell = hot ? "#ffe38c" : "#b3d9ff", jet = hot ? "#6c40ce" : "#df1b52";
		var state, height = 0, prevWin = false, stars = [], flare = 0, readout;
		var rng = K.seeded("orbit");
		for (var i = 0; i < 96; i++) stars.push([rng() * 424, rng() * 411, rng() * 1.9 + .4]);
		// Store a dated altitude. Falling never needs a background timer or a storage write.
		function altitude(s, now) {
			if (!s.flight) return 0;
			var floor = Math.ceil(Math.floor(s.flight * 4 / goal) * goal / 4);
			var drift = Math.max(0, now - s.hold);
			return Math.max(floor, s.flight - Math.floor(goal * drift / 32000));
		}
		function tap(s, player, n) {
			var now = Date.now(), value = altitude(s, now) + n;
			if (value >= goal) {
				if (window.SSNSound) SSNSound.cue(null, 2600);
				s.missions = (s.missions || 0) + Math.floor(value / goal);
				s.until = now + 2600;
			}
			s.flight = value % goal;
			s.hold = Math.max(s.until, now) + c.coast * 1000;
		}
		function sparkle(x, y, r, color) {
			g.save();
			g.translate(x, y);
			g.scale(r, r);
			path("M0 -1.4Q.1 -.1 1 0Q.1 .1 0 1.4Q-.1 .1 -1 0Q-.1 -.1 0 -1.4Z", color);
			g.restore();
		}
		function planet(x, y, size) {
			g.save();
			g.translate(x, y);
			g.rotate(-.37);
			g.scale(size, size);
			oval(0, 0, 76, 14, null, "#ebadff", 5);
			oval(0, 0, 42, 42, grad(-45, 42, ["#ffefaa", "#f277a8", "#59258f"]), ink, 2);
			g.save();
			g.clip();
			path("M-40 -29Q0 -14 40 -29M-42 -15Q0 0 42 -15M-40 22Q0 36 40 22", null, "#9d459688", 6);
			g.restore();
			path("M-76 0C-76 19 76 19 76 0", null, "#ffe0ff", 5);
			g.restore();
		}
		function satellite(x, y, t) {
			g.save();
			g.translate(x, y);
			g.rotate(.35 + Math.cos(t) * .08);
			path("M-42 0H42M0 0V-22", null, shell, 4);
			for (var i = -1; i <= 1; i += 2) {
				box(i * 30 - 15, -10, 30, 20, 2, "#3355b9", ink, 3);
				box(i * 30 - 14, -9, 28, 18, 1, null, "#b4e7ff", 1.3);
				box(i * 30 - 5, -9, 10, 18, 0, null, "#b4e7ff", 1);
				box(i * 30 - 14, 0, 28, 1, 0, "#b4e7ff");
			}
			box(-12, -15, 24, 30, 6, grad(-15, 15, [ice, shell]), ink, 3);
			box(-8, -9, 16, 9, 2, ink);
			oval(-4, -5, 2, 2, aqua);
			oval(4, -5, 2, 2, aqua);
			path("M-12 -28H12Q0 -10 -12 -28Z", gold, ink, 2);
			oval(0, -34, 3, 3, jet, ice, 1);
			g.restore();
		}
		function world(t, ratio) {
			box(7, 7, 422, 528, 46, grad(0, 454, hot ? ["#1c1547", "#49225c", "#a33a57"] : ["#110b3b", "#26226e", "#245db6"]), ink, 10);
			g.save();
			g.clip();
			var speed = Math.max(0, .6 - (t - flare));
			stars.forEach(function (s, i) {
				var x = s[0], y = 52 + (s[1] + ratio * s[2] * 140 + t * s[2] * 3) % 411;
				if (i % 9) oval(x, y, s[2] * .72, s[2] * (1 + speed * 5), "#fffaffad");
				else sparkle(x, y, s[2] * 4, ice);
			});
			planet(84, 88 + ratio * 162, .83);
			planet(272, 262 + ratio * 255, .32);
			satellite(297 + Math.cos(t * .5) * 10, 107 + ratio * 65, t);
			g.save();
			g.translate(218, 721 + ratio * 115);
			oval(0, 0, 347, 347, hot ? "#ff6325" : "#368cff", hot ? "#ff915533" : "#48eeff44", 33);
			oval(0, 0, 346, 346, grad(-347, -227, hot ? ["#ffb348", "#cf3b3a", "#5e1853"] : ["#18afdf", "#2b6bce", "#24256e"]), aqua, 6);
			g.clip();
			path("M-238 -312L-123 -330L-85 -299L-65 -303L-49 -285L-60 -254L-98 -252L-136 -211H-240ZM-60 -368L25 -350L46 -325L83 -316L132 -343L239 -287L143 -256L87 -258L70 -280L-10 -286L-33 -315Z", hot ? "#832343" : "#43dcac");
			for (var i = 0; i < 17; i++) {
				oval(i * 47 % 394 - 182, -343 + i * 47 % 103, i * 11 % 47 + 10, 4, hot ? "#ffdd6a99" : "#deffff99", null, 0, .12);
			}
			g.restore();
			g.restore();
			box(6, 6, 424, 530, 46, null, aqua, 3);
		}
		function ship(x, y, t, power) {
			g.save();
			g.translate(x, y);
			g.rotate(Math.sin(t * 3) * .045);
			g.scale(.92, .92);
			if (power > 0) {
				g.save();
				g.translate(0, 43);
				g.scale(.84 + power * .22, (1 + Math.sin(t * 38) * .14) * power);
				path("M-23 1Q-29 30 -11 55L-8 40L0 81L10 39L14 52Q31 16 22 0Z", "#ff5243");
				path("M-17 0Q-20 29 0 59Q20 29 17 0Z", gold);
				path("M-11 0Q-10 23 0 32Q10 23 11 0Z", "#fff");
				for (var i = 0; i < 8; i++) sparkle(Math.sin(i * 14) * 32, (22 * i + t * 152) % 94, 2 + i % 4, i % 2 ? gold : ice);
				g.restore();
			}
			path("M-23 26L-28 52H28L23 26Z", "#545a99", ink, 4);
			box(-27, 45, 54, 9, 4, "#23274c", ink, 3);
			for (var s = -1; s <= 1; s += 2) {
				g.save();
				g.scale(s, 1);
				path("M27 -10Q64 8 60 62L22 30Z", jet, ink, 4);
				path("M40 9Q58 21 57 48L47 36Z", "#ffffff5e");
				g.restore();
			}
			path("M-31 33Q-54 -33 0 -83Q54 -33 31 33Z", grad(-40, 41, [shell, ice, ice, "#7e89ca"], true), ink, 4);
			path("M-27 -48Q-20 -66 0 -83Q20 -66 27 -48Q0 -40 -27 -48Z", jet, ink, 3);
			path("M-10 -58L-1 -70", null, "#ffffffaf", 5);
			box(-33, 30, 66, 10, 5, jet, ink, 3);
			oval(0, -7, 30, 30, "#7785bd", ink, 4);
			oval(0, -7, 24, 24, grad(-30, 17, ["#37d8fe", "#264a96"]), ink, 3);
			g.save(); g.clip();
			path("M-19 14L-17 -21L-5 -14H5L17 -21L19 14V19H-19Z", "#ffd381", ink, 2.4);
			path("M-3 -13V-9M3 -13V-10", null, "#e08443", 3);
			[-1, 1].forEach(function (s) {
				oval(s * 10, -3, 2.6, 3.8, ink);
				oval(s * 12, 4, 4, 2, "#ff7976");
			});
			path("M-6 2Q-3 7 0 2Q3 7 6 2", null, ink, 2);
			oval(-7, -23, 9, 3, "#ffffffaa", null, 0, -.36);
			g.restore();
			g.restore();
		}
		function telemetry(level, win, falling, t) {
			var f = 'italic 900 # "Segoe UI",sans-serif';
			path("M31 0H405L382 48Q375 61 351 61H85Q61 61 54 48Z", ink, aqua, 3);
			label("ORBIT", 168, 29, 32, ice, 112, f);
			label("RUSH", 279, 29, 32, aqua, 95, f);
			box(364, 91, 17, 322, 8, ink, ice, 2);
			if (level > 0) box(368, 407 - level * 306, 9, level * 306, 4, aqua);
			for (var i = 0; i <= 4; i++) {
				var y = 407 - i * 76.5, done = level >= i / 4;
				oval(372, y, 15, 15, done ? gold : ink, done ? ice : "#a2b1e8", 2);
				if (done) {
					g.save();
					g.translate(372, y);
					path("M-7 0L-2 6L8 -6", null, ink, 4);
					g.restore();
				} else label(i, 372, y, 17, ice, 19);
			}
			var pos = 407 - level * 306;
			g.save(); g.translate(353, pos);
			path("M0 0L-17 -10V10Z", aqua, ink, 2);
			g.restore();
			box(21, 447, 394, 75, 25, ink, aqua, 3);
			label(win ? "IN ORBIT!" : falling ? "BOOST NOW!" : SSO.heartWords(c).verb.toUpperCase() + " TO BOOST",
				153, 468, 21, win || falling ? gold : aqua, 214, f);
			label((win ? goal : altitude(state, Date.now())).toLocaleString() + " / " + goal.toLocaleString(), 154, 499, 25, ice, 210);
			path("M277 460V510", null, "#404679", 2);
			label("ORBITS", 343, 469, 15, gold, 98);
			label((state.missions || 0).toLocaleString(), 344, 498, 26, ice, 104);
			if (win) {
				for (i = 0; i < 14; i++) {
					var ang = i * K.TAU / 14 + t * .5;
					sparkle(193 + Math.cos(ang) * 109, 245 + Math.sin(ang) * 139, i % 2 ? 7 : 12, i % 2 ? ice : gold);
				}
			}
		}
		function draw(t, dt) {
			var now = Date.now(), win = now < state.until, value = altitude(state, now);
			var target = win ? 1 : value / goal;
			var falling = !win && value < state.flight && value > altitude(state, now + 32000);
			if (prevWin && !win) height = 0;
			prevWin = win;
			height = a.reduced || Math.abs(target - height) < .0003 ? target : K.lerp(height, target, 1 - Math.exp(-dt * 7));
			var power = win ? .72 : !value ? 0 : falling ? .17 : .66;
			if (!a.reduced) power = Math.max(power, K.ramp(1.2, .28, t - flare));
			var time = a.reduced ? 0 : t;
			world(time, height);
			var y = 374 - height * 221 + Math.sin(time * 3) * 3;
			ship(194, y, time, power);
			telemetry(height, win, falling, time);
			var text = value + " / " + goal + " boosts. Orbits " + (state.missions || 0);
			if (readout !== text) { g.canvas.setAttribute("aria-label", text); readout = text; }
			return !a.reduced || win || value > altitude(state, now + (c.coast + 33) * 1000);
		}
		return {
			continuous: true,
			tap: tap,
			update: function (s, delta) {
				state = s;
				flare = delta ? performance.now() / 1000 : -5;
				if (!delta) {
					height = altitude(state, Date.now()) / goal;
					prevWin = false;
				}
				readout = "";
				a.wake("Orbit Rush");
			},
			preview: function (mode, s, sample) {
				if (mode === "init" && goal > 1) sample(Math.max(1, Math.floor(goal * .63)));
				else if (mode === "finish") sample(goal - altitude(s, Date.now()));
				else if (mode === "test" || mode === "burst") sample(mode === "test" ? 1 : Math.ceil(goal / 6));
			}
		};
	};
})();
