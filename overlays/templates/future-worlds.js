/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Fixed viewpoints. The background and all moving parts share a 1000 x 562.5 composition. */
(function () {
	"use strict";
	var K = SSO.kit,
		TAU = Math.PI * 2,
		kineticMedia = "?v=02c4131062",
		swellMedia = "?v=5c775b8c1c",
		moonbloomMedia = "?v=ddc007c3f9";

	function asset(name, ready) {
		var img = new Image();
		img.onload = ready;
		img.src = "scenery/" + name + ".webp";
		return img;
	}
	function crop(g, img, x, y, w, h, dx, dy, dw, dh) {
		var sx = img.naturalWidth / 1000,
			sy = img.naturalHeight / 562.5;
		g.drawImage(img, x * sx, y * sy, w * sx, h * sy, dx, dy, dw, dh);
	}
	function bounded(x) {
		return Math.max(0, Math.min(1, x));
	}
	function smooth(x) {
		x = bounded(x);
		return x * x * (3 - 2 * x);
	}
	function glow(g, x, y, w, h, color, strength) {
		if (strength < 0.003) return;
		g.save();
		g.translate(x, y);
		g.scale(w, h);
		g.globalAlpha = strength;
		var gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
		gr.addColorStop(0, "rgba(" + color + ",.95)");
		gr.addColorStop(0.23, "rgba(" + color + ",.49)");
		gr.addColorStop(1, "rgba(" + color + ",0)");
		g.fillStyle = gr;
		g.fillRect(-1, -1, 2, 2);
		g.restore();
	}
	// Bake turbulent density into one small stamp per scene. Each plume then needs only image draws.
	function smoke(color, seed) {
		var cv = K.canvas(92, 92),
			p = cv.getContext("2d"),
			data = p.createImageData(92, 92);
		for (var y = 0; y < 92; y++)
			for (var x = 0; x < 92; x++) {
				var u = (x - 45.5) / 45.5,
					v = (y - 45.5) / 45.5,
					edge = 1 - u * u - v * v;
				var n = K.fbm2(2.87 * u + seed, 3.74 * v + seed, 4),
					i = (y * 92 + x) * 4;
				data.data[i] = color[0];
				data.data[i + 1] = color[1];
				data.data[i + 2] = color[2];
				data.data[i + 3] =
					255 * Math.pow(bounded(edge * 1.6 + (n - 0.5) * 1.9 - 0.41), 1.75) * (0.22 + 0.78 * n);
			}
		p.putImageData(data, 0, 0);
		return cv;
	}
	function vapour(g, tex, t, x, y, height, width, wind, alpha, life) {
		g.save();
		for (var j = 0; j < 18; j++) {
			var age = (((t / life + j / 18) % 1) + 1) % 1;
			var cx = x + wind * age * age + Math.sin(j * 3.31 + t * 0.58) * width * age * 0.26;
			var cy = y - height * age,
				w = width * (0.13 + 0.95 * age),
				h = height * (0.13 + 0.18 * age);
			g.globalAlpha = alpha * Math.sin(Math.PI * age) * (0.6 + 0.4 * (1 - age));
			g.drawImage(tex, cx - w, cy - h, w * 2, h * 2);
		}
		g.restore();
	}

	function ice(c, host, ready) {
		var plume = smoke([200, 219, 232], 11),
			lander = asset("survey-lander", ready);
		var vents = [
			[395, 303, 45],
			[457, 307, 34],
			[514, 318, 112],
			[596, 325, 71]
		];
		return function (g, t) {
			vents.forEach(function (p, i) {
				var cycle = (t / (14 + i * 3) + i * 0.31 + 0.14) % 1;
				var force = 0.26 + 0.74 * smooth(cycle / 0.2) * (1 - smooth((cycle - 0.34) / 0.5));
				var high = p[2] * force,
					drift = high * (0.29 + 0.13 * Math.sin(t * 0.14 + i));
				vapour(g, plume, t + i, p[0], p[1], high, high * 0.2 + 3, drift, 0.6, 2.1 + high * 0.026);
				g.save();
				for (var j = 0; j < 19; j++) {
					var age = (t * (0.34 + (j % 3) * 0.09) + j * 0.378) % 1,
						side = Math.sin(j * 8.54),
						speed = 0.65 + 0.35 * Math.cos(j * 1.7);
					var x = p[0] + side * age * high * 0.19,
						y = p[1] - high * speed * 3.5 * age * (1 - age);
					g.fillStyle = "rgba(222,237,247," + 0.48 * Math.sin(Math.PI * age) * force + ")";
					g.fillRect(x, y, 0.58 + age * 0.53, 1.2);
				}
				g.restore();
			});
			// The survey lander slows over the active vent, then drops behind the near ice shelf.
			var time = (t + 5) % 39,
				x = 1110 - 34 * time + 85 * Math.sin(time * 0.16);
			var y = 272 - 18 * Math.sin(time * 0.18) + 0.048 * (time - 16) * (time - 16);
			var width = 72 + 18 * Math.sin(time * 0.08);
			if (lander.naturalWidth && x > -90 && x < 1110) {
				var h = (width * lander.naturalHeight) / lander.naturalWidth;
				g.save();
				g.beginPath();
				g.moveTo(0, 71);
				g.lineTo(1000, 71);
				g.lineTo(1000, 132);
				g.lineTo(973, 147);
				g.lineTo(955, 209);
				g.lineTo(922, 310);
				g.lineTo(854, 363);
				g.lineTo(738, 434);
				g.lineTo(160, 434);
				g.lineTo(140, 323);
				g.lineTo(187, 250);
				g.lineTo(80, 177);
				g.closePath();
				g.clip();
				g.fillStyle = "rgba(38,54,74,.24)";
				g.beginPath();
				g.ellipse(x + 15, 331 + 5 * Math.sin(time * 0.15), width * 0.35, 2.8, 0.02, 0, TAU);
				g.fill();
				glow(g, x, y - h * 0.05 + 7, 5, 15, "189,201,231", 0.37 + 0.06 * Math.sin(t * 7));
				g.drawImage(lander, x - width / 2, y - h, width, h);
				g.restore();
			}
			glow(g, 901, 428, 13, 10, "255,175,83", 0.11 + 0.09 * Math.sin(t * 0.69));
		};
	}
	function relay(c, host, ready) {
		var corona = asset("relay-corona", ready),
			rover = asset("relay-rover", ready);
		return function (g, t, img) {
			var phase = ((t + 27) % 68) / 68,
				shift = (phase - 0.5) * 85;
			var total = 1 - smooth((Math.abs(shift) - 1.8) / 23);
			if (corona.naturalWidth) {
				g.save();
				g.globalCompositeOperation = "screen";
				g.globalAlpha = 0.13 + 0.87 * total;
				g.drawImage(corona, 533, 65, 206, 206);
				g.restore();
			}
			glow(g, 636, 168, 62, 62, "255,220,175", 0.17 + 0.31 * (1 - total));
			g.save();
			g.beginPath();
			g.arc(636, 168, 12.7, 0, TAU);
			g.clip();
			g.fillStyle = "#fff2c6";
			g.fillRect(621, 153, 30, 30);
			g.fillStyle = "#050509";
			g.beginPath();
			g.arc(636 + shift, 168.5, 13.1, 0, TAU);
			g.fill();
			g.restore();
			var u = ((t + 9) % 55) / 55,
				x = 1180 - 1470 * u,
				y = 418 + 25 * u + 1.5 * Math.sin(13 * u);
			var w = 78 + 29 * u,
				h = rover.naturalWidth ? (w * rover.naturalHeight) / rover.naturalWidth : 0;
			if (h) {
				g.save();
				g.beginPath();
				g.moveTo(297, 380);
				g.lineTo(1000, 380);
				g.lineTo(1000, 480);
				g.lineTo(409, 480);
				g.lineTo(409, 467);
				g.lineTo(389, 464);
				g.lineTo(371, 438);
				g.lineTo(359, 432);
				g.lineTo(366, 425);
				g.lineTo(342, 417);
				g.closePath();
				g.clip();
				g.fillStyle = "rgba(7,6,9,.53)";
				g.beginPath();
				g.ellipse(x - 7, y + 1, w * 0.55, 2.9, -0.025, 0, TAU);
				g.fill();
				for (var j = 0; j < 25; j++) {
					var a = (t * 1.5 + j * 0.319) % 1;
					g.fillStyle = "rgba(182,176,164," + 0.35 * (1 - a) + ")";
					g.fillRect(x + w * (0.32 + 0.47 * a), y - 19 * a * (1 - a) * (0.5 + 0.5 * Math.cos(j)), 1.2, 0.9);
				}
				var top = y - h + 0.42 * Math.sin(t * 5.8);
				g.drawImage(rover, x - w / 2, top, w, h);
				var rotation = (-1470 / (0.096 * 29)) * Math.log(w / 78);
				[0.169, 0.427, 0.653, 0.9].forEach(function (hub) {
					var radius = 0.088 * w;
					g.save();
					g.translate(x + (hub - 0.5) * w, top + 0.796 * h);
					g.beginPath();
					g.arc(0, 0, radius, 0, TAU);
					g.clip();
					g.rotate(rotation);
					g.drawImage(rover, -hub * w, -0.796 * h, w, h);
					g.restore();
				});
				g.restore();
			}
			g.fillStyle = "rgba(1,3,8," + 0.33 * total + ")";
			g.fillRect(0, 0, 1000, 562.5);
			glow(g, 123, 170, 4.6, 4.6, "244,188,134", 0.26 + 0.24 * Math.cos(t * 1.55));
		};
	}

	function rain(g, t, amount, rect) {
		var x0 = rect[0],
			y0 = rect[1],
			w = rect[2],
			h = rect[3];
		g.save();
		g.beginPath();
		g.rect(x0, y0, w, h);
		g.clip();
		for (var i = 0; i < amount; i++) {
			var s = 0.34 + 0.66 * (((i * 17) % 41) / 41),
				age = (t * (0.45 + s * 0.31) + i * 0.618) % 1;
			var x = x0 + ((i * 127.13 + age * 25) % (w + 8)) - 4,
				y = y0 + age * (h + 20) - 10;
			g.strokeStyle = "rgba(185,208,214," + (0.08 + 0.18 * s) + ")";
			g.lineWidth = 0.45 + 0.44 * s;
			g.beginPath();
			g.moveTo(x, y);
			g.lineTo(x + 1.2, y + 4 + s * 11);
			g.stroke();
		}
		g.restore();
	}
	function market(c, host, ready) {
		var train = asset("market-train", ready),
			steam = smoke([231, 198, 161], 28);
		return function (g, t, img) {
			var pass = Math.floor((t + 7) / 25),
				age = (t + 7) % 25,
				forward = pass % 2 === 0;
			var w = 432,
				h = 55,
				x = forward ? -w - 35 + age * 88 : 1040 - age * 88;
			if (train.naturalWidth && x < 1010 && x + w > -20) {
				g.save();
				g.beginPath();
				g.rect(61, 145, 941, 98);
				g.clip();
				g.drawImage(train, x, 242 - h, w, h);
				glow(g, x + (forward ? w - 3 : 3), 229, 13, 5, "255,207,133", 0.58);
				// The fixed walkway rail crosses in front of the rolling stock.
				g.strokeStyle = "rgba(37,43,38,.94)";
				g.lineWidth = 1.3;
				g.beginPath();
				for (var y = 226; y <= 233; y += 7) {
					g.moveTo(62, y);
					g.lineTo(1000, y);
				}
				for (var j = 0; j < 23; j++) {
					var xx = 66 + 44 * j;
					g.moveTo(xx, 225);
					g.lineTo(xx, 242);
				}
				g.stroke();
				g.restore();
				glow(
					g,
					494 + (x - 320) * 0.07,
					518,
					63,
					14,
					"230,167,99",
					0.1 * smooth((x + w) / 240) * smooth((1040 - x) / 240)
				);
			}
			vapour(g, steam, t, 217, 460, 54, 15, -9, 0.54, 3.8);
			vapour(g, steam, t + 1, 836, 474, 63, 18, 13, 0.5, 4.4);
			vapour(g, steam, t + 2, 959, 478, 38, 13, -9, 0.49, 3.3);
			rain(g, t, 96, [0, 0, 1000, 560]);
			// Reflections of the stall lights break up in rings on the lane.
			for (var i = 0; i < 24; i++) {
				var u = (t * 0.74 + i * 0.389) % 1;
				if (u > 0.65) continue;
				var yy = 472 + ((i * 43) % 88),
					xx = 412 + ((i * 71) % 207);
				g.beginPath();
				g.ellipse(xx, yy, 1 + 9 * u, 0.45 + 1.7 * u, 0, 0, TAU);
				g.strokeStyle = "rgba(242,194,143," + 0.23 * (1 - u / 0.65) + ")";
				g.lineWidth = 0.63;
				g.stroke();
			}
		};
	}
	function laundry(c, host, ready) {
		var cloth = asset("washhouse-drums", ready),
			doors = [
				[416, 293, 59, 66],
				[641, 293, 60, 66],
				[867, 293, 60, 65]
			];
		return function (g, t) {
			if (cloth.naturalWidth)
				doors.forEach(function (p, j) {
					g.save();
					g.translate(p[0], p[1]);
					g.scale(p[2], p[3]);
					g.beginPath();
					g.arc(0, 0, 1, 0, TAU);
					g.clip();
					// The wash load rocks and drops, the rinse drum reverses, and the spin drum runs continuously.
					var spin =
						j === 2
							? t * 2.3
							: j === 1
								? 1.7 * Math.sin(t * 0.84 + 1.4)
								: 1.28 * Math.sin(t * 0.93) + 0.3 * Math.sin(t * 1.86);
					g.save();
					g.translate(0, j === 2 ? 0 : 0.05 * (1 - Math.cos(spin)));
					g.rotate(spin);
					g.drawImage(cloth, 0, j * 240, 240, 240, -1.1, -1.1, 2.2, 2.2);
					g.restore();
					var shade = g.createLinearGradient(0, -1, 0, 1);
					shade.addColorStop(0, "rgba(4,13,15,.32)");
					shade.addColorStop(0.65, "rgba(5,16,18,.10)");
					shade.addColorStop(1, "rgba(10,20,21,.48)");
					g.fillStyle = shade;
					g.fillRect(-1, -1, 2, 2);
					g.rotate(-0.47);
					g.fillStyle = "rgba(205,235,226,.16)";
					g.fillRect(-0.19, -1, 0.065, 0.79);
					g.fillRect(-0.1, -0.97, 0.032, 0.6);
					g.fillStyle = "rgba(255,211,137,.72)";
					g.beginPath();
					g.ellipse(0.57, -0.48, 0.16, 0.03, 0.79, 0, TAU);
					g.fill();
					g.restore();
				});
			rain(g, t, 48, [26, 0, 188, 342]);
			var pass = (t + 2) % 17;
			if (pass < 4.8) {
				var xx = 210 - pass * 48;
				glow(g, xx, 282, 20, 4, "255,175,91", 0.52 * Math.sin((pass / 4.8) * Math.PI));
				glow(g, xx + 5, 318, 8, 22, "255,149,72", 0.22 * Math.sin((pass / 4.8) * Math.PI));
			}
		};
	}

	function openSky(g) {
		// Outline of the wind station seen by traffic on the far side of the platform.
		g.beginPath();
		g.moveTo(-160, 45);
		g.lineTo(451, 45);
		g.lineTo(461, 61);
		g.lineTo(497, 80);
		g.lineTo(702, 117);
		g.lineTo(721, 119);
		g.lineTo(704, 175);
		g.lineTo(679, 203);
		g.lineTo(667, 236);
		g.lineTo(640, 254);
		g.lineTo(623, 278);
		g.lineTo(596, 285);
		g.lineTo(583, 305);
		g.lineTo(559, 310);
		g.lineTo(532, 306);
		g.lineTo(496, 313);
		g.lineTo(449, 322);
		g.lineTo(435, 391);
		g.lineTo(447, 410);
		g.lineTo(478, 431);
		g.lineTo(481, 482);
		g.lineTo(506, 517);
		g.lineTo(530, 565);
		g.lineTo(-160, 565);
		g.closePath();
	}
	function port(c, host, ready) {
		var ship = asset("port-airship", ready),
			flags = asset("port-streamers", ready);
		return function (g, t, img) {
			g.save();
			openSky(g);
			g.clip();
			// Near cloud banks drift faster than the distant deck. Feather the boundary into the fixed horizon.
			for (var i = 0; i < 39; i++) {
				var yy = 265 + i * 7.8,
					d = (yy - 264) / 300,
					shift = d * (7.6 * Math.sin(t * 0.12 + yy * 0.023) + 5.1 * Math.sin(t * 0.19 + yy * 0.01));
				g.globalAlpha = bounded(d * 7);
				crop(g, img, 13 - shift, yy + d * 1.6 * Math.sin(t * 0.16 + i * 0.13), 974, 8.2, 0, yy, 1000, 8.2);
			}
			g.globalAlpha = 1;
			// Research ship on approach, with distant tenders passing underneath on a separate heading.
			if (ship.naturalWidth) {
				for (var j = 0; j < 2; j++) {
					var small = j === 0,
						u = ((t + (small ? 18 : 12)) % (small ? 43 : 50)) / (small ? 43 : 50);
					var x = small ? -95 + 1220 * u : 1040 - 1350 * u;
					var w = small ? 61 : 212 + 44 * u;
					var y = small ? 229 - 6 * Math.sin(u * Math.PI) : 163 + 33 * u + 3 * Math.sin(1.7 * u * Math.PI),
						h = (w * ship.naturalHeight) / ship.naturalWidth;
					g.save();
					g.globalAlpha = small ? 0.58 : 0.96;
					g.translate(x, y);
					if (small) g.scale(-1, 1);
					g.drawImage(ship, -w / 2, -h / 2, w, h);
					g.restore();
				}
			}
			g.restore();
			// The fixed mast and standing rigging occlude passing traffic.
			crop(g, img, 566, 137, 6, 176, 566, 137, 6, 176);
			if (flags.naturalWidth) {
				[
					[578, 135, 86],
					[588, 179, 49],
					[586, 202, 48]
				].forEach(function (f, j) {
					var n = Math.ceil(f[2] / 4);
					for (var k = 0; k < n; k++) {
						var x = k * 4,
							a = x / f[2],
							v = a * (2.6 * Math.sin(t * 2.4 - 4 * a + j) + 1.2 * Math.sin(t * 3.8 - 7 * a));
						g.drawImage(flags, x * 1.6, j * 60, 6.4, 60, f[0] + x, f[1] + v, 4.13, 37.5);
					}
				});
			}
			glow(g, 837, 256, 7, 4, "255,188,96", 0.16 + 0.1 * Math.sin(t * 0.58));
		};
	}
	function porthole(g) {
		g.beginPath();
		g.moveTo(0, 215);
		g.bezierCurveTo(58, 79, 181, 21, 356, 0);
		g.lineTo(640, 0);
		g.bezierCurveTo(832, 16, 967, 101, 1000, 211);
		g.lineTo(1000, 346);
		g.quadraticCurveTo(994, 407, 960, 449);
		g.lineTo(923, 457);
		g.lineTo(914, 443);
		g.lineTo(807, 443);
		g.lineTo(790, 462);
		g.lineTo(549, 462);
		g.lineTo(520, 448);
		g.lineTo(516, 431);
		g.lineTo(505, 420);
		g.lineTo(486, 420);
		g.lineTo(468, 438);
		g.lineTo(468, 463);
		g.lineTo(210, 463);
		g.lineTo(195, 443);
		g.lineTo(98, 442);
		g.lineTo(87, 461);
		g.lineTo(34, 462);
		g.quadraticCurveTo(6, 423, 0, 381);
		g.closePath();
	}
	function abyss(c, host, ready) {
		var ray = asset("reef-manta", ready),
			r = K.seeded("Pacific hydrophones");
		var fish = Array.from({ length: 49 }, function () {
			return { x: (r() + r() + r() - 1.5) * 143, y: (r() + r() - 1) * 32, phase: r() * TAU, length: 3 + 6 * r() };
		});
		return function (g, t, img) {
			g.save();
			porthole(g);
			g.clip();
			// Refract the kelp and surface independently of the glass and brass frame.
			for (var j = 0; j < 46; j++) {
				var y = j * 10.2,
					k = 1 - y / 515,
					dx = (1.05 + 1.75 * k) * Math.sin(t * 0.72 + y * 0.043) + 1.2 * Math.sin(t * 0.42 + y * 0.024);
				crop(g, img, 5 + dx, y + 1.15 * Math.sin(t * 0.56 + y * 0.05), 990, 10.6, 0, y, 1000, 10.7);
			}
			g.save();
			g.globalCompositeOperation = "screen";
			for (var j = 0; j < 6; j++) {
				var x = 155 + j * 63 + 13 * Math.sin(t * 0.2 + j),
					w = 17 + 7 * Math.sin(j);
				var beam = g.createLinearGradient(x, 0, x + 90, 350);
				beam.addColorStop(0, "rgba(162,232,212,.13)");
				beam.addColorStop(1, "rgba(120,222,226,0)");
				g.fillStyle = beam;
				g.beginPath();
				g.moveTo(x, 0);
				g.lineTo(x + w, 0);
				g.lineTo(x + 175 + w, 371);
				g.lineTo(x + 94, 371);
				g.fill();
			}
			g.restore();
			for (var s = 0; s < 2; s++) {
				var a = t * (s ? 0.075 : 0.092) + s * 2,
					dx = Math.cos(a),
					x = 473 + 638 * Math.sin(a),
					y = 226 + 50 * Math.sin(a * 2 + s);
				fish.forEach(function (f, i) {
					var fx = x + f.x,
						fy = y + f.y + 4 * Math.sin(t * 1.15 + f.phase),
						w = f.length * (s ? 0.65 : 1) * (0.31 + 0.69 * Math.abs(dx));
					g.save();
					g.translate(fx, fy);
					g.scale(dx < 0 ? -1 : 1, 1);
					g.fillStyle = s ? "rgba(46,115,122,.72)" : "rgba(28,86,95,.80)";
					g.beginPath();
					g.moveTo(w, 0);
					g.quadraticCurveTo(-w * 0.13, -w * 0.42, -w * 0.6, -0.35);
					g.lineTo(-w * (1.0 + 0.13 * Math.cos(5 * t + i)), -w * 0.23);
					g.lineTo(-w, w * 0.26);
					g.lineTo(-w * 0.57, 0.32);
					g.quadraticCurveTo(0, w * 0.34, w, 0);
					g.fill();
					g.restore();
				});
			}
			if (ray.naturalWidth) {
				var u = ((t + 15) % 48) / 48,
					rx = -260 + 1510 * u,
					ry = 141 + 62 * Math.sin(u * 2.8),
					w = 251 + 39 * Math.sin(u * Math.PI),
					h = (w * ray.naturalHeight) / ray.naturalWidth;
				// Flex the pectoral fins about the body line. The tail and head keep the same course.
				g.save();
				g.globalAlpha = 0.86;
				var rows = 34,
					phase = t * 1.26;
				function edge(v) {
					var d = v - 0.48;
					return d * h * (1 + 0.27 * Math.sin(phase + Math.abs(d) * 2.2) * Math.abs(d) * 1.9);
				}
				for (var i = 0; i < rows; i++) {
					var v = i / rows,
						next = (i + 1) / rows;
					g.drawImage(
						ray,
						0,
						v * ray.naturalHeight,
						ray.naturalWidth,
						ray.naturalHeight / rows,
						rx - w * 0.5 + Math.pow(Math.abs(v - 0.48), 2) * 13 * Math.cos(phase),
						ry + edge(v),
						w,
						edge(next) - edge(v) + 0.3
					);
				}
				g.restore();
			}
			for (var i = 0; i < 25; i++) {
				var u = (t * (0.046 + (i % 3) * 0.009) + i * 0.618) % 1,
					bx = 840 + 24 * Math.sin(i * 3.7) + u * 12 * Math.sin(i + u * 4),
					by = 313 - u * 237;
				g.strokeStyle = "rgba(189,235,224," + Math.sin(Math.PI * u) * 0.37 + ")";
				g.lineWidth = 0.62;
				g.beginPath();
				g.arc(bx, by, 1 + u * 1.24, 0, TAU);
				g.stroke();
			}
			g.restore();
		};
	}

	function location(value, title, focus, paint, film, turnInPortrait) {
		return { value: value, title: title, art: value, focus: focus, paint: paint, film: film, turnInPortrait: turnInPortrait };
	}
	function phosphorLoom(host, c, still, playFilm) {
		playFilm();
		if (!c.transparent) return;
		host.style.background = "transparent";
		// Key the near-black film and poster to alpha while keeping the saturated ribbon colours.
		host.insertAdjacentHTML("beforeend", '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" style="position:absolute"><defs><filter id="phosphor-alpha" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  1.5 1.5 1.5 0 -0.20"/></filter></defs></svg>');
		host.querySelector("video").style.filter = "url(#phosphor-alpha)";
	}
	function tunnel(host, c, still, fallback) {
		var nacre = c.scene === "nacre";
		var living = c.scene === "moonbloom" || c.scene === "swell";
		var film = nacre ? "nacre-drift" : c.scene;
		var version = nacre ? "" : kineticMedia;
		if (living) version = c.scene === "moonbloom" ? moonbloomMedia : swellMedia;
		host.style.background = "#131423 url('scenery/" + film + ".webp" + version + "') center / cover no-repeat";
		if (c.motion === "off") return;
		var preference = window.matchMedia("(prefers-reduced-motion: reduce)"), closed = false, requested = false;
		function play() {
			if (closed) return;
			var renderer = nacre ? SSO.makeNacreTunnel : SSO.makeKineticTunnel;
			if (!renderer || !SSO.playTunnel || (living && !SSO.livingPassages)) { fallback(); return; }
			if (!living) { SSO.playTunnel(host, c, still, fallback, renderer); return; }
			var passage = SSO.livingPassages[c.scene];
			function loadMap(name) {
				return new Promise(function (resolve, reject) {
					var image = new Image();
					image.onload = function () { resolve(image); };
					image.onerror = reject;
					image.src = "scenery/" + name;
				});
			}
			var detail = passage.mothAtlas || passage.spray;
			Promise.all([loadMap(passage.material), detail ? loadMap(detail) : null]).then(function (maps) {
				if (!closed) SSO.playTunnel(host, c, still, fallback, function (canvas, scene) {
					return renderer(canvas, scene, maps[0], maps[1]);
				});
			}, function () { if (!closed) fallback(); });
		}
		function start() {
			if (requested || still(c.motion, preference) || document.hidden) return;
			requested = true;
			var scripts = [];
			if (!SSO.playTunnel) scripts.push("overlays/scenery/tunnel-player.js?v=047e2071f3");
			if (nacre && !SSO.makeNacreTunnel) scripts.push("overlays/scenery/nacre-drift.js?v=59f65e3573");
			if (living && !SSO.livingPassages) scripts.push("overlays/scenery/living-passages.js?v=ddc007c3f9");
			if (!nacre && !SSO.makeKineticTunnel) scripts.push("overlays/scenery/kinetic-tunnels.js?v=b498817074");
			SSO.loadScripts(scripts, play);
		}
		preference.addListener(start);
		document.addEventListener("visibilitychange", start);
		SSO.onCleanup(host, function () {
			closed = true;
			preference.removeListener(start);
			document.removeEventListener("visibilitychange", start);
		});
		start();
	}
	function eyeElectric(host, c, still, fallback) {
		if (c.reel === "original") { fallback(); return; }
		host.style.background = "#211932 url('scenery/eye-electric/opening.webp?v=engraving1') center / cover no-repeat";
		var paper = document.createElement("div");
		paper.setAttribute("aria-hidden", "true");
		paper.style.cssText = "position:absolute;inset:0;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:1;background:url('scenery/eye-electric/paper.png') repeat";
		host.appendChild(paper);
		if (c.motion === "off") return;
		var reduced = window.matchMedia("(prefers-reduced-motion: reduce)"), loading = false, closed = false;
		function start() {
			if (loading || closed || still(c.motion, reduced)) return;
			loading = true;
			function play() {
				if (closed) return;
				function film() {
					fallback();
					var video = host.querySelector("video");
					if (!video) return;
					video.style.opacity = "0";
					video.style.transition = "opacity .35s linear";
					video.addEventListener("loadeddata", function () { video.style.opacity = "1"; }, { once: true });
				}
				if (SSO.playEyeElectric) SSO.playEyeElectric(host, c, still, film);
				else film();
			}
			if (SSO.playEyeElectric) play();
			else SSO.loadScripts(["overlays/scenery/eye-electric/projector.js?v=engraving1"], play);
		}
		reduced.addListener(start);
		SSO.onCleanup(host, function () { closed = true; reduced.removeListener(start); });
		start();
	}
	function register(id, name, description, label, views, fields) {
		var options = [],
			locations = {},
			cards = [];
		views.forEach(function (v, i) {
			options.push([v.value, v.title]);
			locations[v.value] = v;
			cards.push([i, v.title, v.tags]);
		});
		SSO.registerFixedScene({
			id: id,
			name: name,
			description: description,
			key: "scene",
			label: label,
			options: options,
			locations: locations,
			cards: cards,
			fields: fields
		});
	}
	register(
		"deepspace",
		"Space field stations",
		"Follow a lander over the ice vents of Enceladus or watch an eclipse from a lunar relay.",
		"Station",
		[
			Object.assign(location("plumewatch", "Enceladus plume survey", 49, ice), { tags: ["space"] }),
			Object.assign(location("umbrastation", "Umbra lunar relay", 58, relay), { tags: ["space"] })
		]
	);
	register(
		"world2077",
		"City nights, 2077",
		"Ride out the rain beneath the Lantern Line or watch three machines turn at the neighbourhood laundromat.",
		"Location",
		[
			Object.assign(location("railmarket", "Lantern Line night market", 49, market), { tags: ["city", "night", "rain"] }),
			Object.assign(location("washhouse", "Last wash, 2077", 61, laundry), { tags: ["city", "night"] })
		]
	);
	register(
		"world2277",
		"Field ports, 2277",
		"Watch airships pass a Venus weather station or follow a school of fish through a Pacific observatory window.",
		"Location",
		[
			Object.assign(location("cloudport", "Venus weather port", 43, port), { tags: ["space"] }),
			Object.assign(location("deepreef", "Pacific listening room", 50, abyss), { tags: ["ocean"] })
		]
	);
	register(
		"liquidlight",
		"Liquid light projector",
		"Psychedelic projections from flowing ink and coloured glass to a blacklight forest and an endless illustrated zoom.",
		"Slide",
		[
			location("oil", "Oil and ink", 50, null, "oil-projector"),
			location("glass", "Prism rose", 50, null, "glass-projector"),
			location("subway", "Acid Subway", 51, null, "acid-subway", true),
			location("mercury", "Mercury Orchard", 50, null, "mercury-orchard"),
			location("grove", "Spore Choir", 44, null, "spore-choir"),
			Object.assign(location("loom", "Phosphor Loom", 50, null, "phosphor-loom", true), { project: phosphorLoom }),
			location("paper", "Paper Sun", 54, null, "paper-sun"),
			{
				value: "mesmer", title: "The Eye Electric", focus: 50, film: "the-eye-electric",
				project: eyeElectric, previewVersion: "?v=engraving1",
				tags: ["endless zoom", "woodcut", "surreal", "printmaking"]
			},
			{
				value: "disco", title: "Mirrorball Matinee", film: "mirrorball-matinee", focus: 52, filmBpm: 120,
				tags: ["music", "DJ", "BPM", "disco", "vinyl", "performance"]
			},
			{
				value: "velvet", title: "Velvet Moon Theatre", film: "velvet-moon-theatre", focus: 50,
				portraitFilm: "velvet-moon-theatre-portrait",
				tags: ["Just Chatting", "VTuber", "talk show", "podcast", "storytelling"]
			},
			{
				value: "pelagia", title: "Comb Jelly Afterglow", film: "comb-jelly-afterglow", focus: 64,
				tags: ["ASMR", "study", "co-working", "focus", "lo-fi", "ocean"]
			},
			{
				value: "marble", title: "Marbler's Rake", film: "marblers-rake", focus: 50,
				tags: ["art", "makers", "crafts", "printmaking", "BRB"]
			},
			{
				value: "nacre", title: "Nacre Drift", film: "nacre-drift", focus: 50, project: tunnel,
				tags: ["fractal", "psychedelic", "tunnel", "ambient", "3d", "DJ"]
			},
			{
				value: "escapement", title: "Escapement Hall", film: "escapement", focus: 50, project: tunnel, mediaVersion: kineticMedia,
				tags: ["tunnel", "kinetic", "clockwork", "pendulum", "3d"]
			},
			{
				value: "shoal", title: "Lantern Shoal", film: "shoal", focus: 50, project: tunnel, mediaVersion: kineticMedia,
				tags: ["tunnel", "ocean", "fish", "ambient", "3d"]
			},
			{
				value: "counterweave", title: "Counterweave", film: "counterweave", focus: 50, project: tunnel, mediaVersion: kineticMedia,
				tags: ["tunnel", "textile", "psychedelic", "weaving", "3d"]
			},
			{
				value: "moonbloom", title: "Moonflower Passage", film: "moonbloom", focus: 50, project: tunnel, mediaVersion: moonbloomMedia,
				tags: ["tunnel", "flowers", "moths", "garden", "ambient", "night", "3d"]
			},
			{
				value: "swell", title: "Inside the Break", film: "swell", focus: 50, project: tunnel, mediaVersion: swellMedia,
				tags: ["tunnel", "ocean", "surf", "wave", "water", "3d"]
			}
		],
		[
			{ key: "transparent", label: "Transparent background", type: "bool", group: "Scene", default: false, show: { scene: "loom" },
				help: "Works the computer harder when the streaming app runs without a graphics card." },
			{ key: "reel", label: "Reel", type: "select", group: "Scene", default: "collection",
				options: [["collection", "Full collection"], ["original", "Original eye, moth and eclipse"]], show: { scene: "mesmer" } },
			{ key: "bpm", label: "BPM", type: "range", group: "Scene", default: 120, min: 80, max: 160, step: 1, show: { scene: "disco" } }
		]
	);
})();
