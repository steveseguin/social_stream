/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Sprites, colours and lettering for the 8-bit game that plays itself (retroplay.js). Load this before it. ASCII only.
   Every sprite is a list of text rows: one character per art pixel, "." is see-through, and each other character names a
   colour in PAL below. Characters 5 6 7 are the hero's armour (light, mid, dark) and 8 9 the trim, which the game recolours.
   Everything faces right except the enemies, which face left (the way they come at the hero). All of it is original art. */
(function () {
	"use strict";
	var A = {};

	// character, colour
	A.PAL = [
		["k", "0c0c18"], ["w", "ffffff"], ["1", "d4dcec"], ["2", "98a4bc"], ["3", "5c6888"], ["4", "20263e"],
		["r", "ff8878"], ["R", "e4403c"], ["q", "8c1c30"],
		["o", "ffc878"], ["O", "f48a2c"], ["p", "a84c18"],
		["y", "fff6a8"], ["Y", "ffd23c"], ["u", "c0881c"],
		["g", "b0f478"], ["G", "4cbc48"], ["h", "1c6c38"],
		["t", "94f4e0"], ["T", "2cbcac"], ["v", "146a68"],
		["c", "c4f6ff"], ["C", "48ccf8"], ["x", "1c7cc0"],
		["b", "88b4ff"], ["B", "3c6ce4"], ["n", "1c2c90"],
		["m", "ffb4e0"], ["M", "ec54b0"], ["j", "801c7c"],
		["l", "ccacff"], ["L", "8c5ce4"], ["i", "42288c"],
		["s", "ffdcb4"], ["S", "eca470"], ["z", "a45c3c"],
		["e", "cc9458"], ["E", "8c5a30"], ["f", "4c2c1c"],
		["5", "f0f4ff"], ["6", "b4c4e4"], ["7", "6474a4"], ["8", "ffa040"], ["9", "c84a1c"]
	];

	// ---------------------------------------------------------------- the hero: a small robot with a screen for a face
	// Built from a head and arms (18 rows) over a pair of legs (6 rows), so every pose shares the same head.
	A.HERO = {
		head: [
			"........k88k",
			"........k89k",
			".........kk",
			"....kkkkkkkkkkk",
			"...k55555555566k",
			"..k5555555555666k",
			"..k555kkkkkkkkk67k",
			"..k55k444444444k7k",
			"", "",
			"..k56k444444444k7k",
			"..k566kkkkkkkkk77k",
			"...k6666666667777k",
			"....kkkkkkkkkkkkk"
		],
		eyes: {
			open: ["..k55k444wc4wc4k7k", "..k56k444cc4cc4k7k"],
			blink: ["..k55k444444444k7k", "..k56k444cc4cc4k7k"],
			hurt: ["..k55k444r444r4k7k", "..k56k4444r4r44k7k"],
			glad: ["..k55k444cc4cc4k7k", "..k56k444c44c44k7k"]
		},
		arms: {
			idle: [
				"...k67k556666k56k",
				"...k67k5c6666k56k",
				"...k89k566667k88k",
				"....kkk677777kkk"
			],
			runf: [
				"..k67kk556666kk56k",
				".k67k.k5c6666k.k56k",
				".k89k.k566667k.k88k",
				"..kk..k677777k..kk"
			],
			runb: [
				"....k6k556666k6k",
				"...k67k5c6666k67k",
				"...k89k566667k89k",
				"....kkk677777kkk"
			],
			shoot: [
				"...k67k556666kkkkkkkkkk",
				"...k67k5c6666k5668k222ck",
				"...k89k566667kkkkk9k3kkk",
				"....kkk677777k...kkkk"
			]
		},
		// rows 11 to 17 with both arms thrown up (jumping, falling, cheering)
		up: [
			"kkk566kkkkkkkkk77kkk",
			"k98k6666666667777k89k",
			"k99kkkkkkkkkkkkkkk99k",
			".kk6k.k556666k.k6kk",
			"...kk.k5c6666k.kk",
			"......k566667k",
			"......k677777k"
		],
		legs: {
			stand: [
				"......k67kk67k",
				"......k67kk67k",
				".....k888kk888k",
				".....k8889k8889k",
				".....k8999k8999k",
				".....kkkkkkkkkkk"
			],
			a: [
				".....k666666k",
				"....k67kkkk67k",
				"..kk88k....k67k",
				".k8889k....k888k",
				".k999k.....k8889k",
				"..kkk......kkkkkk"
			],
			b: [
				"......k6666k",
				"......k6767k",
				".....k88k67k",
				".....k89k888k",
				"......kkk8889k",
				".........kkkkk"
			],
			c: [
				".....k666666k",
				"...kk67kkkk67k",
				"..k888k....k67k",
				"..k99k......k888k",
				"...kk.......k8889k",
				"............kkkkkk"
			],
			d: [
				"......k6666k",
				"......k6767k",
				"......k67k88k",
				".....k888k89k",
				".....k8889kkk",
				".....kkkkkk"
			],
			jump: [
				".....k666666k",
				"....k67k..k67k",
				"...k888k..k888k",
				"...k8889k.k8889k",
				"....kkkk...kkkk",
				""
			],
			fall: [
				"......k67kk67k",
				"......k67kk67k",
				"......k67kk67k",
				".....k888kk888k",
				".....k899kk899k",
				"......kkk..kkk"
			]
		},
		// seen from behind, on a ladder
		climb: [
			[
				"........k88k",
				"........k89k",
				".........kk",
				"....kkkkkkkkkkk",
				"...k55555555566k",
				"..k5555555556666k",
				"..k5555555566667k",
				"..k5556666666667k.kkk",
				"..k556k6k6k66677kk88k",
				"..k566k6k6k66777kk89k",
				"..k5666666666777kk6k",
				"..k6666666677777k6k",
				"...k666666777777kk",
				"..kkkkkkkkkkkkkkk",
				".k88k56666667k",
				".k89k56666667k",
				"..kkk56666677k",
				"....k67777777k",
				"....k67k..k67k",
				"....k67k.k888k",
				"...k888k.k889k",
				"...k889k..kkk",
				"....kkk",
				""
			],
			[
				"........k88k",
				"........k89k",
				".........kk",
				"....kkkkkkkkkkk",
				"...k55555555566k",
				"..k5555555556666k",
				"..k5555555566667k",
				"kkk5556666666667k",
				"k88k56k6k6k66677k",
				"k89k66k6k6k66777k",
				".k6k666666666777k",
				"..k6k66666677777k",
				"...kk66666777777k",
				"....kkkkkkkkkkkkkk",
				"....k56666667k88k",
				"....k56666667k89k",
				"....k56666677kkk",
				"....k67777777k",
				"....k67k..k67k",
				"...k888k..k67k",
				"...k889k.k888k",
				"....kkk..k889k",
				"..........kkk",
				""
			]
		]
	};

	// ---------------------------------------------------------------- enemies (facing left)
	A.S = {
		// a dome on two springs that hops along
		hop0: [
			"....kkkkkkkk",
			"..kkOOOOOOOOkk",
			".kOooOOOOOOOOpk",
			".kOokkkkOOOOOpk",
			"kOOkwwCCkOOOOppk",
			"kOOkwCCxkOOOpppk",
			"kOOOkkkkOOOppppk",
			".kkkkkkkkkkkkkk",
			"..k22k....k22k",
			".k1223k..k1223k",
			".kkkkkk..kkkkkk"
		],
		hop1: [
			"....kkkkkkkk",
			"..kkOOOOOOOOkk",
			".kOooOOOOOOOOpk",
			".kOokkkkOOOOOpk",
			"kOOkwwCCkOOOOppk",
			"kOOkwCCxkOOOpppk",
			"kOOOkkkkOOOppppk",
			".kkkkkkkkkkkkkk",
			"...k2k....k2k",
			"...k3k....k3k",
			"...k2k....k2k",
			"...k3k....k3k",
			"..k122k..k122k",
			".k1223k..k1223k",
			".kkkkkk..kkkkkk"
		],
		// a flying pod under a rotor
		drone0: [
			".11111k..k11111",
			"......k22k",
			"....kkkkkkkk",
			"...kTTTTTTTTk",
			"..kTttTTTTTTvk",
			".kTkkkkkTTTTvvk",
			".kkRrwkkTTTTvvk",
			".kkRRrkkTTTvvvk",
			".kTkkkkkTTvvvvk",
			"..kTTTTTTvvvvk",
			"...kkvvvvvvkk",
			".....kkkkkk",
			"....k3k..k3k",
			"....kk....kk"
		],
		drone1: [
			"....11k..k11",
			"......k22k",
			"....kkkkkkkk",
			"...kTTTTTTTTk",
			"..kTttTTTTTTvk",
			".kTkkkkkTTTTvvk",
			".kkRrwkkTTTTvvk",
			".kkRRrkkTTTvvvk",
			".kTkkkkkTTvvvvk",
			"..kTTTTTTvvvvk",
			"...kkvvvvvvkk",
			".....kkkkkk",
			"....k3k..k3k",
			"....kk....kk"
		],
		// a wheel with an eye in its hub (the game adds the turning tread)
		roll: [
			".....kkkkkk",
			"...kk222222kk",
			"..k2222222222k",
			".k222kkkkkk222k",
			".k22kLLLLLLk22k",
			"k22kLllLLLLLk22k",
			"k22kLlkkkkLLk22k",
			"k22kLkwCCkLLk22k",
			"k22kLkCCxkLik22k",
			"k22kLLkkkkiik22k",
			"k22kLLLLLiiik22k",
			".k22kLLLiiik22k",
			".k222kkkkkk222k",
			"..k2222222222k",
			"...kk222222kk",
			".....kkkkkk"
		],
		// an armoured gun that lifts its shell to fire
		tur0: [
			".....kkkkkk",
			"...kk111111kk",
			"..k1122222223k",
			".k112222222233k",
			".k222222223333k",
			".kkkkkkkkkkkkkk",
			".k3k33333333k3k",
			"kk4k44444444k4kk",
			"k33333333333333k",
			"k34444444444443k",
			"kkkkkkkkkkkkkkkk"
		],
		tur1: [
			".....kkkkkk",
			"...kk111111kk",
			"..k1122222223k",
			".k112222222233k",
			".k222222223333k",
			".kkkkkkkkkkkkkk",
			"....k4k..k4k",
			"kkkkkkkkkkk4k",
			"kRr33333334k4k",
			"kkkkkkkkkkk4k",
			"....k4k..k4k",
			".k3k33333333k3k",
			"kk4k44444444k4kk",
			"k33333333333333k",
			"k34444444444443k",
			"kkkkkkkkkkkkkkkk"
		],
		// a bat-winged thing for the castle and the night
		bat0: [
			"kk..........kk",
			"kjk..k..k..kjk",
			"kjjkkjkkjkkjjk",
			"kjLjjLLLLjjLjk",
			".kLLLkYkYLLLk",
			"..kjLLLLLLjk",
			"...kkjLLjkk",
			".....kjjk",
			"......kk"
		],
		bat1: [
			".....k..k",
			"....kjkkjk",
			"..kkjLLLLjkk",
			".kjLLkYkYLLjk",
			"kjLLjLLLLjLLjk",
			"kjjk.kjjk.kjjk",
			"kjk...kk...kjk",
			"kk..........kk"
		],
		// a snapping fish for under the sea
		fish0: [
			"....kkkkkk",
			"..kkRRRRRRkk...k",
			".kRrrRRRRRRRk.kRk",
			"kwkRRRRRRRRRRkRRk",
			"kkkRRRkRRRRRqkRqk",
			".kwwkRRRRRRqqkqqk",
			"..kkRRRRRqqqk.kqk",
			"....kkqqqkkk...k",
			"......kkk"
		],
		fish1: [
			"....kkkkkk",
			"..kkRRRRRRkk..k",
			".kRrrRRRRRRRkkRk",
			"kwkRRRRRRRRRRRRk",
			".kkRRRkRRRRRqRqk",
			"kwwkRRRRRRRqqqqk",
			".kkkRRRRRqqqkkqk",
			"....kkqqqkkk..k",
			"......kkk"
		],
		// a beetle that scuttles
		bug0: [
			"....kkkkkkk",
			"..kkGGGGGGGkk",
			".kGggGGGkGGGhk",
			"kkGgGGGGkGGhhhk",
			"kYkGGGGGkGhhhhk",
			"kkkkkkkkkkkkkkk",
			".k.k..k..k..k",
			"k..k.k...k...k"
		],
		bug1: [
			"....kkkkkkk",
			"..kkGGGGGGGkk",
			".kGggGGGkGGGhk",
			"kkGgGGGGkGGhhhk",
			"kYkGGGGGkGhhhhk",
			"kkkkkkkkkkkkkkk",
			"..k.k.k.k..k",
			"..k..k..k...k"
		],
		// a penguin that slides on its front
		peng0: [
			".....kkkkkkk",
			"...kkBBBBBBBkk",
			".kkBBBBBBBBBBBk",
			"kOkwkBBBBBBBBBnk",
			"kOOkkBBBBBBBBnnk.k",
			".kkwwwwwwwBBnnnkkk",
			"..kwwwww11111kkOk",
			"...kkkkkkkkkkk.kk"
		],
		peng1: [
			".....kkkkkkk",
			"...kkBBBBBBBkk",
			".kkBBBBBBBBBBBk",
			"kOkwkBBBBBBBBBnk..k",
			"kOOkkBBBBBBBBnnkkOk",
			".kkwwwwwwwBBnnnkkk",
			"..kwwwww11111kk",
			"...kkkkkkkkkkk"
		],

		// ------------------------------------------------------------ shots, pick-ups, little signs
		shot: [
			".YYYY",
			"YywwwY",
			"YywwwY",
			".YYYY"
		],
		orb0: [
			".RRRR",
			"RrwwrR",
			"RwwwwR",
			"RwwwwR",
			"RrwwrR",
			".RRRR"
		],
		orb1: [
			".OOOO",
			"OoyyoO",
			"OywwyO",
			"OywwyO",
			"OoyyoO",
			".OOOO"
		],
		pel0: [
			".kkkk",
			"kywwYk",
			"kwwYYk",
			"kwYYuk",
			"kYYuuk",
			".kkkk"
		],
		pel1: [
			".kkkk",
			"kwwwyk",
			"kwwyYk",
			"kwyYYk",
			"kyYYuk",
			".kkkk"
		],
		cap0: [
			"..kkkkkkkk",
			".k12kywYk23k",
			"k12kywwYYk3k",
			"k12kwwYYYk3k",
			"k12kwYYYuk3k",
			"k12kYYYuuk3k",
			"k23kYYuuuk4k",
			".k23kYuuk34k",
			"..kkkkkkkk"
		],
		cap1: [
			"..kkkkkkkk",
			".k12kwwyk23k",
			"k12kwwwyYk3k",
			"k12kwwyYYk3k",
			"k12kwyYYYk3k",
			"k12kyYYYuk3k",
			"k23kYYYuuk4k",
			".k23kYYuk34k",
			"..kkkkkkkk"
		],
		gear0: [
			"...kkk",
			".kkYYYkk",
			".kYYyYYk",
			"kYYkkkYYk",
			"kYykwkYuk",
			"kYYkkkuuk",
			".kYYuuuk",
			".kkuuukk",
			"...kkk"
		],
		gear1: [
			".k.kkk.k",
			"kYkYYYkYk",
			".kYYyYYk",
			"kYYkkkYYk",
			"kYykwkYuk",
			"kYYkkkuuk",
			".kYYuuuk",
			"kYkuuukuk",
			".k.kkk.k"
		],
		bolt: [
			"...kkk",
			"..kYYk",
			".kYYk",
			"kYYYkkk",
			"kkkYYYk",
			"..kYYk",
			".kYYk",
			".kkk"
		],
		// a spike, tiled along the bottom of a pit
		spike: [
			"...kk",
			"...k1k",
			"..k12k",
			"..k123k",
			".k1223k",
			".k12233k",
			"k122333k",
			"kkkkkkkk"
		]
	};

	// ---------------------------------------------------------------- lettering, 5 x 7
	A.FONT = {
		"0": "01110/10001/10011/10101/11001/10001/01110", "1": "00100/01100/00100/00100/00100/00100/01110",
		"2": "01110/10001/00001/00010/00100/01000/11111", "3": "11110/00001/00001/01110/00001/00001/11110",
		"4": "00010/00110/01010/10010/11111/00010/00010", "5": "11111/10000/11110/00001/00001/10001/01110",
		"6": "00110/01000/10000/11110/10001/10001/01110", "7": "11111/00001/00010/00100/01000/01000/01000",
		"8": "01110/10001/10001/01110/10001/10001/01110", "9": "01110/10001/10001/01111/00001/00010/01100",
		A: "01110/10001/10001/11111/10001/10001/10001", B: "11110/10001/10001/11110/10001/10001/11110",
		C: "01110/10001/10000/10000/10000/10001/01110", D: "11100/10010/10001/10001/10001/10010/11100",
		E: "11111/10000/10000/11110/10000/10000/11111", F: "11111/10000/10000/11110/10000/10000/10000",
		G: "01110/10001/10000/10111/10001/10001/01111", H: "10001/10001/10001/11111/10001/10001/10001",
		I: "01110/00100/00100/00100/00100/00100/01110", J: "00111/00010/00010/00010/00010/10010/01100",
		K: "10001/10010/10100/11000/10100/10010/10001", L: "10000/10000/10000/10000/10000/10000/11111",
		M: "10001/11011/10101/10101/10001/10001/10001", N: "10001/11001/10101/10011/10001/10001/10001",
		O: "01110/10001/10001/10001/10001/10001/01110", P: "11110/10001/10001/11110/10000/10000/10000",
		Q: "01110/10001/10001/10001/10101/10010/01101", R: "11110/10001/10001/11110/10100/10010/10001",
		S: "01111/10000/10000/01110/00001/00001/11110", T: "11111/00100/00100/00100/00100/00100/00100",
		U: "10001/10001/10001/10001/10001/10001/01110", V: "10001/10001/10001/10001/10001/01010/00100",
		W: "10001/10001/10001/10101/10101/11011/10001", X: "10001/10001/01010/00100/01010/10001/10001",
		Y: "10001/10001/01010/00100/00100/00100/00100", Z: "11111/00001/00010/00100/01000/10000/11111",
		"-": "00000/00000/00000/11111/00000/00000/00000", "!": "00100/00100/00100/00100/00100/00000/00100",
		".": "00000/00000/00000/00000/00000/01100/01100", "*": "00000/10001/01010/00100/01010/10001/00000",
		"_": "00000/00000/00000/00000/00000/00000/11111"
	};

	// ---------------------------------------------------------------- other heroes
	// The game now and then turns into another game of the same years, and its hero with it. Each is built like the robot:
	// a head (rows 8 and 9 are the eyes), arms, the arms thrown up, and the robot's legs in other colours (legs: from -> to).
	A.CASTS = {
		// a knight in a plumed helm, shield on the back arm, sword out in front (armour and plume in the suit colours)
		knight: {
			w: 30,
			head: [
				"....kkkk",
				"...k8888k.kkk",
				"..k8888kkk666kkk",
				"..k988k666666666k",
				"...kkk66555555566k",
				"...k6655555555666k",
				"..k66555555556667k",
				"..k665kkkkkkkkk67k",
				"", "",
				"..k666666666k6677k",
				"..k66666666k6k677k",
				"...k6666666667777k",
				"....kkkkkkkkkkkkk"
			],
			eyes: {
				open: ["..k665k4w444w44k7k", "..k666kkkkkkkkkk7k"],
				blink: ["..k665k44444444k7k", "..k666kkkkkkkkkk7k"],
				hurt: ["..k665k4r444r44k7k", "..k666kkkkkkkkkk7k"],
				glad: ["..k665k4w444w44k7k", "..k666kkkkkkkkkk7k"]
			},
			arms: {
				idle: [
					".kbBBkk658856k67k",
					"kbBYBBk658856k67kkkkkkkkk",
					"kBBBBnk668867k88Y111111wk",
					".kkkkkk777777kkkkkkkkkkkk"
				],
				runf: [
					".kbBBkk658856k67k",
					"kbBYBBk658856k67kkkkkkkkk",
					"kBBBBnk668867k88Y111111wk",
					".kkkkkk777777kkkkkkkkkkkk"
				],
				runb: [
					"..kbBBk658856k67k",
					".kbBYBk658856k67kkkkkkkkk",
					".kBBBnk668867k88Y111111wk",
					"..kkkkk777777kkkkkkkkkkkk"
				],
				shoot: [
					".kbBBkk658856kkkkkkkkkkkkkkkk",
					"kbBYBBk658856k678Y111111111wk",
					"kBBBBnk668867kkkkkkkkkkkkkkkk",
					".kkkkkk777777k"
				]
			},
			up: [
				"kkk66666666k6k677kkkkkkkkkkk",
				"kbBk6666666667777k8Y111111wk",
				"kBBkkkkkkkkkkkkkkkkkkkkkkkkk",
				".kk6k.k658856k.k6k",
				"...kk.k658856k.kk",
				"......k668867k",
				"......k777777k"
			],
			legs: { "8": "5", "9": "7" }
		},
		// a ninja in blue, headband (in the trim colour) streaming behind, throwing stars
		ninja: {
			w: 26,
			head: [
				"", "", "",
				"....kkkkkkkkkkk",
				"...kBBnnnnnnnn4k",
				"..kBnnnnnnnnnn44k",
				"kkk88888888888889k",
				"k8kBnnkkkkkkkkkk4k",
				"", "",
				"..kBnnkkkkkkkkk44k",
				"..kBnnnnnnnnnn444k",
				"...knnnnnnnnn4444k",
				"....kkkkkkkkkkkkk"
			],
			eyes: {
				open: ["k9kBnnkskssskssk4k", ".kkBnnkssssssssk4k"],
				blink: ["k9kBnnkssssssssk4k", ".kkBnnkskksskksk4k"],
				hurt: ["k9kBnnksrsssrssk4k", ".kkBnnkssssssssk4k"],
				glad: ["k9kBnnkskssskssk4k", ".kkBnnkssssssssk4k"]
			},
			arms: {
				idle: [
					"...k4nknnnn44kn4k",
					"...k4nkn88n44kn4k",
					"...kssknnnn44kssk",
					"....kkk444444kkk"
				],
				runf: [
					"kkkkkkknnnn44k",
					"ksn4nnkn88n44k",
					"kkkkkkknnnn44k",
					"......k444444k"
				],
				runb: [
					".kkkkkknnnn44k",
					"ksn4nnkn88n44k",
					".kkkkkknnnn44k",
					"......k444444k"
				],
				shoot: [
					"...k4nknnnn44kkkkkk",
					"...k4nkn88n44kn4nsk",
					"...kssknnnn44kkkkkk",
					"....kkk444444k"
				]
			},
			up: [
				"kkkBnnnnnnnnnn444kkk",
				"ksnknnnnnnnnn4444knsk",
				"k4nkkkkkkkkkkkkkkkn4k",
				".kknk.knnnn44k.knkk",
				"...kk.kn88n44k.kk",
				"......knnnn44k",
				"......k444444k"
			],
			legs: { "6": "n", "7": "4", "8": "B", "9": "4" }
		}
	};

	// More heroes for the platformer to turn into. Each is a head of its own on the
	// robot's arms and legs: body says which colours the robot's armour (5 6 7), trim (8 9), chest light (c) and blaster
	// (1 2 3) become, legs the same for the legs.
	// a cat in a moderator-green hoodie
	A.CASTS.cat = {
		w: 26, body: {"1":"o","2":"O","3":"p","5":"g","6":"G","7":"h","8":"O","9":"p","c":"w"}, legs: {"6":"G","7":"h","8":"O","9":"p"},
		head: [
				"..kk..........kk",
				".kOOk........kOOk",
				".kOmOkkkkkkkkOmOk",
				"..kOOOOOOOOOOOOOOk",
				"..kOoOOOOOOOOOOOpk",
				"..kOoOOOOOOOOOOOpk",
				"..kOOOOOOOOOOOOOpk",
				"..kOOOOOOOOOOOOOpk",
				"", "",
				"..kOOwwwwwwmwwwwpk",
				"..kOOwwwwkwkwkwwpk",
				"...kOOwwwwwwwwwppk",
				"....kkkkkkkkkkkkk"
		],
		eyes: {
				open: ["..kOOOkwGkOOkwGkpk", "..kOOOkGGkOOkGGkpk"],
				blink: ["..kOOOOOOOOOOOOOpk", "..kOOOkkkkOOkkkkpk"],
				hurt: ["..kOOOkrkkOOkkrkpk", "..kOOOkkrkOOkrkkpk"],
				glad: ["..kOOOkkkkOOkkkkpk", "..kOOOkOOkOOkOOkpk"]
		}
	};
	// a streamer: headset, microphone, bright hoodie
	A.CASTS.live = {
		w: 26, body: {"1":"s","2":"s","3":"S","5":"l","6":"L","7":"i","8":"s","9":"S","c":"c"}, legs: {"6":"B","7":"n","8":"w","9":"2"},
		head: [
				"",
				"",
				"....kkkkkkkkkkk",
				"...k44444444444k",
				"..kEEEEEEEEEEEEEfk",
				"..kEeEEEEEEEEEEffk",
				"..k444kssssssssSzk",
				"..k424kssssssssSzk",
				"", "",
				"..k444ksssssssssSk",
				"..k4kkkkkRskksssSk",
				"...kzSSssssssssSzk",
				"....kkkkkkkkkkkkk"
		],
		eyes: {
				open: ["..k444ksswksswksSk", "..k444ksswksswksSk"],
				blink: ["..k444kssssssssSSk", "..k444ksskksskksSk"],
				hurt: ["..k444ksskksskksSk", "..k444kssrrssrrsSk"],
				glad: ["..k444ksskksskksSk", "..k444kssssssssSSk"]
		}
	};
	// a gamer grandmother: grey bun, glasses, a cardigan
	A.CASTS.nana = {
		w: 26, body: {"1":"s","2":"s","3":"S","5":"m","6":"M","7":"j","8":"s","9":"S","c":"w"}, legs: {"6":"L","7":"i","8":"e","9":"E"},
		head: [
				"...kkkk",
				"..k1122k",
				"..k1222kkkkkkkkk",
				"..k12221111111123k",
				"..k12111111111123k",
				"..k121sssssssss23k",
				"..k12ssssssssssS3k",
				"..k12kkkkskkkksS3k",
				"", "",
				"..k12kkkkskkkksS3k",
				"..k12ssskkkkssS33k",
				"...k2SsssssssssS3k",
				"....kkkkkkkkkkkkk"
		],
		eyes: {
				open: ["..k12kckkkkckksS3k", "..k12kcckskccksS3k"],
				blink: ["..k12kcckkkccksS3k", "..k12kkkkskkkksS3k"],
				hurt: ["..k12krrkkkrrksS3k", "..k12kcckskccksS3k"],
				glad: ["..k12kckkkkckksS3k", "..k12kcckskccksS3k"]
		}
	};
	// a kid in a dinosaur onesie
	A.CASTS.rex = {
		w: 26, body: {"1":"y","2":"Y","3":"u","5":"g","6":"G","7":"h","8":"Y","9":"u","c":"y"}, legs: {"6":"G","7":"h","8":"Y","9":"u"},
		head: [
				"......k.k.k",
				".....kGkGkGkk",
				"....kkkkkkkkkkk",
				"...kGGGGGGGGGGGk",
				"..kGgGGGGGGGGGGGhk",
				"..kGGwkwkwkwkwkGhk",
				"..kGGkssssssssSGhk",
				"..kGGkssssssssSGhk",
				"", "",
				"..kGGkssskksssSGhk",
				"..kGGkkkkkkkkkkGhk",
				"...kGGGGGGGGGGGhhk",
				"....kkkkkkkkkkkkk"
		],
		eyes: {
				open: ["..kGGksswksswkSGhk", "..kGGksswksswkSGhk"],
				blink: ["..kGGkssssssssSGhk", "..kGGksskksskkSGhk"],
				hurt: ["..kGGksskksskkSGhk", "..kGGkssrrssrrSGhk"],
				glad: ["..kGGksskksskkSGhk", "..kGGkssssssssSGhk"]
		}
	};
	// a capybara, perfectly calm, an orange on its head
	A.CASTS.capy = {
		w: 26, body: {"1":"e","2":"E","3":"f","5":"e","6":"E","7":"f","8":"E","9":"f","c":"e"}, legs: {"6":"E","7":"f","8":"f","9":"k"},
		head: [
				".......kGk",
				"......kOOOk",
				"...kkkkOoOOkkkk",
				"..keeeeeeeeeeeeEEk",
				"..keeeeeeeeeeeeEEk",
				"..keeeeeeeeeeeeEEk",
				"..keeeeeeeeeeeeEEk",
				"..keeeeeeeeeeeEEEk",
				"", "",
				"..keeeeeeeEEEEEEEk",
				"..keeeeeeEEfEEfEEk",
				"...keeeeEEEEEEEEEk",
				"....kkkkkkkkkkkkk"
		],
		eyes: {
				open: ["..keeeeekkeeeekkEk", "..keeeeekkeeeekkEk"],
				blink: ["..keeeeeeeeeeeeEEk", "..keeeeekkeeeekkEk"],
				hurt: ["..keeeeerkeeeerkEk", "..keeeeekreeeekrEk"],
				glad: ["..keeeeeeeeeeeeEEk", "..keeeeekkeeeekkEk"]
		}
	};
	// what the capybara throws
	A.S.fruit0 = [".kGGk", "kOoOOk", "kOOOOk", "kOOOpk", ".kppk"];
	A.S.fruit1 = [".kGk", "kOOoOk", "kOOOOk", "kOOOpk", ".kppk"];

	// ---------------------------------------------------------------- bosses (facing left)
	// rows, and "alt": the rows that differ in the second frame (row number -> row). The game recolours them per stage:
	// the letters O o p are the body's colour.
	A.BOSS = {
		// a heavy machine that leaps and comes down hard
		stomp: {
			rows: [
				"........kkkkkkkkkk",
				"......kkOOOOOOOOOOkk",
				".....kOoooOOOOOOOOOpk",
				"....kOooOOOOOOOOOOOppk",
				"....kOoOOOOOOOOOOOOpppk",
				"...kOOkkkkkkkkkkkkOOpppk",
				"...kOk4444444444444kOppk",
				"...kOkRrw4444Rrw444kOppk",
				"...kOkRRr4444RRr444kOppk",
				"...kOk4444444444444kOppk",
				"...kOOkkkkkkkkkkkkkOOppk",
				".kkkOOOOOOOOOOOOOOOOpppkkk",
				"k22kkOOOk22222222kOOppkk22k",
				"k123kOOk2111111112kOppk123k",
				"k123kOOk2122222212kOppk123k",
				"k233kOOk2222222222kOppk233k",
				"kkkkkOOOkkkkkkkkkkOOppkkkkk",
				"k1223kOOOOOOOOOOOOpppk1223k",
				"k1233kkOOOOOOOOOOpppkk1233k",
				"k2333k.kkkkkkkkkkkkkk.k2333k",
				".kkkk..k223k....k223k..kkkk",
				".......k1223k...k1223k",
				"......k12233k..k12233k",
				"......kkkkkkk..kkkkkkk"
			],
			alt: {
				7: "...kOk4444444444444kOppk",
				8: "...kOkRRr4444RRr444kOppk",
				20: ".kkkk.k1223k....k1223k.kkkk",
				21: "......k12233k..k12233k",
				22: "......kkkkkkk..kkkkkkk",
				23: ""
			}
		},
		// a floating eye with a pod either side
		hover: {
			rows: [
				"............kk",
				"...........kOOk",
				"........kkkkkkkkkkk",
				"......kkOOOOOOOOOOOkk",
				".....kOOooooOOOOOOOOpk",
				"....kOOooOOOOOOOOOOOppk",
				"...kOOoOOkkkkkkkkOOOOppk",
				"..kkOOOOkwwwwwwwwkOOOppkk",
				".k22kOOkwwwRRRRwwwkOOpk22k",
				"k123kOkwwRRrrRRRwwkOpk123k",
				"k123kOkwwRRrwRRRwwkOpk123k",
				"k123kOkwwwRRRRRwwwkOpk123k",
				"k233kOOkwwwwwwwwwkOOpk233k",
				".kkkkOOOkkkkkkkkkOOppkkkk",
				"....kOOOOOOOOOOOOOpppk",
				".....kOOOOOOOOOOppppk",
				"......kkpppppppppppkk",
				"........kkkkkkkkkkk",
				".........kOYYOk",
				"..........kYYk",
				"...........kk"
			],
			alt: {
				18: "..........kYYk",
				19: "..........kOOk",
				20: ""
			}
		}
	};
	// ---------------------------------------------------------------- the internet's own (a modern cast in the old style)
	// a biscuit that rolls at you until you accept it
	A.S.cookie0 = [
		"....kkkkkk",
		"..kkeeeeeekk",
		".keefeeeeeEEk",
		".keeeeeefeEEk",
		"keeekkeekkeEEk",
		"kefekwekwkeEEk",
		"keeekkeekkefEk",
		"keeeeeeeeeEEEk",
		"keefekkkkeEEEk",
		".keeeeeeeEfEk",
		".keeEEEEEEEEk",
		"..kkEEEEEEkk",
		"....kkkkkk"
	];
	A.S.cookie1 = [
		"....kkkkkk",
		"..kkeeefeekk",
		".keeeeeeeeEEk",
		".kefeeeeeeEEk",
		"keeekkeekkeEEk",
		"keeekwekwkfEEk",
		"keeekkeekkeEEk",
		"kefeeeeeeeEEEk",
		"keeeekkkkeEfEk",
		".keeeefeeEEEk",
		".keeEEEEEEEEk",
		"..kkEEfEEEkk",
		"....kkkkkk"
	];
	// a window nobody asked for, walking
	A.S.popup0 = [
		"kkkkkkkkkkkkkkkk",
		"kBBBBBBBBBBBkRRk",
		"kbbbbbbbbbbbkRRk",
		"kkkkkkkkkkkkkkkk",
		"k11111111111111k",
		"k1kk11111111kk1k",
		"k11kk111111kk11k",
		"k11111111111111k",
		"k111kkkkkkkk111k",
		"k111kGGGGGGk111k",
		"k111kkkkkkkk111k",
		"k11111111111112k",
		"kkkkkkkkkkkkkkkk",
		"...k2k....k2k",
		"..kk3k....k3kk"
	];
	A.S.popup1 = [
		"kkkkkkkkkkkkkkkk",
		"kBBBBBBBBBBBkRRk",
		"kbbbbbbbbbbbkRRk",
		"kkkkkkkkkkkkkkkk",
		"k11111111111111k",
		"k1kk11111111kk1k",
		"k11kk111111kk11k",
		"k11111111111111k",
		"k111kkkkkkkk111k",
		"k111kGGGGGGk111k",
		"k111kkkkkkkk111k",
		"k11111111111112k",
		"kkkkkkkkkkkkkkkk",
		"....k2k..k2k",
		"....k3kk.k3kk"
	];
	// a notification that will not stop ringing
	A.S.bell0 = [
		".....kk",
		"....kYYk",
		"...kYyyYk",
		"..kYyyYYYk",
		"..kYyYYYYk",
		".kYYkYYkYYk",
		".kYYkYYkYYk",
		".kYYYYYYYuk",
		"kYYYYYYYYuuk",
		"kkkkkkkkkkkk",
		"....kRRk",
		".....kk"
	];
	A.S.bell1 = [
		"......kk",
		".....kYYk",
		"....kYyyYk",
		"...kYyyYYYk",
		"..kYyYYYYYk",
		".kYYkYYkYYk",
		".kYYkYYkYYk",
		"kYYYYYYYYuk",
		"kYYYYYYYuuk",
		"kkkkkkkkkkk",
		".kRRk",
		"..kk"
	];
	// post you did not want, on wings
	A.S.mail0 = [
		"kk............kk",
		"k1k.kkkkkkkk.k1k",
		"k11kk111111kk11k",
		".k1k1k1111k1k1k",
		"..kk11k11k11kk",
		"...k1k1kk1k1k",
		"...k1kRk1kRk1k",
		"...k111111112k",
		"...kkkkkkkkkkk"
	];
	A.S.mail1 = [
		"....kkkkkkkk",
		"...kk111111kk",
		".kkk1k1111k1kkk",
		"k11k11k11k11k11k",
		"k1kk1k1kk1k1kk1k",
		"kk.k1kRk1kRk1.kk",
		"...k111111112k",
		"...kkkkkkkkkkk"
	];
	// an advert that shuts tight, then opens up and shouts
	A.S.adbox0 = [
		"kkkkkkkkkkkkkkkk",
		"kYYYYYYYYYYYYYYk",
		"kYYYkYYYkkYYYYYk",
		"kYYkYkYYkYkYYYYk",
		"kYYkkkYYkYkYYYYk",
		"kYYkYkYYkYkYYYYk",
		"kYYkYkYYkkYYYYYk",
		"kYYYYYYYYYYYYYuk",
		"kuuuuuuuuuuuuuuk",
		"kkkkkkkkkkkkkkkk",
		"....k3k..k3k",
		"...kkkkkkkkkk"
	];
	A.S.adbox1 = [
		"kkkkkkkkkkkkkkkk",
		"kYYYkYYYkkYYYYYk",
		"kYYkYkYYkYkYYYYk",
		"kYYkkkYYkYkYYYYk",
		"kYYkYkYYkkYYYYuk",
		"kkkkkkkkkkkkkkkk",
		"kk..k4k..k4k",
		"kRkkkkkkk.k4k",
		"kRr33333kkk4k",
		"kRkkkkkkk.k4k",
		"kk..k4k..k4k",
		"kuuuuuuuuuuuuuuk",
		"kkkkkkkkkkkkkkkk",
		"....k3k..k3k",
		"...kkkkkkkkkk"
	];
	// what the advert shouts
	A.S.at0 = [
		".YYYYY",
		"Y.....Y",
		"Y.YYY.Y",
		"Y.Y.Y.Y",
		"Y.YYYY",
		"Y",
		".YYYYY"
	];
	A.S.at1 = [
		".wwwww",
		"w.....w",
		"w.www.w",
		"w.w.w.w",
		"w.wwww",
		"w",
		".wwwww"
	];
	// Their bosses. ai: which of the two ways of fighting it has. (BUFFERING, a ring of dots, is drawn by the game.)
	A.BOSS.popup = {
		ai: "stomp", name: "POP-UP AD",
		rows: [
			"kkkkkkkkkkkkkkkkkkkkkkkkkk",
			"kBBBBBBBBBBBBBBBBBBkRRRRRk",
			"kBbbBBBBBBBBBBBBBBBkRwRwRk",
			"kBBBBBBBBBBBBBBBBBBkRRwRRk",
			"kBBBBBBBBBBBBBBBBBBkRwRwRk",
			"kkkkkkkkkkkkkkkkkkkkkkkkkk",
			"k111111111111111111111111k",
			"k11kkkk111111111kkkk11111k",
			"k111kkkk1111111kkkk111111k",
			"k1111kwwk11111kwwk1111111k",
			"k1111kRwk11111kRwk1111111k",
			"k1111kkkk11111kkkk1111111k",
			"k111111111111111111111111k",
			"k1111kkkkkkkkkkkkkk111111k",
			"k1111kwkwkwkwkwkwkk111111k",
			"k1111kkkkkkkkkkkkkk111111k",
			"k111111111111111111111111k",
			"k11kkkkkkkk11kkkkkkkk1111k",
			"k11kGGGGGGk11kRRRRRRk1112k",
			"k11kkkkkkkk11kkkkkkkk1122k",
			"kkkkkkkkkkkkkkkkkkkkkkkkkk",
			"....k223k........k223k",
			"...k1223k.......k1223k",
			"...kkkkkk.......kkkkkk"
		],
		alt: {
			13: "k1111kkkkkkkkkkkkkk111111k",
			14: "k1111k444444444444k111111k",
			15: "k1111kwkwkwkwkwkwkk111111k",
			21: "...k1223k.......k1223k",
			22: "...kkkkkk.......kkkkkk",
			23: ""
		}
	};
	A.BOSS.battery = {
		ai: "stomp", name: "LOW BATTERY",
		rows: [
			".......kkkkkkkk",
			".......k222222k",
			"..kkkkkkkkkkkkkkkkkk",
			".k111111111111111112k",
			".k1kkkkkkkkkkkkkkk12k",
			".k1k4444444444444k12k",
			".k1k4kkk44444kkk4k12k",
			".k1k44kwk444kwk44k12k",
			".k1k44kRk444kRk44k12k",
			".k1k4444444444444k12k",
			".k1k4444kkkkk4444k12k",
			".k1k444k44444k444k12k",
			".k1k4444444444444k12k",
			".k1k4444444444444k12k",
			".k1k4444444444444k12k",
			".k1kRRRRRRRRRRRRRk12k",
			".k1kRrRRRRRRRRRRRk12k",
			".k1kRRRRRRRRRRRRRk12k",
			".k1kkkkkkkkkkkkkkk12k",
			".k222222222222222222k",
			"..kkkkkkkkkkkkkkkkkk",
			"....k223k....k223k",
			"...k1223k...k1223k",
			"...kkkkkk...kkkkkk"
		],
		alt: {
			15: ".k1k4444444444444k12k",
			16: ".k1k4444444444444k12k",
			17: ".k1k4444444444444k12k",
			21: "...k1223k...k1223k",
			22: "...kkkkkk...kkkkkk",
			23: ""
		}
	};
	A.BOSS.spam = {
		ai: "hover", name: "SPAM STORM",
		rows: [
			"kk....................kk",
			"kRk..kkkkkkkkkkkkkk..kRk",
			"kRRkk11111111111111kkRRk",
			"kRRRk1k1111111111k1kRRRk",
			".kRRk11k11111111k11kRRk",
			".kRRk111k111111k111kRRk",
			"..kRk1111k1111k1111kRk",
			"..kkk1kkk1kkkk1kkk1kkk",
			"....k1kwk111111kwk1k",
			"....k1kRk111111kRk1k",
			"....k11111111111111k",
			"....k111kkkkkkkk111k",
			"....k11kwkwkwkwkk11k",
			"....k111kkkkkkkk111k",
			"....k11111111111122k",
			"....kkkkkkkkkkkkkkkk"
		],
		alt: {
			0: "",
			1: ".....kkkkkkkkkkkkkk",
			2: "...kk11111111111111kk",
			3: ".kkkk1k1111111111k1kkkk",
			4: "kRRRk11k11111111k11kRRRk",
			5: "kRRkk111k111111k111kkRRk",
			6: "kRk.k1111k1111k1111k.kRk",
			7: "kk..k1kkk1kkkk1kkk1k..kk"
		}
	};
	A.BOSS.stomp.ai = "stomp"; A.BOSS.stomp.name = "CRUSHER";
	A.BOSS.hover.ai = "hover"; A.BOSS.hover.name = "WATCHER";

	// a heart for the knight's energy, and the boss's mark
	A.S.heart = [
		".RR.RR",
		"RrRRRRR",
		"RRRRRRR",
		".RRRRR",
		"..RRR",
		"...R"
	];
	A.S.skull = [
		".kkkkk",
		"kwwwwwk",
		"kwkwkwk",
		"kwwwwwk",
		".kwkwk",
		".kkkkk"
	];

	SSO.rpArt = A;
})();
