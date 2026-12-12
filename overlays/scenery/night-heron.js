/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	SSO.paintHeronMarsh = function (host, c) {
		host.style.setProperty("--sky", SSO.color(c.c1));
		host.style.setProperty("--lake", SSO.color(c.c2));
		host.style.setProperty("--moon", SSO.color(c.c3));
		host.style.setProperty("--wind", (6 / c.speed) + "s");
		host.style.setProperty("--hunt", (31 / c.speed) + "s");
		host.innerHTML = `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMid slice" width="100%" height="100%" aria-hidden="true">
			<defs>
				<linearGradient id="nh-sky" x2="0" y2="1"><stop stop-color="var(--sky)"/><stop offset=".55" stop-color="#536f72"/><stop offset="1" stop-color="#baac89"/></linearGradient>
				<linearGradient id="nh-water" x2=".16" y2="1"><stop stop-color="#91aca0"/><stop offset=".33" stop-color="var(--lake)"/><stop offset="1" stop-color="#193c40"/></linearGradient>
				<linearGradient id="nh-wing" x2="1" y2=".8"><stop stop-color="#9bb3ae"/><stop offset=".52" stop-color="#728e8c"/><stop offset="1" stop-color="#475d62"/></linearGradient>
				<linearGradient id="nh-shade"><stop stop-color="#142e32" stop-opacity=".58"/><stop offset=".6" stop-color="#142e32" stop-opacity="0"/></linearGradient>
				<pattern id="nh-paper" width="9" height="11" patternUnits="userSpaceOnUse"><path d="m1 3 2-.6m2 5 1-.5" stroke="#f2deae" stroke-width="1" opacity=".19"/></pattern>
				<g id="nh-pine" fill="currentColor"><path d="m0 0-8 18 5-2-13 16 8-2-18 19 14-4-19 18 24-6-1 8h13l-1-9 19 5-15-16 12 4-18-19 9 3-13-17 7 3Z"/></g>
				<g id="nh-reeds" fill="currentColor">
					<path d="M0 0q-6-83-42-130 39 34 52 107 6-116 43-163-26 62-29 144 27-68 72-93-39 40-58 107 33-41 72-49Q63-57 44-9L32 0ZM7-7q-31-52-67-67 36 4 63 38-19-81-49-111 41 31 57 96z"/>
					<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M-3 0q-7-103-35-159m52 157q7-133 45-193M31-3q17-97 66-141"/></g>
					<g fill="#aa9466"><rect x="-40" y="-179" width="7" height="29" rx="3.5" transform="rotate(-20 -37 -158)"/><rect x="57" y="-215" width="7" height="30" rx="3.5" transform="rotate(26 60 -192)"/><rect x="94" y="-157" width="6" height="23" rx="3" transform="rotate(45 97 -144)"/></g>
				</g>
			</defs>
			<path fill="url(#nh-sky)" d="M0 0h1600v900H0z"/>
			<circle cx="1234" cy="270" r="173" fill="none" stroke="#b8bd9b" stroke-width="1.5" opacity=".6"/>
			<circle cx="1234" cy="270" r="159" fill="var(--moon)"/>
			<g fill="#c3b48b" opacity=".34"><path d="M1194 129q48-17 76-2-47-5-70 13zm88 12q44 6 64 38l-28-16zm-170 134q18 16 18 40l-13-12zm135 103q47 7 82-17-18 26-60 31z"/><circle cx="1266" cy="160" r="7"/><circle cx="1292" cy="168" r="3"/></g>
			<g fill="#e1d3af" opacity=".7" class="nh-stars"></g>
			<g fill="none" stroke="#465c5d" stroke-width="2.6" stroke-linecap="round"><path d="M985 203q11-1 17 5 9-8 20-8m-88 30q9-1 13 3 6-6 14-6m77-44q7 0 11 4 7-5 14-4"/></g>
			<path d="M0 465q88-52 164-27 73-8 166-57 74-38 143-23 86 22 161 63 58 30 142 11 98-28 176-4 88 32 171-6 119-61 196-34 84 34 155 17 64-24 126-19v151H0z" fill="#84918a"/>
			<path d="M0 413q99-24 200 25 111 60 202 47 111-15 182-4 116 21 199 2 82-18 157-11 86 15 160-4 119-30 230-15 127 18 270-20v98H0z" fill="#587772"/>
			<g class="nh-forest"></g>
			<path d="M0 494q106-12 209 15 114 35 266 25 149-14 308-4 126 7 240-7 124-15 239-5 177 8 338-35v87H0z" fill="#395c58"/>
			<path d="M0 521q103 15 201 42 169-18 366-13 264-14 460-8 302-4 573-36v394H0z" fill="url(#nh-water)"/>
			<g class="nh-glints" fill="#ded1aa"></g>
			<path d="M0 549q154 25 276 35l-155 4 213 21-126 2 198 21-98 5-308-19z" fill="#2d5451"/>
			<path d="M1600 547q-76 5-128 26l56-3-140 25 92-6-66 19 186-15z" fill="#41645b"/>
			<g fill="none" stroke="#b1b99f" stroke-width="2"><path d="M1030 727q80 10 193 0m-222 15q127 16 233-2m-204 13q49 4 77 2" opacity=".75"/></g>
			<!-- The neck hinges behind the shoulder. Both legs stay planted during a strike. -->
			<g transform="translate(1065 365) scale(1.15)">
				<path d="m-5 180 19 53-8 72 21 4m-21-4-19 9m19-12-24 4m58-128 17 55 33 48 17-3m-17 3-4 12m4-12-16 5" fill="none" stroke="#414e44" stroke-width="7" stroke-linejoin="round"/>
				<path d="m-4 181 19 52-8 69m31-119 17 51 32 45" fill="none" stroke="#c7b380" stroke-width="3"/>
				<g class="nh-neck">
					<path d="M19 170q52-20 58-62 3-21-19-38-28-23-23-49 4-25 32-39 27-14 61 0l16 15-11 14-22 6q-30-6-37 6-7 10 15 24 42 26 40 63-4 56-73 85z" fill="#e5dfc4" stroke="#344f50" stroke-width="2.4"/>
					<path d="M45 27q-4-25 27-40 30-17 57-1l11 10-25-5-26 1-26 15z" fill="#2a4045"/>
					<path d="M53 5Q21 9-8 31 17 1 62-7zm17-12Q36-13 11-3q29-20 67-15z" fill="#314749"/>
					<path d="M139-6 228 15l-91-8-14 3 5-13z" fill="#c7a368" stroke="#4a5247" stroke-width="1.5"/>
					<path d="m137 0 85 14-86-8z" fill="#766e50"/><path d="M73 19q12-9 31-4m-39 18q3 10 17 18m29 21q9 21 0 40-8 19-28 34" fill="none" stroke="#a3afa0" stroke-width="3"/>
					<circle cx="122" cy="-1" r="5.4" fill="#ceae6e"/><circle cx="123" cy="-1" r="2.7" fill="#172b30"/>
				</g>
				<path d="M-126 190q39-25 65-66 22-35 62-41 39-4 70 30l12 18q5 44-37 66-29 13-53 1-33 3-56-3l-70 11 25-19z" fill="#d6d7bf" stroke="#3a5454" stroke-width="2"/>
				<path d="M-125 194q44-38 67-73 31-44 70-35 33 6 52 36-29-12-49 0-30 18-65 43z" fill="url(#nh-wing)"/>
				<path d="M-123 201q59-31 95-61 35-29 78-21-30 2-57 24l-55 41zm30-3q39-21 70-46 36-30 75-27-29 7-49 26l-47 32zm37-5q54-34 74-50 20-14 39-13-17 8-35 23l-42 31z" fill="#475f65"/>
				<path d="M-61 141q36-48 72-41m-58 46q31-34 56-39m-32 28q25-23 44-23m16 55q21-11 29-30" fill="none" stroke="#c0caba" stroke-width="2.5" stroke-linecap="round"/>
			</g>
			<g class="nh-splash" fill="none" stroke="#ddd9b3" stroke-width="3"><ellipse cx="1286" cy="721" rx="49" ry="5"/><path d="m1276 715-8-9m22 9 9-10"/></g>
			<path d="M0 720q122-9 218 39 63 30 190 45-96-2-145 4 91 11 174 32L0 852z" fill="#294c47"/>
			<g class="nh-banks"></g>
			<path d="M0 791q86 4 185 48 95 42 238 44l107 17H0zm1600-62q-102 25-146 61-88 14-133 47 122-30 152-19-70 29-121 59l-88 23h336z" fill="#193935"/>
			<path d="M0 0h1600v900H0z" fill="url(#nh-shade)"/><path d="M0 0h1600v900H0z" fill="url(#nh-paper)" opacity=".49"/>
		</svg>`;
		var svg = host.firstChild;
		function put(layer, markup) { svg.querySelector(layer).innerHTML = markup.join(""); }
		var stars = [], trees = [], treeline = [], glints = [], banks = [];
		function noise(i) { var v = Math.sin(i * 79.31 + 7.8) * 4321.56; return v - Math.floor(v); }
		for (var i = 0; i < 54; i++) {
			var x = Math.round(noise(i) * 1600), y = Math.round(25 + noise(i + 56) * 270);
			if (Math.pow(x - 1234, 2) + Math.pow(y - 270, 2) > 29584) stars.push('<circle cx="' + x + '" cy="' + y + '" r="' + (i % 5 ? 1 : 2) + '"/>');
		}
		for (var j = 0; j < 100; j++) {
			var tx = j * 16 + 4 * noise(j), ty = 510 + 20 * Math.sin(j / 27) - 43 * Math.pow(Math.cos(j / 34), 6);
			var height = .23 + .55 * noise(j + 24);
			treeline.push(tx + "," + (ty - 1));
			trees.push('<use href="#nh-pine" color="#476961" transform="translate(' + tx + ' ' + (ty - 52 * height) + ') scale(' + height + ')"/>');
		}
		for (var k = 0; k < 115; k++) {
			var wy = 542 + noise(k + 16) * 321, wx = 1235 + (noise(k + 88) - .5) * (200 + (wy - 542) * 1.1);
			if (k % 3 === 0) wx = noise(k) * 1600;
			var width = 8 + noise(k + 39) * (11 + (wy - 510) * .12);
			glints.push('<path opacity="' + (.14 + noise(k + 64) * .33) + '" d="M' + wx + ' ' + wy + 'q' + width + ' -2 ' + width * 1.6 + ' 0l-' + width * .93 + ' 2z"/>');
		}
		[[0,823,1.35], [74,823,.83], [151,840,.67], [210,854,.43], [320,876,.38], [1363,848,.48], [1435,818,.84], [1500,795,.96], [1574,790,1.22]].forEach(function (v,i) {
			banks.push('<g transform="translate(' + v[0] + ' ' + v[1] + ') scale(' + v[2] + ')"><g class="nh-wind" style="animation-delay:-' + (i % 4) + 's"><use href="#nh-reeds" color="' + (i % 2 ? "#36594b" : "#294b43") + '"/></g></g>');
		});
		put(".nh-stars", stars);
		trees.push('<polygon points="0,565 0,468 ' + treeline.join(" ") + ' 1600,470 1600,565" fill="#476961"/>');
		put(".nh-forest", trees);
		put(".nh-glints", glints);
		put(".nh-banks", banks);
	};
})();
