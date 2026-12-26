/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Jackpot: chat buys tickets with loyalty points, every ticket goes into one pot, and one ticket wins all of it. This page
// only shows the game: the pot growing, who holds tickets and how many, then a light that runs round the holders and
// stops on the winner the host already drew. Tickets, the draw and the payout all come from Social Stream Ninja through points-kit.js.
// State used: pot, bonus, ticketCost, entrants (tickets, stake), count, endsAt, seconds, status, result (seconds, refunded), winners[0].
// The host's bonus only joins the pot once two people hold tickets; a draw with one holder just hands their stake back.
(function () {
	'use strict';
	var K = window.SSNArcade, P = window.SSNPoints, st = K.stage();
	var HINT = '!bet 50', INK = 'rgba(10,14,24,.88)', MAX = 26;
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: the pot in the middle, the ticket holders on an oval round it. ----
	var L = { W: 1600, H: 900, wide: true, cx: 800, cy: 436, a: 640, b: 318, u: 1, cap: 80, arc: [], len: 1, hint: { x: 800, y: 868 } };
	var box = { x: 0, y: 0, s: 1 }, rs = 1, M = null;
	var S = null, roundId = null, clock = 0, introAt = 0, drawAt = -99, backAt = -99, over = false, back = false, started = false, potShown = 0, popAt = -9;
	var ring = [], seen = {}, tix = {}, art = {}, artCount = 0, fly = [], potArt = null, potKey = '', card = null, cardKey = '', cardPhoto = null;
	var sweep = { hops: 0, from: 0, T: 4.3, win: -1, lit: -1, stops: 0 };
	function layout() {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, fit, s, n, th, x, y, px = 0, py = 0, sum = 0;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1740;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.86 : 0.94) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		rs = K.clamp(st.k * s, 0.25, 2);
		if (wide) { L.cx = 800; L.cy = 436; L.a = 640; L.b = 318; L.u = 1; L.cap = 80; L.hint.x = 800; L.hint.y = 868; }
		else { L.cx = 500; L.cy = 820; L.a = 404; L.b = 640; L.u = 1.3; L.cap = 84; L.hint.x = 500; L.hint.y = 1672; }
		// How far round the oval each degree is, so holders can be spaced evenly along it.
		for (n = 0; n <= 360; n++) {
			th = (n - 90) * 0.0174533; x = L.a * Math.cos(th); y = L.b * Math.sin(th);
			if (n) sum += Math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
			L.arc[n] = sum; px = x; py = y;
		}
		L.len = sum;
		place();
	}
	st.onresize = layout;
	// Where each holder sits, and how large: more tickets, a larger face.
	function place() {
		var N = ring.length, base = K.clamp(L.len / Math.max(N, 1) * 0.43, 18, L.cap), most = 1, n, h, f, i, th;
		for (n = 0; n < N; n++) most = Math.max(most, ring[n].tickets);
		for (n = 0; n < N; n++) {
			h = ring[n]; f = n / N * L.len;
			for (i = 1; i < 360 && L.arc[i] < f; i++) {}
			th = (i - 1 + (f - L.arc[i - 1]) / (L.arc[i] - L.arc[i - 1] || 1) - 90) * 0.0174533;
			h.x = L.cx + L.a * Math.cos(th); h.y = L.cy + L.b * Math.sin(th);
			h.r = Math.round(base * (0.62 + 0.38 * Math.sqrt(h.tickets / most)));
			h.named = N <= 14 && h.r >= 40;
		}
	}
	function num(v) { return v >= 1000000 ? (v / 1000000).toFixed(v >= 10000000 ? 0 : 1) + 'M' : v >= 100000 ? Math.round(v / 1000) + 'k' : String(v).replace(/\B(?=(\d{3})+$)/g, ','); }

	// ---- Painted pieces ----
	function paintCoin(g, x, y, r) {
		g.beginPath(); g.arc(x, y + r * 0.12, r, 0, 6.2832); g.fillStyle = '#b8790a'; g.fill();
		g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = Math.max(1.5, r * 0.14); g.strokeStyle = INK; g.stroke();
		g.beginPath(); g.arc(x, y, r * 0.62, 0, 6.2832); g.lineWidth = Math.max(1.5, r * 0.16); g.strokeStyle = '#f0a500'; g.stroke();
		g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.2, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
	}
	function coin() { var r = 15 * L.u; return K.sprite('jp:coin:' + Math.round(r) + '@' + Math.round(rs * 1000), (r * 2 + 8) * rs, (r * 2 + 10) * rs, function (g) { g.scale(rs, rs); paintCoin(g, r + 4, r + 4, r); }); }
	// The pot with n coins heaped in it. Repainted only when the heap changes.
	function pot(n) {
		var u = L.u, key = n + ':' + u + '@' + Math.round(rs * 1000);
		if (potKey === key) return potArt;
		potKey = key;
		potArt = K.layer(340 * u * rs, 350 * u * rs, function (g) {
			var rimY = -22 * u, rx = 122 * u, r = 17 * u, at = [], row = 0, left = n, cols, i, grad;
			g.scale(rs, rs); g.translate(170 * u, 190 * u);
			g.lineJoin = g.lineCap = 'round'; g.lineWidth = 5 * u; g.strokeStyle = INK;
			K.rr(g, -84 * u, 96 * u, 40 * u, 26 * u, 10 * u); g.fillStyle = '#23265e'; g.fill(); g.stroke();
			K.rr(g, 44 * u, 96 * u, 40 * u, 26 * u, 10 * u); g.fill(); g.stroke();
			g.beginPath(); g.ellipse(0, rimY, rx, 30 * u, 0, 0, 6.2832); g.fillStyle = '#12142f'; g.fill(); g.stroke();
			// The heap: rows from the back down to the front, so nearer coins overlap the ones behind.
			for (; left > 0 && row < 7; row++) {
				cols = Math.min(left, 7 - row);
				for (i = 0; i < cols; i++) at.push({ x: (i - (cols - 1) / 2) * 31 * u + (K.hash('jx' + row + i) - 0.5) * 8 * u, y: rimY - 2 * u - row * 19 * u + (K.hash('jy' + row + i) - 0.5) * 6 * u });
				left -= cols;
			}
			for (i = at.length - 1; i >= 0; i--) paintCoin(g, at[i].x, at[i].y, r);
			g.lineWidth = 5 * u; g.strokeStyle = INK;
			grad = g.createLinearGradient(-rx, 0, rx, 0); grad.addColorStop(0, '#7479e8'); grad.addColorStop(0.45, '#4a4fb8'); grad.addColorStop(1, '#262a6b');
			g.beginPath(); g.moveTo(rx, rimY); g.ellipse(0, rimY, rx, 30 * u, 0, 0, 3.14159); g.bezierCurveTo(-rx * 1.26, rimY + 178 * u, rx * 1.26, rimY + 178 * u, rx, rimY); g.closePath();
			g.fillStyle = grad; g.fill(); g.stroke();
			g.beginPath(); g.ellipse(-rx * 0.5, rimY + 78 * u, 16 * u, 34 * u, 0.3, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill();
			g.beginPath(); g.ellipse(0, rimY, rx, 30 * u, 0, 0.18, 2.96); g.lineWidth = 9 * u; g.strokeStyle = '#8f94ff'; g.stroke();
			g.beginPath(); g.ellipse(0, rimY + 4.5 * u, rx, 30 * u, 0, 0.1, 3.04); g.lineWidth = 3 * u; g.strokeStyle = INK; g.stroke();
		});
		return potArt;
	}
	function padlock() {
		return K.sprite('pr:lock', 96, 96, function (g) {
			g.lineWidth = 10; g.lineCap = 'round'; g.strokeStyle = '#dfe6f5';
			g.beginPath(); g.moveTo(30, 46); g.lineTo(30, 34); g.arc(48, 34, 18, 3.1416, 0); g.lineTo(66, 46); g.stroke();
			K.rr(g, 20, 44, 56, 42, 10); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.beginPath(); g.arc(48, 61, 6, 0, 6.2832); g.fillStyle = 'rgba(10,14,24,.85)'; g.fill(); g.fillRect(45.5, 62, 5, 12);
		});
	}
	function hint() { return K.sprite('jp:hint@' + Math.round(rs * 1000), 300 * rs, 60 * rs, function (g) { g.scale(rs, rs); K.hint(g, HINT, 150, 30, 26); }); }
	// A holder: the face, how many tickets on a badge, and the name while there is room for names.
	function faceArt(h) {
		var p = P.face(h.who), r = h.r, key = r + ':' + h.tickets + ':' + (h.named ? h.who.name : '') + ':' + (back ? h.stake : -1) + '@' + Math.round(rs * 1000), a = art[h.id], w = r * 2 + 30 + (back ? r : 0);
		if (a && a.key === key && a.photo === p.photo) return a.c;
		if (!a) { if (artCount >= 90) { art = {}; artCount = 0; } artCount++; }
		art[h.id] = { key: key, photo: p.photo, c: K.layer(w * rs, w * rs, function (g) {
			var text, size, bw, x, y;
			g.scale(rs, rs); g.translate(w / 2, w / 2);
			K.face(g, p, 0, 0, r);
			g.textAlign = 'center'; g.textBaseline = 'middle';
			if (h.named) {
				size = K.clamp(r * 0.3, 14, 22); text = K.short(h.who.name, 11); g.font = K.font(size); bw = Math.min(g.measureText(text).width + size * 1.1, r * 2 + 26); y = r * 0.8;
				K.rr(g, -bw / 2, y - size * 0.75, bw, size * 1.5, size * 0.75); g.fillStyle = 'rgba(12,16,28,.94)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.2)'; g.stroke();
				g.fillStyle = '#fff'; g.fillText(text, 0, y + size * 0.05, bw - size * 0.6);
			}
			if (h.tickets) {
				size = K.clamp(r * 0.4, 13, 28); text = back ? num(h.stake) : num(h.tickets); g.font = K.font(size, 900); bw = Math.max(size * 1.55, g.measureText(text).width + size * (back ? 2 : 0.9)); x = Math.min(r * 0.74, w / 2 - bw / 2 - 1); y = -r * 0.74;
				K.rr(g, x - bw / 2, y - size * 0.78, bw, size * 1.56, size * 0.78); g.fillStyle = 'rgba(12,16,28,.96)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke();
				if (back) {
					// Going back: a turning arrow and the points returned.
					x -= bw / 2 - size * 0.8;
					g.lineWidth = size * 0.16; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#a5d8ff'; g.beginPath(); g.arc(x + size * 0.04, y + size * 0.04, size * 0.36, -2.4, 2.2); g.stroke(); g.beginPath(); g.moveTo(x - size * 0.52, y - size * 0.4); g.lineTo(x - size * 0.26, y - size * 0.22); g.lineTo(x - size * 0.18, y - size * 0.52); g.stroke();
					g.textAlign = 'left'; g.fillStyle = '#a5d8ff'; g.fillText(text, x + size * 0.62, y + size * 0.06);
				} else { g.fillStyle = '#ffe066'; g.fillText(text, x, y + size * 0.06); }
			}
		}) };
		return art[h.id].c;
	}
	function spotlight(r) {
		return K.sprite('jp:spot:' + r + '@' + Math.round(rs * 1000), r * 3.4 * rs, r * 3.4 * rs, function (g, w) {
			var grad = g.createRadialGradient(w / 2, w / 2, r * 0.9 * rs, w / 2, w / 2, w / 2);
			grad.addColorStop(0, 'rgba(255,224,102,.95)'); grad.addColorStop(0.35, 'rgba(255,212,59,.5)'); grad.addColorStop(1, 'rgba(255,212,59,0)');
			g.fillStyle = grad; g.fillRect(0, 0, w, w);
		});
	}
	// The winner, once the light has stopped: rays, the face large, a crown and the name.
	function winnerCard(who) {
		var u = L.u, p = P.face(who), key = who.id + ':' + who.name + ':' + u + '@' + Math.round(rs * 1000), R = 105 * u, half = 235 * u;
		if (cardKey === key && cardPhoto === p.photo) return card;
		cardKey = key; cardPhoto = p.photo;
		card = K.layer(half * 2 * rs, half * 2 * rs, function (g) {
			var n, grad, text = K.short(who.name, 18), size = 34 * u, bw;
			g.scale(rs, rs); g.translate(half, half);
			g.fillStyle = 'rgba(255,224,102,.24)';
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(0, -20 * u); g.arc(0, -20 * u, 208 * u, n * 0.5236 - 0.11, n * 0.5236 + 0.11); g.closePath(); g.fill(); }
			grad = g.createRadialGradient(0, -20 * u, R * 0.7, 0, -20 * u, 208 * u); grad.addColorStop(0, 'rgba(255,212,59,.6)'); grad.addColorStop(1, 'rgba(255,212,59,0)');
			g.fillStyle = grad; g.beginPath(); g.arc(0, -20 * u, 208 * u, 0, 6.2832); g.fill();
			K.bigFace(g, p, 0, -20 * u, R);
			K.crown(g, 0, -20 * u - R * 0.9, R * 0.36);
			g.font = K.font(size); bw = Math.min(g.measureText(text).width + size * 1.4, half * 2 - 20);
			K.rr(g, -bw / 2, 110 * u - size * 0.8, bw, size * 1.6, size * 0.8); g.fillStyle = 'rgba(12,16,28,.96)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.2)'; g.stroke();
			g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, 0, 110 * u + size * 0.05, bw - size * 0.8);
		});
		return card;
	}

	// ---- What the host sends ----
	function throwCoins(x0, y0, x1, y1, n) {
		var i;
		for (i = 0; i < n && fly.length < 28; i++) fly.push({ x0: x0, y0: y0, x1: x1 + K.rand(-40, 40) * L.u, y1: y1, at: clock + i * 0.07, dur: 0.5 + Math.random() * 0.15 });
	}
	P.onState(function (s) {
		var fresh = s.roundId !== roundId, refund = s.status === 'cancelled' || (s.status === 'completed' && !!s.result && s.result.refunded), done = s.status === 'completed' && !!s.result && !refund && s.winners.length > 0, list, n, e, h, was, where = {};
		if (fresh) {
			// A new round: nothing of the last one carries over.
			roundId = s.roundId; seen = {}; tix = {}; ring = []; fly.length = 0; art = {}; artCount = 0; over = back = false; drawAt = backAt = -99; introAt = started ? clock : -9; sweep.lit = sweep.win = -1; cardKey = '';
		}
		S = s;
		// The holders shown are the biggest, kept in the order they arrived so nobody jumps about.
		list = s.entrants.map(function (e, i) { return { e: e, i: i }; }).sort(function (p, q) { return q.e.tickets - p.e.tickets || p.i - q.i; }).slice(0, MAX);
		list.sort(function (p, q) { return p.i - q.i; });
		ring = list.map(function (x) { return { id: x.e.id, who: x.e, tickets: x.e.tickets, stake: x.e.stake, x: 0, y: 0, r: 40, named: false }; });
		place();
		for (n = 0; n < ring.length; n++) where[ring[n].id] = ring[n];
		for (n = 0; n < s.entrants.length; n++) {
			e = s.entrants[n]; was = tix[e.id]; h = where[e.id];
			if (seen[e.id] === undefined) seen[e.id] = started ? clock : -9;
			// New tickets: coins from that holder into the pot.
			if (started && s.open && (was === undefined || e.tickets > was)) { popAt = clock + 0.45; if (h) throwCoins(h.x, h.y, L.cx, L.cy - 60 * L.u, Math.min(3, e.tickets - (was || 0))); }
			tix[e.id] = e.tickets;
		}
		if (done && !over) {
			over = true; drawAt = started ? clock : -99;
			// A winner who is not one of the faces shown is somewhere in the crowd: the count of the others is one more stop for the light.
			n = ring.length; sweep.win = n;
			for (h = 0; h < ring.length; h++) if (ring[h].id === s.winners[0].id) sweep.win = h;
			if (sweep.win === n) n++;
			// The light starts somewhere, runs a few laps and slows to a stop on the winner.
			sweep.stops = n;
			sweep.T = n < 2 ? 0.9 : K.clamp((s.result.seconds || 12) * 0.36, 2, 4.3);
			sweep.from = Math.floor(K.hash(s.roundId + ':s') * n);
			sweep.hops = n < 2 ? 0 : (n >= 12 ? 2 : n >= 5 ? 3 : 5) * n + ((sweep.win - sweep.from) % n + n) % n;
			sweep.lit = -1;
		}
		if (refund && !back) {
			back = true; backAt = started ? clock : -99;
			if (started) for (n = 0; n < ring.length && n < 20; n++) throwCoins(L.cx, L.cy - 60 * L.u, ring[n].x, ring[n].y, 1);
		}
		started = true;
	});
	function litAt(t) {
		var f = K.clamp(t / sweep.T, 0, 1);
		if (!sweep.stops) return -1;
		return f >= 1 ? sweep.win : (sweep.from + Math.floor(sweep.hops * (1 - (1 - f) * (1 - f)))) % sweep.stops;
	}
	// A stop for the light: a holder's face, or the count of everyone not shown.
	function stop(i) { return ring[i] || { x: L.cx, y: L.cy + 218 * L.u, r: Math.round(30 * L.u) }; }
	function update(dt) {
		var t = clock - drawAt, target, lit, h, n;
		clock += dt;
		if (S) {
			// The pot empties into the winner's hands, or back to everyone when the round is called off.
			target = back || (over && t > sweep.T + 0.8) ? 0 : S.pot;
			potShown = K.approach(potShown, target, target ? 8 : 3, dt); if (Math.abs(potShown - target) < 0.6) potShown = target;
		}
		if (over && sweep.stops) {
			lit = litAt(t);
			if (lit !== sweep.lit) {
				h = stop(lit);
				if (h && t < sweep.T + 0.5) {
					if (t >= sweep.T && window.SSNSound) SSNSound.cue("coins", 1400);
					if (t >= sweep.T) { K.fx.burst(h.x, h.y, null, 46, 640); K.shake(st, 8); }
					else if (!K.calm) K.fx.spark(h.x, h.y - h.r, '#ffe066', 1, 120, 5, 0.3);
				}
				sweep.lit = lit;
			}
		}
		for (n = fly.length - 1; n >= 0; n--) if (clock > fly[n].at + fly[n].dur) fly.splice(n, 1);
		K.fx.update(dt);
	}

	// ---- Drawing ----
	// Draws a layer centred on a point. At its own size it is copied pixel for pixel: sharper, and far cheaper where the
	// canvas is drawn by the processor.
	function put(ctx, c, cx, cy, sc) {
		var w = c.width / rs * sc, h = c.height / rs * sc;
		if (M && sc > 0.999999 && sc < 1.000001) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
	}
	function heap() { return S ? K.clamp(Math.round(3.2 * Math.log(1 + potShown / Math.max(1, S.ticketCost)) / 0.6931), 0, 28) : 0; }
	function drawRing(ctx, t) {
		var landed = over && t >= sweep.T, n, h, e, sc, a;
		for (n = 0; n < ring.length; n++) {
			h = ring[n]; e = K.clamp((clock - seen[h.id]) / 0.3, 0, 1); sc = e < 1 ? K.back(e) : 1; a = 1;
			if (landed && n !== sweep.win) a = 1 - 0.62 * K.ease((t - sweep.T) / 0.5);
			if (landed && n === sweep.win && t > sweep.T + 0.8) continue;
			if (back) a = 1 - 0.15 * K.ease((clock - backAt) / 0.5);
			if (over && n === sweep.lit && t < sweep.T + 0.8) {
				// The light.
				put(ctx, spotlight(h.r), h.x, h.y, 1);
				sc = landed ? 1.12 + (K.calm ? 0 : Math.sin((t - sweep.T) * 16) * 0.05) : 1.12;
			}
			if (sc <= 0) continue;
			ctx.globalAlpha = a;
			put(ctx, faceArt(h), h.x, h.y, sc);
		}
		ctx.globalAlpha = 1;
	}
	function drawPot(ctx, t) {
		var u = L.u, y = L.cy - 30 * u, e = (clock - popAt) / 0.25, sc = e > 0 && e < 1 ? 1 + 0.07 * Math.sin(e * 3.14159) : 1, gone = over ? K.ease((t - sweep.T - 0.8) / 0.5) : 0, text, left, more, w, r = 42 * u, bx = L.cx + 196 * u, by = L.cy - 64 * u;
		if (gone >= 1) return;
		ctx.globalAlpha = 1 - gone;
		put(ctx, pot(heap()), L.cx, y + gone * 60 * u, sc);
		if (potShown >= 0.5) K.text(ctx, num(Math.round(potShown)), L.cx, L.cy + 152 * u, 64 * u, '#ffe066');
		// Holders there is no room to show.
		more = S.count - ring.length;
		if (over && sweep.win === ring.length) more = Math.max(1, more);
		if (more > 0 && (!over || sweep.win === ring.length)) {
			if (over && sweep.lit === ring.length) put(ctx, spotlight(Math.round(30 * u)), L.cx, L.cy + 218 * u, 1);
			text = '+' + num(more); ctx.font = K.font(44); w = ctx.measureText(text).width * 26 * u / 44 + 34 * u;
			K.panel(ctx, L.cx - w / 2, L.cy + 196 * u, w, 44 * u, 22 * u, 'rgba(12,16,28,.94)');
			K.label(ctx, text, L.cx, L.cy + 219 * u, 26 * u, '#dfe6f5');
		} else if (S.open && S.bonus && S.count < 2) {
			// The host's bonus, locked until a second holder joins.
			text = '+' + num(S.bonus); ctx.font = K.font(44); w = ctx.measureText(text).width * 26 * u / 44 + 74 * u;
			K.panel(ctx, L.cx - w / 2, L.cy + 196 * u, w, 44 * u, 22 * u, 'rgba(12,16,28,.94)');
			ctx.globalAlpha *= 0.7;
			ctx.drawImage(padlock(), L.cx - w / 2 + 10 * u, L.cy + 200 * u, 34 * u, 34 * u);
			K.label(ctx, text, L.cx + 18 * u, L.cy + 219 * u, 26 * u, '#dfe6f5');
		}
		ctx.globalAlpha = 1;
		// The clock runs from the first ticket; a padlock once tickets are closed.
		if (over || back || S.status === 'draft' || (S.open && !S.endsAt)) return;
		left = P.left(S.endsAt);
		ctx.beginPath(); ctx.arc(bx, by, r + 8 * u, 0, 6.2832); ctx.fillStyle = 'rgba(12,16,28,.96)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
		if (S.open) {
			K.ring(ctx, bx, by, r - 4 * u, S.seconds ? Math.min(1, left / S.seconds) : 1, left <= 5 ? '#ff6b6b' : '#ffffff', r * 0.2);
			K.label(ctx, String(Math.ceil(left)), bx, by + 2, r * (left >= 100 ? 0.6 : 0.82), left <= 5 ? '#ffc9c9' : '#ffffff');
		} else ctx.drawImage(padlock(), bx - r * 0.74, by - r * 0.78, r * 1.48, r * 1.48);
	}
	function drawCoins(ctx) {
		var n, f, e, c = coin();
		for (n = 0; n < fly.length; n++) {
			f = fly[n]; e = (clock - f.at) / f.dur;
			if (e <= 0) continue;
			put(ctx, c, K.lerp(f.x0, f.x1, K.ease(e)), K.lerp(f.y0, f.y1, e) - Math.sin(e * 3.14159) * 90 * L.u, 1);
		}
	}
	// The winner: the face leaves its place on the oval for the middle, then the pot arrives as a number that counts up.
	function drawWinner(ctx, t) {
		var u = L.u, h = stop(sweep.win), who = S.winners[0], e = K.clamp((t - sweep.T - 0.8) / 0.6, 0, 1), cy = L.cy - 30 * u, k, r, got;
		if (e <= 0) return;
		if (e < 1) { k = K.ease(e); r = K.lerp(h.r, 105 * u, k); K.bigFace(ctx, P.face(who), K.lerp(h.x, L.cx, k), K.lerp(h.y, cy - 20 * u, k) - Math.sin(k * 3.14159) * 40 * u, r); return; }
		k = K.clamp((t - sweep.T - 1.4) / 0.3, 0, 1);
		put(ctx, winnerCard(who), L.cx, cy, k < 1 ? 0.94 + 0.06 * K.back(k) : 1);
		got = Math.round(who.points * K.out((t - sweep.T - 1.5) / 1.1));
		K.text(ctx, '+' + num(got), L.cx, cy + 178 * u, 60 * u, '#ffe066');
	}
	function draw() {
		var ctx = K.begin(st, box), t = clock - drawAt, e;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		// Nothing running: the kit has faded the page out, and nothing is drawn.
		if (!S || S.status === 'draft' || P.hidden()) return;
		e = K.clamp((clock - introAt) / 0.4, 0, 1);
		ctx.globalAlpha = Math.min(1, e * 2.5);
		drawPot(ctx, t);
		ctx.globalAlpha = 1;
		drawRing(ctx, t);
		drawCoins(ctx);
		if (over) drawWinner(ctx, t);
		if (!over && !back && S.open) {
			put(ctx, hint(), L.hint.x, L.hint.y, 1);
			if (!S.count) K.bubble(ctx, L.cx, L.cy - 190 * L.u, 0.8, clock);
		}
		K.fx.draw(ctx);
	}

	// ---- Demo: a stand-in host. Tickets trickle in, the clock starts on the first one, one ticket is drawn and takes the pot. ----
	if (P.demo) (function () {
		var round = 0, raw = null, phase = 'rest', until = 0, nextBet = 0;
		function send() { raw.revision++; P.feed(raw); }
		function open() {
			round++;
			raw = { giveawayId: P.id, roundId: 'demo' + round, epoch: 'demo' + round, revision: 0, status: 'open', endsAt: null, count: 0, ticketCount: 0, entrants: [], winners: [],
				config: { kind: 'jackpot', ticketCost: 5, maxTickets: 100, prizePoints: 250, durationSeconds: 12 }, game: { pot: 0, result: null } };
			phase = 'open'; until = 0; nextBet = Date.now() + 1300; send();
		}
		function bet() {
			var name = K.pick(K.names), tickets = K.pick([1, 1, 2, 2, 3, 5, 5, 8, 10, 20]), e = raw.entrants.filter(function (x) { return x.name === name; })[0];
			if (!e) { e = { id: 'demo:' + name, name: name, platform: 'demo', img: '', side: '', target: 0, stake: 0, tickets: 0, won: 0 }; raw.entrants.push(e); raw.count++; if (raw.count === 2) raw.game.pot += 250; }
			e.tickets += tickets; e.stake += tickets * 5; raw.ticketCount += tickets; raw.game.pot += tickets * 5;
			if (!raw.endsAt) { raw.endsAt = Date.now() + 12000; until = raw.endsAt; }
			send();
		}
		function settle() {
			var roll = Math.random() * raw.ticketCount, n, w;
			for (n = 0; n < raw.entrants.length - 1 && (roll -= raw.entrants[n].tickets) > 0; n++) {}
			w = raw.entrants[n]; w.won = raw.game.pot;
			raw.status = 'completed'; raw.endsAt = null;
			raw.game.result = { side: null, label: w.name, seconds: 12, refunded: false };
			raw.winners = [{ id: w.id, name: w.name, platform: w.platform, img: '', points: raw.game.pot }];
			send();
		}
		K.every(function () {
			var now = Date.now();
			if (phase === 'rest' && now >= until) open();
			else if (phase === 'open') {
				if (until && now >= until) { raw.status = 'locked'; raw.endsAt = null; send(); phase = 'locked'; until = now + 1200; }
				else if (now >= nextBet) { bet(); nextBet = now + K.rand(250, 900); }
			} else if (phase === 'locked' && now >= until) { settle(); phase = 'rest'; until = now + 12000; }
		}, 120, 120);
	})();

	window.SSNJackpot = {
		state: function () {
			var t = clock - drawAt, landed = over && t >= sweep.T, lit = !over || sweep.lit < 0 ? '' : ring[sweep.lit] ? ring[sweep.lit].who.name : '+';
			return {
				status: S ? S.status : 'idle', round: roundId, pot: S ? S.pot : 0, shown: Math.round(potShown), coins: heap(), holders: ring.length, more: S ? Math.max(0, S.count - ring.length) : 0,
				tickets: ring.slice(0, 8).map(function (h) { return h.tickets; }), sizes: ring.slice(0, 8).map(function (h) { return h.r; }), named: ring.length > 0 && ring[0].named, flying: fly.length,
				left: S ? Math.ceil(P.left(S.endsAt)) : 0, locked: !!S && S.status === 'locked', waiting: S && S.open && S.count < 2 ? S.bonus : 0, refunded: back,
				phase: !S || S.status === 'draft' ? 'idle' : back ? 'back' : !over ? 'open' : !landed ? 'sweep' : t < sweep.T + 1.4 ? 'land' : 'paid',
				lit: lit, hops: over ? sweep.hops : 0, winner: landed ? S.winners[0].name : '', points: landed ? S.winners[0].points : 0, replay: over && drawAt > -50
			};
		}
	};
	P.start('jackpot');
	layout();
	K.loop(update, draw);
})();
