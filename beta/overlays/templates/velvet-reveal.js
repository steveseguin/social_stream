/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	var cloth = {
		red: ["#200314", "#53071f", "#9b0a28", "#e22039", "#ff5460"],
		blue: ["#060822", "#0a1644", "#173485", "#315ed4", "#648dff"],
		plum: ["#160620", "#3a104e", "#711278", "#af349f", "#e867bc"]
	};
	var brass = "#954819", cream = "#fff4bb", gold = "#ffca57", ink = "#241020";

	SSO.heartScenes.velvetreveal = function (host, c, goal) {
		var a = SSO.heartArt(host, 960, 540, draw, true), g = a.g;
		var oval = a.oval, path = a.path, box = a.box, label = a.label, grad = a.gradient;
		var p = cloth[c.fabric], unit = SSO.heartWords(c, goal).unit;
		var count = 0, open = 0, wanted = 0, start = 0, flash = -5, finish = -5;
		host.style.background = p[0];

		function jewel(x, y, size) {
			g.save();
			g.translate(x, y);
			g.scale(size / 10, size / 10);
			path("M0 -14L9 0L0 14L-9 0Z", gold, brass, 1.5);
			path("M0 -12L7 0H0L-7 0Z", cream);
			path("M0 0V12L7 0Z", brass);
			g.restore();
		}
		function tassel(x, y, angle, scale, aspect) {
			g.save();
			g.translate(x, y);
			g.scale(scale, scale * aspect);
			g.rotate(angle);
			path("M0 0V37", null, brass, 6);
			path("M-1 0V37", null, gold, 3);
			path("M-6 42Q-7 66 -15 87Q0 97 15 87Q7 66 6 42Z", grad(-14, 14, [brass, gold, cream, gold, brass], true), brass, 1);
			for (var i = -2; i < 3; i++) {
				g.beginPath();
				g.moveTo(i * 2, 47);
				g.lineTo(i * 5, 89);
				a.paint(null, "#a9551b99", 1.5);
			}
			oval(0, 37, 10, 12, grad(-9, 9, [brass, gold, cream, gold, brass], true), brass, 2);
			box(-9, 46, 18, 5, 2, gold, brass, 1.5);
			g.restore();
		}
		// A fold has a wide shoulder, a gathered waist at the rope, and a flared hem.
		function fold(top, waist, hem, sway) {
			g.moveTo(top, -4);
			g.bezierCurveTo(top + sway, 116, waist, 254, waist, 319);
			g.bezierCurveTo(waist, 374, hem + sway, 442, hem, 552);
		}
		function panel(position, sway, aspect) {
			var gathered = K.smooth(0, .65, position);
			var top = 481 - 397 * position, waist = top * (1 - .37 * gathered), hem = top * (1 - .11 * gathered);
			var d;
			g.save();
			g.beginPath();
			fold(top, waist, hem, sway);
			g.lineTo(-12, 552);
			g.lineTo(-12, -4);
			g.closePath();
			a.paint(p[0]);
			g.clip();
			for (var i = 0; i < 11; i++) {
				var f = i / 11, r = (i + 1) / 11;
				var middle = waist * f, span = top / 11;
				var tilt = Math.sin(i * 7) * 9;
				g.beginPath();
				fold(top * f - 3, middle - 3, hem * f - 3, tilt + sway * f);
				g.lineTo(hem * r + 2, 552);
				g.bezierCurveTo(hem * r + 2 + sway * r, 442, waist * r + 2, 374, waist * r + 2, 319);
				g.bezierCurveTo(waist * r + 2, 254, top * r + 2 + tilt + sway * r, 116, top * r + 2, -4);
				g.closePath();
				var x = top * f;
				var color = g.createLinearGradient(x, 0, x + span, span * (x - middle) / 319);
				var lower = g.createLinearGradient(middle, 319, middle + waist / 11, 319 - waist / 11 * (hem * f - middle) / 233);
				[p[0], p[1], p[2], p[3], p[2], p[1]].forEach(function (shade, j) {
					color.addColorStop(j / 5, shade);
					lower.addColorStop(j / 5, shade);
				});
				a.paint(color);
				g.save();
				g.clip();
				g.fillStyle = lower;
				g.fillRect(-8, 319, 506, 228);
				g.restore();
			}
			// Soft ribbons of reflected stage light follow each gathered stripe.
			for (i = 0; i < 11; i++) {
				f = (i + .57) / 11;
				g.beginPath();
				fold(top * f, waist * f, hem * f, sway * f);
				a.paint(null, "#ffc5b41b", top / 50);
				a.paint(null, "#fff1e00f", top / 138);
			}
			box(-4, -4, 510, 552, 0, grad(0, 540, ["#0b0212d9", "#0b021247", "#0b021200", "#fff5ff0c", "#0b021241", "#0b02124d", "#0b02121a", "#0b021273"]));
			if (gathered > 0) {
				g.globalAlpha = gathered;
				g.beginPath();
				g.moveTo(-7, 292);
				g.quadraticCurveTo(waist * .58, 337, waist + 8, 309);
				a.paint(null, ink, 20);
				a.paint(null, brass, 16);
				a.paint(null, gold, 11);
				a.paint(null, cream, 3);
				g.globalAlpha = 1;
			}
			g.restore();
			g.beginPath();
			fold(top, waist, hem, sway);
			a.paint(null, p[0], 9);
			a.paint(null, brass, 5);
			a.paint(null, gold, 2);
			if (gathered > 0) {
				var hinge = waist - 8;
				var size = Math.min(1, waist / 78);
				g.globalAlpha = gathered;
				tassel(hinge - 5, 316, .13 + sway * .022, size * .93, aspect);
				tassel(hinge + 1, 315, -.16 + sway * .027, size * 1.17, aspect);
				g.save();
				g.translate(hinge, 315);
				g.scale(size, size * aspect);
				for (d = 0; d < 10; d++) {
					g.rotate(K.TAU / 10);
					oval(0, -12, 6, 12, gold, brass, 1.3);
				}
				oval(0, 0, 14, 14, p[1], cream, 2);
				jewel(0, 0, 8);
				g.restore();
				g.globalAlpha = 1;
			}
		}
		function swag(x, w, deep) {
			g.save();
			g.translate(x, -22);
			g.scale(w / 320, deep / 100);
			g.beginPath();
			g.moveTo(0, -12);
			g.bezierCurveTo(18, 135, 302, 135, 320, -12);
			g.closePath();
			a.paint(grad(0, 104, [p[0], p[3], p[1]]), "#12061dad", 16);
			for (var i = 6; i > 0; i--) {
				var y = i * 18 + 18;
				g.beginPath();
				g.moveTo(0, -12);
				g.bezierCurveTo(12, y, 308, y, 320, -12);
				g.closePath();
				a.paint(grad(y * .43, y * .74, [p[1], p[3], p[2], p[1]]), "#20031640", 2);
			}
			g.beginPath();
			g.moveTo(0, -12);
			g.bezierCurveTo(18, 135, 302, 135, 320, -12);
			a.paint(null, brass, 10);
			a.paint(null, gold, 6);
			a.paint(null, cream, 2);
			g.setLineDash([1, 8]);
			a.paint(null, "#ffda6b", 5);
			g.setLineDash([]);
			g.restore();
		}
		function marquee(pulse) {
			var title = c.title.trim();
			var border = "M-200 -55H200Q200 -33 225 -33V33Q200 33 200 55H-200Q-200 33 -225 33V-33Q-200 -33 -200 -55Z";
			path(border, grad(-53, 56, ["#571a18", "#af4829", "#581420"]), ink, 10);
			path(border, null, grad(-45, 50, [cream, gold, brass, gold]), 5);
			g.save();
			g.scale(.91, .71);
			path(border, grad(-56, 56, ["#28182a", "#120c18"]), gold, 2);
			g.restore();
			for (var k = -1; k <= 1; k += 2) {
				for (var j = -10; j <= 10; j++) {
					var x = j * 18, y = k * 47;
					var on = (j + 10) / 21 < count / goal;
					oval(x, y, 5, 5, on ? gold : "#763122", ink, 1);
					oval(x, y - 1, 3.3, 3.3, on ? "#ffffed" : "#dc9b50");
				}
				jewel(k * 215, 0, 9);
				jewel(k * 182, 0, 6 + pulse * 2);
			}
			if (title) label(title, 0, -13, 33, cream, 330, "bold # Georgia,serif");
			label(count.toLocaleString() + " / " + goal.toLocaleString() + " " + unit, 0, title ? 18 : 0, title ? 20 : 26, pulse > .2 ? cream : gold, 307);
		}
		function draw(t, dt) {
			host.style.background = "";
			var aspect = g.canvas.width / g.canvas.height * 540 / 960;
			var pulse = a.reduced ? 0 : K.ramp(.8, 0, t - flash);
			var done = count >= goal;
			if (done) {
				open = a.reduced ? 1 : K.lerp(start, 1, K.smooth(0, 1.38, t - finish));
				if (open >= 1) return false;
			} else {
				open = Math.abs(wanted - open) < .0001 || a.reduced ? wanted : K.lerp(open, wanted, 1 - Math.exp(-dt * 11));
			}
			var leave = done ? K.smooth(.74, 1.36, t - finish) : 0;
			var sway = Math.min(open * 20, 1) * pulse * 6 * Math.sin(13 * (t - flash));
			if (!open) {
				g.fillStyle = p[0];
				g.fillRect(-1, -1, 962, 542);
			}
			for (var i = 0; i < 2; i++) {
				g.save();
				if (i) { g.translate(960, 0); g.scale(-1, 1); }
				g.translate(-120 * leave, 0);
				panel(open, sway, Math.min(1.25, aspect));
				g.restore();
			}
			g.save();
			g.scale(1, K.clamp(aspect, .45, 1.15));
			g.translate(0, -134 * leave - open * 15);
			swag(-104, 426, 111);
			swag(638, 426, 111);
			swag(245, 470, 86);
			[278, 682].forEach(function (x) {
				tassel(x, -3, sway * .018, 1.08, 1);
				jewel(x, 14, 14);
			});
			g.restore();
			if (c.meter) {
				var scale = Math.min(1.4, 1 / aspect);
				g.save();
				g.translate(480, 540 - 82 * scale * aspect + 160 * K.smooth(0, .5, leave));
				g.scale(scale, scale * aspect);
				marquee(pulse);
				g.restore();
			}
			return done || open !== wanted || pulse > 0;
		}
		return {
			update: function (s, delta) {
				count = Math.min(goal, s.total);
				wanted = !count || (c.opening === "finale" && count < goal) ? 0 : .02 + .98 * count / goal;
				if (delta) {
					flash = performance.now() / 1000;
					if (count === goal) { start = open; finish = flash; }
				} else {
					start = open = wanted;
					flash = finish = -5;
				}
				a.wake("Reveal " + count + " / " + goal);
			}
		};
	};
})();
