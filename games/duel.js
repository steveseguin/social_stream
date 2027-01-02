/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Duel (display): one viewer puts up a stake and calls somebody out, or leaves the spot open. When the challenge is
// accepted both stakes ride on the toss of a coin with a face on each side, and the winner takes the loser's stake.
// The host matches the pair, tosses and pays before this page hears of it: the page only shows who is waiting and
// plays each result back, in the order they were settled.
// State used (see points-kit.js): status, roundId, pending[{n,from,to,stake,expiresAt}], results[{n,a,b,stake,winner}] newest first.
(function () {
	'use strict';
	var K = window.SSNArcade, P = window.SSNPoints, st = K.stage();
	// A challenge waits a minute for an answer. The show for one result: faces in, stakes to the middle, the toss, the winner.
	var WAIT = 60, ORANGE = '#ff922b', BLUE = '#4dabf7', T1 = 0.6, T2 = 1, T3 = 2.9, END = 5;
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: the arena above the board of open challenges. A wide window gets a wide arena and five columns of cards ----
	var L = { W: 1600, H: 900, wide: true, a: {}, c: {}, cw: 320, cols: 5, seat: 400, sy: 196, apex: 150 };
	var box = { x: 0, y: 0, s: 1 }, rs = 1, M = null, layer = null, dirty = true, cardFaces = [];
	function rect(r, x, y, w, h) { r.x = x; r.y = y; r.w = w; r.h = h; }
	st.onresize = function () {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, fit, s;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1740;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.88 : 0.95) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		if (wide) { rect(L.a, 0, 10, 1600, 530); rect(L.c, 0, 566, 1600, 328); L.cols = 5; L.seat = 400; L.sy = 196; L.apex = 150; }
		else { rect(L.a, 0, 20, 1000, 820); rect(L.c, 0, 880, 1000, 820); L.cols = 2; L.seat = 290; L.sy = 330; L.apex = 250; }
		L.cw = (L.c.w - (L.cols - 1) * 12) / L.cols;
		rs = K.clamp(st.k * s, 0.25, 2);
		dirty = true; slide = -1;
	};

	// ---- Sprites: painted at the size they are shown, then copied to whole pixels ----
	function sprite(key, w, h, paint) { return K.sprite('du:' + key + '@' + Math.round(rs * 1000), w * rs, h * rs, function (g) { g.scale(rs, rs); paint(g, w, h); }); }
	function put(ctx, c, cx, cy, sc) {
		var w = c.width / rs * sc, h = c.height / rs * sc;
		if (M && sc > 0.999999 && sc < 1.000001) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
	}
	function stage() {
		var A = L.a;
		return sprite('stage' + (L.wide ? 'w' : 't'), A.w, A.h, function (g, w, h) {
			var grad, side;
			K.rr(g, 1, 1, w - 2, h - 2, 34); g.save(); g.clip();
			g.fillStyle = 'rgba(12,15,30,.88)'; g.fillRect(0, 0, w, h);
			// A warm light on the challenger's side, a cool one on the other.
			for (side = 0; side < 2; side++) {
				grad = g.createRadialGradient(w / 2 + (side ? L.seat : -L.seat), L.sy, 20, w / 2 + (side ? L.seat : -L.seat), L.sy, 400);
				grad.addColorStop(0, side ? 'rgba(77,171,247,.28)' : 'rgba(255,146,43,.28)'); grad.addColorStop(1, side ? 'rgba(77,171,247,0)' : 'rgba(255,146,43,0)');
				g.fillStyle = grad; g.fillRect(0, 0, w, h);
			}
			g.restore();
			K.rr(g, 1, 1, w - 2, h - 2, 34); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
		});
	}
	// A duellist's face at the size it stands at, painted again once their picture has loaded.
	function face(p) { return sprite('f:' + p.key + (p.photo ? ':p' : ':i'), 188, 188, function (g) { K.bigFace(g, p, 94, 94, 92); }); }
	function empty() {
		return sprite('empty', 200, 200, function (g) {
			g.setLineDash([16, 13]); g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(100, 100, 90, 0, 6.2832); g.stroke(); g.setLineDash([]);
			g.font = K.font(96, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.45)'; g.fillText('?', 100, 106);
		});
	}
	function disc(star) {
		return sprite('disc' + (star ? 's' : ''), 208, 208, function (g) {
			var grad = g.createLinearGradient(0, 4, 0, 204), n;
			grad.addColorStop(0, '#fff3bf'); grad.addColorStop(0.45, '#ffd43b'); grad.addColorStop(1, '#f08c00');
			g.beginPath(); g.arc(104, 104, 98, 0, 6.2832); g.fillStyle = grad; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(10,14,24,.92)'; g.stroke();
			g.strokeStyle = 'rgba(160,90,0,.55)'; g.lineWidth = 3;
			for (n = 0; n < 36; n++) { g.beginPath(); g.moveTo(104 + Math.cos(n * 0.17453) * 88, 104 + Math.sin(n * 0.17453) * 88); g.lineTo(104 + Math.cos(n * 0.17453) * 96, 104 + Math.sin(n * 0.17453) * 96); g.stroke(); }
			if (star) { g.beginPath(); g.arc(104, 104, 76, 0, 6.2832); g.fillStyle = '#f59f00'; g.fill(); K.star(g, 104, 108, 54, '#fff3bf'); }
		});
	}
	function coin() {
		return sprite('coin', 40, 40, function (g) {
			g.beginPath(); g.arc(20, 20, 16, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.beginPath(); g.arc(20, 20, 9, 0, 6.2832); g.lineWidth = 3; g.strokeStyle = '#e8a700'; g.stroke();
		});
	}
	function lock() {
		return sprite('lock', 96, 110, function (g) {
			g.lineJoin = 'round';
			g.beginPath(); g.arc(48, 44, 24, 3.1416, 0); g.lineTo(72, 58); g.moveTo(24, 44); g.lineTo(24, 58);
			g.lineWidth = 17; g.strokeStyle = 'rgba(10,14,24,.9)'; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#ced4da'; g.stroke();
			K.rr(g, 12, 52, 72, 52, 12); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.9)'; g.stroke();
			g.beginPath(); g.arc(48, 74, 7, 0, 6.2832); g.fillStyle = '#3d2800'; g.fill(); g.fillRect(45, 76, 6, 16);
		});
	}
	function chip(text) { return sprite('hint' + text, 520, 70, function (g) { K.hint(g, text, 260, 35, 30); }); }
	function rays() {
		return K.sprite('du:rays', 512, 512, function (g) {
			var grad = g.createRadialGradient(256, 256, 30, 256, 256, 256), n;
			grad.addColorStop(0, 'rgba(255,224,102,.6)'); grad.addColorStop(1, 'rgba(255,224,102,0)');
			g.fillStyle = grad;
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, n * 0.5236, n * 0.5236 + 0.2618); g.closePath(); g.fill(); }
		});
	}
	function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

	// ---- What the page knows ----
	var S = null, round = '', closed = true, clock = 0, slide = -1, pending = [], queue = [], seen = {}, seenList = [], cur = null, recent = [], played = 0, lastPlayed = 0;
	function clearShow() { cur = null; queue.length = 0; recent = []; seen = {}; seenList = []; K.fx.bits.length = 0; K.fx.sparks.length = 0; }
	P.onState(function (s) {
		var first = !S, fresh = s.roundId !== round, gone = s.status === 'cancelled' || s.status === 'draft', n, r, w;
		S = s; closed = s.status !== 'open';
		if (fresh || gone) { round = s.roundId; clearShow(); }
		pending = gone ? [] : s.pending.map(function (d) {
			return { n: d.n, p: P.face(d.from), name: d.from.name, to: d.to, tp: d.to ? K.player('points:called:' + d.to.toLowerCase(), d.to, '') : null, stake: d.stake, expiresAt: d.expiresAt };
		}).sort(function (a, b) { return a.n - b.n; });
		dirty = true;
		if (gone) return;
		// Results come newest first and their numbers are not in order, so each is remembered by number and played once,
		// oldest first. Those that were over before the page was watching are only listed.
		for (n = s.results.length - 1; n >= 0; n--) {
			r = s.results[n];
			if (seen[r.n]) continue;
			seen[r.n] = true; seenList.push(r.n);
			if (seenList.length > 80) delete seen[seenList.shift()];
			if (first) { w = r.winner === 'a' ? r.a : r.b; recent.unshift({ p: P.face(w), name: w.name, stake: r.stake }); }
			else queue.push({ n: r.n, a: P.face(r.a), b: P.face(r.b), an: r.a.name, bn: r.b.name, stake: r.stake, winner: r.winner });
		}
		if (recent.length > 5) recent.length = 5;
		while (queue.length > 6) queue.shift();
		advance();
	});

	function reveal() {
		if (window.SSNSound) SSNSound.cue("coins");
		var A = L.a, cx = A.x + A.w / 2, y = A.y + L.sy, won = cur.r.winner === 'a', wx = cx + (won ? -L.seat : L.seat), lx = cx + (won ? L.seat : -L.seat);
		cur.shown = true;
		recent.unshift({ p: won ? cur.r.a : cur.r.b, name: won ? cur.r.an : cur.r.bn, stake: cur.r.stake });
		if (recent.length > 5) recent.length = 5;
		K.fx.burst(wx, y, null, 46, 720); K.fx.spark(wx, y, '#ffe066', 22, 700, 7, 0.7);
		K.fx.spark(lx, y, '#ced4da', 12, 360, 6, 0.6);
		K.shake(st, 5);
	}
	// The board only takes the room its cards need, so the arena sits in the middle of whatever is left.
	function settle(dt) {
		var rows = L.wide ? 4 : 10, spare = (rows - Math.ceil(Math.min(20, pending.length) / L.cols)) * 82, a = K.align, want = a.indexOf('top') >= 0 ? 0 : a.indexOf('bottom') >= 0 ? spare : spare / 2;
		slide = slide < 0 ? want : K.approach(slide, want, 6, dt);
		if (Math.abs(slide - want) < 0.5) slide = want;
	}
	// The next settled duel takes the arena, played faster while others are waiting behind it.
	function advance() {
		var wait = queue.length - 1;
		if (!cur && queue.length) cur = { r: queue.shift(), t: 0, sp: wait >= 3 ? 1.8 : wait >= 1 ? 1.35 : 1, shown: false };
	}
	function update(dt) {
		clock += dt; settle(dt);
		advance();
		if (cur) {
			cur.t += dt * cur.sp;
			if (!cur.shown && cur.t >= T3) reveal();
			if (cur.t >= END) { played++; lastPlayed = cur.r.n; cur = null; }
		}
		K.fx.update(dt);
	}

	// ---- Drawing ----
	// One duellist: ring in their side's colour, face, name, and the stake or the winnings beneath.
	function seat(ctx, side, p, name, stake, x, y, sc, alpha, dim, plus) {
		var w;
		ctx.globalAlpha = alpha;
		ctx.beginPath(); ctx.arc(x, y, 101 * sc, 0, 6.2832); ctx.lineWidth = 9 * sc; ctx.strokeStyle = side ? BLUE : ORANGE; ctx.stroke();
		put(ctx, face(p), x, y, sc);
		if (dim > 0) { ctx.beginPath(); ctx.arc(x, y, 93 * sc, 0, 6.2832); ctx.fillStyle = 'rgba(16,20,36,' + (0.6 * dim).toFixed(3) + ')'; ctx.fill(); }
		K.label(ctx, K.short(name, 14), x, y + 142, 30, '#ffffff');
		if (plus > 0) K.text(ctx, '+' + fmt(stake), x, y + 192, Math.max(8, 48 * plus), '#ffe066');
		else if (stake) { w = K.label(ctx, fmt(stake), x + 18, y + 185, 30, '#ffe066'); put(ctx, coin(), x + 18 - w / 2 - 22, y + 184, 1); }
		ctx.globalAlpha = 1;
	}
	// The coin: one face on each side, squashed as it turns.
	function tossed(ctx, x, y, phi, sc, alpha, a, b) {
		var c = Math.cos(phi), sy = Math.max(0.07, Math.abs(c)), front = c >= 0;
		ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(sc, sc);
		ctx.save(); ctx.translate(0, 10 * (1 - sy)); ctx.scale(1, sy); ctx.beginPath(); ctx.arc(0, 0, 98, 0, 6.2832); ctx.fillStyle = '#b86e00'; ctx.fill(); ctx.restore();
		ctx.scale(1, sy);
		ctx.drawImage(disc(false), -104, -104, 208, 208);
		ctx.beginPath(); ctx.arc(0, 0, 82, 0, 6.2832); ctx.fillStyle = front ? ORANGE : BLUE; ctx.fill();
		K.bigFace(ctx, front ? a : b, 0, 0, 76);
		ctx.restore();
	}
	function drawDuel(ctx) {
		var A = L.a, cx = A.x + A.w / 2, y = A.y + L.sy, r = cur.r, u = cur.t, won = r.winner === 'a', fade = K.clamp((END - u) / 0.3, 0, 1), e, f, v, w, h, phi, x, cy, sc;
		var ax = cx - L.seat, bx = cx + L.seat, as = 1, bs = 1, ay = y, by = y, ad = 0, bd = 0, ap = 0, bp = 0, ast = r.stake, bst = r.stake, alpha = fade, wx = won ? ax : bx;
		if (u < 0.6) { e = K.out(u / 0.6); ax -= (1 - e) * 380; bx += (1 - e) * 380; alpha = e; }
		if (u >= T1) ast = bst = 0;
		if (u >= T3) {
			// The winner swells, the loser lets the air out.
			e = K.back((u - T3) / 0.35); f = K.ease((u - T3) / 0.7);
			if (won) { as = 1 + 0.14 * e; bs = 1 - 0.3 * f; bd = f; by += 34 * f; if (!K.calm) bx += Math.sin(u * 46) * 6 * (1 - f); ap = K.back((u - T3 - 0.45) / 0.25); }
			else { bs = 1 + 0.14 * e; as = 1 - 0.3 * f; ad = f; ay += 34 * f; if (!K.calm) ax += Math.sin(u * 46) * 6 * (1 - f); bp = K.back((u - T3 - 0.45) / 0.25); }
			if (u > T3 + 0.2) {
				ctx.save(); ctx.translate(wx, y); if (!K.calm) ctx.rotate(clock * 0.5); ctx.globalAlpha = K.clamp((u - T3 - 0.2) * 4, 0, 1) * fade; ctx.drawImage(rays(), -230, -230, 460, 460); ctx.restore(); ctx.globalAlpha = 1;
			}
		}
		seat(ctx, 0, r.a, r.an, u >= T3 + 0.45 && won ? r.stake : ast, ax, ay, as, alpha, ad, ap);
		seat(ctx, 1, r.b, r.bn, u >= T3 + 0.45 && !won ? r.stake : bst, bx, by, bs, alpha, bd, bp);
		if (u >= T3 + 0.3) { ctx.globalAlpha = fade; K.crown(ctx, wx, y - 118, 36); ctx.globalAlpha = 1; }
		if (u < T1) {
			// Squaring off.
			if (u > 0.3) K.text(ctx, 'VS', cx, y, Math.max(8, 76 * K.back((u - 0.3) / 0.25)), '#ffffff');
		} else if (u < T2) {
			// Both stakes go to the middle and become the coin.
			f = (u - T1) / (T2 - T1); e = K.ease(f);
			ctx.globalAlpha = 1 - f; K.text(ctx, 'VS', cx, y, 76, '#ffffff'); ctx.globalAlpha = 1;
			put(ctx, coin(), K.lerp(cx - L.seat, cx, e), K.lerp(y + 184, y, e) - Math.sin(f * 3.1416) * 90, 1);
			put(ctx, coin(), K.lerp(cx + L.seat, cx, e), K.lerp(y + 184, y, e) - Math.sin(f * 3.1416) * 90, 1);
		} else if (u < T3) {
			// The toss: up, over and over, down, one small bounce.
			v = (u - T2) / (T3 - T2); phi = (won ? 12 : 11) * 3.14159265;
			if (v < 0.82) { w = v / 0.82; h = L.apex * 4 * w * (1 - w); sc = 1 + 0.16 * Math.sin(w * 3.1416); phi *= 1 - Math.pow(1 - w, 1.7); }
			else { w = (v - 0.82) / 0.18; h = 40 * 4 * w * (1 - w); sc = 1; phi += Math.sin(w * 6.2832) * 0.5 * (1 - w); }
			if (u < T2 + 0.2) sc *= 0.5 + 0.5 * K.back((u - T2) / 0.2);
			tossed(ctx, cx, y - h, phi, sc, 1, r.a, r.b);
		} else if (u < T3 + 0.6) {
			// It goes to whoever's face came up.
			f = K.ease((u - T3 - 0.15) / 0.45); x = K.lerp(cx, wx, f); cy = y - Math.sin(f * 3.1416) * 60;
			tossed(ctx, x, cy, won ? 0 : 3.14159265, 1 - 0.6 * f, 1 - f * f, r.a, r.b);
		}
	}
	// With nobody duelling, the arena holds the challenge that has waited longest, or two empty places.
	function drawWaiting(ctx) {
		var A = L.a, cx = A.x + A.w / 2, y = A.y + L.sy, d = pending[0], left, bob = K.calm ? 0 : Math.sin(clock * 2) * 8;
		if (d) {
			seat(ctx, 0, d.p, d.name, d.stake, cx - L.seat, y, 1, 1, 0, 0);
			left = P.left(d.expiresAt);
			if (d.tp) { ctx.beginPath(); ctx.arc(cx + L.seat, y, 101, 0, 6.2832); ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(77,171,247,.35)'; ctx.stroke(); put(ctx, face(d.tp), cx + L.seat, y, 1); K.label(ctx, K.short(d.to, 14), cx + L.seat, y + 142, 30, '#ffffff'); }
			else put(ctx, empty(), cx + L.seat, y, 1);
			// The ring around the empty side is the time left to answer.
			K.ring(ctx, cx + L.seat, y, 116, K.clamp(left / WAIT, 0, 1), left <= 10 ? '#ff6b6b' : '#ffffff', 9);
		} else { put(ctx, empty(), cx - L.seat, y, 1); put(ctx, empty(), cx + L.seat, y, 1); }
		put(ctx, disc(true), cx, y + bob, 1);
		if (!d && !closed) K.bubble(ctx, cx, y - 126 + bob, 0.8, clock);
	}
	// The open challenges are one picture, put together again only when the list or a face changes.
	function paintCards() {
		var C = L.c, w = Math.ceil(C.w * rs), h = Math.ceil(C.h * rs), cw = L.cw, g, n, d, x, y, text, len, sw, room;
		if (!layer) layer = document.createElement('canvas');
		if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
		g = layer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.scale(rs, rs);
		cardFaces.length = 0; g.textBaseline = 'middle';
		for (n = 0; n < pending.length && n < 20; n++) {
			d = pending[n]; x = (n % L.cols) * (cw + 12); y = Math.floor(n / L.cols) * 82; cardFaces.push(d.p.photo);
			K.rr(g, x + 1, y + 1, cw - 2, 74, 24); g.fillStyle = 'rgba(18,24,42,.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.12)'; g.stroke();
			K.face(g, d.p, x + 40, y + 38, 24);
			g.textAlign = 'left'; g.font = K.font(18, 700); g.fillStyle = '#ffffff';
			for (len = 16, text = K.short(d.name, len); len > 2 && g.measureText(text).width > cw - 148; len--) text = K.short(d.name, len - 1);
			g.fillText(text, x + 80, y + 25);
			g.beginPath(); g.arc(x + 89, y + 53, 8, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.font = K.font(20, 800); g.fillStyle = '#ffe066'; text = fmt(d.stake); g.fillText(text, x + 104, y + 54); sw = g.measureText(text).width;
			if (d.tp) {
				// Who they called out.
				K.face(g, d.tp, x + cw - 36, y + 38, 22);
				g.font = K.font(16, 700); g.textAlign = 'right'; g.fillStyle = '#a5b4d4'; room = cw - 66 - 104 - sw - 16;
				for (len = 14, text = K.short(d.to, len); len > 2 && g.measureText(text).width > room; len--) text = K.short(d.to, len - 1);
				if (room > 30) g.fillText(text, x + cw - 66, y + 54);
			} else {
				// Anyone may take it.
				g.setLineDash([6, 5]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(x + cw - 36, y + 38, 20, 0, 6.2832); g.stroke(); g.setLineDash([]);
				g.font = K.font(24, 900); g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText('?', x + cw - 36, y + 40);
			}
		}
		dirty = false;
	}
	function drawCards(ctx) {
		var C = L.c, n, left;
		for (n = 0; n < cardFaces.length && !dirty; n++) if (cardFaces[n] !== pending[n].p.photo) dirty = true;
		if (dirty || !layer) paintCards();
		if (!pending.length) return;
		if (M) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, Math.round(M.a * C.x + M.e), Math.round(M.d * C.y + M.f)); ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f); }
		else ctx.drawImage(layer, C.x, C.y, C.w, C.h);
		// Each challenger's ring runs down with the time they have left.
		for (n = 0; n < pending.length && n < 20; n++) {
			left = P.left(pending[n].expiresAt);
			K.ring(ctx, C.x + (n % L.cols) * (L.cw + 12) + 40, C.y + Math.floor(n / L.cols) * 82 + 38, 29, K.clamp(left / WAIT, 0, 1), left <= 10 ? '#ff6b6b' : '#ffd43b', 5);
		}
	}
	function draw() {
		var ctx = K.begin(st, box), A = L.a, cx = A.x + A.w / 2, n, w, x, y;
		// The points kit fades the page out while the arena is switched off; nothing is drawn behind the curtain.
		if (P.hidden()) return;
		ctx.translate(0, Math.max(0, slide));
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		put(ctx, stage(), cx, A.y + A.h / 2, 1);
		if (cur) drawDuel(ctx); else drawWaiting(ctx);
		// Duels settled and waiting their turn to be shown.
		for (n = 0; n < queue.length && n < 3; n++) { x = A.x + 48 + n * 92; K.face(ctx, queue[n].a, x, A.y + 48, 20); K.face(ctx, queue[n].b, x + 30, A.y + 48, 20); }
		if (queue.length > 3) K.label(ctx, '+' + (queue.length - 3), A.x + 48 + 3 * 92, A.y + 49, 24, '#dfe6f5');
		// The latest winners and what each took.
		w = 168; y = A.y + A.h - (L.wide ? 62 : 178);
		for (n = 0; n < recent.length && n < (L.wide ? 3 : 5); n++) {
			x = L.wide ? A.x + 70 + n * w : cx + (n - (recent.length - 1) / 2) * w - 34;
			K.face(ctx, recent[n].p, x, y, 26);
			K.label(ctx, '+' + fmt(recent[n].stake), x + 36, y + 1, 26, '#ffe066', 'left');
		}
		// What to type: answer a waiting challenge, or make one.
		if (!closed) put(ctx, chip(pending.length ? '!accept' : '!duel @name 50'), cx, A.y + A.h - 62, 1);
		else if (S) put(ctx, lock(), cx, A.y + A.h - 66, 0.7);
		drawCards(ctx);
		K.fx.draw(ctx);
	}

	// ---- Demo: challenges and duels that happen by themselves, fed to the page exactly as the host would send them ----
	if (P.demo) (function () {
		var id = 0, pend = [], results = [], next = 0.8, rev = 0;
		function who() { var name = K.pick(K.names); return { id: 'demo:' + name, name: name, platform: 'demo', img: '' }; }
		function send() { P.feed({ giveawayId: 'duel', roundId: 'demo', epoch: 'demo', revision: ++rev, status: 'open', count: 0, config: { kind: 'duel', title: 'Duel', ticketCost: 1, maxTickets: 500 }, game: { pending: pend.slice(), results: results.slice() } }); }
		K.every(function () {
			var now = Date.now(), d, b, k;
			if (clock < next) return;
			pend = pend.filter(function (p) { return p.expiresAt > now; });
			if (pend.length && (Math.random() < 0.5 || pend.length >= 4)) {
				// Somebody answers a challenge that is waiting.
				d = pend.splice(Math.floor(Math.random() * Math.min(2, pend.length)), 1)[0];
				b = d.to ? { id: 'demo:' + d.to, name: d.to, platform: 'demo', img: '' } : who();
				for (k = 0; k < 9 && b.name === d.from.name; k++) b = who();
				results.unshift({ n: d.id, a: d.from, b: b, stake: d.stake, winner: Math.random() < 0.5 ? 'a' : 'b' });
				if (results.length > 6) results.length = 6;
				next = clock + K.rand(5.6, 7.4);
			} else {
				// A new challenge: mostly aimed at somebody, sometimes open to anyone.
				d = { id: ++id, from: who(), to: '', stake: K.pick([10, 20, 25, 50, 50, 100, 250]), expiresAt: now + WAIT * 1000 };
				for (k = 0; k < 9 && pend.some(function (p) { return p.from.name === d.from.name; }); k++) d.from = who();
				if (Math.random() < 0.6) { k = who(); if (k.name !== d.from.name) d.to = k.name; }
				pend.push(d); next = clock + K.rand(1.4, 3);
			}
			send();
		}, 200, 260);
		send();
	})();

	window.SSNDuel = {
		state: function () {
			return {
				mode: cur ? (cur.t < T2 ? 'enter' : cur.t < T3 ? 'toss' : 'won') : pending.length ? 'waiting' : 'idle', n: cur ? cur.r.n : 0,
				winner: cur && cur.shown ? (cur.r.winner === 'a' ? cur.r.an : cur.r.bn) : '', speed: cur ? cur.sp : 1,
				queued: queue.map(function (r) { return r.n; }), played: played, lastPlayed: lastPlayed, pending: pending.map(function (d) { return d.n; }), cards: Math.min(20, pending.length),
				featured: !cur && pending.length ? pending[0].name : '', recent: recent.map(function (r) { return r.name + ' ' + r.stake; }), closed: closed, round: round
			};
		}
	};
	st.onresize();
	P.start('duel');
	K.loop(update, draw);
})();
