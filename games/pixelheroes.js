/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Pixel Heroes: everyone who chats becomes a little 16-bit hero walking along the bottom of the stream, name over head.
// A hero is a knight, mage, archer, rogue or healer: picked from the chatter, or chosen with !class mage. Chatting earns
// XP and levels. Now and then a monster wanders in, and anyone who chats (or types !attack) runs over and hits it.
// The crowd's own commands work too: !jump, !wave or !cheer, !dance, !hug and !duel. crowd-kit.js keeps the crowd.
(function () {
	'use strict';
	var K = window.SSNArcade, STAR = String.fromCharCode(0x2605);
	// A hero frame is FW by FH art pixels: feet on the bottom row, body in the middle. Parts are placed in a 28-wide
	// design space and moved right by X0, which leaves room for a sword held out in front.
	var FW = 36, FH = 30, X0 = 4;
	var CLASSES = ['knight', 'mage', 'archer', 'rogue', 'healer'];
	var WORDS = { knight: 'knight', warrior: 'knight', paladin: 'knight', fighter: 'knight', mage: 'mage', wizard: 'mage', witch: 'mage', sorcerer: 'mage', archer: 'archer', ranger: 'archer', hunter: 'archer', rogue: 'rogue', thief: 'rogue', ninja: 'rogue', assassin: 'rogue', healer: 'healer', cleric: 'healer', priest: 'healer', medic: 'healer' };

	// ---- Colours: light, middle, dark and deep for each material ----
	var BASE = {
		x: ['#191422'], e: ['#191422'], o: ['#7a2233'],
		m: ['#f4f8ff', '#b4c0d4', '#75829c', '#4c566f'],
		g: ['#fff6b0', '#f7c948', '#c0851f', '#84560f'],
		b: ['#c08a58', '#8f5c35', '#613b22', '#412616'],
		w: ['#ffffff', '#ece7dc', '#bdb6b0', '#8d8894'],
		k: ['#666b8c', '#40435e', '#2a2b44', '#1c1b2e'],
		r: ['#ff9c85', '#e5483d', '#a52b36', '#701c2c'],
		j: ['#e0fbff', '#5fd4ff', '#2b8fd6', '#1d5b9c'],
		y: ['#fffbe0', '#ffe45c', '#ffc72e']
	};
	var SKIN = [
		['#ffe9d0', '#f9cfa6', '#d89a72', '#a86a50'], ['#ffdcb8', '#eeb98a', '#c4875c', '#93603f'], ['#f0c08c', '#d49a63', '#a56d40', '#774a2b'],
		['#c99667', '#a26c42', '#774929', '#51301b'], ['#9a6a48', '#74482c', '#52301c', '#371f12']
	];
	var HAIR = [
		['#5a5470', '#2e2a3d', '#1c1a29', '#121019'], ['#a8703f', '#74471f', '#4d2d14', '#33200f'], ['#fff0a0', '#f2c744', '#c08a1e', '#8a5e14'], ['#ff9a5c', '#d9532b', '#9c3320', '#6b2018'],
		['#ffffff', '#d5d9e6', '#9aa1b8', '#6c7390'], ['#8fd0ff', '#4a8fe0', '#2f5fa8', '#213f75'], ['#ffc2dc', '#f07fb0', '#b84f85', '#7f3460'], ['#b9f08a', '#6cc04a', '#3f8a35', '#285c2a']
	];
	// The four shades of any one colour, for the chatter's own cloth.
	function ramp(hex) {
		var n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255];
		function mix(to, t) { return 'rgb(' + Math.round(c[0] + (to[0] - c[0]) * t) + ',' + Math.round(c[1] + (to[1] - c[1]) * t) + ',' + Math.round(c[2] + (to[2] - c[2]) * t) + ')'; }
		return [mix([255, 252, 232], 0.45), hex, mix([44, 24, 78], 0.36), mix([30, 16, 56], 0.6)];
	}

	// ---- Art ----
	// Every picture is rows of letters, one letter for each art pixel: . nothing, c the chatter's cloth, s skin, h hair,
	// m steel, g gold, b leather, w white cloth, k dark cloth, r red, j gem, y glow, e eye, x a dark line, and a comma for
	// a gap that must stay clear. A capital is the same colour one shade darker. Heroes are drawn facing right.
	// The dark outline and the shading are not drawn here: shade() adds them.
	function turn(p) { var out = [], x, y, row; for (y = 0; y < p[0].length; y++) { row = ''; for (x = 0; x < p.length; x++) row += p[p.length - 1 - x].charAt(y); out.push(row); } return out; }
	function pole(head, n) { var p = head.slice(); while (n-- > 0) p.push('.b.'); return p; }

	var SWORD = ['.m..', '.mm.', '.mm.', '.mm.', '.mm.', '.mm.', '.mm.', '.mm.', 'gggg', '.ss.', '.g..'];
	var SHIELD = ['.mmmm.', 'mccccm', 'mcwwcm', 'mcwwcm', 'mccccm', '.mccm.', '..mm..'];
	var STAFF = pole(['jjj', 'jjj', 'jjj', 'gbg'], 18);
	var WAND = ['..y..', '.yjy.', 'yjjjy', '.yjy.', '..y..', '..w..', '..w..', '..w..'];
	var BOW = ['bb..', 'y,b.', 'y,,b', 'y,,b', 'y,,b', 'y,,b', 'y,,b', 'y,,b', 'y,,b', 'y,b.', 'bb..'];
	var ARROW = ['wwwwwwmm'];
	var DAGGER = ['m.', 'mm', 'mm', 'mm', 'gg'], DIRK = turn(DAGGER), STAB = ['gg', 'mm', 'm.'];
	var QUIVER = ['r.r.', 'rrr.', '.bb.', '.bbb', '.bbb', '..bb', '..bb'];
	var TAILS = [['CC....', '.CCC..', '...CCC', '..CC..', '.CC...'], ['......', '...CCC', '.CCC..', 'CC.CC.', '...C..']];
	var CROWN = ['g.g.g', 'ggggg'];
	// Arms: A is the sleeve, which each class colours its own way. The leading arm holds the weapon.
	var LOW = ['AA.', '.AA'], LONG = ['AA..', '.AAA'], FWD = ['AAAA.', '.AAAA'], UP = ['..AA', '..AA', '.AA.', 'AA..'];
	var NDOWN = ['AA', 'AA', 'AA', 'ss'], NUP = ['ss.', 'AA.', 'AA.', '.AA'], NFWD = ['AAAAss', 'AAAA..'];
	var HAND = ['ss'];
	// Legs in a 12-wide box: L and F are the near leg and boot, l and f the far ones.
	var LEGS = {
		stand: ['...LLLlll...', '...LLLlll...', '...LLL.ll...', '...LLL.ll...', '...FFF.ff...', '...FFFFfff..'],
		a: ['...LLLlll...', '...llLLLL...', '..ll..LLL...', '.ll....LLL..', '.ff....FFF..', 'fff....FFFF.'],
		b: ['...LLLlll...', '...LLLlll...', '....LLLll...', '....LLLff...', '....FFFf....', '....FFFF....'],
		c: ['...LLLlll...', '...LLLLll...', '..LLL..lll..', '.LL.....lll.', '.FF.....fff.', 'FFF.....ffff'],
		d: ['...LLLlll...', '...LLLlll...', '...LLLlll...', '...FFFlll...', '....FFfff...', '.....ffff...'],
		jump: ['...LLLlll...', '..LLLLllll..', '..FFL..lff..', '..FF....ff..', '............', '............']
	};
	// A robe instead of legs: R the cloth, Q a fold, H the hem.
	var ROBE = {
		stand: ['..RRRRRRRR..', '..RRQRRRRR..', '.RRRQRRRQRR.', '.RRRQRRRQRR.', '.HHHHHHHHHH.', '...FF..FFF..'],
		a: ['..RRRRRRRR..', '..RRQRRRRR..', '.RRRQRRRQRR.', 'RRRQRRRRQRR.', 'HHHHHHHHHHH.', '..FF....FFF.'],
		c: ['..RRRRRRRR..', '..RRQRRRRR..', '.RRRQRRRQRR.', '.RRRQRRRQRRR', '.HHHHHHHHHHH', '....FFFF....'],
		jump: ['..RRRRRRRR..', '.RRRQRRRRQR.', 'RRRRQRRRRQRR', 'HHHHHHHHHHHH', '...FF..FF...', '............']
	};
	ROBE.b = ROBE.d = ROBE.stand;

	// Each class: its head and chest (16 wide, top row at y), how far from the monster it stands to strike, what it
	// shoots if anything, and its arms in each pose as lists of [part, x, y].
	var KIT = {
		knight: {
			y: 4, reach: 60, legs: LEGS, swap: { L: 'm', l: 'M', F: 'k', f: 'K', A: 'm' }, crown: [CROWN, 13, 5],
			bust: [
				'.....cc.........', '...ccccc........', '..ccccccc.......', '..cccmmmmmm.....', '...cmmmmmmmm....', '...mmmmmmmmmm...', '...mmmmmmmmmm...',
				'...mmmmmmmmmmm..', '...mmMSSSSSSS...', '...mmsssesses...', '...mmsssesses...', '....msssssss....', '....mMSSSSS.....',
				'....mmmmmmmm....', '...mmmccccmmm...', '....mmccccmm....', '.....mccccm.....', '.....bbbbgb.....', '....cccccccc....'
			],
			arm: { hold: [[LOW, 17, 18], [SWORD, 19, 10]], up: [[UP, 18, 15], [SWORD, 19, 5]], strike: [[LOW, 17, 18], [turn(SWORD), 19, 18]] },
			off: { down: [[SHIELD, 7, 17]], up: [[SHIELD, 6, 15]] }
		},
		mage: {
			y: 3, reach: 150, shot: 'bolt', legs: ROBE, swap: { R: 'c', Q: 'C', H: 'C', F: 'b', A: 'c' }, crown: [['g.g.g.g.g.', 'gggggggggg'], 9, 8],
			bust: [
				'.....cc.........', '.....ccc........', '......cccc......', '.....cccccc.....', '....cccccccc....', '...cccccccccc...', '...wwwwwwwgww...',
				'.cccccccccccccc.', '..ChhhSSSSSSSC..', '...hhssssssss...', '...hhsssesses...', '...hhsssesses...', '...hhsssssss....', '...hhhSSSSS.....',
				'....cccccccc....', '...cccccccccc...', '...ccccgccccc...', '....cccccccc....', '....wwwwwgww....', '....cccccccc....'
			],
			arm: { hold: [[STAFF, 20, 6], [LOW, 17, 18], [HAND, 20, 19]], up: [[STAFF, 19, 1], [UP, 18, 15], [HAND, 20, 14]], strike: [[STAFF, 21, 5], [FWD, 17, 18], [HAND, 21, 19]] },
			off: { down: [[NDOWN, 9, 18]], up: [[NUP, 7, 14]] }
		},
		archer: {
			y: 7, reach: 200, shot: 'arrow', legs: LEGS, swap: { L: 'b', l: 'B', F: 'k', f: 'K', A: 'c' }, crown: [CROWN, 12, 5], back: [[[QUIVER, 6, 12]], [[QUIVER, 6, 13]]],
			bust: [
				'.....cccccc.....', '....cccccccc....', '...cccccccccc...', '...cccCCCCCCC...', '...ccChhhhsss...', '...ccCsssssss...', '...cCsssesses...', '...cCsssesses...',
				'...ccCssssss....', '....cCSSSSS.....', '...cccccccccc...', '....cbcccccc....', '....ccbccccc....', '.....ccbccc.....', '.....bbbbgb.....', '....cccccccc....'
			],
			arm: {
				hold: [[BOW, 19, 14], [LONG, 17, 18], [HAND, 21, 19]], up: [[BOW, 19, 9], [UP, 18, 15], [HAND, 21, 14]],
				wind: [[BOW, 20, 13], [FWD, 17, 18], [HAND, 22, 18], [ARROW, 19, 17]], strike: [[BOW, 20, 13], [FWD, 17, 18], [HAND, 22, 18]]
			},
			off: { down: [[NDOWN, 9, 18]], up: [[NUP, 7, 14]] }
		},
		rogue: {
			y: 4, reach: 46, legs: LEGS, swap: { L: 'k', l: 'K', F: 'b', f: 'B', A: 'k' }, crown: [CROWN, 11, 4], back: [[[TAILS[0], 3, 14]], [[TAILS[1], 3, 14]]],
			bust: [
				'......h.........', '...h.hhh..h.....', '...hhhhhhhhh....', '..hhhhhhhhhhh...', '.hhhhhhhhhhhh...', '..hhhhhhhhhhh...', '...cccccccccc...', '...hhhhshhsss...', '...hhhsssssss...', '...hhsssesses...',
				'...hhsssesses...', '...hhCCCCCCC....', '..CCCCCCCCCC....', '....cccccccc....', '....ccckcccc....', '....ccckcccc....', '.....cckccc.....', '.....kkkkgk.....', '....cccccccc....'
			],
			arm: { hold: [[LOW, 17, 18], [DAGGER, 20, 14], [HAND, 20, 19]], up: [[UP, 18, 15], [HAND, 20, 14], [DAGGER, 20, 9]], strike: [[FWD, 17, 18], [['s'], 22, 19], [DIRK, 23, 18]] },
			off: { down: [[NDOWN, 9, 18], [STAB, 9, 22]], up: [[NUP, 7, 14], [DAGGER, 7, 9]], strike: [[NFWD, 11, 19], [DIRK, 17, 19]] }
		},
		healer: {
			y: 7, reach: 110, shot: 'star', legs: ROBE, swap: { R: 'c', Q: 'C', H: 'w', F: 'b', A: 'w' }, crown: [CROWN, 12, 5], gem: ['#f2fff4', '#86f5a2', '#32b868', '#1f7a4b'],
			bust: [
				'.....wwwwww.....', '....wwwwwwww....', '...wwwwwwwwww...', '...wwwWWWWWWW...', '...wwWhhhhsss...', '...wwWsssssss...', '...wWsssesses...', '...wWsssesses...',
				'...wwWssssss....', '....wWSSSSS.....', '...wwwwwwwwww...', '...wwwwgwwwww...', '....cccccccc....', '....cccccccc....', '....wwwwwwww....', '....cccccccc....'
			],
			arm: { hold: [[LONG, 17, 18], [WAND, 20, 11], [HAND, 21, 19]], up: [[UP, 18, 15], [WAND, 19, 6], [HAND, 20, 14]], strike: [[FWD, 17, 18], [turn(WAND), 21, 16], [['s'], 21, 18]] },
			off: { down: [[NDOWN, 9, 18]], up: [[NUP, 7, 14]] }
		}
	};
	KIT.rogue.off.wind = KIT.rogue.off.up;
	// What each frame is made of: which legs, which arm poses, how far the upper body sinks or leans, and the face.
	var POSES = {
		stand0: { legs: 'stand', arm: 'hold', off: 'down' },
		stand1: { legs: 'stand', arm: 'hold', off: 'down', dy: 1, alt: 1 },
		blink: { legs: 'stand', arm: 'hold', off: 'down', face: 'blink' },
		walk0: { legs: 'a', arm: 'hold', off: 'down', dy: 1 },
		walk1: { legs: 'b', arm: 'hold', off: 'down' },
		walk2: { legs: 'c', arm: 'hold', off: 'down', dy: 1, alt: 1 },
		walk3: { legs: 'd', arm: 'hold', off: 'down', alt: 1 },
		jump: { legs: 'jump', arm: 'up', off: 'up', alt: 1 },
		atk0: { legs: 'stand', arm: 'wind', off: 'wind' },
		atk1: { legs: 'a', arm: 'strike', off: 'strike', dy: 1, dx: 1, alt: 1 },
		cheer: { legs: 'stand', arm: 'up', off: 'up', face: 'happy' },
		hurt: { legs: 'jump', arm: 'up', off: 'up', face: 'hurt', alt: 1 }
	};
	var WALK = ['walk0', 'walk1', 'walk2', 'walk3'];

	var MON = {
		slime: {
			speed: 26, rate: 2.2, hover: 0, pal: { a: ['#d2ffa8', '#6fdc55', '#34a548', '#1f6e3c'] },
			f: [[
				'......aaaaaa......', '....aaaaaaaaaa....', '...aawwaaaaaaaa...', '..aawaaaaaaaaaaa..', '..aaaaaaaaaaaaaa..', '.aaaaaaaeeaaaeeaa.',
				'.aaaaaaaeeaaaeeaa.', '.aaaaaaaaaaaaaaaa.', 'aaaaaaaaaaaoooaaaa', 'aaaaaaaaaaaaaaaaaa', 'aAAaaaaaaaaaaaaAAa', '.AAAAAAAAAAAAAAAA.'
			], [
				'..................', '.....aaaaaaaa.....', '...aaaaaaaaaaaa...', '..aawwaaaaaaaaaa..', '.aawaaaaaaaaaaaaa.', '.aaaaaaaeeaaaeeaa.',
				'aaaaaaaaeeaaaeeaaa', 'aaaaaaaaaaaaaaaaaa', 'aaaaaaaaaaaoooaaaa', 'aaaaaaaaaaaaaaaaaa', 'aAAaaaaaaaaaaaaAAa', '.AAAAAAAAAAAAAAAA.'
			]]
		},
		bat: {
			speed: 46, rate: 6, hover: 46, pal: { a: ['#cfaeff', '#9166f2', '#5e3cab', '#3b2670'] },
			f: [[
				'.AA................AA.', '.AAA..............AAA.', '.AAAA...a....a...AAAA.', '.AAAAA..aa..aa..AAAAA.', '..AAAAAAaaaaaaAAAAAA..',
				'..A.AAAAaraaraAAAA.A..', '....A.AAaaaaaaAA.A....', '......A.awaawa.A......', '.........aaaa.........', '......................'
			], [
				'......................', '......................', '........a....a........', '........aa..aa........', '....AAAAaaaaaaAAAA....',
				'..AAAAAAaraaraAAAAAA..', '.AAAAAA.aaaaaa.AAAAAA.', '.AAA.AA.awaawa.AA.AAA.', '.AA..A...aaaa...A..AA.', '.A..................A.'
			]]
		},
		mushroom: {
			speed: 22, rate: 2.6, hover: 0, pal: { a: ['#fff8e6', '#f3e2c4', '#cbb08d', '#9c8066'] },
			f: [[
				'.....rrrrrr.....', '...rrrwwrrrrr...', '..rrrrwwrrrrwr..', '.rrrrrrrrrrrwwr.', '.rwwrrrrrrrrrrr.', 'rrwwrrrrwwrrrrrr', 'rrrrrrrrwwrrrrrr',
				'.RRRRRRRRRRRRRR.', '...aaaaaaaaaa...', '...aaaaeaaaea...', '...aaaaeaaaea...', '...aaaaaaaaaa...', '....aaaaaaaa....', '....bb....bb....'
			], [
				'................', '....rrrrrrrr....', '..rrrrwwrrrrrr..', '.rrrrrwwrrrrwrr.', '.rwwrrrrrrrrwwr.', 'rrwwrrrrwwrrrrrr', 'rrrrrrrrwwrrrrrr',
				'.RRRRRRRRRRRRRR.', '...aaaaaaaaaa...', '...aaaaeaaaea...', '...aaaaeaaaea...', '...aaaaaaaaaa...', '...aaaaaaaaaa...', '...bb......bb...'
			]]
		},
		skeleton: {
			speed: 30, rate: 3, hover: 0, pal: { a: ['#ffffff', '#e9e5d6', '#b3ada3', '#7d7884'] },
			f: [[
				'.....aaaaaa.....', '....aaaaaaaa....', '....aaaaaaaa....', '....aaeeaeea....', '....aaeeaeea....', '....aaaaaeaa....', '.....aeaeaea....', '.....aaaaaa.....', '.......aa.......', '...aaaaaaaaaa...',
				'..aa.aaaaaa.aa..', '..aa.aeeeea.aa..', '..aa.aaaaaa.aa..', '..aa..aeea..aa..', '..aa...aa...aa..', '.....aaaaaa.....', '.....aa..aa.....', '.....aa..aa.....', '.....aa..aa.....', '....aaa..aaa....'
			], [
				'................', '.....aaaaaa.....', '....aaaaaaaa....', '....aaaaaaaa....', '....aaeeaeea....', '....aaeeaeea....', '....aaaaaeaa....', '.....aeaeaea....', '.....aaaaaa.....', '...aaaaaaaaaa...',
				'..aa.aaaaaa.aa..', '.aa..aeeeea..aa.', '.aa..aaaaaa..aa.', '......aeea......', '.......aa.......', '.....aaaaaa.....', '....aa....aa....', '....aa....aa....', '...aa.....aa....', '..aaa.....aaa...'
			]]
		}
	};
	var KINDS = ['slime', 'bat', 'mushroom', 'skeleton'];
	var ITEMS = {
		chest0: ['..gggggggggg..', '.gbbbbbbbbbbg.', 'gbbbbbbbbbbbbg', 'gbbbbbbbbbbbbg', 'gggggggggggggg', 'gbbbbbggbbbbbg', 'gbbbbbgebbbbbg', 'gbbbbbbbbbbbbg', 'gbbbbbbbbbbbbg', 'gggggggggggggg'],
		chest1: ['..gggggggggg..', '.gBBBBBBBBBBg.', 'gBBBBBBBBBBBBg', 'gggggggggggggg', '.yyyyyyyyyyyy.', 'gyyyyyyyyyyyyg', 'gggggggggggggg', 'gbbbbbggbbbbbg', 'gbbbbbgebbbbbg', 'gbbbbbbbbbbbbg', 'gbbbbbbbbbbbbg', 'gggggggggggggg'],
		coin0: ['.gggg.', 'ggyggg', 'gygggg', 'gggggg', 'gggggg', '.gggg.'],
		coin1: ['.gg.', 'gygg', 'gygg', 'gggg', 'gggg', '.gg.'],
		coin2: ['gg', 'yg', 'gg', 'gg', 'gg', 'gg'],
		arrow: ['r.....m.', 'rbbbbbmm', 'r.....m.'],
		bolt0: ['.jjj.', 'jjjjj', 'jjjjj', 'jjjjj', '.jjj.'],
		bolt1: ['.....', '.jjj.', '.jjj.', '.jjj.', '.....'],
		star0: ['...y...', '...y...', '..yyy..', 'yyyyyyy', '..yyy..', '...y...', '...y...'],
		star1: ['.......', '.y...y.', '..y.y..', '...y...', '..y.y..', '.y...y.', '.......'],
		slash0: ['..yy....', '....yy..', '.....yy.', '......yy', '......yy', '......yy', '.....yy.', '....yy..', '..yy....'],
		slash1: ['.yyy....', '...yyy..', '.....yy.', '......yy', '.......y', '......yy', '.....yy.', '...yyy..', '.yyy....'],
		puff0: ['....wwww....', '..wwwwwwww..', '.wwwwwwwwww.', 'wwwwwwwwwwww', 'wwwwwwwwwwww', 'wwwwwwwwwwww', '.wwwwwwwwww.', '..wwwwwwww..', '....wwww....'],
		puff1: ['..ww....ww..', '.wwww..wwww.', '.wwww..wwww.', '..ww....ww..', '............', '..ww....ww..', '.wwww..wwww.', '.wwww..wwww.', '..ww....ww..'],
		puff2: ['.w........w.', '............', '............', '............', '............', '............', '............', '............', '.w........w.']
	};
	var BARE = { star0: 1, star1: 1, slash0: 1, slash1: 1, puff0: 1, puff1: 1, puff2: 1 }, COIN = ['coin0', 'coin1', 'coin2', 'coin1'];

	// ---- From letters to pictures ----
	var DX = [-1, 1, 0, 0], DY = [0, 0, -1, 1];
	function blank(w, h) { var g = [], x, y; for (y = 0; y < h; y++) { g[y] = []; for (x = 0; x < w; x++) g[y][x] = '.'; } return g; }
	// Copies a part onto a grid. swap renames letters, which is how the shared legs take a class's own colours.
	function stamp(g, part, x, y, swap) {
		var r, q, ch, row;
		for (r = 0; r < part.length; r++) {
			row = g[y + r];
			if (!row) continue;
			for (q = 0; q < part[r].length; q++) {
				ch = part[r].charAt(q);
				if (ch === '.' || x + q < 0 || x + q >= row.length) continue;
				row[x + q] = swap && swap[ch] ? swap[ch] : ch;
			}
		}
	}
	// Lays one grid over another with a dark line where it covers what is below, so an arm reads against a chest.
	function overlay(g, top) {
		var x, y, n, row;
		for (y = 0; y < g.length; y++) for (x = 0; x < g[y].length; x++) {
			if (top[y][x] === '.' || top[y][x] === ',') continue;
			for (n = 0; n < 4; n++) {
				row = g[y + DY[n]];
				if (row && row[x + DX[n]] !== undefined && row[x + DX[n]] !== '.' && row[x + DX[n]] !== ',' && top[y + DY[n]][x + DX[n]] === '.') row[x + DX[n]] = 'x';
			}
		}
		for (y = 0; y < g.length; y++) for (x = 0; x < g[y].length; x++) {
			if (top[y][x] === ',') { if (g[y][x] === '.') g[y][x] = ','; }
			else if (top[y][x] !== '.') g[y][x] = top[y][x];
		}
	}
	// Eyes sit at the same place on every head, so one set of faces serves all five classes.
	function face(g, kind, dx, dy) {
		var y = 13 + dy, a = 14 + dx, b = 17 + dx;
		function put(x, yy, ch) { var v = g[yy][x]; if (v === 's' || v === 'S' || v === 'e') g[yy][x] = ch; }
		if (kind === 'blink' || kind === 'hurt') { put(a, y, 's'); put(b, y, 's'); }
		if (kind === 'happy') { put(a, y + 1, 's'); put(b, y + 1, 's'); }
		if (kind === 'happy' || kind === 'hurt') { put(a + 1, y + 2, 'o'); put(a + 2, y + 2, 'o'); }
	}
	// Builds one frame of one class from its parts, back to front.
	function compose(cls, name, crown) {
		var S = KIT[cls], P = POSES[name], g = blank(FW, FH), dx = X0 + (P.dx || 0), dy = P.dy || 0;
		function layer(list) { var l = blank(FW, FH), n; for (n = 0; n < list.length; n++) stamp(l, list[n][0], list[n][1] + dx, list[n][2] + dy, S.swap); return l; }
		if (S.back) overlay(g, layer(S.back[P.alt ? 1 : 0]));
		stamp(g, S.legs[P.legs], 8 + X0, 23, S.swap);
		stamp(g, S.bust, 6 + dx, S.y + dy, S.swap);
		if (crown) overlay(g, layer([S.crown]));
		face(g, P.face, dx, dy);
		overlay(g, layer(S.arm[P.arm] || S.arm.up));
		overlay(g, layer(S.off[P.off] || S.off.down));
		return g;
	}
	// Turns a grid into a list of coloured pixels: adds the dark outline, then shades each pixel by which of its sides
	// are open, with the light coming from the top left. A mirrored hero is shaded after mirroring, so the light stays put.
	function shade(g, mirror, bare) {
		var h = g.length, w = g[0].length, out = [], x0 = w, x1 = 0, x, y, ch, lo, lit;
		function at(xx, yy) { var row = g[yy]; return !row || xx < 0 || xx >= w ? '.' : row[mirror ? w - 1 - xx : xx]; }
		function open(xx, yy) { var v = at(xx, yy); return v === '.' || v === ',' || v === 'x' ? 1 : 0; }
		for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
			ch = at(x, y);
			if (ch === ',') continue;
			if (ch === '.' && (bare || (open(x - 1, y) && open(x + 1, y) && open(x, y - 1) && open(x, y + 1)))) continue;
			if (x < x0) x0 = x;
			if (x > x1) x1 = x;
			if (ch === '.') { out.push([x, y, 'x', 0]); continue; }
			lo = ch.toLowerCase();
			lit = open(x - 1, y) + open(x, y - 1) - open(x + 1, y) - open(x, y + 1);
			// Well inside a big shape, the shadow side is two pixels deep.
			if (!lit && !open(x - 1, y) && !open(x, y - 1) && !open(x - 2, y) && !open(x, y - 2) && (open(x + 2, y) || open(x, y + 2))) lit = -1;
			out.push([x, y, lo, ch === 'x' ? 0 : 1 + (lit > 0 ? -1 : lit < 0 ? 1 : 0) + (ch !== lo ? 1 : 0)]);
		}
		// The box that holds every pixel, so a picture can be kept without the empty frame around it.
		return { cells: out, w: w, h: h, x0: x0, x1: x1, y0: out.length ? out[0][1] : 0, y1: out.length ? out[out.length - 1][1] : 0 };
	}
	// Paints a picture once, with each art pixel a whole number of device pixels. white is the flash of something hit.
	// crop keeps only the box around the pixels: ox and oy then say where its middle is from the middle of the frame.
	function render(pic, pal, px, white, crop) {
		var cv = document.createElement('canvas'), x0 = crop ? pic.x0 : 0, y0 = crop ? pic.y0 : 0, g, n, c, col;
		cv.width = (crop ? pic.x1 - x0 + 1 : pic.w) * px; cv.height = (crop ? pic.y1 - y0 + 1 : pic.h) * px;
		cv.ox = (x0 - pic.w / 2) * px + cv.width / 2; cv.oy = (y0 - pic.h / 2) * px + cv.height / 2;
		g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
		for (n = 0; n < pic.cells.length; n++) {
			c = pic.cells[n]; col = pal[c[2]] || BASE.x;
			g.fillStyle = white && c[2] !== 'x' ? '#ffffff' : col[c[3] < col.length ? c[3] : col.length - 1];
			g.fillRect((c[0] - x0) * px, (c[1] - y0) * px, px, px);
		}
		return cv;
	}
	// A class's frames are worked out once and shared; each hero keeps their own painted copies in their own colours.
	var shaded = {};
	function pic(cls, crown, name, side) {
		var id = cls + (crown ? '+' : '') + name + side;
		return shaded[id] || (shaded[id] = shade(compose(cls, name, crown), side === 1, false));
	}
	function heroCel(d, name, dir, px) {
		var side = dir < 0 ? 1 : 0;
		if (d.px !== px) { d.px = px; d.cels = [{}, {}]; }
		return d.cels[side][name] || (d.cels[side][name] = render(pic(d.cls, d.member, name, side), d.pal, px, false, true));
	}
	// Monsters, chests, coins and sparks are shared by everyone, painted the first time each is needed at a size.
	var cels = {}, celK = 0, unit = 5, U = 5, mpx = 7, MU = 7;
	function art(id, grid, pal, px, side, white, bare) {
		var key = id + side + (white ? 'w' : '') + ':' + px;
		return cels[key] || (cels[key] = render(shade(grid, side === 1, bare), pal, px, white, false));
	}
	function item(name, px, side) { return art(name, ITEMS[name], BASE, px, side || 0, false, BARE[name] === 1); }
	function bar(px, fill, n) {
		var key = 'bar' + fill + ':' + px, cv = cels[key], g, low = fill <= n / 4, mid = fill <= n / 2;
		if (cv) return cv;
		cv = cels[key] = document.createElement('canvas'); cv.width = (n + 2) * px; cv.height = 4 * px;
		g = cv.getContext('2d');
		g.fillStyle = BASE.x[0]; g.fillRect(0, 0, cv.width, cv.height);
		g.fillStyle = '#4a2030'; g.fillRect(px, px, n * px, 2 * px);
		g.fillStyle = low ? '#ff8f7a' : mid ? '#ffe680' : '#9cf27f'; g.fillRect(px, px, fill * px, px);
		g.fillStyle = low ? '#e5483d' : mid ? '#f2b632' : '#45c257'; g.fillRect(px, 2 * px, fill * px, px);
		return cv;
	}

	// ---- Heroes ----
	function classOf(word) { return Object.prototype.hasOwnProperty.call(WORDS, word) ? WORDS[word] : ''; }
	function dress(c, cls) {
		var d = c.d, key = c.p.key, pal = Object.create(BASE);
		pal.c = ramp(/^#[0-9a-f]{6}$/i.test(c.p.color) ? c.p.color : '#4dabf7');
		pal.s = SKIN[Math.floor(K.hash('skin:' + key) * SKIN.length)];
		pal.h = HAIR[Math.floor(K.hash('hair:' + key) * HAIR.length)];
		if (KIT[cls].gem) pal.j = KIT[cls].gem;
		d.cls = cls; d.member = !!c.p.member; d.pal = pal; d.px = 0;
		// How many art pixels tall they stand, crown and all.
		d.rows = FH - pic(cls, d.member, 'stand0', 0).y0;
	}
	// How many device pixels one art pixel takes: always a whole number. A tipper stands about a third bigger for a while.
	function pxOf(c, X) { var px = Math.max(2, Math.round(5 * c.k * X.st.k)); return c.big > 0 ? Math.max(px + 1, Math.round(px * 1.35)) : px; }
	// How far above their feet the top of a hero's head is, in strip units.
	function crest(c, X) { return c.d.rows * pxOf(c, X) / X.st.k; }
	function gain(c, xp, X) {
		var d = c.d, up = false;
		d.xp += xp;
		while (d.xp >= 30 * d.level) { d.xp -= 30 * d.level; d.level++; up = true; }
		if (!up) return;
		d.lit = X.clock; c.shown = X.clock;
		K.fx.spark(c.x, c.gy + c.y - 60 * c.k, '#ffe066', 18, 380, 5, 0.6);
		K.fx.pop(STAR, c.x, c.gy + c.y - crest(c, X) - 24, '#ffd43b', 44);
	}
	function frameOf(c, X) {
		var a = c.act, d = c.d, t;
		if (a === 'fly') return 'hurt';
		if (a === 'attack') return c.t < 0.16 ? 'atk0' : 'atk1';
		if (a === 'duel' && c.both) return c.t < 0.3 ? 'atk0' : 'atk1';
		if (a === 'cheer' || a === 'wave') return Math.floor(c.t * 5) % 2 ? 'stand1' : 'cheer';
		if (a === 'hug' && c.both) return 'cheer';
		if (a === 'dance') return c.y < 0 ? 'cheer' : Math.floor(c.t * 4.4) % 2 ? 'stand1' : 'atk0';
		if (c.y < 0) return d.joy > X.clock ? 'cheer' : 'jump';
		if (X.moving(c)) return WALK[Math.floor(d.gait) % 4];
		// Standing: breathing, with a blink every few breaths.
		t = (X.clock + d.phase) % 4;
		return t < 0.12 ? 'blink' : t % 1.3333 < 0.6667 ? 'stand0' : 'stand1';
	}
	// A tumbling hero turns a quarter at a time, which keeps every pixel square. (cx, cy) is the middle of the frame.
	function turned(ctx, cv, cx, cy, q, X) {
		var M = X.M, co, si;
		q = ((q % 4) + 4) % 4; co = [1, 0, -1, 0][q]; si = [0, 1, 0, -1][q];
		ctx.setTransform(co, si, -si, co, Math.round(M.a * cx + M.e), Math.round(M.d * cy + M.f));
		ctx.imageSmoothingEnabled = false;
		ctx.drawImage(cv, cv.ox - cv.width / 2, cv.oy - cv.height / 2);
		ctx.imageSmoothingEnabled = true;
		ctx.setTransform(M.a, 0, 0, M.d, M.e, M.f);
	}

	// ---- The monster, and everything that flies about when it is hit ----
	var beast = null, nextBeast = 0, slain = 0, chests = [], coins = [], shots = [], blips = [];
	// Short effects: how many frames each has and how long it lasts.
	var BLIP = { slash: [2, 0.16], star: [2, 0.16], puff: [3, 0.3] };
	function wait() { return K.demo ? K.rand(9, 14) : K.rand(25, 40); }
	function present(X) { var n = 0, i; for (i = 0; i < X.crowd.length; i++) if (X.crowd[i].act !== 'leave') n++; return n; }
	function live(m, X) { return !!m && m.hp > 0 && m.x > 50 && m.x < X.st.W - 50; }
	function half(m) { return m.M.f[0][0].length * MU / 2; }
	function tall(m) { return m.M.f[0].length * MU; }
	function middle(m) { return m.gy - m.M.hover - tall(m) / 2; }
	function blip(kind, x, y, dir) { if (blips.length < 40) blips.push({ kind: kind, x: x, y: y, dir: dir, t: 0 }); }
	function spawn(X) {
		var W = X.st.W, left = Math.random() < 0.5, kind = K.pick(KINDS), hp = Math.max(3, Math.round((3 + 1.5 * present(X)) * (K.demo ? 0.5 : 1)));
		// It stands in the front row, where the whole crowd can see it.
		beast = { kind: kind, M: MON[kind], pal: Object.create(BASE), x: left ? -110 : W + 110, tx: K.rand(W * 0.3, W * 0.7), dir: left ? 1 : -1, speed: 85, state: 'in', t: 0, wait: 0, hp: hp, max: hp, flash: 0, stun: 0, kick: 0, seen: X.clock, by: [], gy: X.GY + 2 };
		beast.pal.a = beast.M.pal.a;
	}
	function spill(x, y, gy, n) {
		var i;
		n = Math.ceil(n * K.q);
		for (i = 0; i < n && coins.length < 90; i++) coins.push({ x: x, y: y, gy: gy + K.rand(-8, 6), vx: K.rand(-230, 230), vy: K.rand(-640, -300), t: K.rand(0, 1), life: K.rand(1.5, 2.3), hops: 0 });
	}
	function hit(m, c, X, soft) {
		var side = m.x >= c.x ? 1 : -1, y = middle(m);
		m.hp--; m.flash = 0.08; m.stun = 0.45; m.kick = side * 9; m.seen = X.clock;
		if (m.state === 'out') { m.state = 'roam'; m.wait = 0.6; }
		if (m.by.indexOf(c) < 0) m.by.push(c);
		blip(soft ? 'star' : 'slash', m.x - side * half(m) * 0.5, y, side);
		K.fx.spark(m.x - side * half(m) * 0.5, y, '#ffffff', 5, 260, 4, 0.3);
		K.fx.pop('-1', m.x + K.rand(-0.7, 0.7) * half(m), m.gy - m.M.hover - tall(m) - 34, '#ffffff', 24);
		if (m.hp <= 0) slay(m, c, X);
	}
	// The monster is beaten: coins everywhere, XP for all who hit it and a star for whoever struck last.
	function slay(m, c, X) {
		var y = middle(m), n, o;
		slain++; beast = null; nextBeast = X.clock + wait();
		blip('puff', m.x, y, 1);
		spill(m.x, y, m.gy, 12 + Math.min(10, m.max / 2));
		K.fx.spark(m.x, y, '#ffe066', 24, 460, 6, 0.6);
		K.fx.spark(m.x, y, '#ffffff', 10, 300, 5, 0.4);
		K.shake(X.st, 5);
		for (n = 0; n < m.by.length; n++) {
			o = m.by[n];
			if (X.find(o.p.key) !== o) continue;
			gain(o, 25, X); o.shown = X.clock;
			if (X.free(o) || o.act === 'run' || o.act === 'attack' || o.act === 'cheer') X.act(o, 'cheer', 1.6);
		}
		K.award(c.p, 1, true);
		K.fx.pop(STAR, c.x, c.gy - crest(c, X) - 44, '#ffd43b', 48);
	}
	function swing(c, X) { c.d.struck = false; X.act(c, 'attack', 0.5); }
	// Where a hero stands to hit the monster: on their own side of it, at arm's length for their weapon.
	function footing(c, m) { var S = KIT[c.d.cls]; return m.x + (c.x < m.x ? -1 : 1) * (half(m) + S.reach + K.rand(0, S.shot ? 120 : 40)); }
	// At the end of the run: one more dash if the monster has moved on, otherwise the swing.
	function closeIn(c, X) {
		var d = c.d, m = d.foe, far;
		if (!m || m !== beast || m.hp <= 0) { X.rest(c, 0.4); return; }
		far = Math.abs(m.x - c.x) - half(m) - KIT[d.cls].reach;
		if ((far > 110 || far < -50) && d.tries-- > 0) { X.run(c, footing(c, m), 300, closeIn); return; }
		c.dir = m.x >= c.x ? 1 : -1;
		swing(c, X);
	}
	// Sends a hero at the monster. False when there is nothing to fight or they are busy.
	function charge(c, X) {
		var m = beast, S = KIT[c.d.cls], far;
		if (!live(m, X) || !X.free(c)) return false;
		c.d.foe = m; c.d.tries = 2;
		far = Math.abs(m.x - c.x) - half(m);
		// Anyone who shoots and is already in range lets fly from where they stand.
		if (S.shot && far > 40 && far < S.reach + 100) { c.dir = m.x >= c.x ? 1 : -1; swing(c, X); }
		else X.run(c, footing(c, m), K.rand(250, 330), closeIn);
		return true;
	}
	// The moment a swing lands: a blow for the sword and daggers, something sent flying for the rest.
	function strike(c, X) {
		var d = c.d, S = KIT[d.cls], m = d.foe, ok = !!m && m === beast && m.hp > 0, x = c.x + c.dir * 58 * c.k, y = c.gy + c.y - 60 * c.k;
		d.foe = null;
		if (S.shot) {
			if (shots.length < 40) shots.push({ kind: S.shot, by: c, foe: ok ? m : null, dir: c.dir, x0: x, y0: y, x: x, y: y, tx: ok ? m.x : x + c.dir * 230, ty: ok ? middle(m) : y, t: 0, T: Math.max(0.08, (ok ? Math.abs(m.x - x) : 230) / 900) });
		} else if (ok && Math.abs(m.x - c.x) - half(m) < S.reach + 120) hit(m, c, X, false);
		else blip('slash', x + c.dir * 14, y, c.dir);
	}
	function drawBeast(ctx, X) {
		var m = beast, M = m.M, n = Math.floor(m.t * M.rate) % 2, hov = M.hover ? M.hover + Math.sin(m.t * 3.2) * 7 : 0;
		K.shadow(ctx, m.x, m.gy + 3, half(m) * (M.hover ? 0.6 : 0.95), M.hover ? 7 : 11, M.hover ? 0.3 : 0.42);
		X.put(ctx, art(m.kind + n, M.f[n], m.pal, mpx, m.dir < 0 ? 1 : 0, m.flash > 0, false), m.x + m.kick, m.gy - hov - tall(m) / 2);
	}

	window.SSNPixelHeroes = window.SSNCrowd.run({
		enter: 'walk', max: 30, room: 64, pace: 1.1, gap: 30, heart: 155, windup: 0.5,
		alias: { cheer: 'wave' },
		demo: ['!attack', '!jump', '!attack', '!cheer', '!attack', '!dance', '!attack', '!hug', '!attack', '!duel', '!attack', '!wave', '!attack', '!jump', '!attack', '!dance', '!attack', '!hug', '!attack', '!duel', '!class knight', '!class mage', '!class archer', '!class rogue', '!class healer'],
		// The kit raises a tipper's tag by its own idea of how much they grow; heroes grow by whole pixels, so that is taken
		// back out here and the tag sits just above the head they really have.
		top: function (c, X) { return (crest(c, X) + c.d.lift) / c.k / (c.big > 0 ? 1 + 0.35 * K.clamp(c.big, 0, 1) : 1); },
		badge: function (c) { return c.d.level > 1 ? 'Lv' + c.d.level : ''; },
		join: function (c, msg) {
			var d = c.d, word = !msg ? '' : msg.cmd === 'class' ? classOf(msg.arg) : msg.words.length === 1 ? classOf(msg.cmd) : '';
			d.level = 1; d.xp = 0; d.xpAt = -9; d.gait = 0; d.joy = 0; d.lit = -9; d.lift = 0; d.struck = true; d.tries = 0; d.foe = null;
			d.phase = K.hash('breath:' + c.p.key) * 4;
			// The chatter's colour comes from the same hash, so the class takes a finer slice of it: every colour gets every class.
			dress(c, word || CLASSES[Math.floor(K.hash(c.p.key) * 40) % 5]);
		},
		command: function (c, cmd, msg, X) {
			var word = cmd === 'class' ? classOf(msg.arg) : classOf(cmd);
			if (cmd === 'class' || word) {
				if (word && word !== c.d.cls) { dress(c, word); c.shown = X.clock; K.fx.spark(c.x, c.gy + c.y - 60 * c.k, '#ffffff', 12, 280, 5, 0.45); }
				return true;
			}
			// With no monster about, !attack is a practice swing.
			if (cmd === 'attack' || cmd === 'fight' || cmd === 'hit') { if (X.free(c) && !charge(c, X)) swing(c, X); return true; }
			return false;
		},
		// An ordinary message: XP and a little hop, or a run at the monster if there is one.
		chat: function (c, msg, X) {
			var d = c.d, due = X.clock - d.xpAt >= 2;
			if (due) { d.xpAt = X.clock; gain(c, 10, X); }
			if (!charge(c, X) && due && c.y >= 0 && X.free(c)) c.vy = -260;
		},
		// A tip drops a treasure chest beside the hero.
		tip: function (c, msg, X) {
			var W = X.st.W, x = K.clamp((c.x < 60 || c.x > W - 60 ? c.tx : c.x) + c.dir * 56, 50, W - 50);
			if (chests.length < 6) chests.push({ x: x, y: -X.SH, vy: 0, gy: X.GY + 2, state: 'fall', t: 0, hops: 0 });
			gain(c, 50, X);
		},
		gone: function (c) { var n = beast ? beast.by.indexOf(c) : -1; if (n >= 0) beast.by.splice(n, 1); },
		// The street changed width: the monster and everything lying about keep their places along it.
		resize: function (s) {
			var n;
			if (beast) { beast.x *= s; beast.tx *= s; }
			for (n = 0; n < chests.length; n++) chests[n].x *= s;
			for (n = 0; n < coins.length; n++) coins[n].x *= s;
			for (n = 0; n < shots.length; n++) { shots[n].x0 *= s; shots[n].tx *= s; }
			for (n = 0; n < blips.length; n++) blips[n].x *= s;
		},
		clash: function (win, lose, X) {
			win.d.joy = X.clock + 1.2;
			blip('slash', (win.x + lose.x) / 2, win.gy - 62 * win.k, lose.x > win.x ? 1 : -1);
		},
		step: function (c, dt, X) {
			var d = c.d, m = beast, lift = 0, tag;
			if (c.moved) d.gait += Math.min(c.moved / (14 * c.k), dt * 12);
			if (c.act === 'attack' && !d.struck && c.t >= 0.16) { d.struck = true; strike(c, X); }
			if (c.act === 'dance' && c.y >= 0 && c.t % 0.9 < dt) c.vy = -230;
			if (!m) { d.lift = K.approach(d.lift, 0, 12, dt); return; }
			// Heroes with nothing to do keep an eye on the monster.
			if (c.act === 'idle') c.dir = m.x >= c.x ? 1 : -1;
			// A name tag that would cover the monster's health bar slides up out of its way.
			if (Math.abs(c.x - m.x) < 125) {
				tag = m.M.hover + tall(m) + 14 - (X.GY - c.gy + crest(c, X) + 22 + c.lift);
				if (Math.abs(tag) < 26) lift = tag + 26;
			}
			d.lift = K.approach(d.lift, lift, 12, dt);
		},
		tick: function (dt, X) {
			var W = X.st.W, m = beast, n, o, d, u;
			if (!m) {
				if (!nextBeast) nextBeast = X.clock + wait();
				if (X.clock >= nextBeast && present(X) > 0) spawn(X);
			} else {
				m.t += dt; m.flash -= dt; m.stun -= dt; m.kick = K.approach(m.kick, 0, 10, dt);
				if (m.stun <= 0) {
					if (m.wait > 0) {
						m.wait -= dt;
						if (m.wait <= 0) { d = half(m) + 70; m.tx = K.clamp(m.x + K.rand(-280, 280), d, Math.max(d, W - d)); m.speed = m.M.speed; }
					} else {
						d = m.tx - m.x;
						if (Math.abs(d) <= m.speed * dt + 1) {
							m.x = m.tx;
							if (m.state === 'out') { beast = null; nextBeast = X.clock + wait(); }
							else { if (m.state === 'in') { m.state = 'roam'; m.seen = X.clock; } m.wait = K.rand(0.8, 2.6); }
						} else { m.dir = d > 0 ? 1 : -1; m.x += m.dir * m.speed * dt; }
					}
				}
				// Nobody is fighting it: it loses interest and wanders off.
				if (m.state === 'roam' && X.clock - m.seen > (K.demo ? 30 : 75)) { m.state = 'out'; m.wait = 0; m.tx = m.x < W / 2 ? -130 : W + 130; m.speed = 95; }
			}
			for (n = shots.length - 1; n >= 0; n--) {
				o = shots[n]; o.t += dt; u = Math.min(1, o.t / o.T);
				if (o.foe && o.foe === beast && o.foe.hp > 0) { o.tx = o.foe.x; o.ty = middle(o.foe); }
				o.x = K.lerp(o.x0, o.tx, u); o.y = K.lerp(o.y0, o.ty, u);
				if (u < 1) continue;
				if (o.foe && o.foe === beast && o.foe.hp > 0) hit(o.foe, o.by, X, true);
				else blip('star', o.x, o.y, o.dir);
				shots.splice(n, 1);
			}
			for (n = blips.length - 1; n >= 0; n--) { blips[n].t += dt; if (blips[n].t >= BLIP[blips[n].kind][1]) blips.splice(n, 1); }
			for (n = coins.length - 1; n >= 0; n--) {
				o = coins[n]; o.t += dt; o.life -= dt;
				if (o.life <= 0) { coins.splice(n, 1); continue; }
				o.vy += 1500 * dt; o.x += o.vx * dt; o.y += o.vy * dt;
				if (o.y >= o.gy - 10) { o.y = o.gy - 10; if (o.hops < 2 && o.vy > 120) { o.vy *= -0.45; o.vx *= 0.6; o.hops++; } else { o.vy = 0; o.vx = 0; } }
			}
			for (n = chests.length - 1; n >= 0; n--) {
				o = chests[n]; o.t += dt;
				if (o.state === 'fall') {
					o.vy += 1700 * dt; o.y += o.vy * dt;
					if (o.y >= 0) {
						o.y = 0;
						if (!o.hops) { o.hops = 1; o.vy = -250; K.fx.spark(o.x, o.gy, '#ffffff', 6, 160, 4, 0.35); }
						else { o.state = 'shut'; o.t = 0; }
					}
				} else if (o.state === 'shut' && o.t > 0.4) {
					o.state = 'open'; o.t = 0;
					spill(o.x, o.gy - 34, o.gy, 12);
					K.fx.spark(o.x, o.gy - 34, '#ffe066', 14, 360, 5, 0.5);
				} else if (o.state === 'open' && o.t > 2.4) chests.splice(n, 1);
			}
		},
		under: function (ctx, X) {
			var k = X.st.k;
			// A new window size: every shared picture is painted again at the new pixel size.
			if (k !== celK) { celK = k; cels = {}; unit = Math.max(2, Math.round(5 * k)); U = unit / k; mpx = Math.max(2, Math.round(7 * k)); MU = mpx / k; }
		},
		draw: function (ctx, c, gy, X) {
			var d = c.d, k = c.k, sk = X.st.k, px = pxOf(c, X), rise = Math.max(0.3, 1 + c.y / 600), dir = c.dir, age = X.clock - d.lit, cv, cy;
			if (d.member !== !!c.p.member) dress(c, d.cls);
			if (c.act === 'dance' && Math.floor(c.t * 2.2) % 2) dir = -dir;
			K.shadow(ctx, c.x, gy + 4, 34 * k * rise, 9 * k * rise, 0.42);
			if (c.big > 0) K.glow(ctx, c.x, gy + c.y - 60 * k, 115 * k, '#ffd43b', 0.42 * K.clamp(c.big, 0, 1), true);
			if (age < 0.6) K.glow(ctx, c.x, gy + c.y - 60 * k, 100 * k, '#fff3a6', 0.7 * (1 - age / 0.6), true);
			cv = heroCel(d, frameOf(c, X), dir, px);
			// The middle of the whole frame, whose bottom edge is the ground under their feet.
			cy = gy + c.y - FH * px / 2 / sk;
			if (c.act === 'fly') turned(ctx, cv, c.x, cy, Math.floor(c.rot / 1.5708), X);
			else X.put(ctx, cv, c.x + cv.ox / sk, cy + cv.oy / sk);
		},
		over: function (ctx, X) {
			var k = X.st.k, small = Math.max(2, Math.round(4 * k)), fine = Math.max(2, Math.round(3.4 * k)), m = beast, n, o, cv, B;
			for (n = 0; n < chests.length; n++) {
				o = chests[n]; cv = item(o.state === 'open' ? 'chest1' : 'chest0', unit, 0);
				if (o.state === 'open' && o.t > 2) ctx.globalAlpha = K.clamp((2.4 - o.t) / 0.4, 0, 1);
				K.shadow(ctx, o.x, o.gy + 3, 42, 9, 0.4 * Math.max(0.2, 1 + o.y / 300));
				X.put(ctx, cv, o.x, o.gy + o.y - cv.height / 2 / k);
				ctx.globalAlpha = 1;
			}
			if (m) drawBeast(ctx, X);
			for (n = 0; n < coins.length; n++) {
				o = coins[n];
				if (o.life < 0.5 && Math.floor(o.life * 14) % 2) continue;
				X.put(ctx, item(COIN[Math.floor(o.t * 11) % 4], small, 0), o.x, o.y);
			}
			for (n = 0; n < shots.length; n++) {
				o = shots[n];
				X.put(ctx, item(o.kind === 'arrow' ? 'arrow' : o.kind + (Math.floor(o.t * 24) % 2), small, o.dir < 0 ? 1 : 0), o.x, o.y);
			}
			for (n = 0; n < blips.length; n++) {
				o = blips[n]; B = BLIP[o.kind];
				X.put(ctx, item(o.kind + Math.min(B[0] - 1, Math.floor(o.t / B[1] * B[0])), o.kind === 'puff' ? mpx : unit, o.dir < 0 ? 1 : 0), o.x, o.y);
			}
			if (m && m.x > 0 && m.x < X.st.W) X.put(ctx, bar(fine, Math.max(1, Math.ceil(m.hp / m.max * 24)), 24), m.x + m.kick, m.gy - m.M.hover - tall(m) - 16);
		},
		state: function (X) {
			return { classes: X.crowd.map(function (c) { return c.d.cls; }), levels: X.crowd.map(function (c) { return c.d.level; }), monster: beast ? beast.kind : '', monsterHp: beast ? beast.hp : 0, slain: slain };
		}
	});
})();
