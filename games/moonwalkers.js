/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Moon Walkers: everyone who chats becomes a little astronaut bounding along the bottom of the stream in low gravity,
// with their own picture in the visor and their name overhead. They float when they jump, moonwalk when they dance, and
// know a few tricks: !jump, !flip, !float, !wave, !dance, !hug, !bump and !flag, which plants a flag in their colour.
// crowd-kit.js keeps the crowd; this file draws the astronauts and adds the tricks.
(function () {
	'use strict';
	var K = window.SSNArcade, C = String.fromCharCode, OUT = 'rgba(10,14,24,.85)', TAU = 6.2832;
	var G = 430, JUMP = 300, AIR = 2 * JUMP / G;
	var flags = [], rocket = null, planted = 0, flips = 0;

	// ---- Painted once per colour: the suit with its pack, and the helmet with its dark visor ----
	function suit(color, gold) {
		return K.sprite('moon:suit:' + color + (gold ? 'g' : ''), 152, 148, function (g) {
			var grad, n;
			g.scale(2, 2); g.translate(38, 102); g.lineJoin = 'round';
			// The life-support pack shows either side of the body.
			K.rr(g, -33, -97, 66, 56, 13); g.fillStyle = '#98a4bc'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = OUT; g.stroke();
			g.fillStyle = 'rgba(10,14,24,.18)'; g.fillRect(-33, -60, 66, 8);
			K.rr(g, -25, -93, 50, 62, 20);
			grad = g.createLinearGradient(-25, 0, 25, 0); grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.55, '#eef1f7'); grad.addColorStop(1, '#bcc5d8');
			g.fillStyle = grad; g.fill();
			g.save(); K.rr(g, -25, -93, 50, 62, 20); g.clip();
			grad = g.createLinearGradient(0, -60, 0, -31); grad.addColorStop(0, 'rgba(20,30,70,0)'); grad.addColorStop(1, 'rgba(20,30,70,.2)');
			g.fillStyle = grad; g.fillRect(-25, -60, 50, 30);
			g.fillStyle = gold ? '#ffd43b' : '#8f9bb3'; g.fillRect(-25, -48, 50, 7);
			g.restore();
			K.rr(g, -25, -93, 50, 62, 20); g.lineWidth = 3.5; g.strokeStyle = OUT; g.stroke();
			// A chest panel in the chatter's colour, with three little lights.
			K.rr(g, -15, -78, 30, 21, 6); g.fillStyle = color; g.fill(); g.lineWidth = 2.5; g.stroke();
			for (n = 0; n < 3; n++) { g.beginPath(); g.arc(-8 + n * 8, -67.5, 2.7, 0, TAU); g.fillStyle = ['#ffffff', '#ffd43b', '#8ce99a'][n]; g.fill(); }
		});
	}
	function helmet(color, gold) {
		return K.sprite('moon:helm:' + color + (gold ? 'g' : ''), 176, 176, function (g) {
			var grad;
			g.scale(2, 2); g.translate(44, 162); g.lineJoin = g.lineCap = 'round';
			g.beginPath(); g.moveTo(22, -146); g.lineTo(29, -157); g.lineWidth = 6; g.strokeStyle = OUT; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#c5cddd'; g.stroke();
			g.beginPath(); g.arc(29, -157, 4.6, 0, TAU); g.fillStyle = gold ? '#ffd43b' : '#ff6b6b'; g.fill(); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke();
			g.beginPath(); g.arc(0, -116, 37, 0, TAU);
			grad = g.createRadialGradient(-13, -131, 5, 0, -116, 40); grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.55, '#e9edf5'); grad.addColorStop(1, '#b3bdd1');
			g.fillStyle = grad; g.fill();
			// A band of the chatter's colour over the crown.
			g.save(); g.beginPath(); g.arc(0, -116, 37, 0, TAU); g.clip();
			g.beginPath(); g.arc(0, -116, 32.5, 3.6, 5.82); g.lineWidth = 8; g.strokeStyle = color; g.lineCap = 'butt'; g.stroke();
			g.restore();
			g.beginPath(); g.arc(0, -116, 37, 0, TAU); g.lineWidth = 3.5; g.strokeStyle = OUT; g.stroke();
			g.beginPath(); g.ellipse(0, -112.5, 28.5, 25.5, 0, 0, TAU); g.fillStyle = '#141b33'; g.fill(); g.lineWidth = 3; g.strokeStyle = gold ? '#ffd43b' : '#6f7b99'; g.stroke();
		});
	}
	// The shine on the visor glass, laid over the face.
	function gloss() {
		return K.sprite('moon:gloss', 120, 108, function (g) {
			g.scale(2, 2); g.translate(30, 27);
			g.save(); g.beginPath(); g.ellipse(0, 0, 27, 24, 0, 0, TAU); g.clip();
			g.beginPath(); g.ellipse(-12, -13, 17, 8, -0.55, 0, TAU); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill();
			g.beginPath(); g.ellipse(15, 15, 13, 4, -0.55, 0, TAU); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
			g.beginPath(); g.ellipse(0, 26, 30, 10, 0, 0, TAU); g.fillStyle = 'rgba(10,14,40,.3)'; g.fill();
			g.restore();
		});
	}
	// An arm or a leg: a fat white tube with a grey glove or boot on the end.
	function limb(ctx, x0, y0, x1, y1, w, cap) {
		ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w + 5; ctx.strokeStyle = OUT; ctx.stroke();
		ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w; ctx.strokeStyle = '#eef1f7'; ctx.stroke();
		ctx.beginPath(); ctx.arc(x1, y1, w * 0.62, 0, TAU); ctx.fillStyle = cap; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
	}
	function rocketSprite() {
		return K.sprite('moon:rocket', 132, 64, function (g) {
			var grad = g.createLinearGradient(0, 14, 0, 50);
			g.lineJoin = 'round';
			g.beginPath(); g.moveTo(34, 20); g.lineTo(12, 6); g.lineTo(20, 28); g.closePath(); g.fillStyle = '#ff6b6b'; g.fill(); g.lineWidth = 3.5; g.strokeStyle = OUT; g.stroke();
			g.beginPath(); g.moveTo(34, 44); g.lineTo(12, 58); g.lineTo(20, 36); g.closePath(); g.fill(); g.stroke();
			grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#c5cddd');
			g.beginPath(); g.moveTo(22, 18); g.lineTo(84, 14); g.quadraticCurveTo(122, 22, 126, 32); g.quadraticCurveTo(122, 42, 84, 50); g.lineTo(22, 46); g.closePath(); g.fillStyle = grad; g.fill(); g.stroke();
			g.beginPath(); g.arc(78, 32, 9, 0, TAU); g.fillStyle = '#4dabf7'; g.fill(); g.lineWidth = 3; g.stroke();
			g.fillStyle = '#ff6b6b'; g.fillRect(96, 17, 6, 30);
		});
	}

	// ---- Flags: planted by !flag, they stand for a minute and a half ----
	function plant(c, X) {
		var n;
		for (n = 0; n < flags.length; n++) if (flags[n].key === c.p.key) { flags.splice(n, 1); break; }
		if (flags.length >= 8) flags.shift();
		flags.push({ key: c.p.key, x: c.x + 30 * c.k, gy: c.gy, k: c.k, color: c.p.color, initial: c.p.initial, at: X.clock });
		planted++;
		K.fx.spark(c.x + 30 * c.k, c.gy, '#c9d1e0', 8, 150, 4, 0.5);
	}
	function drawFlags(ctx, X) {
		var n, f, age, up, a, wave, h, x, top;
		for (n = flags.length - 1; n >= 0; n--) {
			f = flags[n]; age = X.clock - f.at;
			if (age > 90) { flags.splice(n, 1); continue; }
			up = K.back(K.clamp(age / 0.45, 0, 1)); a = K.clamp((90 - age) / 2, 0, 1); h = 96 * f.k * up; x = f.x; top = f.gy - h;
			wave = Math.sin(X.clock * 2.4 + n) * 3 * f.k;
			ctx.globalAlpha = a;
			ctx.beginPath(); ctx.moveTo(x, f.gy); ctx.lineTo(x, top); ctx.lineCap = 'round'; ctx.lineWidth = 6 * f.k; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 2.6 * f.k; ctx.strokeStyle = '#dfe5f0'; ctx.stroke();
			if (up > 0.6) {
				ctx.beginPath(); ctx.moveTo(x, top + 2 * f.k); ctx.lineTo(x + 40 * f.k, top + 6 * f.k + wave); ctx.lineTo(x + 38 * f.k, top + 30 * f.k + wave); ctx.lineTo(x, top + 30 * f.k); ctx.closePath();
				ctx.fillStyle = f.color; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 3 * f.k; ctx.strokeStyle = OUT; ctx.stroke();
				K.label(ctx, f.initial, x + 19 * f.k, top + 17 * f.k + wave * 0.5, 19 * f.k, '#ffffff');
			}
		}
		ctx.globalAlpha = 1;
	}

	window.SSNMoonWalkers = window.SSNCrowd.run({
		gravity: G, jump: JUMP, pace: 0.78, room: 70, heart: 165, windup: 0.5,
		alias: { hi: 'wave', moonwalk: 'dance', bump: 'duel', hop: 'jump' },
		demo: ['!jump', '!flip', '!wave', '!dance', '!hug', '!bump', '!flag', '!float', '!flip', '!flag'],
		top: function () { return 158; },
		join: function (c) { c.d = { flip: false, spin: 0, hops: 0, puff: 0 }; },
		command: function (c, cmd, msg, X) {
			if (cmd === 'flip' || cmd === 'somersault') {
				if (X.free(c) && c.y >= 0) { c.vy = -JUMP; c.act = 'jump'; c.d.flip = true; c.d.spin = 0; flips++; }
				return true;
			}
			if (cmd === 'flag') { if (X.free(c)) { X.act(c, 'plant', 1.5); plant(c, X); } return true; }
			if (cmd === 'float' || cmd === 'jetpack' || cmd === 'hover') { if (X.free(c) && c.y >= 0) X.act(c, 'float', 3.2); return true; }
			return false;
		},
		// Low gravity turns a little hop into a slow float.
		chat: function (c, msg, X) { if (c.y >= 0 && X.free(c)) c.vy = -175; },
		tip: function (c, msg, X) {
			var left = c.x > X.st.W / 2;
			// A rocket streaks over the crowd and the astronaut salutes it.
			rocket = { x: left ? -80 : X.st.W + 80, dir: left ? 1 : -1, y: 46, t: 0 };
			K.fx.burst(c.x, c.gy - 170, '#ffd43b', 26, 420);
			if (X.free(c) && c.y >= 0) X.act(c, 'salute', 2.6);
		},
		land: function (c, X) { c.d.flip = false; K.fx.spark(c.x, c.gy, '#c9d1e0', 8, 150, 4, 0.5); },
		step: function (c, dt, X) {
			var d = c.d, n;
			// A somersault: the kit turns the whole picture while they are off the ground.
			if (d.flip) { if (c.y < 0) { d.spin += c.dir * TAU / AIR * dt; c.rot = d.spin; } else if (c.act !== 'jump') d.flip = false; }
			if (c.act === 'float') {
				// The jetpack holds them a little way up; when the act ends gravity brings them down.
				c.y = K.approach(c.y, -74 + Math.sin(X.clock * 3) * 5, 5, dt); c.vy = 0;
				d.puff -= dt;
				if (d.puff <= 0) { d.puff = 0.07; K.fx.spark(c.x + K.rand(-12, 12) * c.k, c.gy + c.y - 34 * c.k, Math.random() < 0.5 ? '#ffa94d' : '#ffe066', 1, 150, 5, 0.3); }
			} else if (c.act === 'dance') {
				// The moonwalk: gliding backwards while the feet shuffle.
				c.x = K.clamp(c.x - c.dir * 34 * dt, 40, X.st.W - 40);
			} else if (X.moving(c) && c.y >= 0) {
				// A puff of dust each time a bound comes down.
				n = Math.floor(c.step * 1.15 / 3.1416);
				if (n !== d.hops) { d.hops = n; K.fx.spark(c.x, c.gy, '#b8c0d0', 2, 80, 3, 0.3); }
			}
		},
		tick: function (dt, X) {
			if (!rocket) return;
			rocket.t += dt; rocket.x += rocket.dir * 760 * dt;
			if (Math.random() < 0.7) K.fx.spark(rocket.x - rocket.dir * 50, rocket.y + K.rand(-4, 4), Math.random() < 0.5 ? '#ffa94d' : '#ffe066', 1, 120, 6, 0.45);
			if (rocket.x < -160 || rocket.x > X.st.W + 160) rocket = null;
		},
		resize: function (scale) { var n; for (n = 0; n < flags.length; n++) flags[n].x *= scale; if (rocket) rocket.x *= scale; },
		under: drawFlags,
		over: function (ctx) {
			var s;
			if (!rocket) return;
			s = rocketSprite();
			ctx.save(); ctx.translate(rocket.x, rocket.y + Math.sin(rocket.t * 9) * 2); ctx.scale(rocket.dir, 1);
			ctx.drawImage(s, -52, -25, 104, 50);
			ctx.restore();
		},
		// Each astronaut is a picture repainted a few times a second and copied every frame: drawing thirty of them
		// from scratch sixty times a second costs half as much again as the whole of Chat Crowd.
		box: { w: 176, h: 190, ox: 88, oy: 174 }, shadow: 38,
		hz: function (c, X) {
			var a = c.act;
			if (X.moving(c) || a === 'dance' || a === 'wave') return 14;
			if (c.y < 0 || a === 'float' || a === 'fly') return 9;
			return c.t < 0.6 ? 12 : 3;
		},
		paint: function (ctx, c, X) {
			var d = c.d, moving = X.moving(c), a = c.act, t = c.t, gold = c.p.member;
			var ph = c.step * 1.15, hop = moving && c.y >= 0 ? Math.abs(Math.sin(ph)) * 13 : 0, swing = moving ? Math.sin(ph * 2) : 0;
			var bob = moving || c.y < 0 ? 0 : Math.sin(X.clock * 1.4 + c.depth * 9) * 1.6, lean = 0, armL = 0.4, armR = 0.4, legL = 0, legR = 0, kneeL = 0, kneeR = 0, w, ang;
			if (a === 'dance') { lean = -c.dir * 0.1; legL = Math.sin(t * 7) * 0.9; legR = -legL; kneeL = Math.max(0, legL) * 5; kneeR = Math.max(0, legR) * 5; armL = 0.7 + legL * 0.35; armR = 0.7 - legL * 0.35; }
			else if (a === 'wave') armR = -2.5 + Math.sin(t * 9) * 0.4;
			else if (a === 'hug' && c.met) { lean = c.dir * 0.14; armL = armR = -1.15; }
			else if (a === 'duel' && c.met) { lean = c.dir * 0.3 * K.clamp(t / 0.4, 0, 1); armL = armR = -0.9; }
			else if (a === 'plant') { if (c.dir > 0) armR = -2.7; else armL = -2.7; }
			else if (a === 'salute') { armR = -2.25; }
			else if (a === 'float') { armL = armR = 0.95; legL = 0.25; legR = -0.25; kneeL = kneeR = 3; }
			else if (a === 'fly') { armL = armR = -2.3; legL = 0.6; legR = -0.6; }
			else if (c.y < 0) { armL = -1.9 + Math.sin(X.clock * 3) * 0.2; armR = -1.9 - Math.sin(X.clock * 3) * 0.2; legL = 0.45; legR = -0.3; kneeL = 4; }
			else if (moving) { armL = 0.4 + swing * 0.55; armR = 0.4 - swing * 0.55; legL = swing * 0.7; legR = -swing * 0.5; kneeL = Math.max(0, swing) * 4; kneeR = Math.max(0, -swing) * 4; }
			ctx.translate(88, 174 - hop);
			if (lean) ctx.rotate(lean);
			// Legs, the suit, arms, then the helmet with the face behind its glass.
			limb(ctx, -12, -34, -12 + legL * 12, -6 - kneeL, 15, '#7f8aa3');
			limb(ctx, 12, -34, 12 + legR * 12, -6 - kneeR, 15, '#7f8aa3');
			w = suit(c.p.color, gold); ctx.drawImage(w, -38, -102 - bob, 76, 74);
			ang = 1.5708 + armL; limb(ctx, -26, -80 - bob, -26 - Math.cos(ang) * 25 - 3, -80 - bob + Math.sin(ang) * 25, 13, '#7f8aa3');
			ang = 1.5708 + armR; limb(ctx, 26, -80 - bob, 26 + Math.cos(ang) * 25 + 3, -80 - bob + Math.sin(ang) * 25, 13, '#7f8aa3');
			w = helmet(c.p.color, gold); ctx.drawImage(w, -44, -162 - bob, 88, 88);
			K.face(ctx, c.p, 0, -112.5 - bob, 23.5);
			ctx.drawImage(gloss(), -30, -139.5 - bob, 60, 54);
		},
		state: function () { return { flags: flags.length, planted: planted, flips: flips, rocket: !!rocket }; }
	});
})();
