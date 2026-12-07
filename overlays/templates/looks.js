/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Seven Studio looks, each a set of matching designs: Signal (broadcast), Aurora (glass), Two-ink print, Swiss,
   Marshmallow, Apex (esports) and Neon. This file adds one style per look to existing templates; the webcam frames
   are in look-frames.js. Everything is drawn from the template's own colour fields. Presets go last, after the other
   preset packs, so gallery return links keep their indices. Chrome 80 friendly. */
(function () {
	"use strict";
	if (!window.SSO) { return; }
	var esc = SSO.esc;

	// ---------------------------------------------------------------- helpers
	function field(def, key) { for (var i = 0; i < def.fields.length; i++) { if (def.fields[i].key === key) { return def.fields[i]; } } return null; }
	function addField(def, after, f) {
		if (field(def, f.key)) { return; }
		for (var i = 0; i < def.fields.length; i++) { if (def.fields[i].key === after) { def.fields.splice(i + 1, 0, f); return; } }
		def.fields.push(f);
	}
	// Adds styles to a template's style menu and hands those styles to `render`; every other style is untouched.
	function extend(id, key, styles, css, render, sizeFor) {
		var def = SSO.get(id);
		if (!def) { return null; }
		var menu = field(def, key), mine = {}, draw = def.render, size = def.sizeFor;
		if (!menu) { return null; }
		styles.forEach(function (s) { mine[s[0]] = true; if (!menu.options.some(function (o) { return o[0] === s[0]; })) { menu.options.push(s); } });
		def.render = function (root, c, ctx) {
			if (!mine[c[key]]) { return draw.apply(this, arguments); }
			SSO.addStyle(BASE + css, "sso-css-looks-" + id);
			return render(root, c, ctx);
		};
		if (sizeFor) { def.sizeFor = function (c, native) { return mine[c[key]] ? sizeFor(c, native) : (size ? size.apply(this, arguments) : def.size); }; }
		return def;
	}
	function ids(list) { return list.map(function (s) { return s[0]; }); }
	function hex(v, fallback) {
		var c = SSO.color(v, fallback), m = /^#([0-9a-f]{3})$/i.exec(c);
		if (m) { c = "#" + m[1].replace(/./g, "$&$&"); }
		return /^#[0-9a-f]{6}/i.test(c) ? c.slice(0, 7) : fallback;
	}
	function parts(col) { var n = parseInt(col.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
	function lum(col) { var p = parts(col); return (p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114) / 255; }
	function inkOn(col) { return lum(col) > 0.6 ? "#12131a" : "#ffffff"; }
	function mix(a, b, k) { var x = parts(a), y = parts(b); return "rgb(" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * k); }).join(",") + ")"; }
	function alpha(col, a) { return "rgba(" + parts(col).join(",") + "," + a + ")"; }
	function vars(el, map) { Object.keys(map).forEach(function (k) { el.style.setProperty("--" + k, map[k]); }); }
	function div(cls) { var d = document.createElement("div"); d.className = cls; return d; }
	var NOT_WORD = new RegExp("[^0-9A-Za-z" + String.fromCharCode(192) + "-" + String.fromCharCode(65535) + " ]+", "g");
	function initials(name) {
		var words = String(name || "").replace(NOT_WORD, " ").trim().split(/\s+/).filter(Boolean).slice(0, 2);
		return words.map(function (w) { return Array.from(w)[0]; }).join("").toUpperCase();
	}
	var STAR = '<svg class="lk-star" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-8.4 2.5-2.9 8.4-2.3 4 1.8 5.2 7.7 0 4.7-5.2 7.7-4 1.8-8.4-2.3-2.5-2.9z" style="fill:var(--ac);stroke:var(--ac)" stroke-width="4.2" stroke-linejoin="round"/><ellipse cx="-2.6" cy="-3.6" rx="2.5" ry="1.3" transform="rotate(-32 -2.6 -3.6)" fill="#fff" opacity=".8"/></svg>';
	function chevrons(col) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="40" viewBox="0 0 20 40"><path d="M5 8 15 20 5 32" fill="none" stroke="' + col + '" stroke-width="5"/></svg>') + '")'; }

	var BASE = [
		"@keyframes lk-pulse{0%{transform:scale(1);opacity:.8}70%,100%{transform:scale(2.5);opacity:0}}",
		"@keyframes lk-sheen{0%,72%{transform:translateX(-160%) skewX(-20deg)}92%,100%{transform:translateX(520%) skewX(-20deg)}}",
		"@keyframes lk-drift{from{transform:translateX(-7%) scaleX(.9)}to{transform:translateX(7%) scaleX(1.05)}}",
		"@keyframes lk-spin{to{transform:rotate(360deg)}}",
		"@keyframes lk-bob{0%,100%{transform:translateY(0) rotate(8deg)}50%{transform:translateY(-.1em) rotate(-4deg)}}",
		"@keyframes lk-march{from{transform:translateX(-50%)}to{transform:translateX(0)}}",
		"@keyframes lk-flick{0%,84%,88%,92%,100%{opacity:1}86%{opacity:.3}90%{opacity:.55}}",
		"@keyframes lk-breathe{0%,100%{opacity:1}50%{opacity:.82}}",
		".lk-star{overflow:visible;}",
		".lk-flag{height:.72em;margin-right:.35em;vertical-align:-.05em;border-radius:.08em;box-shadow:0 1px 3px rgba(0,0,0,.4);}",
		"@media(prefers-reduced-motion:reduce){[class^='lk-'],[class*=' lk-'],[class^='lk-']:before,[class^='lk-']:after,[class*=' lk-']:before,[class*=' lk-']:after{animation:none!important;}}"
	].join("");

	// ---------------------------------------------------------------- nameplates (lower third)
	var LT = [["lk-signal", "Signal broadcast"], ["lk-aurora", "Aurora glass"], ["lk-riso", "Two-ink print"], ["lk-swiss", "Swiss monogram"], ["lk-puffy", "Marshmallow"], ["lk-apex", "Apex slabs"], ["lk-neon", "Neon sign"]];
	var LT_CSS = [
		".lk-lt{position:relative;display:inline-flex;flex-direction:column;align-items:flex-start;flex:none;white-space:nowrap;line-height:1.1;transition:opacity .45s ease,transform .6s cubic-bezier(.2,.9,.25,1),clip-path .65s cubic-bezier(.3,.8,.25,1);}",
		".lk-lt .lk-name{position:relative;font-weight:800;}.lk-lt .lk-name.up{text-transform:uppercase;letter-spacing:.03em;}",
		".lk-lt .lk-tag{position:relative;display:flex;align-items:center;font-size:.42em;font-weight:700;transition:opacity .4s ease .16s,transform .5s cubic-bezier(.2,.9,.25,1) .16s;}",
		".lk-lt .lk-tag .sso-icon{width:1.2em;height:1.2em;margin:0 .35em 0 .9em;}.lk-lt .lk-tag .sso-icon:first-child{margin-left:0;}",
		".lk-lt.a-slide.out{opacity:0;transform:translateX(-1.3em);}.lk-lt.a-slide.rtl.out{transform:translateX(1.3em);}",
		".lk-lt.a-wipe{clip-path:inset(-1em -1em -1em -1em);}.lk-lt.a-wipe.out{clip-path:inset(-1em 101% -1em -1em);}.lk-lt.a-wipe.rtl.out{clip-path:inset(-1em -1em -1em 101%);}",
		".lk-lt.a-pop{transition:opacity .3s ease,transform .55s cubic-bezier(.3,1.55,.5,1);}.lk-lt.a-pop.out{opacity:0;transform:scale(.72);}",
		".lk-lt.out .lk-tag{opacity:0;transform:translateY(-.5em);}",

		// Signal: a dark name slab sitting in an L of the channel colour
		".lk-lt-signal{filter:drop-shadow(0 .1em .2em rgba(0,0,0,.4));}",
		".lk-lt-signal .lk-row{display:flex;align-items:stretch;}",
		".lk-lt-signal .lk-tile{position:relative;flex:none;width:1.36em;background:var(--ac);}",
		".lk-lt-signal .lk-tile b,.lk-lt-signal .lk-tile b:after{position:absolute;left:50%;top:50%;width:.3em;height:.3em;margin:-.15em;border-radius:50%;background:var(--ink);}",
		".lk-lt-signal .lk-tile b:after{content:'';left:0;top:0;margin:0;background:none;border:.05em solid var(--ink);box-sizing:border-box;animation:lk-pulse 2s ease-out infinite;}",
		".lk-lt-signal .lk-name{background:var(--bg);color:var(--fg);padding:.17em .65em .17em .5em;overflow:hidden;}",
		".lk-lt-signal .lk-name:after{content:'';position:absolute;left:0;top:0;bottom:0;width:32%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.2),transparent);animation:lk-sheen 8s ease-in-out infinite 1.5s;}",
		".lk-lt-signal .lk-tag{align-self:stretch;background:var(--ac);color:var(--fg2);letter-spacing:.07em;text-transform:uppercase;padding:.52em 1.4em .5em 1.19em;}",

		// Aurora: frosted glass, a two-colour hairline and a slow light underneath
		".lk-lt-aurora{padding:.1em .1em .34em;}",
		".lk-lt-aurora .lk-glow{position:absolute;left:10%;right:10%;top:42%;bottom:.06em;border-radius:999px;background:linear-gradient(90deg,var(--ac),var(--ac2));filter:blur(.42em);opacity:.7;animation:lk-drift 7s ease-in-out infinite alternate;}",
		".lk-lt-aurora .lk-card{position:relative;display:flex;align-items:center;padding:.24em .85em .24em .3em;border-radius:1.1em;background:var(--glass);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:inset 0 .06em .5em rgba(255,255,255,.08);}",
		".lk-lt-aurora .lk-card:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;padding:.045em;background:linear-gradient(115deg,var(--ac),var(--ac2) 52%,rgba(255,255,255,.55) 70%,var(--ac));-webkit-mask:linear-gradient(#fff,#fff) content-box,linear-gradient(#fff,#fff);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;}",
		".lk-lt-aurora .lk-orb{position:relative;flex:none;width:1.3em;height:1.3em;margin-right:.42em;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 0 .45em var(--ac);}",
		".lk-lt-aurora .lk-orb:before{content:'';position:absolute;left:-25%;top:-25%;width:150%;height:150%;background:radial-gradient(circle at 30% 30%,var(--ac2),transparent 55%),radial-gradient(circle at 72% 70%,var(--ac),transparent 55%);animation:lk-spin 9s linear infinite;}",
		".lk-lt-aurora .lk-orb:after{content:'';position:absolute;left:16%;top:10%;width:42%;height:28%;border-radius:50%;background:rgba(255,255,255,.75);filter:blur(.05em);transform:rotate(-28deg);}",
		".lk-lt-aurora .lk-name{color:var(--fg);font-size:.84em;font-weight:700;line-height:1.14;}",
		".lk-lt-aurora .lk-tag{color:var(--fg2);font-weight:600;font-size:.39em;line-height:1.3;}",

		// Two-ink print: paper block, hard offset second ink, a halftone patch and a taped-on strip
		".lk-lt-riso{padding:.2em 1.15em .34em .12em;}",
		".lk-lt-riso .lk-dots{position:absolute;right:0;top:.02em;width:3.1em;height:1.85em;background:radial-gradient(circle,var(--ac2) 34%,transparent 38%) 0 0/.19em .19em;-webkit-mask-image:linear-gradient(235deg,#000 22%,transparent 80%);mask-image:linear-gradient(235deg,#000 22%,transparent 80%);}",
		".lk-lt-riso .lk-name{background:var(--bg);color:var(--fg);border:.065em solid var(--fg);padding:.08em .42em .1em;line-height:1.08;box-shadow:.15em .15em 0 var(--ac);text-shadow:.035em .035em 0 var(--ac);transform:rotate(-2deg);}",
		".lk-lt-riso .lk-tag{z-index:1;background:var(--ac2);color:var(--fg2);font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:.42em .95em .4em;margin:-.3em 0 0 1.9em;box-shadow:.26em .26em 0 var(--fg);transform:rotate(1.5deg);}",
		".lk-lt-riso.out .lk-tag{transform:translateY(-.5em) rotate(1.5deg);}",

		// Swiss: an initials tile, a small caption over a large tight name
		".lk-lt-swiss .lk-card{display:flex;align-items:stretch;background:var(--bg);box-shadow:0 .1em .34em rgba(0,0,0,.35);}",
		".lk-lt-swiss .lk-mono{flex:none;display:flex;align-items:flex-end;box-sizing:border-box;min-width:1.72em;padding:.16em .2em .13em;background:var(--ac);color:var(--ink);font-weight:800;letter-spacing:-.045em;line-height:.86;}",
		".lk-lt-swiss .lk-mono i{display:block;width:.3em;height:.3em;margin:0 0 .08em .02em;border-radius:50%;background:var(--ink);}",
		".lk-lt-swiss .lk-col{display:flex;flex-direction:column;justify-content:flex-end;padding:.15em .7em .13em .42em;}",
		".lk-lt-swiss .lk-tag{color:var(--fg2);font-size:.34em;font-weight:600;letter-spacing:.02em;padding:0 0 .5em .06em;}",
		".lk-lt-swiss .lk-name{color:var(--fg);line-height:.86;letter-spacing:-.03em;}.lk-lt-swiss .lk-name.up{letter-spacing:-.015em;}",
		".lk-lt-swiss.out .lk-tag{transform:translateY(.4em);}",

		// Marshmallow: inflated pills with a charm
		".lk-lt-puffy{padding:.36em .5em .1em .1em;}",
		".lk-lt-puffy .lk-name{background:var(--bg);color:var(--fg);font-weight:700;padding:.14em .8em .2em;border-radius:999px;box-shadow:inset 0 .09em 0 rgba(255,255,255,.6),inset 0 -.15em .12em var(--deep),0 .13em .3em rgba(60,20,70,.38);text-shadow:0 .05em 0 var(--deep);}",
		".lk-lt-puffy .lk-name:before{content:'';position:absolute;left:.55em;right:.9em;top:.1em;height:.2em;border-radius:999px;background:linear-gradient(rgba(255,255,255,.62),rgba(255,255,255,0));}",
		".lk-lt-puffy .lk-star{position:absolute;right:-.38em;top:-.42em;width:.98em;height:.98em;filter:drop-shadow(0 .06em .07em rgba(60,20,70,.42));animation:lk-bob 3.2s ease-in-out infinite;}",
		".lk-lt-puffy .lk-tag{z-index:1;background:var(--ac2);color:var(--fg2);border-radius:999px;padding:.32em 1.15em .4em;margin:-.5em 0 0 2em;box-shadow:inset 0 -.2em 0 rgba(60,20,70,.12),inset 0 .14em 0 rgba(255,255,255,.7),0 .22em .5em rgba(60,20,70,.3);}",

		// Apex: slanted slabs and marching chevrons
		".lk-lt-apex{padding:0 .2em;filter:drop-shadow(0 .1em .16em rgba(0,0,0,.45));}",
		".lk-lt-apex .lk-name{display:flex;align-items:center;background:var(--bg);color:var(--fg);font-style:italic;padding:.1em 1.75em .1em .6em;line-height:1.1;clip-path:polygon(.34em 0,100% 0,calc(100% - .34em) 100%,0 100%);}",
		".lk-lt-apex .lk-chev{position:absolute;right:.5em;top:22%;bottom:22%;width:1.05em;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);}",
		".lk-lt-apex .lk-chev b{position:absolute;left:0;top:0;bottom:0;width:200%;background:var(--chev) 0 50%/.35em 100% repeat-x;animation:lk-march 1.5s linear infinite;}",
		".lk-lt-apex .lk-tag{background:var(--ac);color:var(--fg2);font-weight:800;font-style:italic;letter-spacing:.08em;text-transform:uppercase;padding:.34em 1.7em .32em 1.5em;margin:0 0 0 1.1em;clip-path:polygon(.72em 0,100% 0,calc(100% - .72em) 100%,0 100%);}",
		".lk-lt-apex.out .lk-tag{transform:translateX(-2em);}",

		// Neon: a lit tube outline and glowing lettering
		".lk-lt-neon{padding:.32em .34em .4em;}",
		".lk-lt-neon .lk-box{position:relative;padding:.12em .62em .2em;border-radius:.32em;border:.055em solid var(--tube);background:var(--glass);box-shadow:0 0 .09em var(--ac),0 0 .34em var(--ac),inset 0 0 .09em var(--ac),inset 0 0 .34em var(--soft);animation:lk-breathe 4s ease-in-out infinite;}",
		".lk-lt-neon .lk-box:after{content:'';position:absolute;right:.55em;bottom:-.24em;width:38%;height:.055em;border-radius:99px;background:var(--tube2);box-shadow:0 0 .12em var(--ac2),0 0 .4em var(--ac2);}",
		".lk-lt-neon .lk-name{color:var(--fg);font-weight:600;line-height:1.2;text-shadow:0 0 .07em var(--ac),0 0 .28em var(--ac);}",
		".lk-lt-neon .lk-tag{color:var(--fg2);font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-weight:600;letter-spacing:.2em;text-transform:uppercase;padding:.1em 0 .2em;text-shadow:0 0 .35em var(--ac2),0 0 .9em var(--ac2);animation:lk-flick 9s linear infinite;}"
	].join("");

	var LT_BUILD = {
		signal: function (name, tag) { return '<div class="lk-row"><i class="lk-tile"><b></b></i>' + name + "</div>" + tag; },
		aurora: function (name, tag) { return '<i class="lk-glow"></i><div class="lk-card"><i class="lk-orb"></i><div class="lk-col">' + name + tag + "</div></div>"; },
		riso: function (name, tag) { return '<i class="lk-dots"></i>' + name + tag; },
		swiss: function (name, tag, c) { var m = initials(c.name); return '<div class="lk-card"><div class="lk-mono">' + (m ? esc(m) : "<i></i>") + '</div><div class="lk-col">' + tag + name + "</div></div>"; },
		puffy: function (name, tag) { return name.replace(/<\/div>$/, STAR + "</div>") + tag; },
		apex: function (name, tag) { return name.replace(/<\/div>$/, '<i class="lk-chev"><b></b></i></div>') + tag; },
		neon: function (name, tag) { return '<div class="lk-box">' + name + tag + "</div>"; }
	};

	(function () {
		var def = extend("lowerthird", "style", LT, LT_CSS, function (root, c) {
			SSO.loadFont(c.font);
			var look = c.style.slice(3), bg = hex(c.bg, "#111827"), ac = hex(c.accent, "#f59e0b"), ac2 = hex(c.accent2, "#22e3c4");
			var wrap = div("lt-wrap"), el = div("lk-lt lk-lt-" + look + " a-" + c.anim + (c.anim !== "none" ? " out" : "") + (c.align === "flex-end" ? " rtl" : ""));
			wrap.style.justifyContent = c.align;
			el.style.fontFamily = SSO.fontStack(c.font);
			vars(el, {
				bg: bg, ac: ac, ac2: ac2, fg: SSO.color(c.fg, "#ffffff"), fg2: SSO.color(c.fg2, "#ffffff"), ink: inkOn(ac),
				glass: alpha(bg, look === "neon" ? 0.62 : 0.7), deep: alpha(mix(bg, "#3a1040", 0.6), 0.3), soft: alpha(ac, 0.45),
				tube: mix(ac, "#ffffff", 0.72), tube2: mix(ac2, "#ffffff", 0.72), chev: chevrons(ac)
			});
			var social = SSO.parseSocials(c.social)[0];
			var name = c.name ? '<div class="lk-name' + (c.upper ? " up" : "") + '">' + (c.flag && SSO.flagURL ? '<img class="lk-flag" src="' + SSO.flagURL(c.flag) + '" alt="">' : "") + esc(c.name) + "</div>" : "";
			var tag = c.tagline || social ? '<div class="lk-tag">' + esc(c.tagline) + (social ? SSO.iconHTML(social.net, c.icons) + esc(social.handle) : "") + "</div>" : "";
			el.innerHTML = LT_BUILD[look](name, tag, c);
			wrap.appendChild(el);
			root.appendChild(wrap);
			function fit() {
				var unit = Math.min(c.fontsize * root.clientWidth / 900, root.clientHeight / 2.8), pad = Math.min(24, root.clientWidth * 0.028);
				wrap.style.padding = "0 " + pad + "px";
				el.style.fontSize = unit + "px";
				var room = wrap.clientWidth - pad * 2;
				if (el.offsetWidth > room && room > 0) { el.style.fontSize = unit * room / el.offsetWidth + "px"; }
			}
			fit();
			SSO.fontsReady(fit);
			window.addEventListener("resize", fit);
			var timers = [];
			SSO.onCleanup(root, function () { window.removeEventListener("resize", fit); timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); });
			if (c.anim === "none") { return; }
			function show() {
				el.classList.remove("out");
				if (c.every > 0) { timers.push(setTimeout(function () { el.classList.add("out"); }, c.stay * 1000)); }
			}
			timers.push(setTimeout(show, 300));
			if (c.every > 0) { timers.push(setInterval(show, Math.max(c.every, c.stay + 2) * 1000)); }
		});
		if (!def) { return; }
		addField(def, "accent", { key: "accent2", label: "Second accent", type: "color", group: "Style", default: "22e3c4", show: { style: ["lk-aurora", "lk-riso", "lk-puffy", "lk-neon"] } });
	})();

	// ---------------------------------------------------------------- presets (always last)
	function add(type, preset) { var def = SSO.get(type); if (def) { def.presets.push(preset); } return def ? preset : null; }
	function pair(frameName, type, label, preset) {
		var frames = SSO.get("frame"), made = add(type, preset), frame = null;
		if (!made || !frames) { return; }
		frames.presets.forEach(function (p) { if (p.name === frameName) { frame = p; } });
		if (!frame) { return; }
		if (!frame.companion) { frame.companion = { type: type, name: preset.name, label: label }; }
		preset.companion = { type: "frame", name: frame.name, label: "Matching webcam frame" };
	}

	add("frame", { name: "Signal name bar", tags: ["pro", "simple"], values: { style: "lk-signal", color: "2f6bff", color2: "0b1020", width: 6, radius: 6, inset: 10, tag: "Maya Brooks", tagpos: "bottom-left", tagfg: "ffffff", font: "Montserrat", fontsize: 20 } });
	add("frame", { name: "Aurora glass", tags: ["elegant", "cyber"], values: { style: "lk-aurora", color: "7c5cff", color2: "22e3c4", width: 10, radius: 24, inset: 14, tag: "maya.live", tagpos: "bottom-left", tagbg: "0c0e1e", tagfg: "ffffff", font: "Poppins", fontsize: 17 } });
	add("frame", { name: "Two-ink print", tags: ["punk", "retro"], values: { style: "lk-riso", color: "ff4f8b", color2: "2437ff", width: 14, radius: 0, inset: 10, tag: "Live & loud", tagpos: "bottom-left", tagbg: "12131a", tagfg: "f6f5f0", font: "Anton", fontsize: 22 } });
	add("frame", { name: "Swiss side bar", tags: ["simple", "pro"], values: { style: "lk-swiss", color: "ff3b30", color2: "ffffff", width: 6, radius: 0, inset: 10, tag: "Maya Brooks", tagpos: "bottom-left", tagfg: "ffffff", font: "Inter", fontsize: 20 } });
	add("frame", { name: "Marshmallow", tags: ["cute", "cozy"], values: { style: "lk-puffy", color: "ff8fc7", color2: "ffd95a", width: 16, radius: 34, inset: 20, tag: "hi chat!", tagpos: "bottom-center", tagbg: "ffffff", tagfg: "d6408a", font: "Fredoka", fontsize: 20 } });
	add("frame", { name: "Apex cut corners", tags: ["gaming", "pro"], values: { style: "lk-apex", color: "ff3d2e", color2: "eef0f6", width: 7, radius: 22, inset: 10, tag: "Player one", tagpos: "bottom-left", tagbg: "ff3d2e", tagfg: "12131a", font: "Teko", fontsize: 24 } });
	add("frame", { name: "Neon tubes", tags: ["cyber", "retro"], values: { style: "lk-neon", color: "ff3ea5", color2: "22e3ff", width: 7, radius: 22, inset: 16, tag: "after dark", tagpos: "bottom-center", tagfg: "ffffff", font: "Pacifico", fontsize: 20 } });

	pair("Signal name bar", "lowerthird", "Nameplate", { name: "Signal nameplate", tags: ["pro", "simple"], values: { style: "lk-signal", name: "Maya Brooks", tagline: "Host  /  Weeknights 8pm", bg: "0b1020", accent: "2f6bff", fg: "ffffff", fg2: "ffffff", font: "Montserrat", fontsize: 46, upper: true, anim: "wipe" } });
	pair("Aurora glass", "lowerthird", "Nameplate", { name: "Aurora glass nameplate", tags: ["elegant", "cyber"], values: { style: "lk-aurora", name: "Maya Brooks", tagline: "Design streams, Tue and Thu", bg: "0c0e1e", accent: "7c5cff", accent2: "22e3c4", fg: "ffffff", fg2: "c9d3ff", font: "Poppins", fontsize: 50, upper: false, anim: "slide" } });
	pair("Two-ink print", "lowerthird", "Nameplate", { name: "Two-ink print nameplate", tags: ["punk", "retro"], values: { style: "lk-riso", name: "Maya Brooks", tagline: "Zines, tapes and bad ideas", bg: "f6f5f0", accent: "ff4f8b", accent2: "2437ff", fg: "12131a", fg2: "ffffff", font: "Anton", fontsize: 54, upper: true, anim: "pop" } });
	pair("Swiss side bar", "lowerthird", "Nameplate", { name: "Swiss monogram nameplate", tags: ["simple", "pro"], values: { style: "lk-swiss", name: "Maya Brooks", tagline: "Product design, live every Friday", bg: "ffffff", accent: "ff3b30", fg: "111111", fg2: "50545e", font: "Inter", fontsize: 58, upper: false, anim: "wipe" } });
	pair("Marshmallow", "lowerthird", "Nameplate", { name: "Marshmallow nameplate", tags: ["cute", "cozy"], values: { style: "lk-puffy", name: "Maya Brooks", tagline: "cozy games and snacks", bg: "ff8fc7", accent: "ffd95a", accent2: "ffffff", fg: "ffffff", fg2: "d6408a", font: "Fredoka", fontsize: 50, upper: false, anim: "pop" } });
	pair("Apex cut corners", "lowerthird", "Nameplate", { name: "Apex nameplate", tags: ["gaming", "pro"], values: { style: "lk-apex", name: "Maya Brooks", tagline: "Ranked  /  Diamond II", bg: "12131a", accent: "ff3d2e", fg: "ffffff", fg2: "12131a", font: "Teko", fontsize: 62, upper: true, anim: "slide" } });
	pair("Neon tubes", "lowerthird", "Nameplate", { name: "Neon sign nameplate", tags: ["cyber", "retro"], values: { style: "lk-neon", name: "Maya Brooks", tagline: "Late night radio", bg: "0a0816", accent: "ff3ea5", accent2: "22e3ff", fg: "ffffff", fg2: "e8fbff", font: "Pacifico", fontsize: 48, upper: false, anim: "pop" } });
})();
