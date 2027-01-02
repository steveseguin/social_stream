/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Musical Chairs: chatters join with !join and walk round a ring of chairs while a record plays. When the record stops, any
// message from a player sits them on the nearest free chair. There are always fewer chairs than players, so whoever is left
// standing is out, and the last player with a seat wins. Typing while the music is still playing makes a player dizzy, and a
// dizzy player cannot sit for the first moment after the stop. Fills any window with its own wide and tall layouts.
(function () {
	'use strict';
	var K = window.SSNArcade, st = K.stage();
	var LOBBY = K.num('lobby', K.demo ? 5 : 20, 5, 120), MAX = Math.round(K.num('max', 24, 4, 30)), SIT = K.num('sit', K.demo ? 6 : 8, 3, 30), MUSIC = K.num('music', 0, 1, 30);
	var DIZZY = 1.2, DEAL = 0.9, OUTS = 2.8, REGROUP = 1.1, WON = K.demo ? 4.8 : 7, BEAT = 0.48, WALK = 118, HOP = 0.46;
	var WOOD = '#c98a4b', WOOD2 = '#9c6836', LEG = '#2b3350', LINE = 'rgba(10,14,24,.85)', NOTES = ['#ffd43b', '#f783ac', '#4dabf7', '#69db7c'];
	var CYCLE = ['w0', 'w1', 'w2', 'w1', 'w0', 'w-1', 'w-2', 'w-1'];
	// Each pose: how far the legs are apart, then the angle of the left and the right arm.
	var POSE = {
		'w-2': [-1, 0, 1], 'w-1': [-0.5, 0.25, 0.75], w0: [0, 0.5, 0.5], w1: [0.5, 0.75, 0.25], w2: [1, 1, 0],
		air: [0.7, -2.4, -2.4], sit: [0, 0.95, 0.95], sitUp: [0, -2.4, -2.4], shrug: [0, -1.75, -1.75], waveA: [0, 0.5, -2.1], waveB: [0, 0.5, -2.8]
	};
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: a design box per window shape. Players walk the outer ring, the chairs stand on the inner one. ----
	var L = { W: 1600, H: 900, cx: 800, cy: 505, rx: 615, ry: 258, ix: 455, iy: 160, f: 0.45, base: 1, rr: 120, chipY: 830, queueY: 874 };
	var box = { x: 0, y: 0, s: 1 }, rs = 1, cs = 1, M = null, outer = null, inner = null, PX = 0, PY = 0;
	// Points spaced evenly along an oval, so walkers keep their distance all the way round. Starts at the top, runs clockwise.
	function ring(a, b) {
		var N = 360, FINE = 1440, xs = [], ys = [], cum = [0], tab = { x: [], y: [], len: 0, n: N }, total = 0, j = 0, n, t, x, y, want, u;
		for (n = 0; n <= FINE; n++) {
			t = -1.5708 + n / FINE * 6.2832; x = Math.cos(t) * a; y = Math.sin(t) * b;
			if (n) { total += Math.sqrt((x - xs[n - 1]) * (x - xs[n - 1]) + (y - ys[n - 1]) * (y - ys[n - 1])); cum.push(total); }
			xs.push(x); ys.push(y);
		}
		for (n = 0; n <= N; n++) {
			want = total * n / N;
			while (j < FINE - 1 && cum[j + 1] < want) j++;
			u = cum[j + 1] > cum[j] ? (want - cum[j]) / (cum[j + 1] - cum[j]) : 0;
			tab.x.push(xs[j] + (xs[j + 1] - xs[j]) * u); tab.y.push(ys[j] + (ys[j + 1] - ys[j]) * u);
		}
		tab.len = total;
		return tab;
	}
	function at(tab, s) {
		var v = (s - Math.floor(s)) * tab.n, i = Math.min(tab.n - 1, Math.floor(v)), u = v - i;
		PX = L.cx + tab.x[i] + (tab.x[i + 1] - tab.x[i]) * u; PY = L.cy + tab.y[i] + (tab.y[i + 1] - tab.y[i]) * u;
	}
	// Fewer players are drawn larger, so the last few fill the ring as well as the first twenty did.
	function scaleFor(n) { return L.base * (n <= 6 ? 1.4 : n <= 12 ? 1.22 : n <= 18 ? 1.08 : n <= 24 ? 1 : n <= 32 ? 0.9 : 0.82); }
	st.onresize = function () {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.025, a = K.align, fit, s;
		if (wide) { L.W = 1600; L.H = 900; L.cx = 800; L.cy = 505; L.rx = 615; L.ry = 258; L.ix = 455; L.iy = 160; L.base = 1; L.rr = 120; L.chipY = 830; L.queueY = 876; }
		else { L.W = 1000; L.H = 1700; L.cx = 500; L.cy = 890; L.rx = 385; L.ry = 620; L.ix = 238; L.iy = 470; L.base = 1.12; L.rr = 132; L.chipY = 1590; L.queueY = 1664; }
		L.f = K.clamp(L.ry / L.rx, 0.45, 1);
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.93 : 0.96) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		rs = K.clamp(st.k * s, 0.25, 2);
		outer = ring(L.rx, L.ry); inner = ring(L.ix, L.iy);
		cs = scaleFor(count());
	};

	// ---- Sprites: every picture is painted once at the size it is shown, then copied to whole pixels ----
	function make(w, h, ax, ay, k, paint) {
		var c = document.createElement('canvas'), g;
		c.width = Math.max(1, Math.ceil(w * k)); c.height = Math.max(1, Math.ceil(h * k)); c.ax = ax * k; c.ay = ay * k;
		g = c.getContext('2d'); g.scale(k, k); g.translate(ax, ay); paint(g);
		return c;
	}
	function shared(key, w, h, ax, ay, k, paint) {
		var c = K.sprite(key + '@' + Math.round(k * 1000), w * k, h * k, function (g) { g.scale(k, k); g.translate(ax, ay); paint(g); });
		c.ax = ax * k; c.ay = ay * k;
		return c;
	}
	// Copies a sprite so that its anchor lands on a point. With M set the canvas is in plain pixels; otherwise in box units.
	function blit(ctx, c, x, y) {
		if (M) ctx.drawImage(c, Math.round(M.a * x + M.e - c.ax), Math.round(M.d * y + M.f - c.ay));
		else ctx.drawImage(c, x - c.ax / rs, y - c.ay / rs, c.width / rs, c.height / rs);
	}
	function limb(g, x0, y0, x1, y1, w, color) {
		g.lineCap = 'round';
		g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = w + 5; g.strokeStyle = LINE; g.stroke();
		g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = w; g.strokeStyle = color; g.stroke();
	}
	function body(color) {
		return K.sprite('mc:body:' + color, 144, 144, function (g) {
			var grad;
			g.scale(1.5, 1.5);
			K.rr(g, 14, 8, 68, 80, 30); g.fillStyle = color; g.fill();
			g.save(); K.rr(g, 14, 8, 68, 80, 30); g.clip();
			grad = g.createLinearGradient(14, 0, 82, 0); grad.addColorStop(0, 'rgba(255,255,255,.28)'); grad.addColorStop(0.45, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(0,0,30,.34)');
			g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
			grad = g.createLinearGradient(0, 50, 0, 90); grad.addColorStop(0, 'rgba(0,0,30,0)'); grad.addColorStop(1, 'rgba(0,0,30,.3)');
			g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
			g.restore();
			K.rr(g, 14, 8, 68, 80, 30); g.lineWidth = 5; g.strokeStyle = LINE; g.stroke();
		});
	}
	// One chatter in one pose, feet at the anchor: legs, arms, body, then their face on top.
	function paintPose(g, p, name, k) {
		var q = POSE[name], sw = q[0], sit = name === 'sit' || name === 'sitUp', by = sit ? -22 : 0, a;
		if (!sit && name !== 'air') K.shadow(g, 0, 2, 40, 10, 0.42);
		if (sit) { limb(g, -12, -46, -15, -17, 11, LEG); limb(g, 12, -46, 15, -17, 11, LEG); }
		else { limb(g, -11, -24, -11 + sw * 12, -2 - Math.max(0, sw) * 6, 11, LEG); limb(g, 11, -24, 11 - sw * 12, -2 - Math.max(0, -sw) * 6, 11, LEG); }
		a = 1.5708 + q[1]; limb(g, -24, -62 + by, -24 - Math.cos(a) * 24 - 4, -62 + by + Math.sin(a) * 24, 9, p.color);
		a = 1.5708 + q[2]; limb(g, 24, -62 + by, 24 + Math.cos(a) * 24 + 4, -62 + by + Math.sin(a) * 24, 9, p.color);
		g.drawImage(body(p.color), -30, -80 + by, 60, 60);
		if (k * 72 > 124) K.bigFace(g, p, 0, -104 + by, 36); else K.face(g, p, 0, -104 + by, 36);
	}
	function pose(pl, name) {
		var p = pl.p, k = rs * cs, c;
		if (pl.pk !== k || pl.photo !== p.photo) { pl.poses = {}; pl.pk = k; pl.photo = p.photo; }
		c = pl.poses[name];
		if (!c) c = pl.poses[name] = make(128, 182, 64, 168, k, function (g) { paintPose(g, p, name, k); });
		return c;
	}
	// A chatter's name at shown size, kept with their poses.
	function nameTag(pl) {
		var k = rs * cs, name = pl.name, size = 20, w;
		pose(pl, 'w0');
		if (!pl.poses.name) {
			// A wide name is set smaller, then shortened, so that it stays under its owner.
			st.ctx.font = K.font(20); w = st.ctx.measureText(name).width;
			if (w > 150) {
				size = Math.max(15, 20 * 150 / w);
				while (Array.from(name).length > 4 && st.ctx.measureText(name).width * size / 20 > 150) name = K.short(name, Array.from(name).length - 1);
				w = st.ctx.measureText(name).width * size / 20;
			}
			w = Math.ceil(w) + 18;
			pl.poses.name = make(w, 34, w / 2, 17, k, function (g) { K.text(g, name, 0, 1, size); });
		}
		return pl.poses.name;
	}
	// A red cross over the head of somebody left without a chair.
	function crossSprite() {
		return shared('mc:cross', 48, 48, 24, 24, rs * cs, function (g) {
			function shape(w, c) { g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(-11, -11); g.lineTo(11, 11); g.moveTo(11, -11); g.lineTo(-11, 11); g.stroke(); }
			shape(15, LINE); shape(8, '#ff6b6b');
		});
	}
	function chairSprite(color, lit) {
		return shared('mc:chair:' + color + (lit ? ':lit' : ''), 164, 172, 82, 152, rs * cs, function (g) {
			if (lit) K.glow(g, 0, -58, 80, '#ffd43b', 0.95);
			K.shadow(g, 0, 2, 44, 10, 0.42);
			limb(g, -19, -40, -20, -9, 6, WOOD2); limb(g, 19, -40, 20, -9, 6, WOOD2);
			K.rr(g, -30, -106, 60, 68, 15); g.fillStyle = WOOD; g.fill(); g.lineWidth = 4; g.strokeStyle = LINE; g.stroke();
			K.rr(g, -22, -98, 44, 46, 10); g.fillStyle = color; g.fill(); g.lineWidth = 3; g.stroke();
			K.rr(g, -17, -94, 34, 10, 5); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill();
			limb(g, -25, -28, -27, -3, 7, WOOD); limb(g, 25, -28, 27, -3, 7, WOOD);
			K.rr(g, -34, -46, 68, 20, 9); g.fillStyle = color; g.fill(); g.lineWidth = 4; g.strokeStyle = lit ? '#fff3bf' : LINE; g.stroke();
			K.rr(g, -27, -43, 54, 6, 3); g.fillStyle = 'rgba(255,255,255,.32)'; g.fill();
		});
	}
	// The record player in the middle, flattened to lie on the same floor as the ring.
	function recordSprite() {
		var r = L.rr, f = L.f;
		return shared('mc:record:' + r + ':' + Math.round(f * 100), r * 2 + 80, r * 2 * f + 90, r + 40, r * f + 34, rs, function (g) {
			var n;
			K.shadow(g, 0, 18, r + 36, (r + 36) * f * 0.92, 0.4);
			g.beginPath(); g.ellipse(0, 14, r + 18, (r + 18) * f, 0, 0, 6.2832); g.fillStyle = '#141a30'; g.fill(); g.lineWidth = 4; g.strokeStyle = LINE; g.stroke();
			g.beginPath(); g.ellipse(0, 3, r + 18, (r + 18) * f, 0, 0, 6.2832); g.fillStyle = '#3b4a7a'; g.fill(); g.stroke();
			g.beginPath(); g.ellipse(0, 0, r + 9, (r + 9) * f, 0, 0, 6.2832); g.fillStyle = '#2a3560'; g.fill();
			g.beginPath(); g.ellipse(0, 0, r, r * f, 0, 0, 6.2832); g.fillStyle = '#10131c'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.2)'; g.stroke();
			g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.07)';
			for (n = 0; n < 4; n++) { g.beginPath(); g.ellipse(0, 0, r * (0.48 + n * 0.12), r * (0.48 + n * 0.12) * f, 0, 0, 6.2832); g.stroke(); }
			g.beginPath(); g.ellipse(0, 0, r * 0.36, r * 0.36 * f, 0, 0, 6.2832); g.fillStyle = '#f783ac'; g.fill(); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
			g.beginPath(); g.ellipse(0, 0, r * 0.2, r * 0.2 * f, 0, 0, 6.2832); g.fillStyle = '#ffd6e4'; g.fill();
			g.beginPath(); g.ellipse(0, 0, 6, 6 * f, 0, 0, 6.2832); g.fillStyle = '#10131c'; g.fill();
		});
	}
	function noteSprite(color) {
		return shared('mc:note:' + color, 56, 68, 26, 40, rs * L.base, function (g) {
			function shape(w, c) {
				g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w;
				g.beginPath(); g.moveTo(6, 12); g.lineTo(6, -24); g.quadraticCurveTo(10, -12, 20, -10); g.stroke();
				g.save(); g.translate(-3, 14); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, 11 + (w - 5) / 2, 8 + (w - 5) / 2, 0, 0, 6.2832); g.fill(); g.restore();
			}
			shape(11, LINE); shape(5, color);
		});
	}
	function starSprite() { return shared('mc:star', 30, 30, 15, 15, rs * cs, function (g) { K.star(g, 0, 0, 10, '#ffd43b', 0.3); }); }
	// Two bars: the music has stopped.
	function pauseSprite() {
		return shared('mc:pause', 190, 190, 95, 95, rs * L.base, function (g) {
			var n, grad;
			K.glow(g, 0, 0, 92, '#ffd43b', 0.75);
			for (n = -1; n <= 1; n += 2) {
				K.rr(g, n * 26 - 17, -44, 34, 96, 12); g.fillStyle = '#9c6200'; g.fill();
				grad = g.createLinearGradient(0, -52, 0, 40); grad.addColorStop(0, '#fff3bf'); grad.addColorStop(1, '#ffb300');
				K.rr(g, n * 26 - 17, -52, 34, 96, 12); g.fillStyle = grad; g.fill(); g.lineWidth = 5; g.strokeStyle = LINE; g.stroke();
			}
		});
	}
	function rays() {
		return K.sprite('mc:rays', 512, 512, function (g) {
			var grad = g.createRadialGradient(256, 256, 30, 256, 256, 256), n;
			grad.addColorStop(0, 'rgba(255,224,102,.5)'); grad.addColorStop(1, 'rgba(255,224,102,0)');
			g.fillStyle = grad;
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 256, n * 0.5236, n * 0.5236 + 0.2618); g.closePath(); g.fill(); }
		});
	}
	function chip() { return shared('mc:chip:' + L.base, 240, 60, 120, 30, rs, function (g) { K.hint(g, '!join', 0, 0, 26 * L.base); }); }

	// ---- The game ----
	var players = [], byKey = {}, queue = [], queued = {}, chairs = [], chairSeq = 0, list = [], REC = { kind: 0, dy: 0 };
	var phase = 'lobby', phaseT = 0, clock = 0, round = 0, lobbyEnd = 0, musicLen = 0, musicStart = 0, stopEnd = 0, seated = 0, games = 0;
	var winner = null, winName = '', winSize = 32, winW = 0, everyone = [], outOrder = [], notes = [], script = [];
	var recent = [], few = true, spin = 0, spinRate = 0, arm = 0, pauseT = -9, flashT = -9, lastBeat = -1, nextConfetti = 0;

	function count() { for (var n = 0, c = 0; n < players.length; n++) if (!players[n].out) c++; return c; }
	function liveChairs() { for (var n = 0, c = 0; n < chairs.length; n++) if (!chairs[n].gone) c++; return c; }
	// A round always has fewer chairs than players: about a quarter of them go out each time.
	function chairsFor(n) { return n < 2 ? 3 : Math.max(1, n - Math.max(1, Math.round(n * 0.25))); }
	function toward(s, ts, rate, dt) { var d = ts - s; d -= Math.round(d); return s + d * (1 - Math.exp(-rate * dt)); }
	// The middle of the widest gap between things on a ring, for a newcomer to step into.
	function gap(items) {
		var sorted = items.map(function (o) { return o.s - Math.floor(o.s); }).sort(function (a, b) { return a - b; }), best = 0, start = 0.5, n, d;
		if (!sorted.length) return 0.5;
		for (n = 0; n < sorted.length; n++) { d = (n + 1 < sorted.length ? sorted[n + 1] : sorted[0] + 1) - sorted[n]; if (d > best) { best = d; start = sorted[n]; } }
		return start + best / 2;
	}
	// Spreads things evenly round their ring, keeping the order they are in.
	function spread(items) {
		var n;
		items.sort(function (a, b) { return (a.s - Math.floor(a.s)) - (b.s - Math.floor(b.s)); });
		for (n = 0; n < items.length; n++) items[n].ts = (items[0].s - Math.floor(items[0].s)) + n / items.length;
	}
	function setChairs(want) {
		var live = chairs.filter(function (c) { return !c.gone; }), had = live.length, drop = had - want, n, c;
		spread(live);
		// Chairs are taken away evenly from round the ring, not all from one side.
		for (n = drop - 1; n >= 0; n--) { c = live.splice(Math.floor((n + 0.5) * had / drop), 1)[0]; c.gone = clock; c.taken = null; }
		while (live.length < want) {
			c = { kind: 2, s: live.length ? gap(live) : 0.25, ts: 0, x: 0, y: 0, dy: 0, color: K.colors[chairSeq++ % K.colors.length], taken: null, born: clock, gone: 0 };
			chairs.push(c); live.push(c);
		}
		spread(live);
	}
	function retarget() { spread(players.filter(function (pl) { return !pl.out; })); }
	function enter(p, delay) {
		var pl = { kind: 1, p: p, name: K.short(p.name, 12), s: gap(players.filter(function (o) { return !o.out; })), ts: 0, x: 0, y: 0, dy: 0, ox: 0, oy: 0, a: 0, state: 'enter', t: -(delay || 0), chair: null, fx: 0, fy: 0, dizzy: false, dizzyUntil: 0, sat: false, out: false, again: false, wob: 0, shown: -9, odd: players.length % 2, seed: Math.random() * 6.2832, poses: {}, pk: 0, photo: null };
		players.push(pl); byKey[p.key] = pl;
		retarget();
		cs = scaleFor(count());
		setChairs(chairsFor(count()));
		if (count() >= 2 && !lobbyEnd) lobbyEnd = clock + LOBBY;
		return pl;
	}
	function later(delay, name, text) { script.push({ at: clock + delay, name: name, text: text }); }
	function demoLobby() {
		var want = Math.min(MAX, K.names.length), have = {}, n;
		if (!K.demo) return;
		for (n = 0; n < players.length; n++) have[players[n].p.name] = true;
		for (n = 0; n < want; n++) if (!have[K.names[n]]) later(K.rand(0.2, LOBBY * 0.6), K.names[n], '!join');
	}
	function toLobby() {
		var keep = players.filter(function (pl) { return pl.sat || pl.again; }), n, p;
		players = []; byKey = {}; recent = []; lobbyEnd = 0; winner = null; round = 0; seated = 0;
		for (n = 0; n < chairs.length; n++) chairs[n].taken = null;
		phase = 'lobby'; phaseT = 0;
		for (n = 0; n < keep.length && players.length < MAX; n++) enter(keep[n].p, n * 0.05);
		while (queue.length && players.length < MAX) { p = queue.shift(); delete queued[p.key]; if (!byKey[p.key]) enter(p, players.length * 0.05); }
		cs = scaleFor(count()); setChairs(chairsFor(count()));
		demoLobby();
	}
	function startGame() {
		var n;
		everyone = [];
		for (n = 0; n < players.length; n++) { players[n].sat = false; players[n].again = false; everyone.push(players[n].p); }
		outOrder = []; round = 0; games++;
		phase = 'deal'; phaseT = 0;
		setChairs(chairsFor(count()));
	}
	function startMusic() {
		if (window.SSNSound) SSNSound.music(true);
		var n, pl;
		round++; phase = 'music'; phaseT = 0; musicStart = clock; musicLen = MUSIC || K.rand(4, 9); seated = 0; lastBeat = -1;
		for (n = 0; n < chairs.length; n++) chairs[n].taken = null;
		for (n = 0; n < players.length; n++) {
			pl = players[n];
			if (pl.out) continue;
			pl.state = 'walk'; pl.t = 0; pl.chair = null; pl.dizzy = false;
			// Demo: now and then somebody cannot keep quiet while the music plays.
			if (K.demo && Math.random() < 0.08) later(K.rand(0.4, Math.max(0.5, musicLen - 0.4)), pl.p.name, 'la la la');
		}
	}
	function stopMusic() {
		if (window.SSNSound) SSNSound.music(false);
		var n, pl, o, slow;
		phase = 'stop'; phaseT = 0; stopEnd = clock + SIT; pauseT = clock; flashT = clock;
		K.shake(st, 8);
		for (n = 0; n < notes.length; n++) { o = notes[n]; o.fall = true; o.vy = K.rand(-120, 40); o.life = Math.min(o.life, 0.7); }
		for (n = 0; n < players.length; n++) {
			pl = players[n];
			if (pl.out) continue;
			pl.state = 'wait'; pl.t = 0;
			if (pl.dizzy) pl.dizzyUntil = clock + DIZZY;
			// Demo: most go for a chair at once, some dither, a few are not paying attention.
			if (K.demo) {
				slow = Math.random();
				if (slow > 0.1) later((pl.dizzy ? DIZZY : 0.25) + Math.pow(Math.random(), 1.7) * SIT * 0.75, pl.p.name, K.pick(['sit', 'mine!', 'me', 'go go go', 'chair']));
				if (pl.dizzy) later(K.rand(0.2, 0.9), pl.p.name, 'sit');
			}
		}
	}
	// Whose name to show in a crowd: the last few chatters something happened to.
	function named(pl) { pl.shown = clock; recent.push(pl); if (recent.length > 6) recent.shift(); }
	function seat(pl) {
		var best = null, far = 1e12, n, c, d;
		for (n = 0; n < chairs.length; n++) {
			c = chairs[n];
			if (c.gone || c.taken) continue;
			d = (c.x - pl.x) * (c.x - pl.x) + (c.y - pl.y) * (c.y - pl.y);
			if (d < far) { far = d; best = c; }
		}
		if (!best) return;
		best.taken = pl; pl.chair = best; pl.sat = true; pl.state = 'hop'; pl.t = 0; pl.fx = pl.x; pl.fy = pl.y; pl.dizzy = false; seated++; named(pl);
		// With every chair taken there is nothing left to wait for.
		if (seated >= liveChairs()) stopEnd = Math.min(stopEnd, clock + HOP + 0.5);
	}
	function closeRound() {
		var n, pl;
		phase = 'outs'; phaseT = 0;
		// Demo chat still on its way belongs to the round that just closed.
		script.length = 0;
		for (n = 0; n < players.length; n++) {
			pl = players[n];
			if (pl.out) continue;
			pl.dizzy = false;
			if (pl.chair) { if (pl.state === 'sit') { pl.state = 'cheer'; pl.t = 0; } continue; }
			pl.out = true; pl.state = 'shrug'; pl.t = 0; outOrder.push(pl); named(pl);
		}
	}
	function regroup() {
		var n, pl;
		phase = 'regroup'; phaseT = 0;
		for (n = 0; n < players.length; n++) {
			pl = players[n];
			if (pl.out) continue;
			pl.fx = pl.chair.x; pl.fy = pl.chair.y; pl.s = pl.chair.s; pl.chair.taken = null; pl.chair = null; pl.state = 'back'; pl.t = 0;
		}
		retarget();
		for (n = 0; n < players.length; n++) if (!players[n].out) players[n].s = players[n].ts;
		cs = scaleFor(count());
		setChairs(chairsFor(count()));
	}
	function win(pl) {
		if (window.SSNSound) SSNSound.cue("win");
		var ranked = [pl.p], n, w;
		phase = 'won'; phaseT = 0; winner = pl; pl.state = 'cheer'; pl.t = 0;
		// The last chair slides round to the front, under the winner's picture.
		pl.chair.ts = 0.5;
		for (n = outOrder.length - 1; n >= 0 && ranked.length < 3; n--) ranked.push(outOrder[n].p);
		K.awardRound(ranked, everyone);
		winName = K.short(pl.p.name, 16);
		st.ctx.font = K.font(44); w = st.ctx.measureText(winName).width;
		winSize = Math.min(34, 44 * 420 / Math.max(1, w)); winW = w * winSize / 44;
		K.fx.burst(L.cx, L.cy - 200 * L.base, null, 70, 780);
		nextConfetti = clock + 0.4;
	}

	K.onChat(function (msg) {
		var p = msg.player, pl = byKey[p.key], join = msg.cmd === 'join' && (msg.text.charAt(0) === '!' || msg.words.length === 1);
		if (pl && !pl.out) {
			if (phase === 'music') pl.dizzy = true;
			else if (phase === 'stop' && !pl.chair) {
				if (pl.dizzy && clock < pl.dizzyUntil) pl.wob = 1; else seat(pl);
			}
			return;
		}
		if (!join) return;
		// Somebody already out of this game is brought back for the next one.
		if (pl) { pl.again = true; return; }
		if (phase === 'lobby' && players.length < MAX) enter(p, 0);
		else if (!queued[p.key] && queue.length < 200) { queued[p.key] = true; queue.push(p); }
	});

	function bounce(t) {
		if (t < 0.3636) return 7.5625 * t * t;
		if (t < 0.7273) { t -= 0.5455; return 7.5625 * t * t + 0.75; }
		if (t < 0.9091) { t -= 0.8182; return 7.5625 * t * t + 0.9375; }
		t -= 0.9545; return 7.5625 * t * t + 0.984375;
	}
	function movePlayer(pl, dt, lap) {
		var e, d, dx, dy;
		pl.t += dt; pl.ox = 0; pl.oy = 0; pl.a = 1;
		if (pl.wob > 0) pl.wob = Math.max(0, pl.wob - dt * 2.5);
		if (pl.dizzy && phase !== 'music' && clock >= pl.dizzyUntil) pl.dizzy = false;
		if (pl.state === 'gone') return;
		if (pl.state === 'hop' || pl.state === 'back') {
			if (pl.state === 'back') at(outer, pl.s); else { PX = pl.chair.x; PY = pl.chair.y; }
			e = K.clamp(pl.t / HOP, 0, 1); d = K.ease(e);
			pl.x = K.lerp(pl.fx, PX, d); pl.y = K.lerp(pl.fy, PY, d); pl.oy = -Math.sin(e * 3.1416) * 74 * cs;
			if (e >= 1) {
				if (pl.state === 'hop') { pl.state = 'sit'; pl.t = 0; K.fx.spark(pl.x, pl.y - 40 * cs, '#fff3bf', 8, 300, 5, 0.4); }
				else { pl.state = 'stand'; pl.t = 0; }
			}
			return;
		}
		if (pl.state === 'sit' || pl.state === 'cheer') {
			pl.x = pl.chair.x; pl.y = pl.chair.y;
			pl.oy = pl.state === 'sit' ? -Math.abs(Math.sin(pl.t * 13)) * 9 * cs * Math.exp(-5 * pl.t) : -Math.abs(Math.sin(pl.t * 8)) * 7 * cs * Math.exp(-0.8 * pl.t);
			return;
		}
		if (pl.state === 'walk') { pl.s += lap; pl.ts += lap; }
		else pl.s = toward(pl.s, pl.ts, 5, dt);
		if (pl.state !== 'leave') { at(outer, pl.s); pl.x = PX; pl.y = PY; }
		if (pl.state === 'enter') {
			if (pl.t < 0) { pl.a = 0; return; }
			e = Math.min(1, pl.t / 0.6); pl.oy = -(1 - bounce(e)) * 300; pl.a = Math.min(1, pl.t / 0.15);
			if (e >= 1) { pl.state = 'stand'; pl.t = 0; }
		} else if (pl.state === 'walk') pl.oy = -Math.abs(Math.sin((clock - musicStart) / BEAT * 3.1416 + (pl.odd ? 1.5708 : 0))) * 5 * cs;
		else if (pl.state === 'stand' || pl.state === 'wait') pl.oy = -Math.abs(Math.sin(clock * 2.2 + pl.seed)) * 2.5 * cs;
		else if (pl.state === 'shrug') { pl.oy = Math.min(1, pl.t / 0.15) * 3 * cs; if (pl.t > 0.75) { pl.state = 'wave'; pl.t = 0; } }
		else if (pl.state === 'wave') { if (pl.t > 0.85) { pl.state = 'leave'; pl.t = 0; } }
		else if (pl.state === 'leave') {
			// Off they go, straight out from the middle.
			dx = pl.x - L.cx; dy = pl.y - L.cy; d = Math.sqrt(dx * dx + dy * dy) || 1;
			pl.x += dx / d * 170 * dt; pl.y += dy / d * 170 * dt;
			pl.oy = -Math.abs(Math.sin(pl.t * 9)) * 4 * cs; pl.a = K.clamp(1 - (pl.t - 0.3) / 0.8, 0, 1);
			if (pl.t > 1.1) { pl.state = 'gone'; pl.poses = {}; }
		}
		if (pl.dizzy || pl.wob > 0) pl.ox = Math.sin(clock * 14 + pl.seed) * (pl.dizzy ? 5 : 8 * pl.wob) * cs;
	}
	function update(dt) {
		var n, c, o, left, lap, beat;
		clock += dt; phaseT += dt;
		while (script.length > 400) script.shift();
		for (n = script.length - 1; n >= 0; n--) if (clock >= script[n].at) { o = script[n]; script.splice(n, 1); K.say(o.name, o.text); }
		if (phase === 'lobby') {
			if (count() < 2) lobbyEnd = 0;
			else if (lobbyEnd && clock >= lobbyEnd) startGame();
		} else if (phase === 'deal') { if (phaseT >= DEAL) startMusic(); }
		else if (phase === 'music') { if (phaseT >= musicLen) stopMusic(); }
		else if (phase === 'stop') { if (clock >= stopEnd) closeRound(); }
		else if (phase === 'outs') {
			if (phaseT >= OUTS) {
				left = count();
				if (!left) { K.awardRound([], everyone); toLobby(); }
				else if (left === 1) { for (n = 0; n < players.length; n++) if (!players[n].out) win(players[n]); }
				else regroup();
			}
		} else if (phase === 'regroup') { if (phaseT >= REGROUP) startMusic(); }
		else if (phase === 'won') {
			if (clock > nextConfetti && phaseT < WON - 1.6) { nextConfetti = clock + 0.45; K.fx.burst(L.cx + K.rand(-0.3, 0.3) * L.W, L.cy + K.rand(-0.4, 0.1) * L.H * 0.5, null, 18, 480); }
			if (phaseT >= WON) toLobby();
		}
		// The record: up to speed while the music plays, stopped dead when it stops.
		spinRate = phase === 'music' ? K.approach(spinRate, 3.4, 5, dt) : phase === 'stop' ? 0 : K.approach(spinRate, 0, 6, dt);
		spin += spinRate * dt;
		arm = K.approach(arm, phase === 'music' || phase === 'deal' || phase === 'regroup' ? 1 : 0, 9, dt);
		if (phase === 'music') {
			beat = Math.floor(phaseT / BEAT);
			if (beat !== lastBeat && notes.length < 14) {
				lastBeat = beat;
				notes.push({ x: L.cx + (beat % 2 ? 1 : -1) * K.rand(10, 46) * L.base, y: L.cy - L.rr * L.f * 0.4, vx: (beat % 2 ? 1 : -1) * K.rand(26, 60), vy: -K.rand(120, 165), seed: Math.random() * 6.2832, life: 1.7, max: 1.7, color: K.pick(NOTES), fall: false });
			}
		}
		for (n = notes.length - 1; n >= 0; n--) {
			o = notes[n]; o.life -= dt;
			if (o.fall) { o.vy += 1500 * dt; o.y += o.vy * dt; } else { o.y += o.vy * dt; o.x += (o.vx + Math.sin(clock * 4 + o.seed) * 40) * dt; }
			if (o.life <= 0) notes.splice(n, 1);
		}
		for (n = chairs.length - 1; n >= 0; n--) {
			c = chairs[n];
			if (c.gone && clock - c.gone > 0.35) { chairs.splice(n, 1); continue; }
			c.s = clock - c.born < 0.05 ? c.ts : toward(c.s, c.ts, 5, dt);
			at(inner, c.s); c.x = PX; c.y = PY;
		}
		lap = WALK / outer.len * dt;
		for (n = 0; n < players.length; n++) movePlayer(players[n], dt, lap);
		K.fx.update(dt);
	}

	// ---- Drawing ----
	function byDepth(a, b) { return a.dy - b.dy; }
	// A timer lying on the floor round the record: the lobby countdown, then the time left to find a chair.
	function floorRing(ctx, frac, color, alpha) {
		var r = L.rr + 38;
		ctx.save(); ctx.translate(L.cx, L.cy + 6); ctx.scale(1, L.f); ctx.globalAlpha = alpha;
		ctx.lineCap = 'round'; ctx.lineWidth = 15; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.strokeStyle = 'rgba(8,10,20,.6)'; ctx.stroke();
		if (frac > 0.002) { ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, r, -1.5708, -1.5708 + 6.2832 * K.clamp(frac, 0, 1)); ctx.strokeStyle = color; ctx.stroke(); }
		ctx.restore(); ctx.globalAlpha = 1;
	}
	function drawFloor(ctx) {
		var left, e, n, r;
		// Sound spreading out from the record on every beat.
		if (phase === 'music' && !K.calm && K.q > 0.65) {
			for (n = 0; n < 2; n++) {
				e = ((phaseT / BEAT + n * 0.5) % 1); r = L.rr + 24 + e * 150 * L.base;
				ctx.save(); ctx.translate(L.cx, L.cy + 6); ctx.scale(1, L.f); ctx.globalAlpha = (1 - e) * 0.3;
				ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.restore();
			}
			ctx.globalAlpha = 1;
		}
		if (phase === 'lobby' && lobbyEnd) floorRing(ctx, (lobbyEnd - clock) / LOBBY, '#ffffff', 1);
		else if (phase === 'stop') { left = stopEnd - clock; floorRing(ctx, left / SIT, left < 2 ? '#ff6b6b' : '#ffffff', Math.min(1, phaseT / 0.2)); }
		// The stop itself: a flash that runs out across the floor.
		e = (clock - flashT) / 0.5;
		if (e >= 0 && e < 1 && !K.calm) {
			ctx.save(); ctx.translate(L.cx, L.cy + 6); ctx.scale(1, L.f); ctx.globalAlpha = (1 - e) * 0.8;
			ctx.beginPath(); ctx.arc(0, 0, L.rr + K.out(e) * (L.ix + 60), 0, 6.2832); ctx.lineWidth = 16 * (1 - e) + 2; ctx.strokeStyle = '#fff3bf'; ctx.stroke(); ctx.restore();
			ctx.globalAlpha = 1;
		}
	}
	function drawRecord(ctx) {
		var r = L.rr, f = L.f, n, o, e, px, py, hx, hy, a;
		ctx.globalAlpha = 1;
		blit(ctx, recordSprite(), L.cx, L.cy);
		if (M) ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		// Light sliding round the vinyl and a mark on the label show it turning.
		ctx.save(); ctx.translate(L.cx, L.cy); ctx.scale(1, f);
		ctx.fillStyle = 'rgba(255,255,255,.11)'; ctx.beginPath();
		ctx.moveTo(0, 0); ctx.arc(0, 0, r - 3, spin, spin + 0.42); ctx.closePath();
		ctx.moveTo(0, 0); ctx.arc(0, 0, r - 3, spin + 3.1416, spin + 3.5616); ctx.closePath(); ctx.fill();
		ctx.beginPath(); ctx.arc(0, 0, r * 0.28, spin + 1, spin + 2.3); ctx.lineCap = 'round'; ctx.lineWidth = r * 0.06; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
		ctx.restore();
		// The arm swings onto the record to play and off it to stop.
		px = L.cx + (r + 4) * 0.92; py = L.cy - (r + 4) * f * 0.62;
		a = K.lerp(0.35, -0.5, K.ease(arm)); hx = px - Math.cos(a) * r * 0.62; hy = py + (Math.sin(a) * r * 0.62 + r * 0.5) * f;
		ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(hx, hy); ctx.lineWidth = 11; ctx.strokeStyle = LINE; ctx.stroke();
		ctx.lineWidth = 6; ctx.strokeStyle = '#dfe6f5'; ctx.stroke();
		ctx.beginPath(); ctx.arc(px, py, 10, 0, 6.2832); ctx.fillStyle = '#dfe6f5'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = LINE; ctx.stroke();
		ctx.beginPath(); ctx.arc(hx, hy, 8, 0, 6.2832); ctx.fillStyle = '#ff6b6b'; ctx.fill(); ctx.stroke();
		if (phase === 'lobby' && lobbyEnd) K.text(ctx, String(Math.max(0, Math.ceil(lobbyEnd - clock))), L.cx, L.cy - 4, 92 * L.base);
		// Two bars over the record while the music is stopped.
		e = clock - pauseT;
		if (phase === 'stop' && e < 0.3) { o = pauseSprite(); n = K.back(e / 0.3); ctx.drawImage(o, L.cx - o.width / rs * n / 2, L.cy - 18 * L.base - o.height / rs * n / 2, o.width / rs * n, o.height / rs * n); }
		if (M) ctx.setTransform(1, 0, 0, 1, 0, 0);
		if (phase === 'stop' && e >= 0.3) blit(ctx, pauseSprite(), L.cx, L.cy - 18 * L.base + Math.sin(clock * 3) * 4);
		for (n = 0; n < notes.length; n++) { o = notes[n]; ctx.globalAlpha = K.clamp(o.life / 0.45, 0, 1) * K.clamp((o.max - o.life) / 0.15, 0, 1); blit(ctx, noteSprite(o.color), o.x, o.y); }
		ctx.globalAlpha = 1;
	}
	function drawChair(ctx, c) {
		var lit = phase === 'stop' && !c.taken && !c.gone, age = clock - c.born, a = c.gone ? K.clamp(1 - (clock - c.gone) / 0.3, 0, 1) : K.clamp(age / 0.25, 0, 1);
		ctx.globalAlpha = a;
		blit(ctx, chairSprite(c.color, lit), c.x, c.y - (age < 0.5 ? (1 - bounce(Math.max(0, age) / 0.5)) * 70 * cs : 0) - (lit && !K.calm ? Math.abs(Math.sin(clock * 6 + c.s * 20)) * 5 * cs : 0));
	}
	function drawPlayer(ctx, pl) {
		var name = 'w0', n, a;
		if (pl.a <= 0) return;
		if (pl.state === 'walk') name = CYCLE[(Math.floor((clock - musicStart) / BEAT * 4) + (pl.odd ? 4 : 0)) & 7];
		else if (pl.state === 'leave') name = CYCLE[Math.floor(pl.t * 9) & 7];
		else if (pl.state === 'hop' || pl.state === 'back' || (pl.state === 'enter' && pl.oy < -4)) name = 'air';
		else if (pl.state === 'sit') name = 'sit';
		else if (pl.state === 'cheer') name = pl.t < 1.4 || pl === winner ? 'sitUp' : 'sit';
		else if (pl.state === 'shrug') name = 'shrug';
		else if (pl.state === 'wave') name = Math.floor(pl.t * 7) & 1 ? 'waveB' : 'waveA';
		ctx.globalAlpha = pl.a;
		blit(ctx, pose(pl, name), pl.x + pl.ox, pl.y + pl.oy);
		// Stars round the head of anybody who typed while the music was playing.
		if (pl.dizzy) for (n = 0; n < 3; n++) { a = clock * 5 + n * 2.0944; blit(ctx, starSprite(), pl.x + pl.ox + Math.cos(a) * 32 * cs, pl.y + pl.oy - 146 * cs + Math.sin(a) * 9 * cs); }
		if (pl.state === 'shrug' || pl.state === 'wave') {
			ctx.globalAlpha = pl.state === 'shrug' ? Math.min(1, pl.t / 0.12) : K.clamp(1 - pl.t / 0.5, 0, 1);
			blit(ctx, crossSprite(), pl.x, pl.y - (158 + (pl.state === 'shrug' ? K.back(pl.t / 0.25) * 8 : 8)) * cs);
		}
	}
	// With a dozen players or fewer every name is shown. In a crowd only the last few to sit down or go out are named, for a moment.
	function drawName(ctx, pl) {
		var age = clock - pl.shown, all = few, a;
		if (pl.state === 'gone' || pl.a <= 0 || pl === winner || ((!all || pl.out) && (age > 2.6 || recent.indexOf(pl) < 0))) return;
		a = pl.a * (all && !pl.out ? 1 : K.clamp(2.6 - age, 0, 1));
		if (pl.state === 'enter') a *= K.clamp(pl.t / 0.5, 0, 1);
		if (a <= 0) return;
		ctx.globalAlpha = a;
		blit(ctx, nameTag(pl), pl.x, pl.y + 17 * cs);
	}
	// Chatters waiting for the next game, in a row along the bottom.
	function drawQueue(ctx) {
		var shown = Math.min(queue.length, 14), n, x;
		for (n = 0; n < shown; n++) { x = L.cx + (n - (shown - 1) / 2) * 42 - (queue.length > shown ? 24 : 0); K.face(ctx, queue[n], x, L.queueY, 18); }
		if (queue.length > shown) K.label(ctx, '+' + (queue.length - shown), L.cx + shown * 21, L.queueY, 24, '#ffe066', 'left');
	}
	function drawWinner(ctx) {
		var cx = L.cx, cy = L.cy - 238 * L.base, r = 96 * L.base, t = phaseT - 0.25, fade = 1 - K.ease((phaseT - WON + 0.45) / 0.45), e;
		if (!winner || t <= 0) return;
		e = K.clamp(t / 0.6, 0, 1);
		ctx.globalAlpha = K.clamp((t - 0.3) / 0.4, 0, 1) * fade;
		ctx.save(); ctx.translate(cx, cy); ctx.rotate(clock * 0.3); ctx.drawImage(rays(), -r * 2.9, -r * 2.9, r * 5.8, r * 5.8); ctx.restore();
		K.glow(ctx, cx, cy, r * 1.9, '#ffd43b', 0.5, true);
		ctx.globalAlpha = Math.min(1, e * 4) * fade;
		K.bigFace(ctx, winner.p, cx, cy - (1 - bounce(e)) * 320, r);
		if (t > 0.6) K.crown(ctx, cx, cy - r + 18 * L.base, 52 * L.base * K.back((t - 0.6) / 0.3));
		if (t > 0.5) {
			ctx.globalAlpha = K.clamp((t - 0.5) / 0.3, 0, 1) * fade;
			K.panel(ctx, cx - winW / 2 - 26, cy + r + 8, winW + 52, 54, 27, 'rgba(12,16,28,.95)');
			K.label(ctx, winName, cx, cy + r + 35, winSize);
		}
		ctx.globalAlpha = 1;
	}
	function draw() {
		var ctx = K.begin(st, box), n;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		drawFloor(ctx);
		list.length = 0; REC.dy = L.cy; list.push(REC);
		for (n = 0; n < chairs.length; n++) { chairs[n].dy = chairs[n].y; list.push(chairs[n]); }
		for (n = 0; n < players.length; n++) if (players[n].state !== 'gone') { players[n].dy = players[n].y + (players[n].chair ? 0.5 : 0); list.push(players[n]); }
		list.sort(byDepth);
		few = count() <= 12;
		if (M) ctx.setTransform(1, 0, 0, 1, 0, 0);
		for (n = 0; n < list.length; n++) { if (list[n].kind === 1) drawPlayer(ctx, list[n]); else if (list[n].kind === 2) drawChair(ctx, list[n]); else drawRecord(ctx); }
		for (n = 0; n < players.length; n++) drawName(ctx, players[n]);
		ctx.globalAlpha = 1;
		// The one thing to type, while there is still time to join.
		if (phase === 'lobby') blit(ctx, chip(), L.cx, L.chipY);
		if (M) ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		if (queue.length) drawQueue(ctx);
		if (phase === 'lobby' && count() < 2) K.bubble(ctx, L.cx, L.cy - L.rr * L.f - 18, 0.85 * L.base, clock);
		if (phase === 'won') drawWinner(ctx);
		K.fx.draw(ctx);
	}

	window.SSNMusicalChairs = {
		state: function () {
			var names = [], sat = [], gone = [], dizzy = 0, n, pl;
			for (n = 0; n < players.length; n++) {
				pl = players[n];
				if (pl.out) { gone.push(pl.p.name); continue; }
				names.push(pl.p.name);
				if (pl.chair) sat.push(pl.p.name);
				if (pl.dizzy) dizzy++;
			}
			return {
				phase: phase, round: round, players: names.length, names: names, chairs: liveChairs(), seated: sat.length, sat: sat, out: gone.length, gone: gone,
				queued: queue.length, dizzy: dizzy, winner: winner ? winner.p.name : null, games: games, max: MAX,
				left: phase === 'lobby' ? (lobbyEnd ? Math.max(0, lobbyEnd - clock) : 0) : phase === 'music' ? Math.max(0, musicLen - phaseT) : phase === 'stop' ? Math.max(0, stopEnd - clock) : 0
			};
		}
	};

	st.onresize();
	setChairs(chairsFor(0));
	demoLobby();
	K.loop(update, draw);
	K.start();
})();
