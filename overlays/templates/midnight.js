/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit, pad = SSO.pad;
	var looks = [
		["crystal", "Crystal ball drop", "elegant", "New York", "#ffcf71 #88cfff #fff4db", "willow"],
		["disco", "Mirrorball disco", "3d", "London", "#ff58b8 #87ffff #bd89ff", "ring"],
		["arcade", "Arcade coin drop", "gaming", "Tokyo", "#ffce32 #35ffd6 #ff5285", "star"],
		["harbour", "Vancouver harbour", "country", "Vancouver", "#74f3ff #ff9980 #ffd678", "palm"],
		["lantern", "Lantern festival", "cozy", "Tokyo", "#ff9870 #ffcf6e #ff5d7c", "chrys"],
		["aurora", "Northern lights", "winter", "Vancouver", "#63ffd4 #86cbff #be8dff", "crossette"],
		["deco", "Grand station clock", "elegant", "Paris", "#ffe398 #fff7df #df985d", "kamuro"],
		["flap", "Midnight departures", "retro", "Auckland", "#ffb545 #fff4d3 #8fcdff", "double"],
		["neon", "Neon coast", "cyber", "Los Angeles", "#ff60d6 #5df8ff #ff9254", "ring"],
		["stadium", "Championship clock", "pro", "Toronto", "#baff36 #68dcff #ffffff", "crackle"],
		["orbit", "Orbital sunrise", "3d", "Sydney", "#9cccff #ff9955 #a195ff", "double"],
		["toast", "Champagne toast", "elegant", "Paris", "#ffd789 #ff929e #fff6d5", "willow"]
	];
	var canada = "St. John's,Halifax,Toronto,Montreal,Winnipeg,Regina,Edmonton,Yellowknife,Vancouver,Whitehorse";
	var americas = "Rio de Janeiro,St. John's,Halifax,New York,Toronto,Winnipeg,Chicago,Edmonton,Denver,Vancouver,Los Angeles,Anchorage,Honolulu";
	var world = "Kiritimati,Chatham,Auckland,Fiji,Sydney,Adelaide,Brisbane,Tokyo,Singapore,Bangkok,Dhaka,Kathmandu,Mumbai,Dubai,Istanbul,Cairo,Paris,London,Azores,Fernando de Noronha," + americas + ",Pago Pago";
	var cities = {
		"st. john's": "America/St_Johns", "st johns": "America/St_Johns", halifax: "America/Halifax", winnipeg: "America/Winnipeg",
		regina: "America/Regina", edmonton: "America/Edmonton", calgary: "America/Edmonton", whitehorse: "America/Whitehorse",
		yellowknife: "America/Yellowknife", inuvik: "America/Inuvik", ottawa: "America/Toronto", victoria: "America/Vancouver",
		kiritimati: "Pacific/Kiritimati", chatham: "Pacific/Chatham", fiji: "Pacific/Fiji", adelaide: "Australia/Adelaide",
		dhaka: "Asia/Dhaka", kathmandu: "Asia/Kathmandu", mumbai: "Asia/Kolkata", azores: "Atlantic/Azores",
		"fernando de noronha": "America/Noronha", "rio de janeiro": "America/Sao_Paulo", "pago pago": "Pacific/Pago_Pago"
	};
	// New Year's midnights only. Older OBS builds ship ICU data predating tzdb 2026b-f.
	var january = {
		"america/vancouver": -7, "canada/pacific": -7, "america/whitehorse": -7, "america/dawson": -7, "canada/yukon": -7,
		"america/edmonton": -6, "canada/mountain": -6, "america/yellowknife": -6, "america/inuvik": -6,
		"america/winnipeg": -5, "canada/central": -5, "africa/casablanca": 0, "africa/el_aaiun": 0
	};
	function parseZone(line) {
		var bits = line.split("|"), key = bits[bits.length - 1].trim(), lower = key.toLowerCase();
		var city = SSO.CITIES[lower], tz = typeof cities[lower] === "string" ? cities[lower] : Array.isArray(city) ? city[2] : key;
		var name = bits.length > 1 && bits[0].trim() || key.split("/").pop().replace(/_/g, " ");
		var offset = /^(?:UTC|GMT)?([+-])(\d{1,2})(?::?(\d{2}))?$/i.exec(key);
		if (bits.length > 2) { return null; }
		if (offset && +offset[2] <= 14 && +(offset[3] || 0) < 60 && (+offset[2] !== 14 || !+(offset[3] || 0))) {
			return { name: name, minutes: (offset[1] === "-" ? -1 : 1) * (60 * +offset[2] + +(offset[3] || 0)) };
		}
		if (!tz || offset) { return null; }
		try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch (e) { return null; }
		return { name: name, tz: tz };
	}
	function midnight(z, year) {
		var target = Date.UTC(year, 0, 1), guess = target, key = (z.tz || "").toLowerCase();
		if (z.minutes != null) { return target - z.minutes * 60000; }
		if (year >= 2027 && typeof january[key] === "number") { return target - january[key] * 3600000; }
		if (year === 2027 && (key === "america/havana" || key === "cuba")) { return target + 14400000; }
		for (var i = 0; i < 3; i++) {
			var p = SSO.zonedParts(new Date(guess), z.tz);
			var diff = target - Date.UTC(p.y, p.mo - 1, p.d, p.h, p.m, p.s);
			if (!diff) { break; }
			guess += diff;
		}
		return guess;
	}
	function schedule(zones, year) {
		var events = [];
		zones.forEach(function (zone) {
			var time = midnight(zone, year);
			var event = events.find(function (e) { return e.time === time; });
			if (!event) { event = { time: time, names: [], year: year }; events.push(event); }
			if (event.names.indexOf(zone.name) < 0) { event.names.push(zone.name); }
		});
		return events.sort(function (a, b) { return a.time - b.time; });
	}
	function clock(ms, fractions) {
		var s = fractions ? Math.floor(ms / 1000) : Math.ceil(ms / 1000);
		var days = Math.floor(s / 86400);
		return (days ? days + "d " : "") + pad(s / 3600 % 24) + ":" + pad(s / 60 % 60) + ":" + pad(s % 60) + (fractions ? "." + pad(ms % 1000, 3) : "");
	}
	function selectedLook(c) {
		return looks.find(function (l) { return l[0] === c.look; }) || looks[0];
	}
	function colour(value, fallback) {
		var hex = String(value || "").replace(/^#/, "");
		if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.replace(/./g, "$&$&");
		return /^[0-9a-f]{6}$/i.test(hex) ? "#" + hex : fallback;
	}

	SSO.register({
		id: "midnight", name: "New Year countdown", category: "time",
		description: "Count down to midnight in each city with ball drops and fireworks. Follow the world, Canada or your own list of time zones.",
		size: [1920, 1080], sizeFor: K.stageSize,
		fields: [
			{ key: "look", label: "Show", group: "Style", type: "select", default: "crystal", rebuild: true, options: looks.map(function (l) { return l.slice(0, 2); }) },
			{ key: "accent", label: "Accent colour", group: "Style", type: "color", default: "", placeholder: "Show default",
				auto: function (c) { return selectedLook(c)[4].split(" ")[0]; } },
			{ key: "burst", label: "Second fireworks colour", group: "Style", type: "color", default: "", placeholder: "Show default",
				auto: function (c) { return selectedLook(c)[4].split(" ")[1]; } },
			{ key: "showsize", label: "Show size", group: "Style", type: "range", default: 1, min: .5, max: 1, step: .05 },
			K.CANVAS_FIELD,
			{ key: "route", label: "Midnights", group: "Schedule", type: "select", default: "world", options: [["world", "World tour"], ["canada", "Canada"], ["americas", "Americas"], ["local", "This computer"], ["custom", "My list"]] },
			{ key: "zones", label: "Cities or zones, one per line", group: "Schedule", type: "textarea", show: { route: "custom" },
				default: "Tokyo\nLondon\nNew York\nVancouver\nLos Angeles", help: "Use a city, an IANA zone or a label like Home|America/Vancouver or Friends|UTC+05:45. Cities at the same midnight share one show." },
			{ key: "advance", label: "Stream delay (ms)", group: "Schedule", type: "number", min: -300000, max: 300000, step: 1, default: 0, help: "A positive value starts early to offset stream latency. Uses your computer clock." },
			{ key: "standby", label: "Between shows", group: "Schedule", type: "select", default: "three", options: [["three", "Next three countdowns"], ["one", "Next countdown"], ["off", "Hidden"]] },
			{ key: "corner", label: "Clock position", group: "Schedule", type: "select", default: "tl", options: [["tl", "Top left"], ["tr", "Top right"], ["bl", "Bottom left"], ["br", "Bottom right"]] },
			{ key: "clocksize", label: "Clock size", group: "Schedule", type: "range", default: 1, min: .5, max: 1.5, step: .05, show: { standby: "!off" } },
			{ key: "ms", label: "Show milliseconds", group: "Schedule", type: "bool", default: false },
			{ key: "intro", label: "Show starts (seconds before midnight)", group: "Show", type: "number", default: 60, min: 10, max: 600, step: 1 },
			{ key: "duration", label: "Celebrate for (seconds)", group: "Show", type: "number", default: 18, min: 5, max: 120, step: 1 },
			{ key: "greeting", label: "Greeting", group: "Show", type: "text", default: "Happy New Year" },
			{ key: "shells", label: "Fireworks", group: "Show", type: "select", default: "show", options: [["show", "Full show"], ["quiet", "A few bursts"], ["off", "Off"]] },
			{ key: "demo", label: "Editor preview", group: "Preview", type: "select", default: "finale", options: [["finale", "Rehearse midnight"], ["live", "Live schedule"]], help: "OBS always follows the live schedule." }
		],
		presets: looks.map(function (l) {
			var tags = ["newyear", "celebrate", "fireworks", "time zones", l[2]];
			if (l[0] === "crystal" || l[0] === "disco") tags.push("ball drop");
			return { name: l[1], tags: tags, thumbnail: "thumbs/midnight/" + l[0] + ".webp", values: l[0] === "crystal" ? {} : { look: l[0] } };
		}),
		render: function (root, c, ctx) {
			var look = selectedLook(c);
			var demo = ctx.preview && c.demo !== "live";
			var routes = { world: world, canada: canada, americas: americas, local: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" };
			var lines = c.route === "custom" ? SSO.lines(c.zones) : (routes[c.route] || world).split(",");
			var zones = [], errors = [];
			lines.forEach(function (line) {
				var z = parseZone(line);
				if (z) { zones.push(z); } else { errors.push(line); }
			});
			if (ctx.preview && (errors.length || !zones.length)) {
				var warning = document.createElement("div");
				warning.style.cssText = "position:absolute;top:4%;left:5%;max-width:90%;padding:.4em .65em;background:#301728;color:#fff;font:bold 3vmin Arial";
				warning.textContent = errors.length ? "Unknown time zone: " + errors.join(", ") : "Add a time zone";
				root.appendChild(warning);
				return;
			}
			if (!zones.length) { return; }

			var canvas = K.canvas(1, 1), g = canvas.getContext("2d"), W, H;
			canvas.style.cssText = "width:100%;height:100%;display:block";
			root.appendChild(canvas);
			var palette = look[4].split(" ");
			palette[0] = colour(c.accent, palette[0]);
			palette[1] = colour(c.burst, palette[1]);
			var scene = SSO.midnightScene(g, look[0], palette);
			var start = Date.now(), year, events, previewEvent, timer, frame, hidden = false, cleared = false;
			var fire, last, beat, active, panelBounds, length = c.duration * 1000;
			function reset() { fire = null; active = null; }
			function fireworks(now, event, age) {
				var loud = c.shells === "show", u = Math.min(W, H) / 1080;
				var tall = H > W, edge = tall ? 0.23 : 0.145;
				if (!fire || active !== event || now < last || now - last > 1200) {
					fire = SSO.Fireworks({ W: W, H: H, u: 1.38 * u }, { palette: palette, cap: 0.68, density: loud ? 1.16 : 0.65 });
					active = event; last = now; beat = -1;
				}
				var dt = SSO.frameDelta(now - last, 0.1);
				last = now;
				var slot = Math.floor(age / (loud ? 530 : 2400));
				if (slot !== beat && age < length - 2000) {
					if (slot === 0 || loud && age > length - 3600) {
						[edge, 1 - edge].forEach(function (x, i) {
							fire.burst(x * W, H * (i ? 0.28 : 0.23), i ? "chrys" : look[5], (loud ? (tall ? 245 : 302) : 186) * u, fire.ci(palette[i]), fire.ci(palette[2]));
						});
						if (loud) {
							fire.burst(W * 0.5, H * 0.13, "kamuro", 203 * u, fire.ci(palette[1]), fire.ci(palette[2]));
							fire.burst(W * edge, H * 0.23, "chrys", 147 * u, fire.ci(palette[2]), fire.ci(palette[0]));
						}
					} else {
						var side = slot % 2 ? edge - 0.05 : 0.95 - edge;
						fire.launchRandom({ x0: side, x1: side + 0.1, y0: 0.1, y1: tall ? 0.28 : 0.34, type: [look[5], "chrys", "ring", "palm", "double"][slot % 5], size: loud ? 1 : 0.68 });
					}
					beat = slot;
				}
				if (loud && age < 1800) { fire.jet(W * 0.08, H, dt, 1, 0.6); fire.jet(W * 0.92, H, dt, 1, -0.6); }
				fire.update(dt);
				g.save(); fire.draw(g); g.restore();
			}
			function tick() {
				if (hidden || document.hidden) { return; }
				var wall = Date.now(), now = wall + Math.round(c.advance);
				// Keep one schedule from Jan 2 UTC through Jan 1 UTC. This includes both
				// sides of the date line without rebuilding any Intl formatters at midnight.
				var targetYear = new Date(now - 86400000).getUTCFullYear() + 1;
				if (year !== targetYear) {
					year = targetYear;
					events = schedule(zones, year);
				}
				// Always resume at the current instant, even after a scene was hidden.
				var index = events.findIndex(function (e) { return e.time + length > now; });
				if (index < 0 && !demo) {
					if (!cleared) { g.clearRect(0, 0, W, H); cleared = true; reset(); }
					timer = setTimeout(tick, 1000);
					return;
				}
				var event = events[index] || events[0];
				if (demo) {
					if (!previewEvent) {
						previewEvent = c.route === "world" ? events.find(function (e) { return e.names.indexOf(look[3]) >= 0; }) : event;
						previewEvent = previewEvent || event;
					}
					event = previewEvent;
					now = event.time - 10000 + (wall - start) % (10000 + Math.min(12000, length));
				}
				var left = event.time - now, intro = c.intro * 1000;
				var show = left <= intro, panel = !show && c.standby !== "off";
				if (panelBounds) {
					g.clearRect(panelBounds.x, panelBounds.y, panelBounds.w, panelBounds.h);
					panelBounds = null;
				} else if (!cleared) { g.clearRect(0, 0, W, H); }
				cleared = !show && !panel;
				if (!show || left > 0) { reset(); }
				if (show) {
					if (left <= 0 && c.shells !== "off") { fireworks(now, event, -left); }
					var opacity = K.smooth(intro, intro - 650, left) * K.smooth(-length, 1100 - length, left);
					canvas.style.opacity = opacity;
					var secs = Math.ceil(Math.max(0, left) / 1000);
					var digits = secs > 59 ? pad(secs / 60) + ":" + pad(secs % 60) : String(secs);
					if (c.ms && left > 0) {
						digits = (left >= 60000 ? pad(left / 60000) + ":" : "") + pad(left / 1000 % 60) + "." + pad(left % 1000, 3);
					}
					scene.show(W, H, -left / 1000, event, digits, c.greeting, opacity, c.showsize);
				} else if (panel) {
					canvas.style.opacity = K.smooth(intro, intro + 450, left) * K.smooth(0, 500, index ? now - events[index - 1].time - length : 500);
					var next = events.slice(index, index + (c.standby === "one" ? 1 : 3));
					panelBounds = scene.panel(W, H, now, next, clock, c);
				}
				if (show || panel && (c.ms || left <= intro + 500 || canvas.style.opacity !== "1")) {
					frame = requestAnimationFrame(tick);
				} else {
					timer = setTimeout(tick, Math.min(1000, 1001 - now % 1000));
				}
			}
			function stop() { clearTimeout(timer); cancelAnimationFrame(frame); }
			function resume() { stop(); reset(); tick(); }
			function fit() {
				var w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
				var scale = Math.min(1, 2160 / Math.max(w, h));
				W = canvas.width = Math.max(1, Math.round(w * scale));
				H = canvas.height = Math.max(1, Math.round(h * scale));
				resume();
			}
			window.addEventListener("resize", fit);
			document.addEventListener("visibilitychange", resume);
			if (SSO.obs) {
				SSO.onCleanup(root, SSO.obs.on("obsSourceVisibleChanged", function (d) { if (d && hidden !== !d.visible) { hidden = !d.visible; resume(); } }));
			}
			SSO.onCleanup(root, function () {
				stop(); window.removeEventListener("resize", fit); document.removeEventListener("visibilitychange", resume);
			});
			fit();
		}
	});
})();
