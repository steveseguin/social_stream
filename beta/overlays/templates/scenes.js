/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Scenes & frames static overlay templates. */
(function () {
	"use strict";
	var esc = SSO.esc;

	// ---------------------------------------------------------------- full scenes
	var BACKDROPS = [["aurora", "Aurora gradient"], ["waves", "Soft waves"], ["stars", "Starfield"], ["grid", "Synthwave grid"], ["bokeh", "Bokeh lights"], ["rain", "Rainy window"], ["matrix", "Code rain"], ["embers", "Rising embers"], ["vhs", "VHS static"], ["blocks", "Blocky world"], ["solid", "Solid colour"], ["none", "Transparent"]];

	// Canvas particle backdrops: rain streaks, falling code, rising embers.
	function particles(canvas, kind, color, color2, speed) {
		var ctx = canvas.getContext("2d");
		var alive = true, frameId, last = performance.now();
		SSO.onCleanup(canvas, function () { alive = false; cancelAnimationFrame(frameId); window.removeEventListener("resize", size); });
		var list = [];
		var glyphs = "01アイウエオカキクケコサシスセソ<>/{}[]#$%&*";
		function size() {
			canvas.width = canvas.clientWidth || window.innerWidth;
			canvas.height = canvas.clientHeight || window.innerHeight;
			list = [];
			var density = SSO.clamp(Math.sqrt(canvas.width * canvas.height / 1400000), 0.35, 2);
			var n = kind === "matrix" ? Math.ceil(canvas.width / 18) : Math.round((kind === "rain" ? 220 : 90) * density);
			for (var i = 0; i < n; i++) {
				list.push({ x: kind === "matrix" ? i * 18 : Math.random() * canvas.width, y: Math.random() * canvas.height, v: kind === "matrix" ? 2 + Math.random() * 4 : kind === "rain" ? 9 + Math.random() * 8 : 0.4 + Math.random() * 1.2, l: 10 + Math.random() * 18, s: Math.random() });
			}
		}
		size();
		window.addEventListener("resize", size);
		(function frame(now) {
			if (!alive) { return; }
			var step = SSO.frameDelta(now - last) * 60 * speed; last = now;
			if (kind === "matrix") {
				ctx.fillStyle = "rgba(0,0,0," + (1 - Math.pow(0.88, step)) + ")";
				ctx.fillRect(0, 0, canvas.width, canvas.height);
				ctx.font = "16px monospace";
			} else {
				ctx.clearRect(0, 0, canvas.width, canvas.height);
			}
			for (var i = 0; i < list.length; i++) {
				var p = list[i];
				if (kind === "rain") {
					ctx.strokeStyle = color;
					ctx.globalAlpha = 0.14 + p.s * 0.45;
					ctx.lineWidth = 0.6 + p.s * 1.25;
					ctx.beginPath();
					ctx.moveTo(p.x, p.y);
					ctx.lineTo(p.x - p.l * 0.12, p.y + p.l);
					ctx.stroke();
					var fall = (6 + p.s * 11) * step;
					p.y += fall;
					p.x -= fall * 0.12;
					if (p.x < -2) { p.x += canvas.width + 5; }
					if (p.y > canvas.height) { p.y = -p.l; p.x = Math.random() * canvas.width; }
				} else if (kind === "matrix") {
					// Write whole rows, even when a low frame rate advances several glyphs.
					var next = p.y + p.v * 2.4 * step;
					for (var row = Math.floor(p.y / 18) + 1; row <= next / 18; row++) {
						ctx.fillStyle = Math.random() < 0.055 ? "#eaffef" : color;
						ctx.fillText(glyphs.charAt(Math.floor(Math.random() * glyphs.length)), p.x, row * 18);
					}
					p.y = next > canvas.height + 20 ? -20 - Math.random() * canvas.height * 0.28 : next;
				} else {
					ctx.globalAlpha = Math.max(0, Math.min(1, p.y / canvas.height)) * (0.5 + p.s * 0.5);
					ctx.fillStyle = p.s > 0.5 ? color : color2;
					ctx.beginPath();
					ctx.arc(p.x, p.y, 1 + p.s * 2.5, 0, 6.283);
					ctx.fill();
					p.y -= p.v * step;
					p.x += Math.sin((p.y + p.s * 100) / 40) * 0.6 * step;
					if (p.y < -10) { p.y = canvas.height + 10; p.x = Math.random() * canvas.width; }
				}
			}
			ctx.globalAlpha = 1;
			frameId = requestAnimationFrame(frame);
		})(last);
	}

	function backdrop(root, kind, c1, c2, c3, speed) {
		var bg = document.createElement("div");
		bg.className = "scn-bg scn-k-" + kind;
		bg.style.setProperty("--scn-speed", speed);
		var a = SSO.color(c1), b = SSO.color(c2), d = SSO.color(c3);
		if (kind === "solid") {
			bg.style.background = a;
		} else if (kind === "aurora") {
			bg.style.background = a;
			bg.innerHTML = '<i style="background:radial-gradient(closest-side,' + b + ',transparent)"></i><i style="background:radial-gradient(closest-side,' + d + ',transparent)"></i><i style="background:radial-gradient(closest-side,' + b + ',transparent)"></i>';
		} else if (kind === "waves") {
			bg.style.background = "linear-gradient(160deg," + a + "," + SSO.rgba(c2, 1) + ")";
			var waves = "";
			for (var w = 0; w < 3; w++) {
				waves += '<svg viewBox="0 0 1200 200" preserveAspectRatio="none" style="bottom:' + (w * 6) + '%;opacity:' + (0.25 + w * 0.15) + ';animation-duration:' + (18 + w * 7) / speed + 's"><path d="M0 100 Q150 ' + (40 + w * 20) + ' 300 100 T600 100 T900 100 T1200 100 V300 H0Z" fill="' + d + '"/></svg>';
			}
			bg.innerHTML = waves;
		} else if (kind === "stars") {
			bg.style.background = "radial-gradient(ellipse at 50% 120%," + b + "," + a + " 70%)";
			var canvas = document.createElement("canvas");
			bg.appendChild(canvas);
			stars(canvas, d, speed);
		} else if (kind === "grid") {
			bg.style.background = "linear-gradient(180deg," + a + " 0%," + SSO.rgba(c2, 1) + " 58%," + a + " 58%)";
			bg.innerHTML = '<div class="scn-sun" style="background:linear-gradient(180deg,' + d + "," + b + ')"></div>' +
				'<svg class="scn-horizon" viewBox="0 0 800 110" preserveAspectRatio="none" aria-hidden="true"><path d="M-2 42L54 16 126 73 162 55 251 102 319 87 393 110 465 95 513 104 607 60 643 74 741 24 802 51V112H-2Z" fill="' + a + '" stroke="' + d + '" stroke-width="1.3"/>' +
				'<path d="M54 16L23 110 126 73 105 110M162 55L137 110 204 77 224 110M607 60L566 110 643 74 691 110 741 24 795 110" fill="none" stroke="' + d + '" opacity=".48"/></svg>' +
				'<div class="scn-grid" style="background-image:linear-gradient(' + d + ' 2px,transparent 2px),linear-gradient(90deg,' + d + ' 2px,transparent 2px)"></div>';
		} else if (kind === "bokeh") {
			bg.style.background = "linear-gradient(135deg," + a + "," + SSO.rgba(c2, 1) + ")";
			var dots = "";
			for (var i = 0; i < 26; i++) {
				var size = 40 + Math.random() * 160;
				dots += '<i style="left:' + (Math.random() * 100) + "%;top:" + (Math.random() * 100) + "%;width:" + size + "px;height:" + size + "px;background:" + (i % 2 ? d : b) + ";animation-delay:-" + (Math.random() * 20 / speed) + "s;animation-duration:" + (14 + Math.random() * 16) / speed + 's"></i>';
			}
			bg.innerHTML = dots;
		}
		if (kind === "rain" || kind === "matrix" || kind === "embers") {
			bg.style.background = kind === "matrix" ? "#000" : kind === "rain" ? "linear-gradient(180deg," + a + "," + SSO.rgba(c2, 1) + ")" : "radial-gradient(ellipse at 50% 110%," + b + "," + a + " 70%)";
			var pc = document.createElement("canvas");
			bg.appendChild(pc);
			particles(pc, kind, kind === "matrix" ? d : kind === "rain" ? "#cfe6ff" : d, b, speed);
			if (kind === "rain") { bg.insertAdjacentHTML("beforeend", '<div style="position:absolute;left:0;top:0;right:0;bottom:0;background:radial-gradient(ellipse at 30% 40%,rgba(255,200,120,.18),transparent 60%);"></div>'); }
		} else if (kind === "vhs") {
			bg.style.background = a;
			bg.innerHTML = '<div class="scn-vhs-noise"></div><div class="scn-vhs-line"></div><div class="scn-vhs-scan"></div><div class="scn-vhs-tag">PLAY ▶</div>';
		} else if (kind === "blocks") {
			bg.style.background = "linear-gradient(180deg,#6fb6ff 0%,#a8d8ff 62%)";
			var clouds = '<div class="scn-block-sun"></div>';
			for (var cl = 0; cl < 5; cl++) { clouds += '<i style="top:' + (6 + cl * 9) + "%;width:" + (11 + cl * 3) + "vmin;animation-duration:" + (60 + cl * 25) / speed + "s;animation-delay:-" + (cl * 29 + 13) / speed + 's"></i>'; }
			bg.innerHTML = clouds + '<svg class="scn-hills" viewBox="0 0 320 96" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">' +
				'<path fill="#86b9d6" d="M0 96V35H24V21H40V9H64V21H80V36H96V52H128V67H176V54H208V36H224V25H240V12H272V30H288V45H320V96Z"/>' +
				'<path fill="#e3f7ff" d="M24 32V21H40V9H64V21H80V32H57V26H46V32ZM224 34V25H240V12H272V30H257V25H248V34Z"/>' +
				'<path fill="#499696" d="M0 96V47H18V61H58V52H92V65H111V73H208V60H243V73H269V61H286V49H320V96Z"/>' +
				'<path fill="#29745a" d="M0 96V72H25V80H58V88H107V83H132V89H241V80H282V72H320V96Z"/>' +
				'<g id="scn-fir"><path fill="#674536" d="M-2 96V69H2V96Z"/><path fill="#206650" d="M-15 81V69H-11V56H-6V44H6V56H11V69H15V81Z"/><path fill="#489858" d="M0 44H-6V56H-11V69H-15V78H0Z"/></g>' +
				'<use href="#scn-fir" x="38"/><use href="#scn-fir" x="69" y="17"/><use href="#scn-fir" x="264" y="12"/><use href="#scn-fir" x="298"/></svg><div class="scn-blocks-ground"></div>';
		}
		root.appendChild(bg);
	}

	function stars(canvas, color, speed) {
		var ctx = canvas.getContext("2d");
		var alive = true, frameId, last = performance.now();
		SSO.onCleanup(canvas, function () { alive = false; cancelAnimationFrame(frameId); window.removeEventListener("resize", size); });
		var list = [];
		function size() {
			canvas.width = canvas.clientWidth || window.innerWidth;
			canvas.height = canvas.clientHeight || window.innerHeight;
			list = [];
			var n = Math.round(canvas.width * canvas.height / 4000);
			for (var i = 0; i < n; i++) {
				list.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: Math.random() * 1.6 + 0.3, p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.8, v: 0.05 + Math.random() * 0.25 });
			}
		}
		size();
		window.addEventListener("resize", size);
		(function frame(t) {
			if (!alive) { return; }
			var step = SSO.frameDelta(t - last) * 60 * speed; last = t;
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			ctx.fillStyle = color;
			for (var i = 0; i < list.length; i++) {
				var s = list[i];
				s.x -= s.v * step;
				if (s.x < -2) { s.x = canvas.width + 2; }
				ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.p + (t || 0) / 1000 * s.s * speed));
				ctx.beginPath();
				ctx.arc(s.x, s.y, s.r, 0, 6.283);
				ctx.fill();
			}
			frameId = requestAnimationFrame(frame);
		})(last);
	}

	var SCREEN_BACKDROPS = (SSO.ENGINE_LIST || []).concat(BACKDROPS, [["copper-griffin", "The Copper Griffin"], ["moonvault", "Moonvault observatory"], ["night-heron", "Night heron marsh"], ["emerald-fanlight", "Emerald cinema"], ["palm-run", "Palm Run motor inn"], ["aftershift-garage", "Aftershift garage"], ["switchback-lookout", "Switchback lookout"], ["spoke-check", "Spoke Check BMX"], ["gravel-hour", "Gravel Hour night rally"], ["button-room", "Button Room poker"], ["rouge-hour", "Rouge Hour cabaret"], ["variation-board", "The Variation chessboard"]]);
	var PHOTO_SCREENS = ["copper-griffin", "moonvault", "emerald-fanlight", "palm-run", "aftershift-garage", "switchback-lookout", "spoke-check", "gravel-hour", "rouge-hour", "button-room"];
	var hearthPosition = {};
	[
		["yule-lodge", "Christmas at the snow lodge", "2%"], ["peppermint-morning", "Farmhouse Christmas morning", "98%"],
		["noel-library", "Christmas Eve in the library", "2%"], ["city-christmas", "Christmas above the city", "99%"]
	].forEach(function (room) {
		SCREEN_BACKDROPS.push([room[0], room[1]]);
		PHOTO_SCREENS.push(room[0]);
		hearthPosition[room[0]] = room[2];
	});
	var MAZES = ["maze", "hedgemaze", "clockmaze", "snowmaze"];

	function startBackground(id, host, options, config) {
		if ((config.localtime || config.liveweather) && SSO.startLocalBackground) {
			SSO.startLocalBackground(id, host, options, config);
		} else {
			SSO.startEngine(id, host, options);
		}
	}

	SSO.register({
		id: "screen",
		name: "Starting soon / BRB / ending",
		category: "scenes",
		description: "Full-screen scenes for starting soon, be right back and ending: animated backgrounds (nebula, fractal zoom, jellyfish, city drive, flappy bird, maze…), countdown, socials and a QR code.",
		size: [1920, 1080],
		fields: [
			{ key: "title", label: "Title", type: "text", group: "Content", default: "Starting soon" },
			{ key: "subtitle", label: "Subtitle", type: "text", group: "Content", default: "Grab a drink, the stream is about to begin" },
			{ key: "minutes", label: "Countdown minutes (0 = none)", type: "number", group: "Content", default: 5, min: 0, max: 600, step: 0.5 },
			{ key: "target", label: "…or count down to (HH:MM, 12-31T23:59 every year, or 2026-12-31T23:59)", type: "text", group: "Content", default: "" },
			{ key: "countlabel", label: "Countdown label", type: "text", group: "Content", default: "" },
			{ key: "endtext", label: "Text when the countdown ends", type: "text", group: "Content", default: "Any second now…" },
			{ key: "messages", label: "Rotating messages", type: "textarea", group: "Content", default: "" },
			{ key: "words", label: "Words for the hangman background (WORD|hint, one per line)", type: "textarea", group: "Content", default: "MINECRAFT|A blocky game\nSPEEDRUN|Gotta go fast\nBOSS FIGHT|Final level", show: { backdrop: "wordgame" } },
			SSO.f.socials(""),
			SSO.f.iconStyle("brand"),
			{ key: "socialsfade", label: "Socials: show for N seconds, then hide for N (0 = always show)", type: "number", group: "Socials", default: 0, min: 0, max: 600, step: 1 },
			{ key: "qr", label: "QR code link (blank = none)", type: "text", group: "Socials", default: "" },
			{ key: "qrcaption", label: "QR caption", type: "text", group: "Socials", default: "Scan to follow" },
			{ key: "backdrop", label: "Background", type: "select", group: "Background", default: "nebula", options: SCREEN_BACKDROPS },
			{ key: "motion", label: "Motion", type: "bool", group: "Background", default: true, show: { backdrop: PHOTO_SCREENS } },
			{ key: "ante", label: "Ante", type: "text", group: "Content", default: "", show: { backdrop: "button-room" } },
			{ key: "fen", label: "Chess position (FEN)", type: "text", group: "Content", default: "6k1/5ppp/8/8/8/8/4RPPP/6K1 w - - 0 1", show: { backdrop: "variation-board" } },
			{ key: "solution", label: "Move at zero (SAN)", type: "text", group: "Content", default: "", help: "Enter a legal move such as Re8# to reveal it when the countdown ends.", show: { backdrop: "variation-board" } },
			{ key: "ticketshop", label: "Shop name", type: "text", group: "Content", default: "Aftershift Motor Works", show: { backdrop: "aftershift-garage", layout: "split", panel: false } },
			{ key: "mazetimer", label: "Finish maze with countdown", type: "bool", group: "Background", default: false, show: { backdrop: MAZES } },
			{ key: "c1", label: "Background colour 1", type: "color", group: "Background", default: "0b0420", show: { backdrop: "!stormfield" } },
			{ key: "c2", label: "Background colour 2", type: "color", group: "Background", default: "7b2ff7", show: { backdrop: "!stormfield" } },
			{ key: "c3", label: "Background colour 3", type: "color", group: "Background", default: "00e5ff", show: { backdrop: "!stormfield" } },
			SSO.f.country("country", "us", "Flag country", "Background", { backdrop: "flag" }),
			{ key: "flagmono", label: "Black & white flag", type: "bool", group: "Background", default: false, show: { backdrop: "flag" } },
			{ key: "speed", label: "Animation speed", type: "range", group: "Background", default: 1, min: 0.1, max: 4, step: 0.1 },
			{ key: "dim", label: "Darken background for readability", type: "range", group: "Background", default: 0.15, min: 0, max: 0.9, step: 0.05 },
			{ key: "layout", label: "Text layout", type: "select", group: "Layout", default: "center", options: [["center", "Centered"], ["top", "Across the top"], ["bottom", "Across the bottom"], ["split", "Text left, socials & QR right"], ["corner", "Small card in the corner"], ["lower-right", "Lower right"]] },
			{ key: "panel", label: "Frosted glass panel behind the text", type: "bool", group: "Layout", default: false },
			{ key: "camspot", label: "Leave a webcam spot", type: "select", group: "Layout", default: "", options: [["", "No"], ["left", "Left side"], ["right", "Right side"]] },
			{ key: "fg", label: "Text colour", type: "color", group: "Text", default: "ffffff" },
			{ key: "accent", label: "Accent colour", type: "color", group: "Text", default: "67e8f9" },
			SSO.f.font("Montserrat"),
			{ key: "fontsize", label: "Title size", type: "range", group: "Text", default: 120, min: 30, max: 300, step: 2 },
			{ key: "upper", label: "UPPERCASE title", type: "bool", group: "Text", default: false }
		].concat(SSO.fxFields("Text")),
		presets: [
			{ name: "Nebula", tags: ["elegant", "cyber"], values: { panel: true, layout: "center", font: "Montserrat", fontsize: 128, socials: "twitch:yourname,youtube:@yourname,discord:discord.gg/yourname" } },
			{ name: "The Copper Griffin - short rest (BRB)", tags: ["tabletop", "fantasy", "dnd", "cozy"], thumbnail: "thumbs/copper-griffin-brb.webp", values: { backdrop: "copper-griffin", title: "Short rest", subtitle: "We'll be right back", minutes: 10, endtext: "Returning shortly", layout: "split", dim: .1, fg: "fff1cf", accent: "f0c180", font: "Playfair Display", fontsize: 112 } },
			{ name: "Moonvault - session starting soon", tags: ["tabletop", "fantasy", "dnd", "elegant"], thumbnail: "thumbs/moonvault-start.webp", values: { backdrop: "moonvault", title: "Gather your party", subtitle: "Session starting soon", minutes: 5, endtext: "Starting shortly", layout: "split", dim: .1, fg: "fff2d6", accent: "9fe6e0", font: "Cinzel", fontsize: 98 } },
			{ name: "Storm Field by Loktar", tags: ["spooky", "retro"], thumbnail: "thumbs/storm-field-starting-soon.webp", values: { backdrop: "stormfield", title: "Starting soon...", subtitle: "", minutes: 0, layout: "lower-right", panel: false, font: "Anton", fontsize: 64, dim: 0 } },
			{ name: "Neon jellyfish", tags: ["cyber", "elegant"], values: { backdrop: "jellyfish", c1: "02101f", c2: "ff4fd8", c3: "38f9ff", font: "Poppins", fx: "neon", fx1: "38f9ff", fx3: "ff4fd8", fontsize: 120, dim: 0 } },
			{ name: "Fractal dive", tags: ["cyber", "retro"], values: { backdrop: "mandelbrot", c1: "020014", c2: "ff3ec8", c3: "00e5ff", title: "Starting soon", subtitle: "falling into the stream…", font: "Audiowide", fontsize: 110, panel: true, dim: 0.1 } },
			{ name: "Morphing Julia", tags: ["elegant"], values: { backdrop: "julia", c1: "05010f", c2: "ff6a00", c3: "7b2ff7", font: "Cinzel", fx: "gold", fontsize: 120, dim: 0.25 } },
			{ name: "Neon tunnel", tags: ["cyber", "gaming"], values: { backdrop: "tunnel", c1: "04000c", c2: "ff00e6", c3: "00fff0", font: "Orbitron", upper: true, fontsize: 100, fx: "glitch", fx1: "ff00e6", fx2: "00fff0", dim: 0 } },
			{ name: "Hyperspace", tags: ["cyber", "gaming"], values: { backdrop: "warp", title: "Jumping to lightspeed", subtitle: "stream starting soon", font: "Russo One", fontsize: 100, upper: true, dim: 0 } },
			{ name: "Spiral galaxy", tags: ["elegant"], values: { backdrop: "galaxy", c1: "02010a", c2: "ffb36b", c3: "6d8bff", layout: "bottom", font: "Montserrat", fontsize: 96, dim: 0 } },
			{ name: "Aurora night", tags: ["cozy", "elegant"], values: { backdrop: "aurora", c1: "020a14", c2: "1dffb0", c3: "7b2ff7", font: "Poppins", fontsize: 110, layout: "bottom", dim: 0 } },
			{ name: "Lo-fi lava lamp", tags: ["cozy", "retro"], values: { backdrop: "lava", c1: "1a0630", c2: "ff4d6d", c3: "ffb703", title: "be right back", subtitle: "lo-fi beats to wait to", font: "Kalam", fontsize: 120, minutes: 0, panel: true } },
			{ name: "Ocean sunset — ending", tags: ["cozy", "retro"], values: { backdrop: "sunset", c1: "1b0b3a", c2: "ff6b3d", c3: "ffd166", title: "Thanks for watching!", subtitle: "see you next stream", minutes: 0, layout: "split", panel: true, font: "Pacifico", fontsize: 110, socials: "twitch:yourname,youtube:@yourname,instagram:@yourname", qr: "https://socialstream.ninja" } },
			{ name: "Night drive", tags: ["retro", "cozy"], values: { backdrop: "citydrive", c1: "0b0a2a", c2: "ff3ec8", c3: "ffd166", layout: "top", font: "Audiowide", fontsize: 90, dim: 0, title: "On my way…", subtitle: "stream starting soon" } },
			{ name: "Flappy BRB", tags: ["gaming", "retro", "cute"], values: { backdrop: "flappy", c1: "4ec0ca", c2: "73bf2e", c3: "f7d51d", title: "BRB", subtitle: "this bird has it handled", minutes: 0, layout: "corner", font: "Press Start 2P", fontsize: 60, dim: 0, fg: "ffffff", panel: true } },
			{ name: "Maze BRB", tags: ["gaming", "cyber"], values: { backdrop: "maze", c1: "05060f", c2: "00e5ff", c3: "ff3ec8", title: "Be right back", subtitle: "the maze will be solved when I return", minutes: 0, layout: "corner", panel: true, font: "Rajdhani", fontsize: 80, dim: 0 } },
			{ name: "Hangman BRB", tags: ["cozy", "gaming"], values: { backdrop: "wordgame", c1: "14213d", c2: "ffffff", c3: "fca311", title: "BRB — guess the word!", subtitle: "", minutes: 0, layout: "top", font: "Special Elite", fontsize: 70, dim: 0 } },
			{ name: "Aquarium BRB", tags: ["cozy", "cute"], values: { backdrop: "aquarium", c1: "0a4f73", c2: "6fd3ff", c3: "e8d7a9", title: "gone fishing", subtitle: "back soon", minutes: 0, layout: "top", font: "Fredoka", fontsize: 110, dim: 0 } },
			{ name: "Bathroom break", tags: ["cute", "simple"], values: { backdrop: "lava", c1: "0e2a47", c2: "5ec8ff", c3: "c2f0ff", title: "nature calls 🚽", subtitle: "be right back — don't touch anything", minutes: 3, countlabel: "back in", font: "Fredoka", fontsize: 120, panel: true, socials: "twitch:yourname,discord:discord.gg/yourname", socialsfade: 12 } },
			{ name: "Fireflies — ending", tags: ["cozy"], values: { backdrop: "fireflies", c1: "06140f", c2: "d4ff6b", c3: "0c2117", title: "Goodnight, friends", subtitle: "thanks for hanging out", minutes: 0, font: "Caveat", fontsize: 140, layout: "split", socials: "twitch:yourname,youtube:@yourname,discord:discord.gg/yourname", qr: "https://socialstream.ninja", panel: true } },
			{ name: "Thanks + QR", tags: ["pro", "simple"], values: { backdrop: "nebula", c1: "0a0a14", c2: "2b4cff", c3: "00e5ff", title: "Thanks for watching", subtitle: "catch the next one", minutes: 0, layout: "split", panel: true, socials: "twitch:yourname,youtube:@yourname,tiktok:@yourname,discord:discord.gg/yourname", qr: "https://socialstream.ninja", font: "Inter", fontsize: 110 } },
			{ name: "Starting soon — aurora", tags: ["simple"], values: { backdrop: "aurora", c1: "0b1020", c2: "5b21b6", c3: "06b6d4" } },
			{ name: "Be right back — stars", tags: ["cozy"], values: { title: "Be right back", subtitle: "Stretching legs, refilling coffee", backdrop: "stars", c1: "05060f", c2: "1e1b4b", c3: "ffffff", accent: "a5b4fc", minutes: 0, messages: "Chat is still open — say hi!\nFollow so you don't miss the next one" } },
			{ name: "Synthwave", tags: ["retro", "cyber"], values: { title: "Starting soon", subtitle: "", backdrop: "grid", c1: "120024", c2: "3b0764", c3: "ff3ec8", accent: "ff3ec8", font: "Orbitron", upper: true, fontsize: 104, fx: "chrome", fx1: "ff3ec8", fx3: "3b0764" } },
			{ name: "Rainy window BRB", tags: ["cozy"], values: { title: "be right back", subtitle: "listen to the rain for a sec", backdrop: "rain", c1: "1b2433", c2: "3a4a63", accent: "ffd59e", minutes: 0, font: "Kalam", fontsize: 110 } },
			{ name: "Hacker matrix", tags: ["cyber"], values: { title: "INITIALIZING STREAM", subtitle: "", backdrop: "matrix", c3: "33ff77", fg: "d6ffe0", accent: "33ff77", font: "Share Tech Mono", fontsize: 80, upper: true, panel: true } },
			{ name: "Embers (spicy)", tags: ["spicy"], values: { title: "Starting soon", subtitle: "things are heating up", backdrop: "embers", c1: "120400", c2: "ff4d00", c3: "ffb000", accent: "ffb000", font: "Bangers", fontsize: 140, fx: "fire" } },
			{ name: "VHS tape", tags: ["retro", "punk"], values: { title: "BE KIND, REWIND", subtitle: "back in a sec", backdrop: "vhs", c1: "0d0d12", accent: "ff3ec8", font: "VT323", fontsize: 130, minutes: 0 } },
			{ name: "Blocky world", tags: ["minecraft", "gaming"], values: { title: "Loading world...", subtitle: "Building terrain", backdrop: "blocks", fg: "ffffff", accent: "ffff55", font: "Silkscreen", fontsize: 90, fx: "pixel", fx2: "ffffff", fx3: "3f3f3f" } },
			{ name: "Horror night", tags: ["spooky"], values: { title: "don't turn around", subtitle: "the stream begins soon", backdrop: "embers", c1: "050000", c2: "4a0000", c3: "d90000", accent: "ff3b3b", font: "Creepster", fontsize: 130, fx: "drip", fx1: "d90000", fx3: "4a0000" } },
			{ name: "Kawaii pastel", tags: ["cute"], values: { title: "starting soon ♡", subtitle: "grab a snack!", backdrop: "bokeh", c1: "ffd6e8", c2: "d9e4ff", c3: "ffffff", fg: "6b3a5b", accent: "ff7eb6", font: "Fredoka", fontsize: 120, fx: "bubble", fx1: "ff7eb6", fx3: "c2185b" } },
			{ name: "Webcam spot", tags: ["cozy"], values: { backdrop: "bokeh", c1: "1f2937", c2: "7c2d12", c3: "fbbf24", accent: "fbbf24", camspot: "right", fontsize: 96, font: "Fredoka" } },
			{ name: "Technical difficulties", tags: ["retro", "simple"], values: { title: "Please stand by", subtitle: "technical difficulties — back in a moment", backdrop: "vhs", c1: "0d0d12", accent: "ffd166", font: "VT323", fontsize: 130, upper: true, minutes: 0 } },
			{ name: "Ad break", tags: ["pro", "simple"], values: { title: "Ad break", subtitle: "thanks for supporting the stream", minutes: 3, countlabel: "back in", endtext: "and we're back", backdrop: "bokeh", c1: "0f172a", c2: "2563eb", c3: "38bdf8", accent: "7dd3fc", font: "Poppins", fontsize: 110, panel: true } },
			{ name: "Intermission", tags: ["elegant"], values: { title: "Intermission", subtitle: "stretch, hydrate, back shortly", minutes: 10, countlabel: "resuming in", endtext: "resuming now", backdrop: "aurora", c1: "03040d", c2: "2f6bff", c3: "7b2ff7", accent: "f6d77a", font: "Playfair Display", fontsize: 120, fx: "gold", dim: 0.35 } }
		],
		css: [
			".scn{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;}",
			".scn-bg{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;}",
			".scn-marsh .nh-wind{transform-origin:0 0;animation:nh-wind var(--wind) ease-in-out infinite alternate;}",
			".scn-marsh .nh-neck{transform-origin:36px 145px;animation:nh-hunt var(--hunt) linear infinite;}",
			".scn-marsh .nh-splash{transform-origin:1286px 721px;animation:nh-splash var(--hunt) linear infinite;}",
			".scn-marsh .nh-glints{animation:nh-glints var(--wind) ease-in-out infinite alternate;}",
			"@keyframes nh-wind{from{transform:skewX(-2deg)}to{transform:skewX(3deg)}}",
			"@keyframes nh-hunt{0%,31%,100%{transform:rotate(0deg)}55%{transform:rotate(5deg)}70%,75%{transform:rotate(-3deg)}76%,76.7%{transform:rotate(82deg)}78%{transform:rotate(50deg)}83%{transform:rotate(8deg)}}",
			"@keyframes nh-splash{0%,75.8%,82%,100%{opacity:0;transform:scale(.35)}76.7%{opacity:.9;transform:scale(.7)}81.9%{opacity:0;transform:scale(1.8)}}",
			"@keyframes nh-glints{from{opacity:.58;transform:translateX(-2px)}to{opacity:1;transform:translateX(3px)}}",
			".scn-marsh.l-split .scn-body{padding:6vh 8vw;}.scn.scn-marsh.l-split .scn-main{flex:0 1 51%;min-width:0;}.scn-marsh .scn-main:before{content:'';display:block;width:.98em;height:.12em;margin-bottom:.27em;background:linear-gradient(currentColor,currentColor) left center/40% 1px no-repeat,linear-gradient(45deg,transparent 25%,currentColor 26% 74%,transparent 75%) center/.07em .07em no-repeat,linear-gradient(currentColor,currentColor) right center/40% 1px no-repeat;opacity:.8;}",
			".scn-marsh .scn-title{font-size:1em;max-width:100%;overflow-wrap:break-word;font-weight:500;line-height:1.04;letter-spacing:-.035em;text-shadow:0 .015em .08em #183c3c80;}.scn-marsh .scn-sub{line-height:1.25;}.scn-marsh .scn-countbox{margin-top:.23em;}",
			"@media(max-aspect-ratio:1/1){.scn-marsh .scn-bg svg{position:absolute;left:50%;width:177.78vh;margin-left:-123vh;}.scn.scn-marsh.l-split .scn-body{flex-direction:column;justify-content:flex-end;align-items:flex-start;padding:4vh 7vw;background:linear-gradient(0deg,#112e32db,transparent 37%);}.scn.scn-marsh.l-split .scn-main{flex:0 1 auto;}}",
			"@media(prefers-reduced-motion:reduce){.scn-marsh .nh-wind,.scn-marsh .nh-neck,.scn-marsh .nh-glints,.scn-marsh .nh-splash{animation:none;}.scn-marsh .nh-splash{opacity:0;}}",
			".scn-bg canvas{width:100%;height:100%;display:block;}",
			".scn-dim{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;}",
			".scn-k-aurora i{position:absolute;width:80%;height:80%;opacity:.55;filter:blur(40px);animation:scn-float calc(22s / var(--scn-speed)) ease-in-out infinite alternate;}",
			".scn-k-aurora i:nth-child(1){left:-10%;top:-20%;} .scn-k-aurora i:nth-child(2){right:-15%;bottom:-25%;animation-duration:calc(28s / var(--scn-speed));} .scn-k-aurora i:nth-child(3){left:30%;top:40%;width:50%;height:50%;animation-duration:calc(34s / var(--scn-speed));opacity:.35;}",
			"@keyframes scn-float{from{transform:translate(0,0) scale(1)}to{transform:translate(8%,6%) scale(1.15)}}",
			".scn-k-waves svg{position:absolute;left:0;width:200%;height:28%;overflow:visible;animation:scn-wave linear infinite;}",
			"@keyframes scn-wave{from{transform:translateX(0)}to{transform:translateX(-50%)}}",
			".scn-sun{position:absolute;left:50%;top:18%;width:34vmin;height:34vmin;margin-left:-17vmin;border-radius:50%;-webkit-mask:repeating-linear-gradient(180deg,#000 0 10px,transparent 10px 14px);mask:repeating-linear-gradient(180deg,#000 0 10px,transparent 10px 14px);}",
			".scn-horizon{position:absolute;width:100%;height:17%;top:41%;left:0;}",
			".scn-grid{position:absolute;left:-50%;right:-50%;top:58%;bottom:-40%;background-size:8vmin 8vmin;transform:perspective(36vh) rotateX(60deg);transform-origin:50% 0;animation:scn-grid calc(1.6s / var(--scn-speed)) linear infinite;opacity:.8;}",
			"@keyframes scn-grid{from{background-position:0 0}to{background-position:0 8vmin}}",
			".scn-vhs-noise{position:absolute;left:-50%;top:-50%;width:200%;height:200%;opacity:.12;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)'/%3E%3C/svg%3E\");animation:scn-noise .4s steps(4) infinite;}",
			"@keyframes scn-noise{0%{transform:translate(0,0)}25%{transform:translate(-5%,3%)}50%{transform:translate(4%,-4%)}75%{transform:translate(-3%,-2%)}}",
			".scn-vhs-noise{animation-duration:calc(.4s / var(--scn-speed));}",
			".scn-vhs-line{position:absolute;left:0;right:0;height:6%;background:linear-gradient(180deg,transparent,rgba(255,255,255,.15),transparent);animation:scn-track calc(6s / var(--scn-speed)) linear infinite;}",
			"@keyframes scn-track{from{top:-10%}to{top:110%}}",
			".scn-vhs-scan{position:absolute;left:0;top:0;right:0;bottom:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.3) 0 2px,transparent 2px 4px);}",
			".scn-vhs-tag{position:absolute;left:4%;top:5%;font:700 4vh 'VT323',monospace;color:#fff;text-shadow:2px 0 #f0f,-2px 0 #0ff;}",
			".scn-block-sun{position:absolute;right:9%;top:12%;width:11vmin;height:11vmin;background:#fff6c1;box-shadow:0 0 0 2vmin #fffacf30,0 0 0 4vmin #fffacf1c;}",
			".scn-hills{position:absolute;left:0;bottom:23%;height:36%;width:100%;}",
			".scn-k-blocks i{position:absolute;left:-30%;height:2.6vmin;background:#fff;box-shadow:2.6vmin -2.6vmin 0 #fff,5.2vmin 0 0 #fff,0 1vmin 0 #cae7ff,5.2vmin 1vmin 0 #cae7ff;animation:scn-cloud linear infinite;}",
			"@keyframes scn-cloud{from{transform:translateX(0)}to{transform:translateX(160vw)}}",
			".scn-blocks-ground{position:absolute;left:0;right:0;bottom:0;height:24%;background:linear-gradient(180deg,#5fa83a 0 18%,#79553a 18%);box-shadow:inset 0 6px 0 #7fd34e;}",
			".scn-blocks-ground:after{content:'';position:absolute;left:0;right:0;top:18%;bottom:0;background-image:linear-gradient(90deg,rgba(0,0,0,.12) 50%,transparent 50%),linear-gradient(rgba(0,0,0,.1) 50%,transparent 50%);background-size:32px 32px;}",
			".scn-k-bokeh i{position:absolute;border-radius:50%;opacity:.18;filter:blur(6px);animation:scn-bob ease-in-out infinite alternate;}",
			"@keyframes scn-bob{from{transform:translate(0,0)}to{transform:translate(40px,-60px)}}",
			".scn-body{position:absolute;top:0;bottom:0;left:0;right:0;display:flex;align-items:center;justify-content:center;padding:5vh 5vw;box-sizing:border-box;pointer-events:none;}",
			".scn.cam-left .scn-body{left:46%;} .scn.cam-right .scn-body{right:46%;}",
			".scn-cam{position:absolute;top:50%;width:40%;padding-top:22.5%;transform:translateY(-50%);border-radius:18px;box-shadow:0 0 0 2px rgba(255,255,255,.35),0 20px 60px rgba(0,0,0,.45);}",
			".scn.cam-left .scn-cam{left:4%;} .scn.cam-right .scn-cam{right:4%;}",
			".scn-main{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:100%;}",
			".scn.l-top .scn-body{align-items:flex-start;padding-top:6vh;} .scn.l-bottom .scn-body{align-items:flex-end;padding-bottom:7vh;}",
			".scn.l-split .scn-body{justify-content:space-between;} .scn.l-split .scn-main{align-items:flex-start;text-align:left;flex:1;}",
			".scn-tabletop>.scn-bg{background:#171421 center/cover no-repeat;} .scn-tabletop.l-split .scn-main{max-width:52%;} .scn-tabletop .scn-title{font-size:min(1em,8.6vw);overflow-wrap:break-word;} .scn-tabletop .scn-count{text-shadow:0 2px 8px #131018;}",
			".scn-tabletop .scn-main:before{content:'';display:block;width:.95em;height:3px;background:currentColor;opacity:.72;margin-bottom:.24em;}",
			".scn-tabletop .scn-bg svg{position:absolute;width:max(100%,177.778vh);height:auto;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none;} @media(max-aspect-ratio:1/1){.scn-tabletop .scn-bg svg{left:79%;transform:translate(-79%,-50%);}}",
			"@media(max-aspect-ratio:1/1){.scn-tabletop>.scn-bg{background-position:79% center;} .scn-tabletop.l-split .scn-body{flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:.25em;padding:5vh 7vw;background:linear-gradient(0deg,#11101bec,transparent 65%);} .scn-tabletop.l-split .scn-main{flex:0 1 auto;max-width:100%;} .scn-tabletop .scn-title{font-size:min(1em,12vw);} .scn-tabletop .scn-sub{font-size:min(.28em,5vw);} .scn-tabletop .scn-count{font-size:min(.55em,9vw);}}",
			".scn-cinema.l-split .scn-body{padding:6vh 6.5vw;}.scn.scn-cinema.l-split .scn-main{flex:0 1 37%;max-width:37%;align-items:center;text-align:center;}.scn-cinema .scn-title{font-weight:500;letter-spacing:.035em;line-height:1.06;}.scn-cinema .scn-sub{font-family:Georgia,serif;letter-spacing:.035em;font-style:italic;font-size:.35em;}.scn-cinema .scn-main:before,.scn-cinema .scn-main:after{content:'';width:1.45em;height:.14em;display:block;opacity:.9;background:linear-gradient(currentColor,currentColor) left center/40% 1px no-repeat,linear-gradient(45deg,transparent 24%,currentColor 26% 74%,transparent 76%) center/.11em .11em no-repeat,linear-gradient(currentColor,currentColor) right center/40% 1px no-repeat;}.scn-cinema .scn-main:after{margin-top:.34em;width:1em;}",
			"@media(max-aspect-ratio:1/1){.scn.scn-cinema.l-split .scn-body{padding:5vh 6vw;align-items:center;justify-content:flex-end;background:linear-gradient(0deg,#100e0beb,transparent 52%);}.scn.scn-cinema.l-split .scn-main{flex:0 1 auto;max-width:100%;}.scn-cinema .scn-title{font-size:min(1em,10vw);}}",
			".scn-coast{background:#0b232a;}.scn-coast.l-split .scn-body{padding:6vh 6.7vw;background:linear-gradient(90deg,#06162280,transparent 58%);}.scn.scn-coast.l-split .scn-main{flex:0 1 44%;max-width:44%;}.scn-coast .scn-main:before{content:'';width:.94em;height:.1em;transform:skewX(-22deg);background:repeating-linear-gradient(90deg,currentColor 0 24%,transparent 24% 33%);opacity:.85;}.scn-coast .scn-title{font-size:1em;line-height:.92;font-style:italic;font-weight:800;text-shadow:0 .035em 0 #0b272e;}.scn-coast .scn-countbox{margin:.24em 0 0;padding:.09em .21em;border-left:.045em solid currentColor;background:#0a212ad9;}.scn-coast .scn-count{font-family:Consolas,monospace;font-size:.45em;line-height:1.12;letter-spacing:.04em;text-shadow:none;font-variant-numeric:tabular-nums;}",
			"@media(max-aspect-ratio:1/1){.scn-coast>.scn-bg{height:64%;bottom:auto;background-position:93% center;}.scn-coast .scn-bg svg{width:max(100%,113.778vh);left:93%;transform:translate(-93%,-50%);}.scn.scn-coast.l-split .scn-body{align-items:flex-start;justify-content:flex-end;padding:5vh 8vw;background:linear-gradient(0deg,#0b232a 0 34%,transparent 56%);}.scn.scn-coast.l-split .scn-main{flex:0 1 auto;max-width:100%;}.scn-coast .scn-title{font-size:min(1em,12vw);}}",
			".scn.scn-garage.l-split .scn-body{padding:4vh 2.8vw;}.scn.scn-garage.l-split .scn-ticket{position:relative;box-sizing:border-box;flex:0 0 28.5vw;max-width:28.5vw;padding:.39em .27em .31em;transform:rotate(-2deg);background:linear-gradient(110deg,#faf2d9,#e9ddba);box-shadow:.045em .06em 0 #a98f70,.07em .09em 0 #5c6661,.12em .17em .14em #0613189c;}",
			".scn-garage .scn-ticket.dark-stock{background:linear-gradient(110deg,#283d40,#192d32);}.scn-garage .scn-ticket:before{position:absolute;top:-.08em;left:36%;width:28%;height:.16em;margin:0;opacity:1;background:linear-gradient(#3b4647,#d3d4b8 32%,#93988b 37%,#535e5c 70%,#c9c5a7);border-radius:.04em;box-shadow:0 .02em .025em #44382f99;}.scn-ticket:after{content:'';position:absolute;bottom:.085em;left:4%;width:92%;height:.055em;background:radial-gradient(circle,#968c76 28%,transparent 40%) left center/.095em .055em repeat-x;}",
			".scn-ticketshop{width:100%;display:flex;align-items:center;gap:.42em;padding:0 0 .42em;border-bottom:.18em double currentColor;box-sizing:border-box;font:700 .22em/1.03 'Arial Narrow',Arial,sans-serif;text-transform:uppercase;letter-spacing:.045em;overflow-wrap:anywhere;}.scn-ticketshop svg{width:1.82em;height:1em;flex:none;}.scn-ticket .scn-title{font-size:.97em;line-height:.98;font-weight:800;letter-spacing:-.035em;padding:.2em 0 .025em;text-shadow:none;}.scn-ticket .scn-sub{margin:0;font:italic .28em/1.25 Georgia,serif;letter-spacing:0;text-shadow:none;}",
			".scn-ticket .scn-countbox{box-sizing:border-box;width:100%;margin:.25em 0 0;border-top:1px dashed #988d72;padding:.12em 0 0;}.scn-ticket .scn-countlabel{font:700 .16em/1.3 Arial,sans-serif;text-transform:uppercase;letter-spacing:.1em;opacity:1;}.scn-ticket .scn-count{max-width:100%;padding-top:.04em;font:700 .59em/1.04 Consolas,'Courier New',monospace;letter-spacing:-.04em;text-shadow:none;overflow-wrap:anywhere;}.scn-ticket .scn-returned .scn-countlabel{display:none;}.scn-ticket .scn-returned .scn-count{font-size:.39em;}",
			"@media(max-aspect-ratio:1/1){.scn-garage{background:#122530;}.scn-garage>.scn-bg{height:65%;bottom:auto;background-position:86% center;}.scn-garage .scn-bg svg{width:max(100%,115.556vh);left:86%;transform:translate(-86%,-50%);}.scn.scn-garage.l-split .scn-body{padding:3.6vh 7vw;background:linear-gradient(0deg,#122530 0 33%,transparent 50%);}.scn.scn-garage.l-split .scn-ticket{flex:0 0 auto;width:78%;max-width:90%;}.scn-ticket .scn-title{font-size:1em;}}",
			".scn-lookout{background:#183936;}.scn.scn-lookout.l-split .scn-body{box-sizing:border-box;padding:5vh 5.8vw;align-items:flex-end;background:linear-gradient(75deg,#102b2ad9,transparent 46%);}.scn.scn-lookout.l-split .scn-main{max-width:42%;flex:0 1 42%;}.scn-lookout.l-split .scn-main:before,.scn-lookout .scn-main:empty:before{display:none;}.scn-lookout.l-split .scn-sub{order:-1;font:700 .25em/1.21 Arial,sans-serif;text-transform:uppercase;letter-spacing:.14em;margin:0 0 1em;text-shadow:0 1px 3px #18322e;}.scn-lookout.l-split .scn-sub:before{content:'';display:inline-block;margin-right:.55em;width:1.68em;height:.85em;background:currentColor;clip-path:polygon(0 100%,34% 20%,45% 45%,65% 0,100% 100%,85% 100%,64% 36%,43% 82%,34% 59%,16% 100%);}",
			".scn-lookout.l-split .scn-title{max-width:4.3em;font-size:1em;line-height:.97;font-weight:800;text-shadow:.024em .035em 0 #234842;}.scn-lookout.l-split .scn-countbox{align-items:baseline;flex-direction:row;flex-wrap:wrap;gap:.1em .2em;border-top:.017em solid currentColor;margin:.25em 0 0;padding:.12em 0 0;}.scn-lookout.l-split .scn-countlabel{margin:0;font:700 .21em/1.2 Arial,sans-serif;letter-spacing:.1em;opacity:1;}.scn-lookout.l-split .scn-count{max-width:100%;font:700 .43em/1.1 Consolas,monospace;letter-spacing:-.045em;overflow-wrap:anywhere;text-shadow:none;}.scn-lookout .scn-returned .scn-countlabel{display:none;}",
			"@media(max-aspect-ratio:1/1){.scn-lookout>.scn-bg{height:65%;bottom:auto;background-position:94% center;}.scn-lookout .scn-bg svg{width:max(100%,115.556vh);left:94%;transform:translate(-94%,-50%);}.scn.scn-lookout.l-split .scn-body{padding:4.5vh 7vw;align-items:flex-start;background:linear-gradient(0deg,#183936 0 33%,transparent 57%);}.scn.scn-lookout.l-split .scn-main{max-width:100%;flex:0 1 auto;}.scn-lookout.l-split .scn-title{max-width:100%;}.scn-lookout.l-split .scn-sub{font-size:.23em;}}",
			".scn-spoke{background:#d7f600;}.scn-spoke.moving>.scn-bg{transform-origin:74% 38%;animation:scn-spoke-push var(--push-time) ease-in-out infinite alternate;}@keyframes scn-spoke-push{to{transform:scale(1.055) rotate(-.45deg);}}",
			".scn.scn-spoke.l-split .scn-body{padding:4vh 4.5vw;}.scn.scn-spoke.l-split .scn-main{max-width:39%;transform:rotate(-5deg);transform-origin:15% 50%;}.scn-spoke .scn-main:before{display:none;}.scn-spoke .scn-title{font-size:1.13em;line-height:1.08;font-weight:var(--print-weight,800);letter-spacing:.012em!important;font-style:italic;text-shadow:.013em .013em 0 #f4f0d8;}.scn-spoke .scn-sub{order:-1;color:#f6f4dd;background:#141511;font:900 .135em/1.06 Arial,sans-serif;text-transform:uppercase;letter-spacing:.08em;padding:.24em .5em .19em;margin:0;transform:rotate(2deg);text-shadow:none;opacity:1;}",
			".scn-spoke .scn-countbox{align-self:flex-start;max-width:100%;box-sizing:border-box;align-items:baseline;flex-flow:row wrap;background:#f6f3de;clip-path:polygon(2% 0,100% 4%,98% 28%,100% 36%,97% 100%,0 97%,2% 69%,0 60%);padding:.04em .13em;margin:.1em 0 0;transform:rotate(2deg);}.scn-spoke .scn-countlabel{margin:0 .55em 0 0;color:#141511;font:900 .087em/1 Arial,sans-serif;letter-spacing:.04em;opacity:1;}.scn-spoke .scn-count{font:900 .20em/1.18 Consolas,monospace;letter-spacing:-.055em;text-shadow:none;overflow-wrap:anywhere;max-width:100%;}.scn-spoke .scn-returned .scn-countlabel{display:none;}",
			"@media(max-aspect-ratio:1/1){.scn-spoke.l-split>.scn-bg{bottom:31%;background-position:81% center;clip-path:polygon(0 0,100% 0,100% 88%,95% 89%,93% 88.7%,58% 93%,55% 92.7%,26% 96.5%,23% 96%,0 100%);}.scn.scn-spoke.l-split .scn-body{padding:3vh 8vw;background:none;}.scn.scn-spoke.l-split .scn-main{max-width:91%;}.scn-spoke.l-split .scn-title{font-size:1.3em;}.scn-spoke.l-split .scn-sub{font-size:.18em;}.scn-spoke.l-split .scn-count{font-size:.26em;}.scn-spoke.l-split .scn-countlabel{font-size:.12em;}.scn-spoke .scn-side{align-self:flex-end;}}",
			".scn.l-corner .scn-body{align-items:flex-end;justify-content:flex-start;} .scn.l-corner .scn-main{font-size:.55em;align-items:flex-start;text-align:left;}",
			".scn-gravel{background:#11110f;}.scn-gravel.moving>.scn-bg{transform-origin:72% 55%;animation:gravel-roll var(--push-time) ease-in-out infinite alternate;}@keyframes gravel-roll{to{transform:scale(1.055);}}",
			".scn.scn-gravel.l-split .scn-body{align-items:flex-start;padding:9vh 5vw;}.scn.scn-gravel.l-split .scn-main{max-width:34%;}.scn-gravel .scn-main:before{display:none;}.scn-gravel.l-split .scn-title{font-size:1em;max-width:100%;line-height:.86;font-weight:800;font-style:italic;letter-spacing:-.018em!important;padding:.02em .12em .07em 0;text-shadow:0 .02em .06em #080808;}.scn-gravel.l-split .scn-sub{order:-1;margin:0 0 1.15em;font:700 .145em/1.2 Arial,sans-serif;text-transform:uppercase;letter-spacing:.16em;opacity:1;}.scn-gravel.l-split .scn-sub:before{content:'';display:inline-block;width:2.2em;height:.85em;transform:skew(-17deg);background:repeating-linear-gradient(90deg,var(--pace) 0 21%,transparent 21% 33%);margin-right:.6em;vertical-align:-.03em;}",
			".scn-gravel.l-split .scn-countbox{display:grid;grid-template-columns:auto auto;align-items:center;align-content:start;text-align:left;column-gap:.14em;border-top:.018em solid currentColor;padding-top:.12em;margin:.19em 0 0;}.scn-pace{width:.56em;height:.39em;grid-column:1;grid-row:1/3;color:var(--pace);}.scn-gravel.l-split .scn-countlabel{grid-column:2;margin:0;font:700 .105em/1.15 Arial,sans-serif;letter-spacing:.13em;opacity:1;}.scn-gravel.l-split .scn-count{grid-column:2;font:700 .275em/1.08 Consolas,monospace;letter-spacing:-.035em;text-shadow:none;overflow-wrap:anywhere;}.scn-gravel .scn-returned .scn-countlabel{display:none;}",
			"@media(max-aspect-ratio:1/1){.scn-gravel.l-split>.scn-bg{top:42%;background-position:85% center;}.scn.scn-gravel.l-split .scn-body{justify-content:flex-start;padding:4.7vh 7vw;background:linear-gradient(180deg,#11110f 0%,#11110f 43%,transparent 54%);}.scn.scn-gravel.l-split .scn-main{max-width:100%;}.scn-gravel.l-split .scn-title{font-size:1.55em;max-width:90%;}.scn-gravel.l-split .scn-sub{font-size:.17em;margin-bottom:.65em;}.scn-gravel.l-split .scn-countbox{margin-top:.12em;}.scn-gravel.l-split .scn-countlabel{font-size:.15em;}.scn-gravel.l-split .scn-count{font-size:.37em;}.scn-gravel .scn-side{align-self:flex-end;}}",
			".scn.maze-caption{display:grid;grid-template-rows:minmax(0,1fr) auto;background:var(--maze-base);}",
			".maze-caption .scn-bg{position:relative;grid-area:1 / 1;min-width:0;min-height:0;}",
			".scn.maze-caption .scn-body{position:relative;grid-area:2 / 1;padding:0;}",
			".scn.maze-caption .scn-main{flex-direction:row;align-items:center;justify-content:space-between;width:100%;min-width:0;box-sizing:border-box;padding:.32em 4vw .38em;border:0;border-top:1px solid rgba(255,232,180,.35);border-radius:0;background:rgba(10,17,19,.76);box-shadow:inset 0 2px 0 rgba(0,0,0,.22);backdrop-filter:none;-webkit-backdrop-filter:none;}",
			".maze-caption .scn-title{min-width:0;font-size:1.5em;overflow-wrap:break-word;line-height:1.12;}",
			".maze-caption .scn-countbox{flex-shrink:0;align-items:flex-end;margin:0 0 0 .7em;max-width:48%;text-align:right;}",
			".maze-caption .scn-count{font-size:.95em;text-shadow:none;overflow-wrap:break-word;max-width:100%;}.maze-caption .scn-countlabel{font-size:.47em;letter-spacing:.15em;}",
			"@media (min-aspect-ratio:3/1){.scn.maze-caption{grid-template:100% / minmax(0,1fr) minmax(0,24%);}.scn.maze-caption .scn-body{grid-area:1 / 2;align-items:stretch;}.scn.maze-caption .scn-main{flex-direction:column;align-items:flex-start;justify-content:center;padding:.45em 1.6vw;border-top:0;border-left:1px solid rgba(255,232,180,.35);}.maze-caption .scn-countbox{margin:.34em 0 0;align-items:flex-start;text-align:left;max-width:100%;}}",
			".scn.l-lower-right .scn-body{align-items:flex-end;justify-content:flex-end;padding:4vh 3vw;} .scn.l-lower-right .scn-main{align-items:flex-end;text-align:right;}",
			".scn-panel{background:rgba(8,8,16,.38);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);border:1px solid rgba(255,255,255,.14);border-radius:.25em;padding:.35em .55em .4em;box-shadow:0 30px 80px rgba(0,0,0,.35);}",
			".scn-title{font-weight:800;line-height:1.02;margin:0;text-shadow:0 .05em .3em rgba(0,0,0,.45);}",
			".scn-title .fx-fire,.scn-title .fx-gold,.scn-title .fx-chrome{text-shadow:none;}",
			".scn-title .fx-fire{background-size:100% 140%;}",
			".scn-classic .scn-title{font-size:min(2em,11vw,18vh);}",
			".scn-holiday.l-top .scn-body{padding:7vh 12vw 5vh;}",
			".scn-holiday.l-top .scn-title{font-size:min(1.5em,8vw,13vh);text-shadow:0 .04em .025em #0a09256b,0 .05em .25em #0a092566;}",
			".scn-holiday.l-top .scn-panel{background:rgba(7,24,52,.5);padding:.24em .48em;}",
			".scn-holiday.l-top .scn-sub{font-size:.33em;}.scn-holiday.l-top .scn-countbox{margin-top:.26em;}",
			"@media(max-aspect-ratio:1/1){.scn-holiday.l-top .scn-sub{font-size:.42em;}.scn-holiday.l-top .scn-count{font-size:.7em;}}",
			".scn-fluid .scn-main,.scn-fluid .scn-side{box-sizing:border-box;min-width:0;}",
			".scn-fluid .scn-countbox{max-width:100%;overflow-wrap:anywhere;}",
			".scn.l-lower-right .scn-title{font-size:1em;text-shadow:0 2px 1px #000,0 0 .1em #000;}",
			".scn-sub{font-size:.28em;opacity:.88;margin-top:.55em;font-weight:500;letter-spacing:.02em;text-shadow:0 2px 12px rgba(0,0,0,.5);}",
			".scn-countbox{margin-top:.45em;display:flex;flex-direction:column;align-items:inherit;}",
			".scn-countlabel{font-size:.14em;letter-spacing:.35em;text-transform:uppercase;opacity:.8;margin-bottom:.3em;}",
			".scn-count{font-size:.55em;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:.04em;text-shadow:0 0 .4em currentColor;}",
			".scn-button .scn-main:before,.scn-rouge .scn-main:before{display:none;}.scn-button.l-split .scn-main,.scn-rouge.l-split .scn-main,.scn-study.l-split .scn-main{max-width:44%;}.scn-button .scn-sub,.scn-rouge .scn-sub,.scn-study .scn-sub{order:-1;font:700 .18em/1.3 Arial,sans-serif;text-transform:uppercase;letter-spacing:.16em;margin:0 0 1em;opacity:1;}.scn-button .scn-sub:before{content:'\\2666';color:var(--spot);display:inline-block;margin-right:.5em;}.scn-button .scn-title{font-size:1.04em;letter-spacing:-.02em;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;}.scn-ante{order:-1;margin-bottom:.45em;border:1px solid currentColor;border-radius:4em;padding:.12em .64em;font:700 .2em/1.1 Consolas,monospace;text-transform:uppercase;}.scn-ante span{font-weight:400;}",
			".scn-button .scn-countbox,.scn-study .scn-countbox{border-top:1px solid currentColor;align-items:flex-start;padding-top:.17em;margin-top:.23em;}.scn-button .scn-count,.scn-study .scn-count{font:700 .47em/1.05 Consolas,monospace;letter-spacing:-.035em;text-shadow:none;}.scn-button .scn-countlabel,.scn-study .scn-countlabel{font:700 .13em/1.1 Arial,sans-serif;letter-spacing:.14em;}.scn-button .scn-returned .scn-countlabel,.scn-study .scn-returned .scn-countlabel,.scn-rouge .scn-returned .scn-countlabel{display:none;}",
			".scn-rouge.l-split .scn-main{align-items:center;text-align:center;}.scn-rouge .scn-title{font-size:1.04em;line-height:1.05;font-weight:500;font-style:italic;letter-spacing:-.05em;}.scn-rouge .scn-sub{font-size:.17em;letter-spacing:.29em;border-top:3px double var(--spot);padding-top:.8em;}.scn-rouge .scn-countbox{align-items:center;}.scn-rouge .scn-count{font:italic .42em/1.1 Georgia,serif;letter-spacing:.02em;text-shadow:none;}.scn-rouge .scn-countlabel{font:700 .13em/1.2 Arial,sans-serif;letter-spacing:.18em;}.scn.settle>.scn-bg{transform-origin:75% center;animation:scn-night-settle var(--drift) ease-in-out infinite alternate;}@keyframes scn-night-settle{to{transform:scale(1.04);}}",
			".scn-study{background:radial-gradient(ellipse at 73% 40%,#483638,#211b22 68%);}.scn-study.l-split .scn-main{flex:0 1 42%;}.scn-study .scn-title{font-weight:500;font-style:italic;font-size:1.12em;line-height:1.03;}.scn-study .scn-sub{color:#e8b583;}.study-sheet{position:absolute;right:6%;top:50%;transform:translateY(-50%);width:min(44vw,75vh);color:#251d22;box-shadow:.6vmin .85vmin 0 #120f1480;background:#e4d6be;border:.55vmin solid #e4d6be;font:400 min(5.1vw,8.5vh)/1 'Segoe UI Symbol','DejaVu Sans',serif;}.study-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));}.study-grid .square{position:relative;display:flex;align-items:center;justify-content:center;height:min(5.5vw,9.375vh);background:#ece2ce;}.study-grid .dark{background:#a17b68;}.study-grid .piece{position:relative;z-index:1;color:#29222a;text-shadow:0 1px 0 #ddd0b3;}.study-grid .piece.white{color:#fffaf0;text-shadow:-.023em 0 #28222a,.023em 0 #28222a,0 -.023em #28222a,0 .032em #28222a;}.study-grid .square.last{box-shadow:inset 0 0 0 .055em #917013;background:#efcc75;}.study-grid small{position:absolute;font:700 .15em/1 Arial,sans-serif;}.study-grid .rank{top:4%;left:4%;}.study-grid .file{bottom:4%;right:4%;}.study-note{font:700 .22em/1.3 Arial,sans-serif;letter-spacing:.13em;text-transform:uppercase;padding:.55em .45em .32em;}",
			"@media(max-aspect-ratio:1/1){.scn-button.l-split>.scn-bg,.scn-rouge.l-split>.scn-bg{bottom:27%;background-position:81% center;}.scn.scn-button.l-split .scn-body,.scn.scn-rouge.l-split .scn-body{padding:4vh 7vw;background:linear-gradient(0deg,#0b1411 0 30%,transparent 56%);}.scn.scn-rouge.l-split .scn-body{background:linear-gradient(0deg,#210c15 0 30%,transparent 56%);align-items:center;}.scn.scn-button.l-split .scn-main,.scn.scn-rouge.l-split .scn-main{max-width:100%;}.scn-button .scn-title,.scn-rouge .scn-title{font-size:1.3em;}.scn-study.l-split .scn-body{top:calc(min(79vw,48vh) + 9vh);flex-direction:column;align-items:flex-start;justify-content:center;padding:2vh 7vw;}.scn-study.l-split .scn-main{flex:none;max-width:100%;}.scn-study .scn-sub{margin:0 0 .42em;}.study-sheet{width:min(79vw,48vh);top:5%;right:50%;transform:translateX(50%);font-size:min(9vw,5.55vh);}.study-grid .square{height:min(9.875vw,6vh);}}",
			".scn-game-top .scn-title{font-size:clamp(.65em,var(--game-title-size),2em);}",
			".scn-game-top .scn-title,.scn-game-top .scn-sub,.scn-game-top .scn-count{text-shadow:-1px -1px #171525,1px -1px #171525,-1px 1px #171525,1px 1px #171525,0 3px #171525;}",
			".scn-socials{display:flex;flex-wrap:wrap;justify-content:inherit;font-size:.2em;margin-top:1.5em;transition:opacity 1.2s,transform 1.2s;}",
			".scn.l-split .scn-socials{justify-content:flex-start;}",
			".scn-socials.hide{opacity:0;transform:translateY(.6em);}",
			".scn-socials span{display:inline-flex;align-items:center;margin:.3em .5em;padding:.35em .8em;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.14);font-weight:600;}",
			".scn-socials .sso-icon{margin-right:.45em;width:1.25em;height:1.25em;}",
			".scn-side{display:flex;flex-direction:column;align-items:center;margin-left:4vw;font-size:.2em;}",
			".scn-side .scn-socials{flex-direction:column;align-items:stretch;font-size:1em;margin-top:0;}",
			".scn-qr{display:flex;flex-direction:column;align-items:center;margin-top:1.2em;}",
			".scn-qr-box{background:#fff;padding:.5em;border-radius:.6em;line-height:0;box-shadow:0 20px 50px rgba(0,0,0,.4);}",
			".scn-qr-cap{margin-top:.6em;font-weight:600;opacity:.9;}",
			".scn-msg{position:relative;height:1.4em;font-size:.22em;margin-top:1.3em;width:100%;}",
			".scn-msg span{position:absolute;left:0;right:0;opacity:0;transform:translateY(40%);transition:opacity .6s,transform .6s;}",
			".scn-msg span.on{opacity:.92;transform:none;}"
		].join("\n"),
		libs: ["thirdparty/qrcode.min.js"],
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var el = document.createElement("div");
			el.className = "scn l-" + c.layout + (c.camspot ? " cam-" + c.camspot : "");
			el.style.cssText = "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;";
			var newMaze = MAZES.indexOf(c.backdrop) > 0;
			var marsh = c.backdrop === "night-heron";
			var cinema = c.backdrop === "emerald-fanlight", motel = c.backdrop === "palm-run", garage = c.backdrop === "aftershift-garage";
			var lookout = c.backdrop === "switchback-lookout";
			var spoke = c.backdrop === "spoke-check";
			var gravel = c.backdrop === "gravel-hour";
			var poker = c.backdrop === "button-room", cabaret = c.backdrop === "rouge-hour", study = c.backdrop === "variation-board";
			var editorial = poker || cabaret || study;
			var fitWidth = newMaze || editorial || spoke || gravel || c.backdrop === "city-rooftop";
			var caption = newMaze && c.layout === "corner" && c.panel && !c.camspot && !c.subtitle && !c.socials && !c.qr && !c.messages && (c.title || c.minutes > 0 || c.target);
			if (caption) {
				el.classList.add("maze-caption");
				el.style.setProperty("--maze-base", SSO.color(c.c1));
				if (c.font === "Playfair Display") { el.style.fontFamily = "'Playfair Display', Georgia, serif"; }
			}
			if (c.backdrop === "bit-play" && c.layout === "top") {
				el.classList.add("scn-game-top");
				el.style.setProperty("--game-title-size", (c.fontsize / 9.6) + "vw");
				if (c.font === "Press Start 2P") { el.style.fontFamily = "'Press Start 2P', Consolas, monospace"; }
			}
			if (c.backdrop === "stormfield" && c.font === "Anton") { el.style.fontFamily = "Anton, Impact, 'Arial Narrow', sans-serif"; }
			var bgHost = document.createElement("div");
			bgHost.className = "scn-bg";
			el.appendChild(bgHost);
			var mazeEnd;
			if (study) {
				el.classList.add("scn-study");
				if (c.font === "Playfair Display") el.style.fontFamily = "'Playfair Display', Georgia, serif";
			} else if (marsh) {
				el.classList.add("scn-marsh");
				if (c.font === "Cinzel") el.style.fontFamily = "'Cinzel', Georgia, serif";
				bgHost.style.background = SSO.color(c.c1);
				if (SSO.paintHeronMarsh) SSO.paintHeronMarsh(bgHost, c);
				else SSO.loadScripts(["overlays/scenery/night-heron.js?v=175b875253"], function () {
					if (SSO.paintHeronMarsh && root.contains(bgHost)) SSO.paintHeronMarsh(bgHost, c);
				});
			} else if (PHOTO_SCREENS.indexOf(c.backdrop) !== -1) {
				el.classList.add("scn-tabletop");
				if (poker || cabaret) {
					el.classList.add(poker ? "scn-button" : "scn-rouge");
					if (c.motion) el.classList.add("settle");
					el.style.setProperty("--drift", (18 / c.speed) + "s");
					el.style.setProperty("--spot", SSO.color(c.accent));
					if (cabaret && c.font === "Playfair Display") el.style.fontFamily = "'Playfair Display', Georgia, serif";
				}
				if (cinema) el.classList.add("scn-cinema");
				if (motel) el.classList.add("scn-coast");
				if (garage) el.classList.add("scn-garage");
				if (lookout) el.classList.add("scn-lookout");
				if (spoke) {
					el.classList.add("scn-spoke");
					if (c.font === "Anton") { el.style.fontFamily = "Anton, Impact, 'Arial Black', sans-serif"; el.style.setProperty("--print-weight", "400"); }
					if (c.motion) el.classList.add("moving");
					el.style.setProperty("--push-time", (13 / c.speed) + "s");
				}
				if (gravel) {
					el.classList.add("scn-gravel");
					el.style.setProperty("--pace", SSO.color(c.accent));
					el.style.setProperty("--push-time", (14 / c.speed) + "s");
					if (c.motion) el.classList.add("moving");
					if (c.font === "Barlow Condensed") el.style.fontFamily = "'Barlow Condensed', 'Arial Narrow', Impact, sans-serif";
				}
				// Keep the fireplace and its animation together when cropping a wide room.
				if (hearthPosition[c.backdrop]) bgHost.style.backgroundPosition = hearthPosition[c.backdrop] + " center";
				if (hearthPosition[c.backdrop] && c.roomblur && SSO.blurPhotoRoom) SSO.blurPhotoRoom(bgHost, c.roomblur);
				bgHost.style.backgroundImage = "url(photos/" + c.backdrop + ".webp)";
				if (c.motion && SSO.photoRoomMotion) {
					var light = SSO.photoRoomMotion()[c.backdrop];
					if (light) {
						bgHost.innerHTML = '<svg viewBox="0 0 1600 900" aria-hidden="true">' + light("", c.speed) + '</svg>';
						if (hearthPosition[c.backdrop]) {
							bgHost.firstChild.style.left = hearthPosition[c.backdrop];
							bgHost.firstChild.style.transform = "translate(-" + hearthPosition[c.backdrop] + ", -50%)";
						}
						if (SSO.photoRoomLayers) { SSO.photoRoomLayers(bgHost, c); }
					}
				}
				if (c.font === "Playfair Display" || c.font === "Cinzel") el.style.fontFamily = "'" + c.font + "', Georgia, serif";
			} else if (SSO.ENGINES && SSO.ENGINES[c.backdrop]) {
				var options = { c1: c.c1, c2: c.c2, c3: c.c3, speed: c.speed, words: c.words, font: c.font, count: 8, minutes: 3, country: c.country, mono: c.flagmono, layout: c.layout };
				if (caption) { options.separateCaption = true; }
				if (c.mazetimer && MAZES.indexOf(c.backdrop) !== -1) {
					var target = SSO.parseTarget(c.target);
					if (target || c.minutes > 0) {
						options.started = Date.now();
						mazeEnd = options.deadline = target ? target.getTime() : options.started + c.minutes * 60000;
					}
				}
				startBackground(c.backdrop, bgHost, options, c);
				if (options.time === "local" || options.weather === "local") { fitWidth = true; }
			} else if (c.backdrop !== "none") {
				el.removeChild(bgHost);
				backdrop(el, c.backdrop, c.c1, c.c2, c.c3, c.speed);
			}
			// The photo, puzzle and location layouts have their own typography and sizing.
			var fluid = !fitWidth && !marsh && PHOTO_SCREENS.indexOf(c.backdrop) === -1;
			if (fluid) el.classList.add("scn-fluid");
			var holiday = c.layout === "top" && ["halloween", "christmas", "christmasday", "christmasdusk"].indexOf(c.backdrop) !== -1;
			if (holiday) el.classList.add("scn-holiday");
			if (BACKDROPS.some(function (entry) { return entry[0] === c.backdrop; })) el.classList.add("scn-classic");
			if (c.dim > 0) {
				var dim = document.createElement("div");
				dim.className = "scn-dim";
				dim.style.background = "radial-gradient(ellipse at 50% 50%,rgba(0,0,0," + (c.dim * 0.6) + "),rgba(0,0,0," + c.dim + "))";
				el.appendChild(dim);
			}
			if (c.camspot) {
				var cam = document.createElement("div");
				cam.className = "scn-cam";
				cam.style.background = "rgba(0,0,0,.25)";
				el.appendChild(cam);
			}
			var socials = SSO.parseSocials(c.socials);
			var msgs = SSO.lines(c.messages);
			var socialHTML = socials.length ? '<div class="scn-socials">' + socials.map(function (s) { return "<span>" + SSO.iconHTML(s.net, c.icons) + esc(s.handle) + "</span>"; }).join("") + "</div>" : "";
			var qrHTML = c.qr ? '<div class="scn-qr"><div class="scn-qr-box"></div>' + (c.qrcaption ? '<div class="scn-qr-cap">' + esc(c.qrcaption) + "</div>" : "") + "</div>" : "";
			var split = c.layout === "split";
			var showTitle = (c.backdrop !== "stormfield" && !garage && !lookout && !spoke && !gravel && !editorial) || c.title.trim();
			var paceNote = gravel && split ? '<svg class="scn-pace" viewBox="0 0 70 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3"><circle cx="8" cy="39" r="4"/><path d="M12 39h9l9-9-11-7 13-13h14l8 9 9-10"/></g><path d="M55 7h10v10z" fill="currentColor"/></svg>' : "";
			var mainContent = (showTitle ? '<h1 class="scn-title" style="' + (c.upper ? "text-transform:uppercase;letter-spacing:.04em;" : "") + '"><span class="scn-tt">' + SSO.fxHTML(c.title, c.fx) + "</span></h1>" : "") +
				(c.subtitle ? '<div class="scn-sub">' + esc(c.subtitle) + "</div>" : "") +
				(c.minutes > 0 || c.target ? '<div class="scn-countbox">' + paceNote + (c.countlabel ? '<div class="scn-countlabel">' + esc(c.countlabel) + "</div>" : "") + '<div class="scn-count" style="color:' + SSO.color(c.accent) + '"></div></div>' : "") +
				(split ? "" : socialHTML + qrHTML) +
				(msgs.length ? '<div class="scn-msg">' + msgs.map(function (m) { return "<span>" + esc(m) + "</span>"; }).join("") + "</div>" : "");
			if (poker && c.ante.trim()) mainContent += '<div class="scn-ante"><span>Ante</span> ' + esc(c.ante) + '</div>';
			var ticket = garage && split && !c.panel && (mainContent || c.ticketshop);
			if (ticket && c.ticketshop) {
				var wheel = '<svg viewBox="0 0 56 28" aria-hidden="true"><path fill="currentColor" d="M0 4h16l4 4H5zm7 7h10l2 3h-8zm49-7H40l-4 4h15zm-7 7H39l-2 3h8z"/><g fill="none" stroke="currentColor"><circle cx="28" cy="14" r="11" stroke-width="3"/><circle cx="28" cy="14" r="6" stroke-width="2"/><path d="m21 8 4 4m6 4 5 4m-12 1 3-4m4-7 3-4"/></g></svg>';
				mainContent = '<div class="scn-ticketshop">' + wheel + '<span>' + esc(c.ticketshop) + '</span></div>' + mainContent;
			}
			var main = '<div class="scn-main' + (ticket ? (SSO.kit.lum(SSO.color(c.fg)) > .58 ? " scn-ticket dark-stock" : " scn-ticket") : "") + (c.panel && mainContent ? " scn-panel" : "") + '">' + mainContent + "</div>";
			var side = split && (socialHTML || qrHTML) ? '<div class="scn-side' + (c.panel ? " scn-panel" : "") + '">' + socialHTML + qrHTML + "</div>" : "";
			var body = document.createElement("div");
			body.className = "scn-body";
			body.innerHTML = main + side;
			el.appendChild(body);
			root.appendChild(el);
			var chessBoard, game, studyNote, timeUp = false;
			function drawStudy() {
				if (!window.Chess || !window.SSNChessBoard || !root.contains(el)) return;
				game = new window.Chess();
				var fen = c.fen.trim(), placement = fen.split(/\s+/)[0];
				var valid = game.load(fen) && placement.split("k").length === 2 && placement.split("K").length === 2;
				if (!valid && !(ctx && ctx.preview)) return;
				var sheet = document.createElement("div");
				sheet.className = "study-sheet";
				sheet.innerHTML = '<div class="study-grid"></div><div class="study-note"></div>';
				bgHost.appendChild(sheet);
				if (!valid) { sheet.lastChild.textContent = "Enter a FEN position with both kings."; return; }
				chessBoard = window.SSNChessBoard(sheet.firstChild, game);
				studyNote = sheet.lastChild;
				chessBoard.draw();
				studyNote.textContent = game.in_checkmate() ? "Checkmate" : game.in_stalemate() ? "Stalemate" : game.turn() === "w" ? "White to move" : "Black to move";
				if (timeUp) revealStudy();
			}
			function revealStudy() {
				timeUp = true;
				if (!chessBoard || !c.solution.trim()) return;
				var move = game.move(c.solution.trim());
				if (move) {
					chessBoard.draw(move);
					studyNote.textContent = "Solution  /  " + move.san;
				}
			}
			if (study) {
				if (window.Chess && window.SSNChessBoard) drawStudy();
				else SSO.loadScripts(["thirdparty/chess-0.10.3.js", "games/chess-board.js"], drawStudy);
			}
			if (showTitle && c.fx && c.fx !== "ransom") { SSO.applyFX(body.querySelector(".scn-tt"), c.fx, c.fx1, c.fx2, c.fx3); }
			var qrBox = body.querySelector(".scn-qr-box");
			if (qrBox && window.QRCode) {
				var px = Math.round(Math.min(c.fontsize * 1.6, 260));
				new window.QRCode(qrBox, { text: c.qr, width: px, height: px, colorDark: "#000000", colorLight: "#ffffff" });
			}
			// Fit after font loading and resizing, including layouts with space reserved for a camera.
			var fitText = function () {
				var size = c.fontsize;
				if (holiday) size = Math.min(size, root.clientHeight * .097, root.clientWidth * .077);
				if (marsh || cinema || motel || garage || lookout || spoke || gravel || editorial) {
					var designWidth = root.clientWidth < root.clientHeight ? 1100 : 1920;
					size *= Math.min(root.clientWidth / designWidth, root.clientHeight / 1080);
				}
				el.style.fontSize = size + "px";
				var pad = window.getComputedStyle(body);
				var room = body.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
				var available = body.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight);
				if (fluid && available > 0) {
					// Leave room for the timer and panel padding even in a narrow webcam layout.
					size = Math.min(size, available / 4);
					el.style.fontSize = size + "px";
				}
				var title = (fitWidth || fluid) && body.querySelector(".scn-title");
				if (title) {
					if (fluid) title.style.fontSize = "";
					var text = document.createRange();
					text.selectNodeContents(title);
					var mainStyle = window.getComputedStyle(title.parentNode);
					available = Math.min(available, title.parentNode.clientWidth - parseFloat(mainStyle.paddingLeft) - parseFloat(mainStyle.paddingRight));
					var measured = text.getBoundingClientRect().width;
					if (available > 0 && measured > available + 1) {
						if (fluid) {
							// The viewport cap on the heading can keep it at the same size as its parent shrinks.
							var ratio = parseFloat(getComputedStyle(title).fontSize) / parseFloat(mainStyle.fontSize);
							title.style.fontSize = (ratio * available / measured) + "em";
						} else {
							size = Math.max(1, Math.floor(size * available / measured));
							el.style.fontSize = size + "px";
						}
					}
				}
				for (var n = 0; n < 16 && size > 20; n++) {
					var tallest = 0;
					for (var k = 0; k < body.children.length; k++) { tallest = Math.max(tallest, body.children[k].offsetHeight); }
					if (tallest <= room + (caption ? 1 : 0)) { break; }
					size = Math.floor(size * 0.93);
					el.style.fontSize = size + "px";
				}
			};
			var socialsEl = body.querySelector(".scn-socials");
			if (socialsEl && c.socialsfade > 0) {
				var shown = true;
				setInterval(function () { shown = !shown; socialsEl.className = "scn-socials" + (shown ? "" : " hide"); }, c.socialsfade * 1000);
			}
			var count = body.querySelector(".scn-count");
			if (count) {
				var end = mazeEnd;
				if (end == null) {
					var tgt = SSO.parseTarget(c.target);
					end = tgt ? tgt.getTime() : Date.now() + c.minutes * 60000;
				}
				var timer = setInterval(function () {
					var left = end - Date.now();
					if (left <= 0) {
						if (window.SSNSound) SSNSound.cue("time");
						count.textContent = c.endtext;
						if (study) revealStudy();
						if (ticket || lookout || spoke || gravel || editorial) count.parentNode.classList.add("scn-returned");
						if (fluid) fitText();
						clearInterval(timer);
						return;
					}
					count.textContent = SSO.formatDuration(left, { ceil: true });
				}, 200);
				count.textContent = SSO.formatDuration(Math.max(0, end - Date.now()), { ceil: true });
			}
			fitText();
			SSO.fontsReady(fitText);
			window.addEventListener("resize", fitText);
			SSO.onCleanup(root, function () { window.removeEventListener("resize", fitText); });
			var msgBox = body.querySelector(".scn-msg");
			if (msgBox) {
				var i = 0;
				msgBox.children[0].className = "on";
				if (msgBox.children.length > 1) {
					setInterval(function () {
						msgBox.children[i].className = "";
						i = (i + 1) % msgBox.children.length;
						msgBox.children[i].className = "on";
					}, 6000);
				}
			}
		}
	});

	// ---------------------------------------------------------------- animated background only
	SSO.register({
		id: "backdrop",
		name: "Animated background",
		category: "scenes",
		description: "Just the moving background, no text: nebula, fractal zoom, neon tunnel, galaxy, jellyfish, aquarium, city drive, flappy bird, maze and more. Layer your own things on top.",
		size: [1920, 1080],
		fields: [
			{ key: "engine", label: "Background", type: "select", group: "Background", default: "nebula", options: SSO.ENGINE_LIST || [] },
			{ key: "c1", label: "Colour 1", type: "color", group: "Background", default: "", show: { engine: "!stormfield" } },
			{ key: "c2", label: "Colour 2", type: "color", group: "Background", default: "", show: { engine: "!stormfield" } },
			{ key: "c3", label: "Colour 3", type: "color", group: "Background", default: "", show: { engine: "!stormfield" } },
			{ key: "speed", label: "Speed", type: "range", group: "Background", default: 1, min: 0.1, max: 4, step: 0.1 },
			SSO.f.country("country", "us", "Flag country", "Background", { engine: "flag" }),
			{ key: "flagmono", label: "Black & white flag", type: "bool", group: "Background", default: false, show: { engine: "flag" } },
			{ key: "minutes", label: "Maze / word game: minutes per round", type: "number", group: "Background", default: 3, min: 0.2, max: 120, step: 0.1, show: { engine: MAZES.concat("wordgame") } },
			{ key: "words", label: "Words (WORD|hint, one per line)", type: "textarea", group: "Background", default: "MINECRAFT|A blocky game\nSPEEDRUN|Gotta go fast", show: { engine: "wordgame" } },
			{ key: "count", label: "How many fish / jellyfish", type: "range", group: "Background", default: 8, min: 1, max: 30, step: 1, show: { engine: ["aquarium", "jellyfish"] } },
			{ key: "transparent", label: "Transparent background (fish / jellyfish only)", type: "bool", group: "Background", default: false, show: { engine: ["aquarium", "jellyfish", "wordgame"] } }
		],
		presets: (SSO.ENGINE_LIST || []).map(function (e) {
			if (e[0] === "stormfield") { return { name: e[1], tags: ["spooky", "retro"], thumbnail: "thumbs/storm-field.webp?v=2", values: { engine: e[0] } }; }
			var tags = { nebula: ["elegant", "cyber"], mandelbrot: ["cyber", "retro"], julia: ["elegant"], tunnel: ["cyber", "gaming"], lava: ["cozy", "retro"], aurora: ["cozy", "elegant"], sunset: ["cozy", "retro"], warp: ["cyber", "gaming"], galaxy: ["elegant"], jellyfish: ["cyber", "elegant"], aquarium: ["cozy", "cute"], maze: ["gaming", "cyber"], citydrive: ["retro", "cozy"], flappy: ["gaming", "retro"], fireflies: ["cozy"], wordgame: ["cozy", "gaming"], flag: ["country"], fireworks: ["newyear"], halloween: ["halloween", "spooky"], christmas: ["christmas", "cozy"], christmasday: ["christmas", "cozy"], christmasdusk: ["christmas", "cozy"] }[e[0]] || [];
			return { name: e[1].replace(/ \((WebGL|WebGL particles)\)$/, ""), tags: tags, values: { engine: e[0] } };
		}),
		render: function (root, c) {
			var host = document.createElement("div");
			host.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;";
			root.appendChild(host);
			startBackground(c.engine, host, { c1: c.c1, c2: c.c2, c3: c.c3, speed: c.speed, minutes: c.minutes, words: c.words, count: c.count, transparent: c.transparent, country: c.country, mono: c.flagmono }, c);
		}
	});

	// ---------------------------------------------------------------- lower third
	SSO.register({
		id: "lowerthird",
		name: "Lower third",
		category: "scenes",
		description: "Your name and a tagline that slides in, with styles from broadcast to playful.",
		size: [900, 200],
		fields: [
			{ key: "name", label: "Name", type: "text", group: "Content", default: "Your Name" },
			{ key: "tagline", label: "Tagline", type: "text", group: "Content", default: "Variety streamer · Mon / Wed / Fri" },
			{ key: "social", label: "Social handle (optional)", type: "text", group: "Content", default: "", help: "Format: twitch:yourname" },
			{ key: "flag", label: "Flag next to the name", type: "select", group: "Content", default: "", options: [["", "None"]].concat(SSO.COUNTRIES.map(function (k) { return [k[0], k[1]]; })) },
			SSO.f.iconStyle("mono"),
			{ key: "style", label: "Style", type: "select", group: "Style", default: "slab", options: [["slab", "Two-tone slab"], ["split", "Split tag"], ["underline", "Underline"], ["bubble", "Rounded bubble"], ["minimal", "Text only"], ["plaque", "Character plaque"], ["slate", "Director's slate"], ["marina", "Marina radio"], ["southpaw", "Southpaw fight bill"], ["microom", "Close Mic podcast"], ["wordrack", "Double Letter rack"]] },
			{ key: "showname", label: "Podcast name", type: "text", group: "Content", default: "", show: { style: "microom" } },
			{ key: "seed", label: "Player number", type: "text", group: "Content", default: "", show: { style: "southpaw" } },
			{ key: "vhfchannel", label: "Radio channel", type: "number", group: "Content", default: 16, min: 1, max: 88, step: 1, show: { style: "marina" } },
			{ key: "bg", label: "Main colour", type: "color", group: "Style", default: "111827" },
			{ key: "accent", label: "Accent colour", type: "color", group: "Style", default: "f59e0b" },
			{ key: "fg", label: "Name colour", type: "color", group: "Style", default: "ffffff" },
			{ key: "fg2", label: "Tagline colour", type: "color", group: "Style", default: "111111" },
			{ key: "anim", label: "Animation", type: "select", group: "Motion", default: "slide", options: [["slide", "Slide in"], ["wipe", "Wipe"], ["pop", "Pop"], ["none", "None"]] },
			{ key: "every", label: "Show again every (seconds, 0 = stay)", type: "number", group: "Motion", default: 0, min: 0, max: 3600, step: 5 },
			{ key: "stay", label: "Stay up for (seconds)", type: "number", group: "Motion", default: 12, min: 2, max: 600, step: 1, show: { every: "!0" } },
			{ key: "align", label: "Anchor", type: "select", group: "Layout", default: "flex-start", options: [["flex-start", "Left"], ["center", "Center"], ["flex-end", "Right"]] },
			SSO.f.font("Barlow Condensed"),
			{ key: "fontsize", label: "Name size", type: "range", group: "Text", default: 48, min: 14, max: 160, step: 1 },
			{ key: "upper", label: "UPPERCASE name", type: "bool", group: "Text", default: true }
		],
		presets: [
			{ name: "Broadcast slab", tags: ["pro"], values: {} },
			{ name: "Tabletop character nameplate", tags: ["tabletop", "fantasy", "rpg", "dnd"], values: { name: "Lyra Vale", tagline: "Level 5 Ranger", style: "plaque", bg: "202c37", accent: "d4ad73", fg: "fff6dc", fg2: "eed5a7", font: "Cinzel", upper: false, fontsize: 46, anim: "wipe" } },
			{ name: "Split tag", tags: ["pro"], values: { style: "split", bg: "e11d48", accent: "ffffff", fg: "ffffff", fg2: "111111", font: "Oswald", anim: "wipe" } },
			{ name: "Clean underline", tags: ["simple"], values: { style: "underline", accent: "38bdf8", fg: "ffffff", fg2: "e5e7eb", font: "Inter", upper: false, fontsize: 44 } },
			{ name: "Playful bubble", tags: ["cute"], values: { style: "bubble", bg: "fef3c7", accent: "fb7185", fg: "1f2937", fg2: "ffffff", font: "Fredoka", upper: false, anim: "pop", social: "twitch:yourname" } },
			{ name: "Text only", tags: ["simple"], values: { style: "minimal", fg2: "ffffff", font: "Bebas Neue", fontsize: 72, upper: false } },
			{ name: "Gamer tag", tags: ["gaming", "cyber"], values: { style: "split", bg: "0a0014", accent: "00fff0", fg: "ffffff", fg2: "0a0014", font: "Rajdhani", anim: "wipe", tagline: "Ranked grind · Diamond II" } },
			{ name: "Punk sticker", tags: ["punk"], values: { style: "slab", bg: "111111", accent: "f2e600", fg: "ffffff", fg2: "111111", font: "Rock Salt", upper: false, fontsize: 40, tagline: "no rules, just chat" } },
			{ name: "Blocky sign", tags: ["minecraft"], values: { style: "slab", bg: "6b4a2b", accent: "8b8b8b", fg: "ffffff", fg2: "ffffff", font: "Silkscreen", upper: false, fontsize: 36 } },
			{ name: "Elegant gold", tags: ["elegant"], values: { style: "underline", accent: "c99a2e", fg: "f6e7c1", fg2: "e8dcc0", font: "Cinzel", upper: true, fontsize: 46, anim: "wipe" } },
			{ name: "Spicy", tags: ["spicy"], values: { style: "split", bg: "ff4d00", accent: "ffd200", fg: "ffffff", fg2: "3a0d00", font: "Bangers", upper: true, fontsize: 56, anim: "pop" } }
		],
		css: [
			".lt-wrap{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;padding:0 24px;}",
			".lt{display:inline-flex;flex-direction:column;align-items:flex-start;line-height:1.05;white-space:nowrap;}",
			".lt-name{position:relative;font-weight:700;padding:.12em .45em;overflow:hidden;}",
			".lt.slab .lt-name,.lt.split .lt-name,.lt.bubble .lt-name{box-shadow:0 .12em .4em rgba(0,0,0,.35);}",
			".lt.slab .lt-name:after,.lt.split .lt-name:after,.lt.bubble .lt-name:after{content:'';position:absolute;top:0;bottom:0;left:-60%;width:40%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent);transform:skewX(-20deg);animation:lt-shine 7s ease-in-out infinite 1.2s;}",
			"@keyframes lt-shine{0%,70%{left:-60%}90%,100%{left:130%}}",
			".lt-tag{font-size:.42em;font-weight:600;padding:.35em 1.1em;margin-top:0;display:flex;align-items:center;}",
			".lt-tag .sso-icon{width:1.2em;height:1.2em;margin:0 .35em 0 .9em;}",
			".lt.marina{position:relative;isolation:isolate;box-sizing:border-box;flex:none;align-items:stretch;min-width:8.8em;min-height:2.2em;padding:.28em .52em .28em 2.78em;border-radius:.22em;border:.07em solid #463f31;background:linear-gradient(158deg,#d1bd91 0%,#c2b08a 25%,#8e836c 77%,#aca087);box-shadow:inset 0 .055em .025em #fff2cb,inset 0 -.08em .05em #544d41,0 .08em .13em #0008;transition:opacity .45s,transform .55s;}.lt.marina.out{opacity:0;transform:translateY(.22em);}",
			".lt.marina .lt-name,.lt.marina .lt-tag{padding:.03em .24em .07em .26em;line-height:1.07;border-radius:.05em .05em 0 0;text-shadow:none!important;}.lt.marina .lt-name{background:linear-gradient(110deg,#ffffeb0e,transparent 64%),var(--board);color:var(--lcd);letter-spacing:.015em;font-weight:700;box-shadow:inset 0 .04em .065em #0008;}.lt.marina .lt-tag{background:var(--board);border-radius:0 0 .11em .11em;font-size:.38em;padding:.14em .6em .32em .72em;letter-spacing:.05em;}.lt.marina .lt-name:last-child{padding-block:.19em;border-radius:.08em;}",
			".lt-radio-face{position:absolute;left:.22em;top:.20em;bottom:.21em;width:2.19em;border-right:.035em solid #756e5b;font-family:Arial,sans-serif;display:flex;align-items:flex-start;justify-content:space-between;padding:0 .18em 0 0;box-sizing:border-box;}",
			".lt-radio-ch{position:absolute;left:.03em;top:0;white-space:nowrap;letter-spacing:.12em;color:#36433a;font:bold .24em/1.05 Arial,sans-serif;}.lt-radio-digits{position:absolute;left:0;top:.37em;font:700 .83em/.99 Consolas,monospace;padding:.03em .11em .05em;color:var(--lcd);background:#23342e;border:.05em solid #686956;border-radius:.10em;box-shadow:inset 0 .05em .06em #0009;}.lt-radio-grille{position:absolute;left:0;bottom:.01em;width:1.16em;height:.38em;border-radius:.06em;background:repeating-linear-gradient(0deg,#554c3d 0 .035em,#242923 .035em .07em,#b4a481 .07em .11em);}",
			".lt-radio-knob{position:absolute;right:.16em;bottom:.17em;width:.72em;height:.72em;border-radius:50%;border:.04em solid #574f42;box-shadow:.035em .055em .055em #3c3931a6;background:repeating-conic-gradient(#343b34 0deg 10deg,#6c6d59 11deg 15deg,#464c3f 16deg 20deg);}.lt-radio-knob:before{content:'';position:absolute;inset:11%;border-radius:50%;background:linear-gradient(145deg,#757762,#444b40 67%);}.lt-radio-knob:after{content:'';position:absolute;left:49%;top:12%;height:34%;width:9%;background:#e2d5af;transform:rotate(33deg);transform-origin:bottom;}",
			".lt-radio-lamp{position:absolute;right:.32em;top:.11em;width:.19em;height:.19em;border-radius:50%;background:var(--lcd);border:.035em solid #595744;box-shadow:0 0 .09em var(--lcd);}.lt.marina.a-wipe .lt-radio-face{clip-path:none;}@media(prefers-reduced-motion:reduce){.lt.marina,.lt.marina *{transition:none!important;}}",
			".lt.slate{position:relative;box-sizing:border-box;flex:none;align-items:stretch;padding:.53em .65em .3em 2.75em;min-width:8.1em;min-height:2.04em;border-radius:.12em;border:.035em solid #8d8e84;border-bottom:.08em solid #111b1c;background:linear-gradient(100deg,#ffffff12,transparent 70%),var(--board);box-shadow:inset 0 -.06em .07em #0006,0 .07em .12em #0006;transition:opacity .45s,transform .55s;}",
			".lt.slate.out{opacity:0;transform:translateY(.22em);}.lt.slate .lt-name{padding:0;line-height:1.04;letter-spacing:-.02em;}.lt.slate .lt-tag{padding:.28em 0 0;letter-spacing:.045em;line-height:1.1;}.lt.slate:before{content:'';position:absolute;top:.17em;left:2.75em;right:.65em;height:.14em;border-bottom:1px solid #d9d8c53b;background:linear-gradient(90deg,var(--binding) 0 .67em,transparent .67em);}.lt-slate-icon{position:absolute;left:.06em;bottom:.04em;width:2.5em;height:2.16em;overflow:visible;}.lt-slate-arm{transform-origin:13px 39px;transition:transform .34s cubic-bezier(.45,0,.65,1);}.lt.slate.out .lt-slate-arm{transform:rotate(-14deg);}.lt.slate.a-wipe .lt-slate-icon{clip-path:none;}@media(prefers-reduced-motion:reduce){.lt.slate,.lt.slate *{transition:none!important;}}",
			".lt.split{flex-direction:row;align-items:stretch;} .lt.split .lt-tag{margin:0;font-size:.48em;}",
			".lt.underline .lt-name{padding:0 0 .08em;} .lt.underline .lt-tag{padding:.45em 0 0;}",
			".lt.bubble .lt-name{border-radius:.6em;padding:.2em .7em;} .lt.bubble .lt-tag{border-radius:999px;margin:-.35em 0 0 1.2em;position:relative;}",
			".lt.minimal .lt-name{padding:0;} .lt.minimal .lt-tag{padding:.2em 0 0;}",
			".lt.plaque{position:relative;box-sizing:border-box;max-width:100%;min-height:1.8em;justify-content:center;padding:.27em .7em .29em 1.83em;border:1px solid var(--metal);border-radius:.1em .42em .1em .42em;background:linear-gradient(115deg,#ffffff12,transparent 38%,#0003),var(--enamel);box-shadow:inset 0 0 0 2px var(--enamel),inset 0 0 0 3px var(--metal),0 .08em .16em #0008;transition:opacity .4s;}",
			".lt.plaque:before,.lt.plaque:after{content:'';position:absolute;top:50%;left:.91em;pointer-events:none;} .lt.plaque:before{width:1.12em;height:.8em;border:1px solid var(--metal);border-radius:50%;transform:translate(-50%,-50%) rotate(-36deg);box-shadow:0 0 0 2px var(--enamel);}",
			".lt.plaque:after{width:.56em;height:.56em;transform:translate(-50%,-50%) rotate(45deg);border:2px solid var(--metal);box-shadow:0 0 0 2px var(--enamel);background:conic-gradient(from 45deg,#46928c 0 25%,#1a4b54 25% 50%,#387076 50% 75%,#91c6b2 75% 100%);}",
			".lt.plaque .lt-name,.lt.plaque .lt-tag{max-width:100%;padding:0;white-space:normal;overflow-wrap:anywhere;} .lt.plaque .lt-name{line-height:1.08;} .lt.plaque .lt-tag{display:block;margin-top:.18em;font:600 .41em/1.2 Georgia,serif;letter-spacing:.065em;} .lt.plaque.out{opacity:0;}",
			".lt.southpaw{position:relative;isolation:isolate;box-sizing:border-box;display:grid;align-items:center;align-content:center;grid-template-columns:auto auto;column-gap:.27em;min-height:2.07em;padding:.16em .64em .15em 2.54em;flex:none;transition:opacity .22s ease-out;}.lt.southpaw.out{opacity:0;}.lt.southpaw:before{content:'';position:absolute;z-index:-1;top:.14em;right:0;bottom:.03em;left:.29em;background:var(--board);clip-path:polygon(2% 12%,99% 0,96% 55%,100% 54%,94% 90%,61% 94%,66% 95%,0 100%,1% 62%,0 65%);}.lt.southpaw:after{content:'';position:absolute;z-index:-1;left:.13em;bottom:.09em;width:2.22em;height:1.8em;background:var(--trim);clip-path:polygon(0 62%,96% 0,57% 43%,100% 27%,16% 88%,51% 52%,0 87%);}",
			".lt.southpaw .lt-name{grid-area:1/1;font-size:1.09em;font-weight:800;font-style:italic;letter-spacing:.005em!important;padding:0 .13em .04em .05em;line-height:1.11;text-shadow:.032em .038em 0 #101018!important;}.lt.southpaw .lt-tag{grid-area:2/1;justify-self:start;align-self:start;margin:.1em 0 0;padding:.18em .68em .20em .5em;font:900 .29em/1 Arial,sans-serif;letter-spacing:.12em;transform:skew(-7deg);text-transform:uppercase;background:var(--trim);text-shadow:none!important;}.lt.southpaw .lt-seed{grid-area:1/2/3/3;align-self:center;padding:0 .23em 0 .22em;border-left:.025em solid var(--trim);font-weight:900;font-style:italic;font-size:.92em;line-height:1;letter-spacing:-.035em;color:var(--trim);}.lt-panther{position:absolute;z-index:1;left:0;top:-1%;width:2.48em;height:100%;background:url('scenery/southpaw-cat.webp') 50% 50%/contain no-repeat;pointer-events:none;}@media(prefers-reduced-motion:reduce){.lt.southpaw,.lt.southpaw>*{transition:none!important;}}",
			".lt.microom{position:relative;isolation:isolate;box-sizing:border-box;align-items:flex-start;min-height:2.55em;padding:.23em .65em .22em 2.02em;flex:none;}.lt.microom:before{content:'';position:absolute;z-index:-1;top:8%;bottom:7%;right:0;left:.54em;background:linear-gradient(90deg,transparent 0 96%,#ffffff10 96%),var(--stock);border-bottom:.055em solid var(--trim);border-right:.08em solid var(--trim);}.lt.microom:after{content:'';position:absolute;top:0;left:0;width:1.91em;height:100%;background:url('scenery/close-mic.webp') center/contain no-repeat;}.lt-show{color:var(--trim);font:700 .25em/1.15 Consolas,monospace;letter-spacing:.13em;text-transform:uppercase;}.lt-show:before{content:'';display:inline-block;margin-right:.5em;width:1.65em;height:.85em;background:currentColor;clip-path:polygon(0 44%,17% 44%,23% 22%,32% 75%,43% 0,55% 64%,62% 29%,70% 44%,100% 44%,100% 63%,76% 63%,64% 50%,54% 86%,44% 35%,31% 100%,20% 53%,18% 63%,0 63%);}.lt.microom .lt-name{padding:.04em 0 0;line-height:1;letter-spacing:-.015em;font-weight:800;}.lt.microom .lt-tag{padding:.17em 0 0;font:600 .37em/1.12 Arial,sans-serif;letter-spacing:.018em;}",
			".lt.wordrack{position:relative;align-items:stretch;flex:none;}.lt.wordrack .lt-name{display:flex;align-items:center;gap:.055em;padding:.13em .16em .21em;overflow:visible;background:linear-gradient(0deg,#240e0b,transparent 14%,var(--trim) 17%,var(--stock) 28%,var(--stock) 81%,transparent 82%);border-radius:0 0 .08em .08em;}.lt-tile{display:inline-flex;position:relative;align-items:center;justify-content:center;box-sizing:border-box;width:1.05em;height:1.11em;padding:0 .06em .09em 0;font-weight:700;font-size:1em;background:linear-gradient(109deg,#f8e8bf,#d8b47e);border-radius:.07em;box-shadow:inset .025em .035em #fff5db,inset -.025em -.08em #987851,0 .06em .04em #190d09;line-height:1;text-shadow:none;}.lt-tile:nth-child(3n+1){transform:rotate(-1.5deg);}.lt-tile small{position:absolute;bottom:.53em;right:.3em;font:700 .22em/1 Arial,sans-serif;}.lt.wordrack .lt-tag{align-self:center;padding:.28em 1em .39em;background:var(--stock);border-bottom:.12em solid var(--trim);font:700 .32em/1.05 Arial,sans-serif;letter-spacing:.09em;text-transform:uppercase;}.lt.microom.out,.lt.wordrack.out{opacity:0;}@media(prefers-reduced-motion:reduce){.lt.microom>*,.lt.wordrack>*{transition:none;}}",
			".lt > *{transition:transform .65s cubic-bezier(.2,.9,.2,1),opacity .5s,clip-path .7s cubic-bezier(.6,0,.2,1);}",
			".lt.a-slide.out .lt-name{transform:translateX(-120%);opacity:0;} .lt.a-slide.out .lt-tag{transform:translateX(-140%);opacity:0;transition-delay:.08s;}",
			".lt.a-wipe > *{clip-path:inset(0 0 0 0);} .lt.a-wipe.out > *{clip-path:inset(0 100% 0 0);}",
			".lt.a-pop.out > *{transform:scale(.4);opacity:0;}",
			".lt.a-pop > *{transition-timing-function:cubic-bezier(.2,1.5,.4,1);}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var wrap = document.createElement("div");
			wrap.className = "lt-wrap";
			wrap.style.justifyContent = c.align;
			var el = document.createElement("div");
			el.className = "lt " + c.style + " a-" + c.anim + (c.anim !== "none" ? " out" : "");
			el.style.cssText = "font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;";
			if (c.style === "plaque") {
				el.style.setProperty("--metal", SSO.color(c.accent));
				el.style.setProperty("--enamel", SSO.color(c.bg));
				el.style.fontSize = "min(" + c.fontsize + "px,8vw,25vh)";
				if (c.font === "Cinzel") { el.style.fontFamily = "'Cinzel',Georgia,serif"; }
			}
			var social = SSO.parseSocials(c.social)[0];
			var nameStyle = "color:" + SSO.color(c.fg) + ";" + (c.upper ? "text-transform:uppercase;letter-spacing:.03em;" : "");
			var tagStyle = "color:" + SSO.color(c.fg2) + ";";
			if (c.style === "slab" || c.style === "split" || c.style === "bubble") {
				nameStyle += "background:" + SSO.color(c.bg) + ";";
				tagStyle += "background:" + SSO.color(c.accent) + ";";
			} else if (c.style === "underline") {
				nameStyle += "border-bottom:.08em solid " + SSO.color(c.accent) + ";text-shadow:0 2px 8px rgba(0,0,0,.6);";
				tagStyle += "text-shadow:0 1px 6px rgba(0,0,0,.7);";
			} else {
				nameStyle += "text-shadow:0 3px 12px rgba(0,0,0,.6);";
				tagStyle += "text-shadow:0 1px 6px rgba(0,0,0,.7);";
			}
			if (c.style === "split") { tagStyle += "display:flex;align-items:center;"; }
			el.innerHTML = '<div class="lt-name" style="' + nameStyle + '">' + (c.flag ? '<img src="' + SSO.flagURL(c.flag) + '" alt="" style="height:.72em;margin-right:.35em;vertical-align:-.05em;border-radius:.08em;box-shadow:0 1px 3px rgba(0,0,0,.4)">' : "") + esc(c.name) + "</div>" +
				(c.tagline || social ? '<div class="lt-tag" style="' + tagStyle + '">' + esc(c.tagline) + (social ? SSO.iconHTML(social.net, c.icons) + esc(social.handle) : "") + "</div>" : "");
			if (c.style === "slate") {
				el.style.setProperty("--board", SSO.color(c.bg));
				el.style.setProperty("--binding", SSO.color(c.accent));
				el.insertAdjacentHTML("afterbegin", '<svg class="lt-slate-icon" viewBox="0 0 132 118" aria-hidden="true"><path d="M8 43h116v62q0 4-5 4H13q-5 0-5-5z" fill="#243236" stroke="#9daba5" stroke-width="2"/><path d="M8 44h116v14H8z" fill="#e7e6d6"/><path d="m14 45 17 0-10 12H8zm36 0h17L56 57H39zm36 0h17L92 57H75zm34 0h4v12h-15z" fill="#354249"/><g class="lt-slate-arm"><path d="M8 31l114-12 2 14L10 45z" fill="#f0ebd4" stroke="#566366" stroke-width="1.4"/><path d="m12 31 20-2 11 12-20 2zm37-4 19-2 11 12-19 2zm37-4 19-2 11 12-19 2z" fill="#283238"/></g><path d="M7 43 9 29q2-5 6-1l18 17v8H7z" fill="#98a7a4" stroke="#455152"/><circle cx="14" cy="36" r="3" fill="#273438"/><circle cx="26" cy="48" r="2" fill="#273438"/><path d="M16 72h100M16 88h100M64 72v16m26-16v16" stroke="#b1bbb3" opacity=".65"/><path d="M16 65h24m-24 32h13" stroke="var(--binding)" stroke-width="3"/><path d="m21 82 7-6-1 8m8-8q9-2 4 4l-5 4h7" fill="none" stroke="#e8e8d7" stroke-linecap="round" stroke-width="2"/></svg>');
			}
			if (c.style === "marina") {
				el.style.setProperty("--board", SSO.color(c.bg));
				el.style.setProperty("--lcd", SSO.color(c.accent));
				el.insertAdjacentHTML("afterbegin", '<div class="lt-radio-face"><span class="lt-radio-ch">VHF CH</span><b class="lt-radio-digits"></b><i class="lt-radio-grille"></i><i class="lt-radio-knob"></i><i class="lt-radio-lamp"></i></div>');
				el.querySelector(".lt-radio-digits").textContent = SSO.pad(c.vhfchannel);
			}
			if (c.style === "microom" || c.style === "wordrack") {
				el.style.setProperty("--stock", SSO.color(c.bg));
				el.style.setProperty("--trim", SSO.color(c.accent));
				if (c.style === "microom" && c.showname) {
					var mast = document.createElement("div");
					mast.className = "lt-show";
					mast.textContent = c.showname;
					el.insertBefore(mast, el.firstChild);
				}
				if (c.style === "wordrack") {
					var rack = el.querySelector(".lt-name");
					if (rack.lastChild && rack.lastChild.nodeType === 3) rack.removeChild(rack.lastChild); // Keep an optional flag before the tiles.
					var points = { A:1, B:3, C:3, D:2, E:1, F:4, G:2, H:4, I:1, J:8, K:5, L:1, M:3, N:1, O:1, P:3, Q:10, R:1, S:1, T:1, U:1, V:4, W:4, X:8, Y:4, Z:10 };
					Array.from(c.name.toUpperCase()).forEach(function (ch) {
						var tile = document.createElement("span");
						tile.className = "lt-tile";
						tile.textContent = ch === "?" ? "" : ch;
						var value = document.createElement("small");
						value.textContent = points[ch] || "";
						tile.appendChild(value);
						rack.appendChild(tile);
					});
				}
			}
			if (c.style === "southpaw") {
				if (c.font === "Barlow Condensed") el.style.fontFamily = "'Barlow Condensed', 'Arial Narrow', Arial, sans-serif";
				el.style.setProperty("--board", SSO.color(c.bg));
				el.style.setProperty("--trim", SSO.color(c.accent));
				el.insertAdjacentHTML("afterbegin", '<i class="lt-panther" aria-hidden="true"></i>');
				if (c.seed) {
					var number = document.createElement("span");
					number.className = "lt-seed";
					number.textContent = c.seed;
					el.appendChild(number);
				}
			}
			wrap.appendChild(el);
			root.appendChild(wrap);
			if (c.style === "slate" || c.style === "marina" || c.style === "southpaw" || c.style === "microom" || c.style === "wordrack") {
				function fitNameplate() {
					var unit = Math.min(c.fontsize * root.clientWidth / 900, root.clientHeight / 2.8);
					var inset = Math.min(24, root.clientWidth * .028);
					wrap.style.padding = "0 " + inset + "px";
					el.style.fontSize = unit + "px";
					var room = wrap.clientWidth - 2 * inset;
					if (el.offsetWidth > room && room > 0) el.style.fontSize = unit * room / el.offsetWidth + "px";
				}
				fitNameplate();
				SSO.fontsReady(fitNameplate);
				window.addEventListener("resize", fitNameplate);
				SSO.onCleanup(root, function () { window.removeEventListener("resize", fitNameplate); });
			}
			if (c.anim === "none") { return; }
			function show() {
				el.className = el.className.replace(/\s*\bout\b/, "");
				if (c.every > 0) { setTimeout(function () { el.className += " out"; }, c.stay * 1000); }
			}
			setTimeout(show, 300);
			if (c.every > 0) { setInterval(show, Math.max(c.every, c.stay + 2) * 1000); }
		}
	});

	// ---------------------------------------------------------------- webcam frame
	SSO.register({
		id: "frame",
		name: "Webcam frame",
		category: "scenes",
		description: "A border to put around your camera, with an optional name tag. Size the OBS source to match your cam.",
		size: [640, 400],
		fields: [
			{ key: "style", label: "Frame style", type: "select", group: "Style", default: "solid", options: [["solid", "Solid"], ["double", "Double line"], ["corners", "Corner brackets"], ["neon", "Neon glow"], ["gradient", "Gradient"], ["rgb", "Gamer RGB (animated)"], ["fire", "Fire glow"], ["pixel", "Blocky pixel"], ["tape", "Taped on (punk)"], ["kawaii", "Kawaii hearts"], ["polaroid", "Photo print"], ["window", "Retro app window"], ["browser", "Browser window"]] },
			{ key: "color", label: "Frame colour", type: "color", group: "Style", default: "ffffff" },
			{ key: "color2", label: "Second colour (gradient)", type: "color", group: "Style", default: "8b5cf6" },
			{ key: "wintitle", label: "Title or address", type: "text", group: "Style", default: "LIVE.EXE", show: { style: ["window", "browser"] } },
			{ key: "winfg", label: "Title bar text", type: "color", group: "Style", default: "111111", show: { style: ["window", "browser"] } },
			{ key: "width", label: "Thickness", type: "range", group: "Style", default: 6, min: 1, max: 40, step: 1 },
			{ key: "radius", label: "Corner radius", type: "range", group: "Style", default: 14, min: 0, max: 200, step: 1 },
			{ key: "inset", label: "Space around the frame", type: "range", group: "Style", default: 12, min: 0, max: 80, step: 1 },
			{ key: "tag", label: "Name tag (blank = none)", type: "text", group: "Name tag", default: "" },
			{ key: "tagpos", label: "Tag position", type: "select", group: "Name tag", default: "bottom-left", options: [["bottom-left", "Bottom left"], ["bottom-center", "Bottom center"], ["top-left", "Top left"], ["top-right", "Top right"]] },
			{ key: "tagbg", label: "Tag background", type: "color", group: "Name tag", default: "ffffff" },
			{ key: "tagfg", label: "Tag text", type: "color", group: "Name tag", default: "111111" },
			SSO.f.font("Poppins"),
			{ key: "fontsize", label: "Tag text size", type: "range", group: "Name tag", default: 20, min: 10, max: 60, step: 1 },
			{ key: "cat", label: "Cat on the frame", type: "select", group: "Extras", default: "", options: [["", "No cat"], ["orange", "Orange cat"], ["black", "Black cat"], ["grey", "Grey cat"], ["white", "White cat"], ["calico", "Calico cat"]] }
		],
		presets: [
			{ name: "Clean white", tags: ["simple"], values: {} },
			{ name: "Retro app window", tags: ["retro", "cyber"], values: { style: "window", radius: 2, color: "c8ccd4", width: 5, wintitle: "LIVE.EXE" } },
			{ name: "Browser window", tags: ["cute", "cozy"], values: { style: "browser", radius: 14, color: "c9a6f0", width: 5, wintitle: "twitch.tv/yourname" } },
			{ name: "Neon", tags: ["cyber"], values: { style: "neon", color: "22d3ee", width: 4, tag: "@yourname", tagbg: "22d3ee", tagfg: "001018", font: "Orbitron", fontsize: 16 } },
			{ name: "Gradient", tags: ["simple"], values: { style: "gradient", color: "f472b6", color2: "8b5cf6", width: 8, radius: 22 } },
			{ name: "Corner brackets", tags: ["gaming", "pro"], values: { style: "corners", color: "facc15", width: 6, radius: 0, tag: "LIVE", tagpos: "top-left", tagbg: "ef4444", tagfg: "ffffff", font: "Oswald" } },
			{ name: "Gamer RGB", tags: ["gaming", "cyber"], values: { style: "rgb", width: 6, radius: 16, tag: "@yourname", tagbg: "111111", tagfg: "ffffff", font: "Rajdhani" } },
			{ name: "On fire", tags: ["spicy"], values: { style: "fire", width: 5, radius: 10, tag: "🔥 LIVE", tagbg: "ff4d00", tagfg: "ffffff", font: "Bangers", fontsize: 24 } },
			{ name: "Blocky", tags: ["minecraft", "gaming"], values: { style: "pixel", color: "8b8b8b", width: 8, tag: "Player", tagbg: "212121", tagfg: "ffffff", font: "Silkscreen", fontsize: 16 } },
			{ name: "Taped punk", tags: ["punk"], values: { style: "tape", color: "111111", color2: "e8e2c8", width: 6, radius: 0, tag: "LIVE & LOUD", tagbg: "d7261e", tagfg: "ffffff", font: "Rock Salt", fontsize: 18 } },
			{ name: "Kawaii", tags: ["cute"], values: { style: "kawaii", color: "ff7eb6", color2: "ffd6e8", width: 4, radius: 26, tag: "hiii ♡", tagbg: "ff7eb6", tagfg: "ffffff", font: "Fredoka" } },
			{ name: "Photo print + cat", tags: ["cute", "cozy"], values: { style: "polaroid", radius: 4, tag: "you, live", tagbg: "ffffff", tagfg: "333333", font: "Caveat", fontsize: 30, cat: "orange", inset: 56 } }
		],
		css: [
			".fr{position:absolute;box-sizing:border-box;}",
			".fr-vesper:after{content:'';position:absolute;right:.4vmin;bottom:1.1vmin;width:26vmin;height:17.4vmin;background:url('scenery/vesper-moth.webp') center/contain no-repeat;transform:rotate(-12deg);filter:drop-shadow(0 .25vmin .2vmin #201722b3);}.fr-vesper.low:after{width:15vmin;height:10vmin;right:.8vmin;transform:rotate(-6deg);}",
			".fr-tag{position:absolute;padding:.25em .8em;border-radius:.4em;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.3);z-index:6;}",
			".fr-c{position:absolute;width:18%;height:22%;box-sizing:border-box;}",
			".fr-bar{position:absolute;left:0;top:0;right:0;display:flex;align-items:center;box-sizing:border-box;padding:.3em .6em;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;border-radius:inherit;border-bottom-left-radius:0;border-bottom-right-radius:0;z-index:5;}",
			".fr-bar-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;}",
			".fr-bar-btns{flex:0 0 auto;display:flex;margin-left:.6em;}",
			".fr-bar-btns i{display:block;width:.75em;height:.75em;margin-left:.3em;border:2px solid currentColor;box-sizing:border-box;}",
			".fr-bar-nav{flex:0 0 auto;margin-right:.6em;letter-spacing:.2em;}",
			".fr-bar.browser .fr-bar-text{padding:.1em .8em;border-radius:1em;background:rgba(255,255,255,.8);color:#222;font-weight:500;}",
			".fr-bar.browser .fr-bar-btns i{border-radius:50%;}",
			"@keyframes fr-rgb{from{background-position:0 0}to{background-position:300% 0}}",
			"@keyframes fr-fire{from{filter:brightness(1)}to{filter:brightness(1.35) saturate(1.3)}}",
			"@keyframes fr-bob{from{transform:translateY(0) rotate(-8deg)}to{transform:translateY(-6px) rotate(8deg)}}",
			".fr-cat{position:absolute;bottom:100%;right:12%;width:90px;margin-bottom:-8px;z-index:3;}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var fr = document.createElement("div");
			fr.className = c.style === "cam-vesper" ? "fr fr-vesper" + (c.camtrim === "lower" ? " low" : "") : "fr";
			var pad = c.style === "cam-vesper" ? "min(" + c.inset + "px,25vmin)" : c.inset + "px";
			fr.style.cssText += "left:" + pad + ";top:" + pad + ";right:" + pad + ";bottom:" + pad + ";border-radius:" + c.radius + "px;font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;";
			var col = SSO.color(c.color), w = c.width;
			if (c.style === "solid") {
				fr.style.boxShadow = "inset 0 0 0 " + w + "px " + col + ",0 6px 24px rgba(0,0,0,.35)";
			} else if (c.style === "double") {
				fr.style.border = Math.max(3, w) + "px double " + col;
			} else if (c.style === "neon") {
				fr.style.boxShadow = "inset 0 0 0 " + w + "px " + col + ",0 0 " + (w * 3) + "px " + col + ",inset 0 0 " + (w * 3) + "px " + SSO.rgba(c.color, 0.6) + ",0 0 " + (w * 8) + "px " + SSO.rgba(c.color, 0.5);
			} else if (c.style === "gradient") {
				fr.style.padding = w + "px";
				fr.style.background = "linear-gradient(135deg," + col + "," + SSO.color(c.color2) + ")";
				fr.style.webkitMask = "linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0)";
				fr.style.webkitMaskComposite = "xor";
				fr.style.maskComposite = "exclude";
			} else if (c.style === "window" || c.style === "browser") {
				fr.style.boxShadow = "inset 0 0 0 " + w + "px " + col + ",0 6px 24px rgba(0,0,0,.35)";
				var bar = document.createElement("div");
				bar.className = "fr-bar " + c.style;
				bar.style.background = col;
				bar.style.color = SSO.color(c.winfg);
				var barText = document.createElement("span");
				barText.className = "fr-bar-text";
				barText.textContent = c.wintitle;
				if (c.style === "browser") {
					var nav = document.createElement("span");
					nav.className = "fr-bar-nav";
					nav.textContent = "\u2039\u203a";
					bar.appendChild(nav);
				}
				bar.appendChild(barText);
				var buttons = document.createElement("span");
				buttons.className = "fr-bar-btns";
				buttons.innerHTML = "<i></i><i></i><i></i>";
				bar.appendChild(buttons);
				fr.appendChild(bar);
			} else if (c.style === "polaroid") {
				fr.style.boxShadow = "inset 0 0 0 " + Math.max(w, 14) + "px #fdfdf8,0 10px 30px rgba(0,0,0,.4)";
				fr.style.borderBottom = Math.max(w * 4, 56) + "px solid #fdfdf8";
				fr.style.transform = "rotate(-1.2deg)";
			} else if (c.style === "rgb") {
				fr.style.padding = w + "px";
				fr.style.background = "linear-gradient(90deg,#ff3b3b,#ffb03b,#ffee3b,#3bff6b,#3bd4ff,#8a3bff,#ff3bd4,#ff3b3b) 0 0/300% 100%";
				fr.style.webkitMask = "linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0)";
				fr.style.webkitMaskComposite = "xor";
				fr.style.maskComposite = "exclude";
				fr.style.animation = "fr-rgb 4s linear infinite";
				fr.style.filter = "drop-shadow(0 0 " + w + "px rgba(255,255,255,.35))";
			} else if (c.style === "fire") {
				fr.style.boxShadow = "inset 0 0 0 " + w + "px #ff6a00,0 0 " + (w * 3) + "px #ff3c00,inset 0 0 " + (w * 3) + "px #ffb000";
				fr.style.animation = "fr-fire 1.2s ease-in-out infinite alternate";
			} else if (c.style === "pixel") {
				var px = Math.max(4, w);
				fr.style.boxShadow = "inset 0 0 0 " + px + "px " + col + ",inset 0 0 0 " + (px * 2) + "px rgba(0,0,0,.45)";
				fr.style.borderRadius = "0";
				fr.style.clipPath = "polygon(0 " + px + "px," + px + "px " + px + "px," + px + "px 0,calc(100% - " + px + "px) 0,calc(100% - " + px + "px) " + px + "px,100% " + px + "px,100% calc(100% - " + px + "px),calc(100% - " + px + "px) calc(100% - " + px + "px),calc(100% - " + px + "px) 100%," + px + "px 100%," + px + "px calc(100% - " + px + "px),0 calc(100% - " + px + "px))";
			} else if (c.style === "tape") {
				fr.style.boxShadow = "inset 0 0 0 " + Math.max(2, Math.round(w / 2)) + "px " + col;
				var tapeCol = SSO.rgba(c.color2, 0.85);
				fr.innerHTML = ["left:-26px;top:6px;transform:rotate(-40deg)", "right:-26px;top:6px;transform:rotate(40deg)", "left:-26px;bottom:6px;transform:rotate(40deg)", "right:-26px;bottom:6px;transform:rotate(-40deg)"].map(function (pos) {
					return '<div style="position:absolute;width:96px;height:26px;' + pos + ";background:" + tapeCol + ';box-shadow:0 1px 3px rgba(0,0,0,.3);clip-path:polygon(3% 0,97% 4%,100% 100%,0 96%)"></div>';
				}).join("");
			} else if (c.style === "kawaii") {
				fr.style.border = Math.max(3, w) + "px dashed " + col;
				fr.style.boxShadow = "0 0 0 " + Math.max(3, w) + "px " + SSO.rgba(c.color2, 0.5);
				fr.innerHTML = ["left:-14px;top:-16px", "right:-14px;top:-16px", "left:-14px;bottom:-16px", "right:-14px;bottom:-16px"].map(function (pos, i) {
					return '<div style="position:absolute;' + pos + ';font-size:28px;animation:fr-bob 2s ease-in-out ' + (i * 0.3) + 's infinite alternate">' + ["💖", "✨", "🌸", "💕"][i] + "</div>";
				}).join("");
			} else if (c.style === "corners") {
				var r = c.radius + "px";
				fr.innerHTML = ['left:0;top:0;border-left:' + w + 'px solid ' + col + ';border-top:' + w + 'px solid ' + col + ';border-top-left-radius:' + r,
					'right:0;top:0;border-right:' + w + 'px solid ' + col + ';border-top:' + w + 'px solid ' + col + ';border-top-right-radius:' + r,
					'left:0;bottom:0;border-left:' + w + 'px solid ' + col + ';border-bottom:' + w + 'px solid ' + col + ';border-bottom-left-radius:' + r,
					'right:0;bottom:0;border-right:' + w + 'px solid ' + col + ';border-bottom:' + w + 'px solid ' + col + ';border-bottom-right-radius:' + r
				].map(function (s) { return '<div class="fr-c" style="' + s + '"></div>'; }).join("");
			}
			root.appendChild(fr);
			if (c.tag) {
				var tag = document.createElement("div");
				tag.className = "fr-tag";
				tag.textContent = c.tag;
				tag.style.background = SSO.color(c.tagbg);
				tag.style.color = SSO.color(c.tagfg);
				tag.style.fontFamily = SSO.fontStack(c.font);
				tag.style.fontSize = c.fontsize + "px";
				var p = c.tagpos.split("-");
				var off = c.inset + "px";
				if (c.style === "polaroid" && p[0] === "bottom") {
					tag.style.cssText += "background:transparent;box-shadow:none;bottom:" + (c.inset + 8) + "px;";
				} else if ((c.style === "window" || c.style === "browser") && p[0] === "top") {
					// Below the title bar, so it does not cover the title or the buttons.
					tag.style.top = "calc(" + off + " + 2.3em)";
				} else {
					// Sits across the border, but never hangs past the edge of the source where it would be cut off.
					tag.style[p[0]] = Math.max(0, Math.round(c.inset - 0.9 * c.fontsize)) + "px";
				}
				if (p[1] === "center") { tag.style.left = "50%"; tag.style.transform = "translateX(-50%)"; }
				else { tag.style[p[1]] = "calc(" + off + " + 1.2em)"; }
				root.appendChild(tag);
			}
			if (c.cat && SSO.catSVG) {
				var cat = document.createElement("div");
				cat.className = "fr-cat";
				cat.innerHTML = SSO.catSVG("peek", c.cat);
				cat.style.top = Math.max(0, c.inset - 50) + "px";
				cat.style.bottom = "auto";
				root.appendChild(cat);
			}
		}
	});
})();
