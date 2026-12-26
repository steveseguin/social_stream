/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Derby: chat bets loyalty points on a race between little round racers. This page only shows the game: who is backing
// which racer and what each would pay, then a race that ends in the order the host already decided, and who won what.
// Bets, the result and the payouts all come from Social Stream Ninja through points-kit.js.
// State used: lanes, pools, pot, entrants (side, stake), count, endsAt, seconds, status, result (side, order, seconds), winners.
(function () {
	'use strict';
	var K = window.SSNArcade, P = window.SSNPoints, st = K.stage();
	var PAD = 20, HINT = '!bet 50 3', INK = 'rgba(10,14,24,.88)';
	// Eight racers, each with a colour and something of its own on top.
	var RACER = [
		{ a: '#ffa8a8', b: '#f03e3e', d: '#a51d2d', kind: 'imp' }, { a: '#a5d8ff', b: '#339af0', d: '#1864ab', kind: 'cap' },
		{ a: '#ffec99', b: '#fcc419', d: '#a86a00', kind: 'bun' }, { a: '#b2f2bb', b: '#40c057', d: '#237a35', kind: 'leaf' },
		{ a: '#d0bfff', b: '#7950f2', d: '#4c2bb3', kind: 'star' }, { a: '#96f2d7', b: '#12b886', d: '#087f5b', kind: 'fin' },
		{ a: '#ffd8a8', b: '#fd7e14', d: '#a94a00', kind: 'cat' }, { a: '#fcc2d7', b: '#e64980', d: '#a61e4d', kind: 'bow' }
	];
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: lanes run left to right in both window shapes; a tall window gets taller lanes. ----
	var L = { W: 1600, H: 900, wide: true, n: 6, lanes: [], x0: 60, w: 1480, h: 100, D: 80, cr: 30, xs: 0, xf: 0, top: 0, all: 0, ring: { x: 0, y: 0, r: 40 }, pot: { x: 0, y: 0 }, foot: {}, mid: { x: 0, y: 0, R: 150 } };
	var box = { x: 0, y: 0, s: 1 }, rs = 1, M = null, dirty = true, track = null;
	var S = null, roundId = null, clock = 0, introAt = 0, raceAt = -99, backAt = -99, over = false, back = false, seen = {}, potShown = 0, started = false;
	var race = { order: [], len: 12, go: 0.7, end: 12, T: [], ph: [], fr: [], bias: [], pos: [], done: [], finish: [], leader: 0, leads: 0 };
	function layout() {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, n = S && S.lanes >= 2 ? S.lanes : 6, fit, s, gap, top, bottom, h, i;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1740;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.86 : 0.94) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		rs = K.clamp(st.k * s, 0.25, 2);
		if (wide) { L.x0 = 60; L.w = 1480; top = 112; bottom = 772; gap = 8; L.pot.x = 800; L.ring.x = 1484; L.ring.r = 40; }
		else { L.x0 = 0; L.w = 1000; top = 156; bottom = 1556; gap = 10; L.pot.x = 500; L.ring.x = 930; L.ring.r = 52; }
		h = L.h = Math.min(wide ? 118 : 176, (bottom - top - gap * (n - 1)) / n);
		L.n = n; L.all = n * h + (n - 1) * gap; L.top = top + (bottom - top - L.all) / 2;
		L.lanes.length = 0;
		for (i = 0; i < n; i++) L.lanes[i] = L.top + i * (h + gap);
		L.cr = Math.min(wide ? 30 : 36, h * 0.36); L.D = Math.min(wide ? 100 : 124, h * 0.86);
		L.xs = L.x0 + 14 + L.cr * 2 + 12 + L.D * 0.7;
		L.xf = L.x0 + L.w - (L.D * 1.05 + 24);
		L.mid.x = L.x0 + L.w * 0.46; L.mid.y = (top + bottom) / 2; L.mid.R = wide ? 150 : 180;
		// With few lanes the pot, the clock and the row underneath move in to meet them.
		L.pot.y = L.ring.y = Math.min(L.top - (wide ? 58 : 82), L.mid.y - L.mid.R * 1.42 - (wide ? 50 : 60));
		L.foot.x = wide ? 100 : 0; L.foot.w = wide ? 1400 : 1000; L.foot.h = L.H - bottom - 12; L.foot.y = Math.max(L.top + L.all + 12, L.mid.y + L.mid.R * 1.42 + 16);
		dirty = true;
	}
	st.onresize = layout;
	function num(v) { return v >= 1000000 ? (v / 1000000).toFixed(v >= 10000000 ? 0 : 1) + 'M' : v >= 100000 ? Math.round(v / 1000) + 'k' : String(v).replace(/\B(?=(\d{3})+$)/g, ','); }
	// What a racer would pay for each point bet on it: the whole pot over what is on that racer.
	function times(pot, pool) { var m = pool ? pot / pool : 0; return !m ? '' : 'x' + (m >= 100 ? '99+' : m >= 10 ? String(Math.round(m)) : m.toFixed(1)); }

	// ---- The racers: a round body, two feet, a number, and one thing each that is theirs alone. frame: i (waiting), a, b (running). ----
	function paintRacer(g, i, D, frame) {
		var c = RACER[i % RACER.length], r = D * 0.4, run = frame !== 'i', lw = Math.max(2, D * 0.045), grad;
		function foot(x, y, tilt) { g.save(); g.translate(x, y); g.rotate(tilt); g.beginPath(); g.ellipse(0, 0, r * 0.36, r * 0.2, 0, 0, 6.2832); g.fillStyle = c.d; g.fill(); g.stroke(); g.restore(); }
		function eye(x, y, e) {
			g.beginPath(); g.arc(x, y, e, 0, 6.2832); g.fillStyle = '#fff'; g.fill(); g.lineWidth = lw * 0.7; g.stroke(); g.lineWidth = lw;
			g.beginPath(); g.arc(x + e * 0.36, y + e * 0.06, e * 0.5, 0, 6.2832); g.fillStyle = '#10141f'; g.fill();
			g.beginPath(); g.arc(x + e * 0.2, y - e * 0.2, e * 0.17, 0, 6.2832); g.fillStyle = '#fff'; g.fill();
		}
		function shape(fill, pts) { var n; g.beginPath(); g.moveTo(pts[0] * r, pts[1] * r); for (n = 2; n < pts.length; n += 2) g.lineTo(pts[n] * r, pts[n + 1] * r); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); }
		function blob(fill, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x * r, y * r, rx * r, ry * r, rot, 0, 6.2832); g.fillStyle = fill; g.fill(); g.stroke(); }
		g.lineJoin = g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = INK;
		if (frame === 'i') { foot(-r * 0.44, r * 1.02, 0); foot(r * 0.48, r * 1.02, 0); }
		else if (frame === 'a') { foot(-r * 0.98, r * 0.78, -0.75); foot(r * 0.98, r * 0.9, -0.4); }
		else { foot(-r * 0.3, r * 1.03, 0.12); foot(r * 0.32, r * 0.96, 0.3); }
		g.save();
		if (run) g.rotate(0.13);
		// Behind the body.
		if (c.kind === 'imp') { g.beginPath(); g.moveTo(-r * 0.9, r * 0.3); g.quadraticCurveTo(-r * 1.7, r * 0.3, -r * 1.5, -r * 0.5); g.lineWidth = lw * 2.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = lw * 1.1; g.strokeStyle = c.d; g.stroke(); g.lineWidth = lw; g.strokeStyle = INK; shape(c.d, [-1.5, -0.95, -1.78, -0.45, -1.22, -0.45]); }
		if (c.kind === 'bun') { blob(c.b, -0.7, -1.02, 0.62, 0.22, 0.55); blob(c.a, -0.42, -1.2, 0.66, 0.23, 0.9); }
		if (c.kind === 'fin') { shape(c.d, [-0.95, 0.1, -1.7, -0.45, -1.5, 0.15, -1.7, 0.7]); shape(c.d, [-0.55, -0.8, -0.5, -1.55, 0.3, -0.92]); }
		if (c.kind === 'cat') { g.beginPath(); g.moveTo(-r * 0.9, r * 0.35); g.bezierCurveTo(-r * 1.9, r * 0.5, -r * 1.75, -r * 0.9, -r * 1.2, -r * 0.6); g.lineWidth = lw * 3; g.strokeStyle = INK; g.stroke(); g.lineWidth = lw * 1.6; g.strokeStyle = c.b; g.stroke(); g.lineWidth = lw; g.strokeStyle = INK; shape(c.b, [-0.5, -0.78, -0.42, -1.5, 0.12, -0.95]); shape(c.b, [0.3, -0.92, 0.72, -1.48, 0.95, -0.62]); }
		grad = g.createRadialGradient(-r * 0.3, -r * 0.5, r * 0.1, 0, 0, r * 1.2); grad.addColorStop(0, c.a); grad.addColorStop(1, c.b);
		g.beginPath(); g.ellipse(0, 0, r * 1.08, r, 0, 0, 6.2832); g.fillStyle = grad; g.fill(); g.stroke();
		// Its number, on its side.
		g.beginPath(); g.arc(-r * 0.4, r * 0.24, r * 0.43, 0, 6.2832); g.fillStyle = '#fff'; g.fill(); g.lineWidth = lw * 0.7; g.stroke(); g.lineWidth = lw;
		g.font = K.font(r * 0.62, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.d; g.fillText(String(i + 1), -r * 0.4, r * 0.27);
		eye(r * 0.36, -r * 0.3, r * 0.27); eye(r * 0.84, -r * 0.24, r * 0.21);
		if (run) { g.beginPath(); g.ellipse(r * 0.72, r * 0.3, r * 0.13, r * 0.17, 0, 0, 6.2832); g.fillStyle = '#10141f'; g.fill(); }
		else { g.beginPath(); g.arc(r * 0.62, r * 0.16, r * 0.2, 0.35, 2.2); g.stroke(); }
		// On top of it.
		if (c.kind === 'imp') { shape('#fff3bf', [-0.42, -0.82, -0.3, -1.42, 0.02, -0.96]); shape('#fff3bf', [0.4, -0.9, 0.7, -1.4, 0.82, -0.68]); }
		if (c.kind === 'cap') {
			g.beginPath(); g.arc(0, -r * 0.82, r * 0.52, 3.1416, 0); g.closePath(); g.fillStyle = '#ffd43b'; g.fill(); g.stroke();
			g.beginPath(); g.moveTo(0, -r * 1.34); g.lineTo(0, -r * 1.56); g.stroke();
			blob('#ff6b6b', -0.36, -1.6, 0.36, 0.11, run ? -0.25 : 0); blob('#ff6b6b', 0.36, -1.6, 0.36, 0.11, run ? 0.25 : 0);
		}
		if (c.kind === 'leaf') { g.beginPath(); g.moveTo(0, -r * 0.98); g.lineTo(0, -r * 1.3); g.stroke(); blob('#69db7c', -0.34, -1.42, 0.38, 0.18, 0.5); blob('#8ce99a', 0.36, -1.46, 0.4, 0.19, -0.45); }
		if (c.kind === 'star') { g.beginPath(); g.moveTo(-r * 0.1, -r * 0.98); g.quadraticCurveTo(-r * 0.2, -r * 1.3, -r * 0.34, -r * 1.4); g.stroke(); K.star(g, -r * 0.4, -r * 1.5, r * 0.36, '#ffd43b', 0.2); }
		if (c.kind === 'cat') { g.beginPath(); g.moveTo(r * 0.9, r * 0.08); g.lineTo(r * 1.35, -r * 0.02); g.moveTo(r * 0.9, r * 0.2); g.lineTo(r * 1.35, r * 0.28); g.lineWidth = lw * 0.6; g.stroke(); g.lineWidth = lw; }
		if (c.kind === 'bow') { shape('#fff0f6', [0, -1, -0.62, -1.42, -0.62, -0.72]); shape('#fff0f6', [0, -1, 0.62, -1.42, 0.62, -0.72]); blob('#ffdeeb', 0, -1.02, 0.17, 0.2, 0); }
		g.restore();
	}
	function racer(i, frame) {
		var D = L.D;
		return K.sprite('db:r' + i + frame + ':' + Math.round(D * 10) + '@' + Math.round(rs * 1000), D * 2 * rs, D * 1.8 * rs, function (g) { g.scale(rs, rs); g.translate(D, D * 0.98); paintRacer(g, i, D, frame); });
	}
	// Lines of speed behind a running racer.
	function streak() {
		var D = L.D;
		return K.sprite('db:streak:' + Math.round(D * 10) + '@' + Math.round(rs * 1000), D * 0.9 * rs, D * 0.7 * rs, function (g, w, h) {
			var n, grad = g.createLinearGradient(0, 0, w, 0), y = [0.2, 0.52, 0.8], from = [0.1, 0.3, 0];
			grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(255,255,255,.5)');
			g.strokeStyle = grad; g.lineCap = 'round'; g.lineWidth = Math.max(2, D * 0.045 * rs);
			for (n = 0; n < 3; n++) { g.beginPath(); g.moveTo(w * from[n], h * y[n]); g.lineTo(w * 0.94, h * y[n]); g.stroke(); }
		});
	}
	// The winner's portrait: rays, a dark disc and the racer, large.
	function medal(i) {
		var R = L.mid.R;
		return K.sprite('db:medal' + i + ':' + R + '@' + Math.round(rs * 1000), R * 2.9 * rs, R * 2.9 * rs, function (g) {
			var n, grad;
			g.scale(rs, rs); g.translate(R * 1.45, R * 1.45);
			g.fillStyle = 'rgba(255,224,102,.24)';
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.42, n * 0.5236 - 0.11, n * 0.5236 + 0.11); g.closePath(); g.fill(); }
			grad = g.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.42); grad.addColorStop(0, 'rgba(255,212,59,.55)'); grad.addColorStop(1, 'rgba(255,212,59,0)');
			g.fillStyle = grad; g.beginPath(); g.arc(0, 0, R * 1.42, 0, 6.2832); g.fill();
			grad = g.createLinearGradient(0, -R, 0, R); grad.addColorStop(0, 'rgba(38,48,84,.98)'); grad.addColorStop(1, 'rgba(13,18,34,.98)');
			g.beginPath(); g.arc(0, 0, R, 0, 6.2832); g.fillStyle = grad; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke();
			g.translate(0, R * 0.14); paintRacer(g, i, R * 1.25, 'i');
		});
	}
	function coin() {
		return K.sprite('pr:coin', 64, 64, function (g) {
			g.beginPath(); g.arc(32, 34, 26, 0, 6.2832); g.fillStyle = '#b8790a'; g.fill();
			g.beginPath(); g.arc(32, 30, 26, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.beginPath(); g.arc(32, 30, 17, 0, 6.2832); g.lineWidth = 4; g.strokeStyle = '#f0a500'; g.stroke();
			g.beginPath(); g.arc(25, 23, 6, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
		});
	}
	function padlock() {
		return K.sprite('pr:lock', 96, 96, function (g) {
			g.lineWidth = 10; g.lineCap = 'round'; g.strokeStyle = '#dfe6f5';
			g.beginPath(); g.moveTo(30, 46); g.lineTo(30, 34); g.arc(48, 34, 18, 3.1416, 0); g.lineTo(66, 46); g.stroke();
			K.rr(g, 20, 44, 56, 42, 10); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
			g.beginPath(); g.arc(48, 61, 6, 0, 6.2832); g.fillStyle = 'rgba(10,14,24,.85)'; g.fill(); g.fillRect(45.5, 62, 5, 12);
		});
	}
	function undo() {
		return K.sprite('pr:undo', 64, 64, function (g) {
			g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#a5d8ff';
			g.beginPath(); g.arc(34, 34, 18, -2.4, 2.2); g.stroke();
			g.beginPath(); g.moveTo(8, 14); g.lineTo(20, 22); g.lineTo(24, 8); g.stroke();
		});
	}
	function hint() { return K.sprite('db:hint@' + Math.round(rs * 1000), 360 * rs, 60 * rs, function (g) { g.scale(rs, rs); K.hint(g, HINT, 180, 30, 26); }); }
	function halo() {
		return K.sprite('db:halo:' + Math.round(L.w) + 'x' + Math.round(L.h * 10) + '@' + Math.round(rs * 1000), (L.w + 120) * rs, (L.h + 120) * rs, function (g) {
			g.scale(rs, rs); g.translate(60, 60); g.shadowColor = g.fillStyle = '#ffd43b'; g.shadowBlur = 34 * rs;
			K.rr(g, 6, 6, L.w - 12, L.h - 12, 24); g.fill(); g.fill();
		});
	}
	// Every lane, its number and the line, painted once per layout.
	function build() {
		dirty = false;
		track = K.layer((L.w + PAD * 2) * rs, (L.all + PAD * 2) * rs, function (g) {
			var i, y, h = L.h, r = Math.min(26, h * 0.3), grad, c, n, q = 11, xf = L.xf - L.x0, cx = 14 + L.cr;
			g.scale(rs, rs); g.translate(PAD, PAD);
			for (i = 0; i < L.n; i++) {
				y = L.lanes[i] - L.top; c = RACER[i % RACER.length];
				g.save(); g.shadowColor = 'rgba(4,8,20,.45)'; g.shadowBlur = 12 * rs; g.shadowOffsetY = 4 * rs;
				grad = g.createLinearGradient(0, y, 0, y + h); grad.addColorStop(0, 'rgba(32,41,70,.95)'); grad.addColorStop(1, 'rgba(14,19,36,.95)');
				K.rr(g, 0, y, L.w, h, r); g.fillStyle = grad; g.fill(); g.restore();
				g.save(); K.rr(g, 0, y, L.w, h, r); g.clip();
				// The running strip and the line to cross.
				g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(0, y + h * 0.7, L.w, h * 0.3);
				for (n = 0; n * q < h; n++) {
					g.fillStyle = n % 2 ? '#e9eef8' : '#1a2238'; g.fillRect(xf - q, y + n * q, q, q);
					g.fillStyle = n % 2 ? '#1a2238' : '#e9eef8'; g.fillRect(xf, y + n * q, q, q);
				}
				g.restore();
				K.rr(g, 1, y + 1, L.w - 2, h - 2, r - 1); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.13)'; g.stroke();
				g.beginPath(); g.arc(cx, y + h / 2 + 3, L.cr, 0, 6.2832); g.fillStyle = 'rgba(10,14,24,.3)'; g.fill();
				g.beginPath(); g.arc(cx, y + h / 2, L.cr, 0, 6.2832); g.fillStyle = c.b; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke();
				g.font = K.font(L.cr * 1.2, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(i + 1), cx, y + h / 2 + L.cr * 0.07);
			}
		});
	}

	// ---- The race. The order is the host's; everything here only decides how the racers get there. ----
	function plan(s) {
		var n = L.n, order = [], used = {}, i, k, seed = s.roundId, len = K.clamp((s.result.seconds || 20) * 0.6, 5, 12), run, first, step, boost;
		k = +s.result.side; if (k >= 1 && k <= n) { used[k] = 1; order.push(k); }
		for (i = 0; i < s.result.order.length; i++) { k = +s.result.order[i]; if (k >= 1 && k <= n && !used[k]) { used[k] = 1; order.push(k); } }
		for (k = 1; k <= n; k++) if (!used[k]) order.push(k);
		run = len - race.go; first = run * 0.86; step = (run - first) / Math.max(n - 1, 4);
		for (i = 0; i < n; i++) {
			k = order[i] - 1;
			// Each racer reaches the line at its own time, in finishing order, and drifts ahead and behind on the way.
			race.T[k] = first + step * i;
			race.ph[k] = K.hash(seed + ':p' + k); race.fr[k] = 1.2 + K.hash(seed + ':f' + k); race.bias[k] = (K.hash(seed + ':b' + k) - 0.45) * 0.12;
			race.pos[k] = 0; race.done[k] = false;
		}
		// The winner comes from behind and one of the next two leads for a while, so the lead always changes hands.
		boost = order[Math.min(n - 1, 1 + Math.floor(K.hash(seed + ':x') * 2))] - 1;
		race.bias[order[0] - 1] = -0.065 + K.hash(seed + ':w') * 0.05; race.bias[boost] = 0.08;
		race.order = order; race.len = len; race.end = first + step * (n - 1);
		race.finish.length = 0; race.leader = 0; race.leads = 0;
	}
	// Share of the track covered t seconds after the start. Always forwards, and exactly 1 at the racer's own time.
	function progress(k, t) {
		var u = t / race.T[k], s;
		if (u <= 0) return 0;
		if (u >= 1) return 1;
		s = Math.sin(3.14159 * u);
		return u + 0.035 * Math.pow(s, 1.3) * Math.sin(6.2832 * (race.fr[k] * u + race.ph[k])) + race.bias[k] * s;
	}

	// ---- What the host sends ----
	P.onState(function (s) {
		var fresh = s.roundId !== roundId, done = s.status === 'completed' && !!s.result && !!s.result.side, n;
		if (fresh) {
			// A new round: nothing of the last one carries over.
			roundId = s.roundId; seen = {}; over = back = false; raceAt = backAt = -99; introAt = started ? clock : -9; race.finish.length = 0; race.order = []; race.leads = race.leader = 0;
		}
		if (!S || (s.lanes >= 2 ? s.lanes : 6) !== L.n) { S = s; layout(); }
		S = s;
		for (n = 0; n < s.entrants.length; n++) if (seen[s.entrants[n].id] === undefined) seen[s.entrants[n].id] = started ? clock : -9;
		// A page that opens on a finished round shows how it ended, without running the race again.
		if (done && !over) { over = true; plan(s); raceAt = started ? clock : -99; }
		if (s.status === 'cancelled' && !back) { back = true; backAt = started ? clock : -99; }
		started = true;
	});
	function update(dt) {
		var t, n, k, lead, best, y;
		clock += dt;
		if (S) { potShown = K.approach(potShown, S.pot, 8, dt); if (Math.abs(potShown - S.pot) < 0.6) potShown = S.pot; }
		if (over) {
			t = clock - raceAt - race.go;
			for (n = 0, best = -1, lead = 0; n < race.order.length; n++) {
				k = race.order[n] - 1;
				race.pos[k] = progress(k, t);
				if (race.pos[k] > best + 1e-9) { best = race.pos[k]; lead = k + 1; }
				if (!race.done[k] && t >= race.T[k]) {
					race.done[k] = true; race.finish.push(k + 1);
					if (t < race.T[k] + 0.5) {
						y = L.lanes[k] + L.h / 2;
						K.fx.spark(L.xf, y, '#ffffff', 8, 380, 6, 0.5);
						if (n === 0 && window.SSNSound) SSNSound.cue("finish");
						if (n === 0) { K.fx.burst(L.xf, y, null, 50, 720); K.shake(st, 8); }
					}
				} else if (!race.done[k] && t > 0 && !K.calm && Math.random() < dt * 5) K.fx.spark(L.xs + (L.xf - L.xs) * race.pos[k] - L.D * 0.4, L.lanes[k] + L.h / 2 + L.D * 0.38, '#cfd8ea', 1, 70, 5, 0.35);
			}
			if (t > 0.6 && best < 1 && lead !== race.leader) { if (race.leader) race.leads++; race.leader = lead; }
		}
		K.fx.update(dt);
	}

	// ---- Drawing ----
	// Draws a sprite centred on a point. At its own size it is copied pixel for pixel: sharper, and far cheaper where the
	// canvas is drawn by the processor.
	function put(ctx, c, cx, cy, sc) {
		var w = c.width / rs * sc, h = c.height / rs * sc;
		if (M && sc > 0.999999 && sc < 1.000001) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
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
	// What is on a lane while bets are open: who backs it, how much is on it, and what it pays.
	function drawBets(ctx, i, a) {
		var y = L.lanes[i] + L.h / 2, pool = S.pools[i + 1] || { stake: 0, count: 0 }, pay = times(S.pot, pool.stake), fr = Math.min(L.wide ? 26 : 30, L.h * 0.3), max = L.wide ? 7 : 4;
		var xm = L.xf - 30, xs = xm - (L.wide ? 138 : 132), xfc = xs - (L.wide ? 150 : 138), ps = Math.min(L.wide ? 28 : 30, L.h * 0.34), mine = [], n, m, f, w, x;
		ctx.globalAlpha = a;
		if (pay) K.label(ctx, pay, xm, y, Math.min(L.wide ? 40 : 44, L.h * 0.46), '#ffe066', 'right');
		if (pool.stake) { w = K.label(ctx, num(pool.stake), xs, y + 1, ps, '#ffffff', 'right'); ctx.drawImage(coin(), xs - w - ps * 1.25, y - ps * 0.6, ps * 1.2, ps * 1.2); }
		for (n = S.entrants.length - 1; n >= 0 && mine.length < max; n--) if (S.entrants[n].side === String(i + 1)) mine.push(S.entrants[n]);
		for (m = mine.length - 1; m >= 0; m--) {
			x = xfc - fr - m * fr * 1.25; f = K.clamp((clock - seen[mine[m].id]) / 0.3, 0, 1);
			if (f >= 1) put(ctx, faceAt(mine[m], fr), x, y, 1);
			else K.face(ctx, P.face(mine[m]), x, y - (1 - K.out(f)) * 22, fr * K.back(f));
		}
		if (pool.count > mine.length) K.label(ctx, '+' + num(pool.count - mine.length), xfc - fr * 2 - (mine.length - 1) * fr * 1.25 - 8, y, fr * 0.8, '#dfe6f5', 'right');
		ctx.globalAlpha = 1;
	}
	function drawRacer(ctx, i, t, won) {
		var y = L.lanes[i] + L.h / 2 + L.D * 0.08, x = L.xs, frame = 'i', after, bob = 0, e, a = 1, fast = false;
		if (over) {
			after = t - race.T[i];
			if (t < 0) x -= Math.sin(K.clamp((t + race.go) / race.go, 0, 1) * 3.14159) * 10;
			else {
				x += (L.xf - L.xs) * progress(i, t);
				if (after > 0) x += L.D * 0.62 * K.out(after / 1);
				if (after < 0.5) { frame = Math.floor(t * 9 + i * 0.37) % 2 ? 'a' : 'b'; bob = frame === 'a' ? -3 : 0; fast = after < 0 && t > 0.3; }
			}
			if (won && String(i + 1) !== won) a = 1 - 0.5 * K.ease((t - race.end - 0.3) / 0.4);
		}
		if (frame === 'i') bob = K.calm ? 0 : Math.round(Math.sin(clock * 3 + i * 1.3) * 1.5);
		if (back) a = 1 - 0.45 * K.ease((clock - backAt) / 0.5);
		e = K.clamp((clock - introAt - 0.2 - i * 0.05) / 0.35, 0, 1);
		if (e <= 0) return;
		ctx.globalAlpha = a * Math.min(1, e * 3);
		if (fast && !K.calm) put(ctx, streak(), x - L.D * 0.95, y + ((Math.floor(t * 9 + i * 0.37) % 3) - 1) * 3, 1);
		put(ctx, racer(i, frame), x - (1 - K.out(e)) * 60, y + bob, 1);
		ctx.globalAlpha = 1;
	}
	// The clock: a ring that runs down from the first bet, a padlock once bets are closed.
	function drawClock(ctx) {
		var R = L.ring, left = P.left(S.endsAt);
		if (over || back || S.status === 'draft' || (S.open && !S.endsAt)) return;
		ctx.beginPath(); ctx.arc(R.x, R.y, R.r + 8, 0, 6.2832); ctx.fillStyle = 'rgba(12,16,28,.96)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
		if (S.open) {
			K.ring(ctx, R.x, R.y, R.r - 4, S.seconds ? Math.min(1, left / S.seconds) : 1, left <= 5 ? '#ff6b6b' : '#ffffff', R.r * 0.2);
			K.label(ctx, String(Math.ceil(left)), R.x, R.y + 2, R.r * (left >= 100 ? 0.6 : 0.82), left <= 5 ? '#ffc9c9' : '#ffffff');
		} else ctx.drawImage(padlock(), R.x - R.r * 0.74, R.y - R.r * 0.78, R.r * 1.48, R.r * 1.48);
	}
	function drawPot(ctx) {
		var text = num(Math.round(potShown)), size = L.wide ? 38 : 46, w;
		if (!S.pot && !potShown) return;
		ctx.font = K.font(44); w = ctx.measureText(text).width * size / 44 + size * 2.3;
		K.panel(ctx, L.pot.x - w / 2, L.pot.y - size * 0.82, w, size * 1.64, size * 0.82, 'rgba(12,16,28,.96)');
		ctx.drawImage(coin(), L.pot.x - w / 2 + size * 0.24, L.pot.y - size * 0.62, size * 1.24, size * 1.24);
		K.text(ctx, text, L.pot.x + size * 0.65, L.pot.y + 2, size, '#ffe066');
	}
	// A row of people with what each received (or got back).
	function drawChips(ctx, list, t, refund) {
		var F = L.foot, cy = F.y + F.h / 2, max = L.wide ? 5 : 3, w = Math.min(280, (F.w - 16 * (max - 1)) / max), n, e, who, x, text, tw;
		list = list.slice(0, max);
		for (n = 0; n < list.length; n++) {
			e = K.clamp((t - n * 0.12) / 0.35, 0, 1);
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
	function byStake(p, q) { return q.stake - p.stake; }
	function draw() {
		var ctx = K.begin(st, box), t = clock - raceAt - race.go, show = t - race.end - 0.35, n, e, won = '', i, R, c;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		// Nothing running: the kit has faded the page out, and nothing is drawn.
		if (!S || S.status === 'draft' || P.hidden()) return;
		if (dirty) build();
		if (over && show > 0) won = race.order.length ? String(race.order[0]) : '';
		e = K.clamp((clock - introAt) / 0.4, 0, 1);
		ctx.globalAlpha = Math.min(1, e * 2.5);
		if (won) { ctx.globalAlpha = (K.calm ? 0.7 : 0.62 + Math.sin(clock * 5) * 0.2) * K.clamp(show / 0.35, 0, 1); put(ctx, halo(), L.x0 + L.w / 2, L.lanes[won - 1] + L.h / 2, 1); ctx.globalAlpha = 1; }
		put(ctx, track, L.x0 + L.w / 2, L.top + L.all / 2, 1);
		ctx.globalAlpha = 1;
		// Bets fade off the lanes as the racers leave.
		e = over ? 1 - K.clamp((clock - raceAt) / 0.4, 0, 1) : back ? 1 - 0.5 * K.ease((clock - backAt) / 0.5) : K.clamp((clock - introAt - 0.5) / 0.3, 0, 1);
		if (e > 0) for (n = 0; n < L.n; n++) drawBets(ctx, n, e);
		for (n = 0; n < L.n; n++) drawRacer(ctx, n, t, won);
		drawClock(ctx);
		drawPot(ctx);
		if (won) {
			// The winner, large, then the people it paid.
			i = won - 1; R = L.mid.R; c = K.clamp(show / 0.45, 0, 1);
			put(ctx, medal(i), L.mid.x, L.mid.y, c < 1 ? K.back(c) : 1);
			if (c >= 1) K.crown(ctx, L.mid.x, L.mid.y - R * 0.86 + (K.calm ? 0 : Math.sin(clock * 3) * 4), R * 0.3);
			if (S.result.refunded) drawChips(ctx, S.entrants.slice().sort(byStake), show - 0.6, true);
			else drawChips(ctx, S.winners, show - 0.6, false);
		} else if (back) drawChips(ctx, S.entrants.slice().sort(byStake), clock - backAt - 0.3, true);
		else if (!over && S.open && clock - introAt > 0.9) {
			put(ctx, hint(), L.foot.x + L.foot.w / 2, L.foot.y + L.foot.h / 2, 1);
			if (!S.count) K.bubble(ctx, L.foot.x + L.foot.w / 2 + 190, L.foot.y + L.foot.h / 2 + 10, 0.6, clock);
		}
		K.fx.draw(ctx);
	}

	// ---- Demo: a stand-in host. Bets trickle in, the clock starts on the first one, a race is drawn and the pot is shared. ----
	if (P.demo) (function () {
		var round = 0, raw = null, phase = 'rest', until = 0, nextBet = 0, lean = [];
		function send() { raw.revision++; P.feed(raw); }
		function open() {
			var n;
			round++;
			raw = { giveawayId: P.id, roundId: 'demo' + round, epoch: 'demo' + round, revision: 0, status: 'open', endsAt: null, count: 0, entrants: [], winners: [],
				config: { kind: 'derby', lanes: 6, ticketCost: 1, maxTickets: 500, durationSeconds: 12 }, game: { pot: 0, pools: {}, result: null } };
			for (lean = [], n = 0; n < 6; n++) lean.push(Math.pow(Math.random(), 1.4) + 0.2);
			phase = 'open'; until = 0; nextBet = Date.now() + 1300; send();
		}
		function bet() {
			var name = K.pick(K.names), roll = Math.random() * lean.reduce(function (a, b) { return a + b; }, 0), n, e, side, stake = K.pick([10, 20, 25, 50, 50, 100, 150, 250]);
			for (n = 0; n < lean.length && (roll -= lean[n]) > 0; n++) {}
			side = String(Math.min(lean.length, n + 1));
			e = raw.entrants.filter(function (x) { return x.name === name; })[0];
			if (e && e.side !== side) return;
			if (!e) { e = { id: 'demo:' + name, name: name, platform: 'demo', img: '', side: side, target: 0, stake: 0, tickets: 0, won: 0 }; raw.entrants.push(e); raw.count++; (raw.game.pools[side] || (raw.game.pools[side] = { stake: 0, count: 0 })).count++; }
			e.stake += stake; e.tickets += stake; raw.game.pools[side].stake += stake; raw.game.pot += stake;
			if (!raw.endsAt) { raw.endsAt = Date.now() + 12000; until = raw.endsAt; }
			send();
		}
		function settle() {
			var order = ['1', '2', '3', '4', '5', '6'], n, j, swap, side, pool;
			for (n = order.length - 1; n > 0; n--) { j = Math.floor(Math.random() * (n + 1)); swap = order[n]; order[n] = order[j]; order[j] = swap; }
			side = order[0]; pool = raw.game.pools[side];
			raw.status = 'completed'; raw.endsAt = null;
			raw.game.result = { side: side, label: 'Racer ' + side, order: order, seconds: 20, refunded: !pool };
			raw.entrants.forEach(function (e) { e.won = !pool ? e.stake : e.side === side ? Math.floor(e.stake * raw.game.pot / pool.stake) : 0; });
			raw.winners = pool ? raw.entrants.filter(function (e) { return e.side === side; }).sort(function (a, b) { return b.won - a.won; }).slice(0, 20).map(function (e) { return { id: e.id, name: e.name, platform: e.platform, img: '', points: e.won }; }) : [];
			send();
		}
		K.every(function () {
			var now = Date.now();
			if (phase === 'rest' && now >= until) open();
			else if (phase === 'open') {
				if (until && now >= until) { raw.status = 'locked'; raw.endsAt = null; send(); phase = 'locked'; until = now + 1200; }
				else if (now >= nextBet) { bet(); nextBet = now + K.rand(250, 800); }
			} else if (phase === 'locked' && now >= until) { settle(); phase = 'rest'; until = now + 20000; }
		}, 120, 120);
	})();

	window.SSNDerby = {
		state: function () {
			var n, pays = [], stakes = [], faces = [], pool, t = clock - raceAt - race.go, max = L.wide ? 7 : 4;
			for (n = 0; S && n < L.n; n++) {
				pool = S.pools[n + 1] || { stake: 0, count: 0 };
				pays.push(times(S.pot, pool.stake)); stakes.push(pool.stake);
				faces.push(Math.min(max, S.entrants.filter(function (e) { return e.side === String(n + 1); }).length));
			}
			return {
				status: S ? S.status : 'idle', round: roundId, lanes: S ? L.n : 0, pot: S ? S.pot : 0, pays: pays, stakes: stakes, faces: faces, left: S ? Math.ceil(P.left(S.endsAt)) : 0, locked: !!S && S.status === 'locked',
				phase: !S || S.status === 'draft' ? 'idle' : back ? 'back' : !over ? 'bet' : t < race.end + 0.35 ? 'race' : 'done', finish: race.finish.slice(), leader: race.leader, leads: race.leads, raceSeconds: over ? Math.round((race.go + race.end) * 10) / 10 : 0,
				winner: over && t >= race.end + 0.35 && race.order.length ? String(race.order[0]) : '', refunded: back || (over && S.result.refunded),
				winners: over && t >= race.end + 0.95 && !S.result.refunded ? S.winners.slice(0, L.wide ? 5 : 3).map(function (w) { return w.name; }) : [], replay: over && raceAt > -50
			};
		}
	};
	P.start('derby');
	layout();
	K.loop(update, draw);
})();
