/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Snowball Fight: chat is split into two teams behind snow forts at either end of a strip along the bottom of the stream.
// Every message throws a snowball at the other fort; knock all of its blocks off to win the round. A snowball in the face
// puts a chatter out of action for a moment, a tip is a giant snowball, and a team with nobody on it is held by a snowman.
// Only the strip is drawn, so the rest of the stream stays clear. &skin=beach swaps the snow for sand and water balloons.
(function () {
	'use strict';
	var K = window.SSNArcade, SH = 320, GROUND = 276, B = 38, COLS = 3, ROWS = 4, G = 720;
	var st = K.stage({ place: function (ww, wh) { var h = K.clamp(wh * (wh > ww ? 0.22 : 0.42), 170, 640) * K.scale; return { x: 0, y: K.align.indexOf('top') >= 0 ? 0 : wh - h, w: ww, h: h, s: h / SH }; } });
	var SKINS = {
		snow: { block: '#f8fbff', shade: '#cfe2f5', line: 'rgba(22,34,58,.9)', puff: '#ffffff', ground: '#eef5fd', groundShade: '#d3e3f4', bot: '#ffffff', botShade: '#d3e3f4', nose: '#ff922b', hat: '', balloon: false },
		beach: { block: '#f3d38a', shade: '#d9ad55', line: 'rgba(70,46,12,.9)', puff: '#bfe3ff', ground: '#f6dfa4', groundShade: '#e0bd6c', bot: '#f3d38a', botShade: '#d9ad55', nose: '#ff8787', hat: '#4dabf7', balloon: true }
	};
	var SKIN = SKINS[K.word('skin', 'snow')] || SKINS.snow;
	var TEAM = [{ color: '#ff6b6b', dark: '#b8413f' }, { color: '#4dabf7', dark: '#2b6cb0' }];
	var fixedHp = K.num('hp', 0, 0, 2000), spread = K.num('spread', 1, 0.35, 1), command = K.word('command', '').replace(/^!/, '');
	var RESULT = K.demo ? 5 : 7, BUILD = 1.1;
	var sides = [0, 1].map(function (i) {
		return { i: i, dir: i ? -1 : 1, edge: 0, wallX: 0, cols: [], hp: 15, max: 15, build: 0, jolt: 0, roster: [], byKey: {}, size: 0, wins: 0, seen: {}, now: 0, prev: 1, botA: 0, hello: null, bot: { bot: true, x: 0, y: GROUND, stun: 0, throwT: 9, next: 3, hop: 0 } };
	});
	var team = {}, teamCount = 0, joined = 0, last = {}, lastCount = 0, scores = {}, scoreCount = 0;
	var balls = [], debris = [], puffs = [], marks = [], over = null, clock = 0, thrown = 0, CW = 200, perRow = 3, SLOTS = 5, inner = false, M = null;
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: everything is measured in from the two ends of the strip ----
	function total(s) { for (var n = 0, t = 0; n < COLS; n++) t += s.cols[n]; return t; }
	// Column 0 is the one facing the other team.
	function colX(s, c) { return s.wallX + s.dir * (COLS - 0.5 - c) * B; }
	function place(s, c) {
		var row = c.slot % 2, idx = Math.floor(c.slot / 2), sp = (CW - 24) / perRow;
		c.row = row; c.x = s.wallX - s.dir * (16 + sp * (idx + (row ? 1 : 0.5))); c.y = GROUND - (row ? 46 : 0);
	}
	st.onresize = function () {
		var W = st.W, inset, n, s, m;
		CW = K.clamp(W * 0.15, 118, 250); perRow = Math.max(2, Math.floor(CW / 54)); SLOTS = perRow * 2 - 1;
		inset = Math.max(14, Math.min(W * (1 - spread) / 2 + 14, (W - 2 * (CW + 12 + COLS * B) - 170) / 2));
		inner = inset > 40;
		for (n = 0; n < 2; n++) {
			s = sides[n]; s.edge = n ? W - inset : inset; s.wallX = s.edge + s.dir * (CW + 12);
			// A narrower strip has room for fewer people: the quietest step back.
			s.roster.sort(function (a, b) { return b.seen - a.seen; });
			while (s.roster.length > SLOTS) delete s.byKey[s.roster.pop().p.key];
			for (m = 0; m < s.roster.length; m++) { s.roster[m].slot = m; s.roster[m].art = null; place(s, s.roster[m]); }
			s.bot.x = s.wallX - s.dir * (CW * 0.45); s.bot.y = GROUND;
		}
	};

	// ---- Sprites: painted at the size they are shown, then copied to whole pixels ----
	function sprite(key, w, h, paint) { var k = st.k; return K.sprite('sb:' + key + '@' + Math.round(k * 1000), w * k, h * k, function (g) { g.scale(k, k); paint(g); }); }
	function stamp(ctx, c, x, y) {
		if (M) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * x + M.e - c.width / 2), Math.round(M.d * y + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, x - c.width / st.k / 2, y - c.height / st.k / 2, c.width / st.k, c.height / st.k);
	}
	function block(v) {
		return sprite('block' + v, B + 6, B + 6, function (g) {
			g.translate(3, 3);
			K.rr(g, 0, 0, B, B, 9); g.fillStyle = SKIN.block; g.fill();
			g.save(); K.rr(g, 0, 0, B, B, 9); g.clip();
			g.fillStyle = SKIN.shade; g.fillRect(0, B * 0.66, B, B * 0.34);
			g.fillStyle = 'rgba(255,255,255,.75)'; K.rr(g, 5, 4, B - 10, 5, 2.5); g.fill();
			if (v) { g.fillStyle = SKIN.shade; g.beginPath(); g.arc(B * 0.68, B * 0.42, 3, 0, 6.2832); g.fill(); g.beginPath(); g.arc(B * 0.3, B * 0.5, 2, 0, 6.2832); g.fill(); }
			g.restore();
			K.rr(g, 0, 0, B, B, 9); g.lineWidth = 3; g.strokeStyle = SKIN.line; g.stroke();
		});
	}
	function ballArt(big, t) {
		var r = big ? 28 : 13;
		return sprite('ball' + (big ? 'B' : 's') + (SKIN.balloon ? t : ''), r * 2 + 8, r * 2 + 8, function (g) {
			var c = r + 4;
			if (SKIN.balloon) {
				// A water balloon in the thrower's colour.
				g.beginPath(); g.moveTo(c, c + r * 0.9); g.lineTo(c - r * 0.3, c + r * 1.05 + 2); g.lineTo(c + r * 0.3, c + r * 1.05 + 2); g.closePath(); g.fillStyle = TEAM[t].dark; g.fill();
				g.beginPath(); g.ellipse(c, c, r * 0.88, r, 0, 0, 6.2832); g.fillStyle = TEAM[t].color; g.fill(); g.lineWidth = big ? 3.5 : 2.5; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke();
				g.beginPath(); g.ellipse(c - r * 0.34, c - r * 0.38, r * 0.2, r * 0.32, -0.6, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
				return;
			}
			g.beginPath(); g.arc(c, c, r, 0, 6.2832); g.fillStyle = '#ffffff'; g.fill();
			g.save(); g.clip(); g.beginPath(); g.arc(c - r * 0.3, c - r * 0.35, r * 1.05, 0, 6.2832); g.rect(0, 0, c * 2, c * 2); g.fillStyle = '#cfe2f5'; g.fill('evenodd'); g.restore();
			g.beginPath(); g.arc(c, c, r, 0, 6.2832); g.lineWidth = big ? 3.5 : 2.5; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke();
		});
	}
	// What a face full of snow looks like.
	function splat() {
		return sprite('splat', 76, 76, function (g) {
			var n, a;
			g.translate(38, 38); g.fillStyle = SKIN.balloon ? '#d9f0ff' : '#ffffff'; g.strokeStyle = SKIN.balloon ? 'rgba(43,108,176,.8)' : 'rgba(120,150,190,.9)'; g.lineWidth = 2.5; g.lineJoin = 'round';
			g.beginPath();
			for (n = 0; n < 16; n++) { a = n * 0.3927; g.lineTo(Math.cos(a) * (n % 2 ? 14 : 25 - (n % 4) * 2), Math.sin(a) * (n % 2 ? 14 : 25 - (n % 4) * 2)); }
			g.closePath(); g.fill(); g.stroke();
			g.beginPath(); g.arc(-5, -5, 5, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
		});
	}
	// A team member at rest: legs, body in the team's colour and their own face. The throwing arm is drawn live.
	function person(s, c) {
		var p = c.p, k = st.k, key = Math.round(k * 1000) + '|' + s.i;
		if (c.art && c.artKey === key && c.artPhoto === p.photo) return c.art;
		c.artKey = key; c.artPhoto = p.photo;
		return (c.art = K.layer(80 * k, 128 * k, function (g) {
			var t = TEAM[s.i];
			g.scale(k, k); g.lineCap = 'round';
			g.beginPath(); g.moveTo(31, 96); g.lineTo(31, 118); g.moveTo(49, 96); g.lineTo(49, 118); g.lineWidth = 14; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#2b3350'; g.stroke();
			K.rr(g, 17, 54, 46, 48, 19); g.fillStyle = t.color; g.fill();
			g.save(); K.rr(g, 17, 54, 46, 48, 19); g.clip(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(17, 54, 16, 48); g.fillStyle = 'rgba(0,0,30,.22)'; g.fillRect(48, 54, 15, 48); g.restore();
			K.rr(g, 17, 54, 46, 48, 19); g.lineWidth = 3.5; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke();
			K.face(g, p, 40, 34, 29);
		}));
	}
	// The stand-in for an empty team: a snowman (or, on the beach, one made of sand with a bucket for a hat).
	function botArt(i) {
		return sprite('bot' + i, 96, 132, function (g) {
			var d = i ? -1 : 1;
			g.lineWidth = 3.5; g.strokeStyle = 'rgba(22,34,58,.9)'; g.lineJoin = 'round';
			g.beginPath(); g.arc(48, 94, 32, 0, 6.2832); g.fillStyle = SKIN.bot; g.fill(); g.stroke();
			g.save(); g.beginPath(); g.arc(48, 94, 32, 0, 6.2832); g.clip(); g.fillStyle = SKIN.botShade; g.fillRect(16, 108, 64, 20); g.restore();
			g.beginPath(); g.arc(48, 44, 24, 0, 6.2832); g.fillStyle = SKIN.bot; g.fill(); g.stroke();
			g.fillStyle = '#1b2440';
			g.beginPath(); g.arc(48 + d * 3, 39, 3.2, 0, 6.2832); g.fill(); g.beginPath(); g.arc(48 + d * 15, 39, 3.2, 0, 6.2832); g.fill();
			g.beginPath(); g.arc(48, 84, 3, 0, 6.2832); g.fill(); g.beginPath(); g.arc(48, 100, 3, 0, 6.2832); g.fill();
			g.beginPath(); g.moveTo(48 + d * 9, 44); g.lineTo(48 + d * 32, 49); g.lineTo(48 + d * 9, 53); g.closePath(); g.fillStyle = SKIN.nose; g.fill(); g.lineWidth = 2.5; g.stroke();
			if (SKIN.hat) { g.beginPath(); g.moveTo(30, 26); g.lineTo(34, 4); g.lineTo(62, 4); g.lineTo(66, 26); g.closePath(); g.fillStyle = SKIN.hat; g.fill(); g.lineWidth = 3.5; g.stroke(); }
		});
	}
	// The bank of snow each fort stands on.
	function mound(i) {
		var w = CW + COLS * B + 150, h = 66;
		return sprite('mound' + i + (inner ? 'i' : 'e') + ':' + Math.round(w), w, h, function (g) {
			function top() {
				var x;
				// At the end of the strip the bank runs off the edge; brought inwards, it slopes down on that side too.
				if (inner) { g.moveTo(-70, h); g.bezierCurveTo(-40, 30, -20, 14, 20, 10 + Math.sin(0.9) * 4); } else g.moveTo(0, 12);
				for (x = inner ? 20 : 0; x <= w - 110; x += 20) g.lineTo(x, 10 + Math.sin(x * 0.045) * 4);
				g.bezierCurveTo(w - 70, 12, w - 40, 30, w, h);
			}
			if (i) { g.translate(w, 0); g.scale(-1, 1); }
			g.translate(inner ? 35 : 0, 0); if (inner) g.scale((w - 35) / w, 1);
			g.beginPath(); top(); if (!inner) g.lineTo(0, h); g.closePath();
			g.fillStyle = SKIN.ground; g.fill();
			g.save(); g.clip(); g.fillStyle = SKIN.groundShade; g.fillRect(-80, 40, w + 80, h); g.restore();
			g.beginPath(); top(); g.lineWidth = 3; g.strokeStyle = SKIN.line; g.stroke();
		});
	}
	// What is left of a fort that has been knocked down.
	function heap() {
		return sprite('heap', COLS * B + 80, 70, function (g) {
			var w = COLS * B + 80;
			g.beginPath(); g.moveTo(4, 68); g.bezierCurveTo(20, 30, 50, 34, 62, 22); g.bezierCurveTo(80, 0, 110, 4, 122, 24); g.bezierCurveTo(140, 20, w - 20, 34, w - 4, 68); g.closePath();
			g.fillStyle = SKIN.block; g.fill();
			g.save(); g.clip(); g.fillStyle = SKIN.shade; g.fillRect(0, 50, w, 20); g.restore();
			g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = SKIN.line; g.stroke();
		});
	}
	function chip() { return sprite('chip', 300, 56, function (g) { K.hint(g, '!' + command, 150, 28, 24); }); }

	// ---- The fight ----
	function strength(s) { var foe = sides[1 - s.i]; return fixedHp || K.clamp(10 + 5 * Math.max(foe.prev, foe.now, 1), 15, 500); }
	function newRound() {
		var n, s;
		over = null; scores = {}; scoreCount = 0;
		for (n = 0; n < 2; n++) { s = sides[n]; s.prev = Math.max(1, s.now); s.now = 0; s.seen = {}; }
		for (n = 0; n < 2; n++) {
			s = sides[n]; s.cols = []; while (s.cols.length < COLS) s.cols.push(ROWS);
			s.max = s.hp = strength(s); s.build = 0; s.jolt = 0; s.bot.stun = 0; s.bot.next = clock + BUILD + K.rand(1.5, 3);
			s.roster.forEach(function (c) { c.stun = 0; });
		}
	}
	function join(p) {
		var t = team[p.key];
		if (t !== undefined) return t;
		if (teamCount > 4000) { team = {}; teamCount = 0; sides[0].size = sides[1].size = 0; }
		t = sides[0].size === sides[1].size ? joined % 2 : sides[0].size < sides[1].size ? 0 : 1;
		team[p.key] = t; teamCount++; joined++; sides[t].size++;
		return t;
	}
	// A place behind the fort for someone who has just spoken. When it is full, whoever has been quiet longest steps back.
	function enlist(s, p) {
		var c = s.byKey[p.key], n, used, quiet;
		if (c) { c.seen = clock; c.p = p; return c; }
		if (s.roster.length >= SLOTS) {
			for (n = 0, quiet = 0; n < s.roster.length; n++) if (s.roster[n].seen < s.roster[quiet].seen) quiet = n;
			c = s.roster[quiet]; delete s.byKey[c.p.key];
			c.p = p; c.seen = c.born = clock; c.stun = 0; c.throwT = 9; c.art = null;
		} else {
			for (n = 0, used = {}; n < s.roster.length; n++) used[s.roster[n].slot] = true;
			for (n = 0; used[n]; n++) {}
			c = { p: p, slot: n, row: 0, x: 0, y: 0, seen: clock, born: clock, stun: 0, throwT: 9, hop: 0, art: null, artKey: '', artPhoto: null };
			place(s, c); s.roster.push(c);
		}
		if (!over) greet(s, p, false);
		return (s.byKey[p.key] = c);
	}
	function greet(s, p, crown) {
		var name = K.short(p.name, 14);
		st.ctx.font = K.font(44);
		s.hello = { p: p, name: name, w: st.ctx.measureText(name).width * 21 / 44, t: 0, crown: crown };
	}
	function credit(p, pts) {
		var e;
		if (!p) return;
		e = scores[p.key];
		if (!e) { if (scoreCount >= 3000) return; e = scores[p.key] = { p: p, pts: 0, side: team[p.key] }; scoreCount++; }
		e.p = p; e.pts += pts;
	}
	function puff(x, y, n, speed) {
		n = Math.ceil(n * K.q);
		for (var i = 0, a, v; i < n && puffs.length < 140; i++) { a = -1.5708 + K.rand(-1.5, 1.5); v = (speed || 150) * K.rand(0.3, 1); puffs.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: K.rand(3, 8), life: 0, max: K.rand(0.35, 0.7) }); }
	}
	function toss(s, c, p, dmg, big) {
		var foe = sides[1 - s.i], from = c || s.bot, x0 = from.x + s.dir * 22, y0 = from.y - 82, roll = Math.random(), kind = 'wall', who = null, col = 0, open, tx, ty, T, n, best;
		if (balls.length >= 90 || over || s.build < BUILD || foe.build < BUILD) return;
		if (p && !s.seen[p.key]) {
			// Another thrower on this side: the fort they are aiming at is made a little stronger to keep it fair.
			s.seen[p.key] = true; s.now++;
			n = strength(foe); if (n > foe.max) { foe.hp += n - foe.max; foe.max = n; }
		}
		open = foe.roster.length ? foe.roster.filter(function (e) { return e.stun <= 0 && clock - e.born > 0.4; }) : foe.bot.stun <= 0 ? [foe.bot] : [];
		// The lower a fort gets, the more its defenders are in the open.
		if (!big && open.length && roll < 0.16 + 0.03 * (COLS * ROWS - total(foe))) { kind = 'face'; who = K.pick(open); tx = who.x; ty = who.y - 92; }
		else if (!big && roll > 0.86) { kind = 'miss'; tx = colX(foe, 0) + foe.dir * K.rand(0.12, 0.5) * Math.abs(colX(foe, 0) - colX(s, 0)); ty = GROUND + 6; }
		else {
			// Aim for the top of a column, the nearest one more often than not.
			for (n = 0, best = -1; n < COLS; n++) if (foe.cols[n] > 0 && (best < 0 || Math.random() < 0.4)) best = n;
			if (best < 0) return;
			col = best; tx = colX(foe, col) + K.rand(-8, 8); ty = GROUND - (foe.cols[col] - 0.5) * B;
		}
		T = K.clamp(Math.abs(tx - x0) / 1000, 0.75, 1.35);
		balls.push({ x: x0, y: y0, vx: (tx - x0) / T, vy: (ty - y0 - 0.5 * G * T * T) / T, t: 0, T: T, side: s, p: p, kind: kind, who: who, col: col, dmg: dmg, big: big });
		from.throwT = 0; thrown++;
	}
	function finish(winner, p) {
	if (window.SSNSound) SSNSound.cue("win");
		var loser = sides[1 - winner.i], list = Object.keys(scores).map(function (k) { return scores[k]; }), mine, n, c;
		credit(p, 3);
		winner.wins++;
		mine = list.filter(function (e) { return e.side === winner.i; }).sort(function (a, b) { return b.pts - a.pts; });
		over = { w: winner, t: 0, mvp: mine.length ? mine[0].p : null, next: 0 };
		loser.hello = null;
		if (over.mvp) greet(winner, over.mvp, true);
		K.awardRound(mine.slice(0, 3).map(function (e) { return e.p; }), list.map(function (e) { return e.p; }));
		// The losers end the round wearing their own fort.
		for (n = 0; n < loser.roster.length; n++) loser.roster[n].stun = RESULT;
		loser.bot.stun = RESULT;
		for (c = 0; c < COLS; c++) while (loser.cols[c] > 0) { loser.cols[c]--; chunk(loser, c, loser.cols[c]); }
		puff(loser.wallX + loser.dir * COLS * B / 2, GROUND - 40, 30, 320);
		K.shake(st, 9);
	}
	function chunk(s, c, row) {
		if (debris.length < 40) debris.push({ x: colX(s, c), y: GROUND - (row + 0.5) * B, vx: (s.dir * -1) * K.rand(-60, 200) + K.rand(-60, 60), vy: K.rand(-380, -160), rot: 0, vr: K.rand(-8, 8), life: 1.2, v: (c + row) % 2 });
	}
	function hit(b) {
		var foe = sides[1 - b.side.i], who = b.who, want, c, n;
		if (b.kind === 'miss') { puff(b.x, GROUND + 2, 5, 120); if (marks.length < 14) marks.push({ x: b.x, t: 0 }); return; }
		if (b.kind === 'face') {
			// Still standing where it was aimed? Then it lands.
			if (who.stun <= 0 && (who.bot ? !foe.roster.length : foe.roster.indexOf(who) >= 0)) {
				who.stun = who.bot ? 1.8 : 2.6; puff(who.x, who.y - 92, 9, 170); credit(b.p, 2);
				if (b.p) K.fx.pop('+2', who.x, who.y - 128, '#ffe066', 24);
			}
			return;
		}
		puff(b.x, b.y, b.big ? 22 : 7, b.big ? 300 : 160);
		if (over || foe.build < BUILD) return;
		foe.hp = Math.max(0, foe.hp - b.dmg); foe.jolt = b.big ? 1 : 0.5; credit(b.p, b.big ? Math.round(b.dmg) : 1);
		if (b.big) { K.shake(st, 8); if (b.p) K.fx.pop('+' + Math.round(b.dmg), b.x, b.y - 40, '#ffe066', 34); }
		want = Math.ceil(foe.hp / foe.max * COLS * ROWS);
		while (total(foe) > want) {
			c = foe.cols[b.col] > 0 ? b.col : 0;
			for (n = 0; n < COLS; n++) if (foe.cols[n] > foe.cols[c]) c = n;
			foe.cols[c]--; chunk(foe, c, foe.cols[c]);
		}
		if (foe.hp <= 0) finish(b.side, b.p);
	}

	K.onChat(function (msg) {
		var p = msg.player, s, c;
		if (command && msg.cmd !== command) return;
		s = sides[join(p)]; c = enlist(s, p);
		if (c.stun > 0) return;
		// A tip is always thrown; everything else waits its turn so nobody has to spam.
		if (!msg.donation) {
			if (last[p.key] !== undefined && clock - last[p.key] < 1.4) return;
			if (lastCount > 4000) { last = {}; lastCount = 0; }
			if (last[p.key] === undefined) lastCount++;
			last[p.key] = clock;
		}
		toss(s, c, p, msg.donation ? K.clamp(3 + msg.amount * 0.4, 3, 8) : msg.member ? 1.5 : 1, msg.donation);
	});

	function update(dt) {
		var n, m, s, c, b, o;
		clock += dt;
		for (n = 0; n < 2; n++) {
			s = sides[n];
			if (s.build < BUILD) s.build += dt;
			if (s.hello) { s.hello.t += dt; if (s.hello.t > (s.hello.crown ? RESULT : 2.6)) s.hello = null; }
			s.jolt = K.approach(s.jolt, 0, 9, dt);
			s.botA = K.approach(s.botA, s.roster.length ? 0 : 1, 6, dt);
			o = s.bot; o.throwT += dt; if (o.stun > 0) o.stun -= dt;
			// The snowman only fights back when there is somebody to fight.
			if (!s.roster.length && sides[1 - n].roster.length && !over && o.stun <= 0 && clock >= o.next) { o.next = clock + K.rand(2.2, 3.4); toss(s, null, null, 1, false); }
			for (m = s.roster.length - 1; m >= 0; m--) {
				c = s.roster[m]; c.throwT += dt;
				if (c.stun > 0) c.stun -= dt;
				if (!K.demo && clock - c.seen > 300) { delete s.byKey[c.p.key]; s.roster.splice(m, 1); }
			}
		}
		for (n = balls.length - 1; n >= 0; n--) {
			b = balls[n]; b.t += dt; b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
			if (b.t >= b.T) { balls.splice(n, 1); hit(b); }
		}
		for (n = debris.length - 1; n >= 0; n--) { o = debris[n]; o.life -= dt; o.vy += 1300 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt; if (o.life <= 0 || o.y > SH + 40) debris.splice(n, 1); }
		for (n = puffs.length - 1; n >= 0; n--) { o = puffs[n]; o.life += dt; o.vy += 260 * dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.life >= o.max) { puffs[n] = puffs[puffs.length - 1]; puffs.pop(); } }
		for (n = marks.length - 1; n >= 0; n--) { marks[n].t += dt; if (marks[n].t > 4) marks.splice(n, 1); }
		if (over) {
			over.t += dt;
			if (over.t < 2.6 && clock > over.next) { over.next = clock + 0.4; K.fx.burst(over.w.wallX - over.w.dir * K.rand(0, CW), K.rand(60, 200), TEAM[over.w.i].color, 14, 420); }
			if (over.t >= RESULT) newRound();
		}
		K.fx.update(dt);
	}

	// ---- Drawing ----
	function limb(ctx, x0, y0, x1, y1, w, color) {
		ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w + 5; ctx.strokeStyle = 'rgba(22,34,58,.9)'; ctx.stroke();
		ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
	}
	// The throwing arm: wound back, then forward, then down by the side again.
	function arm(ctx, s, x, y, t, color) {
		var d = s.dir, e, hx, hy;
		if (t < 0.12) { e = t / 0.12; hx = K.lerp(d * 24, d * -16, e); hy = K.lerp(34, -22, e); }
		else if (t < 0.3) { e = K.out((t - 0.12) / 0.18); hx = K.lerp(d * -16, d * 34, e); hy = K.lerp(-22, -8, e); }
		else { e = K.ease((t - 0.3) / 0.3); hx = K.lerp(d * 34, d * 24, e); hy = K.lerp(-8, 34, e); }
		limb(ctx, x + d * 14, y, x + hx, y + hy, 8, color);
		ctx.beginPath(); ctx.arc(x + hx, y + hy, 6.5, 0, 6.2832); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(22,34,58,.9)'; ctx.stroke();
	}
	function drawPerson(ctx, s, c) {
		var won = over && over.w === s, e = K.clamp((clock - c.born) / 0.35, 0, 1), x = c.x, y = c.y + Math.sin(clock * 2.2 + c.slot * 1.7) * 1.5;
		if (won) y -= Math.abs(Math.sin(over.t * 6 + c.slot)) * 18;
		if (c.stun > 0) { y += 7; if (!K.calm) x += Math.sin(clock * 34 + c.slot) * 1.4; }
		y += (1 - K.back(e)) * 46;
		ctx.globalAlpha = Math.min(1, e * 3);
		stamp(ctx, person(s, c), x, y - 64);
		arm(ctx, s, x, y - 60, won ? 0.2 : c.throwT, TEAM[s.i].color);
		if (c.stun > 0) stamp(ctx, splat(), x, y - 94);
		if (over && over.mvp && over.mvp.key === c.p.key && won) K.crown(ctx, x, y - 124, 17);
		ctx.globalAlpha = 1;
	}
	function drawSide(ctx, s) {
		var t = TEAM[s.i], px = s.edge + s.dir * 8, n, c, r, e, x, y, art, sway, o = s.bot;
		// Colours: a pennant at the back of each camp, with a star for every round won.
		ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(22,34,58,.9)'; ctx.beginPath(); ctx.moveTo(px, GROUND + 6); ctx.lineTo(px, GROUND - 196); ctx.stroke();
		ctx.lineWidth = 5; ctx.strokeStyle = '#e9ecef'; ctx.stroke();
		sway = Math.sin(clock * 3.4 + s.i) * 5;
		ctx.beginPath(); ctx.moveTo(px, GROUND - 194); ctx.lineTo(px + s.dir * 52, GROUND - 178 + sway); ctx.lineTo(px, GROUND - 160); ctx.closePath();
		ctx.fillStyle = t.color; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(22,34,58,.9)'; ctx.stroke();

		// Whoever is holding this fort: the snowman, or the team, back row first.
		if (s.botA > 0.02) {
			y = o.y + (1 - s.botA) * 90 + (o.stun > 0 ? 6 : 0);
			ctx.globalAlpha = Math.min(1, s.botA * 2);
			stamp(ctx, botArt(s.i), o.x, y - 66);
			arm(ctx, s, o.x, y - 62, o.throwT, '#8a5a2b');
			if (o.stun > 0) stamp(ctx, splat(), o.x, y - 88);
			ctx.globalAlpha = 1;
		}
		for (r = 1; r >= 0; r--) for (n = 0; n < s.roster.length; n++) if (s.roster[n].row === r) drawPerson(ctx, s, s.roster[n]);
		// The fort, going up block by block at the start of a round.
		for (c = 0; c < COLS; c++) for (r = 0; r < s.cols[c]; r++) {
			e = (s.build - (r * COLS + c) * 0.07) / 0.25;
			if (e <= 0) continue;
			x = colX(s, c) + (K.calm ? 0 : Math.sin(clock * 70 + r) * 3 * s.jolt); y = GROUND - (r + 0.5) * B;
			art = block((c + r) % 2);
			if (e < 1) { e = K.back(e); ctx.drawImage(art, x - (B + 6) * e / 2, y - (B + 6) * e / 2 - (1 - e) * 30, (B + 6) * e, (B + 6) * e); }
			else stamp(ctx, art, x, y);
		}
		if (over && over.w !== s) { ctx.globalAlpha = K.clamp(over.t / 0.4, 0, 1); stamp(ctx, heap(), s.wallX + s.dir * (COLS * B / 2 + 18), GROUND - 28); ctx.globalAlpha = 1; }
		stamp(ctx, mound(s.i), s.edge + s.dir * ((CW + COLS * B + 150) / 2 - 40), GROUND + 23);
		// Rounds won, as stars set in the snow.
		for (n = 0; n < Math.min(s.wins, 5); n++) K.star(ctx, s.edge + s.dir * (18 + n * 27), GROUND + 28, 10, '#ffd43b');
		if (s.wins > 5) K.label(ctx, String(s.wins), s.edge + s.dir * 172, GROUND + 28, 22, '#ffe066');
		if (s.hello) {
			o = s.hello; e = K.clamp(o.t / 0.3, 0, 1);
			x = K.clamp(s.wallX - s.dir * (CW / 2 + 10), o.w / 2 + 44, st.W - o.w / 2 - 44); y = 40 - (1 - K.back(e)) * 30;
			ctx.globalAlpha = Math.min(1, e * 3) * K.clamp(((o.crown ? RESULT : 2.6) - o.t) * 3, 0, 1);
			K.panel(ctx, x - o.w / 2 - 36, y - 24, o.w + 72, 48, 24, 'rgba(12,16,28,.94)');
			ctx.beginPath(); ctx.arc(x - o.w / 2 - 12, y, 21, 0, 6.2832); ctx.fillStyle = t.color; ctx.fill();
			K.face(ctx, o.p, x - o.w / 2 - 12, y, 18);
			if (o.crown) K.crown(ctx, x - o.w / 2 - 12, y - 17, 11);
			K.label(ctx, o.name, x + 14, y + 1, 21);
			ctx.globalAlpha = 1;
		}
	}
	function draw() {
		var ctx = K.begin(st), n, o, art, k = st.k;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - k) > 1e-6) M = null;
		// Where a wide throw came down.
		for (n = 0; n < marks.length; n++) { o = marks[n]; ctx.globalAlpha = K.clamp((4 - o.t) / 1.5, 0, 1) * 0.9; ctx.beginPath(); ctx.ellipse(o.x, GROUND + 10, 20 * K.out(o.t * 5), 5, 0, 0, 6.2832); ctx.fillStyle = SKIN.puff; ctx.fill(); }
		ctx.globalAlpha = 1;
		drawSide(ctx, sides[0]); drawSide(ctx, sides[1]);
		for (n = 0; n < debris.length; n++) { o = debris[n]; ctx.globalAlpha = Math.min(1, o.life * 3); ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot); ctx.drawImage(block(o.v), -17, -17, 34, 34); ctx.restore(); }
		ctx.globalAlpha = 1;
		for (n = 0; n < balls.length; n++) {
			o = balls[n]; art = ballArt(o.big, o.side.i);
			if (SKIN.balloon) { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.atan2(o.vy, o.vx) - 1.5708); ctx.drawImage(art, -art.width / k / 2, -art.height / k / 2, art.width / k, art.height / k); ctx.restore(); }
			else {
				ctx.fillStyle = '#ffffff';
				ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.arc(o.x - o.vx * 0.022, o.y - o.vy * 0.022, o.big ? 20 : 9, 0, 6.2832); ctx.fill();
				ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.arc(o.x - o.vx * 0.046, o.y - o.vy * 0.046, o.big ? 14 : 6, 0, 6.2832); ctx.fill();
				ctx.globalAlpha = 1;
				stamp(ctx, art, o.x, o.y);
			}
		}
		ctx.fillStyle = SKIN.puff;
		for (n = 0; n < puffs.length; n++) { o = puffs[n]; ctx.globalAlpha = 1 - o.life / o.max; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * (0.6 + o.life / o.max), 0, 6.2832); ctx.fill(); }
		ctx.globalAlpha = 1;
		// Before anyone has thrown: the wordless hint, and the command if the host has set one.
		if (!thrown) K.bubble(ctx, st.W / 2, GROUND - 26, 0.8, clock);
		if (command && (!thrown || clock % 30 < 8)) stamp(ctx, chip(), st.W / 2, GROUND + 14);
		K.fx.draw(ctx);
	}

	if (K.demo) {
		K.every(function () { K.say(K.pick(K.names), command ? '!' + command : K.pick(['take that', 'incoming!', 'hah', 'gg', 'oof'])); }, 150, 650);
		K.every(function () { if (clock > 5) K.say(K.pick(K.names), 'special delivery', { hasDonation: '$5.00', donoValue: 5 }); }, 11000, 17000);
	}
	window.SSNSnowballFight = {
		state: function () {
			var pts = {};
			Object.keys(scores).forEach(function (k) { pts[scores[k].p.name] = scores[k].pts; });
			return {
				teams: [sides[0].size, sides[1].size], shown: [sides[0].roster.length, sides[1].roster.length], hp: [sides[0].hp, sides[1].hp], max: [sides[0].max, sides[1].max],
				blocks: [total(sides[0]), total(sides[1])], wins: [sides[0].wins, sides[1].wins], flying: balls.length, thrown: thrown,
				stunned: sides[0].roster.concat(sides[1].roster).filter(function (c) { return c.stun > 0; }).length,
				building: sides[0].build < BUILD || sides[1].build < BUILD, over: !!over, mvp: over && over.mvp ? over.mvp.name : null, scores: pts
			};
		}
	};
	st.onresize();
	newRound();
	K.loop(update, draw);
	K.start();
})();
