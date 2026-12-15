/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Self-playing stories in Overlay Studio. The same display works without a session in OBS. */
(function () {
	"use strict";
	var K = SSO.kit;
	SSO.shiftStories = SSO.shiftStories || {};
	SSO.shiftScript = {
		beat: function (x, pose, seconds, cue, facing) { return {x:x, pose:pose, seconds:seconds, cue:cue, facing:facing || 1}; },
		scene: function (id, tier, beats, options) { return Object.assign({id:id, tier:tier, beats:beats}, options); }
	};
	var worlds = [
		["northpolelayover", "North Pole Layover", "A stranded bush pilot makes a home under his broken wing. Someone else has been tending the fire.", "winter"],
		["lastlighthouse", "The Last Lighthouse Keeper", "A keeper goes about his rounds. Some nights a distant light answers.", "ocean", "lighthouse"],
		["lunarcastaway", "Lunar Castaway", "A marooned astronaut salvages a radio from his lander and listens for an answer from Earth.", "space"],
		["moonjanitor", "The Moon Janitor", "One caretaker, a quiet landing pad and a set of footprints he never made.", "space"],
		["rainhouse", "The Rainhouse Botanist", "A botanist tends her glasshouse in the rain. An unmarked seed envelope turns up among the pots.", "garden", "rainhouse"],
		["starlightcinema", "The Starlight Projectionist", "A projectionist runs a little rooftop cinema. Even the pigeons bring their own films.", "cinema", "cinema"]
	];
	worlds.forEach(function (world) {
		var id = world[0], name = world[1];
		var illustrated = id !== "lunarcastaway";
		var fields = [{ key: "title", label: "Break message", group: "Text", type: "text", default: "" }];
		var libs = ["overlays/templates/quiet-shifts-art.js?v=4"];
		if (world[4]) {
			libs.push("overlays/templates/quiet-shifts-workshop.js?v=1","overlays/templates/quiet-shifts-"+world[4]+".js?v="+(id==="lastlighthouse" ? "1" : "2"));
		} else {
			libs.push("overlays/templates/quiet-shifts-stories.js?v=8");
		}
		if (illustrated) {
			fields.push({ key: "time", label: "Time of day", group: "Scene", type: "select", default: "cycle",
				options: [["cycle","Slow cycle"],["local","Local time"],["dawn","Morning"],["day","Day"],["dusk","Dusk"],["night","Night"]] });
			libs.push("overlays/templates/quiet-shifts-crew.js?v=5","overlays/templates/quiet-shifts-weather.js?v=3");
		}
		fields = fields.concat(K.breakClockFields, [
			{ key: "textpos", label: "Position", type: "select", group: "Text", default: "bottom", options: [["bottom", "Bottom"], ["top", "Top"]] },
			{ key: "textsize", label: "Text size", type: "range", group: "Text", default: 1, min: 0.5, max: 2, step: 0.1 },
			{ key: "textcolor", label: "Text colour", type: "color", group: "Text", default: "fff2d5" },
			K.CANVAS_FIELD
		]);
		SSO.register({
			id: id, name: name, category: "worlds", description: world[2],
			size: [1920, 1080], sizeFor: function (c, thumb) { return K.stageSize(c, thumb); },
			fields: fields,
			presets: ["", "Starting soon", "Be right back"].map(function (title, i) {
				return { name: title ? name + ": " + title.toLowerCase() : name,
					tags: ["cozy", "retro", world[3]], values: title ? { title: title } : {},
					thumbnail: "thumbs/" + id + ["", "-start", "-brb"][i] + ".webp" + (illustrated ? "?v=3" : "") };
			}),
			libs: libs,
			render: function (root, cfg, ctx) { render(root, id, name, cfg, ctx); }
		});
	});

	function render(root, id, name, cfg, ctx) {
		var host = document.createElement("div");
		host.style.cssText = "position:absolute;inset:0;top:0;right:0;bottom:0;left:0;overflow:hidden;background:#121221";
		root.appendChild(host);
		var sc = K.scene(host, { fps: 18, paced: true, maxDelta: 0.15, maxPixels: 1500000 });
		sc.cv.setAttribute("role", "img"); sc.cv.setAttribute("aria-label", name);
		var clock = K.breakClock(cfg), label;
		if (cfg.title || cfg.clock) {
			label = document.createElement("div");
			label.style.cssText = "position:absolute;left:0;right:0;bottom:0;padding:4vmin 1em 2.2vmin;text-align:center;background:linear-gradient(transparent,rgba(9,9,19,.76));font:bold 4.2vmin/1.1 'Courier New',monospace;letter-spacing:.06em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 2px 3px #161421;pointer-events:none";
			if (cfg.textpos === "top") {
				label.style.top = "0";
				label.style.bottom = "auto";
				label.style.padding = "2.2vmin 1em 4vmin";
				label.style.background = "linear-gradient(rgba(9,9,19,.76),transparent)";
			}
			label.style.color = SSO.color(cfg.textcolor, "#fff2d5");
			label.style.fontSize = (4.2 * cfg.textsize) + "vmin";
			label.textContent = cfg.title;
			if (cfg.clock) label.style.whiteSpace = "pre-line";
			host.appendChild(label);
		}
		var ink = SSO.shiftArt, book = SSO.shiftStories[id], key = "ssn.quiet-shifts." + id;
		function read() {
			try {
				var saved = JSON.parse(localStorage.getItem(key));
				if (saved && typeof saved === "object") return saved;
			} catch (ignore) {}
			return {};
		}
		var memory = read();
		if (!memory.seen || typeof memory.seen !== "object") memory.seen = {};
		if (!Array.isArray(memory.recent)) memory.recent = [];
		memory.visits = Number(memory.visits) || 0;
		memory.rounds = Number(memory.rounds) || 0;
		var state = { id: id, x: book.home, y: book.floor, facing: 1, pose: "idle", seen: memory.seen,
			fuel: typeof memory.fuel === "number" ? memory.fuel : 82, logs: typeof memory.logs === "number" ? memory.logs : 3,
			tracks: 0, date: new Date(), visits: 0, time: 0, walk: false, beatTime: 0, progress: 0 };
		if (id === "moonjanitor") state.panelsCleanedAt = Number(memory.panelsCleanedAt) || 0;
		function save() {
			if (ctx.preview) return;
			memory.fuel = state.fuel; memory.logs = state.logs; memory.last = Date.now();
			try {
				// A second OBS source may have discovered a different visitor since this one opened.
				var stored = read();
				if (id === "moonjanitor") {
					state.panelsCleanedAt = Math.max(state.panelsCleanedAt, Number(stored.panelsCleanedAt) || 0);
					memory.panelsCleanedAt = state.panelsCleanedAt;
				}
				if (stored.seen) Object.keys(stored.seen).forEach(function (event) {
					memory.seen[event] = Math.max(memory.seen[event] || 0, Number(stored.seen[event]) || 0);
				});
				localStorage.setItem(key, JSON.stringify(memory));
			} catch (ignore) {}
		}
		function checkDate() {
			state.date = new Date();
			var day = [state.date.getFullYear(), state.date.getMonth(), state.date.getDate()].join("-");
			if (day !== memory.day || !memory.last || Date.now() - memory.last > 45 * 60000) {
				memory.visits++; memory.day = day;
			}
			memory.last = Date.now(); state.visits = memory.visits;
		}
		checkDate();
		var activity, index, arrive, previousCue;
		function begin(next) {
			activity = next; index = 0; arrive = false; previousCue = null;
			state.activity = next.id;
			state.beatTime = 0; state.progress = 0;
		}
		function eligible(a) {
			return (!a.once || !state.seen[a.id]) && (!a.when || a.when(state));
		}
		function pick() {
			var priority = book.next(state, memory.rounds);
			if (priority) {
				var goal = book.activities.find(function (a) { return a.id === priority && eligible(a); });
				if (goal) return goal;
			}
			var roll = Math.random(), tier = roll < .01 ? 3 : roll < .065 ? 2 : roll < .26 ? 1 : 0;
			// After five ordinary activities, give an occasional visitor or diversion a turn.
			if (!tier && memory.recent.length === 5 && !book.activities.some(function (a) {
				return a.tier > 0 && memory.recent.indexOf(a.id) >= 0;
			})) tier = 1;
			var choices = book.activities.filter(function (a) { return a.tier === tier && eligible(a) && memory.recent.indexOf(a.id) < 0; });
			if (!choices.length) choices = book.activities.filter(function (a) { return !a.tier && eligible(a) && a.id !== activity.id; });
			var discoveries = choices.filter(function (a) { return !state.seen[a.id]; });
			if (discoveries.length) choices = discoveries;
			return choices[Math.floor(Math.random() * choices.length)];
		}
		function advance(dt) {
			// Keep the last pose, its props and their progress together for the entire frame.
			if (index === activity.beats.length) begin(pick());
			state.time += dt; state.tracks = Math.max(0, state.tracks - dt);
			if (id === "northpolelayover") state.fuel = Math.max(0, state.fuel - dt);
			var b = activity.beats[index], dx = b.x - state.x;
			state.beatIndex = index;
			state.walk = !arrive && Math.abs(dx) > dt * book.speed;
			if (state.walk) {
				state.facing = dx > 0 ? 1 : -1; state.x += state.facing * dt * book.speed; state.pose = "walk";
				state.cue = previousCue; state.progress = 1; return;
			}
			if (!arrive) { state.x = b.x; arrive = true; state.beatTime = 0; }
			state.facing = b.facing; state.pose = b.pose; state.cue = b.cue;
			state.beatTime += dt; state.progress = Math.min(1, state.beatTime / b.seconds);
			if (b.endX != null) {
				// Across each solar panel, plant the boots for a wipe, then shuffle to the next patch.
				var stride = state.progress * 3, count = Math.floor(stride);
				var step = Math.max(0, Math.min(1, (stride-count-.52)/.44));
				state.x = b.x + (b.endX-b.x) * (count + step*step*(3-2*step)) / 3;
			}
			if (state.beatTime < b.seconds) return;
			previousCue = b.cue;
			if (++index < activity.beats.length) { arrive = false; return; }
			state.seen[activity.id] = (state.seen[activity.id] || 0) + 1;
			if (activity.finish) activity.finish(state);
			memory.recent.push(activity.id); memory.recent = memory.recent.slice(-5);
			memory.rounds++; checkDate(); save();
		}
		begin(book.activities[0]);
		if (memory.rounds && !ctx.preview) begin(pick());
		var photo = new Image();
		photo.src = SSO.assetBase() + "overlays/scenery/quiet-shifts/" + id + ".webp";
		var camera = book.home, started = false, landscape;
		var illustrated = id !== "lunarcastaway", actor = illustrated && SSO.shiftCrew && SSO.shiftCrew(book.person,book);
		sc.frame = function (g, dt) {
			if (cfg.clock) {
				var caption = [cfg.title, clock()].filter(Boolean).join("\n");
				if (caption !== label.textContent) label.textContent = caption;
			}
			if (!photo.complete || !photo.naturalWidth) return;
			if (!started) { started = true; save(); }
			advance(dt);
			if (book.place) book.place(state);
			var w = sc.cv.width, h = sc.cv.height;
			var scale = Math.min(h / 218, Math.max(w / 480, h / 270));
			var viewWidth = w / scale, focus = book.focus[state.cue];
			var target = typeof focus === "number" ? (focus + state.x) / 2 : state.x + state.facing * 8;
			target = viewWidth >= 480 ? 240 : Math.max(viewWidth / 2, Math.min(480 - viewWidth / 2, target));
			camera += (target - camera) * Math.min(1, dt * .9);
			if (viewWidth < 240) {
				var room = viewWidth / 2 - Math.min(22, viewWidth * .16);
				camera = Math.max(state.x - room, Math.min(state.x + room, camera));
			}
			var center = viewWidth >= 480 ? 240 : Math.max(viewWidth / 2, Math.min(480 - viewWidth / 2, camera));
			var left = Math.round(w / 2 - center * scale), top = Math.round((h - 270 * scale) * .46);
			g.setTransform(scale, 0, 0, scale, left, top); g.imageSmoothingEnabled = true;
			if (illustrated && SSO.shiftLandscape && !landscape) landscape = SSO.shiftLandscape(photo,id,book);
			if (landscape) landscape(g,state,cfg.time);
			else g.drawImage(photo, 0, 0, 480, 270);
			// Portrait tracks the action across the full-height painting. Only very wide sources
			// need more landscape; reflect the outer scenery at its original scale.
			if (left > 0) {
				var band = book.edgeBand || 64, edge = photo.naturalWidth * band / 480;
				// Reflect the finished landscape so the waves and sky move through the join.
				var source = landscape ? sc.cv : photo, first = landscape ? left : 0;
				if (landscape) edge = band * scale;
				var last = landscape ? left + (480-band)*scale : photo.naturalWidth-edge;
				var sourceH = landscape ? h : photo.naturalHeight, drawY = landscape ? -top/scale : 0;
				var drawH = landscape ? h/scale : 270;
				for (var x = 0, strip = 0; x < left / scale + 1; x += band, strip++) {
					g.save(); g.translate(-x, 0); if (!(strip % 2)) g.scale(-1, 1); else g.translate(-band, 0);
					g.drawImage(source, first, 0, edge, sourceH, 0, drawY, band, drawH); g.restore();
					g.save(); g.translate(480+x, 0); if (!(strip % 2)) { g.translate(band, 0); g.scale(-1, 1); }
					g.drawImage(source, last, 0, edge, sourceH, 0, drawY, band, drawH); g.restore();
				}
			}
			g.imageSmoothingEnabled = false;
			var bounds = { x: -left / scale, y: -top / scale, w: w / scale, h: h / scale };
			book.scenery(g, state, bounds);
			var effect = book.effects[state.cue];
			if (effect) effect(g, state, state.progress, bounds);
			if (actor) actor(g,state);
			else ink.person(g, book.person, state.x, state.y, state.facing, state.pose, state.time, !!state.seen.openGift, state.beatTime);
			if (book.front) book.front(g, state, bounds);
		};
	}
})();
