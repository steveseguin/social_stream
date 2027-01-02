/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* More static overlays: pomodoro timer, bouncing logo, image slideshow. */
(function () {
	"use strict";
	var esc = SSO.esc;

	// ---------------------------------------------------------------- pomodoro
	SSO.register({
		id: "pomodoro",
		name: "Pomodoro / study timer",
		category: "time",
		description: "Focus and break rounds for study and co-working streams. Runs on the clock, so every viewer-facing copy stays in sync.",
		size: [460, 300],
		fields: [
			{ key: "work", label: "Focus minutes", type: "number", group: "Content", default: 25, min: 1, max: 240, step: 1 },
			{ key: "rest", label: "Break minutes", type: "number", group: "Content", default: 5, min: 1, max: 120, step: 1 },
			{ key: "long", label: "Long break minutes (every 4th, 0 = none)", type: "number", group: "Content", default: 15, min: 0, max: 120, step: 1 },
			{ key: "start", label: "First round starts at (HH:MM, blank = when it loads)", type: "text", group: "Content", default: "" },
			{ key: "worktext", label: "Focus label", type: "text", group: "Content", default: "Focus" },
			{ key: "resttext", label: "Break label", type: "text", group: "Content", default: "Break" },
			{ key: "rounds", label: "Show round counter", type: "bool", group: "Content", default: true },
			{ key: "style", label: "Style", type: "select", group: "Style", default: "ring", options: [["ring", "Progress ring"], ["tomato", "Tomato"], ["bar", "Bar"]] },
			{ key: "workcolor", label: "Focus colour", type: "color", group: "Style", default: "f87171" },
			{ key: "restcolor", label: "Break colour", type: "color", group: "Style", default: "4ade80" },
			{ key: "bg", label: "Background", type: "color", group: "Style", default: "111827" },
			{ key: "bgopacity", label: "Background opacity", type: "range", group: "Style", default: 0.8, min: 0, max: 1, step: 0.05 },
			{ key: "fg", label: "Text colour", type: "color", group: "Style", default: "ffffff" },
			SSO.f.font("Poppins"),
			{ key: "fontsize", label: "Text size", type: "range", group: "Style", default: 44, min: 14, max: 160, step: 1 }
		].concat(SSO.pictureFields(.5)),
		presets: [
			{ name: "Study ring", tags: ["cozy", "simple"], values: {} },
			{ name: "Tomato", tags: ["cute", "cozy"], values: { style: "tomato", bgopacity: 0, font: "Fredoka" } },
			{ name: "Lo-fi bar", tags: ["cozy"], values: { style: "bar", bg: "2a2238", workcolor: "c084fc", restcolor: "67e8f9", font: "Kalam", fontsize: 36 } }
		],
		css: [
			".po-wrap{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;}",
			".po{display:flex;flex-direction:column;align-items:center;padding:.4em .8em;border-radius:.4em;line-height:1.1;font-variant-numeric:tabular-nums;}",
			".po-label{font-size:.4em;letter-spacing:.14em;text-transform:uppercase;font-weight:700;}",
			".po-time{font-weight:700;}",
			".po-round{font-size:.3em;opacity:.75;margin-top:.3em;}",
			".po-ring{position:relative;width:3.4em;height:3.4em;margin:.15em 0;}",
			".po-ring svg{position:absolute;left:0;top:0;width:100%;height:100%;transform:rotate(-90deg);}",
			".po-ring .po-time{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font-size:.6em;}",
			".po-bar{width:6em;height:.22em;border-radius:1em;overflow:hidden;margin-top:.3em;background:rgba(255,255,255,.18);}",
			".po-bar div{height:100%;}",
			".po-tomato{position:relative;width:3.2em;height:3em;display:flex;align-items:center;justify-content:center;}",
			".po-tomato .po-time{position:relative;font-size:.55em;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.4);}",
			".po-tomato svg{position:absolute;left:0;top:0;width:100%;height:100%;}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var wrap = document.createElement("div");
			wrap.className = "po-wrap";
			var el = document.createElement("div");
			el.className = "po";
			el.style.cssText = "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;" + (c.bgopacity > 0 ? "background:" + SSO.rgba(c.bg, c.bgopacity) + ";" : "text-shadow:0 2px 6px rgba(0,0,0,.6);");
			var inner = c.style === "ring"
				? '<div class="po-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="8"/><circle class="arc" cx="50" cy="50" r="44" fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="276.46"/></svg><div class="po-time"></div></div>'
				: c.style === "tomato"
					? '<div class="po-tomato"><svg viewBox="0 0 100 100"><path d="M50 20 C20 18 6 40 10 62 C14 84 34 94 50 94 C66 94 86 84 90 62 C94 40 80 18 50 20 Z" class="tom"/><path d="M50 22 l-8 -10 l8 4 l2 -10 l3 10 l9 -4 l-7 10 z" fill="#2f9e44"/></svg><div class="po-time"></div></div>'
					: '<div class="po-time"></div><div class="po-bar"><div></div></div>';
			el.innerHTML = '<div class="po-label"></div>' + inner + (c.rounds ? '<div class="po-round"></div>' : "");
			wrap.appendChild(el);
			root.appendChild(wrap);
			var key = "pomo:" + c.work + ":" + c.rest + ":" + c.long;
			var start;
			var t = SSO.parseTarget(c.start);
			if (t) { if (t.getTime() > Date.now()) { t.setDate(t.getDate() - 1); } start = t.getTime(); }
			else {
				start = parseInt(SSO.store.get(key), 10);
				if (!(start > 0) || Date.now() - start > 12 * 3600000 || (ctx && ctx.params && ctx.params.has("reset"))) { start = Date.now(); }
				if (!(ctx && ctx.preview)) { SSO.store.set(key, String(start)); }
			}
			var W = c.work * 60000, R = c.rest * 60000, L = (c.long || c.rest) * 60000;
			var cycle = 4 * W + 3 * R + L;
			SSO.addPicture(el, c);
			var lastPhase = -1;
			var label = el.querySelector(".po-label"), time = el.querySelector(".po-time"), round = el.querySelector(".po-round");
			var arc = el.querySelector(".arc"), barFill = el.querySelector(".po-bar div"), tom = el.querySelector(".tom");
			function tick() {
				var e = (Date.now() - start) % cycle;
				var n = Math.floor((Date.now() - start) / cycle) * 4;
				var phases = [W, R, W, R, W, R, W, L];
				var pi = 0;
				while (e >= phases[pi]) { e -= phases[pi]; pi++; }
				var focus = pi % 2 === 0;
				if (lastPhase !== -1 && lastPhase !== pi && window.SSNSound) SSNSound.cue(focus ? "focus" : "rest");
				lastPhase = pi;
				var len = phases[pi];
				var left = len - e;
				var col = SSO.color(focus ? c.workcolor : c.restcolor);
				label.textContent = focus ? c.worktext : (pi === 7 && c.long ? c.resttext + " (long)" : c.resttext);
				label.style.color = col;
				time.textContent = SSO.formatDuration(left, { ceil: true });
				if (round) { round.textContent = "Round " + (n + Math.floor(pi / 2) + 1); }
				if (arc) { arc.setAttribute("stroke", col); arc.setAttribute("stroke-dashoffset", String(276.46 * (e / len))); }
				if (barFill) { barFill.style.width = (100 - e / len * 100) + "%"; barFill.style.background = col; }
				if (tom) { tom.setAttribute("fill", col); }
			}
			tick();
			setInterval(tick, 500);
		}
	});

	// ---------------------------------------------------------------- bouncing logo
	SSO.register({
		id: "bounce",
		name: "Bouncing logo",
		category: "fun",
		description: "The classic screensaver: your text, emoji or logo bounces around and changes colour on every wall hit. Will it hit the corner?",
		size: [1280, 720],
		sizeFor: function (c, thumb) { return thumb ? [960, 540] : [1920, 1080]; },
		fields: [
			{ key: "text", label: "Text or emoji", type: "text", group: "Content", default: "BRB" },
			{ key: "image", label: "…or an image link (PNG with transparency works best)", type: "text", image: true, group: "Content", default: "" },
			{ key: "speed", label: "Speed", type: "range", group: "Content", default: 140, min: 20, max: 800, step: 5 },
			{ key: "recolor", label: "Change colour on every bounce", type: "bool", group: "Content", default: true },
			{ key: "corner", label: "Celebrate corner hits", type: "bool", group: "Content", default: true },
			{ key: "fg", label: "Starting colour", type: "color", group: "Style", default: "ffffff" },
			SSO.f.font("Bebas Neue"),
			{ key: "fontsize", label: "Size", type: "range", group: "Style", default: 140, min: 20, max: 500, step: 2 }
		],
		presets: [
			{ name: "BRB screensaver", tags: ["retro", "fun"], values: {} },
			{ name: "Bouncing cat", tags: ["cute"], values: { text: "🐈", recolor: false, fontsize: 160 } },
			{ name: "Pixel AFK", tags: ["retro", "gaming"], values: { text: "AFK", font: "Press Start 2P", fontsize: 70 } }
		],
		css: [
			".bo{position:absolute;left:0;top:0;white-space:nowrap;line-height:1;transform-origin:0 0;will-change:transform;transition:color .2s,filter .2s;}",
			".bo img{display:block;max-width:40vw;max-height:40vh;}",
			".bo-corner{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);white-space:nowrap;font:800 min(64px,13vmin) system-ui,sans-serif;color:#fff;text-shadow:0 4px 20px rgba(0,0,0,.6);animation:bo-pop 2.4s ease forwards;}",
			"@keyframes bo-pop{0%{transform:translate(-50%,-50%) scale(.3);opacity:0}15%{transform:translate(-50%,-50%) scale(1.1);opacity:1}80%{opacity:1}100%{opacity:0}}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var el = document.createElement("div");
			el.className = "bo";
			el.style.cssText += "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;";
			el.innerHTML = c.image ? '<img src="' + esc(c.image) + '" alt="">' : esc(c.text);
			root.appendChild(el);
			var x = 40, y = 40, dx = 1, dy = 1, last = null, hue = 0;
			var alive = true, frameId;
			SSO.onCleanup(root, function () { alive = false; cancelAnimationFrame(frameId); });
			function recolor() {
				if (!c.recolor) { return; }
				hue = (hue + 67 + Math.random() * 90) % 360;
				if (c.image) { el.style.filter = "hue-rotate(" + hue + "deg) saturate(1.6)"; }
				else { el.style.color = "hsl(" + hue + ",95%,62%)"; }
			}
			function frame(t) {
				if (!alive) { return; }
				if (last === null) { last = t; }
				var dt = SSO.frameDelta(t - last);
				last = t;
				var W = root.clientWidth, H = root.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
				// Leave room to travel even when the label is larger than the source.
				var scale = Math.min(1, 0.86 * W / Math.max(1, w), 0.86 * H / Math.max(1, h));
				w *= scale;
				h *= scale;
				x += dx * c.speed * dt;
				y += dy * c.speed * dt;
				var hitX = false, hitY = false;
				if (x <= 0) { x = 0; dx = 1; hitX = true; } else if (x + w >= W) { x = W - w; dx = -1; hitX = true; }
				if (y <= 0) { y = 0; dy = 1; hitY = true; } else if (y + h >= H) { y = H - h; dy = -1; hitY = true; }
				if (hitX || hitY) {
					recolor();
					if (window.SSNSound) SSNSound.cue(hitX && hitY ? "bonus" : "bounce", 900);
				}
				if (hitX && hitY && c.corner) {
					var pop = document.createElement("div");
					pop.className = "bo-corner";
					pop.textContent = "CORNER! 🎉";
					root.appendChild(pop);
					setTimeout(function () { if (pop.parentNode) { pop.parentNode.removeChild(pop); } }, 2500);
				}
				el.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")";
				frameId = requestAnimationFrame(frame);
			}
			frameId = requestAnimationFrame(frame);
		}
	});

	// ---------------------------------------------------------------- image slideshow
	SSO.register({
		id: "slideshow",
		name: "Image slideshow",
		category: "fun",
		description: "Cycle through images: sponsors, art, memes, pet photos. Paste image links, one per line.",
		size: [640, 360],
		fields: [
			{ key: "images", label: "Image links (one per line)", type: "textarea", image: true, group: "Content", default: ["user1.jpg", "user2.jpg", "user3.jpg"].map(function (file) { return SSO.assetBase() + "media/" + file; }).join("\n") },
			{ key: "captions", label: "Captions (one per line, optional)", type: "textarea", group: "Content", default: "" },
			{ key: "hold", label: "Seconds per image", type: "number", group: "Content", default: 6, min: 1, max: 600, step: 0.5 },
			{ key: "fit", label: "Fit", type: "select", group: "Style", default: "contain", options: [["contain", "Show the whole image"], ["cover", "Fill and crop"]] },
			{ key: "transition", label: "Transition", type: "select", group: "Style", default: "fade", options: [["fade", "Fade"], ["slide", "Slide"], ["zoom", "Slow zoom"], ["polaroid", "Photo pile"]] },
			{ key: "radius", label: "Corner radius", type: "range", group: "Style", default: 12, min: 0, max: 80, step: 1 },
			{ key: "shuffle", label: "Shuffle", type: "bool", group: "Content", default: false },
			SSO.f.font("Caveat"),
			{ key: "fontsize", label: "Caption size", type: "range", group: "Style", default: 28, min: 10, max: 80, step: 1 }
		],
		presets: [
			{ name: "Fade", tags: ["simple"], values: {} },
			{ name: "Photo pile", tags: ["cozy", "cute"], values: { transition: "polaroid", captions: "my cat\nmore cat\nstill cat", radius: 2 } },
			{ name: "Sponsor slow zoom", tags: ["pro"], values: { transition: "zoom", fit: "cover", radius: 0 } }
		],
		css: [
			".ss{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;}",
			".ss-i{position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;transition:opacity var(--change);display:flex;flex-direction:column;align-items:center;justify-content:center;}",
			".ss-i img{max-width:100%;max-height:100%;}",
			".ss-i.on{opacity:1;}",
			".ss.slide .ss-i{transform:translateX(100%);transition:none;} .ss.slide .ss-i.on,.ss.slide .ss-i.off{transform:none;opacity:1;transition:transform var(--change) ease-in-out;} .ss.slide .ss-i.off{transform:translateX(-100%);}",
			".ss.zoom .ss-i.on img,.ss.zoom .ss-i.off img{animation:ss-zoom var(--zoom) linear forwards;} @keyframes ss-zoom{from{transform:scale(1)}to{transform:scale(1.15)}}",
			".ss.polaroid{overflow:visible;} .ss.polaroid .ss-i{padding:8%;} .ss.polaroid .ss-i > div{background:#fff;padding:10px 10px 0;box-shadow:0 10px 30px rgba(0,0,0,.4);transform:scale(1.3) rotate(var(--r));transition:transform .7s cubic-bezier(.2,.9,.3,1.2);}",
			".ss.polaroid .ss-i.on > div,.ss.polaroid .ss-i.was > div{transform:scale(1) rotate(var(--r));} .ss.polaroid .ss-i.was{opacity:1;}",
			".ss-cap{position:relative;flex:none;max-width:100%;overflow-wrap:anywhere;text-align:center;padding:.15em 0 .3em;color:#333;}",
			".ss-i > img{min-height:0;object-fit:contain;} .ss-i > .ss-cap{color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.8);}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var imgs = SSO.lines(c.images);
			var caps = String(c.captions || "").split(/\r?\n|\|\|/).map(function (s) { return s.trim(); });
			var change = Math.min(1, c.hold * 0.6);
			if (c.shuffle) {
				for (var j = imgs.length - 1; j > 0; j--) {
					var pick = Math.floor(Math.random() * (j + 1));
					var src = imgs[j], caption = caps[j];
					imgs[j] = imgs[pick]; caps[j] = caps[pick];
					imgs[pick] = src; caps[pick] = caption;
				}
			}
			var el = document.createElement("div");
			el.className = "ss " + c.transition;
			el.style.cssText = "font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;";
			el.style.setProperty("--change", change + "s");
			el.style.setProperty("--zoom", (c.hold + change) + "s");
			el.innerHTML = imgs.map(function (src, i) {
				var img = '<img src="' + esc(src) + '" alt="" style="border-radius:' + c.radius + "px;" + (c.fit === "cover" ? "width:100%;height:100%;object-fit:cover;" : "") + '">';
				var cap = caps[i] ? '<div class="ss-cap">' + esc(caps[i]) + "</div>" : "";
				return '<div class="ss-i">' + (c.transition === "polaroid" ? '<div style="--r:' + ((Math.random() - 0.5) * 14).toFixed(1) + "deg" + (cap ? "" : ";padding-bottom:10px") + '">' + img + cap + "</div>" : img + cap) + "</div>";
			}).join("");
			root.appendChild(el);
			var items = el.children;
			if (!items.length) { return; }
			if (c.transition === "polaroid") {
				// The print has no fixed height, so a percentage limit on the photo does nothing and a tall photo
				// pushed the border and caption off the source. Size the photo from the source instead.
				var fitPile = function () {
					var capH = caps.some(Boolean) ? c.fontsize * 1.75 : 10;
					var maxH = Math.max(40, Math.round(el.clientHeight * 0.8 - capH - 10));
					var maxW = Math.max(40, Math.round(el.clientWidth * 0.8 - 20));
					var photos = el.querySelectorAll("img");
					for (var k = 0; k < photos.length; k++) { photos[k].style.maxHeight = maxH + "px"; photos[k].style.maxWidth = maxW + "px"; }
				};
				fitPile();
				window.addEventListener("resize", fitPile);
				SSO.onCleanup(root, function () { window.removeEventListener("resize", fitPile); });
			}
			var i = 0;
			items[0].className = "ss-i on";
			if (items.length < 2) { return; }
			setInterval(function () {
				var prev = items[i];
				i = (i + 1) % items.length;
				if (c.transition === "polaroid") {
					for (var k = 0; k < items.length; k++) { items[k].style.zIndex = k === i ? 2 : 1; if (items[k] !== prev && k !== i) { items[k].className = "ss-i"; } }
					prev.className = "ss-i was";
				} else {
					prev.className = "ss-i off";
					setTimeout(function () { if (prev.classList.contains("off")) prev.className = "ss-i"; }, change * 1000);
				}
				items[i].className = "ss-i on";
			}, c.hold * 1000);
		}
	});

	// ---------------------------------------------------------------- sponsor logo strip
	SSO.register({
		id: "logostrip",
		name: "Sponsor logo strip",
		category: "socials",
		description: "A slow, seamless row of logos for sponsors, partners or your crew. Paste image links, one per line.",
		size: [1280, 80],
		fields: [
			{ key: "images", label: "Logo links (one per line)", type: "textarea", image: true, group: "Content", default: ["user1.jpg", "user2.jpg", "user3.jpg", "user5.jpg"].map(function (file) { return SSO.assetBase() + "media/" + file; }).join("\n") },
			{ key: "captions", label: "Names beside each logo (one per line, optional)", type: "textarea", group: "Content", default: "" },
			{ key: "title", label: "Label at the left (optional)", type: "text", group: "Content", default: "" },
			{ key: "speed", label: "Scroll speed (pixels per second, 0 = still)", type: "range", group: "Motion", default: 40, min: 0, max: 200, step: 5 },
			{ key: "direction", label: "Direction", type: "select", group: "Motion", default: "left", options: [["left", "Right to left"], ["right", "Left to right"]] },
			{ key: "logoheight", label: "Logo height", type: "range", group: "Style", default: 48, min: 16, max: 200, step: 1 },
			{ key: "gap", label: "Space between logos", type: "range", group: "Style", default: 56, min: 0, max: 300, step: 2 },
			{ key: "bg", label: "Background", type: "color", group: "Style", default: "000000" },
			{ key: "bgopacity", label: "Background opacity", type: "range", group: "Style", default: 0.6, min: 0, max: 1, step: 0.05 },
			{ key: "fg", label: "Text colour", type: "color", group: "Style", default: "ffffff" },
			SSO.f.font("Rajdhani"),
			{ key: "fontsize", label: "Text size", type: "range", group: "Text", default: 24, min: 10, max: 80, step: 1 }
		],
		presets: [
			{ name: "Dark strip", tags: ["pro", "simple"], values: {} },
			{ name: "No background", tags: ["simple"], values: { bgopacity: 0 } },
			{ name: "Thanks to our sponsors", tags: ["pro"], values: { title: "Thanks to", speed: 30, logoheight: 40 } },
			{ name: "Still row", tags: ["simple"], values: { speed: 0, gap: 32 } }
		],
		css: [
			".ls{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;overflow:hidden;}",
			".ls-title{flex:0 0 auto;padding:0 1em;font-weight:700;white-space:nowrap;}",
			".ls-view{flex:1 1 auto;min-width:0;overflow:hidden;}",
			".ls-track{display:flex;width:max-content;}",
			".ls-group{display:flex;align-items:center;flex:0 0 auto;}",
			".ls-item{display:flex;align-items:center;flex:0 0 auto;white-space:nowrap;}",
			".ls-item img{display:block;width:auto;}",
			".ls-item span{margin-left:.5em;}",
			"@keyframes ls-roll{from{transform:translateX(0);}to{transform:translateX(-50%);}}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var imgs = SSO.lines(c.images), caps = SSO.lines(c.captions);
			var el = document.createElement("div");
			el.className = "ls";
			el.style.cssText = "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;" +
				(c.bgopacity > 0 ? "background:" + SSO.rgba(c.bg, c.bgopacity) + ";" : "");
			var items = imgs.map(function (src, i) {
				return '<div class="ls-item" style="padding-right:' + c.gap + 'px"><img alt="" style="height:' + c.logoheight + 'px" src="' + esc(src) + '">' +
					(caps[i] ? "<span>" + esc(caps[i]) + "</span>" : "") + "</div>";
			}).join("");
			el.innerHTML = (c.title ? '<div class="ls-title">' + esc(c.title) + "</div>" : "") +
				'<div class="ls-view"><div class="ls-track"><div class="ls-group">' + items + "</div></div></div>";
			root.appendChild(el);
			var view = el.querySelector(".ls-view"), track = el.querySelector(".ls-track"), first = el.querySelector(".ls-group");
			if (!items || !(c.speed > 0)) { return; }
			var originals = Array.prototype.slice.call(first.children);
			var images = Array.prototype.slice.call(first.querySelectorAll("img"));
			// Repeat the logos until one group covers the strip, then roll two identical groups so the loop has no seam.
			function fit() {
				if (images.some(function (img) { return !img.complete; })) { return; }
				while (first.children.length > originals.length) { first.removeChild(first.lastChild); }
				while (track.children.length > 1) { track.removeChild(track.lastChild); }
				var once = first.offsetWidth;
				if (!once) { return; }
				var wanted = Math.ceil((view.offsetWidth || 1) / once);
				for (var n = 1; n < wanted; n++) {
					originals.forEach(function (item) { first.appendChild(item.cloneNode(true)); });
				}
				track.appendChild(first.cloneNode(true));
				// New image copies may not have dimensions yet; use the loaded originals.
				var seconds = once * wanted / c.speed;
				track.style.animation = "ls-roll " + seconds + "s linear infinite" + (c.direction === "right" ? " reverse" : "");
			}
			// Widths are only known once the images arrive.
			var pending = null;
			function refit() { clearTimeout(pending); pending = setTimeout(fit, 150); }
			images.forEach(function (img) {
				if (!img.complete) {
					img.addEventListener("load", refit, { once: true });
					img.addEventListener("error", refit, { once: true });
				}
			});
			fit();
			window.addEventListener("resize", refit);
			if (SSO.onCleanup) { SSO.onCleanup(root, function () {
				clearTimeout(pending);
				window.removeEventListener("resize", refit);
				images.forEach(function (img) {
					img.removeEventListener("load", refit);
					img.removeEventListener("error", refit);
				});
			}); }
		}
	});

	// ---------------------------------------------------------------- QR card
	SSO.register({
		id: "qrcard",
		name: "QR code card",
		category: "socials",
		description: "A scannable QR code for your Discord, store, tip page or link-in-bio, with a title and optional scanning animation.",
		size: [420, 520],
		sizeFor: function (c) { return c.style === "willcall" ? [Math.round(462 + 1.38 * c.qrsize), Math.max(240, c.qrsize + 2 * Math.ceil(c.qrsize * .16) + 38)] : [420, 520]; },
		libs: ["thirdparty/qrcode.min.js"],
		fields: [
			{ key: "link", label: "Link the QR opens", type: "text", group: "Content", default: "https://socialstream.ninja" },
			{ key: "title", label: "Title", type: "text", group: "Content", default: "Join the Discord" },
			{ key: "caption", label: "Caption", type: "text", group: "Content", default: "point your phone camera here" },
			{ key: "net", label: "Network badge", type: "select", group: "Content", default: "discord", options: [["", "None"]].concat(Object.keys(SSO.NETWORKS).map(function (k) { return [k, SSO.NETWORKS[k].label]; })) },
			{ key: "style", label: "Style", type: "select", group: "Style", default: "card", options: [["card", "Clean card"], ["neon", "Neon frame"], ["sticker", "Sticker"], ["pixel", "Pixel"], ["minimal", "QR only"], ["willcall", "Will Call ticket"]] },
			{ key: "scan", label: "Animated scan line", type: "bool", group: "Style", default: true },
			{ key: "bg", label: "Card colour", type: "color", group: "Style", default: "ffffff" },
			{ key: "fg", label: "Text colour", type: "color", group: "Style", default: "111111" },
			{ key: "accent", label: "Accent", type: "color", group: "Style", default: "5865f2" },
			{ key: "dark", label: "QR dots colour", type: "color", group: "Style", default: "111111" },
			SSO.f.font("Poppins"),
			{ key: "fontsize", label: "Title size", type: "range", group: "Style", default: 28, min: 12, max: 80, step: 1 },
			{ key: "qrsize", label: "QR size", type: "range", group: "Style", default: 240, min: 80, max: 800, step: 10 }
		],
		presets: [
			{ name: "Discord card", tags: ["simple"], values: {} },
			{ name: "Neon QR", tags: ["cyber", "gaming"], values: { style: "neon", bg: "0a0014", fg: "ffffff", accent: "ff3ec8", title: "Scan for socials", net: "linktree", font: "Orbitron", fontsize: 24 } },
			{ name: "Tip jar sticker", tags: ["cute"], values: { style: "sticker", bg: "fff3b0", fg: "3a2a00", accent: "ff7a00", title: "Buy me a coffee ☕", net: "kofi", font: "Fredoka" } },
			{ name: "Pixel QR", tags: ["minecraft", "retro"], values: { style: "pixel", bg: "2b2b2b", fg: "ffffff", accent: "7fd34e", title: "Join the server", net: "discord", font: "Silkscreen", fontsize: 20, dark: "000000" } },
			{ name: "Just the code", tags: ["simple"], values: { style: "minimal", title: "", caption: "", net: "" } }
		],
		css: [
			".qc-wrap{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;}",
			".qc{position:relative;display:flex;flex-direction:column;align-items:center;padding:1em 1.1em 1.1em;text-align:center;}",
			".qc-t{font-weight:800;line-height:1.1;margin-bottom:.15em;display:flex;align-items:center;}",
			".qc-t .sso-icon{width:1.1em;height:1.1em;margin-right:.35em;}",
			".qc-c{font-size:.55em;opacity:.75;margin-bottom:.7em;}",
			".qc-code{position:relative;background:#fff;padding:12px;line-height:0;overflow:hidden;}",
			".qc-scan{position:absolute;left:0;right:0;height:22%;background:linear-gradient(180deg,transparent,var(--acc),transparent);opacity:.45;animation:qc-scan 2.6s ease-in-out infinite;}",
			"@keyframes qc-scan{0%{top:-22%}100%{top:100%}}",
			".qc.card{border-radius:22px;box-shadow:0 20px 50px rgba(0,0,0,.35);} .qc.card .qc-code{border-radius:14px;}",
			".qc.neon{border-radius:18px;box-shadow:0 0 0 2px var(--acc),0 0 24px var(--acc),inset 0 0 24px rgba(255,255,255,.05);} .qc.neon .qc-t{text-shadow:0 0 12px var(--acc);} .qc.neon .qc-code{border-radius:10px;box-shadow:0 0 18px var(--acc);}",
			".qc.sticker{border-radius:26px;border:6px solid #fff;box-shadow:0 8px 0 rgba(0,0,0,.18),0 18px 30px rgba(0,0,0,.25);transform:rotate(-3deg);} .qc.sticker .qc-code{border-radius:16px;}",
			".qc.pixel{border:6px solid #000;box-shadow:inset 0 0 0 4px var(--acc),8px 8px 0 #000;} .qc.pixel .qc-code{border:4px solid #000;}",
			".qc.willcall{box-sizing:border-box;display:grid;grid-template-columns:170em minmax(0,1fr) auto;grid-template-rows:minmax(0,1fr);width:var(--bill-width);height:var(--bill-height);align-items:center;padding:14em 18em 14em 12em;text-align:left;isolation:isolate;clip-path:polygon(0 4%,1.5% 0,98.5% 0,100% 4%,100% 44%,98.6% 50%,100% 56%,100% 96%,98.5% 100%,1.5% 100%,0 96%,0 56%,1.4% 50%,0 44%);background-image:repeating-linear-gradient(0deg,#7452250b 0 1px,transparent 1px 3px)!important;}.qc.willcall:before{content:'';position:absolute;z-index:-1;left:10em;right:10em;top:8em;bottom:8em;border:1.4em solid currentColor;opacity:.7;}.qc.willcall:after{content:'';position:absolute;z-index:-1;left:14em;right:14em;top:13em;bottom:13em;border-top:3em double currentColor;border-bottom:3em double currentColor;opacity:.68;}",
			".wc-illustration{height:94%;background:url('scenery/will-call-swallow.webp') 50% 50%/contain no-repeat;}.wc-copy{min-width:0;min-height:0;align-self:stretch;display:flex;flex-direction:column;justify-content:center;line-height:1.05;padding:0 14em 0 5em;}.qc.willcall .qc-t{display:block;max-width:100%;font-size:var(--bill-title);font-weight:800;line-height:.98;letter-spacing:-.02em;text-transform:uppercase;overflow-wrap:anywhere;}.qc.willcall .qc-t .sso-icon{width:.56em;height:.56em;vertical-align:middle;}.qc.willcall .qc-c{margin:.75em 0 0;padding-top:.48em;border-top:1px solid currentColor;font:700 var(--bill-caption,16em)/1.22 Arial,sans-serif;letter-spacing:.035em;opacity:1;overflow-wrap:anywhere;}.wc-lettering:before{content:'';display:block;width:42em;height:8em;margin-bottom:12em;transform:skewX(-20deg);background:repeating-linear-gradient(90deg,var(--acc) 0 6em,transparent 6em 10em);}",
			".wc-stub{position:relative;align-self:stretch;display:flex;align-items:center;padding:0 8em 0 14em;margin:0 0 0 3em;border-left:2em dashed currentColor;}.qc.willcall .qc-code{box-sizing:content-box;width:var(--bill-code);height:var(--bill-code);padding:var(--bill-margin);}.qc.willcall .qc-code canvas,.qc.willcall .qc-code img{width:100%!important;height:100%!important;image-rendering:pixelated;}.qc.willcall .qc-scan{opacity:.07;}.qc.willcall.no-link{grid-template-columns:32% 1fr;}.qc.willcall.no-link .wc-stub{display:none;}",
			"@media(max-aspect-ratio:4/5){.qc.willcall{width:var(--bill-pw);height:var(--bill-ph);font-size:var(--bill-portrait)!important;grid-template-columns:35% minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;padding:16em;}.qc.willcall .wc-illustration{height:85%;}.qc.willcall .wc-copy{padding:0 4em 0 7em;}.qc.willcall .wc-stub{grid-column:1/-1;justify-content:center;align-self:center;padding:7em 0 0;margin:3em 0 0;border-left:0;border-top:2em dashed currentColor;}.qc.willcall.no-link{height:210em;grid-template-rows:1fr;}}",
			"@media(prefers-reduced-motion:reduce){.qc.willcall .qc-scan{display:none;}}",
			".qc.minimal{padding:0;background:none !important;} .qc.minimal .qc-code{border-radius:8px;}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var wrap = document.createElement("div");
			wrap.className = "qc-wrap";
			var el = document.createElement("div");
			el.className = "qc " + c.style;
			el.style.cssText = "background:" + SSO.color(c.bg) + ";color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;--acc:" + SSO.color(c.accent) + ";";
			var lettering = (c.title ? '<div class="qc-t">' + (c.net ? SSO.iconHTML(c.net, "brand") : "") + esc(c.title) + "</div>" : "") +
				(c.caption ? '<div class="qc-c">' + esc(c.caption) + "</div>" : "");
			var code = '<div class="qc-code">' + (c.scan ? '<div class="qc-scan"></div>' : "") + "</div>";
			if (c.style === "willcall") {
				var size = SSO.get("qrcard").sizeFor(c);
				var margin = Math.ceil(c.qrsize * .16), stub = c.qrsize + 2 * margin;
				var pw = Math.max(352, stub + 40), ph = Math.max(190, c.fontsize * 3.9) + stub + 44;
				el.style.setProperty("--bill-width", size[0] + "em");
				el.style.setProperty("--bill-height", size[1] + "em");
				el.style.setProperty("--bill-pw", pw + "em");
				el.style.setProperty("--bill-ph", ph + "em");
				el.style.setProperty("--bill-portrait", "min(1px," + 96 / pw + "vw," + 95 / ph + "vh)");
				el.style.fontSize = "min(1px," + (96 / size[0]) + "vw," + (95 / size[1]) + "vh)";
				el.style.setProperty("--bill-title", c.fontsize + "em");
				el.style.setProperty("--bill-code", c.qrsize + "em");
				el.style.setProperty("--bill-margin", margin + "em");
				el.innerHTML = '<div class="wc-illustration" aria-hidden="true"></div><div class="wc-copy"><div class="wc-lettering">' + lettering + '</div></div><div class="wc-stub">' + code + '</div>';
				if (!c.link) el.classList.add("no-link");
			} else el.innerHTML = lettering + code;
			wrap.appendChild(el);
			root.appendChild(wrap);
			var box = el.querySelector(".qc-code");
			if (c.style === "willcall") {
				var copy = el.querySelector(".wc-copy"), heading = copy.querySelector(".qc-t");
				var fitTicket = function () {
					var scale = 1;
					if (heading) heading.style.overflowWrap = /\S{24}/.test(c.title) ? "anywhere" : "normal";
					for (var attempt = 0; attempt < 10; attempt++) {
						el.style.setProperty("--bill-title", c.fontsize * scale + "em");
						el.style.setProperty("--bill-caption", 16 * scale + "em");
						if (!copy.clientHeight || (copy.firstChild.offsetHeight <= copy.clientHeight && (!heading || heading.scrollWidth <= heading.clientWidth + 1))) break;
						scale *= .83;
					}
				};
				fitTicket(); SSO.fontsReady(fitTicket);
				window.addEventListener("resize", fitTicket);
				SSO.onCleanup(root, function () { window.removeEventListener("resize", fitTicket); });
			}
			if (window.QRCode && c.link) {
				var qrOptions = { text: c.link, width: c.qrsize, height: c.qrsize, colorDark: SSO.color(c.dark), colorLight: "#ffffff" };
				if (c.style === "willcall") {
					// The ticket scales down with the source. Sample the modules above display resolution.
					qrOptions.width = qrOptions.height = Math.min(1024, Math.max(512, 2 * c.qrsize));
					qrOptions.correctLevel = window.QRCode.CorrectLevel.M;
				}
				new window.QRCode(box, qrOptions);
			}
		}
	});

	// ---------------------------------------------------------------- fish tank overlay
	SSO.register({
		id: "fishtank",
		name: "Fish tank",
		category: "fun",
		description: "An aquarium for a corner of your screen: a round fish bowl or a tank strip along the bottom, with fish doing fish things.",
		size: [520, 520],
		sizeFor: function (c, thumb) { return c.shape === "strip" ? (thumb ? [1000, 260] : [1920, 300]) : [520, 520]; },
		fields: [
			{ key: "shape", label: "Shape", type: "select", group: "Tank", default: "bowl", options: [["bowl", "Round fish bowl"], ["tank", "Rectangular tank"], ["strip", "Water strip along the bottom"]] },
			{ key: "count", label: "Fish", type: "range", group: "Tank", default: 5, min: 1, max: 30, step: 1 },
			{ key: "realistic", label: "Realistic fish (WebGL water)", type: "bool", group: "Tank", default: false },
			{ key: "water", label: "Water colour", type: "color", group: "Tank", default: "3fa9d6" },
			{ key: "water2", label: "Deep water colour", type: "color", group: "Tank", default: "0a4f73" },
			{ key: "sand", label: "Sand colour", type: "color", group: "Tank", default: "e8d7a9" },
			{ key: "opacity", label: "Water opacity", type: "range", group: "Tank", default: 0.85, min: 0.1, max: 1, step: 0.05 },
			{ key: "speed", label: "Swim speed", type: "range", group: "Tank", default: 1, min: 0.2, max: 3, step: 0.1 },
			{ key: "label", label: "Little sign on the tank (blank = none)", type: "text", group: "Tank", default: "" }
		],
		presets: [
			{ name: "Fish bowl", tags: ["cute", "cozy"], values: {} },
			{ name: "Office aquarium", tags: ["cozy", "simple"], values: { shape: "tank", count: 9, label: "do not tap the glass" } },
			{ name: "Bottom of the screen", tags: ["cozy"], values: { shape: "strip", count: 12, opacity: 0.55 } },
			{ name: "Night tank", tags: ["cyber", "cozy"], values: { shape: "tank", water: "1b2a6b", water2: "050a24", sand: "3a3550", count: 7 } }
		],
		css: [
			".ft-wrap{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;}",
			".ft{position:relative;overflow:hidden;}",
			".ft.bowl{width:86%;height:80%;border-radius:50% 50% 46% 46%/55% 55% 45% 45%;}",
			".ft.tank{width:92%;height:70%;border-radius:10px;}",
			".ft:not(.strip){box-shadow:0 12px 26px rgba(0,0,0,.27);}",
			".ft:not(.strip)::after{content:'';position:absolute;left:0;right:0;top:0;bottom:0;border-radius:inherit;pointer-events:none;box-shadow:inset 0 0 0 4px rgba(230,250,255,.48),inset -12px -6px 28px rgba(185,232,255,.18);}",
			".ft.strip{position:absolute;left:0;right:0;bottom:0;height:100%;}",
			".ft-in{position:absolute;left:0;top:0;right:0;bottom:0;}",
			".ft.bowl .ft-in{top:14%;box-shadow:0 -2px 0 rgba(213,249,255,.7);}",
			".ft-glare{position:absolute;left:12%;top:18%;width:14%;height:38%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.45),rgba(255,255,255,0));transform:rotate(18deg);pointer-events:none;}",
			".ft-sign{position:absolute;right:6%;bottom:4%;max-width:80%;overflow-wrap:anywhere;background:#fffbe6;color:#333;font:600 14px 'Kalam',cursive;padding:.2em .6em;border-radius:4px;transform:rotate(-3deg);box-shadow:0 2px 6px rgba(0,0,0,.3);}",
			".ft.bowl .ft-sign{right:auto;left:50%;bottom:8%;max-width:48%;width:max-content;text-align:center;transform:translateX(-50%) rotate(-3deg);}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont("Kalam");
			var wrap = document.createElement("div");
			wrap.className = "ft-wrap";
			var tank = document.createElement("div");
			tank.className = "ft " + c.shape;
			var inner = document.createElement("div");
			inner.className = "ft-in";
			inner.style.background = "linear-gradient(180deg," + SSO.rgba(c.water, c.opacity) + "," + SSO.rgba(c.water2, c.opacity) + ")";
			tank.appendChild(inner);
			wrap.appendChild(tank);
			root.appendChild(wrap);
			if (c.shape !== "strip") {
				function fitGlass() {
					var size = Math.min(root.clientWidth, root.clientHeight) + "px";
					wrap.style.width = wrap.style.height = size;
					wrap.style.margin = "auto";
				}
				fitGlass();
				window.addEventListener("resize", fitGlass);
				SSO.onCleanup(root, function () { window.removeEventListener("resize", fitGlass); });
			}
			if (c.shape !== "strip") { tank.insertAdjacentHTML("beforeend", '<div class="ft-glare"></div>'); }
			if (c.label) { tank.insertAdjacentHTML("beforeend", '<div class="ft-sign">' + esc(c.label) + "</div>"); }
			if (c.realistic && SSO.ENGINES.reef) {
				SSO.startEngine("reef", inner, { c1: c.water2, c2: c.water, c3: c.sand, count: Math.max(3, c.count), transparent: c.shape === "strip", speed: c.speed });
			} else {
				SSO.startEngine("aquarium", inner, { transparent: true, count: c.count, speed: c.speed, c3: c.sand, shape: c.shape, fishSize: c.shape === "strip" ? 1.3 : 1.9 });
			}
		}
	});

	// ---------------------------------------------------------------- rotating logo cube
	SSO.register({
		id: "logocube",
		name: "Rotating logo cube",
		category: "socials",
		description: "An old console-style block that turns to show the next logo, banner or short message, pausing on each face so it can be read. It can also glide gently or spin non-stop, and a face can carry a big line with smaller lines under it.",
		size: [480, 360],
		fields: [
			{ key: "faces", label: "Cube faces", type: "textarea", image: true, group: "Content", default: [SSO.assetBase() + "media/logo.png", "Thanks for watching", "!discord to join"].join("\n") },
			{ key: "rows", label: "More than one row on a face: split with |", type: "bool", group: "Content", default: false, help: "Big line | smaller line | another smaller line. An image link can go first to put a caption under it." },
			{ key: "subsize", label: "Smaller rows size (% of the big row)", type: "range", group: "Content", default: 55, min: 20, max: 100, step: 1, show: { rows: true } },
			{ key: "hold", label: "Seconds on each face", type: "number", group: "Content", default: 5, min: 1, max: 600, step: 0.5 },
			{ key: "move", label: "Movement", type: "select", group: "Motion", default: "step", options: [["step", "Turn, then pause"], ["smooth", "Gentle turn, then pause"], ["spin", "Keep spinning (never stops)"]], help: "Keep spinning uses the seconds on each face as its speed." },
			{ key: "shape", label: "Shape", type: "select", group: "Motion", default: "4", options: [["4", "Cube"], ["3", "Triangle"], ["6", "Hexagon"]] },
			{ key: "axis", label: "Turns", type: "select", group: "Motion", default: "y", options: [["y", "Sideways"], ["x", "Upwards"]] },
			{ key: "turn", label: "Turn time (seconds)", type: "range", group: "Motion", default: 0.9, min: 0.2, max: 30, step: 0.1, show: { move: ["step", "smooth"] } },
			{ key: "reverse", label: "Turn the other way", type: "bool", group: "Motion", default: false },
			{ key: "size", label: "Size (% of the source)", type: "range", group: "Style", default: 62, min: 20, max: 90, step: 1 },
			{ key: "facew", label: "Face width (% of the source, 0 = automatic)", type: "range", group: "Style", default: 0, min: 0, max: 100, step: 1, help: "Set a width and height yourself for a long banner face. Lower them if the corners get cut off while it turns." },
			{ key: "faceh", label: "Face height (% of the source, 0 = automatic)", type: "range", group: "Style", default: 0, min: 0, max: 100, step: 1 },
			{ key: "fit", label: "Image fit", type: "select", group: "Style", default: "contain", options: [["contain", "Show the whole image"], ["cover", "Fill and crop"]] },
			{ key: "bg", label: "Face colour", type: "color", group: "Style", default: "141a2e" },
			{ key: "bg2", label: "Second face colour (gradient)", type: "color", group: "Style", default: "2b3a67" },
			{ key: "fg", label: "Text colour", type: "color", group: "Style", default: "ffffff" },
			SSO.f.font("Rajdhani"),
			{ key: "fontsize", label: "Text size", type: "range", group: "Text", default: 44, min: 10, max: 200, step: 1 }
		],
		presets: [
			{ name: "Console cube", tags: ["console", "retro", "gaming"], values: {} },
			{ name: "Sponsor prism", tags: ["pro", "simple"], values: { shape: "3", axis: "x", bg: "ffffff", bg2: "e5e7eb", fg: "111827", font: "Poppins", hold: 6 } },
			{ name: "Neon hexagon", tags: ["cyber"], values: { shape: "6", bg: "12002b", bg2: "3b0764", fg: "67e8f9", font: "Orbitron", turn: 1.2 } },
			{ name: "Message block", tags: ["simple", "cozy"], values: { faces: "Be kind in chat\nFollow for more\nNew video every Friday\nBack in 5", bg: "1f2937", bg2: "111827", font: "Poppins", fontsize: 36 } },
			{ name: "Spinning marquee", tags: ["retro", "gaming", "cyber"], values: { faces: "Thanks for watching | you make the stream\nLike & follow | it really helps\n!discord | come hang out\nNew streams | Mon / Wed / Fri\nCheck out the sponsors | links in the description\nStay awhile | chat is open", rows: true, move: "spin", hold: 3, shape: "6", axis: "x", facew: 92, faceh: 26, bg: "2e6dff", bg2: "a938ff", fg: "f9fbfb", font: "Orbitron", fontsize: 40 } },
			{ name: "Slow glide sponsor block", tags: ["pro", "elegant"], values: { faces: "Tonight\u2019s sponsor | your name here\nUse code STREAM | 10% off this week\nThank you | for keeping the lights on", rows: true, move: "smooth", turn: 3, hold: 5, shape: "4", axis: "x", facew: 80, faceh: 34, bg: "0f172a", bg2: "1e293b", fg: "f8fafc", font: "Poppins", fontsize: 38, subsize: 50 } },
			{ name: "Logo carousel (non-stop)", tags: ["simple", "pro"], values: { faces: [SSO.assetBase() + "media/logo.png | Social Stream Ninja", "Thanks for watching | see you next stream", "Like & share | tell a friend"].join("\n"), rows: true, move: "spin", hold: 4, shape: "4", bg: "111827", bg2: "312e81", font: "Poppins", fontsize: 30 } }
		],
		css: [
			".lc{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;}",
			".lc-cube{position:relative;flex:0 0 auto;transform-style:preserve-3d;will-change:transform;}",
			".lc-face{position:absolute;left:0;top:0;width:100%;height:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:var(--lc-pad,12px);text-align:center;line-height:1.15;font-weight:700;border:1px solid rgba(255,255,255,.22);-webkit-backface-visibility:hidden;backface-visibility:hidden;}",
			".lc-face::after{content:'';position:absolute;left:0;top:0;right:0;bottom:0;background:#000;opacity:.5;pointer-events:none;transition:opacity var(--lc-turn,0s) ease;}",
			".lc-face.on::after{opacity:0;}",
			".lc-face img{display:block;max-width:100%;max-height:100%;}",
			".lc-face.cover{padding:0;} .lc-face.cover img{width:100%;height:100%;object-fit:cover;}",
			".lc-face span{display:block;width:100%;}",
			".lc-face .lc-sub{font-size:var(--lc-sub,.55em);font-weight:600;line-height:1.2;margin-top:.22em;opacity:.94;}",
			".lc-face.pic{flex-direction:column;} .lc-face.pic img{flex:1 1 0;width:100%;height:0;min-height:0;max-height:none;object-fit:contain;} .lc-face.pic > span{flex:0 0 auto;margin-top:.3em;}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var items = SSO.lines(c.faces);
			var sides = parseInt(c.shape, 10);
			if (sides !== 3 && sides !== 6) { sides = 4; }
			var upward = c.axis === "x";
			var angle = 360 / sides;
			var turn = Math.max(0.2, parseFloat(c.turn) || 0.9);
			var hold = Math.max(1, parseFloat(c.hold) || 5);
			var move = c.move === "spin" || c.move === "smooth" ? c.move : "step";
			// Turning the other way mirrors where the faces sit, so the list still plays top to bottom.
			var dir = c.reverse ? -1 : 1;
			// Respect the viewer's reduced-motion setting: faces still change, but cut instead of spinning.
			var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
			var stage = document.createElement("div");
			stage.className = "lc";
			var cube = document.createElement("div");
			cube.className = "lc-cube";
			// Shade a child layer; filters on the transformed faces can hide their backgrounds in OBS.
			if (!reduce) { cube.style.setProperty("--lc-turn", (move === "spin" ? Math.min(1.2, hold / 2) : turn) + "s"); }
			if (c.rows) { cube.style.setProperty("--lc-sub", (SSO.clamp(parseFloat(c.subsize) || 55, 20, 100) / 100) + "em"); }
			stage.appendChild(cube);
			root.appendChild(stage);
			if (!items.length) { return; }
			var faces = [];
			var i;
			for (i = 0; i < sides; i++) {
				var face = document.createElement("div");
				face.className = "lc-face";
				face.style.color = SSO.color(c.fg);
				face.style.fontFamily = SSO.fontStack(c.font);
				face.style.background = "linear-gradient(145deg," + SSO.color(c.bg2) + "," + SSO.color(c.bg) + ")";
				cube.appendChild(face);
				faces.push(face);
			}
			function isImage(line) {
				return /^(https?:)?\/\/|^data:image\/|^\.{0,2}\//i.test(line) || /\.(png|jpe?g|gif|webp|svg|avif)(\?.*)?$/i.test(line);
			}
			function fitText(face) {
				var span = face.querySelector("span");
				if (!span || !face.clientWidth) { return; }
				var size = c.fontsize;
				var style = window.getComputedStyle(face);
				var room = face.clientHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0);
				if (face.className.indexOf(" pic") !== -1) { room *= 0.42; }
				span.style.overflowWrap = "normal";
				span.style.fontSize = size + "px";
				// Long messages shrink to stay on the face instead of being cut off or split mid-word.
				while (size > 1 && (span.scrollWidth > span.clientWidth + 1 || span.offsetHeight > room)) {
					size = Math.max(1, Math.floor(size * 0.9));
					span.style.fontSize = size + "px";
				}
				// Only a single very long word can still be too wide at the smallest size; let that one break.
				if (span.scrollWidth > span.clientWidth + 1) { span.style.overflowWrap = "break-word"; }
			}
			function setFace(faceIndex, itemIndex) {
				var face = faces[((faceIndex % sides) + sides) % sides];
				var line = items[((itemIndex % items.length) + items.length) % items.length];
				if (face.getAttribute("data-line") === line) { return; }
				face.setAttribute("data-line", line);
				face.textContent = "";
				var lit = face.className.indexOf(" on") !== -1 ? " on" : "";
				var parts = c.rows ? line.split("|").map(function (p) { return p.trim(); }).filter(Boolean) : [line];
				if (parts.length > 1) {
					// A big first row with smaller rows under it; an image link first becomes a picture with a caption.
					var pic = isImage(parts[0]) ? parts.shift() : "";
					var block = document.createElement("span");
					parts.forEach(function (text, n) {
						var row = document.createElement("span");
						if (n > 0) { row.className = "lc-sub"; }
						row.textContent = text;
						block.appendChild(row);
					});
					face.className = "lc-face" + (pic ? " pic" : "") + lit;
					if (pic) {
						var shot = document.createElement("img");
						shot.alt = "";
						shot.onerror = function () { shot.style.visibility = "hidden"; };
						shot.src = pic;
						face.appendChild(shot);
					}
					face.appendChild(block);
					fitText(face);
					return;
				}
				line = parts[0] || line;
				if (isImage(line)) {
					var img = document.createElement("img");
					img.alt = "";
					img.onerror = function () { img.style.visibility = "hidden"; };
					img.src = line;
					face.className = "lc-face" + (c.fit === "cover" ? " cover" : "") + (face.className.indexOf(" on") !== -1 ? " on" : "");
					face.appendChild(img);
				} else {
					var span = document.createElement("span");
					span.textContent = line;
					face.className = "lc-face" + (face.className.indexOf(" on") !== -1 ? " on" : "");
					face.appendChild(span);
					fitText(face);
				}
			}
			// Faces this many steps away are turned away from the camera, so their content can be swapped unseen.
			var hidden = Math.ceil(sides / 4);
			var step = 0;
			var apothem = 0;
			function place() {
				cube.style.transform = "translateZ(" + (-apothem) + "px) " + (upward ? "rotateX(" + (dir * step * angle) + "deg)" : "rotateY(" + (-dir * step * angle) + "deg)");
			}
			function layout() {
				var W = root.clientWidth || 480, H = root.clientHeight || 360;
				var share = SSO.clamp(parseFloat(c.size) || 62, 20, 90) / 100;
				// The prism swings wider than one face while it turns; size the face so the whole turn stays inside the source.
				var swing = Math.sin(Math.PI / sides) / 1.12;
				var w = Math.max(40, Math.round(W * share * (upward ? 1 / 1.12 : swing)));
				var h = Math.max(30, Math.round(H * share * (upward ? swing : 1 / 1.12)));
				// A face size picked by hand wins over the automatic one (for long banner faces).
				if (parseFloat(c.facew) > 0) { w = Math.max(40, Math.round(W * Math.min(100, parseFloat(c.facew)) / 100)); }
				if (parseFloat(c.faceh) > 0) { h = Math.max(30, Math.round(H * Math.min(100, parseFloat(c.faceh)) / 100)); }
				apothem = Math.round(((upward ? h : w) / 2) / Math.tan(Math.PI / sides));
				cube.style.width = w + "px";
				cube.style.height = h + "px";
				// Padding follows the shorter side, so a wide banner face keeps room for its text.
				cube.style.setProperty("--lc-pad", Math.round(Math.min(w, h) * 0.07) + "px");
				stage.style.perspective = Math.round(Math.max(w, h) * 3.2) + "px";
				for (var k = 0; k < sides; k++) {
					faces[k].style.transform = (upward ? "rotateX(" + (-dir * k * angle) + "deg)" : "rotateY(" + (dir * k * angle) + "deg)") + " translateZ(" + apothem + "px)";
					fitText(faces[k]);
				}
				place();
			}
			// Light the front face before anything is measured, so it does not fade up from dim on load.
			faces[0].className += " on";
			for (i = -(hidden - 1); i <= hidden; i++) { setFace(i, i); }
			layout();
			window.addEventListener("resize", layout);
			var swapTimer = null;
			if (SSO.onCleanup) { SSO.onCleanup(root, function () { clearTimeout(swapTimer); window.removeEventListener("resize", layout); }); }
			if (items.length < 2) { return; }
			if (move === "spin" && !reduce) {
				// Non-stop rotation. Every slot facing the camera, plus the next one to come round, holds its item,
				// so each swap happens on a face that is still out of sight.
				var quarter = sides / 4, started = null, frameId = 0, alive = true, front = 0;
				if (SSO.onCleanup) { SSO.onCleanup(root, function () { alive = false; cancelAnimationFrame(frameId); }); }
				(function frame(now) {
					if (!alive) { return; }
					if (started === null) { started = now; }
					step = (now - started) / 1000 / hold;
					for (var slot = Math.floor(step - quarter) + 1; slot <= Math.ceil(step + quarter); slot++) { setFace(slot, slot); }
					var facing = Math.round(step);
					if (facing !== front) {
						var was = faces[((front % sides) + sides) % sides], next = faces[((facing % sides) + sides) % sides];
						was.className = was.className.replace(" on", "");
						if (next.className.indexOf(" on") === -1) { next.className += " on"; }
						front = facing;
					}
					place();
					frameId = requestAnimationFrame(frame);
				})(performance.now());
				return;
			}
			// Start animating only after the first placement, so the cube does not swing in on load.
			setTimeout(function () { if (!reduce) { cube.style.transition = "transform " + turn + "s " + (move === "smooth" ? "cubic-bezier(.45,.05,.55,.95)" : "cubic-bezier(.6,.04,.3,1)"); } }, 60);
			setInterval(function () {
				var leaving = faces[((step % sides) + sides) % sides];
				step++;
				var arriving = faces[((step % sides) + sides) % sides];
				leaving.className = leaving.className.replace(" on", "");
				if (arriving.className.indexOf(" on") === -1) { arriving.className += " on"; }
				place();
				// Once the turn has finished, load the upcoming item onto a face that is out of sight.
				clearTimeout(swapTimer);
				swapTimer = setTimeout(function () { setFace(step + hidden, step + hidden); }, reduce ? 0 : turn * 1000 + 40);
			}, (hold + (reduce ? 0 : turn)) * 1000);
		}
	});
})();
