/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	if (!window.SSNMic) return;
	var effects = ("fireworks skyfall coins3d moment parade seasonalvisitor sleighflyby tomatosplat donuttoss glassbreak " +
		"popcornpanic krakenink potionspill pinataparty cuckoocall cookieheist ufopickup prizeclaw nutcrackerdrum northpoleparcel penguintoast frostmimic " +
		"storm meteor supernova dragon launch vault clink levelup stickerpop followburst").split(" ");
	var designs = ("visualizer decks nowplaying frame headerbar infocycle sidepanels topbottom pixelscenes backdrop screen countscreen rules vscreen " +
		"lowerthird lowerthirdfx streamername vkit xmasframe status playercard banner title pets cat napcorner clover diorama photo bounce logocube " +
		"disco3d midnight liquidlight groovetrip ambient garland corners socialline campfire fireplace floaties lanterns3d fishtank seasonal seasonfx seasonstrip winterstrip xmasfall " +
		"splat island3d trophy3d city pixelcrossing tinyworld habitats wilds retro8 retro3d arcadebreak kaiju world2077 world2277 orbitaldock deepspace tipbar tipcta bpm").split(" ");
	// Listening rooms already have their own beat selector and direct capture.
	SSO.micConfig = function (def,cfg) {
		if (def.id === "listening" && cfg.sync === "app") return Object.assign({},cfg,{ssninput:"app",ssnmic:"1"});
		return cfg;
	};
	SSO.micFields = function (def) {
		var burst = effects.indexOf(def.id) !== -1;
		var listening = def.id === "listening";
		if (!listening && !burst && designs.indexOf(def.id) < 0) return;
		var modes = SSNMic.modes, on = listening ? {sync:"app"} : {ssnmic:"!"};
		if (!listening) def.fields.push(
			{ key:"ssnmic", label:"React to sound", group:"Microphone", type:"select", options:burst ? [modes[0],modes[3]] : modes, default:"", keep:true },
			{ key:"ssninput", label:"Input", group:"Microphone", type:"select", options:SSNMic.inputs, default:"mic", keep:true, show:on,
				help:"Direct mic access in OBS may need a startup flag." }
		);
		def.fields.push(
			{ key:"ssngain", label:"Sensitivity", group:"Microphone", type:"range", default:10, min:1, max:60, step:1, show:on, keep:true },
			{ key:"ssngate", label:"Noise gate (dB)", group:"Microphone", type:"range", default:-48, min:-80, max:-15, step:1, show:on, keep:true }
		);
		if (!listening) def.fields.push(
			{ key:"ssncooldown", label:"Cooldown (seconds)", group:"Microphone", type:"range", default:3, min:0.5, max:60, step:0.5, show:{ssnmic:"peak"}, keep:true }
		);
		def.fields.push({ key:"ssnvoice", label:"Voice focus", group:"Microphone", type:"bool", default:false, keep:true,
			show:listening ? on : {ssnmic:"!",ssninput:"!obs"}, tip:"Ignore short clicks, low hum and high hiss" });
		if (def.fields.some(function (field) { return field.key === "ssnmusic"; })) {
			def.fields.push({ key:"ssnduck", label:"Lower music while speaking", group:"Microphone", type:"bool", default:false, keep:true,
				show:Object.assign({ssnmusic:true},on), tip:"Fade music down while the input is active" });
		}
		if (listening) return;
		if (burst) def.micBurst = true;
		else def.fields.push({ key:"ssnlook", label:"Extra effect", group:"Microphone", type:"select", default:"", keep:true, show:on,
			options:[["","None"],["glow","Glow"],["color","Color shift"],["pulse","Brightness pulse"]] });
	};

	// One receiver per display, including when an OBS scene change replays the design.
	SSO.enableMic = function (def, root, cfg, ctx) {
		cfg = SSO.micConfig(def,cfg);
		if (!cfg.ssnmic || ctx.hosted || ctx.params.has("demo") || ctx.params.has("staticart")) return;
		var test;
		if (ctx.preview || window.parent !== window) {
			if (ctx.params.get("preview") !== "mic" || window.parent === window) return;
			try { test = window.parent.SSO.testMic; } catch (e) {}
			if (!test || !test.live) return;
		}
		var id = def.id, busyUntil = 0;
		if (id === "moment" && cfg.kind !== "hype") return;
		if (def.micBurst) {
			// Only the artwork plays. Never fill viewer/event fields or the sample amount.
			def.fields.forEach(function (field) {
				if (field.live) cfg[field.key] = field.type === "text" ? "" : 0;
			});
			if (id !== "moment") { cfg.label = ""; cfg.caption = false; }
			if (id === "fireworks") cfg.mode = "show";
			if (id === "skyfall") cfg.mode = "burst";
			if (id === "coins3d") { cfg.when = "burst"; cfg.onshow = false; }
			ctx.micTrigger = function (fire, duration) {
				ctx.fireMic = function () {
					var now = performance.now();
					if (now < busyUntil) return;
					busyUntil = now + (duration || 0) * 1000;
					fire();
				};
			};
		}
		var previous = -1, meters;
		function paint(mic, peak) {
			if (peak && ctx.fireMic && root.style.visibility !== "hidden" && root.style.opacity !== "0") ctx.fireMic();
			if (def.micBurst) return;
			if (meters && (mic.level || previous !== 0)) {
				meters.forEach(function (meter) {
					var bars = meter.children;
					for (var i = 0; i < bars.length; i++) {
						bars[i].style.transform = "scaleY(" + (.025 + .975 * mic.band(i,bars.length)) + ")";
					}
				});
			}
			var level = Math.round(mic.level * 100) / 100;
			if (level === previous) return;
			previous = level;
			root.style.setProperty("--mic",level);
			if (cfg.ssnlook) {
				document.body.style.filter = !level ? "" : cfg.ssnlook === "color" ? "hue-rotate(" + Math.round(level * 110) + "deg)" :
					cfg.ssnlook === "glow" ? "drop-shadow(0 0 " + level * 12 + "px rgba(90,220,255," + level + ")) brightness(" + (1 + .16*level) + ")" :
					"brightness(" + (1 + .35*level) + ")";
			}
			if (id === "status") {
				var badge = root.querySelector(".st-speaking");
				if (badge) badge.classList.toggle("on",level > .05);
			}
		}
		if (test) {
			SSO.mic = test;
			SSO.testPaint = paint;
		} else SSO.mic = SSNMic.start(cfg,paint);
		if (def.micBurst || id === "listening") return;
		root.style.setProperty("--mic","0");
		var selector = {
			frame:".cam,.frame", lowerthird:".lt", headerbar:".sx-bg", infocycle:".sx-bg", cat:".cat-box",
			napcorner:".np-ear", tipbar:".tb-heart", vkit:".vk-head", playercard:".pc-avatar",
			title:".title", streamername:".sign"
		};
		var css = ".sx-eq i,.pp-eq i{animation:none!important;height:100%}" +
			".fm-meter i{animation:none!important;transform:rotate(calc(-35deg + var(--mic)*70deg))!important}" +
			".lt.microom .lt-show:before{transform:scaleY(calc(.35 + var(--mic)*1.5))}" +
			".np-ear{animation:none!important;transform:rotate(calc(var(--mic)*-22deg))}" +
			".cat-box.hidden{opacity:var(--mic);transform:translateY(calc(100% - var(--mic)*100%))}";
		SSO.addStyle(css);
		SSO.micDrawn = function () {
			previous = -1;
			meters = root.querySelectorAll(".sx-eq,.pp-eq");
			paint(SSO.mic,false);
			if (id === "status") {
				var lamp = document.createElement("span");
				lamp.className = "st-b st-speaking"; lamp.textContent = "MIC";
				lamp.style.backgroundColor = "#127464";
				root.querySelector(".st").appendChild(lamp);
				return;
			}
			if (["visualizer","decks","bpm","nowplaying","pets","napcorner"].indexOf(id) >= 0 ||
				(id === "frame" && cfg.motion !== false && ["cam-waveform","cam-shortwave","cam-mixer","hud"].indexOf(cfg.style) >= 0) ||
				(id === "pixelscenes" && (cfg.scene === "radio" || cfg.scene === "crt")) || meters.length) return;
			var engine = cfg.engine || cfg.backdrop;
			if (engine === "equalizer" || engine === "lasers" || engine === "px-radio" || engine === "px-crt") return;
			var target = selector[id] && root.querySelector(selector[id]) || root;
			var speaker = "frame lowerthird lowerthirdfx streamername vkit xmasframe playercard banner title cat clover bounce logocube tipbar tipcta socialline".split(" ").indexOf(id) >= 0;
			if (speaker) {
				target.style.filter = "brightness(calc(1 + var(--mic)*.12)) drop-shadow(0 0 calc(var(--mic)*9px) rgba(100,225,255,var(--mic)))";
			} else {
				// Preserve the lightest detail in daytime backgrounds, especially the snow on the ski hill.
				var lift = id === "tinyworld" && cfg.world === "skihill" ? ".02" : ".09";
				target.style.filter = "brightness(calc(1 + var(--mic)*" + lift + ")) saturate(calc(1 + var(--mic)*.22))";
			}
		};
	};
})();
