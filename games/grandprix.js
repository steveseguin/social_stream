/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Chat Grand Prix: one lap of a circuit that fills the scene. Every point a viewer earns is a burst of speed for their
// car, and the first to the points target takes the chequered flag. The streamer chooses what earns a point: a chat
// message, a message with an emote, the !boost command or a donation. The five leaders are listed on the ground inside
// the circuit; when the heat is won the podium takes their place, and the next heat is run on a different circuit.
// Only what moves is redrawn, and nothing at all while no car is moving, so a quiet chat costs nothing.
(function () {
	'use strict';
	var K = window.SSNArcade, LW = 1600, LH = 900, TW = 76, ANG = 48, MAXCARS = 20, MAXDRIVERS = 1000, GAP = 70, LANE = 19, BW = 380, ROW = 62;
	var metric = K.word('racemetric', 'chat'), goal = Math.round(K.num('racegoal', 25, 2, 1000)), cooldown = K.num('racecooldown', 2, 0, 600);
	var RESULT = K.demo ? 6 : 10, MEDAL = ['#ffd43b', '#dee2e6', '#f4a261'], TURN = Math.PI * 2;
	if (['chat', 'emotes', 'boost', 'donations'].indexOf(metric) < 0) metric = 'chat';
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// Each circuit: its corners [x, y, radius] in a 1600x900 frame, in the order they are driven. The lap starts halfway
	// along the straight from the last corner to the first. board: the middle of the open ground kept for the standings.
	// A tall window gets the same circuit turned on its side.
	var CIRCUITS = [
		{ v: [[250, 800, 120], [95, 520, 320], [180, 120, 110], [700, 100, 110], [860, 330, 80], [1090, 330, 80], [1150, 100, 80], [1420, 100, 110], [1505, 420, 320], [1380, 800, 120]], board: [470, 465] },
		{ v: [[1400, 100, 120], [1505, 400, 320], [1400, 800, 120], [980, 810, 90], [900, 610, 80], [640, 610, 80], [560, 810, 90], [200, 800, 120], [95, 450, 320], [200, 100, 120]], board: [770, 350] },
		{ v: [[1500, 760, 110], [1100, 810, 110], [880, 620, 90], [560, 810, 170], [160, 780, 110], [95, 300, 110], [420, 95, 110], [820, 240, 150], [1150, 95, 260], [1500, 140, 110]], board: [430, 500] }
	];
	var tall = false;
	var st = K.stage({ place: function (ww, wh) { tall = wh > ww; return K.fit({ W: ww, H: wh }, tall ? LH : LW, tall ? LW : LH, 'center', 0); } });
	var X = [], Y = [], TX = [], TY = [], N = 1, L = 1, SL = 1, kerbs = [], bx = 0, by = 0, trackArt = null, trackK = 0;
	var list = [], shown = [], top = [], byKey = Object.create(null), rankDirty = false, sequence = 0;
	var phase = 'race', heat = 1, winner = null, finishAt = 0, resultAt = 0, need = true, active = false;
	var o = { x: 0, y: 0, a: 0 }, free = [0, 0], placed = [], rects = [], full = true, boardDirty = true;
	function nowS() { return performance.now() / 1000; }

	// ---- The circuit: straights joined by round corners, then stepped out in equal lengths ----
	function build() {
		var c = CIRCUITS[(heat - 1) % CIRCUITS.length], n = c.v.length, raw = [], cum = [0], arcs = [], i, j, a, b, d, ux, uy, ul, vx, vy, vl, half, tan, cut, r, hx, hy, hl, cx, cy, a1, da, steps, from, m, seg, s, t;
		function corner(p) { return tall ? [p[1], p[0], p[2]] : p; }
		a = corner(c.v[n - 1]); b = corner(c.v[0]);
		raw.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
		for (i = 0; i < n; i++) {
			a = corner(c.v[(i + n - 1) % n]); b = corner(c.v[i]); d = corner(c.v[(i + 1) % n]);
			ux = a[0] - b[0]; uy = a[1] - b[1]; ul = Math.sqrt(ux * ux + uy * uy); ux /= ul; uy /= ul;
			vx = d[0] - b[0]; vy = d[1] - b[1]; vl = Math.sqrt(vx * vx + vy * vy); vx /= vl; vy /= vl;
			half = Math.acos(K.clamp(ux * vx + uy * vy, -1, 1)) / 2; tan = Math.tan(half);
			// A corner may use up to half of each straight it joins.
			cut = Math.min(b[2] / tan, ul / 2, vl / 2); r = cut * tan;
			hx = ux + vx; hy = uy + vy; hl = Math.sqrt(hx * hx + hy * hy) || 1;
			cx = b[0] + hx / hl * r / Math.sin(half); cy = b[1] + hy / hl * r / Math.sin(half);
			a1 = Math.atan2(b[1] + uy * cut - cy, b[0] + ux * cut - cx);
			da = Math.atan2(b[1] + vy * cut - cy, b[0] + vx * cut - cx) - a1;
			while (da > Math.PI) da -= TURN;
			while (da < -Math.PI) da += TURN;
			steps = Math.max(2, Math.ceil(Math.abs(da) * r / 3)); from = raw.length / 2;
			for (j = 0; j <= steps; j++) raw.push(cx + Math.cos(a1 + da * j / steps) * r, cy + Math.sin(a1 + da * j / steps) * r);
			if (Math.abs(da) > 0.75) arcs.push([from, raw.length / 2 - 1]);
		}
		m = raw.length / 2;
		for (i = 0; i < m; i++) { j = (i + 1) % m; ux = raw[j * 2] - raw[i * 2]; uy = raw[j * 2 + 1] - raw[i * 2 + 1]; cum.push(cum[i] + Math.sqrt(ux * ux + uy * uy)); }
		L = cum[m]; N = Math.round(L / 4); SL = L / N;
		X = []; Y = []; TX = []; TY = [];
		for (i = 0, seg = 0; i < N; i++) {
			s = i * SL;
			while (seg < m - 1 && cum[seg + 1] < s) seg++;
			t = (s - cum[seg]) / (cum[seg + 1] - cum[seg] || 1); j = (seg + 1) % m;
			X.push(K.lerp(raw[seg * 2], raw[j * 2], t)); Y.push(K.lerp(raw[seg * 2 + 1], raw[j * 2 + 1], t));
		}
		for (i = 0; i < N; i++) {
			ux = X[(i + 1) % N] - X[(i + N - 1) % N]; uy = Y[(i + 1) % N] - Y[(i + N - 1) % N]; ul = Math.sqrt(ux * ux + uy * uy) || 1;
			TX.push(ux / ul); TY.push(uy / ul);
		}
		kerbs = arcs.map(function (p) { return [Math.floor(cum[p[0]] / SL), Math.ceil(cum[p[1]] / SL)]; });
		bx = tall ? c.board[1] : c.board[0]; by = tall ? c.board[0] : c.board[1];
		trackArt = null;
	}
	// Where a distance round the lap is: s along the road, lat to one side of its middle. The answer is reused, so read it at once.
	function at(s, lat) {
		var f = (((s % L) + L) % L) / SL, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
		var tx = K.lerp(TX[i], TX[j], t), ty = K.lerp(TY[i], TY[j], t);
		o.x = K.lerp(X[i], X[j], t) - ty * lat; o.y = K.lerp(Y[i], Y[j], t) + tx * lat; o.a = Math.atan2(ty, tx);
		return o;
	}

	// ---- Art: painted once at the size it is shown, then copied to whole pixels ----
	function road(g, from, to) {
		var i;
		g.beginPath();
		if (from === undefined) { for (i = 0; i < N; i++) g.lineTo(X[i], Y[i]); g.closePath(); }
		else for (i = from; i <= to; i++) g.lineTo(X[i % N], Y[i % N]);
	}
	function track() {
		var k = st.k;
		if (trackArt && trackK === k && trackArt.width === st.canvas.width && trackArt.height === st.canvas.height) return trackArt;
		trackK = k;
		return (trackArt = K.layer(st.canvas.width, st.canvas.height, function (g) {
			var n, m, c = TW / 6, p;
			g.scale(k, k); g.lineJoin = 'round';
			road(g); g.lineWidth = TW + 30; g.strokeStyle = 'rgba(10,14,24,.45)'; g.stroke();
			road(g); g.lineWidth = TW + 9; g.strokeStyle = '#eef1f6'; g.stroke();
			// Red and white kerbs through every real corner.
			for (n = 0; n < kerbs.length; n++) {
				road(g, kerbs[n][0], kerbs[n][1]); g.lineWidth = TW + 22; g.strokeStyle = '#f8f9fa'; g.stroke();
				g.setLineDash([15, 15]); g.strokeStyle = '#f03e3e'; g.stroke(); g.setLineDash([]);
			}
			road(g); g.lineWidth = TW; g.strokeStyle = '#252b3d'; g.stroke();
			road(g); g.lineWidth = 3; g.setLineDash([18, 28]); g.strokeStyle = 'rgba(255,255,255,.2)'; g.stroke(); g.setLineDash([]);
			// The chequered line the lap starts and ends on.
			p = at(0, 0);
			g.translate(p.x, p.y); g.rotate(p.a);
			for (n = 0; n < 2; n++) for (m = 0; m < 6; m++) { g.fillStyle = (n + m) % 2 ? '#ffffff' : '#10141f'; g.fillRect(-c + n * c, -TW / 2 + m * c, c + 0.5, c + 0.5); }
		}));
	}
	function sprite(key, w, h, paint) { var k = st.k; return K.sprite('gp:' + key + '@' + Math.round(k * 1000), w * k, h * k, function (g) { g.scale(k, k); paint(g); }); }
	// A car seen from above, pointing one of ANG ways. Its driver's face is laid over the cockpit, always upright.
	function car(color, ai) {
		return sprite('car:' + color + ':' + ai, 96, 96, function (g) {
			var n;
			g.translate(48, 48); g.rotate(ai * TURN / ANG); g.lineJoin = 'round';
			g.fillStyle = '#10141f';
			for (n = 0; n < 4; n++) { K.rr(g, n < 2 ? 13 : -32, n % 2 ? 9 : -19, n < 2 ? 15 : 18, 10, 4); g.fill(); }
			g.strokeStyle = 'rgba(10,14,24,.9)'; g.lineWidth = 3; g.fillStyle = color;
			K.rr(g, 30, -17, 8, 34, 3); g.fill(); g.stroke();
			K.rr(g, -40, -15, 8, 30, 3); g.fill(); g.stroke();
			g.beginPath(); g.moveTo(-33, -9); g.lineTo(-10, -13); g.lineTo(10, -11); g.quadraticCurveTo(30, -7, 36, -3); g.lineTo(36, 3); g.quadraticCurveTo(30, 7, 10, 11); g.lineTo(-10, 13); g.lineTo(-33, 9); g.closePath();
			g.fill(); g.stroke();
			g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(10, -2.5, 22, 5);
			g.fillStyle = 'rgba(0,0,30,.3)'; K.rr(g, 30, -17, 8, 34, 3); g.fill(); K.rr(g, -40, -15, 8, 30, 3); g.fill();
		});
	}
	function faceOf(d) {
		var k = st.k, p = d.p;
		if (d.face && d.faceK === k && d.facePhoto === p.photo && d.faceP === p) return d.face;
		d.faceK = k; d.facePhoto = p.photo; d.faceP = p;
		return (d.face = K.layer(46 * k, 46 * k, function (g) {
			g.scale(k, k);
			g.beginPath(); g.arc(23, 23, 22, 0, 6.2832); g.fillStyle = 'rgba(10,14,24,.9)'; g.fill();
			K.face(g, p, 23, 23, 20.5);
		}));
	}
	function nameOf(d) {
		var k = st.k, text, w;
		if (d.tagArt && d.tagK === k && d.tagName === d.name) return d.tagArt;
		d.tagK = k; d.tagName = d.name; text = K.short(d.name, 12);
		st.ctx.font = K.font(18); w = st.ctx.measureText(text).width + 14;
		return (d.tagArt = K.layer(w * k, 30 * k, function (g) { g.scale(k, k); K.text(g, text, w / 2, 15, 18); }));
	}
	function badge(n) {
		return sprite('badge' + n, 28, 28, function (g) {
			g.beginPath(); g.arc(14, 14, 11.5, 0, 6.2832); g.fillStyle = MEDAL[n]; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(10,14,24,.9)'; g.stroke();
			K.text(g, String(n + 1), 14, 15, 16, '#10141f', 'center', false);
		});
	}
	// What to do, without words: a chat bubble, a smiling emote, a coin, or the one command to type.
	function hint(g, cx, cy, size) {
		var r = size / 2;
		if (metric === 'boost') { K.hint(g, '!boost', cx, cy, size * 0.56); return; }
		if (metric === 'chat') { K.bubble(g, cx, cy + r, size / 122, 0); return; }
		g.lineJoin = 'round'; g.lineWidth = Math.max(2, size * 0.07); g.strokeStyle = 'rgba(10,14,24,.9)';
		g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fillStyle = '#ffd43b'; g.fill(); g.stroke();
		if (metric === 'emotes') {
			g.fillStyle = '#10141f';
			g.beginPath(); g.arc(cx - r * 0.36, cy - r * 0.2, r * 0.14, 0, 6.2832); g.fill();
			g.beginPath(); g.arc(cx + r * 0.36, cy - r * 0.2, r * 0.14, 0, 6.2832); g.fill();
			g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy + r * 0.05, r * 0.55, 0.4, 2.74); g.stroke(); g.lineCap = 'butt';
		} else {
			g.beginPath(); g.arc(cx, cy, r * 0.74, 0, 6.2832); g.lineWidth = Math.max(1.5, size * 0.05); g.strokeStyle = '#e8a100'; g.stroke();
			K.star(g, cx, cy, r * 0.48, '#fff3bf');
		}
	}
	// The bar above the standings: what earns a point, and a chequered flag with the points it takes.
	function header() {
		return sprite('head:' + metric + ':' + goal, BW, 52, function (g) {
			var n, m, w, x;
			K.panel(g, 1, 1, BW - 2, 50, 25, 'rgba(12,16,28,.9)');
			hint(g, metric === 'boost' ? 66 : 38, 26, 34);
			g.font = K.font(28); w = g.measureText(String(goal)).width; x = BW - 24 - w - 38;
			g.fillStyle = '#dee2e6'; g.fillRect(x - 1.5, 11, 3, 31);
			for (n = 0; n < 3; n++) for (m = 0; m < 4; m++) { g.fillStyle = (n + m) % 2 ? '#10141f' : '#ffffff'; g.fillRect(x + 1.5 + m * 6.5, 11 + n * 6.5, 6.5, 6.5); }
			K.text(g, String(goal), BW - 24, 27, 28, '#ffffff', 'right', false);
		});
	}
	function more(count) { return sprite('more' + count, 120, 30, function (g) { K.text(g, '+' + count, 60, 15, 20, '#dfe6f5'); }); }
	function rowOf(d, rank) {
		var k = st.k, p = d.p, key = rank + '|' + d.points + '|' + d.name + '|' + k;
		if (d.row && d.rowKey === key && d.rowPhoto === p.photo && d.rowP === p) return d.row;
		d.rowKey = key; d.rowPhoto = p.photo; d.rowP = p;
		return (d.row = K.layer(BW * k, 56 * k, function (g) {
			var len, name;
			g.scale(k, k);
			K.panel(g, 1, 1, BW - 2, 54, 27, 'rgba(12,16,28,.9)');
			g.beginPath(); g.arc(29, 28, 16, 0, 6.2832); g.fillStyle = rank < 3 ? MEDAL[rank] : 'rgba(255,255,255,.14)'; g.fill();
			K.text(g, String(rank + 1), 29, 29, 21, rank < 3 ? '#10141f' : '#ffffff', 'center', false);
			K.face(g, p, 76, 28, 23);
			g.font = K.font(24); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
			for (len = 14, name = K.short(d.name, len); len > 2 && g.measureText(name).width > 178; len--) name = K.short(d.name, len - 1);
			g.fillText(name, 108, 20);
			K.bar(g, 108, 37, 178, 9, d.points / goal, d.color);
			K.text(g, String(d.points), BW - 20, 29, 30, '#ffe066', 'right', false);
		}));
	}

	// ---- The race ----
	function byScore(a, b) { return b.points - a.points || a.order - b.order; }
	function byPlace(a, b) { return b.pos - a.pos || a.order - b.order; }
	function rank() {
		var n, old = top;
		rankDirty = false; boardDirty = true;
		list.sort(byScore);
		for (n = 0; n < list.length; n++) list[n].rank = n;
		shown = list.slice(0, MAXCARS); top = list.slice(0, 5);
		for (n = 0; n < top.length; n++) if (old.indexOf(top[n]) < 0) top[n].rowY = (n + 0.6) * ROW;
	}
	// One car per viewer. A chat that is captured twice names the same viewer with and without a user ID, so a driver
	// answers to both; two viewers who share a display name but not a user ID stay apart.
	function driver(msg) {
		var p = msg.player, alias = msg.type + ':' + p.name.toLowerCase(), d = byKey[p.key], other;
		if (!d) { other = byKey[alias]; if (other && (p.key === alias || !other.idKey || other.idKey === p.key)) d = other; }
		if (!d) {
			if (list.length >= MAXDRIVERS) return null;
			d = { p: p, name: p.name, color: p.color, idKey: '', points: 0, order: 0, rank: list.length, last: -1e9, pos: -70, s: -70, back: 0, lane: list.length % 2, lat: list.length % 2 ? LANE : -LANE, show: 0, tag: 2.6, rowY: 0, x: 0, y: 0, seen: false };
			list.push(d);
		} else if (p !== d.p && p.photoUrl && !d.p.photoUrl) d.p = p;
		d.name = p.name;
		if (p.key !== alias) d.idKey = p.key;
		byKey[p.key] = d;
		if (!byKey[alias]) byKey[alias] = d;
		return d;
	}
	function finish(t) {
		var p = at(0, 0);
		if (rankDirty) rank();
		phase = 'result'; resultAt = t; winner.pos = L; full = true;
		K.fx.burst(p.x, p.y, null, 70, 560);
		if (window.SSNSound) SSNSound.cue("finish");
		K.awardRound(list.slice(0, 3).map(function (d) { return d.p; }), list.slice(0, 300).map(function (d) { return d.p; }));
	}
	function reset() {
		heat++; list = []; shown = []; top = []; byKey = Object.create(null); winner = null; sequence = 0; rankDirty = false;
		phase = 'race'; full = true;
		build();
	}
	// The heat moves on by the clock, so it does even where the page is not being drawn.
	function advance(t) {
		if (phase === 'finish' && t - finishAt > 3) finish(t);
		if (phase === 'result' && t - resultAt >= RESULT) reset();
	}
	K.onChat(function (msg) {
		var t = nowS(), paid = msg.donation || msg.amount > 0, hit, d;
		advance(t);
		if (phase !== 'race' || msg.private || msg.type === 'bot') return;
		if (metric === 'donations') hit = paid;
		// A follow or a raid is not a chat message. A paid message is.
		else if (msg.event && msg.event !== 'message' && !paid) hit = false;
		else hit = metric === 'boost' ? msg.lower === '!boost' : metric === 'emotes' ? msg.emote : !!msg.text || msg.emote;
		if (!hit) return;
		d = driver(msg);
		// One point at a time: a fast typist or a pasted wall of messages earns no more than anyone else.
		if (!d || (metric !== 'donations' && t - d.last < cooldown)) return;
		d.points++; d.last = t; d.order = ++sequence; rankDirty = need = true;
		if (d.seen && d.rank < MAXCARS) K.fx.spark(d.x, d.y, '#ffe9b0', 6, 230, 4, 0.45);
		if (d.points >= goal) { winner = d; phase = 'finish'; finishAt = t; }
	});

	function update(dt) {
		var t = nowS(), was = active, n, d, target, rem, v, slot0, slot1, lane, before;
		advance(t);
		if (rankDirty) rank();
		active = phase !== 'race';
		for (n = 0; n < list.length; n++) {
			d = list[n]; target = Math.min(d.points, goal) / goal * L; rem = target - d.pos;
			// A point is a dash that fades into a coast. The winner does not dawdle to the line.
			if (rem > 0.05) { v = K.clamp(rem * 1.6, 30, 640) * (d === winner ? 1.8 : 1); d.pos = Math.min(target, d.pos + v * dt); active = true; }
			else d.pos = target;
			if (d.tag > 0) { d.tag -= dt; active = true; }
		}
		// The cars on the road, leader first. Each takes the freer of two lanes and waits behind the car ahead in it, so
		// viewers level on points line up like a starting grid instead of sitting on top of each other.
		shown.sort(byPlace);
		free[0] = free[1] = Infinity;
		for (n = 0; n < shown.length; n++) {
			d = shown[n];
			slot0 = Math.min(d.pos, free[0] - GAP); slot1 = Math.min(d.pos, free[1] - GAP);
			lane = slot1 > slot0 + 6 ? 1 : slot0 > slot1 + 6 ? 0 : d.lane;
			d.lane = lane; free[lane] = lane ? slot1 : slot0;
			rem = d.pos - free[lane]; v = lane ? LANE : -LANE;
			// Close enough is made exact, so the last frame drawn is the one that stays true.
			if (Math.abs(d.back - rem) > 0.3) { d.back = K.approach(d.back, rem, 6, dt); active = true; } else d.back = rem;
			if (Math.abs(d.lat - v) > 0.2) { d.lat = K.approach(d.lat, v, 7, dt); active = true; } else d.lat = v;
			before = d.s; d.s = d.pos - d.back;
			// How fast the car is seen to move, which is what its streak follows.
			d.show = K.approach(d.show, Math.max(0, (d.s - before) / (dt || 0.016)), 14, dt);
			if (d.show > 100) active = true;
			if (d.face && d.facePhoto !== d.p.photo) need = true;
		}
		for (n = 0; n < top.length; n++) {
			d = top[n];
			if (Math.abs(d.rowY - n * ROW) > 0.3) { d.rowY = K.approach(d.rowY, n * ROW, 10, dt); active = boardDirty = true; }
			else if (d.rowY !== n * ROW) { d.rowY = n * ROW; need = boardDirty = true; }
			if (d.row && d.rowPhoto !== d.p.photo) need = boardDirty = true;
		}
		if (phase === 'finish' && winner.pos >= L - 0.5) finish(t);
		if (phase === 'result' && Math.random() < dt * 2.2) K.fx.burst(bx + K.rand(-170, 170), by - K.rand(20, 190), null, 14, 420);
		K.fx.update(dt);
		if (K.fx.bits.length || K.fx.sparks.length || K.fx.labels.length) active = true;
		if (was && !active) need = true;
	}

	// ---- Drawing ----
	// The circuit does not change during a heat, so only what moved is redrawn. The ground under each car, name, streak
	// and spark is put back from the painted circuit, then they are drawn where they are now. The standings are redrawn
	// when they change or when something has passed over them. A whole frame is painted only at a resize, while the
	// podium is up and when a heat starts.
	function put(ctx, c, x, y, fixed) {
		var px = Math.round(x * st.k - c.width / 2), py = Math.round(y * st.k - c.height / 2);
		ctx.drawImage(c, px, py);
		if (!fixed) rects.push(px, py, c.width, c.height);
	}
	function ground(ctx, art, x, y, w, h) {
		var x1 = Math.min(st.canvas.width, Math.ceil(x + w)), y1 = Math.min(st.canvas.height, Math.ceil(y + h));
		x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y));
		if (x1 <= x || y1 <= y) return;
		ctx.clearRect(x, y, x1 - x, y1 - y); ctx.drawImage(art, x, y, x1 - x, y1 - y, x, y, x1 - x, y1 - y);
	}
	// A name sits just off the road on the car's own side, or on the other side where that is taken or off the edge.
	function tag(ctx, d) {
		var c = nameOf(d), w = c.width / st.k, side = d.lat < 0 ? -1 : 1, off = 46 + Math.abs(d.nx) * w / 2 + Math.abs(d.ny) * 15, n, m, x, y, clear;
		for (n = 0; n < 2; n++, side = -side) {
			x = d.x + d.nx * (side * off - d.lat); y = d.y + d.ny * (side * off - d.lat);
			clear = x - w / 2 > 2 && x + w / 2 < st.W - 2 && y > 16 && y < st.H - 16;
			for (m = 0; clear && m < placed.length; m += 4) if (Math.abs(placed[m] - x) < (placed[m + 2] + w) / 2 + 4 && Math.abs(placed[m + 1] - y) < (placed[m + 3] + 30) / 2) clear = false;
			if (!clear) continue;
			placed.push(x, y, w, 30);
			ctx.globalAlpha = shown.length <= 6 ? 1 : K.clamp(d.tag * 3, 0, 1); put(ctx, c, x, y); ctx.globalAlpha = 1;
			return;
		}
	}
	function podium(ctx) {
		var t = nowS() - resultAt, e = K.back(t / 0.5), n, d, x, y;
		ctx.globalAlpha = Math.min(1, t * 4) * K.clamp((RESULT - t) * 3, 0, 1);
		K.glow(ctx, bx, by - 70, 200, '#ffd43b', 0.5);
		for (n = Math.min(2, list.length - 1); n >= 1; n--) {
			d = list[n]; x = bx + (n === 1 ? -112 : 112); y = by + 104 + (1 - K.back((t - 0.15 * n) / 0.5)) * 50;
			K.face(ctx, d.p, x, y, 40);
			ctx.beginPath(); ctx.arc(x - 30, y - 30, 15, 0, 6.2832); ctx.fillStyle = MEDAL[n]; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,24,.9)'; ctx.stroke();
			K.text(ctx, String(n + 1), x - 30, y - 29, 20, '#10141f', 'center', false);
			K.label(ctx, K.short(d.name, 10), x, y + 58, 20);
		}
		d = list[0];
		K.bigFace(ctx, d.p, bx, by - 70, 82 * e);
		K.crown(ctx, bx, by - 70 - 82 * e, 30 * e);
		K.label(ctx, K.short(d.name, 14), bx, by + 34, 34);
		ctx.globalAlpha = 1;
	}
	function draw() {
		var ctx = st.ctx, k = st.k, top0 = by - 181, bl = (bx - BW / 2 - 4) * k, br = (bx + BW / 2 + 4) * k, bt = (by - 186) * k, bb = (by + 222) * k;
		var art, n, d, p, j, len, ai, x0, y0, x1, y1, s;
		// Confetti and the podium go anywhere, so they get whole frames.
		var hasFullScreenEffects = phase === 'result' || K.fx.bits.length > 0 || K.fx.labels.length > 0;
		if (hasFullScreenEffects) full = true;
		// Nothing has moved since the last frame drawn: leave it standing.
		if (!full && !need && !active) return;
		need = false; art = track();
		ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
		if (full) {
			ctx.globalCompositeOperation = 'copy'; ctx.drawImage(art, 0, 0); ctx.globalCompositeOperation = 'source-over';
			boardDirty = phase !== 'result';
		} else {
			ctx.globalCompositeOperation = 'source-over';
			for (n = 0; n < rects.length; n += 4) {
				ground(ctx, art, rects[n] - 2, rects[n + 1] - 2, rects[n + 2] + 4, rects[n + 3] + 4);
				if (rects[n] - 2 < br && rects[n] + rects[n + 2] + 2 > bl && rects[n + 1] - 2 < bb && rects[n + 1] + rects[n + 3] + 2 > bt) boardDirty = true;
			}
			if (boardDirty) ground(ctx, art, bl, bt, br - bl, bb - bt);
		}
		rects.length = 0;
		if (boardDirty) {
			boardDirty = false;
			put(ctx, header(), bx, top0 + 26, true);
			for (n = 0; n < top.length; n++) put(ctx, rowOf(top[n], n), bx, top0 + 86 + top[n].rowY, true);
			if (list.length > shown.length) put(ctx, more(list.length - shown.length), bx, top0 + 58 + 5 * ROW + 10, true);
			if (!list.length) { ctx.setTransform(k, 0, 0, k, 0, 0); hint(ctx, bx, by + 34, metric === 'boost' ? 110 : 150); }
		}
		// A streak behind every car that is in the middle of a dash.
		ctx.setTransform(k, 0, 0, k, 0, 0);
		ctx.lineCap = 'round'; ctx.lineJoin = 'round';
		for (n = 0; n < shown.length; n++) {
			d = shown[n];
			if (d.show < 110) continue;
			len = Math.min(190, d.show * 0.45); x0 = y0 = 1e9; x1 = y1 = -1e9;
			ctx.beginPath();
			for (j = 0; j <= 6; j++) { p = at(d.s - 26 - len * j / 6, d.lat); ctx.lineTo(p.x, p.y); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
			ctx.globalAlpha = K.clamp((d.show - 110) / 110, 0, 1) * 0.85;
			ctx.lineWidth = 11; ctx.strokeStyle = d.color; ctx.stroke();
			ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
			rects.push((x0 - 8) * k, (y0 - 8) * k, (x1 - x0 + 16) * k, (y1 - y0 + 16) * k);
		}
		ctx.globalAlpha = 1; ctx.lineCap = 'butt';
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		for (n = shown.length - 1; n >= 0; n--) {
			d = shown[n]; p = at(d.s, d.lat);
			d.x = p.x; d.y = p.y; d.nx = -Math.sin(p.a); d.ny = Math.cos(p.a); d.seen = true;
			ai = ((Math.round(p.a / TURN * ANG) % ANG) + ANG) % ANG;
			if (d.ai !== ai || d.carK !== k) { d.ai = ai; d.carK = k; d.car = car(d.color, ai); }
			put(ctx, d.car, p.x, p.y);
			put(ctx, faceOf(d), p.x - Math.cos(p.a) * 3, p.y - Math.sin(p.a) * 3);
		}
		placed.length = 0;
		if (phase !== 'result') placed.push(bx, by + 18, BW + 8, 408);
		for (n = 0; n < shown.length; n++) {
			d = shown[n];
			if (d.rank < 3 && !(d === winner && phase === 'result')) put(ctx, badge(d.rank), d.x + 17, d.y - 18);
			// Names while the field is small, and for a moment when someone joins.
			if (shown.length <= 6 || d.tag > 0) tag(ctx, d);
		}
		ctx.setTransform(k, 0, 0, k, 0, 0);
		if (phase === 'result') {
			podium(ctx);
			K.crown(ctx, winner.x, winner.y - 22, 13);
		}
		if (K.fx.sparks.length) {
			x0 = y0 = 1e9; x1 = y1 = -1e9;
			for (n = 0; n < K.fx.sparks.length; n++) {
				s = K.fx.sparks[n];
				x0 = Math.min(x0, s.x, s.x - s.vx * 0.045); x1 = Math.max(x1, s.x, s.x - s.vx * 0.045);
				y0 = Math.min(y0, s.y, s.y - s.vy * 0.045); y1 = Math.max(y1, s.y, s.y - s.vy * 0.045);
			}
			rects.push((x0 - 8) * k, (y0 - 8) * k, (x1 - x0 + 16) * k, (y1 - y0 + 16) * k);
		}
		K.fx.draw(ctx);
		// Clear the last effect frame before returning to partial redraws.
		full = hasFullScreenEffects;
	}

	st.onresize = function () { build(); full = true; };
	st.onresize();

	// Demo chat: the preview opens part of the way through a heat, then a dozen viewers earn points at their own pace.
	if (K.demo) (function () {
		var names = K.names.slice(0, 12), flag = String.fromCodePoint(0x1F3C1);
		[0.6, 0.48, 0.4, 0.32, 0.26, 0.2, 0.14, 0.1, 0.06, 0.04].forEach(function (share, n) {
			var d = driver({ player: K.player('demo:' + names[n].toLowerCase(), names[n]), type: 'demo' });
			d.points = K.clamp(Math.round(goal * share), 1, goal - 1); d.order = ++sequence; d.pos = d.points / goal * L; d.tag = 0;
		});
		rankDirty = full = true;
		K.every(function () { if (phase === 'race') K.say(K.pick(names), metric === 'boost' ? '!boost' : metric === 'emotes' ? flag : 'go', metric === 'donations' ? { hasDonation: '$1' } : null); }, 70, 240);
	})();

	window.SSNGrandPrix = {
		state: function () {
			var points = {};
			if (rankDirty) rank();
			list.forEach(function (d) { points[d.name] = d.points; });
			return { phase: phase, heat: heat, circuit: (heat - 1) % CIRCUITS.length, goal: goal, metric: metric, cooldown: cooldown, drivers: list.length, cars: shown.length, leaders: top.map(function (d) { return d.name; }), points: points, winner: winner ? winner.name : null, drawing: active };
		}
	};
	K.loop(update, draw);
	K.start();
})();
