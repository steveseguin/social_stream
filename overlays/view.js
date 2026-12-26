/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function (showOverlay) {
	var root = document.getElementById("sso-root");
	var params = new URLSearchParams(root.dataset.settings || location.search);
	var type = params.get("t") || "";
	// Downloaded HTML already has its scripts in order and has no URL query string.
	if (root.dataset.settings) { showOverlay(params, root, type); return; }
	var template = document.getElementById("overlay-packs");
	var packs;
	if (SSO.viewerPacks) {
		packs = SSO.viewerPacks(template, params);
	} else {
		// Older cached cores left pack selection to the viewer. Keep the same script order and style filters.
		var selected = false;
		packs = Array.prototype.filter.call(template.content.querySelectorAll("script"), function (pack) {
			var matches = type && type !== "*" && (pack.dataset.types || "").split(" ").indexOf(type) !== -1;
			if (type !== "*" && pack.dataset.styles && (!matches || pack.dataset.styles.split(" ").indexOf(params.get("style")) === -1)) { return false; }
			if (matches) { selected = true; }
			return true;
		});
		if (selected) {
			packs = packs.filter(function (pack) {
				return pack.dataset.types === "*" || (pack.dataset.types || "").split(" ").indexOf(type) !== -1;
			});
		}
	}
	var remaining = packs.length;
	packs.forEach(function (pack) {
		var script = document.createElement("script");
		script.async = false;
		script.src = pack.getAttribute("src");
		script.onload = script.onerror = function () {
			if (--remaining === 0) { showOverlay(params, root, type); }
		};
		document.head.appendChild(script);
	});
})(function (params, root, type) {
	var def = SSO.get(type);
	var cfg = def && SSO.readConfig(def, root.dataset.settings);
	if (cfg && root.dataset.picture) { cfg.embeddedPicture = root.dataset.picture; }
	var trigger = def && SSO.alertFor(def, cfg);

	// The alert box owns the session and plays this viewer through its existing hosted-moment channel.
	if (trigger && (params.get("session") || "").trim() && !params.has("preview") && !(params.has("hosted") && window.parent !== window)) {
		var alerts = new URL("../multi-alerts.html", location.href);
		var effect = new URL(location.href);
		["session", "password", "server", "server2", "server3", "localserver", "localserverport", "lanonly", "mindonation", "maxdonation", "donationmatch", "maxqueue"].forEach(function (key) {
			if (params.has(key)) { alerts.searchParams.set(key, params.get(key)); }
			effect.searchParams.delete(key);
		});
		alerts.searchParams.set("studiotrigger", trigger);
		alerts.searchParams.set("studioeffect", effect.pathname + effect.search);
		location.replace(alerts.href);
		return;
	}

	if (params.has("scale")) {
		var scale = parseFloat(params.get("scale"));
		if (isFinite(scale) && scale > 0) {
			root.style.transformOrigin = "0 0";
			root.style.transform = "scale(" + scale + ")";
			root.style.width = (100 / scale) + "%";
			root.style.height = (100 / scale) + "%";
		}
	}

	var css = params.get("css");
	if (css) {
		if (/^https?:\/\//i.test(css)) {
			var link = document.createElement("link");
			link.rel = "stylesheet";
			link.href = css;
			document.head.appendChild(link);
		} else {
			SSO.addStyle(css);
		}
	}
	var b64 = params.get("b64css") || params.get("cssb64");
	if (b64) {
		try { SSO.addStyle(decodeURIComponent(escape(atob(b64)))); } catch (e) { console.warn("Bad b64css", e); }
	}

	if (!def) {
		root.innerHTML = '<div class="sso-missing">Pick an overlay in the <a href="index.html">overlay gallery</a> to get a link.</div>';
		return;
	}

	SSO.describeDesign(def);
	if (cfg.font) { SSO.loadFont(cfg.font); }
	document.body.className = "sso-t-" + def.id;
	if (def.css) { SSO.addStyle(def.css, "sso-css-" + def.id); }

	// &hosted: another page (the alert box) embeds this overlay and plays it for real events. Nothing is drawn until that
	// page sends {ssoPlay: {name: ..., amount: ...}, ssoId: n}; {ssoStop: true} clears it early. It answers with
	// {ssoReady, ssoLength} once loaded, {ssoPlaying: seconds, ssoId} when a play starts and {ssoDone: true, ssoId} when it ends.
	var ctx = { params: params, preview: params.has("preview"), hosted: params.has("hosted") && window.parent !== window, playNow: false };
	if (SSO.enableMic) SSO.enableMic(def, root, cfg, ctx);
	// Track template timers so a replay doesn't leave old loops running.
	var timers = [];
	var nativeInterval = window.setInterval;
	// Heart games dispose their own scene timers. Their relay keeps polling totals across scene changes.
	if (!def.heartGame) {
		window.setInterval = function (fn, ms) { var id = nativeInterval(fn, ms); timers.push(id); return id; };
	}
	function clearRoot() {
		timers.forEach(function (id) { clearInterval(id); });
		timers = [];
		if (window.SSNSound) SSNSound.stop();
		SSO.cleanup(root);
		root.innerHTML = "";
	}
	function draw() {
		clearRoot();
		if (window.SSNSound) SSNSound.start(type, cfg, ctx);
		def.render(root, cfg, ctx);
		if (SSO.micDrawn) SSO.micDrawn();
	}

	if (cfg.huecycle > 0) {
		SSO.addStyle("@keyframes sso-hue{from{filter:hue-rotate(0deg)}to{filter:hue-rotate(360deg)}}");
		root.style.animation = "sso-hue " + (cfg.huecycle * 60) + "s linear infinite";
	}
	if (cfg.fadein > 0) {
		root.style.opacity = "0";
		root.style.transition = "opacity " + cfg.fadein + "s ease";
		setTimeout(function () { root.style.opacity = "1"; }, 50);
	}
	if (cfg.cycleshow > 0) {
		// Periodically fade the whole overlay out and back in (handy for socials that shouldn't sit there all stream).
		root.style.transition = "opacity 1.2s ease";
		var visibleNow = true;
		(function cycle() {
			setTimeout(function () {
				visibleNow = !visibleNow;
				if (window.SSNSound) SSNSound.cycle(visibleNow);
				root.style.opacity = visibleNow ? "1" : "0";
				cycle();
			}, (visibleNow ? cfg.cycleshow : cfg.cyclehide) * 1000);
		})();
	}
	var onlyScenes = String(cfg.scenes || "").split(",").map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
	function sceneVisible(name) {
		if (!onlyScenes.length || !name) { return; }
		root.style.visibility = onlyScenes.indexOf(String(name).toLowerCase()) === -1 ? "hidden" : "";
		if (window.SSNSound) SSNSound.show(!root.style.visibility);
	}
	if (onlyScenes.length && SSO.obs.available() && window.SSNSound) SSNSound.show(false);
	if (onlyScenes.length) { SSO.obs.scene(function (sc) { if (sc) { sceneVisible(sc.name); } }); }
	SSO.obs.on("obsSceneChanged", function (d) {
		sceneVisible(d.name);
		if (cfg.replay && !ctx.hosted) {
			// A redraw removes the original scene listener before it sees this change.
			if (def.petActions && (cfg.wake || def.cornerPet)) ctx.replayScene = d;
			draw();
			delete ctx.replayScene;
		}
	});

	// Hosted: the embedding page decides when it plays and plays its own sound, so the overlay's own triggers and sound
	// stay off. Older moments play "on load", which is what a play request then switches on for one run.
	function hostedQuiet(playing) {
		def.fields.forEach(function (field) {
			if (!ctx.studioAlert && field.group === "Sound" && field.type === "select") { cfg[field.key] = ""; }
			if (field.group === "When" && field.key === "onload") { cfg.onload = !!playing; }
			if (field.group === "When" && field.key === "onshow") { cfg.onshow = false; }
			if (field.group === "When" && field.key === "every") { cfg.every = 0; }
			if (ctx.studioAlert && field.group === "When" && field.key === "after") { cfg.after = "clear"; }
		});
	}
	function tell(message) { try { window.parent.postMessage(message, "*"); } catch (e) {} }
	if (!ctx.hosted) {
		var libs = def.libs || [];
		if (def.petActions && cfg.wake && SSO.petEvents.enabled(def, cfg) && !ctx.preview && cfg.session.trim() && SSO.petEvents.needsSession(cfg)) {
			libs = libs.slice();
			if (!window.SocialStreamLocalServer) libs.push("js/local-server-url.js");
			if (!SSO.arcade) libs.push("overlays/templates/arcade-kit.js");
			if (!window.SSNSessionStats && libs.indexOf("shared/session-stats.js") < 0) libs.push("shared/session-stats.js");
			if (!window.getDonationValueUSD && libs.indexOf("currency.js") < 0) libs.push("currency.js");
			if (!window.SSNOverlayControl && (params.has("server") || params.has("server2"))) libs.push("shared/overlay-control-transport.js");
		}
		SSO.loadScripts(libs, draw);
	} else {
		hostedQuiet(false);
		// playId: the play in progress (0 = none). stageBusy: a moment's stage says whether it still has something on screen.
		var playId = 0, playStart = 0, playLength = 0, stageBusy = false, libsReady = false;
		SSO.momentState = function (busy) { stageBusy = !!busy; };
		var endPlay = function (id, report) {
			if (id !== playId) { return; }
			playId = 0;
			ctx.playNow = false;
			clearRoot();
			if (report) { tell({ ssoDone: true, ssoId: id }); }
		};
		// A play is over once its time is up and its stage has gone quiet. If the stage never says so (the source was
		// hidden mid-play, or the overlay has no stage), it is ended a little later regardless.
		var watch = function (id) {
			if (id !== playId) { return; }
			var late = (performance.now() - playStart) / 1000 - playLength;
			// (On a machine so slow that frames are capped, the animation runs behind the clock: allow up to twice its length.)
			if ((late >= 1.2 && !stageBusy) || late >= Math.max(20, playLength)) { endPlay(id, true); return; }
			setTimeout(function () { watch(id); }, 250);
		};
		SSO.loadScripts(def.libs || [], function () {
			libsReady = true;
			tell({ ssoReady: def.id, ssoLength: Number(cfg[def.alertDuration || "length"]) || 0 });
		});
		window.addEventListener("message", function (e) {
			var d = e.data;
			if (e.source !== window.parent || !d || typeof d !== "object") { return; }
			if (d.ssoStop) { endPlay(playId, false); return; }
			if (!libsReady || !d.ssoPlay || typeof d.ssoPlay !== "object") { return; }
			// Only settings this overlay marks as fillable from an event, read through the same checks as the link.
			var live = new URLSearchParams(location.search);
			// field.live is true (filled from the value of the same name) or the name of the value to use ("name", "amount", "count").
			def.fields.forEach(function (field) {
				var from = field.live === true ? field.key : field.live;
				if (!from || field.global || d.ssoPlay[from] == null) { return; }
				live.set(field.key, String(d.ssoPlay[from]).slice(0, 300));
			});
			cfg = SSO.readConfig(def, "?" + live.toString());
			ctx.studioAlert = d.ssoStudioAlert === true || d.ssoStudioDonation === true;
			ctx.donationUSD = Number.isFinite(d.ssoDonationUSD) ? d.ssoDonationUSD : 0;
			if (ctx.studioAlert && typeof def.alertTrigger === "function") {
				var values = d.ssoPlay, count = Number(values.count) || 0;
				var suffix = trigger === "raid" && count ? count + (count === 1 ? " raider" : " raiders") : values.amount;
				ctx.alertDetail = trigger === "hype" ? (count ? "Level " + count : "") : [values.name, suffix].filter(Boolean).join(" · ");
			}
			hostedQuiet(true);
			ctx.playNow = true;
			playId = typeof d.ssoId === "number" ? d.ssoId : -1;
			playStart = performance.now();
			playLength = Number(cfg[def.alertDuration || "length"]) || (def.alertDuration ? 8 : 12);
			stageBusy = false;
			draw();
			tell({ ssoPlaying: playLength, ssoId: playId });
			watch(playId);
		});
	}
	// A still picture keeps its settings after the #, so the editor can change them without loading the page again.
	if (def.still) { window.addEventListener("hashchange", function () { cfg = SSO.readConfig(def); draw(); }); }
});
