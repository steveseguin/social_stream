/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Slots (display): a viewer stakes points on one spin. Three of a kind on the line pays the stake times that symbol's
// multiplier; anything else loses it. The host rolls every spin and pays it before this page hears of it: the page only
// plays the spins back, oldest first, as they arrive.
// State used (see points-kit.js): status, roundId, spins[{n,name,img,stake,mult,payout,reels:[a,b,c]}] newest first.
(function () {
	'use strict';
	var K = window.SSNArcade, P = window.SSNPoints, st = K.stage();
	// What three of a kind pays, by symbol: 0 is the rarest, 5 the commonest. The host pays from the same table.
	var PAY = [50, 25, 10, 5, 3, 2], PITCH = 150, STRIP = 30, SPEED = 24, RX = [150, 360, 570], RY = 381;
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: the machine, its paytable and the latest winners; side by side when wide, stacked when tall ----
	var L = { W: 1600, H: 900, wide: true, m: { x: 0, y: 0 }, ms: 1, pay: {}, win: {}, max: 7 };
	// rs is device pixels per machine unit, ps device pixels per layout unit; M and MB are the matching transforms while drawing.
	var box = { x: 0, y: 0, s: 1 }, rs = 1, ps = 1, M = null, MB = null, payLayer = null, winLayer = null, winDirty = true, winFaces = [];
	function rect(r, x, y, w, h) { r.x = x; r.y = y; r.w = w; r.h = h; }
	st.onresize = function () {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, fit, s;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1700;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.86 : 0.95) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		if (wide) { L.m.x = 300; L.m.y = 20; L.ms = 1; rect(L.pay, 0, 205, 250, 490); rect(L.win, 1160, 114, 440, 672); L.max = 7; }
		else { L.m.x = 20; L.m.y = 10; L.ms = 1.2; rect(L.pay, 20, 1072, 960, 170); rect(L.win, 20, 1270, 960, 384); L.max = 8; }
		ps = st.k * s; rs = K.clamp(ps * L.ms, 0.25, 2.4);
		payLayer = null; winDirty = true; slide = -1;
	};

	// ---- Sprites: painted at the size they are shown, then copied to whole pixels ----
	function sprite(key, w, h, paint) { return K.sprite('sl:' + key + '@' + Math.round(rs * 1000), w * rs, h * rs, function (g) { g.scale(rs, rs); paint(g, w, h); }); }
	function put(ctx, c, cx, cy, sc) {
		var w = c.width / rs * sc, h = c.height / rs * sc;
		if (M && sc > 0.999999 && sc < 1.000001) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * cx + M.e - c.width / 2), Math.round(M.d * cy + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
	}
	// The same for things placed in layout units: a layer by its corner, a sprite by its centre.
	function corner(ctx, c, x, y, w, h) {
		if (MB) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, Math.round(MB.a * x + MB.e), Math.round(MB.d * y + MB.f)); ctx.setTransform(MB.a, MB.b, MB.c, MB.d, MB.e, MB.f); }
		else ctx.drawImage(c, x, y, w, h);
	}
	function stamp(ctx, c, cx, cy) {
		if (MB) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, Math.round(MB.a * cx + MB.e - c.width / 2), Math.round(MB.d * cy + MB.f - c.height / 2)); ctx.setTransform(MB.a, MB.b, MB.c, MB.d, MB.e, MB.f); }
		else ctx.drawImage(c, cx - c.width / ps / 2, cy - c.height / ps / 2, c.width / ps, c.height / ps);
	}
	function gx(x) { return L.m.x + x * L.ms; }
	function gy(y) { return L.m.y + y * L.ms; }
	// The six symbols, drawn on a 100 by 100 grid: crown, gem, star, heart, clover, chat bubble.
	function paintSymbol(g, i, x, y, s) {
		var n, a, r, grad, spots;
		g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
		g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(10,14,24,.92)';
		if (i === 0) {
			grad = g.createLinearGradient(0, 18, 0, 86); grad.addColorStop(0, '#fff3bf'); grad.addColorStop(0.5, '#ffd43b'); grad.addColorStop(1, '#f59f00');
			g.beginPath(); g.moveTo(17, 72); g.lineTo(9, 32); g.lineTo(31, 50); g.lineTo(50, 18); g.lineTo(69, 50); g.lineTo(91, 32); g.lineTo(83, 72); g.closePath(); g.fillStyle = grad; g.fill(); g.stroke();
			K.rr(g, 15, 68, 70, 18, 6); g.fillStyle = '#f08c00'; g.fill(); g.stroke();
			spots = [9, 32, 50, 18, 91, 32];
			for (n = 0; n < 6; n += 2) { g.beginPath(); g.arc(spots[n], spots[n + 1], 7, 0, 6.2832); g.fillStyle = '#ff6b6b'; g.fill(); g.lineWidth = 4; g.stroke(); }
			g.beginPath(); g.arc(50, 77, 5, 0, 6.2832); g.fillStyle = '#e03131'; g.fill();
			g.fillStyle = '#4dabf7'; g.beginPath(); g.arc(30, 77, 4, 0, 6.2832); g.fill(); g.beginPath(); g.arc(70, 77, 4, 0, 6.2832); g.fill();
			g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(22, 62); g.lineTo(18, 43); g.lineTo(28, 51); g.closePath(); g.fill();
		} else if (i === 1) {
			g.beginPath(); g.moveTo(28, 20); g.lineTo(72, 20); g.lineTo(92, 42); g.lineTo(50, 90); g.lineTo(8, 42); g.closePath(); g.fillStyle = '#9775fa'; g.fill();
			g.beginPath(); g.moveTo(28, 20); g.lineTo(72, 20); g.lineTo(92, 42); g.lineTo(8, 42); g.closePath(); g.fillStyle = '#c5b3ff'; g.fill();
			g.beginPath(); g.moveTo(34, 42); g.lineTo(66, 42); g.lineTo(50, 90); g.closePath(); g.fillStyle = '#7048e8'; g.fill();
			g.beginPath(); g.moveTo(66, 42); g.lineTo(92, 42); g.lineTo(50, 90); g.closePath(); g.fillStyle = '#6741d9'; g.fill();
			g.beginPath(); g.moveTo(34, 42); g.lineTo(50, 20); g.lineTo(66, 42); g.closePath(); g.fillStyle = '#e5dbff'; g.fill();
			g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.45)';
			g.beginPath(); g.moveTo(8, 42); g.lineTo(92, 42); g.moveTo(28, 20); g.lineTo(34, 42); g.lineTo(50, 90); g.moveTo(72, 20); g.lineTo(66, 42); g.lineTo(50, 90); g.stroke();
			g.lineWidth = 5; g.strokeStyle = 'rgba(10,14,24,.92)';
			g.beginPath(); g.moveTo(28, 20); g.lineTo(72, 20); g.lineTo(92, 42); g.lineTo(50, 90); g.lineTo(8, 42); g.closePath(); g.stroke();
		} else if (i === 2) {
			grad = g.createLinearGradient(0, 10, 0, 94); grad.addColorStop(0, '#ffe066'); grad.addColorStop(1, '#fd7e14');
			g.beginPath();
			for (n = 0; n < 10; n++) { a = -1.5708 + n * 0.62832; r = n % 2 ? 20 : 45; g.lineTo(50 + Math.cos(a) * r, 54 + Math.sin(a) * r); }
			g.closePath(); g.fillStyle = grad; g.fill(); g.stroke();
			g.beginPath(); g.arc(50, 54, 30, 3.5, 4.6); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
		} else if (i === 3) {
			grad = g.createLinearGradient(0, 18, 0, 88); grad.addColorStop(0, '#ff8787'); grad.addColorStop(1, '#e03131');
			g.beginPath(); g.moveTo(50, 88); g.bezierCurveTo(4, 58, 8, 18, 33, 18); g.bezierCurveTo(43, 18, 50, 26, 50, 33); g.bezierCurveTo(50, 26, 57, 18, 67, 18); g.bezierCurveTo(92, 18, 96, 58, 50, 88); g.closePath();
			g.fillStyle = grad; g.fill(); g.stroke();
			g.save(); g.translate(30, 36); g.rotate(-0.7); g.scale(1, 0.55); g.beginPath(); g.arc(0, 0, 10, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); g.restore();
		} else if (i === 4) {
			g.beginPath(); g.moveTo(50, 56); g.quadraticCurveTo(53, 80, 68, 92); g.lineWidth = 14; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#2f9e44'; g.stroke();
			g.strokeStyle = 'rgba(10,14,24,.92)'; g.lineWidth = 10; spots = [34, 32, 66, 32, 34, 60, 66, 60];
			for (n = 0; n < 8; n += 2) { g.beginPath(); g.arc(spots[n], spots[n + 1], 19, 0, 6.2832); g.stroke(); }
			g.fillStyle = '#51cf66'; for (n = 0; n < 8; n += 2) { g.beginPath(); g.arc(spots[n], spots[n + 1], 19, 0, 6.2832); g.fill(); }
			g.beginPath(); g.arc(50, 46, 12, 0, 6.2832); g.fillStyle = '#40c057'; g.fill();
			g.fillStyle = '#b2f2bb'; for (n = 0; n < 8; n += 2) { g.beginPath(); g.arc(spots[n] - 5, spots[n + 1] - 6, 6, 0, 6.2832); g.fill(); }
		} else {
			g.lineWidth = 10;
			K.rr(g, 12, 18, 76, 50, 23); g.stroke();
			g.beginPath(); g.moveTo(30, 62); g.lineTo(25, 88); g.lineTo(54, 66); g.closePath(); g.stroke();
			g.fillStyle = '#4dabf7'; g.fill(); K.rr(g, 12, 18, 76, 50, 23); g.fill();
			K.rr(g, 21, 24, 58, 12, 6); g.fillStyle = 'rgba(255,255,255,.32)'; g.fill();
			g.fillStyle = '#ffffff'; for (n = 0; n < 3; n++) { g.beginPath(); g.arc(32 + n * 18, 46, 6, 0, 6.2832); g.fill(); }
		}
		g.restore();
	}
	function symbol(i) { return sprite('s' + i, 140, 140, function (g) { paintSymbol(g, i, 4, 4, 132); }); }
	// The same symbol smeared along its travel, for a reel at speed.
	function smear(i) { return sprite('b' + i, 140, 236, function (g) { var k; g.globalAlpha = 0.26; for (k = 0; k < 6; k++) paintSymbol(g, i, 4, 4 + k * 19, 132); }); }
	function mini(i) { return sprite('m' + i, 64, 64, function (g) { paintSymbol(g, i, 2, 2, 60); }); }
	function body() {
		return sprite('body', 720, 860, function (g, w, h) {
			var grad = g.createLinearGradient(0, 0, 0, h), r, x;
			grad.addColorStop(0, '#7950f2'); grad.addColorStop(1, '#3b2a9c');
			K.rr(g, 3, 3, w - 6, h - 6, 48); g.fillStyle = grad; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(10,14,24,.92)'; g.stroke();
			K.rr(g, 15, 15, w - 30, h - 30, 38); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke();
			// The sign on top.
			K.rr(g, 40, 22, 640, 150, 32); g.fillStyle = '#12172b'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#f59f00'; g.stroke();
			// The window: a gold frame around three openings the reels show through.
			grad = g.createLinearGradient(0, 190, 0, 572); grad.addColorStop(0, '#ffe066'); grad.addColorStop(1, '#e67700');
			K.rr(g, 32, 190, 656, 382, 28); g.fillStyle = grad; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(10,14,24,.92)'; g.stroke();
			K.rr(g, 44, 200, 632, 362, 18); g.fillStyle = '#1a1f36'; g.fill();
			g.globalCompositeOperation = 'destination-out';
			for (r = 0; r < 3; r++) { K.rr(g, RX[r] - 98, 208, 196, 346, 14); g.fill(); }
			g.globalCompositeOperation = 'source-over';
			for (r = 0; r < 3; r++) {
				x = RX[r] - 98;
				g.save(); K.rr(g, x, 208, 196, 346, 14); g.clip();
				grad = g.createLinearGradient(0, 208, 0, 554);
				grad.addColorStop(0, 'rgba(8,10,30,.62)'); grad.addColorStop(0.24, 'rgba(8,10,30,0)'); grad.addColorStop(0.76, 'rgba(8,10,30,0)'); grad.addColorStop(1, 'rgba(8,10,30,.62)');
				g.fillStyle = grad; g.fillRect(x, 208, 196, 346);
				g.restore();
				K.rr(g, x, 208, 196, 346, 14); g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.7)'; g.stroke();
			}
			// The marks at each end of the line that pays.
			g.fillStyle = '#ff6b6b'; g.strokeStyle = 'rgba(10,14,24,.92)'; g.lineWidth = 3;
			g.beginPath(); g.moveTo(33, 364); g.lineTo(54, 381); g.lineTo(33, 398); g.closePath(); g.fill(); g.stroke();
			g.beginPath(); g.moveTo(687, 364); g.lineTo(666, 381); g.lineTo(687, 398); g.closePath(); g.fill(); g.stroke();
			// The payout display and the tray.
			K.rr(g, 40, 594, 640, 100, 26); g.fillStyle = '#0b0f1e'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.2)'; g.stroke();
			K.rr(g, 70, 722, 580, 104, 30); g.fillStyle = 'rgba(8,8,30,.4)'; g.fill();
		});
	}
	function bulb(on) {
		return sprite('bulb' + (on ? 1 : 0), 30, 30, function (g) {
			var grad;
			if (on) { grad = g.createRadialGradient(15, 15, 2, 15, 15, 15); grad.addColorStop(0, 'rgba(255,236,153,.9)'); grad.addColorStop(1, 'rgba(255,236,153,0)'); g.fillStyle = grad; g.fillRect(0, 0, 30, 30); }
			g.beginPath(); g.arc(15, 15, 7, 0, 6.2832); g.fillStyle = on ? '#fff9db' : '#8a6d1c'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(10,14,24,.85)'; g.stroke();
		});
	}
	function knob() {
		return sprite('knob', 64, 64, function (g) {
			var grad = g.createRadialGradient(24, 22, 3, 32, 32, 28); grad.addColorStop(0, '#ffa8a8'); grad.addColorStop(0.4, '#fa5252'); grad.addColorStop(1, '#c92a2a');
			g.beginPath(); g.arc(32, 32, 27, 0, 6.2832); g.fillStyle = grad; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.92)'; g.stroke();
		});
	}
	function socket() {
		return sprite('socket', 56, 76, function (g) {
			K.rr(g, 6, 6, 44, 64, 16); g.fillStyle = '#868e96'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.92)'; g.stroke();
			g.beginPath(); g.arc(28, 38, 10, 0, 6.2832); g.fillStyle = '#343a40'; g.fill();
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
	function hintChip() { return sprite('hint', 420, 70, function (g) { K.hint(g, '!spin 10', 210, 35, 32); }); }
	function rays() {
		return K.sprite('sl:rays', 512, 512, function (g) {
			var grad = g.createRadialGradient(256, 256, 30, 256, 256, 256), n;
			grad.addColorStop(0, 'rgba(255,224,102,.6)'); grad.addColorStop(1, 'rgba(255,224,102,0)');
			g.fillStyle = grad;
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, n * 0.5236, n * 0.5236 + 0.2618); g.closePath(); g.fill(); }
		});
	}
	function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

	// ---- The machine's state ----
	var S = null, round = '', closed = true, clock = 0, slide = -1, queue = [], cur = null, lastN = 0, played = 0, lastPlayed = 0, recent = [], flashT = 9, lever = 9, coins = [], idleT = 0;
	var reels = [0, 1, 2].map(function (r) {
		var strip = [], n;
		for (n = 0; n < STRIP; n++) strip.push((n * (r * 2 + 5) + r * 3 + (n % 7 === 3 ? 2 : 0)) % 6);
		return { strip: strip, off: r * 7 + 2, mode: 'idle', v: 0, from: 0, to: 0, t: 0, d: 1, startAt: 0, stopAt: 0 };
	});
	var BULBS = (function () {
		var list = [], n;
		for (n = 0; n < 12; n++) list.push([72 + n * 576 / 11, 22]);
		list.push([680, 72], [680, 122]);
		for (n = 11; n >= 0; n--) list.push([72 + n * 576 / 11, 172]);
		list.push([40, 122], [40, 72]);
		return list;
	})();
	function at(reel, i) { return reel.strip[((i % STRIP) + STRIP) % STRIP]; }
	function centre(r) { return at(reels[r], Math.round(reels[r].off)); }
	// Puts a symbol on the line of a resting reel.
	function setReel(r, sym) { var reel = reels[r]; reel.off = Math.round(reel.off) % STRIP; reel.strip[reel.off] = sym; reel.mode = 'idle'; reel.v = 0; }
	// A resting machine never shows three of a kind unless somebody has just won them.
	function scramble() { if (centre(0) === centre(1) && centre(1) === centre(2)) setReel(2, (centre(2) + 1 + Math.floor(Math.random() * 5)) % 6); }
	function stopReel(r, sym, sp) {
		var reel = reels[r], dist = 2.3 / Math.sqrt(sp), to = Math.ceil(reel.off + dist);
		reel.strip[((to % STRIP) + STRIP) % STRIP] = sym;
		reel.mode = 'stop'; reel.from = reel.off; reel.to = to; reel.t = 0; reel.d = (to - reel.off) * 4.70158 / Math.max(8, reel.v);
	}
	function startSpin(s) {
		var wait = queue.length, sp = wait >= 4 ? 2.2 : wait >= 2 ? 1.6 : wait ? 1.25 : 1, r;
		cur = { s: s, p: s.p, t: 0, sp: sp, shown: false, at: 0, hold: 0, tease: s.reels[0] === s.reels[1], fed: 0 };
		for (r = 0; r < 3; r++) { reels[r].mode = 'wait'; reels[r].v = 0; reels[r].startAt = (0.22 + r * 0.07) / sp; reels[r].stopAt = (1.2 + r * 0.45 + (r === 2 && cur.tease ? 0.55 : 0)) / sp; }
		lever = 0; coins.length = 0;
	}
	function spill(n) {
		var i, x = gx(360), y = gy(640);
		n = Math.ceil(n * K.q);
		for (i = 0; i < n && coins.length < 150; i++) coins.push({ x: x + K.rand(-230, 230), y: y + K.rand(-20, 20), vx: K.rand(-460, 460), vy: -K.rand(520, 1250), t: 0 });
	}
	function reveal() {
		var s = cur.s, m = s.mult, x = gx(360), y = gy(RY), quick = cur.sp > 1 ? Math.min(cur.sp, 1.6) : 1;
		cur.shown = true; cur.at = cur.t;
		if (window.SSNSound) SSNSound.cue(m >= 10 ? "bonus" : m ? "coins" : "slot");
		if (!m) { cur.hold = 0.7 / cur.sp; return; }
		cur.hold = (m >= 50 ? 4 : m >= 25 ? 3 : m >= 10 ? 2.2 : m >= 5 ? 1.6 : 1.3) / quick;
		recent.unshift({ p: cur.p, name: s.name, payout: s.payout, mult: m, sym: s.reels[0] });
		if (recent.length > 12) recent.length = 12;
		winDirty = true; flashT = 0;
		// The celebration grows with the multiplier: a few coins for 2x, the whole screen for 50x.
		spill(m >= 50 ? 60 : m >= 25 ? 50 : m >= 10 ? 36 : m >= 5 ? 22 : m >= 3 ? 14 : 8);
		K.fx.spark(x, y, '#ffe066', m >= 10 ? 40 : 16, m >= 10 ? 900 : 560, 7, 0.7);
		if (m >= 5) K.shake(st, m >= 50 ? 18 : m >= 25 ? 13 : m >= 10 ? 9 : 4);
		if (m >= 10) { K.fx.burst(x - 260, y, null, m >= 25 ? 40 : 24, 760); K.fx.burst(x + 260, y, null, m >= 25 ? 40 : 24, 760); }
	}
	function halt() {
		var r;
		cur = null; queue.length = 0; coins.length = 0; K.fx.bits.length = 0; K.fx.sparks.length = 0;
		for (r = 0; r < 3; r++) setReel(r, centre(r));
		scramble();
	}
	P.onState(function (s) {
		var first = !S, fresh = s.roundId !== round, gone = s.status === 'cancelled' || s.status === 'draft', list, n, top = 0;
		S = s; closed = s.status !== 'open';
		for (n = 0; n < s.spins.length; n++) top = Math.max(top, s.spins[n].n);
		if (fresh || gone) {
			round = s.roundId; halt(); recent = []; winDirty = true;
			// Spins that were over before the page was watching are shown as they ended, not played again.
			lastN = first || gone ? top : 0;
			if (first && !gone) {
				for (n = 0; n < s.spins.length && recent.length < 12; n++) if (s.spins[n].mult) recent.push({ p: P.face(s.spins[n]), name: s.spins[n].name, payout: s.spins[n].payout, mult: s.spins[n].mult, sym: s.spins[n].reels[0] });
				if (s.spins.length) for (n = 0; n < 3; n++) setReel(n, s.spins[0].reels[n]);
			}
		}
		if (gone) return;
		// Everything not yet played joins the queue, oldest first. If more arrived than the state still holds, those are all there is.
		list = s.spins.filter(function (x) { return x.n > lastN; }).sort(function (a, b) { return a.n - b.n; });
		for (n = 0; n < list.length; n++) { list[n].p = P.face(list[n]); queue.push(list[n]); lastN = list[n].n; }
		while (queue.length > 8) queue.shift();
		if (!cur && queue.length) startSpin(queue.shift());
	});

	// In a tall window the winners only take the room they need, so the machine sits in the middle of whatever is left.
	function settle(dt) {
		var a = K.align, rows = Math.ceil(Math.min(recent.length, L.max) / 2), spare = L.wide ? 0 : L.win.h - rows * 96 + (rows ? 0 : 28), want = a.indexOf('top') >= 0 ? 0 : a.indexOf('bottom') >= 0 ? spare : spare / 2;
		slide = slide < 0 ? want : K.approach(slide, want, 6, dt);
		if (Math.abs(slide - want) < 0.5) slide = want;
	}
	function update(dt) {
		var r, reel, c, e, m, n, busy = false, floor = (st.H - box.y) / box.s + 60;
		clock += dt; flashT += dt; lever += dt; settle(dt);
		if (!cur && queue.length) startSpin(queue.shift());
		if (cur) cur.t += dt; else idleT += dt;
		for (r = 0; r < 3; r++) {
			reel = reels[r];
			if (reel.mode === 'wait') { if (!cur || cur.t >= reel.startAt) reel.mode = 'spin'; }
			if (reel.mode === 'spin') {
				reel.v = Math.min(SPEED, reel.v + 110 * dt); reel.off += reel.v * dt;
				if (cur && cur.t >= reel.stopAt && (r === 0 || reels[r - 1].mode === 'idle' || reels[r - 1].mode === 'stop')) stopReel(r, cur.s.reels[r], cur.sp);
			} else if (reel.mode === 'stop') {
				reel.t += dt;
				if (reel.t >= reel.d) { reel.off = reel.to % STRIP; reel.mode = 'idle'; reel.v = 0; }
				else reel.off = reel.from + (reel.to - reel.from) * K.back(reel.t / reel.d);
			}
			if (reel.mode !== 'idle') busy = true;
		}
		if (cur && !cur.shown && !busy && cur.t > reels[2].stopAt) reveal();
		if (cur && cur.shown) {
			e = cur.t - cur.at; m = cur.s.mult;
			// The two biggest wins keep paying out for a while.
			if (m >= 25 && e < (m >= 50 ? 2.6 : 1.4)) {
				cur.fed += dt * (m >= 50 ? 46 : 26);
				n = Math.floor(cur.fed); cur.fed -= n; if (n) spill(n);
				if (m >= 50 && Math.random() < dt * 5) K.fx.burst(K.rand(0, L.W), K.rand(0, L.H * 0.5), null, 18, 520);
			}
			if (e >= cur.hold) { played++; lastPlayed = cur.s.n; cur = null; idleT = 0; }
		}
		for (n = coins.length - 1; n >= 0; n--) {
			c = coins[n]; c.t += dt; c.vy += 1900 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
			if (c.y > floor || c.t > 5) { coins[n] = coins[coins.length - 1]; coins.pop(); }
		}
		K.fx.update(dt);
	}

	// ---- Drawing ----
	function paintPay() {
		var C = L.pay, cols = L.wide ? 1 : 3, cw = C.w / cols, pad = L.wide ? 17 : 9;
		payLayer = K.layer(C.w * ps, C.h * ps, function (g) {
			var i, k, x, y;
			g.scale(ps, ps);
			K.rr(g, 1, 1, C.w - 2, C.h - 2, 26); g.fillStyle = 'rgba(12,16,28,.86)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.12)'; g.stroke();
			g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = K.font(32, 900);
			for (i = 0; i < 6; i++) {
				x = (i % cols) * cw; y = pad + Math.floor(i / cols) * 76;
				for (k = 0; k < 3; k++) paintSymbol(g, i, x + 20 + k * 44, y + 13, 50);
				g.fillStyle = '#ffe066'; g.fillText(PAY[i] + 'x', x + cw - 20, y + 40);
			}
		});
	}
	// The latest winners are one picture, put together again only when somebody wins or a face loads.
	function paintWins() {
		var C = L.win, cols = L.wide ? 1 : 2, cw = (C.w - (cols - 1) * 16) / cols, w = Math.ceil(C.w * ps), h = Math.ceil(C.h * ps), g, n, e, x, y, len, text;
		if (!winLayer) winLayer = document.createElement('canvas');
		if (winLayer.width !== w || winLayer.height !== h) { winLayer.width = w; winLayer.height = h; }
		g = winLayer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.scale(ps, ps);
		winFaces.length = 0; g.textBaseline = 'middle';
		for (n = 0; n < recent.length && n < L.max; n++) {
			e = recent[n]; x = (n % cols) * (cw + 16); y = Math.floor(n / cols) * 96; winFaces.push(e.p.photo);
			K.rr(g, x + 1, y + 1, cw - 2, 84, 26); g.fillStyle = 'rgba(18,24,42,.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.12)'; g.stroke();
			K.face(g, e.p, x + 44, y + 43, 31);
			g.textAlign = 'left'; g.font = K.font(20, 700); g.fillStyle = '#dfe6f5';
			for (len = 14, text = K.short(e.name, len); len > 2 && g.measureText(text).width > cw - 236; len--) text = K.short(e.name, len - 1);
			g.fillText(text, x + 86, y + 28);
			g.font = K.font(27, 800); g.fillStyle = '#ffe066'; g.fillText('+' + fmt(e.payout), x + 86, y + 58);
			paintSymbol(g, e.sym, x + cw - 140, y + 19, 48);
			g.font = K.font(26, 900); g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.fillText(e.mult + 'x', x + cw - 20, y + 44);
		}
		winDirty = false;
	}
	// The machine is drawn in its own units, with (0, 0) at its top left corner.
	function drawReels(ctx) {
		var mx = 0, my = 0, r, reel, i, base, y, fast, won = cur && cur.shown && cur.s.mult, e, sc;
		ctx.fillStyle = '#f1f3f5'; ctx.fillRect(mx + 50, my + 206, 620, 350);
		for (r = 0; r < 3; r++) {
			reel = reels[r]; base = Math.floor(reel.off); fast = reel.mode === 'spin' && reel.v > 12;
			for (i = base - 1; i <= base + 2; i++) {
				y = my + RY + (reel.off - i) * PITCH;
				if (fast) put(ctx, smear(at(reel, i)), mx + RX[r], y - 40, 1);
				else if (won && i === Math.round(reel.off)) {
					// The three that paid throb on the line.
					e = cur.t - cur.at; sc = K.calm ? 1 : 1 + 0.09 * Math.abs(Math.sin(e * 7)) * K.clamp(2 - e, 0, 1);
					put(ctx, symbol(at(reel, i)), mx + RX[r], y, sc);
				} else put(ctx, symbol(at(reel, i)), mx + RX[r], y, 1);
			}
		}
		// A spin that paid nothing dims for a moment.
		if (cur && cur.shown && !cur.s.mult) { ctx.fillStyle = 'rgba(10,12,30,' + (0.42 * K.clamp((cur.t - cur.at) * 8, 0, 1)).toFixed(3) + ')'; ctx.fillRect(mx + 50, my + 206, 620, 350); }
	}
	function drawMachine(ctx) {
		var mx = 0, my = 0, n, on, e, pull, by, won = cur && cur.shown && cur.s.mult, tease = cur && !cur.shown && cur.tease && reels[1].mode === 'idle' && reels[0].mode === 'idle', rate, x, y, w, a, i, left, text;
		// The lever dips as a spin starts and springs back.
		pull = lever < 0.14 ? lever / 0.14 : lever < 0.7 ? 1 - K.elastic((lever - 0.14) / 0.56) : 0; by = my + 250 + pull * 190;
		put(ctx, body(), mx + 360, my + 430, 1);
		ctx.lineCap = 'round'; ctx.lineWidth = 17; ctx.strokeStyle = 'rgba(10,14,24,.92)'; ctx.beginPath(); ctx.moveTo(mx + 728, my + 470); ctx.lineTo(mx + 778, by); ctx.stroke();
		ctx.lineWidth = 9; ctx.strokeStyle = '#ced4da'; ctx.stroke(); ctx.lineCap = 'butt';
		put(ctx, socket(), mx + 726, my + 470, 1);
		put(ctx, knob(), mx + 778, by, 1);
		// The lights run round the sign, and flash when the line pays or two reels match.
		rate = K.calm ? 2 : won ? 9 : tease ? 12 : cur ? 6 : 2.5; e = Math.floor(clock * rate);
		for (n = 0; n < BULBS.length; n++) {
			on = won || tease ? (n + e) % 2 === 0 : (n + e) % 4 === 0;
			put(ctx, bulb(on), mx + BULBS[n][0], my + BULBS[n][1], 1);
		}
		if (won || tease) {
			a = 0.55 + 0.45 * Math.sin(clock * 12);
			ctx.globalAlpha = K.calm ? 0.8 : a; ctx.lineWidth = 8; ctx.strokeStyle = '#fff3bf';
			K.rr(ctx, mx + (won ? 48 : 50), my + RY - 82, won ? 624 : 408, 164, 18); ctx.stroke(); ctx.globalAlpha = 1;
		}
		// The sign: who is spinning and what they staked, or an invitation.
		if (cur) {
			e = cur.t * cur.sp; a = cur.shown && !cur.s.mult ? 0.5 : 1; y = cur.shown && !cur.s.mult ? Math.min(8, (cur.t - cur.at) * 60) : 0;
			ctx.globalAlpha = a;
			if (e < 0.3) { w = 52 * K.back(e / 0.3); K.face(ctx, cur.p, mx + 116, my + 97, Math.max(4, w)); } else K.face(ctx, cur.p, mx + 116, my + 97 + y, 52);
			K.label(ctx, K.short(cur.s.name, 14), mx + 186, my + 72, 31, '#ffffff', 'left');
			put(ctx, coin(), mx + 204, my + 121, 1); K.label(ctx, fmt(cur.s.stake), mx + 230, my + 122, 31, '#ffe066', 'left');
			ctx.globalAlpha = 1;
			if (won) { e = cur.t - cur.at; text = cur.s.mult + 'x'; K.text(ctx, text, mx + 590, my + 97, Math.max(8, 60 * K.back(e / 0.25)), '#ffe066'); }
		} else if (!closed) K.bubble(ctx, mx + 360, my + 166, 0.92, clock);
		else if (S) put(ctx, lock(), mx + 360, my + 97, 1);
		// The display: the payout as it is counted, or the table one line at a time.
		x = mx + 360; y = my + 644;
		if (won) {
			e = cur.t - cur.at; n = Math.round(cur.s.payout * K.out(e / 0.6));
			put(ctx, coin(), x - 150, y, 1);
			K.text(ctx, '+' + fmt(n), x + 16, y + 2, 62, '#ffe066');
		} else if (cur) {
			for (n = 0; n < 3; n++) { ctx.beginPath(); ctx.arc(x + (n - 1) * 44, y, 9, 0, 6.2832); ctx.fillStyle = (Math.floor(clock * 6) % 3 === n) && !cur.shown ? '#ffe066' : 'rgba(255,255,255,.16)'; ctx.fill(); }
		} else if (!closed) {
			i = Math.floor(idleT / 2.4) % 6; e = idleT % 2.4; ctx.globalAlpha = K.clamp(e * 4, 0, 1) * K.clamp((2.4 - e) * 4, 0, 1);
			for (n = 0; n < 3; n++) put(ctx, mini(i), x - 150 + n * 70, y, 1);
			K.label(ctx, PAY[i] + 'x', x + 130, y + 2, 46, '#ffe066');
			ctx.globalAlpha = 1;
		}
		// The tray: whoever is waiting for the machine, or what to type to play.
		y = my + 774;
		if (queue.length) {
			left = Math.min(queue.length, 7); x = mx + 360 - (left - 1) * 32 - (queue.length > 7 ? 30 : 0);
			for (n = 0; n < left; n++) K.face(ctx, queue[n].p, x + n * 64, y, 27);
			if (queue.length > 7) K.label(ctx, '+' + (queue.length - 7), x + left * 64 + 6, y + 1, 28, '#dfe6f5');
		} else if (!closed) put(ctx, hintChip(), mx + 360, y, 1);
	}
	function drawBig(ctx) {
		var s = cur.s, m = s.mult, e = cur.t - cur.at - 0.55, x = 360, y = RY, sc, a;
		if (e < 0) return;
		// For the two biggest wins the winner is held up in front of the machine.
		a = K.clamp((cur.hold - 0.55 - e) * 5, 0, 1); sc = e < 0.3 ? Math.max(0.05, K.back(e / 0.3)) : 1;
		ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.globalAlpha = a;
		K.panel(ctx, -290, -176, 580, 352, 40, 'rgba(10,13,26,.95)');
		ctx.save(); ctx.translate(0, -62); if (!K.calm) ctx.rotate(clock * 0.5); ctx.drawImage(rays(), -190, -190, 380, 380); ctx.restore();
		K.bigFace(ctx, cur.p, 0, -62, 78); K.crown(ctx, 0, -130, 34);
		K.label(ctx, K.short(s.name, 16), 0, 44, 30, '#ffffff');
		K.text(ctx, '+' + fmt(s.payout), 0, 106, 70, '#ffe066');
		K.text(ctx, m + 'x', 212, -120, 50, '#ffffff');
		ctx.restore(); ctx.globalAlpha = 1;
	}
	function machineUnits(ctx) {
		ctx.save(); ctx.translate(L.m.x, L.m.y); ctx.scale(L.ms, L.ms);
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
	}
	function draw() {
		var ctx = K.begin(st, box), n, m = cur && cur.shown ? cur.s.mult : 0, e, a, size, i, w;
		// The points kit fades the page out while the machine is switched off; nothing is drawn behind the curtain.
		if (P.hidden()) return;
		ctx.translate(0, Math.max(0, slide));
		MB = ctx.getTransform ? ctx.getTransform() : null;
		if (MB && Math.abs(MB.a - ps) > 1e-6) MB = null;
		machineUnits(ctx);
		// Light pours out from behind the machine on a win of 10x or more.
		if (m >= 10) {
			e = cur.t - cur.at; a = K.clamp(e * 4, 0, 1) * K.clamp((cur.hold - e) * 3, 0, 1); size = m >= 50 ? 1700 : m >= 25 ? 1400 : 1150;
			ctx.save(); ctx.translate(360, 430); if (!K.calm) ctx.rotate(clock * 0.35); ctx.globalAlpha = a; ctx.drawImage(rays(), -size / 2, -size / 2, size, size); ctx.restore(); ctx.globalAlpha = 1;
		}
		drawReels(ctx);
		drawMachine(ctx);
		ctx.restore();
		if (!payLayer) paintPay();
		corner(ctx, payLayer, L.pay.x, L.pay.y, L.pay.w, L.pay.h);
		// The line of the table that just paid.
		if (m) {
			i = cur.s.reels[0]; n = L.wide ? 1 : 3; w = L.pay.w / n;
			ctx.globalAlpha = K.calm ? 0.9 : 0.55 + 0.45 * Math.sin(clock * 12); ctx.lineWidth = 5; ctx.strokeStyle = '#ffe066';
			K.rr(ctx, L.pay.x + (i % n) * w + 8, L.pay.y + (L.wide ? 17 : 9) + Math.floor(i / n) * 76 + 3, w - 16, 70, 18); ctx.stroke(); ctx.globalAlpha = 1;
		}
		for (n = 0; n < winFaces.length && !winDirty; n++) if (winFaces[n] !== recent[n].p.photo) winDirty = true;
		if (winDirty || !winLayer) paintWins();
		if (recent.length) corner(ctx, winLayer, L.win.x, L.win.y, L.win.w, L.win.h);
		if (flashT < 0.5 && recent.length) { ctx.globalAlpha = (0.5 - flashT) * 1.4; K.rr(ctx, L.win.x, L.win.y, L.wide ? L.win.w : (L.win.w - 16) / 2, 86, 26); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.globalAlpha = 1; }
		for (n = 0; n < coins.length; n++) stamp(ctx, coin(), coins[n].x, coins[n].y);
		if (m >= 25) { machineUnits(ctx); drawBig(ctx); ctx.restore(); }
		K.fx.draw(ctx);
	}

	// ---- Demo: spins that play themselves, fed to the page exactly as the host would send them ----
	if (P.demo) (function () {
		var n = 0, spins = [], staked = 0, paid = 0, next = 1.2;
		function send() { P.feed({ giveawayId: 'slots', roundId: 'demo', epoch: 'demo', revision: n, status: 'open', count: n, config: { kind: 'slots', title: 'Slots', ticketCost: 1, maxTickets: 100, rtp: 95 }, game: { spins: spins.slice(), staked: staked, paid: paid } }); }
		function roll() {
			var x = Math.random() * 100, m = n === 2 ? 5 : n === 5 ? 10 : n === 9 ? 50 : x < 1.2 ? 50 : x < 3.5 ? 25 : x < 8 ? 10 : x < 16 ? 5 : x < 27 ? 3 : x < 44 ? 2 : 0, sym = PAY.indexOf(m), a, b, c, stake = K.pick([5, 10, 10, 10, 20, 25, 50, 100]);
			if (sym >= 0) a = b = c = sym;
			else { a = Math.floor(Math.random() * 6); b = Math.random() < 0.3 ? a : Math.floor(Math.random() * 6); c = Math.floor(Math.random() * 6); if (a === b && b === c) c = (c + 1) % 6; }
			n++; staked += stake; paid += stake * m;
			spins.unshift({ n: n, id: 'demo' + n, name: K.pick(K.names), platform: 'demo', img: '', stake: stake, mult: m, payout: stake * m, reels: [a, b, c] });
			if (spins.length > 8) spins.length = 8;
		}
		K.every(function () {
			var k;
			if (clock < next) return;
			// Mostly one viewer at a time; now and then a few pile in at once.
			for (k = n > 3 && Math.random() < 0.16 ? 3 + Math.floor(Math.random() * 3) : 1; k > 0; k--) roll();
			next = clock + (queue.length > 2 ? 9 : K.rand(4.4, 7.5));
			send();
		}, 200, 260);
		send();
	})();

	window.SSNSlots = {
		state: function () {
			return {
				mode: cur ? (cur.shown ? (cur.s.mult ? 'win' : 'lose') : 'spin') : 'idle', n: cur ? cur.s.n : 0, mult: cur ? cur.s.mult : 0, speed: cur ? cur.sp : 1,
				queued: queue.map(function (s) { return s.n; }), last: lastN, played: played, lastPlayed: lastPlayed, round: round, closed: closed,
				reels: [centre(0), centre(1), centre(2)], moving: reels.filter(function (r) { return r.mode !== 'idle'; }).length,
				recent: recent.map(function (e) { return e.name + ' ' + e.payout; }), coins: coins.length
			};
		}
	};
	st.onresize();
	P.start('slots');
	K.loop(update, draw);
})();
