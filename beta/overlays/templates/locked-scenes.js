/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Fixed-camera locations. All coordinates refer to the uncropped 1000 by 562.5 composition. */
(function () {
	"use strict";
	var K = SSO.kit,
		TAU = 2 * Math.PI,
		H = 562.5;
	function clamp(x) {
		return Math.min(1, Math.max(0, x));
	}
	function smooth(x) {
		x = clamp(x);
		return x * x * (3 - 2 * x);
	}
	function spot(color) {
		var cv = K.canvas(64, 64),
			g = cv.getContext("2d"),
			gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
		gr.addColorStop(0, "rgba(" + color + ",1)");
		gr.addColorStop(0.16, "rgba(" + color + ",.58)");
		gr.addColorStop(0.46, "rgba(" + color + ",.18)");
		gr.addColorStop(1, "rgba(" + color + ",0)");
		g.fillStyle = gr;
		g.fillRect(0, 0, 64, 64);
		return cv;
	}
	var gold = spot("255,181,101"),
		white = spot("209,231,248"),
		red = spot("234,72,60"),
		green = spot("110,242,177");
	function light(g, texture, x, y, w, h, alpha) {
		if (alpha <= 0.001) return;
		g.globalAlpha = alpha;
		g.drawImage(texture, x - w, y - h, 2 * w, 2 * h);
		g.globalAlpha = 1;
	}
	function weatherDrops(mode) {
		var rnd = K.seeded("Spadina after midnight"),
			snow = mode === "snow",
			count = snow ? 115 : 92;
		return Array.from({ length: count }, function () {
			return { x: rnd() * 1030, y: rnd() * 600, s: 0.24 + rnd() * 0.76, p: rnd() * TAU };
		});
	}
	var marquee = [
		[375, 246],
		[401, 251],
		[419, 252],
		[435, 259],
		[451, 255],
		[465, 265],
		[478, 265],
		[491, 275],
		[516, 259],
		[538, 263],
		[563, 269],
		[585, 268],
		[599, 266]
	];
	var windows = [
		[705, 212],
		[719, 215],
		[734, 227],
		[731, 242],
		[809, 216],
		[821, 214],
		[829, 278],
		[792, 276],
		[759, 348],
		[854, 179]
	];
	function sceneImage(name, ready, version) {
		var image = new Image();
		image.onload = ready;
		image.src = "scenery/" + name + ".webp" + (version ? "?v=" + version : "");
		return image;
	}
	function streetTraffic(ready) {
		var queue = sceneImage("queen-queue", ready);
		var walkers = [
			[372, 482],
			[462, 476],
			[502, 471],
			[550, 468]
		];
		var cyclist = streetFigure(ready),
			pedestrian = streetFigure(ready);
		// The road and sidewalk converge beside the taxi; the patrons give the eye height
		// (about 1.30 m) from their feet and head positions in the uncut photograph.
		var focal = 790,
			eye = 1.3,
			horizon = 363,
			vanishingX = 935;
		function drawPass(g, figure, kind, z, offset, away, cycles, opacity) {
			var pixelsPerMetre = focal / z,
				x = vanishingX - offset * pixelsPerMetre;
			var y = horizon + eye * pixelsPerMetre;
			var angle = Math.atan((vanishingX - 500) / focal) - Math.atan((x - 500) / focal);
			if (kind === "bike") {
				var lampZ = z + (away ? 1.5 : -1.5);
				if (lampZ > 1) {
					var lampScale = focal / lampZ;
					light(
						g,
						away ? red : gold,
						vanishingX - offset * lampScale,
						horizon + eye * lampScale,
						lampScale * 0.28,
						lampScale * 0.045,
						opacity * (away ? 0.23 : 0.27)
					);
				}
			}
			figure(g, kind, away, angle, cycles, x, y, pixelsPerMetre, opacity);
		}
		function patronMotion(g, t) {
			if (!queue.naturalWidth) return;
			var w = queue.naturalWidth,
				h = queue.naturalHeight / 5;
			g.drawImage(queue, 0, 0, w, h, 370, 305, 190, 172);
			walkers.forEach(function (feet, i) {
				var talk = Math.pow(Math.max(0, Math.sin(t * 0.31 + i * 1.57)), 3);
				var lean = 0.009 * Math.sin(t * 0.72 + i * 2) + 0.028 * talk * Math.sin(t * 1.73 + i);
				g.save();
				g.translate(feet[0], feet[1]);
				g.transform(1, 0, lean, 1 + 0.005 * Math.sin(t * 1.62 + i), 0, 0);
				g.drawImage(queue, 0, (i + 1) * h, w, h, 370 - feet[0], 305 - feet[1], 190, 172);
				g.restore();
			});
		}
		return function (g, t, weather) {
			patronMotion(g, t);
			var interval = weather === "snow" ? 43 : 39,
				walkTime = t + 4.4;
			var trip = Math.floor(walkTime / interval),
				walk = walkTime % interval;
			var away = trip % 3 !== 1,
				walkLength = 33.5;
			if (walk < walkLength) {
				var z = 2.8 + (away ? walk : walkLength - walk) * 1.49;
				var kind = weather === "clear" || trip % 2 ? "shopper" : "walker";
				drawPass(g, pedestrian, kind, z, 5.35, away, walk * 0.99, smooth((52.7 - z) / 5));
			}
			var headway = weather === "snow" ? 29 : 23,
				tripTime = t + 8.25;
			var outbound = Math.floor(tripTime / headway) % 3 === 1,
				ride = tripTime % headway;
			if (ride < 13.8) {
				var depth = 1.45 + (outbound ? ride : 13.8 - ride) * 3.65;
				// At this gearing one full crank turn carries the bicycle about 4.1 metres.
				drawPass(
					g,
					cyclist,
					"bike",
					depth,
					outbound ? 2.47 : 2.91,
					outbound,
					(ride * 3.65) / 4.1,
					smooth((51.9 - depth) / 5)
				);
			}
		};
	}
	// Each atlas contains independent front- or rear-quarter views of the articulated figure.
	// Blend adjacent bearings so the wheels stay tangent to the lane throughout a pass.
	function streetFigure(ready) {
		var key,
			sheet,
			stamp = K.canvas(1, 1),
			paint = stamp.getContext("2d");
		var anchors = {
			bike: [
				[87, 157.4],
				[88, 157.4]
			],
			walker: [
				[73, 185.4],
				[33, 185.4]
			],
			shopper: [
				[46, 161.4],
				[33, 161.4]
			]
		};
		return function (g, kind, away, angle, cycles, x, y, pixelsPerMetre, opacity) {
			var next = "queen-" + kind + (away ? "-away" : "");
			if (key !== next) {
				key = next;
				sheet = sceneImage(key, ready, "quarter");
			}
			if (!sheet.naturalWidth || opacity <= 0) return;
			var sw = sheet.naturalWidth / 10,
				sh = sheet.naturalHeight / 16;
			var sector = Math.max(0, Math.min(7, (angle * 180) / Math.PI / 9)),
				column = Math.floor(sector);
			var frame = Math.floor(cycles * 20) % 20,
				f = sector - column;
			if (stamp.width !== sw || stamp.height !== sh) {
				stamp.width = sw;
				stamp.height = sh;
			}
			paint.clearRect(0, 0, sw, sh);
			function slice(a, alpha) {
				var index = a * 20 + frame;
				paint.globalAlpha = alpha;
				paint.drawImage(sheet, (index % 10) * sw, Math.floor(index / 10) * sh, sw, sh, 0, 0, sw, sh);
			}
			paint.globalCompositeOperation = "source-over";
			slice(column, 1 - f);
			if (f > 0.001) {
				paint.globalCompositeOperation = "lighter";
				slice(column + 1, f);
			}
			paint.globalAlpha = 1;
			var scale = (pixelsPerMetre * 2.2) / 208,
				anchor = anchors[kind][away ? 1 : 0];
			g.save();
			g.translate(x, y);
			g.scale(scale, scale);
			g.globalAlpha = opacity;
			g.fillStyle = "rgba(16,16,22,.33)";
			g.beginPath();
			g.ellipse(0, 0, sw * 0.38, sh * 0.026, 0, 0, TAU);
			g.fill();
			g.save();
			g.scale(1, -0.29);
			g.globalAlpha = opacity * 0.18;
			g.drawImage(stamp, -anchor[0], -anchor[1]);
			g.restore();
			g.drawImage(stamp, -anchor[0], -anchor[1]);
			g.restore();
		};
	}

	function street(c, host, ready) {
		var traffic = streetTraffic(ready),
			particles = weatherDrops(c.weather),
			rnd = K.seeded("Toronto curb");
		var vapour = K.canvas(100, 64),
			fog = vapour.getContext("2d");
		for (var puff = 0; puff < 20; puff++) {
			var r = 6 + rnd() * 16;
			light(fog, white, 20 + rnd() * 60, 17 + rnd() * 30, r, r * 0.8, 0.17);
		}
		var pools = Array.from({ length: 25 }, function () {
			return { x: 30 + rnd() * 845, y: 460 + rnd() * 98, p: rnd(), s: rnd() };
		});
		return function (g, t) {
			marquee.forEach(function (p, i) {
				var shimmer = 0.26 + 0.1 * Math.sin(t * 1.8 + i * 2);
				if (i === 5 || i === 10) {
					var phase = (t + i * 0.24) % 11.7;
					shimmer *= phase < 0.48 ? 0.15 + 0.85 * Math.pow(Math.cos(phase * 15), 2) : 1;
				}
				light(g, gold, p[0], p[1], 6, 5, shimmer);
			});
			// The failing neon tube and its wet pavement reflection pulse together.
			var dip = 1 - smooth(Math.abs(((t + 2) % 13.4) - 1.2) / 0.36);
			g.fillStyle = "rgba(67,15,17," + 0.55 * dip + ")";
			g.lineWidth = 2.1;
			g.strokeStyle = g.fillStyle;
			g.beginPath();
			g.moveTo(299, 278);
			g.lineTo(349, 286);
			g.stroke();
			light(g, red, 321, 283, 38, 12, 0.23 * (1 - dip));
			light(g, red, 315, 533, 44, 15, (0.17 + 0.07 * Math.sin(t * 1.5)) * (1 - dip));
			windows.forEach(function (p, i) {
				light(
					g,
					i % 3 ? gold : white,
					p[0],
					p[1],
					2.6,
					2,
					0.25 + 0.21 * Math.sin(i * 3 + t * (0.52 + i * 0.055))
				);
			});
			light(g, red, 852, 150, 2.1, 2.1, 0.72 * Math.pow(Math.max(0, Math.cos(t * 1.6)), 8));
			// Warm air emerges from a curb grate; a crosswind pulls it away from the queue.
			for (var plume = 0; plume < 5; plume++) {
				var age = (t * 0.18 + plume * 0.2) % 1,
					wind = Math.sin((t - age * 5.55) * 0.43);
				var px = 717 + age * (17 + wind * 14),
					py = 416 - age * 24,
					w = 7 + age * 36,
					h = 4 + age * 17;
				g.globalAlpha = Math.sin(age * Math.PI) * 0.18;
				g.drawImage(vapour, px - w, py - h, 2 * w, 2 * h);
			}
			g.globalAlpha = 1;
			traffic(g, t, c.weather);
			if (c.weather === "clear") return;
			var snow = c.weather === "snow";
			g.lineCap = "round";
			particles.forEach(function (p) {
				var y = ((p.y + t * (snow ? 13 + 30 * p.s : 155 + 165 * p.s)) % (H + 15)) - 8;
				var x =
					((p.x + 1030 + (snow ? Math.sin(t * 0.63 + p.p + y * 0.012) * (2 + 6 * p.s) + t * 4 : t * 17)) %
						1030) -
					15;
				if (snow) {
					g.fillStyle = "rgba(226,235,241," + (0.14 + 0.42 * p.s) + ")";
					g.beginPath();
					g.arc(x, y, 0.38 + p.s * 0.88, 0, TAU);
					g.fill();
				} else {
					g.strokeStyle = "rgba(189,208,221," + (0.17 + 0.27 * p.s) + ")";
					g.lineWidth = 0.4 + p.s * 0.38;
					g.beginPath();
					g.moveTo(x, y);
					g.lineTo(x + 1, y + 6 + p.s * 10);
					g.stroke();
				}
			});
			if (!snow)
				pools.forEach(function (p) {
					var u = (t * 0.53 + p.p) % 1;
					if (u > 0.53) return;
					g.strokeStyle = "rgba(248,205,152," + 0.22 * (1 - u / 0.53) + ")";
					g.lineWidth = 0.55;
					g.beginPath();
					g.ellipse(p.x, p.y, 1 + u * (8 + 9 * p.s), 0.4 + u * 2.8, 0, 0, TAU);
					g.stroke();
				});
		};
	}
	function dockArm(ready) {
		var sheet = sceneImage("dock-jib", ready);
		return function (g, angle) {
			var tipX = -187,
				tipY = 93,
				hingeX = 595,
				hingeY = 171;
			if (sheet.naturalWidth) {
				var sw = sheet.naturalWidth,
					sh = sheet.naturalHeight / 2;
				g.drawImage(sheet, 0, 0, sw, sh, 381, 159, 221, 141);
				g.save();
				g.translate(hingeX, hingeY);
				g.rotate(angle);
				g.drawImage(sheet, 0, sh, sw, sh, 381 - hingeX, 159 - hingeY, 221, 141);
				g.restore();
			}
			return {
				x: hingeX + tipX * Math.cos(angle) - tipY * Math.sin(angle),
				y: hingeY + tipX * Math.sin(angle) + tipY * Math.cos(angle)
			};
		};
	}
	function freightPod(g, x, y, yaw) {
		g.save();
		g.translate(x, y);
		g.rotate(yaw);
		g.lineWidth = 1;
		var panel = g.createLinearGradient(0, -4, 0, 6);
		panel.addColorStop(0, "#998e76");
		panel.addColorStop(0.22, "#686758");
		panel.addColorStop(1, "#30373c");
		g.fillStyle = panel;
		g.fillRect(-13, -4, 27, 10);
		g.fillStyle = "#c7bd9f";
		g.beginPath();
		g.moveTo(-13, -4);
		g.lineTo(-8, -9);
		g.lineTo(19, -9);
		g.lineTo(14, -4);
		g.fill();
		g.fillStyle = "#353a3d";
		g.beginPath();
		g.moveTo(14, -4);
		g.lineTo(19, -9);
		g.lineTo(19, 1);
		g.lineTo(14, 6);
		g.fill();
		for (var i = -11; i < 13; i += 6) {
			g.fillStyle = "#292c30";
			g.fillRect(i, -4, 2.2, 9);
			g.fillStyle = "#c2bba7";
			g.fillRect(i, -4, 0.7, 8);
			g.fillStyle = "#877d69";
			g.beginPath();
			g.moveTo(i, -4);
			g.lineTo(i + 5, -9);
			g.lineTo(i + 7, -9);
			g.lineTo(i + 2, -4);
			g.fill();
		}
		g.fillStyle = "#d1cbbc";
		g.fillRect(-7, -2.5, 3, 1.6);
		g.restore();
	}

	function orbitalSky(ready) {
		var earth = sceneImage("dock-earth", ready);
		// These stars are registration points in the station photograph.
		var stars = [
			[24.2, 52.9], [88.2, 30.8], [146.2, 20.6], [342.4, 28.4], [483, 69.1], [396.8, 112.1],
			[465, 140.3], [157, 174.9], [458.4, 170.2], [43.4, 299.9], [124.1, 268.2], [236.5, 286.8],
			[356.2, 301.7], [451.3, 342.4], [526.6, 310.7], [681.5, 296.9], [839.4, 369.9], [965.6, 417.8]
		];
		return function (g, t) {
			if (earth.naturalWidth) {
				// Overlapping longitude sectors turn around the centre of the photographed limb.
				var pitch = 0.211, rotation = (t * 0.00036) % pitch;
				for (var i = -2; i <= 1; i++) {
					var angle = rotation + i * pitch;
					if (angle + 0.262 < 0.025 || angle + 0.03 > 0.3) continue;
					g.save();
					g.translate(-116.329, 4432.652);
					g.rotate(angle);
					g.translate(116.329, -4432.652);
					g.drawImage(earth, -20, 352, 1000, 365);
					g.restore();
				}
			}
			stars.forEach(function (p, i) {
				var pulse = 0.5 + 0.5 * Math.sin(t * (0.57 + (i % 5) * 0.17) + i * 2.4);
				var radius = 1.15 + (i % 4) * 0.24;
				light(g, white, p[0], p[1], radius, radius, 0.12 + 0.67 * pulse * pulse);
			});
		};
	}

	// Baked views of the hulls from the fleet scene keep panel detail at gallery size.
	function orbitalHull(kind, host, ready) {
		var sheet = sceneImage(kind === "cargo" ? "dock-freight" : "dock-tender", ready);
		var canvas = K.canvas(280, 170),
			g = canvas.getContext("2d"),
			last = -1,
			lastRoll = 0,
			fallback;
		sheet.onerror = function () {
			fallback = SSO.makeScenicCraft(kind, host);
			ready();
		};
		return function (yaw, elevation, roll) {
			if (fallback) return fallback(yaw, elevation, roll);
			if (!sheet.naturalWidth) return canvas;
			var index = Math.round(clamp((yaw + 0.9) / 2) * 47);
			if (index === last && Math.abs(roll - lastRoll) < 0.016) return canvas;
			last = index;
			lastRoll = roll;
			g.clearRect(0, 0, 280, 170);
			g.save();
			g.translate(140, 85);
			g.rotate(roll * 0.27);
			g.drawImage(sheet, (index % 8) * 280, Math.floor(index / 8) * 96, 280, 96, -140, -48, 280, 96);
			g.restore();
			return canvas;
		};
	}
	function orbital(c, host, ready) {
		var arm = dockArm(ready),
			sky = orbitalSky(ready),
			convoy = c.traffic === "convoy",
			cargo = c.traffic !== "survey";
		// Each berth height puts the pallet just above that hull's deck at docking scale.
		var hulls = [{ name: "tug", width: 70, berthHeight: 9 }, { name: "tanker", width: 88, berthHeight: 21 }, { name: "shuttle", width: 76, berthHeight: 22 }];
		if (!cargo) hulls = [hulls[2]];
		var visitors = hulls.map(function (hull) {
			var name = hull.name;
			var ship = sceneImage("dock-" + name, ready), backup;
			ship.onerror = function () {
				backup = orbitalHull(name === "shuttle" ? "survey" : "cargo", host, ready);
				ready();
			};
			return function (g, x, y, scale, yaw, roll, thrust) {
				g.save();
				g.translate(x, y);
				g.scale(scale, scale);
				g.rotate(roll);
				if (ship.naturalWidth) {
					var width = hull.width;
					var height = width * ship.naturalHeight / ship.naturalWidth;
					width *= 0.8 + 0.2 * Math.cos(yaw);
					if (thrust > 0.02) light(g, white, -width / 2, height * 0.09, 3 + thrust * 3, 1.5, 0.64 * thrust);
					g.drawImage(ship, -width / 2, -height / 2, width, height);
				} else if (backup) {
					g.drawImage(backup(yaw, 0.34, roll), -140 / 3, -104 / 3, 280 / 3, 170 / 3);
				}
				g.restore();
			};
		});
		return function (g, t, img, frame) {
			sky(g, t);
			// Approach the grapple, hold station, then back clear before turning away.
			var trip = convoy ? (t + 11) / 32 : (t + 9) / 36,
				visitor = Math.floor(trip) % visitors.length,
				berthHeight = hulls[visitor].berthHeight,
				phase = trip % 1,
				x,
				y,
				yaw,
				scale,
				thrust;
			// Rotate the exposed forearm around the hinge in the station photograph.
			var sweep = 0.17 * Math.sin(t * 0.23);
			if (cargo && !convoy)
				sweep = -0.2 + 0.48 * smooth((phase - 0.4) / 0.18) - 0.48 * smooth((phase - 0.71) / 0.17);
			var clampPoint = arm(g, sweep),
				start = Math.max(-140, frame.left - 120),
				exit = frame.right + 140;
			var dock = clampPoint.x + 17;
			if (convoy) {
				var pass = phase,
					span = frame.right - frame.left + 300;
				x = frame.left - 150 + pass * span;
				y = 372 - 87 * pass + 9 * Math.sin(pass * Math.PI * 2);
				scale = 3.0 - 0.97 * pass;
				yaw = -0.38 + 0.29 * Math.sin(pass * Math.PI);
				thrust = 0.67;
				visitors[(visitor + 1) % 3](g, x - 35 * scale, y - 16 * scale, 0.47 * scale, yaw - 0.15, -0.03, 0.4);
				visitors[(visitor + 2) % 3](g, x - 46 * scale, y + 13 * scale, 0.39 * scale, yaw, 0.02, 0.3);
			} else if (!cargo) {
				// Inspection craft follows the truss from the elbow to the end effector and back.
				var inspect = (1 - Math.cos(t * 0.2 + 1.2)) * 0.5;
				x = 710 - 337 * inspect;
				y = 216 + 94 * inspect + 14 * Math.sin(0.52 * t);
				yaw = -0.55 + 0.86 * Math.cos(t * 0.2);
				scale = 1.68 + 0.49 * inspect;
				thrust = 0.34;
			} else if (phase < 0.4) {
				var approach = smooth(phase / 0.4);
				x = start + (dock - start) * approach;
				y = 367 + (clampPoint.y + berthHeight - 367) * approach;
				yaw = -0.53 + approach * 0.65;
				scale = 1.3 + 0.69 * approach;
				thrust = 0.35 + 0.55 * Math.sin(Math.PI * approach);
			} else if (phase < 0.62) {
				x = dock;
				y = clampPoint.y + berthHeight;
				yaw = 0.12;
				scale = 1.99;
				thrust = 0.05;
			} else {
				var depart = smooth((phase - 0.62) / 0.38);
				// The ship backs away from the load before crossing the camera.
				var releaseX = 595 - 187 * Math.cos(0.28) - 93 * Math.sin(0.28) + 17;
				var releaseY = 171 - 187 * Math.sin(0.28) + 93 * Math.cos(0.28) + berthHeight;
				x = releaseX + (exit - releaseX) * depart;
				y = releaseY + 18 * smooth((phase - 0.62) / 0.09) + 89 * depart;
				yaw = 0.12 + 0.64 * Math.sin(depart * Math.PI);
				scale = 1.99 + 0.68 * depart;
				thrust = 0.9 * Math.sin(Math.PI * depart);
			}
			var cy = y + thrust * Math.sin(t * 0.77) * 0.42;
			visitors[visitor](g, x, cy, scale, yaw, -0.045 * yaw + thrust * 0.025 * Math.sin(t * 0.45), thrust);
			if (cargo && !convoy) {
				// A pallet rides in on the tug, stays on the grapple through its lift, then retracts into the receiver.
				if (phase < 0.62) {
					g.save();
					g.translate(x, cy);
					g.scale(scale / 1.99, scale / 1.99);
					freightPod(g, -17, -berthHeight, -0.08);
					g.restore();
				} else if (phase < 0.8) {
					var stow = smooth((phase - 0.65) / 0.15);
					freightPod(
						g,
						clampPoint.x + (583 - clampPoint.x) * stow,
						clampPoint.y + (172 - clampPoint.y) * stow,
						-0.08 - stow * 0.37
					);
				}
			}
			[
				[527, 231],
				[620, 196],
				[673, 174],
				[829, 159],
				[859, 64],
				[687, 35]
			].forEach(function (p, i) {
				light(g, gold, p[0], p[1], 5, 3, 0.23 + 0.1 * Math.sin(t * 0.91 + i));
			});
			light(g, red, clampPoint.x, clampPoint.y - 10, 3, 2, 0.76 * Math.pow(Math.max(0, Math.cos(t * 2)), 7));
			if (!cargo) {
				var u = ((t + 3) % 14) / 14;
				var mx = x - 40 + 18 * Math.cos(u * TAU),
					my = cy - 25 + 12 * Math.sin(u * TAU);
				g.fillStyle = "#87949a";
				g.fillRect(mx - 3.2, my - 2, 6.4, 4);
				var targetX = 694 - 250 * inspect,
					targetY = 138 + 100 * inspect;
				light(g, white, targetX, targetY, 20, 11, 0.77);
				g.beginPath();
				g.moveTo(mx, my);
				g.lineTo(targetX - 10, targetY);
				g.lineTo(targetX + 11, targetY - 6);
				g.closePath();
				g.fillStyle = "rgba(172,211,238,.085)";
				g.fill();
				light(g, white, mx + 1, my, 2.6, 1.8, 0.65);
			}
		};
	}
	// OBS may inherit the operator's desktop motion preference. The source has its own motion setting.
	function wantsStill(mode, device) {
		return mode === "off" || (mode !== "on" && device.matches && !SSO.obs.available());
	}
	function playFilm(host, c, name, def) {
		var video = document.createElement("video"),
			reduced = window.matchMedia("(prefers-reduced-motion: reduce)"),
			visible = true,
			started = false,
			release;
		video.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;width:100%;height:100%;object-fit:cover";
		video.muted = true;
		video.loop = true;
		video.playsInline = true;
		video.preload = "metadata";
		if (def.filmBpm) {
			video.defaultPlaybackRate = (c.bpm || def.filmBpm) / def.filmBpm;
			video.playbackRate = video.defaultPlaybackRate;
		}
		var suffix = def.mediaVersion || (name === "fleet-watch" ? "?v=broadside" : "");
		var portrait = def.portraitFilm && window.matchMedia("(orientation: portrait)");
		var path = "scenery/" + (portrait && portrait.matches ? def.portraitFilm : name);
		video.poster = path + ".webp" + suffix;
		video.style.objectPosition = (def.filmFocus || def.focus) + "% 50%";
		host.appendChild(video);
		if (portrait) {
			function changeEdition() {
				if (release) release();
				release = null;
				started = false;
				path = "scenery/" + (portrait.matches ? def.portraitFilm : name);
				video.poster = path + ".webp" + suffix;
				video.removeAttribute("src");
				video.load();
				sync();
			}
			portrait.addListener(changeEdition);
			SSO.onCleanup(host, function () { portrait.removeListener(changeEdition); });
		}
		if (def.turnInPortrait) {
			// These abstract compositions can turn with the canvas to keep the entire subject in view.
			video.style.transformOrigin = "top left";
			function fitFilm() {
				var w = host.clientWidth, h = host.clientHeight;
				var turn = w < h;
				video.style.width = turn ? h + "px" : "100%";
				video.style.height = turn ? w + "px" : "100%";
				video.style.transform = turn ? "translateX(" + w + "px) rotate(90deg)" : "";
			}
			fitFilm();
			window.addEventListener("resize", fitFilm);
			SSO.onCleanup(host, function () { window.removeEventListener("resize", fitFilm); });
		}
		function sync() {
			if (!visible || document.hidden || wantsStill(c.motion, reduced)) {
				video.pause();
				return;
			}
			if (!started) {
				started = true;
				release = window.loadSceneClip(video, path + ".mp4" + suffix, sync);
				return;
			}
			if (!video.hasAttribute("src")) return;
			var play = video.play();
			if (play && play.catch) play.catch(function () {});
		}
		var off = SSO.obs.on("obsSourceVisibleChanged", function (e) {
			if (e && typeof e.visible === "boolean") {
				visible = e.visible;
				sync();
			}
		});
		reduced.addListener(sync);
		document.addEventListener("visibilitychange", sync);
		sync();
		SSO.onCleanup(host, function () {
			off();
			reduced.removeListener(sync);
			document.removeEventListener("visibilitychange", sync);
			video.pause();
			video.removeAttribute("src");
			video.load();
			if (release) release();
		});
	}
	function mount(root, c, def) {
		var host = document.createElement("div"),
			im = new Image();
		host.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;background:#111923";
		im.alt = "";
		im.style.cssText =
			"position:absolute;left:0;top:0;right:0;bottom:0;width:100%;height:100%;object-fit:cover;object-position:" +
			def.focus +
			"% 50%;";
		root.appendChild(host);
		var film = typeof def.film === "function" ? def.film(c) : def.film;
		if (film) {
			if (def.project) def.project(host, c, wantsStill, function () { playFilm(host, c, film, def); });
			else playFilm(host, c, film, def);
			return;
		}
		host.appendChild(im);
		var still = false;
		var draw = def.paint(c, host, function () {
				still = false;
			}),
			sc = K.scene(host, {
				transparent: true,
				// Reduce the already capped animation layer under load. The photograph stays sharp.
				get maxPixels() {
					var scale = def.paint !== orbital && window.SSO_FRAMES ? window.SSO_FRAMES.scale() : 1;
					return 610000 * scale * scale;
				},
				fps: 30,
				paced: true,
				maxDelta: 0.16
			});
		im.src = "scenery/" + def.art + ".webp";
		var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		sc.onresize = function () {
			still = false;
		};
		sc.frame = function (g, dt, t) {
			var paused = wantsStill(c.motion, reduced);
			if (!im.naturalWidth || (still && paused)) return;
			var sw = sc.cv.width,
				sh = sc.cv.height,
				s = Math.max(sw / 1000, sh / H);
			var ox = ((sw - 1000 * s) * def.focus) / 100,
				oy = (sh - H * s) / 2;
			g.setTransform(1, 0, 0, 1, 0, 0);
			g.clearRect(0, 0, sw, sh);
			g.setTransform(s, 0, 0, s, ox, oy);
			draw(g, paused ? 0 : t, im, { left: -ox / s, right: (sw - ox) / s });
			still = paused;
		};
	}
	var scenes = [
		{
			id: "nightqueue",
			name: "Toronto after midnight",
			cards: [[0, "Toronto after midnight", ["rain", "city", "night"]]],
			art: "toronto",
			focus: 49,
			paint: street,
			description:
				"Cyclists ride past the Rivoli as people wait under its marquee. Choose rain, snow, or wet pavement.",
			key: "weather",
			label: "Weather",
			options: [
				["rain", "Drizzle"],
				["snow", "Snow flurries"],
				["clear", "After the rain"]
			]
		},
		{
			id: "ferrywatch",
			name: "Blue hour ferry",
			locations: {
				ferry: { film: "harbour-crossing", focus: 82, mediaVersion: "?v=moored" },
				pilot: { film: "pilot-patrol", focus: 54 }
			},
			description:
				"A passenger ferry rocks at its moorings as small waves break up the cabin lights reflected in the harbour.",
			key: "vessel",
			label: "Vessel",
			options: [
				["ferry", "Passenger ferry"],
				["pilot", "Harbour pilot"]
			]
		},
		{
			id: "orbitaldock",
			name: "High orbit service dock",
			art: "orbit",
			filmFocus: 50,
			focus: 46,
			paint: orbital,
			film: function (c) {
				return c.traffic === "fleet" ? "fleet-watch" : "";
			},
			cards: [
				[0, "High orbit service dock", ["space"]],
				[3, "High orbit fleet engagement", ["space"]]
			],
			description:
				"A yard tug, tanker and shuttle take turns at the grapple as Earth rotates below. Choose cargo, inspection, convoy or fleet traffic.",
			key: "traffic",
			label: "Traffic",
			options: [
				["cargo", "Cargo transfer"],
				["survey", "Inspection tender"],
				["convoy", "Freighter convoy"],
				["fleet", "Fleet engagement"]
			]
		}
	];
	function registerFixedScene(d) {
		SSO.register({
			id: d.id,
			name: d.name,
			category: "worlds",
			description: d.description,
			size: [1920, 1080],
			sizeFor: K.stageSize,
			fields: [
				{
					key: d.key,
					label: d.label,
					type: "select",
					group: "Scene",
					default: d.options[0][0],
					options: d.options
				},
				{
					key: "motion",
					label: "Motion",
					type: "select",
					group: "Scene",
					default: "on",
					options: [
						["auto", "Auto (animate in OBS)"],
						["on", "Always animate"],
						["off", "Still"]
					]
				},
				K.CANVAS_FIELD
			].concat(d.fields || []),
			presets: (d.cards || [[0, d.name]]).map(function (card) {
				var i = card[0];
				var v = {};
				v[d.key] = d.options[i][0];
				var stem = "scenery/previews/" + d.id + "-" + (i + 1);
				var location = d.locations && d.locations[d.options[i][0]];
				var version = (d.id === "orbitaldock" && i === 0 && "?v=service-ships") ||
					(location && (location.previewVersion || location.mediaVersion)) ||
					d.previewVersion ||
					(d.id === "nightqueue" || (d.id === "orbitaldock" && i === 3) ? "?v=perspective" : "");
				return {
					name: card[1],
					values: v,
					tags: ["cinematic", "ambient"].concat(card[2] || []),
					thumbnail: stem + ".webp" + version,
					previewClip: stem + ".mp4" + version
				};
			}),
			render: function (root, c) {
				var location = d.locations ? d.locations[c[d.key]] || d.locations[d.options[0][0]] : d;
				mount(root, c, location);
			}
		});
	}
	SSO.registerFixedScene = registerFixedScene;
	scenes.forEach(registerFixedScene);
})();
