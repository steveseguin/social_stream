/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Intermissions and unhurried journeys for the arcade gallery. */
(function () {
	"use strict";
	var A = SSO.arcade,
		R = A.rect,
		L = A.line,
		P = A.poly,
		word = A.label,
		K = SSO.kit;
	function panel(g, x, y, w, h) {
		R(g, "#11192d", x, y, w, h);
		R(g, "#a98963", x + 2, y + 2, w - 4, 1);
		R(g, "#48506a", x + 2, y + h - 3, w - 4, 1);
		R(g, "#66657a", x + 2, y + 3, 1, h - 6);
		R(g, "#66657a", x + w - 3, y + 3, 1, h - 6);
	}
	A.register(
		{
			id: "arcadebreak",
			name: "Arcade intermission",
			category: "worlds",
			description:
				"An arcade title screen with your own marquee, a countdown and a high-score table. Connect chat to rank viewers by messages in the last 200 chat lines.",
			fields: [
				{
					key: "venue",
					label: "Backdrop",
					type: "select",
					group: "Look",
					default: "city",
					options: [
						["city", "Neon wharf"],
						["sky", "Sky temple"],
						["castle", "Iron chapel"]
					]
				},
				{ key: "title", label: "Title", type: "text", group: "Marquee", default: "STARTING SOON" },
				{ key: "subtitle", label: "Streamer text", type: "text", group: "Marquee", default: "" },
				{ key: "prompt", label: "Blinking prompt", type: "text", group: "Marquee", default: "PRESS START" },
				{
					key: "minutes",
					label: "Countdown (minutes)",
					type: "number",
					group: "Marquee",
					min: 0,
					max: 999,
					step: 1,
					default: 5
				},
				A.screen,
				K.CANVAS_FIELD
			].concat(A.roomFields),
			presets: [
				A.preset("Arcade title: starting soon"),
				A.preset("Arcade title: be right back", { venue: "sky", title: "BE RIGHT BACK", prompt: "CONTINUE?", minutes: 5 }),
				A.preset("Arcade title: ending", { venue: "castle", title: "GAME OVER", prompt: "THANKS FOR PLAYING", minutes: 0 })
			]
		},
		function (host, c) {
			var crowd = A.audience(host, c),
				end = Date.now() + c.minutes * 60000,
				bg = new Image();
			bg.src = "fighters/" + c.venue + ".png";
			var house = [
				["ACE", 30000],
				["JET", 24000],
				["RAY", 18000],
				["ION", 12000],
				["KID", 6000]
			];
			var lastSecond, lastBulb, lastPrompt, lastRanks, lastImage;
			A.scene(
				host,
				c,
				function (g, w, h, dt, t, resized) {
					var remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
					var bulb = Math.floor(t * 3) % 3,
						prompt = t % 1.6 < 1.06;
					var ranks = c.session ? crowd.top() : house,
						loaded = !!bg.naturalWidth;
					if (
						!resized &&
						remaining === lastSecond &&
						bulb === lastBulb &&
						prompt === lastPrompt &&
						ranks === lastRanks &&
						loaded === lastImage
					)
						return false;
					lastSecond = remaining;
					lastBulb = bulb;
					lastPrompt = prompt;
					lastRanks = ranks;
					lastImage = loaded;
					R(g, "#131a2d", 0, 0, w, h);
					if (bg.complete && bg.naturalWidth) {
						var z = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
						g.drawImage(bg, (w - bg.naturalWidth * z) / 2, 0, bg.naturalWidth * z, bg.naturalHeight * z);
					}
					R(g, "rgba(10,14,32,.55)", 0, 0, w, h);
					var board = Math.min(216, w - 18),
						x = (w - board) / 2,
						mid = Math.round(h * 0.5),
						top = mid - 80,
						by = mid - 12;
					R(g, "#d5a979", x, top + 2, board, 1);
					R(g, "#252437", x, top + 4, board, 32);
					R(g, "#d5a979", x, top + 37, board, 1);
					for (var i = 0; i < board - 2; i += 8) {
						R(g, (bulb + i / 8) % 3 === 0 ? "#ffe7a0" : "#957261", x + i + 2, top + 4, 2, 1);
					}
					word(g, c.title, w / 2 + 1, top + 13, "#8b493f", 2, "center", board - 10);
					word(g, c.title, w / 2, top + 11, "#ffe2a0", 2, "center", board - 10);
					if (c.subtitle) word(g, c.subtitle, w / 2, top + 27, "#b0deeb", 1, "center", board - 10);
					var clock = remaining ? Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0") : "READY";
					if (c.minutes > 0) word(g, clock, w / 2, by - 20, "#fff5cf", 2, "center");
					panel(g, x, by, board, 66);
					word(g, c.session ? "CHAT HIGH SCORES" : "HOUSE HIGH SCORES", w / 2, by + 7, "#8ad4de", 1, "center");
					if (!ranks.length) word(g, "WAITING FOR CHAT", w / 2, by + 33, "#a8b2c7", 1, "center");
					ranks.slice(0, 5).forEach(function (row, i) {
						var y = by + 19 + i * 8,
							col = i === 0 ? "#ffd582" : "#d7e0e0";
						if (i === 0) {
							R(g, "#303348", x + 7, y - 1, board - 14, 9);
							R(g, "#dcb46f", x + 7, y - 1, 2, 9);
						}
						word(g, String(i + 1), x + 14, y, col);
						word(g, row[0], x + 34, y, col, 1, "left", board - 107);
						word(g, String(row[1]), x + board - 15, y, col, 1, "right");
					});
					if (prompt) word(g, c.prompt, w / 2, by + 72, "#ffe2a0", 1, "center", w - 18);
				},
				12
			);
		}
	);
	function train(host, c) {
		var strip,
			far,
			seed = K.seeded("north line");
		function city(w, h, near) {
			var cv = document.createElement("canvas");
			cv.width = w;
			cv.height = h;
			var g = cv.getContext("2d"),
				x = 0;
			while (x < w) {
				var bw = Math.floor(near ? 8 + seed() * 21 : 5 + seed() * 12),
					bh = Math.round((0.16 + seed() * 0.72) * h),
					y = h - bh;
				R(g, near ? "#182a41" : "#33425b", x, y, bw, bh);
				R(g, near ? "#314357" : "#455469", x, y, bw, 1);
				if (seed() < 0.35) {
					R(g, "#304055", x + 2, y - 3, 5, 4);
					L(g, "#465467", x + 4, y - 3, x + 4, y - 8);
				}
				for (var yy = y + 3; yy < h; yy += 4)
					for (var xx = x + 2; xx < x + bw - 2; xx += 4) {
						if (seed() < 0.44) R(g, near ? (seed() < 0.4 ? "#c39169" : "#67798a") : "#677181", xx, yy, 2, 1);
					}
				x += bw + Math.floor(seed() * 3);
			}
			return cv;
		}
		var skyLayer,
			carriage,
			bridge = K.canvas(46, 22);
		var bg = bridge.getContext("2d");
		L(bg, "#9b8881", 0, 10, 43, 10);
		for (var pier = 10; pier <= 33; pier += 23) {
			L(bg, "#4c5160", pier, 2, pier, 20, 2);
			for (var cable = -10; cable <= 10; cable += 5) L(bg, "#68717b", pier, 2, pier + cable, 10);
			R(bg, "#e8b87f", pier, 1, 2, 1);
		}
		function paintSky(w, h, sill) {
			var cv = K.canvas(w, h),
				g = cv.getContext("2d"),
				sky = g.createLinearGradient(0, 0, 0, sill);
			sky.addColorStop(0, "#121b35");
			sky.addColorStop(0.65, "#52546b");
			sky.addColorStop(1, "#ab807f");
			g.fillStyle = sky;
			g.fillRect(0, 0, w, h);
			for (var i = 0; i < 43; i++) R(g, i % 6 ? "#6a7084" : "#b8adc1", (i * 137) % w, (i * 53) % (sill * 0.65), 1, 1);
			var moon = w * 0.71;
			for (var j = -8; j <= 8; j++) {
				var d = Math.sqrt(64 - j * j);
				R(g, "#dfc9ac", moon - d, sill * 0.27 + j, d * 2, 1);
			}
			return cv;
		}
		function paintCarriage(w, h, sill) {
			var cv = K.canvas(w, h),
				g = cv.getContext("2d");
			R(g, "#1a1d2a", 0, 0, w, 7);
			R(g, "#795c54", 0, 6, w, 2);
			R(g, "#372e37", 0, sill, w, h - sill);
			R(g, "#ba8e72", 0, sill, w, 2);
			R(g, "#59434a", 0, sill + 3, w, 4);
			for (var x = w * 0.15; x < w; x += w * 0.7) {
				R(g, "#222330", x - 2, 6, 5, sill - 6);
				R(g, "#8a685d", x + 1, 7, 1, sill - 7);
			}
			// A dim reflection of the carriage lights rides with the glass.
			for (var i = 0; i < 2; i++) {
				var x = w * (0.27 + i * 0.55);
				R(g, "rgba(199,161,119,.09)", x, 9, 22, 2);
				R(g, "rgba(233,192,145,.17)", x + 2, 9, 18, 1);
			}
			for (var i = 0; i < 3; i++) {
				var x = w * 0.24 + i * 11;
				L(g, "rgba(212,203,195,.14)", x + 12, 13, x, 30);
				L(g, "rgba(212,203,195,.10)", x + 11, 13, x - 1, 30);
			}
			for (var i = 0; i < 4; i++) R(g, "#45363c", 0, sill + 12 + i * 6, w, 1);
			var mug = w * 0.82,
				base = sill + 7;
			R(g, "#795b54", mug - 3, base, 12, 1);
			R(g, "#332f3d", mug, base - 8, 6, 8);
			R(g, "#966f60", mug, base - 8, 6, 1);
			R(g, "#625058", mug + 5, base - 6, 3, 1);
			R(g, "#625058", mug + 7, base - 5, 1, 3);
			R(g, "#625058", mug + 5, base - 2, 3, 1);
			return cv;
		}
		A.scene(host, c, function (g, w, h, dt, t) {
			var sill = Math.round(h * 0.82);
			if (!skyLayer || skyLayer.width !== w || skyLayer.height !== h) {
				skyLayer = paintSky(w, h, sill);
				carriage = paintCarriage(w, h, sill);
				far = city(512, Math.max(1, Math.round(h * 0.28)), false);
				strip = city(512, Math.max(1, Math.round(h * 0.22)), true);
			}
			g.drawImage(skyLayer, 0, 0);
			function scroll(cv, v, y) {
				var x = -Math.floor((t * v) % cv.width);
				for (; x < w; x += cv.width) g.drawImage(cv, x, y - cv.height);
			}
			scroll(far, 2, sill - 13);
			scroll(strip, 7, sill - 6);
			R(g, "#283748", 0, sill - 6, w, 9);
			for (var i = 0; i < 31; i++) {
				var xx = ((((i * 67 - t * 10) % (w + 20)) + w + 20) % (w + 20)) - 10;
				R(g, i % 3 ? "#48515b" : "#94756b", xx, sill - 5 + (i % 5), 2 + (i % 8), 1);
			}
			var bx = Math.floor(w * 0.43 - ((t * 2) % w));
			for (var span = bx - w; span < w; span += w) {
				if (span + bridge.width > 0) g.drawImage(bridge, span, sill - 28);
			}
			for (var x = (-Math.floor(t * 48) % 155) - 49; x < w; x += 155) {
				R(g, "#1b2435", x, sill - 37, 2, 37);
				L(g, "#253244", x, sill - 36, x + 6, sill - 41);
				R(g, "#dbac78", x + 5, sill - 41, 5, 2);
			}
			g.drawImage(carriage, 0, 0);
			var mug = w * 0.82,
				base = sill + 7;
			for (var i = 0; i < 3; i++) R(g, "rgba(198,177,160,.29)", mug + 2 + Math.sin(t * 1.3 - i) * 1.5, base - 10 - i * 2, 1, 1);
		});
	}
	var trail = [
		[22, 79],
		[29, 68],
		[49, 68],
		[64, 55],
		[88, 55],
		[105, 65],
		[132, 65],
		[145, 50],
		[166, 50],
		[183, 41],
		[204, 41],
		[216, 55],
		[237, 65],
		[226, 80],
		[209, 90],
		[186, 90],
		[166, 103],
		[143, 103],
		[125, 92],
		[106, 92],
		[86, 105],
		[58, 105],
		[37, 91],
		[22, 79]
	];
	function island() {
		var cv = document.createElement("canvas");
		cv.width = 260;
		cv.height = 140;
		var g = cv.getContext("2d"),
			rand = K.seeded("copper isles");
		R(g, "#387681", 0, 0, 260, 140);
		for (var i = 0; i < 760; i++) {
			var x = rand() * 260,
				y = rand() * 140;
			R(g, i % 3 ? "#44858b" : "#68a09b", x, y, 1 + rand() * 5, 1);
		}
		var coast = [
			6, 70, 16, 58, 23, 56, 20, 43, 39, 37, 40, 24, 62, 20, 82, 26, 102, 14, 126, 15, 136, 22, 160, 15, 184, 21, 199, 17, 221,
			25, 227, 39, 246, 45, 242, 59, 254, 71, 241, 78, 235, 93, 206, 100, 193, 115, 164, 118, 148, 127, 122, 119, 108, 123, 94,
			115, 74, 123, 54, 118, 40, 105, 27, 105, 18, 92, 5, 88
		];
		g.save();
		g.translate(0, 4);
		P(g, "#285463", coast);
		g.translate(0, -2);
		P(g, "#d5bd81", coast);
		g.restore();
		P(g, "#90a56c", coast);
		for (var i = 0; i < 900; i++) {
			var x = rand() * 260,
				y = rand() * 140;
			if (g.isPointInPath(x, y)) R(g, i % 3 ? "#879d67" : "#aabb79", x, y, 2, 1);
		}
		var river = [111, 18, 107, 32, 117, 44, 118, 57, 126, 73, 120, 82, 131, 94, 136, 109, 149, 123];
		for (var i = 2; i < river.length; i += 2) {
			L(g, "#d5c28b", river[i - 2] - 2, river[i - 1], river[i] - 2, river[i + 1], 8);
			L(g, "#548e97", river[i - 2], river[i - 1], river[i], river[i + 1], 5);
		}
		[
			[64, 39],
			[79, 86],
			[155, 33],
			[185, 76],
			[58, 92]
		].forEach(function (v) {
			for (var i = 0; i < 16; i++) {
				var x = v[0] + rand() * 19 - 8,
					y = v[1] + rand() * 9 - 5;
				P(g, "#456a54", [x, y - 5, x - 3, y + 2, x + 4, y + 2]);
				R(g, "#678a59", x - 1, y - 3, 2, 3);
			}
		});
		// Farms, groves, a watchtower and ruins mark different stops along the circuit.
		[
			[49, 73],
			[179, 52],
			[199, 80],
			[72, 107]
		].forEach(function (v) {
			for (var k = 0; k < 3; k++) {
				var x = v[0] + k * 4,
					y = v[1] + (k % 2);
				R(g, "#98865b", x, y, 3, 6);
				R(g, "#c5b46f", x, y, 1, 6);
				R(g, "#a9a660", x + 2, y + 1, 1, 4);
			}
		});
		for (var i = 0; i < 36; i++) {
			var x = 39 + rand() * 181,
				y = 30 + rand() * 70;
			if (Math.abs(x - 118) < 12 || rand() < 0.46) continue;
			R(g, "#697f59", x - 2, y + 1, 4, 1);
			P(g, "#607d57", [x - 3, y, x - 2, y - 3, x, y - 4, x + 2, y - 3, x + 3, y]);
			R(g, "#a4b576", x - 1, y - 3, 2, 1);
		}
		[
			[88, 40],
			[203, 70]
		].forEach(function (v) {
			var x = v[0],
				y = v[1];
			R(g, "#596e61", x - 5, y, 11, 2);
			R(g, "#827e69", x - 3, y - 8, 6, 9);
			R(g, "#d8c59f", x - 2, y - 7, 2, 7);
			P(g, "#8e604e", [x - 5, y - 8, x, y - 14, x + 5, y - 8]);
			R(g, "#4a5854", x, y - 4, 2, 3);
			R(g, "#caac81", x + 3, y - 13, 1, 3);
		});
		for (var i = 0; i < 13; i++) {
			var x = 48 + i * 5,
				y = 31 + Math.sin(i * 0.8) * 4;
			P(g, "#556967", [x - 7, y + 4, x, y - 8, x + 8, y + 4]);
			P(g, "#d2c798", [x - 3, y - 3, x, y - 8, x + 3, y - 3, x, y - 4]);
		}
		for (var i = 1; i < trail.length; i++) {
			var a = trail[i - 1],
				b = trail[i];
			L(g, "#a38b65", a[0] - 1, a[1] - 1, b[0] - 1, b[1] - 1, 4);
			L(g, "#ddc594", a[0], a[1], b[0], b[1], 2);
		}
		[
			[118, 65],
			[124, 92]
		].forEach(function (v) {
			for (var i = 0; i < 10; i++) {
				var xx = v[0] + i,
					yy = v[1];
				R(g, "#775e45", xx, yy - 2, 1, 6);
				R(g, i % 3 ? "#d4ab71" : "#b2865d", xx, yy - 1, 1, 3);
			}
		});
		[trail[1], trail[9], trail[15], trail[21]].forEach(function (v) {
			for (var i = 0; i < 3; i++) {
				var x = v[0] - 7 + i * 5,
					y = v[1] - 4 + (i % 2) * 2;
				R(g, "#e3c79c", x, y, 5, 4);
				P(g, "#986050", [x - 1, y, x + 2, y - 4, x + 6, y]);
				R(g, "#654f47", x + 2, y + 2, 1, 2);
			}
		});
		return cv;
	}
	function walker(host, c) {
		var map = island(),
			index = 0,
			dist = 0,
			rest = 0.75,
			steps = 0;
		A.scene(host, c, function (g, w, h, dt, time) {
			var a = trail[index],
				b = trail[index + 1],
				len = Math.hypot(b[0] - a[0], b[1] - a[1]);
			if (rest > 0) rest -= dt;
			else {
				var walk = Math.min(len - dist, dt * 6);
				dist += walk;
				steps += walk;
				if (dist >= len) {
					index = (index + 1) % (trail.length - 1);
					if ([1, 9, 15, 21].indexOf(index) >= 0) rest = 1.8;
					dist = 0;
					a = trail[index];
					b = trail[index + 1];
					len = Math.hypot(b[0] - a[0], b[1] - a[1]);
				}
			}
			var x = a[0] + ((b[0] - a[0]) * dist) / len,
				y = a[1] + ((b[1] - a[1]) * dist) / len;
			var zoom = Math.max(w / 260, h / 140),
				vw = w / zoom,
				vh = h / zoom,
				ox = Math.max(0, Math.min(260 - vw, x - vw / 2)),
				oy = Math.max(0, Math.min(140 - vh, y - vh / 2));
			g.save();
			g.scale(zoom, zoom);
			g.translate(-Math.round(ox), -Math.round(oy));
			g.drawImage(map, 0, 0);
			var boat = Math.round(12 + (Math.sin(time * 0.075) + 1) * 10);
			R(g, "#80aba2", boat - 4, 115, 3, 1);
			R(g, "#80aba2", boat - 2, 116, 2, 1);
			P(g, "#554d51", [boat, 113, boat + 10, 113, boat + 7, 116, boat + 3, 116]);
			P(g, "#edd4a9", [boat + 5, 112, boat + 5, 106, boat + 1, 112]);
			var stride = rest > 0 ? 0 : Math.floor(steps / 1.6) % 2;
			R(g, "#494c49", x - 3, y, 6, 2);
			R(g, "#35444b", x - 2, y - 2, 2, 3 - stride);
			R(g, "#35444b", x + 1, y - 2, 2, 2 + stride);
			var facing = b[0] < a[0] ? -1 : 1;
			R(g, "#ab5346", x - 2, y - 5, 5, 4);
			R(g, "#864437", x - 2 * facing, y - 4, 2, 3);
			R(g, "#f0cc94", x - 1, y - 7, 4, 2);
			R(g, "#51646d", x - 2, y - 9, 4, 3);
			R(g, "#eee1ac", x - 2 + facing, y - 7, 5, 1);
			g.restore();
		});
	}
	A.register(
		{
			id: "retrojourney",
			name: "Quiet retro journeys",
			category: "worlds",
			description:
				"Drive the coast at sunset, watch lamps slip past a night train window or follow a traveler between island towns.",
			fields: [
				{
					key: "journey",
					label: "Journey",
					type: "select",
					group: "Scene",
					default: "road",
					options: [
						["road", "Sunset coast road"],
						["train", "Night train window"],
						["map", "Island footpath"]
					]
				},
				A.pace,
				K.CANVAS_FIELD
			],
			presets: [
				A.preset("Sunset coast drive", { journey: "road" }, ["cozy", "ocean", "sunset"]),
				A.preset("Night train window", { journey: "train" }, ["cozy", "night"]),
				A.preset("Island footpath", { journey: "map" }, ["cozy"])
			]
		},
		function (host, c) {
			if (c.journey === "train") {
				train(host, c);
				return;
			}
			if (c.journey === "map") {
				walker(host, c);
				return;
			}
			SSO.startEngine("bit3d-road", host, {
				look: "coast",
				fps: 30,
				speed: 0.55 * c.speed,
				motion: "gentle",
				life: 1,
				pixels: "standard",
				c1: "2c1d62",
				c2: "ff8e52",
				c3: "e8384a"
			});
		}
	);
})();
