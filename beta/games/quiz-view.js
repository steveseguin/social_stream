/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Quiz view: everything the quiz games draw. quiz-kit.js runs the show and calls in here; nothing in this file decides anything.
// A wide and a tall layout in their own design units, painted into layers once per round and copied to the canvas each frame.
(function () {
	'use strict';
	var QZ = window.SSNQuiz = window.SSNQuiz || {};
	QZ.view = function (Q) {
		var K = Q.K, st = Q.st, S = Q.S, T = Q.T, V = {};
		var PAD = 26, IN = 0.62, TRAY_MAX = 44, B = 14, LIP = 10, CELLS = [6, 10, 16, 26, 44], ZOOM = [0.17, 0.27, 0.42, 0.6, 0.8], WIPE = [0, 0.14, 0.28, 0.42, 0.56];
		var STYLES = { emoji: ['mosaic', 'shadow', 'zoom', 'spot', 'tiles'], flag: ['tiles', 'spot', 'zoom'], url: ['mosaic', 'tiles', 'zoom', 'spot'] };
		var SKIN = {
			dark: { top: 'rgba(44,55,92,.96)', bot: 'rgba(24,31,56,.96)', lip: 'rgba(8,11,22,.92)', edge: 'rgba(255,255,255,.16)', ink: '#fff' },
			light: { top: '#ffffff', bot: '#e3e9f6', lip: '#93a1c4', edge: 'rgba(255,255,255,.95)', ink: '#1b2440' },
			gold: { top: '#ffe98a', bot: '#ffc233', lip: '#b8790a', edge: 'rgba(255,255,255,.65)', ink: '#4a2f00' },
			miss: { top: '#ff9a9a', bot: '#f0606b', lip: '#a8323f', edge: 'rgba(255,255,255,.4)', ink: '#ffffff' }
		};
		var MEDAL = [
			{ a: '#ffe98a', b: '#f5b301', lip: '#a66d00', ink: '#5b3c00', num: '#ffe066' },
			{ a: '#f4f6fb', b: '#b4bccd', lip: '#6f788d', ink: '#3a4254', num: '#e6ebf5' },
			{ a: '#f3bb88', b: '#cd7f43', lip: '#874a1c', ink: '#4f2a0d', num: '#f5c093' }
		];
		var POD_WIDE = [{ x: 370, w: 360, top: 420, r: 140, name: 84, score: 166, size: 70 }, { x: 30, w: 340, top: 500, r: 104, name: 68, score: 136, size: 54 }, { x: 730, w: 340, top: 560, r: 96, name: 56, score: 114, size: 46 }];
		var POD_TALL = [{ x: 370, w: 360, top: 470, r: 165, name: 96, score: 196, size: 84 }, { x: 30, w: 340, top: 590, r: 138, name: 80, score: 160, size: 62 }, { x: 730, w: 340, top: 680, r: 128, name: 70, score: 140, size: 54 }];

		// ---- Layout ----
		var L = { W: 1600, H: 900, wide: true, stage: {}, slots: [{}, {}, {}], tiles: {}, tray: {}, ring: { x: 0, y: 0, r: 40 }, dots: { x: 0, y: 0 }, board: null, pod: POD_WIDE, ps: 1, pox: 0, poy: 0, pb: 720 };
		var box = { x: 0, y: 0, s: 1 }, rs = 1, M = null, dirty = true, spr = {}, banner = null, flash = 0, pod = null, nextConfetti = 0, podShift = 0;
		// Most of a round nothing on screen moves, so only the parts that change are repainted, and often nothing at all.
		// Z holds until when each part is still moving; seen is what was last noticed, to tell when something new happens.
		var Z = { stage: 0, tiles: 0, slots: 0, tray: 0 }, tail = {}, seen = { phase: '', stageAt: -9, hinted: 0, lifted: -1, photos: -1 }, hold = 2, ringAt = 0, wigAt = -99, drawnAt = 0;
		// The chat bubble sits still and gives a short wiggle now and then: when a round opens, when someone types, and
		// every few seconds in between. Its time runs one full turn per wiggle so it ends exactly where it rests.
		function wiggle() { if (S.clock - wigAt > 1.4) wigAt = S.clock; }
		function bubbleTime(u) { return u >= 0 && u < 1.4 ? u / 1.4 * 6.2832 : 0; }
		function touch(name, secs) { Z[name] = Math.max(Z[name], S.clock + secs); tail[name] = true; }
		// True while a part is moving, and for one frame after so it is left drawn at rest. A part that was touched
		// while nothing was being drawn (a hidden source) still gets that one frame.
		function due(name) {
			if (S.clock < Z[name]) { tail[name] = true; return true; }
			if (tail[name]) { tail[name] = false; return true; }
			return false;
		}
		function rect(r, x, y, w, h) { r.x = x; r.y = y; r.w = w; r.h = h; }
		st.onresize = function () {
			var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, fit, s, n;
			L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1580;
			fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
			s = box.s = Math.min(fit, fit * (wide ? 0.86 : 0.94) * K.scale);
			box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
			box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
			if (wide) {
				rect(L.stage, 0, 108, 1090, 500);
				for (n = 0; n < 3; n++) rect(L.slots[n], 1120, 108 + n * 172, 480, 156);
				rect(L.tiles, 0, 632, 1600, 150); rect(L.tray, 60, 806, 1480, 72);
				L.ring.x = 1552; L.ring.y = 46; L.dots.x = 1040; L.dots.y = 46;
			} else {
				rect(L.stage, 0, 132, 1000, 640);
				for (n = 0; n < 3; n++) rect(L.slots[n], 0, 1010 + n * 154, 1000, 140);
				rect(L.tiles, 0, 796, 1000, 190); rect(L.tray, 0, 1486, 1000, 76);
				L.ring.x = 952; L.ring.y = 46; L.dots.x = 500; L.dots.y = 108;
			}
			L.pod = wide ? POD_WIDE : POD_TALL; L.pb = wide ? 720 : 940;
			L.ps = Math.min(L.W / 1100, L.H / (L.pb + 40)); L.pox = (L.W - 1100 * L.ps) / 2; L.poy = (L.H - (L.pb + 40) * L.ps) / 2 + 20 * L.ps;
			rs = K.clamp(st.k * s, 0.25, 2);
			// The parts of the screen that can change on their own. Each holds everything that moves inside it, and its
			// edges run through the gaps between things or across flat pictures, never through a curve or a letter: a
			// shape cut by an edge would be smoothed a shade differently than in a whole repaint.
			L.z = {
				ring: { x: L.ring.x - 100, y: L.ring.y - 100, w: 200, h: 194 },
				stage: { x: L.stage.x - 40, y: L.stage.y - 30, w: L.stage.w + 80, h: L.stage.h + 50 },
				tiles: { x: L.tiles.x - 40, y: L.tiles.y - 20, w: L.tiles.w + 80, h: L.tiles.h + 40 },
				slots: { x: L.slots[0].x - 30, y: L.slots[0].y - 8, w: L.slots[0].w + 60, h: L.slots[2].y + L.slots[2].h - L.slots[0].y + 16 },
				tray: { x: L.tray.x - 40, y: L.tray.y - 50, w: L.tray.w + 80, h: L.tray.h + 90 },
				bubble: { x: L.tray.x + 10, y: L.tray.y - 6, w: 100, h: L.tray.h + 10 },
				idle: { x: L.W / 2 - 330, y: L.H / 2 - 220, w: 660, h: 430 }
			};
			dirty = true;
		};

		// ---- Small painters ----
		function shade(hex, f) {
			var n = parseInt(hex.slice(1), 16);
			return 'rgb(' + Math.min(255, Math.round(((n >> 16) & 255) * f)) + ',' + Math.min(255, Math.round(((n >> 8) & 255) * f)) + ',' + Math.min(255, Math.round((n & 255) * f)) + ')';
		}
		function skinOf(color) { return { top: color, bot: shade(color, 0.8), lip: shade(color, 0.5), edge: 'rgba(255,255,255,.32)', ink: '#fff' }; }
		// A chunky rounded block: a face with a darker lip under it. h is the whole height, lip included.
		function slab(g, w, h, r, c, lip) {
			var fh = h - lip, grad = g.createLinearGradient(0, 0, 0, fh);
			g.save(); g.shadowColor = 'rgba(4,8,20,.42)'; g.shadowBlur = 14 * rs; g.shadowOffsetY = 6 * rs;
			K.rr(g, 0, lip, w, fh, r); g.fillStyle = c.lip; g.fill(); g.restore();
			grad.addColorStop(0, c.top); grad.addColorStop(1, c.bot);
			K.rr(g, 0, 0, w, fh, r); g.fillStyle = grad; g.fill();
			K.rr(g, 1.5, 1.5, w - 3, fh - 3, Math.max(0, r - 1.5)); g.lineWidth = 3; g.strokeStyle = c.edge; g.stroke();
		}
		function layer(w, h, paint) { return K.layer((w + PAD * 2) * rs, (h + PAD * 2) * rs, function (g) { g.scale(rs, rs); g.translate(PAD, PAD); paint(g, w, h); }); }
		// Draws a layer centred on a point. At its own size it is copied pixel for pixel, which costs far less where the
		// canvas is drawn by the processor. sy squeezes it for a flip.
		function put(ctx, c, cx, cy, sc, sy) {
			var w = c.width / rs * sc, h = c.height / rs * (sy === undefined ? sc : sy);
			if (M && sy === undefined && sc > 0.999999 && sc < 1.000001) {
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				ctx.drawImage(c, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2));
				ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
			} else ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
		}
		function inRect(ctx, c, r, sc, dy, sy) { put(ctx, c, r.x + r.w / 2, r.y + r.h / 2 + (dy || 0), sc === undefined ? 1 : sc, sy); }
		// The same for a layer with no margin, placed by its corner.
		function blit(ctx, c, x, y, w, h) {
			if (M && Math.abs(c.width - w * rs) < 1.5 && Math.abs(c.height - h * rs) < 1.5) {
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				ctx.drawImage(c, Math.round(M.a * x + M.e), Math.round(M.d * y + M.f));
				ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
			} else ctx.drawImage(c, x, y, w, h);
		}
		// Text fitting: wrap, then shrink until the lines fit. A word is only split when it cannot fit at the smallest size.
		var splitWord = false;
		function wrap(g, text, maxW) {
			var words = text.split(' '), lines = [], line = '', n, test, chars, i;
			splitWord = false;
			for (n = 0; n < words.length; n++) {
				test = line ? line + ' ' + words[n] : words[n];
				if (g.measureText(test).width <= maxW) { line = test; continue; }
				if (line) lines.push(line);
				line = words[n];
				while (g.measureText(line).width > maxW && line.length > 1) {
					chars = Array.from(line);
					for (i = chars.length - 1; i > 1 && g.measureText(chars.slice(0, i).join('')).width > maxW; i--) {}
					lines.push(chars.slice(0, i).join('')); line = chars.slice(i).join(''); splitWord = true;
				}
			}
			if (line) lines.push(line);
			return lines;
		}
		function fitText(g, text, maxW, maxH, big, small, weight) {
			var size = big, lines;
			for (;;) {
				g.font = K.font(size, weight);
				lines = wrap(g, text, maxW);
				if ((lines.length * size * 1.18 <= maxH && !splitWord) || size <= small) return { size: size, lines: lines, weight: weight };
				size = Math.max(small, size - Math.max(1, Math.round(size * 0.06)));
			}
		}
		function drawLines(g, fit, x, cy, align, ink) {
			var n, y = cy - (fit.lines.length - 1) * fit.size * 0.59;
			g.font = K.font(fit.size, fit.weight); g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = ink;
			for (n = 0; n < fit.lines.length; n++, y += fit.size * 1.18) g.fillText(fit.lines[n], x, y);
		}
		// A name cut down until it fits a width at the font already set.
		function fitName(g, name, maxW) {
			var len = 24, out = K.short(name, len);
			while (len > 3 && g.measureText(out).width > maxW) out = K.short(name, --len);
			return out;
		}
		function rays() {
			return K.sprite('quiz:rays', 512, 512, function (g) {
				var grad = g.createRadialGradient(256, 256, 30, 256, 256, 256), n;
				grad.addColorStop(0, 'rgba(255,224,102,.5)'); grad.addColorStop(1, 'rgba(255,224,102,0)');
				g.fillStyle = grad;
				for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, n * 0.5236, n * 0.5236 + 0.2618); g.closePath(); g.fill(); }
			});
		}
		// The mark of a chatter on a streak.
		function flame(ctx, x, y, s, count) {
			var c = K.sprite('quiz:flame', 96, 96, function (g) {
				g.translate(48, 50); g.scale(40, 40);
				g.beginPath(); g.moveTo(0.05, -1); g.bezierCurveTo(0.95, -0.25, 0.8, 0.85, 0, 0.85); g.bezierCurveTo(-0.8, 0.85, -0.9, -0.05, -0.3, -0.5); g.bezierCurveTo(-0.15, -0.15, 0.2, -0.45, 0.05, -1); g.closePath();
				g.fillStyle = '#ff7b1c'; g.fill(); g.lineWidth = 0.16; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
				g.beginPath(); g.moveTo(0.02, -0.2); g.bezierCurveTo(0.5, 0.2, 0.4, 0.68, 0, 0.68); g.bezierCurveTo(-0.42, 0.68, -0.4, 0.2, 0.02, -0.2); g.closePath(); g.fillStyle = '#ffd43b'; g.fill();
			});
			ctx.drawImage(c, x - s, y - s, s * 2, s * 2);
			if (count > 1) K.label(ctx, String(count), x + s * 1.25, y + s * 0.1, s * 1.15, '#ffd8a8');
		}

		// ---- Emoji as pictures ----
		// The glyph trimmed to its own outline and centred, since every font sits its emoji a little differently.
		function emoPaint(str, out, src, font) {
			return function (g) {
				var t = document.createElement('canvas'), tg, d = null, x, y, x0 = src, y0 = src, x1 = -1, y1 = -1, w, h, s;
				t.width = t.height = src; tg = t.getContext('2d');
				tg.font = font + 'px ' + QZ.EMOJI_FONT; tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.fillStyle = '#39445c'; tg.fillText(str, src / 2, src / 2 + font * 0.04);
				try { d = tg.getImageData(0, 0, src, src).data; } catch (_) {}
				if (d) for (y = 0; y < src; y += 2) for (x = 0; x < src; x += 2) if (d[(y * src + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
				if (x1 < 0) { x0 = y0 = 0; x1 = y1 = src - 2; }
				w = x1 - x0 + 2; h = y1 - y0 + 2; s = out * 0.94 / Math.max(w, h);
				g.drawImage(t, x0, y0, w, h, (out - w * s) / 2, (out - h * s) / 2, w * s, h * s);
			};
		}
		// A few small ones are kept; a long-running source would otherwise collect every emoji it ever showed.
		var emoKept = [];
		function emo(str) {
			var n, e;
			for (n = 0; n < emoKept.length; n++) if (emoKept[n].str === str) { e = emoKept.splice(n, 1)[0]; emoKept.push(e); return e.c; }
			e = { str: str, c: K.layer(256, 256, emoPaint(str, 256, 400, 260)) };
			emoKept.push(e);
			if (emoKept.length > 40) emoKept.shift();
			return e.c;
		}

		// ---- A picture round's picture, made once when its round is dealt ----
		function paper(g, w, h) {
			var grad = g.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h / 2, w * 0.75);
			grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#dfe6f6');
			g.fillStyle = grad; g.fillRect(0, 0, w, h);
		}
		function makePic(cur) {
			var e = cur.e, p = e.pic, w, h, cv, sil = null, big, mips, c;
			if (p.type === 'emoji') {
				w = h = 640; big = K.layer(560, 560, emoPaint(p.str, 560, 900, 600));
				cv = K.layer(w, h, function (g) { paper(g, w, h); g.drawImage(big, 60, 60, 520, 520); });
				sil = K.layer(w, h, function (g) {
					var t = K.layer(560, 560, function (tg) { tg.drawImage(big, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = '#1d2540'; tg.fillRect(0, 0, 560, 560); });
					paper(g, w, h); g.drawImage(t, 60, 60, 520, 520);
				});
			} else if (p.type === 'flag') {
				w = 720; h = Math.round(720 / p.ratio);
				cv = K.layer(w, h, function (g) { g.fillStyle = '#c8cfdd'; g.fillRect(0, 0, w, h); try { window.SSNFlags.draw(g, p.id, w, h); } catch (_) {} });
			} else {
				w = p.ratio >= 1 ? 720 : Math.round(720 * p.ratio); h = Math.round(w / p.ratio);
				cv = K.layer(w, h, function (g) {
					var img = cur.img, iw = img.naturalWidth, ih = img.naturalHeight, sw = Math.min(iw, ih * p.ratio), sh = sw / p.ratio;
					g.fillStyle = '#1d2540'; g.fillRect(0, 0, w, h);
					try { g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h); } catch (_) {}
				});
			}
			// Halved copies, so a coarse mosaic is a true average of the picture and not a few stray pixels.
			mips = [cv]; c = cv;
			while (c.width > 12 && c.height > 12) {
				c = (function (from) { return K.layer(Math.ceil(from.width / 2), Math.ceil(from.height / 2), function (g, mw, mh) { g.drawImage(from, 0, 0, mw, mh); }); })(c);
				mips.push(c);
			}
			return { cv: cv, w: w, h: h, sil: sil, mips: mips };
		}
		function mipFor(pic, px) { var m = pic.mips.length - 1; while (m > 0 && pic.mips[m].width < px) m--; return pic.mips[m]; }
		// What stays the same if the window changes size during the round.
		function seed(cur) {
			var v = cur.v = { style: '', pic: null, P: null, dw: 2, dh: 2, fx: K.rand(0.3, 0.7), fy: K.rand(0.3, 0.7), a: K.rand(0, 6.28), b: K.rand(0, 6.28), cols: 0, rows: 0, rank: [], cards: [], etile: [], es: 0 };
			var p = cur.e.pic, list, want, n, order;
			if (cur.kind !== 'pic') return v;
			v.pic = makePic(cur);
			list = STYLES[p.type]; want = K.word('style', '');
			v.style = list.indexOf(want) >= 0 ? want : K.pick(list);
			v.rows = v.pic.w / v.pic.h >= 1.25 ? 4 : 5; v.cols = K.clamp(Math.round(v.rows * v.pic.w / v.pic.h), 4, 8);
			for (order = [], n = 0; n < v.cols * v.rows; n++) order.push(n);
			for (n = order.length - 1; n > 0; n--) { want = Math.floor(Math.random() * (n + 1)); list = order[n]; order[n] = order[want]; order[want] = list; }
			for (n = 0; n < order.length; n++) v.rank[order[n]] = n;
			return v;
		}

		// ---- Layers built for a round (and again if the window changes) ----
		function build() {
			var cur = S.cur, v, n;
			dirty = false;
			spr = { slot: [], filled: [null, null, null], cards: [], hots: [], backs: [], etile: [], mos: {}, rows: null, chip: null, chipBig: null, chipW: 0, dots: null, frame: null, full: null, sil: null, dark: null, cover: null, eback: null, tray: null };
			spr.tray = layer(L.tray.w, L.tray.h, function (g, w, h) { K.rr(g, 0, 0, w, h, h / 2); g.fillStyle = 'rgba(12,16,28,.62)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.12)'; g.stroke(); });
			for (n = 0; n < 3; n++) spr.slot[n] = layer(L.slots[n].w, L.slots[n].h, slotPainter(n));
			buildDots();
			if (S.board && (S.phase === 'board' || S.phase === 'final')) buildBoard();
			// A host's picture that is still on its way has nothing to build yet.
			if (!cur || cur.wait) return;
			v = cur.v || seed(cur);
			buildChip(cur);
			if (cur.kind === 'clue') buildClues(cur, v);
			else if (cur.kind === 'pic') buildPic(cur, v);
			else buildRiddle(cur, v);
			layoutTiles(cur);
			for (n = 0; n < cur.winners.length; n++) {
				if (cur.winners[n].landed) spr.filled[n] = fillLayer(cur.winners[n]);
				else if (cur.winners[n].from) cur.winners[n].from = trayPos(cur, cur.winners[n].g);
			}
		}
		function buildDots() {
			var n = S.rounds, gap = Math.min(26, 420 / n), w = gap * (n - 1) + 44;
			spr.dots = layer(w, 40, function (g) {
				var i;
				K.rr(g, 0, 0, w, 40, 20); g.fillStyle = 'rgba(12,16,28,.62)'; g.fill();
				for (i = 0; i < n; i++) {
					g.beginPath(); g.arc(22 + i * gap, 20, i + 1 === S.number ? 9 : 5.5, 0, 6.2832);
					g.fillStyle = i + 1 === S.number ? '#ffd43b' : i + 1 < S.number ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.26)'; g.fill();
				}
			});
		}
		function buildChip(cur) {
			var t = cur.topic, name = t.name.toUpperCase(), h = 84, tw, w;
			st.ctx.font = K.font(40, 900); tw = st.ctx.measureText(name).width;
			w = spr.chipW = 92 + tw + 30 + 3 * 34 + (cur.mult > 1 ? 100 : 0);
			function paint(g) {
				var n, x = 92 + tw + 34, grad;
				slab(g, w, h, 37, skinOf(t.color), LIP);
				g.beginPath(); g.arc(46, 37, 29, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.95)'; g.fill();
				if (t.icon && Q.emojiOK(t.icon)) g.drawImage(emo(t.icon), 24, 15, 44, 44);
				g.font = K.font(40, 900); g.textAlign = 'left'; g.textBaseline = 'middle';
				g.fillStyle = 'rgba(10,14,24,.3)'; g.fillText(name, 90, 42); g.fillStyle = '#fff'; g.fillText(name, 90, 39);
				// One to three stars: how hard the round is.
				for (n = 0; n < 3; n++) {
					if (n < cur.level) K.star(g, x + n * 34, 37, 15, '#ffe066');
					else { g.beginPath(); g.arc(x + n * 34, 37, 6, 0, 6.2832); g.fillStyle = 'rgba(10,14,24,.28)'; g.fill(); }
				}
				if (cur.mult > 1) {
					grad = g.createLinearGradient(0, 14, 0, 60); grad.addColorStop(0, '#ffe98a'); grad.addColorStop(1, '#ffc233');
					K.rr(g, w - 104, 14, 86, 46, 23); g.fillStyle = grad; g.fill();
					g.font = K.font(32, 900); g.textAlign = 'center'; g.fillStyle = '#4a2f00'; g.fillText('x2', w - 61, 39);
				}
			}
			spr.chip = layer(w, h, paint);
			// The same chip at twice the size, for the moment it announces the round in the middle of the screen.
			spr.chipBig = layer(w * 2, h * 2, function (g) { g.scale(2, 2); paint(g); });
		}
		function buildClues(cur, v) {
			var R = L.stage, list = cur.e.clues, n = list.length, gap = 16, h = Math.min(128, (R.h - gap * (n - 1)) / n), y0 = R.y + (R.h - n * h - gap * (n - 1)) / 2, i, color = cur.topic.color;
			v.cards = [];
			for (i = 0; i < n; i++) {
				v.cards.push({ x: R.x, y: y0 + i * (h + gap), w: R.w, h: h });
				spr.cards.push(layer(R.w, h, cluePainter(i, list[i], color, false)));
				spr.hots.push(layer(R.w, h, cluePainter(i, list[i], color, true)));
				spr.backs.push(layer(R.w, h, backPainter(i)));
			}
		}
		// hot: the newest clue, tinted gold until the next one comes out.
		function cluePainter(i, text, color, hot) {
			return function (g, w, h) {
				var fh = h - LIP, br = Math.min(34, fh * 0.34), bx = 28 + br;
				slab(g, w, h, 26, SKIN.light, LIP);
				if (hot) { K.rr(g, 0, 0, w, fh, 26); g.fillStyle = 'rgba(255,224,102,.3)'; g.fill(); }
				g.beginPath(); g.arc(bx, fh / 2, br, 0, 6.2832); g.fillStyle = color; g.fill();
				g.font = K.font(br * 1.15, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(i + 1), bx, fh / 2 + br * 0.07);
				drawLines(g, fitText(g, text, w - bx - br - 60, fh - 16, 52, 22, 800), bx + br + 26, fh / 2 + 2, 'left', SKIN.light.ink);
			};
		}
		// A clue still to come: the same card face down, with bars where its words will be.
		function backPainter(i) {
			return function (g, w, h) {
				var fh = h - LIP, br = Math.min(34, fh * 0.34), bx = 28 + br, x = bx + br + 26, n, bw;
				slab(g, w, h, 26, SKIN.dark, LIP);
				g.beginPath(); g.arc(bx, fh / 2, br, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill();
				g.font = K.font(br * 1.15, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.34)'; g.fillText(String(i + 1), bx, fh / 2 + br * 0.07);
				for (n = 0; n < 4; n++) { bw = [150, 96, 190, 120][(n + i) % 4]; K.rr(g, x, fh / 2 - 11, bw, 22, 11); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill(); x += bw + 18; }
			};
		}
		function buildPic(cur, v) {
			var R = L.stage, maxW = R.w - B * 2 - 8, maxH = R.h - B * 2 - LIP - 4, ratio = v.pic.w / v.pic.h, w = Math.min(maxW, maxH * ratio), h = w / ratio, P, tw, th, color = cur.topic.color;
			P = v.P = { x: R.x + (R.w - w) / 2, y: R.y + (R.h - LIP - h) / 2, w: w, h: h };
			v.dw = Math.max(2, Math.round(w * rs)); v.dh = Math.max(2, Math.round(h * rs));
			spr.frame = layer(w + B * 2, h + B * 2 + LIP, function (g, fw, fh) { slab(g, fw, fh, 22, SKIN.light, LIP); });
			spr.full = K.layer(v.dw, v.dh, function (g, cw, ch) { g.imageSmoothingQuality = 'high'; g.drawImage(mipFor(v.pic, cw), 0, 0, cw, ch); });
			if (v.style === 'shadow') spr.sil = K.layer(v.dw, v.dh, function (g, cw, ch) { g.imageSmoothingQuality = 'high'; g.drawImage(v.pic.sil, 0, 0, cw, ch); });
			if (v.style === 'spot') spr.dark = K.layer(v.dw, v.dh, function (g, cw, ch) {
				var grad = g.createRadialGradient(cw / 2, ch / 2, 10, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
				grad.addColorStop(0, '#2a3458'); grad.addColorStop(1, '#141a30');
				g.fillStyle = grad; g.fillRect(0, 0, cw, ch);
			});
			if (v.style === 'tiles') {
				// One covering tile, a hair larger than its cell so no line of the picture shows between two of them.
				tw = Math.ceil(v.dw / v.cols) + 1; th = Math.ceil(v.dh / v.rows) + 1;
				spr.cover = [0.8, 0.7].map(function (f) {
					return K.layer(tw, th, function (g, cw, ch) {
						var grad = g.createLinearGradient(0, 0, 0, ch), e = Math.max(2, Math.round(3 * rs));
						grad.addColorStop(0, shade(color, f + 0.2)); grad.addColorStop(1, shade(color, f));
						g.fillStyle = grad; g.fillRect(0, 0, cw, ch);
						g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, cw, e); g.fillRect(0, 0, e, ch);
						g.fillStyle = 'rgba(10,14,24,.26)'; g.fillRect(0, ch - e, cw, e); g.fillRect(cw - e, 0, e, ch);
					});
				});
			}
		}
		function mosaic(v, n) {
			var pic = v.pic, nx, ny, tiny;
			if (spr.mos[n]) return spr.mos[n];
			nx = Math.max(2, Math.round(n * Math.min(1, pic.w / pic.h))); ny = Math.max(2, Math.round(n * Math.min(1, pic.h / pic.w)));
			tiny = K.layer(nx, ny, function (g) { g.drawImage(mipFor(pic, nx * 2), 0, 0, nx, ny); });
			return (spr.mos[n] = K.layer(v.dw, v.dh, function (g, cw, ch) { g.imageSmoothingEnabled = false; g.drawImage(tiny, 0, 0, cw, ch); }));
		}
		function buildRiddle(cur, v) {
			var R = L.stage, list = cur.e.emoji, n = list.length, gap = 22, s = Math.min(K.clamp(900 / n, 190, 320), (R.w - gap * (n - 1)) / n, R.h - 60), x0 = R.x + (R.w - n * s - gap * (n - 1)) / 2, y = R.y + (R.h - s - 12) / 2, i;
			v.es = s; v.etile = [];
			spr.eback = layer(s, s + 12, function (g, w, h) { slab(g, w, h, s * 0.2, SKIN.dark, 12); g.beginPath(); g.arc(w / 2, (h - 12) / 2, s * 0.09, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); });
			for (i = 0; i < n; i++) {
				v.etile.push({ x: x0 + i * (s + gap), y: y, w: s, h: s + 12 });
				spr.etile.push(layer(s, s + 12, (function (str) {
					return function (g, w, h) { slab(g, w, h, s * 0.2, SKIN.light, 12); g.imageSmoothingQuality = 'high'; g.drawImage(emo(str), s * 0.14, s * 0.13, s * 0.72, s * 0.72); };
				})(list[i])));
			}
		}
		// The answer as tiles: one row where it fits at a good size, otherwise two, broken between words.
		function layoutTiles(cur) {
			var R = L.tiles, cells = cur.cells, GAPF = 0.1, SPACE = 0.5, big = L.wide ? 108 : 100, words = [], n, k, split = 0, best = 1e9, u, s1, s2, size, rows, r, x, y, first, last, prevWord;
			for (n = 0; n < cells.length; n++) words[cells[n].word] = (words[cells[n].word] || 0) + 1;
			words = words.filter(function (c) { return c > 0; });
			function units(a, b) { var sum = 0, i; for (i = a; i < b; i++) sum += words[i] * (1 + GAPF) - GAPF; return sum + (b - a - 1) * SPACE; }
			s1 = Math.min(big, R.w / units(0, words.length), R.h / 1.1);
			for (k = 1; k < words.length; k++) { u = Math.max(units(0, k), units(k, words.length)); if (u < best) { best = u; split = k; } }
			s2 = split ? Math.min(big, R.w / best, (R.h - 10) / 2.2) : 0;
			rows = s2 > s1 * 1.12 ? [[0, split], [split, words.length]] : [[0, words.length]]; size = rows.length > 1 ? s2 : s1;
			// Cells carry the word they belong to as it was written, gaps and all, so walk them in order.
			first = 0; k = 0;
			for (r = 0; r < rows.length; r++) {
				u = units(rows[r][0], rows[r][1]); x = R.x + (R.w - u * size) / 2;
				y = R.y + (R.h - rows.length * size * 1.1 - (rows.length - 1) * 10) / 2 + r * (size * 1.1 + 10);
				last = first; n = rows[r][1] - rows[r][0]; prevWord = -1;
				while (last < cells.length && n > 0) { if (cells[last].word !== prevWord) { if (prevWord !== -1 && --n === 0) break; prevWord = cells[last].word; } last++; }
				prevWord = -1;
				for (k = first; k < last; k++) {
					if (prevWord !== -1) x += size * (cells[k].word !== prevWord ? SPACE : GAPF);
					cells[k].x = x + size / 2; cells[k].y = y + size * 0.55; cells[k].size = size; prevWord = cells[k].word;
					x += size;
				}
				first = last;
			}
		}
		function tile(kind, ch, size) {
			var px = Math.round(size * rs), tp = 12;
			return K.sprite('quiz:t:' + kind + ':' + px + ':' + ch, (size + tp * 2) * rs, (size * 1.1 + tp * 2) * rs, function (g) {
				var c = SKIN[kind];
				g.scale(rs, rs); g.translate(tp, tp);
				slab(g, size, size * 1.1, size * 0.2, c, size * 0.1);
				if (ch) { g.font = K.font(size * 0.62, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.ink; g.fillText(ch, size / 2, size * 0.53); }
			});
		}
		// A gold, silver or bronze disc with its place on it.
		function disc(g, n, cx, cy, r) {
			var m = MEDAL[n], grad = g.createLinearGradient(0, cy - r, 0, cy + r);
			g.beginPath(); g.arc(cx, cy + r * 0.11, r, 0, 6.2832); g.fillStyle = m.lip; g.fill();
			grad.addColorStop(0, m.a); grad.addColorStop(1, m.b);
			g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fillStyle = grad; g.fill();
			g.beginPath(); g.arc(cx, cy, r * 0.82, 0, 6.2832); g.lineWidth = Math.max(2, r * 0.07); g.strokeStyle = 'rgba(255,255,255,.5)'; g.stroke();
			g.font = K.font(r * 1.05, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = m.ink; g.fillText(String(n + 1), cx, cy + r * 0.07);
		}
		function medal(n) { return K.sprite('quiz:medal' + n, 144, 144, function (g) { disc(g, n, 72, 66, 60); }); }
		function slotPainter(n) {
			return function (g, w, h) {
				K.panel(g, 0, 0, w, h, 34, 'rgba(12,16,28,.84)');
				disc(g, n, 72, h / 2, 44);
			};
		}
		// A winner's name and points, painted once when their face lands in the slot.
		function fillLayer(w) {
			var R = L.slots[w.slot];
			return layer(R.w, R.h, function (g, sw, sh) {
				var cy = sh / 2, x = 248, pts = '+' + (w.pts + w.bonus), size;
				g.textBaseline = 'middle'; g.lineJoin = 'round';
				if (L.wide) {
					size = 38; g.font = K.font(size, 800); g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(fitName(g, w.p.name, sw - x - 22), x, cy - 27);
					g.font = K.font(48, 900); g.fillStyle = '#ffe066'; g.fillText(pts, x, cy + 28);
				} else {
					g.font = K.font(60, 900); g.textAlign = 'right'; g.fillStyle = '#ffe066'; g.fillText(pts, sw - 34, cy + 3);
					size = g.measureText(pts).width;
					g.font = K.font(46, 800); g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(fitName(g, w.p.name, sw - x - size - 70), x, cy + 3);
				}
			});
		}
		function buildBoard() {
			// Ten rows fill the height; fewer rows are larger, up to a point.
			var rows = S.board.rows, n = rows.length, GAP = L.wide ? 8 : 14, RH = Math.round(Math.min(L.wide ? 104 : 132, (L.H - (L.wide ? 150 : 220) - (n - 1) * GAP) / n)), BW = L.wide ? Math.min(1100, 660 + RH * 4) : 960, RANK = Math.round(RH * 0.95);
			L.board = { RH: RH, GAP: GAP, BW: BW, RANK: RANK, x0: (L.W - BW) / 2, y0: (L.H - n * RH - (n - 1) * GAP) / 2 + 14, first: rows.every(function (r) { return r.from < 0; }) };
			spr.rows = rows.map(function (r) {
				return layer(BW - RANK, RH, function (g, w, h) {
					K.panel(g, 0, 0, w, h, h / 2, 'rgba(12,16,28,.86)');
					g.font = K.font(h * 0.44, 800); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
					g.fillText(fitName(g, r.p.name, w - h - 16 - h * 3.6), h + 8, h / 2 + 2);
				});
			});
		}

		// ---- Called by the show ----
		function trayStep(count) { return count > 1 ? Math.min(62, (L.tray.w - 170) / (count - 1)) : 62; }
		// Where a guesser's face sits in the tray; those who have got it right have left it.
		function trayPos(cur, g) {
			var n, i = 0, count = 0, at = -1;
			for (n = 0; n < cur.guessers.length; n++) if (!cur.guessers[n].right || cur.guessers[n] === g) { if (cur.guessers[n] === g) at = count; count++; }
			count = Math.min(count, TRAY_MAX); i = at < 0 || at >= TRAY_MAX ? count / 2 : at;
			return { x: L.tray.x + 124 + i * trayStep(count), y: L.tray.y + L.tray.h / 2, r: L.tray.h / 2 - 8 };
		}
		function slotFace(n) { var R = L.slots[n]; return { x: R.x + 182, y: R.y + R.h / 2, r: 50 }; }
		V.round = function () { dirty = true; banner = null; flash = 0; Z.stage = Z.tiles = Z.slots = Z.tray = 0; seen.stageAt = -9; seen.hinted = 0; seen.lifted = -1; seen.photos = -1; };
		V.idle = function () { dirty = true; banner = null; };
		V.guess = function (res) { touch('tray', res === 1 ? 2 : 1.4); wiggle(); };
		V.drop = function (i) {
			var cur = S.cur, c;
			touch('stage', 0.6);
			if (dirty || !cur.v) return;
			c = cur.kind === 'clue' ? cur.v.cards[i] : cur.v.etile[i];
			if (c) K.fx.spark(c.x + c.w / 2, c.y + c.h / 2, '#fff3c4', 10, 520, 7, 0.5);
		};
		V.win = function (w) {
			var cur = S.cur;
			w.from = trayPos(cur, w.g);
			if (w.slot === 0) {
				// The first one home gets the middle of the screen for a moment before taking the gold slot.
				w.landAt = w.at + 2.3; banner = w;
				if (!K.calm) flash = 1;
				K.shake(st, 9);
			} else w.landAt = w.at + 0.62;
		};
		V.close = function () {
			var cur = S.cur, R = L.tiles;
			touch('stage', 0.8); touch('tiles', cur.cells.length * 0.045 + 0.6); touch('slots', 0.3);
			if (cur.nobody) K.shake(st, 5);
			else K.fx.burst(R.x + R.w / 2, R.y + R.h / 2, null, 40, 620);
		};
		V.board = function () { dirty = true; };
		V.final = function () {
			var n, e, w, P;
			dirty = true; nextConfetti = 0;
			pod = S.podium.map(function (s) { return { p: s.p, total: s.total, name: K.short(s.p.name, 14), size: 40, at: 0, hit: false }; });
			st.ctx.font = K.font(44);
			for (n = 0; n < pod.length; n++) {
				e = pod[n]; P = L.pod[n]; e.at = 0.3 + (pod.length - 1 - n) * 0.75;
				w = st.ctx.measureText(e.name).width;
				e.size = Math.min(n ? 34 : 40, 44 * (P.w - 50) / Math.max(1, w));
			}
			podShift = pod.length === 2 ? 170 : 0;
		};
		V.update = function (dt) {
			var cur = S.cur, n, w, f, e, P;
			flash = K.approach(flash, 0, 7, dt);
			if (cur && (S.phase === 'ask' || S.phase === 'close')) {
				for (n = 0; n < cur.winners.length; n++) {
					w = cur.winners[n];
					if (w.landed || S.clock < w.landAt) continue;
					w.landed = true; f = slotFace(n); touch('slots', 0.9);
					if (!dirty) spr.filled[n] = fillLayer(w);
					K.fx.spark(f.x, f.y, MEDAL[n].num, 12, 420, 7, 0.55);
				}
				if (banner && S.clock >= banner.landAt) banner = null;
			}
			if (S.phase === 'ask' && S.clock - wigAt > 10) wiggle();
			if (cur && !cur.wait && (S.phase === 'card' || S.phase === 'ask' || S.phase === 'close')) {
				// What has started moving since the last frame.
				if (cur.stageAt !== seen.stageAt) { seen.stageAt = cur.stageAt; touch('slots', 0.8); if (cur.kind === 'pic') touch('stage', 0.75); }
				if (cur.hinted !== seen.hinted) { seen.hinted = cur.hinted; touch('tiles', 0.5); }
				if (cur.v && cur.v.style === 'tiles') {
					n = cur.p < 0.04 ? -2 : Math.floor(K.clamp((cur.p - 0.04) / 0.96, 0, 1) * cur.v.rank.length * 0.72);
					if (n !== seen.lifted) { seen.lifted = n; touch('stage', 0.5); }
				}
				// A chatter's picture that has just arrived shows up wherever their face is.
				for (n = 0, e = 0; n < cur.guessers.length && n < 60; n++) if (cur.guessers[n].p.photo) e++;
				for (n = 0; n < cur.winners.length; n++) if (cur.winners[n].p.photo) e += 100;
				if (e !== seen.photos) { seen.photos = e; touch('slots', 0.05); touch('tray', 0.05); }
			}
			if (S.phase === 'final' && pod && S.t < T.POD) {
				for (n = 0; n < pod.length; n++) {
					e = pod[n]; P = L.pod[n];
					if (e.hit || S.t < e.at + 0.56) continue;
					e.hit = true;
					K.fx.spark(L.pox + (podShift + P.x + P.w / 2) * L.ps, L.poy + P.top * L.ps, '#ffe9b0', 14, 420, 7, 0.6);
					if (n === 0) { K.shake(st, 10); K.fx.burst(L.pox + (podShift + 550) * L.ps, L.poy + (P.top - P.r) * L.ps, null, 70, 760); nextConfetti = S.t + 0.4; }
				}
				if (nextConfetti && S.t > nextConfetti && S.t < T.POD - 1.6) { nextConfetti = S.t + 0.42; K.fx.burst(L.pox + K.rand(120, 980) * L.ps, L.poy + K.rand(40, 300) * L.ps, null, 18, 460); }
			}
			K.fx.update(dt);
		};

		// ---- Drawing a round ----
		function drawTop(ctx, cur, fade) {
			var e = K.clamp((S.clock - cur.born) / 0.4, 0, 1), R = L.ring, now = performance.now(), left, urgent, beat, r, total;
			var t = S.clock - cur.born, d = K.ease((t - 0.75) / 0.45), cx = L.W / 2, cy = L.stage.y + L.stage.h / 2 - 10, s;
			// The topic lands in the middle of the screen, then takes its place in the corner.
			if (t < 1.2) {
				s = K.lerp(K.back(t / 0.3), 0.5, d);
				ctx.globalAlpha = Math.min(1, t * 6) * fade;
				put(ctx, spr.chipBig, K.lerp(cx, spr.chipW / 2, d), K.lerp(cy, 42, d) - Math.sin(d * 3.1416) * 40, s);
			} else { ctx.globalAlpha = fade; put(ctx, spr.chip, spr.chipW / 2, 42, 1); }
			ctx.globalAlpha = K.clamp((t - 0.5) / 0.3, 0, 1) * fade;
			put(ctx, spr.dots, L.dots.x, L.dots.y, 1);
			if (S.phase !== 'ask') return;
			e = K.clamp(S.t / 0.35, 0, 1);
			if (e < 0.1) return;
			left = Math.max(0, (cur.deadline - now) / 1000); urgent = left <= 5;
			total = cur.winners.length ? Math.min(cur.secs, (cur.deadline - cur.start) / 1000) : cur.secs;
			beat = urgent && !K.calm ? Math.exp(-7 * (1 - left % 1)) : 0;
			r = R.r * K.back(e) * (1 + beat * 0.12);
			ctx.globalAlpha = fade;
			if (beat > 0.02) K.glow(ctx, R.x, R.y, r * 2, '#ff6b6b', beat * 0.6, true);
			ctx.beginPath(); ctx.arc(R.x, R.y, r + 9, 0, 6.2832); ctx.fillStyle = 'rgba(12,16,28,.95)'; ctx.fill();
			K.ring(ctx, R.x, R.y, r - 3, Math.min(1, left / Math.max(1, total)), urgent ? '#ff6b6b' : '#ffffff', r * 0.2);
			K.text(ctx, String(Math.ceil(left)), R.x, R.y + 2, r * 0.84, urgent ? '#ffc9c9' : '#fff', 'center', false);
		}
		function drawClues(ctx, cur, fade) {
			var cards = cur.v.cards, n, c, e, t, shown, cx, cy;
			for (n = 0; n < cards.length; n++) {
				c = cards[n]; cx = c.x + c.w / 2; cy = c.y + c.h / 2;
				e = K.clamp((S.clock - cur.born - IN - 0.12 - n * 0.07) / 0.35, 0, 1);
				if (e <= 0) continue;
				shown = n < cur.dropped || S.phase === 'close';
				t = shown ? (S.clock - (cur.dropClock[n] === undefined ? S.clock - S.t : cur.dropClock[n])) / 0.36 : -1;
				ctx.globalAlpha = Math.min(1, e * 3) * fade;
				if (t < 0) put(ctx, spr.backs[n], cx, cy - (1 - K.out(e)) * 30, 1);
				else if (t < 0.5) put(ctx, spr.backs[n], cx, cy, 1, Math.max(0.02, 1 - t * 2));
				else if (t < 1) put(ctx, S.phase === 'ask' ? spr.hots[n] : spr.cards[n], cx, cy, 1, Math.max(0.02, t * 2 - 1));
				else put(ctx, n === cur.dropped - 1 && S.phase === 'ask' ? spr.hots[n] : spr.cards[n], cx, cy, 1);
			}
		}
		function drawPic(ctx, cur, fade) {
			var v = cur.v, P = v.P, open = S.phase === 'ask' || S.phase === 'card', k = open ? 0 : K.ease(S.t / 0.5), stg = cur.stage, e = K.ease((S.clock - cur.stageAt) / 0.6);
			var f, n, j, cut, pj, d, cw, ch, sw, sh, sx, sy, r, x, y, a, M0 = M, sc = 0.9 + 0.1 * K.back(K.clamp((S.clock - cur.born - IN) / 0.4, 0, 1));
			fade *= K.clamp((S.clock - cur.born - IN) / 0.2, 0, 1);
			if (fade <= 0) return;
			ctx.globalAlpha = fade;
			if (sc < 0.999) { ctx.save(); ctx.translate(P.x + P.w / 2, P.y + P.h / 2); ctx.scale(sc, sc); ctx.translate(-P.x - P.w / 2, -P.y - P.h / 2); M = null; }
			put(ctx, spr.frame, P.x + P.w / 2, P.y + P.h / 2 + LIP / 2, 1);
			if (v.style === 'zoom') {
				f = K.lerp(stg ? K.lerp(ZOOM[stg - 1], ZOOM[stg], e) : ZOOM[0], 1, k);
				sw = v.pic.w * f; sh = v.pic.h * f;
				sx = K.clamp(v.fx * v.pic.w - sw / 2, 0, v.pic.w - sw); sy = K.clamp(v.fy * v.pic.h - sh / 2, 0, v.pic.h - sh);
				if (f > 0.9995) blit(ctx, spr.full, P.x, P.y, P.w, P.h); else ctx.drawImage(v.pic.cv, sx, sy, sw, sh, P.x, P.y, P.w, P.h);
			} else if (v.style === 'mosaic') {
				if (k < 1) {
					if (stg && e < 1) { blit(ctx, mosaic(v, CELLS[stg - 1]), P.x, P.y, P.w, P.h); ctx.globalAlpha = fade * e; }
					blit(ctx, mosaic(v, CELLS[stg]), P.x, P.y, P.w, P.h);
				}
				if (k > 0) { ctx.globalAlpha = fade * k; blit(ctx, spr.full, P.x, P.y, P.w, P.h); }
			} else if (v.style === 'tiles') {
				blit(ctx, spr.full, P.x, P.y, P.w, P.h);
				// Tiles lift off one at a time while the clock runs, and the rest go together at the end.
				cut = v.rank.length * 0.72; cw = P.w / v.cols; ch = P.h / v.rows;
				for (n = 0; n < v.rank.length; n++) {
					j = v.rank[n]; pj = 0.04 + 0.96 * j / cut;
					d = j < cut ? K.clamp((cur.p - pj) * cur.secs / 0.35, 0, 1) : 0;
					if (!open) d = Math.max(d, K.clamp((S.t - (j % 7) * 0.03) / 0.3, 0, 1));
					if (d >= 1) continue;
					x = P.x + (n % v.cols) * cw; y = P.y + Math.floor(n / v.cols) * ch; a = spr.cover[(n % v.cols + Math.floor(n / v.cols)) % 2];
					if (d <= 0) blit(ctx, a, x, y, a.width / rs, a.height / rs);
					else { ctx.globalAlpha = fade * (1 - d); ctx.drawImage(a, x + cw * d / 2, y + ch * d / 2, cw * (1 - d), ch * (1 - d)); ctx.globalAlpha = fade; }
				}
			} else if (v.style === 'spot') {
				if (k < 1) {
					blit(ctx, spr.dark, P.x, P.y, P.w, P.h);
					r = Math.min(P.w, P.h) * (0.11 + 0.2 * cur.p) * K.clamp(S.phase === 'card' ? 0 : open ? S.t / 0.4 : 1, 0, 1);
					r = K.lerp(r, Math.sqrt(P.w * P.w + P.h * P.h), k * k);
					x = P.x + P.w * (0.5 + 0.36 * Math.sin(S.clock * 0.9 + v.a)); y = P.y + P.h * (0.5 + 0.3 * Math.sin(S.clock * 1.27 + v.b));
					if (r > 1) {
						ctx.save(); ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); ctx.clip(); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.clip();
						blit(ctx, spr.full, P.x, P.y, P.w, P.h);
						ctx.restore();
						ctx.save(); ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); ctx.clip();
						ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - k)) + ')'; ctx.stroke();
						ctx.restore();
					}
				} else blit(ctx, spr.full, P.x, P.y, P.w, P.h);
			} else {
				// A shadow of the thing, with its colours rising from the bottom.
				blit(ctx, spr.sil, P.x, P.y, P.w, P.h);
				f = stg ? K.lerp(WIPE[stg - 1], WIPE[stg], e) : 0;
				if (f > 0.001 && k < 1) {
					ctx.save(); ctx.beginPath(); ctx.rect(P.x, P.y + P.h * (1 - f), P.w, P.h * f); ctx.clip();
					blit(ctx, spr.full, P.x, P.y, P.w, P.h);
					ctx.restore();
					ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(P.x, P.y + P.h * (1 - f) - 2, P.w, 4);
				}
				if (k > 0) { ctx.globalAlpha = fade * k; blit(ctx, spr.full, P.x, P.y, P.w, P.h); }
			}
			if (sc < 0.999) { ctx.restore(); M = M0; }
			ctx.globalAlpha = fade;
		}
		function drawRiddle(ctx, cur, fade) {
			var tiles = cur.v.etile, n, c, e, t, cx, cy, bob;
			for (n = 0; n < tiles.length; n++) {
				c = tiles[n]; cx = c.x + c.w / 2; cy = c.y + c.h / 2;
				e = K.clamp((S.clock - cur.born - IN - 0.12 - n * 0.07) / 0.35, 0, 1);
				if (e <= 0) continue;
				t = n < cur.dropped ? (S.clock - cur.dropClock[n]) / 0.45 : S.phase === 'close' ? S.t / 0.45 : -1;
				ctx.globalAlpha = Math.min(1, e * 3) * fade;
				bob = 0;
				if (t < 0) put(ctx, spr.eback, cx, cy, 0.8 + 0.2 * K.back(e));
				else if (t < 1) put(ctx, spr.etile[n], cx, cy - (1 - K.out(t)) * 90, 0.7 + 0.3 * K.back(t));
				else put(ctx, spr.etile[n], cx, cy + bob, 1);
			}
		}
		function drawTiles(ctx, cur, fade) {
			var cells = cur.cells, done = S.phase === 'close', final = cur.nobody ? 'miss' : 'gold', n, c, e, t, from, to, s, sx;
			for (n = 0; n < cells.length; n++) {
				c = cells[n];
				e = K.clamp((S.clock - cur.born - IN - 0.2 - n * 0.025) / 0.3, 0, 1);
				if (e <= 0) continue;
				ctx.globalAlpha = Math.min(1, e * 3) * fade;
				if (!c.hide) { K.text(ctx, c.ch, c.x, c.y, c.size * 0.7, '#fff'); continue; }
				from = tile(c.late || !c.shown ? 'dark' : 'light', c.late || !c.shown ? '' : c.ch, c.size);
				to = !c.shown ? from : tile(done ? final : 'light', c.ch, c.size);
				// A letter given as a hint turns over once; at the end every tile turns to the answer's colour.
				t = !c.shown ? -1 : c.late ? (S.clock - c.at) / 0.34 : done ? (S.t - 0.1) / 0.3 : (S.clock - c.at) / 0.34;
				if (!c.late && c.shown && !done) from = tile('dark', '', c.size);
				s = 0.8 + 0.2 * K.back(e);
				if (t < 0) put(ctx, from, c.x, c.y, s);
				else if (t < 1) {
					sx = t < 0.5 ? 1 - t * 2 : t * 2 - 1;
					ctx.save(); ctx.translate(c.x, c.y - Math.sin(t * 3.1416) * c.size * 0.12); ctx.scale(Math.max(0.03, sx), 1);
					ctx.drawImage(t < 0.5 ? from : to, -from.width / rs / 2, -from.height / rs / 2, from.width / rs, from.height / rs);
					ctx.restore();
				} else put(ctx, to, c.x, c.y, 1);
			}
		}
		function drawSlots(ctx, cur, fade) {
			var n, R, w, e, f, m, v, pop, cy;
			for (n = 0; n < 3; n++) {
				R = L.slots[n]; m = MEDAL[n]; w = cur.winners[n]; cy = R.y + R.h / 2;
				e = K.clamp((S.clock - cur.born - IN - 0.25 - n * 0.08) / 0.4, 0, 1);
				if (e <= 0) continue;
				ctx.globalAlpha = Math.min(1, e * 2.5) * fade;
				inRect(ctx, spr.slot[n], R, 1, 0);
				if (w && w.landed) {
					f = slotFace(n); v = S.clock - w.landAt; pop = v < 0.8 ? 1 + 0.25 * Math.exp(-7 * v) * (1 - v / 0.8) : 1;
					K.face(ctx, w.p, f.x, f.y, f.r * pop);
					if (n === 0) K.crown(ctx, f.x, f.y - f.r * pop + 8, 22);
					if (spr.filled[n]) inRect(ctx, spr.filled[n], R, 1, 0);
					if (w.streak > 1) flame(ctx, f.x + f.r * 0.78, f.y + f.r * 0.7, 17, w.streak);
				} else if (S.phase === 'ask' || S.phase === 'card') {
					// What this place is worth right now. It drops each time more of the answer is given away.
					v = Math.round(Q.prize(cur) * Q.share[n] / 10) * 10;
					pop = S.clock - cur.stageAt; pop = cur.stage && !K.calm && pop < 0.7 ? Math.exp(-6 * pop) * (1 - pop / 0.7) : 0;
					ctx.globalAlpha = (w ? 0.35 : 1) * Math.min(1, e * 2.5) * fade;
					K.text(ctx, String(v), R.x + (R.w + 116) / 2, cy + 3, (L.wide ? 74 : 78) * (1 + pop * 0.22), pop > 0.25 ? '#ff8787' : m.num);
				}
			}
			ctx.globalAlpha = fade;
		}
		function drawTray(ctx, cur, fade) {
			var tr = L.tray, e = K.clamp((S.clock - cur.born - IN - 0.4) / 0.35, 0, 1), y = tr.y + tr.h / 2, r = tr.h / 2 - 8, list = cur.guessers, n, g, i = 0, count = 0, step, x, a, h, m, w, dy, dx;
			if (e <= 0) return;
			ctx.globalAlpha = e * fade;
			inRect(ctx, spr.tray, tr, 1, 0);
			K.bubble(ctx, tr.x + 58, tr.y + tr.h - 8, (tr.h - 16) / 132, bubbleTime(S.clock - wigAt));
			for (n = 0; n < list.length; n++) if (!list[n].right) count++;
			count = Math.min(count, TRAY_MAX); step = trayStep(count);
			for (n = 0; n < list.length && i < TRAY_MAX; n++) {
				g = list[n];
				if (g.right) continue;
				x = tr.x + 124 + i * step; i++;
				a = K.clamp((S.clock - g.at) / 0.3, 0, 1); h = S.clock - g.hop; m = S.clock - g.miss; w = S.clock - g.warm;
				dy = (h < 1.2 ? -Math.abs(Math.sin(h * 9)) * 24 * Math.exp(-4 * h) * (1 - h / 1.2) : 0) - (1 - K.out(a)) * 30;
				dx = m < 0.45 && !K.calm ? Math.sin(m * 42) * 6 * (1 - m / 0.45) : 0;
				ctx.globalAlpha = Math.min(1, a * 3) * e * fade;
				// So close: a warm glow for a guess that is nearly it.
				if (w < 1.8) K.glow(ctx, x, y + dy, r * 1.6, '#ff922b', (1 - w / 1.8), true);
				K.face(ctx, g.p, x + dx, y + dy, r * K.back(a));
			}
			ctx.globalAlpha = fade;
		}
		// Winners on their way from the tray to a slot. The first is held up large in the middle on the way.
		function drawFliers(ctx, cur, fade) {
			var n, w, f, t, d, x, y, r, cx, cy, big, name, tw, e;
			for (n = cur.winners.length - 1; n >= 0; n--) {
				w = cur.winners[n];
				if (w.landed || !w.from) continue;
				f = slotFace(n); t = S.clock - w.at; ctx.globalAlpha = fade;
				if (n > 0) {
					d = K.ease(t / 0.62); x = K.lerp(w.from.x, f.x, d); y = K.lerp(w.from.y, f.y, d) - Math.sin(d * 3.1416) * 110; r = K.lerp(w.from.r, f.r, d);
					K.face(ctx, w.p, x, y, r);
					continue;
				}
				cx = L.stage.x + L.stage.w / 2; cy = L.stage.y + L.stage.h / 2 - 30; big = L.wide ? 150 : 170;
				if (t < 0.45) { d = K.ease(t / 0.45); x = K.lerp(w.from.x, cx, d); y = K.lerp(w.from.y, cy, d) - Math.sin(d * 3.1416) * 60; r = K.lerp(w.from.r, big, K.back(t / 0.45)); }
				else if (t < 1.8) { x = cx; y = cy; r = big * (1 + 0.03 * Math.sin((t - 0.45) * 6)); }
				else { d = K.ease((t - 1.8) / 0.5); x = K.lerp(cx, f.x, d); y = K.lerp(cy, f.y, d) - Math.sin(d * 3.1416) * 50; r = K.lerp(big, f.r, d); }
				if (t > 0.3 && t < 2) {
					ctx.globalAlpha = K.clamp((t - 0.3) / 0.3, 0, 1) * K.clamp((2 - t) / 0.25, 0, 1) * fade;
					ctx.save(); ctx.translate(x, y); ctx.rotate(S.clock * 0.35); ctx.drawImage(rays(), -r * 2.6, -r * 2.6, r * 5.2, r * 5.2); ctx.restore();
					K.glow(ctx, x, y, r * 1.8, '#ffd43b', 0.5, true);
				}
				ctx.globalAlpha = fade;
				K.bigFace(ctx, w.p, x, y, r);
				K.crown(ctx, x, y - r + r * 0.12, r * 0.42);
				if (t > 0.5 && t < 1.95) {
					// Their name, as large as anything on the screen.
					e = K.back(K.clamp((t - 0.5) / 0.3, 0, 1)) * K.clamp((1.95 - t) / 0.15, 0, 1);
					name = K.short(w.p.name, 18); ctx.font = K.font(64); tw = Math.min(L.stage.w - 120, ctx.measureText(name).width);
					ctx.save(); ctx.translate(cx, cy + big + 58); ctx.scale(e, e);
					K.panel(ctx, -tw / 2 - 40, -48, tw + 80, 96, 48, 'rgba(12,16,28,.95)');
					ctx.font = K.font(64); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffe066'; ctx.fillText(name, 0, 3, L.stage.w - 120);
					ctx.restore();
				}
			}
			ctx.globalAlpha = fade;
		}
		function drawRound(ctx) {
			var cur = S.cur, fade = S.phase === 'close' ? 1 - K.ease((S.t - T.CLOSE + 0.4) / 0.4) : 1;
			if (cur.wait) { K.bubble(ctx, L.W / 2, L.H / 2, 1.1, S.clock); return; }
			drawTop(ctx, cur, fade);
			ctx.globalAlpha = fade;
			if (cur.kind === 'clue') drawClues(ctx, cur, fade); else if (cur.kind === 'pic') drawPic(ctx, cur, fade); else drawRiddle(ctx, cur, fade);
			drawTiles(ctx, cur, fade);
			drawSlots(ctx, cur, fade);
			drawTray(ctx, cur, fade);
			drawFliers(ctx, cur, fade);
			ctx.globalAlpha = 1;
		}

		// ---- Between rounds: the top ten ----
		function drawBoard(ctx, t, dur) {
			var rows = S.board.rows, D = L.board, n = rows.length, out = K.ease((t - dur + 0.45) / 0.45), move = K.ease((t - 1.1) / 0.7), count = K.out((t - 1.1) / 0.9), pitch = D.RH + D.GAP, pass, i, r, y, e, x, a, px, val, g;
			ctx.globalAlpha = K.clamp(t / 0.3, 0, 1) * (1 - out);
			put(ctx, spr.dots, L.W / 2, D.y0 - 42, 1);
			for (i = 0; i < n; i++) {
				e = K.clamp((t - i * 0.04) / 0.3, 0, 1);
				ctx.globalAlpha = e * (1 - out);
				if (i < 3) ctx.drawImage(medal(i), D.x0 + D.RANK / 2 - 6 - D.RH * 0.43, D.y0 + i * pitch + D.RH * 0.09, D.RH * 0.86, D.RH * 0.86);
				else K.text(ctx, String(i + 1), D.x0 + D.RANK / 2 - 6, D.y0 + i * pitch + D.RH / 2 + 2, D.RH * 0.46, 'rgba(255,255,255,.85)');
			}
			// Rows that are climbing are drawn last so they pass over the ones they overtake.
			for (pass = 0; pass < 2; pass++) for (i = n - 1; i >= 0; i--) {
				r = rows[i];
				if ((r.from >= 0 && r.from > r.to) !== (pass === 1)) continue;
				px = D.x0 + D.RANK; x = px; a = K.clamp((t - i * 0.04) / 0.3, 0, 1);
				if (r.from >= 0) y = D.y0 + K.lerp(Math.min(r.from, n - 1), r.to, move) * pitch;
				else { y = D.y0 + r.to * pitch; e = K.ease((t - (D.first ? 0.1 + r.to * 0.06 : 0.9 + r.to * 0.03)) / 0.5); x = px + (1 - e) * 220; a = e; }
				if (a <= 0) continue;
				ctx.globalAlpha = a * (1 - out);
				put(ctx, spr.rows[i], x + (D.BW - D.RANK) / 2, y + D.RH / 2, 1);
				K.face(ctx, r.p, x + D.RH / 2, y + D.RH / 2, D.RH / 2 - 7);
				if (r.to === 0 && move >= 1) K.crown(ctx, x + D.RH / 2, y + 9, D.RH * 0.24 * K.back((t - 1.8) / 0.3));
				val = Math.round(K.lerp(r.was, r.total, count));
				K.text(ctx, String(val), x + D.BW - D.RANK - D.RH * 0.42, y + D.RH / 2 + 2, D.RH * 0.52, '#ffe066', 'right', false);
				if (r.gained > 0 && t > 0.5) {
					g = K.clamp((t - 0.5) / 0.3, 0, 1);
					ctx.globalAlpha = g * a * (1 - out);
					K.text(ctx, '+' + r.gained, x + D.BW - D.RANK - D.RH * 2.25, y + D.RH / 2 + 2, D.RH * 0.38 * (0.7 + 0.3 * K.back(g)), '#8ce99a', 'right', false);
					if (r.streak > 1) flame(ctx, x + D.BW - D.RANK - D.RH * 2.25 - D.RH * 1.6, y + D.RH / 2, D.RH * 0.22, r.streak);
				}
			}
			ctx.globalAlpha = 1;
		}

		// ---- The end of a game: the top three on a podium, then the final top ten ----
		function bounce(t) {
			if (t < 0.3636) return 7.5625 * t * t;
			if (t < 0.7273) { t -= 0.5455; return 7.5625 * t * t + 0.75; }
			if (t < 0.9091) { t -= 0.8182; return 7.5625 * t * t + 0.9375; }
			t -= 0.9545; return 7.5625 * t * t + 0.984375;
		}
		function pedestal(n) {
			var P = L.pod[n], h = L.pb - P.top + 12;
			return K.sprite('quiz:block' + n + (L.wide ? 'w' : 't'), P.w * 1.5, h * 1.5, function (g) {
				var grad = g.createLinearGradient(0, 0, 0, h);
				g.scale(1.5, 1.5);
				grad.addColorStop(0, 'rgba(36,46,78,.97)'); grad.addColorStop(1, 'rgba(11,15,28,.97)');
				K.rr(g, 7, 10, P.w - 14, h - 11, 20); g.fillStyle = grad; g.fill();
				g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.1)'; g.stroke();
				g.font = K.font(Math.min(h * 0.42, 150), 900); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = MEDAL[n].b; g.globalAlpha = 0.22; g.fillText(String(n + 1), P.w / 2, h - 18); g.globalAlpha = 1;
				grad = g.createLinearGradient(0, 0, 0, 30); grad.addColorStop(0, MEDAL[n].a); grad.addColorStop(1, MEDAL[n].b);
				K.rr(g, 0, 0, P.w, 30, 15); g.fillStyle = grad; g.fill();
			});
		}
		function drawPodium(ctx) {
			var out = K.ease((S.t - T.POD + 0.5) / 0.5), n, e, P, t, cx, vis, h, c, fy, drop, land;
			ctx.save(); ctx.translate(L.pox + podShift * L.ps, L.poy); ctx.scale(L.ps, L.ps);
			P = L.pod[0]; t = S.t - pod[0].at;
			if (t > 0.8) {
				cx = P.x + P.w / 2; fy = P.top - P.r + 12;
				ctx.globalAlpha = K.clamp((t - 0.8) / 0.5, 0, 1) * (1 - out);
				ctx.save(); ctx.translate(cx, fy); ctx.rotate(S.clock * 0.3); ctx.drawImage(rays(), -P.r * 2.7, -P.r * 2.7, P.r * 5.4, P.r * 5.4); ctx.restore();
				K.glow(ctx, cx, fy, P.r * 1.9, '#ffd43b', 0.55, true);
			}
			for (n = pod.length - 1; n >= 0; n--) {
				e = pod[n]; P = L.pod[n]; t = S.t - e.at;
				if (t <= 0) continue;
				cx = P.x + P.w / 2; vis = K.out(t / 0.5); h = L.pb - P.top + 12; c = pedestal(n);
				ctx.globalAlpha = 1 - out;
				ctx.drawImage(c, 0, 0, c.width, c.height * vis, P.x, L.pb + 12 - h * vis, P.w, h * vis);
				drop = K.clamp((t - 0.3) / 0.7, 0, 1);
				if (drop <= 0) continue;
				land = bounce(drop); fy = P.top - P.r + 12 - (1 - land) * 460;
				ctx.globalAlpha = Math.min(1, drop * 5) * (1 - out);
				K.shadow(ctx, cx, P.top + 8, P.r * 0.85 * land, 16, 0.55);
				K.bigFace(ctx, e.p, cx, fy, P.r);
				if (n === 0 && t > 0.75) K.crown(ctx, cx, fy - P.r + 18, 62 * K.back((t - 0.75) / 0.3));
				if (t > 0.5) {
					ctx.globalAlpha = K.clamp((t - 0.5) / 0.3, 0, 1) * (1 - out);
					K.label(ctx, e.name, cx, P.top + P.name, e.size);
					K.text(ctx, String(Math.round(e.total * K.out((t - 0.6) / 0.9))), cx, P.top + P.score, P.size, '#ffe066');
				}
			}
			ctx.restore();
			ctx.globalAlpha = 1;
		}
		function chip(n) {
			return K.sprite('quiz:chip' + n, 348, 348, function (g) {
				var c = skinOf(['#e03131', '#1c7ed6', '#f08c00'][n]), grad = g.createLinearGradient(0, 24, 0, 300);
				g.save(); g.shadowColor = 'rgba(4,8,20,.45)'; g.shadowBlur = 20; g.shadowOffsetY = 8;
				K.rr(g, 24, 44, 300, 280, 64); g.fillStyle = c.lip; g.fill(); g.restore();
				grad.addColorStop(0, c.top); grad.addColorStop(1, c.bot);
				K.rr(g, 24, 24, 300, 276, 64); g.fillStyle = grad; g.fill();
				K.rr(g, 27, 27, 294, 270, 61); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke();
				g.font = K.font(200, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
				g.lineWidth = 22; g.strokeStyle = 'rgba(10,14,24,.3)'; g.strokeText('?', 174, 176);
				g.fillStyle = '#fff'; g.fillText('?', 174, 172);
			});
		}
		function drawIdle(ctx) {
			var cx = L.W / 2, cy = L.H / 2 + 60, s = 190, u = S.t % 6, n, x, bob;
			for (n = 0; n < 3; n++) {
				// Nothing moves most of the time, so a quiet stream costs next to nothing; every six seconds the row hops.
				x = cx + (n - 1) * 210; bob = K.calm ? 0 : -Math.sin(3.1416 * K.clamp((u - 0.05 - n * 0.2) / 0.7, 0, 1)) * 30;
				K.shadow(ctx, x, cy + 116, 70 - bob * 0.8, 13, 0.4);
				ctx.drawImage(chip(n), x - s / 2, cy - s / 2 + bob, s, s);
			}
			K.bubble(ctx, cx, cy - 112, 1.15, bubbleTime(u));
		}
		function inRound() { return !!S.cur && (S.phase === 'card' || S.phase === 'ask' || S.phase === 'close'); }
		function scene(ctx) {
			if (S.phase === 'final' && pod) { if (S.t < T.POD) drawPodium(ctx); else if (spr.rows) drawBoard(ctx, S.t - T.POD, T.FINAL - T.POD); }
			else if (S.phase === 'board' && spr.rows) drawBoard(ctx, S.t, T.BOARD);
			else if (inRound()) drawRound(ctx);
			else drawIdle(ctx);
		}
		// The whole screen, cleared and painted again.
		function whole() {
			var ctx = K.begin(st, box), k = st.k * box.s;
			// The same numbers a part is painted with, so both round a sprite to the same pixel. A shake moves the lot.
			M = st.shake > 0.3 ? (ctx.getTransform ? ctx.getTransform() : null) : { a: k, b: 0, c: 0, d: k, e: st.k * box.x, f: st.k * box.y };
			if (M && Math.abs(M.a - rs) > 1e-6) M = null;
			scene(ctx);
			K.fx.draw(ctx);
			if (flash > 0.02) { ctx.globalAlpha = flash * 0.35; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L.W, L.H); ctx.globalAlpha = 1; }
		}
		// One part of the screen: the scene is painted again through a window the size of that part, on whole pixels, so
		// what comes out is exactly what a whole repaint would have put there.
		function part(r) {
			var ctx = st.ctx, k = st.k * box.s, ox = st.k * box.x, oy = st.k * box.y;
			var x0 = Math.max(0, Math.floor(r.x * k + ox)), y0 = Math.max(0, Math.floor(r.y * k + oy)), x1 = Math.min(st.canvas.width, Math.ceil((r.x + r.w) * k + ox)), y1 = Math.min(st.canvas.height, Math.ceil((r.y + r.h) * k + oy));
			if (x1 <= x0 || y1 <= y0) return;
			ctx.save();
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
			ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
			ctx.setTransform(k, 0, 0, k, ox, oy);
			ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
			M = Math.abs(k - rs) > 1e-6 ? null : { a: k, b: 0, c: 0, d: k, e: ox, f: oy };
			scene(ctx);
			ctx.restore();
		}
		// Whether a round has something on the move that crosses the parts: an entrance, a face in flight, a celebration.
		function busy(cur) {
			var n;
			if (cur.wait || banner || S.clock - cur.born < IN + 1.5 || (S.phase === 'close' && S.t > T.CLOSE - 0.45)) return true;
			for (n = 0; n < cur.winners.length; n++) if (!cur.winners[n].landed) return true;
			return false;
		}
		// The top ten stands still once its rows have settled, until it leaves.
		function settling(t, dur) {
			var rows = S.board ? S.board.rows : [], n, e = 0;
			for (n = 0; n < rows.length; n++) if (rows[n].p.photo) e++;
			if (e !== seen.photos) { seen.photos = e; return true; }
			return t < 2.6 || t > dur - 0.5;
		}
		V.draw = function () {
			var cur = S.cur, now = performance.now(), round, full, spot, ds, dt, dl, dg, db;
			if (dirty) { build(); hold = 2; }
			// A source that was hidden or stalled comes back to a whole repaint.
			if (now - drawnAt > 600) hold = 2;
			drawnAt = now;
			if (S.phase !== seen.phase) { seen.phase = S.phase; hold = 2; }
			round = inRound();
			full = K.fx.bits.length > 0 || K.fx.sparks.length > 0 || K.fx.labels.length > 0 || st.shake > 0 || flash > 0.02;
			if (round) full = full || busy(cur);
			else if (S.phase === 'board') full = full || settling(S.t, T.BOARD);
			else if (S.phase === 'final' && pod) full = full || S.t < T.POD + 0.1 || settling(S.t - T.POD, T.FINAL - T.POD);
			// After anything that needed the whole screen, it is painted once more at rest.
			if (full) hold = 2;
			if (hold > 0) { hold--; whole(); return; }
			if (round) {
				spot = cur.v && cur.v.style === 'spot' && S.phase !== 'close';
				ds = due('stage') || spot; dt = due('tiles'); dl = due('slots'); dg = due('tray');
				db = S.clock - wigAt < 1.4; if (db) tail.bubble = true; else if (tail.bubble) { tail.bubble = false; db = true; }
				// The clock ring creeps, so five paints a second is plenty, except as it pops in and in the last five seconds.
				if (S.phase === 'ask' && (ds || dt || dl || dg || db || S.t < 0.5 || S.clock - ringAt >= 0.2 || (!K.calm && cur.deadline - now < 5300))) { ringAt = S.clock; part(L.z.ring); }
				if (ds) part(L.z.stage);
				if (dt) part(L.z.tiles);
				if (dl) part(L.z.slots);
				if (dg) part(L.z.tray); else if (db) part(L.z.bubble);
			} else if (S.phase !== 'board' && S.phase !== 'final') {
				db = S.t % 6 < 1.45; if (db) tail.idle = true; else if (tail.idle) { tail.idle = false; db = true; }
				if (db) part(L.z.idle);
			}
		};
		st.onresize();
		return V;
	};
})();
