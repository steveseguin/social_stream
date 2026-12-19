/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Last Balloon: chat guesses a hidden word one letter at a time. Typing a letter is a vote for it; the most wanted letter is
// played. A wrong letter pops one of the balloons holding the rider above the pool, and when the last one goes the rider is
// dunked. Whoever does most to solve a word rides the balloons for the next one. Typing the whole answer solves it at once.
// Fills any window with its own wide and tall layouts. Words come from lastballoon-words.js (&pack=animals,food) or from the
// host's own list (&words=pizza,red panda,snack:taco).
(function () {
	'use strict';
	var K = window.SSNArcade, st = K.stage();
	var LIVES = Math.round(K.num('lives', 6, 3, 9)), TURN = K.num('turn', K.demo ? 3.2 : 7, 2, 20), FIRST = Math.min(TURN, 2), MORE = 0.5;
	var COMMAND = K.word('command', '');
	var INTRO = 1.25, WON = K.demo ? 5.6 : 7, LOST = K.demo ? 5.8 : 7.5, OUT = 0.9;
	// The balloon scene in its own units, 520 wide and 900 tall: the rider hangs from the point the strings meet, REACH above their toes.
	var SW = 520, WATER = 812, HIGH = 332, LOW = 462, RS = 1.18, REACH = 356, BS = 0.7, KNOT = 81, TILT = 0.07, TILE_MAX = 128, GAP = 0.12, SPACE = 0.55, PAD = 18;
	var BALLOON = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#f783ac', '#38d9a9', '#ff8787'];
	var TILE = {
		h: { top: 'rgba(44,55,92,.96)', bot: 'rgba(24,31,56,.96)', lip: 'rgba(8,11,22,.92)', edge: 'rgba(255,255,255,.16)', ink: '#fff' },
		s: { top: '#ffffff', bot: '#e3e9f6', lip: '#93a1c4', edge: 'rgba(255,255,255,.95)', ink: '#1b2440' },
		g: { top: '#ffe98a', bot: '#ffc233', lip: '#b8790a', edge: 'rgba(255,255,255,.65)', ink: '#4a2f00' },
		m: { top: '#ff9a9a', bot: '#f0606b', lip: '#a8323f', edge: 'rgba(255,255,255,.4)', ink: '#ffffff' },
		f: { ink: '#ffffff' }
	};
	// Key caps: waiting, right, wrong, and the one chat is about to play.
	var CAP = [
		{ top: '#42528a', bot: '#27325c', lip: '#0e1328', edge: 'rgba(255,255,255,.22)', ink: '#ffffff', up: true },
		{ top: '#5fd97a', bot: '#2fa84f', lip: '', edge: 'rgba(255,255,255,.3)', ink: '#ffffff', up: false },
		{ top: 'rgba(22,28,48,.72)', bot: 'rgba(14,18,32,.72)', lip: '', edge: 'rgba(255,255,255,.07)', ink: 'rgba(255,255,255,.24)', up: false },
		{ top: '#ffe98a', bot: '#ffb300', lip: '#9c6200', edge: 'rgba(255,255,255,.65)', ink: '#3d2800', up: true }
	];
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Letters: a tile shows the character as written; its key is that letter with any accent folded away ----
	var LETTER, MARK, C = String.fromCharCode;
	try { LETTER = new RegExp('\\p{L}', 'u'); MARK = new RegExp('\\p{M}', 'u'); }
	catch (_) { LETTER = new RegExp('[A-Za-z' + C(0xAA) + '-' + C(0x24F) + C(0x370) + '-' + C(0x3FF) + C(0x400) + '-' + C(0x52F) + ']'); MARK = new RegExp('[' + C(0x300) + '-' + C(0x36F) + ']'); }
	function fold(ch) {
		var base = Array.from(ch.normalize ? ch.normalize('NFD') : ch)[0] || '';
		return Array.from((/[A-Za-z]/.test(base) ? base : ch).toUpperCase())[0] || '';
	}
	function answerOf(text) { return Array.from(text).filter(function (c) { return LETTER.test(c); }).map(fold).join(''); }
	function tidy(text, max) { return Array.from(String(text).replace(/[\x00-\x1F\x7F\s]+/g, ' ').trim()).slice(0, max).join('').trim(); }
	// A word or short phrase as a row of cells. Only letters are hidden; digits and punctuation are shown from the start.
	function entry(text, clue) {
		var chars = Array.from(tidy(text, 60)), cells = [], word = 0, letters = 0, run = 0, n, c, k;
		for (n = 0; n < chars.length; n++) {
			c = chars[n];
			if (c === ' ') { word++; run = 0; continue; }
			if (MARK.test(c)) { if (run) cells[cells.length - 1].ch += c; continue; }
			k = LETTER.test(c) ? fold(c) : '';
			if (k) letters++;
			if (++run > 16) return null;
			cells.push({ ch: c.toUpperCase(), key: k, word: word });
		}
		if (letters < 2 || cells.length > 28 || word > 4) return null;
		return { text: chars.join(''), clue: K.short(tidy(clue || '', 40), 22), cells: cells, letters: letters, answer: answerOf(chars.join('')) };
	}
	function shuffle(a) { for (var i = a.length - 1, j, t; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
	function builtIn() {
		var packs = window.SSNBalloonWords || {}, has = Object.prototype.hasOwnProperty, out = [];
		var want = (K.params.get('pack') || '').toLowerCase().split(',').map(function (v) { return v.trim(); }).filter(function (v) { return has.call(packs, v); });
		if (!want.length) want = Object.keys(packs);
		want.forEach(function (name) {
			var pack = packs[name];
			if (!pack || !Array.isArray(pack.words)) return;
			pack.words.forEach(function (w) { var e = typeof w === 'string' ? entry(w, pack.label) : null; if (e) out.push(e); });
		});
		return out;
	}
	// The host's own words, straight from the page address: commas between them, and an optional "clue:" in front of any one.
	function custom() {
		var raw = (K.params.get('words') || '').slice(0, 20000), clue = K.params.get('clue') || '', out = [], seen = Object.create(null);
		raw.split(/[,|;\n]+/).forEach(function (item) {
			var at = item.indexOf(':'), e = entry(at >= 0 ? item.slice(at + 1) : item, at >= 0 ? item.slice(0, at) : clue);
			if (e && !seen[e.answer] && out.length < 500) { seen[e.answer] = true; out.push(e); }
		});
		return out;
	}
	// The keys to show: A to Z, plus any other letters the words use (or only those, when no word uses A to Z). Words that
	// would need more keys than fit are left out.
	function alphabet(list) {
		var AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', latin = false, extra = [], kept = [], room, n, i, e, k, add;
		for (n = 0; n < list.length && !latin; n++) for (i = 0; i < list[n].cells.length; i++) if (list[n].cells[i].key && AZ.indexOf(list[n].cells[i].key) >= 0) { latin = true; break; }
		room = 48 - (latin ? 26 : 0);
		for (n = 0; n < list.length; n++) {
			e = list[n]; add = [];
			for (i = 0; i < e.cells.length; i++) { k = e.cells[i].key; if (k && AZ.indexOf(k) < 0 && extra.indexOf(k) < 0 && add.indexOf(k) < 0) add.push(k); }
			if (extra.length + add.length > room) continue;
			extra = extra.concat(add); kept.push(e);
		}
		return { list: kept, keys: (latin || !extra.length ? AZ.split('') : []).concat(extra.sort(function (a, b) { return a.localeCompare(b); })) };
	}

	// ---- Layout: a design box per window shape. The scene sits beside the word in a wide window and above it in a tall one. ----
	var L = { W: 1600, H: 900, wide: true, top: {}, word: {}, bar: {}, keys: {}, sx: 0, sy: 0, sk: 1, kw: 80, kh: 80 };
	var box = { x: 0, y: 0, s: 1 }, rs = 1, M = null, spr = { top: null }, topSeen = [];
	function rect(r, x, y, w, h) { r.x = x; r.y = y; r.w = w; r.h = h; }
	function sx(x) { return L.sx + x * L.sk; }
	function sy(y) { return L.sy + y * L.sk; }
	st.onresize = function () {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, fit, defaultScale, s;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1740;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		defaultScale = fit * (wide ? 0.84 : 0.94);
		s = box.s = Math.min(fit, defaultScale * K.scale);
		// Aim for at least 16 screen pixels on small overlays, before the host's scale adjustment.
		L.clueFont = Math.round(K.clamp(16 / defaultScale, 32, 96));
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		if (wide) {
			rect(L.top, 665, 0, 840, 92); rect(L.word, 575, 118, 1020, 370); rect(L.bar, 655, 508, 860, 12); rect(L.keys, 575, 542, 1020, 350);
			L.sx = 0; L.sy = 0; L.sk = 1;
		} else {
			rect(L.top, 80, 0, 840, 92); L.sk = 1; L.sx = (1000 - SW) / 2; L.sy = 104;
			rect(L.word, 0, 1022, 1000, 300); rect(L.bar, 80, 1340, 840, 12); rect(L.keys, 0, 1372, 1000, 366);
		}
		rs = K.clamp(st.k * s, 0.25, 2);
		spr.top = null;
		layoutKeys();
		if (cur) layoutWord();
	};
	// The keys in the squarest grid that fills their area, short last row centred.
	function layoutKeys() {
		var R = L.keys, n = keys.length, gap = 10, best = 0, cols = 1, rows, c, kw, kh, i, row, inRow, y0;
		if (!n) return;
		for (c = 5; c <= 14; c++) {
			rows = Math.ceil(n / c); kw = (R.w - gap * (c - 1)) / c; kh = (R.h - gap * (rows - 1)) / rows;
			if (Math.min(kw, kh) > best + 0.5) { best = Math.min(kw, kh); cols = c; }
		}
		rows = Math.ceil(n / cols); kw = (R.w - gap * (cols - 1)) / cols; kh = Math.min((R.h - gap * (rows - 1)) / rows, kw * 1.06); kw = Math.min(kw, kh * 1.3);
		L.kw = kw; L.kh = kh; y0 = R.y + (R.h - rows * kh - (rows - 1) * gap) / 2;
		for (i = 0; i < n; i++) {
			row = Math.floor(i / cols); inRow = Math.min(cols, n - row * cols);
			keys[i].x = R.x + (R.w - inRow * kw - (inRow - 1) * gap) / 2 + (i - row * cols) * (kw + gap) + kw / 2;
			keys[i].y = y0 + row * (kh + gap) + kh / 2;
		}
	}
	// Keep long clues readable in small windows while leaving room for the puzzle.
	function layoutClue() {
		var text = cur.clue.toUpperCase(), room = L.word.w - 60, font = L.clueFont, ctx = st.ctx;
		var lines = [text], parts, joiner, i, left, right, widest;
		ctx.font = K.font(font, 800);
		var width = ctx.measureText(text).width;
		if (width > room * 1.5) {
			parts = text.split(' '); joiner = ' ';
			if (parts.length === 1 && /^[A-Z0-9]+$/.test(text)) { parts = text.split(''); joiner = ''; }
			for (i = 1; i < parts.length; i++) {
				left = parts.slice(0, i).join(joiner); right = parts.slice(i).join(joiner);
				widest = Math.max(ctx.measureText(left).width, ctx.measureText(right).width);
				if (widest < width) { lines = [left, right]; width = widest; }
			}
		}
		cur.clueFont = Math.min(font, Math.floor(font * room / Math.max(1, width)));
		if (lines.length === 2) cur.clueFont = Math.min(cur.clueFont, Math.floor(L.word.h / 5));
		cur.clueLines = lines;
		ctx.font = K.font(cur.clueFont, 800);
		cur.clueW = Math.ceil(Math.max(ctx.measureText(lines[0]).width, ctx.measureText(lines[1] || '').width)) + 60;
		cur.clueH = cur.clueFont * lines.length + 16;
		cur.clueSprite = clueChip();
	}
	// The word on one to three rows, broken only between its words, at the largest tile that fits. Punctuation and digits,
	// which are never hidden, take half the room of a letter.
	function layoutWord() {
		var R = L.word, cells = cur.cells, tokens = [], best = null, head = 0, n, a, b, i, r, size, x, y, from, to, t;
		if (cur.clue) {
			layoutClue();
			head = cur.clueH + 18;
		}
		for (n = 0; n < cells.length; n++) (tokens[cells[n].word] || (tokens[cells[n].word] = [])).push(cells[n]);
		tokens = tokens.filter(Boolean);
		function widthOf(start, end) { var w = 0, q, c; for (q = start; q < end; q++) for (c = 0; c < tokens[q].length; c++) w += (tokens[q][c].key ? 1 : 0.5) + GAP; return w - GAP + (end - start - 1) * SPACE; }
		function consider(cuts) {
			var widest = 0, q, fits;
			for (q = 0; q < cuts.length; q++) widest = Math.max(widest, widthOf(cuts[q], q + 1 < cuts.length ? cuts[q + 1] : tokens.length));
			fits = Math.min(TILE_MAX, R.w / widest, (R.h - head) / (cuts.length * 1.08 + (cuts.length - 1) * 0.2));
			if (!best || fits > best.size * 1.03) best = { size: fits, cuts: cuts };
		}
		consider([0]);
		for (a = 1; a < tokens.length; a++) consider([0, a]);
		for (a = 1; a < tokens.length; a++) for (b = a + 1; b < tokens.length; b++) consider([0, a, b]);
		size = cur.size = best.size; r = best.cuts.length;
		y = R.y + (R.h - head - (r * 1.08 + (r - 1) * 0.2) * size) / 2;
		if (cur.clue) { cur.clueX = R.x + R.w / 2; cur.clueY = y + cur.clueH / 2; }
		y += head + size * 0.54;
		for (i = 0; i < r; i++, y += size * 1.28) {
			from = best.cuts[i]; to = i + 1 < r ? best.cuts[i + 1] : tokens.length;
			x = R.x + (R.w - widthOf(from, to) * size) / 2 + size / 2;
			for (t = from; t < to; t++) {
				for (n = 0; n < tokens[t].length; n++) { a = tokens[t][n].key ? 1 : 0.5; tokens[t][n].x = x + (a - 1) * size / 2; tokens[t][n].y = y; x += size * (a + GAP); }
				x += size * SPACE;
			}
		}
	}

	// ---- Sprites: everything elaborate is painted once and copied ----
	function tile(kind, ch) {
		var size = cur.size, lip = size * 0.08;
		return K.sprite('lb:tile:' + kind + ch + ':' + Math.round(size * 10) + '@' + Math.round(rs * 1000), (size + PAD * 2) * rs, (size + lip + PAD * 2) * rs, function (g) {
			var c = TILE[kind], r = size * 0.2, grad, fs;
			g.scale(rs, rs); g.translate(PAD, PAD);
			if (kind !== 'f') {
				g.save(); g.shadowColor = 'rgba(4,8,20,.45)'; g.shadowBlur = 9 * rs; g.shadowOffsetY = 4 * rs;
				K.rr(g, 0, lip, size, size, r); g.fillStyle = c.lip; g.fill(); g.restore();
				grad = g.createLinearGradient(0, 0, 0, size); grad.addColorStop(0, c.top); grad.addColorStop(1, c.bot);
				K.rr(g, 0, 0, size, size, r); g.fillStyle = grad; g.fill();
				K.rr(g, 1, 1, size - 2, size - 2, r - 1); g.lineWidth = 2; g.strokeStyle = c.edge; g.stroke();
				// An empty tile shows the dash a letter will sit on.
				if (kind === 'h') { K.rr(g, size * 0.27, size * 0.7, size * 0.46, size * 0.075, size * 0.04); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); return; }
			}
			fs = size * 0.66; g.font = K.font(fs, 900);
			while (fs > 10 && g.measureText(ch).width > size * 0.78) { fs -= 2; g.font = K.font(fs, 900); }
			g.textAlign = 'center'; g.textBaseline = 'middle';
			if (kind === 'f') { g.lineJoin = 'round'; g.lineWidth = Math.max(3, fs * 0.2); g.strokeStyle = 'rgba(10,14,24,.9)'; g.strokeText(ch, size / 2, size / 2); }
			g.fillStyle = c.ink; g.fillText(ch, size / 2, size / 2 + fs * 0.05);
		});
	}
	function keycap(k, state) {
		var w = L.kw, h = L.kh, lip = 8;
		return K.sprite('lb:key:' + state + k + ':' + Math.round(w * 10) + 'x' + Math.round(h * 10) + '@' + Math.round(rs * 1000), (w + PAD * 2) * rs, (h + PAD * 2) * rs, function (g) {
			var c = CAP[state], fh = h - lip, r = Math.min(w, fh) * 0.22, top = c.up ? 0 : lip, grad, fs;
			g.scale(rs, rs); g.translate(PAD, PAD);
			if (c.up) { g.save(); g.shadowColor = 'rgba(4,8,20,.5)'; g.shadowBlur = 10 * rs; g.shadowOffsetY = 4 * rs; K.rr(g, 0, lip, w, fh, r); g.fillStyle = c.lip; g.fill(); g.restore(); }
			grad = g.createLinearGradient(0, top, 0, top + fh); grad.addColorStop(0, c.top); grad.addColorStop(1, c.bot);
			K.rr(g, 0, top, w, fh, r); g.fillStyle = grad; g.fill();
			if (state !== 2) {
				g.save(); K.rr(g, 0, top, w, fh, r); g.clip();
				grad = g.createLinearGradient(0, top, 0, top + fh * 0.5); grad.addColorStop(0, 'rgba(255,255,255,.22)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
				g.fillStyle = grad; g.fillRect(0, top, w, fh * 0.5); g.restore();
			}
			K.rr(g, 1, top + 1, w - 2, fh - 2, r - 1); g.lineWidth = 2; g.strokeStyle = c.edge; g.stroke();
			fs = fh * 0.56; g.font = K.font(fs, 900);
			while (fs > 12 && g.measureText(k).width > w * 0.7) { fs -= 2; g.font = K.font(fs, 900); }
			g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.ink; g.fillText(k, w / 2, top + fh / 2 + fs * 0.05);
		});
	}
	// The played letter in flight: gold on its way to the word, red on its way to a balloon.
	function chip(k, bad) {
		return K.sprite('lb:chip:' + (bad ? 'm' : 'h') + k, 144, 144, function (g) {
			var grad = g.createLinearGradient(0, 12, 0, 124), fs = 66;
			g.save(); g.shadowColor = 'rgba(4,8,20,.5)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
			g.beginPath(); g.arc(72, 74, 56, 0, 6.2832); g.fillStyle = bad ? '#a8323f' : '#9c6200'; g.fill(); g.restore();
			grad.addColorStop(0, bad ? '#ff9a9a' : '#ffe98a'); grad.addColorStop(1, bad ? '#f0606b' : '#ffb300');
			g.beginPath(); g.arc(72, 68, 56, 0, 6.2832); g.fillStyle = grad; g.fill();
			g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
			g.font = K.font(fs, 900);
			while (fs > 20 && g.measureText(k).width > 76) { fs -= 4; g.font = K.font(fs, 900); }
			g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = bad ? '#ffffff' : '#3d2800'; g.fillText(k, 72, 71);
		});
	}
	function balloonPath(g) {
		g.beginPath(); g.moveTo(100, 200);
		g.bezierCurveTo(40, 172, 14, 124, 14, 92); g.bezierCurveTo(14, 40, 54, 8, 100, 8);
		g.bezierCurveTo(146, 8, 186, 40, 186, 92); g.bezierCurveTo(186, 124, 160, 172, 100, 200); g.closePath();
	}
	function paintBalloon(g, color) {
			var grad;
			g.lineJoin = 'round';
			g.beginPath(); g.moveTo(100, 194); g.lineTo(86, 218); g.lineTo(114, 218); g.closePath(); g.fillStyle = color; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.4)'; g.stroke();
			balloonPath(g); g.fillStyle = color; g.fill();
			g.save(); g.clip();
			grad = g.createRadialGradient(70, 60, 8, 100, 104, 132);
			grad.addColorStop(0, 'rgba(255,255,255,.55)'); grad.addColorStop(0.32, 'rgba(255,255,255,.1)'); grad.addColorStop(0.68, 'rgba(0,0,40,.05)'); grad.addColorStop(1, 'rgba(0,0,40,.4)');
			g.fillStyle = grad; g.fillRect(0, 0, 200, 250);
			g.beginPath(); g.arc(100, 98, 76, 0.3, 1.3); g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.2)'; g.stroke();
			g.restore();
			g.save(); g.translate(60, 56); g.rotate(-0.62); g.beginPath(); g.ellipse(0, 0, 12, 25, 0, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.72)'; g.fill(); g.restore();
			balloonPath(g); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.34)'; g.stroke();
	}
	function balloon(color) { return K.sprite('lb:balloon:' + color, 200, 250, function (g) { paintBalloon(g, color); }); }
	// The same balloon leaning at one of a few fixed angles, painted at the size it is shown. Copying that to whole pixels
	// costs a fraction of scaling and turning a picture every frame where the canvas is drawn by the processor.
	function balloonAt(color, step) {
		var k = rs * L.sk * BS, size = Math.ceil(248 * k);
		return K.sprite('lb:lean:' + color + ':' + step + '@' + Math.round(k * 1000), size, size, function (g) {
			g.translate(size / 2, size / 2); g.rotate(step * TILT); g.scale(k, k); g.translate(-100, -100);
			paintBalloon(g, color);
		});
	}
	// The rider's head and body as one picture at shown size, repainted when their photo arrives or the window changes.
	function drawTorso(ctx) {
		var p = rig.p, k = rs * L.sk * RS, key = p.key + '|' + p.color + '|' + Math.round(k * 1000);
		if (!rig.torso || rig.torsoKey !== key || rig.torsoPhoto !== p.photo) {
			rig.torsoKey = key; rig.torsoPhoto = p.photo;
			rig.torso = K.layer(134 * k, 210 * k, function (g) {
				g.scale(k, k); g.translate(67, -54);
				g.drawImage(body(p.color), -50, 158, 100, 100);
				K.bigFace(g, p, 0, 118, 58);
			});
		}
		ctx.drawImage(rig.torso, -67, 54, rig.torso.width / k, rig.torso.height / k);
	}
	function leadGlow() {
		var r = L.kw * 1.25;
		return K.sprite('lb:leadglow:' + Math.round(r * rs), r * 2 * rs, r * 2 * rs, function (g) { g.scale(rs, rs); K.glow(g, r, r, r, '#ffd43b', 1); });
	}
	// A soft, shaded body in the rider's colour.
	function body(color) {
		return K.sprite('lb:body:' + color, 144, 144, function (g) {
			var grad;
			g.scale(1.5, 1.5);
			K.rr(g, 14, 8, 68, 80, 30); g.fillStyle = color; g.fill();
			g.save(); K.rr(g, 14, 8, 68, 80, 30); g.clip();
			grad = g.createLinearGradient(14, 0, 82, 0); grad.addColorStop(0, 'rgba(255,255,255,.28)'); grad.addColorStop(0.45, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(0,0,30,.34)');
			g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
			grad = g.createLinearGradient(0, 50, 0, 90); grad.addColorStop(0, 'rgba(0,0,30,0)'); grad.addColorStop(1, 'rgba(0,0,30,.3)');
			g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
			g.restore();
			K.rr(g, 14, 8, 68, 80, 30); g.lineWidth = 5; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
		});
	}
	function duck() {
		return K.sprite('lb:duck', 144, 120, function (g) {
			g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(10,14,24,.8)';
			g.beginPath(); g.moveTo(26, 70); g.lineTo(6, 48); g.lineTo(40, 58); g.closePath(); g.fillStyle = '#ffc61a'; g.fill(); g.stroke();
			g.beginPath(); g.ellipse(66, 80, 50, 28, 0, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.stroke();
			g.beginPath(); g.ellipse(128, 48, 13, 7, 0.1, 0, 6.2832); g.fillStyle = '#ff922b'; g.fill(); g.stroke();
			g.beginPath(); g.arc(98, 44, 25, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.stroke();
			g.beginPath(); g.arc(88, 34, 8, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.4)'; g.fill();
			g.beginPath(); g.arc(106, 38, 4.5, 0, 6.2832); g.fillStyle = '#1b2440'; g.fill();
			g.beginPath(); g.arc(60, 76, 20, 0.3, 2.5); g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = 'rgba(160,100,0,.55)'; g.stroke();
		});
	}
	// A paddling pool seen from just above: the far rim and the water go behind the rider, the near wall in front.
	function poolBack() {
		var k = M ? rs * L.sk : 2;
		return K.sprite('lb:poolback@' + Math.round(k * 1000), 500 * k, 90 * k, function (g) {
			var grad = g.createLinearGradient(0, 22, 0, 66);
			g.scale(k, k);
			g.beginPath(); g.ellipse(250, 42, 240, 30, 0, 0, 6.2832); g.fillStyle = '#e8636b'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			grad.addColorStop(0, '#7cc6ff'); grad.addColorStop(1, '#2f8ee6');
			g.beginPath(); g.ellipse(250, 44, 226, 21, 0, 0, 6.2832); g.fillStyle = grad; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,40,110,.45)'; g.stroke();
		});
	}
	function poolFront() {
		function wall(g) {
			g.beginPath(); g.moveTo(10, 6); g.ellipse(250, 6, 240, 30, 0, 3.1416, 0, true);
			g.lineTo(490, 62); g.arcTo(490, 94, 458, 94, 32); g.lineTo(42, 94); g.arcTo(10, 94, 10, 62, 32); g.closePath();
		}
		var k = M ? rs * L.sk : 2;
		return K.sprite('lb:poolfront@' + Math.round(k * 1000), 500 * k, 100 * k, function (g) {
			var n, grad;
			g.scale(k, k); g.lineJoin = 'round';
			wall(g); g.fillStyle = '#ff8787'; g.fill();
			g.save(); wall(g); g.clip();
			g.fillStyle = '#fff5f5';
			for (n = 0; n < 8; n++) g.fillRect(26 + n * 64, 0, 32, 100);
			grad = g.createLinearGradient(0, 30, 0, 96); grad.addColorStop(0, 'rgba(0,0,40,0)'); grad.addColorStop(1, 'rgba(0,0,40,.3)');
			g.fillStyle = grad; g.fillRect(0, 0, 500, 100);
			g.beginPath(); g.ellipse(250, 14, 232, 30, 0, 3.1416, 0, true); g.lineWidth = 7; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.5)'; g.stroke();
			g.restore();
			wall(g); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
		});
	}
	function rays() {
		return K.sprite('lb:rays', 512, 512, function (g) {
			var grad = g.createRadialGradient(256, 256, 30, 256, 256, 256), n;
			grad.addColorStop(0, 'rgba(255,224,102,.5)'); grad.addColorStop(1, 'rgba(255,224,102,0)');
			g.fillStyle = grad;
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, n * 0.5236, n * 0.5236 + 0.2618); g.closePath(); g.fill(); }
		});
	}
	// The house rider, for the first word and after a dunking: a small ninja, drawn in the same round frame as a chatter's face.
	function mascotFace(size) {
		var c = document.createElement('canvas'), g = c.getContext('2d'), s = size / 128, grad;
		c.width = c.height = size; g.scale(s, s);
		g.beginPath(); g.arc(64, 64, 57.3, 0, 6.2832); g.fillStyle = '#2f3a63'; g.fill();
		g.save(); g.clip();
		grad = g.createRadialGradient(44, 34, 4, 64, 64, 72); grad.addColorStop(0, 'rgba(255,255,255,.26)'); grad.addColorStop(0.5, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(0,0,20,.4)');
		g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
		g.fillStyle = '#ff6b6b'; g.fillRect(0, 22, 128, 18); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, 22, 128, 5); g.fillStyle = 'rgba(0,0,30,.2)'; g.fillRect(0, 36, 128, 4);
		K.rr(g, 19, 48, 90, 42, 21); g.fillStyle = '#ffdcb5'; g.fill();
		g.fillStyle = '#1b2440';
		g.beginPath(); g.ellipse(45, 69, 8.5, 11, 0, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(83, 69, 8.5, 11, 0, 0, 6.2832); g.fill();
		g.fillStyle = '#ffffff';
		g.beginPath(); g.arc(48, 65, 3.4, 0, 6.2832); g.fill(); g.beginPath(); g.arc(86, 65, 3.4, 0, 6.2832); g.fill();
		g.fillStyle = 'rgba(255,110,110,.45)';
		g.beginPath(); g.ellipse(30, 80, 6.5, 4, 0, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(98, 80, 6.5, 4, 0, 0, 6.2832); g.fill();
		g.restore();
		g.beginPath(); g.arc(64, 64, 57.3, 0, 6.2832); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
		return c;
	}
	var MASCOT = { key: '', name: '', color: '#3b4a7a', sprite: mascotFace(128), big: mascotFace(320), photo: null, photoUrl: '', member: false, mascot: true };
	function clueChip() {
		var lines = cur.clueLines, w = cur.clueW, h = cur.clueH, font = cur.clueFont;
		return K.sprite('lb:clue:' + lines.join('\n') + ':' + font + '@' + Math.round(rs * 1000), (w + PAD * 2) * rs, (h + PAD * 2) * rs, function (g) {
			g.scale(rs, rs); g.translate(PAD, PAD);
			g.save(); g.shadowColor = 'rgba(4,8,20,.4)'; g.shadowBlur = 8 * rs; g.shadowOffsetY = 3 * rs;
			K.rr(g, 0, 0, w, h, h / 2); g.fillStyle = 'rgba(12,16,28,.92)'; g.fill(); g.restore();
			K.rr(g, 1, 1, w - 2, h - 2, h / 2 - 1); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke();
			g.font = K.font(font, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#dfe6f5';
			for (var i = 0; i < lines.length; i++) g.fillText(lines[i], w / 2, 8 + font * (i + 0.54));
		});
	}

	// The literal thing to type, for a page set up to need a command.
	function hintChip(label) {
		return K.sprite('lb:hint:' + label + '@' + Math.round(rs * 1000), 560 * rs, 56 * rs, function (g) { g.scale(rs, rs); K.hint(g, label, 280, 28, 24); });
	}

	// ---- The round ----
	var deck = [], deckAt = 0, lastEntry = null, keys = [], keyOf = Object.create(null);
	var cur = null, phase = 'boot', phaseT = 0, clock = 0, number = 0, lives = LIVES, locked = '', ended = '';
	var voters = {}, voterCount = 0, windowOpen = false, windowStart = 0, windowEnd = 0, busyUntil = 0, lastVote = -99;
	var round = {}, crew = [], crewSeen = {}, totals = {}, totalCount = 0, shown = [], topPop = 0, solver = null, mvp = null, helpers = [], nextRider = null;
	var chips = [], ghosts = [], pops = [], loose = [], ripples = [], drops = [];
	var keysA = 0, barA = 0, wins = 0, losses = 0, luck = 0.6, nextConfetti = 0, nextDrip = 0, nextRipple = 0, mvpName = '', mvpSize = 32, mvpW = 0;
	var rig = { p: MASCOT, name: '', nameW: 0, torso: null, torsoKey: '', torsoPhoto: null, x: SW / 2, y: -640, vy: 0, th: 0, om: 0, hx: SW / 2, hy: -640, mode: 'gone', t: 0, alpha: 0, hop: 0, splash: 0, bal: [] };
	var VX = 0, VY = 0, VR = 0, board = { canvas: null, sig: '' };

	function nextEntry() {
		var t;
		if (deckAt >= deck.length) {
			shuffle(deck); deckAt = 0;
			if (deck.length > 1 && deck[0] === lastEntry) { t = deck[0]; deck[0] = deck[deck.length - 1]; deck[deck.length - 1] = t; }
		}
		return (lastEntry = deck[deckAt++]);
	}
	function aliveCount() { for (var n = 0, c = 0; n < rig.bal.length; n++) if (rig.bal[n].alive) c++; return c; }
	function altOf(n) { return LIVES > 1 ? LOW + (HIGH - LOW) * K.clamp((n - 1) / (LIVES - 1), 0, 1) : HIGH; }
	function newRig(p) {
		var n, start = Math.floor(Math.random() * BALLOON.length);
		rig.p = p; rig.mode = 'enter'; rig.t = 0; rig.y = -640; rig.vy = 0; rig.th = 0; rig.om = 0; rig.alpha = 0; rig.hop = 0; rig.splash = 0; rig.bal = [];
		for (n = 0; n < LIVES; n++) rig.bal.push({ color: BALLOON[(start + n * 4) % BALLOON.length], x: rig.x, y: -900, wx: rig.x, wy: -900, lean: 0, step: 0, tilt: 0, seed: Math.random() * 6.2832, alive: true, doomed: false, row: n % 2 });
		pops.length = 0; loose.length = 0;
		rig.name = p.mascot ? '' : K.short(p.name, 14);
		st.ctx.font = K.font(44); rig.nameW = Math.min(300, st.ctx.measureText(rig.name).width * 24 / 44);
	}
	function startWord() {
		var e = nextEntry(), n, k;
		cur = { text: e.text, clue: e.clue, answer: e.answer, letters: e.letters, hidden: e.letters, size: 64, cells: e.cells.map(function (c) { return { ch: c.ch, key: c.key, word: c.word, shown: !c.key, vis: c.key ? 0 : 1, flip: -1, kind: 's', x: 0, y: 0 }; }) };
		for (n = 0; n < keys.length; n++) { k = keys[n]; k.state = 0; k.votes = []; k.firstAt = 0; k.shake = 0; k.pop = -9; k.order = Math.random(); }
		voters = {}; voterCount = 0; windowOpen = false; busyUntil = 0; locked = ''; ended = '';
		round = {}; crew = []; crewSeen = {}; solver = null; mvp = null; helpers = [];
		chips.length = 0; ghosts.length = 0;
		lives = LIVES; number++; luck = K.rand(0.4, 0.8);
		layoutWord();
		newRig(nextRider || MASCOT);
		phase = 'intro'; phaseT = 0;
	}
	function credit(p, pts) {
		var r = round[p.key], t = totals[p.key];
		if (!r) r = round[p.key] = { p: p, pts: 0, at: clock };
		r.p = p; r.pts += pts;
		if (!t) { if (totalCount >= 4000) return; t = totals[p.key] = { p: p, total: 0 }; totalCount++; }
		t.p = p; t.total += pts;
	}
	function rank() {
		shown = Object.keys(totals).map(function (k) { return totals[k]; }).sort(function (a, b) { return b.total - a.total; }).slice(0, 3).map(function (s) { return { p: s.p, total: s.total }; });
		spr.top = null; topPop = 1;
	}
	// The key chat is about to play: the most votes, and of equals the one that was voted for first.
	function leader() {
		var best = null, n, k;
		for (n = 0; n < keys.length; n++) { k = keys[n]; if (k.votes.length && (!best || k.votes.length > best.votes.length || (k.votes.length === best.votes.length && k.firstAt < best.firstAt))) best = k; }
		return best;
	}
	// Where the jth of m faces sits along the top edge of a key.
	function votePos(k, j, m) { VR = L.kh * 0.2; VX = k.x + (j - (m - 1) / 2) * VR * 1.35; VY = k.y - L.kh / 2 + VR * 0.25; }
	function clearVotes(played) {
		var n, k, j, m, from;
		for (n = 0; n < keys.length; n++) {
			k = keys[n]; m = Math.min(3, k.votes.length); from = k.votes.length - m;
			for (j = 0; j < m && ghosts.length < 160; j++) { votePos(k, j, m); ghosts.push({ p: k.votes[from + j].p, x: VX, y: VY, r: VR, t: 0, kind: k === played ? k.state : 0 }); }
			k.votes = []; k.firstAt = 0;
		}
		voters = {}; voterCount = 0; windowOpen = false;
	}
	function vote(p, key) {
		var was = voters[p.key], n;
		if (was === key) return;
		if (was) {
			// A chatter has one vote a turn and can move it.
			for (n = 0; n < was.votes.length; n++) if (was.votes[n].p.key === p.key) { was.votes.splice(n, 1); break; }
			if (!was.votes.length) was.firstAt = 0;
		} else {
			if (voterCount >= 3000) return;
			voterCount++;
			// A busier chat gets longer to make up its mind.
			if (windowOpen) windowEnd = Math.min(windowStart + TURN, windowEnd + MORE);
		}
		voters[p.key] = key; key.votes.push({ p: p, at: clock });
		if (key.votes.length === 1) key.firstAt = clock;
		lastVote = clock;
		if (!crewSeen[p.key] && crew.length < 1000) { crewSeen[p.key] = true; crew.push(p); }
	}
	function popBalloon(b) {
		if (!b.alive) return;
		b.alive = false;
		pops.push({ x: b.wx, y: b.wy, t: 0 });
		loose.push({ x: b.wx, y: b.wy + KNOT, vy: -60, t: 0 });
		K.fx.burst(sx(b.wx), sy(b.wy), b.color, 20, 560 * L.sk);
		if (window.SSNSound) SSNSound.cue("puff");
		K.fx.spark(sx(b.wx), sy(b.wy), '#ffffff', 10, 520 * L.sk, 6, 0.4);
		K.shake(st, 7);
		rig.om += (b.wx < rig.hx ? 1 : -1) * 1.5 + K.rand(-0.3, 0.3);
		if (!aliveCount()) { rig.mode = 'fall'; rig.t = 0; rig.vy = -260; rig.om = K.rand(-0.5, 0.5); lose(false); }
	}
	function land(c) {
		if (c.cell) { c.cell.flip = clock; K.fx.spark(c.cell.x, c.cell.y, '#ffe9a8', 8, 300, 5, 0.45); }
		else popBalloon(c.bal);
	}
	function flush() { var list = chips.slice(), n; chips.length = 0; for (n = 0; n < list.length; n++) land(list[n]); }
	function resolve() {
		var k = leader(), targets, pts, n, pool;
		windowOpen = false;
		if (!k) { clearVotes(null); return; }
		targets = cur.cells.filter(function (c) { return c.key === k.k && !c.shown; });
		k.pop = clock;
		if (targets.length) {
			k.state = 1; pts = 10 * targets.length;
			for (n = 0; n < k.votes.length; n++) credit(k.votes[n].p, pts);
			for (n = 0; n < targets.length; n++) { targets[n].shown = true; cur.hidden--; chips.push({ k: k, cell: targets[n], bal: null, t0: clock, at: clock + 0.22 + n * 0.09, dur: 0.42 }); }
			K.fx.pop('+' + pts, k.x, k.y - L.kh * 0.85, '#ffe066', 36);
			busyUntil = clock + 0.22 + (targets.length - 1) * 0.09 + 0.42 + 0.36;
			rig.hop = 1;
			if (!cur.hidden) locked = 'win';
			rank();
		} else {
			k.state = 2; k.shake = 0.4; lives--;
			pool = rig.bal.filter(function (b) { return b.alive && !b.doomed; });
			if (pool.length) { n = K.pick(pool); n.doomed = true; chips.push({ k: k, cell: null, bal: n, t0: clock, at: clock + 0.22, dur: 0.36 }); }
			busyUntil = clock + 0.22 + 0.36 + 0.8;
			if (lives <= 0) locked = 'lose';
		}
		clearVotes(k);
	}
	function win() {
		if (window.SSNSound) SSNSound.cue("win");
		var list = Object.keys(round).map(function (k) { return round[k]; }).sort(function (a, b) { return b.pts - a.pts || a.at - b.at; }), w;
		phase = 'won'; phaseT = 0; ended = 'won'; locked = ''; wins++;
		mvp = solver ? round[solver.key] : list[0];
		if (mvp) list = [mvp].concat(list.filter(function (e) { return e !== mvp; }));
		helpers = list.slice(1, 9);
		nextRider = mvp ? mvp.p : null;
		if (mvp) {
			mvpName = K.short(mvp.p.name, 16);
			st.ctx.font = K.font(44); w = st.ctx.measureText(mvpName).width;
			mvpSize = Math.min(32, 44 * 420 / Math.max(1, w)); mvpW = w * mvpSize / 44;
		}
		K.awardRound(list.slice(0, 3).map(function (e) { return e.p; }), crew);
		K.fx.burst(L.word.x + L.word.w / 2, L.word.y + L.word.h / 2, null, 60, 760);
		nextConfetti = clock + 0.35;
		rig.hop = 1;
	}
	// A whole-word answer: every letter still hidden turns over at once.
	function solve(p) {
		var n, c, i = 0, pts = 50 + 25 * cur.hidden, k;
		flush();
		for (n = 0; n < cur.cells.length; n++) {
			c = cur.cells[n];
			if (!c.key) continue;
			if (!c.vis && c.flip < 0) c.flip = clock + i++ * 0.05;
			c.shown = true;
			k = keyOf[c.key]; if (k && !k.state) k.state = 1;
		}
		cur.hidden = 0; solver = p;
		credit(p, pts);
		if (!crewSeen[p.key] && crew.length < 1000) { crewSeen[p.key] = true; crew.push(p); }
		K.fx.pop('+' + pts, L.word.x + L.word.w / 2, L.word.y + 10, '#ffe066', 52);
		clearVotes(null); rank(); win();
	}
	function lose(skipped) {
		var n, c, i = 0, wait = skipped ? 0.15 : 0.9;
		if (skipped) flush();
		phase = 'lost'; phaseT = 0; ended = 'lost'; locked = ''; nextRider = null; losses++;
		for (n = 0; n < cur.cells.length; n++) { c = cur.cells[n]; if (c.key && !c.shown) { c.kind = 'm'; c.flip = clock + wait + i++ * 0.07; } }
		clearVotes(null);
	}
	function splash() {
		var n, a, v;
		rig.mode = 'swim'; rig.t = 0; rig.splash = 1;
		for (n = 0; n < Math.ceil(26 * K.q); n++) { a = -1.5708 + K.rand(-0.95, 0.95); v = K.rand(300, 760); drops.push({ x: rig.x + K.rand(-40, 40), y: WATER, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: K.rand(4, 9), life: 1.3 }); }
		ripples.push({ x: rig.x, t: 0, big: 1 }); ripples.push({ x: rig.x, t: -0.2, big: 1 }); ripples.push({ x: rig.x, t: -0.42, big: 1 });
		K.shake(st, 9);
	}

	K.onChat(function (msg) {
		var text = msg.lower, chars, key;
		if (!cur || phase !== 'play' || locked) return;
		// A moderator can move on from a word nobody is getting.
		if (msg.mod && text === '!skip') { lose(true); return; }
		if (COMMAND) {
			if (msg.words[0] !== COMMAND || msg.words.length < 2) return;
			text = msg.words.slice(1).join(' ');
		} else text = text.replace(/^!(solve|guess|answer|letter)\s+/, '').replace(/^!/, '');
		chars = Array.from(text);
		if (chars.length === 1) {
			key = LETTER.test(chars[0]) ? keyOf[fold(chars[0])] : null;
			if (key && !key.state) vote(msg.player, key);
		} else if (chars.length <= 80 && answerOf(text) === cur.answer) solve(msg.player);
	});

	function updateRig(dt) {
		var alive = aliveCount(), alt = altOf(Math.max(1, alive)), spread = Math.min(0.3, 1.45 / Math.max(1, alive)), rate, n, b, i = 0, a, len;
		rig.t += dt;
		if (rig.mode === 'enter') {
			rig.y = K.lerp(-640, alt, K.back(rig.t / 1.05)); rig.alpha = K.clamp(rig.t / 0.25, 0, 1);
			if (rig.t >= 1.05) { rig.mode = 'hang'; rig.vy = 0; }
		} else if (rig.mode === 'hang') { rig.vy += ((alt - rig.y) * 42 - rig.vy * 7) * dt; rig.y += rig.vy * dt; }
		else if (rig.mode === 'leave') { rig.vy -= 2600 * dt; rig.y += rig.vy * dt; }
		else if (rig.mode === 'fall') { rig.vy += 1900 * dt; rig.y += rig.vy * dt; rig.th += rig.om * dt; if (rig.y + REACH >= WATER + 50) splash(); }
		else if (rig.mode === 'sink') rig.alpha = K.clamp(1 - rig.t / 0.5, 0, 1);
		if (rig.mode === 'enter' || rig.mode === 'hang' || rig.mode === 'leave') { rig.om += (-rig.th * 13 - rig.om * 1.5 + Math.sin(clock * 0.9) * 0.2) * dt; rig.th += rig.om * dt; }
		rig.hop = K.approach(rig.hop, 0, 5, dt); rig.splash = K.approach(rig.splash, 0, 2.4, dt);
		rig.hx = rig.x + Math.sin(clock * 0.55) * 10;
		rig.hy = rig.y - Math.sin(rig.hop * 3.1416) * 18 + (rig.mode === 'hang' ? Math.sin(clock * 1.7) * 5 : 0);
		rate = rig.mode === 'leave' ? 16 : rig.mode === 'enter' ? 30 : 5.5;
		for (n = 0; n < rig.bal.length; n++) {
			b = rig.bal[n];
			if (!b.alive) continue;
			a = (i - (alive - 1) / 2) * spread; len = 240 - (i % 2) * 60; b.row = i % 2; i++;
			b.x = K.approach(b.x, rig.hx + Math.sin(a) * len, rate, dt); b.y = K.approach(b.y, rig.hy - Math.cos(a) * len, rate, dt);
			b.wx = b.x + Math.sin(clock * 1.1 + b.seed) * 5; b.wy = b.y + Math.sin(clock * 1.6 + b.seed * 2) * 5;
			// A balloon leans the way its string does, in steps, so each lean can be a ready-made picture.
			b.lean = K.approach(b.lean, a * 0.62, 7, dt); b.step = Math.round(b.lean / TILT); b.tilt = b.step * TILT;
		}
	}
	function update(dt) {
		var n, c, d, danger;
		clock += dt; phaseT += dt;
		topPop = K.approach(topPop, 0, 5, dt);
		keysA = K.approach(keysA, phase === 'won' || phase === 'out' ? 0 : phase === 'lost' ? 0.3 : 1, 9, dt);
		barA = K.approach(barA, windowOpen ? 1 : 0, 12, dt);
		if (!cur) { K.fx.update(dt); return; }
		if (phase === 'intro') { if (phaseT >= INTRO) { phase = 'play'; phaseT = 0; } }
		else if (phase === 'play') {
			if (locked === 'win') { if (clock >= busyUntil) win(); }
			else if (!locked) {
				if (!windowOpen && voterCount && clock >= busyUntil) { windowOpen = true; windowStart = clock; windowEnd = clock + Math.min(TURN, FIRST + MORE * (voterCount - 1)); }
				if (windowOpen && clock >= windowEnd) resolve();
			}
		} else if ((phase === 'won' && phaseT >= WON) || (phase === 'lost' && phaseT >= LOST)) {
			phase = 'out'; phaseT = 0; rig.t = 0;
			if (rig.mode === 'swim') rig.mode = 'sink'; else { rig.mode = 'leave'; rig.vy = 0; }
		} else if (phase === 'out' && phaseT >= OUT) startWord();
		for (n = chips.length - 1; n >= 0; n--) { c = chips[n]; if (clock >= c.at + c.dur) { chips.splice(n, 1); land(c); } }
		for (n = 0; n < cur.cells.length; n++) { c = cur.cells[n]; if (c.flip >= 0 && clock - c.flip >= 0.34) { c.flip = -1; c.vis = 1; } }
		for (n = 0; n < keys.length; n++) if (keys[n].shake > 0) keys[n].shake = Math.max(0, keys[n].shake - dt);
		for (n = ghosts.length - 1; n >= 0; n--) { ghosts[n].t += dt; if (ghosts[n].t > 0.62) ghosts.splice(n, 1); }
		if (phase === 'won' && phaseT < 2.6 && clock > nextConfetti) { nextConfetti = clock + 0.4; K.fx.burst(L.word.x + K.rand(0.1, 0.9) * L.word.w, L.word.y + K.rand(0.1, 0.7) * L.word.h, null, 16, 460); }
		updateRig(dt);
		// Close to the water the rider breaks a sweat, and their toes start to drag.
		danger = rig.mode === 'hang' && phase === 'play' ? 1 - K.clamp((aliveCount() - 1) / Math.max(1, LIVES - 1), 0, 1) : 0;
		if (danger > 0.7 && clock > nextDrip) {
			nextDrip = clock + 0.42; d = Math.random() < 0.5 ? -1 : 1;
			drops.push({ x: rig.hx + d * 74, y: rig.hy + 100, vx: d * K.rand(70, 150), vy: -K.rand(120, 220), r: 4.5, life: 0.6 });
		}
		if (rig.mode === 'hang' && rig.hy + REACH >= WATER - 2 && clock > nextRipple) { nextRipple = clock + 0.45; ripples.push({ x: rig.hx + K.rand(-20, 20), t: 0, big: 0 }); }
		for (n = pops.length - 1; n >= 0; n--) { pops[n].t += dt; if (pops[n].t > 0.34) pops.splice(n, 1); }
		for (n = loose.length - 1; n >= 0; n--) { c = loose[n]; c.t += dt; c.vy += 1500 * dt; c.y += c.vy * dt; c.x = K.approach(c.x, rig.hx, 4, dt); if (c.t > 0.55) loose.splice(n, 1); }
		for (n = ripples.length - 1; n >= 0; n--) { ripples[n].t += dt; if (ripples[n].t > 0.9) ripples.splice(n, 1); }
		for (n = drops.length - 1; n >= 0; n--) { c = drops[n]; c.life -= dt; c.vy += 1700 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.life <= 0 || (c.vy > 0 && c.y > WATER + 14)) drops.splice(n, 1); }
		K.fx.update(dt);
	}

	// ---- Drawing ----
	// Draws a sprite centred on a point. At its own size it is copied pixel for pixel, which is sharper and far cheaper where
	// the canvas is drawn by the processor.
	function put(ctx, c, cx, cy, sc) {
		var w = c.width / rs * sc, h = c.height / rs * sc;
		if (M && sc > 0.999999 && sc < 1.000001) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
	}
	// The same for a sprite inside the scene, which has its own offset and scale. Only called while M is set.
	function stamp(ctx, c, x, y) {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(c, Math.round(M.a * sx(x) + M.e - c.width / 2), Math.round(M.d * sy(y) + M.f - c.height / 2));
		ctx.setTransform(M.a * L.sk, 0, 0, M.d * L.sk, M.a * L.sx + M.e, M.d * L.sy + M.f);
	}
	function limb(ctx, x0, y0, jointX, jointY, x1, y1, w, color) {
		ctx.lineCap = ctx.lineJoin = 'round';
		ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(jointX, jointY); ctx.lineTo(x1, y1);
		ctx.lineWidth = w + 6; ctx.strokeStyle = 'rgba(10,14,24,.85)'; ctx.stroke();
		ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
	}
	function drawArm(ctx, side, handX, handY, color) {
		var elbowX = side * 63 + (handX - side * 60) * 0.4, elbowY = 144 + (handY - 35) * 0.3;
		limb(ctx, side * 24, 184, elbowX, elbowY, handX, handY, 13, color);
		dot(ctx, handX, handY, 11, '#ffffff');
	}
	function drawLeg(ctx, side, angle) {
		var hipX = side * 17, hipY = 238, shin = angle * 0.65 + side * 0.12;
		var kneeX = hipX + Math.sin(angle) * 33, kneeY = hipY + Math.cos(angle) * 33;
		var footX = kneeX + Math.sin(shin) * 32, footY = kneeY + Math.cos(shin) * 32;
		limb(ctx, hipX, hipY, kneeX, kneeY, footX, footY, 15, '#2b3350');
		ctx.beginPath(); ctx.ellipse(footX + side * 2, footY, 13, 9, -shin * 0.6, 0, 6.2832);
		ctx.fillStyle = '#f1f3f5'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,24,.85)'; ctx.stroke();
	}
	function dot(ctx, x, y, r, color) {
		ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = color; ctx.fill();
		ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,24,.85)'; ctx.stroke();
	}
	function bounce(t) {
		if (t < 0.3636) return 7.5625 * t * t;
		if (t < 0.7273) { t -= 0.5455; return 7.5625 * t * t + 0.75; }
		if (t < 0.9091) { t -= 0.8182; return 7.5625 * t * t + 0.9375; }
		t -= 0.9545; return 7.5625 * t * t + 0.984375;
	}
	function drawRig(ctx) {
		var p = rig.p, hx = rig.hx, hy = rig.hy, alive = aliveCount(), fall = rig.mode === 'fall', cheer = ended === 'won';
		var danger = fall || cheer ? 0 : 1 - K.clamp((alive - 1) / Math.max(1, LIVES - 1), 0, 1), amp, freq, la, lb, n, b, pass, s, kx, ky, e;
		var jx = danger > 0.95 && !K.calm ? Math.sin(clock * 43) * 1.6 : 0;
		ctx.globalAlpha = rig.alpha;
		// Strings, all in one stroke: from each balloon's knot to the ring the rider hangs from.
		if (alive) {
			ctx.beginPath();
			for (n = 0; n < rig.bal.length; n++) {
				b = rig.bal[n];
				if (!b.alive) continue;
				kx = b.wx - Math.sin(b.tilt) * KNOT; ky = b.wy + Math.cos(b.tilt) * KNOT;
				ctx.moveTo(kx, ky); ctx.quadraticCurveTo((kx + hx) / 2 + (hx - kx) * 0.16, (ky + hy) / 2 + 26, hx, hy);
			}
			ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,14,24,.3)'; ctx.stroke();
			ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
		}
		for (n = 0; n < loose.length; n++) {
			b = loose[n]; ctx.globalAlpha = rig.alpha * K.clamp(1 - b.t / 0.55, 0, 1);
			ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(b.x + 30, (b.y + hy) / 2, hx, hy); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
		}
		ctx.globalAlpha = rig.alpha;
		// Balloons on the longer strings first, so the nearer row overlaps them.
		for (pass = 0; pass < 2; pass++) for (n = 0; n < rig.bal.length; n++) {
			b = rig.bal[n];
			if (!b.alive || b.row !== pass) continue;
			s = BS * (rig.mode === 'enter' ? K.back((rig.t - 0.1 - n * 0.05) / 0.35) : 1) * (b.doomed && !K.calm ? 1 + Math.sin(clock * 55) * 0.035 : 1);
			if (s <= 0) continue;
			if (M && s === BS) stamp(ctx, balloonAt(b.color, b.step), b.wx, b.wy);
			else { ctx.save(); ctx.translate(b.wx, b.wy); ctx.rotate(b.tilt); ctx.drawImage(balloon(b.color), -100 * s, -100 * s, 200 * s, 250 * s); ctx.restore(); }
		}
		for (n = 0; n < pops.length; n++) {
			b = pops[n]; e = b.t / 0.34;
			ctx.globalAlpha = 1 - e; ctx.lineCap = 'round'; ctx.lineWidth = 9 * (1 - e) + 1; ctx.strokeStyle = '#ffffff';
			ctx.beginPath(); ctx.arc(b.x, b.y, 36 + 74 * K.out(e), 0, 6.2832); ctx.stroke();
			ctx.beginPath();
			for (s = 0; s < 8; s++) { ctx.moveTo(b.x + Math.cos(s * 0.7854) * (50 + 60 * e), b.y + Math.sin(s * 0.7854) * (50 + 60 * e)); ctx.lineTo(b.x + Math.cos(s * 0.7854) * (78 + 80 * e), b.y + Math.sin(s * 0.7854) * (78 + 80 * e)); }
			ctx.stroke();
		}
		ctx.globalAlpha = rig.alpha;
		// The rider: legs kick harder the nearer the water gets.
		amp = fall ? 0.75 : cheer ? 0.5 : 0.1 + 0.55 * danger * danger; freq = fall ? 16 : cheer ? 9 : 2.6 + 9 * danger;
		la = -rig.th * 0.5 - (0.5 + 0.5 * Math.sin(clock * freq)) * amp;
		lb = -rig.th * 0.5 + (0.5 + 0.5 * Math.sin(clock * freq + 1.7)) * amp;
		ctx.save();
		ctx.translate(hx + jx, hy); ctx.rotate(rig.th); ctx.scale(RS, RS);
		if (!fall) {
			ctx.beginPath(); ctx.moveTo(-62, 34); ctx.lineTo(0, 0); ctx.lineTo(62, 34);
			ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(10,14,24,.3)'; ctx.stroke();
			ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
			K.rr(ctx, -78, 27, 156, 15, 7.5); ctx.fillStyle = '#c98a4b'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,24,.85)'; ctx.stroke();
			K.rr(ctx, -72, 30, 144, 4, 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
			dot(ctx, 0, 0, 7, '#e9ecef');
		}
		drawLeg(ctx, -1, la);
		drawLeg(ctx, 1, lb);
		if (fall) {
			drawArm(ctx, -1, -64 + Math.sin(clock * 17) * 18, 74 + Math.cos(clock * 17) * 14, p.color);
			drawArm(ctx, 1, 64 - Math.sin(clock * 17 + 1) * 18, 74 + Math.cos(clock * 17 + 1) * 14, p.color);
		} else {
			drawArm(ctx, -1, -60, 35, p.color);
			if (cheer) drawArm(ctx, 1, 92 + Math.sin(clock * 11) * 14, 62, p.color);
			else drawArm(ctx, 1, 60, 35, p.color);
		}
		drawTorso(ctx);
		ctx.restore();
		ctx.globalAlpha = 1;
	}
	// After a dunking: the rider comes up for air and waves, to show that no harm was done.
	function drawSwimmer(ctx) {
		var p = rig.p, e = K.clamp((rig.t - 0.28) / 0.45, 0, 1), x = rig.x, cut = WATER + 12, y, wave;
		if (rig.mode === 'sink') e = 1;
		if (e <= 0) return;
		y = WATER - 74 + Math.sin(clock * 2.2) * 5 + (1 - K.back(e)) * 150 + (rig.mode === 'sink' ? rig.t * 110 : 0);
		wave = Math.sin(clock * 9) * 12;
		ctx.globalAlpha = rig.alpha;
		// Everything below the surface is out of sight.
		ctx.save(); ctx.beginPath(); ctx.rect(x - 200, y - 260, 400, cut - y + 260); ctx.clip();
		ctx.translate(x, y - 118 * RS); ctx.scale(RS, RS);
		drawArm(ctx, 1, 82 + wave, 72, p.color);
		drawTorso(ctx);
		ctx.restore();
		ctx.beginPath(); ctx.ellipse(x, cut, 78, 9, 0, 0, 6.2832); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
		ctx.globalAlpha = 1;
	}
	function drawScene(ctx) {
		var n, o, e, r, w = rig.nameW;
		ctx.save(); ctx.translate(L.sx, L.sy); ctx.scale(L.sk, L.sk);
		if (M) stamp(ctx, poolBack(), 260, WATER + 5); else ctx.drawImage(poolBack(), 10, WATER - 40, 500, 90);
		// Light moving on the water.
		ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff';
		for (n = 0; n < 4; n++) {
			o = 110 + (clock * (14 + n * 5) + n * 97) % 300;
			ctx.globalAlpha = 0.5 * Math.sin((o - 110) / 300 * 3.1416);
			ctx.beginPath(); ctx.moveTo(o, WATER - 6 + n * 7); ctx.lineTo(o + 30 - n * 4, WATER - 6 + n * 7); ctx.stroke();
		}
		for (n = 0; n < ripples.length; n++) {
			o = ripples[n]; if (o.t <= 0) continue;
			e = o.t / 0.9; r = (o.big ? 50 : 14) + (o.big ? 150 : 44) * K.out(e);
			ctx.globalAlpha = (1 - e) * 0.85; ctx.beginPath(); ctx.ellipse(K.clamp(o.x, 60 + r, 460 - r), WATER + 6, r, r * 0.1, 0, 0, 6.2832); ctx.lineWidth = 3; ctx.stroke();
		}
		ctx.globalAlpha = 1;
		ctx.save(); ctx.translate(420, WATER - 6 + Math.sin(clock * 1.9 + 1) * 3 - rig.splash * rig.splash * 46); ctx.rotate(Math.sin(clock * 1.4) * 0.07 - rig.splash * 0.5); ctx.drawImage(duck(), -52, -64, 96, 80); ctx.restore();
		if (rig.mode === 'swim' || rig.mode === 'sink') drawSwimmer(ctx);
		else if (rig.mode !== 'gone') drawRig(ctx);
		for (n = 0; n < drops.length; n++) { o = drops[n]; ctx.globalAlpha = Math.min(1, o.life * 3); ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.2832); ctx.fillStyle = '#d0ebff'; ctx.fill(); }
		ctx.globalAlpha = 1;
		if (M) stamp(ctx, poolFront(), 260, WATER + 46); else ctx.drawImage(poolFront(), 10, WATER - 4, 500, 100);
		// The pool carries the name of whoever is up there.
		if (rig.name && rig.mode !== 'gone') {
			ctx.globalAlpha = rig.mode === 'sink' || rig.mode === 'leave' ? K.clamp(1 - rig.t / 0.4, 0, 1) : rig.mode === 'enter' ? K.clamp(rig.t / 0.4, 0, 1) : 1;
			K.panel(ctx, SW / 2 - w / 2 - 20, 852, w + 40, 38, 19, 'rgba(12,16,28,.92)');
			K.label(ctx, rig.name, SW / 2, 871, 24);
			ctx.globalAlpha = 1;
		}
		// Until somebody guesses, the rider asks chat for help the wordless way.
		if (phase === 'play' && rig.mode === 'hang' && !crew.length && clock - lastVote > 4) K.bubble(ctx, rig.hx + 132, rig.hy + 164, 0.66, clock);
		ctx.restore();
	}
	function drawLeaders(ctx) {
		var T = L.top, w = (T.w - 36) / 3, n, stale = !spr.top;
		if (!shown.length) return;
		for (n = 0; n < shown.length; n++) if (topSeen[n * 2] !== shown[n].p.photo || topSeen[n * 2 + 1] !== shown[n].p.name) stale = true;
		if (stale) {
			for (n = 0; n < shown.length; n++) { topSeen[n * 2] = shown[n].p.photo; topSeen[n * 2 + 1] = shown[n].p.name; }
			spr.top = K.layer(T.w * rs, 112 * rs, function (g) { g.scale(rs, rs); K.top3(g, shown, (3 - shown.length) * (w + 18) / 2, 16, T.w); });
		}
		put(ctx, spr.top, T.x + T.w / 2, T.y + 40, 1 + topPop * 0.07);
	}
	function drawWord(ctx) {
		var cells = cur.cells, size = cur.size, out = phase === 'out' ? K.ease(phaseT / 0.45) : 0, n, c, e, f, sc, dy, a, kind, squash, lift, sprite;
		// The clue.
		if (cur.clue) {
			e = phase === 'intro' ? K.clamp(phaseT / 0.3, 0, 1) : 1;
			ctx.globalAlpha = e * (1 - out);
			put(ctx, cur.clueSprite, cur.clueX, cur.clueY + out * 26, phase === 'intro' ? 0.8 + 0.2 * K.back(e) : 1);
		}
		for (n = 0; n < cells.length; n++) {
			c = cells[n]; sc = 1; dy = out * 26; a = 1 - out;
			if (phase === 'intro') { e = K.clamp((phaseT - 0.12 - n * 0.035) / 0.35, 0, 1); if (e <= 0) continue; sc = 0.4 + 0.6 * K.back(e); a = Math.min(1, e * 3); }
			kind = !c.key ? 'f' : c.vis ? c.kind : 'h';
			// A win runs along the word as a wave of gold.
			if (ended === 'won' && c.key) { e = phase === 'won' ? (phaseT - 0.15 - n * 0.05) / 0.45 : 1; if (e > 0 && c.vis) kind = 'g'; if (e > 0 && e < 1) dy -= Math.sin(e * 3.1416) * size * 0.24; }
			ctx.globalAlpha = a;
			f = c.flip >= 0 ? (clock - c.flip) / 0.34 : -1;
			if (f > 0 && f < 1) {
				// Turning over: the tile narrows to its edge, then opens showing the letter.
				squash = Math.max(0.04, Math.abs(Math.cos(f * 3.1416))); lift = 1 + Math.sin(f * 3.1416) * 0.14;
				sprite = tile(f < 0.5 ? 'h' : kind === 'h' ? c.kind : kind, c.ch);
				ctx.drawImage(sprite, c.x - sprite.width / rs * squash * lift / 2, c.y + dy - sprite.height / rs * lift / 2, sprite.width / rs * squash * lift, sprite.height / rs * lift);
			} else put(ctx, tile(kind, c.ch), c.x, c.y + dy, sc);
		}
		ctx.globalAlpha = 1;
	}
	// A key doing something of its own this frame is drawn by itself, not as part of the keyboard picture.
	function busyKey(k, lead) { return k === lead || k.shake > 0 || clock - k.pop < 0.25; }
	function keyX(k, cap) { return Math.round((k.x - L.keys.x + PAD) * rs - cap.width / 2); }
	function keyY(k, cap) { return Math.round((k.y - L.keys.y + PAD) * rs - cap.height / 2); }
	// Every key at rest as one picture, put together again only when a key changes: one copy a frame instead of one per key.
	// Keys inside it and keys drawn singly are both placed from the picture's corner, so they land on the same pixels.
	function keyboard(lead) {
		var R = L.keys, w = Math.ceil((R.w + PAD * 2) * rs), h = Math.ceil((R.h + PAD * 2) * rs), sig = w + 'x' + h + '@' + Math.round(rs * 1000) + ':', c = board.canvas, n, k, g, cap;
		for (n = 0; n < keys.length; n++) sig += busyKey(keys[n], lead) ? 'x' : keys[n].state;
		if (c && board.sig === sig) return c;
		if (!c) c = board.canvas = document.createElement('canvas');
		if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
		g = c.getContext('2d'); g.clearRect(0, 0, w, h);
		for (n = 0; n < keys.length; n++) { k = keys[n]; if (busyKey(k, lead)) continue; cap = keycap(k.k, k.state); g.drawImage(cap, keyX(k, cap), keyY(k, cap)); }
		board.sig = sig;
		return c;
	}
	function drawKeys(ctx) {
		var lead = phase === 'play' && !locked ? leader() : null, B = L.bar, whole = M && phase !== 'intro', ox = 0, oy = 0, n, k, x, y, sc, a, e, state, m, j, from, v, o, age, cap;
		if (keysA < 0.01) return;
		if (whole) {
			ox = Math.round(M.a * (L.keys.x - PAD) + M.e); oy = Math.round(M.d * (L.keys.y - PAD) + M.f);
			ctx.globalAlpha = keysA; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(keyboard(lead), ox, oy); ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		}
		if (COMMAND && barA < 0.98 && phase !== 'intro') {
			for (n = 0; n < keys.length && keys[n].state; n++) {}
			ctx.globalAlpha = (1 - barA) * keysA;
			put(ctx, hintChip(COMMAND + ' ' + (keys[n] || keys[0]).k.toLowerCase()), B.x + B.w / 2, B.y + B.h / 2, 1);
		}
		if (barA > 0.02) {
			ctx.globalAlpha = barA * keysA;
			K.bar(ctx, B.x, B.y, B.w, B.h, windowOpen ? K.clamp((windowEnd - clock) / Math.max(0.01, windowEnd - windowStart), 0, 1) : 0, windowOpen && windowEnd - clock < 1 ? '#ff8787' : '#ffffff');
		}
		for (n = 0; n < keys.length; n++) {
			k = keys[n]; x = k.x; y = k.y; sc = 1; a = keysA; state = k.state;
			if (phase === 'intro') { e = K.clamp((phaseT - 0.3 - n * 0.014) / 0.3, 0, 1); if (e <= 0) continue; sc = 0.5 + 0.5 * K.back(e); a *= Math.min(1, e * 3); }
			if (k === lead) {
				state = 3; y -= 6;
				ctx.globalAlpha = a * (K.calm ? 0.5 : 0.42 + Math.sin(clock * 8) * 0.16); ctx.globalCompositeOperation = 'lighter';
				put(ctx, leadGlow(), x, y, 1);
				ctx.globalCompositeOperation = 'source-over';
			}
			if (k.shake > 0) x += Math.sin(k.shake * 70) * 9 * k.shake / 0.4;
			age = clock - k.pop;
			if (age < 0.25) sc *= 1 + Math.sin(age / 0.25 * 3.1416) * 0.14;
			ctx.globalAlpha = a;
			if (!whole || busyKey(k, lead)) {
				cap = keycap(k.k, state);
				if (whole && sc === 1 && x === k.x) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cap, ox + keyX(k, cap), oy + keyY(k, cap) + Math.round((y - k.y) * rs)); ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f); }
				else put(ctx, cap, x, y, sc);
			}
			// Who wants this letter: the latest three faces, and a count once there are more.
			m = Math.min(3, k.votes.length); from = k.votes.length - m;
			for (j = 0; j < m; j++) { v = k.votes[from + j]; votePos(k, j, m); K.face(ctx, v.p, VX, VY - (k === lead ? 6 : 0), VR * K.back((clock - v.at) / 0.25)); }
			if (k.votes.length > 3) K.label(ctx, String(k.votes.length), k.x + L.kw / 2 - 11, y + L.kh / 2 - 31, 22, '#ffe066', 'right');
		}
		for (n = 0; n < ghosts.length; n++) {
			o = ghosts[n];
			if (o.kind === 1) { ctx.globalAlpha = keysA * (1 - K.clamp((o.t - 0.36) / 0.26, 0, 1)); K.face(ctx, o.p, o.x, o.y - Math.sin(Math.min(1, o.t / 0.45) * 3.1416) * 30, o.r); }
			else if (o.kind === 2) { ctx.globalAlpha = keysA * K.clamp(1 - o.t / 0.5, 0, 1); K.face(ctx, o.p, o.x, o.y + o.t * o.t * 420, o.r); }
			else if (o.t < 0.2) { ctx.globalAlpha = keysA * (1 - o.t / 0.2); K.face(ctx, o.p, o.x, o.y, o.r * (1 - o.t / 0.2 * 0.5)); }
		}
		ctx.globalAlpha = 1;
	}
	function drawChips(ctx) {
		var n, c, e, d, x0, y0, x1, y1, x, y, s0 = L.kh * 0.95, s1, size, sprite;
		for (n = 0; n < chips.length; n++) {
			c = chips[n]; e = (clock - c.at) / c.dur; x0 = c.k.x; y0 = c.k.y - 10; sprite = chip(c.k.k, !c.cell);
			if (c.cell) { x1 = c.cell.x; y1 = c.cell.y; s1 = cur.size * 0.82; } else { x1 = sx(c.bal.wx); y1 = sy(c.bal.wy); s1 = 60 * L.sk; }
			if (e <= 0) { size = s0 * K.back((clock - c.t0) / 0.2); x = x0; y = y0; }
			else { d = K.ease(e); x = K.lerp(x0, x1, d); y = K.lerp(y0, y1, d) - Math.sin(d * 3.1416) * (c.cell ? 90 : 46); size = K.lerp(s0, s1, d); }
			if (c.cell) ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
			else { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.max(0, e) * 7); ctx.drawImage(sprite, -size / 2, -size / 2, size, size); ctx.restore(); }
		}
	}
	// A solved word: its star in the middle with a crown, and the chatters who helped on either side.
	function drawWin(ctx) {
		var R = L.keys, cx = R.x + R.w / 2, cy = R.y + R.h / 2 - 34, r = 86, t = phase === 'out' ? 99 : phaseT - 0.3, fade = phase === 'out' ? 1 - K.ease(phaseT / 0.35) : 1, e, n, he, a;
		if (!mvp || t <= 0) return;
		e = K.clamp(t / 0.6, 0, 1);
		ctx.globalAlpha = K.clamp((t - 0.3) / 0.4, 0, 1) * fade;
		ctx.save(); ctx.translate(cx, cy); ctx.rotate(clock * 0.3); ctx.drawImage(rays(), -r * 2.9, -r * 2.9, r * 5.8, r * 5.8); ctx.restore();
		K.glow(ctx, cx, cy, r * 1.9, '#ffd43b', 0.5, true);
		for (n = 0; n < helpers.length; n++) {
			he = K.clamp((t - 0.55 - n * 0.07) / 0.3, 0, 1);
			if (he <= 0) continue;
			ctx.globalAlpha = Math.min(1, he * 2) * fade;
			K.face(ctx, helpers[n].p, cx + (n % 2 ? 1 : -1) * (r + 58 + Math.floor(n / 2) * 64), cy + 22 - Math.abs(Math.sin(clock * 5 + n)) * 9, 28 * K.back(he));
		}
		ctx.globalAlpha = Math.min(1, e * 4) * fade;
		K.bigFace(ctx, mvp.p, cx, cy - (1 - bounce(e)) * 300, r);
		if (t > 0.6) K.crown(ctx, cx, cy - r + 16, 46 * K.back((t - 0.6) / 0.3));
		if (t > 0.5) {
			a = K.clamp((t - 0.5) / 0.3, 0, 1);
			ctx.globalAlpha = a * fade;
			K.panel(ctx, cx - mvpW / 2 - 24, cy + r + 12, mvpW + 48, 52, 26, 'rgba(12,16,28,.95)');
			K.label(ctx, mvpName, cx, cy + r + 38, mvpSize);
			K.text(ctx, '+' + Math.round(mvp.pts * K.out((t - 0.6) / 0.8)), cx, cy + r + 96, 42, '#ffe066');
		}
		ctx.globalAlpha = 1;
	}
	function draw() {
		var ctx = K.begin(st, box);
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		if (!cur) { K.bubble(ctx, L.W / 2, L.H / 2, 1.2, clock); return; }
		drawLeaders(ctx);
		drawScene(ctx);
		drawWord(ctx);
		drawKeys(ctx);
		if (ended === 'won') drawWin(ctx);
		drawChips(ctx);
		K.fx.draw(ctx);
	}

	// Demo chat: a crowd that mostly agrees, is sometimes wrong together, and now and then blurts out the answer.
	if (K.demo) K.every(function () {
		var name = K.pick(K.names), right = [], wrong = [], n, k, pick;
		if (!cur || phase !== 'play' || locked) return;
		if (cur.hidden <= Math.max(1, Math.floor(cur.letters * 0.3)) && Math.random() < 0.06) { K.say(name, cur.text.toLowerCase()); return; }
		for (n = 0; n < keys.length; n++) { k = keys[n]; if (!k.state) (cur.cells.some(function (c) { return c.key === k.k && !c.shown; }) ? right : wrong).push(k); }
		right.sort(function (a, b) { return a.order - b.order; }); wrong.sort(function (a, b) { return a.order - b.order; });
		if (right.length && (Math.random() < luck || !wrong.length)) pick = Math.random() < 0.7 ? right[0] : K.pick(right);
		else pick = wrong[Math.floor(Math.random() * Math.min(2, wrong.length))];
		if (pick) K.say(name, pick.k.toLowerCase());
	}, 240, 760);

	window.SSNLastBalloon = {
		state: function () {
			var votes = {}, scores = {}, pattern = '', n, c, over = phase === 'won' || phase === 'lost' || phase === 'out';
			keys.forEach(function (k) { if (k.votes.length) votes[k.k] = k.votes.length; });
			Object.keys(totals).forEach(function (k) { scores[totals[k].p.name] = totals[k].total; });
			for (n = 0; cur && n < cur.cells.length; n++) { c = cur.cells[n]; pattern += (n && c.word !== cur.cells[n - 1].word ? ' ' : '') + (c.key && !c.shown ? '_' : c.ch); }
			return {
				phase: phase === 'boot' ? 'idle' : phase, word: number, lives: lives, max: LIVES, balloons: aliveCount(), pattern: pattern, clue: cur ? cur.clue : '',
				used: keys.filter(function (k) { return k.state; }).map(function (k) { return k.k; }).join(''), keys: keys.length, votes: votes,
				closing: windowOpen ? Math.max(0, windowEnd - clock) : 0, rider: rig.p && !rig.p.mascot ? rig.p.name : null,
				// The answer is only given out once the word is over.
				answer: over && cur ? cur.text : '', scores: scores, wins: wins, losses: losses
			};
		}
	};

	(function () {
		var own = alphabet(custom()), set = own.list.length ? own : alphabet(builtIn());
		deck = shuffle(set.list);
		keys = set.keys.map(function (k) { return (keyOf[k] = { k: k, x: 0, y: 0, state: 0, votes: [], firstAt: 0, shake: 0, pop: -9, order: 0 }); });
		st.onresize();
		if (deck.length) startWord();
	})();
	K.loop(update, draw);
	K.start();
})();
