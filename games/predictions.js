/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Predictions: the host asks a question about the stream and chat bets loyalty points on the answer. This page only shows
// the game: the question, a bar for every answer with its share of the pot, what it would pay and who is on it, then the
// result the host picks and who won what. Bets, results and payouts all come from Social Stream Ninja through points-kit.js.
// State used: title, options, pools, pot, entrants (side, stake), count, endsAt, seconds, status, result, winners.
(function () {
	'use strict';
	var K = window.SSNArcade, P = window.SSNPoints, st = K.stage();
	var PAD = 22, LIP = 8, HINT = '!bet 50 1';
	var TINT = [
		{ top: '#ff8a8a', bot: '#ee4f5c', lip: '#ad3344' }, { top: '#68beff', bot: '#3a8fe8', lip: '#2763ac' }, { top: '#ffc24d', bot: '#f0920c', lip: '#b06806' },
		{ top: '#78e08b', bot: '#3cb65a', lip: '#25803c' }, { top: '#c4a7ff', bot: '#9469f0', lip: '#6741b8' }, { top: '#63e6d0', bot: '#22b8a0', lip: '#13806e' }
	];
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: a design box per window shape. Five or six answers go in two columns in a wide window. ----
	var L = { W: 1600, H: 900, wide: true, q: {}, bars: [], ring: { x: 0, y: 0, r: 60 }, pot: { x: 0, y: 0 }, foot: {} };
	var box = { x: 0, y: 0, s: 1 }, rs = 1, M = null, dirty = true, spr = { q: null, base: [], fill: [] };
	var S = null, roundId = null, clock = 0, introAt = 0, resultAt = -99, backAt = -99, over = false, back = false, seen = {}, shown = [], potShown = 0, started = false;
	function rect(r, x, y, w, h) { r.x = x; r.y = y; r.w = w; r.h = h; }
	function geo(b, one) {
		var h = b.h - LIP, g = {};
		if (one) {
			// One row: number, answer, faces, share, payout.
			g.cr = Math.min(46, h * 0.34); g.cx = 22 + g.cr; g.cy = h / 2;
			g.ms = Math.min(50, h * 0.42); g.mx = b.w - 24; g.my = h / 2;
			g.ps = Math.min(30, h * 0.28); g.px = b.w - 176; g.py = h / 2; g.pa = 'right';
			g.fr = Math.min(30, h * 0.3); g.fmax = b.w > 1000 ? 7 : 3; g.fx = b.w - 276 - g.fr; g.fy = h / 2;
			g.lx = g.cx + g.cr + 18; g.lw = g.fx - g.fmax * g.fr * 1.25 - 70 - g.lx; g.ly = h / 2; g.lh = h - 20; g.big = Math.min(46, h * 0.42);
		} else {
			// Two rows: number, answer and payout above; share and faces below.
			g.cr = Math.min(40, h * 0.23); g.cx = 22 + g.cr; g.cy = h * 0.33;
			g.ms = b.w > 800 ? 46 : 40; g.mx = b.w - 26; g.my = h * 0.33;
			g.lx = g.cx + g.cr + 18; g.lw = b.w - g.lx - g.ms * 3.8; g.ly = h * 0.33; g.lh = h * 0.52; g.big = Math.min(44, h * 0.27);
			g.fr = Math.min(31, h * 0.17); g.fmax = b.w > 800 ? 9 : 6; g.fx = b.w - 30 - g.fr; g.fy = h * 0.75;
			g.ps = Math.min(32, h * 0.19); g.px = g.lx; g.py = h * 0.75; g.pa = 'left';
		}
		return g;
	}
	function layout() {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, n = S ? S.options.length : 0, bare = !S || !S.title, fit, s, cols, rows, gap = 16, top, bottom, bw, bh, x0, y0, i;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1740;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.86 : 0.94) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		rs = K.clamp(st.k * s, 0.25, 2);
		if (wide) { rect(L.q, 150, 0, 1300, 180); L.ring.x = 1450; L.ring.y = 90; L.ring.r = bare ? 46 : 60; L.pot.x = 800; L.pot.y = 184; top = bare ? 124 : 240; bottom = 778; cols = n >= 5 ? 2 : 1; x0 = 100; bw = 1400; }
		else { rect(L.q, 0, 0, 1000, 300); L.ring.x = 904; L.ring.y = 304; L.ring.r = bare ? 52 : 60; L.pot.x = 500; L.pot.y = 304; top = bare ? 150 : 392; bottom = 1536; cols = 1; x0 = 0; bw = 1000; }
		rows = Math.max(1, Math.ceil(n / cols)); bw = (bw - gap * (cols - 1)) / cols;
		bh = Math.min(wide ? 150 : 196, (bottom - top - gap * (rows - 1)) / rows);
		y0 = top + (bottom - top - rows * bh - (rows - 1) * gap) / 2;
		// With few answers the question comes down to meet them, so the whole group sits together in the middle.
		L.q.y += y0 - top; L.ring.y += y0 - top; L.pot.y += y0 - top;
		// No question from the host: the pot and the clock sit straight above the answers.
		if (bare) L.pot.y = L.ring.y = y0 - (wide ? 70 : 78);
		L.bars.length = 0;
		for (i = 0; i < n; i++) { L.bars[i] = { x: x0 + (i % cols) * (bw + gap), y: y0 + Math.floor(i / cols) * (bh + gap), w: bw, h: bh }; L.bars[i].g = geo(L.bars[i], wide && cols === 1); }
		rect(L.foot, wide ? 100 : 0, y0 + rows * bh + (rows - 1) * gap + 16, wide ? 1400 : 1000, L.H - bottom - 16);
		dirty = true;
	}
	st.onresize = layout;

	// ---- Text fitting: wrap, then shrink until the lines fit. A word is only split when it cannot fit at the smallest size. ----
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
	function fitText(g, text, maxW, maxH, big, small) {
		var size = big, lines;
		for (;;) {
			g.font = K.font(size);
			lines = wrap(g, text, maxW);
			if ((lines.length * size * 1.2 <= maxH && !splitWord) || size <= small) return { size: size, lines: lines };
			size = Math.max(small, size - Math.max(1, Math.round(size * 0.06)));
		}
	}
	function drawLines(g, fit, x, cy, align, under) {
		var n, y = cy - (fit.lines.length - 1) * fit.size * 0.6;
		g.font = K.font(fit.size); g.textAlign = align; g.textBaseline = 'middle';
		for (n = 0; n < fit.lines.length; n++, y += fit.size * 1.2) {
			if (under) { g.fillStyle = under; g.fillText(fit.lines[n], x, y + Math.max(2, fit.size * 0.07)); }
			g.fillStyle = '#fff'; g.fillText(fit.lines[n], x, y);
		}
	}
	function num(v) { return v >= 1000000 ? (v / 1000000).toFixed(v >= 10000000 ? 0 : 1) + 'M' : v >= 100000 ? Math.round(v / 1000) + 'k' : String(v).replace(/\B(?=(\d{3})+$)/g, ','); }
	// What an answer would pay for each point bet on it: the whole pot over what is on that answer.
	function times(pot, pool) { var m = pool ? pot / pool : 0; return !m ? '' : 'x' + (m >= 100 ? '99+' : m >= 10 ? String(Math.round(m)) : m.toFixed(1)); }

	// ---- Painted once per question: the question card and, for every answer, a dark bar and a lit one ----
	function layer(r, paint) { return K.layer((r.w + PAD * 2) * rs, (r.h + PAD * 2) * rs, function (g) { g.scale(rs, rs); g.translate(PAD, PAD); paint(g, r.w, r.h); }); }
	function paintQuestion(g, w, h) {
		var grad = g.createLinearGradient(0, 0, 0, h), side = L.wide ? 150 : 44;
		grad.addColorStop(0, 'rgba(27,35,60,.95)'); grad.addColorStop(1, 'rgba(11,15,28,.95)');
		g.save(); g.shadowColor = 'rgba(4,8,20,.45)'; g.shadowBlur = 18 * rs; g.shadowOffsetY = 8 * rs;
		K.rr(g, 0, 0, w, h, 36); g.fillStyle = grad; g.fill(); g.restore();
		K.rr(g, 1, 1, w - 2, h - 2, 35); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
		drawLines(g, fitText(g, S.title || '?', w - side * 2, h - (L.wide ? 44 : 70), L.wide ? 60 : 58, 20), w / 2, h / 2 - (L.wide ? 0 : 8), 'center', '');
	}
	function paintBar(g, w, h, i, lit) {
		var c = TINT[i % TINT.length], fh = h - LIP, r = Math.min(30, fh * 0.3), q = L.bars[i].g, grad;
		g.save(); g.shadowColor = 'rgba(4,8,20,.5)'; g.shadowBlur = 14 * rs; g.shadowOffsetY = 5 * rs;
		K.rr(g, 0, LIP, w, fh, r); g.fillStyle = lit ? c.lip : 'rgba(6,9,18,.95)'; g.fill(); g.restore();
		grad = g.createLinearGradient(0, 0, 0, fh);
		grad.addColorStop(0, lit ? c.top : 'rgba(32,41,70,.96)'); grad.addColorStop(1, lit ? c.bot : 'rgba(15,20,38,.96)');
		K.rr(g, 0, 0, w, fh, r); g.fillStyle = grad; g.fill();
		if (lit) {
			g.save(); K.rr(g, 0, 0, w, fh, r); g.clip();
			grad = g.createLinearGradient(0, 0, 0, fh * 0.55); grad.addColorStop(0, 'rgba(255,255,255,.3)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
			g.fillStyle = grad; g.fillRect(0, 0, w, fh * 0.55); g.restore();
		}
		K.rr(g, 1.5, 1.5, w - 3, fh - 3, r - 1.5); g.lineWidth = 3; g.strokeStyle = lit ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.13)'; g.stroke();
		// The number to type.
		g.beginPath(); g.arc(q.cx, q.cy + 4, q.cr, 0, 6.2832); g.fillStyle = 'rgba(10,14,24,.28)'; g.fill();
		g.beginPath(); g.arc(q.cx, q.cy, q.cr, 0, 6.2832); g.fillStyle = lit ? '#ffffff' : c.bot; g.fill();
		g.font = K.font(q.cr * 1.2, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = lit ? c.lip : '#ffffff'; g.fillText(String(i + 1), q.cx, q.cy + q.cr * 0.07);
		drawLines(g, fitText(g, S.options[i] || '?', Math.max(60, q.lw), q.lh, q.big, 16), q.lx, q.ly, 'left', 'rgba(10,14,24,.34)');
	}
	function build() {
		var n;
		dirty = false;
		spr.q = null; spr.base.length = spr.fill.length = 0;
		if (!S || !S.options.length) return;
		if (S.title) spr.q = layer(L.q, paintQuestion);
		for (n = 0; n < S.options.length; n++) {
			spr.base[n] = layer(L.bars[n], (function (i) { return function (g, w, h) { paintBar(g, w, h, i, false); }; })(n));
			spr.fill[n] = layer(L.bars[n], (function (i) { return function (g, w, h) { paintBar(g, w, h, i, true); }; })(n));
		}
	}
	function coin() {
		return K.sprite('pr:coin', 64, 64, function (g) {
			g.beginPath(); g.arc(32, 34, 26, 0, 6.2832); g.fillStyle = '#b8790a'; g.fill();
			g.beginPath(); g.arc(32, 30, 26, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.beginPath(); g.arc(32, 30, 17, 0, 6.2832); g.lineWidth = 4; g.strokeStyle = '#f0a500'; g.stroke();
			g.beginPath(); g.arc(25, 23, 6, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
		});
	}
	// Bets closed, result still to come.
	function padlock() {
		return K.sprite('pr:lock', 96, 96, function (g) {
			g.lineWidth = 10; g.lineCap = 'round'; g.strokeStyle = '#dfe6f5';
			g.beginPath(); g.moveTo(30, 46); g.lineTo(30, 34); g.arc(48, 34, 18, 3.1416, 0); g.lineTo(66, 46); g.stroke();
			K.rr(g, 20, 44, 56, 42, 10); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.beginPath(); g.arc(48, 61, 6, 0, 6.2832); g.fillStyle = 'rgba(10,14,24,.85)'; g.fill(); g.fillRect(45.5, 62, 5, 12);
		});
	}
	// Stakes going back: a turning arrow.
	function undo() {
		return K.sprite('pr:undo', 64, 64, function (g) {
			g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#a5d8ff';
			g.beginPath(); g.arc(34, 34, 18, -2.4, 2.2); g.stroke();
			g.beginPath(); g.moveTo(8, 14); g.lineTo(20, 22); g.lineTo(24, 8); g.stroke();
		});
	}
	function hint() { return K.sprite('pr:hint@' + Math.round(rs * 1000), 360 * rs, 60 * rs, function (g) { g.scale(rs, rs); K.hint(g, HINT, 180, 30, 26); }); }
	function halo(b) {
		return K.sprite('pr:halo:' + Math.round(b.w) + 'x' + Math.round(b.h) + '@' + Math.round(rs * 1000), (b.w + 120) * rs, (b.h + 120) * rs, function (g) {
			g.scale(rs, rs); g.translate(60, 60); g.shadowColor = g.fillStyle = '#ffd43b'; g.shadowBlur = 36 * rs;
			K.rr(g, 6, 6, b.w - 12, b.h - LIP - 12, 28); g.fill(); g.fill();
		});
	}

	// ---- What the host sends ----
	P.onState(function (s) {
		var fresh = s.roundId !== roundId, redo = fresh || !S || S.title !== s.title || S.options.join('\n') !== s.options.join('\n'), done = s.status === 'completed' && !!s.result, n;
		if (fresh) {
			// A new round: nothing of the last one carries over. A page that opens on a finished round shows it without the show.
			roundId = s.roundId; seen = {}; shown = []; over = back = false; resultAt = backAt = -99; introAt = started ? clock : -9;
		}
		S = s;
		if (redo) layout();
		for (n = 0; n < s.entrants.length; n++) if (seen[s.entrants[n].id] === undefined) seen[s.entrants[n].id] = started ? clock : -9;
		if (done && !over) {
			over = true; resultAt = started ? clock : -99;
			if (started && !s.result.refunded && L.bars[s.result.side - 1]) cheer(L.bars[s.result.side - 1]);
		}
		if (s.status === 'cancelled' && !back) { back = true; backAt = started ? clock : -99; }
		started = true;
	});
	function cheer(b) {
		K.fx.burst(b.x + b.w / 2, b.y + b.h / 2, null, 60, 760);
		if (window.SSNSound) SSNSound.cue("coins", 1200);
		K.fx.spark(b.x + b.w * 0.2, b.y, '#fff3c4', 14, 520, 8, 0.7); K.fx.spark(b.x + b.w * 0.8, b.y, '#fff3c4', 14, 520, 8, 0.7);
		K.shake(st, 7);
	}
	function update(dt) {
		var n, pool, target, won = S && S.result && !S.result.refunded ? S.result.side : '';
		clock += dt;
		if (S) {
			for (n = 0; n < S.options.length; n++) {
				pool = S.pools[n + 1];
				// After a result the winning bar fills and the others empty; stakes going back empty every bar.
				target = back || (over && S.result.refunded) ? 0 : over ? (String(n + 1) === won ? 1 : 0) : pool && S.pot ? pool.stake / S.pot : 0;
				shown[n] = (over && resultAt < -50) || (back && backAt < -50) ? target : K.approach(shown[n] || 0, target, over || back ? 4 : 7, dt);
				if (Math.abs(shown[n] - target) < 0.002) shown[n] = target;
			}
			potShown = K.approach(potShown, S.pot, 8, dt); if (Math.abs(potShown - S.pot) < 0.6) potShown = S.pot;
		}
		K.fx.update(dt);
	}

	// ---- Drawing ----
	// Draws a layer centred on a point. At its own size it is copied pixel for pixel: sharper, and far cheaper where the
	// canvas is drawn by the processor. keep < 1 copies only that share of the layer's width, from the left.
	function put(ctx, c, cx, cy, sc, keep) {
		var w = c.width / rs * sc, h = c.height / rs * sc, part = keep === undefined ? c.width : Math.round(PAD * rs + (c.width - PAD * 2 * rs) * keep);
		if (part <= 0) return;
		if (M && sc > 0.999999 && sc < 1.000001) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, 0, 0, part, c.height, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2), part, c.height);
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, 0, 0, part, c.height, cx - w / 2, cy - h / 2, w * part / c.width, h);
	}
	// A face at the size it is shown, so it can be copied pixel for pixel.
	var small = {}, smallCount = 0;
	function faceAt(who, r) {
		var p = P.face(who), key = Math.round(r * 10) + '@' + Math.round(rs * 1000), a = small[p.key];
		if (a && a.key === key && a.photo === p.photo) return a.c;
		if (!a) { if (smallCount >= 200) { small = {}; smallCount = 0; } smallCount++; }
		small[p.key] = { key: key, photo: p.photo, c: K.layer((r * 2 + 4) * rs, (r * 2 + 4) * rs, function (g) { g.scale(rs, rs); K.face(g, p, r + 2, r + 2, r); }) };
		return small[p.key].c;
	}
	function drawBar(ctx, i, won, t) {
		var b = L.bars[i], q = b.g, cx = b.x + b.w / 2, cy = b.y + b.h / 2, pool = S.pools[i + 1] || { stake: 0, count: 0 }, e, sc = 1, a = 1, lift = 0, mine, n, m, x, f, pay, label;
		if (clock - introAt < 1.2) { e = K.clamp((clock - introAt - 0.25 - i * 0.07) / 0.35, 0, 1); if (e <= 0) return; sc = 0.7 + 0.3 * K.back(e); a = Math.min(1, e * 3); }
		if (over && !S.result.refunded) { e = K.ease(t / 0.4); if (String(i + 1) === won) lift = -6 * e; else a *= 1 - 0.55 * e; }
		if (back || (over && S.result.refunded)) a *= 1 - 0.4 * K.ease((back ? clock - backAt : t) / 0.5);
		if (lift) { ctx.globalAlpha = (K.calm ? 0.7 : 0.62 + Math.sin(clock * 5) * 0.2) * K.clamp(t / 0.35, 0, 1); put(ctx, halo(b), cx, cy + lift - LIP / 2, 1); }
		ctx.globalAlpha = a;
		put(ctx, spr.base[i], cx, cy + lift, sc);
		if (shown[i] > 0.004) put(ctx, spr.fill[i], cx, cy + lift, sc, Math.max((q.cx + q.cr + 12) / b.w, shown[i]));
		if (sc !== 1) return;
		// Share of the pot, and what a point on this answer pays.
		pay = times(S.pot, pool.stake);
		if (pay && !back && !(over && String(i + 1) !== won)) K.label(ctx, pay, b.x + q.mx, b.y + q.my + lift, q.ms, '#ffe066', 'right');
		if (!over && !back && pool.stake) K.label(ctx, Math.round(pool.stake / S.pot * 100) + '%', b.x + q.px, b.y + q.py, q.ps, '#ffffff', q.pa);
		// Who is on it: the latest few faces, newest on the right, and a count once there are more.
		mine = []; for (n = S.entrants.length - 1; n >= 0 && mine.length < q.fmax; n--) if (S.entrants[n].side === String(i + 1)) mine.push(S.entrants[n]);
		for (m = mine.length - 1; m >= 0; m--) {
			x = b.x + q.fx - m * q.fr * 1.25; f = K.clamp((clock - seen[mine[m].id]) / 0.3, 0, 1);
			if (f >= 1) put(ctx, faceAt(mine[m], q.fr), x, b.y + q.fy + lift, 1);
			else K.face(ctx, P.face(mine[m]), x, b.y + q.fy + lift - (1 - K.out(f)) * 26, q.fr * K.back(f));
		}
		if (pool.count > mine.length) { label = '+' + num(pool.count - mine.length); K.label(ctx, label, b.x + q.fx - mine.length * q.fr * 1.25 - q.fr * 0.2, b.y + q.fy + lift, q.fr * 0.8, '#dfe6f5', 'right'); }
	}
	// The clock on the question card: a ring that runs down, a padlock once bets are closed.
	function drawClock(ctx) {
		var R = L.ring, left = P.left(S.endsAt), e;
		if (over || back || S.status === 'draft' || (S.open && !S.endsAt)) return;
		e = K.back(K.clamp((clock - introAt - 0.5) / 0.35, 0, 1));
		if (e <= 0) return;
		ctx.beginPath(); ctx.arc(R.x, R.y, (R.r + 10) * e, 0, 6.2832); ctx.fillStyle = 'rgba(12,16,28,.96)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
		if (S.open) {
			K.ring(ctx, R.x, R.y, (R.r - 4) * e, S.seconds ? Math.min(1, left / S.seconds) : 1, left <= 5 ? '#ff6b6b' : '#ffffff', R.r * 0.2);
			K.label(ctx, String(Math.ceil(left)), R.x, R.y + 2, R.r * (left >= 100 ? 0.6 : 0.82), left <= 5 ? '#ffc9c9' : '#ffffff');
		} else ctx.drawImage(padlock(), R.x - R.r * 0.74 * e, R.y - R.r * 0.78 * e, R.r * 1.48 * e, R.r * 1.48 * e);
	}
	function drawPot(ctx) {
		var text = num(Math.round(potShown)), w;
		if (!S.pot && !potShown) return;
		ctx.font = K.font(44); w = ctx.measureText(text).width * 34 / 44 + 78;
		K.panel(ctx, L.pot.x - w / 2, L.pot.y - 28, w, 56, 28, 'rgba(12,16,28,.96)');
		ctx.drawImage(coin(), L.pot.x - w / 2 + 8, L.pot.y - 21, 42, 42);
		K.text(ctx, text, L.pot.x + 22, L.pot.y + 2, 34, '#ffe066');
	}
	// Under the answers: the command while bets are open, then the biggest winners, or the stakes going back.
	function drawFoot(ctx, t) {
		var F = L.foot, cy = F.y + F.h / 2, refund = back || (over && S.result.refunded), list, n, max = L.wide ? 5 : 3, w, x, e, who, text, tw;
		if (!over && !back) {
			if (S.open && clock - introAt > 0.9) { put(ctx, hint(), F.x + F.w / 2, cy, 1); if (!S.count) K.bubble(ctx, F.x + F.w / 2 + 190, cy + 10, 0.6, clock); }
			return;
		}
		if (refund) { t = back ? clock - backAt : t; list = S.entrants.slice().sort(function (p, q) { return q.stake - p.stake; }); }
		else list = S.winners;
		list = list.slice(0, max);
		w = Math.min(280, (F.w - 16 * (max - 1)) / max);
		for (n = 0; n < list.length; n++) {
			e = K.clamp((t - 0.7 - n * 0.12) / 0.35, 0, 1);
			if (e <= 0) continue;
			who = list[n]; x = F.x + F.w / 2 + (n - (list.length - 1) / 2) * (w + 16);
			ctx.globalAlpha = Math.min(1, e * 3);
			ctx.save(); ctx.translate(x, cy + (1 - K.back(e)) * 40);
			K.panel(ctx, -w / 2, -46, w, 92, 46, refund ? 'rgba(12,16,28,.95)' : 'rgba(40,32,6,.96)');
			K.face(ctx, P.face(who), -w / 2 + 46, 0, 36);
			if (!refund && n === 0) K.crown(ctx, -w / 2 + 46, -30, 17);
			ctx.font = K.font(44); text = K.short(who.name, 12); tw = ctx.measureText(text).width;
			K.label(ctx, text, -w / 2 + 92, -18, Math.min(24, 44 * (w - 110) / Math.max(1, tw)), '#ffffff', 'left');
			if (refund) ctx.drawImage(undo(), -w / 2 + 90, 4, 30, 30);
			K.label(ctx, (refund ? '' : '+') + num(refund ? who.stake : who.points), -w / 2 + (refund ? 128 : 92), 20, 28, refund ? '#a5d8ff' : '#ffe066', 'left');
			ctx.restore();
		}
		ctx.globalAlpha = 1;
	}
	function draw() {
		var ctx = K.begin(st, box), t = clock - resultAt, n, e, won;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		if (dirty) build();
		// Nothing running: the kit has faded the page out, and nothing is drawn.
		if (!S || !S.options.length || S.status === 'draft' || P.hidden()) return;
		won = S.result && !S.result.refunded ? S.result.side : '';
		e = K.clamp((clock - introAt) / 0.4, 0, 1);
		ctx.globalAlpha = Math.min(1, e * 2.5);
		if (spr.q) put(ctx, spr.q, L.q.x + L.q.w / 2, L.q.y + L.q.h / 2 + (K.out(e) - 1) * 30, e < 1 ? 0.92 + 0.08 * K.back(e) : 1);
		for (n = 0; n < S.options.length; n++) { drawBar(ctx, n, won, t); ctx.globalAlpha = 1; }
		drawClock(ctx);
		drawPot(ctx);
		drawFoot(ctx, t);
		K.fx.draw(ctx);
	}

	// ---- Demo: a stand-in host. Bets trickle in, the clock runs out, an answer is picked and the pot is shared. ----
	if (P.demo) (function () {
		var ASK = [['Will we beat the boss on this try?', ['Yes', 'No']], ['How many wins before the stream ends?', ['None', 'One or two', 'Three or four', 'Five or more']], ['Which map comes up next?', ['Harbor', 'Canyon', 'Skyline']],
			['First to finish the race?', ['Red', 'Blue', 'Gold', 'Green', 'Purple', 'Teal']], ['Does the speedrun beat the record?', ['New record', 'Close, but no', 'Not today']]];
		var round = 0, raw = null, phase = 'rest', until = 0, nextBet = 0, lean = [];
		function send() { raw.revision++; P.feed(raw); }
		function open() {
			var q = ASK[round++ % ASK.length], n;
			raw = { giveawayId: P.id, roundId: 'demo' + round, epoch: 'demo' + round, revision: 0, status: 'open', endsAt: Date.now() + 12000, count: 0, entrants: [], winners: [],
				config: { kind: 'predict', title: q[0], options: q[1], ticketCost: 1, maxTickets: 500, durationSeconds: 12 }, game: { pot: 0, pools: {}, result: null } };
			for (lean = [], n = 0; n < q[1].length; n++) lean.push(Math.pow(Math.random(), 1.5) + 0.15);
			phase = 'open'; until = raw.endsAt; nextBet = Date.now() + 900; send();
		}
		function bet() {
			var name = K.pick(K.names), side, roll = Math.random() * lean.reduce(function (a, b) { return a + b; }, 0), n, e, stake = K.pick([10, 20, 25, 50, 50, 100, 150, 250]);
			for (n = 0; n < lean.length && (roll -= lean[n]) > 0; n++) {}
			side = String(Math.min(lean.length, n + 1));
			e = raw.entrants.filter(function (x) { return x.name === name; })[0];
			if (e && e.side !== side) return;
			if (!e) { e = { id: 'demo:' + name, name: name, platform: 'demo', img: '', side: side, target: 0, stake: 0, tickets: 0, won: 0 }; raw.entrants.push(e); raw.count++; (raw.game.pools[side] || (raw.game.pools[side] = { stake: 0, count: 0 })).count++; }
			e.stake += stake; e.tickets += stake; raw.game.pools[side].stake += stake; raw.game.pot += stake;
			send();
		}
		function settle() {
			var backed = Object.keys(raw.game.pools), side = Math.random() < 0.12 || !backed.length ? String(1 + Math.floor(Math.random() * lean.length)) : K.pick(backed), pool = raw.game.pools[side];
			raw.status = 'completed'; raw.endsAt = null;
			raw.game.result = { side: side, label: raw.config.options[side - 1], seconds: 10, refunded: !pool };
			raw.entrants.forEach(function (e) { e.won = !pool ? e.stake : e.side === side ? Math.floor(e.stake * raw.game.pot / pool.stake) : 0; });
			raw.winners = pool ? raw.entrants.filter(function (e) { return e.side === side; }).sort(function (a, b) { return b.won - a.won; }).slice(0, 20).map(function (e) { return { id: e.id, name: e.name, platform: e.platform, img: '', points: e.won }; }) : [];
			send();
		}
		K.every(function () {
			var now = Date.now();
			if (phase === 'rest' && now >= until) open();
			else if (phase === 'open') {
				if (now >= until) { raw.status = 'locked'; raw.endsAt = null; send(); phase = 'locked'; until = now + 2200; }
				else if (now >= nextBet) { bet(); nextBet = now + K.rand(250, 900); }
			} else if (phase === 'locked' && now >= until) { settle(); phase = 'rest'; until = now + 10000; }
		}, 120, 120);
	})();

	window.SSNPredictions = {
		state: function () {
			var n, shares = [], pays = [], faces = [], pool;
			for (n = 0; S && n < S.options.length; n++) {
				pool = S.pools[n + 1] || { stake: 0, count: 0 };
				shares.push(S.pot ? Math.round(pool.stake / S.pot * 100) : 0); pays.push(times(S.pot, pool.stake));
				faces.push(Math.min(L.bars[n] ? L.bars[n].g.fmax : 0, S.entrants.filter(function (e) { return e.side === String(n + 1); }).length));
			}
			return {
				status: S ? S.status : 'idle', round: roundId, title: S ? S.title : '', answers: S ? S.options.length : 0, columns: S && L.wide && S.options.length >= 5 ? 2 : 1, pot: S ? S.pot : 0, shares: shares, pays: pays, faces: faces,
				left: S ? Math.ceil(P.left(S.endsAt)) : 0, locked: !!S && S.status === 'locked', winner: over && !S.result.refunded ? S.result.side : '', refunded: back || (over && S.result.refunded),
				winners: over && !S.result.refunded ? S.winners.slice(0, L.wide ? 5 : 3).map(function (w) { return w.name; }) : [], replay: over && resultAt > -50
			};
		}
	};
	P.start('predict');
	layout();
	K.loop(update, draw);
})();
