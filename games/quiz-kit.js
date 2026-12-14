/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Quiz kit: the show behind Clue Drop, Sneak Peek, Emoji Charades and Quiz Night. Chat types the answer. The first three
// right answers take the prize in order, and the prize shrinks as the clues come out. A top ten is shown between rounds.
// quiz-view.js draws it. Rounds come from quiz-clues.js, quiz-emoji.js and quiz-flags.js, from the page address
// (&custom=Pizza|Italian|Round and cheesy;Taco|Folded|Crunchy shell) or from a host's own file (&questions=https://...).
(function () {
	'use strict';
	var QZ = window.SSNQuiz = window.SSNQuiz || {}, K = window.SSNArcade, C = String.fromCharCode;
	QZ.EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
	// Topic: the word on the chip, its colour and its picture (an emoji code point).
	var TOPICS = {
		animals: ['Animals', '#37b24d', '1F43E'], food: ['Food', '#f76707', '1F354'], places: ['Places', '#1c7ed6', '1F30D'], science: ['Science', '#0ca678', '1F52C'],
		space: ['Space', '#7048e8', '1F680'], history: ['History', '#b0803a', '1F3FA'], movies: ['Movies', '#e03131', '1F3AC'], music: ['Music', '#d6336c', '1F3B5'],
		games: ['Games', '#9c36b5', '1F3AE'], sports: ['Sports', '#e8890c', '26BD'], tech: ['Tech', '#1098ad', '1F4BB'], everyday: ['Everyday', '#4c6ef5', '1F4A1'],
		phrases: ['Sayings', '#f08c00', '1F4AC'], words: ['Word Mash', '#5c940d', '1F9E9'], flags: ['Flags', '#c2255c', '1F6A9']
	};
	var LEVELS = { easy: 1, medium: 2, hard: 3, '1': 1, '2': 2, '3': 3 };

	// ---- Text: how an answer is compared with what chat types ----
	var MARKS = new RegExp('[' + C(0x300) + '-' + C(0x36F) + ']', 'g'), JUNK = new RegExp('[^a-z0-9' + C(0xC0) + '-' + C(0xFFFF) + ']+', 'g'), QUOTES = new RegExp("['`." + C(0x2019) + ']', 'g'), LETTER;
	var PUNCT = null;
	try { PUNCT = new RegExp('[\\p{P}\\p{S}\\s]+', 'gu'); } catch (_) {}
	try { LETTER = new RegExp('[\\p{L}\\p{N}]', 'u'); }
	catch (_) { LETTER = new RegExp('[0-9A-Za-z' + C(0xAA) + '-' + C(0x24F) + C(0x370) + '-' + C(0x3FF) + C(0x400) + '-' + C(0x52F) + ']'); }
	// Lower case, accents folded, punctuation dropped, "and" for "&", and no leading article.
	function norm(text) {
		var s = String(text == null ? '' : text).toLowerCase();
		if (s.normalize) s = s.normalize('NFD').replace(MARKS, '').normalize('NFC');
		s = s.replace(/&/g, ' and ').replace(QUOTES, '').replace(JUNK, ' ');
		if (PUNCT) s = s.replace(PUNCT, ' ');
		return s.trim().replace(/^(the|a|an) (?=.)/, '');
	}
	function squash(s) { return s.replace(/ /g, ''); }
	// Edit distance with swapped neighbours counted once; gives up past max.
	function distance(a, b, max) {
		var la = a.length, lb = b.length, prev = [], prev2 = null, row, i, j, cost, best;
		if (Math.abs(la - lb) > max) return max + 1;
		for (j = 0; j <= lb; j++) prev[j] = j;
		for (i = 1; i <= la; i++) {
			row = [i]; best = i;
			for (j = 1; j <= lb; j++) {
				cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
				row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
				if (prev2 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) row[j] = Math.min(row[j], prev2[j - 2] + 1);
				if (row[j] < best) best = row[j];
			}
			if (best > max) return max + 1;
			prev2 = prev; prev = row;
		}
		return prev[lb];
	}
	// 2: right. 1: close enough to say so. 0: no. known holds every answer in play, so a slip of the keys is forgiven but
	// naming a different answer (Austria for Australia) is not.
	function judge(text, e, known) {
		var g = norm(text), gs, words, n, t, ts, slack, d, close = 0, other;
		if (!g || g.length > 240) return 0;
		gs = squash(g); words = g.split(' ').length;
		other = !!(known && known[gs]);
		for (n = 0; n < e.targets.length; n++) {
			ts = e.squashed[n];
			if (g === e.targets[n] || gs === ts) return 2;
			if (!other && ts.length >= 4 && (gs === ts + 's' || gs + 's' === ts || gs === ts + 'es')) return 2;
		}
		for (n = 0; n < e.targets.length; n++) {
			t = e.targets[n]; ts = e.squashed[n];
			if (!other && (ts.length >= 4 || (ts.length === 3 && words <= 3)) && words <= t.split(' ').length + 4 && (' ' + g + ' ').indexOf(' ' + t + ' ') >= 0 && !longer(g, t, known)) return 2;
			if (ts.length < 5 || /^[0-9]+$/.test(ts)) continue;
			slack = ts.length >= 9 ? 2 : 1;
			d = distance(gs, ts, slack + 1);
			if (d <= slack && !other) return 2;
			if (d <= slack + 1) close = 1;
		}
		return close;
	}
	// Whether the guess names a longer answer in play that has this one inside it: "north korea" is not "korea".
	function longer(g, t, known) {
		var pad = ' ' + g + ' ', k, v;
		for (k in known) {
			v = known[k];
			if (typeof v === 'string' && v.length > t.length && (' ' + v + ' ').indexOf(' ' + t + ' ') >= 0 && pad.indexOf(' ' + v + ' ') >= 0) return true;
		}
		return false;
	}
	function tidy(text, max) { return Array.from(String(text == null ? '' : text).replace(/[\x00-\x1F\x7F\s]+/g, ' ').trim()).slice(0, max).join('').trim(); }
	// The answer as a row of cells. Letters and digits are hidden; punctuation is shown from the start.
	function cellsOf(answer) {
		var chars = Array.from(answer), cells = [], word = 0, n, c;
		for (n = 0; n < chars.length; n++) {
			c = chars[n];
			if (c === ' ') { word++; continue; }
			cells.push({ ch: c.toUpperCase(), hide: LETTER.test(c), word: word, shown: false, at: 0, late: false });
		}
		return cells;
	}
	function shuffle(a) { for (var i = a.length - 1, j, t; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

	// ---- Emoji ----
	// 'HEX' or 'HEX+HEX' (or with spaces) to the character itself.
	function glyph(hex) {
		var cps = String(hex || '').split(/[+ ]+/).map(function (h) { return parseInt(h, 16); });
		if (!cps.length || cps.some(function (c) { return !(c > 0x20 && c <= 0x10FFFF); })) return '';
		try { return String.fromCodePoint.apply(null, cps); } catch (_) { return ''; }
	}
	// A typed string of emoji as separate pictures: joiners, variation selectors, skin tones and flag pairs stay with their emoji.
	function clusters(text) {
		var out = [], cps = Array.from(String(text)), n, cp, join = false, pair = false;
		for (n = 0; n < cps.length; n++) {
			cp = cps[n].codePointAt(0);
			if (cp <= 0x20) { join = false; pair = false; continue; }
			if (out.length && (join || cp === 0xFE0F || cp === 0x200D || cp === 0x20E3 || (cp >= 0x1F3FB && cp <= 0x1F3FF) || (cp >= 0xE0020 && cp <= 0xE007F) || (pair && cp >= 0x1F1E6 && cp <= 0x1F1FF))) { out[out.length - 1] += cps[n]; pair = false; }
			else { out.push(cps[n]); pair = cp >= 0x1F1E6 && cp <= 0x1F1FF; }
			join = cp === 0x200D;
		}
		return out;
	}
	// Whether this machine can draw the emoji in colour. A missing one comes out as a box in the text colour, so it is
	// drawn in pure red and anything that is not red proves a real picture.
	var probe = null, drawable = Object.create(null), FANCY = new RegExp('[^' + C(0) + '-' + C(0x1FFF) + ']');
	function emojiOK(str) {
		var d, n;
		if (drawable[str] !== undefined) return drawable[str];
		if (!FANCY.test(str)) return (drawable[str] = true);
		if (!probe) {
			probe = document.createElement('canvas'); probe.width = probe.height = 36; probe = probe.getContext('2d');
			probe.textAlign = 'center'; probe.textBaseline = 'middle'; probe.font = '24px ' + QZ.EMOJI_FONT; probe.fillStyle = '#ff0000';
		}
		probe.clearRect(0, 0, 36, 36); probe.fillText(str, 18, 19);
		try { d = probe.getImageData(0, 0, 36, 36).data; } catch (_) { return (drawable[str] = true); }
		for (n = 0; n < d.length; n += 4) if (d[n + 3] > 96 && (d[n] < 200 || d[n + 1] > 70 || d[n + 2] > 70)) return (drawable[str] = true);
		return (drawable[str] = false);
	}
	function topicOf(id) {
		var t = Object.prototype.hasOwnProperty.call(TOPICS, id) ? TOPICS[id] : null, name = t ? t[0] : tidy(id, 16) || 'Quiz';
		return { id: id, name: name, color: t ? t[1] : '#4c6ef5', icon: t ? glyph(t[2]) : glyph('2753') };
	}

	// ---- Rounds: where they come from ----
	function entry(kind, topic, level, answer, also) {
		var targets;
		answer = tidy(answer, 40);
		targets = [norm(answer)].concat((Array.isArray(also) ? also : []).slice(0, 12).map(function (a) { return typeof a === 'string' ? norm(a.slice(0, 80)) : ''; }));
		targets = targets.filter(function (t, i) { return t && targets.indexOf(t) === i; });
		if (!answer || !targets.length || !cellsOf(answer).some(function (c) { return c.hide; })) return null;
		return { kind: kind, topic: typeof topic === 'string' ? topic.toLowerCase() : '', level: level >= 1 && level <= 3 ? Math.round(level) : 2, answer: answer, targets: targets, squashed: targets.map(squash), clues: null, pic: null, emoji: null, img: null, dead: false, used: false };
	}
	function builtIn(kinds) {
		var out = [];
		function want(k) { return kinds.indexOf(k) >= 0; }
		if (want('clue')) (window.SSNQuizClues || []).forEach(function (r) {
			var e = Array.isArray(r) && Array.isArray(r[4]) ? entry('clue', r[0], r[1], r[2], r[3]) : null;
			if (!e) return;
			e.clues = r[4].filter(function (c) { return typeof c === 'string'; }).map(function (c) { return tidy(c, 80); }).filter(Boolean).slice(0, 6);
			if (e.clues.length) out.push(e);
		});
		if (want('pic')) {
			(window.SSNQuizPics || []).forEach(function (r) {
				var e = Array.isArray(r) ? entry('pic', r[0], r[1], r[2], r[3]) : null, s = e ? glyph(r[4]) : '';
				if (s) { e.pic = { type: 'emoji', str: s, ratio: 1 }; out.push(e); }
			});
			((window.SSNFlags || {}).list || []).forEach(function (f) {
				var e = f && typeof f.id === 'string' ? entry('pic', 'flags', f.level, f.name, f.also) : null;
				if (e) { e.pic = { type: 'flag', id: f.id, ratio: f.ratio > 0.4 && f.ratio < 3 ? f.ratio : 1.5 }; out.push(e); }
			});
		}
		if (want('emoji')) (window.SSNQuizRiddles || []).forEach(function (r) {
			var e = Array.isArray(r) ? entry('emoji', r[0], r[1], r[2], r[3]) : null, list = e ? String(r[4]).split(' ').map(glyph).filter(Boolean) : [];
			if (list.length && list.length <= 6) { e.emoji = list; out.push(e); }
		});
		return out;
	}
	// One of the host's own rounds: { answer, also, clues, image, emoji, topic, level }. A picture wins over emoji, emoji over clues.
	function fromObject(o) {
		var e, clues, list, topic, level;
		if (!o || typeof o !== 'object' || typeof o.answer !== 'string' || o.answer.length > 400) return null;
		topic = typeof o.topic === 'string' ? tidy(o.topic.slice(0, 200), 16) : ''; level = LEVELS[String(o.level).toLowerCase()] || 2;
		if (typeof o.image === 'string' && /^https:\/\//i.test(o.image) && o.image.length <= 2000) {
			e = entry('pic', topic, level, o.answer, o.also);
			if (e) e.pic = { type: 'url', src: o.image, ratio: 1.5 };
			return e;
		}
		if (typeof o.emoji === 'string' && o.emoji.trim()) {
			list = clusters(o.emoji.slice(0, 120)).slice(0, 6);
			e = list.length ? entry('emoji', topic, level, o.answer, o.also) : null;
			if (e) e.emoji = list;
			return e;
		}
		clues = (Array.isArray(o.clues) ? o.clues : []).filter(function (c) { return typeof c === 'string'; }).map(function (c) { return tidy(c.slice(0, 400), 80); }).filter(Boolean).slice(0, 6);
		e = clues.length ? entry('clue', topic, level, o.answer, o.also) : null;
		if (e) e.clues = clues;
		return e;
	}
	function clean(data) {
		var out = [], n, e;
		if (!Array.isArray(data)) return out;
		for (n = 0; n < data.length && n < 5000 && out.length < 500; n++) { e = fromObject(data[n]); if (e) out.push(e); }
		return out;
	}
	// Rounds typed into the page address. ";" between rounds, "|" between the parts of one: the answer first (with "=" before
	// any other spelling to accept, and an optional "topic:" in front), then clues, a row of emoji, or a picture address.
	function inline(raw) {
		var out = [];
		String(raw || '').slice(0, 20000).split(';').forEach(function (item) {
			var parts = item.split('|').map(function (v) { return v.trim(); }).filter(Boolean), head, m, names, o;
			if (parts.length < 2 || out.length >= 300) return;
			head = parts.shift(); m = /^([^:=]{2,16}):\s*(.+)$/.exec(head);
			names = (m ? m[2] : head).split('=').map(function (v) { return v.trim(); });
			o = { topic: m ? m[1] : '', answer: names.shift(), also: names, clues: [], emoji: '' };
			parts.forEach(function (v) { if (/^https:\/\//i.test(v)) o.image = v; else if (!LETTER.test(v)) o.emoji += ' ' + v; else o.clues.push(v); });
			o = fromObject(o);
			if (o) out.push(o);
		});
		return out;
	}
	function load(url, done) {
		var ctl = window.AbortController ? new AbortController() : null, finished = false, timer;
		function finish(list) { if (finished) return; finished = true; clearTimeout(timer); done(list); }
		timer = setTimeout(function () { finish([]); if (ctl) ctl.abort(); }, 6000);
		try {
			fetch(url, { signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
				.then(function (r) { if (!r.ok || +r.headers.get('content-length') > 600000) throw new Error('status'); return r.text(); })
				.then(function (text) { if (text.length > 600000) throw new Error('size'); finish(clean(JSON.parse(text))); })
				.catch(function () { finish([]); });
		} catch (_) { finish([]); }
	}

	QZ.norm = norm; QZ.judge = judge; QZ.topics = TOPICS;

	// ---- The show ----
	// cfg.kinds: the kinds of round this page plays ('clue', 'pic', 'emoji'). Returns the read-only state hook.
	QZ.run = function (cfg) {
		var st = K.stage(), params = K.params;
		var ROUNDS = Math.round(K.num('rounds', K.demo ? 4 : 8, 2, 30)), TIME = K.num('time', 0, 5, 180), GRACE = K.num('grace', K.demo ? 3 : 6, 0, 30);
		var EVERY = Math.round(K.num('board', 1, 0, 30)), HINTS = params.get('letters') !== '0', LEVEL = LEVELS[K.word('level', '')] || 0;
		var SECS = K.demo ? { clue: 12, pic: 10, emoji: 9 } : { clue: 40, pic: 30, emoji: 28 }, SHARE = [1, 0.6, 0.3];
		var T = { CARD: K.demo ? 1.7 : 2, CLOSE: K.demo ? 3.9 : 5.2, BOARD: K.demo ? 5 : 7.2, FINAL: K.demo ? 11.5 : 16, POD: K.demo ? 6 : 8.5 };
		var S = { phase: 'load', t: 0, clock: 0, number: 0, rounds: ROUNDS, cur: null, board: null, podium: null, quiet: 0, scores: {}, count: 0 };
		var pool = [], known = Object.create(null), kinds = [], order = [], lastTopic = '', prev = [], script = [], seq = 0, V;
		if (params.has('chroma')) document.body.classList.add('chroma');

		function setPool(list) {
			var want = (params.get('topic') || params.get('pack') || '').toLowerCase().split(',').map(function (v) { return v.trim(); }).filter(Boolean), some;
			if (want.length) { some = list.filter(function (e) { return want.indexOf(e.topic) >= 0; }); if (some.length) list = some; }
			if (LEVEL) { some = list.filter(function (e) { return e.level === LEVEL; }); if (some.length) list = some; }
			pool = list; known = Object.create(null); kinds = [];
			pool.forEach(function (e) { e.squashed.forEach(function (s, n) { known[s] = e.targets[n]; }); if (kinds.indexOf(e.kind) < 0) kinds.push(e.kind); });
		}
		function usable(e) {
			var n;
			if (e.kind === 'emoji') for (n = 0; n < e.emoji.length; n++) if (!emojiOK(e.emoji[n])) return false;
			return !(e.kind === 'pic' && e.pic.type === 'emoji' && !emojiOK(e.pic.str));
		}
		// The next round of a kind: the wanted level where there is one, a topic other than the last, and nothing twice until all are used.
		function choose(kind, level) {
			var tries, live, list, groups, names, e, n, reset = false;
			for (tries = 0; tries < pool.length + 2; tries++) {
				live = pool.filter(function (x) { return x.kind === kind && !x.used && !x.dead; });
				if (!live.length) {
					if (reset) return null;
					reset = true;
					for (n = 0; n < pool.length; n++) if (pool[n].kind === kind) pool[n].used = false;
					continue;
				}
				list = live.filter(function (x) { return x.level === level; });
				if (!list.length) list = live.filter(function (x) { return Math.abs(x.level - level) === 1; });
				if (!list.length) list = live;
				groups = Object.create(null);
				list.forEach(function (x) { (groups[x.topic] = groups[x.topic] || []).push(x); });
				names = Object.keys(groups);
				if (names.length > 1) names = names.filter(function (t) { return t !== lastTopic; });
				e = K.pick(groups[K.pick(names)]);
				if (usable(e)) return e;
				e.dead = true;
			}
			return null;
		}
		// 500 falling to 100 in even steps: one step per clue in a clue round, five steps across the clock otherwise.
		function stageFor(cur, progress) { return Math.min(cur.steps - 1, Math.floor(progress * cur.steps)); }
		function prize(cur, stage = cur.stage) { return Math.round((500 - 400 * stage / (cur.steps - 1)) / 10) * 10 * cur.mult; }
		function tick(cur, now) {
			var p = cur.p = K.clamp((now - cur.start) / (cur.secs * 1000), 0, 1), stage = stageFor(cur, p);
			if (stage !== cur.stage) { cur.stage = stage; cur.stageAt = S.clock; }
			return p;
		}
		function rest() {
			S.scores = {}; S.count = 0; S.number = 0; S.cur = null; S.board = null; S.podium = null; prev = []; script.length = 0;
			S.phase = 'idle'; S.t = 0;
			V.idle();
		}
		function newGame() {
			S.scores = {}; S.count = 0; S.number = 0; S.quiet = 0; S.board = null; S.podium = null; prev = [];
			// A picture that would not load last game gets another chance in this one.
			pool.forEach(function (e) { if (e.pic && e.pic.type === 'url') e.dead = false; });
			order = shuffle(kinds.slice());
			startRound();
		}
		function startRound() {
			var level, e = null, tries, kind, cells, hide, max, n, secs, cur, step;
			S.number++;
			level = LEVEL || (function (f) { return f < 0.4 ? 1 : f < 0.78 ? 2 : 3; })((S.number - 1) / Math.max(1, ROUNDS - 1));
			for (tries = 0; tries < order.length && !e; tries++) { kind = order[(S.number - 1 + tries) % order.length]; e = choose(kind, level); }
			if (!e) { rest(); return; }
			e.used = true; lastTopic = e.topic;
			cells = cellsOf(e.answer); hide = [];
			for (n = 0; n < cells.length; n++) if (cells[n].hide) hide.push(n); else cells[n].shown = true;
			max = !HINTS || hide.length < 3 ? 0 : Math.min(6, Math.max(1, Math.floor(hide.length * 0.4)));
			secs = TIME || SECS[e.kind];
			cur = S.cur = {
				e: e, kind: e.kind, topic: topicOf(e.topic), level: e.level, mult: ROUNDS >= 4 && S.number === ROUNDS ? 2 : 1, secs: secs,
				born: S.clock, asked: 0, start: 0, deadline: 0, p: 0, stage: 0, stageAt: -9, steps: e.kind === 'clue' ? e.clues.length + 1 : 5, img: null,
				cells: cells, hintAt: [], hintOrder: shuffle(hide).slice(0, max), hinted: 0,
				dropAt: [], dropClock: [], dropped: 0,
				winners: [], guessers: [], byKey: {}, fullAt: 0, nobody: false, wait: false, v: null
			};
			for (n = 0; n < max; n++) cur.hintAt.push(0.58 + 0.36 * n / max);
			// What comes out one piece at a time: the clues across the first four fifths, or the emoji of a riddle in the first third.
			if (e.kind === 'clue') for (n = 0; n < e.clues.length; n++) cur.dropAt.push(n / (e.clues.length + 1));
			if (e.kind === 'emoji') { step = Math.min(1.3, secs * 0.3 / e.emoji.length); for (n = 0; n < e.emoji.length; n++) cur.dropAt.push((0.2 + n * step) / secs); }
			S.phase = 'card'; S.t = 0;
			if (e.pic && e.pic.type === 'url') picture(cur);
			V.round();
		}
		// A host's picture is fetched when its round comes up. One that will not load is dropped and another round is dealt.
		function picture(cur) {
			var e = cur.e, img = new Image(), timer;
			function done(ok) {
				clearTimeout(timer);
				if (S.cur !== cur || !cur.wait) return;
				cur.wait = false;
				if (ok && img.naturalWidth > 0 && img.naturalHeight > 0) { cur.img = img; e.pic.ratio = K.clamp(img.naturalWidth / img.naturalHeight, 0.6, 2.4); S.t = 0; cur.born = S.clock; V.round(); return; }
				e.dead = true; S.number--;
				startRound();
			}
			cur.wait = true;
			img.referrerPolicy = 'no-referrer';
			img.onload = function () { if (img.decode) img.decode().then(function () { done(true); }, function () { done(true); }); else done(true); };
			img.onerror = function () { done(false); };
			timer = setTimeout(function () { done(false); }, 7000);
			img.src = e.pic.src;
		}
		function ask() {
			var cur = S.cur;
			S.phase = 'ask'; S.t = 0; cur.asked = S.clock;
			if (window.SSNSound) SSNSound.cue("question");
			cur.start = performance.now(); cur.deadline = cur.start + cur.secs * 1000;
			if (K.demo) plan(cur);
		}
		// Demo chat: a few wrong guesses, a near miss, then up to three right answers.
		function plan(cur) {
			var names = shuffle(K.names.slice(6)), sharp = shuffle(K.names.slice(0, 6)), secs = cur.secs * 1000, first = K.rand(0.4, 0.78) * secs;
			var others = pool.filter(function (e) { return e.kind === cur.kind && e !== cur.e; }), miss = S.number > 1 && Math.random() < 0.07, count = Math.round(K.rand(5, 9)), n, word = cur.e.answer.toLowerCase(), slack;
			script.length = 0;
			for (n = 0; n < count; n++) script.push({ at: cur.start + K.rand(0.05, 0.95) * (miss ? secs : first), name: names[n], text: others.length ? K.pick(others).answer.toLowerCase() : 'hmm' });
			if (!miss) {
				slack = cur.e.squashed[0].length >= 9 ? 3 : 2;
				if (cur.e.squashed[0].length >= 6) script.push({ at: cur.start + first * 0.82, name: names[count], text: word.charAt(0) + 'zqk'.slice(0, slack) + word.slice(slack + 1) });
				script.push({ at: cur.start + first, name: sharp[0], text: word });
				if (Math.random() < 0.85) script.push({ at: cur.start + first + K.rand(500, 1300), name: sharp[1], text: cur.e.answer });
				if (Math.random() < 0.65) script.push({ at: cur.start + first + K.rand(1500, 2400), name: sharp[2], text: 'is it ' + word + '?' });
			}
			script.sort(function (a, b) { return b.at - a.at; });
		}
		function win(g, receivedAt) {
			var cur = S.cur, slot = cur.winners.length, s = S.scores[g.p.key], pts, bonus, w;
			if (!s) { if (S.count >= 4000) return; s = S.scores[g.p.key] = { p: g.p, total: 0, streak: 0, last: 0, since: 0, seq: seq++ }; S.count++; }
			g.right = true;
			if (!slot && window.SSNSound) SSNSound.cue("answer");
			var stage = stageFor(cur, (receivedAt - cur.start) / (cur.secs * 1000));
			pts = Math.round(prize(cur, stage) * SHARE[slot] / 10) * 10;
			// A chatter who places two rounds running is on a streak, which is worth a little extra.
			s.streak = s.last > 0 && s.last === S.number - 1 ? s.streak + 1 : 1; s.last = S.number;
			bonus = s.streak >= 2 ? 50 : 0;
			s.p = g.p; s.total += pts + bonus; s.since += pts + bonus;
			w = { p: g.p, g: g, pts: pts, bonus: bonus, streak: s.streak, at: S.clock, slot: slot, landAt: 0, landed: false, from: null };
			cur.winners.push(w);
			// Once someone has it the rest of chat can read it, so the other two places stay open only a few seconds more.
			if (slot === 0) cur.deadline = Math.min(cur.deadline, receivedAt + GRACE * 1000);
			if (cur.winners.length === 3) cur.fullAt = S.clock + 1.1;
			V.win(w);
		}
		function close() {
			var cur = S.cur, n = 0;
			S.phase = 'close'; S.t = 0; script.length = 0;
			cur.nobody = !cur.winners.length;
			if (window.SSNSound) SSNSound.cue(cur.nobody ? "reveal" : "bonus");
			S.quiet = cur.guessers.length ? 0 : S.quiet + 1;
			cur.cells.forEach(function (c) { if (!c.shown) { c.shown = true; c.late = true; c.at = S.clock + (n++) * 0.045; } });
			V.close();
		}
		function ranking() {
			return Object.keys(S.scores).map(function (k) { return S.scores[k]; }).filter(function (s) { return s.total > 0; }).sort(function (a, b) { return b.total - a.total || a.seq - b.seq; });
		}
		// The top ten, with where each row stood on the last board and what it has gained since.
		function makeBoard() {
			var all = ranking(), rows = all.slice(0, 10).map(function (s, i) {
				return { p: s.p, to: i, from: prev.indexOf(s.p.key), total: s.total, was: s.total - s.since, gained: s.since, streak: s.last === S.number ? s.streak : 0 };
			});
			all.forEach(function (s) { s.since = 0; });
			prev = rows.map(function (r) { return r.p.key; });
			return { rows: rows, players: all.length };
		}
		function afterClose() {
			var last = S.number >= ROUNDS, all = last ? ranking() : null;
			if (S.quiet >= 2 && !(last && all.length)) { rest(); return; }
			if (last) {
				if (!all.length) { newGame(); return; }
				S.board = makeBoard();
				S.podium = all.slice(0, 3).map(function (s) { return { p: s.p, total: s.total }; });
				K.awardRound(S.podium.map(function (e) { return e.p; }), all.map(function (s) { return s.p; }));
				S.phase = 'final'; S.t = 0; V.final();
				return;
			}
			if (S.count && EVERY > 0 && S.number % EVERY === 0) { S.board = makeBoard(); S.phase = 'board'; S.t = 0; V.board(); }
			else startRound();
		}

		K.onChat(function (msg) {
			if (msg.private) return;
			var cur = S.cur, p = msg.player, g, res;
			if (S.phase === 'idle') { if (pool.length) newGame(); return; }
			if (S.phase !== 'ask' || !msg.lower || msg.text.length > 200 || msg.words.length > 14 ||
				msg.receivedAt < cur.start || msg.receivedAt >= cur.deadline) return;
			g = cur.byKey[p.key];
			if (g && (g.right || g.n >= 12)) return;
			res = cur.winners.length < 3 ? judge(msg.text, cur.e, known) : 0;
			if (!g) {
				// The tray remembers only so many chatters, but a right answer always counts.
				if (cur.guessers.length >= 400 && res !== 2) return;
				g = cur.byKey[p.key] = { p: p, at: S.clock, hop: 0, n: 0, warm: -9, miss: -9, right: false };
				cur.guessers.push(g);
			}
			g.n++; g.hop = S.clock;
			if (res === 2) win(g, msg.receivedAt);
			else if (res === 1) g.warm = S.clock;
			else g.miss = S.clock;
			V.guess(res);
		});

		function update(dt) {
			var now = performance.now(), cur = S.cur, s, n, p;
			S.clock += dt; S.t += dt;
			while (script.length && now >= script[script.length - 1].at) { s = script.pop(); K.say(s.name, s.text); }
			if (S.phase === 'card') {
				if (!cur.wait && S.t >= T.CARD) ask();
			} else if (S.phase === 'ask') {
				p = tick(cur, now);
				while (cur.dropped < cur.dropAt.length && p >= cur.dropAt[cur.dropped]) { cur.dropClock[cur.dropped] = S.clock; V.drop(cur.dropped++); }
				while (cur.hinted < cur.hintAt.length && p >= cur.hintAt[cur.hinted]) { n = cur.hintOrder[cur.hinted++]; cur.cells[n].shown = true; cur.cells[n].at = S.clock; }
				if ((now >= cur.deadline && !K.hasQueuedChatBefore(cur.deadline)) || (cur.winners.length >= 3 && S.clock >= cur.fullAt)) close();
			} else if (S.phase === 'close') {
				if (S.t >= T.CLOSE) afterClose();
			} else if (S.phase === 'board') {
				if (S.t >= T.BOARD) startRound();
			} else if (S.phase === 'final') {
				if (S.t >= T.FINAL) { if (S.quiet >= 2) rest(); else newGame(); }
			}
			V.update(dt);
		}

		V = QZ.view({ K: K, st: st, S: S, T: T, prize: prize, share: SHARE, emojiOK: emojiOK });
		function begin(list) {
			setPool(list);
			if (pool.length) newGame(); else rest();
		}
		(function () {
			var typed = inline(params.get('custom')), url = params.get('questions') || '', own = builtIn(cfg.kinds);
			if (typed.length) begin(typed);
			// The one request this page makes, and only to the address the host typed. Demo stays offline.
			else if (!K.demo && /^https:\/\//i.test(url) && url.length <= 2000 && window.fetch) load(url, function (list) { begin(list.length ? list : own); });
			else begin(own);
		})();
		K.loop(update, V.draw);
		K.start();

		return {
			state: function () {
				var cur = S.cur, open = S.phase === 'card' || S.phase === 'ask', totals = {};
				Object.keys(S.scores).forEach(function (k) { totals[S.scores[k].p.name] = S.scores[k].total; });
				return {
					phase: S.phase === 'load' ? 'idle' : S.phase, number: S.number, of: ROUNDS, kind: cur ? cur.kind : '', topic: cur ? cur.topic.id : '', level: cur ? cur.level : 0,
					double: !!cur && cur.mult === 2, stage: cur ? cur.stage : 0, prize: cur ? prize(cur) : 0, shown: cur ? cur.dropped : 0, style: cur && cur.v ? cur.v.style : '',
					pattern: cur ? cur.cells.map(function (c) { return c.shown ? c.ch : '_'; }).join('') : '',
					guessers: cur ? cur.guessers.length : 0, winners: cur ? cur.winners.map(function (w) { return w.p.name; }) : [], points: cur ? cur.winners.map(function (w) { return w.pts + w.bonus; }) : [],
					// The answer is not exposed while the round is open.
					answer: cur && !open ? cur.e.answer : '', scores: totals, board: S.board ? S.board.rows.map(function (r) { return r.p.name; }) : [], rounds: pool.length
				};
			}
		};
	};
})();
