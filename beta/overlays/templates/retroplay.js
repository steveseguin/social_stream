/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* The 8-bit game that plays itself: a small robot runs, jumps and shoots its way through the 8-bit backgrounds (retro8.js),
   stage after stage, a boss at the end of each, for as long as the source is up. Nobody plays it; it is there to be watched on a break screen.
   Built on fxkit.js, retro8.js (SSO.bit8: the scenes, their indexed bitmaps and painters) and retroplay-art.js (sprites).
   Keep this Chrome 80 friendly and ASCII only.
   How it is put together:
   - A stage is one of the 8-bit scenes, drawn as it always is but with the camera driven by the hero, plus a strip of
     ground laid in front of it. The ground is made a piece at a time ahead of the camera ("segments": a flat, a pit, steps,
     a bridge...), and each piece also says how the hero gets across it (run to here, jump to there). The hero follows that
     plan exactly, so it can never get stuck, and shoots at whatever is in front of it.
   - Everything is an indexed bitmap turned into a canvas through a palette, as in retro8.js. A "skin" is a scene at a time
     of day seen through one machine's colours (its own, an 8-bit console's, a green handheld's, a home computer's...).
     Changing machine means building a second skin and drawing the frame through both, each on its side of a line that
     sweeps across; the game itself carries on underneath, so the hero keeps running through the change.
   - The game's own colours are the first slots of every palette, so one sprite sheet serves every scene.
   - Now and then the hero is swapped for another (CASTS: a knight, a ninja): the same game with somebody else in it.
   - Add rpseed=, rpstage=, rptime=, rpera=, rphero=, rpshort=1, rpwipe=1, rpnoboss=1 or rpfast= to the link to test. */
(function () {
	"use strict";
	var K = SSO.kit, B8 = SSO.bit8, ART = SSO.rpArt;
	if (!K || !B8 || !ART || !SSO.register) { return; }
	var Bm = B8.Bm, art = B8.art, TAU = Math.PI * 2;
	// art pixels a second, and per second per second
	var RUN = 88, GRAV = 900;
	var PIX = { chunky: 8, standard: 6, fine: 4 };

	function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
	function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
	function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
	function toHex(c) { return ((1 << 24) | (Math.round(clamp(c[0], 0, 255)) << 16) | (Math.round(clamp(c[1], 0, 255)) << 8) | Math.round(clamp(c[2], 0, 255))).toString(16).slice(1); }

	// ---------------------------------------------------------------- colours
	// The game's colours take slots 1..n of every scene's palette; the scene's own follow.
	var GKEYS = [], GHEX = {}, CH = {};
	ART.PAL.forEach(function (p, i) { GKEYS.push("z" + i); GHEX["z" + i] = p[1]; CH[p[0]] = i + 1; });
	var SUIT_SLOTS = ["5", "6", "7", "8", "9"].map(function (c) { return CH[c]; });
	// armour and trim: the first is the hero's own, the rest are worn after a boss is beaten
	var SUITS = [["b4c4e4", "ffa040"], ["ffb648", "e4403c"], ["8cd8ff", "3c6ce4"], ["c8a8ff", "ffd23c"], ["9ce070", "2cbcac"], ["ff9cc8", "8c5ce4"]];
	function suitRgb(armour, trim) {
		var a = B8.hx(armour), t = B8.hx(trim);
		return [mix(a, [255, 255, 255], 0.62), a, mix(a, [16, 20, 64], 0.55), t, mix(t, [48, 8, 40], 0.5)];
	}
	// A scene's definition with the game's colours in front, never tinted by the time of day.
	function gameDef(def, suit) {
		var d = { id: def.id, own: def.own, build: def.build, groups: def.groups, keys: GKEYS.concat(def.keys), looks: {} }, t, k, c, i;
		for (t in def.looks) {
			c = {};
			for (k in def.looks[t].c) { c[k] = def.looks[t].c[k]; }
			for (k in GHEX) { c[k] = GHEX[k]; }
			for (i = 0; i < 5; i++) { c["z" + (SUIT_SLOTS[i] - 1)] = toHex(suit[i]); }
			d.looks[t] = { keys: def.looks[t].keys, grade: def.looks[t].grade, keep: def.looks[t].keep, c: c };
		}
		return d;
	}

	// Machines. Each turns the scene's colours into what that machine could show: the nearest colour it had, or a few
	// shades picked by brightness.
	function nearest(list, chroma) {
		var pal = list.split(" ").map(B8.hx), cw = chroma || 2.2;
		// brightness, then the two colour differences, which count for more: a dark blue stays blue (or goes black)
		// rather than turning into the nearest dark green
		function yuv(c) { var y = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114; return [y, (c[2] - y) * 0.492, (c[0] - y) * 0.877]; }
		var pv = pal.map(yuv);
		return function (rgb) {
			return rgb.map(function (c, n) {
				var best = 0, bd = 1e9, i, p, d, v;
				if (!n) { return c; }
				v = yuv(c);
				for (i = 0; i < pal.length; i++) {
					p = pv[i];
					d = (v[0] - p[0]) * (v[0] - p[0]) + cw * ((v[1] - p[1]) * (v[1] - p[1]) + (v[2] - p[2]) * (v[2] - p[2]));
					if (d < bd) { bd = d; best = i; }
				}
				return pal[best];
			});
		};
	}
	// four levels each of red, green and blue: the 64 colours of an 8-bit console (matched by colour first, so sand stays
	// sand-coloured rather than rounding to pink)
	var sixBit = (function () {
		var list = [], r, g, b, h = ["00", "55", "aa", "ff"];
		for (r = 0; r < 4; r++) { for (g = 0; g < 4; g++) { for (b = 0; b < 4; b++) { list.push(h[r] + h[g] + h[b]); } } }
		return nearest(list.join(" "), 3.6);
	})();
	function shades(list) {
		var m = list.map(B8.hx), n = m.length;
		return function (rgb) { return rgb.map(function (c, i) { return i ? m[Math.floor(clamp(Math.pow(B8.lum(c), 1.1) * n, 0, n - 0.001))] : c; }); };
	}
	var ERAS = [
		{ id: "own", label: "16-bit console", tag: "16-BIT", w: 5 },
		{ id: "bit8", label: "8-bit console", tag: "8-BIT", w: 4, map: sixBit },
		{ id: "nes", label: "8-bit console, 54 colours", tag: "8-BIT", w: 2, map: nearest("7c7c7c 0000fc 0000bc 4428bc 940084 a80020 a81000 881400 503000 007800 006800 005800 004058 000000 bcbcbc 0078f8 0058f8 6844fc d800cc e40058 f83800 e45c10 ac7c00 00b800 00a800 00a844 008888 f8f8f8 3cbcfc 6888fc 9878f8 f878f8 f85898 f87858 fca044 f8b800 b8f818 58d854 58f898 00e8d8 787878 fcfcfc a4e4fc b8b8f8 d8b8f8 f8b8f8 f8a4c0 f0d0b0 fce0a8 f8d878 d8f878 b8f8b8 b8f8d8 00fcfc f8d8f8") },
		{ id: "green", label: "Handheld, green screen", tag: "HANDHELD", w: 2, map: shades(B8.MODES.green) },
		{ id: "c64", label: "Home computer, 16 colours", tag: "HOME COMPUTER", w: 1.5, map: nearest("000000 ffffff 68372b 70a4b2 6f3d86 588d43 352879 b8c76f 6f4f25 433900 9a6759 444444 6c6c6c 9ad284 6c5eb5 959595") },
		{ id: "ega", label: "Office PC, 16 colours", tag: "PC 16 COLOURS", w: 1, map: nearest("000000 0000aa 00aa00 00aaaa aa0000 aa00aa aa5500 aaaaaa 555555 5555ff 55ff55 55ffff ff5555 ff55ff ffff55 ffffff") },
		{ id: "grey", label: "Handheld, grey screen", tag: "HANDHELD", w: 0.8, map: shades(B8.MODES.grey) },
		{ id: "zx", label: "Home computer, bright colours", tag: "HOME COMPUTER", w: 0.7, map: nearest("000000 0000d7 d70000 d700d7 00d700 00d7d7 d7d700 d7d7d7 0000ff ff0000 ff00ff 00ff00 00ffff ffff00 ffffff") },
		{ id: "cga", label: "Office PC, 4 colours", tag: "PC 4 COLOURS", w: 0.5, map: nearest("000000 55ffff ff55ff ffffff") },
		{ id: "amber", label: "Amber monitor", tag: "AMBER MONITOR", w: 0.5, map: shades(["1a0c00", "703c00", "d88400", "ffc85a"]) }
	];
	function eraOf(id) { var i; for (i = 0; i < ERAS.length; i++) { if (ERAS[i].id === id) { return ERAS[i]; } } return null; }

	// The heroes. The game is the same game whoever is in it; what changes is who runs, what they throw and how the energy
	// is shown. shot: the sprite thrown (two frames when it ends in a digit), its speed, how many in a volley and the gaps,
	// how hard it hits, and how long it lasts (the knight's stroke only carries a little way).
	var CASTS = [
		{ id: "bit", label: "Robot with a blaster", name: "BIT", pre: "", shot: "shot", v: 300, volley: 3, gap: 0.11, rest: 0.34, dmg: 1, life: 2, reach: 150, icon: "bolt" },
		{ id: "knight", label: "Knight with a sword", name: "SIR PIXEL", pre: "knight_", shot: "wave", v: 210, volley: 1, gap: 0.4, rest: 0.4, dmg: 2, life: 0.46, reach: 92, icon: "heart" },
		{ id: "ninja", label: "Ninja with throwing stars", name: "SHADOW", pre: "ninja_", shot: "star", v: 330, volley: 2, gap: 0.09, rest: 0.3, dmg: 1, life: 2, reach: 150, icon: "star0", spin: true },
		{ id: "cat", label: "Cat in a moderator's green hoodie", name: "MOD CAT", pre: "cat_", shot: "wave", v: 220, volley: 1, gap: 0.36, rest: 0.36, dmg: 2, life: 0.42, reach: 88, icon: "heart" },
		{ id: "live", label: "Streamer with a headset", name: "LIVEWIRE", pre: "live_", shot: "at", v: 280, volley: 2, gap: 0.12, rest: 0.36, dmg: 1, life: 2, reach: 150, icon: "at0" },
		{ id: "nana", label: "Gamer grandmother, throws biscuits", name: "NANA", pre: "nana_", shot: "cookie", v: 200, volley: 1, gap: 0.3, rest: 0.42, dmg: 2, life: 2, reach: 130, icon: "heart" },
		{ id: "rex", label: "Kid in a dinosaur onesie", name: "REX", pre: "rex_", shot: "orb", v: 260, volley: 2, gap: 0.14, rest: 0.4, dmg: 1, life: 2, reach: 140, icon: "orb1" },
		{ id: "capy", label: "Capybara, throws oranges", name: "CAPY", pre: "capy_", shot: "fruit", v: 230, volley: 1, gap: 0.3, rest: 0.4, dmg: 2, life: 2, reach: 130, icon: "fruit0" }
	];
	function castOf(id) { var i; for (i = 0; i < CASTS.length; i++) { if (CASTS[i].id === id) { return CASTS[i]; } } return null; }
	// which boss waits at the end of each stage, and the three colours (light body, highlight, shade) it is painted in
	var BOSS_OF = { forest: ["stomp", "Ggh"], robot: ["stomp", "Oop"], city: ["hover", "Lli"], castle: ["stomp", "213"], desert: ["stomp", "Yyu"], ice: ["hover", "Bbn"], sea: ["hover", "Ttv"], sky: ["hover", "Mmj"] };

	// ---------------------------------------------------------------- sprites
	// Every sprite and its mirror image sit in one indexed bitmap; a skin turns that into a canvas once.
	var SPR = {}, sheet = null;
	function sprite(name, bm, ox, oy) {
		SPR[name] = { name: name, bm: bm, w: bm.w, h: bm.h, ox: ox == null ? bm.w >> 1 : ox, oy: oy == null ? bm.h : oy, ax: 0, ay: 0, fx: 0 };
		return SPR[name];
	}
	function mirror(bm) {
		var o = new Bm(bm.w, bm.h), x, y, w = bm.w;
		for (y = 0; y < bm.h; y++) { for (x = 0; x < w; x++) { o.d[y * w + x] = bm.d[y * w + w - 1 - x]; } }
		return o;
	}
	function copyBm(bm) { var o = new Bm(bm.w, bm.h); o.d.set(bm.d); return o; }
	// Twice the size, with the stair-steps of a plain enlargement smoothed away: each pixel becomes four, and a corner
	// takes its neighbours' colour where the two beside it agree.
	function grow(bm) {
		var o = new Bm(bm.w * 2, bm.h * 2), x, y, P, A, B, C, D, w = bm.w, h = bm.h, d = bm.d, ow = bm.w * 2;
		for (y = 0; y < h; y++) {
			for (x = 0; x < w; x++) {
				P = d[y * w + x]; A = y > 0 ? d[(y - 1) * w + x] : 0; D = y < h - 1 ? d[(y + 1) * w + x] : 0; C = x > 0 ? d[y * w + x - 1] : 0; B = x < w - 1 ? d[y * w + x + 1] : 0;
				o.d[y * 2 * ow + x * 2] = C === A && C !== D && A !== B ? A : P;
				o.d[y * 2 * ow + x * 2 + 1] = A === B && A !== C && B !== D ? B : P;
				o.d[(y * 2 + 1) * ow + x * 2] = D === C && D !== B && C !== A ? C : P;
				o.d[(y * 2 + 1) * ow + x * 2 + 1] = B === D && B !== A && D !== C ? D : P;
			}
		}
		return o;
	}
	function buildHeroSprites(only) {
		var k;
		// one hero: every pose is a head-and-arms over a pair of legs
		function cast(pre, H, legRows, w) {
			var tops = {}, legs = {}, m;
			function head(eyes) { return H.head.slice(0, 8).concat(H.eyes[eyes]).concat(H.head.slice(10)); }
			tops.idle = art(head("open").concat(H.arms.idle), CH);
			tops.blink = art(head("blink").concat(H.arms.idle), CH);
			tops.runf = art(head("open").concat(H.arms.runf), CH);
			tops.runb = art(head("open").concat(H.arms.runb), CH);
			tops.shoot = art(head("open").concat(H.arms.shoot), CH);
			tops.up = art(head("open").slice(0, 11).concat(H.up), CH);
			tops.hurt = art(head("hurt").slice(0, 11).concat(H.up), CH);
			tops.glad = art(head("glad").slice(0, 11).concat(H.up), CH);
			for (m in legRows) { legs[m] = art(legRows[m], CH); }
			function hero(name, top, leg, dy) {
				var b = new Bm(w, 24);
				b.blit(legs[leg], 0, 18); b.blit(tops[top], 0, dy || 0);
				sprite(pre + name, b, 10, 24);
			}
			hero("idle0", "idle", "stand"); hero("idle1", "blink", "stand"); hero("aim", "shoot", "stand");
			hero("run0", "runf", "a"); hero("run1", "idle", "b", 1); hero("run2", "runb", "c"); hero("run3", "idle", "d", 1);
			hero("gun0", "shoot", "a"); hero("gun1", "shoot", "b", 1); hero("gun2", "shoot", "c"); hero("gun3", "shoot", "d", 1);
			hero("jump", "up", "jump"); hero("fall", "up", "fall"); hero("jumpgun", "shoot", "jump"); hero("fallgun", "shoot", "fall");
			hero("hurt", "hurt", "jump"); hero("win", "glad", "stand");
		}
		// the robot's legs in another hero's colours
		function relegs(map) {
			var out = {}, m;
			for (m in ART.HERO.legs) { out[m] = ART.HERO.legs[m].map(function (row) { return row.replace(/[6789]/g, function (c) { return map[c] || c; }); }); }
			return out;
		}
		if (!SPR.idle0 && (!only || only === "bit")) { cast("", ART.HERO, ART.HERO.legs, 26); }
		// (a hero with only a head of its own wears the robot's arms in its own colours)
		function dress(H) {
			var out = { head: H.head, eyes: H.eyes, arms: {}, up: null }, m;
			function tint(row) { return row.replace(/[0-9a-zA-Z]/g, function (c) { return c !== "k" && H.body[c] ? H.body[c] : c; }); }
			for (m in ART.HERO.arms) { out.arms[m] = ART.HERO.arms[m].map(tint); }
			// (arms thrown up: the gloves go either side of this hero's own chin)
			function pad(row) { while (row.length < 17) { row += "."; } return row; }
			out.up = ["kkk" + pad(H.head[11]).slice(3, 17) + "kkk", tint("k98k") + pad(H.head[12]).slice(4, 17) + tint("k89k"), tint("k99kkkkkkkkkkkkkkk99k")].concat(ART.HERO.up.slice(3).map(tint));
			return out;
		}
		for (k in ART.CASTS) {
			if ((!only || only === k) && !SPR[k + "_idle0"]) {
				cast(k + "_", ART.CASTS[k].body ? dress(ART.CASTS[k]) : ART.CASTS[k], relegs(ART.CASTS[k].legs), ART.CASTS[k].w || 26);
			}
		}
	}
	function buildSprites() {
		var k, f, bm, x, y, a, r, i, g, rows, n;
		buildHeroSprites();
		// the ninja turns over in the air
		for (f = 0; f < 4; f++) {
			bm = new Bm(16, 16); bm.disc(8, 8, 7, CH.k); bm.disc(8, 8, 6, CH.n); bm.disc(7, 7, 3, CH.B); bm.disc(8, 8, 2, CH.n);
			a = f * TAU / 4;
			for (i = -4; i <= 4; i++) { bm.px(8 + Math.round(Math.cos(a + i * 0.15) * 5.6), 8 + Math.round(Math.sin(a + i * 0.15) * 5.6), CH.R); }
			bm.px(8 + Math.round(Math.cos(a - 0.9) * 7), 8 + Math.round(Math.sin(a - 0.9) * 7), CH.R);
			bm.disc(8 + Math.round(Math.cos(a + 1.5) * 3.4), 8 + Math.round(Math.sin(a + 1.5) * 3.4), 1, CH.s);
			bm.disc(8 + Math.round(Math.cos(a + 3.6) * 4), 8 + Math.round(Math.sin(a + 3.6) * 4), 1, CH["4"]);
			sprite("ninja_spin" + f, bm, 8, 20);
		}
		// the knight's sword stroke, sent ahead of it: a crescent
		for (f = 0; f < 2; f++) {
			bm = new Bm(14, 24);
			for (y = 0; y < 24; y++) {
				for (x = 0; x < 14; x++) {
					r = Math.sqrt((x + 4) * (x + 4) + (y - 11.5) * (y - 11.5)); a = Math.abs(Math.atan2(y - 11.5, x + 4));
					if (a < (f ? 0.72 : 0.62) && r < 16.6 - a * 3 && r > 13.6 - a * (f ? 0.6 : 1.5)) { bm.d[y * 14 + x] = r > 15.2 - a * 3 ? CH.w : f ? CH.C : CH.c; }
				}
			}
			sprite("wave" + f, bm, 7, 12);
		}
		// a throwing star, turning
		bm = new Bm(7, 7); bm.rect(3, 0, 1, 7, CH["1"]); bm.rect(0, 3, 7, 1, CH["1"]); bm.rect(2, 2, 3, 3, CH["2"]); bm.px(3, 3, CH["4"]); sprite("star0", bm, 3, 3);
		bm = new Bm(7, 7); for (i = 0; i < 7; i++) { bm.px(i, i, CH["1"]); bm.px(6 - i, i, CH["1"]); } bm.rect(2, 2, 3, 3, CH["2"]); bm.px(3, 3, CH["4"]); sprite("star1", bm, 3, 3);
		// a loading ring: eight dots, the bright one going round (small, as an enemy; big and cross, as a boss)
		g = [CH.w, CH.c, CH.C, CH.B, CH.n, CH.n, CH.i, CH.i];
		for (f = 0; f < 8; f++) {
			bm = new Bm(12, 12);
			for (i = 0; i < 8; i++) { a = i * TAU / 8 - Math.PI / 2; x = 5 + Math.round(Math.cos(a) * 4.4); y = 5 + Math.round(Math.sin(a) * 4.4); bm.rect(x - 1, y - 1, 4, 4, CH.k); }
			for (i = 0; i < 8; i++) { a = i * TAU / 8 - Math.PI / 2; x = 5 + Math.round(Math.cos(a) * 4.4); y = 5 + Math.round(Math.sin(a) * 4.4); bm.rect(x, y, 2, 2, g[(f - i + 16) % 8]); }
			sprite("spinner" + f, bm);
			bm = new Bm(26, 26); bm.disc(13, 13, 12, CH.k); bm.disc(13, 13, 11, CH["4"]); bm.disc(12, 12, 9, CH.i); bm.disc(13, 13, 6, CH["4"]);
			for (i = 0; i < 8; i++) { a = i * TAU / 8 - Math.PI / 2; bm.disc(13 + Math.round(Math.cos(a) * 8.4), 13 + Math.round(Math.sin(a) * 8.4), 2, g[(f - i + 16) % 8]); }
			bm.rect(9, 10, 3, 2, CH.R); bm.rect(15, 10, 3, 2, CH.R); bm.px(9, 9, CH.w); bm.px(10, 9, CH.w); bm.px(16, 9, CH.w); bm.px(17, 9, CH.w); bm.px(11, 10, CH.w); bm.px(15, 10, CH.w);
			bm.rect(11, 15, 5, 1, CH.w); bm.px(10, 16, CH.w); bm.px(16, 16, CH.w);
			sprite("nboss_buffer" + f, grow(bm));
		}
		["popup", "battery", "spam"].forEach(function (key) {
			var B0 = ART.BOSS[key], ff;
			for (ff = 0; ff < 2; ff++) { sprite("nboss_" + key + ff, grow(art(B0.rows.map(function (row, j) { return ff && own(B0.alt, j) ? B0.alt[j] : row; }), CH))); }
		});
		// bosses, in the colour of each stage that has one
		for (k in BOSS_OF) {
			g = ART.BOSS[BOSS_OF[k][0]]; a = BOSS_OF[k][1];
			for (f = 0; f < 2; f++) {
				rows = g.rows.map(function (row, j) { return (f && own(g.alt, j) ? g.alt[j] : row).replace(/[Oop]/g, function (c) { return a.charAt("Oop".indexOf(c)); }); });
				sprite("boss_" + k + f, grow(art(rows, CH)));
			}
		}
		// arriving and leaving: a bar of light, then a blob that settles into the hero
		bm = new Bm(8, 26); bm.rect(1, 0, 6, 26, CH["6"]); bm.rect(2, 0, 4, 26, CH["5"]); bm.rect(3, 0, 2, 26, CH.w); sprite("beam", bm, 4, 26);
		bm = new Bm(20, 9); bm.rect(2, 1, 16, 7, CH["6"]); bm.rect(0, 3, 20, 3, CH["6"]); bm.rect(3, 2, 14, 5, CH["5"]); bm.rect(6, 3, 8, 3, CH.w); sprite("blob", bm, 10, 9);

		for (k in ART.S) { if (k !== "roll") { sprite(k, art(ART.S[k], CH)); } }
		SPR.shot.oy = 2;
		// the knight's hearts: full ("heart"), half and empty
		g = art(ART.S.heart, CH);
		for (f = 0; f < 2; f++) {
			bm = copyBm(g);
			for (i = 0; i < bm.d.length; i++) { if (bm.d[i] && (f || i % bm.w >= 4)) { bm.d[i] = CH["3"]; } }
			sprite("heart" + (f ? "0" : "1"), bm);
		}
		// the wheel: three frames of tread going round
		g = art(ART.S.roll, CH);
		for (f = 0; f < 3; f++) {
			bm = copyBm(g);
			for (y = 0; y < bm.h; y++) {
				for (x = 0; x < bm.w; x++) {
					if (bm.d[y * bm.w + x] !== CH["2"]) { continue; }
					a = Math.atan2(y - 7.5, x - 7.5) - f * TAU / 18; r = Math.sqrt((x - 7.5) * (x - 7.5) + (y - 7.5) * (y - 7.5));
					if (((a / TAU * 6) % 1 + 1) % 1 < 0.34) { bm.d[y * bm.w + x] = r > 6.4 ? CH["4"] : CH["3"]; }
					else if (r > 6.6 && (x + y) < 14) { bm.d[y * bm.w + x] = CH["1"]; }
				}
			}
			sprite("roll" + f, bm);
		}
		// a burst in four frames
		bm = new Bm(20, 20); bm.disc(10, 10, 4, CH.Y); bm.disc(10, 10, 2, CH.w); sprite("boom0", bm, 10, 10);
		bm = new Bm(20, 20); bm.disc(10, 10, 8, CH.O); bm.disc(10, 10, 6, CH.Y); bm.disc(10, 10, 4, CH.y); bm.disc(9, 9, 2, CH.w); sprite("boom1", bm, 10, 10);
		bm = new Bm(20, 20); bm.disc(10, 10, 9, CH.R); bm.disc(10, 10, 8, CH.O); bm.disc(10, 10, 6, 0); bm.dith(0, 0, 20, 20, 0, 4);
		for (i = 0; i < 6; i++) { bm.disc(10 + Math.round(Math.cos(i * TAU / 6) * 5), 10 + Math.round(Math.sin(i * TAU / 6) * 5), 1, CH.Y); }
		sprite("boom2", bm, 10, 10);
		bm = new Bm(20, 20);
		for (i = 0; i < 8; i++) { bm.disc(10 + Math.round(Math.cos(i * TAU / 8 + 0.3) * 8), 10 + Math.round(Math.sin(i * TAU / 8 + 0.3) * 8), i & 1, i & 1 ? CH.O : CH["3"]); }
		sprite("boom3", bm, 10, 10);
		// dust kicked up on landing, a spark where a shot lands, a muzzle flash
		bm = new Bm(10, 5); bm.disc(2, 3, 1, CH["1"]); bm.disc(7, 3, 1, CH["1"]); bm.px(4, 4, CH["2"]); sprite("dust0", bm, 5, 5);
		bm = new Bm(14, 6); bm.disc(2, 3, 1, CH["1"]); bm.disc(11, 3, 1, CH["1"]); bm.px(5, 1, CH["2"]); bm.px(8, 1, CH["2"]); sprite("dust1", bm, 7, 6);
		bm = new Bm(18, 7); bm.px(1, 3, CH["1"]); bm.px(16, 3, CH["1"]); bm.px(4, 1, CH["2"]); bm.px(13, 1, CH["2"]); sprite("dust2", bm, 9, 7);
		bm = new Bm(7, 7); bm.rect(3, 0, 1, 7, CH.y); bm.rect(0, 3, 7, 1, CH.y); bm.rect(2, 2, 3, 3, CH.w); sprite("spark0", bm, 3, 3);
		bm = new Bm(7, 7); for (i = 0; i < 7; i++) { if (i !== 3) { bm.px(i, i, CH.Y); bm.px(6 - i, i, CH.Y); } } sprite("spark1", bm, 3, 3);
		bm = new Bm(6, 6); bm.disc(3, 3, 2, CH.y); bm.disc(3, 3, 1, CH.w); sprite("flash", bm, 0, 3);
		// a small bubble for the sea
		bm = new Bm(4, 4); bm.rect(1, 0, 2, 4, CH.c); bm.rect(0, 1, 4, 2, CH.c); bm.rect(1, 1, 2, 2, 0); bm.px(1, 1, CH.w); sprite("bub", bm, 2, 2);
		// lettering: white, and a dark copy to sit behind it
		for (k in ART.FONT) {
			rows = ART.FONT[k].split("/");
			for (i = 0; i < 2; i++) {
				bm = new Bm(5, 7);
				for (y = 0; y < 7; y++) { for (x = 0; x < 5; x++) { if (rows[y].charAt(x) === "1") { bm.d[y * 5 + x] = i ? CH.k : CH.w; } } }
				sprite((i ? "F" : "f") + k, bm, 0, 0);
			}
		}
		sheet = packSheet(Object.keys(SPR).map(function (nm) { return SPR[nm]; }));
	}
	// One indexed bitmap of the sprites given, tallest first, each followed by its mirror image.
	function packSheet(list) {
		var SW = 512, bm = null, x, y, rh, pass, i, s;
		list.sort(function (p, q) { return q.h - p.h; });
		for (pass = 0; pass < 2; pass++) {
			x = 0; y = 0; rh = 0;
			for (i = 0; i < list.length; i++) {
				s = list[i];
				if (x + s.w * 2 + 2 > SW) { x = 0; y += rh + 1; rh = 0; }
				if (pass) { bm.blit(s.bm, x, y); bm.blit(mirror(s.bm), x + s.w + 1, y); }
				s.ax = x; s.ay = y; s.fx = x + s.w + 1;
				x += s.w * 2 + 2; rh = Math.max(rh, s.h);
			}
			if (!pass) { bm = new Bm(SW, y + rh + 1); }
		}
		return bm;
	}
	// ---------------------------------------------------------------- ground textures
	// A stage's ground is cut from a few strips that repeat sideways, placed by where they are in the world, so two pieces
	// of ground painted at different times always meet without a seam.
	function copyTex(dst, dx, dy, src, sx, sy, w, h, keyed) {
		var x, y, v, sw = src.w, sh = src.h, sd = src.d, dd = dst.d, dw = dst.w, row, srow, xx;
		for (y = 0; y < h; y++) {
			if (dy + y < 0 || dy + y >= dst.h) { continue; }
			srow = ((((sy + y) % sh) + sh) % sh) * sw; row = (dy + y) * dw;
			for (x = 0; x < w; x++) {
				xx = dx + x;
				if (xx < 0 || xx >= dw) { continue; }
				v = sd[srow + (((sx + x) % sw) + sw) % sw];
				if (v || !keyed) { dd[row + xx] = v; }
			}
		}
	}
	// earth with stones in it, darker with depth
	function texEarth(BH, cols, R) {
		var bm = new Bm(256, BH, true), deep = Math.min(BH, 96);
		B8.earth(bm, 0, deep, cols, R);
		if (BH > deep) { bm.rect(0, deep, 256, BH - deep, cols[3] || cols[2]); bm.dith(0, deep, 256, 3, cols[2], 8); }
		return bm;
	}
	// courses of cut blocks, each lit along its top and left
	function texBlocks(BH, bw, bh, base, mortar, lit, shade, R) {
		var bm = new Bm(256, BH, true), x, y, row = 0, off, k;
		bm.rect(0, 0, 256, BH, base);
		for (y = 0; y < BH; y += bh) {
			off = (row & 1) * (bw >> 1);
			for (x = off; x < 256 + off; x += bw) {
				k = R();
				if (k < 0.16) { bm.rect(x + 1, y + 1, bw - 1, bh - 2, shade); bm.dith(x + 1, y + 1, bw - 1, bh - 2, base, 8); }
				bm.rect(x + 1, y, bw - 1, 1, lit); bm.rect(x + 1, y, 1, bh - 1, lit);
				bm.rect(x, y, 1, bh, mortar);
				if (k > 0.86) { bm.px(x + 4 + Math.floor(R() * (bw - 8)), y + 3, shade); bm.px(x + 5 + Math.floor(R() * (bw - 9)), y + 4, shade); }
			}
			bm.rect(0, y + bh - 1, 256, 1, mortar);
			row++;
		}
		return bm;
	}
	// riveted steel plates with the odd vent
	function texPlates(BH, c0, c1, c2, c3, c4, R) {
		var bm = new Bm(256, BH, true), x, y, k, j;
		bm.rect(0, 0, 256, BH, c2);
		for (y = 0; y < BH; y += 16) {
			for (x = ((y >> 4) & 1) * 16; x < 256 + 16; x += 32) {
				bm.rect(x, y, 32, 1, c1); bm.rect(x, y, 1, 16, c1); bm.rect(x + 31, y, 1, 16, c3); bm.rect(x, y + 15, 32, 1, c3);
				bm.px(x + 2, y + 2, c0); bm.px(x + 29, y + 2, c0); bm.px(x + 2, y + 13, c0); bm.px(x + 29, y + 13, c0);
				bm.px(x + 3, y + 3, c4); bm.px(x + 30, y + 3, c4); bm.px(x + 3, y + 14, c4); bm.px(x + 30, y + 14, c4);
				k = R();
				if (k < 0.3) { for (j = 5; j < 12; j += 2) { bm.rect(x + 9, y + j, 14, 1, c4); } }
				else if (k < 0.45) { bm.rect(x + 11, y + 5, 10, 6, c4); bm.rect(x + 12, y + 6, 8, 4, c3); bm.px(x + 13, y + 7, c0); }
			}
		}
		bm.dith(0, Math.min(BH - 1, 40), 256, BH, c3, 4);
		return bm;
	}
	// clear ice: slanting streaks of light, darker with depth
	function texIce(BH, c0, c1, c2, c3, R) {
		var bm = new Bm(256, BH, true), i, x, y, n;
		bm.rect(0, 0, 256, BH, c1);
		for (i = 0; i < 40; i++) {
			x = Math.floor(R() * 256); y = Math.floor(R() * Math.min(BH, 70)); n = 4 + Math.floor(R() * 9);
			bm.line(x, y, x - n, y + n, R() < 0.5 ? c0 : c2);
			if (R() < 0.4) { bm.line(x + 1, y, x - n + 1, y + n, c0); }
		}
		bm.dith(0, 24, 256, 10, c2, 4); bm.dith(0, 34, 256, 12, c2, 8); bm.dith(0, 46, 256, 12, c2, 12);
		if (BH > 58) { bm.rect(0, 58, 256, BH - 58, c2); bm.dith(0, 62, 256, 10, c3, 4); bm.dith(0, 72, 256, BH, c3, 8); }
		for (i = 0; i < 26; i++) { x = Math.floor(R() * 256); y = 4 + Math.floor(R() * (BH - 8)); bm.px(x, y, c0); bm.px(x + 1, y + 1, c3); }
		return bm;
	}
	// a floating island: earth above, a ragged rocky underside, nothing below
	function texIsland(cols, rock, dark, R) {
		var bm = new Bm(256, 46, true), x, d, ph = [R() * TAU, R() * TAU, R() * TAU], y;
		B8.earth(bm, 0, 22, cols, R);
		bm.rect(0, 22, 256, 24, rock); bm.dith(0, 22, 256, 2, cols[1], 8); bm.dith(0, 30, 256, 16, dark, 8);
		for (x = 0; x < 256; x++) {
			d = Math.round(31 + 7 * Math.sin(TAU * 5 * x / 256 + ph[0]) + 4 * Math.sin(TAU * 13 * x / 256 + ph[1]) + 2 * Math.sin(TAU * 29 * x / 256 + ph[2]));
			for (y = d; y < 46; y++) { bm.d[y * 256 + x] = 0; }
			if (d > 1 && d <= 46) { bm.d[(d - 1) * 256 + x] = dark; }
		}
		return bm;
	}
	function capTurf(l, m, d, R) { var bm = new Bm(256, 13, true); B8.turf(bm, 3, 6, l, m, d, R); return { bm: bm, up: 3 }; }
	// a flat lip: lit on top, shaded underneath, a joint every so often
	function capSlab(h, lit, base, shade, joint) {
		var bm = new Bm(256, h, true), x;
		bm.rect(0, 0, 256, h, base); bm.rect(0, 0, 256, 1, lit); bm.rect(0, h - 1, 256, 1, shade);
		if (joint) { for (x = 0; x < 256; x += joint) { bm.rect(x, 1, 1, h - 2, shade); bm.px(x + 1, 1, lit); } }
		return { bm: bm, up: 0 };
	}
	// a steel edge over warning stripes
	function capHazard(l, m, d, hy, hk) {
		var bm = new Bm(256, 7, true), x, y;
		bm.rect(0, 0, 256, 1, l); bm.rect(0, 1, 256, 1, m);
		for (y = 2; y < 6; y++) { for (x = 0; x < 256; x++) { bm.d[y * 256 + x] = ((x + y) >> 2) & 1 ? hy : hk; } }
		bm.rect(0, 6, 256, 1, d);
		return { bm: bm, up: 0 };
	}
	// snow lying in soft bumps, dripping a little over the edge
	function capSnow(l, m, d, R) {
		var bm = new Bm(256, 11, true), x, t = 1, n;
		for (x = 0; x < 256; x++) {
			if (R() < 0.3) { t = clamp(t + (R() < 0.5 ? -1 : 1), 0, 2); }
			if (x > 250) { t = 1; }
			bm.rect(x, t, 1, 7 - t, l); bm.px(x, 6, m);
			n = (x % 7 === 3 || R() < 0.12) ? 1 + Math.floor(R() * 3) : 0;
			if (n) { bm.rect(x, 7, 1, n, l); bm.px(x, 7 + n - 1, m); }
		}
		bm.dith(0, 4, 256, 2, m, 4);
		for (x = 3; x < 256; x += 9 + Math.floor(R() * 9)) { bm.px(x, 2, d); }
		return { bm: bm, up: 2 };
	}
	// sand blown into ripples
	function capSand(l, m, d, R) {
		var bm = new Bm(256, 6, true), x;
		bm.rect(0, 1, 256, 5, m); bm.rect(0, 1, 256, 1, l);
		for (x = 0; x < 256; x++) {
			if (Math.sin(x * TAU / 32) + Math.sin(x * TAU * 3 / 128 + 1) > 0.5) { bm.px(x, 0, l); }
			if (((x + 3) % 11) < 5) { bm.px(x, 3, l); }
			if (((x + 7) % 13) < 4) { bm.px(x, 4, d); }
		}
		bm.dith(0, 5, 256, 1, d, 8);
		return { bm: bm, up: 1 };
	}
	// what shows down a pit: darkness, with water or spikes at the bottom
	function texPit(h, mid, deep, water) {
		var bm = new Bm(64, Math.max(8, h), true), x, sp = SPR.spike.bm;
		if (water) {
			bm.rect(0, 0, 64, bm.h, water[1]);
			for (x = 0; x < 64; x += 8) {
				bm.rect(x, (x >> 3) & 1, 5, 1, water[3]);
				bm.rect(x + 2, 4 + ((x >> 3) % 3), 3, 1, water[2]);
			}
			bm.dith(0, 9, 64, 5, water[0], 4); bm.dith(0, 14, 64, 7, water[0], 8);
			bm.rect(0, 21, 64, bm.h, water[0]);
		} else {
			bm.rect(0, 0, 64, bm.h, deep);
			bm.dith(0, 0, 64, 2, mid, 12); bm.dith(0, 2, 64, 3, mid, 8); bm.dith(0, 5, 64, 4, mid, 4);
			for (x = 0; x < 64; x += 8) { bm.blit(sp, x, bm.h - sp.h); }
		}
		return bm;
	}
	// thin things to stand on
	function platBeam(l, m, d) {
		var bm = new Bm(64, 7, true), x;
		bm.rect(0, 0, 64, 7, m); bm.rect(0, 0, 64, 1, l); bm.dith(0, 1, 64, 1, l, 8); bm.rect(0, 5, 64, 2, d);
		for (x = 0; x < 64; x += 16) { bm.rect(x, 1, 1, 5, d); bm.px(x + 1, 1, l); bm.rect(x + 6, 3, 4, 1, d); }
		return bm;
	}
	function platTruss(l, m, d, k, riv) { var bm = new Bm(64, 9, true); B8.truss(bm, 0, 0, 64, 9, l, m, d, k, riv); return bm; }
	function platIce(l, m, d, R) {
		var bm = new Bm(64, 11, true), x, n;
		bm.rect(0, 0, 64, 5, m); bm.rect(0, 0, 64, 1, l); bm.rect(0, 4, 64, 1, d);
		for (x = 1; x < 64; x += 3 + Math.floor(R() * 4)) { n = 1 + Math.floor(R() * 5); bm.rect(x, 5, 1, n, m); bm.px(x, 5, l); bm.px(x, 5 + n - 1, d); }
		for (x = 4; x < 64; x += 9) { bm.px(x, 2, l); bm.px(x + 1, 1, l); }
		return bm;
	}
	function platCloud(l, m, d) {
		var bm = new Bm(64, 11, true), x;
		for (x = 0; x < 64; x += 8) { bm.disc(x + 4, 5, 4 + ((x >> 3) & 1), d); }
		for (x = 0; x < 64; x += 8) { bm.disc(x + 3, 4, 3 + ((x >> 3) & 1), m); }
		for (x = 0; x < 64; x += 8) { bm.disc(x + 3, 3, 1 + ((x >> 3) & 1), l); }
		bm.rect(0, 0, 64, 1, 0);
		return bm;
	}

	// ---------------------------------------------------------------- stages
	// One per 8-bit scene: the scene, the times of day it goes through, who lives there, and what its ground is made of.
	var THEMES = [];
	function addTheme(o) {
		var i;
		for (i = 0; i < B8.defs.length; i++) { if (B8.defs[i].id === o.scene) { o.def = B8.defs[i]; } }
		if (o.def) { THEMES.push(o); }
	}
	function themeOf(id) { var i; for (i = 0; i < THEMES.length; i++) { if (THEMES[i].id === id) { return THEMES[i]; } } return null; }
	function slotsOf(th) { var C = {}, i; for (i = 0; i < th.def.keys.length; i++) { C[th.def.keys[i]] = GKEYS.length + i + 1; } return C; }
	addTheme({
		id: "forest", scene: "bit-forest", label: "Forest", times: ["day", "sunset", "night"], foes: ["bug", "hop", "drone"],
		tex: function (C, R, BH, gh) { return { body: texEarth(BH, [C.d0, C.d1, C.d2, C.d3], R), cap: capTurf(C.g0, C.g1, C.g2, R), pit: texPit(gh, C.d2, C.d3, [C.w0, C.w1, C.w2, C.w3]), plat: platBeam(C.t0, C.t1, C.t2), lit: C.d0, shade: C.d3 }; }
	});
	addTheme({
		id: "robot", scene: "bit-robot", label: "Robot works", times: ["night", "sunset", "day"], foes: ["roll", "tur", "hop", "drone"],
		tex: function (C, R, BH, gh) { return { body: texPlates(BH, C.e0, C.e1, C.e3, C.e4, C.e5, R), world: true, cap: capHazard(C.e0, C.e1, C.e5, C.hy, C.hk), pit: texPit(gh, C.e4, C.e5), plat: platTruss(C.e1, C.e2, C.e3, C.e4, C.e0), lit: C.e1, shade: C.e5 }; }
	});
	addTheme({
		id: "city", scene: "bit-city", label: "City rooftops", times: ["night", "sunset", "day"], foes: ["drone", "roll", "tur"],
		tex: function (C, R, BH, gh) { return { body: texBlocks(BH, 16, 8, C.r1, C.r0, C.r2, C.f1, R), world: true, cap: capSlab(6, C.t1, C.t0, C.f0, 32), pit: texPit(gh, C.f1, C.f0), plat: platTruss(C.t1, C.t0, C.t2, C.f0, C.y0), lit: C.r2, shade: C.f0 }; }
	});
	addTheme({
		id: "castle", scene: "bit-castle", label: "Castle", times: ["sunset", "night", "day"], foes: ["bat", "hop", "tur"],
		tex: function (C, R, BH, gh) { return { body: texBlocks(BH, 16, 8, C.st1, C.st3, C.st0, C.st2, R), world: true, cap: capSlab(5, C.st0, C.st1, C.st3, 16), pit: texPit(gh, C.st3, C.gd, [C.w0, C.w1, C.w2, C.w3]), plat: platBeam(C.wd0, C.wd1, C.wd2), lit: C.st0, shade: C.st3 }; }
	});
	addTheme({
		id: "desert", scene: "bit-desert", label: "Desert ruins", times: ["day", "sunset", "night"], foes: ["bug", "roll", "drone"],
		tex: function (C, R, BH, gh) { return { body: texBlocks(BH, 32, 16, C.rn1, C.rn2, C.rn0, C.rn2, R), world: true, cap: capSand(C.sd0, C.sd1, C.sd2, R), pit: texPit(gh, C.rn2, C.ink), plat: platBeam(C.rn0, C.rn1, C.rn2), lit: C.rn0, shade: C.rn2 }; }
	});
	addTheme({
		id: "ice", scene: "bit-ice", label: "Ice peaks", times: ["night", "day", "sunset"], foes: ["peng", "drone", "tur"],
		tex: function (C, R, BH, gh) { return { body: texIce(BH, C.ic0, C.ic1, C.ic2, C.ic3, R), cap: capSnow(C.sn0, C.sn1, C.sn2, R), pit: texPit(gh, C.ic3, C.s0), plat: platIce(C.ic0, C.ic1, C.ic3, R), lit: C.ic0, shade: C.ic3 }; }
	});
	addTheme({
		id: "sea", scene: "bit-sea", label: "Under the sea", times: ["day", "sunset", "night"], foes: ["fish", "bug", "tur"], water: true,
		tex: function (C, R, BH, gh) { return { body: texEarth(BH, [C.sd0, C.sd1, C.sd2, C.rk1], R), cap: capSand(C.sd0, C.sd1, C.sd2, R), pit: texPit(gh, C.s4, C.s5), plat: platBeam(C.sh0, C.sh1, C.sh2), lit: C.sd0, shade: C.rk1 }; }
	});
	addTheme({
		id: "sky", scene: "bit-sky", label: "Sky islands", times: ["day", "sunset", "night"], foes: ["drone", "bat", "hop"], float: true,
		tex: function (C, R) { return { body: texIsland([C.r0, C.gd0, C.r2, C.r2], C.r1, C.r2, R), cap: capTurf(C.g0, C.g1, C.g2, R), pit: null, plat: platCloud(C.ct0, C.ct1, C.ct2), lit: C.gd1, shade: C.r2, float: true }; }
	});

	// ---------------------------------------------------------------- enemies
	// w, h: the box a shot or the hero has to touch (standing on y, centred on x). kind: where it may be put.
	// ai: how it moves. "walk" goes to and fro at sp art pixels a second (spin: frames picked by how far it has rolled),
	// "hop" jumps toward the hero, "drift" flies in from the right on a wave, "tur" sits shut, then opens and fires.
	var FOES = {
		hop: { kind: "walk", ai: "hop", w: 13, h: 11, hp: 1, pts: 100 },
		roll: { kind: "walk", ai: "walk", sp: 46, spin: 3, w: 13, h: 15, hp: 2, pts: 150 },
		bug: { kind: "walk", ai: "walk", sp: 24, rate: 8, w: 13, h: 7, hp: 1, pts: 80 },
		peng: { kind: "walk", ai: "walk", sp: 64, rate: 5, w: 15, h: 8, hp: 1, pts: 120 },
		drone: { kind: "fly", ai: "drift", sp: 40, wave: 3, amp: 9, rate: 14, w: 13, h: 12, hp: 1, pts: 150 },
		bat: { kind: "fly", ai: "drift", sp: 52, wave: 2.4, amp: 18, rate: 8, w: 12, h: 8, hp: 1, pts: 120 },
		fish: { kind: "fly", ai: "drift", sp: 34, wave: 3, amp: 5, rate: 5, w: 14, h: 8, hp: 1, pts: 120 },
		tur: { kind: "post", ai: "tur", w: 14, h: 11, hp: 3, pts: 300 },
		// the internet's own
		cookie: { kind: "walk", ai: "walk", sp: 42, spin: 2, w: 13, h: 13, hp: 1, pts: 120 },
		popup: { kind: "walk", ai: "walk", sp: 22, rate: 5, w: 15, h: 15, hp: 2, pts: 200 },
		bell: { kind: "walk", ai: "hop", w: 11, h: 12, hp: 1, pts: 100 },
		spinner: { kind: "fly", ai: "drift", sp: 38, wave: 2.6, amp: 10, rate: 12, frames: 8, w: 12, h: 12, hp: 1, pts: 150 },
		mail: { kind: "fly", ai: "drift", sp: 50, wave: 2.2, amp: 16, rate: 7, w: 14, h: 9, hp: 1, pts: 120 },
		adbox: { kind: "post", ai: "tur", w: 14, h: 12, hp: 3, pts: 300 }
	};
	var NET_FOES = ["cookie", "popup", "bell", "spinner", "mail", "adbox"];
	// the internet's bosses, by stage ("buffer" is the ring of dots the game draws for itself)
	var NET_BOSS = { forest: "popup", robot: "battery", city: "buffer", castle: "popup", desert: "battery", ice: "buffer", sea: "spam", sky: "spam" };

	// ---------------------------------------------------------------- a skin: one scene, one time of day, one machine
	function Skin(G, theme, time, era, ring) {
		var def = gameDef(theme.def, G.suits[0]), P;
		this.S = { speed: 1, scroll: 1, life: G.life, tube: false, px: 6, layout: G.layout, pal: "", time: own(theme.def.looks, time) ? time : theme.def.own };
		P = B8.makePalette(def, this.S, { fixed: !G.skyColor, c1: G.skyColor });
		this.P = era.map ? B8.pack(era.map(P.rgb)) : P;
		this.theme = theme; this.time = this.S.time; this.era = era; this.cvs = new WeakMap(); this.sheets = {}; this.suits = G.suits;
		this.B = B8.env(def, this.S, this.P, G.W, G.H); this.B.game = true;
		this.world = ring ? null : def.build(this.B);
		this.ready = false;
	}
	// a few milliseconds of painting the scene's layers; true once it is all there
	Skin.prototype.work = function (ms) {
		var B = this.B, t0 = performance.now();
		while (B.steps.length) {
			if (B.steps[0]() !== true) { B.steps.shift(); }
			if (performance.now() - t0 > ms) { break; }
		}
		this.ready = !B.steps.length;
		return this.ready;
	};
	Skin.prototype.cv = function (bm) {
		var c = this.cvs.get(bm);
		if (!c) { c = B8.real(bm, this.P.u); if (c.failed) { this.B.failed = true; } this.cvs.set(bm, c); }
		return c;
	};
	// the sprite sheet in one of the hero's suits ("w": everything white, for the flash when something is hit)
	Skin.prototype.sheet = function (suit) {
		var s = this.sheets[suit], u, m, i, list;
		if (!s) {
			u = this.P.u;
			if (suit === "w") { u = new Uint32Array(256); for (i = 1; i < 256; i++) { u[i] = this.P.u[CH.w]; } }
			else if (suit > 0) {
				u = new Uint32Array(this.P.u); list = [[0, 0, 0]].concat(this.suits[suit]);
				m = B8.pack(this.era.map ? this.era.map(list) : list);
				for (i = 0; i < 5; i++) { u[SUIT_SLOTS[i]] = m.u[i + 1]; }
			}
			s = this.sheets[suit] = B8.real(sheet, u);
			if (s.failed) { this.B.failed = true; }
		}
		return s;
	};
	Skin.prototype.css = function (ch) { return this.P.css[CH[ch]] || "#000"; };
	// ---------------------------------------------------------------- the game
	function startPlay(host, o) {
		o = o || {};
		var sc = K.scene(host, { fps: 60, pixelated: true, fixedGrid: !o.layout, paced: !o.layout, maxDelta: o.layout ? 0.1 : 0.16, artPixel: own(PIX, o.pixels) ? PIX[o.pixels] : 6 });
		// Nothing to draw into: say so before anything is built, so the engine's own failure handling takes over.
		if (!sc.g) { sc.stop(); throw new Error("8-bit game: no 2D canvas"); }
		if (!sheet) { buildSprites(); }
		var dbg = o.dbg || {}, rnd = dbg.seed ? K.seeded("retroplay" + dbg.seed) : Math.random;
		function ri(n) { return Math.floor(rnd() * n); }
		function pick(list) { return list[ri(list.length)]; }
		var speed = clamp(parseFloat(o.speed), 0.1, 4) || 1, tube = null, vig = null, dead = false;
		var G = {
			W: 0, H: 0, life: clamp(o.life == null ? 1 : parseFloat(o.life) || 0, 0, 2), layout: String(o.layout || ""), skyColor: o.skyColor,
			suits: SUITS.map(function (s, i) { return i ? suitRgb(s[0], s[1]) : suitRgb(o.c1 && /^[0-9a-f]{6}$/i.test(o.c1) ? o.c1 : s[0], o.c2 && /^[0-9a-f]{6}$/i.test(o.c2) ? o.c2 : s[1]); }),
			suit: 0, hud: o.hud !== false && !o.layout, score: 0, stageNo: 0, T: 0, cam: 0, tex: {}, skin: null, next: null, wipe: null,
			segs: [], moves: [], foes: [], shots: [], orbs: [], picks: [], parts: [], pops: [], tagT: 0, hero: null, phase: "boot", pt: 0, shut: 1, stage: null, eraT: 0,
			era: eraOf(o.era) || null, tour: !eraOf(o.era), order: [],
			cast: castOf(o.hero) || castOf(dbg.hero) || CASTS[0], castTour: !castOf(o.hero) && !dbg.hero && o.mode !== "versus", castT: dbg.wipe ? 5 : 30 + rnd() * 20, swap: null,
			boss: null, bosses: o.boss !== false && !dbg.noboss, shake: 0
		};
		var sortie = null, supports = [], supplies = [], raids = 0, eventWait = 0;
		if (o.session) {
			o.audience = SSO.arcade.audience(host, o, o.mode === "versus" ? null : function (kind, name) {
				if (kind === "support" && supports.length < 32) { supports.push(name); }
				if (kind === "follow" && supplies.length < 16) { supplies.push(name); }
				if (kind === "raid") { raids = Math.min(raids + 6, 24); }
			});
		}
		var ring = o.mode === "versus" ? SSO.arcadeFight.create(G, o, rnd) : null;
		if (!G.era) { G.era = eraOf(dbg.era) || (ring ? ERAS[0] : ERAS[1]); }
		var world = dbg.world || o.world || "";
		if (dbg.era) { G.tour = !!dbg.wipe; }

		// ------------------------------------------------------------ layout
		function texOf(th) {
			var t = G.tex[th.id];
			if (!t) { t = G.tex[th.id] = th.tex(slotsOf(th), K.seeded("ground-" + th.id), G.TH, G.gh); }
			return t;
		}
		function surfY(L) { return G.GY - L * 16; }

		// ------------------------------------------------------------ the ground, a piece at a time
		function Seg(x, L) { this.x = x; this.L = L; this.h = []; this.plats = []; this.bms = {}; }
		var SP = Seg.prototype;
		SP.flat = function (n, L) { while (n-- > 0) { this.h.push(L); } };
		SP.gap = function (n) { while (n-- > 0) { this.h.push(-1); } };
		SP.X = function (col) { return this.x + Math.round(col * 16); };
		SP.run = function (col) { G.moves.push({ k: "run", x: this.X(col) }); };
		SP.jump = function (col, L, hi) { G.moves.push({ k: "jump", x: this.X(col), l: L, hi: hi }); };
		SP.wait = function (t) { G.moves.push({ k: "wait", t: t }); };
		SP.plat = function (c0, c1, L) { this.plats.push([c0, c1, L]); };
		// three gears hung in the air along the jump from one column to another, for the hero to take on the way over
		SP.trail = function (c0, L0, c1, L1, hi) {
			var j = arc(this.X(c0), surfY(L0), this.X(c1), surfY(L1), hi), i, t;
			if (G.life <= 0) { return; }
			for (i = 1; i <= 3; i++) {
				t = j.T * i / 4;
				G.picks.push({ kind: "gear", x: j.x0 + (j.x1 - j.x0) * i / 4, y: j.y0 + j.vy * t + j.g * t * t / 2 - 6, vy: 0, gy: -1e9, t: i * 0.17, fix: true });
			}
		};
		// c0, c1: how far it may roam, in columns of this piece
		SP.foe = function (type, col, L, c0, c1, up) {
			var d = FOES[type], x = this.X(col);
			if (!d || G.life <= 0) { return; }
			G.foes.push({ d: d, type: type, x: x, y: surfY(L) - (up || 0), y0: surfY(L) - (up || 0), gy: surfY(L), x0: c0 == null ? x - 40 : this.X(c0), x1: c1 == null ? x + 40 : this.X(c1), hp: d.hp, t: rnd() * 2, dir: -1, on: false, air: false, vx: 0, vy: 0, hit: 0, open: false, fired: false });
		};
		SP.paint = function (th) {
			var tx = texOf(th), n = this.h.length, bm = new Bm(n * 16, G.TH), base = G.TH - G.gh, c, c1, L, x0, w, y, i, p, lo, hi, hgt, top;
			for (c = 0; c < n; c++) { if (this.h[c] < 0 && tx.pit) { copyTex(bm, c * 16, base, tx.pit, this.x + c * 16, 0, 16, G.gh, false); } }
			for (c = 0; c < n; c = c1) {
				L = this.h[c]; c1 = c + 1;
				while (c1 < n && this.h[c1] === L) { c1++; }
				if (L < 0) { continue; }
				x0 = c * 16; w = (c1 - c) * 16; y = base - L * 16; hgt = tx.float ? tx.body.h : G.TH - y;
				copyTex(bm, x0, y, tx.body, this.x + x0, tx.world ? y : 0, w, hgt, !!tx.float);
				copyTex(bm, x0, y - tx.cap.up, tx.cap.bm, this.x + x0, 0, w, tx.cap.bm.h, true);
				// the faces that show where the ground steps down or stops
				lo = c > 0 ? this.h[c - 1] : L; hi = c1 < n ? this.h[c1] : L; top = y + tx.cap.bm.h - tx.cap.up;
				if (!tx.float) {
					if (lo < L) { for (i = top; i < G.TH; i++) { bm.d[i * bm.w + x0] = tx.lit; } bm.d[(y - tx.cap.up) * bm.w + x0] = 0; }
					if (hi < L) { for (i = top; i < G.TH; i++) { bm.d[i * bm.w + x0 + w - 1] = tx.shade; if ((i & 1) === 0) { bm.d[i * bm.w + x0 + w - 2] = tx.shade; } } }
				}
			}
			for (i = 0; i < this.plats.length; i++) {
				p = this.plats[i]; x0 = p[0] * 16; w = (p[1] - p[0]) * 16; y = base - p[2] * 16;
				copyTex(bm, x0, y, tx.plat, this.x + x0, 0, w, tx.plat.h, true);
			}
			return bm;
		};
		SP.bm = function (th) { return this.bms[th.id] || (this.bms[th.id] = this.paint(th)); };

		function foe(kind) {
			var list = (G.stage.net ? NET_FOES : G.stage.theme.foes).filter(function (t) { return FOES[t].kind === kind; });
			return list.length ? pick(list) : kind === "fly" ? "drone" : kind === "post" ? "tur" : "hop";
		}
		// Each piece lays its ground, places who lives on it, and writes the hero's way across. s.L is the level the
		// ground is at coming in (0 = the base, each level one block higher) and must be the level going out.
		var GEN = {
			start: function (s) { var n = Math.ceil(G.W / 16) + 2; s.flat(n, 0); s.run(n); },
			tail: function (s) { s.flat(12, s.L); },
			exit: function (s) {
				var n = Math.ceil(G.W / 16) + 8;
				s.flat(n, s.L); s.run(6); s.wait(0.35);
				G.moves.push({ k: "fn", fn: leave });
			},
			// a flat screen's width of ground: the hero walks in until it fills the picture, and the boss drops in
			arena: function (s) {
				var n = Math.ceil(G.W / 16) + 10;
				s.flat(n, s.L); s.run(1 + G.lead / 16); s.wait(0.3);
				G.moves.push({ k: "fn", fn: function () { startBoss(s.L); } });
			},
			flat: function (s) {
				var n = 7 + ri(6), L = s.L, r = rnd();
				s.flat(n, L);
				if (r < 0.8) { s.foe(foe("walk"), 4 + ri(n - 5), L, 1, n - 1); }
				if (r > 0.4) { s.foe(foe("fly"), n - 1 + ri(4), L, null, null, 22 + ri(30)); }
				if (rnd() < 0.2) { s.run(2 + ri(3)); s.wait(0.2 + rnd() * 0.3); }
				s.run(n);
			},
			pit: function (s) {
				var a = 3 + ri(3), g = 2 + ri(2), b = 5 + ri(3), L = s.L;
				s.flat(a, L); s.gap(g); s.flat(b, L);
				if (rnd() < 0.5) { s.foe(foe("fly"), a + g + 3, L, null, null, 30 + ri(20)); }
				if (rnd() < 0.5) { s.foe(foe("walk"), a + g + 3 + ri(2), L, a + g + 2.2, a + g + b - 0.5); }
				if (rnd() < 0.6) { s.trail(a - 0.2, L, a + g + 0.4, L); }
				s.run(a - 0.2); s.jump(a + g + 0.4, L); s.run(a + g + b);
			},
			up: function (s) {
				var L = s.L, n = 4 + ri(3);
				s.flat(3, L); s.flat(n, L + 1);
				if (rnd() < 0.6) { s.foe(foe("walk"), 3 + n - 0.8, L + 1, 5.2, 3 + n - 0.5); }
				s.run(3 - 0.9); s.jump(3 + 0.5, L + 1); s.run(3 + n);
				s.L = L + 1;
			},
			down: function (s) {
				var L = s.L, n = 4 + ri(3);
				s.flat(3, L); s.flat(n, L - 1);
				if (rnd() < 0.6) { s.foe(foe("walk"), 3 + n - 0.8, L - 1, 5.6, 3 + n - 0.5); }
				s.run(3 - 0.1); s.jump(3 + 0.9, L - 1, 5); s.run(3 + n);
				s.L = L - 1;
			},
			islands: function (s) {
				var L = s.L, g1 = 2 + ri(2), g2 = 2 + ri(2), up = L < 2 && rnd() < 0.5 ? 1 : 0, c = 3;
				s.flat(3, L); s.gap(g1); s.flat(2, L + up); s.gap(g2); s.flat(2, L); s.gap(2); s.flat(4, L);
				s.run(c - 0.2); c += g1; s.jump(c + 0.5, L + up);
				s.run(c + 1.7); c += 2 + g2; s.jump(c + 0.5, L, up ? 12 : null);
				s.run(c + 1.8); c += 4; s.jump(c + 0.4, L);
				if (rnd() < 0.7) { s.foe(foe("fly"), c + 2, L, null, null, 34 + ri(14)); }
				s.run(c + 4);
			},
			bridge: function (s) {
				var L = s.L, n = 6 + ri(5);
				s.flat(3, L); s.gap(n); s.flat(3, L); s.plat(3, 3 + n, L);
				s.foe(foe("fly"), 3 + n, L, null, null, 20 + ri(16));
				if (rnd() < 0.6) { s.foe(foe("fly"), 3 + n + 5, L, null, null, 34 + ri(12)); }
				s.run(n + 6);
			},
			// a way up over the heads of whatever is on the ground
			high: function (s) {
				var L = s.L, n = 6 + ri(3);
				s.flat(n + 8, L); s.plat(2, 4, L + 2); s.plat(5, 5 + n, L + 3);
				s.foe(foe("walk"), 6, L, 4, n + 6); s.foe(foe("walk"), 9, L, 4, n + 6);
				if (rnd() < 0.6) { s.foe(foe("fly"), 5 + n + 3, L + 3, null, null, 8 + ri(14)); }
				s.run(1.3); s.jump(2.7, L + 2); s.run(3.7); s.jump(5.6, L + 3);
				s.run(5 + n - 0.2);
				s.jump(5 + n + 1.4, L, 6); s.run(n + 8);
			},
			// a block in the way, with a gun on it as often as not
			wall: function (s) {
				var L = s.L, gun = rnd() < 0.6;
				s.flat(5, L); s.flat(1, L + (gun ? 1 : 2)); s.flat(5, L);
				if (gun) { s.foe(foe("post"), 5.5, L + 1); }
				s.run(2 + ri(2)); if (gun) { s.wait(0.5 + rnd() * 0.5); }
				if (!gun && rnd() < 0.7) { s.trail(5 - 1.1, L, 6 + 1.25, L, 47); }
				s.run(5 - 1.1); s.jump(6 + 1.25, L, 47); s.run(11);
			}
		};
		var WEIGHTS = [["flat", 3], ["pit", 2.2], ["islands", 1.2], ["bridge", 1], ["high", 1.1], ["wall", 1.2], ["up", 1], ["down", 1]];
		function addSeg() {
			var st = G.stage, kind, tot = 0, r, i, w, s;
			if (!G.segs.length) { kind = "start"; }
			else if (st.exit) { kind = "tail"; }
			else if (st.left <= 0) { kind = G.bosses && BOSS_OF[st.theme.id] ? "arena" : "exit"; st.exit = true; }
			else {
				for (i = 0; i < WEIGHTS.length; i++) {
					w = WEIGHTS[i];
					WEIGHTS[i][2] = (w[0] === "up" && G.L >= 2) || (w[0] === "down" && G.L <= 0) || w[0] === st.last ? 0 : w[0] === "down" && G.L >= 2 ? 3 : w[1];
					tot += WEIGHTS[i][2];
				}
				r = rnd() * tot;
				for (i = 0; i < WEIGHTS.length; i++) { r -= WEIGHTS[i][2]; if (r <= 0) { break; } }
				kind = WEIGHTS[Math.min(i, WEIGHTS.length - 1)][0];
				for (i = 0; i < WEIGHTS.length; i++) { if (WEIGHTS[i][0] === dbg.seg && WEIGHTS[i][2] > 0) { kind = dbg.seg; } }
				st.left--;
			}
			s = new Seg(G.genX, G.L);
			GEN[kind](s);
			st.last = kind; G.L = s.L; G.genX += s.h.length * 16;
			s.x1 = G.genX;
			G.segs.push(s);
		}

		// ------------------------------------------------------------ small things that fly about
		function part(names, x, y, vx, vy, rate, grav, flip) { G.parts.push({ f: names, x: x, y: y, vx: vx || 0, vy: vy || 0, g: grav || 0, t: 0, rate: rate || 14, flip: !!flip }); }
		// the points for something, rising from where it was
		function pop(x, y, str, named) { if (G.hud) { G.pops.push({ x: x, y: y, t: 0, s: String(str), named: named }); if (G.pops.length > 12) { G.pops.shift(); } } }
		function orb(x, y, vx, vy, grav) { G.orbs.push({ x: x, y: y, vx: vx, vy: vy, g: grav || 0, t: 0, spr: G.stage.net ? "at" : "orb" }); }
		// an orb sent straight at the hero
		function aim(x, y, v) {
			var h = G.hero, dx = h.x - x, dy = h.y - 12 - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
			orb(x, y, dx / d * v, dy / d * v);
		}
		function boom(x, y) {
			var i, a;
			part(["boom0", "boom1", "boom2", "boom3"], x, y, 0, 0, 16);
			for (i = 0; i < 5; i++) { a = rnd() * TAU; part(["spark0", "spark1", "spark0", "spark1"], x, y, Math.cos(a) * (30 + rnd() * 40), Math.sin(a) * (30 + rnd() * 40) - 20, 12, 160); }
		}

		// ------------------------------------------------------------ the hero
		function newHero(x) {
			G.hero = { x: x, y: surfY(0), st: "wait", t: 0, mv: null, j: null, wt: 0, face: 1, gun: 0, cd: 0, burst: 0, inv: 0, hurt: 0, hp: 14, dist: 0, vx: 0, vy: 0, ground: true, gy: 0, by: -G.VH, hop: null };
		}
		// ------------------------------------------------------------ the boss at the end of a stage
		// "stomp" leaps at the hero and sends a shock along the floor each way when it lands, and now and then stands and
		// fires; "hover" drifts about overhead firing, and every so often sweeps along the floor.
		function startBoss(L) {
			var h = G.hero, id = G.stage.theme.id, key = G.stage.net ? NET_BOSS[id] : BOSS_OF[id][0], def = key === "buffer" ? { ai: "hover", name: "BUFFERING" } : ART.BOSS[key], hover = def.ai === "hover", gy = surfY(L);
			G.hold = true; h.st = "arena"; h.mv = null; h.hop = null; h.gy = gy; h.y = gy; h.ground = true; h.vx = 0; h.vy = 0;
			G.boss = { type: def.ai, name: def.name, fn: key === "buffer" ? 8 : 2, f0: G.stage.net ? "nboss_" + key : "boss_" + id, x: G.cam + G.W - 52, y: -50 - G.yo, gy: gy, ry: hover ? gy - 36 : gy, age: 0, w: hover ? 40 : 44, h: hover ? 34 : 44, hp: 0, max: 40, st: "drop", t: 0, vx: 0, vy: 0, dir: -1, hit: 0, n: 0, k: 0, tx: 0, ph: 0, sx: 0, f: 0 };
		}
		function won() {
			if (window.SSNSound) SSNSound.cue("level");
			var h = G.hero;
			h.st = "win"; h.t = 0; h.y = h.gy; h.face = 1; h.hp = 14;
			// the prize: a new suit
			G.suit = G.suit % (SUITS.length - 1) + 1;
			part(["spark0", "spark1", "spark0", "spark1"], h.x, h.y - 12, 0, 0, 10);
		}
		function bossStep(dt) {
			var b = G.boss, h = G.hero, g = 760, lo = G.cam + Math.min(34, G.W * 0.3), hi = G.cam + G.W - Math.min(34, G.W * 0.3), a, u;
			b.t += dt; b.hit -= dt; b.f = 0;
			if (b.st === "drop") {
				b.vy += g * dt; b.y += b.vy * dt;
				if (b.y >= b.ry) {
					b.y = b.ry; b.vy = 0; b.st = "fill"; b.t = 0;
					if (b.type === "stomp") { G.shake = 0.3; part(["dust0", "dust1", "dust2"], b.x - 12, b.gy, 0, 0, 10); part(["dust0", "dust1", "dust2"], b.x + 12, b.gy, 0, 0, 10); }
				}
			} else if (b.st === "fill") {
				b.hp = Math.min(b.max, Math.floor(b.t / 0.9 * b.max));
				if (b.t > 1.15) { b.hp = b.max; b.st = "idle"; b.t = 0; }
			} else if (b.st === "dead") {
				if (Math.floor(b.t * 9) !== Math.floor((b.t - dt) * 9)) { boom(b.x + (rnd() - 0.5) * b.w * 1.3, b.y - rnd() * b.h); G.shake = 0.12; }
				if (b.t > 1.5) { G.score += 5000; pop(b.x, b.y - b.h, "5000"); G.boss = null; G.orbs = []; won(); }
				return;
			} else if ((b.age += dt) > 36) {
				// a fight that has gone on too long ends itself: the boss overheats
				b.hit = 0.05; b.hp -= dt * 24;
				if (b.hp <= 0) { b.hp = 0; b.st = "dead"; b.t = 0; }
			} else if (b.type === "stomp") {
				if (b.st === "idle") {
					if (b.t > 0.7) {
						b.n++; b.t = 0;
						if (b.n % 3 === 0) { b.st = "fire"; b.k = 0; }
						else { b.st = "air"; b.tx = clamp(h.x + (rnd() - 0.5) * 40, lo, hi); u = 0.95; b.vy = -g * u / 2; b.vx = (b.tx - b.x) / u; }
					}
				} else if (b.st === "air") {
					b.f = 1; b.vy += g * dt; b.y += b.vy * dt; b.x += b.vx * dt;
					if (b.y >= b.ry && b.vy > 0) {
						b.y = b.ry; b.st = "idle"; b.t = 0; G.shake = 0.25;
						orb(b.x - 22, b.gy - 5, -118, 0); orb(b.x + 22, b.gy - 5, 118, 0);
						part(["dust0", "dust1", "dust2"], b.x - 22, b.gy, 0, 0, 10); part(["dust0", "dust1", "dust2"], b.x + 22, b.gy, 0, 0, 10);
					}
				} else if (b.st === "fire") {
					b.f = (Math.floor(b.t * 8) & 1);
					if (b.k < 3 && b.t > 0.2 + b.k * 0.28) { b.k++; aim(b.x + b.dir * 20, b.y - b.h * 0.62, 104); }
					if (b.t > 1.2) { b.st = "idle"; b.t = 0; }
				}
			} else {
				b.f = Math.floor(b.t * 10) % b.fn;
				if (b.st === "idle") {
					b.ph += dt;
					b.x += (clamp(G.cam + G.W * 0.72 + Math.sin(b.ph * 0.8) * G.W * 0.17, lo, hi) - b.x) * Math.min(1, dt * 3);
					// (after a while it tires and hangs low, where it is easy to hit)
					b.y += ((b.age > 13 ? b.gy - 13 + Math.sin(b.ph * 1.4) * 5 : b.ry + Math.sin(b.ph * 1.9) * 20) - b.y) * Math.min(1, dt * 4);
					if (b.t > 1.3) {
						b.t = 0; b.n++;
						if (b.n % 4 === 0 && b.age < 13) { b.st = "swoop"; b.sx = b.x; b.k = 0; } else { aim(b.x + b.dir * 16, b.y - 12, 100); }
					}
				} else if (b.st === "swoop") {
					// a pass right across overhead and back, dropping a line of shots
					a = b.t / 3.2;
					b.x = b.sx + (lo - b.sx) * K.smooth(0, 0.55, a) * (1 - K.smooth(0.6, 1, a));
					b.y += (b.ry - 22 - b.y) * Math.min(1, dt * 5);
					if (a < 0.55 && b.t > 0.25 + b.k * 0.3) { b.k++; orb(b.x, b.y, 0, 60, 260); }
					if (a >= 1) { b.st = "idle"; b.t = 0; }
				}
			}
			b.dir = h.x < b.x ? -1 : 1;
			if (Math.abs(b.x - h.x) < (b.w + 8) / 2 && h.y > b.y - b.h && h.y - 20 < b.y) { hurtHero(3); }
		}
		// A jump from (x0, y0) to (x1, y1): how long it takes and how hard to push off. hi is how far to rise (left out, just
		// enough to clear the landing); a long jump rises further, so the hero never has to fly much faster than it runs.
		function arc(x0, y0, x1, y1, hi) {
			var g = GRAV * (G.stage.theme.water ? 0.42 : 1), rise = hi != null ? hi : Math.max(y0 - y1 + 10, 20), tu, td, T, guard = 0;
			rise = Math.max(rise, y0 - y1 + 6, 2);
			do {
				tu = Math.sqrt(2 * rise / g); td = Math.sqrt(2 * Math.max(0, y1 - (y0 - rise)) / g); T = tu + td; rise += 4;
			} while (Math.abs(x1 - x0) / T > RUN * 1.2 && rise < 60 && guard++ < 14);
			return { x0: x0, y0: y0, x1: x1, y1: y1, T: T, vy: -g * tu, g: g, t: 0 };
		}
		function startMove(h, m) {
			if (m.k === "jump") {
				h.j = arc(h.x, h.y, m.x, surfY(m.l), m.hi);
				if (h.j.vy < -70) { part(["dust0", "dust1", "dust2"], h.x, h.y, 0, 0, 18); }
			} else if (m.k === "wait") { h.wt = 0; }
		}
		// carries the hero along its plan for dt seconds; gives back whatever time is left once a move is finished (which
		// may be none at all), or -1 while the move is still going
		function runMove(h, m, dt) {
			var v, need, j, left;
			if (m.k === "run") {
				v = RUN * (G.stage.theme.water ? 0.8 : 1); need = (m.x - h.x) / v; h.st = "run";
				if (need <= dt) { h.dist += Math.max(0, m.x - h.x); h.x = m.x; return dt - Math.max(0, need); }
				h.x += v * dt; h.dist += v * dt;
				return -1;
			}
			if (m.k === "jump") {
				j = h.j;
				if (!j.t && window.SSNSound) SSNSound.cue("jump", 1300);
				j.t += dt; h.st = "air";
				if (j.t >= j.T) {
					left = j.t - j.T; h.x = j.x1; h.y = j.y1; h.vy = 0; h.j = null;
					part(["dust0", "dust1", "dust2"], h.x, h.y, 0, 0, 16);
					return left;
				}
				h.x = j.x0 + (j.x1 - j.x0) * j.t / j.T; h.y = j.y0 + j.vy * j.t + j.g * j.t * j.t / 2; h.vy = j.vy + j.g * j.t;
				return -1;
			}
			if (m.k === "wait") {
				h.wt += dt; h.st = "idle";
				return h.wt >= m.t ? h.wt - m.t : -1;
			}
			if (m.k === "fn") { m.fn(); return dt; }
			return dt;
		}
		function fire(h) {
			var y = h.y - 12, c = G.cast;
			G.shots.push({ x: h.x + 14 * h.face, y: y, vx: c.v * h.face, spr: c.shot, dmg: c.dmg, t: 0, life: c.life });
			if (c.shot === "shot") { part(["flash"], h.x + 13 * h.face, y, 0, 0, 20, 0, h.face < 0); }
			h.gun = 0.3;
			h.burst++;
			if (h.burst >= c.volley) { h.burst = 0; h.cd = c.rest + rnd() * 0.2; } else { h.cd = c.gap; }
		}
		// In front of a boss there is no plan to follow: it keeps its distance, jumps what comes at it, and shoots
		// whenever the boss is level with it.
		function arenaStep(h, dt) {
			var b = G.boss, g = GRAV * (G.stage.theme.water ? 0.42 : 1), lo = G.cam + Math.min(18, G.W * 0.2), hi = G.cam + G.W - Math.min(18, G.W * 0.2), want = 0, danger = false, live, d, i, o, y;
			live = b && b.st !== "drop" && b.st !== "fill" && b.st !== "dead";
			if (b) { h.face = b.x >= h.x ? 1 : -1; }
			if (live) {
				d = Math.abs(b.x - h.x);
				if (d < 74) { want = -h.face; } else if (d > Math.min(140, G.W * 0.5)) { want = h.face; }
				// about to be landed on, or backed into a corner: out from under, to the side with more room
				if ((b.st === "air" && Math.abs(b.tx - h.x) < 50) || (d < 74 && (h.x - lo < 12 || hi - h.x < 12))) { want = (h.x - lo) > (hi - h.x) ? -1 : 1; }
				for (i = 0; i < G.orbs.length; i++) {
					o = G.orbs[i]; d = o.x - h.x;
					if (Math.abs(d) < 30 && Math.abs(d) > 3 && d * o.vx < 0 && o.y > h.y - 24 && o.y < h.y + 3) { danger = true; }
					// something falling: step out from under it
					if (o.vy > 30 && Math.abs(d) < 12 && o.y < h.y - 8 && o.y > h.y - 90) { want = d >= 0 ? -1 : 1; if ((want < 0 && h.x - lo < 8) || (want > 0 && hi - h.x < 8)) { want = -want; } }
				}
			}
			if (h.ground) {
				h.vx = want * RUN * 0.92;
				if (danger) { h.vy = -Math.sqrt(2 * g * 42); h.ground = false; part(["dust0", "dust1", "dust2"], h.x, h.y, 0, 0, 18); }
				// a boss up in the air is shot at from a jump
				else if (live && h.cd <= 0.1 && b.y - b.h * 0.5 < h.y - 28 && rnd() < dt * 4) { h.vy = -Math.sqrt(2 * g * clamp(h.y - (b.y - b.h * 0.5) - 8, 18, 52)); h.ground = false; }
			}
			h.x = clamp(h.x + h.vx * dt, lo, hi); h.dist += Math.abs(h.vx) * dt;
			if (!h.ground) {
				h.vy += g * dt; h.y += h.vy * dt;
				if (h.y >= h.gy && h.vy > 0) { h.y = h.gy; h.vy = 0; h.ground = true; part(["dust0", "dust1", "dust2"], h.x, h.y, 0, 0, 16); }
			}
			h.st = !h.ground ? "air" : want ? "run" : "idle";
			if (live && h.cd <= 0 && G.shots.length < 3) {
				y = h.y - 12;
				if (y > b.y - b.h && y < b.y && Math.abs(b.x - h.x) < G.cast.reach + 40) { fire(h); }
			}
		}
		function heroStep(dt) {
			var h = G.hero, left = dt, m, i, e, y, o, rise, g, v, d, vr, need, up, guard = 0;
			h.t += dt; h.gun -= dt; h.cd -= dt; h.inv -= dt;
			if (h.st === "wait" || h.st === "beam" || h.st === "form" || h.st === "ready" || h.st === "win" || h.st === "leave" || h.st === "gone") { return; }
			if (h.hurt > 0) { h.hurt -= dt; return; }
			if (h.st === "arena" || G.boss) { arenaStep(h, dt); return; }
			while (left > 0 && guard++ < 8) {
				m = h.mv;
				if (!m) {
					m = h.mv = G.moves.shift();
					if (!m) { h.st = "idle"; break; }
					startMove(h, m);
				}
				left = runMove(h, m, left);
				if (left >= 0) { h.mv = null; } else { left = 0; }
				if (h.st === "win" || h.st === "leave" || h.st === "arena") { return; }
			}
			// On open ground it hops without leaving its plan: over whatever is walking at it along the floor, over a shot
			// coming the same way, or up to bring the gun level with something flying. (A hop still in the air when the plan
			// calls for a jump simply becomes that jump.)
			if (h.hop) {
				o = h.hop; o.t += dt;
				if (h.mv && h.mv.k === "jump") { h.hop = null; }
				else if (o.t >= o.T) { h.y = o.y0; h.vy = 0; h.hop = null; part(["dust0", "dust1", "dust2"], h.x, h.y, 0, 0, 16); }
				else { h.y = o.y0 - (o.v * o.t - o.g * o.t * o.t / 2); h.vy = o.g * o.t - o.v; h.st = "air"; }
			} else if (h.st === "run" && h.mv && h.mv.k === "run") {
				rise = 0; g = GRAV * (G.stage.theme.water ? 0.42 : 1); v = RUN * (G.stage.theme.water ? 0.8 : 1);
				for (i = 0; i < G.orbs.length; i++) {
					o = G.orbs[i];
					if (o.vx < 0 && o.x - h.x > 8 && o.x - h.x < 40 && o.y > h.y - 22 && o.y < h.y + 2) { rise = 30; }
				}
				// Something on the ground ahead: jump it. How high and how soon follow from how fast the two are closing and
				// how big it is, so the hero is already above it when they meet and stays there until it is past.
				for (i = 0; i < G.foes.length; i++) {
					e = G.foes[i]; d = e.x - h.x;
					if (!e.on || e.d.kind !== "walk" || d < 1 || d > 64 || (e.air && e.y < h.y - 24)) { continue; }
					vr = v - (e.vx || 0);
					if (vr < 14) { continue; }
					y = e.d.h + 4; need = Math.min(0.62, (e.d.w + 10) / vr + 0.1); up = clamp(y + g * need * need / 8, 22, 46);
					o = Math.sqrt(2 * g * up);
					if (d <= (e.d.w + 10) / 2 + vr * ((o - Math.sqrt(o * o - 2 * g * y)) / g + 0.05)) { rise = Math.max(rise, up); }
				}
				for (i = 0; !rise && h.cd <= 0.15 && i < G.foes.length; i++) {
					e = G.foes[i]; y = (h.y - 12) - (e.y - e.d.h / 2);
					if (e.on && e.d.kind === "fly" && e.x - h.x > 36 && e.x - h.x < 104 && y > 6 && y < 46) { rise = clamp(y + 5, 14, 48); }
				}
				if (rise) {
					o = { y0: h.y, g: g, v: Math.sqrt(2 * g * rise), t: 0, T: 0 }; o.T = 2 * o.v / g;
					// (how much running is left before the plan does anything else)
					d = h.mv.x - h.x;
					for (i = 0; i < G.moves.length && G.moves[i].k === "run"; i++) { d = G.moves[i].x - h.x; }
					if (d > v * o.T * 0.5) { h.hop = o; part(["dust0", "dust1", "dust2"], h.x, h.y, 0, 0, 18); }
				}
			} else if (h.st === "idle" && h.mv && h.mv.k === "wait") {
				// standing about is cut short when something comes walking up
				for (i = 0; i < G.foes.length; i++) {
					e = G.foes[i];
					if (e.on && e.d.kind === "walk" && e.x - h.x > 0 && e.x - h.x < 56) { h.wt = h.mv.t; }
				}
			}
			// shoot at whatever is ahead and level with the gun
			if (h.cd <= 0 && G.shots.length < 3) {
				y = h.y - 12;
				for (i = 0; i < G.foes.length; i++) {
					e = G.foes[i];
					if (!e.on || e.x - h.x < 10 || e.x - h.x > G.cast.reach || e.x > G.cam + G.W + 6) { continue; }
					if (y > e.y - e.d.h - 2 && y < e.y + 2) { fire(h); break; }
				}
				if (i >= G.foes.length) { h.burst = 0; }
			}
		}
		function hurtHero(n) {
			var h = G.hero;
			if (h.inv > 0 || h.st === "wait" || h.st === "beam" || h.st === "form" || h.st === "win" || h.st === "leave" || h.st === "gone") { return; }
			// it is never allowed to lose: the last sliver of energy stays
			if (window.SSNSound) SSNSound.cue("life", 2500);
			h.hp = Math.max(1, h.hp - n); h.inv = 1.3; h.hurt = 0.22; G.hits = (G.hits || 0) + 1;
			part(["spark0", "spark1"], h.x, h.y - 12, 0, 0, 12);
		}

		// ------------------------------------------------------------ enemies, shots, pick-ups
		function foeStep(e, dt) {
			var h = G.hero, D = e.d, t = D.ai, d;
			e.t += dt; e.hit -= dt;
			if (t === "hop") {
				if (e.air) {
					e.vy += 640 * dt; e.y += e.vy * dt; e.x += e.vx * dt;
					if (e.y >= e.gy) { e.y = e.gy; e.air = false; e.t = 0; e.vx = 0; }
				} else if (e.t > 0.5) {
					d = h.x < e.x ? -1 : 1;
					if (e.x + d * 34 < e.x0 || e.x + d * 34 > e.x1) { d = -d; }
					if (e.x + d * 34 < e.x0 || e.x + d * 34 > e.x1) { d = 0; }
					e.vx = d * 60; e.vy = -205; e.air = true; if (d) { e.dir = d; }
				}
				e.f = e.type + (e.air ? 1 : 0);
			} else if (t === "walk") {
				e.vx = e.dir * D.sp;
				e.x += e.vx * dt;
				if (e.x < e.x0) { e.x = e.x0; e.dir = 1; } else if (e.x > e.x1) { e.x = e.x1; e.dir = -1; }
				e.f = e.type + (D.spin ? ((Math.floor(e.x / 4) * -e.dir) % D.spin + D.spin) % D.spin : Math.floor(e.t * D.rate) & 1);
			} else if (t === "drift") {
				e.x -= D.sp * dt; e.y = e.y0 + Math.sin(e.t * D.wave) * D.amp;
				e.f = e.type + Math.floor(e.t * D.rate) % (D.frames || 2);
			} else if (t === "tur") {
				// shut, then open for a while, firing once just after it opens
				d = e.t % 2.6; e.open = d > 1.3;
				if (!e.open) { e.fired = false; }
				else if (!e.fired && d > 1.6) { e.fired = true; orb(e.x - 8, e.y - 8, -92, 0); }
				e.f = e.type + (e.open ? 1 : 0);
			}
		}
		// the first thing to stand on at or below y under x: a platform, the ground, or (over a pit) nothing at all
		function floorAt(x, y) {
			var i, j, s, c, best = G.VH + 60, sy;
			for (i = 0; i < G.segs.length; i++) {
				s = G.segs[i];
				if (x < s.x || x >= s.x1) { continue; }
				c = Math.floor((x - s.x) / 16);
				if (s.h[c] >= 0 && surfY(s.h[c]) >= y - 2) { best = surfY(s.h[c]); }
				for (j = 0; j < s.plats.length; j++) { sy = surfY(s.plats[j][2]); if (c >= s.plats[j][0] && c < s.plats[j][1] && sy >= y - 2 && sy < best) { best = sy; } }
			}
			return best;
		}
		function drop(x, y) {
			var r = rnd(), kind = r < 0.22 ? "pel" : r < 0.3 ? "cap" : r < 0.5 ? "gear" : "";
			if (kind) { G.picks.push({ kind: kind, x: x, y: y, vy: -90, gy: floorAt(x, y), t: 0 }); }
		}
		function actors(dt) {
			var h = G.hero, i, j, e, s, p, b, lo, hi, right = G.cam + G.W;
			for (i = G.foes.length - 1; i >= 0; i--) {
				e = G.foes[i];
				if (!e.on) { if (e.x < right + 24) { e.on = true; } else { continue; } }
				foeStep(e, dt);
				if (e.x < G.cam - 40) { G.foes.splice(i, 1); continue; }
				if (Math.abs(e.x - h.x) < (e.d.w + 9) / 2 && h.y > e.y - e.d.h && h.y - 20 < e.y) {
					// coming down on top of something that walks squashes it, and a hop bounces off it
					if (e.d.kind === "walk" && h.st === "air" && h.vy > 20 && h.inv <= 0 && h.y < e.y - e.d.h + 10) {
						boom(e.x, e.y - e.d.h / 2); G.score += e.d.pts; pop(e.x, e.y - e.d.h - 4, e.d.pts); drop(e.x, e.y - e.d.h / 2);
						G.foes.splice(i, 1);
						s = h.hop;
						if (s) { p = Math.max(0, s.y0 - h.y); s.v = Math.sqrt(2 * s.g * (p + 16)); s.t = (s.v - Math.sqrt(Math.max(0, s.v * s.v - 2 * s.g * p))) / s.g; s.T = 2 * s.v / s.g; }
						continue;
					}
					hurtHero(e.d.hp > 1 ? 3 : 2);
				}
			}
			if (G.boss) { bossStep(dt); }
			b = G.boss;
			for (i = G.shots.length - 1; i >= 0; i--) {
				s = G.shots[i]; lo = s.x; s.x += s.vx * dt; s.t += dt; hi = Math.max(lo, s.x) + 2; lo = Math.min(lo, s.x) - 2;
				if (b && b.st !== "dead" && b.st !== "drop" && hi > b.x - b.w / 2 && lo < b.x + b.w / 2 && s.y > b.y - b.h - 1 && s.y < b.y + 1) {
					G.shots.splice(i, 1);
					part(["spark0", "spark1"], s.x, s.y, 0, 0, 16);
					if (b.st !== "fill") {
						b.hp -= s.dmg; b.hit = 0.08;
						if (b.hp <= 0) { b.hp = 0; b.st = "dead"; b.t = 0; }
					}
					continue;
				}
				for (j = 0; j < G.foes.length; j++) {
					e = G.foes[j];
					if (!e.on || hi < e.x - e.d.w / 2 || lo > e.x + e.d.w / 2 || s.y < e.y - e.d.h - 1 || s.y > e.y + 1) { continue; }
					G.shots.splice(i, 1); s.t = 99;
					if (e.d.ai === "tur" && !e.open) { part(["spark1", "spark0"], s.x, s.y, -40, -60, 14, 300); break; }
					e.hp -= s.dmg; e.hit = 0.09;
					part(["spark0", "spark1"], s.x, s.y, 0, 0, 16);
					if (e.hp <= 0) {
						boom(e.x, e.y - e.d.h / 2); G.score += e.d.pts; pop(e.x, e.y - e.d.h - 4, e.d.pts); drop(e.x, e.y - e.d.h / 2, e.gy);
						G.foes.splice(j, 1);
					}
					break;
				}
				// (gone only after it has had its chance to hit something on the way out)
				if (s.t < 99 && (s.x > right + 8 || s.x < G.cam - 8 || s.t > s.life)) { G.shots.splice(i, 1); }
			}
			for (i = G.orbs.length - 1; i >= 0; i--) {
				s = G.orbs[i]; s.vy += (s.g || 0) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.t += dt;
				if (s.x < G.cam - 10 || s.x > right + 10 || s.y > G.VH + 10 || s.y < -G.yo - 20 || s.t > 6) { G.orbs.splice(i, 1); continue; }
				if (Math.abs(s.x - h.x) < 7 && s.y > h.y - 21 && s.y < h.y) { if (h.inv <= 0) { hurtHero(2); G.orbs.splice(i, 1); } }
			}
			for (i = G.picks.length - 1; i >= 0; i--) {
				p = G.picks[i]; p.t += dt;
				if (!p.fix && (p.y < p.gy || p.vy < 0)) { p.vy += 420 * dt; p.y += p.vy * dt; if (p.y >= p.gy && p.vy > 0) { p.y = p.gy; p.vy = 0; } }
				if (Math.abs(p.x - h.x) < 10 && p.y > h.y - 24 && p.y - 8 < h.y) {
					if (p.kind === "gear") { G.score += p.fix ? 100 : 500; if (!p.fix) { pop(p.x, p.y - 12, "500"); } } else { h.hp = Math.min(14, h.hp + (p.kind === "cap" ? 8 : 3)); G.score += 50; }
					part(["spark0", "spark1", "spark0"], p.x, p.y - 5, 0, -30, 12);
					G.picks.splice(i, 1); continue;
				}
				if ((p.t > 9 && !p.fix) || p.x < G.cam - 12 || p.y > G.VH + 20) { G.picks.splice(i, 1); }
			}
			for (i = G.pops.length - 1; i >= 0; i--) { p = G.pops[i]; p.t += dt; p.y -= 22 * dt; if (p.t > 0.8) { G.pops.splice(i, 1); } }
			for (i = G.parts.length - 1; i >= 0; i--) {
				p = G.parts[i]; p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
				if (p.t * p.rate >= p.f.length) { G.parts.splice(i, 1); }
			}
		}

		// ------------------------------------------------------------ stages and machines
		function nextTheme() {
			var list, i;
			if (dbg.stage && themeOf(dbg.stage)) { return themeOf(dbg.stage); }
			if (o.stage && themeOf(o.stage)) { return themeOf(o.stage); }
			// every stage once, in a new order each time round, never the same one twice running
			if (!G.order.length) {
				list = THEMES.slice();
				while (list.length) { G.order.push(list.splice(ri(list.length), 1)[0]); }
				if (G.stage && G.order[0] === G.stage.theme && G.order.length > 1) { G.order.push(G.order.shift()); }
			}
			return G.order.shift();
		}
		// again: the stage to start over (after a change of size), rather than the next one
		function newStage(again) {
			var th = again ? again.theme : nextTheme(), times = th.times, time = again ? again.time : dbg.time || (o.time && own(th.def.looks, o.time) ? o.time : times[G.stageNo ? ri(times.length) : 0]);
			if (!again) { G.stageNo++; }
			// (which world: the old robots, or the internet's pop-ups and spinners; turn about unless one is asked for)
			G.stage = { theme: th, time: time, left: dbg.short ? 2 : 16 + ri(8), exit: false, last: "", net: again ? again.net : world === "net" || (world !== "classic" && G.stageNo % 2 === 0) };
			G.skin = new Skin(G, th, time, G.era, ring); G.next = null; G.wipe = null;
			G.VH = G.skin.B.VH; G.gh = G.skin.B.q(32) + Math.round(G.skin.B.ex * 0.24); G.GY = G.VH - G.gh; G.TH = G.gh + 128; G.terY = G.GY - 128;
			// a source shorter than the picture shows the band the hero runs in, not the middle of the sky
			G.yo = G.H < G.VH ? -clamp(G.GY + Math.min(G.gh, 12) - G.H, 0, G.VH - G.H) : 0;
			G.tex = {}; G.segs = []; G.moves = []; G.foes = []; G.shots = []; G.orbs = []; G.picks = []; G.parts = []; G.pops = [];
			G.lead = Math.round(G.W * (G.W < 240 ? 0.26 : 0.3)); G.cam = 0; G.genX = -32; G.L = 0; G.boss = null; G.hold = false; G.swap = null;
			if (ring) { newHero(G.lead); G.hero.st = "gone"; ring.arena(); }
			else { newHero(G.lead); while (G.genX < G.cam + G.W + 96) { addSeg(); } }
			G.eraT = dbg.wipe ? 3 : 24 + rnd() * 22;
		}
		function leave() { var h = G.hero; h.st = "win"; h.t = 0; }
		function pickEra() {
			var tot = 0, i, r;
			for (i = 0; i < ERAS.length; i++) { if (ERAS[i] !== G.era) { tot += ERAS[i].w; } }
			r = rnd() * tot;
			for (i = 0; i < ERAS.length; i++) { if (ERAS[i] !== G.era) { r -= ERAS[i].w; if (r <= 0) { return ERAS[i]; } } }
			return ERAS[0];
		}
		// the comings and goings around the playing: arriving in a bar of light, leaving the same way, the shutter between stages
		function direct(dt) {
			var h = G.hero;
			G.pt += dt;
			if (G.phase === "boot" || G.phase === "dark") {
				if (G.skin.ready && (!ring || ring.ready()) && G.pt > (G.phase === "dark" ? 0.5 : 0)) { G.phase = "open"; G.pt = 0; }
			} else if (G.phase === "open") {
				G.shut = Math.max(0, 1 - G.pt / 0.45);
				if (G.pt > 0.3 && h.st === "wait") { h.st = "beam"; h.t = 0; }
				if (G.shut <= 0) { G.phase = "play"; }
			} else if (G.phase === "close") {
				G.shut = Math.min(1, G.pt / 0.45);
				if (G.shut >= 1) {
					G.pt = 0;
					if (o.flight && !ring) { sortie = SSO.arcade.flight(G.stageNo - 1); G.phase = "flight"; }
					else { G.phase = "dark"; newStage(); }
				}
			}
			if (h.st === "beam") {
				h.by = Math.min(0, -G.VH + h.t * G.VH * 2.6);
				if (h.by >= 0) { h.st = "form"; h.t = 0; part(["dust0", "dust1", "dust2"], h.x, h.y, 0, 0, 14); }
			} else if (h.st === "form" && h.t > 0.16) { h.st = "ready"; h.t = 0; }
			else if (h.st === "ready" && h.t > 0.7) { h.st = "idle"; h.t = 0; }
			else if (h.st === "win" && h.t > 0.9) { h.st = "leave"; h.t = 0; }
			else if (h.st === "leave" && h.t > 0.5) { h.st = "gone"; G.phase = "close"; G.pt = 0; }
			if (G.shake > 0) { G.shake -= dt; }
			if (G.tagT > 0) { G.tagT -= dt; }
			// a change of game: for a moment the picture tears, and somebody else is running
			if (G.castTour && G.phase === "play" && !G.hold && !G.swap && !G.wipe && !G.next && h.st === "run") {
				G.castT -= dt;
				if (G.castT <= 0) {
					G.swap = { t: 0, to: CASTS[(CASTS.indexOf(G.cast) + 1 + ri(CASTS.length - 1)) % CASTS.length] };
					G.castT = dbg.wipe ? 7 : 36 + rnd() * 30;
				}
			}
			if (G.swap) {
				G.swap.t += dt;
				if (G.swap.t >= 0.8) { G.cast = G.swap.to; G.swap = null; h.burst = 0; }
			}
			// a change of machine, when nothing else is going on
			if (G.tour && G.phase === "play" && !G.next && !G.swap && !G.hold) {
				G.eraT -= dt;
				if (G.eraT <= 0) { G.next = new Skin(G, G.stage.theme, G.skin.time, pickEra(), ring); G.eraT = dbg.wipe ? 6 : 26 + rnd() * 26; }
			}
			if (G.next && !G.wipe && !G.swap && G.next.ready) { G.wipe = { t: 0, len: 1.5 }; }
			if (G.wipe) {
				G.wipe.t += dt;
				if (G.wipe.t >= G.wipe.len) { G.skin = G.next; G.era = G.skin.era; G.next = null; G.wipe = null; G.tagT = 2.6; }
			}
		}
		function sim(dt) {
			var h = G.hero, tx, seg;
			G.T += dt;
			if (sortie) {
				sortie.step(dt);
				if (sortie.finished()) { G.score += sortie.score(); sortie = null; G.phase = "dark"; G.pt = 0; newStage(); }
				return;
			}
			direct(dt);
			if (ring) { if (G.phase === "play" || G.phase === "open") { ring.step(dt); } return; }
			if (G.phase === "play" || G.phase === "open" || G.phase === "close") {
				if (o.audience && G.phase === "play") {
					eventWait -= dt;
					if (eventWait <= 0 && supports.length && G.boss && ["fill", "drop", "dead"].indexOf(G.boss.st) < 0) {
						var boss = G.boss;
						pop(boss.x, boss.y - boss.h, supports.shift(), true);
						boss.hp = Math.max(0, boss.hp - 8); boss.hit = .18; G.shake = .15;
						if (!boss.hp) { boss.st = "dead"; boss.t = 0; }
						eventWait = .8;
					} else if (eventWait <= 0 && supplies.length) {
						var x = Math.min(G.cam + G.W - 12, h.x + 24), y = h.y - 37;
						G.picks.push({kind:"cap", x:x, y:y, gy:floorAt(x,y), vy:0, t:0});
						pop(x, y - 5, supplies.shift(), true); eventWait = .55;
					} else if (eventWait <= 0 && raids > 0 && !G.hold && G.foes.length < 80) {
						new Seg(G.cam + G.W - 12, 0).foe("drone", 0, 0, -3, 1, 20 + ri(20)); raids--; eventWait = .32;
					}
				}
				heroStep(dt); actors(dt);
				tx = h.x - G.lead;
				// (the camera holds still for a boss)
				if (tx > G.cam && !G.hold) { G.cam = tx - G.cam < 0.75 ? tx : G.cam + Math.min(tx - G.cam, RUN * 2.2 * dt); }
				while (G.genX < G.cam + G.W + 96) { addSeg(); }
				while (G.segs.length && G.segs[0].x1 < G.cam - 48) { seg = G.segs.shift(); seg.bms = {}; }
			}
		}

		// ------------------------------------------------------------ drawing
		var shc = null;
		function put(g, name, x, y, flip) {
			var s = SPR[name];
			if (!s) { return; }
			g.drawImage(shc, flip ? s.fx : s.ax, s.ay, s.w, s.h, Math.floor(x) - (flip ? s.w - s.ox : s.ox), Math.floor(y) - s.oy, s.w, s.h);
		}
		// white letters with a dark edge all round, so they read over anything
		// (k: 2 for letters twice the size)
		function text(g, str, x, y, k, maxWidth, align) {
			var i, ch, px, s, d;
			function glyph(sp, gx, gy) { g.drawImage(shc, sp.ax, sp.ay, 5, 7, gx, gy, 5 * k, 7 * k); }
			k = k || 1; x = Math.round(x); y = Math.round(y);
			// Keep accents and other scripts together so the browser can shape a fighter's name.
			if (/[^A-Z0-9 .!_*-]/.test(str)) {
				g.save();
				g.font = (11 * k) + "px sans-serif"; g.textBaseline = "middle"; g.textAlign = align || "left"; g.lineJoin = "round";
				g.strokeStyle = G.skin.css("k"); g.lineWidth = 2 * k; g.fillStyle = G.skin.css("w");
				g.strokeText(str, x, y + 4 * k, maxWidth); g.fillText(str, x, y + 4 * k, maxWidth);
				g.restore();
				return;
			}
			if (maxWidth && str.length * 6 * k > maxWidth) { str = str.slice(0, Math.floor(maxWidth / (6 * k))); }
			if (align === "right") { x -= str.length * 6 * k; }
			if (align === "center") { x -= str.length * 3 * k; }
			for (i = 0; i < str.length; i++) {
				ch = str.charAt(i); px = x + i * 6 * k; s = SPR["f" + ch]; d = SPR["F" + ch];
				if (!s) { continue; }
				glyph(d, px - k, y); glyph(d, px + k, y); glyph(d, px, y - k); glyph(d, px, y + k); glyph(d, px + k, y + k);
				glyph(s, px, y);
			}
		}
		function heroFrame(h, c) {
			var gun = h.gun > 0, n;
			if (h.hurt > 0) { return "hurt"; }
			if (h.st === "run") { n = Math.floor(h.dist / 8) & 3; return (gun ? "gun" : "run") + n; }
			if (h.st === "air" && c.spin && !gun) { return "spin" + (Math.floor(h.t * 16) & 3); }
			if (h.st === "air") { return (h.vy < 40 ? "jump" : "fall") + (gun ? "gun" : ""); }
			if (h.st === "win") { return "win"; }
			if (gun) { return "aim"; }
			return (h.t % 2.6) > 2.45 ? "idle1" : "idle0";
		}
		function paint(g, skin, d) {
			var cx = Math.floor(G.cam), h = G.hero, i, s, e, p, y0 = -G.yo, n, hp, b = G.boss, c = G.cast, k, white = false;
			if (ring) { shc = skin.sheet(0); ring.draw(g, skin, text); return; }
			skin.world.draw(g, G.T, G.cam, d);
			for (i = 0; i < G.segs.length; i++) {
				s = G.segs[i];
				if (s.x - cx < G.W && s.x1 - cx > 0) { g.drawImage(skin.cv(s.bm(skin.theme)), s.x - cx, G.terY); }
			}
			
			shc = skin.sheet(0);
			for (i = 0; i < G.picks.length; i++) {
				p = G.picks[i];
				if (p.fix || p.t < 7 || (Math.floor(p.t * 10) & 1)) { put(g, p.kind === "gear" && G.stage.net ? "heart" : p.kind + (Math.floor(p.t * 6) & 1), p.x - cx, p.y - (p.kind === "gear" && G.stage.net ? 1 + (Math.floor(p.t * 4) & 1) : 0)); }
			}
			for (i = 0; i < G.foes.length; i++) {
				e = G.foes[i];
				if (!e.on || !e.f) { continue; }
				if (e.hit > 0) { shc = skin.sheet("w"); }
				put(g, e.f, e.x - cx, e.y, e.dir > 0);
				if (e.hit > 0) { shc = skin.sheet(0); }
			}
			if (b) {
				if (b.hit > 0 || (b.st === "dead" && (Math.floor(b.t * 14) & 1))) { shc = skin.sheet("w"); }
				put(g, b.f0 + b.f, b.x - cx, b.y, b.dir > 0);
				shc = skin.sheet(0);
			}
			for (i = 0; i < G.shots.length; i++) {
				s = G.shots[i];
				put(g, s.spr === "shot" ? "shot" : s.spr + (Math.floor(s.t * 16) & 1), s.x - cx, s.y, s.vx < 0);
			}
			// the hero, in whichever suit it is wearing; while the game is changing, the old hero and the new flicker
			if (G.swap) { k = G.swap.t / 0.8; if (Math.floor(k * k * 16) & 1) { c = G.swap.to; } white = k < 0.14 || k > 0.9; }
			shc = skin.sheet(white ? "w" : G.suit);
			if (h.st === "beam") { put(g, "beam", h.x - cx, h.y + h.by); }
			else if (h.st === "wait") { /* not here yet */ }
			else if (h.st === "leave" && o.flight) {
				var launch = Math.min(1, h.t / .5), pilotX = h.x - cx, pilotY = h.y - 8;
				var shipX = pilotX - Math.max(0, .45 - launch) * 115 + Math.max(0, launch - .5) * G.W * 2.5;
				var shipY = pilotY - Math.max(0, launch - .45) * G.H * .65;
				if (launch < .45) { put(g, c.pre + "jump", pilotX, h.y - 7 * Math.sin(launch / .45 * Math.PI)); }
				SSO.arcade.drawCraft(g, shipX, shipY, G.T);
			}
			else if (h.st === "leave") { put(g, "beam", h.x - cx, h.y - h.t * G.VH * 2.6); }
			else if (h.st === "form") { put(g, "blob", h.x - cx, h.y); }
			else if (h.st !== "gone" && (h.inv <= 0 || h.hurt > 0 || (Math.floor(h.t * 20) & 1))) {
				put(g, c.pre + heroFrame(h, c), h.x - cx - (h.hurt > 0 ? 2 * h.face : 0), h.y, h.face < 0);
			}
			shc = skin.sheet(0);
			for (i = 0; i < G.orbs.length; i++) { put(g, G.orbs[i].spr + (Math.floor(G.orbs[i].t * 10) & 1), G.orbs[i].x - cx, G.orbs[i].y + 3); }
			for (i = 0; i < G.parts.length; i++) { p = G.parts[i]; put(g, p.f[Math.min(p.f.length - 1, Math.floor(p.t * p.rate))], p.x - cx, p.y, p.flip); }
			if (G.hud) {
				n = 14; hp = h.hp; c = G.swap && G.swap.t > 0.4 ? G.swap.to : G.cast;
				if (c.icon === "heart") {
					// the knight counts its energy in hearts
					for (i = 0; i < 7; i++) { put(g, hp >= i * 2 + 2 ? "heart" : hp === i * 2 + 1 ? "heart1" : "heart0", 8 + i * 8, y0 + 11); }
				} else {
					put(g, c.icon, 8, y0 + (c.icon === "bolt" ? 12 : 8));
					g.fillStyle = skin.css("k"); g.fillRect(13, y0 + 4, n * 3 + 3, 8);
					g.fillStyle = skin.css("4"); g.fillRect(14, y0 + 5, n * 3 + 1, 6);
					k = c.icon === "bolt" ? "Yy" : "Cc";
					for (i = 0; i < n; i++) { g.fillStyle = skin.css(i < hp ? (hp <= 4 ? "R" : k.charAt(0)) : "3"); g.fillRect(15 + i * 3, y0 + 6, 2, 4); }
					for (i = 0; i < hp && i < n; i++) { g.fillStyle = skin.css(hp <= 4 ? "r" : k.charAt(1)); g.fillRect(15 + i * 3, y0 + 6, 2, 1); }
				}
				if (G.W >= 112) { text(g, ("000000" + Math.min(9999999, G.score)).slice(-7), G.W - 47, y0 + 4); }
				// the boss's energy, under the score
				if (b && b.st !== "drop" && G.W >= 112) {
					n = 20; k = Math.ceil(b.hp / b.max * n);
					put(g, "skull", G.W - n * 2 - 12, y0 + 22);
					g.fillStyle = skin.css("k"); g.fillRect(G.W - n * 2 - 7, y0 + 15, n * 2 + 3, 7);
					g.fillStyle = skin.css("4"); g.fillRect(G.W - n * 2 - 6, y0 + 16, n * 2 + 1, 5);
					for (i = 0; i < k; i++) { g.fillStyle = skin.css("R"); g.fillRect(G.W - n * 2 - 5 + i * 2, y0 + 17, 1, 3); g.fillStyle = skin.css("r"); g.fillRect(G.W - n * 2 - 5 + i * 2, y0 + 17, 1, 1); }
					text(g, b.name, G.W - 4 - b.name.length * 6, y0 + 25);
				}
				for (i = 0; i < G.pops.length; i++) { p = G.pops[i]; if (p.t < 0.6 || (Math.floor(p.t * 20) & 1)) { if (p.named) { text(g, p.s, clamp(p.x - cx, 37, G.W - 37), Math.round(p.y), 1, 72, "center"); } else { text(g, p.s, Math.round(p.x - cx - p.s.length * 3), Math.round(p.y)); } } }
				k = y0 + Math.round(Math.min(G.H, G.VH) * 0.4);
				if (h.st === "ready") { text(g, "STAGE " + G.stageNo, (G.W >> 1) - (6 + String(G.stageNo).length) * 3, k - 12); if (Math.floor(h.t * 8) & 1) { text(g, "READY", (G.W >> 1) - 15, k); } }
				// which machine this now is, for a moment after the change
				if (G.tagT > 0 && skin.era.tag && (G.tagT > 0.5 || (Math.floor(G.tagT * 16) & 1))) { text(g, skin.era.tag, (G.W >> 1) - skin.era.tag.length * 3, y0 + 18); }
			}
		}
		function frame(g, d) {
			var wx, y0 = -G.yo, hh, i, by, bh, sy = 0;
			// a heavy landing rattles the picture up and down a pixel or two
			if (G.shake > 0) { sy = (Math.floor(G.T * 30) & 1 ? 1 : -1) * (G.shake > 0.15 ? 2 : 1); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, G.W, G.H); }
			g.setTransform(1, 0, 0, 1, 0, G.yo + sy); g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
			if (G.wipe) {
				// the new machine's picture comes in from the left behind a bright line
				wx = Math.round((G.W + 4) * K.ease.inOut(G.wipe.t / G.wipe.len));
				g.save(); g.beginPath(); g.rect(wx, y0, Math.max(0, G.W - wx), G.H); g.clip(); paint(g, G.skin, d); g.restore();
				g.save(); g.beginPath(); g.rect(0, y0, Math.min(G.W, wx), G.H); g.clip(); paint(g, G.next, d); g.restore();
				g.fillStyle = G.next.css("w"); g.fillRect(wx - 1, y0, 2, G.H);
				g.fillStyle = G.next.css("c"); g.fillRect(wx - 3, y0, 1, G.H); g.fillRect(wx + 2, y0, 1, G.H);
			} else { paint(g, G.skin, d); }
			// the picture tearing as the game changes: a few bands of it slip sideways
			if (G.swap && G.swap.t < 0.32) {
				g.setTransform(1, 0, 0, 1, 0, 0);
				for (i = 0; i < 6; i++) {
					bh = 2 + ri(Math.max(2, G.H >> 4)); by = ri(Math.max(1, G.H - bh));
					g.drawImage(sc.cv, 0, by, G.W, bh, (ri(2) ? 1 : -1) * (3 + ri(12)), by, G.W, bh);
				}
				g.setTransform(1, 0, 0, 1, 0, G.yo);
			}
			if (G.shut > 0) {
				hh = Math.ceil(G.H / 2 * G.shut);
				g.fillStyle = "#000"; g.fillRect(0, y0, G.W, hh); g.fillRect(0, y0 + G.H - hh, G.W, hh);
			}
			if (vig) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(vig, 0, 0); }
		}

		// ------------------------------------------------------------ running
		// The screen it is shown on. A real tube is the graphics card's work (K.crt); where there is no card to do it, or
		// only lines are asked for, a strip of dark lines and dark corners is laid over the picture instead.
		var tvName = String(o.tv || ""), tv = tvName && tvName !== "lines" ? K.crt(host, sc.cv, tvName === "auto" ? "crt" : tvName) : null;
		function tvLook() { var id = G.skin ? G.skin.era.id : ""; return /green|grey/.test(id) ? "lcd" : /c64|zx|ega|cga|amber/.test(id) ? "arcade" : "crt"; }
		if (tvName && !tv) {
			tube = document.createElement("div");
			tube.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;";
			host.appendChild(tube);
		}
		function fitTube() {
			var p = Math.max(1, Math.round(Math.min(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight) / 1080 * (own(PIX, o.pixels) ? PIX[o.pixels] : 6))), gap = Math.max(1, Math.round(p / 3));
			tube.style.background = p < 2 ? "none" : "repeating-linear-gradient(180deg,rgba(0,0,0,0) 0px,rgba(0,0,0,0) " + (p - gap) + "px,rgba(0,0,0,0.24) " + (p - gap) + "px,rgba(0,0,0,0.24) " + p + "px)";
		}
		function stop() { dead = true; if (tv) { tv.stop(); tv = null; } sc.stop(); if (tube && tube.parentNode) { tube.parentNode.removeChild(tube); } G.segs = []; G.skin = G.next = null; }
		function boot() {
			G.W = sc.cv.width; G.H = sc.cv.height; vig = null;
			if (!G.vs) { G.phase = "boot"; G.pt = 0; G.shut = 1; }
			sortie = null; newStage(G.stage);
			if (tube) { fitTube(); vig = B8.vignette(G.W, G.H, CH.k, G.skin.P.u); }
		}
		sc.onresize = function () { if (tube) { fitTube(); } };
		sc.frame = function (g, dt) {
			var d = dt * speed * (clamp(parseFloat(dbg.fast), 0.25, 8) || 1), n, i;
			if (dead) { return; }
			if (!G.skin || sc.cv.width !== G.W || sc.cv.height !== G.H) { boot(); }
			// the scene behind is painted a few milliseconds a frame, so no frame waits long
			if (!G.skin.ready) { G.skin.work(G.phase === "play" ? 3 : 8); }
			else if (G.next && !G.next.ready) { G.next.work(3); }
			if (G.next && G.next.B.failed) { G.next = null; G.wipe = null; G.eraT = 600; }
			if (G.skin.B.failed) { host.style.background = "#" + G.stage.theme.def.looks[G.skin.time].keys[0]; stop(); return; }
			// in steps of a thirtieth of a second at most, however slowly frames come, so nothing passes through anything
			n = Math.max(1, Math.ceil(d / 0.034));
			for (i = 0; i < n; i++) { sim(d / n); }
			if (!G.skin || G.skin.B.failed) { return; }
			if (sortie) { g.setTransform(1,0,0,1,0,0); g.imageSmoothingEnabled = false; sortie.draw(g, G.W, G.H, true); } else { frame(g, d); }
			if (tv) { if (tvName === "auto") { tv.look(tvLook()); } tv.draw(); }
		};
		return { stop: stop, G: G };
	}

	// For looking at the sprites while drawing them.
	SSO.heroPose = function (id, pose) {
		var key = (id === "bit" ? "" : id + "_") + pose;
		if (!SPR[key]) { buildHeroSprites(id); }
		return SPR[key].bm;
	};
	SSO.rpDev = { sprites: function () { if (!sheet) { buildSprites(); } return { SPR: SPR, sheet: sheet, CH: CH, PAL: ART.PAL }; }, start: startPlay, themes: THEMES, eras: ERAS };

	// ================================================================ the background engine and the template
	K.addEngine({
		id: "bit-play", label: "8-bit: a game that plays itself", colors: ["5088ec", "b4c4e4", "ffa040"],
		start: function (host, o) {
			o = o || {};
			var sky = String(o.c1 || "").replace("#", "").toLowerCase();
			return startPlay(host, { layout: o.layout || "screen", speed: o.speed, skyColor: sky === "5088ec" ? "" : sky, c1: String(o.c2 || "").replace("#", ""), c2: String(o.c3 || "").replace("#", "") });
		}
	});

	SSO.register({
		id: "retroplay",
		name: "8-bit game that plays itself",
		category: "worlds",
		description: "A self-playing platformer across eight stages. Watch your hero jump gaps, collect gears and battle bosses. Pick a hero and a retro machine, or let both change as the game plays.",
		size: [1920, 1080],
		sizeFor: function (c, thumb) { return K.stageSize(c, thumb); },
		fields: [
			{ key: "stage", label: "Stage", type: "select", group: "Game", default: "", options: [["", "All of them, one after another"]].concat(THEMES.map(function (t) { return [t.id, t.label]; })) },
			{ key: "era", label: "Machine", type: "select", group: "Game", default: "", options: [["", "Changes as it plays"]].concat(ERAS.map(function (e) { return [e.id, e.label]; })) },
			{ key: "world", label: "Who is in it", type: "select", group: "Game", default: "", options: [["", "Turn about: robots, then the internet"], ["classic", "Robots, drones and gun turrets"], ["net", "The internet: pop-ups, spam, cookies, buffering"]] },
			{ key: "time", label: "Time of day", type: "select", group: "Game", default: "", options: [["", "As it comes"], ["day", "Day"], ["sunset", "Sunset"], ["night", "Night"]] },
			{ key: "hero", label: "Hero", type: "select", group: "Game", default: "", options: [["", "Changes as it plays"]].concat(CASTS.map(function (c) { return [c.id, c.label]; })) },
			{ key: "flight", label: "Fly between stages", type: "bool", group: "Game", default: false },
			{ key: "boss", label: "A boss at the end of every stage", type: "bool", group: "Game", default: true },
			{ key: "c1", label: "Hero's armour", type: "color", group: "Game", default: "b4c4e4" },
			{ key: "c2", label: "Hero's trim", type: "color", group: "Game", default: "ffa040" },
			{ key: "hud", label: "Show the energy bar and the score", type: "bool", group: "Game", default: true },
			K.CANVAS_FIELD,
			{ key: "pixels", label: "Pixel size", type: "select", group: "Look", default: "standard", options: [["chunky", "Chunky"], ["standard", "Standard"], ["fine", "Fine (more of the stage in view)"]] },
			{ key: "tv", label: "Screen", type: "select", group: "Look", default: "", options: [["", "Sharp pixels"], ["auto", "Whatever the machine had"]].concat(K.CRT_OPTIONS.slice(1)).concat([["lines", "Scanlines only (lightest)"]]), help: "The tube, tape and handheld screens are drawn by the graphics card. Where OBS has hardware acceleration switched off they fall back to plain scanlines." },
			{ key: "speed", label: "Game speed", type: "range", group: "Look", default: 1, min: 0.5, max: 1.5, step: 0.1 }
		].concat(SSO.arcade ? SSO.arcade.roomFields : []),
		presets: [
			{ name: "8-bit game that plays itself: the full tour", tags: ["pixel-art", "retro", "gaming", "console"], values: {} },
			{ name: "Run and fly: ground stages and orbital patrol", tags: ["pixel-art", "retro", "gaming", "arcade"], values: { flight: true } },
			{ name: "Robot run on a 16-bit console", tags: ["pixel-art", "retro", "gaming", "console"], values: { hero: "bit", era: "own", world: "classic" } },
			{ name: "Robot against the internet: pop-ups, spam and buffering", tags: ["pixel-art", "retro", "gaming", "console", "cyber"], values: { hero: "bit", world: "net", era: "own" } },
			{ name: "Robot run on an 8-bit console", tags: ["pixel-art", "retro", "gaming", "console"], values: { hero: "bit", era: "bit8" } },
			{ name: "Green handheld: forest run", tags: ["pixel-art", "retro", "gaming", "console"], values: { era: "green", stage: "forest" } },
			{ name: "Home computer: knight at the castle", tags: ["pixel-art", "retro", "gaming", "console"], values: { era: "c64", stage: "castle", hero: "knight" } },
			{ name: "Ninja on the city rooftops at night", tags: ["pixel-art", "retro", "gaming", "cyber"], values: { stage: "city", hero: "ninja", era: "own", time: "night" } },
			{ name: "On an old television: the full tour", tags: ["pixel-art", "retro", "gaming", "console"], values: { tv: "auto" } },
			{ name: "Curved TV tube: robot works", tags: ["pixel-art", "retro", "gaming", "console"], values: { stage: "robot", hero: "bit", era: "bit8", tv: "crt" } },
			{ name: "Arcade cabinet: ninja in the city", tags: ["pixel-art", "retro", "gaming", "cyber"], values: { stage: "city", hero: "ninja", era: "own", tv: "arcade" } },
			{ name: "Worn video tape: castle at sunset", tags: ["pixel-art", "retro", "gaming", "console"], values: { stage: "castle", era: "bit8", tv: "vhs" } },
			{ name: "Handheld screen: green forest", tags: ["pixel-art", "retro", "gaming", "console"], values: { stage: "forest", era: "green", tv: "lcd" } },
			{ name: "Home computer, bright colours: desert", tags: ["pixel-art", "retro", "gaming", "console"], values: { era: "zx", stage: "desert" } },
			{ name: "Office PC in four colours", tags: ["pixel-art", "retro", "gaming", "console"], values: { era: "cga" } },
			{ name: "Under the sea, no score", tags: ["pixel-art", "retro", "gaming", "cute", "summer"], values: { stage: "sea", era: "own", hud: false } },
			{ name: "Ice peaks under the northern lights", tags: ["pixel-art", "retro", "gaming", "winter"], values: { stage: "ice", era: "own", time: "night" } },
			{ name: "Vertical: sky islands run", tags: ["pixel-art", "retro", "gaming", "vertical", "cute"], values: { canvas: "tall", stage: "sky", era: "own" } },
			{ name: "Vertical: the full tour", tags: ["pixel-art", "retro", "gaming", "vertical", "console"], values: { canvas: "tall" } }
		],
		render: function (root, c, ctx) {
			var host = document.createElement("div"), p = ctx && ctx.params, dbg = {};
			host.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;background:#000;";
			root.appendChild(host);
			if (p) { ["seed", "stage", "time", "era", "seg", "wipe", "short", "hero", "noboss", "fast", "world"].forEach(function (k) { if (p.get("rp" + k)) { dbg[k] = p.get("rp" + k); } }); }
			var run = startPlay(host, { session: c.session, password: c.password, flight: c.flight, stage: c.stage, era: c.era, world: c.world, time: c.time, hero: c.hero, boss: c.boss, c1: c.c1, c2: c.c2, hud: c.hud, pixels: c.pixels, tv: c.tv, speed: c.speed, dbg: dbg });
			SSO.onCleanup(root, run.stop);
		}
	});

	SSO.register({
		id: "retrofight",
		name: "Arcade fighters: winner stays on",
		category: "worlds",
		description: "A self-playing arcade fighting game. Six fighters compete in a winner-stays-on tournament, each with a super and a signature finish. Enter your regulars' names to put them on the fight card.",
		size: [1920, 1080],
		sizeFor: function (c, thumb) { return K.stageSize(c, thumb); },
		fields: [
			{ key: "names", label: "Fighter names", type: "text", group: "Fight", default: "", help: "Separate up to 24 names with commas. Long names are shortened on screen. Leave blank to use chat names when connected, or the cast's names." },
			{ key: "stage", label: "Where", type: "select", group: "Fight", default: "", options: [["", "A new place every third bout"]].concat(THEMES.map(function (t) { return [t.id, SSO.arcadeFight ? SSO.arcadeFight.venues[t.id] : t.label]; })) },
			{ key: "time", label: "Time of day", type: "select", group: "Fight", default: "", options: [["", "As it comes"], ["day", "Day"], ["sunset", "Sunset"], ["night", "Night"]] },
			{ key: "era", label: "Machine", type: "select", group: "Look", default: "", options: [["", "Changes as it plays"]].concat(ERAS.map(function (e) { return [e.id, e.label]; })) },
			{ key: "tv", label: "Screen", type: "select", group: "Look", default: "", options: [["", "Sharp pixels"], ["auto", "Whatever the machine had"]].concat(K.CRT_OPTIONS.slice(1)).concat([["lines", "Scanlines only (lightest)"]]) },
			K.CANVAS_FIELD,
			{ key: "pixels", label: "Pixel size", type: "select", group: "Look", default: "standard", options: [["chunky", "Chunky"], ["standard", "Standard"], ["fine", "Fine"]] },
			{ key: "speed", label: "Speed", type: "range", group: "Look", default: 1, min: 0.5, max: 1.5, step: 0.1 }
		].concat(SSO.arcade ? SSO.arcade.roomFields : []),
		presets: [
			{ name: "Arcade fighters: winner stays on", tags: ["pixel-art", "retro", "gaming", "console"], values: {} },
			{ name: "Arcade cabinet fighters", tags: ["pixel-art", "retro", "gaming", "console", "cyber"], values: { tv: "arcade", era: "own" } },
			{ name: "Fighters on a curved TV, 8-bit console", tags: ["pixel-art", "retro", "gaming", "console"], values: { tv: "crt", era: "bit8" } },
			{ name: "Neon Wharf fights at night", tags: ["pixel-art", "retro", "gaming", "cyber"], values: { stage: "city", time: "night", era: "own", tv: "arcade" } },
			{ name: "Iron Chapel fights at sunset", tags: ["pixel-art", "retro", "gaming", "elegant"], values: { stage: "castle", time: "sunset", era: "own" } },
			{ name: "Handheld fighters, green screen", tags: ["pixel-art", "retro", "gaming", "console"], values: { era: "green", tv: "lcd" } },
			{ name: "Vertical: fighters", tags: ["pixel-art", "retro", "gaming", "vertical", "console"], values: { canvas: "tall" } }
		],
		render: function (root, c, ctx) {
			var host = document.createElement("div"), p = ctx && ctx.params, dbg = {};
			host.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;background:#000;";
			root.appendChild(host);
			if (p) { ["seed", "stage", "time", "era", "wipe", "fast"].forEach(function (k) { if (p.get("rp" + k)) { dbg[k] = p.get("rp" + k); } }); }
			var run = startPlay(host, { mode: "versus", session: c.session, password: c.password, names: c.names, stage: c.stage, era: c.era, time: c.time, pixels: c.pixels, tv: c.tv, speed: c.speed, dbg: dbg });
			SSO.onCleanup(root, run.stop);
		}
	});

	// The game behind the "Starting soon / BRB / ending" screens: no score or energy bar, the title across the top.
	K.addPresets("screen", [
		{ name: "8-bit game: starting soon", tags: ["pixel-art", "retro", "gaming", "console"], values: { backdrop: "bit-play", c1: "5088ec", c2: "b4c4e4", c3: "ffa040", title: "Starting soon", subtitle: "the game plays itself", minutes: 5, layout: "top", font: "Press Start 2P", fontsize: 54, upper: true, fg: "ffffff", accent: "ffe040", dim: 0 } },
		{ name: "8-bit game: be right back", tags: ["pixel-art", "retro", "gaming", "console"], values: { backdrop: "bit-play", c1: "5088ec", c2: "b4c4e4", c3: "ffa040", title: "Be right back", subtitle: "insert coin", minutes: 0, layout: "top", font: "Press Start 2P", fontsize: 54, upper: true, fg: "ffffff", accent: "3ce0f0", dim: 0 } },
		{ name: "8-bit game: thanks for watching", tags: ["pixel-art", "retro", "gaming", "console"], values: { backdrop: "bit-play", c1: "5088ec", c2: "b4c4e4", c3: "ffa040", title: "Thanks for watching", subtitle: "game over... for today", minutes: 0, layout: "top", font: "Press Start 2P", fontsize: 40, upper: true, fg: "ffffff", accent: "ff6a8a", dim: 0 } }
	]);
})();
