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
			return render(root, c, ctx, function (cfg) { return draw.call(def, root, cfg, ctx); });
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
	function parts(col) {
		var m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(col), n = m ? 0 : parseInt(col.slice(1), 16);
		return m ? [+m[1], +m[2], +m[3]] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
	}
	function lum(col) { var p = parts(col); return (p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114) / 255; }
	function inkOn(col) { return lum(col) > 0.6 ? "#12131a" : "#ffffff"; }
	function mix(a, b, k) { var x = parts(a), y = parts(b); return "rgb(" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * k); }).join(",") + ")"; }
	function alpha(col, a) { return "rgba(" + parts(col).join(",") + "," + a + ")"; }
	function vars(el, map) { Object.keys(map).forEach(function (k) { el.style.setProperty("--" + k, map[k]); }); }
	function div(cls) { var d = document.createElement("div"); d.className = cls; return d; }
	// A web font can land long after the first fit (cold cache, slow line), so every later arrival fits again.
	function fontsFit(root, fit) {
		var set = document.fonts && document.fonts.addEventListener ? document.fonts : null;
		SSO.fontsReady(fit);
		if (!set) { return; }
		set.addEventListener("loadingdone", fit);
		SSO.onCleanup(root, function () { set.removeEventListener("loadingdone", fit); });
	}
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
		"@media(prefers-reduced-motion:reduce){[class^='lk-'],[class*=' lk-'],[class^='lk-']:before,[class^='lk-']:after,[class*=' lk-']:before,[class*=' lk-']:after{animation:none!important;}.so[class*=lk-] .so-box,.so[class*=lk-] .so-box *,.so[class*=lk-] .so-box *:before,.so[class*=lk-] .so-box *:after,.so[class*=lk-] .so-box:before,.so[class*=lk-] .so-box:after,.mg[class*=lk-] *,.mg[class*=lk-] *:before,.mg[class*=lk-] *:after,.np[class*=lk-],.np[class*=lk-]:after,.np[class*=lk-] *,.np[class*=lk-] *:before,.np[class*=lk-] *:after,.qc[class*=lk-] *,.qc[class*=lk-] *:before,.qc[class*=lk-] *:after,.cs[data-look] .lkc-decor *,.cs[data-look] .cs-body:before,.cs[data-look] .cs-body:after,.cs[data-look] .cs-title,.cs[data-look] .cs-clock{animation:none!important;}}"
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
		".lk-lt-riso .lk-name{background:var(--bg);color:var(--fg);border:.065em solid var(--fg);padding:.08em .42em .1em;line-height:1.08;box-shadow:.15em .15em 0 var(--ac);text-shadow:.035em .035em 0 var(--ac);}",
		".lk-lt-riso .lk-tilt{display:flex;flex-direction:column;align-items:flex-start;transform:rotate(-2deg);}",
		".lk-lt-riso .lk-tag{z-index:1;background:var(--ac2);color:var(--fg2);font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:.42em .95em .4em;margin:-.3em 0 0 1.9em;box-shadow:.26em .26em 0 var(--fg);transform:rotate(3.5deg);transform-origin:0 50%;}",
		".lk-lt-riso.out .lk-tag{transform:translateY(-.5em) rotate(3.5deg);}",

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
		riso: function (name, tag) { return '<i class="lk-dots"></i><div class="lk-tilt">' + name + tag + "</div>"; },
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
				glass: alpha(bg, look === "neon" ? 0.62 : 0.7), deep: alpha("#000000", 0.3), soft: alpha(ac, 0.45),
				tube: mix(ac, "#ffffff", 0.72), tube2: mix(ac2, "#ffffff", 0.72), chev: chevrons(ac)
			});
			var social = SSO.parseSocials(c.social)[0];
			var name = c.name || c.flag ? '<div class="lk-name' + (c.upper ? " up" : "") + '">' + (c.flag && SSO.flagURL ? '<img class="lk-flag" src="' + SSO.flagURL(c.flag) + '" alt="">' : "") + esc(c.name) + "</div>" : "";
			var tag = c.tagline || social ? '<div class="lk-tag">' + (c.tagline ? "<span>" + esc(c.tagline) + "</span>" : "") + (social ? SSO.iconHTML(social.net, c.icons) + esc(social.handle) : "") + "</div>" : "";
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
			fontsFit(root, fit);
			window.addEventListener("resize", fit);
			var timers = [], hide = 0;
			SSO.onCleanup(root, function () { window.removeEventListener("resize", fit); clearTimeout(hide); timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); });
			if (c.anim === "none") { return; }
			function show() {
				el.classList.remove("out");
				if (c.every > 0) { clearTimeout(hide); hide = setTimeout(function () { el.classList.add("out"); }, c.stay * 1000); }
			}
			timers.push(setTimeout(show, 300));
			if (c.every > 0) { timers.push(setInterval(show, Math.max(c.every, c.stay + 2) * 1000)); }
		});
		if (!def) { return; }
		addField(def, "accent", { key: "accent2", label: "Second accent", type: "color", group: "Style", default: "22e3c4", show: { style: ["lk-aurora", "lk-riso", "lk-puffy", "lk-neon"] } });
	})();

	// ---------------------------------------------------------------- Starting Soon / countdown screens
	// The template's own "big numbers and a line" clock does the counting; each look restyles it and adds scenery.
	var HEART = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0 7.6C-9.5 1-7.6-7.8 0-3.2 7.6-7.8 9.5 1 0 7.6z" style="fill:var(--hc);stroke:var(--hc)" stroke-width="3.6" stroke-linejoin="round"/><ellipse cx="-3.7" cy="-3.3" rx="2" ry="1.1" transform="rotate(-35 -3.7 -3.3)" fill="#fff" opacity=".8"/></svg>';
	function cloud(cls) { return '<svg class="lkc-fill lkc-cloud ' + cls + '" viewBox="0 0 220 110" aria-hidden="true"><path d="M38 96a26 26 0 0 1-2-52 34 34 0 0 1 62-16 30 30 0 0 1 50 6 27 27 0 0 1 38 24 21 21 0 0 1-4 38z" fill="#fff"/></svg>'; }
	var CS = [["lk-signal", "Signal split screen"], ["lk-aurora", "Aurora glass card"], ["lk-riso", "Two-ink poster"], ["lk-swiss", "Swiss poster"], ["lk-puffy", "Marshmallow sky"], ["lk-apex", "Apex slabs"], ["lk-neon", "Neon sign"]];
	var CS_DECOR = {
		signal: '<i class="lkc-fill lkc-panel"><b class="r"></b><b class="r"></b><b class="r"></b><b></b></i>',
		aurora: '<i class="lkc-fill lkc-blob a"></i><i class="lkc-fill lkc-blob b"></i><i class="lkc-fill lkc-blob c"></i>',
		riso: '<i class="lkc-fill lkc-sun"></i><i class="lkc-fill lkc-tone"></i><i class="lkc-fill lkc-tone b"></i>',
		swiss: '<i class="lkc-fill lkc-dot"></i>',
		puffy: cloud("a") + cloud("b") + cloud("c") + cloud("d") + '<i class="lkc-charm c1">' + STAR + '</i><i class="lkc-charm c2">' + HEART + '</i><i class="lkc-charm c3">' + STAR + '</i><i class="lkc-charm c4">' + HEART + '</i><i class="lkc-charm c5">' + STAR + "</i>",
		apex: '<i class="lkc-fill lkc-slab"></i><i class="lkc-fill lkc-slab b"></i><i class="lkc-fill lkc-big"><b></b><b></b><b></b></i><i class="lkc-strip"><b></b></i>',
		neon: '<i class="lkc-fill lkc-pool"></i>'
	};
	var CS_CSS = [
		".lkc-decor{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;}.lkc-decor i,.lkc-decor b{position:absolute;display:block;}",
		".cs[data-bare] .lkc-fill{display:none;}",
		".cs[data-look] .cs-title,.cs[data-look] .cs-sub,.cs[data-look] .cs-cap,.cs[data-look] .cs-bar .num,.cs[data-look] .cs-end{text-shadow:none;}",
		".cs[data-look] .cs-end{max-width:100%;overflow-wrap:break-word;}.cs[data-look][data-noend] .cs-clock{display:none;}",
		"@media(max-aspect-ratio:1/1){.cs[data-look] .cs-body{font-size:1.7em;}}",

		".cs[data-look=signal] .cs-body{width:84%;align-items:flex-start;text-align:left;}",
		".cs[data-look=signal] .cs-title{font-size:11em;font-weight:800;letter-spacing:-.01em;line-height:.98;margin:0 0 .3em;max-width:8.6em;}",
		".cs[data-look=signal] .cs-clock{background:var(--a);color:var(--ink);padding:2em 3.6em 2.4em;transition:background .4s;}",
		".cs[data-look=signal] .cs-bar{font-size:.72em;align-items:stretch;}",
		".cs[data-look=signal] .cs-bar .num{font-weight:800;letter-spacing:-.01em;}",
		".cs[data-look=signal] .cs-bar .ln{width:auto;height:1.4em;border-radius:0;margin-top:2.6em;background:rgba(255,255,255,.28);}.cs[data-look=signal] .cs-bar .ln i{border-radius:0;background:var(--ink);}",
		".cs[data-look=signal] .cs-end{font-size:9em;max-width:10.4em;line-height:1.08;}",
		".cs[data-look=signal] .cs-sub{font-size:3.6em;font-weight:600;letter-spacing:.06em;text-transform:uppercase;margin-top:1em;}",
		".cs[data-look=signal] .lkc-panel{right:0;top:0;bottom:0;width:38%;background:var(--ac);clip-path:polygon(24% 0,100% 0,100% 100%,0 100%);}",
		".cs[data-look=signal] .lkc-panel b{left:58%;top:50%;width:7vmin;height:7vmin;margin:-3.5vmin;border-radius:50%;background:var(--ink);}",
		".cs[data-look=signal] .lkc-panel b.r{background:none;border:.6vmin solid var(--ink);box-sizing:border-box;animation:lkc-ring 3.6s ease-out infinite;}.cs[data-look=signal] .lkc-panel b.r+b.r{animation-delay:1.2s;}.cs[data-look=signal] .lkc-panel b.r+b.r+b.r{animation-delay:2.4s;}",
		"@keyframes lkc-ring{0%{transform:scale(1);opacity:.75}100%{transform:scale(7.5);opacity:0}}",
		"@media(max-aspect-ratio:1/1){.cs[data-look=signal] .lkc-panel{left:0;width:auto;top:auto;height:30%;clip-path:polygon(0 26%,100% 0,100% 100%,0 100%);}.cs[data-look=signal] .lkc-panel b{left:50%;top:60%;}.cs[data-look=signal] .cs-body{margin-bottom:26%;font-size:2em;}}",
		".cs[data-bare][data-look=signal] .cs-title,.cs[data-bare][data-look=signal] .cs-sub,.cs[data-bare][data-look=apex] .cs-title,.cs[data-bare][data-look=apex] .cs-sub,.cs[data-bare][data-look=apex] .cs-bar .num,.cs[data-bare][data-look=apex] .cs-end{text-shadow:0 .04em .28em rgba(0,0,0,.65);}",

		".cs[data-look=aurora] .lkc-blob{width:95vmax;height:95vmax;border-radius:50%;}",
		".cs[data-look=aurora] .lkc-blob.a{left:-34vmax;top:-48vmax;background:radial-gradient(circle,var(--acA) 0,transparent 64%);animation:lkc-fa 19s ease-in-out infinite alternate;}",
		".cs[data-look=aurora] .lkc-blob.b{right:-36vmax;bottom:-52vmax;background:radial-gradient(circle,var(--ac2A) 0,transparent 64%);animation:lkc-fb 23s ease-in-out infinite alternate;}",
		".cs[data-look=aurora] .lkc-blob.c{left:28%;top:8%;width:60vmax;height:60vmax;background:radial-gradient(circle,var(--pinkA) 0,transparent 62%);animation:lkc-fc 29s ease-in-out infinite alternate;}",
		"@keyframes lkc-fa{to{transform:translate(22vmax,14vmax) scale(1.15)}}@keyframes lkc-fb{to{transform:translate(-20vmax,-12vmax) scale(.9)}}@keyframes lkc-fc{to{transform:translate(-18vmax,10vmax) scale(1.2)}}",
		".cs[data-look=aurora] .cs-body{font-size:1.2em;padding:5.6em 10em 6.4em;border-radius:5.5em;background:rgba(255,255,255,.06);box-shadow:inset 0 .12em 0 rgba(255,255,255,.2),0 3em 8em rgba(0,0,0,.35);}",
		".cs[data-bare][data-look=aurora] .cs-body{background:var(--glass);}",
		".cs[data-look=aurora] .cs-body:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;padding:.25em;background:linear-gradient(120deg,var(--ac),var(--ac2) 50%,rgba(255,255,255,.6) 68%,var(--ac));-webkit-mask:linear-gradient(#fff,#fff) content-box,linear-gradient(#fff,#fff);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;}",
		".cs[data-look=aurora] .cs-title{font-size:4.6em;font-weight:600;letter-spacing:.1em;margin:0 0 .45em .1em;opacity:.92;}",
		".cs[data-look=aurora] .cs-bar{font-size:.86em;}",
		".cs[data-look=aurora] .cs-bar .num{font-weight:700;letter-spacing:-.01em;background:linear-gradient(100deg,var(--f) 25%,var(--ac2) 62%,var(--a));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;}",
		".cs[data-look=aurora] .cs-bar .ln{width:74em;height:.8em;margin-top:3em;background:rgba(255,255,255,.12);}.cs[data-look=aurora] .cs-bar .ln i{background:linear-gradient(90deg,var(--a),var(--ac2));}",
		".cs[data-look=aurora] .cs-sub{font-size:3.2em;font-weight:500;letter-spacing:.04em;}",
		".cs[data-look=aurora] .cs-end{font-size:9em;font-weight:700;max-width:10.4em;line-height:1.1;}",
		"@media(max-aspect-ratio:1/1){.cs[data-look=aurora] .cs-body{font-size:1.75em;padding-left:6em;padding-right:6em;}}",

		".cs[data-look=riso] .lkc-sun{right:4%;top:9%;width:58vmin;height:58vmin;border-radius:50%;background:var(--ac2);mix-blend-mode:multiply;animation:lkc-jit 1.6s steps(1) infinite;}",
		".cs[data-look=riso] .lkc-sun:after{content:'';position:absolute;left:1.6vmin;top:1.4vmin;width:100%;height:100%;border-radius:50%;box-sizing:border-box;border:.5vmin solid var(--ac);}",
		".cs[data-look=riso] .lkc-tone{left:-4%;bottom:-6%;width:70vmax;height:60vmax;background:radial-gradient(circle,var(--ac) 37%,transparent 41%) 0 0/2.4vmin 2.4vmin;-webkit-mask-image:radial-gradient(ellipse at 0 100%,#000 12%,transparent 66%);mask-image:radial-gradient(ellipse at 0 100%,#000 12%,transparent 66%);mix-blend-mode:multiply;}",
		".cs[data-look=riso] .lkc-tone.b{left:auto;bottom:auto;right:-4%;top:-8%;width:44vmax;height:36vmax;background:radial-gradient(circle,var(--f) 30%,transparent 34%) 0 0/1.6vmin 1.6vmin;-webkit-mask-image:radial-gradient(ellipse at 100% 0,#000 8%,transparent 62%);mask-image:radial-gradient(ellipse at 100% 0,#000 8%,transparent 62%);opacity:.8;}",
		"@keyframes lkc-jit{0%,100%{transform:translate(0,0)}50%{transform:translate(.35vmin,-.25vmin)}}",
		".cs[data-look=riso] .cs-body{width:82%;align-items:flex-start;text-align:left;}",
		".cs[data-look=riso] .cs-title{font-size:15em;font-weight:400;letter-spacing:.005em;line-height:.96;margin:0 0 .3em;max-width:7em;text-shadow:.05em .05em 0 var(--ac);transform:rotate(-3deg);transform-origin:0 100%;}",
		".cs[data-look=riso] .cs-clock{background:var(--ac2);color:var(--ink2);margin-left:5em;padding:1.6em 3.6em 2.2em;box-shadow:1.3em 1.3em 0 var(--f);transform:rotate(1.6deg);}",
		".cs.cs-urgent[data-look=riso] .cs-clock{animation:lkc-beat-r 1s ease-out infinite;background:var(--w);color:#fff;}@keyframes lkc-beat-r{0%{transform:rotate(1.6deg) scale(1.04)}100%{transform:rotate(1.6deg) scale(1)}}",
		".cs[data-look=riso] .cs-bar{font-size:.62em;align-items:stretch;}",
		".cs[data-look=riso] .cs-bar .num{font-weight:400;letter-spacing:.02em;}",
		".cs[data-look=riso] .cs-bar .ln{width:auto;height:1.6em;border-radius:0;margin-top:2em;background:rgba(255,255,255,.25);}.cs[data-look=riso] .cs-bar .ln i{border-radius:0;background:var(--ac);}",
		".cs[data-look=riso] .cs-end{font-size:10em;font-weight:400;max-width:8.6em;line-height:1.06;}",
		".cs[data-look=riso] .cs-sub{font-size:4em;font-weight:400;letter-spacing:.06em;text-transform:uppercase;margin:1.4em 0 0 1.6em;opacity:1;}",

		"@media(max-aspect-ratio:1/1){.cs[data-look=riso] .lkc-sun{top:7%;right:8%;width:50vmin;height:50vmin;}}",
		".cs[data-bare][data-look=riso] .cs-sub{display:inline-block;padding:.24em .6em .2em;background:var(--paper);border:.05em solid var(--f);}.cs[data-bare][data-look=riso] .cs-title{max-width:none;padding:.02em .2em .04em;background:var(--paper);border:.05em solid var(--f);box-shadow:.1em .1em 0 var(--ac);text-shadow:.035em .035em 0 var(--ac);}",
		".cs[data-look=swiss] .cs-body{width:86%;height:78%;align-items:flex-start;justify-content:flex-end;text-align:left;}",
		".cs[data-look=swiss] .cs-title{position:absolute;left:0;top:0;font-size:5em;font-weight:700;letter-spacing:-.015em;text-transform:none;line-height:1.08;margin:0;max-width:11em;}",
		".cs[data-look=swiss] .cs-clock{width:100%;justify-content:flex-start;}",
		".cs[data-look=swiss] .cs-bar{width:100%;align-items:flex-start;font-size:1.5em;}",
		".cs[data-look=swiss] .cs-bar .num{font-weight:800;letter-spacing:-.055em;line-height:.82;margin-left:-.04em;}",
		".cs[data-look=swiss] .cs-bar .ln{width:100%;height:.36em;border-radius:0;margin-top:2.2em;background:var(--rule);}.cs[data-look=swiss] .cs-bar .ln i{border-radius:0;background:var(--f);}",
		".cs.cs-urgent[data-look=swiss] .cs-bar .ln i{background:var(--a);}",
		".cs[data-look=swiss] .cs-end{font-size:16em;letter-spacing:-.045em;line-height:.9;}",
		".cs[data-look=swiss] .cs-sub{font-size:3.6em;font-weight:500;margin-top:.8em;opacity:.7;}",
		".cs[data-look=swiss] .cs-cap{letter-spacing:.02em;text-transform:none;}",
		".cs[data-look=swiss] .lkc-dot{right:7%;top:11%;width:36vmin;height:36vmin;border-radius:50%;background:var(--ac);animation:lkc-swell 7s ease-in-out infinite;}",
		"@keyframes lkc-swell{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}",
		"@media(max-aspect-ratio:1/1){.cs[data-look=swiss] .cs-bar{font-size:.95em;}.cs[data-look=swiss] .cs-end{font-size:11em;}}",
		".cs[data-bare][data-look=swiss] .cs-body{width:auto;height:auto;padding:4em 5.5em 4.6em;background:var(--paper);box-shadow:0 1em 3em rgba(0,0,0,.35);}.cs[data-bare][data-look=swiss] .cs-title{position:static;margin:0 0 .5em;}.cs[data-bare][data-look=swiss] .cs-bar{font-size:.8em;}.cs[data-bare][data-look=swiss] .cs-end{font-size:10em;}",

		".cs[data-look=puffy] .lkc-cloud{position:absolute;overflow:visible;filter:drop-shadow(0 1.1vmin 0 var(--shade));animation:lkc-waft 16s ease-in-out infinite alternate;}",
		".cs[data-look=puffy] .lkc-cloud.a{left:3%;top:9%;width:46vmin;}.cs[data-look=puffy] .lkc-cloud.b{right:2%;top:24%;width:34vmin;animation-duration:21s;animation-direction:alternate-reverse;}.cs[data-look=puffy] .lkc-cloud.c{left:9%;bottom:7%;width:36vmin;animation-duration:19s;animation-direction:alternate-reverse;}.cs[data-look=puffy] .lkc-cloud.d{right:8%;bottom:10%;width:50vmin;animation-duration:24s;}",
		"@keyframes lkc-waft{from{transform:translateX(-3vmin)}to{transform:translateX(3vmin)}}@keyframes lkc-bob{0%,100%{transform:translateY(0) rotate(9deg)}50%{transform:translateY(-1.6vmin) rotate(-5deg)}}",
		".cs[data-look=puffy] .lkc-charm{--ac:var(--ac2);width:11vmin;height:11vmin;animation:lkc-bob 3.6s ease-in-out infinite;}.cs[data-look=puffy] .lkc-charm svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 .8vmin .6vmin rgba(60,20,70,.25));}",
		".cs[data-look=puffy] .lkc-charm.c1{left:21%;top:30%;}.cs[data-look=puffy] .lkc-charm.c2{right:23%;top:8%;width:9vmin;height:9vmin;animation-delay:-1.2s;}.cs[data-look=puffy] .lkc-charm.c3{left:30%;bottom:16%;width:9vmin;height:9vmin;animation-delay:-2.1s;}.cs[data-look=puffy] .lkc-charm.c4{right:15%;top:52%;animation-delay:-.6s;}.cs[data-look=puffy] .lkc-charm.c5{right:33%;bottom:7%;width:7vmin;height:7vmin;animation-delay:-2.8s;}",
		".cs[data-look=puffy] .cs-title{font-size:8em;font-weight:700;letter-spacing:.01em;text-transform:none;margin:0 0 .5em;max-width:10em;text-shadow:0 .07em 0 var(--deep),0 .18em .35em rgba(60,20,70,.22);}",
		".cs[data-look=puffy] .cs-clock{background:#fff;color:var(--a);border-radius:999px;padding:2.6em 9em 3.4em;box-shadow:inset 0 -1.3em 0 rgba(60,20,70,.07),inset 0 .9em 0 #fff,0 1.6em 3.2em rgba(60,20,70,.26);}",
		".cs[data-look=puffy] .cs-bar{font-size:.72em;}",
		".cs[data-look=puffy] .cs-bar .num{font-weight:700;letter-spacing:.01em;}",
		".cs[data-look=puffy] .cs-bar .ln{width:62em;height:2.2em;margin-top:1.8em;background:var(--tint);box-shadow:inset 0 .35em .5em rgba(60,20,70,.16);}.cs[data-look=puffy] .cs-bar .ln i{background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,0) 55%),var(--a);}",
		".cs[data-look=puffy] .cs-end{font-size:10em;max-width:9em;line-height:1.08;}",
		".cs[data-look=puffy] .cs-sub{display:inline-block;padding:.22em 1em .3em;border-radius:999px;background:var(--deep);font-size:3.8em;font-weight:700;opacity:1;}",

		".cs[data-look=apex] .lkc-slab{right:-12%;top:-20%;width:48%;height:140%;background:var(--ac);transform:skewX(-14deg);}.cs[data-look=apex] .lkc-slab.b{right:39.5%;width:2.2%;opacity:.5;}",
		".cs[data-look=apex] .lkc-big{right:7%;top:50%;width:44vmin;height:28vmin;margin-top:-14vmin;}",
		".cs[data-look=apex] .lkc-big b{left:0;top:0;width:16vmin;height:28vmin;background:var(--ink);clip-path:polygon(0 0,42% 0,100% 50%,42% 100%,0 100%,58% 50%);animation:lkc-chase 1.8s linear infinite;}.cs[data-look=apex] .lkc-big b+b{left:13vmin;animation-delay:.22s;}.cs[data-look=apex] .lkc-big b+b+b{left:26vmin;animation-delay:.44s;}",
		"@keyframes lkc-chase{0%,60%,100%{opacity:.2}30%{opacity:1}}@keyframes lkc-run{from{transform:translateX(-13.8vmin)}to{transform:translateX(0)}}",
		".cs[data-look=apex] .lkc-strip{left:0;right:0;bottom:8%;height:4.6vmin;overflow:hidden;opacity:.55;-webkit-mask-image:linear-gradient(90deg,#000 25%,transparent 55%);mask-image:linear-gradient(90deg,#000 25%,transparent 55%);}",
		".cs[data-look=apex] .lkc-strip b{left:0;top:0;bottom:0;width:calc(100% + 13.8vmin);background:var(--chev) 0 50%/2.3vmin 100% repeat-x;animation:lkc-run 2.4s linear infinite;}",
		".cs[data-look=apex] .cs-body{width:84%;align-items:flex-start;text-align:left;}",
		".cs[data-look=apex] .cs-title{font-size:10em;font-style:italic;font-weight:700;letter-spacing:.02em;line-height:.95;margin:0;max-width:10em;}",
		".cs[data-look=apex] .cs-bar{align-items:flex-start;font-size:1.3em;}",
		".cs[data-look=apex] .cs-bar .num{font-style:italic;font-weight:700;letter-spacing:0;line-height:.92;}",
		".cs[data-look=apex] .cs-bar .ln{width:60em;height:1.3em;border-radius:0;margin-top:.9em;background:rgba(255,255,255,.14);transform:skewX(-14deg);transform-origin:0 100%;-webkit-mask-image:repeating-linear-gradient(90deg,#000 0,#000 2em,transparent 2em,transparent 2.5em);mask-image:repeating-linear-gradient(90deg,#000 0,#000 2em,transparent 2em,transparent 2.5em);}.cs[data-look=apex] .cs-bar .ln i{border-radius:0;}",
		".cs[data-look=apex] .cs-end{font-size:17em;font-style:italic;line-height:.9;max-width:5.7em;}",
		".cs[data-look=apex] .cs-sub{font-size:4em;font-weight:600;font-style:italic;letter-spacing:.08em;text-transform:uppercase;margin-top:.9em;}",
		"@media(max-aspect-ratio:1/1){.cs[data-look=apex] .lkc-slab{right:-20%;top:auto;bottom:-12%;width:140%;height:36%;transform:skewY(-8deg);}.cs[data-look=apex] .lkc-slab.b{display:none;}.cs[data-look=apex] .lkc-big{right:50%;top:auto;bottom:6%;margin:0 -22vmin 0 0;}.cs[data-look=apex] .lkc-strip{display:none;}.cs[data-look=apex] .cs-body{margin-bottom:30%;}}",

		".cs[data-look=neon] .lkc-pool{left:14%;right:14%;bottom:-12%;height:42%;background:radial-gradient(ellipse at 50% 100%,var(--soft),transparent 66%);}",
		".cs[data-look=neon] .cs-body{font-size:1.25em;padding:5em 9em 6em;border:.5em solid var(--tube);border-radius:4.5em;box-shadow:0 0 1em var(--ac),0 0 4.5em var(--ac),inset 0 0 1em var(--ac),inset 0 0 4em var(--soft);}",
		".cs[data-bare][data-look=neon] .cs-body{background:var(--glass);}",
		".cs[data-look=neon] .cs-body:before,.cs[data-look=neon] .cs-body:after{content:'';position:absolute;width:30%;height:42%;border:.42em solid var(--tube2);filter:drop-shadow(0 0 .7em var(--ac2)) drop-shadow(0 0 2.2em var(--ac2));pointer-events:none;}",
		".cs[data-look=neon] .cs-body:before{left:-2.8em;top:-2.8em;border-right:0;border-bottom:0;border-radius:6em 0 0 0;}",
		".cs[data-look=neon] .cs-body:after{right:-2.8em;bottom:-2.8em;border-left:0;border-top:0;border-radius:0 0 6em 0;animation:lk-flick 11s linear infinite;}",
		".cs[data-look=neon] .cs-title{font-size:8em;font-weight:400;letter-spacing:.02em;text-transform:none;margin:0 0 .3em;text-shadow:0 0 .1em var(--ac),0 0 .45em var(--ac),0 0 1.1em var(--ac);animation:lk-flick 8s linear infinite;}",
		".cs[data-look=neon] .cs-bar{font-size:.8em;}",
		".cs[data-look=neon] .cs-bar .num{font-weight:400;letter-spacing:.03em;text-shadow:0 0 .04em var(--ac2),0 0 .16em var(--ac2),0 0 .45em var(--ac2);}.cs.cs-urgent[data-look=neon] .cs-bar .num{text-shadow:0 0 .04em var(--w),0 0 .16em var(--w),0 0 .45em var(--w);}",
		".cs[data-look=neon] .cs-bar .ln{width:72em;height:.6em;margin-top:2.6em;overflow:visible;background:rgba(255,255,255,.1);}.cs[data-look=neon] .cs-bar .ln i{background:var(--tube2);box-shadow:0 0 .8em var(--ac2),0 0 2.4em var(--ac2);}",
		".cs[data-look=neon] .cs-end{font-size:9.5em;max-width:9.6em;line-height:1.16;text-shadow:0 0 .08em var(--ac2),0 0 .35em var(--ac2);}",
		".cs[data-look=neon] .cs-sub{font-size:3em;letter-spacing:.2em;text-transform:uppercase;text-shadow:0 0 .5em var(--ac),0 0 1.2em var(--ac);}",
		"@media(max-aspect-ratio:1/1){.cs[data-look=neon] .cs-body{font-size:1.8em;padding-left:5em;padding-right:5em;}}"
	].join("");

	(function () {
		var def = extend("countscreen", "style", CS, CS_CSS, function (root, c, ctx, draw) {
			var look = c.style.slice(3), base = {};
			Object.keys(c).forEach(function (k) { base[k] = c[k]; });
			base.style = "bar";
			// No clock: the screen opens on its closing words, which is all an ending screen needs.
			if (c.noclock) { base.minutes = 0; base.target = ""; base.remember = false; base.hideend = false; }
			draw(base);
			var el = root.querySelector(".cs"), body = el && el.querySelector(".cs-body");
			if (!body) { return; }
			var ac = hex(c.accent, "#22d3ee"), ac2 = hex(c.accent2, "#22e3c4"), fg = hex(c.fg, "#ffffff");
			el.setAttribute("data-look", look);
			if (c.backdrop !== "plain") { el.setAttribute("data-bare", ""); }
			vars(el, {
				ac: ac, ac2: ac2, ink: inkOn(ac), ink2: inkOn(ac2), hc: mix(ac, "#ff2f7d", 0.35), rule: alpha(fg, 0.16), tint: alpha(ac, 0.2),
				acA: alpha(ac, 0.6), ac2A: alpha(ac2, 0.5), pinkA: alpha("#000000", 0.35), glass: alpha(hex(c.c1, "#0a0816"), 0.62),
				paper: hex(c.c1, "#f4f3ee"), deep: alpha("#000000", 0.55), shade: alpha("#000000", 0.4), soft: alpha(ac, 0.42),
				tube: mix(ac, "#ffffff", 0.72), tube2: mix(ac2, "#ffffff", 0.72), chev: chevrons(ac)
			});
			var decor = div("lkc-decor");
			decor.innerHTML = CS_DECOR[look];
			el.insertBefore(decor, body);
			// The closing words can be a whole sentence; they wrap, and shrink before they leave the screen.
			var clock = body.querySelector(".cs-clock"), watch = null, bare = c.backdrop !== "plain";
			// The words pop in at a smaller scale; this is where a box sits once that has finished.
			function settled(node, box, k) {
				var r = node.getBoundingClientRect(), cx = (box.left + box.right) / 2, cy = (box.top + box.bottom) / 2;
				return { left: cx + (r.left - cx) / k, right: cx + (r.right - cx) / k, top: cy + (r.top - cy) / k, bottom: cy + (r.bottom - cy) / k };
			}
			function wordsOf(end) { var range = document.createRange(); range.selectNodeContents(end); return range; }
			function crowded(end, W, H) {
				var page = el.getBoundingClientRect(), frame = body.getBoundingClientRect(), zoom = page.width / W || 1;
				// Rectangles come back in screen pixels, so under &scale= the limits move to the same units.
				W *= zoom; H *= zoom;
				if (end.scrollWidth > end.clientWidth + 1 || frame.height > H * 0.9 || frame.width > W * 0.96) { return true; }
				if (bare) { return false; }
				var box = end.getBoundingClientRect(), k = box.width / end.offsetWidth / zoom || 1, t = settled(wordsOf(end), box, k), slab = clock.getBoundingClientRect(), gap = W * 0.02, wide = W > H;
				var thing = look === "swiss" ? decor.querySelector(".lkc-dot") : look === "riso" ? decor.querySelector(".lkc-sun") : null, o = thing && thing.getBoundingClientRect(), on = look === "riso" ? slab : t;
				if (o && o.width && on.right > o.left - gap && on.left < o.right + gap && on.top < o.bottom + gap && on.bottom > o.top - gap) { return true; }
				// the slanted panels: how far right the words may reach depends on how low they go
				if (wide && look === "signal" && slab.right - page.left > W * (0.711 - 0.0912 * (slab.bottom - page.top) / H) - gap) { return true; }
				if (wide && look === "apex" && (t.right - page.left > W * 0.583 - 0.249 * (t.bottom - page.top - H / 2) - gap || frame.bottom - page.top > H * 0.85)) { return true; }
				return false;
			}
			function fitEnd() {
				var end = body.querySelector(".cs-end"), W = el.clientWidth, H = el.clientHeight;
				if (!end) { return; }
				// Nothing to say at the end: the look's box round the words goes too.
				if (!end.textContent.replace(/\s+/g, "")) { el.setAttribute("data-noend", ""); return; }
				if (!W || !H) { return; }
				end.style.fontSize = "";
				end.style.width = "";
				var px = parseFloat(getComputedStyle(end).fontSize);
				for (var i = 0; i < 14 && px > 8 && crowded(end, W, H); i++) { px *= 0.9; end.style.fontSize = px + "px"; }
				// A box round wrapped words is only as wide as their longest line.
				var box = end.getBoundingClientRect(), wide = wordsOf(end).getBoundingClientRect().width / (box.width / end.offsetWidth || 1);
				if (wide && wide < end.clientWidth - 1) { end.style.width = Math.ceil(wide + 1) + "px"; }
			}
			if (clock && window.MutationObserver) { watch = new MutationObserver(fitEnd); watch.observe(clock, { childList: true }); }
			fitEnd();
			fontsFit(root, fitEnd);
			window.addEventListener("resize", fitEnd);
			SSO.onCleanup(root, function () { window.removeEventListener("resize", fitEnd); if (watch) { watch.disconnect(); } });
		});
		if (!def) { return; }
		addField(def, "accent", { key: "accent2", label: "Second accent", type: "color", group: "Style", default: "22e3c4", show: { style: ["lk-aurora", "lk-riso", "lk-puffy", "lk-neon"] } });
		addField(def, "endtext", { key: "noclock", label: "Skip the countdown and show the end words", type: "bool", group: "Content", default: false, show: { style: ids(CS) } });
	})();

	// ---------------------------------------------------------------- Now Playing cards
	// The template draws its own card (record, label, title, artist, progress) under our style name; we restyle it.
	var NP = [["lk-signal", "Signal slab"], ["lk-aurora", "Aurora glass"], ["lk-riso", "Two-ink sleeve"], ["lk-swiss", "Swiss sleeve"], ["lk-puffy", "Marshmallow"], ["lk-apex", "Apex slab"], ["lk-neon", "Neon sign"]];
	var NP_CSS = [
		".np[class*=lk-]{position:relative;overflow:visible;height:min(100%,7.4em);}.np[class*=lk-] .np-art{display:flex;align-items:center;justify-content:center;height:auto;max-height:none;}.np[class*=lk-] .np-vinyl{position:relative;flex:none;}",
		".np[class*=lk-] .np-lab{font-size:.6em;letter-spacing:.14em;text-transform:uppercase;}.np[class*=lk-] .np-eq{height:1em;}",

		".np.lk-aurora{background:var(--glass);border-radius:1.2em;padding:.5em 1.2em .5em .65em;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 .5em 1.4em rgba(0,0,0,.35);}",
		".np.lk-aurora:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;padding:.06em;background:linear-gradient(115deg,var(--ac),var(--ac2) 52%,rgba(255,255,255,.55) 70%,var(--ac));-webkit-mask:linear-gradient(#fff,#fff) content-box,linear-gradient(#fff,#fff);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;}",
		".np.lk-aurora{overflow:hidden;isolation:isolate;}.np.lk-aurora:after{content:'';position:absolute;z-index:-1;left:6%;right:6%;bottom:-1em;height:1.5em;border-radius:999px;background:linear-gradient(90deg,var(--ac),var(--ac2));filter:blur(.9em);opacity:.5;animation:lk-drift 7s ease-in-out infinite alternate;}",
		".np.lk-aurora .np-art{margin-right:.95em;}",
		".np.lk-aurora .np-vinyl{width:var(--disc);height:var(--disc);background:conic-gradient(var(--ac),var(--ac2),#ffffff,var(--ac),var(--ac2),var(--ac));box-shadow:0 0 .9em var(--soft),inset 0 0 0 .07em rgba(255,255,255,.55);animation-duration:7s;}",
		".np.lk-aurora .np-vinyl i{width:34%;height:34%;box-shadow:0 0 0 .1em rgba(255,255,255,.6),0 0 0 .45em rgba(10,12,30,.28);}.np.lk-aurora .np-vinyl i.hole{background:var(--solid);}",
		".np.lk-aurora .np-lab{color:var(--ac2);}.np.lk-aurora .np-eq b{background:linear-gradient(var(--ac2),var(--ac));border-radius:99px;}",
		".np.lk-aurora .np-t{font-size:1.32em;font-weight:700;}.np.lk-aurora .np-a{font-size:.86em;opacity:.8;}",
		".np.lk-aurora .np-bar{height:.2em;border-radius:99px;margin-top:.6em;background:rgba(255,255,255,.14);}.np.lk-aurora .np-bar i{border-radius:99px;background:linear-gradient(90deg,var(--ac),var(--ac2));}",

		".np.lk-neon{background:var(--glass);border:.1em solid var(--tube);border-radius:.7em;padding:.45em 1.1em .45em .8em;box-shadow:0 0 .14em var(--ac),0 0 .6em var(--ac),inset 0 0 .14em var(--ac),inset 0 0 .6em var(--soft);animation:lk-breathe 4s ease-in-out infinite;}",
		".np.lk-neon .np-art{margin-right:1em;}",
		".np.lk-neon .np-vinyl{width:var(--disc);height:var(--disc);box-sizing:border-box;background:none;border:.11em solid var(--tube2);box-shadow:0 0 .25em var(--ac2),0 0 .8em var(--ac2),inset 0 0 .25em var(--ac2);animation-duration:5s;}",
		".np.lk-neon .np-vinyl:before,.np.lk-neon .np-vinyl:after{content:'';position:absolute;left:14%;top:14%;right:14%;bottom:14%;border-radius:50%;border:.07em solid transparent;border-top-color:var(--tube2);opacity:.8;}.np.lk-neon .np-vinyl:after{left:25%;top:25%;right:25%;bottom:25%;border-top-color:transparent;border-bottom-color:var(--tube2);opacity:.55;}",
		".np.lk-neon .np-vinyl i{width:36%;height:36%;box-sizing:border-box;box-shadow:0 0 .25em var(--ac),0 0 .7em var(--ac);}.np.lk-neon .np-vinyl i.hole{background:none;border:.1em solid var(--tube);}",
		".np.lk-neon .np-lab{color:var(--tube2);font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;letter-spacing:.2em;text-shadow:0 0 .4em var(--ac2),0 0 1em var(--ac2);}",
		".np.lk-neon .np-eq b{background:var(--tube2);box-shadow:0 0 .3em var(--ac2);border-radius:99px;}",
		".np.lk-neon .np-t{font-size:1.36em;font-weight:600;text-shadow:0 0 .08em var(--ac),0 0 .32em var(--ac);}.np.lk-neon .np-a{font-size:.84em;opacity:.85;}",
		".np.lk-neon .np-bar{height:.13em;overflow:visible;border-radius:99px;margin-top:.65em;background:rgba(255,255,255,.12);}.np.lk-neon .np-bar i{border-radius:99px;background:var(--tube2);box-shadow:0 0 .35em var(--ac2),0 0 1em var(--ac2);}",

		".np.lk-swiss{padding:0;border-radius:0;background:var(--card);box-shadow:0 .3em 1em rgba(0,0,0,.3);}",
		".np.lk-swiss .np-art{flex:none;align-self:stretch;width:calc(var(--disc) + 2.1em);margin:0;background:var(--ac);}",
		".np.lk-swiss .np-vinyl{width:var(--disc);height:var(--disc);background:var(--ink);box-shadow:none;animation-duration:3.4s;}",
		".np.lk-swiss .np-vinyl:before{content:'';position:absolute;left:50%;top:50%;width:.24em;height:.24em;margin:-.62em 0 0 -.12em;border-radius:50%;background:var(--ac);z-index:1;}",
		".np.lk-swiss .np-vinyl i{width:36%;height:36%;box-shadow:none;}.np.lk-swiss .np-vinyl i.hole{background:var(--solid);}",
		".np.lk-swiss .np-txt{padding:.5em 1.2em .5em 1.05em;}",
		".np.lk-swiss .np-lab{font-size:.56em;letter-spacing:.06em;font-weight:600;color:inherit;opacity:.6;}.np.lk-swiss .np-eq b{background:var(--ac);border-radius:0;}",
		".np.lk-swiss .np-t{font-size:1.55em;font-weight:800;letter-spacing:-.03em;line-height:1.08;margin-top:.12em;}.np.lk-swiss .np-a{font-size:.86em;font-weight:500;opacity:.65;}",
		".np.lk-swiss .np-bar{height:.15em;border-radius:0;margin-top:.7em;background:var(--rule);}.np.lk-swiss .np-bar i{background:currentColor;}",

		".np.lk-signal{padding:0;border-radius:0;align-items:stretch;background:var(--card);box-shadow:0 .2em .7em rgba(0,0,0,.35);}",
		".np.lk-signal .np-art{flex:none;align-self:stretch;width:calc(var(--disc) + 1.3em);margin:0;background:var(--ac);}",
		".np.lk-signal .np-vinyl{width:var(--disc);height:var(--disc);background:repeating-radial-gradient(circle,var(--solid) 0,var(--solid) .16em,var(--groove) .16em,var(--groove) .21em);box-shadow:none;animation-duration:3s;}",
		".np.lk-signal .np-vinyl:after{content:'';position:absolute;left:31%;top:31%;width:38%;height:38%;border-radius:50%;box-sizing:border-box;border:.06em solid var(--on);animation:lk-pulse 2.4s ease-out infinite;}",
		".np.lk-signal .np-vinyl i{width:38%;height:38%;box-shadow:none;}.np.lk-signal .np-vinyl i.hole{background:var(--on);}",
		".np.lk-signal .np-txt{display:flex;flex-direction:column;align-self:stretch;}",
		".np.lk-signal .np-t{order:1;margin-top:auto;padding:.26em .9em 0 .8em;font-size:1.3em;font-weight:800;letter-spacing:.01em;}",
		".np.lk-signal .np-a{order:2;margin-bottom:auto;padding:0 1.3em .3em 1.16em;font-size:.9em;font-weight:600;opacity:.75;}",
		".np.lk-signal .np-bar{order:3;flex:none;height:.16em;margin:0;border-radius:0;background:var(--rule);}.np.lk-signal .np-bar i{background:var(--ink);}",
		".np.lk-signal .np-lab{order:4;flex:none;padding:.62em 1.86em .58em;background:var(--ac);color:var(--on);font-size:.56em;letter-spacing:.1em;font-weight:800;}.np.lk-signal .np-eq b{background:var(--on);border-radius:0;}",

		".np.lk-riso{isolation:isolate;width:94%;height:min(78%,6.2em);padding:.5em 1.1em .5em .7em;border-radius:0;background:none;transform:rotate(-1.2deg);}",
		".np.lk-riso:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;background:var(--card);border:.07em solid var(--ink);box-shadow:.26em .26em 0 var(--ac);}",
		".np.lk-riso .np-art{margin-right:.95em;}",
		".np.lk-riso .np-art:before{content:'';position:absolute;left:.15em;top:.12em;width:100%;height:100%;border-radius:50%;box-sizing:border-box;border:.07em solid var(--ac);}",
		".np.lk-riso .np-vinyl{width:var(--disc);height:var(--disc);background:radial-gradient(circle,rgba(255,255,255,.3) 30%,transparent 34%) 0 0/.2em .2em,var(--ac2);box-shadow:none;animation-duration:6s;}",
		".np.lk-riso .np-vinyl i{width:36%;height:36%;box-shadow:0 0 0 .07em var(--ink);}.np.lk-riso .np-vinyl i.hole{background:var(--solid);}",
		".np.lk-riso .np-lab{position:absolute;right:1.5em;top:-1.15em;padding:.5em 1.1em .46em;background:var(--ac2);color:var(--on2);font-weight:800;letter-spacing:.06em;box-shadow:.26em .26em 0 var(--ink);transform:rotate(3deg);}.np.lk-riso .np-eq b{background:var(--on2);border-radius:0;}",
		".np.lk-riso .np-t{font-size:1.6em;font-weight:800;line-height:1.12;text-transform:uppercase;text-shadow:.04em .04em 0 var(--ac);}.np.lk-riso .np-a{font-size:.84em;font-weight:700;opacity:.8;}",
		".np.lk-riso .np-bar{height:.2em;border-radius:0;margin-top:.5em;background:var(--rule);}.np.lk-riso .np-bar i{background:var(--ac);}",

		".np.lk-puffy{padding:.5em 1.8em .5em .6em;border-radius:999px;background:var(--card);box-shadow:inset 0 .12em 0 rgba(255,255,255,.6),inset 0 -.2em .16em var(--deep),0 .2em .5em rgba(60,20,70,.35);}",
		".np.lk-puffy:before{content:'';position:absolute;left:2.4em;right:2.6em;top:.15em;height:.3em;border-radius:999px;background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,0));pointer-events:none;}",
		".np.lk-puffy .np-art{margin-right:.85em;}",
		".np.lk-puffy .np-art:after{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:50%;box-shadow:inset 0 -.16em .2em rgba(40,10,50,.35),inset 0 .12em .12em rgba(255,255,255,.5),0 0 0 .14em #ffffff,0 .2em .34em rgba(60,20,70,.34);pointer-events:none;}",
		".np.lk-puffy .np-vinyl{width:var(--disc);height:var(--disc);background:repeating-radial-gradient(circle,var(--tagink) 0,var(--tagink) .2em,var(--groove) .2em,var(--groove) .27em);box-shadow:none;animation-duration:5s;}",
		".np.lk-puffy .np-vinyl i{width:40%;height:40%;box-shadow:0 0 0 .12em #ffffff;}.np.lk-puffy .np-vinyl i.hole{background:var(--ac);}",
		".np.lk-puffy .np-txt{display:flex;flex-direction:column;align-items:flex-start;}.np.lk-puffy .np-t,.np.lk-puffy .np-a,.np.lk-puffy .np-bar{align-self:stretch;}",
		".np.lk-puffy .np-lab{padding:.3em 1em .38em;border-radius:999px;background:var(--ac2);color:var(--tagink);font-weight:700;letter-spacing:.04em;text-transform:none;box-shadow:inset 0 -.16em 0 rgba(60,20,70,.1),0 .14em .3em rgba(60,20,70,.2);}.np.lk-puffy .np-eq b{background:var(--tagink);border-radius:99px;}",
		".np.lk-puffy .np-t{font-size:1.34em;font-weight:700;margin-top:.14em;text-shadow:0 .05em 0 var(--deep);}.np.lk-puffy .np-a{font-size:.86em;font-weight:600;opacity:.92;}",
		".np.lk-puffy .np-bar{height:.42em;border-radius:999px;margin-top:.4em;background:rgba(255,255,255,.42);box-shadow:inset 0 .08em .12em rgba(60,20,70,.2);}.np.lk-puffy .np-bar i{border-radius:999px;background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,0) 60%),var(--ac);}",
		".np.lk-puffy .lkn-charm{position:absolute;right:1.1em;top:-.62em;width:1.6em;height:1.6em;}.np.lk-puffy .lkn-charm svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 .06em .07em rgba(60,20,70,.42));animation:lk-bob 3.2s ease-in-out infinite;}",

		".np.lk-apex{isolation:isolate;width:90%;padding:.34em 2.7em .34em 1em;border-radius:0;background:none;}",
		".np.lk-apex:before,.np.lk-apex:after{content:'';position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-14deg);}",
		".np.lk-apex:before{z-index:-1;background:var(--card);box-shadow:0 .1em .3em rgba(0,0,0,.45);}.np.lk-apex:after{z-index:-2;left:.5em;right:-.3em;top:.26em;bottom:-.26em;background:var(--ac);clip-path:polygon(0 calc(100% - .26em),calc(100% - .3em) calc(100% - .26em),calc(100% - .3em) 0,100% 0,100% 100%,0 100%);}",
		".np.lk-apex .np-art{margin-right:.9em;}",
		".np.lk-apex .np-vinyl{width:var(--disc);height:var(--disc);background:none;box-shadow:none;animation-duration:4s;}",
		".np.lk-apex .np-vinyl:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:50%;background:repeating-conic-gradient(var(--ac) 0deg,var(--ac) 12deg,transparent 12deg,transparent 18deg);-webkit-mask-image:radial-gradient(closest-side,transparent 66%,#000 68%,#000 98%,transparent 100%);mask-image:radial-gradient(closest-side,transparent 66%,#000 68%,#000 98%,transparent 100%);}",
		".np.lk-apex .np-vinyl i{width:44%;height:44%;box-shadow:none;}.np.lk-apex .np-vinyl i.hole{background:var(--ac);}",
		".np.lk-apex .np-txt{display:flex;flex-direction:column;align-items:flex-start;}.np.lk-apex .np-t,.np.lk-apex .np-a,.np.lk-apex .np-bar{align-self:stretch;}",
		".np.lk-apex .np-lab{padding:.26em 1.3em .2em 1.1em;background:var(--ac);color:var(--on);font-weight:800;font-style:italic;letter-spacing:.1em;clip-path:polygon(.6em 0,100% 0,calc(100% - .6em) 100%,0 100%);}.np.lk-apex .np-eq b{background:var(--on);border-radius:0;}",
		".np.lk-apex .np-t{font-size:1.75em;font-weight:700;font-style:italic;text-transform:uppercase;letter-spacing:.02em;line-height:1.05;margin-top:.1em;padding-right:.1em;}",
		".np.lk-apex .np-a{font-size:1em;font-weight:500;font-style:italic;letter-spacing:.04em;text-transform:uppercase;opacity:.75;line-height:1.05;}",
		".np.lk-apex .np-bar{height:.3em;border-radius:0;margin-top:.4em;background:var(--rule);transform:skewX(-14deg);-webkit-mask-image:repeating-linear-gradient(90deg,#000 0,#000 4.4%,transparent 4.4%,transparent 5%);mask-image:repeating-linear-gradient(90deg,#000 0,#000 4.4%,transparent 4.4%,transparent 5%);}.np.lk-apex .np-bar i{background:var(--ac);}",
		".np.lk-apex .lkn-chev{position:absolute;right:1.05em;top:30%;bottom:30%;width:1.26em;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);}",
		".np.lk-apex .lkn-chev b{position:absolute;left:0;top:0;bottom:0;width:200%;background:var(--chev) 0 50%/.42em 100% repeat-x;animation:lk-march 1.5s linear infinite;}"
	].join("");

	// Record size in em, and how much of the card height it may take.
	var NP_DASH = new RegExp("\\s+[-" + String.fromCharCode(8211, 8212) + "]\\s+");
	var NP_DISC = { signal: [4.3, 0.7], aurora: [5.4, 0.97], riso: [4.7, 0.9], swiss: [4.9, 0.78], puffy: [5, 0.94], apex: [4.6, 0.86], neon: [4.9, 0.97] };
	(function () {
		var def = extend("nowplaying", "style", NP, NP_CSS, function (root, c, ctx, draw) {
			draw(c);
			var card = root.querySelector(".np");
			if (!card) { return; }
			var bg = hex(c.bg, "#0e0f14"), ac = hex(c.accent, "#ff3e7f"), ac2 = hex(c.accent2, "#22e3c4"), fg = hex(c.fg, "#ffffff"), s = card.style;
			var see = c.bgopacity > 0 ? c.bgopacity : 0;
			s.background = ""; s.boxShadow = ""; s.textShadow = "";
			var look = c.style.slice(3);
			vars(card, {
				ac: ac, ac2: ac2, ink: fg, solid: bg, on: inkOn(ac), on2: inkOn(ac2), glass: alpha(bg, Math.min(see, look === "neon" ? 0.7 : 0.8)), card: alpha(bg, see), soft: alpha(ac, 0.45), rule: alpha(fg, 0.16),
				tube: mix(ac, "#ffffff", 0.72), tube2: mix(ac2, "#ffffff", 0.72), groove: look === "puffy" ? mix(bg, "#3a1040", 0.36) : mix(bg, "#ffffff", 0.16), deep: alpha("#000000", 0.32), tagink: mix(bg, "#3a1040", 0.5), chev: chevrons(ac)
			});
			if (look === "puffy") { card.insertAdjacentHTML("beforeend", '<i class="lkn-charm">' + STAR + "</i>"); }
			if (look === "apex") { card.insertAdjacentHTML("beforeend", '<i class="lkn-chev"><b></b></i>'); }
			[".np-lab", ".np-bar i"].forEach(function (sel) { var n = card.querySelector(sel); if (n) { n.style.color = ""; n.style.background = ""; } });
			Array.prototype.forEach.call(card.querySelectorAll(".np-eq b"), function (b) { b.style.background = ""; });
			var label = card.querySelector(".np-vinyl i");
			if (label && !c.art) { label.style.background = ""; label.className = "hole"; }
			// The card keeps its proportions when the source is resized; the words give way before they leave the card.
			var txt = card.querySelector(".np-txt"), disc = NP_DISC[look], artist = card.querySelector(".np-a");
			// One size for the whole playlist: if any track names an artist, every track is measured with that line in place.
			var credited = !!artist && SSO.lines(c.tracks).some(function (l) { return NP_DASH.test(l); });
			function fit() {
				var W = root.clientWidth, H = root.clientHeight;
				if (!W || !H || !txt) { return; }
				var size = Math.min(c.fontsize * W / 620, c.fontsize * H / 170), spare = credited && artist.style.display === "none";
				if (spare) { artist.style.display = ""; artist.textContent = "A"; }
				for (var i = 0; i < 4; i++) {
					s.fontSize = size + "px";
					var cs = getComputedStyle(card), room = card.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
					s.setProperty("--disc", Math.max(0, Math.min(disc[0] * size, room * disc[1])) + "px");
					var need = Math.max(txt.offsetHeight, txt.scrollHeight);
					if (room <= 0 || need <= room + 1) { break; }
					size *= room / need;
				}
				if (spare) { artist.style.display = "none"; artist.textContent = ""; }
			}
			fit();
			fontsFit(root, fit);
			window.addEventListener("resize", fit);
			SSO.onCleanup(root, function () { window.removeEventListener("resize", fit); });
		});
		if (!def) { return; }
		addField(def, "accent", { key: "accent2", label: "Second accent", type: "color", group: "Look", default: "22e3c4", show: { style: ["lk-aurora", "lk-riso", "lk-puffy", "lk-neon"] } });
	})();

	// ---------------------------------------------------------------- alert cards (shout-out)
	// The template plays, repeats and hides the card and drops the confetti; we give its box a look and a few charms.
	var SO = [["lk-signal", "Signal bulletin"], ["lk-aurora", "Aurora glass"], ["lk-riso", "Two-ink sticker"], ["lk-swiss", "Swiss card"], ["lk-puffy", "Marshmallow"], ["lk-apex", "Apex slam"], ["lk-neon", "Neon tubes"]];
	var BURST = (function () { var p = [], n = 16; for (var i = 0; i < n * 2; i++) { var a = Math.PI * i / n, r = i % 2 ? 38 : 50; p.push((50 + Math.sin(a) * r).toFixed(1) + "% " + (50 - Math.cos(a) * r).toFixed(1) + "%"); } return "polygon(" + p.join(",") + ")"; })();
	var SO_CSS = [
		".so[class*=lk-] .so-box,.so[class*=lk-][data-live] .so-box{isolation:isolate;z-index:1;flex:none;box-sizing:border-box;max-width:none;}.so[class*=lk-] .so-t{position:relative;}",
		".so[class*=lk-] .so-s,.so[class*=lk-][data-live] .so-s{position:absolute;top:100%;margin:0;white-space:nowrap;text-shadow:none;font-size:.36em;line-height:1.15;max-width:100%;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box;}",
		".lka-in{position:absolute;display:block;}",

		".so.lk-riso .so-box{padding:.16em .5em .34em;transform:rotate(-3deg);}",
		".so.lk-riso .so-box:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;background:#f6f5f0;border:.05em solid #12131a;box-shadow:.13em .13em 0 var(--c1);}",
		".so.lk-riso .so-t{color:#12131a;font-weight:800;text-transform:uppercase;text-shadow:.035em .035em 0 var(--c1);}",
		".so.lk-riso .so-s,.so.lk-riso[data-live] .so-s{right:1.6em;margin-top:-.5em;padding:.42em 1em .4em;background:var(--c2);color:var(--on2);font-weight:800;letter-spacing:.06em;text-transform:uppercase;box-shadow:.26em .26em 0 #12131a;transform:rotate(4.5deg);transform-origin:100% 50%;}",
		".so.lk-riso .lka-burst{z-index:-2;left:-1.15em;top:-.95em;width:2.5em;height:2.5em;}",
		".so.lk-riso .lka-burst b{display:block;width:100%;height:100%;background:radial-gradient(circle,rgba(255,255,255,.34) 30%,transparent 34%) 0 0/.16em .16em,var(--c2);clip-path:" + BURST + ";animation:lk-spin 16s linear infinite;}",
		".so.lk-riso .lka-dots{z-index:-2;right:-1.3em;bottom:-.7em;width:2.8em;height:1.5em;background:radial-gradient(circle,var(--c1) 34%,transparent 38%) 0 0/.17em .17em;-webkit-mask-image:linear-gradient(315deg,#000 15%,transparent 78%);mask-image:linear-gradient(315deg,#000 15%,transparent 78%);}",
		".so.lk-riso.on .so-box{animation:lka-stamp .55s cubic-bezier(.2,1.3,.4,1) both;}.so.lk-riso.on .lka-burst{animation:lka-pop .5s cubic-bezier(.3,1.6,.5,1) .18s both;}.so.lk-riso.on .so-s{animation:lka-tape .4s ease-out .3s both;}",
		"@keyframes lka-stamp{0%{opacity:0;transform:rotate(-11deg) scale(1.7)}60%{opacity:1;transform:rotate(-2deg) scale(.96)}100%{opacity:1;transform:rotate(-3deg) scale(1)}}",
		"@keyframes lka-pop{from{opacity:0;transform:scale(0) rotate(-40deg)}to{opacity:1;transform:none}}",
		"@keyframes lka-tape{from{opacity:0;transform:rotate(4.5deg) translateX(1.5em)}to{opacity:1;transform:rotate(4.5deg)}}",

		".so.lk-puffy .so-box{padding:.2em .85em .28em;border-radius:999px;background:var(--c1);color:var(--on1);box-shadow:inset 0 .08em 0 rgba(255,255,255,.6),inset 0 -.14em .1em var(--deep),0 .12em .3em rgba(60,20,70,.4);}",
		".so.lk-puffy .so-box:before{content:'';position:absolute;left:.6em;right:1em;top:.09em;height:.19em;border-radius:999px;background:linear-gradient(rgba(255,255,255,.6),rgba(255,255,255,0));}",
		".so.lk-puffy .so-t{font-weight:700;text-shadow:0 .05em 0 var(--deep);}",
		".so.lk-puffy .so-s,.so.lk-puffy[data-live] .so-s{left:50%;margin-top:-.75em;padding:.34em 1.2em .42em;border-radius:999px;background:#ffffff;color:var(--c1d);font-weight:700;transform:translateX(-50%);box-shadow:inset 0 -.2em 0 rgba(60,20,70,.12),0 .22em .5em rgba(60,20,70,.3);}",
		".so.lk-puffy .lka-charm{width:1em;height:1em;}.so.lk-puffy .lka-charm svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 .05em .06em rgba(60,20,70,.4));animation:lk-bob 3.2s ease-in-out infinite;}",
		".so.lk-puffy .lka-charm.a{right:-.4em;top:-.46em;}.so.lk-puffy .lka-charm.b{left:-.3em;bottom:-.34em;width:.8em;height:.8em;}.so.lk-puffy .lka-charm.b svg{animation-delay:-1.4s;}.so.lk-puffy .lka-charm.c{left:1.1em;top:-.42em;width:.56em;height:.56em;}.so.lk-puffy .lka-charm.c svg{animation-delay:-2.2s;}",
		".so.lk-puffy.on .so-box{animation:lka-boing .7s cubic-bezier(.3,1.7,.5,1) both;}.so.lk-puffy.on .lka-charm{animation:lka-pop .5s cubic-bezier(.3,1.6,.5,1) .3s both;}.so.lk-puffy.on .lka-charm.b{animation-delay:.42s;}.so.lk-puffy.on .lka-charm.c{animation-delay:.52s;}",
		"@keyframes lka-boing{0%{opacity:0;transform:scale(.2)}100%{opacity:1;transform:scale(1)}}",

		".so.lk-apex .so-box{padding:.08em 1.9em .08em .7em;}",
		".so.lk-apex .so-box:before,.so.lk-apex .so-box:after{content:'';position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-14deg);}",
		".so.lk-apex .so-box:before{z-index:-1;background:var(--c2);box-shadow:0 .08em .2em rgba(0,0,0,.45);}.so.lk-apex .so-box:after{z-index:-2;left:.4em;right:-.26em;top:.16em;bottom:-.16em;background:var(--c1);}",
		".so.lk-apex .so-t{color:var(--on2);font-weight:700;font-style:italic;text-transform:uppercase;letter-spacing:.02em;}",
		".so.lk-apex .so-s,.so.lk-apex[data-live] .so-s{left:1.4em;margin-top:-.3em;padding:.36em 1.7em .34em 1.5em;background:var(--c1);color:var(--on1);font-weight:800;font-style:italic;letter-spacing:.08em;text-transform:uppercase;clip-path:polygon(.72em 0,100% 0,calc(100% - .72em) 100%,0 100%);}",
		".so.lk-apex .lka-chev{right:.62em;top:24%;bottom:24%;width:1.05em;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);}",
		".so.lk-apex .lka-chev b{position:absolute;left:0;top:0;bottom:0;width:200%;background:var(--chev) 0 50%/.35em 100% repeat-x;animation:lk-march 1.2s linear infinite;}",
		".so.lk-apex.on .so-box{animation:lka-slam .45s cubic-bezier(.15,.9,.25,1.15) both;}.so.lk-apex.on .so-box:after{animation:lka-under .5s cubic-bezier(.2,.9,.3,1) .1s both;}.so.lk-apex.on .so-s{animation:lka-tag .4s ease-out .28s both;}",
		"@keyframes lka-slam{from{opacity:0;transform:translateX(-45%)}to{opacity:1;transform:none}}",
		"@keyframes lka-under{from{opacity:0;transform:translateX(-1.2em) skewX(-14deg)}to{opacity:1;transform:skewX(-14deg)}}",
		"@keyframes lka-tag{from{opacity:0;transform:translateX(-1.4em)}to{opacity:1;transform:none}}",

		// Signal: the nameplate, scaled up. A tile, a dark slab and a bar of the channel colour underneath.
		".so.lk-signal .so-box{display:flex;flex-direction:column;align-items:stretch;text-align:left;filter:drop-shadow(0 .06em .14em rgba(0,0,0,.4));}",
		".so.lk-signal .so-t{padding:.14em .6em .14em 1.86em;color:var(--on2);font-weight:800;text-transform:uppercase;letter-spacing:.02em;line-height:1.1;background:linear-gradient(100deg,transparent 44%,rgba(255,255,255,.22) 50%,transparent 56%) 100% 0/300% 100% no-repeat,var(--c2);}",
		".so.lk-signal .lka-tile{z-index:1;left:0;top:0;width:1.36em;height:1.38em;background:var(--c1);}",
		".so.lk-signal .lka-tile b,.so.lk-signal .lka-tile b:after{position:absolute;left:50%;top:50%;width:.3em;height:.3em;margin:-.15em;border-radius:50%;background:var(--on1);}",
		".so.lk-signal .lka-tile b:after{content:'';left:0;top:0;margin:0;background:none;border:.05em solid var(--on1);box-sizing:border-box;animation:lk-pulse 2s ease-out infinite;}",
		".so.lk-signal .so-s,.so.lk-signal[data-live] .so-s{position:static;max-width:none;padding:.56em 1.4em .52em 5.17em;background:var(--c1);color:var(--on1);font-weight:700;letter-spacing:.07em;text-transform:uppercase;}",
		".so.lk-signal.on .so-box{animation:lka-wipe .6s cubic-bezier(.3,.8,.25,1) both;}.so.lk-signal.on .so-t{animation:lka-sheen 1.1s ease-in-out .55s both;}.so.lk-signal.on .so-s{animation:lka-drop .4s ease-out .34s both;}",
		"@keyframes lka-wipe{from{opacity:1;clip-path:inset(-1em 100% -1em 0)}to{opacity:1;clip-path:inset(-1em -1em -1em 0)}}",
		"@keyframes lka-sheen{from{background-position:100% 0}to{background-position:0 0}}",
		"@keyframes lka-drop{from{opacity:0;transform:translateY(-70%)}to{opacity:1;transform:none}}",

		// Aurora: a frosted pill with a two-colour hairline, an orb and a slow light underneath
		".so.lk-aurora .so-box{padding:.2em .8em .22em .36em;display:flex;align-items:center;}",
		".so.lk-aurora .so-box:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;border-radius:1em;background:rgba(12,14,30,.72);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:inset 0 .05em .4em rgba(255,255,255,.08),0 .12em .4em rgba(0,0,0,.3);}",
		".so.lk-aurora .so-box:after{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:1em;padding:.035em;background:linear-gradient(115deg,var(--c1),var(--c2) 52%,rgba(255,255,255,.55) 70%,var(--c1));-webkit-mask:linear-gradient(#fff,#fff) content-box,linear-gradient(#fff,#fff);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;}",
		".so.lk-aurora .so-t{color:#ffffff;font-weight:700;line-height:1.2;}",
		".so.lk-aurora .lka-glow{z-index:-2;left:12%;right:12%;top:46%;bottom:-.1em;border-radius:999px;background:linear-gradient(90deg,var(--c1),var(--c2));filter:blur(.3em);opacity:.7;animation:lk-drift 7s ease-in-out infinite alternate;}",
		".so.lk-aurora .lka-orb{position:relative;flex:none;width:1.06em;height:1.06em;margin-right:.34em;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,var(--c1),var(--c2));box-shadow:0 0 .34em var(--c1);}",
		".so.lk-aurora .lka-orb:before{content:'';position:absolute;left:-25%;top:-25%;width:150%;height:150%;background:radial-gradient(circle at 30% 30%,var(--c2),transparent 55%),radial-gradient(circle at 72% 70%,var(--c1),transparent 55%);animation:lk-spin 9s linear infinite;}",
		".so.lk-aurora .lka-orb:after{content:'';position:absolute;left:16%;top:10%;width:42%;height:28%;border-radius:50%;background:rgba(255,255,255,.75);transform:rotate(-28deg);}",
		".so.lk-aurora .so-s,.so.lk-aurora[data-live] .so-s{left:50%;max-width:none;margin-top:.3em;padding:.5em 1.3em .52em;border-radius:999px;background:rgba(12,14,30,.72);color:var(--tint);font-weight:600;letter-spacing:.03em;transform:translateX(-50%);box-shadow:inset 0 0 0 .09em var(--hair);}",
		".so.lk-aurora.on .so-box{animation:lka-rise .7s cubic-bezier(.2,.9,.25,1) both;}.so.lk-aurora.on .lka-orb{animation:lka-pop .5s cubic-bezier(.3,1.6,.5,1) .25s both;}.so.lk-aurora.on .so-s{animation:lka-fade .5s ease-out .4s both;}",
		"@keyframes lka-rise{from{opacity:0;transform:translateY(.4em) scale(.94)}to{opacity:1;transform:none}}@keyframes lka-fade{from{opacity:0}to{opacity:1}}",

		// Swiss: a white card, a small caption over large tight type, one red dot
		".so.lk-swiss .so-box{display:flex;flex-direction:column;align-items:flex-start;padding:.16em .5em .2em .42em;text-align:left;}",
		".so.lk-swiss .so-box:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;background:#ffffff;box-shadow:0 .08em .3em rgba(0,0,0,.35);}",
		".so.lk-swiss .so-t{color:var(--c2);font-weight:800;letter-spacing:-.035em;line-height:.98;}",
		".so.lk-swiss .so-s,.so.lk-swiss[data-live] .so-s{position:static;order:-1;max-width:none;padding:.5em 0 .36em .1em;color:var(--c2);font-size:.3em;font-weight:600;letter-spacing:.01em;opacity:.62;}",
		".so.lk-swiss .lka-dot{z-index:-2;right:-.4em;top:-.46em;width:1.02em;height:1.02em;border-radius:50%;background:var(--c1);}",
		".so.lk-swiss.on .so-box{animation:lka-up .6s cubic-bezier(.2,.9,.25,1) both;}.so.lk-swiss.on .lka-dot{animation:lka-pop .5s cubic-bezier(.3,1.4,.5,1) .3s both;}",
		"@keyframes lka-up{from{opacity:0;transform:translateY(.5em)}to{opacity:1;transform:none}}",

		// Neon: a lit tube box, glowing lettering and two corner tubes in the second colour
		".so.lk-neon .so-box{padding:.16em .7em .26em;border-radius:.3em;border:.05em solid var(--tube);background:rgba(10,8,22,.62);box-shadow:0 0 .08em var(--c1),0 0 .3em var(--c1),inset 0 0 .08em var(--c1),inset 0 0 .3em var(--soft);}",
		".so.lk-neon .so-t{color:#ffffff;font-weight:600;line-height:1.25;text-shadow:0 0 .06em var(--c1),0 0 .24em var(--c1);}",
		".so.lk-neon .lka-corner{width:22%;height:56%;border:.04em solid var(--tube2);filter:drop-shadow(0 0 .06em var(--c2)) drop-shadow(0 0 .2em var(--c2));}",
		".so.lk-neon .lka-corner.a{left:-.24em;top:-.24em;border-right:0;border-bottom:0;border-radius:.46em 0 0 0;}.so.lk-neon .lka-corner.b{right:-.24em;bottom:-.24em;border-left:0;border-top:0;border-radius:0 0 .46em 0;}",
		".so.lk-neon .so-s,.so.lk-neon[data-live] .so-s{left:50%;max-width:none;transform:translateX(-50%);margin-top:.9em;color:var(--tube2);font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-weight:600;letter-spacing:.2em;text-indent:.2em;text-transform:uppercase;text-shadow:0 0 .35em var(--c2),0 0 .9em var(--c2),0 .08em .3em rgba(0,0,0,.7);}",
		".so.lk-neon.on .so-box{animation:lka-lit 1.1s linear both;}.so.lk-neon.on .lka-corner{animation:lka-lit 1s linear .35s both;}.so.lk-neon.on .so-s{animation:lka-fade .5s ease-out .7s both;}",
		"@keyframes lka-lit{0%{opacity:0}8%{opacity:.9}14%{opacity:.15}22%{opacity:1}30%{opacity:.3}40%,100%{opacity:1}}"
	].join("");

	// How much of the source height one line of the headline may take, leaving room for the tag and the charms.
	var SO_ROOM = { signal: 0.3, aurora: 0.3, riso: 0.27, swiss: 0.34, puffy: 0.3, apex: 0.32, neon: 0.28 };
	extend("shoutout", "style", SO, SO_CSS, function (root, c, ctx, draw) {
		var detail = ctx && ctx.studioAlert && ctx.alertDetail ? String(ctx.alertDetail) : "", cfg = c;
		// A live alert leads with who it is for; the alert's own words become the tag.
		if (detail) { cfg = {}; Object.keys(c).forEach(function (k) { cfg[k] = c[k]; }); cfg.text = detail; }
		draw(cfg);
		var el = root.querySelector(".so"), box = el && el.querySelector(".so-box");
		if (!box) { return; }
		var tag = box.querySelector(".so-s");
		var words = [c.text, c.sub].filter(Boolean).join(" " + String.fromCharCode(183) + " ");
		if (detail && tag) { if (words) { tag.textContent = words; } else { box.removeChild(tag); } }
		var c1 = hex(c.color, "#ff3ec8"), c2 = hex(c.color2, "#00e5ff"), look = c.style.slice(3);
		vars(el, {
			on1: inkOn(c1), on2: inkOn(c2), c1d: mix(c1, "#3a1040", 0.35), deep: alpha("#000000", 0.32), ac: c2, hc: mix(c1, "#ffffff", 0.55), chev: chevrons(c1),
			tube: mix(c1, "#ffffff", 0.72), tube2: mix(c2, "#ffffff", 0.72), soft: alpha(c1, 0.45), tint: mix(c2, "#ffffff", 0.45), hair: alpha(c2, 0.55)
		});
		var extra = look === "riso" ? '<i class="lka-in lka-burst"><b></b></i><i class="lka-in lka-dots"></i>'
			: look === "signal" ? '<i class="lka-in lka-tile"><b></b></i>'
			: look === "aurora" ? '<i class="lka-in lka-glow"></i><i class="lka-orb"></i>'
			: look === "swiss" ? '<i class="lka-in lka-dot"></i>'
			: look === "neon" ? '<i class="lka-in lka-corner a"></i><i class="lka-in lka-corner b"></i>'
			: look === "puffy" ? '<i class="lka-in lka-charm a">' + STAR + '</i><i class="lka-in lka-charm b">' + HEART + '</i><i class="lka-in lka-charm c">' + STAR + "</i>"
			: '<i class="lka-in lka-chev"><b></b></i>';
		box.insertAdjacentHTML("afterbegin", extra);
		var fitCaption = detail && words && tag && (look === "riso" || look === "puffy" || look === "apex");
		function resetCaption() {
			if (tag.textContent !== words) { tag.textContent = words; }
			tag.style.width = tag.style.maxWidth = tag.style.whiteSpace = "";
			tag.style.overflowWrap = tag.style.fontSize = tag.style.marginTop = "";
		}
		function fitClippedCaption(room, height) {
			var originalWidth = tag.offsetWidth, style = getComputedStyle(tag), available = room;
			if (look !== "puffy") {
				// The tape extends from the right of the name on Two-ink, and from the left on Apex.
				var inset = parseFloat(look === "riso" ? style.right : style.left) || 0;
				available = Math.min(room, (room + box.offsetWidth) / 2 - inset);
			}
			if (available <= 0) { return; }
			tag.style.width = "max-content";
			tag.style.maxWidth = available + "px";
			if (c.text && c.sub && tag.scrollWidth > tag.clientWidth + 1) {
				tag.textContent = c.text + "\n" + c.sub;
				tag.style.whiteSpace = "pre-line";
			} else { tag.style.whiteSpace = "normal"; }
			tag.style.overflowWrap = "break-word";
			// Allow for the rise of the rotated tape as it gets wider.
			if (look === "riso") { tag.style.marginTop = Math.max(0, tag.offsetWidth - originalWidth) * 0.08 + "px"; }
			var bottom = (height + box.offsetHeight) / 2 - height * 0.02, fontSize = parseFloat(style.fontSize);
			for (var i = 0; i < 4 && tag.offsetTop + tag.offsetHeight > bottom; i++) {
				fontSize *= 0.84;
				tag.style.fontSize = fontSize + "px";
			}
			if (tag.offsetTop + tag.offsetHeight > bottom) { resetCaption(); }
		}
		// The card is sized here (the template only narrows its own headline), so it always fits the source.
		function fit() {
			var W = root.clientWidth, H = root.clientHeight;
			if (!W || !H) { return; }
			var size = Math.min(c.fontsize, H * SO_ROOM[look]);
			box.style.fontSize = size + "px";
			if (fitCaption) { resetCaption(); }
			var wide = Math.max(box.offsetWidth, tag ? tag.offsetWidth : 0), room = W * 0.84;
			if (wide > room) { box.style.fontSize = (size * room / wide) + "px"; }
			if (fitCaption && tag.scrollWidth > tag.clientWidth + 1) { fitClippedCaption(room, H); }
		}
		fit();
		fontsFit(root, fit);
		window.addEventListener("resize", fit);
		SSO.onCleanup(root, function () { window.removeEventListener("resize", fit); });
	});

	// A bookmarked card from before "Play on" existed borrows its event from the preset with the same words.
	// Only a card in one of these looks may borrow from a set; a stock card keeps the answer it always had.
	(function () {
		var def = SSO.get("shoutout"), borrow = def && def.alertTrigger;
		if (typeof borrow !== "function") { return; }
		def.alertTrigger = function (c) {
			var all = def.presets, out;
			if (/^lk-/.test(c.style || "")) { return borrow.call(def, c); }
			def.presets = all.filter(function (p) { return !p.kit; });
			try { out = borrow.call(def, c); } finally { def.presets = all; }
			return out;
		};
	})();

	// ---------------------------------------------------------------- goal bars
	var MG = [["lk-signal", "Signal slab"], ["lk-aurora", "Aurora glass"], ["lk-riso", "Two-ink print"], ["lk-swiss", "Swiss rule"], ["lk-puffy", "Marshmallow candy bar"], ["lk-apex", "Apex segments"], ["lk-neon", "Neon tube"]];
	var MG_CSS = [
		".mg[class*=lk-] .mg-top{align-items:baseline;text-shadow:none;}.mg[class*=lk-] .mg-top span{white-space:nowrap;}.mg[class*=lk-] .mg-top span:first-child{overflow:hidden;text-overflow:ellipsis;margin-right:.8em;}",
		".mg[class*=lk-] .mg-track{overflow:visible;box-shadow:none;}.mg[class*=lk-] .mg-fill{position:relative;}",

		".mg.lk-puffy{padding:0 .9em;box-sizing:border-box;}",
		".mg.lk-puffy .mg-top{font-weight:700;text-shadow:0 .06em 0 var(--deep),0 .12em .25em rgba(60,20,70,.3);margin-bottom:.3em;}.mg.lk-puffy .mg-top span:first-child{font-size:1.15em;}",
		".mg.lk-puffy .mg-track{height:1.5em;background:var(--track);box-shadow:inset 0 .22em .3em rgba(60,20,70,.22),0 .1em 0 rgba(255,255,255,.5),0 .2em .5em rgba(60,20,70,.25);}",
		".mg.lk-puffy .mg-fill{overflow:hidden;min-width:1.5em;background:linear-gradient(var(--fill2),var(--fill));box-shadow:inset 0 -.2em .14em var(--deep);}",
		".mg.lk-puffy .mg-fill:before{content:'';position:absolute;left:-2em;right:-2em;top:0;bottom:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.3) 0,rgba(255,255,255,.3) .5em,transparent .5em,transparent 1em);animation:lkg-candy 1.6s linear infinite;}",
		".mg.lk-puffy .mg-fill:after{content:'';position:absolute;left:.5em;right:.5em;top:.16em;height:.3em;border-radius:99px;background:linear-gradient(rgba(255,255,255,.7),rgba(255,255,255,0));}",
		"@keyframes lkg-candy{from{transform:translateX(0) skewX(-28deg)}to{transform:translateX(1em) skewX(-28deg)}}",
		".mg.lk-puffy .lkg-charm{position:absolute;top:50%;width:2.3em;height:2.3em;margin:-1.2em 0 0 -1.25em;}.mg.lk-puffy .lkg-charm svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 .1em .1em rgba(60,20,70,.4));animation:lk-bob 3.2s ease-in-out infinite;}",

		".mg.lk-aurora{position:relative;box-sizing:border-box;padding:.6em 1.1em .8em;border-radius:1em;background:var(--glass);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 .4em 1.2em rgba(0,0,0,.3);}",
		".mg.lk-aurora:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;padding:.06em;background:linear-gradient(115deg,var(--fill),var(--fill2) 52%,rgba(255,255,255,.55) 70%,var(--fill));-webkit-mask:linear-gradient(#fff,#fff) content-box,linear-gradient(#fff,#fff);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;}",
		".mg.lk-aurora .mg-top{font-weight:600;margin-bottom:.5em;}.mg.lk-aurora .mg-top span:last-child{font-weight:700;color:var(--fill2);}",
		".mg.lk-aurora .mg-track{height:.5em;background:rgba(255,255,255,.12);}",
		".mg.lk-aurora .mg-fill{min-width:.5em;background:linear-gradient(90deg,var(--fill),var(--fill2));box-shadow:0 0 .7em var(--glow);}",
		".mg.lk-aurora .mg-fill:after{content:'';position:absolute;right:-.35em;top:50%;width:.95em;height:.95em;margin-top:-.475em;border-radius:50%;background:radial-gradient(circle,#ffffff 0,#ffffff 28%,var(--fill2) 34%,transparent 70%);animation:lk-breathe 2.4s ease-in-out infinite;}",

		".mg.lk-apex{padding:0 .5em;box-sizing:border-box;}",
		".mg.lk-apex .mg-top{font-weight:700;font-style:italic;text-transform:uppercase;letter-spacing:.03em;margin-bottom:.22em;text-shadow:0 .05em .2em rgba(0,0,0,.6);}.mg.lk-apex .mg-top span:first-child{font-size:1.25em;line-height:1;}",
		".mg.lk-apex .mg-top span:last-child{padding:.1em 1em .08em;background:var(--fill);color:var(--on);text-shadow:none;clip-path:polygon(.5em 0,100% 0,calc(100% - .5em) 100%,0 100%);}",
		".mg.lk-apex .mg-track{height:1.15em;border-radius:0;background:var(--track);transform:skewX(-14deg);-webkit-mask-image:repeating-linear-gradient(90deg,#000 0,#000 4.4%,transparent 4.4%,transparent 5%);mask-image:repeating-linear-gradient(90deg,#000 0,#000 4.4%,transparent 4.4%,transparent 5%);}",
		".mg.lk-apex .mg-fill{border-radius:0;background:linear-gradient(90deg,var(--fill),var(--fill2));}",

		".mg.lk-signal{background:var(--track);box-shadow:0 .2em .6em rgba(0,0,0,.35);}",
		".mg.lk-signal .mg-top{align-items:stretch;margin:0;font-weight:800;}",
		".mg.lk-signal .mg-top span:first-child{flex:1;margin:0;padding:.5em .9em .46em;text-transform:uppercase;letter-spacing:.03em;}",
		".mg.lk-signal .mg-top span:last-child{flex:none;padding:.5em 1em .46em;background:var(--fill);color:var(--on);font-variant-numeric:tabular-nums;}",
		".mg.lk-signal .mg-track{height:.5em;border-radius:0;background:var(--rule);}",
		".mg.lk-signal .mg-fill{overflow:hidden;border-radius:0;background:linear-gradient(90deg,var(--fill),var(--fill2));}",
		".mg.lk-signal .mg-fill:after{content:'';position:absolute;left:0;top:0;bottom:0;width:30%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);animation:lk-sheen 6s ease-in-out infinite 1s;}",

		".mg.lk-riso{position:relative;isolation:isolate;box-sizing:border-box;width:94%;padding:.5em .8em .66em;transform:rotate(-1deg);}",
		".mg.lk-riso:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;background:var(--track);border:.08em solid var(--inkc);box-shadow:.26em .26em 0 var(--fill);}",
		".mg.lk-riso .mg-top{align-items:center;margin-bottom:.3em;font-weight:800;text-transform:uppercase;}",
		".mg.lk-riso .mg-top span:first-child{font-size:1.2em;line-height:1.15;text-shadow:.04em .04em 0 var(--fill);}",
		".mg.lk-riso .mg-top span:last-child{padding:.3em .8em .26em;background:var(--fill2);color:var(--on2);font-size:.86em;letter-spacing:.04em;box-shadow:.2em .2em 0 var(--inkc);transform:translateY(-.56em) rotate(3deg);}",
		".mg.lk-riso .mg-track{box-sizing:border-box;height:1.05em;border-radius:0;background:var(--trough);border:.08em solid var(--inkc);}",
		".mg.lk-riso .mg-fill{border-radius:0;background:radial-gradient(circle,rgba(255,255,255,.34) 30%,transparent 34%) 0 0/.26em .26em,var(--fill);box-shadow:.08em 0 0 var(--inkc);}",

		".mg.lk-swiss{box-sizing:border-box;padding:.55em .9em .85em;background:var(--track);box-shadow:0 .2em .7em rgba(0,0,0,.3);}",
		".mg.lk-swiss .mg-top{align-items:flex-end;margin-bottom:.5em;}",
		".mg.lk-swiss .mg-top span:first-child{padding-bottom:.16em;font-size:.8em;font-weight:600;opacity:.62;}",
		".mg.lk-swiss .mg-top span:last-child{font-size:1.7em;font-weight:800;letter-spacing:-.045em;line-height:.9;font-variant-numeric:tabular-nums;}",
		".mg.lk-swiss .mg-track{height:.2em;border-radius:0;background:var(--rule);}",
		".mg.lk-swiss .mg-fill{border-radius:0;background:var(--fill);}",
		".mg.lk-swiss .mg-fill:after{content:'';position:absolute;right:-.36em;top:50%;width:.72em;height:.72em;margin-top:-.36em;border-radius:50%;background:var(--fill);}",

		".mg.lk-neon{box-sizing:border-box;padding:0 .7em;}",
		".mg.lk-neon .mg-top{margin-bottom:.34em;}",
		".mg.lk-neon .mg-top span:first-child{font-size:1.2em;font-weight:600;line-height:1.3;text-shadow:0 0 .08em var(--fill),0 0 .3em var(--fill),0 .06em .3em rgba(0,0,0,.6);animation:lk-flick 9s linear infinite;}",
		".mg.lk-neon .mg-top span:last-child{color:var(--tube2);font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:.74em;font-weight:600;letter-spacing:.16em;text-shadow:0 0 .35em var(--fill2),0 0 .9em var(--fill2),0 .06em .3em rgba(0,0,0,.6);}",
		".mg.lk-neon .mg-track{box-sizing:border-box;height:1.05em;padding:.17em;border:.09em solid var(--tube);border-radius:999px;background:var(--glass);box-shadow:0 0 .12em var(--fill),0 0 .5em var(--fill),inset 0 0 .12em var(--fill),inset 0 0 .4em var(--soft);}",
		".mg.lk-neon .mg-fill{min-width:.5em;border-radius:999px;background:var(--tube2);box-shadow:0 0 .3em var(--fill2),0 0 .9em var(--fill2);}"
	].join("");

	extend("manualgoal", "style", MG, MG_CSS, function (root, c, ctx, draw) {
		draw(c);
		var el = root.querySelector(".mg"), track = el && el.querySelector(".mg-track"), bar = track && track.querySelector(".mg-fill");
		if (!bar) { return; }
		var fill = hex(c.fill, "#22c55e"), fill2 = hex(c.fill2, "#a3e635"), bg = hex(c.bg, "#1f2937"), fg = hex(c.fg, "#ffffff"), pct = SSO.clamp(c.current / c.goal, 0, 1);
		track.style.background = ""; bar.style.background = "";
		if (pct <= 0) { bar.style.display = "none"; }
		vars(el, {
			fill: fill, fill2: fill2, track: bg, glass: alpha(bg, 0.72), on: inkOn(fill), on2: inkOn(fill2), glow: alpha(fill2, 0.6), deep: alpha("#000000", 0.34), ac: hex(c.fill2, "#ffd95a"),
			rule: alpha(fg, 0.16), inkc: fg, trough: mix(bg, fg, 0.1), tube: mix(fill, "#ffffff", 0.72), tube2: mix(fill2, "#ffffff", 0.72), soft: alpha(fill, 0.45)
		});
		if (c.style === "lk-puffy") {
			vars(el, { ac: "#ffd95a" });
			track.insertAdjacentHTML("beforeend", '<i class="lkg-charm" style="left:' + SSO.clamp(pct * 100, 2, 98).toFixed(2) + '%">' + STAR + "</i>");
		}
		var base = "min(" + (c.fontsize / 6.4).toFixed(3) + "vw," + (c.fontsize / 1.1).toFixed(3) + "vh)", most = c.style === "lk-riso" ? 0.8 : c.style === "lk-puffy" ? 0.84 : 0.9;
		function fit() {
			var H = root.clientHeight;
			el.style.fontSize = base;
			var tall = el.offsetHeight, px = parseFloat(getComputedStyle(el).fontSize);
			if (H && px && tall > H * most) { el.style.fontSize = (px * H * most / tall) + "px"; }
		}
		fit();
		fontsFit(root, fit);
		window.addEventListener("resize", fit);
		SSO.onCleanup(root, function () { window.removeEventListener("resize", fit); });
	});

	// ---------------------------------------------------------------- scorebugs (info card layouts)
	var SB = [["lk-signal", "Signal scorebug"], ["lk-aurora", "Aurora scorebug"], ["lk-riso", "Two-ink scorebug"], ["lk-swiss", "Swiss scorebug"], ["lk-puffy", "Marshmallow scorebug"], ["lk-apex", "Apex scorebug"], ["lk-neon", "Neon scorebug"]];
	var SB_CSS = [
		".lk-sbw{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;}",
		".lk-sb{display:inline-flex;flex-direction:column;flex:none;min-width:8.6em;line-height:1.1;white-space:nowrap;filter:drop-shadow(0 .08em .16em rgba(0,0,0,.45));}",
		".lk-sb-head{display:flex;align-items:stretch;justify-content:space-between;font-size:.42em;font-weight:800;letter-spacing:.08em;text-transform:uppercase;background:var(--ac);color:var(--ink);}",
		".lk-sb-title{padding:.5em 1.2em .46em 1em;overflow:hidden;text-overflow:ellipsis;}.lk-sb-period{flex:none;padding:.5em 1em .46em;background:var(--fg);color:var(--bg);}",
		".lk-sb-signal .lk-sb-period{color:var(--period-ink);}",
		".lk-sb-rows{background:var(--bg);color:var(--fg);}.lk-sb-rows.rot{display:grid;}.lk-sb-rows.rot .lk-sb-row{grid-area:1/1;opacity:0;transition:opacity .45s;}.lk-sb-rows.rot .lk-sb-row.on{opacity:1;}",
		".lk-sb-row{display:flex;align-items:stretch;}.lk-sb-row+.lk-sb-row{border-top:.04em solid var(--rule);}.lk-sb-rows.rot .lk-sb-row+.lk-sb-row{border-top:0;}",
		".lk-sb-chip{flex:none;align-self:center;width:.34em;height:.34em;margin:0 .32em 0 .5em;border-radius:50%;background:var(--fg);}.lk-sb-row:first-child .lk-sb-chip{background:var(--ac);}",
		".lk-sb-team{flex:1;padding:.13em .9em .13em 0;font-weight:800;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;}",
		".lk-sb-score{flex:none;display:flex;align-items:center;justify-content:center;min-width:1.55em;padding:0 .2em;box-sizing:border-box;font-weight:800;font-variant-numeric:tabular-nums;background:var(--tile);}",
		".lk-sb-row.lead .lk-sb-score{background:var(--ac);color:var(--ink);}",
		".lk-sb-apex{transform:skewX(-10deg);}.lk-sb-apex .lk-sb-head{background:var(--bg);color:var(--fg);letter-spacing:.1em;}.lk-sb-apex .lk-sb-period{background:var(--ac);color:var(--ink);}",
		".lk-sb-apex .lk-sb-rows{margin-top:.07em;}.lk-sb-apex .lk-sb-row+.lk-sb-row{border-top:0;margin-top:.07em;}.lk-sb-apex .lk-sb-rows.rot .lk-sb-row+.lk-sb-row{margin-top:0;}",
		".lk-sb-apex .lk-sb-rows{background:none;}.lk-sb-apex .lk-sb-row{background:var(--bg);}.lk-sb-apex .lk-sb-team{font-weight:700;letter-spacing:.02em;line-height:1;padding-top:.16em;padding-bottom:.1em;}",
		".lk-sb-apex .lk-sb-chip{width:.2em;height:.52em;border-radius:0;margin:0 .34em 0 .42em;}.lk-sb-apex .lk-sb-score{font-weight:700;min-width:1.7em;}",

		".lk-sb-aurora{position:relative;padding:.08em .14em .12em;border-radius:.42em;background:var(--glass);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);filter:none;box-shadow:0 .14em .5em rgba(0,0,0,.35);}",
		".lk-sb-aurora:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;padding:.03em;background:linear-gradient(115deg,var(--ac),var(--ac2) 52%,rgba(255,255,255,.55) 70%,var(--ac));-webkit-mask:linear-gradient(#fff,#fff) content-box,linear-gradient(#fff,#fff);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;}",
		".lk-sb-aurora .lk-sb-head{align-items:center;padding:.5em 0 .3em;background:none;color:var(--fg);font-weight:600;letter-spacing:.1em;}.lk-sb-aurora .lk-sb-title{padding-top:0;padding-bottom:0;opacity:.75;}",
		".lk-sb-aurora .lk-sb-period{margin-right:.8em;padding:.34em 1em .36em;border-radius:999px;background:linear-gradient(90deg,var(--ac),var(--ac2));color:var(--ink);}",
		".lk-sb-aurora .lk-sb-rows{background:none;}.lk-sb-aurora .lk-sb-chip,.lk-sb-aurora .lk-sb-row:first-child .lk-sb-chip{width:.3em;height:.3em;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 0 .2em var(--ac);}",
		".lk-sb-aurora .lk-sb-team{font-weight:600;text-transform:none;}.lk-sb-aurora .lk-sb-score{min-width:1.4em;padding-right:.3em;background:none;font-weight:700;}",
		".lk-sb-aurora .lk-sb-row.lead .lk-sb-score{background:linear-gradient(100deg,var(--ac2),var(--ac));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:var(--ac2);}",

		".lk-sb-riso{position:relative;isolation:isolate;margin-top:.3em;padding:.04em .05em .05em;transform:rotate(-1.5deg);filter:none;}",
		".lk-sb-riso:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;background:var(--bg);border:.045em solid var(--fg);box-shadow:.13em .13em 0 var(--ac);}",
		".lk-sb-riso .lk-sb-head{background:none;color:var(--fg);border-bottom:.1em solid var(--fg);}.lk-sb-riso .lk-sb-title{padding-left:.9em;}",
		".lk-sb-riso .lk-sb-period{position:absolute;right:1em;top:-.9em;padding:.46em 1em .42em;background:var(--ac2);color:var(--ink2);box-shadow:.26em .26em 0 var(--fg);transform:rotate(3deg);}",
		".lk-sb-riso .lk-sb-rows{background:none;}.lk-sb-riso .lk-sb-row+.lk-sb-row{border-top:.045em solid var(--fg);}.lk-sb-riso .lk-sb-rows.rot .lk-sb-row+.lk-sb-row{border-top:0;}.lk-sb-riso .lk-sb-chip{display:none;}",
		".lk-sb-riso .lk-sb-team{padding-left:.36em;text-shadow:.035em .035em 0 var(--ac);}.lk-sb-riso .lk-sb-score{background:none;}.lk-sb-riso .lk-sb-rows.nums .lk-sb-score{border-left:.045em solid var(--fg);}",
		".lk-sb-riso .lk-sb-row.lead .lk-sb-score{background:radial-gradient(circle,rgba(255,255,255,.34) 30%,transparent 34%) 0 0/.13em .13em,var(--ac);color:var(--ink);}",

		".lk-sb-swiss{padding:.08em .36em .06em;background:var(--bg);filter:none;box-shadow:0 .1em .34em rgba(0,0,0,.35);}",
		".lk-sb-swiss .lk-sb-head{background:none;color:var(--fg);font-weight:600;letter-spacing:.01em;text-transform:none;}.lk-sb-swiss .lk-sb-title{padding-left:.06em;opacity:.62;}",
		".lk-sb-swiss .lk-sb-period{padding-right:.06em;background:none;color:var(--ac);font-weight:700;}",
		".lk-sb-swiss .lk-sb-rows{background:none;border-top:.05em solid var(--fg);}.lk-sb-swiss .lk-sb-row+.lk-sb-row{border-top:.025em solid var(--fg);}.lk-sb-swiss .lk-sb-rows.rot .lk-sb-row+.lk-sb-row{border-top:0;}.lk-sb-swiss .lk-sb-chip{display:none;}",
		".lk-sb-swiss .lk-sb-team{text-transform:none;letter-spacing:-.03em;}.lk-sb-swiss .lk-sb-score{justify-content:flex-end;min-width:1.2em;padding:0;background:none;letter-spacing:-.04em;}",
		".lk-sb-swiss .lk-sb-row.lead .lk-sb-score{background:none;color:var(--ac);}",

		".lk-sb-puffy{position:relative;margin-top:.3em;padding:.4em .3em .2em;border-radius:.5em;background:var(--bg);filter:none;box-shadow:inset 0 .06em 0 rgba(255,255,255,.6),inset 0 -.1em .08em var(--deep),0 .1em .26em rgba(60,20,70,.38);}",
		".lk-sb-puffy .lk-sb-head{position:absolute;left:1em;right:1em;top:-1.05em;align-items:center;background:none;font-weight:700;letter-spacing:.03em;text-transform:none;}",
		".lk-sb-puffy .lk-sb-title,.lk-sb-puffy .lk-sb-period{padding:.4em 1.1em .48em;border-radius:999px;box-shadow:inset 0 -.2em 0 rgba(60,20,70,.12),0 .2em .5em rgba(60,20,70,.3);}",
		".lk-sb-puffy .lk-sb-title{background:var(--ac2);color:var(--tagink);}.lk-sb-puffy .lk-sb-title:empty{display:none;}.lk-sb-puffy .lk-sb-period{margin-left:auto;background:var(--ac);color:var(--ink);}",
		".lk-sb-puffy .lk-sb-rows{background:none;}.lk-sb-puffy .lk-sb-row+.lk-sb-row{border-top:.04em solid rgba(255,255,255,.4);}.lk-sb-puffy .lk-sb-rows.rot .lk-sb-row+.lk-sb-row{border-top:0;}.lk-sb-puffy .lk-sb-chip{display:none;}",
		".lk-sb-puffy .lk-sb-team{padding-left:.3em;font-weight:700;text-transform:none;text-shadow:0 .05em 0 var(--deep);}",
		".lk-sb-puffy .lk-sb-score{position:relative;align-self:center;height:1.06em;min-width:1.5em;border-radius:999px;background:var(--ac2);color:var(--tagink);font-weight:700;box-shadow:inset 0 -.08em 0 rgba(60,20,70,.12);}",
		".lk-sb-puffy .lk-sb-row.lead .lk-sb-score{background:var(--ac);color:var(--ink);}",
		".lk-sb-puffy .lk-star{position:absolute;right:-.22em;top:-.24em;width:.56em;height:.56em;--ac:#ffffff;filter:drop-shadow(0 .03em .04em rgba(60,20,70,.42));animation:lk-bob 3.2s ease-in-out infinite;}",

		".lk-sb-neon{padding:.06em .2em .14em;border:.05em solid var(--tube);border-radius:.3em;background:var(--glass);filter:none;box-shadow:0 0 .08em var(--ac),0 0 .3em var(--ac),inset 0 0 .08em var(--ac),inset 0 0 .3em var(--soft);}",
		".lk-sb-neon .lk-sb-head{background:none;color:var(--tube2);font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-weight:600;letter-spacing:.2em;text-shadow:0 0 .35em var(--ac2),0 0 .9em var(--ac2);}",
		".lk-sb-neon .lk-sb-title{padding-left:.7em;}.lk-sb-neon .lk-sb-period{padding-right:.5em;background:none;color:var(--tube);text-shadow:0 0 .35em var(--ac),0 0 .9em var(--ac);}",
		".lk-sb-neon .lk-sb-rows{background:none;}.lk-sb-neon .lk-sb-chip{display:none;}",
		".lk-sb-neon .lk-sb-team{padding-left:.3em;font-weight:600;text-transform:none;line-height:1.25;text-shadow:0 0 .07em var(--ac),0 0 .28em var(--ac);}",
		".lk-sb-neon .lk-sb-score{background:none;color:var(--tube2);font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-weight:700;text-shadow:0 0 .1em var(--ac2),0 0 .3em var(--ac2),0 0 .7em var(--ac2);}",
		".lk-sb-neon .lk-sb-rows.has-lead .lk-sb-score{opacity:.45;text-shadow:none;}.lk-sb-neon .lk-sb-rows.has-lead .lk-sb-row.lead .lk-sb-score{background:none;color:var(--tube2);opacity:1;text-shadow:0 0 .1em var(--ac2),0 0 .3em var(--ac2),0 0 .7em var(--ac2);}"
	].join("");

	(function () {
		var def = extend("infocard", "layout", SB, SB_CSS, function (root, c) {
			SSO.loadFont(c.font);
			var look = c.layout.slice(3), bg = hex(c.bg, "#111827"), fg = hex(c.fg, "#f3f4f6"), ac = hex(c.accent, "#60a5fa"), ac2 = hex(c.accent2, "#22e3c4"), best = -Infinity, lead = -1, tie = false;
			var rows = SSO.lines(c.rows).map(function (l) { var b = l.split("|"); return { name: b[0], val: b.length > 1 ? b.slice(1).join("|") : "" }; });
			var scores = rows.length > 1 && rows.every(function (r) { return /^\s*-?\d+(\.\d+)?\s*$/.test(r.val); });
			rows.forEach(function (r, i) { var n = scores ? parseFloat(r.val) : NaN; if (isNaN(n)) { return; } if (n > best) { best = n; lead = i; tie = false; } else if (n === best) { tie = true; } });
			var wrap = div("lk-sbw"), el = div("lk-sb lk-sb-" + look), rotating = c.mode === "rotate" && rows.length > 1, led = lead >= 0 && !tie;
			el.style.fontFamily = SSO.fontStack(c.font);
			vars(el, {
				bg: alpha(bg, c.bgopacity), "period-ink": bg, fg: fg, ac: ac, ac2: ac2, ink: inkOn(ac), ink2: inkOn(ac2), rule: alpha(fg, 0.14), tile: alpha(fg, 0.12),
				glass: alpha(bg, Math.min(c.bgopacity, look === "neon" ? 0.66 : 0.74)), deep: alpha("#000000", 0.32), tagink: mix(bg, "#3a1040", 0.5),
				tube: mix(ac, "#ffffff", 0.72), tube2: mix(ac2, "#ffffff", 0.72), soft: alpha(ac, 0.45)
			});
			el.innerHTML = (c.title || c.period ? '<div class="lk-sb-head"><span class="lk-sb-title">' + (c.icon ? esc(c.icon) + " " : "") + esc(c.title) + "</span>" + (c.period ? '<span class="lk-sb-period">' + esc(c.period) + "</span>" : "") + "</div>" : "") +
				'<div class="lk-sb-rows' + (rotating ? " rot" : "") + (led ? " has-lead" : "") + (scores ? " nums" : "") + '">' + rows.map(function (r, i) {
					var top = led && i === lead;
					return '<div class="lk-sb-row' + (top ? " lead" : "") + (rotating && !i ? " on" : "") + '"><i class="lk-sb-chip"></i><span class="lk-sb-team">' + esc(r.name) + "</span>" + (r.val !== "" ? '<b class="lk-sb-score">' + esc(r.val) + (top && look === "puffy" ? STAR : "") + "</b>" : "") + "</div>";
				}).join("") + "</div>";
			wrap.appendChild(el);
			root.appendChild(wrap);
			var taped = look === "riso" && el.querySelector(".lk-sb-period") ? [el.querySelector(".lk-sb-title"), el.querySelector(".lk-sb-period")] : null;
			function fit() {
				var W = root.clientWidth, H = root.clientHeight, size = Math.min(c.fontsize * W / 520, H / 3.4);
				el.style.fontSize = size + "px";
				if (taped) { taped[0].style.paddingRight = (taped[1].offsetWidth / (parseFloat(getComputedStyle(taped[0]).fontSize) || 1) + 1.7).toFixed(2) + "em"; }
				var k = Math.min(W * 0.96 / Math.max(1, el.offsetWidth), H * (look === "riso" ? 0.8 : look === "puffy" ? 0.84 : look === "neon" ? 0.9 : 0.94) / Math.max(1, el.offsetHeight));
				if (k < 1) { el.style.fontSize = size * k + "px"; }
			}
			fit();
			fontsFit(root, fit);
			window.addEventListener("resize", fit);
			var timer = 0, shown = 0;
			if (rotating) {
				var list = el.querySelectorAll(".lk-sb-row");
				timer = setInterval(function () { list[shown].classList.remove("on"); shown = (shown + 1) % list.length; list[shown].classList.add("on"); }, Math.max(1, c.hold) * 1000);
			}
			SSO.onCleanup(root, function () { window.removeEventListener("resize", fit); clearInterval(timer); });
		}, function (c) {
			var n = c.mode === "rotate" ? 1 : SSO.lines(c.rows).length;
			return [520, n > 2 ? Math.min(184 + (n - 2) * 60, 600) : 184];
		});
		var period = def && field(def, "period"), layouts = def && field(def, "layout");
		// These looks set their own corners and row rules, so those two stock controls step aside for them.
		if (layouts) {
			var stock = layouts.options.map(function (o) { return o instanceof Array ? o[0] : o; }).filter(function (id) { return ids(SB).indexOf(id) < 0; });
			["radius", "divider"].forEach(function (k) { var f = field(def, k); if (f && !f.show) { f.show = { layout: stock }; } });
		}
		if (period && period.show) { period.show.layout = ["touchline"].concat(ids(SB)); }
		if (def) { addField(def, "accent", { key: "accent2", label: "Second accent", type: "color", group: "Style", default: "22e3c4", show: { layout: ["lk-aurora", "lk-riso", "lk-puffy", "lk-neon"] } }); }
	})();

	// ---------------------------------------------------------------- QR cards
	// The template draws the title, caption and code; we give the card a look and keep the code the biggest thing on it.
	var QR = [["lk-signal", "Signal slab"], ["lk-aurora", "Aurora glass"], ["lk-riso", "Two-ink print"], ["lk-swiss", "Swiss poster"], ["lk-puffy", "Marshmallow"], ["lk-apex", "Apex cut corners"], ["lk-neon", "Neon tubes"]];
	var QR_CSS = [
		".qc[class*=lk-]{flex:none;padding:0;line-height:1.1;}.qc[class*=lk-] .qc-t{margin:0;}.qc[class*=lk-] .qc-c{margin:0;opacity:1;}",
		".qc[class*=lk-] .qc-code{flex:none;box-sizing:content-box;width:var(--qr);height:var(--qr);padding:.45em;}",
		".qc[class*=lk-] .qc-code canvas,.qc[class*=lk-] .qc-code img{width:100%!important;height:100%!important;}",
		".lkq-ico{display:flex;align-items:center;justify-content:center;flex:none;}.lkq-ico .sso-icon{display:block;width:60%;height:60%;margin:0;}",

		".qc.lk-swiss{align-items:stretch;text-align:left;width:calc(var(--qr) + 1.9em);background:var(--card);box-shadow:0 .5em 1.5em rgba(0,0,0,.32);}",
		".qc.lk-swiss .lkq-head{display:flex;align-items:flex-end;justify-content:space-between;padding:.85em .95em .8em;background:var(--ac);color:var(--on);}",
		".qc.lk-swiss .qc-t{display:block;flex:1;min-width:0;font-size:1.36em;font-weight:800;letter-spacing:-.035em;line-height:1.02;overflow-wrap:break-word;}",
		".qc.lk-swiss .lkq-ico{width:1.9em;height:1.9em;margin-left:.6em;background:var(--on);color:var(--ac);}",
		".qc.lk-swiss .lkq-body{display:flex;flex-direction:column;padding:.5em .5em .75em;}.qc.lk-swiss .qc-code{align-self:center;}",
		".qc.lk-swiss .qc-c{margin:.45em .45em 0;padding-top:.65em;border-top:.1em solid var(--ink);font-size:.62em;font-weight:600;color:var(--ink);overflow-wrap:break-word;}",

		".qc.lk-riso{isolation:isolate;align-items:flex-start;text-align:left;box-sizing:border-box;width:calc(var(--qr) + 2.66em);padding:.8em .8em 1em;background:none;transform:rotate(-2deg);}",
		".qc.lk-riso:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;background:var(--card);border:.08em solid var(--ink);box-shadow:.34em .34em 0 var(--ac);}",
		".qc.lk-riso .qc-t{display:block;max-width:100%;box-sizing:border-box;margin-bottom:.36em;font-size:1.5em;font-weight:800;line-height:1;text-transform:uppercase;color:var(--ink);text-shadow:.04em .04em 0 var(--ac);overflow-wrap:break-word;}",
		".qc.lk-riso.has-ico .qc-t{padding-right:1.25em;}",
		".qc.lk-riso .qc-code{border:.08em solid var(--ink);}",
		".qc.lk-riso .qc-c{position:relative;align-self:flex-end;max-width:100%;box-sizing:border-box;margin:1.15em -.25em 0 0;padding:.5em 1.1em .46em;background:var(--ac2);color:var(--on2);font-size:.64em;font-weight:800;letter-spacing:.05em;text-transform:uppercase;box-shadow:.26em .26em 0 var(--ink);transform:rotate(3deg);overflow-wrap:break-word;}",
		".qc.lk-riso .lkq-burst{position:absolute;z-index:1;right:-1.25em;top:-1.3em;width:3.1em;height:3.1em;}",
		".qc.lk-riso .lkq-burst b{position:absolute;left:0;top:0;width:100%;height:100%;background:radial-gradient(circle,rgba(255,255,255,.3) 30%,transparent 34%) 0 0/.2em .2em,var(--ac2);clip-path:" + BURST + ";animation:lk-spin 18s linear infinite;}",
		".qc.lk-riso .lkq-burst .lkq-ico{position:absolute;left:0;top:0;width:100%;height:100%;color:var(--on2);transform:rotate(2deg);}.qc.lk-riso .lkq-burst .sso-icon{width:44%;height:44%;}",
		".qc.lk-riso .lkq-dots{position:absolute;z-index:-2;left:-1.1em;bottom:-.9em;width:4.4em;height:3.2em;background:radial-gradient(circle,var(--ac) 34%,transparent 38%) 0 0/.3em .3em;-webkit-mask-image:linear-gradient(45deg,#000 20%,transparent 80%);mask-image:linear-gradient(45deg,#000 20%,transparent 80%);}",

		".qc.lk-aurora{isolation:isolate;align-items:center;box-sizing:border-box;width:calc(var(--qr) + 3.42em);padding:1em 1.1em 1.05em;border-radius:1.3em;background:var(--glass);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 .6em 1.8em rgba(0,0,0,.4);}",
		".qc.lk-aurora:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;border-radius:inherit;padding:.06em;background:linear-gradient(135deg,var(--ac),var(--ac2) 52%,rgba(255,255,255,.55) 70%,var(--ac));-webkit-mask:linear-gradient(#fff,#fff) content-box,linear-gradient(#fff,#fff);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;}",
		".qc.lk-aurora .qc-t{align-self:flex-start;max-width:100%;margin-bottom:.75em;font-size:1.04em;font-weight:700;text-align:left;}",
		".qc.lk-aurora .lkq-ico{width:1.55em;height:1.55em;margin-right:.5em;border-radius:50%;background:linear-gradient(135deg,var(--ac),var(--ac2));color:#ffffff;}",
		".qc.lk-aurora .lkq-ring{position:relative;flex:none;padding:.16em;border-radius:1em;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 0 1.5em var(--soft);}",
		".qc.lk-aurora .qc-code{border-radius:.86em;}",
		".qc.lk-aurora .qc-c{max-width:100%;margin-top:.95em;font-size:.62em;font-weight:500;letter-spacing:.02em;color:var(--ac2);overflow-wrap:break-word;}",

		".qc.lk-signal{align-items:stretch;text-align:left;width:calc(var(--qr) + 1.9em);background:var(--card);box-shadow:0 .5em 1.5em rgba(0,0,0,.35);}",
		".qc.lk-signal .lkq-head{display:flex;align-items:stretch;}",
		".qc.lk-signal .lkq-ico{width:2.3em;min-height:2.3em;background:var(--ac);color:var(--on);}.qc.lk-signal .lkq-ico b{display:block;width:.5em;height:.5em;border-radius:50%;background:var(--on);}",
		".qc.lk-signal .qc-t{display:block;flex:1;min-width:0;align-self:center;padding:.5em .8em .46em .7em;font-weight:800;line-height:1.08;letter-spacing:.02em;text-transform:uppercase;overflow-wrap:break-word;}",
		".qc.lk-signal .lkq-body{display:flex;justify-content:center;padding:.5em;}",
		".qc.lk-signal .qc-c{padding:.74em 1.3em .7em;background:var(--ac);color:var(--on);font-size:.56em;font-weight:700;letter-spacing:.07em;text-transform:uppercase;overflow-wrap:break-word;}",

		".qc.lk-puffy{isolation:isolate;box-sizing:border-box;width:calc(var(--qr) + 2.5em);padding:1em .8em .9em;border-radius:1.5em;background:var(--card);box-shadow:inset 0 .14em 0 rgba(255,255,255,.6),inset 0 -.24em .2em var(--deep),0 .3em .8em rgba(60,20,70,.35);}",
		".qc.lk-puffy:before{content:'';position:absolute;left:1.6em;right:1.6em;top:.17em;height:.34em;border-radius:999px;background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,0));pointer-events:none;}",
		".qc.lk-puffy .qc-t{display:block;max-width:100%;box-sizing:border-box;margin-bottom:.6em;padding:0 .6em;font-size:1.1em;font-weight:700;text-shadow:0 .05em 0 var(--deep);overflow-wrap:break-word;}",
		".qc.lk-puffy .qc-code{border-radius:1em;box-shadow:inset 0 0 0 .1em rgba(255,255,255,.6),0 .16em .4em rgba(60,20,70,.25);}",
		".qc.lk-puffy .qc-c{max-width:100%;box-sizing:border-box;margin:1.1em 0 -2.5em;padding:.46em 1.3em .54em;border-radius:999px;background:var(--ac2);color:var(--tagink);font-size:.62em;font-weight:700;box-shadow:inset 0 -.2em 0 rgba(60,20,70,.12),0 .22em .5em rgba(60,20,70,.3);overflow-wrap:break-word;}",
		".qc.lk-puffy .lkq-badge{position:absolute;z-index:1;right:-.75em;top:-.75em;width:2.3em;height:2.3em;border-radius:50%;background:var(--ac);color:var(--on);box-shadow:inset 0 -.16em .1em rgba(60,20,70,.16),inset 0 .1em 0 rgba(255,255,255,.7),0 .16em .36em rgba(60,20,70,.32);}",
		".qc.lk-puffy .lkq-badge .lkq-ico{width:100%;height:100%;}.qc.lk-puffy .lkq-badge .sso-icon{width:52%;height:52%;}",
		".qc.lk-puffy .lkq-charm{position:absolute;width:1.9em;height:1.9em;}.qc.lk-puffy .lkq-charm svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 .08em .08em rgba(60,20,70,.4));animation:lk-bob 3.2s ease-in-out infinite;}",
		".qc.lk-puffy .lkq-charm.a{left:-.85em;top:-.8em;}.qc.lk-puffy .lkq-charm.b{right:-.7em;bottom:1.6em;width:1.5em;height:1.5em;}.qc.lk-puffy .lkq-charm.b svg{animation-delay:-1.4s;}",

		".qc.lk-apex{isolation:isolate;align-items:flex-start;text-align:left;box-sizing:border-box;width:calc(var(--qr) + 2.3em);padding:.7em .7em .75em;background:none;}",
		".qc.lk-apex:before{content:'';position:absolute;z-index:-1;left:0;top:0;right:0;bottom:0;background:var(--card);clip-path:polygon(1.2em 0,100% 0,100% calc(100% - 1.2em),calc(100% - 1.2em) 100%,0 100%,0 1.2em);}",
		".qc.lk-apex .qc-t{display:block;max-width:calc(100% + .3em);box-sizing:border-box;margin:.3em 0 .5em -1em;padding:.16em 1.3em .08em .9em;background:var(--ac);color:var(--on);font-size:1.3em;font-weight:700;font-style:italic;line-height:1.02;letter-spacing:.02em;text-transform:uppercase;clip-path:polygon(0 0,100% 0,calc(100% - .5em) 100%,0 100%);overflow-wrap:break-word;}",
		".qc.lk-apex .lkq-ico{position:absolute;right:.5em;top:.55em;width:1.7em;height:1.7em;color:var(--ac);}.qc.lk-apex .lkq-ico .sso-icon{width:80%;height:80%;}.qc.lk-apex.lkq-badged .qc-t{max-width:calc(100% - .34em);}",
		".qc.lk-apex .qc-code{align-self:center;}",
		".qc.lk-apex .lkq-foot{display:flex;align-items:center;align-self:stretch;margin-top:.55em;padding-right:1em;}",
		".qc.lk-apex .qc-c{flex:1;min-width:0;font-size:.62em;font-weight:600;font-style:italic;letter-spacing:.1em;text-transform:uppercase;overflow-wrap:break-word;}",
		".qc.lk-apex .lkq-chev{position:relative;flex:none;width:1.68em;height:.9em;margin-left:.5em;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);mask-image:linear-gradient(90deg,transparent,#000 35%,#000 65%,transparent);}",
		".qc.lk-apex .lkq-chev b{position:absolute;left:0;top:0;bottom:0;width:200%;background:var(--chev) 0 50%/.42em 100% repeat-x;animation:lk-march 1.5s linear infinite;}",

		".qc.lk-neon{box-sizing:border-box;width:calc(var(--qr) + 3.6em);padding:.85em 1em 1em;border:.09em solid var(--tube);border-radius:.9em;background:var(--glass);box-shadow:0 0 .12em var(--ac),0 0 .6em var(--ac),inset 0 0 .12em var(--ac),inset 0 0 .6em var(--soft);}",
		".qc.lk-neon .qc-t{display:block;max-width:100%;margin-bottom:.55em;font-size:1.2em;font-weight:600;line-height:1.3;text-shadow:0 0 .07em var(--ac),0 0 .28em var(--ac);overflow-wrap:break-word;}",
		".qc.lk-neon .lkq-ico{display:inline-flex;width:.9em;height:.9em;margin-right:.32em;vertical-align:-.1em;color:var(--tube);filter:drop-shadow(0 0 .16em var(--ac));}.qc.lk-neon .lkq-ico .sso-icon{width:100%;height:100%;}",
		".qc.lk-neon .lkq-ring{position:relative;flex:none;padding:.22em;}",
		".qc.lk-neon .lkq-ring:before{content:'';position:absolute;left:0;top:0;right:0;bottom:0;box-sizing:border-box;border:.08em solid var(--tube2);border-radius:.7em;box-shadow:0 0 .12em var(--ac2),0 0 .6em var(--ac2),inset 0 0 .3em var(--ac2);pointer-events:none;animation:lk-breathe 4s ease-in-out infinite;}",
		".qc.lk-neon .qc-code{border-radius:.5em;}",
		".qc.lk-neon .qc-c{max-width:100%;margin-top:1.3em;color:var(--tube2);font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:.52em;font-weight:600;letter-spacing:.2em;text-transform:uppercase;text-shadow:0 0 .35em var(--ac2),0 0 .9em var(--ac2);overflow-wrap:break-word;}"
	].join("");

	// How much of the source a card may fill, leaving room for whatever hangs off it.
	var QR_ROOM = { riso: [0.84, 0.86], puffy: [0.8, 0.84], apex: [0.9, 0.95], neon: [0.88, 0.9] };
	(function () {
		var def = extend("qrcard", "style", QR, QR_CSS, function (root, c, ctx, draw) {
			// Let the set render the QR code once at its higher resolution below.
			draw(Object.assign({}, c, { link: "" }));
			var el = root.querySelector(".qc"), box = el && el.querySelector(".qc-code");
			if (!box) { return; }
			var look = c.style.slice(3), bg = hex(c.bg, "#ffffff"), fg = hex(c.fg, "#111111"), ac = hex(c.accent, "#5865f2"), ac2 = hex(c.accent2, "#22e3c4");
			var title = el.querySelector(".qc-t"), cap = el.querySelector(".qc-c"), old = title && title.querySelector(".sso-icon");
			var icon = c.net ? SSO.iconHTML(c.net, "mono") : "", badge = icon ? '<i class="lkq-ico">' + icon + "</i>" : "";
			if (old) { title.removeChild(old); }
			el.style.background = "";
			vars(el, {
				card: bg, ink: fg, ac: ac, ac2: ac2, on: inkOn(ac), on2: inkOn(ac2), glass: alpha(bg, look === "neon" ? 0.66 : 0.74), soft: alpha(ac, 0.5), qr: (c.qrsize / c.fontsize).toFixed(3) + "em",
				deep: alpha("#000000", 0.32), tagink: mix(bg, "#3a1040", 0.5), tube: mix(ac, "#ffffff", 0.72), tube2: mix(ac2, "#ffffff", 0.72), chev: chevrons(ac), hc: ac2
			});
			if (look === "swiss") {
				var body = div("lkq-body");
				el.insertBefore(body, box);
				body.appendChild(box);
				if (cap) { body.appendChild(cap); }
				if (title || badge) {
					var head = div("lkq-head");
					el.insertBefore(head, body);
					if (title) { head.appendChild(title); } else { head.style.justifyContent = "flex-end"; }
					head.insertAdjacentHTML("beforeend", badge);
				}
			} else if (look === "signal") {
				var slab = div("lkq-body");
				el.insertBefore(slab, box);
				slab.appendChild(box);
				if (title) {
					var top = div("lkq-head");
					el.insertBefore(top, slab);
					top.insertAdjacentHTML("beforeend", badge || '<i class="lkq-ico"><b></b></i>');
					top.appendChild(title);
				}
				if (cap) { el.appendChild(cap); }
			} else if (look === "puffy") {
				el.insertAdjacentHTML("afterbegin", '<i class="lkq-charm a">' + STAR + "</i>" + (badge ? '<i class="lkq-badge">' + badge + "</i>" : "") + '<i class="lkq-charm b">' + HEART + "</i>");
				if (cap) { el.appendChild(cap); }
			} else if (look === "apex") {
				if (title && badge) { el.insertAdjacentHTML("afterbegin", badge); el.classList.add("lkq-badged"); }
				var foot = div("lkq-foot");
				el.appendChild(foot);
				if (cap) { foot.appendChild(cap); } else { foot.style.justifyContent = "flex-end"; }
				foot.insertAdjacentHTML("beforeend", '<i class="lkq-chev"><b></b></i>');
			} else if (look === "neon") {
				var tubes = div("lkq-ring");
				el.insertBefore(tubes, box);
				tubes.appendChild(box);
				if (title) { title.insertAdjacentHTML("afterbegin", badge); }
				if (cap) { el.appendChild(cap); }
			} else if (look === "riso") {
				el.insertAdjacentHTML("afterbegin", '<i class="lkq-dots"></i>' + (badge ? '<i class="lkq-burst"><b></b>' + badge + "</i>" : ""));
				if (badge) { el.classList.add("has-ico"); }
				if (cap) { el.appendChild(cap); }
			} else {
				var ring = div("lkq-ring");
				el.insertBefore(ring, box);
				ring.appendChild(box);
				if (title) { title.insertAdjacentHTML("afterbegin", badge); }
				if (cap) { el.appendChild(cap); }
			}
			// The card can be shown smaller than it was made, so the code is drawn with dots to spare.
			if (window.QRCode && c.link) {
				var dots = Math.min(1024, Math.max(512, 2 * c.qrsize));
				new window.QRCode(box, { text: c.link, width: dots, height: dots, colorDark: SSO.color(c.dark), colorLight: "#ffffff", correctLevel: window.QRCode.CorrectLevel.M });
			}
			function fit() {
				var W = root.clientWidth, H = root.clientHeight;
				if (!W || !H) { return; }
				el.style.fontSize = c.fontsize + "px";
				var room = QR_ROOM[look] || [0.95, 0.95], k = Math.min(W * room[0] / el.offsetWidth, H * room[1] / el.offsetHeight);
				if (k < 1) { el.style.fontSize = (c.fontsize * k) + "px"; }
			}
			fit();
			fontsFit(root, fit);
			window.addEventListener("resize", fit);
			SSO.onCleanup(root, function () { window.removeEventListener("resize", fit); });
		});
		if (!def) { return; }
		addField(def, "accent", { key: "accent2", label: "Second accent", type: "color", group: "Style", default: "22e3c4", show: { style: ["lk-aurora", "lk-riso", "lk-puffy", "lk-neon"] } });
	})();

	// ---------------------------------------------------------------- presets (always last)
	// A kit is one look across every template it covers; the gallery lists each kit as a set.
	var KITS = [
		["signal", "Signal", "Signal name bar", "0b1020", "2f6bff"], ["aurora", "Aurora glass", "Aurora glass", "7c5cff", "22e3c4"], ["riso", "Two-ink print", "Two-ink print", "ff4f8b", "2437ff"],
		["swiss", "Swiss", "Swiss side bar", "ffffff", "ff3b30"], ["puffy", "Marshmallow", "Marshmallow", "ff8fc7", "ffd95a"], ["apex", "Apex", "Apex cut corners", "12131a", "ff3d2e"], ["neon", "Neon", "Neon tubes", "ff3ea5", "22e3ff"]
	];
	var kitOf = {};
	SSO.kits = KITS.map(function (k) { kitOf[k[2]] = k[0]; return { id: k[0], name: k[1], colors: ["#" + k[3], "#" + k[4]] }; });
	function add(type, preset) {
		var def = SSO.get(type);
		if (def && type === "frame" && kitOf[preset.name]) { preset.kit = kitOf[preset.name]; }
		if (def) { def.presets.push(preset); }
		return def ? preset : null;
	}
	function pair(frameName, type, label, preset) {
		preset.kit = kitOf[frameName];
		var frames = SSO.get("frame"), made = add(type, preset), frame = null;
		if (!made || !frames) { return; }
		frames.presets.forEach(function (p) { if (p.name === frameName) { frame = p; } });
		if (!frame) { return; }
		if (!frame.companion) { frame.companion = { type: type, name: preset.name, label: label }; }
		preset.companion = { type: "frame", name: frame.name, label: "Matching webcam frame" };
	}

	add("frame", { name: "Signal name bar", thumbnail: "thumbs/frames/look-signal.webp", tags: ["pro", "simple"], values: { style: "lk-signal", color: "2f6bff", color2: "0b1020", width: 6, radius: 6, inset: 10, tag: "Maya Brooks", tagpos: "bottom-left", tagfg: "ffffff", font: "Montserrat", fontsize: 20 } });
	add("frame", { name: "Aurora glass", thumbnail: "thumbs/frames/look-aurora.webp", tags: ["elegant", "cyber"], values: { style: "lk-aurora", color: "7c5cff", color2: "22e3c4", width: 10, radius: 24, inset: 14, tag: "maya.live", tagpos: "bottom-left", tagbg: "0c0e1e", tagfg: "ffffff", font: "Poppins", fontsize: 17 } });
	add("frame", { name: "Two-ink print", thumbnail: "thumbs/frames/look-riso.webp", tags: ["punk", "retro"], values: { style: "lk-riso", color: "ff4f8b", color2: "2437ff", width: 14, radius: 0, inset: 10, tag: "Live & loud", tagpos: "bottom-left", tagbg: "12131a", tagfg: "f6f5f0", font: "Anton", fontsize: 22 } });
	add("frame", { name: "Swiss side bar", thumbnail: "thumbs/frames/look-swiss.webp", tags: ["simple", "pro"], values: { style: "lk-swiss", color: "ff3b30", color2: "ffffff", width: 6, radius: 0, inset: 10, tag: "Maya Brooks", tagpos: "bottom-left", tagfg: "ffffff", font: "Inter", fontsize: 20 } });
	add("frame", { name: "Marshmallow", thumbnail: "thumbs/frames/look-puffy.webp", tags: ["cute", "cozy"], values: { style: "lk-puffy", color: "ff8fc7", color2: "ffd95a", width: 16, radius: 34, inset: 20, tag: "hi chat!", tagpos: "bottom-center", tagbg: "ffffff", tagfg: "d6408a", font: "Fredoka", fontsize: 20 } });
	add("frame", { name: "Apex cut corners", thumbnail: "thumbs/frames/look-apex.webp", tags: ["gaming", "pro"], values: { style: "lk-apex", color: "ff3d2e", color2: "eef0f6", width: 7, radius: 22, inset: 10, tag: "Player one", tagpos: "bottom-left", tagbg: "ff3d2e", tagfg: "12131a", font: "Teko", fontsize: 24 } });
	add("frame", { name: "Neon tubes", thumbnail: "thumbs/frames/look-neon.webp", tags: ["cyber", "retro"], values: { style: "lk-neon", color: "ff3ea5", color2: "22e3ff", width: 7, radius: 22, inset: 16, tag: "after dark", tagpos: "bottom-center", tagfg: "ffffff", font: "Pacifico", fontsize: 20 } });

	pair("Signal name bar", "lowerthird", "Nameplate", { name: "Signal nameplate", thumbnail: "thumbs/gallery/look-signal-nameplate.webp", tags: ["pro", "simple"], values: { style: "lk-signal", name: "Maya Brooks", tagline: "Host  /  Weeknights 8pm", bg: "0b1020", accent: "2f6bff", fg: "ffffff", fg2: "ffffff", font: "Montserrat", fontsize: 46, upper: true, anim: "wipe" } });
	pair("Aurora glass", "lowerthird", "Nameplate", { name: "Aurora glass nameplate", thumbnail: "thumbs/gallery/look-aurora-nameplate.webp", tags: ["elegant", "cyber"], values: { style: "lk-aurora", name: "Maya Brooks", tagline: "Design streams, Tue and Thu", bg: "0c0e1e", accent: "7c5cff", accent2: "22e3c4", fg: "ffffff", fg2: "c9d3ff", font: "Poppins", fontsize: 50, upper: false, anim: "slide" } });
	pair("Two-ink print", "lowerthird", "Nameplate", { name: "Two-ink print nameplate", thumbnail: "thumbs/gallery/look-riso-nameplate.webp", tags: ["punk", "retro"], values: { style: "lk-riso", name: "Maya Brooks", tagline: "Zines, tapes and bad ideas", bg: "f6f5f0", accent: "ff4f8b", accent2: "2437ff", fg: "12131a", fg2: "ffffff", font: "Anton", fontsize: 54, upper: true, anim: "pop" } });
	pair("Swiss side bar", "lowerthird", "Nameplate", { name: "Swiss monogram nameplate", thumbnail: "thumbs/gallery/look-swiss-nameplate.webp", tags: ["simple", "pro"], values: { style: "lk-swiss", name: "Maya Brooks", tagline: "Product design, live every Friday", bg: "ffffff", accent: "ff3b30", fg: "111111", fg2: "50545e", font: "Inter", fontsize: 58, upper: false, anim: "wipe" } });
	pair("Marshmallow", "lowerthird", "Nameplate", { name: "Marshmallow nameplate", thumbnail: "thumbs/gallery/look-puffy-nameplate.webp", tags: ["cute", "cozy"], values: { style: "lk-puffy", name: "Maya Brooks", tagline: "cozy games and snacks", bg: "ff8fc7", accent: "ffd95a", accent2: "ffffff", fg: "ffffff", fg2: "d6408a", font: "Fredoka", fontsize: 50, upper: false, anim: "pop" } });
	pair("Apex cut corners", "lowerthird", "Nameplate", { name: "Apex nameplate", thumbnail: "thumbs/gallery/look-apex-nameplate.webp", tags: ["gaming", "pro"], values: { style: "lk-apex", name: "Maya Brooks", tagline: "Ranked  /  Diamond II", bg: "12131a", accent: "ff3d2e", fg: "ffffff", fg2: "12131a", font: "Teko", fontsize: 62, upper: true, anim: "slide" } });
	pair("Neon tubes", "lowerthird", "Nameplate", { name: "Neon sign nameplate", thumbnail: "thumbs/gallery/look-neon-nameplate.webp", tags: ["cyber", "retro"], values: { style: "lk-neon", name: "Maya Brooks", tagline: "Late night radio", bg: "0a0816", accent: "ff3ea5", accent2: "22e3ff", fg: "ffffff", fg2: "e8fbff", font: "Pacifico", fontsize: 48, upper: false, anim: "pop" } });
	pair("Signal name bar", "countscreen", "Starting Soon screen", { name: "Signal Starting Soon", thumbnail: "thumbs/gallery/look-signal-start.webp", tags: ["pro", "simple"], values: { style: "lk-signal", title: "Starting soon", endtext: "We are live", accent: "2f6bff", fg: "ffffff", backdrop: "plain", c1: "070a14", c2: "141c3a", dim: 0, font: "Montserrat" } });
	pair("Aurora glass", "countscreen", "Starting Soon screen", { name: "Aurora Starting Soon", thumbnail: "thumbs/gallery/look-aurora-start.webp", tags: ["elegant", "cyber"], values: { style: "lk-aurora", title: "Starting soon", endtext: "Here we go", accent: "7c5cff", accent2: "22e3c4", fg: "ffffff", backdrop: "plain", c1: "05061a", c2: "141a40", dim: 0, font: "Poppins" } });
	pair("Two-ink print", "countscreen", "Starting Soon screen", { name: "Two-ink Starting Soon", thumbnail: "thumbs/gallery/look-riso-start.webp", tags: ["punk", "retro"], values: { style: "lk-riso", title: "Starting soon", endtext: "Go time", accent: "ff4f8b", accent2: "2437ff", fg: "12131a", backdrop: "plain", c1: "f6f5f0", c2: "f6f5f0", dim: 0, font: "Anton" } });
	pair("Swiss side bar", "countscreen", "Starting Soon screen", { name: "Swiss Starting Soon", thumbnail: "thumbs/gallery/look-swiss-start.webp", tags: ["simple", "pro"], values: { style: "lk-swiss", title: "Starting in", endtext: "Live now", accent: "ff3b30", fg: "111111", backdrop: "plain", c1: "f2f1ec", c2: "f2f1ec", dim: 0, font: "Inter" } });
	pair("Marshmallow", "countscreen", "Starting Soon screen", { name: "Marshmallow Starting Soon", thumbnail: "thumbs/gallery/look-puffy-start.webp", tags: ["cute", "cozy"], values: { style: "lk-puffy", title: "Starting soon", endtext: "Hi chat!", accent: "ff5fae", accent2: "ffd95a", fg: "ffffff", backdrop: "plain", c1: "ff9fd0", c2: "ffd3ea", dim: 0, font: "Fredoka", urgent: false } });
	pair("Apex cut corners", "countscreen", "Starting Soon screen", { name: "Apex Starting Soon", thumbnail: "thumbs/gallery/look-apex-start.webp", tags: ["gaming", "pro"], values: { style: "lk-apex", title: "Match starts in", endtext: "Go go go", accent: "ff3d2e", fg: "ffffff", backdrop: "plain", c1: "08090d", c2: "1c1e2a", dim: 0, font: "Teko" } });
	pair("Neon tubes", "countscreen", "Starting Soon screen", { name: "Neon Starting Soon", thumbnail: "thumbs/gallery/look-neon-start.webp", tags: ["cyber", "retro"], values: { style: "lk-neon", title: "Starting soon", endtext: "We are open", accent: "ff3ea5", accent2: "22e3ff", fg: "ffffff", backdrop: "plain", c1: "05040c", c2: "1c1030", dim: 0, font: "Righteous" } });
	pair("Aurora glass", "nowplaying", "Now Playing card", { name: "Aurora Now Playing", thumbnail: "thumbs/gallery/look-aurora-nowplaying.webp", tags: ["music", "elegant", "cyber"], values: { style: "lk-aurora", tracks: "Nova Kline - Glass Hours\nSoft Static - Low Tide", label: "Now playing", bg: "0c0e1e", bgopacity: 0.72, fg: "ffffff", accent: "7c5cff", accent2: "22e3c4", font: "Poppins", fontsize: 22 } });
	pair("Neon tubes", "nowplaying", "Now Playing card", { name: "Neon Now Playing", thumbnail: "thumbs/gallery/look-neon-nowplaying.webp", tags: ["music", "cyber", "retro"], values: { style: "lk-neon", tracks: "The Night Shift - Open Late\nPalm Arcade - Slow Dance", label: "On air", bg: "0a0816", bgopacity: 0.62, fg: "ffffff", accent: "ff3ea5", accent2: "22e3ff", font: "Righteous", fontsize: 22 } });
	pair("Swiss side bar", "nowplaying", "Now Playing card", { name: "Swiss Now Playing", thumbnail: "thumbs/gallery/look-swiss-nowplaying.webp", tags: ["music", "simple", "pro"], values: { style: "lk-swiss", tracks: "Anna Reyes - Paper Planes at Noon\nKiosk - Line Seven", label: "Now playing", bg: "ffffff", bgopacity: 1, fg: "111111", accent: "ff3b30", font: "Inter", fontsize: 22 } });
	pair("Two-ink print", "shoutout", "Follower alert", { name: "Two-ink follower sticker", thumbnail: "thumbs/gallery/look-riso-alert.webp", tags: ["punk", "retro"], values: { playon: "follow", text: "New follower", sub: "welcome to the club", style: "lk-riso", rain: "", color: "ff4f8b", color2: "2437ff", font: "Anton", fontsize: 120 } });
	pair("Marshmallow", "shoutout", "Thank-you alert", { name: "Marshmallow thank you", thumbnail: "thumbs/gallery/look-puffy-alert.webp", tags: ["cute", "cozy"], values: { playon: "donation", text: "thank you!", sub: "you made our day", style: "lk-puffy", rain: "hearts", color: "ff8fc7", color2: "ffd95a", font: "Fredoka", fontsize: 120 } });
	pair("Apex cut corners", "shoutout", "Raid alert", { name: "Apex raid alert", thumbnail: "thumbs/gallery/look-apex-alert.webp", tags: ["gaming", "pro"], values: { playon: "raid", text: "Raid incoming", sub: "welcome, raiders", style: "lk-apex", rain: "", color: "ff3d2e", color2: "12131a", font: "Teko", fontsize: 150 } });
	pair("Marshmallow", "manualgoal", "Goal bar", { name: "Marshmallow candy goal", thumbnail: "thumbs/gallery/look-puffy-goal.webp", tags: ["cute", "cozy"], values: { style: "lk-puffy", label: "Sub goal", current: 37, goal: 50, bg: "ffe1f0", fill: "ff5fae", fill2: "ff9fd0", fg: "ffffff", font: "Fredoka", fontsize: 20 } });
	pair("Aurora glass", "manualgoal", "Goal bar", { name: "Aurora glass goal", thumbnail: "thumbs/gallery/look-aurora-goal.webp", tags: ["elegant", "cyber"], values: { style: "lk-aurora", label: "Follower goal", current: 370, goal: 500, bg: "0c0e1e", fill: "7c5cff", fill2: "22e3c4", fg: "ffffff", font: "Poppins", fontsize: 19 } });
	pair("Apex cut corners", "manualgoal", "Goal bar", { name: "Apex segment goal", thumbnail: "thumbs/gallery/look-apex-goal.webp", tags: ["gaming", "pro"], values: { style: "lk-apex", label: "Sub goal", current: 37, goal: 50, bg: "12131a", fill: "ff3d2e", fill2: "ff8a3d", fg: "ffffff", font: "Teko", fontsize: 26 } });
	pair("Signal name bar", "infocard", "Scorebug", { name: "Signal scorebug", thumbnail: "thumbs/gallery/look-signal-scorebug.webp", tags: ["pro", "simple"], values: { layout: "lk-signal", title: "Friday league", period: "2nd half", rows: "North Quay|2\nRovers|1", icon: "", bg: "0b1020", bgopacity: 1, fg: "ffffff", accent: "2f6bff", font: "Montserrat", fontsize: 46 } });
	pair("Apex cut corners", "infocard", "Scorebug", { name: "Apex scorebug", thumbnail: "thumbs/gallery/look-apex-scorebug.webp", tags: ["gaming", "pro"], values: { layout: "lk-apex", title: "Grand final", period: "Map 3", rows: "Night Owls|11\nRedline|9", icon: "", bg: "12131a", bgopacity: 1, fg: "ffffff", accent: "ff3d2e", font: "Teko", fontsize: 48 } });
	pair("Swiss side bar", "qrcard", "QR card", { name: "Swiss QR poster", thumbnail: "thumbs/gallery/look-swiss-qr.webp", tags: ["simple", "pro"], values: { style: "lk-swiss", title: "Join the Discord", caption: "Point your phone camera here", net: "discord", bg: "ffffff", fg: "111111", accent: "ff3b30", dark: "111111", font: "Inter", fontsize: 28, qrsize: 300 } });
	pair("Two-ink print", "qrcard", "QR card", { name: "Two-ink QR sticker", thumbnail: "thumbs/gallery/look-riso-qr.webp", tags: ["punk", "retro"], values: { style: "lk-riso", title: "Get the merch", caption: "Scan to shop", net: "fourthwall", bg: "f6f5f0", fg: "12131a", accent: "ff4f8b", accent2: "2437ff", dark: "12131a", font: "Anton", fontsize: 28, qrsize: 270 } });
	pair("Aurora glass", "qrcard", "QR card", { name: "Aurora QR card", thumbnail: "thumbs/gallery/look-aurora-qr.webp", tags: ["elegant", "cyber"], values: { style: "lk-aurora", title: "Scan for my socials", caption: "Point your phone camera here", net: "linktree", bg: "0c0e1e", fg: "ffffff", accent: "7c5cff", accent2: "22e3c4", dark: "0c0e1e", font: "Poppins", fontsize: 28, qrsize: 290 } });
	pair("Signal name bar", "countscreen", "Be right back screen", { name: "Signal be right back", thumbnail: "thumbs/gallery/look-signal-brb.webp", tags: ["pro", "simple"], values: { title: "Be right back", endtext: "We're back", minutes: 5, style: "lk-signal", accent: "2f6bff", fg: "ffffff", backdrop: "plain", c1: "070a14", c2: "141c3a", dim: 0, font: "Montserrat" } });
	pair("Aurora glass", "countscreen", "Be right back screen", { name: "Aurora be right back", thumbnail: "thumbs/gallery/look-aurora-brb.webp", tags: ["elegant", "cyber"], values: { title: "Be right back", endtext: "And we are back", minutes: 5, style: "lk-aurora", accent: "7c5cff", accent2: "22e3c4", fg: "ffffff", backdrop: "plain", c1: "05061a", c2: "141a40", dim: 0, font: "Poppins" } });
	pair("Two-ink print", "countscreen", "Be right back screen", { name: "Two-ink be right back", thumbnail: "thumbs/gallery/look-riso-brb.webp", tags: ["punk", "retro"], values: { title: "Be right back", endtext: "Back at it", minutes: 5, style: "lk-riso", accent: "ff4f8b", accent2: "2437ff", fg: "12131a", backdrop: "plain", c1: "f6f5f0", c2: "f6f5f0", dim: 0, font: "Anton" } });
	pair("Swiss side bar", "countscreen", "Be right back screen", { name: "Swiss be right back", thumbnail: "thumbs/gallery/look-swiss-brb.webp", tags: ["simple", "pro"], values: { title: "Back in", endtext: "Back now", minutes: 5, style: "lk-swiss", accent: "ff3b30", fg: "111111", backdrop: "plain", c1: "f2f1ec", c2: "f2f1ec", dim: 0, font: "Inter" } });
	pair("Marshmallow", "countscreen", "Be right back screen", { name: "Marshmallow be right back", thumbnail: "thumbs/gallery/look-puffy-brb.webp", tags: ["cute", "cozy"], values: { title: "be right back", endtext: "we're back!", minutes: 5, style: "lk-puffy", accent: "ff5fae", accent2: "ffd95a", fg: "ffffff", backdrop: "plain", c1: "ff9fd0", c2: "ffd3ea", dim: 0, font: "Fredoka", urgent: false } });
	pair("Apex cut corners", "countscreen", "Be right back screen", { name: "Apex be right back", thumbnail: "thumbs/gallery/look-apex-brb.webp", tags: ["gaming", "pro"], values: { title: "Be right back", endtext: "Back in the game", minutes: 5, style: "lk-apex", accent: "ff3d2e", fg: "ffffff", backdrop: "plain", c1: "08090d", c2: "1c1e2a", dim: 0, font: "Teko" } });
	pair("Neon tubes", "countscreen", "Be right back screen", { name: "Neon be right back", thumbnail: "thumbs/gallery/look-neon-brb.webp", tags: ["cyber", "retro"], values: { title: "Be right back", endtext: "Back on air", minutes: 5, style: "lk-neon", accent: "ff3ea5", accent2: "22e3ff", fg: "ffffff", backdrop: "plain", c1: "05040c", c2: "1c1030", dim: 0, font: "Righteous" } });
	pair("Signal name bar", "countscreen", "Ending screen", { name: "Signal stream ending", thumbnail: "thumbs/gallery/look-signal-end.webp", tags: ["pro", "simple"], values: { noclock: true, title: "That's the show", endtext: "Thanks for watching", subtitle: "Back tomorrow at 8pm", style: "lk-signal", accent: "2f6bff", fg: "ffffff", backdrop: "plain", c1: "070a14", c2: "141c3a", dim: 0, font: "Montserrat" } });
	pair("Aurora glass", "countscreen", "Ending screen", { name: "Aurora stream ending", thumbnail: "thumbs/gallery/look-aurora-end.webp", tags: ["elegant", "cyber"], values: { noclock: true, title: "That's a wrap", endtext: "Thanks for watching", subtitle: "See you next stream", style: "lk-aurora", accent: "7c5cff", accent2: "22e3c4", fg: "ffffff", backdrop: "plain", c1: "05061a", c2: "141a40", dim: 0, font: "Poppins" } });
	pair("Two-ink print", "countscreen", "Ending screen", { name: "Two-ink stream ending", thumbnail: "thumbs/gallery/look-riso-end.webp", tags: ["punk", "retro"], values: { noclock: true, title: "That's all", endtext: "Thanks for watching", subtitle: "Same time next week", style: "lk-riso", accent: "ff4f8b", accent2: "2437ff", fg: "12131a", backdrop: "plain", c1: "f6f5f0", c2: "f6f5f0", dim: 0, font: "Anton" } });
	pair("Swiss side bar", "countscreen", "Ending screen", { name: "Swiss stream ending", thumbnail: "thumbs/gallery/look-swiss-end.webp", tags: ["simple", "pro"], values: { noclock: true, title: "End of stream", endtext: "Thanks for watching", subtitle: "Back on Friday", style: "lk-swiss", accent: "ff3b30", fg: "111111", backdrop: "plain", c1: "f2f1ec", c2: "f2f1ec", dim: 0, font: "Inter" } });
	pair("Marshmallow", "countscreen", "Ending screen", { name: "Marshmallow stream ending", thumbnail: "thumbs/gallery/look-puffy-end.webp", tags: ["cute", "cozy"], values: { noclock: true, title: "bye for now", endtext: "thanks for hanging out", subtitle: "see you next time", style: "lk-puffy", accent: "ff5fae", accent2: "ffd95a", fg: "ffffff", backdrop: "plain", c1: "ff9fd0", c2: "ffd3ea", dim: 0, font: "Fredoka", urgent: false } });
	pair("Apex cut corners", "countscreen", "Ending screen", { name: "Apex stream ending", thumbnail: "thumbs/gallery/look-apex-end.webp", tags: ["gaming", "pro"], values: { noclock: true, title: "Stream over", endtext: "GG, thanks for watching", subtitle: "Next match Friday", style: "lk-apex", accent: "ff3d2e", fg: "ffffff", backdrop: "plain", c1: "08090d", c2: "1c1e2a", dim: 0, font: "Teko" } });
	pair("Neon tubes", "countscreen", "Ending screen", { name: "Neon stream ending", thumbnail: "thumbs/gallery/look-neon-end.webp", tags: ["cyber", "retro"], values: { noclock: true, title: "Closing time", endtext: "Thanks for coming", subtitle: "Open again tomorrow", style: "lk-neon", accent: "ff3ea5", accent2: "22e3ff", fg: "ffffff", backdrop: "plain", c1: "05040c", c2: "1c1030", dim: 0, font: "Righteous" } });
	pair("Signal name bar", "nowplaying", "Now Playing card", { name: "Signal Now Playing", thumbnail: "thumbs/gallery/look-signal-nowplaying.webp", tags: ["music", "pro", "simple"], values: { style: "lk-signal", tracks: "Harbour Lights - Night Bulletin\nKiosk - Line Seven", label: "Now playing", bg: "0b1020", bgopacity: 1, fg: "ffffff", accent: "2f6bff", font: "Montserrat", fontsize: 22 } });
	pair("Two-ink print", "nowplaying", "Now Playing card", { name: "Two-ink Now Playing", thumbnail: "thumbs/gallery/look-riso-nowplaying.webp", tags: ["music", "punk", "retro"], values: { style: "lk-riso", tracks: "Bad Ideas - Photocopy Heart\nTape Hiss - Staple Gun", label: "Now playing", bg: "f6f5f0", bgopacity: 1, fg: "12131a", accent: "ff4f8b", accent2: "2437ff", font: "Anton", fontsize: 22 } });
	pair("Marshmallow", "nowplaying", "Now Playing card", { name: "Marshmallow Now Playing", thumbnail: "thumbs/gallery/look-puffy-nowplaying.webp", tags: ["music", "cute", "cozy"], values: { style: "lk-puffy", tracks: "Mochi Club - Strawberry Milk\nSoft Serve - Cloud Nine", label: "now playing", bg: "ff8fc7", bgopacity: 1, fg: "ffffff", accent: "ffd95a", accent2: "ffffff", font: "Fredoka", fontsize: 22 } });
	pair("Apex cut corners", "nowplaying", "Now Playing card", { name: "Apex Now Playing", thumbnail: "thumbs/gallery/look-apex-nowplaying.webp", tags: ["music", "gaming", "pro"], values: { style: "lk-apex", tracks: "Redline - Overtime\nNight Owls - Final Circle", label: "Now playing", bg: "12131a", bgopacity: 1, fg: "ffffff", accent: "ff3d2e", font: "Teko", fontsize: 24 } });
	pair("Signal name bar", "shoutout", "Subscriber alert", { name: "Signal subscriber bulletin", thumbnail: "thumbs/gallery/look-signal-alert.webp", tags: ["pro", "simple"], values: { playon: "subscription", text: "New subscriber", sub: "thanks for backing the show", style: "lk-signal", rain: "", color: "2f6bff", color2: "0b1020", font: "Montserrat", fontsize: 104 } });
	pair("Aurora glass", "shoutout", "Follower alert", { name: "Aurora follower alert", thumbnail: "thumbs/gallery/look-aurora-alert.webp", tags: ["elegant", "cyber"], values: { playon: "follow", text: "New follower", sub: "welcome in", style: "lk-aurora", rain: "", color: "7c5cff", color2: "22e3c4", font: "Poppins", fontsize: 110 } });
	pair("Swiss side bar", "shoutout", "Thank-you alert", { name: "Swiss thank you", thumbnail: "thumbs/gallery/look-swiss-alert.webp", tags: ["simple", "pro"], values: { playon: "donation", text: "Thank you", sub: "Your support keeps this going", style: "lk-swiss", rain: "", color: "ff3b30", color2: "111111", font: "Inter", fontsize: 140 } });
	pair("Neon tubes", "shoutout", "Raid alert", { name: "Neon raid welcome", thumbnail: "thumbs/gallery/look-neon-alert.webp", tags: ["cyber", "retro"], values: { playon: "raid", text: "Welcome raiders", sub: "pull up a seat", style: "lk-neon", rain: "", color: "ff3ea5", color2: "22e3ff", font: "Pacifico", fontsize: 110 } });
	pair("Signal name bar", "manualgoal", "Goal bar", { name: "Signal goal bar", thumbnail: "thumbs/gallery/look-signal-goal.webp", tags: ["pro", "simple"], values: { style: "lk-signal", label: "Sub goal", current: 37, goal: 50, bg: "0b1020", fill: "2f6bff", fill2: "5b8cff", fg: "ffffff", font: "Montserrat", fontsize: 20 } });
	pair("Two-ink print", "manualgoal", "Goal bar", { name: "Two-ink goal bar", thumbnail: "thumbs/gallery/look-riso-goal.webp", tags: ["punk", "retro"], values: { style: "lk-riso", label: "Zine fund", current: 420, goal: 1000, unit: "$", bg: "f6f5f0", fill: "ff4f8b", fill2: "2437ff", fg: "12131a", font: "Anton", fontsize: 20 } });
	pair("Swiss side bar", "manualgoal", "Goal bar", { name: "Swiss goal bar", thumbnail: "thumbs/gallery/look-swiss-goal.webp", tags: ["simple", "pro"], values: { style: "lk-swiss", label: "Follower goal", current: 370, goal: 500, bg: "ffffff", fill: "ff3b30", fill2: "ff3b30", fg: "111111", font: "Inter", fontsize: 20 } });
	pair("Neon tubes", "manualgoal", "Goal bar", { name: "Neon tube goal", thumbnail: "thumbs/gallery/look-neon-goal.webp", tags: ["cyber", "retro"], values: { style: "lk-neon", label: "Sub goal", current: 37, goal: 50, bg: "0a0816", fill: "ff3ea5", fill2: "22e3ff", fg: "ffffff", font: "Pacifico", fontsize: 20 } });
	pair("Aurora glass", "infocard", "Scorebug", { name: "Aurora scorebug", thumbnail: "thumbs/gallery/look-aurora-scorebug.webp", tags: ["elegant", "cyber"], values: { layout: "lk-aurora", title: "Design duel", period: "Round 2", rows: "Maya|3\nJonas|2", icon: "", bg: "0c0e1e", bgopacity: 0.72, fg: "ffffff", accent: "7c5cff", accent2: "22e3c4", font: "Poppins", fontsize: 44 } });
	pair("Two-ink print", "infocard", "Scorebug", { name: "Two-ink scorebug", thumbnail: "thumbs/gallery/look-riso-scorebug.webp", tags: ["punk", "retro"], values: { layout: "lk-riso", title: "Trivia night", period: "Round 4", rows: "Staplers|7\nHole Punch|5", icon: "", bg: "f6f5f0", bgopacity: 1, fg: "12131a", accent: "ff4f8b", accent2: "2437ff", font: "Anton", fontsize: 48 } });
	pair("Swiss side bar", "infocard", "Scorebug", { name: "Swiss scorebug", thumbnail: "thumbs/gallery/look-swiss-scorebug.webp", tags: ["simple", "pro"], values: { layout: "lk-swiss", title: "Friday league", period: "2nd half", rows: "North Quay|2\nRovers|1", icon: "", bg: "ffffff", bgopacity: 1, fg: "111111", accent: "ff3b30", font: "Inter", fontsize: 46 } });
	pair("Marshmallow", "infocard", "Scorebug", { name: "Marshmallow scorebug", thumbnail: "thumbs/gallery/look-puffy-scorebug.webp", tags: ["cute", "cozy"], values: { layout: "lk-puffy", title: "cozy cup", period: "round 3", rows: "Team Mochi|4\nTeam Boba|2", icon: "", bg: "ff8fc7", bgopacity: 1, fg: "ffffff", accent: "ffd95a", accent2: "ffffff", font: "Fredoka", fontsize: 44 } });
	pair("Neon tubes", "infocard", "Scorebug", { name: "Neon scorebug", thumbnail: "thumbs/gallery/look-neon-scorebug.webp", tags: ["cyber", "retro"], values: { layout: "lk-neon", title: "Late league", period: "Set 2", rows: "Night Owls|6\nPalm Arcade|4", icon: "", bg: "0a0816", bgopacity: 0.62, fg: "ffffff", accent: "ff3ea5", accent2: "22e3ff", font: "Pacifico", fontsize: 40 } });
	pair("Signal name bar", "qrcard", "QR card", { name: "Signal QR card", thumbnail: "thumbs/gallery/look-signal-qr.webp", tags: ["pro", "simple"], values: { style: "lk-signal", title: "Join the Discord", caption: "Scan with your phone", net: "discord", bg: "0b1020", fg: "ffffff", accent: "2f6bff", dark: "0b1020", font: "Montserrat", fontsize: 26, qrsize: 290 } });
	pair("Marshmallow", "qrcard", "QR card", { name: "Marshmallow QR card", thumbnail: "thumbs/gallery/look-puffy-qr.webp", tags: ["cute", "cozy"], values: { style: "lk-puffy", title: "buy me a boba", caption: "scan to tip", net: "kofi", bg: "ff8fc7", fg: "ffffff", accent: "ffd95a", accent2: "ffffff", dark: "5a1a45", font: "Fredoka", fontsize: 28, qrsize: 270 } });
	pair("Apex cut corners", "qrcard", "QR card", { name: "Apex QR card", thumbnail: "thumbs/gallery/look-apex-qr.webp", tags: ["gaming", "pro"], values: { style: "lk-apex", title: "Join the squad", caption: "Scan for Discord", net: "discord", bg: "12131a", fg: "ffffff", accent: "ff3d2e", dark: "12131a", font: "Teko", fontsize: 32, qrsize: 280 } });
	pair("Neon tubes", "qrcard", "QR card", { name: "Neon QR card", thumbnail: "thumbs/gallery/look-neon-qr.webp", tags: ["cyber", "retro"], values: { style: "lk-neon", title: "Scan for socials", caption: "Open late", net: "linktree", bg: "0a0816", fg: "ffffff", accent: "ff3ea5", accent2: "22e3ff", dark: "0a0816", font: "Pacifico", fontsize: 26, qrsize: 270 } });
})();
