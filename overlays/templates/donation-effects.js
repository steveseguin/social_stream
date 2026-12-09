/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 */
(function () {
	"use strict";
	var K = SSO.kit, tau = Math.PI * 2;
	var sheets = {};
	function sheetFor(id) {
		if (!sheets[id]) {
			var image = new Image();
			sheets[id] = image;
			image.onerror = function () { delete sheets[id]; };
			image.src = "scenery/donation-effects/" + id + ".webp";
		}
		return sheets[id];
	}
	function progress(t, from, to) {
		return Math.min(1, Math.max(0, (t - from) / (to - from)));
	}
	function ease(t, from, to) {
		var p = progress(t, from, to);
		return p * p * (3 - 2 * p);
	}
	function noise(i) {
		var n = Math.sin(i * 78.233 + 31.41) * 43758.5453;
		return n - Math.floor(n);
	}
	function oval(g, x, y, rx, ry, color, stroke) {
		g.beginPath();
		g.ellipse(x, y, rx, ry, 0, 0, tau);
		if (stroke) { g.strokeStyle = color; g.lineWidth = stroke; g.stroke(); }
		else { g.fillStyle = color; g.fill(); }
	}
	function line(g, x1, y1, x2, y2, width, color) {
		g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
		g.strokeStyle = color; g.lineWidth = width; g.stroke();
	}
	function star(g, x, y, size, color) {
		g.beginPath();
		for (var i = 0; i < 8; i++) {
			var a = i * tau / 8, r = i % 2 ? size * 0.27 : size;
			if (i) { g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
			else { g.moveTo(x + r, y); }
		}
		g.closePath(); g.fillStyle = color; g.fill();
	}
	// Each sheet holds two independently trimmed, square cells. Pinata halves share the same pivot.
	function sprite(g, image, cell, x, y, size, angle, half) {
		if (!image.naturalHeight || size <= 0) { return; }
		var side = image.naturalHeight;
		g.save(); g.translate(x, y); g.rotate(angle || 0);
		if (half) {
			g.beginPath(); g.rect(half < 0 ? -size / 2 : 0, -size / 2, size / 2, size); g.clip();
		}
		g.drawImage(image, cell * side, 0, side, side, -size / 2, -size / 2, size, size);
		g.restore();
	}
	function ufo(g, art, t) {
		var arrive = ease(t, 0, 1.25), leave = ease(t, 4.5, 5.85);
		var x = -650 * (1 - arrive) + 690 * leave, y = -90 - 85 * (1 - arrive) - 165 * leave + 5 * Math.sin(t * 4);
		var lift = ease(t, 1.65, 4.15), beam = ease(t, 1.15, 1.75) * (1 - ease(t, 3.85, 4.45));
		if (beam > 0) {
			g.save(); g.globalAlpha *= beam;
			var glow = g.createLinearGradient(0, y, 0, 150);
			glow.addColorStop(0, "rgba(93,255,212,.86)"); glow.addColorStop(1, "rgba(110,255,227,.12)");
			g.fillStyle = glow; g.beginPath(); g.moveTo(x - 32, y + 32); g.lineTo(x + 32, y + 32);
			g.lineTo(x + 115, 142); g.quadraticCurveTo(x, 171, x - 115, 142); g.fill();
			for (var i = 0; i < 4; i++) {
				var p = (i / 4 + 1 - t * .42 % 1) % 1;
				oval(g, x, y + 44 + 204 * p, 35 + 76 * p, 4 + 6 * p, "rgba(172,255,230,.5)", 2);
			}
			g.restore();
		}
		var cowY = 99 * (1 - lift) + (y + 105) * lift;
		sprite(g, art, 1, 19 * Math.sin(lift * tau), cowY, 162 * (1 - lift), -.42 * Math.sin(lift * Math.PI));
		sprite(g, art, 0, x, y, 308, -.25 * (1 - arrive) - .32 * leave);
	}
	function raccoon(g, art, t) {
		var approach = ease(t, .15, 2.35), escape = ease(t, 3.05, 5.95);
		var x = -530 + 529 * approach + 640 * escape;
		var hop = Math.abs(Math.sin(t * 9)) * (1 - ease(t, 2, 2.42) + ease(t, 3.1, 3.6)) * 20;
		var caught = ease(t, 2.22, 2.57);
		var cookieX = 122 * (1 - caught) + (x + 122) * caught;
		for (var i = 0; i < 18; i++) {
			var p = progress(t, 2.3 + i * .018, 3.55 + i * .028);
			if (p > 0 && p < 1) {
				oval(g, 120 - 135 * p + 170 * noise(i) * p, 16 - 160 * p + 225 * p * p, 4 * (1 - p), 3 * (1 - p), "#efab5d");
			}
		}
		sprite(g, art, 0, x, 25 - hop, 284, -.05 * Math.sin(t * 9));
		sprite(g, art, 1, cookieX, 30 - (18 + hop) * caught, 102, .09 * t - .65 * caught);
	}
	function popcorn(g, art, t) {
		var land = ease(t, 0, .85), leave = ease(t, 4.9, 6);
		var jolt = Math.sin(t * 14) * ease(t, .65, 1.35) * (1 - ease(t, 3.8, 4.7));
		sprite(g, art, 0, -12 + 250 * leave, 61 - 355 * (1 - land) + 300 * leave, 258, .075 * jolt + .65 * leave);
		for (var i = 0; i < 49; i++) {
			var age = t - .88 - i * .074, vx = (noise(i) - .5) * 370, vy = 210 + 180 * noise(i + 60);
			if (age < 0) { continue; }
			sprite(g, art, 1, vx * age, -36 - vy * age + 198 * age * age,
				(22 + 25 * noise(i + 90)) * ease(age, 0, .12), age * (noise(i + 20) - .5) * 8);
		}
	}
	function kraken(g, art, t) {
		var rise = ease(t, 0, 1.3), dive = ease(t, 3.7, 4.95);
		for (var i = 0; i < 3; i++) {
			var p = (t * .48 + i / 3) % 1;
			oval(g, -52, 103 + p * 6, 74 + 137 * p, 8 + 16 * p, "rgba(53,215,207," + (.8 * (1 - p) * (1 - dive)) + ")", 4);
		}
		// Only the part above the near edge of the ripple has broken the surface.
		g.save(); g.beginPath(); g.moveTo(-275, -190); g.lineTo(140, -190); g.lineTo(140, 98);
		g.quadraticCurveTo(-52, 130, -275, 98); g.closePath(); g.clip();
		sprite(g, art, 0, -68, -14 + (1 - rise + dive) * 300, 263, .08 * Math.sin(t * 4));
		g.restore();
		for (i = 0; i < 3; i++) {
			var impact = ease(t, 1.65 + .43 * i, 2.11 + .43 * i);
			var sx = [64, -187, 188][i], sy = [-14, -74, 92][i];
			var drip = ease(t, 2.1 + i * .43, 5.7);
			if (drip) {
				g.lineCap = "round"; line(g, sx + 12, sy + 13, sx + 12, sy + 13 + 76 * drip, 6, "#53155c");
				oval(g, sx + 12, sy + 14 + 76 * drip, 4.3, 7, "#53155c");
			}
			sprite(g, art, 1, -43 + (sx + 43) * impact, 20 + (sy - 20) * impact, [205, 119, 93][i] * impact, i * 1.7 - .23 * impact);
		}
	}
	function clock(g, art, t) {
		var arrival = ease(t, 0, 1.1), exit = ease(t, 4.92, 6);
		g.save(); g.translate(-40, -358 * (1 - arrival + exit)); g.rotate(.055 * Math.sin(t * 4));
		line(g, 0, -650, 0, -97, 4, "#ae8755");
		var swing = Math.sin(t * 4) * 35;
		line(g, 0, 47, swing, 137, 6, "#935528"); oval(g, swing, 139, 17, 22, "#faca62");
		sprite(g, art, 0, 0, -20, 273);
		var emerge = ease(t, 1.32, 2.08), home = ease(t, 4.2, 4.83), flight = emerge - home;
		sprite(g, art, 1, 16 + 134 * flight, -67 - 20 * Math.sin(flight * Math.PI) + 7 * flight * Math.sin(t * 8), 103 * flight, -.12 + .09 * Math.sin(t * 7));
		for (var i = 0; i < 5; i++) {
			var p = progress(t, 2 + .36 * i, 3.2 + .36 * i);
			if (p <= 0 || p >= 1) { continue; }
			g.save(); g.globalAlpha *= Math.sin(p * Math.PI);
			g.translate(191 + p * 63, -80 - p * 83 + 12 * Math.sin(i)); g.rotate(.12 + p * .2);
			oval(g, 0, 0, 9, 6, "#ffc857"); line(g, 6, 0, 6, -24, 4, "#ffc857"); line(g, 6, -23, 18, -16, 4, "#ffc857"); g.restore();
		}
		g.restore();
	}
	function potion(g, art, t) {
		var arrive = ease(t, 0, .92), tilt = ease(t, 1.75, 2.65) * (1 - ease(t, 4.2, 5));
		var x = -67 - 350 * (1 - arrive), y = 29 + 7 * Math.sin(t * 4) + 300 * ease(t, 5, 6);
		var angle = 1.86 * tilt;
		var pool = ease(t, 2.62, 3.4) * (1 - ease(t, 4.85, 5.63));
		if (pool > 0) {
			oval(g, 116, 108, 69 * pool, 11 * pool, "#d550b4");
			oval(g, 110, 105, 26 * pool, 2 * pool, "#ff9ade");
		}
		var head = progress(t, 2.32, 2.67), tail = progress(t, 4.48, 4.83);
		if (head > tail) {
			// A falling strand starts at the lower lip of the rotating bottle.
			var lipX = x + 20 * Math.cos(angle) + 108 * Math.sin(angle);
			var lipY = y + 20 * Math.sin(angle) - 108 * Math.cos(angle);
			var dx = 116 - lipX, dy = 106 - lipY;
			g.beginPath(); g.moveTo(lipX + dx * tail, lipY + dy * tail * tail);
			g.quadraticCurveTo(lipX + dx * (head + tail) / 2, lipY + dy * tail * head, lipX + dx * head, lipY + dy * head * head);
			g.lineCap = "round"; g.strokeStyle = "#962f9a"; g.lineWidth = 10 * tilt; g.stroke();
			g.strokeStyle = "#ff7ccd"; g.lineWidth = 4 * tilt; g.stroke();
		}
		for (var i = 0; i < 24; i++) {
			var age = t - 2.67 - .075 * i;
			if (age < 0 || age > 2) { continue; }
			var bx = 106 + (noise(i) - .5) * age * 137, by = 101 - age * (80 + noise(i + 8) * 80);
			var r = (6 + noise(i + 32) * 12) * Math.sin(age * Math.PI / 2);
			oval(g, bx, by, r, r, "rgba(254,120,211,.51)"); oval(g, bx, by, r, r, "#ffd0fa", 2);
		}
		sprite(g, art, 0, x, y, 243, angle);
		var pop = progress(t, 1.17, 2.75);
		sprite(g, art, 1, x - 178 * pop, y - 102 - 395 * pop + 612 * pop * pop, 51 * (1 - ease(t, 2.2, 2.75)), -pop * 5);
	}
	function claw(g, art, t) {
		var descend = ease(t, .65, 2.22), lift = ease(t, 2.6, 3.78);
		var x = -334 * (1 - ease(t, 0, 1.02)) + 384 * ease(t, 4.1, 5.92);
		var y = -201 + 210 * descend - 135 * lift, sway = Math.sin(t * 4) * .06;
		line(g, x, -1200, x, y - 63, 8, "#373a53"); line(g, x - 1, -1200, x - 1, y - 63, 2, "#c7e9ed");
		var grabbed = t >= 2.22;
		sprite(g, art, 1, grabbed ? x + 5 * Math.sin(t * 4) * lift : 0, 111 - 135 * lift, 153, grabbed ? sway : .03);
		sprite(g, art, 0, x, y, 175, sway);
		var shine = Math.sin(progress(t, 2.25, 3.1) * Math.PI);
		if (shine > .01) {
			star(g, x + 83, y + 76, 19 * shine, "#ffd46d"); star(g, x - 64, y + 38, 12 * shine, "#fff2b0");
		}
	}
	function pinata(g, art, t) {
		var phase = Math.sin(Math.min(t, 2.32) * 3.4);
		var swing = .13 * phase, x = -44 * phase, age = Math.max(0, t - 2.32);
		var y = -16 - 335 * (1 - ease(t, 0, 1.08)), fall = age * age * 127;
		// Follow the painted loop on the piñata's back as it swings.
		var loopX = x - 25 * Math.cos(swing) + 38 * Math.sin(swing);
		var loopY = y - 25 * Math.sin(swing) - 38 * Math.cos(swing);
		line(g, 0, -950, loopX, loopY - ease(t, 2.32, 3.1) * 455, 4, "#bb985c");
		if (age === 0) { sprite(g, art, 0, x, y, 285, swing); }
		else {
			for (var half = -1; half <= 1; half += 2) {
				sprite(g, art, 0, x + half * age * 108, y + fall, 285, swing + half * age * .91, half);
			}
			for (var i = 0; i < 45; i++) {
				var a = age - i * .018;
				if (a <= 0) { continue; }
				var px = x + (noise(i) - .5) * a * 410, py = y - a * (160 + noise(i + 5) * 190) + 142 * a * a;
				if (i % 3 === 0) { sprite(g, art, 1, px, py, 29 + 19 * noise(i + 15), a * 4 + i); }
				else {
					g.save(); g.translate(px, py); g.rotate(i + a * 5);
					g.fillStyle = ["#ffb436", "#46dfcf", "#f25b97", "#a889ff"][i % 4]; g.fillRect(-4, -7, 8, 14); g.restore();
				}
			}
		}
	}
	var effects = [
		{ id: "ufopickup", name: "UFO cattle call", description: "A flying saucer beams up a cow and banks out of sight.", draw: ufo, sound: "sfx-space-signal", cue: 1.25, pose: 2.62 },
		{ id: "cookieheist", name: "Cookie heist", description: "A raccoon snatches a cookie and makes a dash for it.", draw: raccoon, sound: "sfx-quick-swish", cue: 2.35, pose: 2.6 },
		{ id: "popcornpanic", name: "Popcorn panic", description: "A bouncing popcorn carton erupts in a shower of kernels.", draw: popcorn, sound: "sfx-confetti-pop", cue: 1.05, pose: 2.83 },
		{ id: "krakenink", name: "Kraken ink", description: "A little octopus surfaces and leaves three dripping ink spots on the glass.", draw: kraken, sound: "sfx-ocean-wave", cue: 1.72, pose: 2.97 },
		{ id: "cuckoocall", name: "Cuckoo call", description: "A carved clock swings into view and its cuckoo sings a few notes.", draw: clock, sound: "sfx-twin-chime", cue: 2.05, pose: 2.86 },
		{ id: "potionspill", name: "Potion spill", description: "A potion bottle pops its cork and pours a pool of bubbling pink magic.", draw: potion, sound: "sfx-champagne-pop", cue: 1.2, pose: 3.44 },
		{ id: "prizeclaw", name: "Arcade prize claw", description: "An arcade claw scoops up a plush axolotl and carries it away.", draw: claw, sound: "sfx-prize-reveal", cue: 2.35, pose: 2.78 },
		{ id: "pinataparty", name: "Piñata party", description: "A swinging piñata splits open and scatters wrapped candy and confetti.", draw: pinata, sound: "sfx-confetti-pop", cue: 2.32, pose: 2.88 }
	];
	var selected = new URLSearchParams(location.search);
	effects.forEach(function (effect) {
		var id = effect.id, name = effect.name;
		// The alert receiver parks its viewer before the first donation.
		if (selected.has("hosted") && selected.get("t") === id) { sheetFor(id); }
		SSO.register({
			id: id, name: name, description: effect.description, category: "rewards", donations: "all",
			size: [1920, 1080], sizeFor: K.stageSize,
			fields: [
				{ key: "name", label: "Donor", type: "text", group: "Moment", default: "SkyPilot", live: true },
				{ key: "amount", label: "Amount", type: "text", group: "Moment", default: "$20", live: true },
				{ key: "caption", label: "Show donor and amount", type: "bool", group: "Moment", default: true },
				K.CANVAS_FIELD
			].concat(K.whenFields({ length: 6, min: 4 }), K.soundFields("sound", "Effect sound", effect.sound), [K.VOLUME_FIELD]),
			presets: [{ name: name, tags: ["gaming", "celebrate"], thumbnail: "scenery/previews/" + id + "-1.webp", values: {} }],
			render: function (root, c, ctx) {
				var art = sheetFor(id);
				var st = K.stage(root), elapsed = 0, active = false, sounded = false, scale = 1;
				var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
				var caption = document.createElement("div");
				caption.style.cssText = "position:absolute;left:5%;width:90%;display:flex;justify-content:center;align-items:baseline;white-space:nowrap;font:800 4.6vmin/1.13 system-ui,sans-serif;font:800 clamp(16px,4.6vmin,72px)/1.13 system-ui,sans-serif;color:#fff9ea;text-shadow:0 2px 0 #242130,2px 0 0 #242130,-2px 0 0 #242130,0 -2px 0 #242130,0 3px 7px #181423;opacity:0";
				var donor = document.createElement("span"), amount = document.createElement("span");
				donor.style.cssText = "min-width:0;overflow:hidden;text-overflow:ellipsis;padding:3px";
				donor.textContent = c.name;
				amount.style.cssText = "flex:none;max-width:60%;overflow:hidden;text-overflow:ellipsis;padding:3px";
				amount.textContent = c.name && c.amount ? "/ " + c.amount : c.amount;
				caption.appendChild(donor); caption.appendChild(amount);
				st.mid.appendChild(caption);
				st.onfit = function () {
					scale = Math.min(st.W / 565, st.H / 510);
					caption.style.top = (st.H * .44 + 177 * scale) + "px";
				};
				st.onfit();
				st.tick = function (dt) {
					if (!active) { return false; }
					elapsed += dt;
					var t = elapsed * 6 / c.length;
					if (!sounded && t >= effect.cue) {
						sounded = true; K.playSound(c.sound, c.volume, ctx);
					}
					caption.style.opacity = c.caption ? ease(t, .65, 1.12) * (1 - ease(t, 5.15, 5.95)) : 0;
					active = t < 6;
					return active;
				};
				st.draw = function (g) {
					var t = elapsed * 6 / c.length;
					g.save(); g.translate(st.W / 2, st.H * .44); g.scale(scale, scale);
					g.globalAlpha = ease(t, 0, .34) * (1 - ease(t, 5.15, 5.95));
					effect.draw(g, art, calm ? effect.pose : t);
					g.restore();
				};
				K.bindTriggers(root, c, ctx, function () { elapsed = 0; sounded = false; active = true; }, c.length);
			}
		});
	});
})();
