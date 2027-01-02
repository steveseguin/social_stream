/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Crash (display): viewers bet points and pick the multiplier they will bail out at. The rocket's multiplier climbs until it
// blows up; anyone who bailed out first is paid their stake times their multiplier, everyone still aboard loses theirs.
// The host decides the crash point and pays everyone before this page shows a thing: the page only replays the result.
// State used (see points-kit.js): status, roundId, endsAt, seconds, entrants[{name,img,target,stake,won}], count, pot,
// winners, result.crash (hundredths: 250 is 2.50x, 100 blows up on the pad).
(function () {
	'use strict';
	var K = window.SSNArcade, P = window.SSNPoints, st = K.stage();
	// The multiplier after t seconds of flight is e^(RATE * t): 2x at 3 s, 10x at 10 s, 100x at 20 s.
	var RATE = 0.23, IGNITE = 0.9, TICKS = [1.5, 2, 3, 5, 10, 20, 50, 100];
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: the flight chart and the board of bettors, side by side in a wide window and stacked in a tall one ----
	var L = { W: 1600, H: 900, wide: true, g: {}, c: {}, cols: 2, cw: 250, tw: 80, ox: 0, oy: 0, pw: 0, ph: 0, endY: 0 };
	var box = { x: 0, y: 0, s: 1 }, rs = 1, M = null;
	function rect(r, x, y, w, h) { r.x = x; r.y = y; r.w = w; r.h = h; }
	st.onresize = function () {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, fit, s;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1740;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.88 : 0.95) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		if (wide) { rect(L.g, 0, 40, 1040, 820); rect(L.c, 1080, 40, 520, 820); L.cols = 2; }
		else { rect(L.g, 0, 30, 1000, 880); rect(L.c, 0, 950, 1000, 760); L.cols = 4; }
		L.cw = (L.c.w - (L.cols - 1) * 12) / L.cols;
		L.ox = L.g.x + 130; L.oy = L.g.y + L.g.h - 120; L.pw = L.g.w - 260; L.ph = L.g.h - 350;
		rs = K.clamp(st.k * s, 0.25, 2);
		choose(); dirty = true; slide = -1;
	};

	// ---- Sprites: painted at the size they are shown, then copied to whole pixels ----
	function sprite(key, w, h, paint) { return K.sprite('cr:' + key + '@' + Math.round(rs * 1000), w * rs, h * rs, function (g) { g.scale(rs, rs); paint(g, w, h); }); }
	function put(ctx, c, cx, cy, sc) {
		var w = c.width / rs * sc, h = c.height / rs * sc;
		if (M && sc > 0.999999 && sc < 1.000001) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
	}
	function sky() {
		var G = L.g;
		return sprite('sky' + (L.wide ? 'w' : 't'), G.w, G.h, function (g, w, h) {
			var grad = g.createLinearGradient(0, 0, 0, h), n, seed = 11;
			function rnd() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
			K.rr(g, 1, 1, w - 2, h - 2, 34); g.save(); g.clip();
			grad.addColorStop(0, 'rgba(9,12,32,.9)'); grad.addColorStop(0.7, 'rgba(20,22,52,.88)'); grad.addColorStop(1, 'rgba(38,30,66,.88)');
			g.fillStyle = grad; g.fillRect(0, 0, w, h);
			for (n = 0; n < 70; n++) {
				g.globalAlpha = 0.18 + rnd() * 0.5; g.fillStyle = n % 9 ? '#ffffff' : '#ffe066';
				g.beginPath(); g.arc(rnd() * w, rnd() * h * 0.86, 0.8 + rnd() * 1.7, 0, 6.2832); g.fill();
			}
			g.restore(); g.globalAlpha = 1;
			K.rr(g, 1, 1, w - 2, h - 2, 34); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke();
		});
	}
	function rocket() {
		return sprite('rocket', 110, 190, function (g) {
			g.translate(55, 0); g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.9)';
			g.fillStyle = '#ff6b6b';
			g.beginPath(); g.moveTo(-26, 104); g.lineTo(-52, 168); g.lineTo(-22, 150); g.closePath(); g.fill(); g.stroke();
			g.beginPath(); g.moveTo(26, 104); g.lineTo(52, 168); g.lineTo(22, 150); g.closePath(); g.fill(); g.stroke();
			g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(36, 36, 36, 112, 26, 158); g.lineTo(-26, 158); g.bezierCurveTo(-36, 112, -36, 36, 0, 6); g.closePath();
			g.fillStyle = '#f1f3f5'; g.fill();
			g.save(); g.clip();
			g.fillStyle = '#ff6b6b'; g.fillRect(-40, 0, 80, 48);
			g.fillStyle = 'rgba(0,0,40,.16)'; g.fillRect(8, 0, 40, 190);
			g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-24, 50, 7, 96);
			g.restore(); g.stroke();
			g.beginPath(); g.arc(0, 88, 17, 0, 6.2832); g.fillStyle = '#4dabf7'; g.fill(); g.stroke();
			g.beginPath(); g.arc(-5, 83, 5, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
			K.rr(g, -17, 156, 34, 14, 5); g.fillStyle = '#495057'; g.fill(); g.stroke();
		});
	}
	function pad() {
		return sprite('pad', 220, 60, function (g) {
			g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.9)';
			g.beginPath(); g.moveTo(34, 12); g.lineTo(186, 12); g.lineTo(212, 52); g.lineTo(8, 52); g.closePath(); g.fillStyle = '#5c6784'; g.fill(); g.stroke();
			K.rr(g, 22, 4, 176, 16, 7); g.fillStyle = '#8a96b4'; g.fill(); g.stroke();
			g.fillStyle = '#ffd43b'; for (var n = 0; n < 5; n++) g.fillRect(48 + n * 30, 32, 16, 8);
		});
	}
	function chute(color) {
		return sprite('chute' + color, 76, 50, function (g) {
			g.lineJoin = 'round';
			g.beginPath(); g.moveTo(6, 42); g.bezierCurveTo(6, -8, 70, -8, 70, 42); g.quadraticCurveTo(54, 32, 38, 42); g.quadraticCurveTo(22, 32, 6, 42); g.closePath();
			g.fillStyle = color; g.fill();
			g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(28, 0, 20, 50); g.restore();
			g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
		});
	}
	function boom() {
		return K.sprite('cr:boom', 300, 300, function (g) {
			var n, a, r;
			g.translate(150, 150); g.lineJoin = 'round';
			g.beginPath(); for (n = 0; n < 24; n++) { a = n * 0.2618; r = n % 2 ? 80 : n % 4 ? 142 : 116; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
			g.fillStyle = '#ff922b'; g.fill(); g.lineWidth = 6; g.strokeStyle = 'rgba(10,14,24,.9)'; g.stroke();
			g.beginPath(); for (n = 0; n < 24; n++) { a = n * 0.2618 + 0.13; r = n % 2 ? 48 : 94; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
			g.fillStyle = '#ffd43b'; g.fill();
			g.beginPath(); g.arc(0, 0, 36, 0, 6.2832); g.fillStyle = '#fff9db'; g.fill();
		});
	}
	function coin() {
		return sprite('coin', 40, 40, function (g) {
			g.beginPath(); g.arc(20, 20, 16, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.beginPath(); g.arc(20, 20, 9, 0, 6.2832); g.lineWidth = 3; g.strokeStyle = '#e8a700'; g.stroke();
		});
	}
	function crew() {
		return sprite('crew', 40, 40, function (g) {
			g.fillStyle = '#dfe6f5'; g.strokeStyle = 'rgba(10,14,24,.85)'; g.lineWidth = 3;
			g.beginPath(); g.arc(20, 13, 8, 0, 6.2832); g.fill(); g.stroke();
			g.beginPath(); g.moveTo(5, 36); g.quadraticCurveTo(5, 22, 20, 22); g.quadraticCurveTo(35, 22, 35, 36); g.closePath(); g.fill(); g.stroke();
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
	function hintChip() { return sprite('hint', 420, 56, function (g) { K.hint(g, '!bet 50 2.5', 210, 28, 24); }); }
	function rays() {
		return K.sprite('cr:rays', 400, 400, function (g) {
			var grad = g.createRadialGradient(200, 200, 20, 200, 200, 200), n;
			grad.addColorStop(0, 'rgba(255,224,102,.5)'); grad.addColorStop(1, 'rgba(255,224,102,0)');
			g.fillStyle = grad;
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(200, 200); g.arc(200, 200, 200, n * 0.5236, n * 0.5236 + 0.2618); g.closePath(); g.fill(); }
		});
	}
	// The big counter is set from one sprite per character, each digit the same width, so it neither wobbles nor redraws text.
	function advance(ch, size) { return size * (ch === '.' ? 0.3 : ch === 'x' ? 0.6 : 0.64); }
	function glyph(ch, color, size) {
		return sprite('g' + ch + color + size, advance(ch, size) + 24, size * 1.3, function (g, w, h) {
			g.font = K.font(size, 900); g.textAlign = 'center'; g.textBaseline = 'middle';
			g.fillStyle = 'rgba(4,8,20,.75)'; g.fillText(ch, w / 2, h / 2 + size * 0.06);
			g.fillStyle = color; g.fillText(ch, w / 2, h / 2);
		});
	}
	function counter(ctx, text, cx, cy, size, color) {
		var n, w = 0, x;
		for (n = 0; n < text.length; n++) w += advance(text[n], size);
		x = cx - w / 2;
		for (n = 0; n < text.length; n++) { w = advance(text[n], size); put(ctx, glyph(text[n], color, size), x + w / 2, cy, 1); x += w; }
	}
	function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
	function mult(hundredths) { return (hundredths / 100).toFixed(2).replace(/\.?0+$/, '') + 'x'; }

	// ---- The round as the page knows it ----
	var S = null, round = '', mode = 'idle', clock = 0, slide = -1, crowd = [], shown = [], extra = 0, dirty = true, layer = null, seenFaces = [];
	var flight = null, bailers = [], marks = [], puffs = [], debris = [], hellos = [], helloT = 0, winners = [], afterT = 0, flash = 0, lost = 0, safe = 0, shownM = 1;
	function byStake(a, b) { return b.stake - a.stake || a.order - b.order; }
	function byTarget(a, b) { return a.target - b.target || a.order - b.order; }
	// Who gets a place on the board. Everyone has a card while they fit; in a crowd the biggest stakes keep their cards
	// and the next biggest become a grid of faces. Both are in the order they will bail out.
	function choose() {
		var C = L.c, cols = L.cols, rows = Math.floor((C.h - 56) / 66), all = crowd.slice().sort(byStake), cards = all, tiles = [], tcols = L.wide ? 7 : 12, tw = C.w / tcols, cardRows, trows, n, y0;
		if (all.length > cols * rows) {
			cardRows = L.wide ? 4 : 3; trows = Math.floor((C.h - 56 - cardRows * 66 - 10) / 82);
			cards = all.slice(0, cols * cardRows); tiles = all.slice(cards.length, cards.length + tcols * trows);
		}
		cards.sort(byTarget); tiles.sort(byTarget);
		for (n = 0; n < cards.length; n++) { cards[n].tile = false; cards[n].bx = (n % cols) * (L.cw + 12); cards[n].by = Math.floor(n / cols) * 66; }
		y0 = Math.ceil(cards.length / cols) * 66 + 10;
		for (n = 0; n < tiles.length; n++) { tiles[n].tile = true; tiles[n].bx = (n % tcols) * tw; tiles[n].by = y0 + Math.floor(n / tcols) * 82; }
		L.tw = tw; L.endY = tiles.length ? y0 + Math.ceil(tiles.length / tcols) * 82 : Math.ceil(cards.length / cols) * 66;
		shown = cards.concat(tiles);
		extra = S ? Math.max(0, S.count - shown.length) : 0;
	}
	function settle(crash) {
		var n, c;
		safe = 0; lost = 0;
		for (n = 0; n < crowd.length; n++) { c = crowd[n]; c.st = c.target <= crash ? 'out' : 'lost'; if (c.st === 'out') safe++; else lost++; }
	}
	function clearShow() { flight = null; bailers.length = 0; marks.length = 0; puffs.length = 0; debris.length = 0; hellos.length = 0; winners = []; safe = lost = 0; afterT = 0; shownM = 1; K.fx.bits.length = 0; K.fx.sparks.length = 0; }
	function podium(s) { return s.winners.slice(0, 5).map(function (w) { return { p: P.face(w), name: K.short(w.name, 11), points: w.points }; }); }
	P.onState(function (s) {
		var fresh = s.roundId !== round, was = mode, keep = {}, n, c, crash = s.result && s.result.crash, flying = mode === 'fly' || mode === 'after', gone = s.status === 'cancelled' || s.status === 'draft';
		if (fresh || gone) { round = s.roundId; clearShow(); mode = 'idle'; flying = false; }
		for (n = 0; n < crowd.length; n++) keep[crowd[n].id] = crowd[n];
		S = s;
		crowd = gone ? [] : s.entrants.map(function (e, i) {
			var id = e.platform + ':' + e.id, old = !fresh && keep[id];
			return { id: id, p: P.face(e), name: e.name, target: e.target, stake: e.stake, won: e.won, order: i, st: old ? old.st : 'wait', isNew: !old, tile: false, bx: 0, by: 0 };
		});
		if (s.status === 'completed' && crash && !gone) {
			// A result that arrives while the round was being watched is flown; one that was already there is just shown.
			if (flying) { /* the show for this round is already running */ }
			else if (!fresh && (was === 'bet' || was === 'locked')) { clearShow(); flight = { crash: crash, T: Math.log(crash / 100) / RATE, t: -IGNITE, bang: false }; mode = 'fly'; }
			else { mode = 'static'; flight = { crash: crash, T: Math.log(crash / 100) / RATE, t: 1e6, bang: true }; settle(crash); afterT = 9; shownM = crash / 100; }
			winners = podium(s);
		}
		else if (!flying) {
			mode = s.status === 'open' ? 'bet' : s.status === 'locked' ? 'locked' : 'idle';
			// Each new bet is announced by the rocket as it comes in.
			if (!fresh && mode === 'bet') for (n = 0; n < crowd.length; n++) { c = crowd[n]; if (c.isNew) { if (hellos.length >= 6) hellos.shift(); hellos.push(c); } }
		}
		choose(); dirty = true;
	});

	// ---- The chart: time across, multiplier up, rescaled so the rocket is always in view ----
	var V = { tv: 7, mv: 1.9 };
	function view(t, m) { V.tv = Math.max(7, t * 1.3); V.mv = Math.max(1.9, m * 1.14); }
	function toX(t) { return L.ox + L.pw * t / V.tv; }
	function toY(m) { return L.oy - L.ph * (m - 1) / (V.mv - 1); }

	function bail(c, x, y, nth) {
		c.st = 'out'; safe++; dirty = true; flash = 1;
		if (marks.length < 60) marks.push({ t: Math.log(c.target / 100) / RATE, m: c.target / 100 });
		// Parachutes open toward whichever side of the chart has the room.
		if (bailers.length < 10) bailers.push({ p: c.p, pts: c.won, x: x, y: y, vx: (Math.random() < (x < L.g.x + L.g.w * 0.4 ? 0.2 : 0.7) ? -1 : 1) * K.rand(50, 330), vy: -K.rand(120, 400), t: -nth * 0.12, sway: Math.random() * 6, color: K.pick(K.colors) });
	}
	function bang(x, y) {
		var n, c, list = [];
		flight.bang = true; mode = 'after'; afterT = 0;
		// Whoever is still aboard has lost their stake. The biggest of them are thrown clear.
		for (n = 0; n < crowd.length; n++) if (crowd[n].st === 'wait') { crowd[n].st = 'lost'; lost++; list.push(crowd[n]); }
		list.sort(byStake);
		for (n = 0; n < list.length && n < 8; n++) { c = list[n]; debris.push({ p: c.p, stake: c.stake, x: x, y: y, vx: K.rand(-330, 330), vy: -K.rand(180, 520), t: 0 }); }
		dirty = true;
		if (window.SSNSound) SSNSound.cue("boom");
		K.fx.burst(x, y, '#ff922b', 46, 760); K.fx.burst(x, y, '#ffd43b', 30, 520); K.fx.spark(x, y, '#fff3c4', 26, 720, 8, 0.8);
		K.shake(st, 13);
	}
	// In a tall window the board only takes the room its bettors need, so the chart sits in the middle of whatever is left.
	function recentre(dt) {
		var a = K.align, spare = L.wide ? 0 : Math.max(0, L.c.h - (shown.length ? L.endY + (extra ? 56 : 0) : -40)), want = a.indexOf('top') >= 0 ? 0 : a.indexOf('bottom') >= 0 ? spare : spare / 2;
		slide = slide < 0 ? want : K.approach(slide, want, 6, dt);
		if (Math.abs(slide - want) < 0.5) slide = want;
	}
	function update(dt) {
		var n, c, m, f = flight, G = L.g, x, y, b, k = 0;
		clock += dt; flash = K.approach(flash, 0, 6, dt); recentre(dt);
		if (hellos.length) { helloT += dt * (hellos.length > 2 ? 2.4 : 1); if (helloT > 1.5 || mode !== 'bet') { hellos.shift(); helloT = 0; } }
		if (mode === 'fly' && f) {
			f.t += dt;
			m = f.t <= 0 ? 1 : Math.min(f.crash / 100, Math.exp(RATE * f.t));
			shownM = m; view(Math.max(0, Math.min(f.t, f.T)), m);
			x = toX(Math.max(0, Math.min(f.t, f.T))); y = toY(m);
			// Everyone whose point has been reached bails out with what they were paid.
			if (f.t > 0) for (n = 0; n < crowd.length; n++) { c = crowd[n]; if (c.st === 'wait' && c.target <= f.crash && c.target / 100 <= m + 1e-9) bail(c, x, y - 30, k++); }
			if (f.t > -IGNITE * 0.6 && puffs.length < 40 && Math.random() < dt * 30 * K.q) puffs.push({ x: (f.t <= 0 ? L.ox : x) + K.rand(-14, 14), y: (f.t <= 0 ? L.oy - 10 : y + 40) + K.rand(-6, 6), vx: K.rand(-60, 20), vy: K.rand(10, 70), r: K.rand(8, 18), life: 0, max: K.rand(0.5, 0.9) });
			if (f.t >= f.T) bang(f.T > 0 ? x : L.ox, f.T > 0 ? y : L.oy - 90);
		} else if (mode === 'after') afterT += dt;
		for (n = bailers.length - 1; n >= 0; n--) {
			b = bailers[n]; b.t += dt;
			if (b.t < 0) continue;
			b.vy = K.approach(b.vy, 64, 2.2, dt); b.vx = K.approach(b.vx, 0, 1.2, dt);
			b.x = K.clamp(b.x + (b.vx + Math.sin(clock * 2.4 + b.sway) * 24) * dt, G.x + 60, G.x + G.w - 60); b.y = K.clamp(b.y + b.vy * dt, G.y + 300, G.y + G.h - 70);
			if (b.t > 3.4) bailers.splice(n, 1);
		}
		for (n = debris.length - 1; n >= 0; n--) { b = debris[n]; b.t += dt; b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > 1.7) debris.splice(n, 1); }
		for (n = puffs.length - 1; n >= 0; n--) { b = puffs[n]; b.life += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.life >= b.max) { puffs[n] = puffs[puffs.length - 1]; puffs.pop(); } }
		if (mode === 'after' && winners.length && afterT > 1.2 && afterT < 3.6 && Math.random() < dt * 2.2) K.fx.burst(G.x + G.w / 2 + K.rand(-300, 300), G.y + G.h - 330 + K.rand(-60, 40), null, 14, 420);
		K.fx.update(dt);
	}

	// ---- Drawing ----
	// The board of bettors is one picture, put together again only when a bet, a bail-out or a face changes.
	function paintBoard() {
		var w = Math.ceil(L.c.w * rs), h = Math.ceil(L.c.h * rs), g, n, c, x, y, cw = L.cw, tw = L.tw, text, len;
		if (!layer) layer = document.createElement('canvas');
		if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; }
		g = layer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.scale(rs, rs);
		seenFaces.length = 0; g.textBaseline = 'middle';
		for (n = 0; n < shown.length; n++) {
			c = shown[n]; x = c.bx; y = c.by; seenFaces.push(c.p.photo);
			if (c.tile) {
				// A face and the point it bails out at.
				K.rr(g, x + 3, y, tw - 6, 76, 16); g.fillStyle = c.st === 'out' ? 'rgba(28,104,58,.94)' : c.st === 'lost' ? 'rgba(58,24,32,.7)' : 'rgba(18,24,42,.86)'; g.fill();
				g.globalAlpha = c.st === 'lost' ? 0.4 : 1;
				K.face(g, c.p, x + tw / 2, y + 27, 22);
				g.font = K.font(16, 800); g.textAlign = 'center'; g.fillStyle = c.st === 'out' ? '#b2f2bb' : '#ffffff'; g.fillText(mult(c.target), x + tw / 2, y + 62);
				g.globalAlpha = 1;
				continue;
			}
			K.rr(g, x, y, cw, 56, 18); g.fillStyle = c.st === 'out' ? 'rgba(28,104,58,.94)' : c.st === 'lost' ? 'rgba(58,24,32,.78)' : 'rgba(18,24,42,.92)'; g.fill();
			g.lineWidth = 2; g.strokeStyle = c.st === 'out' ? 'rgba(140,255,170,.45)' : 'rgba(255,255,255,.12)'; g.stroke();
			g.globalAlpha = c.st === 'lost' ? 0.45 : 1;
			K.face(g, c.p, x + 30, y + 28, 22);
			g.textAlign = 'left'; g.font = K.font(16, 700); g.fillStyle = '#dfe6f5';
			for (len = 12, text = K.short(c.name, len); len > 2 && g.measureText(text).width > cw - 146; len--) text = K.short(c.name, len - 1);
			g.fillText(text, x + 60, y + 18);
			g.font = K.font(20, 800); g.fillStyle = c.st === 'out' ? '#b2f2bb' : '#ffe066';
			g.fillText(c.st === 'out' ? '+' + fmt(c.won) : fmt(c.stake), x + 60, y + 39);
			g.font = K.font(23, 900); g.textAlign = 'right'; g.fillStyle = c.st === 'lost' ? '#ffa8a8' : '#ffffff'; g.fillText(mult(c.target), x + cw - 14, y + 29);
			g.globalAlpha = 1;
		}
		dirty = false;
	}
	function drawChart(ctx) {
		var G = L.g, f = flight, live = f && (mode === 'fly' || mode === 'after' || mode === 'static'), t = live ? Math.max(0, Math.min(f.t, f.T)) : 0, m = live ? Math.min(f.crash / 100, Math.exp(RATE * t)) : 1;
		var n, x, y, steps, e, a, fr, bust = live && f.bang, col = bust ? '#ff6b6b' : '#ffd43b', rx, ry, ang, tail, k, b;
		put(ctx, sky(), G.x + G.w / 2, G.y + G.h / 2, 1);
		view(t, m);
		// Level lines, each marked with its multiplier.
		ctx.lineWidth = 2;
		for (n = 0; live && n < TICKS.length; n++) {
			fr = (TICKS[n] - 1) / (V.mv - 1);
			if (fr > 1) break;
			if (fr < 0.17) continue;
			y = toY(TICKS[n]);
			ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.moveTo(L.ox - 40, y); ctx.lineTo(L.ox + L.pw + 70, y); ctx.stroke();
			K.label(ctx, TICKS[n] + 'x', L.ox - 52, y, 20, '#8a96b4', 'right');
		}
		ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.moveTo(L.ox - 40, L.oy); ctx.lineTo(L.ox + L.pw + 70, L.oy); ctx.stroke();
		if (live && t > 0) {
			// The climb so far: a filled wedge under a bright line, with a dot wherever somebody got out.
			steps = 36;
			ctx.beginPath(); ctx.moveTo(L.ox, L.oy);
			for (n = 0; n <= steps; n++) ctx.lineTo(toX(t * n / steps), toY(Math.exp(RATE * t * n / steps)));
			ctx.lineTo(toX(t), L.oy); ctx.closePath(); ctx.fillStyle = bust ? 'rgba(255,107,107,.14)' : 'rgba(255,212,59,.14)'; ctx.fill();
			ctx.beginPath();
			for (n = 0; n <= steps; n++) ctx.lineTo(toX(t * n / steps), toY(Math.exp(RATE * t * n / steps)));
			ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = col; ctx.stroke(); ctx.lineCap = 'butt';
			for (n = 0; n < marks.length; n++) { ctx.beginPath(); ctx.arc(toX(marks[n].t), toY(marks[n].m), 8, 0, 6.2832); ctx.fillStyle = '#69db7c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,24,.9)'; ctx.stroke(); }
		}
		for (n = 0; n < puffs.length; n++) { b = puffs[n]; ctx.globalAlpha = (1 - b.life / b.max) * 0.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * (0.6 + b.life / b.max), 0, 6.2832); ctx.fillStyle = '#dee2e6'; ctx.fill(); }
		ctx.globalAlpha = 1;
		put(ctx, pad(), L.ox, L.oy + 22, 1);
		rx = toX(t); ry = toY(m);
		// The rocket: on the pad while bets are taken, riding the tip of the line in flight, gone after the bang.
		if (!bust) {
			if (mode === 'fly' && f.t > 0) {
				// It leaves the pad pointing straight up and leans into the climb.
				k = Math.max(0.02, t - 0.08); e = K.ease(t / 1.4);
				ang = K.clamp(Math.atan2(ry - toY(Math.exp(RATE * k)), rx - toX(k)) + 1.5708, 0, 0.95) * e;
				tail = 22 + Math.random() * 16;
				ctx.save(); ctx.translate(rx, ry - 84 * (1 - e)); ctx.rotate(ang);
				ctx.beginPath(); ctx.moveTo(-15, 74); ctx.lineTo(0, 74 + tail * 2.6); ctx.lineTo(15, 74); ctx.closePath(); ctx.fillStyle = '#ff922b'; ctx.fill();
				ctx.beginPath(); ctx.moveTo(-8, 74); ctx.lineTo(0, 74 + tail * 1.5); ctx.lineTo(8, 74); ctx.closePath(); ctx.fillStyle = '#fff3c4'; ctx.fill();
				ctx.drawImage(rocket(), -55, -95, 110, 190);
				ctx.restore();
			} else {
				x = L.ox; y = L.oy - 84;
				if (mode === 'fly') {
					// Ignition: the rocket shakes on the pad as the flame builds.
					e = K.clamp((f.t + IGNITE) / IGNITE, 0, 1);
					if (!K.calm) x += Math.sin(clock * 70) * 2.5 * e;
					tail = (14 + Math.random() * 12) * e;
					ctx.beginPath(); ctx.moveTo(x - 14, y + 74); ctx.lineTo(x, y + 74 + tail * 2.2); ctx.lineTo(x + 14, y + 74); ctx.closePath(); ctx.fillStyle = '#ff922b'; ctx.fill();
				}
				put(ctx, rocket(), x, y, 1);
			}
		} else if (mode === 'after' && afterT < 0.9) {
			if (f.T <= 0) { rx = L.ox; ry = L.oy - 90; }
			e = 0.35 + K.back(afterT / 0.22) * 0.75;
			ctx.globalAlpha = K.clamp((0.9 - afterT) / 0.4, 0, 1);
			ctx.drawImage(boom(), rx - 150 * e, ry - 150 * e, 300 * e, 300 * e);
			ctx.globalAlpha = 1;
		}
		// Those who went down with it.
		for (n = 0; n < debris.length; n++) {
			b = debris[n]; ctx.globalAlpha = K.clamp((1.7 - b.t) * 1.6, 0, 1) * 0.8;
			K.face(ctx, b.p, b.x, b.y, 20);
			K.label(ctx, '-' + fmt(b.stake), b.x, b.y + 34, 18, '#ffa8a8');
		}
		// Bail-outs drift down under a parachute with what they were paid.
		for (n = 0; n < bailers.length; n++) {
			b = bailers[n];
			if (b.t < 0) continue;
			a = Math.min(1, b.t * 5) * K.clamp((3.4 - b.t) * 2, 0, 1); e = K.back(b.t / 0.4);
			ctx.globalAlpha = a;
			ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(b.x - 26 * e, b.y - 40); ctx.lineTo(b.x - 12, b.y - 10); ctx.moveTo(b.x + 26 * e, b.y - 40); ctx.lineTo(b.x + 12, b.y - 10); ctx.stroke();
			put(ctx, chute(b.color), b.x, b.y - 58, e > 0.999 ? 1 : Math.max(0.05, e));
			K.face(ctx, b.p, b.x, b.y, 22);
			if (b.pts) K.label(ctx, '+' + fmt(b.pts), b.x, b.y + 38, 20, '#b2f2bb');
		}
		ctx.globalAlpha = 1;
	}
	function drawHud(ctx) {
		var G = L.g, f = flight, live = f && (mode === 'fly' || mode === 'after' || mode === 'static'), cx = G.x + G.w / 2, cy = G.y + 136, e, n, w, x, y, left, urgent, c, a, pw;
		// What is in play, and how many are aboard.
		if (S && S.count) {
			put(ctx, coin(), G.x + 52, G.y + 52, 1); x = G.x + 78 + K.label(ctx, fmt(S.pot), G.x + 78, G.y + 53, 28, '#ffe066', 'left');
			put(ctx, crew(), x + 44, G.y + 52, 1); K.label(ctx, fmt(S.count), x + 70, G.y + 53, 28, '#dfe6f5', 'left');
		}
		// The multiplier: the one number everybody is watching.
		if (live) {
			e = f.bang && mode === 'after' && !K.calm ? Math.exp(-afterT * 5) : 0;
			counter(ctx, (mode === 'fly' && f.t <= 0 ? 1 : shownM).toFixed(2) + 'x', cx + (e > 0.02 ? Math.sin(clock * 60) * 10 * e : 0), cy, 124, f.bang ? '#ff8787' : flash > 0.35 ? '#b2f2bb' : '#ffffff');
		}
		// Time left to bet, or a padlock once bets are closed.
		else if (mode === 'bet' && S.endsAt) {
			left = P.left(S.endsAt); urgent = left <= 5;
			ctx.beginPath(); ctx.arc(cx, cy + 8, 92, 0, 6.2832); ctx.fillStyle = 'rgba(8,10,24,.8)'; ctx.fill();
			K.ring(ctx, cx, cy + 8, 74, S.seconds ? K.clamp(left / S.seconds, 0, 1) : 1, urgent ? '#ff6b6b' : '#ffd43b', 14);
			K.label(ctx, String(Math.ceil(left)), cx, cy + 11, 70, urgent ? '#ffc9c9' : '#ffffff');
		} else if (mode === 'locked') put(ctx, lock(), cx, cy + 8, 1);
		// What to type, while bets are being taken.
		if (mode === 'bet') put(ctx, hintChip(), cx, G.y + G.h - 50, 1);
		if (mode === 'bet' && !crowd.length) K.bubble(ctx, L.ox + 96, L.oy - 150, 0.8, clock);
		// The bet that just came in: who, how much, and where they get out.
		if (hellos.length && mode === 'bet') {
			c = hellos[0]; a = Math.min(1, helloT * 7) * K.clamp((1.5 - helloT) * 5, 0, 1);
			x = L.ox + 84; y = L.oy - 210 + (1 - K.out(helloT / 0.25)) * 18; w = 350;
			ctx.globalAlpha = a;
			K.panel(ctx, x, y, w, 80, 40, 'rgba(12,16,28,.95)');
			K.face(ctx, c.p, x + 40, y + 40, 30);
			K.label(ctx, K.short(c.name, 11), x + 80, y + 26, 22, '#ffffff', 'left');
			K.label(ctx, fmt(c.stake), x + 80, y + 55, 22, '#ffe066', 'left');
			K.label(ctx, mult(c.target), x + w - 26, y + 41, 32, '#ffffff', 'right');
			ctx.globalAlpha = 1;
		}
		// After the bang: the biggest payouts of the round.
		if (winners.length && ((mode === 'after' && afterT > 1) || mode === 'static')) {
			e = mode === 'static' ? 1 : K.clamp((afterT - 1) / 0.5, 0, 1);
			y = G.y + G.h - 330; w = Math.min(176, (G.w - 140) / winners.length); pw = w * winners.length + 50;
			ctx.globalAlpha = e;
			K.panel(ctx, cx - pw / 2, y - 92, pw, 226, 30, 'rgba(10,13,26,.93)');
			for (n = 0; n < winners.length; n++) {
				x = cx + (n - (winners.length - 1) / 2) * w;
				ctx.globalAlpha = K.clamp(e * 2 - n * 0.2, 0, 1);
				if (!n) { ctx.save(); ctx.translate(x, y); ctx.rotate(clock * 0.3); ctx.drawImage(rays(), -100, -100, 200, 200); ctx.restore(); }
				K.bigFace(ctx, winners[n].p, x, y - (1 - K.back(K.clamp(e * 1.6 - n * 0.15, 0, 1))) * 40, n ? 44 : 54);
				if (!n) K.crown(ctx, x, y - 46, 24);
				K.label(ctx, winners[n].name, x, y + 72, 20, '#ffffff');
				K.label(ctx, '+' + fmt(winners[n].points), x, y + 102, 26, '#ffe066');
			}
			ctx.globalAlpha = 1;
		}
	}
	function drawBoard(ctx) {
		var C = L.c, n, y;
		if (!S) return;
		for (n = 0; n < shown.length && !dirty; n++) if (seenFaces[n] !== shown[n].p.photo) dirty = true;
		if (dirty || !layer) paintBoard();
		if (shown.length) {
			if (M) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, Math.round(M.a * C.x + M.e), Math.round(M.d * C.y + M.f)); ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f); }
			else ctx.drawImage(layer, C.x, C.y, C.w, C.h);
		}
		// Everyone the board has no room for, as a number.
		if (extra) { y = C.y + L.endY + 22; n = C.x + C.w / 2; put(ctx, crew(), n - 46, y, 1); K.label(ctx, '+' + fmt(extra), n - 20, y + 1, 28, '#dfe6f5', 'left'); }
	}
	function draw() {
		var ctx = K.begin(st, box);
		// The points kit fades the page out while no round is running; nothing is drawn behind the curtain.
		if (P.hidden()) return;
		ctx.translate(0, Math.max(0, slide));
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		drawChart(ctx);
		drawHud(ctx);
		drawBoard(ctx);
		K.fx.draw(ctx);
	}

	// ---- Demo: rounds that play themselves, fed to the page exactly as the host would send them ----
	if (P.demo) (function () {
		var n = 0, bets = [], endsAt = 0, stage = 'wait', next = 0.6, crash = 0, names = [], want = 0;
		function raw(status, result) {
			var list = bets.map(function (b, i) { return { id: 'demo' + i, name: b.name, platform: 'demo', img: '', side: null, target: b.target, stake: b.stake, tickets: b.stake, won: result && b.target <= crash ? Math.floor(b.stake * b.target / 100) : 0 }; });
			var wins = list.filter(function (e) { return e.won; }).sort(function (a, b) { return b.won - a.won; }).map(function (e) { return { id: e.id, name: e.name, platform: 'demo', img: '', points: e.won }; });
			return { giveawayId: 'crash', roundId: 'demo' + n, epoch: 'demo' + n, revision: 1, status: status, endsAt: status === 'open' ? endsAt || null : null, count: list.length, ticketCount: 0,
				config: { kind: 'crash', title: 'Crash', ticketCost: 1, maxTickets: 500, durationSeconds: 8, rtp: 95, loop: true }, entrants: list, winners: result ? wins : [],
				game: { pot: list.reduce(function (s, e) { return s + e.stake; }, 0), pools: {}, result: result ? { crash: crash, label: (crash / 100).toFixed(2) + 'x', seconds: Math.ceil(Math.log(crash / 100) / RATE) + 9 } : null } };
		}
		K.every(function () {
			var now = clock;
			if (now < next) return;
			if (stage === 'wait') { n++; bets = []; endsAt = 0; want = 7 + (n * 5) % 15; names = K.names.slice().sort(function () { return Math.random() - 0.5; }); stage = 'bet'; next = now + 0.5; P.feed(raw('open')); }
			else if (stage === 'bet') {
				if (endsAt && Date.now() >= endsAt) { stage = 'lock'; next = now + 0.7; P.feed(raw('locked')); return; }
				if (bets.length < names.length && bets.length < want) {
					bets.push({ name: names[bets.length], stake: K.pick([5, 10, 10, 20, 25, 50, 100, 250]), target: K.pick([120, 150, 150, 200, 200, 250, 300, 400, 500, 800, 1200]) });
					if (!endsAt) endsAt = Date.now() + 8000;
					P.feed(raw('open'));
				}
				next = now + K.rand(0.25, 0.7);
			}
			else if (stage === 'lock') {
				// Now and then it blows up on the pad; otherwise far enough to be worth watching, not so far the demo drags.
				crash = n % 7 === 4 ? 100 : Math.min(1400, Math.max(112, Math.floor(96 * 100 / (1 + Math.random() * 99))));
				if (n === 1) crash = 318;
				stage = 'wait'; next = now + IGNITE + Math.log(crash / 100) / RATE + 6.5;
				P.feed(raw('completed', true));
			}
		}, 120, 160);
	})();

	window.SSNCrash = {
		state: function () {
			return {
				mode: mode, round: round, bettors: crowd.length, shown: shown.length, tiles: shown.filter(function (c) { return c.tile; }).length, extra: extra,
				crash: flight ? flight.crash : 0, multiplier: Math.round(shownM * 100) / 100, safe: safe, lost: lost, parachutes: bailers.length,
				winners: winners.map(function (w) { return w.name; }), left: S && S.endsAt ? Math.ceil(P.left(S.endsAt)) : 0
			};
		}
	};
	st.onresize();
	P.start('crash');
	K.loop(update, draw);
})();
