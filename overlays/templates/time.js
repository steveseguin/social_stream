/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Clocks & timers static overlay templates. */
(function () {
	"use strict";
	var esc = SSO.esc;

	function boxStyle(c) {
		return "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;" +
			(c.bgopacity > 0 ? "background:" + SSO.rgba(c.bg, c.bgopacity) + ";padding:.35em .7em;" : "") +
			"border-radius:" + c.radius + "px;" + (c.shadow ? "text-shadow:0 2px 6px rgba(0,0,0,.55);" : "") +
			(c.glow ? "text-shadow:0 0 8px " + SSO.color(c.accent) + ",0 0 22px " + SSO.rgba(c.accent, 0.55) + ";" : "");
	}
	// Shared look fields for every time template.
	function lookFields(o) {
		o = o || {};
		return [
			{ key: "bg", label: "Background", type: "color", group: "Style", default: o.bg || "000000" },
			{ key: "bgopacity", label: "Background opacity", type: "range", group: "Style", default: o.bgopacity == null ? 0.6 : o.bgopacity, min: 0, max: 1, step: 0.05 },
			{ key: "fg", label: "Text colour", type: "color", group: "Style", default: o.fg || "ffffff" },
			{ key: "accent", label: "Accent colour", type: "color", group: "Style", default: o.accent || "ffcc33" },
			{ key: "radius", label: "Corner radius", type: "range", group: "Style", default: o.radius == null ? 12 : o.radius, min: 0, max: 60, step: 1 },
			{ key: "shadow", label: "Text shadow", type: "bool", group: "Style", default: o.shadow == null ? true : o.shadow },
			{ key: "glow", label: "Glow", type: "bool", group: "Style", default: false },
			SSO.f.font(o.font || "Rajdhani"),
			{ key: "fontsize", label: "Text size", type: "range", group: "Text", default: o.fontsize || 64, min: 12, max: 300, step: 1 },
			{ key: "align", label: "Anchor", type: "select", group: "Layout", default: "center", options: [["center", "Center"], ["flex-start", "Left"], ["flex-end", "Right"]] }
		];
	}
	// Refit on text changes, late font loads and OBS source resizes.
	function fitReadout(root, wrap, el, origin, padding) {
		function fit() {
			var scale = Math.min(1, Math.max(1, wrap.clientWidth - padding * 2) / Math.max(1, el.offsetWidth), wrap.clientHeight / Math.max(1, el.offsetHeight));
			var want = scale < 1 ? "scale(" + scale + ")" : "";
			if (el.style.transform !== want) { el.style.transformOrigin = origin; el.style.transform = want; }
		}
		if (window.ResizeObserver) {
			var observer = new ResizeObserver(fit);
			observer.observe(wrap);
			observer.observe(el);
			SSO.onCleanup(root, function () { observer.disconnect(); });
		} else {
			setTimeout(fit, 0);
			setInterval(fit, 500);
		}
	}
	function stage(root, c, cls, tight) {
		var padding = tight ? 0 : 12;
		var wrap = document.createElement("div");
		wrap.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;padding:0 " + padding + "px;justify-content:" + (c.align || "center") + ";";
		var el = document.createElement("div");
		el.className = cls;
		wrap.appendChild(el);
		root.appendChild(wrap);
		var origin = c.align === "flex-start" ? "0 50%" : c.align === "flex-end" ? "100% 50%" : "50% 50%";
		fitReadout(root, wrap, el, origin, padding);
		return el;
	}
	function tick(fn, ms) { fn(); setInterval(fn, ms || 250); }

	SSO.addStyle([
		".tm{display:inline-flex;flex-direction:column;align-items:center;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums;}",
		".tm-label{font-size:.28em;letter-spacing:.12em;text-transform:uppercase;opacity:.8;margin-bottom:.35em;}",
		".tm-big{font-weight:700;}",
		".tm-sub{font-size:.3em;opacity:.85;margin-top:.4em;letter-spacing:.04em;}",
		".tm-ampm{font-size:.4em;margin-left:.15em;opacity:.85;}"
	].join("\n"), "sso-time-common");

	// ---------------------------------------------------------------- clock
	// The artwork and its text have separate bounds. A wider date or a second
	// hour digit can shrink the lettering, never move or resize the frame.
	var clockSizes = {
		bar: [268, 42], line: [268, 42], split: [316, 68], photo: [360, 156],
		led: [328, 128], lcd: [324, 138], orbit: [220, 220], dial: [220, 220],
		cat: [340, 206], cottage: [268, 334], space: [390, 170], arcade: [360, 168], railway: [390, 192]
	};
	var adjustable = ["digital", "bar", "line", "split", "photo", "flip"];
	function faceSize(c) {
		var size = clockSizes[c.style];
		if (c.style === "dial" && (c.label || c.date)) {
			return [220, c.label && c.date ? 276 : 258];
		}
		if (adjustable.indexOf(c.style) !== -1 && (c.boxwidth || c.boxheight || c.picture)) {
			size = size || [340, 152];
			return [c.boxwidth || size[0], c.boxheight || size[1]];
		}
		return size;
	}
	function clockDate(now, p, c) {
		if (c.date === "iso") { return p.y + "-" + SSO.pad(p.mo) + "-" + SSO.pad(p.d); }
		if (c.date === "stamp" || c.date === "weekday") {
			var month = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ")[p.mo - 1];
			var weekday = "SUN MON TUE WED THU FRI SAT".split(" ")[p.wd];
			return c.date === "stamp" ? month + " " + p.d + " " + p.y : weekday + " " + month + " " + p.d;
		}
		return SSO.formatDate(now, c.tz, c.date);
	}
	function clockPicture(el, host, c) {
		if (!c.picture || !c.strength) { return; }
		var url = c.picture === "custom" ? c.image.trim() : "photos/" + c.picture + ".webp";
		if (c.picture === "custom" && !/^https?:\/\//i.test(url)) { return; }
		var image = document.createElement("img");
		image.alt = "";
		image.className = "ck-image";
		image.style.opacity = c.strength;
		image.style.objectFit = c.imagefit;
		image.style.objectPosition = "50% " + c.imagey + "%";
		image.onload = function () { el.classList.add("ck-picture"); };
		image.onerror = function () { image.remove(); };
		image.src = url;
		host.insertBefore(image, host.firstChild);
	}

	// Dial and elapsed-seconds ring use the same minute track.
	function clockDial(c) {
		var ring = c.style === "orbit", plain = c.style === "analog";
		var moon = ring && c.picture === "moonvault";
		var ticks = "", count = plain ? 12 : 60;
		for (var i = 0; i < count; i++) {
			var major = i % (plain ? 3 : 5) === 0;
			var rotate = ' transform="rotate(' + (i * 360 / count) + ' 50 50)"';
			if (moon) {
				if (major) {
					ticks += '<path fill="var(--ck-a)" d="M50 5l1.3 3-1.3 3-1.3-3Z"' + rotate + '/>';
				} else {
					ticks += '<circle cx="50" cy="7" r=".45" fill="currentColor" opacity=".7"' + rotate + '/>';
				}
				continue;
			}
			var len = plain ? (major ? 14 : 10) : (major ? 11 : 8.4);
			var width = plain ? (major ? 3 : 1.6) : (major ? 1.8 : .55);
			ticks += '<line x1="50" y1="6" x2="50" y2="' + len + '" stroke="' + (ring && major ? "var(--ck-a)" : "currentColor") + '" stroke-width="' + width + '" stroke-linecap="' + (plain || ring ? "round" : "butt") + '"' + rotate + '/>';
			if (!plain && !ring && i % 15 === 0) {
				var a = Math.PI * i / 30;
				ticks += '<text x="' + (50 + 32 * Math.sin(a)) + '" y="' + (53 - 32 * Math.cos(a)) + '" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor">' + (i / 5 || 12) + '</text>';
			}
		}
		var accent = SSO.color(c.accent);
		var fill = plain && !c.picture ? SSO.rgba(c.bg, Math.max(c.bgopacity, 0.25)) : "none";
		var hands;
		if (ring) {
			hands = '<circle class="ck-arc" cx="50" cy="50" r="48" fill="none" stroke="' + accent + '" stroke-width="' + (moon ? 1.3 : 2.3) + '" pathLength="60" stroke-dasharray="60" transform="rotate(-90 50 50)"/>' +
				'<circle class="ck-tip" cx="50" cy="2" r="1.6" fill="currentColor" stroke="' + accent + '" stroke-width=".65"/>';
			if (moon) {
				hands += '<g class="ck-stars" fill="' + accent + '"><path d="M51 16a5.5 5.5 0 1 0 5 8 6 6 0 0 1-5-8Z"/>' +
					'<path d="M39 19l.6 2.4L42 22l-2.4.6L39 25l-.6-2.4L36 22l2.4-.6Zm22 0 .6 2.4L64 22l-2.4.6L61 25l-.6-2.4L58 22l2.4-.6Z"/></g>';
			}
		} else if (plain) {
			hands = '<line class="h" x1="50" y1="50" x2="50" y2="27" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>' +
				'<line class="m" x1="50" y1="50" x2="50" y2="15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' +
				(c.seconds ? '<line class="s" x1="50" y1="58" x2="50" y2="12" stroke="' + accent + '" stroke-width="1.4" stroke-linecap="round"/>' : "") +
				'<circle cx="50" cy="50" r="3" fill="' + accent + '"/>';
		} else {
			hands = '<g fill="currentColor"><path class="h" d="M47.5 54V31h5v23Z"/><path class="m" d="M48.6 55V24h2.8v31Z"/><circle cx="50" cy="50" r="3.5"/></g>' +
				(c.seconds ? '<g class="s" fill="' + accent + '"><path d="M49.55 60V10h.9v50Z"/><circle cx="50" cy="11" r="2.3"/></g>' : "") +
				'<circle cx="50" cy="50" r="2.3" fill="' + accent + '"/><circle cx="50" cy="50" r=".8" fill="currentColor"/>';
		}
		return '<div class="an"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="' + fill + '" stroke="currentColor" stroke-width="2" opacity="' + (ring ? .18 : 1) + '"/>' + ticks + hands + '</svg></div>';
	}
	// Seven-segment readout, in the same a-g order as the countdown screen.
	function clockDigits(text) {
		var lit = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
		var paths = ["M6 1h32l-6 6H12z", "M40 3v31l-3 3-3-3V9z", "M40 42v31l-6-6V42l3-3z", "M6 75l6-6h20l6 6z", "M4 42l3-3 3 3v25l-6 6z", "M4 3l6 6v25l-3 3-3-3z", "M8 38l4-3h20l4 3-4 3H12z"];
		return '<span class="ck-digits" role="img" aria-label="' + esc(text) + '">' + text.split("").map(function (ch) {
			if (ch === ":") { return '<svg viewBox="0 0 16 76"><circle cx="8" cy="24" r="3.8"/><circle cx="8" cy="52" r="3.8"/></svg>'; }
			return '<svg viewBox="0 0 44 76">' + paths.map(function (d, index) {
				return '<path d="' + d + '"' + (lit[ch].indexOf("abcdefg"[index]) < 0 ? ' opacity=".09"' : "") + '/>';
			}).join("") + '</svg>';
		}).join("") + '</span>';
	}
	// Some display fonts ignore tabular-nums. Reserve a zero's width per digit
	// when showing seconds so the whole clock doesn't shift or refit every tick.
	function clockNumbers(digits, fixed) {
		return fixed ? esc(digits).replace(/[0-9]/g, '<span class="ck-num">$&</span>') : esc(digits);
	}

	SSO.register({
		id: "clock",
		name: "Clock",
		category: "time",
		description: "Show local time or another time zone with a date bar, dial, photo or illustrated clock.",
		size: [420, 200],
		sizeFor: function (c, thumb) {
			var size = faceSize(c);
			if (size && !thumb && adjustable.indexOf(c.style) !== -1) { return size; }
			return size ? [size[0] + 24, size[1] + 24] : [420, 200];
		},
		fields: [
			SSO.f.tz(),
			{ key: "style", label: "Style", type: "select", group: "Content", default: "digital", options: [
				["digital", "Digital"], ["analog", "Analog"], ["flip", "Flip cards"], ["bar", "Framed date bar"], ["line", "One line"],
				["split", "News desk"], ["photo", "Postcard"], ["led", "LED"], ["lcd", "LCD"], ["dial", "Station dial"], ["orbit", "Seconds ring"],
				["cat", "Lucky cat"], ["cottage", "Cuckoo cottage"], ["space", "Rocket launch"], ["arcade", "Coin quest"], ["railway", "Steam express"]
			] },
			{ key: "h12", label: "12-hour clock", type: "bool", group: "Content", default: true, show: { style: "!dial" } },
			{ key: "seconds", label: "Show seconds", type: "bool", group: "Content", default: false },
			{ key: "date", label: "Date", type: "select", group: "Content", default: "", options: [["", "Hidden"], ["stamp", "JAN 5 2026"], ["weekday", "MON JAN 5"], ["long", "Monday, January 5"], ["short", "Jan 5"], ["numeric", "01/05/2026"], ["iso", "2026-01-05"]] },
			{ key: "label", label: "Label (e.g. MY TIME)", type: "text", group: "Content", default: "" },
			{ key: "hourly", label: "Animate on the hour", type: "bool", group: "Content", default: false },
			{ key: "picture", label: "Picture", type: "select", group: "Background", default: "", options: [
				["", "None"], ["custom", "Upload or paste a link"], ["alpine-lake", "Alpine sunrise"], ["blue-hour-rooftop", "City skyline"],
				["midnight-cafe", "Midnight cafe"], ["moonvault", "Moonvault observatory"], ["starship-lounge", "Starship lounge"], ["underwater-station", "Underwater station"],
				["candlelit-tavern", "Candlelit tavern"], ["basement-arcade", "Basement arcade"], ["fireside-holiday", "Fireside Christmas"], ["winter-evening", "Winter hillside"]
			] },
			{ key: "image", label: "Image URL", type: "text", image: true, group: "Background", default: "", show: { picture: "custom" } },
			{ key: "strength", label: "Image opacity", type: "range", group: "Background", min: 0, max: 1, step: .05, default: .75, show: { picture: "!" } },
			{ key: "imagefit", label: "Image fit", type: "select", group: "Background", default: "cover", options: [["cover", "Fill"], ["contain", "Fit"], ["fill", "Stretch"]], show: { picture: "!" } },
			{ key: "imagey", label: "Vertical crop", type: "range", group: "Background", min: 0, max: 100, step: 1, default: 50, show: { picture: "!", imagefit: "cover" } },
			{ key: "boxwidth", label: "Box width (0 = auto)", type: "number", group: "Layout", min: 0, max: 3840, default: 0, show: { style: adjustable } },
			{ key: "boxheight", label: "Box height (0 = auto)", type: "number", group: "Layout", min: 0, max: 2160, default: 0, show: { style: adjustable } }
		].concat(lookFields()),
		presets: [
			{ name: "Simple digital", tags: ["simple"], values: {} },
			{ name: "Big date clock", tags: ["simple"], values: { date: "long", bgopacity: 0, font: "Bebas Neue", fontsize: 96 } },
			{ name: "Analog", tags: ["elegant", "simple"], values: { style: "analog", bgopacity: 0, fontsize: 160 } },
			{ name: "Flip cards", tags: ["retro"], values: { style: "flip", bgopacity: 0, font: "Oswald", fontsize: 72, seconds: true } },
			{ name: "Neon local time", tags: ["cyber"], values: { label: "Local time", glow: true, accent: "ff3ec8", fg: "ffe6fb", font: "Orbitron", bgopacity: 0, fontsize: 56 } },
			{ name: "Violet date bar", tags: ["gaming", "simple"], values: { style: "bar", date: "stamp", font: "Montserrat", fontsize: 26, bg: "171717", bgopacity: 1, radius: 0, accent: "574afd", shadow: false } },
			{ name: "Plain date line", tags: ["simple"], values: { style: "line", date: "stamp", font: "Montserrat", fontsize: 26, bgopacity: 0, radius: 0 } },
			{ name: "Black date card", tags: ["simple"], values: { date: "numeric", fontsize: 48, bgopacity: 1, radius: 8, shadow: false, boxwidth: 182, boxheight: 102 } },
			{ name: "News desk", tags: ["pro"], values: { style: "split", date: "weekday", font: "Barlow Condensed", fontsize: 45, radius: 3, bg: "101927", bgopacity: 1, accent: "d52748", shadow: false, hourly: true } },
			{ name: "Metro LED", tags: ["retro"], values: { style: "led", seconds: true, h12: false, date: "weekday", bg: "100f13", bgopacity: 1, fg: "ff4c34", accent: "ff3821", glow: true, fontsize: 63, radius: 14, hourly: true } },
			{ name: "Pocket LCD", tags: ["retro", "gaming"], values: { style: "lcd", date: "iso", bg: "b8c7a9", bgopacity: 1, fg: "243731", accent: "445457", font: "Roboto Mono", fontsize: 62, radius: 18, shadow: false, hourly: true } },
			{ name: "Station dial", tags: ["elegant", "simple"], values: { style: "dial", seconds: true, bg: "fffaef", bgopacity: 1, fg: "17212b", accent: "ee4233", font: "Inter", shadow: false } },
			{ name: "Seconds ring", tags: ["cyber", "gaming"], values: { style: "orbit", date: "weekday", bg: "0a1621", bgopacity: 1, accent: "3df4ca", font: "Rajdhani", fontsize: 48, hourly: true } },
			{ name: "Alpine sunrise", tags: ["elegant", "summer"], values: { style: "photo", picture: "alpine-lake", date: "long", font: "Playfair Display", bg: "231426", bgopacity: 1, accent: "ffe3a5", fontsize: 62, hourly: true } },
			{ name: "After hours", tags: ["cyber"], values: { style: "photo", picture: "blue-hour-rooftop", date: "iso", font: "Orbitron", fontsize: 48, accent: "76faff", fg: "f0feff", bg: "140e2a", bgopacity: 1, h12: false, seconds: true, radius: 2, hourly: true } },
			{ name: "Moonvault", tags: ["elegant"], values: { style: "orbit", picture: "moonvault", date: "short", font: "Cinzel", fontsize: 38, accent: "ffdb91", bg: "110a27", bgopacity: 1, hourly: true } },
			{ name: "Lucky cat", tags: ["cute", "cozy"], values: { style: "cat", date: "weekday", font: "Fredoka", fontsize: 62, accent: "f27573", fg: "592743", bg: "fff0cf", bgopacity: 1, shadow: false, hourly: true } },
			{ name: "Cuckoo cottage", tags: ["cozy", "retro"], values: { style: "cottage", date: "short", font: "Fredoka", fontsize: 44, accent: "da4537", bg: "ffeabe", bgopacity: 1, fg: "49211e", shadow: false, hourly: true } },
			{ name: "Rocket launch", tags: ["gaming", "cyber"], values: { style: "space", date: "stamp", font: "Orbitron", fontsize: 42, accent: "63f2e0", bg: "141233", bgopacity: 1, radius: 24, hourly: true } },
			{ name: "Coin quest", tags: ["retro", "gaming"], values: { style: "arcade", date: "short", font: "Press Start 2P", fontsize: 35, fg: "fff6c6", accent: "ffdb52", bg: "352059", bgopacity: 1, radius: 0, hourly: true } },
			{ name: "Steam express", tags: ["retro", "cozy"], values: { style: "railway", date: "stamp", font: "Oswald", fontsize: 53, accent: "e6b871", fg: "fff1d2", bg: "163936", bgopacity: 1, shadow: false, hourly: true } }
		],
		css: [
			".an{position:relative;}",
			".an svg{display:block;width:1em;height:1em;overflow:visible;}",
			".fl{display:flex;align-items:center;}",
			".fl-card{position:relative;padding:.08em .14em;margin:0 .04em;border-radius:.1em;color:#fff;box-shadow:0 .05em .12em #0008;overflow:hidden;perspective:5em;}",
			".fl-card,.fl-leaf{background:linear-gradient(#353740,#23242b 50%,#16171c 50%,#23242a);}",
			".fl-card:after{content:'';position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:linear-gradient(90deg,#767784 6%,#000a 6%,#000a 94%,#767784 94%);}",
			".fl-leaf{display:none;position:absolute;left:0;top:0;width:100%;height:100%;padding:.08em 0;box-sizing:border-box;text-align:center;}",
			".fl-leaf:before{content:attr(data-digit);}",
			"@media(prefers-reduced-motion:no-preference){",
			".fl-leaf{display:block;clip-path:inset(50% 0 0);animation:ck-hold .45s step-end forwards;}",
			".fl-top{clip-path:inset(0 0 50%);animation:ck-fold .225s ease-in forwards;}",
			".fl-bottom{animation:ck-drop .225s ease-out .225s both;}",
			"}",
			"@keyframes ck-hold{to{visibility:hidden}}",
			"@keyframes ck-fold{to{transform:rotateX(-90deg);filter:brightness(.6)}}",
			"@keyframes ck-drop{from{transform:rotateX(90deg);filter:brightness(.6)}}",
			".fl-colon{margin:0 .06em;opacity:.8;}",
			".ck{position:relative;flex:none;}",
			".ck-face,.ck-image,.ck-art,.ck-fit,.ck-gleam{position:absolute;top:0;right:0;bottom:0;left:0;}",
			".ck-face{border-radius:inherit;background:var(--ck-bg);overflow:hidden;}",
			".ck-image,.ck-art{width:100%;height:100%;border-radius:inherit;pointer-events:none;}",
			".ck-fit{display:flex;align-items:center;justify-content:center;top:6%;bottom:6%;left:4%;right:4%;}",
			".ck-fit>.tm{flex:none;}",
			".ck-num,.fl-card{display:inline-block;width:1ch;text-align:center;}",
			".ck-gleam{overflow:hidden;border-radius:inherit;pointer-events:none;}",
			".ck-strike .ck-gleam:after{content:'';position:absolute;top:0;bottom:0;width:90%;background:linear-gradient(110deg,transparent 25%,#ffffff48 50%,transparent 55%,#ffffff2b 60%,transparent 72%);animation:ck-shine 1.65s ease-in-out both;}",
			"@keyframes ck-shine{from{transform:translateX(-100%)}to{transform:translateX(120%)}}",
			".ck-bar .ck-face{border:4px solid var(--ck-a);}",
			".ck-bar:after{content:'';position:absolute;top:0;left:0;right:0;height:9px;background:linear-gradient(135deg,#e245f4 50%,transparent 51%) left top/9px 9px no-repeat,linear-gradient(225deg,#e245f4 50%,transparent 51%) right top/9px 9px no-repeat;border-radius:inherit;}",
			".ck-line .tm-big,.ck-bar .tm-big{font-weight:400;font-variant-numeric:proportional-nums;letter-spacing:-.026em;word-spacing:.025em;transform:scaleX(.93);-webkit-text-stroke:.024em;}",
			".ck-line .ck-fit,.ck-bar .ck-fit{left:2%;right:2%;}",
			".ck-split .ck-face:before{content:'';position:absolute;top:0;bottom:0;left:0;width:44%;background:linear-gradient(150deg,#ffffff1c,transparent 65%,#0002),var(--ck-a);transform:skewX(-12deg);margin-left:-3%;box-shadow:4px 0 0 var(--ck-bg),7px 0 0 var(--ck-a);z-index:1;}",
			".ck-split .ck-fit{left:46%;z-index:2;}",
			".ck-split .ck-tag{left:3.5%;right:63%;text-transform:uppercase;font-size:.51em;font-weight:700;}",
			".ck-split .ck-tag .tm-sub{font-size:1em;letter-spacing:.01em;opacity:1;margin:0;}",
			".ck-split.ck-nodate .ck-face:before{width:7%;}.ck-split.ck-nodate .ck-fit{left:8%;}",
			".ck-digits{display:inline-flex;vertical-align:bottom;fill:currentColor;transform:skewX(-5deg);}",
			".ck-digits svg{height:1em;display:block;}",
			".ck-led.ck-lit .ck-digits{filter:drop-shadow(0 0 3px var(--ck-a));}",
			".ck-led.ck-lit .tm-sub{text-shadow:0 0 4px var(--ck-a);}",
			".ck-led .ck-face{box-shadow:inset 0 2px 0 0 #848491,inset 0 0 0 2px #4a4b53,inset 0 0 0 7px #23242b,inset 0 0 0 9px #09090d;}",
			".ck-led .ck-face:after{content:'';position:absolute;left:9px;top:9px;right:9px;height:78%;background:linear-gradient(#ffffff1c,transparent);clip-path:polygon(0 0,100% 0,100% 28%,0 54%);}",
			".ck-led .tm-sub,.ck-lcd .tm-sub{font-size:.3em;letter-spacing:.14em;font-weight:700;opacity:1;}",
			".ck-lcd .ck-face{box-shadow:inset 0 2px 0 1px #e2e5e2,inset 0 0 0 3px #858e8d,inset 0 0 0 8px var(--ck-a),inset 0 0 0 11px #19272c,inset 0 15px 12px #14230b8c;}",
			".ck-lcd .ck-face:before{content:'';position:absolute;top:11px;right:11px;bottom:11px;left:11px;background:repeating-linear-gradient(0deg,#1627180b 0 1px,transparent 1px 3px),linear-gradient(115deg,#fff2 20%,transparent 20%,#0001);border-radius:8px;}",
			".ck-lcd .ck-fit,.ck-led .ck-fit{left:6%;right:6%;top:13%;bottom:13%;}",
			".ck-lcd .tm-sub{order:-1;border-bottom:2px solid;padding:0 2.25em .25em;margin:0 0 .32em;}",
			".ck-lcd .ck-digits{filter:drop-shadow(1px 2px 0 #282f1b29);}",
			".ck-orbit .ck-face,.ck-dial .ck-face,.ck-analog .an{border-radius:50%;}",
			".ck-orbit .an,.ck-dial .an{font-size:220px;}",
			".ck-orbit .ck-fit{left:17%;right:17%;top:26%;bottom:26%;}",
			".ck-orbit .tm-sub{color:var(--ck-a);font-size:.34em;font-weight:700;text-transform:uppercase;opacity:1;letter-spacing:.08em;}",
			".ck-stars{transform-origin:50% 22%;}",
			"@media(prefers-reduced-motion:no-preference){.ck-strike .ck-stars{animation:ck-twinkle 1.15s ease-in-out 2;}}",
			"@keyframes ck-twinkle{50%{transform:scale(1.18);filter:drop-shadow(0 0 2px var(--ck-a))}}",
			".ck-strike .ck-arc{animation:ck-flash .85s ease-out 2;}",
			"@keyframes ck-flash{50%{stroke-width:5;stroke-dashoffset:0;filter:drop-shadow(0 0 3px var(--ck-a))}}",
			".ck-dial .ck-face{height:220px;}",
			".ck-dial .ck-fit{top:225px;bottom:0;left:0;right:0;background:var(--ck-bg);border-radius:6px;border:solid transparent;border-width:5px 12px;font-size:.25em;}",
			".ck-dial .tm-sub{margin:0;font-size:1em;font-weight:600;opacity:1;}",
			".ck-dial .tm-label{margin:0;font-size:1em;}.ck-dial .tm-label+.tm-sub{margin-top:.24em;}",
			".ck-analog .an svg{position:relative;}",
			".ck-picture .ck-face:after{content:'';position:absolute;top:0;bottom:0;left:0;right:0;background:linear-gradient(transparent,#0303144d);}",
			".ck-picture .ck-fit,.ck-picture .an,.ck-picture .ck-art,.ck-gleam{z-index:1;}",
			".ck-postcard{position:absolute;top:9px;bottom:9px;left:9px;right:9px;border:1px solid var(--ck-a);border-radius:inherit;opacity:.8;z-index:1;}",
			".ck-photo .tm-sub{margin-top:.55em;opacity:1;letter-spacing:.08em;font-size:.28em;text-transform:uppercase;}",
			".ck-photo.ck-picture .ck-face:after{background:linear-gradient(transparent 5%,#07081766 63%,#07081766 77%,transparent);}",
			".ck-photo .ck-fit{left:7%;right:7%;top:14%;bottom:14%;}",
			".ck-photo .tm-big:before,.ck-photo .tm-big:after{content:'';display:inline-block;vertical-align:middle;width:.13em;height:.13em;background:var(--ck-a);transform:rotate(45deg);margin:0 .35em;}",
			".ck-skyline .ck-postcard{border:2px solid var(--ck-a);clip-path:polygon(0 0,8% 0,8% 100%,0 100%,0 88%,100% 88%,100% 100%,92% 100%,92% 0,100% 0,100% 12%,0 12%);}",
			".ck-skyline .tm-big:before,.ck-skyline .tm-big:after{content:none;}",
			".ck-skyline .tm-sub{font-size:.32em;color:var(--ck-a);letter-spacing:.15em;}",
			"@media(prefers-reduced-motion:reduce){.ck-strike .ck-gleam:after{content:none;}.ck-strike .ck-arc{animation:none;}}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var size = faceSize(c), analog = c.style === "analog" || c.style === "dial";
			var inline = c.style === "line" || c.style === "bar";
			var split = c.style === "split" && c.date;
			var segmented = c.style === "led" || c.style === "lcd";
			var el = stage(root, c, "tm ck ck-" + c.style, !!size);
			el.style.cssText = boxStyle(c);
			if (c.glow) { el.classList.add("ck-lit"); }
			if (c.style === "photo" && c.picture === "blue-hour-rooftop") { el.classList.add("ck-skyline"); }
			el.style.setProperty("--ck-bg", SSO.rgba(c.bg, c.bgopacity));
			el.style.setProperty("--ck-a", SSO.color(c.accent));
			var label = c.label ? '<div class="tm-label">' + esc(c.label) + "</div>" : "";
			var date = c.date && !inline ? '<div class="tm-sub"></div>' : "";
			var readout = analog ? "" : '<div class="tm-big' + (c.style === "flip" ? " fl" : "") + '"></div>';
			var face = el;
			if (size) {
				el.style.padding = "0";
				el.style.background = "transparent";
				el.style.width = size[0] + "px";
				el.style.height = size[1] + "px";
				if (!c.date) { el.classList.add("ck-nodate"); }
				var dial = analog || c.style === "orbit" ? clockDial(c) : "";
				var art = SSO.clockArt ? SSO.clockArt(c.style) : "";
				if (c.style === "photo") { art = '<div class="ck-postcard"></div>'; }
				var tag = split ? '<div class="ck-fit ck-tag"><div class="tm">' + date + '</div></div>' : "";
				var panel = '<div class="ck-fit"><div class="tm">' + label + readout + (split ? "" : date) + '</div></div>';
				// Keep optional captions clear of the hands at every angle.
				if (analog) {
					el.innerHTML = '<div class="ck-face">' + dial + '</div>' + (label || date ? panel : "");
				} else {
					el.innerHTML = '<div class="ck-face">' + dial + tag + panel + '</div>' + art;
				}
				face = el.querySelector(".ck-face");
				el.querySelectorAll(".ck-fit").forEach(function (area) { fitReadout(root, area, area.firstChild, "50% 50%", 0); });
			} else {
				el.innerHTML = label + (analog ? clockDial(c) : readout) + date;
				if (analog) {
					el.style.background = "transparent";
					face = el.querySelector(".an");
					if (c.picture) { face.style.background = "var(--ck-bg)"; }
					if (c.date) { el.querySelector(".tm-sub").style.fontSize = ".11em"; }
					if (c.label) { el.querySelector(".tm-label").style.fontSize = ".1em"; }
				}
			}
			clockPicture(el, face, c);
			if (c.hourly && !el.querySelector(".ck-art,.ck-arc")) { face.insertAdjacentHTML("beforeend", '<div class="ck-gleam"></div>'); }
			var big = el.querySelector(".tm-big"), sub = el.querySelector(".tm-sub"), arc = el.querySelector(".ck-arc");
			var tip = el.querySelector(".ck-tip");
			var last = "", lastTick = -1, dateKey = "", dateText = "";
			var preview = ctx && ctx.preview && ctx.params && ctx.params.get("preview") !== "gallery";
			var strikeTimer, lastMinute = -1;
			function strike() {
				clearTimeout(strikeTimer);
				el.classList.add("ck-strike");
				strikeTimer = setTimeout(function () { el.classList.remove("ck-strike"); }, 5000);
			}
			if (c.hourly) {
				if (preview) { strikeTimer = setTimeout(strike, 750); }
				SSO.onCleanup(root, function () { clearTimeout(strikeTimer); });
			}
			tick(function () {
				var now = new Date();
				var stamp = Math.floor(now.getTime() / (c.seconds || analog || arc ? 1000 : 60000));
				if (stamp === lastTick) { return; }
				var p = SSO.zonedParts(now, c.tz);
				var minute = Math.floor(now.getTime() / 60000);
				if (c.hourly && minute !== lastMinute && p.m === 0 && p.s < 4 && (!preview || lastMinute !== -1)) { strike(); }
				lastTick = stamp;
				lastMinute = minute;
				var day = p.y + "/" + p.mo + "/" + p.d;
				if (day !== dateKey) {
					dateKey = day;
					if (c.date) { dateText = clockDate(now, p, c); }
					if (sub) { sub.textContent = dateText; }
				}
				if (arc) {
					arc.setAttribute("stroke-dashoffset", 60 - p.s);
					tip.setAttribute("transform", "rotate(" + p.s * 6 + " 50 50)");
				}
				if (analog) {
					var hDeg = (p.h % 12) * 30 + p.m * 0.5, mDeg = p.m * 6 + p.s * 0.1, sDeg = p.s * 6;
					el.querySelector(".h").setAttribute("transform", "rotate(" + hDeg + " 50 50)");
					el.querySelector(".m").setAttribute("transform", "rotate(" + mDeg + " 50 50)");
					var s = el.querySelector(".s");
					if (s) { s.setAttribute("transform", "rotate(" + sDeg + " 50 50)"); }
					return;
				}
				var text = SSO.formatTime(p, c.h12, c.seconds);
				if (text === last && !inline) { return; }
				var suffix = / (AM|PM)$/.test(text) ? text.slice(-2) : "";
				var ampm = suffix ? '<span class="tm-ampm">' + suffix + "</span>" : "";
				var digits = suffix ? text.slice(0, -3) : text;
				if (inline) {
					big.innerHTML = (dateText ? esc(dateText) + " " : "") + clockNumbers(digits, c.seconds) + suffix;
				} else if (c.style === "flip") {
					// Match from the right so the minutes still line up when the hour gains a digit.
					var prev = last.replace(/ (AM|PM)$/, ""), out = "";
					for (var i = 0; i < digits.length; i++) {
						if (digits[i] === ":") { out += '<span class="fl-colon">:</span>'; continue; }
						var old = prev[i + prev.length - digits.length];
						var changed = old && old !== digits[i];
						out += '<span class="fl-card' + (changed ? " tick" : "") + '">' + digits[i];
						if (changed) {
							out += '<span aria-hidden="true" class="fl-leaf" data-digit="' + old + '"></span>' +
								'<span aria-hidden="true" class="fl-leaf fl-top" data-digit="' + old + '"></span>' +
								'<span aria-hidden="true" class="fl-leaf fl-bottom" data-digit="' + digits[i] + '"></span>';
						}
						out += "</span>";
					}
					big.innerHTML = out + ampm;
				} else {
					big.innerHTML = (segmented ? clockDigits(digits) : clockNumbers(digits, c.seconds)) + ampm;
				}
				last = text;
			}, 250);
		}
	});

	// ---------------------------------------------------------------- world clocks
	SSO.register({
		id: "worldclocks",
		name: "World clocks",
		category: "time",
		description: "Several time zones side by side, with a sun or moon for day and night.",
		size: [900, 140],
		sizeFor: function (c) { var n = Math.max(1, SSO.lines(c.zones).length); return c.layout === "column" ? [460, Math.round(60 + n * c.fontsize * 1.9)] : [Math.max(500, Math.round(n * c.fontsize * 6.2)), Math.round(c.fontsize * 3.6)]; },
		fields: [
			{ key: "zones", label: "Zones (Label|Time/Zone, one per line)", type: "textarea", group: "Content", default: "Vancouver|America/Vancouver\nToronto|America/Toronto\nLondon|Europe/London\nTokyo|Asia/Tokyo", help: "Zone names like America/Chicago, Europe/Berlin, Australia/Sydney." },
			{ key: "h12", label: "12-hour clock", type: "bool", group: "Content", default: true },
			{ key: "daynight", label: "Sun / moon icon", type: "bool", group: "Content", default: true },
			{ key: "day", label: "Show weekday", type: "bool", group: "Content", default: false },
			{ key: "layout", label: "Layout", type: "select", group: "Layout", default: "row", options: [["row", "Row"], ["column", "Column"]] },
			{ key: "cards", label: "Separate cards", type: "bool", group: "Layout", default: true }
		].concat(lookFields({ fontsize: 36, bgopacity: 0.65 })),
		presets: [
			{ name: "Cards row", tags: ["simple"], values: {} },
			{ name: "Plain column", tags: ["simple"], values: { layout: "column", cards: false, bgopacity: 0.5, fontsize: 28, align: "flex-start" } },
			{ name: "Office wall", tags: ["pro"], values: { bg: "ffffff", bgopacity: 1, fg: "1a1a1a", shadow: false, font: "Inter", fontsize: 30, radius: 8 } }
		],
		css: [
			".wc{display:flex;font-variant-numeric:tabular-nums;}",
			".wc.column{flex-direction:column;}",
			".wc-z{display:flex;flex-direction:column;align-items:center;padding:.3em .7em;margin:.15em;line-height:1.05;white-space:nowrap;}",
			".wc.column .wc-z{flex-direction:row;align-items:baseline;justify-content:space-between;min-width:8em;}",
			".wc-name{font-size:.45em;letter-spacing:.1em;text-transform:uppercase;opacity:.8;margin-bottom:.2em;}",
			".wc.column .wc-name{margin:0 1em 0 0;font-size:.6em;}",
			".wc-time{font-weight:700;}",
			".wc-dn{font-size:.6em;margin-left:.25em;}",
			".wc-ampm{font-size:.5em;opacity:.8;margin-left:.15em;}"
		].join("\n"),
		render: function (root, c) {
			SSO.loadFont(c.font);
			var zones = SSO.lines(c.zones).map(function (line) {
				var bits = line.split("|");
				return { label: bits[0].trim(), tz: (bits[1] || bits[0]).trim() };
			});
			var el = stage(root, c, "wc " + c.layout);
			var look = boxStyle(c);
			if (c.cards) {
				el.style.cssText = "color:" + SSO.color(c.fg) + ";font-family:" + SSO.fontStack(c.font) + ";font-size:" + c.fontsize + "px;" + (c.shadow ? "text-shadow:0 2px 6px rgba(0,0,0,.55);" : "");
			} else {
				el.style.cssText = look;
			}
			el.innerHTML = zones.map(function () {
				return '<div class="wc-z" style="' + (c.cards ? "background:" + SSO.rgba(c.bg, c.bgopacity) + ";border-radius:" + c.radius + "px;" : "") + '"><div class="wc-name"></div><div><span class="wc-time"></span><span class="wc-dn"></span></div></div>';
			}).join("");
			var nodes = el.querySelectorAll(".wc-z");
			var lastMinute = -1;
			tick(function () {
				var now = new Date();
				var minute = Math.floor(now.getTime() / 60000);
				if (minute === lastMinute) { return; }
				lastMinute = minute;
				zones.forEach(function (z, i) {
					var p = SSO.zonedParts(now, z.tz);
					var t = SSO.formatTime(p, c.h12, false);
					var ampm = "";
					if (/ (AM|PM)$/.test(t)) { ampm = t.slice(-2); t = t.slice(0, -3); }
					nodes[i].querySelector(".wc-name").textContent = z.label + (c.day ? " · " + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][p.wd] : "");
					nodes[i].querySelector(".wc-time").innerHTML = esc(t) + (ampm ? '<span class="wc-ampm">' + ampm + "</span>" : "");
					nodes[i].querySelector(".wc-dn").textContent = c.daynight ? (p.h >= 6 && p.h < 18 ? "☀️" : "🌙") : "";
				});
			}, 1000);
		}
	});

	// ---------------------------------------------------------------- countdown
	SSO.register({
		id: "countdown",
		name: "Countdown",
		category: "time",
		description: "Counts down to a time of day, a date, or a number of minutes after the source loads.",
		size: [520, 200],
		fields: [
			{ key: "target", label: "Count down to (HH:MM, 2026-12-31T23:59, or blank)", type: "text", group: "Content", default: "", help: "HH:MM rolls to the next time it comes around, and a date with no year (12-25 or 12-25T18:00) repeats every year. Leave blank to use minutes instead." },
			{ key: "minutes", label: "…or minutes from when it loads", type: "number", group: "Content", default: 5, min: 0, max: 10000, step: 0.5 },
			{ key: "remember", label: "Keep counting through reloads", type: "bool", group: "Content", default: false },
			{ key: "label", label: "Label", type: "text", group: "Content", default: "Starting in" },
			{ key: "endtext", label: "Text when finished", type: "text", group: "Content", default: "Starting now!" },
			{ key: "style", label: "Style", type: "select", group: "Content", default: "digital", options: [["digital", "Digital"], ["units", "Days / hours / minutes boxes"], ["ring", "Progress ring"], ["bar", "Progress bar"]] },
			{ key: "hideend", label: "Hide when finished", type: "bool", group: "Content", default: false }
		].concat(lookFields({ fontsize: 72, bgopacity: 0 })),
		presets: [
			{ name: "Starting in 5", tags: ["simple"], values: {} },
			{ name: "Unit boxes", tags: ["pro"], values: { style: "units", minutes: 90, bgopacity: 0.7, font: "Oswald", fontsize: 56, label: "Event starts in" } },
			{ name: "Progress ring", tags: ["simple"], values: { style: "ring", minutes: 10, accent: "4ade80", fontsize: 44, label: "Back in" , endtext: "Back now"} },
			{ name: "Progress bar", tags: ["simple"], values: { style: "bar", minutes: 3, accent: "60a5fa", fontsize: 40, label: "Break" } }
		],
		css: [
			".cd-units{display:flex;}",
			".cd-u{display:flex;flex-direction:column;align-items:center;margin:0 .12em;padding:.12em .22em;border-radius:.14em;min-width:1.5em;}",
			".cd-u b{font-weight:700;line-height:1;}",
			".cd-u i{font-style:normal;font-size:.24em;letter-spacing:.12em;text-transform:uppercase;opacity:.75;margin-top:.3em;}",
			".cd-ring{position:relative;width:3.2em;height:3.2em;}",
			".cd-ring svg{position:absolute;left:0;top:0;width:100%;height:100%;transform:rotate(-90deg);}",
			".cd-ring .tm-big{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(var(--fit,1));text-align:center;font-size:.62em;}",
			".cd-bar{width:7em;height:.22em;border-radius:1em;overflow:hidden;margin-top:.3em;}",
			".cd-bar div{height:100%;width:100%;transform-origin:0 50%;transition:transform .3s linear;}",
			".cd-fade{transition:opacity .8s;}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var el = stage(root, c, "tm cd-fade");
			el.style.cssText = boxStyle(c);
			var now = Date.now();
			var start = now;
			var end;
			var target = SSO.parseTarget(c.target);
			var key = "countdown:" + (c.target || c.minutes) + ":" + c.label;
			if (target) {
				end = target.getTime();
				var savedStart = c.remember && !(ctx && ctx.preview) ? parseInt(SSO.store.get(key + ":start"), 10) : NaN;
				start = savedStart && savedStart < end ? savedStart : now;
			} else {
				var saved = c.remember && !(ctx && ctx.preview) ? parseInt(SSO.store.get(key + ":end"), 10) : NaN;
				end = saved && saved > now ? saved : now + c.minutes * 60000;
				if (saved && saved > now) { start = end - c.minutes * 60000; }
			}
			if (c.remember && !(ctx && ctx.preview)) { SSO.store.set(key + ":end", String(end)); SSO.store.set(key + ":start", String(start)); }
			var total = Math.max(1, end - start);
			var accent = SSO.color(c.accent);
			var html = c.label ? '<div class="tm-label">' + esc(c.label) + "</div>" : "";
			if (c.style === "units") {
				html += '<div class="cd-units"></div>';
			} else if (c.style === "ring") {
				html += '<div class="cd-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="' + SSO.rgba(c.fg, 0.18) + '" stroke-width="8"/><circle class="arc" cx="50" cy="50" r="44" fill="none" stroke="' + accent + '" stroke-width="8" stroke-linecap="round" stroke-dasharray="276.46" stroke-dashoffset="0"/></svg><div class="tm-big"></div></div>';
			} else {
				html += '<div class="tm-big"></div>';
				if (c.style === "bar") { html += '<div class="cd-bar" style="background:' + SSO.rgba(c.fg, 0.18) + '"><div style="background:' + accent + '"></div></div>'; }
			}
			el.innerHTML = html;
			var big = el.querySelector(".tm-big");
			var units = el.querySelector(".cd-units");
			var arc = el.querySelector(".arc");
			var bar = el.querySelector(".cd-bar div");
			var finished = false, lastFraction = -1, lastSecond = -1;
			function fitRing() {
				// Absolute text does not affect the size of the ring. Leave room for the stroke.
				big.style.setProperty("--fit", Math.min(1, arc.parentNode.clientWidth * 0.72 / Math.max(1, big.offsetWidth)));
			}
			if (arc) { SSO.fontsReady(fitRing); }
			tick(function () {
				var left = end - Date.now();
				var frac = SSO.clamp(left / total, 0, 1);
				if (frac !== lastFraction) {
					if (arc) { arc.setAttribute("stroke-dashoffset", String(276.46 * (1 - frac))); }
					if (bar) { bar.style.transform = "scaleX(" + frac + ")"; }
					lastFraction = frac;
				}
				if (left <= 0) {
					if (finished) { return; }
					finished = true;
					lastSecond = -1;
					if (c.hideend) { el.style.opacity = "0"; return; }
					if (units) { units.innerHTML = '<div class="tm-big">' + esc(c.endtext) + "</div>"; }
					else { big.textContent = c.endtext; }
					if (arc) { big.style.fontSize = ".3em"; fitRing(); return; }
					// A long finish message shrinks to stay inside the source instead of running off both sides.
					var msg = units ? units.firstChild : big;
					var fitEnd = function () {
						msg.style.fontSize = "";
						var room = el.parentNode.clientWidth - 24 - (el.offsetWidth - msg.offsetWidth);
						if (room > 0 && msg.offsetWidth > room) { msg.style.fontSize = Math.max(0.2, room / msg.offsetWidth).toFixed(3) + "em"; }
					};
					fitEnd();
					SSO.fontsReady(fitEnd);
					return;
				}
				var second = Math.ceil(left / 1000);
				if (second === lastSecond) { return; }
				lastSecond = second;
				if (units) {
					var p = SSO.splitDuration(left);
					var parts = [];
					if (p.d) { parts.push([p.d, "days"]); }
					if (p.d || p.h) { parts.push([SSO.pad(p.h), "hours"]); }
					parts.push([SSO.pad(p.m), "min"], [SSO.pad(p.s), "sec"]);
					units.innerHTML = parts.map(function (u) {
						return '<div class="cd-u" style="background:' + SSO.rgba(c.fg, 0.08) + '"><b>' + u[0] + "</b><i>" + u[1] + "</i></div>";
					}).join("");
				} else {
					big.textContent = SSO.formatDuration(left, { ceil: true });
					if (arc) { fitRing(); }
				}
			}, 200);
		}
	});

	// ---------------------------------------------------------------- stopwatch
	SSO.register({
		id: "stopwatch",
		name: "Stopwatch / uptime",
		category: "time",
		description: "Counts up from when the source loads, from a set time, or keeps going across reloads (stream uptime).",
		size: [460, 160],
		fields: [
			{ key: "since", label: "Count from (blank = when it loads, HH:MM, or a date)", type: "text", group: "Content", default: "" },
			{ key: "remember", label: "Keep counting through reloads", type: "bool", group: "Content", default: true, help: "Add &reset=1 to the link once to start over." },
			{ key: "label", label: "Label", type: "text", group: "Content", default: "Uptime" },
			{ key: "tenths", label: "Show tenths of a second", type: "bool", group: "Content", default: false },
			{ key: "hours", label: "Always show hours", type: "bool", group: "Content", default: true },
			{ key: "inline", label: "Label beside the time", type: "bool", group: "Layout", default: true }
		].concat(lookFields({ fontsize: 40, bgopacity: 0.6 })),
		presets: [
			{ name: "Stream uptime", tags: ["simple"], values: {} },
			{ name: "Speedrun timer", tags: ["gaming", "retro"], values: { label: "", tenths: true, remember: false, font: "Roboto Mono", fontsize: 64, bgopacity: 0, glow: true, accent: "22c55e", fg: "eafff1" } },
			{ name: "Since 9 AM", tags: ["simple"], values: { since: "09:00", label: "Live since 9", inline: false, font: "Oswald", fontsize: 56, bgopacity: 0 } }
		],
		css: [
			".sw.inline{flex-direction:row;align-items:baseline;}",
			".sw.inline .tm-label{font-size:.45em;margin:0 .6em 0 0;}"
		].join("\n"),
		render: function (root, c, ctx) {
			SSO.loadFont(c.font);
			var el = stage(root, c, "tm sw" + (c.inline ? " inline" : ""));
			el.style.cssText = boxStyle(c);
			el.innerHTML = (c.label ? '<div class="tm-label" style="color:' + SSO.color(c.accent) + '">' + esc(c.label) + "</div>" : "") + '<div class="tm-big"></div>';
			var big = el.querySelector(".tm-big");
			var start;
			var key = "stopwatch:" + c.since + ":" + c.label;
			if (ctx && ctx.params && ctx.params.has("reset")) { SSO.store.remove(key); }
			if (c.since) {
				var t = SSO.parseTarget(c.since);
				if (t && /^\d{1,2}:\d{2}/.test(c.since) && t.getTime() > Date.now()) { t.setDate(t.getDate() - 1); }
				start = t ? t.getTime() : Date.now();
			} else {
				var saved = c.remember && !(ctx && ctx.preview) ? parseInt(SSO.store.get(key), 10) : NaN;
				start = saved > 0 ? saved : Date.now();
				if (c.remember && !(ctx && ctx.preview)) { SSO.store.set(key, String(start)); }
			}
			tick(function () {
				var text = SSO.formatDuration(Date.now() - start, { tenths: c.tenths, forceHours: c.hours });
				if (big.textContent !== text) { big.textContent = text; }
			}, c.tenths ? 50 : 250);
		}
	});
})();
