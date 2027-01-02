/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Four in a Row: two teams of chatters take turns dropping a disc into a board seven columns wide and six rows deep.
// A chatter joins the smaller team with their first vote and stays on it. The team to move votes for a column by typing its
// number; the most wanted column is played, and the disc that falls wears the face of the first chatter who asked for it.
// Four in a line, in any direction, wins. A team nobody is playing for is played by the house, so one chatter can play alone.
// Fills any window with its own wide and tall layouts.
(function () {
	'use strict';
	var K = window.SSNArcade, st = K.stage();
	var COLS = 7, ROWS = 6, SEATS = 12, EDGE = 22;
	var TURN = K.num('turn', K.demo ? 3 : 10, 4, 60), COMMAND = K.word('command', '');
	var RESULT = K.demo ? 4.6 : 7, OUT = 0.95, EARLY = 0.8, HOUSE = 1.2, RECENT = 120, IDLE = Math.max(45, TURN * 3), PAD = 16, HALO = 34;
	var TEAM = [
		{ id: 'coral', main: '#ff6b6b', top: '#ff9d96', bot: '#ea4f55', rim: '#a52f3c', glow: '#ff8f8f', ink: '#5a1019' },
		{ id: 'mint', main: '#38d9a9', top: '#7defca', bot: '#1fba8b', rim: '#12795d', glow: '#7af0cb', ink: '#06402f' }
	];
	var DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]], CENTRE = [3, 2, 4, 1, 5, 0, 6];
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	// ---- Layout: the board in the middle, a team each side in a wide window, above and below it in a tall one ----
	var L = { W: 1600, H: 900, wide: true, cell: 104, hole: 40, disc: 46, bx: 0, by: 0, bw: 0, bh: 0, numY: 0, numR: 20, faceY: 0, faceR: 20, hoverY: 0, bar: {}, panel: [{}, {}] };
	// The board picture: the row of column numbers and the board itself, with room for its shadow.
	var B = { x: 0, y: 0, w: 1, h: 1 }, box = { x: 0, y: 0, s: 1 }, rs = 1, M = null, OX = 0, OY = 0;
	function rect(r, x, y, w, h) { r.x = x; r.y = y; r.w = w; r.h = h; }
	function cx(c) { return L.bx + EDGE + L.cell * (c + 0.5); }
	function cy(r) { return L.by + EDGE + L.cell * (ROWS - 1 - r + 0.5); }
	st.onresize = function () {
		var wide = st.W >= st.H, m = Math.min(st.W, st.H) * 0.03, a = K.align, fit, s;
		L.wide = wide; L.W = wide ? 1600 : 1000; L.H = wide ? 900 : 1640;
		fit = Math.min((st.W - m * 2) / L.W, (st.H - m * 2) / L.H);
		s = box.s = Math.min(fit, fit * (wide ? 0.86 : 0.96) * K.scale);
		box.x = a.indexOf('left') >= 0 ? m : a.indexOf('right') >= 0 ? st.W - L.W * s - m : (st.W - L.W * s) / 2;
		box.y = a.indexOf('top') >= 0 ? m : a.indexOf('bottom') >= 0 ? st.H - L.H * s - m : (st.H - L.H * s) / 2;
		if (wide) {
			L.cell = 104; L.hole = 44; L.disc = 50; L.bw = 772; L.bh = 668; L.bx = 414; L.by = 204; L.numR = 20; L.numY = 176; L.faceR = 20; L.faceY = 130; L.hoverY = 54;
			rect(L.bar, 454, 880, 692, 12); rect(L.panel[0], 44, 239, 330, 626); rect(L.panel[1], 1226, 239, 330, 626);
		} else {
			L.cell = 132; L.hole = 56; L.disc = 63; L.bw = 968; L.bh = 836; L.bx = 16; L.by = 500; L.numR = 23; L.numY = 466; L.faceR = 25; L.faceY = 412; L.hoverY = 318;
			rect(L.bar, 66, 1346, 868, 14); rect(L.panel[0], 16, 0, 968, 250); rect(L.panel[1], 16, 1388, 968, 250);
		}
		B.x = L.bx - PAD; B.y = L.numY - L.numR - PAD; B.w = L.bw + PAD * 2; B.h = L.by + L.bh + PAD - B.y;
		rs = K.clamp(st.k * s, 0.25, 2);
		front = null; underDirty = true; teams[0].dirty = teams[1].dirty = true;
	};

	// ---- State ----
	function team(t) { return { t: t, members: [], seats: [], wins: 0, lift: 0, canvas: null, sig: '', dirty: true }; }
	var teams = [team(0), team(1)], memberOf = Object.create(null), total = 0;
	var grid = [], height = [], discs = [], falling = null, line = null, winner = -1, moves = 0, houseMoves = 0, games = 0, starter = 1;
	var phase = 'boot', phaseT = 0, clock = 0, turn = 0, deadline = 0, span = TURN, lastVote = -1e9, checkEarly = false;
	var votes = [], firstAt = [], voters = {}, voterCount = 0, played = {}, crew = [], crewSeen = {};
	var hover = { t: 0, p: null, spr: null, sprKey: '', photo: null, name: '', nameW: 0 }, hoverX = 0, hoverCol = 3, hoverAt = 0, chipX = 0, barA = 0, frac = 1, fade = 0, nextConfetti = 0, demoPick = 3;
	var front = null, under = null, whole = null, underDirty = true, SX = 0, SY = 0, SR = 0, EX = 0, EY = 0, ER = 0;

	function at(c, r) { return c >= 0 && c < COLS && r >= 0 && r < ROWS && grid[c][r] ? grid[c][r].t : -1; }
	// The cells of a line of four or more through (c, r) if team t held that cell, or null.
	function lineAt(c, r, t) {
		var n, k, dc, dr, cells;
		for (n = 0; n < 4; n++) {
			dc = DIRS[n][0]; dr = DIRS[n][1]; cells = [[c, r]];
			for (k = 1; at(c + dc * k, r + dr * k) === t; k++) cells.push([c + dc * k, r + dr * k]);
			for (k = 1; at(c - dc * k, r - dr * k) === t; k++) cells.unshift([c - dc * k, r - dr * k]);
			if (cells.length >= 4) return cells;
		}
		return null;
	}
	function legal() { var out = [], c; for (c = 0; c < COLS; c++) if (height[c] < ROWS) out.push(c); return out; }
	// The house plays a plain game: take a win, stop a loss, otherwise anywhere that does not hand the other side a win.
	function houseMove(t, central) {
		var open = legal(), safe, n, c, bag = [];
		for (n = 0; n < open.length; n++) if (lineAt(open[n], height[open[n]], t)) return open[n];
		for (n = 0; n < open.length; n++) if (lineAt(open[n], height[open[n]], 1 - t)) return open[n];
		safe = open.filter(function (col) { return height[col] + 1 >= ROWS || !lineAt(col, height[col] + 1, 1 - t); });
		if (!safe.length) safe = open;
		if (!central) return K.pick(safe);
		// A crowd leans toward the middle of the board.
		for (n = 0; n < safe.length; n++) for (c = 0; c < 4 - Math.abs(safe[n] - 3); c++) bag.push(safe[n]);
		return K.pick(bag);
	}
	function clearVotes() {
		var c;
		for (c = 0; c < COLS; c++) { votes[c] = []; firstAt[c] = 0; }
		voters = {}; voterCount = 0; checkEarly = false;
	}
	// The column the team is about to play: the most votes, and of equals the one that was voted for first.
	function leaderCol() {
		var best = -1, c;
		for (c = 0; c < COLS; c++) if (votes[c].length && (best < 0 || votes[c].length > votes[best].length || (votes[c].length === votes[best].length && firstAt[c] < firstAt[best]))) best = c;
		return best;
	}
	function beginTurn() {
		var n;
		clearVotes();
		span = teams[turn].members.length ? TURN : HOUSE; deadline = clock + span; frac = 1;
		hover.t = turn; hover.p = null; hover.spr = null; hover.name = ''; hoverAt = clock;
		for (n = 0; n < COLS && height[CENTRE[n]] >= ROWS; n++) {}
		hoverCol = CENTRE[Math.min(n, COLS - 1)];
		if (K.demo) demoPick = houseMove(turn, true);
	}
	function newGame() {
		var c, r;
		grid = []; height = [];
		for (c = 0; c < COLS; c++) { grid.push([]); height.push(0); for (r = 0; r < ROWS; r++) grid[c].push(null); }
		discs = []; falling = null; line = null; winner = -1; moves = 0; houseMoves = 0; played = {}; crew = []; crewSeen = {};
		// The team that did not start last time starts.
		starter = 1 - starter; turn = starter; games++;
		phase = 'play'; phaseT = 0; underDirty = true;
		beginTurn();
	}
	function join(p) {
		var a = teams[0].members.length, b = teams[1].members.length, t = a < b ? 0 : b < a ? 1 : Math.random() < 0.5 ? 0 : 1, m;
		if (teams[t].members.length >= 3000) return null;
		m = memberOf[p.key] = { t: t, p: p, seen: clock };
		teams[t].members.push(m); teams[t].dirty = true; total++;
		// A team that was being played by the house gets a full turn the moment somebody joins it.
		if (t === turn && phase === 'play' && teams[t].members.length === 1) { span = TURN; deadline = clock + TURN; }
		return m;
	}
	// A team shows twelve of its chatters. Someone new takes an empty seat, or the seat of whoever has been quiet longest.
	function seat(m) {
		var s = teams[m.t].seats, n, old = 0;
		for (n = 0; n < s.length; n++) if (s[n].m === m) return;
		if (s.length < SEATS) { s.push({ m: m, at: clock, photo: m.p.photo }); return; }
		for (n = 1; n < s.length; n++) if (s[n].m.seen < s[old].m.seen) old = n;
		if (s[old].m.seen < clock - 2.5) s[old] = { m: m, at: clock, photo: m.p.photo };
	}
	function vote(m, c) {
		var p = m.p, was = voters[p.key], list, n;
		if (was === c) return;
		if (was !== undefined) {
			// A chatter has one vote a turn and can move it.
			list = votes[was];
			for (n = 0; n < list.length; n++) if (list[n].p.key === p.key) { list.splice(n, 1); break; }
			if (!list.length) firstAt[was] = 0;
		} else {
			if (voterCount >= 3000) return;
			voterCount++;
		}
		voters[p.key] = c; votes[c].push({ p: p, at: clock });
		if (votes[c].length === 1) firstAt[c] = clock;
		checkEarly = true;
		if (!crewSeen[p.key] && crew.length < 1000) { crewSeen[p.key] = true; crew.push(p); }
	}
	function drop(c, p) {
		var r = height[c], d = { c: c, r: r, t: turn, p: p, y: L.hoverY, t0: clock, dur: 0.34 + (cy(r) - L.hoverY) / 2600, landed: false, hit: false, vy: 0, wait: 0, spr: null, sprKey: '', photo: null };
		grid[c][r] = d; height[c]++; discs.push(d); falling = d; moves++;
		clearVotes(); phase = 'drop'; phaseT = 0;
	}
	function endTurn() {
		var c = leaderCol(), list, n, e;
		if (c < 0) { houseMoves++; drop(houseMove(turn, false), null); return; }
		list = votes[c];
		for (n = 0; n < list.length; n++) {
			e = played[list[n].p.key];
			if (!e) e = played[list[n].p.key] = { p: list[n].p, t: turn, n: 0, at: clock };
			e.p = list[n].p; e.n++;
		}
		// The piece wears the face of whoever asked for this column first.
		drop(c, list[0].p);
	}
	function land(d) {
		var P = L.panel[d.t], list;
		d.landed = true; d.y = cy(d.r); falling = null; underDirty = true;
		line = lineAt(d.c, d.r, d.t);
		if (window.SSNSound) SSNSound.cue(line ? "finish" : "tile");
		if (line) {
			phase = 'won'; phaseT = 0; winner = d.t; teams[d.t].wins++; teams[d.t].dirty = true; teams[1 - d.t].dirty = true;
			list = Object.keys(played).map(function (k) { return played[k]; }).filter(function (e) { return e.t === d.t; }).sort(function (a, b) { return b.n - a.n || a.at - b.at; });
			K.awardRound(list.slice(0, 3).map(function (e) { return e.p; }), crew);
			K.fx.burst(L.bx + L.bw / 2, L.by + L.bh * 0.35, TEAM[d.t].main, 60, 820);
			K.fx.burst(L.bx + L.bw / 2, L.by + L.bh * 0.35, '#ffffff', 22, 700);
			emblemPos(d.t); K.fx.spark(P.x + EX, P.y + EY, '#fff3c4', 18, 460, 7, 0.7);
			K.shake(st, 8); nextConfetti = clock + 0.35;
		} else if (moves >= COLS * ROWS) {
			phase = 'draw'; phaseT = 0; winner = -1;
			K.awardRound([], crew);
			K.shake(st, 5);
		} else { turn = 1 - turn; phase = 'play'; phaseT = 0; beginTurn(); }
	}
	function activeTeam() { return phase === 'play' || phase === 'drop' ? turn : phase === 'won' ? winner : -1; }
	// Nobody playing: the board waits instead of the house playing itself.
	function idle() { return !K.demo && (total === 0 || clock - lastVote > IDLE); }

	K.onChat(function (msg) {
		var token, m, c;
		if (COMMAND) { if (msg.words.length !== 2 || msg.words[0] !== COMMAND) return; token = msg.words[1]; }
		else if (msg.words.length === 1) token = msg.cmd;
		else if (msg.words.length === 2 && msg.words[0] === '!drop') token = msg.words[1];
		else return;
		if (!/^[1-7]$/.test(token)) return;
		c = +token - 1;
		m = memberOf[msg.player.key] || join(msg.player);
		if (!m) return;
		m.p = msg.player; m.seen = clock; lastVote = clock;
		seat(m);
		// Only the team whose turn it is has a say, and not for a column that is full.
		if (phase !== 'play' || m.t !== turn || height[c] >= ROWS) return;
		vote(m, c);
	});

	function bounce(t) {
		if (t < 0.3636) return 7.5625 * t * t;
		if (t < 0.7273) { t -= 0.5455; return 7.5625 * t * t + 0.75; }
		if (t < 0.9091) { t -= 0.8182; return 7.5625 * t * t + 0.9375; }
		t -= 0.9545; return 7.5625 * t * t + 0.984375;
	}
	function update(dt) {
		var n, d, e, T, lead, live, P, floor = L.by + L.bh;
		clock += dt; phaseT += dt;
		fade = K.clamp(clock / 0.45, 0, 1);
		for (n = 0; n < 2; n++) teams[n].lift = K.approach(teams[n].lift, activeTeam() === n ? -8 : 0, 12, dt);
		barA = K.approach(barA, phase === 'play' ? 1 : 0, 12, dt);
		if (phase === 'play') {
			if (idle()) deadline += dt;
			else {
				if (checkEarly) {
					// Once everyone on the team who has been around lately has voted, there is nothing to wait for.
					checkEarly = false; T = teams[turn].members; live = 0;
					for (n = 0; n < T.length; n++) if (T[n].seen > clock - RECENT) live++;
					if (voterCount >= live) deadline = Math.min(deadline, clock + EARLY);
				}
				if (clock >= deadline) endTurn();
			}
		}
		if (phase === 'play') {
			lead = leaderCol();
			if (lead >= 0) hoverCol = lead;
			e = lead >= 0 ? votes[lead][0].p : null;
			if (hover.p !== e) {
				hover.p = e; hover.spr = null; hover.name = e ? K.short(e.name, 11) : '';
				st.ctx.font = K.font(24, 800); hover.nameW = Math.ceil(st.ctx.measureText(hover.name).width);
			}
			hoverX = hoverX ? K.approach(hoverX, cx(hoverCol), 16, dt) : cx(hoverCol);
			chipX = K.approach(chipX || L.bx + L.bw - 110, hoverX < L.bx + L.bw / 2 ? L.bx + L.bw - 110 : L.bx + 110, 9, dt);
			frac = K.approach(frac, K.clamp((deadline - clock) / span, 0, 1), 14, dt);
		} else if (phase === 'drop' && falling) {
			d = falling; e = (clock - d.t0) / d.dur;
			d.y = K.lerp(L.hoverY, cy(d.r), bounce(Math.min(1, e)));
			if (!d.hit && e >= 0.3636) { d.hit = true; K.shake(st, 3); }
			if (e >= 1) land(d);
		} else if (phase === 'won' || phase === 'draw') {
			if (phase === 'won' && phaseT < 2.6 && clock > nextConfetti) {
				nextConfetti = clock + 0.42; P = L.panel[winner];
				K.fx.burst(P.x + K.rand(0.15, 0.85) * P.w, P.y + K.rand(0.1, 0.5) * P.h, Math.random() < 0.6 ? TEAM[winner].main : '#ffffff', 16, 460);
			}
			if (phaseT >= RESULT) {
				// The floor opens and the discs fall out, a column at a time.
				phase = 'out'; phaseT = 0; line = null; underDirty = true;
				for (n = 0; n < discs.length; n++) { d = discs[n]; d.landed = false; d.vy = 0; d.wait = d.c * 0.045 + d.r * 0.02; d.y = cy(d.r); }
			}
		} else if (phase === 'out') {
			for (n = 0; n < discs.length; n++) { d = discs[n]; if (phaseT > d.wait && d.y < floor + 400) { d.vy += 4200 * dt; d.y += d.vy * dt; } }
			if (phaseT >= OUT) newGame();
		}
		K.fx.update(dt);
	}

	// ---- Pictures: everything that stays put is painted once at the size it is shown, then copied to whole pixels ----
	function canvasFor(c, w, h) {
		var g;
		c = c || document.createElement('canvas'); w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
		if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
		g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
		g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
		return c;
	}
	// Copies a picture whose corner belongs at (x, y).
	function blit(ctx, c, x, y) {
		if (M) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * x + M.e), Math.round(M.d * y + M.f));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, x, y, c.width / rs, c.height / rs);
	}
	// Copies a sprite centred on (x, y), measured from the corner of the board picture so that a moving disc and the same
	// disc inside the picture land on exactly the same pixels.
	function place(ctx, c, x, y) {
		if (M) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, OX + Math.round((x - B.x) * rs - c.width / 2), OY + Math.round((y - B.y) * rs - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, x - c.width / rs / 2, y - c.height / rs / 2, c.width / rs, c.height / rs);
	}
	function paintDisc(g, R, t, p) {
		var c = TEAM[t], grad = g.createLinearGradient(0, -R, 0, R), n;
		grad.addColorStop(0, c.top); grad.addColorStop(1, c.bot);
		g.beginPath(); g.arc(0, 0, R, 0, 6.2832); g.fillStyle = grad; g.fill();
		g.beginPath(); g.arc(0, 0, R - 1.5, 0, 6.2832); g.lineWidth = 3; g.strokeStyle = c.rim; g.stroke();
		g.beginPath(); g.arc(0, 0, R - 6, 3.6, 5.8); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
		if (p) { K.face(g, p, 0, 0, R * 0.6); return; }
		// The house's piece: four pips.
		g.beginPath(); g.arc(0, 0, R * 0.62, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(0,0,0,.14)'; g.stroke();
		g.fillStyle = c.rim; g.globalAlpha = 0.6;
		for (n = 0; n < 4; n++) { g.beginPath(); g.arc((n % 2 ? 1 : -1) * R * 0.2, (n < 2 ? -1 : 1) * R * 0.2, R * 0.105, 0, 6.2832); g.fill(); }
		g.globalAlpha = 1;
	}
	// A disc's own picture, repainted when the window changes or its chatter's photo arrives.
	function discSprite(d) {
		var key = L.disc + '@' + Math.round(rs * 1000), photo = d.p ? d.p.photo : null, size = (L.disc * 2 + 6) * rs, g;
		if (d.spr && d.sprKey === key && d.photo === photo) return d.spr;
		d.sprKey = key; d.photo = photo;
		d.spr = canvasFor(d.spr, size, size);
		g = d.spr.getContext('2d');
		g.setTransform(rs, 0, 0, rs, d.spr.width / 2, d.spr.height / 2);
		paintDisc(g, L.disc, d.t, d.p);
		return d.spr;
	}
	// The front of the board, with holes right through it. Discs are drawn before it, so they sit behind.
	function frontLayer() {
		var x = L.bx - B.x, y = L.by - B.y, w = L.bw, h = L.bh - 8, g, grad, c, r;
		if (front) return front;
		front = canvasFor(null, B.w * rs, B.h * rs);
		g = front.getContext('2d'); g.setTransform(rs, 0, 0, rs, 0, 0);
		g.save(); g.shadowColor = 'rgba(4,8,20,.5)'; g.shadowBlur = 12 * rs; g.shadowOffsetY = 5 * rs;
		K.rr(g, x, y + 8, w, h, 34); g.fillStyle = '#0e1328'; g.fill(); g.restore();
		grad = g.createLinearGradient(0, y, 0, y + h); grad.addColorStop(0, '#48599a'); grad.addColorStop(1, '#27325c');
		K.rr(g, x, y, w, h, 34); g.fillStyle = grad; g.fill();
		g.save(); K.rr(g, x, y, w, h, 34); g.clip();
		grad = g.createLinearGradient(0, y, 0, y + 150); grad.addColorStop(0, 'rgba(255,255,255,.2)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = grad; g.fillRect(x, y, w, 150); g.restore();
		K.rr(g, x + 1, y + 1, w - 2, h - 2, 33); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke();
		g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
		for (c = 0; c < COLS; c++) for (r = 0; r < ROWS; r++) { g.beginPath(); g.arc(cx(c) - B.x, cy(r) - B.y, L.hole, 0, 6.2832); g.fill(); }
		g.globalCompositeOperation = 'source-over'; g.lineCap = 'round';
		for (c = 0; c < COLS; c++) for (r = 0; r < ROWS; r++) {
			// A dark lip round each hole, lit along its lower edge.
			g.beginPath(); g.arc(cx(c) - B.x, cy(r) - B.y, L.hole + 1.5, 0, 6.2832); g.lineWidth = 3.5; g.strokeStyle = 'rgba(8,11,24,.6)'; g.stroke();
			g.beginPath(); g.arc(cx(c) - B.x, cy(r) - B.y, L.hole + 4.5, 0.55, 2.59); g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke();
		}
		return front;
	}
	// Everything behind the front: the dark back of the board, the column numbers and every disc that has come to rest.
	function buildUnder() {
		var g, c, n, d, s, size = L.numR * 1.12;
		under = canvasFor(under, B.w * rs, B.h * rs);
		g = under.getContext('2d'); g.setTransform(rs, 0, 0, rs, 0, 0);
		K.rr(g, L.bx - B.x + 8, L.by - B.y + 8, L.bw - 16, L.bh - 26, 28); g.fillStyle = 'rgba(8,11,24,.62)'; g.fill();
		g.font = K.font(size, 900); g.textAlign = 'center'; g.textBaseline = 'middle';
		for (c = 0; c < COLS; c++) {
			g.beginPath(); g.arc(cx(c) - B.x, L.numY - B.y, L.numR, 0, 6.2832); g.fillStyle = 'rgba(12,16,28,.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke();
			// A full column's number goes dim.
			g.fillStyle = height[c] >= ROWS ? 'rgba(255,255,255,.22)' : '#ffffff'; g.fillText(String(c + 1), cx(c) - B.x, L.numY - B.y + size * 0.06);
		}
		g.setTransform(1, 0, 0, 1, 0, 0);
		for (n = 0; n < discs.length; n++) {
			d = discs[n];
			if (!d.landed) continue;
			s = discSprite(d);
			g.drawImage(s, Math.round((cx(d.c) - B.x) * rs - s.width / 2), Math.round((cy(d.r) - B.y) * rs - s.height / 2));
		}
		// At rest the board is one picture: this and the front together.
		whole = canvasFor(whole, B.w * rs, B.h * rs);
		g = whole.getContext('2d'); g.drawImage(under, 0, 0); g.drawImage(frontLayer(), 0, 0);
		underDirty = false;
	}
	function numberChip(t, n) {
		var r = L.numR, size = r * 1.12;
		return K.sprite('fir:num:' + t + n + ':' + r + '@' + Math.round(rs * 1000), (r * 2 + 8) * rs, (r * 2 + 8) * rs, function (g, w, h) {
			g.setTransform(rs, 0, 0, rs, w / 2, h / 2);
			g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fillStyle = TEAM[t].main; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
			g.font = K.font(size, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = TEAM[t].ink; g.fillText(String(n + 1), 0, size * 0.06);
		});
	}
	function winGlow(t) {
		var r = L.disc * 1.9;
		return K.sprite('fir:glow:' + t + ':' + L.disc + '@' + Math.round(rs * 1000), r * 2 * rs, r * 2 * rs, function (g) { g.scale(rs, rs); K.glow(g, r, r, r, TEAM[t].glow, 1); });
	}
	function winRing() {
		var r = L.hole + 4;
		return K.sprite('fir:ring:' + L.hole + '@' + Math.round(rs * 1000), (r * 2 + 16) * rs, (r * 2 + 16) * rs, function (g, w, h) {
			g.setTransform(rs, 0, 0, rs, w / 2, h / 2);
			g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.lineWidth = 9; g.strokeStyle = 'rgba(10,14,24,.5)'; g.stroke();
			g.lineWidth = 5.5; g.strokeStyle = '#ffffff'; g.stroke();
		});
	}
	// Whose piece is waiting to drop.
	function nameTag() {
		var w = hover.nameW + 36;
		return K.sprite('fir:name:' + hover.name + '@' + Math.round(rs * 1000), (w + 8) * rs, 48 * rs, function (g) {
			g.setTransform(rs, 0, 0, rs, 4 * rs, 4 * rs);
			K.rr(g, 0, 0, w, 40, 20); g.fillStyle = 'rgba(12,16,28,.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke();
			g.font = K.font(24, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(hover.name, w / 2, 21);
		});
	}
	function hintChip(label) {
		return K.sprite('fir:hint:' + label + '@' + Math.round(rs * 1000), 420 * rs, 56 * rs, function (g) { g.scale(rs, rs); K.hint(g, label, 210, 28, 24); });
	}
	// Where things sit inside a team's panel: its badge, its twelve seats and its head count.
	function emblemPos(t) {
		var P = L.panel[t];
		if (L.wide) { EX = P.w / 2; EY = 98; ER = 62; } else { EX = 122; EY = P.h / 2; ER = 78; }
	}
	function seatPos(n) {
		if (L.wide) { SR = 37; SX = L.panel[0].w / 2 + (n % 3 - 1) * 96; SY = 228 + Math.floor(n / 3) * 91; }
		else { SR = 40; SX = 292 + (n % 6) * 100; SY = 75 + Math.floor(n / 6) * 100; }
	}
	// A team's panel as one picture: glass, the badge with its wins, the seated faces and the head count. The team to move
	// gets a brighter panel with a halo in its colour. Faces that are still arriving or celebrating are left out and drawn live.
	function panelLayer(t, on, party) {
		var T = teams[t], P = L.panel[t], C = TEAM[t], lead = T.wins > teams[1 - t].wins, count = T.members.length;
		var sig = [Math.round(P.w), Math.round(P.h), Math.round(rs * 1000), on ? 1 : 0, party ? 1 : 0, T.wins, lead ? 1 : 0, count].join(':'), n, s, g, grad, text, tw, x, y;
		for (n = 0; n < T.seats.length; n++) {
			s = T.seats[n];
			if (s.photo !== s.m.p.photo) { s.photo = s.m.p.photo; T.dirty = true; }
			sig += '|' + s.m.p.key + (clock - s.at < 0.3 ? '*' : '');
		}
		if (T.canvas && !T.dirty && T.sig === sig) return T.canvas;
		T.sig = sig; T.dirty = false;
		T.canvas = canvasFor(T.canvas, (P.w + HALO * 2) * rs, (P.h + HALO * 2) * rs);
		g = T.canvas.getContext('2d'); g.setTransform(rs, 0, 0, rs, HALO * rs, HALO * rs);
		g.save();
		if (on) { g.shadowColor = C.glow; g.shadowBlur = 26 * rs; K.rr(g, 3, 3, P.w - 6, P.h - 6, 34); g.fillStyle = C.main; g.fill(); g.fill(); }
		else { g.shadowColor = 'rgba(4,8,20,.45)'; g.shadowBlur = 14 * rs; g.shadowOffsetY = 6 * rs; K.rr(g, 3, 3, P.w - 6, P.h - 6, 34); g.fillStyle = 'rgba(11,15,28,.9)'; g.fill(); }
		g.restore();
		grad = g.createLinearGradient(0, 0, 0, P.h);
		grad.addColorStop(0, on ? '#2f3b68' : 'rgba(27,35,60,.95)'); grad.addColorStop(1, on ? '#161d38' : 'rgba(11,15,28,.95)');
		K.rr(g, 0, 0, P.w, P.h, 36); g.fillStyle = grad; g.fill();
		K.rr(g, 1, 1, P.w - 2, P.h - 2, 35); g.lineWidth = 2; g.strokeStyle = on ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.14)'; g.stroke();
		// The badge: the team's colour, and the games it has won.
		emblemPos(t);
		g.save(); g.translate(EX, EY);
		g.beginPath(); g.arc(0, 5, ER, 0, 6.2832); g.fillStyle = C.rim; g.fill();
		grad = g.createLinearGradient(0, -ER, 0, ER); grad.addColorStop(0, C.top); grad.addColorStop(1, C.bot);
		g.beginPath(); g.arc(0, 0, ER, 0, 6.2832); g.fillStyle = grad; g.fill();
		g.beginPath(); g.arc(0, 0, ER - 7, 3.6, 5.8); g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
		text = String(T.wins); g.font = K.font(ER * (text.length > 2 ? 0.7 : text.length > 1 ? 0.9 : 1.1), 900); g.textAlign = 'center'; g.textBaseline = 'middle';
		g.fillStyle = 'rgba(255,255,255,.35)'; g.fillText(text, 0, ER * 0.1);
		g.fillStyle = C.ink; g.fillText(text, 0, ER * 0.06);
		g.restore();
		if (lead) K.crown(g, EX, EY - ER + 8, ER * 0.42);
		for (n = 0; n < SEATS; n++) {
			seatPos(n); s = T.seats[n];
			if (!s) { g.beginPath(); g.arc(SX, SY, SR - 3, 0, 6.2832); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill(); }
			else if (!party && clock - s.at >= 0.3) K.face(g, s.m.p, SX, SY, SR);
		}
		if (count) {
			// How many chatters are on the team: a small figure and a number.
			text = String(count); g.font = K.font(34); tw = g.measureText(text).width;
			x = (L.wide ? P.w / 2 : 896) - (tw + 40) / 2; y = L.wide ? 584 : P.h / 2;
			g.fillStyle = 'rgba(223,230,245,.85)';
			g.beginPath(); g.arc(x + 14, y - 9, 7.5, 0, 6.2832); g.fill();
			g.beginPath(); g.arc(x + 14, y + 16, 14, 3.1416, 0); g.closePath(); g.fill();
			g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(text, x + 40, y + 3);
		}
		return T.canvas;
	}

	// ---- Drawing ----
	function drawPanel(ctx, t) {
		var T = teams[t], P = L.panel[t], on = activeTeam() === t, party = phase === 'won' && winner === t, y = P.y + T.lift, n, s;
		ctx.globalAlpha = fade * (on || activeTeam() < 0 ? 1 : 0.7);
		blit(ctx, panelLayer(t, on, party), P.x - HALO, y - HALO);
		for (n = 0; n < T.seats.length; n++) {
			s = T.seats[n]; seatPos(n);
			if (party) K.face(ctx, s.m.p, P.x + SX, y + SY - Math.abs(Math.sin(clock * 7 + n * 0.9)) * SR * 0.42, SR);
			else if (clock - s.at < 0.3) K.face(ctx, s.m.p, P.x + SX, y + SY, SR * K.back((clock - s.at) / 0.3));
		}
		ctx.globalAlpha = 1;
	}
	function drawBoard(ctx) {
		var floor = L.by + L.bh, n, d;
		for (n = 0; n < discs.length && !underDirty; n++) if (discs[n].landed && discs[n].p && discs[n].photo !== discs[n].p.photo) underDirty = true;
		if (underDirty || !whole) buildUnder();
		ctx.globalAlpha = fade;
		if (phase !== 'drop' && phase !== 'out') { blit(ctx, whole, B.x, B.y); return; }
		blit(ctx, under, B.x, B.y);
		for (n = 0; n < discs.length; n++) {
			d = discs[n];
			if (d.landed || d.y > floor + 80) continue;
			// A disc that has dropped out of the bottom is gone before it can reach anything drawn below the board.
			ctx.globalAlpha = fade * K.clamp(1 - (d.y - floor + 20) / 90, 0, 1);
			place(ctx, discSprite(d), cx(d.c), d.y);
		}
		ctx.globalAlpha = fade;
		blit(ctx, frontLayer(), B.x, B.y);
	}
	// A win: the four discs light up and a line is drawn through them.
	function drawWin(ctx) {
		var a = line[0], b = line[line.length - 1], e = K.out((phaseT - 0.2) / 0.5), pulse = K.calm ? 0.34 : 0.34 + Math.sin(clock * 6) * 0.16, n, x0, y0;
		ctx.globalCompositeOperation = 'lighter';
		for (n = 0; n < line.length; n++) { ctx.globalAlpha = K.clamp(phaseT / 0.3, 0, 1) * pulse; place(ctx, winGlow(winner), cx(line[n][0]), cy(line[n][1])); }
		ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = K.clamp(phaseT / 0.25, 0, 1);
		for (n = 0; n < line.length; n++) place(ctx, winRing(), cx(line[n][0]), cy(line[n][1]));
		if (e > 0) {
			// The line steps back after a moment so the faces on the winning discs can be seen.
			ctx.globalAlpha = 1 - 0.62 * K.ease((phaseT - 1.5) / 0.6);
			x0 = cx(a[0]); y0 = cy(a[1]);
			ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(K.lerp(x0, cx(b[0]), e), K.lerp(y0, cy(b[1]), e));
			ctx.lineWidth = L.disc * 0.36; ctx.strokeStyle = 'rgba(10,14,24,.45)'; ctx.stroke();
			ctx.lineWidth = L.disc * 0.24; ctx.strokeStyle = '#ffffff'; ctx.stroke();
			ctx.lineWidth = L.disc * 0.09; ctx.strokeStyle = TEAM[winner].main; ctx.stroke();
		}
		ctx.globalAlpha = 1;
	}
	// The turn in progress: the piece waiting above the leading column, and who wants which column.
	function drawTurn(ctx) {
		var lead = leaderCol(), y = L.hoverY + (K.calm ? 0 : Math.sin(clock * 2.4) * 5), e = (clock - hoverAt) / 0.25, c, m, from, j, v, s, n;
		ctx.globalAlpha = fade;
		if (lead >= 0) place(ctx, numberChip(turn, lead), cx(lead), L.numY);
		s = discSprite(hover);
		if (e < 1) { e = K.back(e); ctx.drawImage(s, hoverX - s.width / rs * e / 2, y - s.height / rs * e / 2, s.width / rs * e, s.height / rs * e); }
		else {
			place(ctx, s, hoverX, y);
			// The name goes on the side with more room.
			if (hover.name) place(ctx, nameTag(), hoverX + (hoverX < L.bx + L.bw / 2 ? 1 : -1) * (L.disc + 12 + (hover.nameW + 36) / 2), y);
		}
		for (c = 0; c < COLS; c++) {
			// Who wants this column: the latest three faces, and a count once there are more.
			m = Math.min(3, votes[c].length); from = votes[c].length - m;
			for (j = 0; j < m; j++) { v = votes[c][from + j]; K.face(ctx, v.p, cx(c) + (j - (m - 1) / 2) * L.faceR * 1.25, L.faceY, L.faceR * K.back((clock - v.at) / 0.25)); }
			if (votes[c].length > 3) K.label(ctx, String(votes[c].length), cx(c) + L.cell / 2 - 2, L.faceY - L.faceR - 2, L.faceR, '#ffe066', 'right');
		}
		if (COMMAND) {
			for (n = 0; n < COLS - 1 && height[CENTRE[n]] >= ROWS; n++) {}
			if (M) place(ctx, hintChip(COMMAND + ' ' + (CENTRE[n] + 1)), chipX, L.hoverY); else K.hint(ctx, COMMAND + ' ' + (CENTRE[n] + 1), chipX, L.hoverY, 24);
		}
		// With nobody playing, the waiting piece asks chat the wordless way.
		if (idle()) K.bubble(ctx, hoverX + L.disc + 46, L.hoverY + 36, L.wide ? 0.5 : 0.62, clock);
		ctx.globalAlpha = 1;
	}
	function draw() {
		var ctx = K.begin(st, box), R = L.bar;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - rs) > 1e-6) M = null;
		if (M) { OX = Math.round(M.a * B.x + M.e); OY = Math.round(M.d * B.y + M.f); }
		drawPanel(ctx, 0); drawPanel(ctx, 1);
		drawBoard(ctx);
		if (phase === 'won' && line) drawWin(ctx);
		if (phase === 'play') drawTurn(ctx);
		if (barA > 0.02) {
			// The time the team has left, in its own colour. It waits, full, while nobody is playing.
			ctx.globalAlpha = barA * fade * (idle() ? 0.45 : 1);
			K.bar(ctx, R.x, R.y, R.w, R.h, phase === 'play' ? frac : 0, TEAM[turn].main);
			ctx.globalAlpha = 1;
		}
		K.fx.draw(ctx);
	}

	// Demo chat: two teams that mostly agree on a sensible column, with a few who go their own way.
	if (K.demo) K.every(function () {
		var pool, name, c;
		if (phase !== 'play') return;
		pool = K.names.filter(function (n) { var m = memberOf['demo:' + n.toLowerCase()]; return !m || m.t === turn; });
		if (!pool.length) return;
		name = K.pick(pool); c = Math.random() < 0.72 ? demoPick : K.pick(legal());
		K.say(name, COMMAND ? COMMAND + ' ' + (c + 1) : Math.random() < 0.1 ? '!drop ' + (c + 1) : String(c + 1));
	}, 240, 760);

	window.SSNFourInARow = {
		state: function () {
			var rows = [], tally = {}, names = [[], []], r, c, row, t;
			for (r = ROWS - 1; r >= 0; r--) { row = ''; for (c = 0; c < COLS; c++) row += at(c, r) < 0 ? '.' : at(c, r) ? 'm' : 'c'; rows.push(row); }
			for (c = 0; c < COLS; c++) if (votes[c].length) tally[c + 1] = votes[c].length;
			for (t = 0; t < 2; t++) for (c = 0; c < teams[t].members.length && c < 50; c++) names[t].push(teams[t].members[c].p.name);
			return {
				phase: phase, game: games, turn: TEAM[turn].id, starter: TEAM[starter].id, grid: rows, discs: moves, house: houseMoves, votes: tally,
				left: phase === 'play' ? Math.max(0, deadline - clock) : 0, waiting: phase === 'play' && idle(),
				teams: { coral: names[0], mint: names[1] }, sizes: [teams[0].members.length, teams[1].members.length], wins: [teams[0].wins, teams[1].wins],
				winner: phase === 'won' ? TEAM[winner].id : phase === 'draw' ? 'draw' : null, line: line ? line.map(function (cell) { return [cell[0] + 1, cell[1] + 1]; }) : null
			};
		}
	};

	st.onresize();
	newGame();
	K.loop(update, draw);
	K.start();
})();
