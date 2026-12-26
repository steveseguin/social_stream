/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Monster Mob: everyone who chats becomes a little monster ambling along the bottom of the stream with their name overhead,
// and no two are alike. A monster is put together from its owner's name: one of fourteen bodies, sixteen colours, fur or
// skin, a pattern, eyes, a mouth, horns or ears, arms, legs and a tail. Of the few monsters a name could be, a newcomer
// gets the one least like anybody already on the street. !monster makes a new one, and "!monster blue ghost wings" asks
// for those parts. They roar and startle the others, share cookies, tickle each other and ride on each other's heads.
// crowd-kit.js keeps the crowd; this file builds the monsters and adds the tricks.
(function () {
	'use strict';
	var K = window.SSNArcade, OUT = 'rgba(10,14,24,.85)', INK = '#141b33', BONE = '#fff1d0', NIGHT = '#10142a', TAU = 6.2832, PI = 3.1416;
	var rings = [], cookies = [], looks = Object.create(null), older = Object.create(null), kept = 0, roars = 0, eaten = 0, rides = 0, tickles = 0, made = 0, play = 20, Q = {};
	var JOY = String.fromCodePoint(0x1F602);

	// ---- The parts a monster is made of. Lists are a part followed by how often it turns up. ----
	var COLORS = ['red', '#ff6b6b', 'orange', '#ff922b', 'yellow', '#ffd43b', 'lime', '#a9e34b', 'green', '#51cf66', 'teal', '#20c997', 'cyan', '#3bc9db', 'blue', '#4dabf7',
		'indigo', '#748ffc', 'purple', '#b197fc', 'pink', '#f783ac', 'magenta', '#e64980', 'brown', '#c98d5f', 'grey', '#aab4c4', 'white', '#f1f3f5', 'black', '#5b607a'];
	var EYES = ['two', 6, 'one', 3, 'three', 2, 'uneven', 1.5, 'stalks', 2, 'many', 1.5, 'wide', 2.5, 'tiny', 2];
	var MOUTHS = ['smile', 4, 'grin', 3, 'fangsUp', 2.5, 'fangsDown', 2, 'tooth', 2, 'o', 1, 'zig', 2, 'cat', 1.5, 'tongue', 2, 'flat', 1, 'beak', 1];
	var TOPS = ['none', 5, 'horns', 3, 'bull', 2, 'uni', 1.5, 'nubs', 2, 'antennae', 2.5, 'catears', 2, 'longears', 2, 'roundears', 2, 'antlers', 1.5, 'spikes', 2.5, 'tuft', 2, 'sprout', 1.5, 'fin', 1.5];
	var ARMS = ['none', 2, 'nub', 3, 'noodle', 4, 'thick', 2, 'tent', 2, 'claw', 2, 'wing', 2, 'trex', 1.5];
	var LEGS = ['stub', 5, 'bird', 2.5, 'tiny', 2, 'tent', 2, 'float', 1.5, 'feet', 3, 'pogo', 1.2];
	var TAILS = ['none', 5, 'devil', 2, 'puff', 1.5, 'dragon', 2, 'curl', 1.5, 'stub', 1.5];
	var PATTERNS = ['plain', 3, 'belly', 4, 'spots', 3, 'stripes', 2.5, 'dip', 2, 'specks', 1.5];
	// How far each kind of headgear stands above the body, and how each kind of leg carries it.
	var EXTRA = { none: 0, horns: 24, bull: 18, uni: 34, nubs: 9, antennae: 30, catears: 19, longears: 44, roundears: 14, antlers: 30, spikes: 13, tuft: 24, sprout: 26, fin: 22 };
	var LIFT = { stub: 9, bird: 22, tiny: 5, tent: 10, float: 16, feet: 6, pogo: 15, slide: 0 };
	var RATE = { stub: 1.3, bird: 1.5, tiny: 2.4, tent: 1.2, float: 1, feet: 1.1, pogo: 1, slide: 1 };
	var BOUNCE = { stub: 4, bird: 5, tiny: 2, tent: 3, float: 0, feet: 5, pogo: 17, slide: 0 };
	var WADDLE = { stub: 0.07, bird: 0.04, tiny: 0.03, tent: 0.05, float: 0, feet: 0.09, pogo: 0, slide: 0 };
	// Bodies: the right-hand edge from the crown down to the base, as [across, up] with the half width and the height
	// as 1. The left side mirrors it. "eye" and "arm" are how far up the eyes and the shoulders sit.
	var SHAPES = {
		blob: { odds: 9, w: [84, 116], h: [68, 98], eye: 0.6, arm: 0.42, pts: [[0, 1], [0.5, 0.95], [0.88, 0.68], [1, 0.3], [0.9, 0.06], [0.55, 0]] },
		lump: { odds: 6, w: [124, 152], h: [56, 72], eye: 0.58, arm: 0.4, legs: ['tiny', 3, 'tent', 2, 'feet', 2, 'stub', 2, 'float', 1], pts: [[0, 1], [0.55, 0.96], [0.92, 0.66], [1, 0.28], [0.92, 0.05], [0.6, 0]] },
		bean: { odds: 8, w: [56, 72], h: [108, 146], eye: 0.76, arm: 0.5, legs: ['stub', 4, 'bird', 3, 'pogo', 2, 'feet', 2, 'float', 1], pts: [[0, 1], [0.62, 0.965], [0.97, 0.82], [1, 0.5], [1, 0.18], [0.82, 0.02], [0.4, 0]] },
		box: { odds: 7, w: [80, 108], h: [80, 108], eye: 0.62, arm: 0.46, pts: [[0, 1], [0.6, 1], [0.93, 0.96], [1, 0.8], [1, 0.2], [0.93, 0.04], [0.6, 0]] },
		pear: { odds: 7, w: [88, 116], h: [98, 128], eye: 0.78, arm: 0.4, pts: [[0, 1], [0.36, 0.96], [0.52, 0.8], [0.62, 0.6], [0.9, 0.36], [1, 0.16], [0.84, 0.02], [0.45, 0]] },
		brute: { odds: 6, w: [104, 134], h: [100, 130], eye: 0.72, arm: 0.68, arms: ['thick', 6, 'claw', 2, 'noodle', 1, 'nub', 1], legs: ['stub', 5, 'feet', 4, 'bird', 1], pts: [[0, 1], [0.6, 0.98], [0.95, 0.86], [1, 0.66], [0.82, 0.4], [0.6, 0.16], [0.52, 0.02], [0.3, 0]] },
		ghost: { odds: 6, w: [72, 98], h: [86, 118], eye: 0.64, arm: 0.46, fur: 0, tail: 0, legs: ['float', 1], arms: ['none', 2, 'nub', 3, 'noodle', 2, 'wing', 1], pts: [[0, 1], [0.6, 0.95], [0.95, 0.7], [1, 0.4], [1, 0.1], [0.84, 0], [0.6, 0.1], [0.4, 0], [0.2, 0.1], [0, 0]] },
		puff: { odds: 7, w: [70, 104], eye: 0.54, arm: 0.46, fur: 1, legs: ['stub', 3, 'bird', 4, 'feet', 2, 'tiny', 1], arms: ['none', 3, 'noodle', 3, 'nub', 1, 'wing', 2], pts: [[0, 1], [0.4, 0.96], [0.74, 0.84], [0.95, 0.63], [1, 0.42], [0.9, 0.2], [0.66, 0.05], [0.3, 0]] },
		cone: { odds: 6, w: [80, 104], h: [102, 136], eye: 0.34, arm: 0.24, top: 1, pts: [[0, 1], [0.16, 0.93], [0.36, 0.68], [0.64, 0.38], [0.94, 0.14], [0.9, 0.02], [0.5, 0]] },
		drop: { odds: 6, w: [78, 104], h: [92, 122], eye: 0.38, arm: 0.28, top: 1, pts: [[0, 1], [0.1, 0.9], [0.34, 0.72], [0.78, 0.5], [1, 0.26], [0.9, 0.05], [0.5, 0]] },
		shroom: { odds: 5, w: [100, 130], h: [92, 120], eye: 0.29, arm: 0.2, top: 0, fur: 0, tail: 0, pattern: 'cap', eyes: ['two', 4, 'tiny', 3, 'one', 2, 'wide', 2], arms: ['none', 3, 'nub', 3, 'noodle', 3], legs: ['stub', 4, 'feet', 2, 'tiny', 2, 'bird', 1], pts: [[0, 1], [0.55, 0.96], [0.95, 0.78], [1, 0.6], [0.8, 0.5], [0.44, 0.47], [0.4, 0.25], [0.46, 0.04], [0.3, 0]] },
		peanut: { odds: 6, w: [72, 96], h: [106, 136], eye: 0.8, arm: 0.3, pts: [[0, 1], [0.5, 0.97], [0.74, 0.84], [0.74, 0.68], [0.6, 0.55], [0.86, 0.42], [1, 0.24], [0.9, 0.05], [0.5, 0]] },
		neck: { odds: 5, w: [84, 106], h: [118, 150], eye: 0.87, arm: 0.27, eyes: ['two', 4, 'tiny', 3, 'one', 2, 'wide', 2], pts: [[0, 1], [0.42, 0.97], [0.56, 0.87], [0.5, 0.75], [0.24, 0.67], [0.22, 0.5], [0.56, 0.4], [0.94, 0.27], [1, 0.12], [0.86, 0.02], [0.5, 0]] },
		// Seen from the side, head to the right: the whole outline, and where along it the face is.
		slug: { odds: 5, w: [118, 146], h: [66, 84], eye: 0.7, arm: 0.3, side: 1, fx: 0.7, fur: 0, pts: [[0.68, 1], [0.92, 0.92], [1, 0.66], [0.95, 0.36], [0.86, 0.08], [0.4, 0], [-0.5, 0], [-0.93, 0.02], [-1, 0.09], [-0.74, 0.24], [-0.3, 0.38], [0.1, 0.44], [0.38, 0.7]] }
	};
	var SHAPE_ODDS = [], WORDS = Object.create(null);
	Object.keys(SHAPES).forEach(function (k) { SHAPE_ODDS.push(k, SHAPES[k].odds); WORDS[k] = ['shape', k]; });
	// Words a chatter can put after !monster to ask for a part.
	function words(list, slot, value) { list.split(' ').forEach(function (w) { WORDS[w] = [slot, value]; }); }
	(function () { var n; for (n = 0; n < COLORS.length; n += 2) WORDS[COLORS[n]] = ['hue', n / 2]; })();
	words('gray', 'hue', 13); words('wide flat', 'shape', 'lump'); words('tall', 'shape', 'bean'); words('square cube', 'shape', 'box'); words('big', 'shape', 'brute');
	words('round ball', 'shape', 'puff'); words('mushroom', 'shape', 'shroom'); words('snail worm', 'shape', 'slug'); words('longneck', 'shape', 'neck'); words('triangle', 'shape', 'cone');
	words('fuzzy fluffy furry hairy', 'fur', 1); words('smooth bald', 'fur', 0);
	words('cyclops', 'eyes', 'one'); words('spider', 'eyes', 'many'); words('stalks', 'eyes', 'stalks'); words('three', 'eyes', 'three');
	words('horns horned', 'top', 'horns'); words('unicorn', 'top', 'uni'); words('antennae antenna', 'top', 'antennae'); words('ears cat', 'top', 'catears'); words('bunny', 'top', 'longears');
	words('bear', 'top', 'roundears'); words('antlers', 'top', 'antlers'); words('spikes spiky', 'top', 'spikes'); words('fin shark', 'top', 'fin'); words('sprout leaf', 'top', 'sprout');
	words('wings winged', 'arms', 'wing'); words('claws crab', 'arms', 'claw'); words('tentacles', 'arms', 'tent'); words('floating hover', 'legs', 'float'); words('pogo', 'legs', 'pogo');
	words('tail', 'tail', 'dragon'); words('spots spotty', 'pattern', 'spots'); words('stripes stripy striped', 'pattern', 'stripes'); words('fangs vampire', 'mouth', 'fangsDown'); words('beak', 'mouth', 'beak');

	function rng(seed) { var a = seed >>> 0; return function () { var t; a = (a + 0x6D2B79F5) >>> 0; t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
	function wpick(r, list) { var total = 0, n, v; for (n = 0; n < list.length; n += 2) total += list[n + 1]; v = r() * total; for (n = 0; n < list.length; n += 2) { v -= list[n + 1]; if (v < 0) return list[n]; } return list[0]; }
	function mix(a, b, t) {
		var x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
		return 'rgb(' + Math.round(K.lerp(x >> 16, y >> 16, t)) + ',' + Math.round(K.lerp((x >> 8) & 255, (y >> 8) & 255, t)) + ',' + Math.round(K.lerp(x & 255, y & 255, t)) + ')';
	}

	// ---- Rolling a monster: every part comes off the same run of numbers, so a seed is always the same monster ----
	function roll(seed, want) {
		var r = rng(seed), d = {}, S, v, hue;
		v = wpick(r, SHAPE_ODDS); d.shape = want.shape || v; S = SHAPES[d.shape];
		d.W = Math.round(K.lerp(S.w[0], S.w[1], r())); v = r(); d.H = S.h ? Math.round(K.lerp(S.h[0], S.h[1], v)) : d.W;
		hue = Math.floor(r() * 16); d.hue = want.hue === undefined ? hue : want.hue; d.col = COLORS[d.hue * 2 + 1];
		d.accent = COLORS[((d.hue + 5 + Math.floor(r() * 7)) % 16) * 2 + 1];
		v = r(); d.fur = S.fur === 0 || want.fur === 0 ? 0 : S.fur === 1 || want.fur === 1 ? (v < 0.5 ? 1 : 2) : v < 0.13 ? 1 : v < 0.27 ? 2 : 0;
		v = wpick(r, S.eyes || EYES); d.eyes = want.eyes || v;
		v = wpick(r, MOUTHS); d.mouth = want.mouth || v;
		v = wpick(r, TOPS); d.top = want.top || v;
		v = wpick(r, S.arms || ARMS); d.arms = want.arms || v;
		v = wpick(r, S.legs || LEGS); d.legs = want.legs || v;
		v = wpick(r, TAILS); d.tail = want.tail || v;
		v = wpick(r, PATTERNS); d.pattern = S.pattern || want.pattern || v;
		v = r(); d.lids = v < 0.15; v = r(); d.brow = v < 0.16 ? 1 : v < 0.26 ? 2 : 0; v = r(); d.pupil = v < 0.12 ? 'slit' : v < 0.27 ? 'big' : 'round';
		v = r(); d.ph = r() * TAU; d.breath = 1.2 + r() * 0.8; d.spotSeed = Math.floor(r() * 1e9);
		// What a body cannot wear.
		if (S.side) { d.arms = 'none'; d.legs = 'slide'; d.top = 'none'; d.eyes = 'stalks'; d.tail = 'none'; }
		if (S.tail === 0) d.tail = 'none';
		if (S.top === 0 || d.eyes === 'stalks') d.top = 'none';
		else if (S.top === 1 && d.top !== 'none' && d.top !== 'tuft' && d.top !== 'sprout') d.top = v < 0.4 ? 'none' : v < 0.7 ? 'tuft' : 'sprout';
		if (d.shape === 'ghost') d.legs = 'float';
		return d;
	}
	function cr(a, b, c, e, t) { return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t); }
	// Half the body's width at a height, and the height of its outline above a point along the base.
	function half(d, yf) {
		var y = -yf * d.H, pts = d.pts, n, a, b, x, best = 0;
		for (n = 0; n < pts.length; n++) {
			a = pts[n]; b = pts[(n + 1) % pts.length];
			if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) { x = Math.abs(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); if (x > best) best = x; }
		}
		return best || d.W * 0.3;
	}
	function crown(d, x) {
		var pts = d.pts, n, a, b, y, best = 0;
		for (n = 0; n < pts.length; n++) {
			a = pts[n]; b = pts[(n + 1) % pts.length];
			if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); if (y < best) best = y; }
		}
		return best;
	}
	// Works out everything about a monster that never changes: its outline, where its parts attach, and how big a
	// picture it needs.
	function build(d) {
		var S = SHAPES[d.shape], P = [], pts = [], path = new Path2D(), len = [0], N, n, m, t, a, b, c, e, x, y, nx, ny, total, count, q, i, j, u, up;
		var W = d.W, H = d.H, fx, ey, hw, r, r1, E, s, low, reach, back, r2, rise;
		for (n = 0; n < S.pts.length; n++) P.push([S.pts[n][0] * W / 2, -S.pts[n][1] * H]);
		if (!S.side) for (n = S.pts.length - 1; n >= 0; n--) if (S.pts[n][0] > 0) P.push([-S.pts[n][0] * W / 2, -S.pts[n][1] * H]);
		N = P.length;
		for (n = 0; n < N; n++) {
			a = P[(n + N - 1) % N]; b = P[n]; c = P[(n + 1) % N]; e = P[(n + 2) % N];
			for (m = 0; m < 8; m++) { t = m / 8; pts.push([cr(a[0], b[0], c[0], e[0], t), Math.min(0, cr(a[1], b[1], c[1], e[1], t))]); }
		}
		d.pts = pts;
		if (!d.fur) { path.moveTo(pts[0][0], pts[0][1]); for (n = 1; n < pts.length; n++) path.lineTo(pts[n][0], pts[n][1]); }
		else {
			// Fur: evenly spaced points round the outline, every other one pushed outwards. Spikes, or soft tufts.
			for (n = 0; n < pts.length; n++) { a = pts[n]; b = pts[(n + 1) % pts.length]; len.push(len[n] + Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]))); }
			total = len[pts.length]; count = Math.max(12, Math.round(total / (d.fur === 1 ? 8.5 : 11) / 2) * 2); q = []; i = 0;
			for (j = 0; j < count; j++) {
				u = j / count * total; while (i < pts.length - 1 && len[i + 1] < u) i++;
				a = pts[i]; b = pts[(i + 1) % pts.length]; t = (u - len[i]) / Math.max(0.001, len[i + 1] - len[i]);
				x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t;
				nx = b[1] - a[1]; ny = a[0] - b[0]; m = Math.sqrt(nx * nx + ny * ny) || 1; nx /= m; ny /= m;
				if (nx * x + ny * (y + H / 2) < 0) { nx = -nx; ny = -ny; }
				q.push([x, y, nx, ny]);
			}
			path.moveTo(q[0][0], q[0][1]);
			for (j = 1; j <= count; j++) {
				a = q[j % count]; b = q[j - 1];
				if (d.fur === 1) { up = a[1] > -6 || !(j % 2) ? 0 : 6.5; path.lineTo(a[0] + a[2] * up, a[1] + a[3] * up); }
				else if (!(j % 2)) { up = b[1] > -6 ? 0 : 9; path.quadraticCurveTo(b[0] + b[2] * up, b[1] + b[3] * up, a[0], a[1]); }
			}
		}
		path.closePath(); d.path = path;
		d.light = mix(d.col, '#ffffff', 0.4); d.dark = mix(d.col, NIGHT, 0.36); d.deep = mix(d.col, NIGHT, 0.2); d.mark = mix(d.col, NIGHT, 0.3); d.belly = mix(d.col, '#ffffff', 0.62); d.wingCol = mix(d.accent, NIGHT, 0.22);
		d.side = !!S.side; d.fx = fx = (S.fx || 0) * W / 2; d.grad = null;
		// The face: eyes as [x, y, across, up] and, for eyes on stalks, where the stalk leaves the body.
		ey = -S.eye * H; hw = (S.side ? W * 0.13 : half(d, S.eye)) * 0.84; r = K.clamp(Math.min(hw * 0.36, H * 0.17), 6, 16); E = d.eyeList = [];
		if (d.eyes === 'one') { r1 = K.clamp(Math.min(hw * 0.6, H * 0.24), 11, 26); E.push([fx, ey, r1, r1]); }
		else if (d.eyes === 'three') { r1 = r * 0.84; E.push([fx - hw * 0.62, ey + r1 * 0.3, r1, r1], [fx, ey - r1 * 0.55, r1 * 1.12, r1 * 1.12], [fx + hw * 0.62, ey + r1 * 0.3, r1, r1]); }
		else if (d.eyes === 'uneven') E.push([fx - hw * 0.4, ey, r * 1.3, r * 1.3], [fx + hw * 0.5, ey + r * 0.2, r * 0.74, r * 0.74]);
		else if (d.eyes === 'stalks') { r1 = Math.min(hw * 0.5, 17); for (s = -1; s <= 1; s += 2) { x = fx + s * r1; y = crown(d, x) + 5; E.push([x + s * 5, y - 27 - (s > 0 ? 5 : 0), 10, 10, x, y]); } }
		else if (d.eyes === 'many') { r1 = K.clamp(r * 0.52, 4, 7); for (n = 0; n < 5; n++) { t = (n - 2) / 2; r2 = r1 * (n === 2 ? 1.5 : 1); E.push([fx + t * hw * 0.76, ey - (1 - t * t) * r1 * 1.5 + (n % 2) * r1, r2, r2]); } }
		else if (d.eyes === 'wide') E.push([fx - r * 0.95, ey, r * 0.82, r * 1.22], [fx + r * 0.95, ey, r * 0.82, r * 1.22]);
		else if (d.eyes === 'tiny') E.push([fx - hw * 0.42, ey, 3.7, 3.7], [fx + hw * 0.42, ey, 3.7, 3.7]);
		else E.push([fx - hw * 0.45, ey, r, r], [fx + hw * 0.45, ey, r, r]);
		low = ey; for (n = 0; n < E.length; n++) if (E[n].length < 5) low = Math.max(low, E[n][1] + E[n][3]);
		d.mx = S.side ? fx + W * 0.085 : fx; d.my = S.side ? -H * 0.47 : d.eyes === 'stalks' ? ey + 2 : Math.min(low + 7 + r * 0.25, -9);
		d.mw = S.side ? 7 : K.clamp(half(d, -d.my / H) * 0.42, 6, 19);
		// Headgear, arms, legs and tail.
		hw = half(d, 0.9); d.tx = Math.max(9, hw * 0.62); d.ty = crown(d, d.tx); d.cy = crown(d, 0) || -H; d.sx = half(d, 0.8); d.sy = -H * 0.8;
		d.spk = []; m = W > 96 ? 5 : 3; for (n = 0; n < m; n++) { x = (n - (m - 1) / 2) / ((m - 1) / 2) * hw * 0.74; d.spk.push([x, crown(d, x)]); }
		d.ax = half(d, S.arm) - 2; d.ay = -S.arm * H; d.wx = half(d, 0.62) * 0.7; d.wy = -H * 0.62; d.wingL = K.clamp(H * 0.42, 30, 44);
		d.armLen = d.arms === 'noodle' ? K.clamp(H * 0.38, 24, 40) : d.arms === 'thick' ? K.clamp(H * 0.26, 18, 28) : d.arms === 'tent' ? K.clamp(H * 0.36, 22, 38) : d.arms === 'claw' ? K.clamp(H * 0.26, 16, 26) : 9;
		d.lift = d.legs === 'bird' ? Math.round(K.clamp(H * 0.24, 16, 30)) : LIFT[d.legs]; d.legSp = Math.min(half(d, 0.03) * 0.62, W * 0.3);
		// A hanging hand stops short of the ground.
		if (d.arms !== 'nub') d.armLen = Math.max(12, Math.min(d.armLen, d.lift - d.ay - 10));
		d.rate = RATE[d.legs]; d.bounce = BOUNCE[d.legs]; d.waddle = WADDLE[d.legs];
		d.tlx = half(d, 0.22) - 3; d.tly = -0.22 * H;
		d.bw = half(d, 0.24) * 0.64;
		// Markings, scattered the same way every time for this monster.
		q = rng(d.spotSeed); d.spots = [];
		if (d.pattern === 'spots') for (n = 0; n < 9; n++) d.spots.push([(q() * 2 - 1) * W * 0.46, -q() * H, 4 + q() * 7]);
		else if (d.pattern === 'specks') for (n = 0; n < 16; n++) d.spots.push([(q() * 2 - 1) * W * 0.44, -q() * H, 1.8 + q() * 1.8]);
		else if (d.pattern === 'cap') for (n = 0; n < 6; n++) d.spots.push([(n - 2.5) * W * 0.16 + (q() - 0.5) * 8, -H * (0.66 + q() * 0.26), 5 + q() * 5]);
		// The picture has to hold the body, whatever sticks out of it, and its arms thrown in the air.
		reach = d.arms === 'noodle' ? d.armLen + 10 : d.arms === 'thick' ? d.armLen + 13 : d.arms === 'tent' ? d.armLen + 8 : d.arms === 'claw' ? d.armLen + 20 : d.arms === 'wing' ? d.wingL + 6 : d.arms === 'nub' ? 12 : 4;
		back = d.tail === 'devil' ? 38 : d.tail === 'dragon' ? 40 : d.tail === 'none' ? 0 : 24;
		rise = Math.max(EXTRA[d.top], d.eyes === 'stalks' ? 40 : 0, reach + 8 - H * (1 - S.arm));
		// A tall monster leans less, so that its top never swings more than thirty units to the side.
		d.lean = K.clamp(30 / (H + rise), 0.1, 0.28);
		m = Math.ceil(W / 2 + Math.max(reach, back) + Math.min(32, (H + rise) * 0.29) + 10); up = Math.ceil(d.lift + H * 1.08 + rise + 12);
		d.box = { w: m * 2, h: up + 9, ox: m, oy: up };
		d.topY = d.lift + H + Math.max(EXTRA[d.top], d.eyes === 'stalks' ? 36 : 0); d.seat = d.lift + H - 5;
		return d;
	}

	// ---- Drawing ----
	function line(g, x0, y0, x1, y1, w, color) {
		g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = w + 5; g.strokeStyle = OUT; g.stroke(); g.lineWidth = w; g.strokeStyle = color; g.stroke();
	}
	function bend(g, x0, y0, cx, cy, x1, y1, w, color) {
		g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.lineWidth = w + 5; g.strokeStyle = OUT; g.stroke(); g.lineWidth = w; g.strokeStyle = color; g.stroke();
	}
	function wavy(g, x0, y0, x1, y1, amp, w, color) {
		var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l * amp, ny = dx / l * amp;
		g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + dx / 3 + nx, y0 + dy / 3 + ny, x0 + dx * 2 / 3 - nx, y0 + dy * 2 / 3 - ny, x1, y1);
		g.lineWidth = w + 5; g.strokeStyle = OUT; g.stroke(); g.lineWidth = w; g.strokeStyle = color; g.stroke();
	}
	function dot(g, x, y, r, color, lw) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = color; g.fill(); if (lw !== 0) { g.lineWidth = lw || 2.5; g.strokeStyle = OUT; g.stroke(); } }
	function oval(g, x, y, rx, ry, rot, color, lw) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = color; g.fill(); if (lw !== 0) { g.lineWidth = lw || 2.5; g.strokeStyle = OUT; g.stroke(); } }
	// A horn, a claw, an ear or a spike: a curved cone from a point, leaning by ang (0 is straight up) and bending by curl.
	function horn(g, x, y, ang, len, w, curl, color) {
		var dx = Math.sin(ang), dy = -Math.cos(ang), px = -dy, py = dx, tx = x + dx * len + px * curl, ty = y + dy * len + py * curl, mx = x + dx * len * 0.55 + px * curl * 0.2, my = y + dy * len * 0.55 + py * curl * 0.2;
		g.beginPath(); g.moveTo(x - px * w / 2, y - py * w / 2); g.quadraticCurveTo(mx - px * w * 0.36, my - py * w * 0.36, tx, ty); g.quadraticCurveTo(mx + px * w * 0.36, my + py * w * 0.36, x + px * w / 2, y + py * w / 2); g.closePath();
		g.fillStyle = color; g.fill(); g.lineWidth = 3; g.strokeStyle = OUT; g.stroke();
	}
	function cookie() {
		return K.sprite('mob:cookie', 56, 56, function (g) {
			var chips = [20, 18, 36, 22, 24, 34, 37, 37, 14, 29, 29, 13], n;
			g.beginPath(); g.arc(28, 28, 22, 0, TAU); g.fillStyle = '#e0a458'; g.fill(); g.lineWidth = 4; g.strokeStyle = OUT; g.stroke();
			g.beginPath(); g.arc(28, 28, 16, 3.5, 5.1); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke();
			for (n = 0; n < chips.length; n += 2) { g.beginPath(); g.arc(chips[n], chips[n + 1], 3.6, 0, TAU); g.fillStyle = '#6b3f1d'; g.fill(); }
		});
	}
	function legs(g, d, q) {
		var k = d.legs, sp = d.legSp, top = -d.lift - 3, s, n, up, fx, x, ph;
		if (k === 'float' || k === 'slide') return;
		if (k === 'pogo') { line(g, 0, top, 0, -8, 11, d.dark); oval(g, 0, -6.5, 17, 7, 0, d.dark); return; }
		if (k === 'tiny') { for (n = 0; n < 4; n++) { x = (n - 1.5) * sp * 0.62; up = q.mv ? Math.max(0, Math.sin(q.ph + n * 1.9)) * 3.5 : 0; line(g, x, top, x, -4 - up, 8, d.dark); } return; }
		if (k === 'tent') { for (n = 0; n < 4; n++) { x = (n - 1.5) * sp * 0.6; ph = q.clock * 2 + n * 1.3 + (q.mv ? q.ph : 0); wavy(g, x, top, x * 1.75 + Math.sin(ph) * 4, -4, (n < 2 ? -1 : 1) * (4 + Math.sin(ph) * 2), 6.5, d.dark); } return; }
		for (s = -1; s <= 1; s += 2) {
			ph = q.ph + (s > 0 ? PI : 0); up = q.air ? 0.5 : q.mv ? Math.max(0, Math.sin(ph)) : 0; fx = s * sp + (q.mv ? Math.cos(ph) * 5 * q.dir : 0);
			if (k === 'bird') {
				shin(g, s * sp * 0.8, top, fx, -4 - up * 8);
			} else if (k === 'stub') { line(g, s * sp * 0.85, top, fx, -7 - up * 6, 10, d.dark); oval(g, fx + s * 1.5, -5.5 - up * 6, 10.5, 5.5, 0, d.dark); }
			else {
				oval(g, fx, -7 - up * 7, 15, 7.5, 0, d.dark);
				for (n = -1; n <= 1; n++) dot(g, fx + n * 8, -2.5 - up * 7 - Math.abs(n) * 1.5, 2.8, '#fff', 1.6);
			}
		}
	}
	// A bird's leg: a thin shin and three toes.
	function shin(g, x0, top, x1, y1) {
		g.beginPath(); g.moveTo(x0, top); g.lineTo(x1, y1); g.moveTo(x1 - 7, y1 + 2.5); g.lineTo(x1, y1); g.lineTo(x1 + 7, y1 + 2.5); g.moveTo(x1, y1); g.lineTo(x1, y1 + 3.5);
		g.lineWidth = 8; g.strokeStyle = OUT; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = '#ffa94d'; g.stroke();
	}
	function tail(g, d, q) {
		var s = -q.dir, x = s * d.tlx, y = d.tly, sw = q.sway * 4, k = d.tail;
		if (k === 'devil') { bend(g, x - s * 3, y, x + s * 20, y + 13, x + s * 29, y - 10 + sw, 3.5, d.dark); horn(g, x + s * 29, y - 6 + sw, s * 0.35, 13, 13, 0, d.dark); }
		else if (k === 'puff') dot(g, x + s * 8, y + 2, 11, d.light);
		else if (k === 'dragon') horn(g, x - s * 5, y + 2, s * 1.7, 37, 24, -s * (9 + sw), d.col);
		else if (k === 'curl') { g.beginPath(); g.arc(x + s * 9, y - 2, 8, 0.6, 0.6 + TAU * 0.8); g.lineWidth = 8.5; g.strokeStyle = OUT; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = d.dark; g.stroke(); }
		else horn(g, x - s * 4, y, s * 1.3, 16, 16, 0, d.col);
	}
	// A bat's wing behind the shoulder: f is how far it is spread.
	function wing(g, d, s, f) {
		var x = s * d.wx, y = d.wy, a = -0.3 + f * 1.0, L = d.wingL, n, px, py, lx, ly, len, ang;
		g.beginPath(); g.moveTo(x, y - 6);
		lx = x + s * Math.cos(a) * L; ly = y - Math.sin(a) * L;
		g.quadraticCurveTo((x + lx) / 2, ly - 7, lx, ly);
		for (n = 1; n <= 2; n++) {
			ang = a - n * 0.56; len = L * (1 - n * 0.2); px = x + s * Math.cos(ang) * len; py = y - Math.sin(ang) * len;
			g.quadraticCurveTo(K.lerp((lx + px) / 2, x, 0.3), K.lerp((ly + py) / 2, y, 0.3), px, py); lx = px; ly = py;
		}
		g.quadraticCurveTo(K.lerp(lx, x, 0.5), ly + 2, x, y + 12); g.closePath();
		g.fillStyle = d.wingCol; g.fill(); g.lineWidth = 3; g.strokeStyle = OUT; g.stroke();
	}
	function headgear(g, d, q) {
		var k = d.top, tx = d.tx, ty = d.ty, cy = d.cy, sw = q.sway, s, n, x, y;
		if (k === 'none') return;
		if (k === 'uni') { horn(g, 0, cy + 7, 0.1, 37, 15, 0, '#ffe8a3'); g.beginPath(); for (n = 1; n <= 3; n++) { g.moveTo(-5 + n * 1.3, cy + 6 - n * 7.5); g.lineTo(5.5 - n * 1.2, cy + 2.5 - n * 7.5); } g.lineWidth = 2; g.strokeStyle = 'rgba(10,14,24,.45)'; g.stroke(); return; }
		if (k === 'spikes') { for (n = 0; n < d.spk.length; n++) horn(g, d.spk[n][0], d.spk[n][1] + 6, d.spk[n][0] / (tx * 2) * 0.5, 17, 15, 0, d.accent); return; }
		if (k === 'tuft') { for (n = -1; n <= 1; n++) bend(g, n * 3, cy + 5, n * 9, cy - 12, n * 13 + sw * 3, cy - 19 - (n ? 0 : 6), 3, d.dark); return; }
		if (k === 'sprout') { bend(g, 0, cy + 5, 2, cy - 8, sw * 3, cy - 17, 3, '#37b24d'); oval(g, -8 + sw * 3, cy - 20, 9, 5, 0.5, '#69db7c'); oval(g, 8 + sw * 3, cy - 22, 9, 5, -0.5, '#69db7c'); return; }
		if (k === 'fin') { horn(g, -q.dir * 2, cy + 7, -q.dir * 0.5, 25, 28, -q.dir * 4, d.accent); return; }
		for (s = -1; s <= 1; s += 2) {
			x = s * tx; y = ty;
			if (k === 'horns') horn(g, x, y + 7, s * 0.3, 27, 16, s * 7, BONE);
			else if (k === 'bull') horn(g, s * (d.sx - 3), d.sy, s * 1.2, 25, 15, -s * 12, BONE);
			else if (k === 'nubs') horn(g, x, y + 6, s * 0.25, 13, 14, 0, BONE);
			else if (k === 'antennae') { bend(g, x * 0.7, y + 5, x * 0.7 + s * 3, y - 16, x * 0.7 + s * 10 + sw * 4, y - 26, 2.6, d.dark); dot(g, x * 0.7 + s * 10 + sw * 4, y - 26, 5.5, d.accent); }
			else if (k === 'catears') { horn(g, x, y + 8, s * 0.38, 23, 25, 0, d.col); horn2(g, x + s * 1, y + 3, s * 0.38, 12, 12, '#ffb3c6'); }
			else if (k === 'longears') { g.save(); g.translate(x * 0.82, y + 7); g.rotate(s * 0.24 + sw * 0.05); oval(g, 0, -23, 9.5, 25, 0, d.col); oval(g, 0, -23, 4.5, 17, 0, d.belly, 0); g.restore(); }
			else if (k === 'roundears') { dot(g, x * 1.08, y + 3, 13.5, d.col); dot(g, x * 1.08, y + 3, 6.5, d.belly, 0); }
			else if (k === 'antlers') {
				x *= 0.8;
				g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x + s * 8, y - 24); g.moveTo(x + s * 3.5, y - 8); g.lineTo(x + s * 18, y - 15); g.moveTo(x + s * 6, y - 16); g.lineTo(x - s * 4, y - 26);
				g.lineWidth = 8.5; g.strokeStyle = OUT; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = BONE; g.stroke();
			}
		}
	}
	// The pink inside of an ear: a horn with no outline.
	function horn2(g, x, y, ang, len, w, color) {
		var dx = Math.sin(ang), dy = -Math.cos(ang), px = -dy, py = dx;
		g.beginPath(); g.moveTo(x - px * w / 2, y - py * w / 2); g.lineTo(x + dx * len, y + dy * len); g.lineTo(x + px * w / 2, y + py * w / 2); g.closePath(); g.fillStyle = color; g.fill();
	}
	function body(g, d) {
		var W = d.W, H = d.H, n, y, sp = d.spots;
		if (!d.grad) { d.grad = g.createLinearGradient(0, -H, 0, 0); d.grad.addColorStop(0, d.light); d.grad.addColorStop(0.45, d.col); d.grad.addColorStop(1, d.deep); }
		g.fillStyle = d.grad; g.fill(d.path);
		g.save(); g.clip(d.path);
		if (d.pattern === 'belly') { g.beginPath(); g.ellipse(d.fx, -H * 0.22, d.bw, H * 0.3, 0, 0, TAU); g.fillStyle = d.belly; g.fill(); }
		else if (d.pattern === 'stripes') { g.lineWidth = Math.max(5, H * 0.07); g.strokeStyle = d.mark; for (n = 0; n < 5; n++) { y = -H * (0.1 + n * 0.21); g.beginPath(); g.moveTo(-W, y); g.quadraticCurveTo(0, y - 12, W, y); g.stroke(); } }
		else if (d.pattern === 'dip') {
			g.beginPath(); g.moveTo(-W, 6); g.lineTo(-W, -H * 0.3);
			for (n = 0; n < 8; n++) g.quadraticCurveTo(-W + (n + 0.5) * W / 4, -H * 0.3 + (n % 2 ? 9 : -9), -W + (n + 1) * W / 4, -H * 0.3);
			g.lineTo(W, 6); g.closePath(); g.fillStyle = d.accent; g.fill();
		} else if (d.pattern === 'cap') { g.fillStyle = '#fff4dc'; g.fillRect(-W, -H * 0.49, W * 2, H); g.fillStyle = 'rgba(16,20,42,.17)'; g.fillRect(-W, -H * 0.49, W * 2, 7); }
		if (sp.length) { g.fillStyle = d.pattern === 'spots' ? d.mark : d.pattern === 'cap' ? '#ffffff' : d.belly; g.beginPath(); for (n = 0; n < sp.length; n++) { g.moveTo(sp[n][0] + sp[n][2], sp[n][1]); g.arc(sp[n][0], sp[n][1], sp[n][2], 0, TAU); } g.fill(); }
		// Light from above on the left.
		g.beginPath(); g.ellipse(d.fx - W * 0.17, -H * 0.8, W * 0.25, H * 0.12, -0.5, 0, TAU); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill();
		g.restore();
		g.lineWidth = 3.5; g.strokeStyle = OUT; g.stroke(d.path);
	}
	// One eye. q.eyes: 0 open, 1 shut, 2 squeezed shut in a smile, 3 wide with fright.
	function eyeball(g, d, e, q) {
		var x = e[0], y = e[1], rx = e[2], ry = e[3], pr, px, py;
		if (e.length > 4) x += q.lx * 2;
		if (q.eyes === 1 || q.eyes === 2) {
			g.beginPath(); g.moveTo(x - rx * 0.85, y + (q.eyes === 2 ? ry * 0.25 : 0)); g.quadraticCurveTo(x, y + (q.eyes === 2 ? -ry * 0.8 : ry * 0.6), x + rx * 0.85, y + (q.eyes === 2 ? ry * 0.25 : 0));
			g.lineWidth = rx < 5 ? 2.4 : 3.2; g.strokeStyle = INK; g.stroke(); return;
		}
		if (rx < 4) { dot(g, x, y, q.eyes === 3 ? rx * 1.3 : rx, INK, 0); dot(g, x - 1.1, y - 1.2, 1.2, '#fff', 0); return; }
		if (q.eyes === 3) { rx *= 1.12; ry *= 1.12; }
		oval(g, x, y, rx, ry, 0, '#ffffff', 2.5);
		pr = Math.min(rx, ry) * (q.eyes === 3 ? 0.28 : d.pupil === 'big' ? 0.68 : 0.5);
		px = x + q.lx * (rx - pr) * 0.72; py = y + q.ly * (ry - pr) * 0.72;
		if (d.pupil === 'slit' && q.eyes !== 3) oval(g, px, py, pr * 0.46, pr * 1.3, 0, INK, 0); else dot(g, px, py, pr, INK, 0);
		dot(g, px - pr * 0.36, py - pr * 0.4, Math.max(1.1, pr * 0.32), '#fff', 0);
		if (d.lids && q.eyes !== 3) {
			g.beginPath(); g.ellipse(x, y, rx + 1.2, ry + 1.2, 0, PI, TAU); g.closePath(); g.fillStyle = d.col; g.fill(); g.lineWidth = 2.5; g.strokeStyle = OUT; g.stroke();
		}
	}
	function brows(g, d, q) {
		var E = d.eyeList, n, e, s, k = q.brow;
		if (!k || E.length < 2 || E[0][2] < 5 || q.eyes === 3) return;
		g.beginPath();
		for (n = 0; n < E.length; n += E.length - 1) {
			e = E[n]; s = n ? 1 : -1;
			if (k === 1) { g.moveTo(e[0] + s * e[2] * 1.1, e[1] - e[3] * 1.5); g.lineTo(e[0] - s * e[2] * 0.55, e[1] - e[3] * 0.82); }
			else { g.moveTo(e[0] + s * e[2] * 1.05, e[1] - e[3] * 0.98); g.lineTo(e[0] - s * e[2] * 0.4, e[1] - e[3] * 1.5); }
		}
		g.lineWidth = 3.6; g.strokeStyle = INK; g.stroke();
	}
	function mouth(g, d, q) {
		var x = d.mx, y = d.my, w = d.mw, o = q.open, k = d.mouth, toothy = k === 'grin' || k === 'zig' || k === 'fangsUp' || k === 'fangsDown' || k === 'tooth', h, n, rx;
		if (k === 'beak') {
			h = w * (0.95 + o * 0.9);
			g.beginPath(); g.moveTo(x - w * 0.62, y - 3); g.lineTo(x + w * 0.62, y - 3); g.lineTo(x, y - 3 + h); g.closePath(); g.fillStyle = '#ffa94d'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = OUT; g.stroke();
			g.beginPath(); g.moveTo(x - w * 0.42, y - 3 + h * 0.36); g.lineTo(x + w * 0.42, y - 3 + h * 0.36); g.lineWidth = o > 0.12 ? 3.5 : 2; g.strokeStyle = o > 0.12 ? '#4a1526' : OUT; g.stroke(); return;
		}
		if (o > 0.12) {
			h = w * (0.3 + 0.7 * o); rx = w * (0.72 + 0.28 * o);
			oval(g, x, y + h * 0.4, rx, h, 0, '#4a1526', 2.5);
			g.save(); g.beginPath(); g.ellipse(x, y + h * 0.4, rx - 1, h - 1, 0, 0, TAU); g.clip();
			oval(g, x, y + h * 1.25, rx * 0.66, h * 0.6, 0, '#ff8fa3', 0);
			if (toothy) { g.beginPath(); for (n = -2; n <= 1; n++) { g.moveTo(x + n * rx * 0.44, y + h * 0.4 - h); g.lineTo(x + (n + 0.5) * rx * 0.44, y + h * 0.4 - h * 0.48); g.lineTo(x + (n + 1) * rx * 0.44, y + h * 0.4 - h); } g.fillStyle = '#fff'; g.fill(); }
			g.restore(); return;
		}
		g.lineWidth = 3; g.strokeStyle = INK;
		if (k === 'smile' || k === 'fangsDown' || k === 'tooth' || k === 'tongue') {
			g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + w * 0.72, x + w, y); g.stroke();
			if (k === 'tooth') { g.beginPath(); g.rect(x - 3.5, y + w * 0.3, 7, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke(); }
			else if (k === 'tongue') oval(g, x + w * 0.32, y + w * 0.52, w * 0.3, w * 0.42, 0, '#ff8fa3', 2);
			else if (k === 'fangsDown') for (n = -1; n <= 1; n += 2) horn(g, x + n * w * 0.5, y + w * 0.22, PI, 9, 7, 0, '#fff');
		} else if (k === 'grin') {
			g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + w * 1.05, x + w, y); g.closePath(); g.fillStyle = '#4a1526'; g.fill();
			g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(x - w, y, w * 2, w * 0.3); g.restore();
			g.lineWidth = 2.6; g.strokeStyle = OUT; g.stroke();
		} else if (k === 'fangsUp') {
			g.beginPath(); g.moveTo(x - w, y + 3); g.quadraticCurveTo(x, y + 6, x + w, y + 3); g.stroke();
			for (n = -1; n <= 1; n += 2) horn(g, x + n * w * 0.55, y + 5, 0, 10, 7.5, 0, '#fff');
		} else if (k === 'o') oval(g, x, y + 3, w * 0.32, w * 0.4, 0, '#4a1526', 2.5);
		else if (k === 'zig') { g.beginPath(); g.moveTo(x - w, y + 1); for (n = 1; n <= 6; n++) g.lineTo(x - w + n * w / 3, y + 1 + (n % 2 ? 5 : 0)); g.stroke(); }
		else if (k === 'cat') { g.beginPath(); g.moveTo(x - w * 0.8, y); g.quadraticCurveTo(x - w * 0.4, y + w * 0.6, x, y); g.quadraticCurveTo(x + w * 0.4, y + w * 0.6, x + w * 0.8, y); g.stroke(); }
		else { g.beginPath(); g.moveTo(x - w * 0.7, y + 3); g.lineTo(x + w * 0.7, y + 3); g.stroke(); }
	}
	// An arm, s is the side (-1 left, 1 right) and a how far it is raised: 0 hangs down, PI points straight up.
	function arm(g, d, s, a) {
		var k = d.arms, x = s * d.ax, y = d.ay, len = d.armLen, ux = s * Math.sin(a), uy = Math.cos(a), ex = x + ux * len, ey = y + uy * len;
		if (k === 'nub') line(g, x - s * 3, y, x + ux * 9, y + uy * 9, 10, d.col);
		else if (k === 'noodle') { bend(g, x - s * 3, y, x + ux * len * 0.5 + s * uy * 7, y + uy * len * 0.5 - s * ux * 7 + 3, ex, ey, 5.5, d.col); dot(g, ex, ey, 6.5, d.light); }
		else if (k === 'thick') { line(g, x - s * 4, y, ex, ey, 13, d.col); dot(g, ex, ey, 9.5, d.light); }
		else if (k === 'tent') wavy(g, x - s * 3, y, ex, ey, s * 8, 7, d.col);
		else if (k === 'claw') { line(g, x - s * 3, y, ex, ey, 6, d.col); horn(g, ex, ey, PI - s * a - 0.55, 14, 9, 4, d.accent); horn(g, ex, ey, PI - s * a + 0.55, 14, 9, -4, d.accent); }
	}

	// ---- Poses: what the body, arms, eyes and mouth are doing this moment ----
	function pose(c, X) {
		var d = c.d, q = Q, a = c.act, t = c.t, clock = X.clock, mv = X.moving(c) && c.y >= 0, ph = c.step * d.rate, br = Math.sin(clock * d.breath + d.ph), fwd = d.side ? 1 : c.dir, age, m;
		q.clock = clock; q.dir = c.dir; q.mv = mv; q.ph = ph; q.air = c.y < 0 && a !== 'ride';
		q.tilt = 0; q.sx = 1 - br * 0.012; q.sy = 1 + br * 0.02; q.aL = q.aR = 0.24 + br * 0.04; q.open = 0; q.eyes = 0; q.lx = d.lookX; q.ly = d.lookY; q.jx = 0; q.brow = d.brow;
		q.wing = 0.2 + br * 0.05; q.cookie = 0; q.nap = 0; q.sway = Math.sin(clock * 2.2 + d.ph);
		if (mv) {
			q.tilt = d.side ? 0 : Math.sin(ph) * d.waddle + (d.legs === 'float' ? c.dir * 0.07 : 0);
			if (d.side) q.sx = 1 + Math.sin(ph * 2) * 0.05;
			q.aL = 0.32 + Math.sin(ph) * 0.42; q.aR = 0.32 - Math.sin(ph) * 0.42; q.lx = fwd * 0.7; q.ly = 0.1; q.wing = 0.5 + Math.sin(ph * 2) * 0.3;
		}
		if (q.air) { q.aL = q.aR = 2.5; q.wing = 0.55 + Math.sin(clock * 24) * 0.4; q.ly = c.vy < 0 ? -0.6 : 0.5; q.open = 0.3; }
		if (a === 'wave') { q.aR = 2.5 + Math.sin(t * 9) * 0.38; q.tilt = Math.sin(t * 9) * 0.04; q.open = 0.3; q.wing = 0.5 + Math.sin(t * 9) * 0.4; }
		else if (a === 'dance') { q.tilt = Math.sin(t * 7) * 0.14; q.aL = 2.2 + Math.sin(t * 7) * 0.5; q.aR = 2.2 - Math.sin(t * 7) * 0.5; q.sy = 1 + Math.sin(t * 14) * 0.045; q.eyes = 2; q.wing = 0.5 + Math.sin(t * 14) * 0.4; }
		else if (a === 'hug' && c.met) { q.tilt = fwd * 0.12; q.aL = q.aR = 1.5; q.eyes = 2; }
		else if (a === 'duel' && c.met) { q.tilt = fwd * d.lean * K.clamp(t / 0.35, 0, 1); q.aL = q.aR = 2; q.brow = 1; q.open = 0.5; }
		else if (a === 'roar') { q.open = K.clamp(t / 0.12, 0, 1) * K.clamp((1.55 - t) / 0.2, 0, 1); q.jx = Math.sin(t * 62) * 2.2; q.aL = q.aR = 2.3; q.sy = 1.05; q.brow = 1; q.tilt = fwd * 0.06; q.wing = 0.9; q.lx = fwd * 0.5; q.ly = 0; }
		else if (a === 'eat') {
			if (t < 1.35) { q.open = Math.abs(Math.sin(t * 7)) * 0.85; q.cookie = 1 - Math.min(3, Math.floor(t * 7 / PI)) / 3; q.aR = 2; }
			else { q.eyes = 2; q.tilt = Math.sin(t * 15) * 0.05; }
		} else if (a === 'giggle') { q.jx = Math.sin(t * 40) * 2; q.open = 0.55 + Math.sin(t * 21) * 0.3; q.eyes = 2; q.aL = q.aR = 0.7; q.tilt = Math.sin(t * 18) * 0.06; }
		else if (a === 'tickle') { q.aL = q.aR = 1.5 + Math.sin(t * 27) * 0.35; q.tilt = fwd * 0.15; q.open = 0.3; q.lx = fwd; }
		else if (a === 'toss') { q.aR = q.aL = 0.4; if (c.dir > 0) q.aR = 2.9 - t * 2; else q.aL = 2.9 - t * 2; q.lx = fwd; q.ly = -0.5; }
		else if (a === 'nap') { q.eyes = 1; q.sy = 1 + Math.sin(clock * 1.3) * 0.035; q.sx = 1 - Math.sin(clock * 1.3) * 0.02; q.tilt = 0.05; q.aL = q.aR = 0.1; q.nap = (clock * 0.42 + d.ph) % 1; }
		else if (a === 'yawn') { q.open = Math.sin(PI * K.clamp(t / 1.4, 0, 1)) * 0.95; q.eyes = 1; q.aL = 2.5; q.sy = 1.03; }
		else if (a === 'ride') { m = d.mount; if (m && X.moving(m)) { q.aL = 2.6 + Math.sin(clock * 12) * 0.2; q.aR = 2.6 - Math.sin(clock * 12) * 0.2; q.eyes = 2; q.open = 0.45; } }
		else if (a === 'fly') { q.eyes = 3; q.open = 0.7; q.aL = q.aR = 2.2; }
		// Talking, waiting for a cookie, blinking, and the fright of a roar.
		age = clock - c.bubbleAt;
		if (age < 1.3 && q.open < 0.1 && a !== 'nap') q.open = Math.abs(Math.sin(age * 13)) * 0.5;
		if (clock < d.expect) { q.open = Math.max(q.open, 0.8); q.ly = -0.8; q.lx = d.expectDir * (d.side ? c.dir : 1); }
		if (!q.eyes && clock > d.blinkAt && clock < d.blinkAt + 0.13) q.eyes = 1;
		if (clock < d.scared) { q.eyes = 3; q.open = Math.max(q.open, 0.35); q.lx = d.scaredDir * (d.side ? c.dir : 1); q.aL = q.aR = 2.2; q.brow = 0; }
		return q;
	}
	function paint(g, c, X) {
		var d = c.d, q = pose(c, X), B = c.box, E = d.eyeList, n, e, r;
		g.translate(B.ox + q.jx, B.oy);
		if (d.side) g.scale(c.dir, 1);
		g.lineJoin = g.lineCap = 'round';
		legs(g, d, q);
		g.translate(0, -d.lift); if (q.tilt) g.rotate(q.tilt);
		g.scale(q.sx * (1 + d.fat * 0.07), q.sy);
		if (d.tail !== 'none') tail(g, d, q);
		if (d.arms === 'wing') { wing(g, d, -1, q.wing); wing(g, d, 1, q.wing); }
		if (d.eyes === 'stalks') for (n = 0; n < E.length; n++) { e = E[n]; bend(g, e[4], e[5], e[4], (e[5] + e[1]) / 2, e[0] + q.lx * 2, e[1] + 6, 5, d.col); }
		headgear(g, d, q);
		body(g, d);
		for (n = 0; n < E.length; n++) eyeball(g, d, E[n], q);
		brows(g, d, q);
		mouth(g, d, q);
		if (d.arms === 'trex') for (n = -1; n <= 1; n += 2) bend(g, d.fx + n * d.ax * 0.45, d.ay, d.fx + n * d.ax * 0.45 + n * 5, d.ay + 5, d.fx + n * d.ax * 0.45 + n * 3 + q.sway, d.ay + 11, 5, d.col);
		else if (d.arms !== 'none' && d.arms !== 'wing') { arm(g, d, -1, q.aL); arm(g, d, 1, q.aR); }
		if (q.cookie > 0) { r = 11 * q.cookie; g.drawImage(cookie(), d.mx - r, d.my + 4 - r, r * 2, r * 2); }
		if (q.nap) dot(g, d.mx + d.mw + 5, d.my - 2, 2.5 + q.nap * 8, 'rgba(190,230,255,.8)', 1.6);
	}

	// ---- Who a chatter's monster is ----
	// What is remembered about a chatter's monster, so that leaving and coming back does not change it.
	function lookOf(c) {
		var key = c.p.key, look = looks[key];
		if (!look) {
			// Two generations: a full table becomes the old one, so nobody seen lately is forgotten when it turns over.
			if (kept >= 2000) { older = looks; looks = Object.create(null); kept = 0; }
			look = looks[key] = older[key] || { seed: Math.floor(K.hash(String(c.p.name).toLowerCase()) * 4294967296), want: {}, pick: -1 }; kept++;
		}
		return look;
	}
	function dress(c, X) {
		var look = lookOf(c), old = c.d || {}, best = null, bestScore = 1e9, n, m, d, o, score;
		if (look.pick < 0) {
			// Of the few monsters this name could be, the one least like anybody already here.
			for (n = 0; n < 5; n++) {
				d = roll(look.seed + n * 7919, look.want); score = n * 0.5;
				for (m = 0; m < X.crowd.length; m++) {
					o = X.crowd[m].d;
					if (X.crowd[m] === c || !o.shape) continue;
					score += (o.shape === d.shape ? 4 : 0) + (o.hue === d.hue ? 3 : 0) + (o.shape === d.shape && o.hue === d.hue ? 8 : 0) + (o.eyes === d.eyes ? 1 : 0) + (o.top === d.top ? 0.5 : 0) + (o.legs === d.legs ? 0.5 : 0);
				}
				if (score < bestScore) { bestScore = score; best = d; look.pick = n; }
			}
		} else best = roll(look.seed + look.pick * 7919, look.want);
		d = build(best);
		// What the monster is in the middle of carries over to its new body.
		d.mount = old.mount || null; d.rider = old.rider || null; d.rideAt = old.rideAt || 0; d.rideEnd = old.rideEnd || 0; d.fromX = old.fromX || 0; d.vx = old.vx || 0;
		d.fat = old.fat || 0; d.fatAt = old.fatAt || 0; d.chomp = old.chomp || 0; d.ate = old.ate !== false; d.scared = old.scared || 0; d.scareAt = old.scareAt || 0; d.scaredDir = old.scaredDir || 0; d.expect = old.expect || 0; d.expectDir = old.expectDir || 0;
		d.blinkAt = X.clock + K.rand(0.5, 4); d.glanceAt = 0; d.lookX = 0; d.lookY = 0; d.madeAt = old.madeAt === undefined ? -9 : old.madeAt;
		c.d = d; c.box = d.box; c.cvAt = -9; c.cvK = 0;
	}
	// The words after !monster: any that name a part are asked for, and the rest of the monster is rolled afresh.
	function remake(c, msg, X) {
		var look = lookOf(c), want = {}, n, w;
		for (n = 1; n < msg.words.length && n < 14; n++) { w = WORDS[msg.words[n]]; if (w) want[w[0]] = w[1]; }
		look.seed = Math.floor(Math.random() * 4294967296); look.want = want; look.pick = -1;
		dress(c, X); c.d.madeAt = X.clock; made++;
		tidy(c);
		K.fx.spark(c.x, c.gy + c.y - c.d.H * c.k * 0.5, '#ffffff', 16, 260, 7, 0.5);
		K.fx.spark(c.x, c.gy + c.y - c.d.H * c.k * 0.5, c.d.col, 12, 200, 6, 0.6);
	}
	// A tip makes the kit draw a character bigger for a while; its mouth and the top of its head move out with it.
	function grown(c) { return c.big > 0 ? 1 + 0.35 * K.clamp(c.big, 0, 1) : 1; }
	function mouthAt(c) { var d = c.d, g = c.k * grown(c); return [c.x + d.mx * g * (d.side ? c.dir : 1), c.gy + c.y + c.oy * c.k + (d.my - d.lift) * g]; }
	// Anyone on the street whose name starts that way, riders included.
	function named(c, name, X) {
		var n, o;
		for (n = 0; name && n < X.crowd.length; n++) { o = X.crowd[n]; if (o !== c && o.act !== 'leave' && o.act !== 'fly' && o.act !== 'enter' && o.p.name.toLowerCase().indexOf(name) === 0) return o; }
		return null;
	}
	function said(list, cmd) { return list.indexOf(' ' + cmd + ' ') >= 0; }
	// Who a command is aimed at: all of what was typed after it if that starts somebody's name, then just its first
	// word, and failing that whoever is nearest.
	function asked(msg) { return [msg.lower.replace(/^S+s*/, '').replace(/^@/, ''), String(msg.arg || '').replace(/^@/, '')]; }
	function other(c, msg, X) { var q = asked(msg); return (q[0] && X.nearest(c, q[0])) || (q[1] && X.nearest(c, q[1])) || X.nearest(c, ''); }

	// ---- Tricks ----
	function feed(c, X) { X.act(c, 'eat', 2.1); c.d.chomp = 0; c.d.ate = false; }
	function roar(c, X) {
		var n, o, gap, m = mouthAt(c);
		X.act(c, 'roar', 1.7); roars++;
		rings.push({ x: m[0], y: m[1], t: 0, k: c.k });
		K.shake(X.st, 4);
		// Everyone nearby jumps, a moment later the further off they are. Anything bigger just looks round.
		for (n = 0; n < X.crowd.length; n++) {
			o = X.crowd[n]; gap = Math.abs(o.x - c.x);
			if (o === c || gap > 330) continue;
			o.d.scaredDir = c.x > o.x ? 1 : -1;
			if (o.d.W * o.d.H > c.d.W * c.d.H * 1.25) { o.d.lookX = o.d.scaredDir; o.d.lookY = 0; o.d.glanceAt = X.clock + 2; }
			else o.d.scareAt = X.clock + 0.12 + gap / 700;
		}
	}
	function toss(c, o, X) {
		var m = mouthAt(c);
		c.dir = o.x > c.x ? 1 : -1;
		X.act(c, 'toss', 0.7);
		if (cookies.length >= 40) return;
		cookies.push({ x: c.x + c.dir * 20 * c.k, y: m[1] - 30 * c.k, to: o, t: 0, dur: 0.85, arc: 80, px: 0, py: 0, mx: o.x, my: o.gy });
		o.d.expect = X.clock + 0.95; o.d.expectDir = -c.dir;
	}
	// Runs to another monster, stopping gap short of it. The other one sees it coming and waits; if it has moved on all
	// the same, the runner goes after it once or twice more before giving up.
	function chase(c, o, X, room, then, tries) {
		var gap = room ? room(c, o) : 0, x = o.x + (c.x < o.x ? -1 : 1) * gap;
		if (X.free(o) && o.y >= 0) { X.rest(o, Math.min(4, Math.abs(x - c.x) / (260 * c.k) + 0.8)); o.d.lookX = (c.x > o.x ? 1 : -1) * (o.d.side ? o.dir : 1); o.d.lookY = 0; o.d.glanceAt = X.clock + 2; }
		X.run(c, x, 260, function (c, X) {
			if (o.gone || o.act === 'leave') X.rest(c, 0.4);
			else if (Math.abs(o.x - c.x) > (room ? room(c, o) : 0) + 60 && (tries || 0) < 2) chase(c, o, X, room, then, (tries || 0) + 1);
			else then(c, X);
		});
	}
	function beside(c, o) { return (c.d.W * c.k + o.d.W * o.k) * 0.4; }
	// Runs to another monster's pile and climbs it.
	function goRide(c, o, X) { chase(c, o, X, null, function (c, X) { climb(c, o, X); }); }
	// Runs up beside another monster and tickles it until it cannot stop laughing.
	function tickle(c, o, X) {
		chase(c, o, X, beside, function (c, X) {
			if (!X.free(o) || Math.abs(o.x - c.x) > 190) { X.rest(c, 0.4); return; }
			c.dir = o.x > c.x ? 1 : -1; X.act(c, 'tickle', 1.9); X.act(o, 'giggle', 2.3); tickles++;
			K.fx.pop(JOY, o.x, o.gy - o.d.topY * o.k - 6, '#ffd43b', 40);
		});
	}
	// How high a stack of monsters stands with this one at the bottom, in its own units.
	function tall(c) {
		var d = c.d, r = d.rider;
		if (!r || r.act !== 'ride' || r.d.mount !== c) return d.topY;
		return Math.max(d.topY, (c.gy + c.y + c.oy * c.k - (r.gy + r.y + r.oy * r.k) + tall(r) * r.k) / c.k);
	}
	// A pile that has outgrown the strip (a new and taller body, a tip) loses whoever is above the limit.
	function tidy(c) {
		var o = c, high = 0, guard = 0, r;
		while (o.act === 'ride' && o.d.mount && guard++ < 4) o = o.d.mount;
		for (guard = 0; o && guard++ < 4; o = r) {
			r = o.d.rider && o.d.rider.d.mount === o && o.d.rider.act === 'ride' ? o.d.rider : null;
			high += (r ? o.d.seat : o.d.topY) * o.k * grown(o);
			if (high > 240 && o.act === 'ride') { hopOff(o); return; }
		}
	}
	// Whoever is on top of the pile that o is part of, or null when c cannot go on it: two riders is a full pile, and
	// the whole thing has to stay inside the strip.
	function perch(c, o) {
		var high = 0, n = 0, guard = 0;
		while (o.act === 'ride' && o.d.mount && guard++ < 4) o = o.d.mount;
		while (o) { if (o === c) return null; high += o.d.seat * o.k * grown(o); if (!o.d.rider || o.d.rider.d.mount !== o) break; o = o.d.rider; n++; }
		return n < 2 && high + c.d.topY * c.k < 232 ? o : null;
	}
	function climb(c, o, X) {
		var top = c.d.rider || o.gone || o.act === 'leave' || o.act === 'fly' || o.act === 'enter' || Math.abs(o.x - c.x) > 190 ? null : perch(c, o);
		if (!top) { X.rest(c, 0.4); return; }
		c.d.mount = top; top.d.rider = c; c.act = 'ride'; c.until = 0; c.t = 0; c.d.rideAt = X.clock; c.d.rideEnd = X.clock + 11; c.d.fromX = c.x; rides++;
		top.d.lookY = -1; top.d.lookX = 0; top.d.glanceAt = X.clock + 1.6;
	}
	function hopOff(c) {
		var d = c.d, m = d.mount;
		if (m && m.d.rider === c) m.d.rider = null;
		d.mount = null; d.vx = (Math.random() < 0.5 ? -1 : 1) * 100;
		c.act = 'jump'; c.until = 0; c.vy = -320; if (c.y >= 0) c.y = -1;
	}
	function riding(c, X) {
		var d = c.d, m = d.mount, u, ty;
		if (!m || m.gone || m.d.rider !== c || m.act === 'leave' || m.act === 'fly' || (m.act !== 'ride' && m.y < -40) || X.clock > d.rideEnd) { hopOff(c); return; }
		ty = m.gy + m.y + m.oy * m.k - m.d.seat * m.k * grown(m) - c.gy;
		u = K.clamp((X.clock - d.rideAt) / 0.45, 0, 1);
		c.x = u < 1 ? K.lerp(d.fromX, m.x, K.ease(u)) : m.x;
		c.y = Math.min(-0.01, K.lerp(0, ty, K.ease(u)) - Math.sin(u * PI) * 46); c.vy = 0;
		if (u >= 1) c.dir = m.dir;
	}
	function drawRings(ctx) {
		var n, r, i, a, rad;
		ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff';
		for (n = 0; n < rings.length; n++) {
			r = rings[n];
			for (i = 0; i < 3; i++) {
				a = r.t - i * 0.13; if (a <= 0 || a > 0.75) continue;
				rad = (34 + a * 290) * r.k; ctx.globalAlpha = (1 - a / 0.75) * 0.85; ctx.lineWidth = 5 * r.k;
				ctx.beginPath(); ctx.arc(r.x, r.y, rad, -0.5, 0.5); ctx.stroke();
				ctx.beginPath(); ctx.arc(r.x, r.y, rad, PI - 0.5, PI + 0.5); ctx.stroke();
			}
		}
		ctx.globalAlpha = 1;
	}

	window.SSNMonsterMob = window.SSNCrowd.run({
		max: 22, room: 92, gap: 46, heart: 150, windup: 0.45, budget: 3,
		alias: { hi: 'wave', hello: 'wave', boogie: 'dance', wiggle: 'dance', cuddle: 'hug', bonk: 'duel', fight: 'duel', headbutt: 'duel', hop: 'jump' },
		demo: ['!roar', '!cookie', '!feed', '!tickle', '!ride', '!ride', '!jump', '!wave', '!dance', '!hug', '!bonk', '!monster', '!nap', '!feed', '!tickle'],
		box: { w: 240, h: 230, ox: 120, oy: 220 },
		top: tall,
		shadow: function (c) { return c.d.W * (c.d.legs === 'float' ? 0.34 : 0.44); },
		join: function (c, msg, X) {
			dress(c, X);
			// A first message of "!monster green fuzzy" is an order, not just a hello.
			if (msg && msg.text.charAt(0) === '!' && said(' monster reroll mutate morph new ', msg.cmd) && msg.words.length > 1) remake(c, msg, X);
		},
		command: function (c, cmd, msg, X) {
			var d = c.d, q = asked(msg), o, n, best, gap;
			if (said(' monster reroll mutate morph new ', cmd)) { if (X.clock - d.madeAt > 1.5) remake(c, msg, X); return true; }
			if (c.act === 'ride') { if (said(' jump off down ride hop stack ', cmd)) hopOff(c); return true; }
			// Nobody jumps with a passenger on their head.
			if (d.rider && said(' jump hop ', cmd)) return true;
			if (c.act === 'nap') X.rest(c, 0.3);
			if (said(' roar rawr growl scare boo ', cmd)) { if (X.free(c) && c.y >= 0) roar(c, X); return true; }
			if (said(' cookie eat snack nom munch ', cmd)) { if (X.free(c)) feed(c, X); return true; }
			if (said(' feed share treat give ', cmd)) { if (X.free(c)) { o = other(c, msg, X); if (o) toss(c, o, X); else feed(c, X); } return true; }
			if (said(' tickle poke ', cmd)) { if (X.free(c) && c.y >= 0 && (o = other(c, msg, X))) tickle(c, o, X); return true; }
			if (said(' ride stack climb piggyback ', cmd)) {
				if (X.free(c) && c.y >= 0 && !d.rider) {
					// The named monster if its pile has room, or else the nearest pile that has.
					o = named(c, q[0], X) || named(c, q[1], X);
					if (!o || !perch(c, o)) for (o = null, best = 1e9, n = 0; n < X.crowd.length; n++) { gap = Math.abs(X.crowd[n].x - c.x); if (X.crowd[n] !== c && X.free(X.crowd[n]) && gap < best && perch(c, X.crowd[n])) { best = gap; o = X.crowd[n]; } }
					if (o) goRide(c, o, X);
				}
				return true;
			}
			if (said(' nap sleep snooze ', cmd)) { if (X.free(c) && c.y >= 0) X.act(c, 'nap', 9); return true; }
			return false;
		},
		chat: function (c, msg, X) { if (c.act === 'nap') X.rest(c, 0.3); else if (c.y >= 0 && X.free(c) && !c.d.rider) c.vy = -240; },
		// A tip rains cookies on everyone nearby, and the tipper dances.
		tip: function (c, msg, X) {
			var list = X.crowd.filter(function (o) { return o !== c && X.free(o); }).sort(function (a, b) { return Math.abs(a.x - c.x) - Math.abs(b.x - c.x); }).slice(0, 9), n;
			K.fx.burst(c.x, c.gy - 150, '#ffd43b', 26, 420);
			for (n = 0; n < list.length && cookies.length < 40; n++) { cookies.push({ x: list[n].x + K.rand(-30, 30), y: -30, to: list[n], t: -0.25 - n * 0.14, dur: 0.75, arc: 0, px: 0, py: 0, mx: list[n].x, my: list[n].gy }); list[n].d.expect = X.clock + 1.1 + n * 0.14; list[n].d.expectDir = 0; }
			tidy(c);
			if (X.free(c) && c.y >= 0) { c.act = 'dance'; c.t = 0; }
		},
		land: function (c) { c.d.vx = 0; K.fx.spark(c.x, c.gy, '#ffffff', 6, 150, 4, 0.35); },
		gone: function (c) { var d = c.d; c.gone = true; if (d.mount && d.mount.d.rider === c) d.mount.d.rider = null; d.mount = null; d.rider = null; },
		step: function (c, dt, X) {
			var d = c.d, mv = X.moving(c) && c.y >= 0, o, n, m;
			// Eyes wander, sometimes to a neighbour, and blink.
			if (X.clock > d.glanceAt) {
				d.glanceAt = X.clock + K.rand(1.2, 4.2); o = Math.random() < 0.4 ? X.nearest(c, '') : null;
				if (o) { d.lookX = K.clamp((o.x - c.x) / 160, -1, 1) * (d.side ? c.dir : 1); d.lookY = 0; } else { d.lookX = K.rand(-1, 1); d.lookY = K.rand(-0.35, 0.45); }
			}
			if (X.clock > d.blinkAt + 0.3) d.blinkAt = X.clock + K.rand(1.6, 6);
			// Floaters hover, walkers bob with each step and one-legged monsters hop: the picture is moved, not repainted.
			if (d.legs === 'float') c.oy = -3 - Math.sin(X.clock * 2.1 + d.ph) * 4;
			else c.oy = mv ? -Math.abs(Math.sin(c.step * d.rate)) * d.bounce : K.approach(c.oy, 0, 14, dt);
			if (d.scareAt && X.clock >= d.scareAt) { d.scareAt = 0; d.scared = X.clock + 1; if (X.free(c) && c.y >= 0 && !d.rider) c.vy = -260; }
			if (c.act === 'ride') riding(c, X);
			else if (d.mount) { if (d.mount.d.rider === c) d.mount.d.rider = null; d.mount = null; }
			if (c.act !== 'ride' && d.vx) { if (c.y < 0) c.x = K.clamp(c.x + d.vx * dt, 40, X.st.W - 40); else d.vx = 0; }
			if (c.act === 'eat') {
				n = Math.min(3, Math.floor(c.t * 7 / PI));
				if (n !== d.chomp) { d.chomp = n; m = mouthAt(c); K.fx.spark(m[0], m[1] + 6 * c.k, '#e0a458', 5, 120, 3.5, 0.45); }
				if (n >= 3 && !d.ate) { d.ate = true; eaten++; d.fat = Math.min(3, d.fat + 1); d.fatAt = X.clock; }
			}
			// A full stomach shows for a while.
			if (d.fat > 0 && X.clock - d.fatAt > 25) { d.fat--; d.fatAt = X.clock; }
			if (c.act === 'idle' && c.t > 1 && c.y >= 0 && !d.rider && Math.random() < dt * 0.03) X.act(c, 'yawn', 1.5);
		},
		tick: function (dt, X) {
			var n, k, o, m, u, c, roll;
			// A quiet street makes its own fun: now and then a monster shares a cookie with a neighbour, tickles one or
			// climbs on its head.
			if (!K.demo && X.clock > play) {
				play = X.clock + K.rand(14, 26);
				c = X.crowd.length > 1 ? K.pick(X.crowd) : null; o = c && c.act === 'idle' && c.y >= 0 ? X.nearest(c, '') : null;
				if (o && Math.abs(o.x - c.x) < 340) { roll = Math.random(); if (roll < 0.5) toss(c, o, X); else if (roll < 0.8) tickle(c, o, X); else if (!c.d.rider && perch(c, o)) goRide(c, o, X); }
			}
			for (n = rings.length - 1; n >= 0; n--) { rings[n].t += dt; if (rings[n].t > 1.1) rings.splice(n, 1); }
			for (n = cookies.length - 1; n >= 0; n--) {
				k = cookies[n]; o = k.to; k.t += dt;
				if (k.t < 0) continue;
				// It homes on the mouth it was thrown to; if that monster has gone, it lands where the mouth last was.
				if (!o.gone) { m = mouthAt(o); k.mx = m[0]; k.my = m[1]; }
				u = K.clamp(k.t / k.dur, 0, 1);
				k.px = K.lerp(k.x, k.mx, u); k.py = K.lerp(k.y, k.my, u) - Math.sin(u * PI) * k.arc;
				if (u >= 1) {
					cookies.splice(n, 1);
					if (!o.gone && X.free(o)) feed(o, X); else K.fx.spark(k.px, k.py, '#e0a458', 7, 150, 4, 0.5);
				}
			}
		},
		resize: function (scale, X) {
			var n;
			for (n = 0; n < rings.length; n++) rings[n].x *= scale;
			for (n = 0; n < cookies.length; n++) { cookies[n].x *= scale; cookies[n].mx *= scale; }
			for (n = 0; n < X.crowd.length; n++) X.crowd[n].d.fromX *= scale;
		},
		over: function (ctx) {
			var n, k, s = cookie();
			if (rings.length) drawRings(ctx);
			for (n = 0; n < cookies.length; n++) {
				k = cookies[n]; if (k.t < 0) continue;
				ctx.save(); ctx.translate(k.px, k.py); ctx.rotate(k.t * 7); ctx.drawImage(s, -13, -13, 26, 26); ctx.restore();
			}
		},
		hz: function (c, X) {
			var d = c.d, a = c.act;
			if (X.clock > d.blinkAt && X.clock < d.blinkAt + 0.2) return 20;
			if (X.moving(c) || a === 'dance' || a === 'wave' || a === 'roar' || a === 'eat' || a === 'giggle' || a === 'tickle' || a === 'yawn' || a === 'toss') return 14;
			if (X.clock - c.bubbleAt < 1.4 || X.clock < d.scared || X.clock < d.expect || (c.y < 0 && a !== 'ride')) return 12;
			if (a === 'hug' || a === 'duel' || a === 'ride') return 10;
			if (a === 'nap' || d.arms === 'tent' || d.legs === 'tent') return 6;
			return c.t < 0.5 ? 12 : 4;
		},
		paint: paint,
		state: function (X) {
			return {
				shapes: X.crowd.map(function (c) { return c.d.shape; }),
				looks: X.crowd.map(function (c) { var d = c.d; return [d.shape, COLORS[d.hue * 2], d.fur ? 'fur' : 'skin', d.pattern, d.eyes, d.mouth, d.top, d.arms, d.legs, d.tail].join(' '); }),
				riding: X.crowd.filter(function (c) { return c.act === 'ride'; }).length,
				roars: roars, eaten: eaten, rides: rides, tickles: tickles, made: made, cookies: cookies.length
			};
		}
	});
})();
