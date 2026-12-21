/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Artwork for the Webcam frame editor. Motifs use local coordinates measured inward from a corner. */
(function () {
	"use strict";
	var drawings = {};
	var paths = Object.create(null);
	function path(d) {
		return paths[d] || (paths[d] = new Path2D(d));
	}
	function pen(g, G, mix) {
		return {
			a: G.col,
			b: G.col2,
			ink: mix(G.col2, "#07101c", 0.84),
			hi: mix(G.col, "#fff", 0.73),
			mid: mix(G.col, G.col2, 0.46),
			fill: function (d, c) {
				g.fillStyle = c;
				g.fill(path(d));
			},
			line: function (d, c, w) {
				g.lineWidth = w;
				g.strokeStyle = c;
				g.stroke(path(d));
			},
			box: function (x, y, w, h, c) {
				g.fillStyle = c;
				g.fillRect(x, y, w, h);
			},
			dot: function (x, y, r, c) {
				g.fillStyle = c;
				g.beginPath();
				g.arc(x, y, r, 0, Math.PI * 2);
				g.fill();
			}
		};
	}

	// Cut metal, enamel inlays and mechanical joints.
	drawings.slipstream = function (p) {
		p.fill("M0 0H151L137 8H108L96 20H35L22 33H0Z", p.ink);
		p.fill("M0 5H110L98 17H32L18 31H0Z", p.a);
		p.fill("M0 5H64L47 11H20L8 23H0Z", p.hi);
		p.fill("M0 33L17 33L8 42H0Z M118 4L132 4L127 9H113Z", p.b);
		for (var i = 0; i < 4; i++) p.line("M" + (54 + i * 9) + " 13l6 -6", p.ink, 3);
	};
	drawings.pitwall = function (p) {
		p.fill("M0 0H116L106 18H20L10 32H0Z", p.ink);
		for (var i = 0; i < 18; i++) p.box(15 + (i % 9) * 8, 3 + Math.floor(i / 9) * 6, 8, 6, i % 2 ? p.ink : p.hi);
		p.fill("M0 3L12 3L5 16H0Z M88 3H110L103 15H81Z", p.a);
		p.line("M0 34L11 34L20 21H103", p.b, 2);
	};
	drawings.blade = function (p) {
		p.fill("M0 0H142L97 13L55 15L22 32L0 37Z", p.ink);
		p.fill("M3 5L132 2L94 10L57 12L16 28Z", p.hi);
		p.fill("M6 7L99 5L51 13L15 22Z", p.b);
		p.fill("M3 12L49 16L8 36L0 35Z", p.a);
		p.line("M8 39Q27 34 43 23M50 20L72 18", p.a, 2);
	};
	drawings.vector = function (p) {
		p.fill("M0 1L114 1L91 24H30L19 34H0Z", p.ink);
		for (var i = 0; i < 3; i++) p.fill("M" + (12 + i * 23) + " 5h15l-14 14H" + i * 23 + "Z", i === 1 ? p.hi : p.a);
		p.fill("M75 6H99L87 18H63Z", p.b);
		p.line("M1 34H18L26 27H63", p.hi, 1.5);
	};
	drawings.airlock = function (p) {
		p.fill("M0 0H108L96 11H48L36 24H23L13 36H0Z", p.ink);
		p.line("M0 31H12L24 18H35L48 5H87", p.mid, 6);
		p.fill("M3 2H35L26 12H20L10 23H3Z", p.b);
		for (var i = 0; i < 4; i++) p.box(49 + i * 9, 1, 5, 6, p.a);
		p.dot(7, 7, 4, p.ink);
		p.dot(7, 7, 1.5, p.hi);
	};
	drawings.rapier = function (p) {
		p.fill("M1 1L141 2L57 15L34 14L14 36L3 44Z", p.ink);
		p.fill("M13 7L140 2L53 12L31 10L9 32Z", p.b);
		p.line("M8 38L32 11L116 4", p.hi, 2);
		p.fill("M3 9L8 4L29 23L24 29Z", p.a);
		p.dot(6, 36, 3, p.a);
	};

	// Luminous signs, skyline silhouettes and routing traces.
	drawings.sunset = function (p) {
		p.dot(34, 19, 16, p.a);
		for (var i = 0; i < 4; i++) p.box(17, 6 + i * 4, 34, 2, p.ink);
		p.fill("M0 1L0 16L11 25L23 13L29 18L45 7L67 23L87 7L101 11L129 1Z", p.ink);
		p.line("M0 15L11 25L22 14M45 7L67 23L56 9M67 23L87 7L101 11L129 1", p.b, 2);
	};
	drawings.subway = function (p) {
		p.fill("M0 0H138L127 7H67L48 27H20L0 44Z", p.ink);
		p.line("M0 36L17 19H48L66 3H123", p.a, 4);
		p.line("M0 10H34L53 27H82L103 7H135", p.b, 3);
		[
			[18, 19],
			[44, 19],
			[76, 27],
			[106, 7]
		].forEach(function (v) {
			p.dot(v[0], v[1], 4, p.hi);
			p.dot(v[0], v[1], 2, p.ink);
		});
	};
	drawings.skyline = function (p) {
		p.fill("M0 0V20H9V30H17V18H23V37H27V44H30V37H34V12H39V24H50V7H56V30H64V17H71V21H79V8H89V15H97V5H111V0Z", p.ink);
		p.line("M23 37H27V44H30 M39 24H50 M56 30H64 M89 15H97", p.a, 2);
		[
			[10, 20],
			[25, 23],
			[41, 13],
			[58, 19],
			[72, 12]
		].forEach(function (v) {
			for (var i = 0; i < 3; i++) p.box(v[0], v[1] - i * 4, 3, 2, p.b);
		});
		p.line("M1 4H70L78 2H118", p.b, 2);
	};
	drawings.waveform = function (p) {
		p.fill("M0 0H132L118 9H87L74 16H9L0 23Z", p.ink);
		if (SSO.mic) return;
		for (var i = 0; i < 23; i++) {
			var h = 4 + Math.abs(Math.sin(i * 0.43) * Math.cos(i * 0.22)) * 27;
			p.box(4 + i * 4.7, 3, 3, h, i < 12 ? p.a : p.b);
		}
		p.line("M1 1H119", p.hi, 1);
	};
	drawings.ribbon = function (p) {
		p.line("M0 9C12 34 31 49 48 30S61 -1 88 9S118 16 136 4", p.ink, 9);
		p.line("M0 9C12 34 31 49 48 30S61 -1 88 9S118 16 136 4", p.a, 4.5);
		p.line("M1 2C17 37 37 35 53 18S75 4 97 14S121 16 134 8", p.b, 3);
		p.line("M8 20Q24 49 41 35", p.hi, 1.5);
	};
	drawings.orbit = function (p) {
		p.line("M2 4C23 20 65 42 75 31S44 13 25 15S7 23 17 26S79 11 111 4", p.ink, 6);
		p.line("M2 4C23 20 65 42 75 31S44 13 25 15S7 23 17 26S79 11 111 4", p.a, 2);
		p.dot(39, 20, 10, p.b);
		p.fill("M30 21Q34 9 46 13Q39 8 33 12Z", p.ink);
		p.line("M23 15Q34 10 59 25", p.hi, 2.5);
		p.dot(69, 33, 3, p.hi);
		p.dot(87, 19, 1.8, p.b);
	};

	// Limited-palette pixel art. Each grid is a hand-drawn sprite with a transparent background.
	var sprites = {
		ship: [
			".....1.....",
			"....121....",
			"....121....",
			"...11211...",
			"..1122211..",
			".132222231.",
			"13322122331",
			"11121112111",
			"...31313...",
			"...3...3..."
		],
		ghost: ["..1111..", ".122221.", "12222221", "12322321", "12322321", "12222221", "12222221", "12122121", "11.11.11"],
		heart: [".11.11.", "1221221", "1322221", "1222221", ".12221.", "..121..", "...1..."],
		coin: ["..111..", ".12221.", "1231321", "1231321", "1231321", ".12221.", "..111.."],
		pine: [
			"....1....",
			"...121...",
			"..12221..",
			"...121...",
			"..12221..",
			".1222221.",
			"..12221..",
			".1222221.",
			"122222221",
			"....3....",
			"....3...."
		],
		tower: ["1313131", "1111111", ".12221.", ".12121.", ".12221.", ".12221.", "1122211", "1221221", "1221221"],
		gem: ["..11111..", ".1322221.", "133222221", ".1222221.", "..12221..", "...121...", "....1...."]
	};
	function sprite(p, id, x, y, size, col) {
		var rows = sprites[id],
			palette = [null, p.ink, col, p.hi];
		rows.forEach(function (row, j) {
			for (var i = 0; i < row.length; i++) if (row[i] !== ".") p.box(x + i * size, y + (rows.length - 1 - j) * size, size, size, palette[row[i]]);
		});
	}
	drawings.starport = function (p) {
		sprite(p, "ship", 9, 3, 3.3, p.a);
		p.box(56, 17, 14, 3, p.b);
		p.box(76, 17, 5, 3, p.hi);
		p.box(89, 24, 3, 3, p.b);
		p.box(108, 9, 4, 4, p.a);
	};
	drawings.ghostrun = function (p) {
		p.line("M1 6H50V13H94V5H118", p.ink, 6);
		p.line("M1 6H50V13H94V5H118", p.b, 2);
		sprite(p, "ghost", 4, 8, 3, p.a);
		sprite(p, "ghost", 34, 12, 2.4, p.b);
		[64, 76, 88, 104].forEach(function (x) {
			p.box(x, 19, 3, 3, p.hi);
		});
	};
	drawings.heartsave = function (p) {
		p.fill("M0 0H104V6H92V13H80V23H6V29H0Z", p.ink);
		sprite(p, "heart", 6, 6, 3.4, p.a);
		sprite(p, "heart", 33, 6, 3, p.a);
		sprite(p, "heart", 57, 6, 2.6, p.b);
		p.box(85, 5, 18, 2, p.hi);
	};
	drawings.coinhill = function (p) {
		p.fill("M0 0V10H12V16H24V22H48V15H62V10H76V5H101V0Z", p.ink);
		p.line("M1 11H12V17H24V23H48V16H62", p.b, 3);
		sprite(p, "coin", 22, 25, 2.5, p.a);
		sprite(p, "coin", 47, 22, 2, p.a);
		sprite(p, "coin", 67, 16, 1.7, p.a);
	};
	drawings.pinepass = function (p) {
		p.fill("M0 0V12H11V17H25V21H42V14H60V9H76V5H104V0Z", p.ink);
		sprite(p, "pine", 4, 8, 2.8, p.a);
		sprite(p, "pine", 30, 11, 2, p.b);
		sprite(p, "pine", 51, 7, 1.7, p.a);
		p.box(74, 12, 5, 2, p.hi);
	};
	drawings.keep = function (p) {
		p.fill("M0 0V10H62V6H86V0Z", p.ink);
		sprite(p, "tower", 3, 6, 3.3, p.a);
		sprite(p, "tower", 39, 4, 2.5, p.b);
		p.box(14, 33, 2, 11, p.ink);
		p.fill("M16 44H30L25 39H16Z", p.b);
		sprite(p, "gem", 68, 7, 1.8, p.b);
	};

	// Botanical silhouettes, cut-paper highlights and ink contours.
	function leaf(p, x, y, dx, dy, w, c) {
		var len = Math.sqrt(dx * dx + dy * dy),
			nx = (-dy / len) * w,
			ny = (dx / len) * w;
		var d =
			"M" +
			x +
			" " +
			y +
			"q" +
			(dx * 0.45 + nx) +
			" " +
			(dy * 0.45 + ny) +
			" " +
			dx +
			" " +
			dy +
			"q" +
			(-dx * 0.44 - nx) +
			" " +
			(-dy * 0.44 - ny) +
			" " +
			-dx +
			" " +
			-dy +
			"Z";
		p.fill(d, c);
		p.line("M" + x + " " + y + "l" + dx * 0.72 + " " + dy * 0.72, p.ink, 0.9);
	}
	drawings.fern = function (p) {
		p.line("M0 2Q29 34 93 35M5 4Q29 16 65 13", p.ink, 4);
		for (var i = 0; i < 8; i++) {
			var x = 8 + i * 10,
				y = 9 + 26 * Math.sin((i / 9) * 1.53);
			leaf(p, x, y, 3 + i * 0.6, 18 - i * 1.7, 5 - i * 0.36, i % 2 ? p.a : p.mid);
			leaf(p, x, y, 13 - i * 0.4, -12 + i, 4 - i * 0.3, i % 2 ? p.mid : p.b);
		}
		leaf(p, 13, 6, 30, 4, 7, p.a);
	};
	drawings.citrus = function (p) {
		p.line("M0 3Q38 30 100 15", p.ink, 4);
		[
			[8, 9, 21, 24],
			[25, 18, 24, 15],
			[61, 20, 29, 10],
			[70, 18, 20, -10]
		].forEach(function (v) {
			leaf(p, v[0], v[1], v[2], v[3], 6, p.b);
		});
		[
			[23, 13, 12],
			[48, 18, 9]
		].forEach(function (v) {
			p.dot(v[0], v[1], v[2] + 1.3, p.ink);
			p.dot(v[0], v[1], v[2], p.a);
			p.dot(v[0] - 3, v[1] + 4, 2, p.hi);
		});
	};
	drawings.morels = function (p) {
		p.fill("M0 1Q17 14 40 6Q64 15 89 2Z", p.b);
		[
			[19, 7, 1],
			[48, 6, 0.68]
		].forEach(function (v) {
			var x = v[0],
				y = v[1],
				s = v[2];
			p.line("M" + x + " " + y + "q" + -3 * s + " " + 11 * s + " 0 " + 20 * s, p.ink, 7 * s);
			p.line("M" + x + " " + y + "q" + -3 * s + " " + 11 * s + " 0 " + 20 * s, p.hi, 4 * s);
			var cap =
				"M" +
				(x - 16 * s) +
				" " +
				(y + 18 * s) +
				"q" +
				14 * s +
				" " +
				27 * s +
				" " +
				32 * s +
				" 0q" +
				-14 * s +
				" " +
				-6 * s +
				" " +
				-32 * s +
				" 0Z";
			p.fill(cap, p.a);
			p.line(cap, p.ink, 1.5);
			p.dot(x - 4 * s, y + 23 * s, 2 * s, p.hi);
			p.dot(x + 5 * s, y + 21 * s, 1.7 * s, p.hi);
		});
		leaf(p, 62, 4, 17, 13, 5, p.b);
	};
	drawings.wisteria = function (p) {
		p.line("M0 6Q28 1 52 7T99 3", p.ink, 4);
		[11, 26, 42, 62, 77].forEach(function (x, j) {
			var n = [4, 6, 3, 5, 2][j];
			p.line("M" + x + " 6l-2 " + n * 5, p.b, 1.5);
			for (var i = 0; i < n; i++) leaf(p, x - i * 0.3, 7 + i * 4.4, (i % 2 ? -1 : 1) * (10 - i * 0.9), 7, 4 - i * 0.3, i % 2 ? p.a : p.mid);
		});
		leaf(p, 14, 4, 19, 5, 5, p.b);
	};
	drawings.moth = function (p) {
		p.fill("M26 17Q8 44 1 36Q2 16 21 13Q6 11 10 5Q19 0 27 12Q40 2 51 8Q46 18 32 17Q57 21 62 43Q43 43 28 19Z", p.ink);
		p.fill("M24 17Q10 33 5 34Q9 21 21 17Z M33 20Q46 38 56 39Q52 28 33 20Z", p.a);
		p.fill("M14 7L24 13L22 8Z M33 14L46 10L38 10Z", p.b);
		p.dot(15, 24, 2.5, p.hi);
		p.dot(46, 30, 3, p.hi);
		p.line("M26 13L29 22M28 22Q22 29 24 31M29 22Q32 29 36 29", p.hi, 1.6);
		leaf(p, 65, 4, 20, 10, 4, p.b);
	};
	drawings.lilypad = function (p) {
		p.line("M0 3Q25 19 57 9T100 6", p.a, 1.6);
		p.fill("M26 10Q0 6 5 16Q12 26 36 22L27 16L40 20Q48 11 26 10Z", p.b);
		p.fill("M60 9Q46 8 49 15Q55 20 68 16L61 14L70 14Q72 10 60 9Z", p.mid);
		p.fill("M19 20Q5 25 7 33Q16 32 21 26Q18 36 24 41Q31 34 27 26Q35 35 42 34Q40 25 28 21Z", p.a);
		p.line("M12 30L23 23L24 35M25 23L36 31", p.hi, 1.4);
	};

	// Enamel, gilding, watchwork and stained glass.
	drawings.fanlight = function (p) {
		var d = "M2 3V39Q11 43 19 38Q29 40 36 31Q46 30 49 20Q58 17 60 7Z";
		p.fill(d, p.ink);
		p.line(d, p.a, 2);
		[
			[7, 38],
			[18, 36],
			[33, 30],
			[46, 19],
			[57, 8]
		].forEach(function (v, i) {
			p.fill("M5 5L" + v[0] + " " + v[1] + "l5 -3Z", i % 2 ? p.a : p.b);
		});
		p.line("M8 6Q27 23 49 7 M61 4H88L96 10H113", p.a, 1.8);
	};
	drawings.moonphase = function (p) {
		p.line("M1 5Q35 36 91 9", p.a, 1.6);
		p.fill("M24 39C13 44 1 35 2 24C3 15 11 9 20 10C8 15 7 33 24 39Z", p.a);
		p.dot(49, 21, 6, p.b);
		p.dot(69, 16, 3.5, p.hi);
		p.dot(85, 11, 2, p.a);
		p.fill("M29 28L31 34L33 28L39 26L33 24L31 18L29 24L23 26Z", p.hi);
	};
	drawings.koi = function (p) {
		p.line("M1 9Q10 29 38 25M5 7Q17 23 34 20M50 4Q77 15 99 6", p.a, 1.4);
		p.fill("M14 8Q20 25 46 25Q55 27 62 36Q63 29 60 25Q69 25 70 22Q61 19 53 20Q32 8 17 5Z", p.hi);
		p.fill("M18 9Q18 16 25 19L31 15L27 8Z M39 17L36 23L43 25L48 22Z", p.b);
		p.line("M29 11L34 4L37 12M43 23L44 30L50 25", p.a, 1.8);
		p.dot(18, 10, 1.7, p.ink);
	};
	function gear(p, x, y, r) {
		p.dot(x, y, r, p.a);
		for (var i = 0; i < 10; i++) {
			var angle = (i * Math.PI) / 5,
				dx = Math.cos(angle),
				dy = Math.sin(angle);
			p.line("M" + (x + dx * (r - 1)) + " " + (y + dy * (r - 1)) + "l" + dx * 4 + " " + dy * 4, p.a, r * 0.32);
		}
		p.dot(x, y, r * 0.72, p.ink);
		p.dot(x, y, r * 0.56, p.mid);
		p.dot(x, y, r * 0.28, p.ink);
		p.dot(x, y, r * 0.15, p.hi);
	}
	drawings.escapement = function (p) {
		gear(p, 21, 22, 14);
		gear(p, 44, 12, 8);
		p.line("M2 4L17 10L50 7L69 13H87", p.hi, 2);
		p.line("M22 22L57 30L64 26", p.b, 2.5);
		p.dot(57, 30, 3, p.hi);
	};
	drawings.astrolabe = function (p) {
		p.line("M1 36A34 34 0 0 0 35 2 M1 29A27 27 0 0 0 28 2", p.a, 2);
		p.fill("M12 12L23 16L42 34L27 13L23 5L20 12Z", p.b);
		p.line("M15 12L40 31", p.hi, 1.5);
		p.dot(19, 13, 3, p.a);
		for (var i = 0; i < 8; i++) {
			var a = (i * Math.PI) / 16;
			p.line("M" + (2 + 29 * Math.cos(a)) + " " + (2 + 29 * Math.sin(a)) + "l" + 3 * Math.cos(a) + " " + 3 * Math.sin(a), p.hi, 1.5);
		}
		p.line("M38 5H60L65 10H85", p.a, 1.4);
	};
	drawings.deco = function (p) {
		p.fill("M0 0V37H8V30H16V23H24V17H39V11H58V6H98V0Z", p.ink);
		p.line("M2 37H8V29H16V22H24V16H40V10H58V5H101", p.a, 2.4);
		p.line("M5 4L7 25L11 7L17 19L17 7L29 12L23 5L49 6", p.hi, 1.4);
		p.fill("M12 9L14 17L18 11L15 6Z", p.b);
	};

	// A faceted lens suspended inside two engraved brass orbits.
	drawings.moonvault = function (p) {
		p.fill("M0 0H121L102 5H65L51 14L35 16L20 36L8 50H0Z", p.ink);
		p.line("M2 46L17 32M48 11L64 3H106", p.a, 2);
		p.line("M7 28C-2 18 7 6 23 4S49 6 46 18S23 39 12 33Z", p.a, 2.4);
		p.fill("M12 20L19 10L30 8L37 17L29 28L19 30Z", p.b);
		p.fill("M19 10L30 8L26 17L12 20Z", p.hi);
		p.fill("M26 17L37 17L29 28L19 30Z", p.mid);
		p.line("M6 26C9 33 23 28 34 20S50 3 44 2S28 5 18 12S5 22 6 26Z", p.a, 1.7);
		p.dot(61, 6, 2, p.hi);
		p.line("M68 8L78 5L88 8L99 4", p.mid, 1);
		p.dot(88, 8, 1.7, p.hi);
	};

	// Instrument bezels. The markings are part of the equipment rather than labels for the streamer.
	function reel(p, x, y, r) {
		p.dot(x, y, r + 1.5, p.ink);
		p.dot(x, y, r, p.hi);
		p.dot(x, y, r * 0.76, p.mid);
		for (var i = 0; i < 3; i++) {
			var a = (i * Math.PI * 2) / 3;
			p.dot(x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46, r * 0.23, p.ink);
		}
		p.dot(x, y, r * 0.18, p.a);
	}
	drawings.cassette = function (p) {
		p.fill("M1 1V25L6 30H71L78 23V2Z", p.ink);
		p.fill("M6 20L10 25H66L72 20V7H6Z", p.b);
		p.box(18, 11, 41, 6, p.ink);
		p.box(30, 12, 13, 3, p.a);
		reel(p, 17, 15, 8);
		reel(p, 58, 15, 8);
		p.line("M17 4L22 8H49L55 4 M81 5H108", p.a, 1.8);
	};
	drawings.clapper = function (p) {
		p.fill("M1 2V17L66 31L69 22L15 12H72V2Z", p.ink);
		for (var i = 0; i < 5; i++) {
			var x = 6 + i * 12,
				y = 18 + i * 2.55;
			p.fill("M" + x + " " + y + "l7 1.5l-3 -7l-7 -1.5Z", p.hi);
		}
		p.fill("M3 3L3 14L16 5Z", p.a);
		p.dot(6, 7, 1.7, p.ink);
		p.line("M22 8H64 M74 4H110", p.b, 2);
	};
	drawings.contact = function (p) {
		p.fill("M0 0H108L98 24H2Z", p.ink);
		[8, 35, 62].forEach(function (x, j) {
			p.box(x, 5, 23, 15, p.a);
			p.box(x + 1, 6, 21, 13, p.mid);
			p.fill("M" + x + " 6l7 10l6 -6l4 3l6 -7Z", p.ink);
			p.dot(x + 16, 16, 2, p.hi);
		});
		for (var i = 0; i < 12; i++) p.box(5 + i * 8, 1, 4, 2, p.b);
	};
	drawings.mixer = function (p) {
		p.fill("M1 1V26L9 31H85L98 18V2Z", p.ink);
		[0, 1, 2, 3].forEach(function (i) {
			var x = 11 + i * 13,
				y = [14, 8, 18, 12][i];
			p.box(x, 5, 2, 18, p.mid);
			p.box(x - 3, y, 8, 5, p.hi);
			p.box(x - 3, y + 2, 8, 1, p.b);
		});
		for (var j = 0; j < 4; j++) {
			p.box(70, 6 + j * 4, 6, 2, p.a);
			p.box(78, 6 + j * 4, 6, 2, j < 3 ? p.a : p.mid);
		}
		p.line("M8 27H53", p.b, 1.5);
	};
	drawings.rangefinder = function (p) {
		p.fill("M0 1V26H8V33H30L35 24H69L77 17H95V2Z", p.ink);
		p.box(9, 24, 17, 6, p.b);
		p.line("M3 19H65L75 12H87", p.hi, 1.5);
		p.dot(24, 15, 10, p.a);
		p.dot(24, 15, 7.5, p.ink);
		p.dot(24, 15, 4, p.mid);
		p.dot(22, 17, 2, p.hi);
		p.box(43, 9, 12, 6, p.b);
		p.box(45, 11, 6, 2, p.hi);
	};
	drawings.shortwave = function (p) {
		p.fill("M1 0V21L8 26H94L103 17V1Z", p.ink);
		p.box(8, 7, 62, 14, p.mid);
		for (var i = 0; i < 11; i++) p.box(11 + i * 5.3, 14, 1, i % 2 ? 3 : 5, p.hi);
		p.box(45, 7, 2, 15, p.a);
		p.dot(84, 13, 9, p.hi);
		p.dot(84, 13, 7, p.b);
		p.line("M84 13L88 17", p.ink, 2);
		p.line("M9 4H61", p.a, 1);
	};

	var families = {
		alloy: { tags: ["gaming", "pro", "esports"], width: 8, radius: 3 },
		neon: { tags: ["cyber", "gaming"], width: 5, radius: 16 },
		pixel: { tags: ["retro", "gaming", "pixel-art"], width: 6, radius: 0 },
		garden: { tags: ["cozy", "cute", "botanical"], width: 5, radius: 18 },
		enamel: { tags: ["elegant"], width: 6, radius: 12 },
		studio: { tags: ["retro", "pro", "analog"], width: 8, radius: 5 }
	};
	// ID, preset name, editable colours, signature corner, and optional light animation.
	var designs = {
		alloy: [
			["slipstream", "Slipstream GT", "ff6735", "b9e6ea", 0, true],
			["pitwall", "Pit wall checkers", "f5ce31", "ee4244", 1],
			["blade", "Obsidian blade", "ed3f60", "91a9c7", 2],
			["vector", "Vector sprint", "d5fb50", "6780ff", 3, true],
			["airlock", "Airlock latch", "ffc45f", "71939e", 0, true],
			["rapier", "Crimson rapier", "e74f53", "cadbe4", 2]
		],
		neon: [
			["sunset", "Violet horizon", "ffad70", "d758e9", 0, true],
			["subway", "Night line interchange", "54eadc", "f796cb", 2, true],
			["skyline", "Rooftop afterglow", "ff77c6", "66e6ff", 1, true],
			["waveform", "Stereo pulse", "9cf254", "47d7ff", 0, true],
			["ribbon", "Afterhours ribbon", "ff6ab7", "88bbff", 2, true],
			["orbit", "Orbital neon", "9ac5ff", "d89cff", 1, true]
		],
		pixel: [
			["starport", "Starport departure", "6ce6ee", "ffb865", 0, true],
			["ghostrun", "Ghost run", "ff8bbd", "71ddf7", 1, true],
			["heartsave", "Three hearts left", "fa7091", "b696ff", 2],
			["coinhill", "Coin hill", "ffd164", "70dcb6", 0],
			["pinepass", "Spruce pass", "579e81", "b6db91", 1],
			["keep", "Moonstone keep", "a8aecf", "e2abf5", 0]
		],
		garden: [
			["fern", "Fern fronds", "b5db83", "589c83", 0],
			["citrus", "Citrus grove", "ffb541", "78af73", 1],
			["morels", "Mushroom glade", "ec946e", "93bc83", 0],
			["wisteria", "Wisteria canopy", "cf9ce9", "80ad8d", 3],
			["moth", "Velvet moth", "e1accc", "b9bd82", 1],
			["lilypad", "Water lily", "f2acc6", "81bba5", 0]
		],
		enamel: [
			["fanlight", "Emerald fanlight", "dbbc7e", "3da991", 3],
			["moonphase", "Lunar almanac", "ebd08c", "ada4d8", 2, true],
			["koi", "Porcelain koi", "76aaba", "f4875e", 0],
			["escapement", "Watchmaker's bench", "e6b66e", "a38183", 1],
			["astrolabe", "Mariner's astrolabe", "e7c580", "58b5b5", 0, true],
			["moonvault", "Moonvault tabletop frame", "ddb97b", "559f9d", 3, false, ["tabletop", "fantasy", "dnd"]],
			["deco", "Midnight Deco", "eac783", "66aca4", 3]
		],
		studio: [
			["cassette", "Mixtape deck", "ffaf60", "d48195", 0],
			["clapper", "Director's slate", "ffc447", "9fa6ae", 2],
			["contact", "Contact sheet", "ffc78b", "d88764", 0],
			["mixer", "Four track mixer", "b5ed93", "83adbd", 1, true],
			["rangefinder", "Pocket rangefinder", "dcbf8b", "8ab8bd", 2],
			["shortwave", "Shortwave dial", "ffae69", "a4bca8", 0, true]
		]
	};

	// Four corners in reading order from bottom left, with local (x,y) pointing inward.
	function corner(g, G, index, scale, paint) {
		var right = index === 1 || index === 2,
			top = index >= 2;
		g.save();
		g.translate(right ? G.x + G.w : G.x, top ? G.y : G.y + G.h);
		g.scale(right ? -scale : scale, top ? scale : -scale);
		paint();
		g.restore();
	}

	// Only the artwork scales with the shorter side. An ultrawide or portrait source
	// keeps both its camera opening and the proportions of the corner illustrations.
	function artScale(G) {
		return Math.min(G.w / 340, G.h / 185, Math.min(G.w, G.h) / 350) * (0.82 + Math.min(G.wd, 24) * 0.025);
	}
	function band(g, G, loop, inset, width, color) {
		loop(g, G, inset + width / 2);
		g.lineWidth = width;
		g.strokeStyle = color;
		g.stroke();
	}
	function edge(g, G, family, loop, p, mix) {
		var w = G.wd,
			grad = g.createLinearGradient(G.x, G.y + G.h, G.x + G.w, G.y);
		grad.addColorStop(0, p.b);
		grad.addColorStop(0.3, p.a);
		grad.addColorStop(0.54, p.mid);
		grad.addColorStop(0.78, p.b);
		grad.addColorStop(1, p.hi);
		g.lineJoin = "round";
		band(g, G, loop, 0, w, p.ink);
		if (family === "alloy") {
			band(g, G, loop, w * 0.18, w * 0.37, mix(p.ink, p.b, 0.48));
			band(g, G, loop, w * 0.2, 1, grad);
		} else if (family === "neon") {
			g.save();
			g.shadowColor = p.a;
			g.shadowBlur = Math.min(8, w);
			band(g, G, loop, w * 0.22, Math.max(1, w * 0.44), grad);
			g.restore();
			band(g, G, loop, w + 2, 1, mix(p.b, p.ink, 0.42));
		} else if (family === "pixel") {
			band(g, G, loop, w * 0.16, Math.max(1, w * 0.32), p.mid);
			band(g, G, loop, w * 0.78, 1, p.hi);
		} else if (family === "garden") {
			band(g, G, loop, w * 0.2, Math.max(1, w * 0.3), p.b);
			band(g, G, loop, w + 1.4, 1, mix(p.mid, p.ink, 0.32));
		} else if (family === "enamel") {
			band(g, G, loop, w * 0.19, Math.max(1, w * 0.29), grad);
			band(g, G, loop, w + 2, 1, p.a);
		} else {
			band(g, G, loop, w * 0.28, w * 0.36, mix(p.mid, p.ink, 0.38));
			band(g, G, loop, w * 0.19, 1, p.hi);
		}
	}
	function endpiece(p, family) {
		if (family === "alloy") {
			p.fill("M0 0H117L104 10H42L32 21H0Z", p.ink);
			p.fill("M1 2H85L76 8H36L26 18H1Z", p.a);
			p.line("M40 12H78L88 4H111", p.b, 2.2);
		} else if (family === "neon") {
			p.line("M1 22V12Q1 2 12 2H33L42 9H74L83 3H112", p.ink, 5);
			p.line("M1 22V12Q1 2 12 2H33L42 9H74L83 3H112", p.b, 2.3);
			p.line("M6 26V15Q6 8 13 8H27", p.a, 1.8);
		} else if (family === "pixel") {
			p.fill("M0 0H106V4H54V8H38V12H23V17H8V25H0Z", p.ink);
			p.line("M2 21H9V15H23V10H37V7H52V3H68", p.a, 3);
			p.box(73, 2, 12, 3, p.b);
			p.box(89, 2, 5, 3, p.hi);
		} else if (family === "garden") {
			p.line("M0 2Q22 18 69 12T104 5", p.ink, 3);
			[
				[7, 6, 11, 16],
				[24, 12, 17, 12],
				[39, 13, 16, -7],
				[56, 14, 20, 7],
				[75, 12, 17, -7]
			].forEach(function (v, i) {
				leaf(p, v[0], v[1], v[2], v[3], 4, i % 2 ? p.a : p.b);
			});
		} else if (family === "enamel") {
			p.fill("M0 0V24L6 29L8 17L21 6L42 10L62 3H91V0Z", p.ink);
			p.line("M2 22L6 25L8 15L21 5L42 9L62 2H93", p.a, 1.7);
			p.fill("M13 10L23 2L29 4L21 10Z", p.b);
		} else {
			p.fill("M0 0V18L5 22H25L34 12H63L74 4H91V0Z", p.ink);
			p.line("M7 18H24L31 10H59", p.mid, 2);
			p.dot(8, 7, 3.5, p.hi);
			p.line("M6 6L10 8", p.ink, 1.3);
			for (var i = 0; i < 4; i++) p.box(36 + i * 6, 4, 3, 3, p.a);
		}
	}
	// Artwork along the long edge is laid out on a 600-unit strip. Keep the
	// illustrations in corner space so instruments, leaves and sprites keep their shape.
	function longEdge(g, p, family, id) {
		if (family === "alloy") {
			p.fill("M0 0H600V13H567L548 6H453L441 16H323L314 11H208L196 18H88L73 10H0Z", p.ink);
			p.fill("M105 3H291L280 8H200L190 14H94Z", p.mid);
			p.fill("M331 11H423L437 5H470L461 9H443L435 14H336Z", p.a);
			p.line("M216 9H307L320 13H352M481 4H538L551 9H570", p.hi, 1.2);
			for (var i = 0; i < 8; i++) p.line("M" + (113 + i * 7) + " 11l5 -6", p.ink, 2.5);
			[297, 370, 532].forEach(function (x) {
				p.dot(x, 5, 2, p.ink);
				p.dot(x, 5, 1, p.hi);
			});
		} else if (family === "neon") {
			if (id === "sunset" || id === "skyline") {
				var ridge =
					id === "sunset"
						? "M0 4L54 17L84 8L127 23L172 10L211 14L252 4H341L370 9L395 5L421 16L453 9L471 19L506 10L527 14L572 4H600"
						: "M0 5H78V12H95V21H103V12H118V17H128V7H161V12H177V5H338V9H363V13H380V6H401V19H410V10H424V24H434V14H455V9H466V15H477V6H600";
				p.fill(ridge + "V0H0Z", p.ink);
				p.line(ridge, p.b, 1.7);
				for (var j = 0; j < 8; j++) p.line("M" + (90 + j * 52) + " 4l12 1", p.a, 1.3);
			} else if (id === "subway" || id === "ribbon") {
				var line =
					id === "subway" ? "M2 6H120L132 14H216L232 5H371L386 15H458L470 8H598" : "M0 7C89 0 108 24 166 14S240 0 306 7S409 19 467 9S538 2 600 8";
				p.line(line, p.ink, 7);
				p.line(line, p.b, 3);
				g.save();
				g.translate(0, 4);
				p.line(line, p.a, 1.5);
				g.restore();
				if (id === "subway")
					[154, 190, 397, 438].forEach(function (x) {
						p.dot(x, 14, 3.6, p.hi);
						p.dot(x, 14, 1.6, p.ink);
					});
			} else if (id === "waveform") {
				if (SSO.mic) return;
				for (var k = 0; k < 98; k++) {
					var amp = 3 + Math.pow(Math.abs(Math.sin(k * 0.12) * Math.cos(k * 0.28)), 1.6) * 16;
					p.box(k * 6 + 1, 2, 3, amp, k % 7 < 4 ? p.a : p.b);
				}
			} else {
				p.line("M12 3L103 9L136 19L171 12L201 16L242 5 M366 4L406 8L429 19L457 14L473 7L521 10L558 4", p.mid, 1);
				[
					[103, 9],
					[136, 19],
					[171, 12],
					[201, 16],
					[406, 8],
					[429, 19],
					[457, 14],
					[521, 10]
				].forEach(function (v, i) {
					p.dot(v[0], v[1], i % 3 ? 2 : 3, p.hi);
				});
			}
		} else if (family === "pixel") {
			var earth = id === "pinepass" || id === "coinhill" || id === "keep";
			var floor = earth
				? "M0 0V9H44V13H74V10H107V6H121V9H153V13H181V8H199V4H272V7H288V12H326V9H346V5H412V9H429V14H464V10H485V6H539V10H558V7H600V0Z"
				: "M0 0V11H46V15H93V10H115V6H216V10H240V15H303V10H322V5H409V8H487V12H541V7H600V0Z";
			p.fill(floor, p.ink);
			p.line(floor, p.mid, 2.3);
			for (var m = 0; m < 26; m++) p.box(12 + m * 23, 2 + (m % 3) * 1.4, m % 4 ? 4 : 10, 2, m % 3 ? p.mid : p.hi);
			if (id === "pinepass") {
				sprite(p, "pine", 128, 8, 1.9, p.b);
				sprite(p, "pine", 149, 10, 2.3, p.a);
				sprite(p, "pine", 431, 14, 1.8, p.a);
				sprite(p, "pine", 452, 12, 1.4, p.b);
			}
			if (id === "coinhill" || id === "keep")
				[145, 165, 437].forEach(function (x) {
					sprite(p, id === "keep" ? "gem" : "coin", x, 12, 1.55, p.a);
				});
			if (id === "ghostrun")
				[135, 146, 157, 388, 399, 410].forEach(function (x) {
					p.box(x, 10, 3, 3, p.hi);
				});
			if (id === "heartsave")
				[252, 264, 276, 288].forEach(function (x) {
					p.box(x, 5, 8, 4, p.a);
				});
			if (id === "starport") {
				p.fill("M99 5V13H104V22H108V13H131V8H143V5Z M437 6V13H443V24H446V12H453V6Z", p.b);
				p.box(105, 24, 3, 3, p.hi);
			}
		} else if (family === "garden") {
			p.line("M0 6Q58 28 109 17T192 11Q222 18 248 7 M370 7Q401 3 438 14T535 14T600 6", p.ink, 4);
			p.line("M0 6Q58 28 109 17T192 11Q222 18 248 7 M370 7Q401 3 438 14T535 14T600 6", p.b, 2);
			[
				[72, 20],
				[92, 19],
				[110, 16],
				[129, 11],
				[153, 9],
				[177, 9],
				[202, 13],
				[223, 12],
				[416, 9],
				[441, 15],
				[466, 18],
				[491, 18],
				[518, 17],
				[543, 13],
				[564, 10]
			].forEach(function (v, i) {
				leaf(p, v[0], v[1], i % 2 ? 14 : 18, i % 3 ? 9 : -7, 4.8, i % 3 ? p.b : p.mid);
				if (id === "wisteria" && i % 3 === 1) {
					for (var k = 0; k < 4; k++) leaf(p, v[0] + 1, v[1] + k * 3, i % 2 ? 6 : -6, 7, 3.4, p.a);
				}
				if (id === "citrus" && i % 3 === 0) {
					p.dot(v[0] + 4, v[1] - 3, 5, p.a);
					p.dot(v[0] + 3, v[1] - 1, 1.4, p.hi);
				}
				if (id === "lilypad" && i % 4 === 1) {
					p.dot(v[0], v[1] + 1, 3.6, p.a);
					p.dot(v[0] + 3, v[1] + 4, 2.4, p.hi);
				}
			});
		} else if (family === "enamel") {
			if (id === "moonvault") {
				// A graduated brass arc either side of the meridian pointer.
				p.fill("M35 1H565L542 9H350Q300 32 250 9H58Z", p.ink);
				p.line("M36 2H564 M58 8H250Q300 30 350 8H542", p.a, 1.6);
				for (var tick = 0; tick < 15; tick++) {
					var x = 78 + tick * 11, depth = tick % 5 === 0 ? 5.2 : 2.8;
					p.box(x, 2, 1.5, depth, p.mid);
					p.box(600 - x, 2, 1.5, depth, p.mid);
				}
				p.line("M254 9Q300 19 346 9 M270 9Q300 23 330 9", p.mid, 1.1);
				p.fill("M300 3L308 12L300 22L292 12Z", p.a);
				p.fill("M300 6L305 12L300 19L295 12Z", p.b);
				p.line("M296 12L300 7L303 11", p.hi, 1.1);
				return;
			}
			var filigree =
				id === "deco" || id === "fanlight"
					? "M0 5H70L83 16H112L121 9H169L175 5H246L254 10H273L281 5H319L327 10H346L354 5H425L431 9H479L488 16H517L530 5H600"
					: "M0 5Q75 6 84 15Q99 28 115 16Q139 4 171 8T242 5Q264 3 277 11Q300 25 323 11Q336 3 358 5Q397 11 429 8T485 16Q501 28 516 15Q525 6 600 5";
			p.line(filigree, p.ink, 4.8);
			p.line(filigree, p.a, 1.7);
			[83, 116, 273, 300, 327, 484, 517].forEach(function (x, i) {
				var y = i === 3 ? 14 : 7;
				p.fill("M" + x + " " + (y + 4) + "l4 -4l-4 -4l-4 4Z", p.b);
				p.dot(x, y, 1, p.hi);
			});
		} else {
			p.fill("M0 0V12H88L96 18H232L239 12H361L368 19H486L498 10H600V0Z", p.ink);
			p.line("M89 10L98 15H228L237 9 M365 11L372 16H481L490 9", p.mid, 1.7);
			if (id === "clapper" || id === "contact") {
				for (var t = 0; t < 13; t++) p.fill("M" + (102 + t * 9) + " 4h6l-4 7h-6Z", t % 3 ? p.hi : p.mid);
				for (var h = 0; h < 9; h++) p.box(379 + h * 11, 5, 6, 5, p.mid);
			} else {
				for (var u = 0; u < 28; u++) p.box(102 + u * 4.2, 4, 1.4, u % 5 ? 4 : 8, p.hi);
				p.fill("M158 12L162 7L166 12Z", p.a);
				for (var n = 0; n < 14; n++) p.box(377 + n * 7, 5, 4, 6, n < 8 && !(SSO.mic && (id === "mixer" || id === "shortwave")) ? p.b : p.mid);
			}
		}
	}
	function sideDetail(p, family, id) {
		if (family === "alloy") {
			p.fill("M0 8H19L13 28V63L6 70V110H1Z", p.ink);
			p.fill("M2 12H10L7 31V58L3 64Z", p.mid);
			p.line("M12 31V59L6 65", p.a, 1.8);
		} else if (family === "garden") {
			p.line("M4 8Q22 30 14 61T12 101", p.ink, 2.8);
			[
				[12, 19, -7, 14],
				[16, 30, 15, 15],
				[17, 41, -9, 12],
				[16, 53, 11, 14],
				[12, 69, -7, 9],
				[11, 83, 8, 12]
			].forEach(function (v, i) {
				leaf(p, v[0], v[1], v[2], v[3], i < 3 ? 5 : 4, i % 2 ? p.a : p.b);
			});
		} else if (id === "fanlight" || id === "deco") {
			p.line("M3 9L13 22V49L7 55V83 M7 16L18 27V43", p.a, 1.6);
			p.fill("M9 30L13 24L16 31L12 42Z", p.b);
		} else if (id === "cassette" || id === "mixer" || id === "shortwave") {
			p.fill("M1 8H11L16 14V71L10 80V102H1Z", p.ink);
			for (var i = 0; i < 9; i++) p.line("M5 " + (21 + i * 5) + "l6 1", i % 3 ? p.mid : p.hi, 1.3);
		}
	}
	function still(g, G, family, design, loop, mix) {
		var p = pen(g, G, mix),
			s = artScale(G),
			anchor = design[4];
		edge(g, G, family, loop, p, mix);
		g.lineJoin = "round";
		g.lineCap = "round";
		var straight = G.w - 2 * G.r;
		if (straight > 1)
			corner(g, G, anchor, s, function () {
				g.translate(G.r / s, 0);
				g.scale(straight / (600 * s), 1);
				longEdge(g, p, family, design[0]);
			});
		var cornerInset = G.r * (1 - Math.SQRT1_2);
		corner(g, G, (anchor + 2) % 4, s * 0.9, function () {
			g.translate(cornerInset / (s * 0.9), cornerInset / (s * 0.9));
			endpiece(p, family);
		});
		corner(g, G, anchor, s, function () {
			g.translate(cornerInset / s, cornerInset / s);
			sideDetail(p, family, design[0]);
			drawings[design[0]](p);
		});
	}
	function animate(g, G, t, design) {
		var id = design[0],
			anchor = design[4],
			s = artScale(G);
		var straight = G.w - G.r * 2;
		if (straight <= 1) return;
		if (["waveform", "subway", "skyline", "mixer", "shortwave", "ghostrun", "starport", "orbit"].indexOf(id) < 0) {
			lightPass(g, G, t, anchor);
			return;
		}
		corner(g, G, anchor, s, function () {
			g.translate(G.r / s, 0);
			g.scale(straight / (600 * s), 1);
			if (id === "waveform") {
				for (var i = 0; i < 98; i++) {
					var level = SSO.mic ? 1 + SSO.mic.band(i, 98) * 24 : 3 + Math.abs(Math.sin(i * 0.12 + t * 2.7) * Math.cos(i * 0.28 - t * 1.8)) * 17;
					g.fillStyle = i % 7 < 4 ? G.col : G.col2;
					g.fillRect(i * 6 + 1, 2, 3, level);
				}
			} else if (id === "mixer" || id === "shortwave") {
				var count = SSO.mic ? Math.round(12 * SSO.mic.level) : Math.round(7 + 3 * Math.sin(2.8 * t) + 2 * Math.sin(4.1 * t));
				for (var j = 0; j < count; j++) {
					g.fillStyle = j < 8 ? G.col : G.col2;
					g.fillRect(377 + j * 7, 5, 4, 6);
				}
				if (id === "shortwave") {
					g.fillStyle = G.col;
					g.fillRect(146 + Math.sin(t * 0.65) * 32, 2, 2, 11);
				}
			} else if (id === "subway") {
				var x = 132 + (t % 6) * 14;
				g.fillStyle = G.col;
				g.fillRect(x, 12, 6, 3);
				g.fillStyle = "#fff";
				g.fillRect(x + 4, 13, 2, 2);
			} else if (id === "skyline" || id === "orbit") {
				g.fillStyle = G.col;
				[
					[101, 14],
					[125, 9],
					[405, 12],
					[429, 16]
				].forEach(function (v, i) {
					g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 1.2 + i);
					g.fillRect(v[0], v[1], 2.5, 2);
				});
			} else {
				g.fillStyle = G.col;
				var step = Math.floor(t * 10) % 36;
				g.fillRect(118 + step * 3, id === "starport" ? 18 : 11, 6, 2);
				g.fillStyle = "#fff";
				g.fillRect(122 + step * 3, id === "starport" ? 18 : 11, 2, 2);
			}
		});
	}
	function lightPass(g, G, t, anchor) {
		// A brief reflection travels along an edge once per cycle, leaving the camera clear.
		var phase = (t / 6 + 0.12) % 1;
		if (phase > 0.48) return;
		var x = G.w * (0.22 + (0.59 * phase) / 0.48),
			y = G.wd * 0.4,
			span = Math.min(34, G.w * 0.07);
		corner(g, G, anchor, 1, function () {
			if (x - span < G.r || x + span > G.w - G.r) return;
			var grad = g.createLinearGradient(x - span, 0, x + span, 0);
			grad.addColorStop(0, "rgba(255,255,255,0)");
			grad.addColorStop(0.5, "rgba(255,255,255,.9)");
			grad.addColorStop(1, "rgba(255,255,255,0)");
			g.fillStyle = grad;
			g.globalAlpha = Math.sin((Math.PI * phase) / 0.48);
			g.fillRect(x - span, y, 2 * span, Math.max(1, G.wd * 0.24));
		});
	}
	SSO.addFacecamDesigns = function (register, loop, mix) {
		var presets = [];
		Object.keys(designs).forEach(function (family) {
			var spec = families[family];
			designs[family].forEach(function (d) {
				var id = "cam-" + d[0],
					art = {
						still: function (g, G) {
							still(g, G, family, d, loop, mix);
						}
					};
				if (d[5]) {
					art.fps = 15;
					art.frame = function (g, G, state, t) {
						animate(g, G, t, d);
					};
				}
				register(id, d[1], art);
				presets.push({
					name: d[1],
					tags: spec.tags.concat(d[6] || []),
					thumbnail: "thumbs/frames/" + d[0] + ".webp",
					motionPreview: !!d[5],
					values: { style: id, color: d[2], color2: d[3], width: spec.width, radius: spec.radius, inset: 8 }
				});
			});
		});
		return presets;
	};
})();
