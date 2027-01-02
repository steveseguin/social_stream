/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Illustrated faces for the Clock. The opening in each drawing is the fixed readout in time.js. */
(function () {
	"use strict";
	var ink = "#532a40";
	function svg(w, h, art) {
		return '<svg class="ck-art" aria-hidden="true" viewBox="0 0 ' + w + ' ' + h + '" fill="none" stroke-linejoin="round" stroke-linecap="round">' + art + '</svg>';
	}
	function use(id, x, y) {
		return '<use href="#' + id + '" x="' + x + '" y="' + y + '"/>';
	}
	function sparkle(x, y, scale, color) {
		return '<path transform="translate(' + x + ' ' + y + ') scale(' + scale + ')" fill="' + color + '" d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10Z"/>';
	}
	function cat() {
		var hearts = "";
		[27, 276, 50, 310, 84].forEach(function (x, i) {
			hearts += '<g transform="translate(' + x + ' ' + (80 + i % 3 * 8) + ')"><path class="ck-heart" style="animation-delay:' + (.4 + i * .25) + 's" fill="var(--ck-a)" stroke="#fff2dd" stroke-width="2" d="M0 8C-27-8-6-18 0-8C6-18 27-8 0 8Z"/></g>';
		});
		return svg(340, 206,
			'<g stroke="' + ink + '" stroke-width="5">' +
			'<clipPath id="ck-tail-edge"><path d="M218 5h120v91H218Z"/></clipPath>' +
			'<g clip-path="url(#ck-tail-edge)"><g class="ck-tail"><path fill="#ffcb78" d="M231 92Q290 86 290 56C286 19 335 26 318 67Q305 100 260 110L231 108Z"/>' +
			'<path stroke-width="7" d="M294 60l20 7m-32 9 14 13"/><path stroke="#fff2bf" stroke-width="4" d="M298 49q0-9 9-9"/></g></g>' +
			'<path fill="#ffd694" d="M87 96Q82 71 117 64H213Q260 68 256 96Z"/>' +
			'<path fill="var(--ck-a)" d="M108 76Q171 53 230 76L221 98H115Z"/>' +
			'<path fill="#fff8e7" d="M109 45Q104-19 148 19Q167 14 189 19Q234-22 231 44C262 98 79 105 109 45Z"/>' +
			'<path fill="#fca449" stroke="none" d="M111 42Q108-14 149 23Q143 39 119 38Z"/>' +
			'<path fill="#624251" stroke="none" d="M179 20Q197 20 201 15Q206 34 193 34Q180 33 179 20Z"/>' +
			'<path fill="#ffb3af" stroke="none" d="M119 29L120 12L136 23ZM206 23L221 12L222 31Z"/>' +
			'<path stroke-width="3" d="M115 54l-18-6m18 12-16 3m125-10 18-6m-18 13 16 3"/>' +
			'<path d="M134 48q6-10 13 0m45 0q7-10 13 0"/><path stroke-width="3" d="M159 56q5 8 11-1q6 9 11 1M168 52h4l-2 3Z"/>' +
			'<g fill="#ffb2ab" stroke="none"><ellipse cx="135" cy="57" rx="9" ry="4"/><ellipse cx="205" cy="57" rx="9" ry="4"/></g>' +
			'<g class="ck-bell"><circle cx="170" cy="85" r="9" fill="#ffcf4c" stroke-width="2"/><path stroke-width="2" d="M163 83h14m-7 5v6"/><path stroke="#fffacc" stroke-width="2" d="M166 81l3-2"/></g>' +
			'<rect x="13" y="98" width="314" height="101" rx="29" stroke-width="10" stroke="' + ink + '"/>' +
			'<rect x="13" y="96" width="314" height="100" rx="29" stroke-width="5" stroke="var(--ck-a)"/>' +
			'<g class="ck-paw"><path fill="#fff8e7" d="M75 104Q54 100 51 70Q42 49 58 42Q66 32 79 41Q94 42 91 61Q82 78 99 91Q97 105 75 104Z"/>' +
			'<g fill="#f39799" stroke="none"><circle cx="59" cy="56" r="4"/><circle cx="69" cy="49" r="4"/><circle cx="80" cy="55" r="4"/><path d="M61 69Q68 50 80 67Q81 76 69 72Q57 76 61 69Z"/></g></g>' +
			'<path fill="#fff8e7" d="M222 99C218 74 269 73 262 98C260 112 225 112 222 99Z"/><path stroke-width="3" d="M235 101v6m13-6v6"/></g>' +
			sparkle(43, 136, 1.35, "var(--ck-a)") + sparkle(295, 155, 1.3, "var(--ck-a)") + sparkle(283, 137, .62, "#ffb743") + hearts);
	}

	function cottage() {
		var wood = "#502528", leaves = "";
		for (var i = 0; i < 2; i++) {
			leaves += '<g transform="' + (i ? 'translate(268 0) scale(-1 1)' : '') + '">' +
				'<path fill="#316457" d="M45 156Q21 143 24 110Q54 116 45 156M47 186Q17 183 9 146Q38 148 47 186M48 219Q6 209 13 177Q38 181 48 219Z"/>' +
				'<path stroke="#9eb451" stroke-width="3" d="M46 218L30 128M40 177L20 156M43 211L24 190"/>' +
				use("ck-bloom", 34, 141) + use("ck-bloom", 33, 210) + use("ck-bloom", 68, 99) +
				'<path d="M79 232v47m11-47v48" stroke="#b67036" stroke-width="3"/>' +
				'<path fill="#bc6930" stroke="' + wood + '" stroke-width="3" d="M84 262C63 266 73 294 84 301C96 291 103 265 84 262Z"/>' +
				'<path stroke="#ffcd72" stroke-width="2" d="M77 272l7 5 8-5m-14 10 6 5 7-5"/></g>';
		}
		return svg(268, 334,
			'<defs><g id="ck-bloom"><path fill="#ffedba" d="M0-6C-6-19-16-4-7 0C-19 8-3 15 0 6C5 16 17 7 7 0C16-9 4-15 0-6Z"/><circle r="4" fill="var(--ck-a)"/></g>' +
			'<clipPath id="ck-hatch"><path d="M96 129V89a38 38 0 0 1 76 0v40Z"/></clipPath></defs>' +
			'<g class="ck-pendulum" stroke="' + wood + '" stroke-width="4"><path fill="#ffca67" d="M129 232h10v65h-10Z"/><circle cx="134" cy="302" r="23" fill="#d99340"/><circle cx="134" cy="302" r="17" fill="#ffdf83" stroke-width="2"/>' +
			sparkle(134, 302, 1, "#fffbe7") + '</g>' + leaves +
			'<path fill="#853f29" fill-rule="evenodd" stroke="' + wood + '" stroke-width="6" d="M44 93L134 22L224 93V222Q214 247 175 241Q134 281 93 241Q54 247 44 222ZM63 142H205Q224 142 224 161V202Q224 221 205 221H63Q44 221 44 202V161Q44 142 63 142Z"/>' +
			'<path stroke="#b36d40" stroke-width="4" d="M58 104v35m14-30v30M84 81v58m126-35v35m-14-30v30M184 81v58"/>' +
			'<path fill="#57202a" stroke="#e5a353" stroke-width="5" d="M94 129V89a40 40 0 0 1 80 0v40Z"/>' +
			'<g clip-path="url(#ck-hatch)"><g class="ck-bird">' +
			'<path fill="#ffd454" d="M102 104Q105 64 135 72Q159 75 154 102L171 95Q169 128 129 129Q100 129 102 104Z"/>' +
			'<path fill="var(--ck-a)" d="M107 86Q121 63 146 78L150 88Q126 81 107 95Z"/>' +
			'<circle cx="118" cy="94" r="4" fill="#311427"/><circle cx="117" cy="93" r="1.3" fill="white"/><ellipse cx="121" cy="104" rx="5" ry="3" fill="#ff9b4d"/>' +
			'<path fill="#ff8c32" d="M109 98l-16 6h16Z"/><path class="ck-beak" fill="#d56129" d="M108 104H94l14 6Z"/><path class="ck-wing" fill="#f89434" d="M132 105Q148 96 162 110Q155 130 132 105Z"/></g>' +
			'<g class="ck-door-l"><path fill="#c57239" d="M94 48h40v82H94Z"/><path stroke="#88422b" stroke-width="3" d="M103 54v73m12-73v73m11-73v73"/></g>' +
			'<g class="ck-door-r"><path fill="#bd6236" d="M134 48h40v82h-40Z"/><path stroke="#88422b" stroke-width="3" d="M142 54v73m11-73v73m10-73v73"/></g></g>' +
			'<path stroke="#ffcc70" stroke-width="7" d="M88 130h92"/><path fill="#f7ce70" class="ck-heart-lock" d="M134 110Q106 88 124 83Q132 82 134 90Q139 78 149 86Q158 94 134 110Z"/>' +
			'<path stroke="' + wood + '" stroke-width="23" d="M18 104L134 15L250 104"/><path stroke="var(--ck-a)" stroke-width="13" d="M18 103L134 14L250 103"/>' +
			'<path stroke="#ffe4a3" stroke-width="3" d="M17 101L134 11L251 101"/><path stroke="#ffbf5a" stroke-width="5" stroke-dasharray="1 11" d="M38 104L134 32L230 104"/>' +
			'<rect x="44" y="142" width="180" height="79" rx="19" stroke="' + wood + '" stroke-width="8"/><rect x="44" y="142" width="180" height="79" rx="19" stroke="#f4ad54" stroke-width="4"/>' +
			'<path stroke="#82ad68" stroke-width="5" d="M95 232q11 11 39 9q31 2 39-9"/>' + use("ck-bloom", 134, 242) + use("ck-bloom", 134, 18) +
			'<g fill="#ffdd83" stroke="#502528" stroke-width="2.5"><path class="ck-note" d="M43 41V18l15 4v7l-9-3v17c0 10-17 11-17 3q0-7 11-5Z"/>' +
			'<path class="ck-note" d="M219 44V24l21-7v21c0 9-15 10-15 3q0-6 10-6V25l-11 4v17c0 9-15 10-15 3q0-6 10-5Z"/></g>');
	}

	function space() {
		var sky = "";
		for (var i = 0; i < 49; i++) {
			var x = 12 + (i * 73 + 17) % 366, y = 12 + (i * 47 + 7) % 146;
			if (x > 136 && y > 20 && y < 150 || x < 32 && y < 21) { continue; }
			sky += i % 6 ? '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 3 * .52 + .5) + '" fill="#dadff9"/>' : sparkle(x, y, .68, "var(--ck-a)");
		}
		return svg(390, 170,
			'<defs><linearGradient id="ck-planet" x2="1" y2="1"><stop stop-color="#f287ba"/><stop offset="1" stop-color="#4739ae"/></linearGradient>' +
			'<radialGradient id="ck-orbit" cx=".35" cy=".48" r=".65"><stop stop-color="#7f4ad6" stop-opacity=".86"/><stop offset="1" stop-color="#272a83" stop-opacity="0"/></radialGradient>' +
			'<radialGradient id="ck-exhaust"><stop stop-color="#ffda54" stop-opacity=".95"/><stop offset="1" stop-color="#ff6446" stop-opacity="0"/></radialGradient></defs>' +
			'<rect width="175" height="170" fill="url(#ck-orbit)"/>' + sky +
			'<g transform="translate(108 37) rotate(-17)"><ellipse rx="36" ry="7" stroke="#a677de" stroke-width="2.5"/><circle r="22" fill="url(#ck-planet)"/><path d="M-14-16Q10-15 18-10M-20-9Q-11-6 6-5" stroke="#ffbfd8" stroke-width="3" opacity=".45"/>' +
			'<path d="M-23-6C-82 10 81 12 23-6" stroke="#eab8fb" stroke-width="5"/></g>' +
			'<path d="M158 26h98m13 0h6m8 0h6m8 0h5m7 0h57M145 143h48m12 0h161" stroke="var(--ck-a)" stroke-width="2" opacity=".65"/>' +
			'<path fill="#302573" d="M0 129Q89 118 151 170H0Z"/><path fill="#7156cf" d="M0 136Q75 121 145 170H0Z"/>' +
			'<path stroke="#a887ff" stroke-width="3" d="M12 137Q49 131 89 145"/><path fill="#413495" d="M0 150Q71 129 136 170H0Z"/>' +
			'<g class="ck-ship"><g transform="translate(51 86) rotate(12)">' +
			'<g class="ck-flame"><ellipse cy="49" rx="26" ry="36" fill="url(#ck-exhaust)"/><path fill="#ff7131" d="M-10 32Q-16 49 0 65Q14 48 10 32Z"/><path fill="#fff296" d="M-6 33Q-7 46 0 52Q9 46 6 33Z"/></g>' +
			'<path fill="#9c99c6" d="M-10 22h20l3 13h-26Z"/><path fill="#ef4d63" d="M-10 2Q-33 2-32 36L-7 21H7L32 36Q32 2 10 2Z"/>' +
			'<path fill="#faf3e7" d="M0-53Q-30-25-14 25H14Q30-25 0-53Z"/><path fill="#bed2eb" d="M0-53Q30-26 14 25H1Q17-20 0-53Z"/>' +
			'<path fill="#ff5564" d="M0-53Q-10-44-14-29H14Q10-44 0-53Z"/><path stroke="#ff5564" stroke-width="6" d="M-14 20h28"/>' +
			'<circle cy="-8" r="12" fill="#263560"/><circle cy="-8" r="8.5" fill="var(--ck-a)"/><path d="M-5-8Q-5-12-1-13" stroke="white" stroke-width="2.3"/></g></g>' +
			'<g class="ck-comet" stroke="#c9f7ff" stroke-width="2"><path d="M90 16l38-16m-78 40 22-9"/>' + sparkle(90,16,.8,"white") + '</g>');
	}

	function arcade() {
		var forest = "";
		for (var i = 0; i < 15; i++) {
			forest += use("ck-tree", i * 26, 142 - (i * 11) % 25);
		}
		return svg(360, 168,
			'<defs><linearGradient id="ck-dusk" x2="0" y2="1"><stop offset=".33" stop-color="#8c47b9" stop-opacity="0"/><stop offset="1" stop-color="#fe9287"/></linearGradient>' +
			'<g id="ck-tree"><path fill="#34367d" d="M0 0h4v-8h4v-8h4v8h4v8h4v8h-20Z"/><path fill="#262358" d="M10-16h2v8h4v8h4v8H10Z"/></g>' +
			'<g id="ck-gold"><path fill="#6e362a" d="M-6-13H6v4h4V9H6v4H-6V9h-4V-9h4Z"/><path fill="var(--ck-a)" d="M-4-11h8v4h4V7H4v4h-8V7h-4V-7h4Z"/><path stroke="#fffdd0" stroke-width="3" d="M-3-5v8"/><path stroke="#e59029" stroke-width="3" d="M3-3v9"/></g></defs>' +
			'<g shape-rendering="crispEdges"><rect width="360" height="168" fill="url(#ck-dusk)"/>' +
			'<path fill="#e7dbff" d="M17 22h4v4h-4zM77 10h4v4h-4zM334 19h4v4h-4zM319 65h4v4h-4zM24 78h4v4h-4zm72 6h4v4h-4zm168 6h4v4h-4Z"/>' +
			'<path fill="#ffc1bc" d="M0 107h12v-6h8v-5h22v5h7v6h25v6H0zM279 99h9v-6h19v-6h8v-6h17v6h8v6h20v11h-81Z"/>' +
			'<path fill="#7251a2" d="M0 112h43v8h14v-10h15v-10h17v9h13v9h19v9h124v-12h14v-9h22v8h14v10h19v-10h19v-10h15v-7h12v48H0Z"/>' +
			forest + '<path fill="#242051" d="M0 128h111v6h108v-6h141v40H0Z"/>' +
			'<path fill="#58d59c" d="M0 138h360v10H0Z"/><path stroke="#dcf47a" stroke-width="4" d="M0 140h360"/>' +
			'<path stroke="#4e437c" stroke-dasharray="10 15" stroke-width="5" d="M0 151h360m-345 10h345"/>' +
			'<g class="ck-loot">' + use("ck-gold", 53, 56) + use("ck-gold", 305, 46) + '</g>' +
			'<g class="ck-prize">' + use("ck-gold", 180, 102) + '</g>' +
			'<g class="ck-sparks" fill="var(--ck-a)"><path d="M155 87h4v4h-4Zm43 0h4v4h-4Zm-58 12h5v5h-5Zm73 0h5v5h-5Z"/><path fill="#fff7bc" d="M150 107h3v4h4v3h-4v4h-3v-4h-4v-3h4Zm56 0h3v4h4v3h-4v4h-3v-4h-4v-3h4Z"/></g>' +
			'<g class="ck-hero" transform="translate(120 138)"><path fill="#ad4733" d="M-15-27h7v6h16v-6h7v21h-4v6h-22v-6h-4Z"/><path fill="#ff914d" d="M-15-27h5v4h5v5H5v-5h5v-4h5v20H-15ZM-15-10h-11v-5h-5V-4h5v4h14Z"/><path fill="#fff1ca" d="M-10-11h8v4h5v-4h12v7H9v4H-5v-4h-5Zm-21-4h6v10h-6Z"/><path fill="#391e43" d="M-5-14h4v5h-4zm13 0h4v5H8zM2-8h4v4H2Z"/></g>' +
			'<path stroke="#e5a5f9" stroke-width="3" d="M1 1h358v166H1Z"/></g>');
	}

	function railway() {
		var wheels = "", steam = "";
		[12, 56, 82, 121, 149, 173].forEach(function (x) {
			wheels += '<g transform="translate(' + x + ' 73)"><g class="ck-wheel">' + use("ck-wheel", 0, 0) + '</g></g>';
		});
		for (var i = 0; i < 6; i++) {
			steam += '<circle class="ck-puff" style="animation-delay:-' + i * .48 + 's" r="9"/>';
		}
		return svg(390, 192,
			'<defs><g id="ck-wheel" stroke="#382329" stroke-width="3"><circle r="9" fill="#d56a43"/><path stroke-width="1.5" d="M0-8V8M-8 0H8"/><circle r="3" fill="#fee8a9"/></g>' +
			'<g id="ck-rivet"><circle r="5" fill="#523527"/><circle r="3" fill="var(--ck-a)"/><path d="M-1 1l2-2" stroke="#593b31"/></g>' +
			'<linearGradient id="ck-sky" x2="0" y2="1"><stop stop-color="#7796ab"/><stop offset="1" stop-color="#ffca83"/></linearGradient>' +
			'<clipPath id="ck-tracks"><rect x="12" y="1" width="366" height="85" rx="14"/></clipPath></defs>' +
			'<g clip-path="url(#ck-tracks)"><path fill="url(#ck-sky)" d="M0 0h390v91H0Z"/><circle cx="314" cy="38" r="22" fill="#fff0b4"/>' +
			'<path fill="#927b76" d="M0 69L62 20L92 50L146 25L218 72L269 40L301 56L366 24L390 46V90H0Z"/><path fill="#fee4ca" d="M36 41l26-21 23 23-22-11-8 7-4-3ZM123 36l23-11 33 21-29-12-10 5Z"/>' +
			'<path fill="#435961" d="M0 43Q71 74 120 65Q211 39 319 71L390 43V91H0Z"/>' +
			'<path fill="#294446" d="M0 84V61L11 53l8 10 10-22 8 20 8-13 9 19 6-9 9 17h250l7-19 7 8 10-24 9 19 7-15 13 13 6-24 17 40v13Z"/>' +
			'<path stroke="#ffd786" stroke-width="2" opacity=".7" d="M281 18h19m23 11h40m-31 6h15M22 16h33"/>' +
			'<g class="ck-train"><g transform="translate(164 28)" fill="#fff1ce">' + steam + '</g>' +
			'<g stroke="#301d27" stroke-width="3"><path fill="#ab432e" d="M4 40h59v30H4zM80 32h49v38H80Z"/><path fill="#ffda8b" d="M9 45h12v14H9Zm18 0h12v14H27zm18 0h12v14H45Zm42-7h13v16H87Zm19 0h14v16h-14Z"/>' +
			'<path fill="#233940" d="M2 40l4-6h56l4 6ZM74 32l4-7h53l5 7ZM129 46h50v23h-50Z"/><path fill="#b05337" d="M158 46V35l-4-5h20l-4 5v11Z"/>' +
			'<path stroke="#e6b871" d="M131 56h45m-29-9v18"/><path fill="#bd482d" d="M0 66H184l9 12h-11v-6H0Z"/><circle cx="181" cy="53" r="5" fill="#ffe996"/>' + wheels + '<path stroke="#eecca1" d="M121 73h52"/></g></g><path stroke="#2b1f2c" stroke-width="4" d="M0 81h390"/></g>' +
			'<g stroke="#402734" stroke-width="4"><rect x="6" y="84" width="378" height="100" rx="11" stroke-width="10"/><rect x="6" y="84" width="378" height="100" rx="11" stroke="var(--ck-a)"/>' +
			'<path stroke="var(--ck-a)" stroke-width="2" d="M26 95h338m-338 78h338"/>' + use("ck-rivet", 19, 97) + use("ck-rivet", 19, 171) + use("ck-rivet", 371, 97) + use("ck-rivet", 371, 171) + '</g>' +
			sparkle(50, 134, 1.25, "var(--ck-a)") + sparkle(340, 134, 1.25, "var(--ck-a)"));
	}

	SSO.clockArt = function (style) {
		if (style === "cat") { return cat(); }
		if (style === "cottage") { return cottage(); }
		if (style === "space") { return space(); }
		if (style === "arcade") { return arcade(); }
		if (style === "railway") { return railway(); }
		return "";
	};

	SSO.addStyle([
		".ck-cat .ck-face{top:96px;bottom:10px;left:13px;right:13px;border-radius:29px;}",
		".ck-cat .ck-fit{left:16%;right:16%;top:10%;bottom:9%;}",
		".ck-cat .tm-sub,.ck-space .tm-sub,.ck-railway .tm-sub{font-weight:600;letter-spacing:.16em;opacity:1;}",
		".ck-cat .tm-sub{font-size:.25em;}",
		".ck-paw{transform-origin:80px 98px;}.ck-heart,.ck-comet,.ck-note,.ck-sparks{opacity:0;}",
		".ck-tail{transform-origin:246px 95px;}.ck-bell{transform-origin:170px 76px;}",
		".ck-cottage .ck-face{top:142px;bottom:113px;left:44px;right:44px;border-radius:19px;}",
		".ck-cottage .ck-fit{left:8%;right:8%;top:9%;bottom:9%;}",
		".ck-cottage .tm-sub{font-size:.34em;font-weight:600;margin-top:.15em;}",
		".ck-pendulum{transform-origin:134px 206px;animation:ck-swing .95s ease-in-out infinite alternate;}",
		".ck-door-l{transform-origin:96px 88px;}.ck-door-r{transform-origin:172px 88px;}",
		".ck-bird{transform-origin:134px 130px;}.ck-wing{transform-origin:132px 105px;}",
		".ck-beak{transform-origin:108px 104px;}",
		".ck-space .ck-fit{left:37%;right:6%;top:19%;bottom:19%;}",
		".ck-space .tm-sub,.ck-railway .tm-sub{color:var(--ck-a);}",
		".ck-space .tm-sub{margin-top:1em;}",
		".ck-flame{transform-origin:0 32px;animation:ck-burn .47s ease-in-out infinite alternate;}",
		".ck-arcade .ck-fit{top:6%;bottom:53%;left:19%;right:19%;}",
		".ck-arcade .tm-sub{font-size:.39em;opacity:1;margin-top:.74em;}",
		".ck-prize{transform-origin:180px 102px;}",
		".ck-sparks{transform-origin:180px 102px;}",
		".ck-railway .ck-face{top:84px;bottom:8px;left:6px;right:6px;border-radius:11px;}",
		".ck-railway .ck-fit{left:16%;right:16%;top:16%;bottom:16%;}",
		".ck-train{transform:translateX(89px);}.ck-puff{animation:ck-steam 2.88s linear infinite;}",
		"@media(prefers-reduced-motion:no-preference){",
		".ck-strike .ck-paw{animation:ck-wave .78s ease-in-out 4;}",
		".ck-strike .ck-tail{animation:ck-wag 1.04s ease-in-out 3;}",
		".ck-strike .ck-bell{animation:ck-wag .78s ease-in-out 4;}",
		".ck-strike .ck-heart{animation:ck-love 1.8s ease-out both;}",
		".ck-strike .ck-door-l,.ck-strike .ck-door-r{animation:ck-open 4s ease-in-out both;}",
		".ck-strike .ck-heart-lock{animation:ck-lock 4s both;}",
		".ck-strike .ck-bird{animation:ck-peek 4s ease-in-out both;}",
		".ck-strike .ck-wing{animation:ck-flap .45s ease-in-out .65s 6;}",
		".ck-strike .ck-beak{animation:ck-call 1.06s ease-in-out .55s 3;}",
		".ck-strike .ck-note{animation:ck-song 1.06s ease-out .63s 3;}.ck-strike .ck-note+.ck-note{animation-delay:.85s;}",
		".ck-strike .ck-ship{animation:ck-launch 4s both;}",
		".ck-strike .ck-comet{animation:ck-fly 1.3s linear 1.25s both;}",
		".ck-strike .ck-hero{animation:ck-jump 3s steps(28) both;}",
		".ck-strike .ck-prize{animation:ck-coin 3s steps(28) both;}",
		".ck-strike .ck-sparks{animation:ck-burst .62s steps(9) 1s both;}",
		".ck-strike .ck-loot{animation:ck-bonus 3s steps(28) both;}",
		".ck-strike .ck-train{animation:ck-depart 4.7s linear both;}",
		".ck-strike .ck-wheel{animation:ck-roll 4.7s linear both;}",
		"}",
		"@media(prefers-reduced-motion:reduce){.ck-pendulum,.ck-flame{animation:none;}.ck-puff{display:none;}}",
		"@keyframes ck-wave{0%,100%{transform:rotate(0)}30%{transform:rotate(-30deg)}72%{transform:rotate(24deg)}}",
		"@keyframes ck-wag{0%,100%{transform:rotate(0)}25%{transform:rotate(-12deg)}75%{transform:rotate(9deg)}}",
		"@keyframes ck-love{0%{transform:translate(0,0) scale(.3);opacity:0}25%,70%{opacity:1}100%{transform:translate(5px,-61px) scale(1.25);opacity:0}}",
		"@keyframes ck-swing{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}",
		"@keyframes ck-open{0%,100%{transform:scaleX(1)}16%,84%{transform:scaleX(.05)}}",
		"@keyframes ck-lock{0%,100%{opacity:1}4%,95%{opacity:0}}",
		"@keyframes ck-peek{0%,8%,94%,100%{transform:translateY(55px)}21%,48%,75%{transform:translateY(-7px)}32%,61%,81%{transform:translateY(3px)}}",
		"@keyframes ck-flap{50%{transform:rotate(-48deg)}}",
		"@keyframes ck-call{20%,43%{transform:rotate(-25deg)}0%,59%,100%{transform:rotate(0)}}",
		"@keyframes ck-song{0%{opacity:0;transform:translateY(13px)}24%,65%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}",
		"@keyframes ck-burn{from{transform:scaleY(.63)}to{transform:scaleY(1.09)}}",
		"@keyframes ck-launch{0%,100%{transform:none}10%{transform:translate(-4px,12px);animation-timing-function:ease-in}35%{transform:translate(31px,-165px);opacity:1}36%,52%{opacity:0}53%{transform:translate(-35px,155px);opacity:1;animation-timing-function:ease-out}86%{transform:translate(3px,-10px)}}",
		"@keyframes ck-fly{0%{opacity:0;transform:translate(42px,0)}25%,72%{opacity:1}100%{opacity:0;transform:translate(-116px,52px)}}",
		"@keyframes ck-jump{0%,100%{transform:translate(120px,138px)}15%{transform:translate(134px,138px)}26%{transform:translate(157px,117px)}33%{transform:translate(172px,112px)}41%{transform:translate(185px,116px)}52%{transform:translate(200px,138px)}62%{transform:translate(226px,138px)}62.01%{transform:translate(226px,138px) scaleX(-1)}96%{transform:translate(120px,138px) scaleX(-1)}96.01%{transform:translate(120px,138px)}}",
		"@keyframes ck-coin{0%,27%,100%{opacity:1;transform:none}39%{opacity:1;transform:translateY(-9px) scaleX(.13)}47%,89%{opacity:0;transform:translateY(-9px) scale(.5)}90%{opacity:0;transform:scale(.25)}}",
		"@keyframes ck-burst{0%{opacity:0;transform:scale(.45)}24%,62%{opacity:1}100%{opacity:0;transform:scale(1.36)}}",
		"@keyframes ck-bonus{0%,29%,64%,100%{transform:none}44%{transform:translateY(-23px)}}",
		"@keyframes ck-steam{0%{transform:scale(.45);opacity:.9}28%{transform:translate(-13px,-11px) scale(1.12);opacity:.88}70%{transform:translate(-46px,-13px) scale(1.3);opacity:.55}100%{transform:translate(-72px,-14px) scale(1.4);opacity:0}}",
		"@keyframes ck-depart{0%{transform:translateX(89px);animation-timing-function:ease-in}49.99%{transform:translateX(386px)}50%{transform:translateX(-208px);animation-timing-function:ease-out}100%{transform:translateX(89px)}}",
		"@keyframes ck-roll{0%{transform:rotate(0);animation-timing-function:ease-in}50%{transform:rotate(5.25turn);animation-timing-function:ease-out}100%{transform:rotate(10.5turn)}}"
	].join("\n"), "sso-clock-art");
})();
