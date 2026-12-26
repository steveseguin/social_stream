/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Peg Drop: chat types !drop, their ball falls from the moving chute through the pegs into a scoring slot.
// Built for portrait (9:16). In a wide window the board keeps its shape; place it with &align=left|center|right.
(function () {
	'use strict';
	var K = window.SSNArcade, st = K.stage({ w: 720, h: 1280 });
	var DW = 720, DH = 1280, L = 30, R = 690, SLOTS = 7, SW = (R - L) / SLOTS;
	var VALUES = [10, 30, 5, 100, 5, 30, 10], TILE = { 100: '#ff6b6b', 30: '#4dabf7', 10: '#38d9a9', 5: '#66728f' };
	var PEG_R = 9, BALL_R = 26, TOP = 330, ROW = 62, ROWS = 11, WALL_TOP = 1020, FLOOR = 1190, RAIL = 215;
	var roundSecs = K.num('round', 180, 0, 3600), command = K.word('command', 'drop').replace(/^!/, '');
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	var pegs = [], r, i;
	for (r = 0; r < ROWS; r++) {
		// Even rows sit on the slot dividers, odd rows over the slot centres. The outer lanes stay open so nothing can wedge on a wall.
		if (r % 2 === 0) for (i = 1; i < SLOTS; i++) pegs.push({ x: L + SW * i, y: TOP + r * ROW, hit: 0 });
		else for (i = 1; i < SLOTS - 1; i++) pegs.push({ x: L + SW * (i + 0.5), y: TOP + r * ROW, hit: 0 });
	}
	for (i = 1; i < SLOTS; i++) pegs.push({ x: L + SW * i, y: WALL_TOP, hit: 0, cap: true });

	var balls = [], scores = {}, top = [], flash = [0, 0, 0, 0, 0, 0, 0];
	var gold = 1, goldAt = 0, roundEnd = 0, cheer = null, clock = 0, chuteX = DW / 2, chuteV = 0;

	function rank() {
		top = Object.keys(scores).map(function (k) { return scores[k]; }).sort(function (a, b) { return b.total - a.total; }).slice(0, 3);
	}
	function land(b) {
		var value = VALUES[b.slot] * (b.slot === gold ? 3 : 1), s = scores[b.p.key] || (scores[b.p.key] = { p: b.p, total: 0 });
		s.total += value;
		b.done = 1;
		flash[b.slot] = 1;
		if (window.SSNSound) SSNSound.cue(value >= 90 ? "bonus" : "peg", 220);
		K.fx.pop('+' + value, b.x, FLOOR - 90, value >= 90 ? '#ffe066' : '#fff', value >= 90 ? 58 : 42);
		if (value >= 90) { K.fx.burst(b.x, FLOOR - 60, null, 26, 520); K.fx.spark(b.x, FLOOR - 40, '#ffd43b', 22, 480, 6, 0.6); K.shake(st, 7); }
		rank();
	}
	function stepBall(b, dt) {
		var n, p, dx, dy, d2, d, min = BALL_R + PEG_R, nx, ny, vn, left, right;
		b.vy += 1500 * dt;
		b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vx * dt / BALL_R;
		if (b.x < L + BALL_R) { b.x = L + BALL_R; b.vx = Math.abs(b.vx) * 0.5; }
		if (b.x > R - BALL_R) { b.x = R - BALL_R; b.vx = -Math.abs(b.vx) * 0.5; }
		for (n = 0; n < pegs.length; n++) {
			p = pegs[n]; dy = b.y - p.y;
			if (dy > 40 || dy < -40) continue;
			dx = b.x - p.x; d2 = dx * dx + dy * dy;
			if (d2 >= min * min) continue;
			d = Math.sqrt(d2) || 0.01; nx = dx / d; ny = dy / d;
			b.x = p.x + nx * min; b.y = p.y + ny * min;
			vn = b.vx * nx + b.vy * ny;
			if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; b.vx += K.rand(-45, 45); if (p.hit < 0.3 && vn < -260) K.fx.spark(p.x, p.y, '#ffe9b0', 4, 200, 4, 0.3); p.hit = 1; }
		}
		if (b.y > WALL_TOP) {
			if (b.slot < 0) b.slot = K.clamp(Math.floor((b.x - L) / SW), 0, SLOTS - 1);
			left = L + b.slot * SW + BALL_R + 5; right = L + (b.slot + 1) * SW - BALL_R - 5;
			if (b.x < left) { b.x = left; b.vx = Math.abs(b.vx) * 0.3; }
			if (b.x > right) { b.x = right; b.vx = -Math.abs(b.vx) * 0.3; }
		}
		if (b.y > FLOOR - BALL_R) { b.y = FLOOR - BALL_R; land(b); }
	}

	K.onChat(function (msg) {
		if (msg.cmd !== command || cheer) return;
		if (balls.length >= 40) return;
		for (var n = 0; n < balls.length; n++) if (balls[n].p === msg.player && !balls[n].done) return;
		if (!roundEnd && roundSecs) roundEnd = Date.now() + roundSecs * 1000;
		balls.push({ p: msg.player, x: chuteX, y: RAIL + 50, vx: chuteV * 0.12, vy: 0, slot: -1, done: 0, rot: 0 });
	});

	function update(dt) {
		var n, b, sub;
		clock += dt;
		var px = chuteX; chuteX = DW / 2 + Math.sin(clock * 0.85) * 255; chuteV = dt ? (chuteX - px) / dt : 0;
		if (clock > goldAt) { goldAt = clock + 20; do { n = Math.floor(Math.random() * SLOTS); } while (n === gold || n === 3); gold = n; }
		for (n = balls.length - 1; n >= 0; n--) {
			b = balls[n];
			if (b.done) { b.done += dt * 1.6; if (b.done > 2) balls.splice(n, 1); continue; }
			for (sub = 0; sub < 3 && !b.done; sub++) stepBall(b, dt / 3);
		}
		for (n = 0; n < pegs.length; n++) if (pegs[n].hit > 0) pegs[n].hit = Math.max(0, pegs[n].hit - dt * 4);
		for (n = 0; n < SLOTS; n++) if (flash[n] > 0) flash[n] = Math.max(0, flash[n] - dt * 2.5);
		if (roundEnd && !cheer && Date.now() >= roundEnd) {
			roundEnd = 0;
			if (top.length) { cheer = { s: top[0], until: clock + 7, next: 0 }; K.awardRound(top.map(function (s) { return s.p; }), Object.keys(scores).map(function (k) { return scores[k].p; })); } else { scores = {}; top = []; }
		}
		if (cheer) {
			if (clock > cheer.next) { cheer.next = clock + 0.45; K.fx.burst(K.rand(160, 560), K.rand(360, 640), null, 22, 520); }
			if (clock > cheer.until) { cheer = null; scores = {}; top = []; balls = []; }
		}
		K.fx.update(dt);
	}

	// The rail, sockets and idle pins don't move. Bake them once at the board's native scale.
	var board = K.layer(DW, DH, function (g) {
		var i, x, y, p, bg = g.createLinearGradient(0, 150, 0, 1250);
		bg.addColorStop(0, 'rgba(30,51,79,.94)'); bg.addColorStop(0.45, 'rgba(13,24,48,.84)'); bg.addColorStop(1, 'rgba(29,24,56,.93)');
		K.panel(g, L, 150, R - L, 1100, 40, bg);
		g.strokeStyle = '#597797'; g.lineWidth = 3; g.stroke();
		for (i = 0; i < 2; i++) {
			x = i ? R - 14 : L + 14;
			for (y = TOP - 20; y < WALL_TOP - 38; y += ROW) {
				K.rr(g, x - 3, y, 6, 39, 3); g.fillStyle = 'rgba(98,219,255,.42)'; g.fill();
			}
		}
		for (i = 0; i < pegs.length; i++) {
			p = pegs[i]; if (p.cap) continue;
			g.beginPath(); g.arc(p.x, p.y + 3, PEG_R + 5, 0, 6.2832); g.fillStyle = '#0b1124'; g.fill();
			g.strokeStyle = '#365375'; g.lineWidth = 2; g.stroke();
			g.beginPath(); g.arc(p.x, p.y, PEG_R, 0, 6.2832); g.fillStyle = '#d4f3ff'; g.fill();
			K.gloss(g, p.x, p.y, PEG_R);
		}
		K.rr(g, L + 40, RAIL - 8, R - L - 80, 16, 8); g.fillStyle = '#0a142a'; g.fill();
		g.fillStyle = '#7188a6'; g.fillRect(L + 53, RAIL - 2, R - L - 106, 4);
		for (x = DW / 2 - 250; x <= DW / 2 + 250; x += 25) g.fillRect(x - 1, RAIL + 14, 2, x % 100 === 60 ? 11 : 5);
		for (i = 1; i < SLOTS; i++) {
			x = L + i * SW;
			K.rr(g, x - 5, WALL_TOP, 10, FLOOR - WALL_TOP + 4, 5); g.fillStyle = '#7188a6'; g.fill();
			g.fillStyle = '#c9d3ea'; g.fillRect(x - 3, WALL_TOP + 4, 4, FLOOR - WALL_TOP - 10);
		}
	});
	var chute = K.layer(112, 78, function (g) {
		var metal = g.createLinearGradient(22, 0, 90, 0);
		metal.addColorStop(0, '#7191bb'); metal.addColorStop(0.36, '#edf8ff'); metal.addColorStop(1, '#6181ac');
		g.beginPath(); g.moveTo(22, 38); g.lineTo(90, 38); g.lineTo(76, 72); g.lineTo(36, 72); g.closePath(); g.fillStyle = metal; g.fill();
		K.rr(g, 32, 67, 48, 8, 4); g.fillStyle = '#78eaff'; g.fill();
		K.panel(g, 2, 3, 108, 45, 18, '#12223b'); g.lineWidth = 4; g.strokeStyle = '#bbd6ef'; g.stroke();
		for (var x = 16; x <= 88; x += 12) {
			g.fillStyle = '#69e3ff'; g.fillRect(x, 17, 6, 17);
		}
		g.beginPath(); g.arc(56, 26, 18, 0, 6.2832); g.fillStyle = '#172743'; g.fill();
		g.beginPath(); g.arc(56, 26, 12, 0, 6.2832); g.fillStyle = '#ffda52'; g.fill(); K.gloss(g, 56, 26, 12);
	});

	function draw() {
		var ctx = K.begin(st), n, p, b, x, value, isGold, a, color, name, size;
		K.top3(ctx, top, L, 40, R - L);
		ctx.drawImage(board, 0, 0);
		if (roundEnd) {
			a = K.clamp((roundEnd - Date.now()) / (roundSecs * 1000), 0, 1);
			K.rr(ctx, L + 40, 168, R - L - 80, 8, 4); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
			K.rr(ctx, L + 40, 168, (R - L - 80) * a, 8, 4); ctx.fillStyle = a < 0.15 ? '#ff6b6b' : '#fff'; ctx.fill();
		}
		ctx.drawImage(chute, chuteX - 56, RAIL - 28);
		// Keep values below the ball's resting point, even during a busy landing.
		for (n = 0; n < SLOTS; n++) {
			isGold = n === gold; value = VALUES[n] * (isGold ? 3 : 1); x = L + n * SW;
			color = isGold ? '#ffda52' : TILE[VALUES[n]];
			K.rr(ctx, x + 7, WALL_TOP + 14, SW - 14, FLOOR - WALL_TOP - 14, 13);
			ctx.fillStyle = color; ctx.globalAlpha = 0.23 + flash[n] * 0.55 + (isGold ? 0.2 : 0); ctx.fill(); ctx.globalAlpha = 1;
			if (isGold) {
				ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
				if (!K.calm) K.glow(ctx, x + SW / 2, WALL_TOP + 20, 64, color, 0.28 + 0.14 * Math.sin(clock * 4), true);
			}
			K.rr(ctx, x + 5, FLOOR + 1, SW - 10, 40, 10); ctx.fillStyle = color; ctx.fill();
			K.text(ctx, String(value), x + SW / 2, FLOOR + 20, value >= 100 ? 32 : 36, value === 5 ? '#fff' : '#081225', 'center', false);
		}
		for (n = 0; n < pegs.length; n++) {
			p = pegs[n]; if (p.cap || p.hit <= 0.04) continue;
			K.glow(ctx, p.x, p.y, 16 + p.hit * 30, '#ffe066', p.hit, true);
			ctx.globalAlpha = p.hit;
			ctx.beginPath(); ctx.arc(p.x, p.y, PEG_R + p.hit * 5, 0, 6.2832); ctx.fillStyle = '#ffe066'; ctx.fill();
			if (!K.calm) {
				ctx.beginPath(); ctx.arc(p.x, p.y, 32 - p.hit * 18, 0, 6.2832); ctx.strokeStyle = '#ffefb5'; ctx.lineWidth = 2; ctx.stroke();
			}
			ctx.globalAlpha = 1;
		}
		// Balls
		for (n = 0; n < balls.length; n++) {
			b = balls[n];
			if (b.done) { ctx.globalAlpha = K.clamp(2 - b.done, 0, 1); }
			K.ball(ctx, b.p, b.x, b.y, BALL_R, b.rot);
			ctx.globalAlpha = 1;
		}
		K.hint(ctx, '!' + command, DW / 2, 1250, 28);
		if (cheer) {
			a = K.ease((7 - (cheer.until - clock)) * 2.5);
			K.rr(ctx, L, 150, R - L, 1100, 40); ctx.fillStyle = 'rgba(8,10,20,.8)'; ctx.fill();
			K.glow(ctx, DW / 2, 596, 310, '#ffb638', a * 0.64);
			ctx.beginPath(); ctx.arc(DW / 2, 596, 158 * a, 0, 6.2832); ctx.strokeStyle = '#ffda52'; ctx.lineWidth = 6; ctx.stroke();
			K.bigFace(ctx, cheer.s.p, DW / 2, 596, 150 * a);
			K.crown(ctx, DW / 2, 596 - 150 * a + 8, 60 * a);
			name = K.short(cheer.s.p.name, 18); ctx.font = K.font(58);
			size = 58 * Math.min(1, 578 / Math.max(1, ctx.measureText(name).width));
			ctx.globalAlpha = a;
			K.label(ctx, name, DW / 2, 816, size, '#fff');
			K.text(ctx, String(cheer.s.total), DW / 2, 908, 84, '#ffe066');
			ctx.globalAlpha = 1;
		}
		K.fx.draw(ctx);
	}


	if (K.demo) K.every(function () { K.say(K.pick(K.names), '!' + command); }, 500, 1500);
	window.SSNPegDrop = { state: function () { var totals = {}; Object.keys(scores).forEach(function (k) { totals[scores[k].p.name] = scores[k].total; }); return { balls: balls.filter(function (b) { return !b.done; }).length, totals: totals, cheering: !!cheer }; } };
	K.loop(update, draw);
	K.start();
})();
