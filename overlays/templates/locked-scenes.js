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
			count = snow ? 100 : 64;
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
	function street(c) {
		var particles = weatherDrops(c.weather),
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
					g.strokeStyle = "rgba(189,208,221," + (0.085 + 0.14 * p.s) + ")";
					g.lineWidth = 0.4 + p.s * 0.38;
					g.beginPath();
					g.moveTo(x, y);
					g.lineTo(x + 1, y + 4 + p.s * 6);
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
	function water(g, img, t) {
		// Displace shallow bands of the actual reflections. The stone quay stays fixed.
		var sx = img.naturalWidth / 1000,
			sy = img.naturalHeight / H;
		for (var y = 302; y < H; y += 3) {
			var depth = (y - 302) / (H - 302),
				a = depth * (1.45 * Math.sin(t * 1.14 + y * 0.29) + 0.76 * Math.sin(t * 0.81 + y * 0.13));
			var v = depth * 0.44 * Math.sin(t * 0.93 + y * 0.24),
				h = Math.min(3, H - y);
			g.drawImage(
				img,
				2 * sx,
				(y + v) * sy,
				996 * sx,
				Math.min(img.naturalHeight - (y + v) * sy, h * sy),
				2 + a,
				y,
				996,
				h + 0.21
			);
		}
	}
	function harbour(c, host) {
		var pilot = c.vessel === "pilot",
			renderHull = SSO.makeScenicCraft(pilot ? "pilot" : "ferry", host);
		function position(time, left, right) {
			// Speed falls to zero alongside the terminal, then builds through a broad turn.
			var cycle = pilot ? 61 : 78,
				phase = (((time / cycle + 0.63) % 1) + 1) % 1;
			var run =
				phase < 0.085
					? 0
					: phase < 0.24
						? 0.0775 * Math.pow((phase - 0.085) / 0.155, 2)
						: phase < 0.845
							? phase - 0.1625
							: 0.76 - 0.0775 * Math.pow((1 - phase) / 0.155, 2);
			var a = TAU * (run / 0.76),
				x = (left + right) / 2 + (right - left) * 0.5 * Math.sin(a),
				y = 359 - 51 * Math.cos(a);
			var dx = (right - left) * 0.5 * Math.cos(a),
				dz = (51 * Math.sin(a)) / 0.34;
			return {
				x: x,
				y: y,
				yaw: Math.atan2(dz, dx),
				speed:
					phase < 0.085 ? 0 : phase < 0.24 ? (phase - 0.085) / 0.155 : phase > 0.845 ? (1 - phase) / 0.155 : 1
			};
		}
		return function (g, t, img, frame) {
			water(g, img, t);
			var left = Math.max(97, frame.left + 22),
				right = Math.min(899, frame.right - 22);
			var p = position(t, left, right),
				scale = (0.97 + (p.y - 308) * 0.0052) * (pilot ? 0.65 : 1);
			var image = renderHull(p.yaw, 0.34, Math.sin(t * 2.1) * 0.017);
			var trails = [[], []];
			// Place each ripple where the stern passed, allowing the wake to follow the turn.
			for (var j = 12; j >= 1; j--) {
				var age = j * 0.26,
					h = position(t - age, left, right),
					sn = Math.sin(h.yaw),
					cs = Math.cos(h.yaw);
				var k = (0.97 + (h.y - 308) * 0.0052) * (pilot ? 0.65 : 1);
				var x = h.x - 35 * k * cs,
					y = h.y - 35 * k * sn * 0.34;
				g.strokeStyle = "rgba(204,218,212," + 0.2 * (1 - age / 3.45) * h.speed + ")";
				g.lineWidth = 0.55 + age * 0.25;
				g.beginPath();
				[-1, 1].forEach(function (s) {
					var span = (6 + age * 3.7) * s * k;
					var xx = x - sn * span,
						yy = y + cs * span * 0.34;
					trails[s < 0 ? 0 : 1].push([xx, yy]);
					g.moveTo(xx, yy);
					g.lineTo(xx - 3 * cs - sn * s * 2, yy - cs * 0.3 - sn * 0.9);
				});
				g.stroke();
			}
			g.save();
			g.lineJoin = "round";
			trails.forEach(function (track) {
				g.beginPath();
				track.forEach(function (point, i) {
					if (i) g.lineTo(point[0], point[1]);
					else g.moveTo(point[0], point[1]);
				});
				g.lineWidth = 1.7;
				g.strokeStyle = "rgba(178,197,196," + 0.24 * p.speed + ")";
				g.stroke();
			});
			g.translate(p.x, p.y + Math.sin(t * 2) * 0.45);
			g.scale(scale, scale);
			g.fillStyle = "rgba(21,30,40,.30)";
			g.beginPath();
			g.ellipse(0, 1, 8 + 29 * Math.abs(Math.cos(p.yaw)), 2.5 + 7 * Math.abs(Math.sin(p.yaw)), 0, 0, TAU);
			g.fill();
			g.save();
			g.scale(1, -0.44);
			g.globalAlpha = 0.21;
			g.drawImage(image, -140 / 3, -104 / 3, 280 / 3, 170 / 3);
			g.restore();
			g.drawImage(image, -140 / 3, -104 / 3, 280 / 3, 170 / 3);
			g.restore();
			light(g, green, 901, 166, 4.5, 5, 0.32 + 0.25 * Math.sin(t * 1.4));
			var flash = Math.pow(Math.max(0, Math.cos(t * 0.76)), 22);
			light(g, white, 701, 60, 8, 3, 0.82 * flash);
		};
	}
	function orbital(c, host) {
		var convoy = c.traffic === "convoy",
			cargo = c.traffic !== "survey",
			renderCraft = SSO.makeScenicCraft(cargo ? "cargo" : "survey", host);
		var escort = convoy ? SSO.makeScenicCraft("survey", host) : null;
		return function (g, t, img, frame) {
			// Approach the grapple, hold station, then back clear before turning away.
			var phase = ((t + (cargo ? 28 : 17)) % 64) / 64,
				x,
				y,
				yaw,
				scale,
				thrust;
			var dock = 402,
				start = Math.max(-80, frame.left - 65),
				exit = Math.min(1080, frame.right + 65);
			if (phase < 0.48) {
				var u = smooth(phase / 0.48);
				x = start + (dock - start) * u;
				y = 342 - 61 * u - 17 * Math.sin(Math.PI * u);
				yaw = -0.35 + u * 0.46;
				scale = 0.58 + 0.74 * u;
				thrust = Math.sin(Math.PI * u);
			} else if (phase < 0.6) {
				x = dock;
				y = 281;
				yaw = 0.11;
				scale = 1.32;
				thrust = 0;
			} else {
				var u = smooth((phase - 0.6) / 0.4);
				x = dock - 49 * Math.sin(Math.PI * Math.min(1, u / 0.52)) + (exit - dock) * smooth((u - 0.22) / 0.78);
				y = 281 + 72 * u + 13 * Math.sin(Math.PI * u);
				yaw = 0.11 + 0.83 * Math.sin(Math.PI * u);
				scale = 1.32 + 0.52 * u;
				thrust = Math.sin(u * Math.PI);
			}
			if (convoy) {
				var pass = ((t + 22) % 56) / 56,
					span = frame.right - frame.left + 184;
				x = frame.left - 92 + pass * span;
				y = 372 - 87 * pass + 9 * Math.sin(pass * Math.PI * 2);
				scale = 2.05 - 0.83 * pass;
				yaw = -0.38 + 0.29 * Math.sin(pass * Math.PI);
				thrust = 0.67;
				var e = escort(yaw - 0.15, 0.43, 0.13 * Math.sin(t * 0.45));
				g.drawImage(e, x - 54 * scale, y - 20 * scale, 42 * scale, 25.5 * scale);
				g.drawImage(e, x - 59 * scale, y + 7 * scale, 31 * scale, 18.8 * scale);
			}
			var craft = renderCraft(yaw, 0.34, 0.08 * Math.sin(t * 0.45)),
				cy = y + Math.sin(t * 0.77) * 0.42;
			g.save();
			g.translate(x, cy);
			g.scale(scale, scale);
			if (thrust > 0.02) light(g, white, -21 * Math.cos(yaw), -3, 5 + thrust * 3, 2, 0.54 * thrust);
			g.drawImage(craft, -140 / 3, -104 / 3, 280 / 3, 170 / 3);
			g.restore();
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
			light(g, red, 407, 248, 3, 2, 0.76 * Math.pow(Math.max(0, Math.cos(t * 2)), 7));
			if (!cargo) {
				var u = ((t + 3) % 14) / 14;
				var mx = x - 27 + 7 * Math.cos(u * TAU),
					my = cy - 17 + 5 * Math.sin(u * TAU);
				g.fillStyle = "#87949a";
				g.fillRect(mx - 1.6, my - 1.2, 3.4, 2.5);
				light(g, white, mx + 1, my, 2.6, 1.8, 0.65);
			}
		};
	}
	// OBS may inherit the operator's desktop motion preference. The source has its own motion setting.
	function wantsStill(mode, device) {
		return mode === "off" || (mode !== "on" && device.matches && !SSO.obs.available());
	}
	function fleetWatch(host, c) {
		var video = document.createElement("video"),
			reduced = window.matchMedia("(prefers-reduced-motion: reduce)"),
			visible = true;
		video.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;width:100%;height:100%;object-fit:cover";
		video.muted = true;
		video.loop = true;
		video.playsInline = true;
		video.preload = "metadata";
		video.poster = "scenery/fleet-watch.webp";
		host.appendChild(video);
		function sync() {
			if (!visible || document.hidden || wantsStill(c.motion, reduced)) {
				video.pause();
				return;
			}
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
		video.src = "scenery/fleet-watch.mp4";
		sync();
		SSO.onCleanup(host, function () {
			off();
			reduced.removeListener(sync);
			document.removeEventListener("visibilitychange", sync);
			video.pause();
			video.removeAttribute("src");
			video.load();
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
		if (c.traffic === "fleet") {
			fleetWatch(host, c);
			return;
		}
		host.appendChild(im);
		var draw = def.paint(c, host),
			sc = K.scene(host, { transparent: true, maxPixels: 610000, fps: 30, paced: true, maxDelta: 0.16 });
		im.src = "scenery/" + def.art + ".webp";
		var reduced = window.matchMedia("(prefers-reduced-motion: reduce)"),
			still = false;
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
			art: "toronto",
			focus: 49,
			paint: street,
			description:
				"A fixed view of the queue under a Toronto marquee. Bulbs flicker above the ticket window and reflect in the wet curb.",
			key: "weather",
			label: "Weather",
			options: [
				["rain", "Drizzle"],
				["snow", "Snow flurries"],
				["clear", "After the rain"]
			],
			names: ["Toronto marquee in the rain", "Snow at last call", "After the rain on Queen Street"]
		},
		{
			id: "ferrywatch",
			name: "Blue hour ferry",
			art: "harbour",
			focus: 54,
			paint: harbour,
			description:
				"Watch a ferry slow alongside the quay, swing its bow into the channel and leave a curved wake across the harbour lights.",
			key: "vessel",
			label: "Vessel",
			options: [
				["ferry", "Passenger ferry"],
				["pilot", "Harbour pilot"]
			],
			names: ["Evening ferry crossing", "Harbour pilot on patrol"]
		},
		{
			id: "orbitaldock",
			name: "High orbit service dock",
			art: "orbit",
			focus: 46,
			paint: orbital,
			description:
				"A fixed watch over Earth's night side. A transfer ship approaches the grapple, holds station and clears the service arm.",
			key: "traffic",
			label: "Traffic",
			options: [
				["cargo", "Cargo transfer"],
				["survey", "Inspection tender"],
				["convoy", "Freighter convoy"],
				["fleet", "Fleet engagement"]
			],
			names: [
				"High orbit cargo transfer",
				"Orbital inspection watch",
				"Convoy over the night side",
				"High orbit fleet engagement"
			]
		}
	];
	scenes.forEach(function (d) {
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
					default: "auto",
					options: [
						["auto", "Auto (animate in OBS)"],
						["on", "Always animate"],
						["off", "Still"]
					]
				},
				K.CANVAS_FIELD
			],
			presets: d.names.map(function (name, i) {
				var v = {};
				v[d.key] = d.options[i][0];
				return {
					name: name,
					values: v,
					tags: ["cinematic", "ambient"],
					thumbnail: "scenery/previews/" + d.id + "-" + (i + 1) + ".webp"
				};
			}),
			render: function (root, c) {
				mount(root, c, d);
			}
		});
	});
})();
