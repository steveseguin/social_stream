/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Overlays that react to the OBS browser source API (window.obsstudio events), plus slow "over the stream" effects. */
(function () {
	"use strict";
	var esc = SSO.esc;

	// A stream "session" that survives reloads and short drops: it continues if the overlay was seen
	// (or the stream stopped) less than gapMin minutes ago, otherwise a new one starts.
	SSO.session = function (key, gapMin, opts) {
		opts = opts || {};
		var store = "session:" + key;
		var gap = Math.max(1, gapMin) * 60000;
		var now = Date.now();
		var data = {};
		try { data = JSON.parse(SSO.store.get(store) || "{}") || {}; } catch (e) { data = {}; }
		// OBS-only timers can be loaded long before the first broadcast starts.
		if (opts.reset || !data.start || !data.seen || now - data.seen > gap) { data = { start: now, seen: now, waiting: !!opts.waitForStream }; }
		function save() { data.seen = Date.now(); SSO.store.set(store, JSON.stringify(data)); }
		if (!opts.preview) {
			save();
			setInterval(save, 5000);
		}
		return {
			start: function () { return data.start; },
			restart: function () { data = { start: Date.now(), seen: Date.now() }; if (!opts.preview) { save(); } },
			// Start a waiting OBS timer; subsequent short drops keep the same stream.
			resume: function () {
				if (data.waiting || Date.now() - (data.stopped || data.seen) > gap) { this.restart(); }
				delete data.stopped;
				if (!opts.preview) { save(); }
			},
			stopped: function () { data.stopped = Date.now(); if (!opts.preview) { save(); } }
		};
	};

	function durationText(ms, format) {
		var p = SSO.splitDuration(ms);
		if (format === "hours") {
			return SSO.pad(p.d * 24 + p.h) + ":" + SSO.pad(p.m) + ":" + SSO.pad(p.s);
		}
		if (format === "words") {
			var out = [];
			if (p.d) { out.push(p.d + (p.d === 1 ? " day" : " days")); }
			if (p.h || p.d) { out.push(p.h + " hr"); }
			out.push(p.m + " min");
			if (!p.d) { out.push(p.s + " sec"); }
			return out.join(" ");
		}
		return (p.d ? p.d + "d " : "") + SSO.pad(p.h) + ":" + SSO.pad(p.m) + ":" + SSO.pad(p.s);
	}

	function lookFields(o) {
		o = o || {};
		return [
			{ key: "bg", label: "Background", type: "color", group: "Style", default: o.bg || "000000" },
			{ key: "bgopacity", label: "Background opacity", type: "range", group: "Style", default: o.bgopacity == null ? 0.65 : o.bgopacity, min: 0, max: 1, step: 0.05 },
			{ key: "fg", label: "Text colour", type: "color", group: "Style", default: o.fg || "ffffff" },
			{ key: "accent", label: "Accent colour", type: "color", group: "Style", default: o.accent || "ff2d55" },
			{ key: "radius", label: "Corner radius", type: "range", group: "Style", default: o.radius == null ? 10 : o.radius, min: 0, max: 60, step: 1 },
			SSO.f.font(o.font || "Rajdhani"),
			{ key: "fontsize", label: "Text size", type: "range", group: "Style", default: o.fontsize || 36, min: 10, max: 200, step: 1 },
			{ key: "align", label: "Anchor", type: "select", group: "Style", default: "center", options: [["center", "Center"], ["flex-start", "Left"], ["flex-end", "Right"]] }
		];
	}
	function box(root, c, cls) {
		var wrap = document.createElement("div");
		wrap.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;padding:0 12px;justify-content:" + c.align + ";";
		var el = document.createElement("div");
		el.className = cls;
		el.style.cssText = "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;" +
			(c.bgopacity > 0 ? "background:" + SSO.rgba(c.bg, c.bgopacity) + ";padding:.3em .7em;" : "text-shadow:0 2px 6px rgba(0,0,0,.6);") + "border-radius:" + c.radius + "px;";
		wrap.appendChild(el);
		root.appendChild(wrap);
		return el;
	}

	// ---------------------------------------------------------------- live-for timer
	SSO.register({
		id: "livetimer",
		name: "Live for… timer",
		category: "time",
		description: "How long you've been live. Keeps counting through accidental stream drops and source reloads, and shows days past 24 hours.",
		size: [520, 140],
		fields: [
			{ key: "label", label: "Label", type: "text", group: "Content", default: "Live for" },
			{ key: "format", label: "Time format", type: "select", group: "Content", default: "days", options: [["days", "1d 02:03:04"], ["hours", "26:03:04"], ["words", "1 day 2 hr 3 min"]] },
			{ key: "gap", label: "Treat as the same stream if it comes back within (minutes)", type: "number", group: "Content", default: 30, min: 1, max: 1440, step: 1 },
			{ key: "since", label: "…or count from a fixed time (e.g. 2026-10-04T18:00)", type: "text", group: "Content", default: "" },
			{ key: "obsonly", label: "Only count while OBS is streaming", type: "bool", group: "Content", default: false, help: "Shows the offline text until you go live. Needs the overlay to be an OBS browser source." },
			{ key: "offline", label: "Offline text", type: "text", group: "Content", default: "Offline" },
			{ key: "dot", label: "Pulsing live dot", type: "bool", group: "Content", default: true },
			{ key: "key", label: "Timer name (use different names for separate timers)", type: "text", group: "Content", default: "main" }
		].concat(lookFields({ fontsize: 38 }), SSO.pictureFields(.5)),
		presets: [
			{ name: "Live for", tags: ["simple", "pro"], values: {} },
			{ name: "Marathon (days)", tags: ["gaming"], values: { label: "Subathon", format: "words", font: "Bebas Neue", fontsize: 48, bgopacity: 0, accent: "ffcc00" } },
			{ name: "Broadcast clock", tags: ["pro"], values: { label: "ON AIR", bg: "b00020", bgopacity: 1, font: "Oswald", fontsize: 32, radius: 4, dot: false } }
		],
		css: [
			".lt2{display:inline-flex;align-items:center;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700;}",
			".lt2-dot{width:.42em;height:.42em;border-radius:50%;margin-right:.45em;animation:lt2-pulse 1.4s ease-in-out infinite;}",
			"@keyframes lt2-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.8)}}",
			".lt2-label{font-size:.55em;letter-spacing:.12em;text-transform:uppercase;opacity:.85;margin-right:.6em;}",
			".lt2.off .lt2-dot{animation:none;opacity:.35;}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var el = box(root, c, "lt2");
			el.innerHTML = (c.dot ? '<span class="lt2-dot" style="background:' + SSO.color(c.accent) + '"></span>' : "") +
				(c.label ? '<span class="lt2-label">' + esc(c.label) + "</span>" : "") + '<span class="lt2-time"></span>';
			SSO.addTimerPicture(el, c);
			var time = el.querySelector(".lt2-time");
			var preview = ctx && ctx.preview;
			var reset = ctx && ctx.params && ctx.params.has("reset");
			var fixed = c.since ? SSO.parseTarget(c.since) : null;
			var session = SSO.session("live:" + c.key, c.gap, { preview: preview, reset: reset, waitForStream: c.obsonly && SSO.obs.available() });
			var live = !c.obsonly, alive = true;
			SSO.onCleanup(root, function () { alive = false; });
			if (c.obsonly) {
				SSO.obs.status(function (st) {
					if (!alive) { return; }
					live = st ? !!st.streaming : !SSO.obs.available();
					if (live) { session.resume(); }
				});
			}
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStarted", function () { session.resume(); live = true; }));
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStopped", function () { session.stopped(); if (c.obsonly) { live = false; } }));
			function tick() {
				if (!live) { el.className = "lt2 off"; time.textContent = c.offline; return; }
				el.className = "lt2";
				var start = fixed ? fixed.getTime() : session.start();
				var ms = Date.now() - start;
				if (preview && !fixed) { ms += 26 * 3600000 + 754000; }
				time.textContent = durationText(Math.max(0, ms), c.format);
			}
			tick();
			setInterval(tick, 500);
		}
	});

	// ---------------------------------------------------------------- live / rec status
	SSO.register({
		id: "status",
		name: "LIVE / REC badges",
		category: "obs",
		description: "Badges that light up when OBS is streaming or recording, and flash when you save a replay. Hidden when off.",
		size: [460, 110],
		fields: [
			{ key: "showlive", label: "LIVE badge", type: "bool", group: "Content", default: true },
			{ key: "showrec", label: "REC badge", type: "bool", group: "Content", default: true },
			{ key: "showreplay", label: "Flash when a replay is saved", type: "bool", group: "Content", default: true },
			{ key: "livetext", label: "Live text", type: "text", group: "Content", default: "LIVE" },
			{ key: "rectext", label: "Recording text", type: "text", group: "Content", default: "REC" },
			{ key: "replaytext", label: "Replay saved text", type: "text", group: "Content", default: "CLIP SAVED" },
			{ key: "offtext", label: "Text when nothing is on (blank = hide)", type: "text", group: "Content", default: "" },
			{ key: "style", label: "Badge style", type: "select", group: "Style", default: "pill", options: [["pill", "Pill"], ["box", "Square"], ["minimal", "Dot + text"]] },
			{ key: "livecolor", label: "Live colour", type: "color", group: "Style", default: "e11d48" },
			{ key: "reccolor", label: "Recording colour", type: "color", group: "Style", default: "ff3b30" },
			{ key: "fg", label: "Text colour", type: "color", group: "Style", default: "ffffff" },
			SSO.f.font("Oswald"),
			{ key: "fontsize", label: "Text size", type: "range", group: "Style", default: 28, min: 10, max: 120, step: 1 },
			{ key: "align", label: "Anchor", type: "select", group: "Style", default: "center", options: [["center", "Center"], ["flex-start", "Left"], ["flex-end", "Right"]] }
		],
		presets: [
			{ name: "Pills", tags: ["simple", "pro"], values: {} },
			{ name: "Broadcast boxes", tags: ["pro"], values: { style: "box", font: "Bebas Neue", fontsize: 34, livetext: "ON AIR" } },
			{ name: "Minimal dots", tags: ["simple"], values: { style: "minimal", font: "Inter", fontsize: 22 } }
		],
		css: [
			".st{display:flex;align-items:center;}",
			".st-b{display:none;align-items:center;margin:0 .2em;padding:.18em .6em;font-weight:700;letter-spacing:.08em;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.3);}",
			".st-b.on{display:inline-flex;animation:st-in .4s cubic-bezier(.3,1.5,.5,1);}",
			"@keyframes st-in{from{transform:scale(.5);opacity:0}to{transform:none;opacity:1}}",
			".st-b i{width:.45em;height:.45em;border-radius:50%;background:currentColor;margin-right:.4em;animation:lt2-pulse 1.2s infinite;}",
			"@keyframes lt2-pulse{0%,100%{opacity:1}50%{opacity:.3}}",
			".st.pill .st-b{border-radius:999px;} .st.box .st-b{border-radius:3px;}",
			".st.minimal .st-b{background:none !important;box-shadow:none;text-shadow:0 1px 4px rgba(0,0,0,.6);} .st.minimal .st-b i{background:var(--dot);}",
			".st-b.flash{display:inline-flex;animation:st-flash 2.4s ease forwards;}",
			"@keyframes st-flash{0%{transform:scale(.5);opacity:0}15%{transform:scale(1.08);opacity:1}80%{opacity:1}100%{opacity:0}}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var wrap = document.createElement("div");
			wrap.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;padding:0 10px;justify-content:" + c.align + ";";
			var el = document.createElement("div");
			el.className = "st " + c.style;
			el.style.cssText = "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;";
			function badge(text, color, cls) {
				return '<span class="st-b ' + cls + '" style="background:' + SSO.color(color) + ";--dot:" + SSO.color(color) + '"><i></i>' + esc(text) + "</span>";
			}
			el.innerHTML = badge(c.livetext, c.livecolor, "live") + badge(c.rectext, c.reccolor, "rec") + badge(c.replaytext, "2f7d32", "replay") +
				(c.offtext ? '<span class="st-b off" style="background:rgba(0,0,0,.55);--dot:#888"><i style="animation:none;opacity:.5"></i>' + esc(c.offtext) + "</span>" : "");
			wrap.appendChild(el);
			root.appendChild(wrap);
			var state = { live: false, rec: false };
			function set(name, on) {
				state[name] = on;
				var b = el.querySelector("." + name);
				if (b) { b.className = "st-b " + name + (on && (name === "live" ? c.showlive : c.showrec) ? " on" : ""); }
				var off = el.querySelector(".off");
				if (off) { off.className = "st-b off" + (!state.live && !state.rec ? " on" : ""); }
			}
			if (ctx && ctx.preview) { set("live", true); set("rec", true); }
			else { set("live", false); }
			SSO.obs.status(function (st) { if (st) { set("live", !!st.streaming); set("rec", !!st.recording); } });
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStarted", function () { set("live", true); }));
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStopped", function () { set("live", false); }));
			SSO.onCleanup(root, SSO.obs.on("obsRecordingStarted", function () { set("rec", true); }));
			SSO.onCleanup(root, SSO.obs.on("obsRecordingStopped", function () { set("rec", false); }));
			SSO.onCleanup(root, SSO.obs.on("obsReplaybufferSaved", function () {
				if (!c.showreplay) { return; }
				var b = el.querySelector(".replay");
				b.className = "st-b replay";
				void b.offsetWidth;
				b.className = "st-b replay flash";
			}));
		}
	});

	// ---------------------------------------------------------------- scene name card
	SSO.register({
		id: "scenename",
		name: "Scene name card",
		category: "obs",
		description: "Pops up the name of the scene you just switched to (or your own text for it) for a few seconds.",
		size: [800, 160],
		fields: [
			{ key: "names", label: "Rename scenes (Scene name|Shown text, one per line)", type: "textarea", group: "Content", default: "", help: "Scenes not listed show their real OBS name." },
			{ key: "prefix", label: "Small text above", type: "text", group: "Content", default: "Now" },
			{ key: "stay", label: "Show for (seconds, 0 = keep showing)", type: "number", group: "Content", default: 5, min: 0, max: 600, step: 0.5 },
			{ key: "onload", label: "Show the current scene when it loads", type: "bool", group: "Content", default: true },
			{ key: "anim", label: "Animation", type: "select", group: "Style", default: "slide", options: [["slide", "Slide up"], ["wipe", "Wipe"], ["pop", "Pop"], ["fade", "Fade"]] }
		].concat(SSO.fxFields("Style")).concat(lookFields({ fontsize: 54, font: "Bebas Neue" })),
		presets: [
			{ name: "Clean card", tags: ["simple", "pro"], values: {} },
			{ name: "Neon sign", tags: ["cyber"], values: { fx: "neon", fx1: "ff3ec8", fx3: "7a00ff", bgopacity: 0, font: "Monoton", fontsize: 60 } },
			{ name: "Game title", tags: ["gaming"], values: { fx: "retro", fx1: "ff2d55", fx2: "ffe600", fx3: "6b00ff", bgopacity: 0, font: "Bungee", anim: "pop", prefix: "Level" } }
		],
		css: [
			".sn{display:inline-flex;flex-direction:column;align-items:center;line-height:1.05;white-space:nowrap;transition:transform .6s cubic-bezier(.2,.9,.2,1),opacity .5s,clip-path .7s cubic-bezier(.6,0,.2,1);}",
			".sn-pre{font-size:.32em;letter-spacing:.2em;text-transform:uppercase;opacity:.8;margin-bottom:.15em;}",
			".sn.a-slide.out{transform:translateY(60%);opacity:0;} .sn.a-pop.out{transform:scale(.3);opacity:0;} .sn.a-fade.out{opacity:0;}",
			".sn.a-wipe{clip-path:inset(0 0 0 0);} .sn.a-wipe.out{clip-path:inset(0 100% 0 0);}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var el = box(root, c, "sn a-" + c.anim + " out");
			el.innerHTML = (c.prefix ? '<span class="sn-pre">' + esc(c.prefix) + "</span>" : "") + '<span class="sn-name"></span>';
			var name = el.querySelector(".sn-name");
			var map = {};
			SSO.lines(c.names).forEach(function (l) { var b = l.split("|"); if (b[1]) { map[b[0].trim().toLowerCase()] = b[1].trim(); } });
			var hideT, showT, alive = true;
			SSO.onCleanup(root, function () { alive = false; clearTimeout(hideT); clearTimeout(showT); });
			function show(scene) {
				if (!alive) { return; }
				clearTimeout(showT);
				var text = map[String(scene).toLowerCase()] || scene;
				el.className = "sn a-" + c.anim + " out";
				showT = setTimeout(function () {
					name.className = "sn-name";
					name.textContent = text;
					if (c.fx) { SSO.applyFX(name, c.fx, c.fx1, c.fx2, c.fx3); }
					el.className = "sn a-" + c.anim;
				}, 250);
				clearTimeout(hideT);
				if (c.stay > 0) { hideT = setTimeout(function () { el.className = "sn a-" + c.anim + " out"; }, c.stay * 1000 + 250); }
			}
			SSO.onCleanup(root, SSO.obs.on("obsSceneChanged", function (d) { if (d && d.name) { show(d.name); } }));
			if (ctx && ctx.preview) {
				var demo = ["Just Chatting", "Gameplay", "Be Right Back"];
				var i = 0;
				show(demo[0]);
				setInterval(function () { i = (i + 1) % demo.length; show(demo[i]); }, Math.max(4, c.stay + 1.5) * 1000);
			} else if (c.onload) {
				SSO.obs.scene(function (sc) { if (sc && sc.name) { show(sc.name); } });
			}
		}
	});

	// ---------------------------------------------------------------- growth over the stream
	var GROW = {
		grass: { label: "Grass", colors: ["#4e8f2f", "#5fa83a", "#7fd34e", "#3f7a26"] },
		meadow: { label: "Wildflower meadow", colors: ["#4e8f2f", "#5fa83a", "#7fd34e"], flowers: ["#ff6b9a", "#ffd166", "#ffffff", "#b388ff", "#ff8c42"] },
		weeds: { label: "Dandelions & weeds", colors: ["#6b8e23", "#7a9a2e", "#556b2f"], flowers: ["#ffd400"], puffs: true },
		vines: { label: "Vines up the sides", colors: ["#2f7d32", "#3f9a3f", "#256628"], vines: true },
		mushrooms: { label: "Mushrooms & moss", colors: ["#5d7a3a", "#6f8f45"], shrooms: ["#e53935", "#c98b5a", "#f4e3c1"] },
		crystals: { label: "Glowing crystals", colors: ["#00e5ff", "#b388ff", "#ff3ec8"], crystals: true },
		snow: { label: "Snow piling up", snow: true }
	};

	SSO.register({
		id: "growth",
		name: "Grows during the stream",
		category: "obs",
		description: "Grass, flowers, weeds, vines, mushrooms, crystals or snow slowly build up along the bottom over hours of streaming.",
		size: [1280, 260],
		sizeFor: function (c, thumb) { return thumb ? [900, 240] : [1280, Math.round(c.height * 1.4)]; },
		fields: [
			{ key: "kind", label: "What grows", type: "select", group: "Growth", default: "meadow", options: Object.keys(GROW).map(function (k) { return [k, GROW[k].label]; }) },
			{ key: "hours", label: "Hours until fully grown", type: "number", group: "Growth", default: 4, min: 0.1, max: 72, step: 0.1 },
			{ key: "height", label: "Maximum height", type: "range", group: "Growth", default: 160, min: 30, max: 800, step: 5 },
			{ key: "density", label: "Density", type: "range", group: "Growth", default: 1, min: 0.2, max: 3, step: 0.1 },
			{ key: "start", label: "Start at (% grown)", type: "range", group: "Growth", default: 0, min: 0, max: 100, step: 1 },
			{ key: "gap", label: "Start over if the stream was off for more than (minutes)", type: "number", group: "Growth", default: 60, min: 1, max: 2880, step: 1 },
			{ key: "sway", label: "Sway in the breeze", type: "bool", group: "Growth", default: true },
			{ key: "key", label: "Garden name (separate gardens grow separately)", type: "text", group: "Growth", default: "garden" }
		],
		presets: [
			{ name: "Wildflowers", tags: ["cozy", "cute"], values: {} },
			{ name: "Grass", tags: ["simple", "cozy"], values: { kind: "grass" } },
			{ name: "Dandelions", tags: ["cozy"], values: { kind: "weeds" } },
			{ name: "Creeping vines", tags: ["spooky", "cozy"], values: { kind: "vines", height: 500 } },
			{ name: "Mushroom patch", tags: ["cozy", "cute"], values: { kind: "mushrooms" } },
			{ name: "Crystal cave", tags: ["cyber", "gaming"], values: { kind: "crystals", height: 180 } },
			{ name: "Snow day", tags: ["cozy"], values: { kind: "snow", height: 90 } }
		],
		css: [
			".gr{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;}",
			".gr svg{position:absolute;left:0;bottom:0;width:100%;height:100%;overflow:visible;}",
			".gr .sw{transform-box:fill-box;transform-origin:50% 100%;animation:gr-sway 5s ease-in-out infinite;}",
			"@keyframes gr-sway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}",
			".gr .glow{filter:drop-shadow(0 0 6px currentColor);}",
			".gr-flake{position:absolute;top:-10px;width:6px;height:6px;border-radius:50%;background:#fff;opacity:.9;animation:gr-fall linear infinite;}",
			"@keyframes gr-fall{to{transform:translate(30px,105vh)}}"
		].join("\n"),
		render: function (root, c, ctx) {
			var g = GROW[c.kind] || GROW.grass;
			var el = document.createElement("div");
			el.className = "gr";
			root.appendChild(el);
			var preview = ctx && ctx.preview;
			var session = SSO.session("grow:" + c.key, c.gap, { preview: preview, reset: ctx && ctx.params && ctx.params.has("reset") });
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStarted", function () { session.resume(); }));
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStopped", function () { session.stopped(); }));
			var rnd = SSO.seeded(c.kind + c.key);
			var W = el.clientWidth || window.innerWidth;
			var H = el.clientHeight || window.innerHeight;
			var count = Math.round(W / 9 * c.density);
			var items = [];
			for (var i = 0; i < count; i++) {
				items.push({ x: rnd() * W, h: (0.35 + rnd() * 0.65) * c.height, d: rnd() * 0.55, col: g.colors ? g.colors[Math.floor(rnd() * g.colors.length)] : "#fff", r: rnd(), w: 3 + rnd() * 5 });
			}
			if (g.snow) {
				for (var f = 0; f < 40; f++) {
					var fl = document.createElement("div");
					fl.className = "gr-flake";
					var sz = 2 + rnd() * 5;
					fl.style.cssText += "left:" + (rnd() * 100) + "%;width:" + sz + "px;height:" + sz + "px;animation-duration:" + (8 + rnd() * 10) + "s;animation-delay:-" + (rnd() * 18) + "s;";
					el.appendChild(fl);
				}
			}
			function grow(p) {
				var svg = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none">';
				if (g.snow) {
					var pts = "M0 " + H;
					for (var x = 0; x <= W; x += 40) {
						var bump = Math.sin(x / 90 + 1) * 0.18 + Math.sin(x / 37) * 0.08 + 0.75;
						pts += " L" + x + " " + (H - c.height * p * bump).toFixed(1);
					}
					svg += '<path d="' + pts + " L" + W + " " + H + ' Z" fill="#f4f8ff" style="filter:drop-shadow(0 -2px 3px rgba(150,180,220,.6))"/>';
				}
				items.forEach(function (it, idx) {
					var k = SSO.clamp((p - it.d) / (1 - it.d), 0, 1);
					if (k <= 0 || g.snow) { return; }
					var h = it.h * k;
					var sway = c.sway ? ' class="sw" style="animation-delay:-' + (it.r * 5).toFixed(2) + 's"' : "";
					if (g.vines) {
						if (idx > 16) { return; }
						var side = idx % 2 ? W - 6 : 6;
						var vh = Math.min(H, it.h * 2.2) * k;
						var d = "M" + side + " " + H;
						for (var y = 0; y < vh; y += 30) { d += " q" + (idx % 2 ? -1 : 1) * (10 + it.r * 18) + " -15 0 -30"; }
						svg += '<path d="' + d + '" stroke="' + it.col + '" stroke-width="3" fill="none"/>';
						for (var ly = 20; ly < vh; ly += 34) {
							var lx = side + (idx % 2 ? -1 : 1) * (8 + (ly % 3) * 4);
							svg += '<ellipse cx="' + lx + '" cy="' + (H - ly) + '" rx="8" ry="4.5" fill="' + it.col + '" transform="rotate(' + (idx % 2 ? 30 : -30) + " " + lx + " " + (H - ly) + ')"/>';
						}
						return;
					}
					if (g.crystals) {
						if (it.r > 0.35) { return; }
						var cw = it.w * 3, ch = h * 0.8;
						svg += '<g class="glow" style="color:' + it.col + '"><path d="M' + (it.x - cw / 2) + " " + H + " L" + (it.x - cw / 3) + " " + (H - ch * 0.8) + " L" + it.x + " " + (H - ch) + " L" + (it.x + cw / 3) + " " + (H - ch * 0.75) + " L" + (it.x + cw / 2) + " " + H + 'Z" fill="' + it.col + '" opacity=".75"/><path d="M' + it.x + " " + H + " L" + it.x + " " + (H - ch) + '" stroke="#fff" stroke-opacity=".5"/></g>';
						return;
					}
					if (g.shrooms && it.r < 0.18) {
						var sc = g.shrooms[idx % g.shrooms.length];
						var mh = Math.min(h, 60) * 0.7, mw = 10 + it.w * 3;
						svg += '<g transform="translate(' + it.x + " " + H + ") scale(" + k + ')"><rect x="-3" y="' + (-mh) + '" width="6" height="' + mh + '" rx="3" fill="#f4ecdc"/><path d="M' + (-mw) + " " + (-mh + 2) + " Q0 " + (-mh - mw * 1.3) + " " + mw + " " + (-mh + 2) + 'Z" fill="' + sc + '"/>' +
							(sc === "#e53935" ? '<circle cx="-4" cy="' + (-mh - 6) + '" r="2" fill="#fff"/><circle cx="4" cy="' + (-mh - 9) + '" r="1.6" fill="#fff"/>' : "") + "</g>";
						return;
					}
					// blade of grass
					var bx = it.x, bend = (it.r - 0.5) * 18;
					svg += "<g" + sway + '><path d="M' + (bx - it.w / 2) + " " + H + " Q" + (bx + bend * 0.4) + " " + (H - h * 0.6) + " " + (bx + bend) + " " + (H - h) + " Q" + (bx + bend * 0.3 + 1) + " " + (H - h * 0.55) + " " + (bx + it.w / 2) + " " + H + 'Z" fill="' + it.col + '"/>';
					if (g.flowers && it.r > 0.78 && k > 0.6) {
						var fc = g.flowers[idx % g.flowers.length];
						var fx = bx + bend, fy = H - h, fr = 4 + it.w;
						var bloom = SSO.clamp((k - 0.6) / 0.3, 0, 1);
						if (g.puffs && p > 0.8 && it.r > 0.88) {
							svg += '<circle cx="' + fx + '" cy="' + fy + '" r="' + (fr * 1.4 * bloom) + '" fill="rgba(255,255,255,.75)" stroke="#fff" stroke-dasharray="1 2"/>';
						} else {
							svg += '<g transform="translate(' + fx + " " + fy + ") scale(" + bloom + ')">';
							for (var pt = 0; pt < 5; pt++) { svg += '<ellipse cx="0" cy="' + (-fr * 0.7) + '" rx="' + (fr * 0.45) + '" ry="' + (fr * 0.75) + '" fill="' + fc + '" transform="rotate(' + (pt * 72) + ')"/>'; }
							svg += '<circle r="' + (fr * 0.4) + '" fill="' + (fc === "#ffd166" || fc === "#ffd400" ? "#e07a00" : "#ffd400") + '"/></g>';
						}
					}
					svg += "</g>";
				});
				el.querySelector("svg") ? el.removeChild(el.querySelector("svg")) : null;
				el.insertAdjacentHTML("afterbegin", svg + "</svg>");
			}
			function progress() {
				var p = (Date.now() - session.start()) / (c.hours * 3600000) + c.start / 100;
				if (preview) { p = (Date.now() / 12000) % 1.15; }
				return SSO.clamp(p, 0, 1);
			}
			grow(progress());
			setInterval(function () { grow(progress()); }, preview ? 400 : 20000);
		}
	});

	// ---------------------------------------------------------------- slow ambient colour
	var PALETTES = {
		rainbow: ["#ff3b3b", "#ffb03b", "#ffee3b", "#3bff6b", "#3bd4ff", "#8a3bff", "#ff3bd4"],
		sunset: ["#ff6b6b", "#ffa94d", "#ffd43b", "#f783ac", "#9775fa"],
		ocean: ["#0b7285", "#1098ad", "#22b8cf", "#3bc9db", "#1864ab"],
		forest: ["#2b8a3e", "#5c940d", "#82c91e", "#087f5b", "#0b7285"],
		vapor: ["#ff71ce", "#01cdfe", "#05ffa1", "#b967ff", "#fffb96"],
		ember: ["#ff2a00", "#ff6a00", "#ffb000", "#c2185b"],
		mono: ["#ffffff", "#9aa3b2"]
	};
	function mix(a, b, t) {
		var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
		var r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
		var g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
		var bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
		return "rgb(" + r + "," + g + "," + bl + ")";
	}
	function paletteAt(list, t) {
		var n = list.length;
		var f = (t % 1) * n;
		var i = Math.floor(f);
		return mix(list[i % n], list[(i + 1) % n], f - i);
	}
	SSO.register({
		id: "ambient",
		name: "Slow colour drift",
		category: "obs",
		description: "A glow or tint that changes colour very slowly over minutes or hours. Based on the clock, so it never jumps when the source reloads.",
		size: [1280, 720],
		sizeFor: function (c, thumb) { return thumb ? [960, 540] : [1920, 1080]; },
		fields: [
			{ key: "style", label: "Style", type: "select", group: "Look", default: "edges", options: [["edges", "Glow around the edges"], ["corners", "Soft corner lights"], ["bottom", "Glow along the bottom"], ["wash", "Light tint over everything"], ["frame", "Thin frame line"], ["sky", "Real sky colour for this time of day"]] },
			{ key: "palette", label: "Colours", type: "select", group: "Look", default: "sunset", options: Object.keys(PALETTES).map(function (k) { return [k, k.charAt(0).toUpperCase() + k.slice(1)]; }) },
			{ key: "minutes", label: "Minutes for one full colour cycle", type: "number", group: "Look", default: 30, min: 0.5, max: 1440, step: 0.5 },
			{ key: "strength", label: "Strength", type: "range", group: "Look", default: 0.5, min: 0.05, max: 1, step: 0.05 },
			{ key: "size", label: "Glow size", type: "range", group: "Look", default: 160, min: 1, max: 800, step: 1 }
		],
		presets: [
			{ name: "Sunset edges", tags: ["cozy", "simple"], values: {} },
			{ name: "Vaporwave corners", tags: ["retro", "cyber"], values: { style: "corners", palette: "vapor", minutes: 10, strength: 0.6 } },
			{ name: "Ocean floor glow", tags: ["cozy"], values: { style: "bottom", palette: "ocean", minutes: 20 } },
			{ name: "Rainbow frame", tags: ["gaming", "cyber"], values: { style: "frame", palette: "rainbow", minutes: 2, strength: 1, size: 6 } },
			{ name: "Real sky", tags: ["cozy"], values: { style: "sky", strength: 0.35 } }
		],
		css: ".amb{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;transition:background 2s linear,box-shadow 2s linear;}",
		render: function (root, c, ctx) {
			var el = document.createElement("div");
			el.className = "amb";
			root.appendChild(el);
			var list = PALETTES[c.palette] || PALETTES.sunset;
			var cycle = (ctx && ctx.preview ? 0.2 : c.minutes) * 60000;
			function skyColor() {
				var d = new Date();
				var h = d.getHours() + d.getMinutes() / 60;
				var stops = [[0, "#0b1026"], [5, "#1c2350"], [6.5, "#ff9a76"], [8, "#87ceeb"], [12, "#5fb3f0"], [17, "#7fb8e8"], [18.8, "#ff8c5a"], [20, "#4a2c6b"], [21.5, "#141a3a"], [24, "#0b1026"]];
				for (var i = 0; i < stops.length - 1; i++) {
					if (h >= stops[i][0] && h <= stops[i + 1][0]) { return mix(stops[i][1], stops[i + 1][1], (h - stops[i][0]) / (stops[i + 1][0] - stops[i][0])); }
				}
				return stops[0][1];
			}
			function paint() {
				var t = Date.now() / cycle;
				var col = c.style === "sky" ? skyColor() : paletteAt(list, t);
				var col2 = c.style === "sky" ? col : paletteAt(list, t + 0.35);
				var a = c.strength;
				var rgba = function (rgb, alpha) { return rgb.replace("rgb(", "rgba(").replace(")", "," + alpha + ")"); };
				var s = c.size;
				if (c.style === "edges") { el.style.boxShadow = "inset 0 0 " + s + "px " + Math.round(s / 3) + "px " + rgba(col, a); el.style.background = ""; }
				else if (c.style === "corners") { el.style.background = "radial-gradient(circle at 0 0," + rgba(col, a) + ",transparent " + s * 2 + "px),radial-gradient(circle at 100% 100%," + rgba(col2, a) + ",transparent " + s * 2 + "px)"; }
				else if (c.style === "bottom") { el.style.background = "linear-gradient(0deg," + rgba(col, a) + ",transparent " + s + "px)"; }
				else if (c.style === "frame") { el.style.boxShadow = "inset 0 0 0 " + Math.max(1, Math.round(s / 2)) + "px " + rgba(col, a) + ",inset 0 0 " + s * 2 + "px " + rgba(col, a * 0.5); el.style.background = ""; }
				else { el.style.background = rgba(col, a * (c.style === "sky" ? 0.6 : 0.35)); }
			}
			paint();
			setInterval(paint, ctx && ctx.preview ? 300 : 2000);
		}
	});

	// ================================================================ more things OBS drives by itself
	function words(value) { return String(value || "").split(",").map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean); }
	function sceneHas(list, name) {
		var n = String(name || "").toLowerCase();
		return list.some(function (k) { return n.indexOf(k) !== -1; });
	}
	function panel(root, c, cls) {
		var el = box(root, c, cls);
		if (c.bgopacity > 0) { el.style.padding = ".7em .9em"; }
		return el;
	}

	// ---------------------------------------------------------------- BRB / scene timer
	SSO.register({
		id: "scenetimer",
		name: "BRB timer (starts itself)",
		category: "obs",
		description: "A timer that starts by itself when you switch to your BRB scene, or any scene you choose. Counts how long you have been away, or counts down to when you are back. Nothing to press.",
		size: [560, 150],
		fields: [
			{ key: "when", label: "Runs in scenes whose name contains (comma separated, blank = every scene)", type: "text", group: "Content", default: "brb, be right back, break, away, afk", help: "It restarts each time you switch to one of these scenes. Outside OBS it simply starts when the page loads." },
			{ key: "mode", label: "Timer", type: "select", group: "Content", default: "up", options: [["up", "Count up (Away for 02:31)"], ["down", "Count down (Back in 04:59)"]] },
			{ key: "minutes", label: "Count down from (minutes)", type: "number", group: "Content", default: 5, min: 0.1, max: 600, step: 0.5, show: { mode: "down" } },
			{ key: "label", label: "Label while counting up", type: "text", group: "Content", default: "Away for", show: { mode: "up" } },
			{ key: "labeldown", label: "Label while counting down", type: "text", group: "Content", default: "Back in", show: { mode: "down" } },
			{ key: "donetext", label: "Text when the countdown runs out", type: "text", group: "Content", default: "Back any second…", show: { mode: "down" } },
			{ key: "hide", label: "Hide in other scenes", type: "bool", group: "Content", default: true },
			{ key: "stack", label: "Label above the time", type: "bool", group: "Style", default: false }
		].concat(lookFields({ fontsize: 44, font: "Bebas Neue", accent: "ffd23f" }), SSO.pictureFields(.5)),
		presets: [
			{ name: "Away for…", tags: ["simple", "pro"], values: {} },
			{ name: "Back in 5", tags: ["simple", "pro"], values: { mode: "down", minutes: 5, font: "Oswald", fontsize: 40 } },
			{ name: "Cozy break", tags: ["cozy", "cute"], values: { label: "tea break", stack: true, font: "Kalam", fontsize: 46, bg: "3b2a20", bgopacity: 0.8, fg: "fff3dc", accent: "f5b971", radius: 22 } },
			{ name: "Arcade continue?", tags: ["gaming", "retro"], values: { mode: "down", minutes: 3, labeldown: "Continue in", donetext: "Insert coin", stack: true, font: "Press Start 2P", fontsize: 26, bgopacity: 0, accent: "ff2d55", fg: "ffe600" } },
			{ name: "Neon pause", tags: ["cyber"], values: { label: "Paused", stack: true, font: "Orbitron", fontsize: 40, bg: "0a0018", bgopacity: 0.7, fg: "8ef9ff", accent: "ff3ec8", radius: 4 } }
		],
		css: [
			".sct{display:inline-flex;align-items:baseline;white-space:nowrap;font-weight:700;font-variant-numeric:tabular-nums;transition:opacity .5s,transform .5s cubic-bezier(.2,.9,.2,1);}",
			".sct.stack{flex-direction:column;align-items:center;line-height:1.1;}",
			".sct-label{font-size:.5em;letter-spacing:.12em;text-transform:uppercase;margin-right:.6em;}",
			".sct.stack .sct-label{margin:0 0 .2em;}",
			".sct.off{opacity:0;transform:translateY(30%);}",
			".sct.done .sct-time{animation:sct-pulse 1.6s ease-in-out infinite;}",
			"@keyframes sct-pulse{0%,100%{opacity:1}50%{opacity:.5}}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var base = "sct" + (c.stack ? " stack" : ""), el = box(root, c, base);
			el.innerHTML = '<span class="sct-label" style="color:' + SSO.color(c.accent) + '"></span><span class="sct-time"></span>';
			SSO.addTimerPicture(el, c);
			var label = el.querySelector(".sct-label"), time = el.querySelector(".sct-time");
			var keys = words(c.when), preview = ctx && ctx.preview, alive = true, since = Date.now(), frozen = 0;
			var on = !SSO.obs.available() || !keys.length || preview;
			SSO.onCleanup(root, function () { alive = false; });
			function scene(name) {
				var match = !keys.length || sceneHas(keys, name);
				if (match) { since = Date.now(); on = true; }
				else if (on) { frozen = Date.now() - since; on = false; }
				tick();
			}
			function tick() {
				if (!alive) { return; }
				var ms = on ? Date.now() - since : frozen, left;
				if (c.mode === "down") {
					left = c.minutes * 60000 - (preview ? ms % 12000 * (c.minutes * 60000 / 9000) : ms);
					if (on && left <= 0 && !el.classList.contains("done") && window.SSNSound) SSNSound.cue("time");
					if (left <= 0) { label.textContent = ""; time.textContent = c.donetext; }
					else { label.textContent = c.labeldown; time.textContent = SSO.formatDuration(left, { ceil: true }); }
				} else { label.textContent = c.label; time.textContent = SSO.formatDuration(preview ? ms + 151000 : ms); }
				label.style.display = label.textContent ? "" : "none";
				el.className = base + (!on && c.hide ? " off" : "") + (c.mode === "down" && left <= 0 ? " done" : "");
			}
			SSO.onCleanup(root, SSO.obs.on("obsSceneChanged", function (d) { if (d && d.name) { scene(d.name); } }));
			// A source that only lives in the BRB scene starts over each time that scene comes up.
			SSO.onCleanup(root, SSO.obs.on("obsSourceVisibleChanged", function (d) { if (d && d.visible && on) { since = Date.now(); tick(); } }));
			if (SSO.obs.available() && keys.length && !preview) { on = false; SSO.obs.scene(function (sc) { if (alive && sc && sc.name) { scene(sc.name); } }); }
			tick();
			setInterval(tick, 250);
		}
	});

	// ---------------------------------------------------------------- show rundown
	SSO.register({
		id: "rundown",
		name: "Show rundown",
		category: "obs",
		description: "Your running order for the stream. The part you are on lights up by itself as you change scenes, finished parts get ticked off, and it shows how long you have been on the current one.",
		size: [420, 330],
		sizeFor: function (c) {
			var lines = SSO.lines(c.items), n = Math.max(1, lines.length);
			if (c.layout === "cuedesk") return [Math.round(c.fontsize * 20 + 24), Math.round(c.fontsize * (n * 2.04 + (c.title ? 3.4 : 1.6)) + 12)];
			// A row is as wide as its words (about 0.62 of the font size per letter), plus a tick and a gap for every part and
			// room for the clock on the one in progress. Counting parts alone left the last one cut off.
			var letters = lines.reduce(function (sum, line) { return sum + String(line).split("|")[0].trim().length; }, 0);
			return c.layout === "row" ? [Math.min(1900, Math.round(c.fontsize * (letters * 0.62 + n * 2.7 + 5) + 60)), Math.round(c.fontsize * (c.title ? 5.2 : 3.4))] : [Math.round(c.fontsize * 17), Math.round(c.fontsize * (n * 1.95 + (c.title ? 3.2 : 1.6)))];
		},
		fields: [
			{ key: "title", label: "Title (blank = none)", type: "text", group: "Content", default: "Today's show" },
			{ key: "items", label: "Parts of the show (Name|scene name contains, one per line)", type: "textarea", group: "Content", default: "Starting soon|start\nJust chatting|chat\nGameplay|game\nBe right back|brb, be right back, break\nEnding|end", help: "A part lights up when the OBS scene name contains its keyword (several keywords: separate with commas). Leave the keyword off to match the part's own name." },
			{ key: "ticks", label: "Tick off finished parts", type: "bool", group: "Content", default: true },
			{ key: "showtime", label: "Show the time on the current part", type: "bool", group: "Content", default: true },
			{ key: "layout", label: "Layout", type: "select", group: "Style", default: "list", options: [["list", "List"], ["row", "Row along the screen"], ["cuedesk", "Cue Desk"]] },
			{ key: "dim", label: "Brightness of the other parts", type: "range", group: "Style", default: 0.6, min: 0.15, max: 1, step: 0.05 }
		].concat(lookFields({ fontsize: 22, font: "Inter", bgopacity: 0.6, accent: "ffd23f", radius: 14 })),
		presets: [
			{ name: "Today's show", tags: ["simple", "pro"], values: {} },
			{ name: "Progress row", tags: ["pro", "simple"], values: { layout: "row", title: "", fontsize: 20, radius: 40 } },
			{ name: "Podcast segments", tags: ["pro", "elegant"], values: { title: "Episode 42", items: "Cold open|intro\nNews|news\nInterview|guest, interview\nQ&A|q&a, questions\nOutro|outro, end", font: "Playfair Display", accent: "e8c37a", bg: "1a1410", bgopacity: 0.85 } },
			{ name: "Game night levels", tags: ["gaming", "retro"], values: { title: "Stage select", items: "Warm up|start\nRanked|ranked, game\nViewer games|viewer\nBoss fight|boss\nGG|end", font: "Press Start 2P", fontsize: 13, accent: "53fc18", bg: "000000", bgopacity: 0.8, radius: 2 } },
			{ name: "Cozy to-do", tags: ["cozy", "cute"], values: { title: "today's plan", font: "Kalam", fontsize: 26, accent: "f5b971", bg: "3b2a20", bgopacity: 0.8, fg: "fff3dc", radius: 22 } }
		],
		css: [
			".rd.cuedesk{position:relative;box-sizing:border-box;width:20em;max-width:100%;min-width:0;border:.075em solid #748681;box-shadow:inset 0 .08em 0 #ffffff3d,inset 0 -.14em 0 #0006;}.rd.cuedesk .rd-title{position:relative;display:flex;align-items:center;justify-content:space-between;gap:1em;margin:.1em 0 .55em;padding:.15em .12em .48em;border-bottom:2px solid currentColor;font-size:1.08em;font-weight:700;line-height:1;opacity:1;letter-spacing:.035em;overflow-wrap:anywhere;}.rd.cuedesk .rd-title:after{content:'';flex:0 0 2.4em;height:.54em;background:radial-gradient(circle,currentColor 0 .06em,transparent .075em) 0 0/.28em .25em;opacity:.68;}",
			".rd.cuedesk .rd-item{position:relative;box-sizing:border-box;min-height:1.82em;padding:.16em .36em .16em .2em;border-radius:.15em;white-space:normal;line-height:1.08;border-bottom:1px solid #93a19e66;transform:none;}.rd.cuedesk .rd-name{font-weight:600;overflow-wrap:anywhere;min-width:0;}.rd.cuedesk .rd-mark{box-sizing:border-box;width:2em;height:1.26em;margin-right:.55em;display:flex;align-items:center;justify-content:center;border-radius:.16em;box-shadow:inset 0 0 0 1px #a2aba8,inset 0 -.15em 0 #0003;font:700 .76em/1 Consolas,monospace;opacity:1;}.rd.cuedesk .rd-mark:before{content:attr(data-cue);}.rd.cuedesk .cur .rd-mark{animation:none;color:var(--rd-key-ink)!important;box-shadow:inset 0 .12em 0 #fff5,inset 0 -.14em 0 #0003!important;}.rd.cuedesk .done .rd-mark:before{content:none;}.rd.cuedesk .done .rd-mark:after{left:.78em;top:.24em;}.rd.cuedesk .cur .rd-name:before{content:'';display:inline-block;margin-right:.4em;border-left:.36em solid var(--rd-key);border-top:.25em solid transparent;border-bottom:.25em solid transparent;}.rd.cuedesk .rd-time{font:700 .84em/1 Consolas,monospace;opacity:1;margin-left:.5em;}.rd.cuedesk .rd-time:not(:empty){padding:.25em .34em;border:1px solid currentColor;border-radius:.15em;}",
			".rd.cuedesk .rd-item:not(.cur) .rd-mark{background:linear-gradient(160deg,#dddcc7,#9bab9f);color:#243933;border:1px solid #182c27;box-shadow:inset 0 .1em 0 #fff8,0 .07em .05em #071a16;}.rd.cuedesk .rd-time:not(:empty){background:#152621;color:var(--rd-key);border-color:#182d24;box-shadow:inset 0 .11em .19em #0008,0 1px 0 #c3cbb255;}.rd.cuedesk .rd-item.cur{box-shadow:inset .11em 0 0 var(--rd-key);}.rd.cuedesk .rd-item.cur .rd-mark{margin-left:.16em;margin-right:.39em;}",
			".rd{display:inline-block;text-align:left;min-width:11em;}",
			".rd-title{font-size:.7em;letter-spacing:.14em;text-transform:uppercase;opacity:.8;margin:0 .5em .5em;}",
			".rd-list{display:flex;flex-direction:column;}",
			".rd.row .rd-list{flex-direction:row;align-items:center;}",
			".rd-item{display:flex;align-items:center;padding:.32em .6em;border-radius:.5em;white-space:nowrap;transition:opacity .5s,background .5s,transform .5s cubic-bezier(.2,.9,.2,1);}",
			".rd.row .rd-item{margin-right:.3em;}",
			".rd-mark{position:relative;flex:none;width:.95em;height:.95em;margin-right:.6em;border-radius:50%;box-shadow:inset 0 0 0 .12em currentColor;opacity:.7;transition:background .4s,box-shadow .4s,opacity .4s;}",
			".rd-item.done .rd-mark:after{content:'';position:absolute;left:.3em;top:.12em;width:.24em;height:.5em;border:solid currentColor;border-width:0 .13em .13em 0;transform:rotate(45deg);}",
			".rd-item.done .rd-name{text-decoration:line-through;text-decoration-thickness:.07em;}",
			".rd-item.cur{font-weight:700;transform:scale(1.03);transform-origin:0 50%;opacity:1 !important;}",
			".rd-item.cur .rd-mark{opacity:1;animation:rd-pulse 1.8s ease-in-out infinite;}",
			"@keyframes rd-pulse{0%,100%{transform:scale(1)}50%{transform:scale(.72)}}",
			".rd-name{flex:1 1 auto;}",
			".rd-time{margin-left:.9em;font-size:.8em;font-variant-numeric:tabular-nums;opacity:.85;}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var el = panel(root, c, "rd" + (c.layout === "row" ? " row" : c.layout === "cuedesk" ? " cuedesk" : "")), preview = ctx && ctx.preview, alive = true;
			var accent = SSO.color(c.accent), key = "rundown:" + (c.title || "show");
			if (c.layout === "cuedesk") {
				el.style.setProperty("--rd-key", accent);
				el.style.setProperty("--rd-key-ink", SSO.kit.inkOn(accent));
			}
			var parts = SSO.lines(c.items).map(function (line) {
				var b = line.split("|"), name = b[0].trim();
				return { name: name, keys: words(b.length > 1 && b[1].trim() ? b.slice(1).join("|") : name) };
			}).filter(function (p) { return p.name; });
			el.innerHTML = (c.title ? '<div class="rd-title">' + esc(c.title) + "</div>" : "") + '<div class="rd-list">' + parts.map(function (p, i) {
				var cue = c.layout === "cuedesk" ? ' data-cue="' + SSO.pad(i + 1) + '"' : "";
				return '<div class="rd-item"><span class="rd-mark"' + cue + '></span><span class="rd-name">' + esc(p.name) + '</span><span class="rd-time"></span></div>';
			}).join("") + "</div>";
			var rows = el.querySelectorAll(".rd-item");
			if (c.layout === "cuedesk") {
				var unitsHigh = Math.max(1, rows.length) * 2.04 + (c.title ? 3.4 : 1.6);
				el.style.fontSize = "min(" + c.fontsize + "px,4.6vw," + 96 / unitsHigh + "vh)";
			}
			// Remembered for a few hours, so a source that reloads on every scene switch keeps its ticks.
			var st = { cur: -1, since: Date.now(), done: [], seen: 0 };
			if (!preview) { try { var saved = JSON.parse(SSO.store.get(key) || "null"); if (saved && Date.now() - saved.seen < 4 * 3600000 && saved.n === parts.length) { st = saved; } } catch (e) {} }
			SSO.onCleanup(root, function () { alive = false; });
			function save() { if (!preview) { st.seen = Date.now(); st.n = parts.length; SSO.store.set(key, JSON.stringify(st)); } }
			function paint() {
				var i, row, cur;
				for (i = 0; i < rows.length; i++) {
					row = rows[i]; cur = i === st.cur;
					row.className = "rd-item" + (cur ? " cur" : "") + (!cur && c.ticks && st.done.indexOf(i) !== -1 ? " done" : "");
					row.style.opacity = cur ? "1" : String(c.dim);
					row.style.background = cur ? SSO.rgba(c.accent, 0.2) : "";
					row.querySelector(".rd-mark").style.cssText = cur ? "background:" + accent + ";box-shadow:none;color:" + accent : "";
					row.querySelector(".rd-time").textContent = cur && c.showtime ? SSO.formatDuration(Date.now() - st.since) : "";
				}
			}
			function go(i) {
				if (i === st.cur) { return; }
				if (st.cur !== -1 && st.done.indexOf(st.cur) === -1) { st.done.push(st.cur); }
				st.cur = i; st.since = Date.now();
				save(); paint();
			}
			function scene(name) {
				for (var i = 0; i < parts.length; i++) { if (sceneHas(parts[i].keys, name)) { go(i); return; } }
				go(-1);
			}
			SSO.onCleanup(root, SSO.obs.on("obsSceneChanged", function (d) { if (d && d.name) { scene(d.name); } }));
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStarted", function () { st.done = []; save(); paint(); }));
			if (preview) {
				var at = 1; st.cur = 1; st.done = [0];
				setInterval(function () { at = (at + 1) % parts.length; if (!at) { st.done = []; st.cur = -1; } go(at); }, 2600);
			} else { SSO.obs.scene(function (sc) { if (alive && sc && sc.name) { scene(sc.name); } }); }
			paint();
			var beat = 0;
			setInterval(function () {
				if (!alive) { return; }
				var time = c.showtime && el.querySelector(".rd-item.cur .rd-time");
				if (time) {
					var elapsed = SSO.formatDuration(Date.now() - st.since);
					if (time.textContent !== elapsed) { time.textContent = elapsed; }
				}
				if (++beat % 15 === 0) { save(); }
			}, 1000);
		}
	});

	// ---------------------------------------------------------------- stream recap
	function shortTime(ms) {
		var p = SSO.splitDuration(ms), h = p.d * 24 + p.h;
		return h ? h + "h " + SSO.pad(p.m) + "m" : p.m ? p.m + "m " + SSO.pad(p.s) + "s" : p.s + "s";
	}
	SSO.register({
		id: "recap",
		name: "Stream recap card",
		category: "obs",
		description: "An end card that fills itself in from OBS: how long you were live, how many scene changes and saved replays, and the scene you spent the most time in. It appears on your ending scene or when the stream stops.",
		size: [640, 380],
		fields: [
			{ key: "title", label: "Title", type: "text", group: "Content", default: "Thanks for watching!" },
			{ key: "show", label: "Show it", type: "select", group: "Content", default: "end", options: [["end", "On my ending scene, and when the stream stops"], ["always", "All the time"]] },
			{ key: "when", label: "Ending scenes: name contains (comma separated)", type: "text", group: "Content", default: "end, outro, bye, thanks, credits", show: { show: "end" } },
			{ key: "live", label: "Time live", type: "bool", group: "Content", default: true },
			{ key: "changes", label: "Scene changes", type: "bool", group: "Content", default: true },
			{ key: "clips", label: "Replays saved", type: "bool", group: "Content", default: true },
			{ key: "top", label: "Scene you spent the most time in", type: "bool", group: "Content", default: true },
			{ key: "footer", label: "Small text at the bottom", type: "text", group: "Content", default: "See you next time" },
			{ key: "gap", label: "Treat as the same stream if it comes back within (minutes)", type: "number", group: "Content", default: 30, min: 1, max: 1440, step: 1 },
			{ key: "key", label: "Recap name (use different names for separate recaps)", type: "text", group: "Content", default: "main" }
		].concat(SSO.fxFields("Style")).concat(lookFields({ fontsize: 24, font: "Poppins", bgopacity: 0.78, accent: "ffd23f", radius: 20 })),
		presets: [
			{ name: "Thanks for watching", tags: ["simple", "pro"], values: {} },
			{ name: "GG stats", tags: ["gaming"], values: { title: "GG!", fx: "retro", fx1: "ff2d55", fx2: "ffe600", fx3: "6b00ff", font: "Bungee", bgopacity: 0.6, accent: "53fc18", footer: "Same time tomorrow" } },
			{ name: "Cozy goodnight", tags: ["cozy", "cute"], values: { title: "goodnight, chat", font: "Kalam", fontsize: 28, bg: "3b2a20", fg: "fff3dc", accent: "f5b971", radius: 28, footer: "thanks for hanging out" } },
			{ name: "Broadcast sign-off", tags: ["pro", "elegant"], values: { title: "That's the show", font: "Playfair Display", bg: "0f1720", bgopacity: 0.9, accent: "e8c37a", radius: 6 } },
			{ name: "Neon outro", tags: ["cyber"], values: { title: "Stream over", fx: "neon", fx1: "ff3ec8", fx3: "7a00ff", font: "Orbitron", bg: "0a0018", bgopacity: 0.8, fg: "d8fbff", accent: "8ef9ff", radius: 4 } }
		],
		css: [
			".rc{display:inline-block;text-align:center;transition:opacity .7s,transform .7s cubic-bezier(.2,.9,.2,1);}",
			".rc.off{opacity:0;transform:translateY(8%) scale(.96);}",
			".rc-title{font-size:1.7em;font-weight:800;line-height:1.1;margin-bottom:.55em;}",
			".rc-grid{display:flex;justify-content:center;flex-wrap:wrap;}",
			".rc-stat{margin:0 .8em .5em;min-width:4.6em;}",
			".rc-val{font-size:1.75em;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap;}",
			".rc-val.word{font-size:1.2em;line-height:1.6;max-width:9em;overflow:hidden;text-overflow:ellipsis;}",
			".rc-lab{font-size:.62em;letter-spacing:.12em;text-transform:uppercase;opacity:.8;white-space:nowrap;}",
			".rc-foot{margin-top:.5em;font-size:.8em;opacity:.85;}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var el = panel(root, c, "rc off"), preview = ctx && ctx.preview, alive = true, keys = words(c.when), accent = SSO.color(c.accent);
			if (c.bgopacity > 0) { el.style.padding = "1em 1.4em"; }
			var store = "recap:" + c.key, session = SSO.session("recap:" + c.key, c.gap, { preview: preview, reset: ctx && ctx.params && ctx.params.has("reset"), waitForStream: SSO.obs.available() });
			var st = { start: session.start(), changes: 0, clips: 0, per: {}, cur: "", curAt: Date.now(), stopped: 0 };
			try { var saved = JSON.parse(SSO.store.get(store) || "null"); if (saved && saved.start === st.start && !preview) { st = saved; st.curAt = Date.now(); } } catch (e) {}
			if (preview) { st = { start: Date.now() - 8040000, changes: 23, clips: 4, per: { "Gameplay": 5200000, "Just Chatting": 2300000 }, cur: "Ending", curAt: Date.now(), stopped: 0 }; }
			var ending = preview, streaming = !SSO.obs.available(), shown = false, shownAt = 0, introTimer = 0, lastStats = "";
			SSO.onCleanup(root, function () { alive = false; clearTimeout(introTimer); });
			function save() { if (!preview) { SSO.store.set(store, JSON.stringify(st)); } }
			function bank() { if (st.cur) { st.per[st.cur] = (st.per[st.cur] || 0) + Date.now() - st.curAt; } st.curAt = Date.now(); }
			function fresh() { st = { start: session.start(), changes: 0, clips: 0, per: {}, cur: st.cur, curAt: Date.now(), stopped: 0 }; save(); }
			function stat(value, label, word) { return '<div class="rc-stat"><div class="rc-val' + (word ? " word" : "") + '" style="color:' + accent + '">' + esc(value) + '</div><div class="rc-lab">' + esc(label) + "</div></div>"; }
			function paint() {
				if (!alive) { return; }
				var show = c.show === "always" || ending || (st.stopped && !streaming) || preview, html = "", best = "", most = 0, k, ms, ease;
				if (!!show !== shown) {
					shown = !!show;
					el.className = shown ? "rc" : "rc off";
					if (shown) { shownAt = Date.now(); }
				}
				clearTimeout(introTimer);
				if (!shown) { return; }
				// numbers count up as the card arrives
				ease = Math.min(1, (Date.now() - shownAt) / 1400); ease = 1 - Math.pow(1 - ease, 3);
				ms = (st.stopped || Date.now()) - st.start;
				// the ending scene itself does not count as where the time went
				for (k in st.per) { if (!sceneHas(keys, k) && st.per[k] + (k === st.cur ? Date.now() - st.curAt : 0) > most) { most = st.per[k] + (k === st.cur ? Date.now() - st.curAt : 0); best = k; } }
				if (c.live) { html += stat(shortTime(ms * ease), "live"); }
				if (c.changes) { html += stat(String(Math.round(st.changes * ease)), st.changes === 1 ? "scene change" : "scene changes"); }
				if (c.clips) { html += stat(String(Math.round(st.clips * ease)), st.clips === 1 ? "replay saved" : "replays saved"); }
				if (c.top && best) { html += stat(best, "most time in", true); }
				if (html !== lastStats) { el.querySelector(".rc-grid").innerHTML = html; lastStats = html; }
				if (ease < 1) { introTimer = setTimeout(paint, 60); }
			}
			el.innerHTML = '<div class="rc-title"></div><div class="rc-grid"></div>' + (c.footer ? '<div class="rc-foot">' + esc(c.footer) + "</div>" : "");
			var title = el.querySelector(".rc-title");
			title.innerHTML = "<span>" + SSO.fxHTML(c.title, c.fx) + "</span>";
			if (c.fx && c.fx !== "ransom") { SSO.applyFX(title.firstChild, c.fx, c.fx1, c.fx2, c.fx3); }
			function scene(name, first) {
				if (name !== st.cur) { bank(); if (!first && st.cur) { st.changes++; } st.cur = name; save(); }
				ending = sceneHas(keys, name);
				paint();
			}
			SSO.onCleanup(root, SSO.obs.on("obsSceneChanged", function (d) { if (d && d.name) { scene(d.name, false); } }));
			SSO.onCleanup(root, SSO.obs.on("obsReplaybufferSaved", function () { st.clips++; save(); paint(); }));
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStarted", function () { streaming = true; session.resume(); if (session.start() !== st.start) { fresh(); } st.stopped = 0; save(); paint(); }));
			SSO.onCleanup(root, SSO.obs.on("obsStreamingStopped", function () { streaming = false; session.stopped(); bank(); st.stopped = Date.now(); save(); paint(); }));
			if (!preview) {
				SSO.obs.status(function (s) { if (alive && s) { streaming = !!s.streaming; if (streaming) { session.resume(); if (session.start() !== st.start) { fresh(); } st.stopped = 0; } paint(); } });
				SSO.obs.scene(function (sc) { if (alive && sc && sc.name) { scene(sc.name, true); } });
			}
			paint();
			setInterval(function () { if (alive) { paint(); if (!preview && !st.stopped) { bank(); save(); } } }, 1000);
		}
	});
})();
