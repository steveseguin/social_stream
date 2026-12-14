/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Red Light, Green Light: a race along a strip at the bottom of the stream. While the light is green every chat message is
// a step toward the flag; a message sent on red sends that chatter tumbling back. A ring around the lamp shows how long
// the light has left, so nobody has to guess, and the first three across the line take the round.
// Only the strip is drawn. Nothing here but a plain traffic light and the chatters themselves.
(function () {
	'use strict';
	var K = window.SSNArcade, SH = 320, GROUND = 268;
	var st = K.stage({ place: function (ww, wh) { var h = K.clamp(wh * (wh > ww ? 0.22 : 0.42), 170, 640) * K.scale; return { x: 0, y: K.align.indexOf('top') >= 0 ? 0 : wh - h, w: ww, h: h, s: h / SH }; } });
	var goal = Math.round(K.num('goal', 12, 5, 60)), back = Math.round(K.num('back', 3, 1, 20)), grace = K.num('grace', 1.2, 0, 10), maxRacers = Math.round(K.num('max', 24, 4, 40));
	var fixedGreen = K.num('green', 0, 0, 60), fixedRed = K.num('red', 0, 0, 60), command = K.word('command', '').replace(/^!/, '');
	var RESULT = K.demo ? 5 : 7, LATE = 12;
	var racers = [], byKey = {}, queue = [], queued = {}, finished = [], bursts = [];
	var phase = 'wait', left = 0, span = 1, redId = 0, clock = 0, race = 1, firstAt = 0, caught = 0, overT = 0, hello = null, M = null, X0 = 70, X1 = 800;
	if (K.params.has('chroma')) document.body.classList.add('chroma');

	st.onresize = function () { X0 = 74; X1 = st.W - 150; };

	// ---- Sprites: painted at the size they are shown, then copied to whole pixels ----
	function sprite(key, w, h, paint) { var k = st.k; return K.sprite('rl:' + key + '@' + Math.round(k * 1000), w * k, h * k, function (g) { g.scale(k, k); paint(g); }); }
	function stamp(ctx, c, x, y) {
		if (M) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * x + M.e - c.width / 2), Math.round(M.d * y + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, x - c.width / st.k / 2, y - c.height / st.k / 2, c.width / st.k, c.height / st.k);
	}
	// A racer standing: legs, a body in their own colour and their face. Arms are drawn live.
	function person(r) {
		var p = r.p, k = st.k, key = Math.round(k * 1000) + '|' + p.color;
		if (r.art && r.artKey === key && r.artPhoto === p.photo) return r.art;
		r.artKey = key; r.artPhoto = p.photo;
		return (r.art = K.layer(80 * k, 128 * k, function (g) {
			g.scale(k, k); g.lineCap = 'round';
			g.beginPath(); g.moveTo(31, 96); g.lineTo(31, 118); g.moveTo(49, 96); g.lineTo(49, 118); g.lineWidth = 14; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#2b3350'; g.stroke();
			K.rr(g, 17, 54, 46, 48, 19); g.fillStyle = p.color; g.fill();
			g.save(); K.rr(g, 17, 54, 46, 48, 19); g.clip(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(17, 54, 16, 48); g.fillStyle = 'rgba(0,0,30,.22)'; g.fillRect(48, 54, 15, 48); g.restore();
			K.rr(g, 17, 54, 46, 48, 19); g.lineWidth = 3.5; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke();
			K.face(g, p, 40, 34, 29);
		}));
	}
	// The road: a dark band with a start line at one end and a chequered line at the other.
	function road() {
		var w = st.W;
		return sprite('road:' + Math.round(w), w, 44, function (g) {
			var x, n;
			K.rr(g, X0 - 58, 6, X1 - X0 + 150, 32, 16); g.fillStyle = 'rgba(12,16,28,.78)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke();
			g.fillStyle = 'rgba(255,255,255,.3)';
			for (x = X0 + 40; x < X1 - 30; x += 46) g.fillRect(x, 20, 22, 4);
			g.fillStyle = '#ffffff'; g.fillRect(X0 - 4, 8, 6, 28);
			for (n = 0; n < 8; n++) { g.fillStyle = n % 2 ? '#ffffff' : '#1b2440'; g.fillRect(X1 + (n % 2 ? 7 : 0), 8 + Math.floor(n / 2) * 7, 7, 7); g.fillStyle = n % 2 ? '#1b2440' : '#ffffff'; g.fillRect(X1 + (n % 2 ? 0 : 7), 8 + Math.floor(n / 2) * 7, 7, 7); }
		});
	}
	function post() {
		return sprite('post', 120, 190, function (g) {
			var n, m;
			g.lineCap = 'round'; g.lineWidth = 15; g.strokeStyle = 'rgba(10,14,24,.95)'; g.beginPath(); g.moveTo(60, 182); g.lineTo(60, 6); g.stroke(); g.lineWidth = 9; g.strokeStyle = '#5c6784'; g.stroke();
			// A chequered pennant under the light marks the finish.
			g.save(); g.beginPath(); g.rect(4, 96, 50, 33); g.clip();
			for (n = 0; n < 3; n++) for (m = 0; m < 5; m++) { g.fillStyle = (n + m) % 2 ? '#ffffff' : '#1b2440'; g.fillRect(4 + m * 10, 96 + n * 11, 10, 11); }
			g.restore();
			g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,14,24,.95)'; g.strokeRect(4, 96, 50, 33);
		});
	}
	// The light, hanging from the top of the strip: its housing, and each lamp lit or dark.
	function housing() {
		return sprite('housing', 92, 132, function (g) {
			g.lineJoin = 'round';
			K.rr(g, 10, 10, 72, 118, 22); g.fillStyle = '#1b2440'; g.fill();
			g.save(); K.rr(g, 10, 10, 72, 118, 22); g.clip(); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(10, 10, 24, 118); g.restore();
			K.rr(g, 10, 10, 72, 118, 22); g.lineWidth = 4; g.strokeStyle = 'rgba(10,14,24,.95)'; g.stroke();
			g.fillStyle = '#3a1418'; g.beginPath(); g.arc(46, 42, 23, 0, 6.2832); g.fill(); g.lineWidth = 3; g.stroke();
			g.fillStyle = '#12311c'; g.beginPath(); g.arc(46, 96, 23, 0, 6.2832); g.fill(); g.stroke();
		});
	}
	function lamp(green) {
		return sprite('lamp' + (green ? 'g' : 'r'), 120, 120, function (g) {
			var c = green ? '81,207,102' : '255,107,107', grad = g.createRadialGradient(60, 60, 6, 60, 60, 60);
			grad.addColorStop(0, 'rgba(' + c + ',.85)'); grad.addColorStop(0.4, 'rgba(' + c + ',.35)'); grad.addColorStop(1, 'rgba(' + c + ',0)');
			g.fillStyle = grad; g.fillRect(0, 0, 120, 120);
			g.beginPath(); g.arc(60, 60, 23, 0, 6.2832); g.fillStyle = green ? '#51cf66' : '#ff6b6b'; g.fill();
			g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(51, 51, 12, 0, 6.2832); g.fill(); g.restore();
			g.beginPath(); g.arc(60, 60, 23, 0, 6.2832); g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,24,.95)'; g.stroke();
		});
	}
	function chip() { return sprite('chip', 300, 56, function (g) { K.hint(g, '!' + command, 150, 28, 24); }); }

	// ---- The race ----
	function greet(p, crown) {
		var name = K.short(p.name, 14);
		st.ctx.font = K.font(44);
		hello = { p: p, name: name, w: st.ctx.measureText(name).width * 21 / 44, t: 0, crown: crown };
	}
	function green() { if (window.SSNSound) SSNSound.cue("boost"); phase = 'green'; span = left = fixedGreen || K.rand(4, 8); }
	function red() { if (window.SSNSound) SSNSound.cue("warning"); phase = 'red'; redId++; span = left = fixedRed || K.rand(3, 5); }
	function enter(p) {
		var r, n, used = {};
		if (racers.length >= maxRacers || phase === 'result') {
			// A full track: wait for the next race.
			if (!queued[p.key] && queue.length < 300) { queued[p.key] = true; queue.push(p); }
			return null;
		}
		for (n = 0; n < racers.length; n++) used[racers[n].slot] = true;
		for (n = 0; used[n]; n++) {}
		r = { p: p, slot: n, row: n % 4, off: (K.hash('lane' + n) - 0.5) * 84, steps: 0, at: 0, from: 0, moveT: 9, lastStep: -9, redFlag: redId, tumble: 9, dizzy: 0, moved: false, place: 0, doneAt: 0, born: clock, seen: clock, tag: 2.6, art: null, artKey: '', artPhoto: null };
		racers.push(r); byKey[p.key] = r;
		greet(p, false);
		if (phase === 'wait') green();
		return r;
	}
	function endRace() {
		var first = finished.length ? finished[0] : null;
		phase = 'result'; overT = 0;
		if (window.SSNSound) SSNSound.cue("finish");
		K.awardRound(finished.slice(0, 3).map(function (r) { return r.p; }), racers.filter(function (r) { return r.moved; }).map(function (r) { return r.p; }));
		if (first) greet(first.p, true);
	}
	function reset() {
		var n, r, p;
		race++; finished = []; firstAt = 0;
		// Anyone who never took a step in that race makes room for someone waiting.
		for (n = racers.length - 1; n >= 0; n--) { r = racers[n]; if (!r.moved) { delete byKey[r.p.key]; racers.splice(n, 1); } }
		for (n = 0; n < racers.length; n++) { r = racers[n]; r.steps = r.at = r.from = 0; r.moveT = 9; r.place = 0; r.moved = false; r.tumble = 9; r.dizzy = 0; r.redFlag = redId; r.born = clock; }
		phase = 'wait';
		while (queue.length && racers.length < maxRacers) { p = queue.shift(); delete queued[p.key]; if (!byKey[p.key]) enter(p); }
		if (racers.length) green();
	}
	function step(r) {
		r.from = r.at; r.steps++; r.moveT = 0; r.moved = true;
		if (r.steps >= goal) {
			r.steps = goal; r.place = finished.length + 1; r.doneAt = clock; finished.push(r);
			if (r.place === 1) firstAt = clock;
			K.fx.burst(X1, GROUND - 90, r.place === 1 ? '#ffd43b' : null, r.place === 1 ? 40 : 16, 460);
			if (finished.length >= Math.min(3, racers.length)) endRace();
		}
	}
	function catchOut(r) {
		r.from = r.at; r.steps = Math.max(0, r.steps - back); r.moveT = 0; r.tumble = 0; r.dizzy = 1.4; r.tag = 1.6; caught++;
		if (bursts.length < 20) bursts.push({ r: r, t: 0 });
		K.shake(st, 3);
	}
	K.onChat(function (msg) {
		var p = msg.player, r;
		if (command && msg.cmd !== command) return;
		r = byKey[p.key] || enter(p);
		if (!r) return;
		r.seen = clock; r.p = p;
		if (phase === 'result' || r.place) return;
		if (phase === 'green') {
			// One step at a time, so a quick typist has no edge over anyone else.
			if (clock - r.lastStep < 0.5) return;
			r.lastStep = clock; step(r);
		} else if (phase === 'red' && span - left >= grace && r.redFlag !== redId) { r.redFlag = redId; catchOut(r); }
	});

	function update(dt) {
		var n, r, d;
		clock += dt;
		if (phase === 'green' || phase === 'red') {
			left -= dt;
			if (left <= 0) { if (phase === 'green') red(); else green(); }
			if (firstAt && clock - firstAt > LATE) endRace();
			if (!racers.length) phase = 'wait';
		} else if (phase === 'result') { overT += dt; if (overT >= RESULT) reset(); }
		for (n = racers.length - 1; n >= 0; n--) {
			r = racers[n]; r.moveT += dt; r.tumble += dt;
			if (r.dizzy > 0) r.dizzy -= dt;
			if (r.tag > 0) r.tag -= dt;
			d = r.tumble < 0.6 ? K.ease(r.moveT / 0.6) : K.out(r.moveT / 0.24);
			r.at = K.lerp(r.from, r.steps, d);
			if (!K.demo && phase !== 'result' && clock - r.seen > 300) { delete byKey[r.p.key]; racers.splice(n, 1); }
		}
		for (n = bursts.length - 1; n >= 0; n--) { bursts[n].t += dt; if (bursts[n].t > 0.5) bursts.splice(n, 1); }
		if (hello) { hello.t += dt; if (hello.t > (hello.crown ? RESULT : 2.6)) hello = null; }
		if (phase === 'result' && overT < 2.6 && Math.random() < dt * 2.5) K.fx.burst(X1 - K.rand(0, 200), K.rand(40, 180), null, 14, 420);
		K.fx.update(dt);
	}

	// ---- Drawing ----
	function limb(ctx, x0, y0, x1, y1, w, color) {
		ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w + 5; ctx.strokeStyle = 'rgba(22,34,58,.9)'; ctx.stroke();
		ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
	}
	function xOf(r) {
		var x = X0 + 12 + r.off + (X1 - X0 - 24) * r.at / goal;
		return r.place ? K.lerp(x, X1 - 36 - (r.place - 1) * 78, K.ease((clock - r.doneAt) / 0.5)) : x;
	}
	function drawRacer(ctx, r) {
		var x = xOf(r), y = GROUND - r.row * 19 * (r.place ? 1 - K.ease((clock - r.doneAt) / 0.5) : 1), e = K.clamp((clock - r.born) / 0.35, 0, 1), hop = r.tumble < 0.6 ? 0 : Math.sin(K.clamp(r.moveT / 0.24, 0, 1) * 3.1416) * 16, swing, art = person(r), k = st.k, n;
		if (r.place && phase === 'result') hop = Math.abs(Math.sin(overT * 6 + r.slot)) * 20;
		y += (1 - K.back(e)) * 46 - hop;
		ctx.globalAlpha = Math.min(1, e * 3);
		if (r.tumble < 0.6) {
			// Caught: head over heels back down the road.
			ctx.save(); ctx.translate(x, y - 64); ctx.rotate(-r.tumble / 0.6 * 6.2832); ctx.drawImage(art, -art.width / k / 2, -art.height / k / 2, art.width / k, art.height / k); ctx.restore();
		} else {
			swing = r.moveT < 0.24 ? Math.sin(r.moveT / 0.24 * 3.1416) : 0;
			limb(ctx, x - 14, y - 60, x - 22 - swing * 10, y - 34 - swing * 14, 8, r.p.color);
			stamp(ctx, art, x, y - 64);
			limb(ctx, x + 14, y - 60, x + 22 + swing * 12, y - 34 - swing * 16, 8, r.p.color);
		}
		if (r.dizzy > 0) for (n = 0; n < 3; n++) K.star(ctx, x + Math.cos(clock * 7 + n * 2.094) * 26, y - 128 + Math.sin(clock * 7 + n * 2.094) * 7, 6, '#ffd43b');
		if (r.place === 1) K.crown(ctx, x, y - 124, 17);
		else if (r.place && r.place <= 3) K.label(ctx, String(r.place), x, y - 140, 28, r.place === 2 ? '#e9ecef' : '#ffc078');
		// Names while the field is small, or for a moment when something happens to someone.
		if (racers.length <= 5 || r.tag > 0 || (r.place && phase === 'result')) { ctx.globalAlpha = Math.min(1, e * 3) * (racers.length <= 5 || r.place ? 1 : K.clamp(r.tag * 3, 0, 1)); K.label(ctx, K.short(r.p.name, 10), x, GROUND + 13 + (r.place ? r.place % 2 : r.slot % 2) * 15, 16); }
		ctx.globalAlpha = 1;
	}
	function draw() {
		var ctx = K.begin(st), cx = X1 + 72, on = phase === 'green' || phase === 'red', ly = phase === 'green' ? 100 : 46, n, row, o, e, x, y, secs;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - st.k) > 1e-6) M = null;
		stamp(ctx, road(), st.W / 2, GROUND + 14);
		stamp(ctx, post(), cx, GROUND - 86);
		for (row = 3; row >= 0; row--) for (n = 0; n < racers.length; n++) if (racers[n].row === row && !racers[n].place) drawRacer(ctx, racers[n]);
		for (n = finished.length - 1; n >= 0; n--) drawRacer(ctx, finished[n]);
		// A red flash round anyone caught moving.
		for (n = 0; n < bursts.length; n++) { o = bursts[n]; e = o.t / 0.5; ctx.globalAlpha = 1 - e; ctx.beginPath(); ctx.arc(xOf(o.r), GROUND - 70, 40 + e * 50, 0, 6.2832); ctx.lineWidth = 6 * (1 - e) + 1; ctx.strokeStyle = '#ff6b6b'; ctx.stroke(); }
		ctx.globalAlpha = 1;
		// The light, with a ring that runs down and the seconds left inside the lamp.
		stamp(ctx, housing(), cx, 66);
		if (on) {
			stamp(ctx, lamp(phase === 'green'), cx, ly + 6);
			K.ring(ctx, cx, ly + 6, 31, K.clamp(left / span, 0, 1), phase === 'green' ? '#b2f2bb' : '#ffc9c9', 5);
			secs = Math.ceil(left);
			if (secs <= 9) K.label(ctx, String(secs), cx, ly + 7, 26, '#ffffff');
		}
		if (hello) {
			o = hello; e = K.clamp(o.t / 0.3, 0, 1);
			x = K.clamp(o.crown ? X1 - 150 : X0 + 130, o.w / 2 + 44, st.W - o.w / 2 - 44); y = 34 - (1 - K.back(e)) * 28;
			ctx.globalAlpha = Math.min(1, e * 3) * K.clamp(((o.crown ? RESULT : 2.6) - o.t) * 3, 0, 1);
			K.panel(ctx, x - o.w / 2 - 36, y - 24, o.w + 72, 48, 24, 'rgba(12,16,28,.94)');
			K.face(ctx, o.p, x - o.w / 2 - 12, y, 19);
			if (o.crown) K.crown(ctx, x - o.w / 2 - 12, y - 17, 11);
			K.label(ctx, o.name, x + 14, y + 1, 21);
			ctx.globalAlpha = 1;
		}
		if (!racers.length) K.bubble(ctx, X0 + 70, GROUND - 30, 0.8, clock);
		if (command && (!racers.length || clock % 30 < 8)) stamp(ctx, chip(), X0 + 90, GROUND + 22);
		K.fx.draw(ctx);
	}

	// Demo chat: mostly sensible, with a few who cannot help themselves when the light is red.
	if (K.demo) K.every(function () {
		var name = K.names[Math.floor(Math.random() * 14)];
		if (phase === 'red' && (span - left < grace + 0.3 || Math.random() > 0.04)) return;
		if (phase === 'green' && left < 0.5 && Math.random() < 0.6) return;
		K.say(name, command ? '!' + command : 'go');
	}, 40, 170);
	window.SSNRedLight = {
		state: function () {
			var steps = {};
			racers.forEach(function (r) { steps[r.p.name] = r.steps; });
			return { phase: phase, left: Math.max(0, left), race: race, goal: goal, racers: racers.length, queued: queue.length, steps: steps, finished: finished.map(function (r) { return r.p.name; }), caught: caught };
		}
	};
	st.onresize();
	K.loop(update, draw);
	K.start();
})();
