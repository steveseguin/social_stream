/* Transparent layers use the same 1600 x 900 coordinates as the room photographs. */
(function () {
	"use strict";

	function clip(id, outline, contents) {
		return '<defs><clipPath id="' + id + '"><path d="' + outline + '" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#' + id + ')">' + contents + '</g>';
	}

	// A few slow trails on the glass, with the window frames and furnishings in front.
	function rain(outline, x, y, width, height) {
		var drops = "";
		for (var i = 0; i < 58; i++) {
			var px = x + width * ((i * .618034 + .03) % 1);
			var py = y + height * ((i * .414214 + .07) % 1);
			var travel = 21 + i % 8 * 7, duration = 3.4 + i % 9 * .36;
			drops += '<g><animateTransform attributeName="transform" type="translate" from="0 0" to="-4 ' + travel + '" dur="' + duration + 's" begin="-' + (i * .73) + 's" repeatCount="indefinite"/>' +
				'<animate attributeName="opacity" values="0;.6;.65;0" dur="' + duration + 's" begin="-' + (i * .73) + 's" repeatCount="indefinite"/>' +
				'<path d="M' + px + ' ' + py + ' l1.1 -' + (5 + i % 8) + '" stroke="#daedff" stroke-width="1.25" stroke-linecap="round"/>' +
				'<circle cx="' + px + '" cy="' + py + '" r="1.4" fill="#c5deef"/></g>';
		}
		return clip("rain-glass", outline, drops);
	}

	function glow(x, y, rx, ry, color, peak, duration) {
		var id = "lamp-" + x + "-" + y;
		return '<defs><radialGradient id="' + id + '"><stop stop-color="' + color + '"/><stop offset=".4" stop-color="' + color + '" stop-opacity=".45"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient></defs>' +
			'<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + id + ')">' +
			'<animate attributeName="opacity" values="0;' + peak * .55 + ';' + peak * .3 + ';' + peak + ';' + peak * .7 + ';0" dur="' + duration + 's" repeatCount="indefinite"/></ellipse>';
	}

	function screen(id, outline, x, y, w, h, color) {
		var band = id + "-band";
		return '<defs><linearGradient id="' + band + '" x2="0" y2="1"><stop stop-color="' + color + '" stop-opacity="0"/><stop offset=".65" stop-color="' + color + '" stop-opacity=".22"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
			clip(id, outline, '<path d="' + outline + '" fill="' + color + '"><animate attributeName="opacity" values=".015;.085;.025;.065;.015" dur="4.7s" repeatCount="indefinite"/></path>' +
				'<rect x="' + x + '" y="' + (y - h / 4) + '" width="' + w + '" height="' + h / 4 + '" fill="url(#' + band + ')"><animateTransform attributeName="transform" type="translate" from="0 0" to="0 ' + h * 1.25 + '" dur="5.4s" repeatCount="indefinite"/></rect>');
	}

	// Displace only the photographed fire. Stove bars, logs and stone stay sharp.
	function flame(url, outline, x, y, w, h) {
		return '<defs><filter id="flame-heat" filterUnits="userSpaceOnUse" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '">' +
			'<feTurbulence type="fractalNoise" baseFrequency=".031 .061" numOctaves="1" seed="7" result="noise"/>' +
			'<feDisplacementMap in="SourceGraphic" in2="noise" xChannelSelector="R" yChannelSelector="G" scale="0">' +
			'<animate attributeName="scale" values="1;9;4;13;6;10;1" dur="1.9s" repeatCount="indefinite"/></feDisplacementMap></filter></defs>' +
			clip("fire-opening", outline, '<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none" filter="url(#flame-heat)"/>' +
				'<path d="' + outline + '" fill="#ffd88a"><animate attributeName="opacity" values=".02;.12;.04;.09;.02" dur="2.4s" repeatCount="indefinite"/></path>');
	}

	// Two copies of the alpha image cross the opening with the same spacing at the loop boundary.
	function mist(outline, x, y, w, h, opacity, seconds) {
		var layer = '<image href="photos/layers/cloud-wisp.webp" width="' + w + '" height="' + h + '" preserveAspectRatio="none"';
		return clip("moving-mist", outline, '<g transform="translate(' + x + ' ' + y + ')" opacity="' + opacity + '"><g>' +
			layer + '/>' + layer + ' x="' + w + '"/><animateTransform attributeName="transform" type="translate" from="0 0" to="-' + w + ' 0" dur="' + seconds + 's" repeatCount="indefinite"/></g></g>');
	}

	// Drifting dust, plankton or foreground stars. Their staggered fades hide the return to the start.
	function motes(outline, x, y, w, h, color, dx, dy, radius, count) {
		var dots = "";
		for (var i = 0; i < count; i++) {
			var duration = 9 + i % 7, start = -(i * 3.47);
			dots += '<circle cx="' + (x + (i * .618034 % 1) * w) + '" cy="' + (y + (i * .754878 % 1) * h) + '" r="' + radius * (.55 + i % 4 * .18) + '" fill="' + color + '">' +
				'<animate attributeName="opacity" values="0;.58;.46;0" dur="' + duration + 's" begin="' + start + 's" repeatCount="indefinite"/>' +
				'<animateTransform attributeName="transform" type="translate" from="0 0" to="' + dx + ' ' + dy + '" dur="' + duration + 's" begin="' + start + 's" repeatCount="indefinite"/></circle>';
		}
		return clip("drifting-points", outline, dots);
	}

	function crowdGlints() {
		var lights = "";
		for (var i = 0; i < 17; i++) {
			var x = 260 + (i * 197 % 1116), y = 334 + (i * 67 % 120);
			lights += '<circle cx="' + x + '" cy="' + y + '" r="2.1" fill="#fff7df"><animate attributeName="opacity" values="0;0;.82;0;0" keyTimes="0;.42;.435;.49;1" begin="-' + i * 1.43 + 's" dur="' + (7 + i % 6) + 's" repeatCount="indefinite"/></circle>';
		}
		return clip("grandstand", "M235 390L419 392 452 319 1195 319 1225 388 1410 391V456H235Z", lights);
	}

	// A slight movement of the photographed leaves or water inside the drawn outline.
	function breeze(url, outline, dx, dy, duration) {
		return clip("breeze", outline, '<g><animateTransform attributeName="transform" type="translate" values="0 0;' + dx + ' ' + dy + ';0 0;' + -dx + ' ' + -dy + ';0 0" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1;.45 0 .55 1" dur="' + duration + 's" repeatCount="indefinite"/>' +
			'<image href="' + url + '" width="1600" height="900" preserveAspectRatio="none"/></g>');
	}

	// Rotate the actual photographed reel inside its elliptical rim.
	function reel(url, id, cx, cy, rx, ry, seconds) {
		return '<defs><clipPath id="' + id + '"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/></clipPath></defs>' +
			'<g clip-path="url(#' + id + ')"><g transform="translate(' + cx + ' ' + cy + ') scale(1 ' + ry / rx + ')"><g>' +
			'<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="' + seconds + 's" repeatCount="indefinite"/>' +
			'<g transform="scale(1 ' + rx / ry + ') translate(' + -cx + ' ' + -cy + ')"><image href="' + url + '" width="1600" height="900" preserveAspectRatio="none"/></g></g></g></g>';
	}

	function passingFish() {
		var fish = "";
		for (var i = 0; i < 5; i++) {
			var seconds = 26 + i * 1.5;
			fish += '<g opacity=".48"><animateTransform attributeName="transform" type="translate" values="480 ' + (344 + i * 12) + ';770 ' + (312 + i * 14) + ';1090 ' + (331 + i * 11) + '" dur="' + seconds + 's" begin="-' + (2 + i * 1.73) + 's" repeatCount="indefinite"/>' +
				'<path d="M-10 0Q-2 -5 7 -1L13 -5 11 0 13 5 7 1Q-2 5 -10 0Z" transform="rotate(180) scale(' + (.55 + i % 3 * .17) + ')" fill="#184f5e"/></g>';
		}
		return clip("porthole", "M523 309a268 265 0 1 0 536 0a268 265 0 1 0 -536 0Z", fish);
	}

	SSO.photoRoomMotion = function (steam) {
		return {
			"rainy-loft-office": function () {
				var panes = "M0 0H105V147L0 115Z M128 0H259L284 15V205L128 153Z M310 35L369 76V235L310 214Z M387 92L427 121V255L387 242Z M0 141L105 170V390L0 379Z M128 180L284 232V394L128 391Z M310 241L369 259V395H310Z M387 265L427 280V397H387Z";
				return rain(panes, 0, -35, 432, 432);
			},
			"basement-arcade": function () {
				return screen("left-crt", "M64 234L194 263 225 422 103 427Z", 60, 230, 168, 201, "#ab9aff") +
					screen("right-crt", "M307 286L373 301 399 427 339 420Z", 302, 280, 101, 155, "#f781c2");
			},
			"attic-reading-nook": function (url) {
				return flame(url, "M1370 500Q1389 468 1415 485L1417 563 1370 586Z M1434 527Q1441 481 1461 484Q1484 479 1493 515L1493 558 1470 551 1434 564Z", 1364, 472, 138, 126) +
					glow(1481, 688, 140, 37, "#ffaf62", .18, 3.2) + steam(185, 645, .67);
			},
			"stadium-press-box": function () {
				return mist("M161 85H1535V254H161Z", 161, 90, 1390, 119, .19, 85) + crowdGlints();
			},
			"starship-lounge": function () {
				var windowGlass = "M454 109H1275Q1350 109 1366 178L1361 254Q1322 273 1317 329L1340 331 1310 392Q1288 443 1221 446H486Q404 446 389 369L359 209Q344 132 454 109Z M397 310L451 273Q450 241 480 231Q502 224 520 249L576 230 579 245 523 273Q521 300 492 305Q475 309 458 294L403 318Z";
				return motes(windowGlass, 350, 108, 1030, 349, "#d7ebff", -74, 12, 1.55, 64);
			},
			"walnut-office": function (url) {
				return breeze(url, "M1220 271Q1294 235 1360 192L1506 112 1526 134V445Q1460 484 1343 511L1269 473 1287 411Z", 2, -.9, 8.6) +
					glow(997, 261, 91, 92, "#ffe7a4", .15, 8.6);
			},
			"late-night-radio": function () {
				return glow(109, 549, 48, 32, "#ffc156", .48, 2.7) + glow(244, 529, 44, 32, "#ffb84c", .54, 2.3) +
					glow(333, 799, 20, 10, "#ff6620", .54, 1.7);
			},
			"retro-console-den": function () {
				return screen("den-crt", "M1248 191Q1333 170 1480 160Q1493 251 1479 378L1248 379Q1228 321 1248 191Z", 1226, 152, 278, 240, "#70a9ff");
			},
			"pool-table-garage": function (url) {
				return breeze(url, "M631 221L1052 218 1035 264Q933 309 871 347L767 327 670 357 611 309Z", 1.7, 1, 10) +
					glow(247, 475, 241, 53, "#ffe4ac", .13, 6.1);
			},
			"lakeside-cabin": function (url) {
				return breeze(url, "M0 429L418 421 417 455Q361 451 343 507L311 514 328 557 311 579 220 602Q176 566 133 573L101 557 34 562 41 536 0 534Z", 2.3, .7, 6.4);
			},
			"midnight-cafe": function () {
				return steam(1371, 620, .83) + rain("M589 160H1026V441H589Z M1218 190L1485 202V453L1222 421Z", 588, 137, 911, 304);
			},
			"esports-desk": function () {
				return screen("led-ribbon", "M493 154Q696 197 992 200L992 207Q710 205 493 163Z M1059 186L1437 177 1437 183 1060 193Z M318 472L604 465 601 474 318 481Z M967 462L1236 469 1234 476 969 469Z", 300, 149, 1250, 337, "#9affff");
			},
			"drummers-stage": function () {
				return mist("M180 65L405 116 773 449 695 501 376 480 163 222Z M1114 481L1306 212 1408 67 1488 50 1472 204 1296 447Z", 141, 85, 1372, 431, .21, 45);
			},
			"backstage-soundcheck": function () {
				return mist("M641 55L1226 62 1242 401 1180 414 1060 430 611 456Z", 611, 93, 651, 318, .26, 38);
			},
			"producer-studio": function (url) {
				return reel(url, "supply-reel", 118, 330, 73, 84, 8.4) + reel(url, "takeup-reel", 278, 332, 67, 81, 7.8);
			},
			"painters-loft": function (url) {
				return breeze(url, "M129 208Q172 142 226 167L319 190 346 252 303 305 276 378 208 351 183 285 127 287Z", 1.8, 1.2, 8.3) +
					motes("M37 24L340 0 1236 575 1160 667 529 614Z", 50, 27, 1170, 612, "#fff2cd", 18, 27, 1.9, 38);
			},
			"electronics-bench": function () {
				return screen("scope-face", "M1235 401L1370 407 1360 535 1228 530Z", 1225, 398, 149, 143, "#8fffc2");
			},
			"mechanics-garage": function () {
				return glow(1110, 131, 95, 55, "#ffce7e", .33, 4.7) + glow(1035, 690, 169, 44, "#ffc06e", .17, 4.7);
			},
			"candlelit-tavern": function (url) {
				return flame(url, "M254 593Q251 575 267 558Q278 576 271 593Z M306 637Q302 619 315 604Q326 623 320 637Z", 249, 551, 84, 93) +
					glow(280, 632, 88, 109, "#ffa14f", .29, 3.4) + glow(302, 747, 113, 37, "#ffba6e", .22, 3.4);
			},
			"wizards-study": function () {
				return mist("M1427 336a82 74 0 1 0 164 0a82 74 0 1 0 -164 0Z", 1424, 275, 173, 116, .4, 18) +
					glow(1506, 340, 112, 102, "#8ad5ff", .33, 6.4);
			},
			"underwater-station": function (url) {
				return passingFish() + breeze(url, "M509 674Q792 642 1121 689L1050 719Q845 697 545 723Z", 3.1, 1.2, 9.8);
			},
			"blue-hour-rooftop": function () {
				return mist("M318 0H1450L1350 101 1237 156 1235 482 1067 484 918 461 610 472 462 499 349 487 377 397 300 336 341 240 408 238 339 150Z", 294, 120, 1170, 187, .22, 94) +
					glow(324, 601, 22, 31, "#ffd698", .3, 4.9);
			},
			"lakeside-campfire": function (url) {
				return flame(url, "M189 716Q210 654 230 639L228 600 257 633 279 566 295 630 316 650 318 607Q346 641 354 692L327 700 298 679 264 717Z", 184, 550, 181, 190) +
					motes("M155 696L177 491 380 391 413 681Z", 198, 624, 142, 74, "#ffb65d", 27, -134, 1.8, 14) +
					glow(271, 747, 234, 64, "#ffa35b", .24, 2.5);
			},
			"storm-porch": function (url) {
				var outdoors = "M307 490Q364 403 467 372L553 248 714 178 754 93 1392 129 1390 453 1320 451 1306 548 1223 543 1212 575 1287 598 1191 708 309 735Z";
				return rain(outdoors, 290, 72, 1095, 669) +
					breeze(url, "M335 173Q430 57 518 67L686 93 653 171 600 198 583 281 473 251 432 316 346 333Z", 2.4, 1.5, 7.3);
			}
		};
	};
})();
