/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Bot Squad: everyone who chats becomes a small robot along the bottom of the stream. Its head is a monitor showing their
// picture, and their name floats over the antenna. Robots roll, hover or stomp about, flash their owner's emoji on the
// screen, and obey: !jump, !wave, !dance, !hug, !duel, !beep, !scan, !spin and !charge. A tip charges one up with lightning.
// crowd-kit.js keeps the crowd; this file draws the robots and their tricks.
(function () {
	'use strict';
	var K = window.SSNArcade, C = String.fromCharCode, P = String.fromCodePoint, PI = Math.PI, TAU = 6.2832;
	var INK = 'rgba(10,14,24,.88)', STEEL = '#b4bfd3', GOLD = '#ffd43b';
	var SHAPES = ['box', 'barrel', 'capsule', 'cone'], DRIVES = ['wheels', 'tracks', 'hover', 'legs'], AERIALS = ['rod', 'spring', 'twin', 'dish'];
	var LAMPS = ['#ff5d5d', '#5ad8ff', '#7dff8a', '#ffb84d'], CHEST = ['#7dff8a', '#ffd43b', '#ff6b6b'];
	// How high the bottom of the body rides above the ground on each drive, and how far it leans into a move.
	var BASE = { wheels: 13, tracks: 15, hover: 21, legs: 18 }, LEAN = { wheels: 0.09, tracks: 0.05, hover: 0.15, legs: 0 };
	// Shoulders: how far out from the middle and how far up from the bottom of each body. Then the width of its chest panel.
	var SHOULDER = { box: [26, 35], barrel: [24.5, 34], capsule: [21.5, 33], cone: [18, 36] }, PANEL = { box: 30, barrel: 30, capsule: 26, cone: 22 };
	// Antenna lights: across and up from the middle of the top of the head, and their size. Then how tall each antenna stands.
	var TIPS = { rod: [0, -15, 4], spring: [0, -15.5, 4.3], twin: [14, -14, 3.2], dish: [0, -19, 2.6] }, TALL = { rod: 20, spring: 21, twin: 18, dish: 22 };
	// Body height, neck, head height, the box the head is painted in, the arm bones, and how long a tip crackles.
	var CH = 44, NECK = 4, HH = 56, HCW = 90, HCH = 84, L1 = 11, L2 = 11, TIP = 3.6;
	// Arms hanging at rest. A resting robot's arms are part of its body picture; arms that are doing something are drawn live.
	var REST = [0.2, 0.04, 0.2, 0.04];
	var BOLT = C(0x26A1), DIZZY = P(0x1F635), COOL = P(0x1F60E);
	var beeps = 0, scans = 0, AT = [0, 0, 0, 0, 0, 0], HAND = [0, 0, 0, 0];
	// A robot's pictures are painted at exactly the size it is shown and copied to whole pixels: where OBS draws without a
	// graphics card, that costs a fraction of a scaled or turned copy. Only a robot tumbling through the air, or shrinking
	// back after a tip, is drawn the slow way. FAST says which. S is pixels per unit, (OX, OY) the robot's feet on the
	// canvas, (BX, BY) its bobbing body, and (PX, PY) whichever of those two is being drawn in.
	var FAST = false, S = 1, OX = 0, OY = 0, BX = 0, BY = 0, PX = 0, PY = 0, LX = 0, LY = 0, UP = false;

	// How much a tip has swollen a robot: it pops up to a third bigger, stays that way while the kit says so, then eases back.
	function grown(c, now) { return c.big > 0 ? 1 + 0.35 * K.clamp(c.big, 0, 1) * K.back((now - c.d.tipAt) / 0.3) : 1; }
	// A part painted at the current size, in a w by h box whose point (ax, ay) lands on a whole pixel.
	function sprite(key, w, h, ax, ay, paint) {
		var s = S;
		return K.sprite(key + '@' + s, w * s + 1, h * s + 1, function (g) { g.setTransform(s, 0, 0, s, Math.round(ax * s), Math.round(ay * s)); g.lineJoin = g.lineCap = 'round'; paint(g); });
	}
	// Copies a part so that its point (ax, ay) lands x, y units from the frame's origin: scaled, in the units being drawn in.
	function loose(ctx, cv, x, y, ax, ay) { ctx.drawImage(cv, x - Math.round(ax * S) / S, y - Math.round(ay * S) / S, cv.width / S, cv.height / S); }
	// The same, but pixel for pixel when the robot is being drawn the fast way.
	function put(ctx, cv, x, y, ax, ay) {
		if (FAST) ctx.drawImage(cv, PX + Math.round(x * S) - Math.round(ax * S), PY + Math.round(y * S) - Math.round(ay * S));
		else loose(ctx, cv, x, y, ax, ay);
	}
	// Chooses what to draw in: the robot's feet or its bobbing body, and whole pixels (for pictures) or units (for lines).
	function frame(ctx, up, lines) {
		if (FAST) {
			PX = up ? BX : OX; PY = up ? BY : OY;
			if (lines) ctx.setTransform(S, 0, 0, S, PX, PY); else ctx.setTransform(1, 0, 0, 1, 0, 0);
		} else if (up !== UP) { UP = up; ctx.translate(up ? LX : -LX, up ? LY : -LY); }
	}

	// ---- Parts painted once and copied ----
	// Light from the top-left: a bright left side, a dark right side and a dark underside.
	function metal(g, x0, x1, y0, y1) {
		var grad = g.createLinearGradient(x0, 0, x1, 0);
		grad.addColorStop(0, 'rgba(255,255,255,.36)'); grad.addColorStop(0.4, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(0,0,40,.4)');
		g.fillStyle = grad; g.fillRect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12);
		grad = g.createLinearGradient(0, y0, 0, y1);
		grad.addColorStop(0, 'rgba(255,255,255,.2)'); grad.addColorStop(0.3, 'rgba(255,255,255,0)'); grad.addColorStop(0.6, 'rgba(0,0,40,0)'); grad.addColorStop(1, 'rgba(0,0,40,.36)');
		g.fillStyle = grad; g.fillRect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12);
	}
	function rivet(g, x, y, r) {
		g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = 'rgba(0,0,40,.45)'; g.fill();
		g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, TAU); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
	}
	// Fills and outlines the current path as a steel or gold fitting: a joint, an ear, an antenna base.
	function fitting(g, gold) { g.fillStyle = gold ? GOLD : STEEL; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); }
	function wire(g, gold) { g.lineWidth = 4.6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = gold ? GOLD : '#dfe6f2'; g.stroke(); }
	function seam(g, y) { g.fillStyle = 'rgba(0,0,40,.3)'; g.fillRect(-32, y, 64, 1.3); g.fillStyle = 'rgba(255,255,255,.24)'; g.fillRect(-32, y + 1.3, 64, 1); }
	function bodyPath(g, shape) {
		if (shape === 'box') K.rr(g, -25, -CH, 50, CH, 8);
		else if (shape === 'capsule') K.rr(g, -23, -CH - 1, 46, CH + 1, 22.5);
		else if (shape === 'barrel') { g.beginPath(); g.moveTo(-18, -CH); g.lineTo(18, -CH); g.quadraticCurveTo(34, -CH / 2, 18, 0); g.lineTo(-18, 0); g.quadraticCurveTo(-34, -CH / 2, -18, -CH); g.closePath(); }
		else { g.beginPath(); g.moveTo(-14, -CH); g.lineTo(14, -CH); g.lineTo(29, -3); g.quadraticCurveTo(29, 0, 26, 0); g.lineTo(-26, 0); g.quadraticCurveTo(-29, 0, -29, -3); g.closePath(); }
	}
	// Both arms: shoulder, elbow, hand. Angles are measured from hanging straight down and open outward. One arm (aim) can
	// telescope by ext. HAND is left holding where the hands ended up.
	function arms(ctx, A, sx, sy, color, aim, ext) {
		var n, side, ex, ey, len;
		ctx.beginPath();
		for (n = 0; n < 2; n++) {
			side = n ? 1 : -1; len = L2 + (n === aim ? ext : 0);
			ex = side * (sx + Math.sin(A[n * 2]) * L1); ey = sy + Math.cos(A[n * 2]) * L1;
			HAND[n * 2] = ex + side * Math.sin(A[n * 2 + 1]) * len; HAND[n * 2 + 1] = ey + Math.cos(A[n * 2 + 1]) * len;
			ctx.moveTo(side * sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(HAND[n * 2], HAND[n * 2 + 1]);
		}
		ctx.lineWidth = 8.4; ctx.strokeStyle = INK; ctx.stroke();
		ctx.lineWidth = 4.4; ctx.strokeStyle = STEEL; ctx.stroke();
		ctx.beginPath(); ctx.arc(HAND[0], HAND[1], 4.7, 0, TAU); ctx.moveTo(HAND[2] + 4.7, HAND[3]); ctx.arc(HAND[2], HAND[3], 4.7, 0, TAU);
		ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
	}
	// A body in the chatter's colour with its neck, chest panel and shoulder joints, measured from the middle of its
	// bottom edge. rest adds the arms, hanging.
	function chassis(shape, color, rest) {
		return sprite('bot:' + shape + color + (rest ? 'r' : ''), 84, 60, 42, 54, function (g) {
			var sh = SHOULDER[shape], pw = PANEL[shape], n, grad;
			K.rr(g, -8, -CH - 9, 16, 14, 2.5); fitting(g, false);
			g.fillStyle = 'rgba(0,0,40,.3)'; g.fillRect(-7, -CH - 2.6, 14, 1.2);
			bodyPath(g, shape); g.fillStyle = color; g.fill();
			g.save(); g.clip();
			metal(g, -29, 29, -CH, 0);
			// The head throws a shadow across the shoulders.
			grad = g.createLinearGradient(0, -CH, 0, -CH + 11); grad.addColorStop(0, 'rgba(0,0,40,.34)'); grad.addColorStop(1, 'rgba(0,0,40,0)');
			g.fillStyle = grad; g.fillRect(-32, -CH - 2, 64, 13);
			if (shape === 'box') {
				seam(g, -11);
				for (n = 0; n < 4; n++) rivet(g, -19.5 + n * 13, -5.2, 1.5);
			} else if (shape === 'barrel') {
				// Two steel hoops round the drum.
				for (n = 0; n < 2; n++) {
					grad = g.createLinearGradient(-28, 0, 28, 0); grad.addColorStop(0, '#eef2f9'); grad.addColorStop(0.35, '#b4bfd3'); grad.addColorStop(1, '#5d6880');
					g.fillStyle = grad; g.fillRect(-32, n ? -10.4 : -CH + 3.4, 64, 4.6);
					g.fillStyle = 'rgba(10,14,24,.6)'; g.fillRect(-32, n ? -11.4 : -CH + 2.4, 64, 1); g.fillRect(-32, n ? -5.8 : -CH + 8, 64, 1);
				}
				g.fillStyle = 'rgba(255,255,255,.22)'; K.rr(g, -21, -CH + 12, 3.4, 18, 1.7); g.fill();
			} else if (shape === 'capsule') {
				seam(g, -12.5);
				g.fillStyle = 'rgba(255,255,255,.22)'; K.rr(g, -17.5, -CH + 13, 3.2, 15, 1.6); g.fill();
				rivet(g, -13.5, -8, 1.4); rivet(g, 0, -5.4, 1.4); rivet(g, 13.5, -8, 1.4);
			} else {
				seam(g, -13);
				g.beginPath(); g.moveTo(-12.5, -CH + 13); g.lineTo(-19.5, -18); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke();
				for (n = 0; n < 4; n++) rivet(g, -18 + n * 12, -6.3, 2.3);
			}
			g.restore();
			bodyPath(g, shape); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
			// The chest panel: three lamp sockets over a grille. The lamps themselves are drawn live.
			K.rr(g, -pw / 2, -37, pw, 17, 3.5); g.fillStyle = '#18203a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(10,14,24,.8)'; g.stroke();
			g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-pw / 2 + 3, -19.6, pw - 6, 0.9);
			for (n = -1; n <= 1; n++) { K.rr(g, n * pw * 0.27 - 2.3, -34.5, 4.6, 4.6, 1.3); g.fillStyle = '#070b16'; g.fill(); }
			g.fillStyle = 'rgba(255,255,255,.2)'; for (n = 0; n < 3; n++) g.fillRect(-pw / 2 + 4.5, -27.4 + n * 2.3, pw - 9, 1);
			for (n = -1; n <= 1; n += 2) {
				g.beginPath(); g.arc(n * sh[0], -sh[1], 5.6, 0, TAU); fitting(g, false);
				g.beginPath(); g.arc(n * sh[0] - 1.6, -sh[1] - 1.8, 1.6, 0, TAU); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
			}
			if (rest) arms(g, REST, sh[0], -sh[1], color, -1, 0);
		});
	}
	// A wheel at one of eight turns of its spokes: with six spokes, that is all it takes to look as if it rolls.
	function wheel(turn) {
		return sprite('bot:wheel' + turn, 28, 28, 14, 14, function (g) {
			var grad = g.createLinearGradient(-7, -7, 7, 7), n, a;
			g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fillStyle = '#272d3d'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
			g.beginPath(); g.arc(0, 0, 10, 3.5, 4.9); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke();
			grad.addColorStop(0, '#f2f5fb'); grad.addColorStop(1, '#8591aa');
			g.beginPath(); g.arc(0, 0, 7.4, 0, TAU); g.fillStyle = grad; g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(10,14,24,.7)'; g.stroke();
			g.beginPath();
			for (n = 0; n < 3; n++) { a = turn * 0.1309 + n * 1.0472; g.moveTo(-Math.cos(a) * 6.4, -Math.sin(a) * 6.4); g.lineTo(Math.cos(a) * 6.4, Math.sin(a) * 6.4); }
			g.lineWidth = 1.7; g.strokeStyle = '#4b566e'; g.stroke();
			g.beginPath(); g.arc(0, 0, 2.5, 0, TAU); g.fillStyle = '#2a3145'; g.fill();
		});
	}
	// A tank track seen from the side, measured from the ground under its middle: the belt, the well inside it and three
	// road wheels. The tread marks sit at one of six places along the belt: along the top, round the front, back underneath.
	function track(turn) {
		return sprite('bot:track' + turn, 70, 26, 35, 24, function (g) {
			var n, s, a, grad;
			K.rr(g, -32, -22, 64, 22, 11); g.fillStyle = '#242a3a'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
			K.rr(g, -27, -17, 54, 12, 6); g.fillStyle = '#3d4760'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(10,14,24,.7)'; g.stroke();
			for (n = -1; n <= 1; n++) {
				grad = g.createLinearGradient(n * 19 - 4, -15, n * 19 + 4, -7); grad.addColorStop(0, '#eef2f9'); grad.addColorStop(1, '#7f8ba5');
				g.beginPath(); g.arc(n * 19, -11, 4.6, 0, TAU); g.fillStyle = grad; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(10,14,24,.75)'; g.stroke();
				g.beginPath(); g.arc(n * 19, -11, 1.4, 0, TAU); g.fillStyle = '#2a3145'; g.fill();
			}
			g.beginPath();
			for (n = 0; n < 20; n++) {
				s = turn * 1.145 + n * 6.87;
				if (s < 42) { g.moveTo(s - 21, -21.2); g.lineTo(s - 21, -17.8); }
				else if (s < 68.7) { a = (s - 42) / 8.5 - 1.5708; g.moveTo(21 + Math.cos(a) * 6.8, -11 + Math.sin(a) * 6.8); g.lineTo(21 + Math.cos(a) * 10.2, -11 + Math.sin(a) * 10.2); }
				else if (s < 110.7) { g.moveTo(89.7 - s, -4.2); g.lineTo(89.7 - s, -0.8); }
				else { a = (s - 110.7) / 8.5 + 1.5708; g.moveTo(Math.cos(a) * 6.8 - 21, -11 + Math.sin(a) * 6.8); g.lineTo(Math.cos(a) * 10.2 - 21, -11 + Math.sin(a) * 10.2); }
			}
			g.lineWidth = 1.5; g.strokeStyle = '#7a87a3'; g.stroke();
		});
	}
	function nozzle() {
		return sprite('bot:jet', 36, 16, 18, 2, function (g) {
			var grad = g.createLinearGradient(-14, 0, 14, 0);
			grad.addColorStop(0, '#a3aec6'); grad.addColorStop(1, '#3b4459');
			g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.lineTo(14, 12); g.lineTo(-14, 12); g.closePath(); g.fillStyle = grad; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
			g.fillStyle = '#9ff0ff'; g.fillRect(-11.6, 9.4, 23.2, 1.5);
		});
	}
	function foot() {
		return sprite('bot:foot', 26, 14, 13, 12.5, function (g) {
			var grad = g.createLinearGradient(0, -11, 0, 0);
			grad.addColorStop(0, '#c3ccde'); grad.addColorStop(1, '#55607a');
			g.beginPath(); g.moveTo(-11, 0); g.lineTo(-11, -4.5); g.quadraticCurveTo(-11, -10.5, -4.5, -10.5); g.lineTo(4.5, -10.5); g.quadraticCurveTo(11, -10.5, 11, -4.5); g.lineTo(11, 0); g.closePath();
			g.fillStyle = grad; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
			g.fillStyle = 'rgba(255,255,255,.45)'; K.rr(g, -7, -9, 8.5, 1.7, 0.85); g.fill();
			g.fillStyle = 'rgba(0,0,40,.35)'; g.fillRect(-10, -3, 20, 1.1);
		});
	}
	// The soft shadow under a robot standing on the ground.
	function shade(rx, ry, alpha) { return sprite('bot:shade' + rx, rx * 2 + 2, ry * 2 + 2, rx + 1, ry + 1, function (g) { K.shadow(g, 0, 0, rx, ry, alpha); }); }
	// The charging post a robot plugs into.
	function post() {
		return sprite('bot:post', 22, 26, 11, 24, function (g) {
			var grad = g.createLinearGradient(-8, 0, 8, 0);
			grad.addColorStop(0, '#7f8ba6'); grad.addColorStop(1, '#2c3448');
			K.rr(g, -8, -20, 16, 20, 3.5); g.fillStyle = grad; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
			g.beginPath(); g.moveTo(1.6, -17); g.lineTo(-3.6, -9.4); g.lineTo(-0.4, -9.4); g.lineTo(-1.6, -3.6); g.lineTo(3.6, -11.6); g.lineTo(0.4, -11.6); g.closePath(); g.fillStyle = GOLD; g.fill();
		});
	}
	// The back of the head, seen for a moment while it turns right round.
	function rear(color) {
		return sprite('bot:rear' + color, 74, 60, 37, 58, function (g) {
			var n;
			g.translate(-37, -58);
			K.rr(g, 2, 2, 70, HH, 13); g.fillStyle = color; g.fill();
			g.save(); g.clip(); metal(g, 2, 72, 2, 58); g.restore();
			K.rr(g, 2, 2, 70, HH, 13); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
			K.rr(g, 13, 11, 48, 38, 7); g.fillStyle = 'rgba(0,0,40,.22)'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(10,14,24,.6)'; g.stroke();
			g.fillStyle = 'rgba(10,14,24,.72)'; for (n = 0; n < 5; n++) { K.rr(g, 20, 16.4 + n * 5.8, 34, 2.6, 1.3); g.fill(); }
			rivet(g, 8.5, 9, 1.6); rivet(g, 65.5, 9, 1.6); rivet(g, 8.5, 51, 1.6); rivet(g, 65.5, 51, 1.6);
		});
	}
	function bulb(g, x, y, r, lamp) {
		g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = lamp; g.fill(); g.fillStyle = 'rgba(10,14,34,.5)'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
		g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.32, 0, TAU); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
	}
	// The antenna, on a head whose top edge is y = 24 and whose middle is x = 45. Its light is unlit here and lit live.
	function aerial(g, kind, gold, lamp) {
		var tip = TIPS[kind], n;
		if (kind === 'twin') {
			g.beginPath(); g.moveTo(41, 25); g.lineTo(45 - tip[0], 25 + tip[1]); g.moveTo(49, 25); g.lineTo(45 + tip[0], 25 + tip[1]); wire(g, gold);
			bulb(g, 45 - tip[0], 24 + tip[1], tip[2], lamp); bulb(g, 45 + tip[0], 24 + tip[1], tip[2], lamp);
			return;
		}
		g.beginPath(); g.arc(45, 25, 6.5, PI, 0); g.closePath(); fitting(g, gold);
		g.beginPath(); g.moveTo(45, 19);
		if (kind === 'spring') { for (n = 0; n < 4; n++) g.lineTo(45 + (n % 2 ? 4 : -4), 17.2 - n * 1.9); g.lineTo(45, 10.5); }
		else g.lineTo(45, kind === 'dish' ? 15.5 : 12);
		wire(g, gold);
		if (kind === 'dish') {
			g.beginPath(); g.arc(45, 7.5, 9, 0.12, PI - 0.12); g.closePath(); fitting(g, gold);
			g.beginPath(); g.moveTo(45, 8.4); g.lineTo(45, 6.6); wire(g, gold);
		}
		bulb(g, 45, 24 + tip[1], tip[2], lamp);
	}
	// The head is painted once and kept: the shell, the antenna and whatever the screen is showing. It is painted again
	// only when the chatter's picture arrives, the screen changes to an emoji and back, or the robot changes size.
	// The middle of its bottom edge is the point (45, 80).
	function paintHead(c, mode, X) {
		var d = c.d, p = c.p, cv = d.head || (d.head = document.createElement('canvas')), gold = p.member, s = d.S, x = 16, y = 30.5, w = 58, h = 39, g, iw, ih, n;
		iw = Math.ceil(HCW * s) + 1; ih = Math.ceil(HCH * s) + 1;
		if (cv.width !== iw || cv.height !== ih) { cv.width = iw; cv.height = ih; }
		g = cv.getContext('2d');
		g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, iw, ih); g.setTransform(s, 0, 0, s, Math.round(45 * s) - 45 * s, Math.round(80 * s) - 80 * s);
		g.lineCap = g.lineJoin = 'round';
		aerial(g, d.aerial, gold, d.lamp);
		K.rr(g, 4.5, 43, 8, 17, 3); fitting(g, gold); K.rr(g, 77.5, 43, 8, 17, 3); fitting(g, gold);
		// The shell, in the robot's own paint.
		K.rr(g, 10, 24, 70, HH, 13); g.fillStyle = p.color; g.fill();
		g.save(); g.clip(); metal(g, 10, 80, 24, 80);
		g.fillStyle = 'rgba(255,255,255,.32)'; K.rr(g, 18, 25.8, 38, 2.2, 1.1); g.fill();
		g.restore();
		K.rr(g, 10, 24, 70, HH, 13); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
		// The dark frame round the glass, then a power light and speaker slots on the chin.
		K.rr(g, 13.5, 28, 63, 44, 9.5); g.fillStyle = '#121829'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = gold ? GOLD : 'rgba(255,255,255,.3)'; g.stroke();
		g.beginPath(); g.arc(71, 76, 1.7, 0, TAU); g.fillStyle = '#7dff8a'; g.fill();
		g.fillStyle = 'rgba(0,0,40,.4)'; for (n = 0; n < 4; n++) g.fillRect(19 + n * 3.2, 74.3, 1.5, 3.6);
		// The glass: an emoji, the chatter's picture, or their initial on a screen tinted with their colour.
		g.save(); K.rr(g, x, y, w, h, 7); g.clip();
		if (mode) {
			g.fillStyle = mode === BOLT ? '#33230a' : '#0d1730'; g.fillRect(x, y, w, h);
			g.drawImage(X.emoji(mode), 45 - 18, y + h / 2 - 18.5, 36, 36);
		} else if (p.photo) {
			iw = p.photo.naturalWidth; ih = p.photo.naturalHeight; n = Math.max(w / iw, h / ih);
			g.fillStyle = p.color; g.fillRect(x, y, w, h);
			try { g.drawImage(p.photo, (iw - w / n) / 2, (ih - h / n) * 0.4, w / n, h / n, x, y, w, h); } catch (_) {}
		} else {
			g.fillStyle = p.color; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(8,12,34,.5)'; g.fillRect(x, y, w, h);
			g.font = K.font(31, 900); g.textAlign = 'center'; g.textBaseline = 'middle';
			g.fillStyle = 'rgba(0,0,30,.4)'; g.fillText(p.initial, 46, y + h / 2 + 2.6);
			g.fillStyle = '#ffffff'; g.fillText(p.initial, 45, y + h / 2 + 1.2);
		}
		// Scan lines, a shadow under the frame and two streaks of light across the glass.
		g.fillStyle = 'rgba(0,0,30,.13)'; for (n = y + 1.5; n < y + h; n += 3) g.fillRect(x, n, w, 1);
		K.rr(g, x, y, w, h, 7); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,30,.35)'; g.stroke();
		g.beginPath(); g.moveTo(x, y); g.lineTo(x + 25, y); g.lineTo(x + 9, y + h); g.lineTo(x, y + h); g.closePath(); g.fillStyle = 'rgba(255,255,255,.13)'; g.fill();
		g.beginPath(); g.moveTo(x + 30, y); g.lineTo(x + 36, y); g.lineTo(x + 20, y + h); g.lineTo(x + 14, y + h); g.closePath(); g.fillStyle = 'rgba(255,255,255,.09)'; g.fill();
		g.restore();
		d.mode = mode; d.photo = p.photo;
	}

	// ---- Parts that move, drawn live ----
	// A jet of flame pointing down from y, its tip swept back by bend.
	function flame(ctx, y, w, len, bend, color) {
		ctx.beginPath(); ctx.moveTo(-w, y); ctx.quadraticCurveTo(-w * 0.9, y + len * 0.55, bend, y + len); ctx.quadraticCurveTo(w * 0.9, y + len * 0.55, w, y); ctx.closePath();
		ctx.fillStyle = color; ctx.fill();
	}
	// The antenna light when lit: a bright bulb and its glow. A twin antenna has one on each side.
	function lamps(ctx, tip, x, y, color, spread) {
		var n, px;
		for (n = tip[0] ? -1 : 1; n <= 1; n += 2) {
			px = x + n * tip[0];
			ctx.beginPath(); ctx.arc(px, y, tip[2] - 0.5, 0, TAU); ctx.fillStyle = color; ctx.fill();
			ctx.beginPath(); ctx.arc(px - tip[2] * 0.2, y - tip[2] * 0.2, tip[2] * 0.4, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
			K.glow(ctx, px, y, tip[2] * spread, color, 0.8, true);
		}
	}
	// Plugged in: a battery on the chest fills cell by cell and glows brighter as it goes.
	function battery(ctx, c, pw, top) {
		var f = K.clamp(c.t / 3.2, 0, 1), w = pw - 9, x = -pw / 2 + 3.2, y = top + 3, cw = (w - 1.6) / 4, lit = Math.floor(f * 4 + 0.001), n;
		ctx.fillStyle = '#0a0f1c'; ctx.fillRect(x - 1.6, y - 1.6, w + 3.2, 14.2); ctx.fillRect(x + w + 1.6, y + 3, 2.2, 5);
		ctx.lineWidth = 1.2; ctx.strokeStyle = '#dfe6f2'; ctx.strokeRect(x - 0.9, y - 0.9, w + 1.8, 12.8);
		ctx.fillStyle = f >= 1 ? '#7dff8a' : f > 0.5 ? '#c8f55a' : '#ffd43b';
		for (n = 0; n < 4; n++) if (n < lit || (n === lit && Math.floor(c.t * 6) % 2)) ctx.fillRect(x + 1.3 + n * cw, y + 1.3, cw - 1, 8.4);
		K.glow(ctx, 0, y + 5.5, 24 + f * 16, '#7dff8a', 0.25 + 0.45 * f, true);
	}

	function drawBot(ctx, c, gy, X) {
		var d = c.d, p = c.p, a = c.act, now = X.clock, M = X.M, drive = d.drive, base = BASE[drive], sh = SHOULDER[d.shape], air = c.y < 0, moving = X.moving(c);
		var grow = grown(c, now), kk = d.kk = d.kq * grow, hover = drive === 'hover', hot = now - d.tipAt < TIP, boost = air && (a === 'jump' || a === 'enter');
		var by = c.squash * 4, lean = c.rot ? 0 : d.lean, lf = 0, rf = 0, stride = 0, pulse = 0, turn = d.turn, sx = 1, back = false, tip = TIPS[d.aerial], lx, hx, hb, n, s, x, y, len, plain, lit, col, pw;
		if (!d.head) return;
		// Its pictures are kept at the size it is shown, which is larger while a tip has it glowing.
		s = M.a * d.kq * (c.big > 0 ? 1.35 : 1);
		if (s !== d.S) { d.S = s; paintHead(c, d.mode, X); }
		S = s; FAST = !c.rot && M.a === M.d && (grow === 1 || grow === 1.35);
		// How each drive carries the body: hoverers bob, walkers stomp, tanks rumble.
		if (hover) by -= Math.sin(now * 2.7 + d.ph * TAU) * 3;
		else if (drive === 'legs' && moving && !air) { s = Math.sin(d.gait); by -= Math.abs(s) * 3; lean += s * 0.045; lf = Math.max(0, s) * 6.5; rf = Math.max(0, -s) * 6.5; stride = Math.cos(d.gait) * d.stride * c.dir; }
		else if (drive === 'tracks' && moving && !air) by += Math.sin(now * 46) * 0.6;
		if (a === 'dance') by -= Math.abs(Math.sin(c.t * 2.4 * PI)) * 2.5;
		if (a === 'beep' && c.t < 1.26) pulse = Math.max(0, 1 - (c.t % 0.42) / 0.2);
		// A lean is drawn as a shift, the head further than the body, so that no picture is ever turned.
		lx = d.sway + lean * 30; hx = lean * 58 + d.look; hb = d.hy - base - CH - NECK + 1;
		if (c.big > 0) K.glow(ctx, c.x, gy - 70 * kk + c.y, 120 * kk, GOLD, (hot ? 0.6 + (K.calm ? 0 : 0.2 * Math.sin(now * 21)) : 0.42) * K.clamp(c.big, 0, 1), true);
		// The shadow stays on the ground and shrinks as the robot rises.
		n = hover ? 31 : drive === 'tracks' ? 41 : 37; s = (1 + c.y / 600) * kk;
		if (!FAST || air) K.shadow(ctx, c.x, gy + 4, n * s, (hover ? 7 : 9.5) * s, hover ? 0.3 : 0.42);
		ctx.save();
		ctx.lineCap = ctx.lineJoin = 'round';
		if (FAST) { OX = Math.round(M.a * c.x + M.e); OY = Math.round(M.d * (gy + c.y) + M.f); BX = OX + Math.round(lx * S); BY = OY + Math.round(by * S); }
		else { ctx.translate(c.x, gy + c.y); ctx.scale(kk, kk); if (c.rot) { ctx.translate(0, -62); ctx.rotate(c.rot); ctx.translate(0, 62); } }
		UP = false; LX = lx; LY = by;
		if (FAST && !air) { frame(ctx, false, false); put(ctx, shade(n, hover ? 7 : 9.5, hover ? 0.3 : 0.42), 0, 4, n + 1, hover ? 8 : 10.5); }
		// Lines that pass behind the body: the charging cable to its post, and a walker's legs.
		if (a === 'charge' || drive === 'legs') {
			frame(ctx, false, true);
			s = a === 'charge' ? K.back(c.t / 0.3) * K.clamp((4.4 - c.t) / 0.25, 0, 1) : 0;
			if (s > 0.02) {
				x = -c.dir * 54;
				ctx.beginPath(); ctx.moveTo(x + c.dir * 7, -17 * s); ctx.quadraticCurveTo(x * 0.6, 5, lx - c.dir * 17, by - base - 9);
				ctx.lineWidth = 4.6; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#ff9f43'; ctx.stroke();
				ctx.drawImage(post(), x - 13.75 * s, -30 * s, 27.5 * s, 32.5 * s);
			}
			if (drive === 'legs') {
				y = by - base - 4;
				ctx.beginPath(); ctx.moveTo(lx - 11.5, y); ctx.lineTo(stride - 12.5, -8 - lf); ctx.moveTo(lx + 11.5, y); ctx.lineTo(12.5 - stride, -8 - rf);
				ctx.lineWidth = 11; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 6.8; ctx.strokeStyle = '#8f9bb3'; ctx.stroke();
				frame(ctx, false, false);
				put(ctx, foot(), stride - 12.5, -lf, 13, 12.5); put(ctx, foot(), 12.5 - stride, -rf, 13, 12.5);
			}
		}
		// The pictures: jet, body and head riding together, then wheels or tracks flat on the ground in front of them.
		frame(ctx, true, false);
		if (hover) put(ctx, nozzle(), 0, -base - 5, 18, 2);
		put(ctx, chassis(d.shape, p.color, d.rest), 0, -base, 42, 54);
		if (turn) { sx = Math.cos(turn); back = sx < 0; sx = Math.max(0.05, Math.abs(sx)); }
		plain = !turn && !pulse && Math.abs(d.tilt) < 0.004;
		if (plain) put(ctx, d.head, hx, hb, 45, 80);
		if (drive === 'wheels') {
			frame(ctx, false, false);
			n = wheel(Math.min(7, Math.floor((((d.roll / 12) % 1.0472) + 1.0472) % 1.0472 / 0.1309)));
			put(ctx, n, -19, -12, 14, 14); put(ctx, n, 19, -12, 14, 14);
		} else if (drive === 'tracks') { frame(ctx, false, false); put(ctx, track(Math.min(5, Math.floor((((d.roll % 6.87) + 6.87) % 6.87) / 1.145))), 0, 0, 35, 24); }
		// The pool of light under a hoverer.
		if (hover && c.y > -70 && !c.rot) { frame(ctx, false, true); ctx.scale(1, 0.26); K.glow(ctx, 0, (1 - c.y / kk) / 0.26, 36, '#5ad8ff', 0.5 * (1 + c.y / 70), true); ctx.scale(1, 1 / 0.26); }
		// From here on, lines and lights on the body.
		frame(ctx, true, true);
		if (hover || boost) {
			y = hover ? 7 - base : -5; len = (boost ? (c.vy < 0 ? 32 : 16) : moving ? 14 : 10) * (0.8 + Math.random() * 0.4);
			K.glow(ctx, 0, y + 5, boost ? 32 : 18, boost ? '#ff9f43' : '#5ad8ff', boost ? 0.85 : 0.6, true);
			flame(ctx, y, boost ? 9 : 7, len, -lean * 80, boost ? '#ff9f43' : '#4dc8ff'); flame(ctx, y, boost ? 4.6 : 3.4, len * 0.62, -lean * 50, boost ? '#fff2a8' : '#eafcff');
		}
		pw = PANEL[d.shape];
		if (a === 'charge') battery(ctx, c, pw, -base - 37);
		else {
			// Chest lamps tick over one at a time, and all flash when the owner talks, the robot dances or a tip lands.
			n = now - d.chatAt < 1.5 || a === 'dance' || hot ? (Math.floor(now * 9) % 2 ? -1 : 3) : Math.floor(now * 2.6 + d.ph * 9) % 4;
			for (s = 0; s < 3; s++) if (n === -1 || n === s) { ctx.fillStyle = CHEST[s]; ctx.fillRect((s - 1) * pw * 0.27 - 1.7, -base - 33.9, 3.4, 3.4); }
		}
		// The antenna light: a slow heartbeat, a flutter when the owner talks, gold while a tip crackles.
		lit = hot || now - d.chatAt < 1.5 ? Math.sin(now * 34) > -0.3 : pulse > 0 || now - d.lampAt < 0.22 || (a === 'charge' && d.full) || (now * 0.42 + d.ph) % 1 < 0.13;
		col = hot ? GOLD : d.lamp; len = hot || now - d.chatAt < 1.5 || pulse > 0 ? 5.2 : 3.6;
		if (!plain) {
			// The head tilting, swelling with a beep or turning right round for !spin.
			ctx.save(); ctx.translate(hx, hb); ctx.rotate(d.tilt); ctx.scale(sx * (1 + pulse * 0.06), 1 + pulse * 0.06);
			loose(ctx, d.head, 0, 0, 45, 80);
			if (back) loose(ctx, rear(p.color), 0, 0, 37, 58);
			if (lit) lamps(ctx, tip, 0, tip[1] - HH, col, len);
			ctx.restore();
		} else if (lit) lamps(ctx, tip, hx, hb - HH + tip[1], col, len);
		if (!d.rest) {
			arms(ctx, d.arm, sh[0], -base - sh[1], p.color, d.aim, d.ext);
			d.ax = c.x + kk * (lx + HAND[d.aim * 2]); d.ay = gy + c.y + kk * (by + HAND[d.aim * 2 + 1]);
			if ((a === 'duel' || a === 'hug') && !c.both && c.mate) K.glow(ctx, HAND[d.aim * 2], HAND[d.aim * 2 + 1], 11, a === 'duel' ? (c.lead ? '#ff5d6c' : '#4dc3ff') : '#ff8fb3', 0.5 + 0.3 * Math.sin(now * 22), true);
		}
		// Where the head is on the street, for the effects drawn over the crowd.
		d.hx = c.x + kk * (lx + hx); d.hw = gy + c.y + kk * (by + hb - 28);
		ctx.restore();
	}

	// ---- Effects drawn over the whole crowd ----
	// !beep: rings of sound spread from the head.
	function rings(ctx, c) {
		var d = c.d, n, age;
		for (n = 0; n < 3; n++) {
			age = c.t - n * 0.42;
			if (age <= 0 || age >= 0.85) continue;
			ctx.globalAlpha = Math.min(1, 1.5 - age / 0.57);
			ctx.beginPath(); ctx.arc(d.hx, d.hw, (40 + 56 * K.out(age / 0.85)) * d.kk, 0, TAU);
			ctx.lineWidth = 7.5 * d.kk; ctx.strokeStyle = 'rgba(10,14,24,.35)'; ctx.stroke();
			ctx.lineWidth = 4 * d.kk; ctx.strokeStyle = '#9ff0ff'; ctx.stroke();
		}
		ctx.globalAlpha = 1;
	}
	// !scan: a green fan of light from under the screen sweeps the ground ahead, out and back.
	function fan(ctx, c) {
		var d = c.d, kk = d.kk, t = c.t, ex = d.hx + c.dir * 14 * kk, ey = d.hw + 25 * kk, gy = c.gy + 3;
		var x = ex + c.dir * (36 + 118 * (0.5 - 0.5 * Math.cos(t * TAU / 1.3))) * kk, w = 15 * kk;
		ctx.globalAlpha = K.clamp(t / 0.2, 0, 1) * K.clamp((2.7 - t) / 0.3, 0, 1);
		ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(x - w, gy); ctx.lineTo(x + w, gy); ctx.closePath();
		ctx.fillStyle = 'rgba(100,255,150,.26)'; ctx.fill(); ctx.lineWidth = 1.4 * kk; ctx.strokeStyle = 'rgba(170,255,200,.65)'; ctx.stroke();
		ctx.beginPath(); ctx.ellipse(x, gy, w, 3 * kk, 0, 0, TAU); ctx.fillStyle = 'rgba(150,255,190,.8)'; ctx.fill();
		K.glow(ctx, x, gy, 28 * kk, '#5dff9a', 0.6, true);
		K.glow(ctx, ex, ey, 9 * kk, '#5dff9a', 0.9, true);
		ctx.globalAlpha = 1;
	}
	// !duel: each robot's laser reaches the middle, where the two beams push against each other.
	function beam(ctx, c, X) {
		var d = c.d, o = c.mate, kk = d.kk, mx = (c.x + o.x) / 2, my = X.GY - 62, u = K.clamp(c.t / 0.18, 0, 1), col = c.lead ? '#ff5d6c' : '#4dc3ff';
		var x = K.lerp(d.ax, mx, u), y = K.lerp(d.ay, my, u) + (Math.random() - 0.5) * 2;
		ctx.lineCap = 'round';
		ctx.beginPath(); ctx.moveTo(d.ax, d.ay); ctx.lineTo(x, y);
		ctx.lineWidth = 6 * kk; ctx.strokeStyle = col; ctx.stroke(); ctx.lineWidth = 2.2 * kk; ctx.strokeStyle = '#ffffff'; ctx.stroke();
		K.glow(ctx, d.ax, d.ay, 13 * kk, col, 0.9, true);
		if (c.lead && u >= 1) K.glow(ctx, mx, my, (20 + (K.calm ? 4 : Math.random() * 9)) * (0.7 + c.t), '#fff3b0', 0.95, true);
	}
	// !hug: where the two hands touch, a heart of sparks flickers into shape.
	function heart(ctx, c, X) {
		var o = c.mate, mx = (c.x + o.x) / 2, my = X.GY - 104, s = K.back(c.t / 0.3) * K.clamp((1.7 - c.t) / 0.25, 0, 1), n, a;
		if (s <= 0.02) return;
		ctx.lineJoin = 'round';
		ctx.beginPath();
		for (n = 0; n < 20; n++) {
			a = n / 20 * TAU;
			ctx.lineTo(mx + (16 * Math.pow(Math.sin(a), 3) + K.rand(-1, 1)) * s, my - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + K.rand(-1, 1)) * s);
		}
		ctx.closePath();
		ctx.lineWidth = 6.5 * s; ctx.strokeStyle = 'rgba(255,80,135,.6)'; ctx.stroke(); ctx.lineWidth = 2.2 * s; ctx.strokeStyle = '#fff0f5'; ctx.stroke();
		K.glow(ctx, mx, my, 36 * s, '#ff6f9c', 0.5, true);
	}
	// A tip: forks of lightning leap off the robot in every direction. New forks are picked many times a second.
	function strike(d) {
		var list = d.bolts || (d.bolts = [[], [], [], []]), n, m, b, a0, a, r;
		for (n = 0; n < 4; n++) {
			b = list[n]; b.length = 0; a0 = (n + Math.random()) * 1.5708;
			for (m = 0; m < 5; m++) { a = a0 + (m % 2 ? 0.13 : -0.13) + K.rand(-0.07, 0.07); r = 0.66 + m * 0.2 + K.rand(-0.04, 0.04); b.push(Math.cos(a) * 50 * r, Math.sin(a) * 74 * r - 68); }
		}
	}
	function crackle(ctx, c, X) {
		var d = c.d, list = d.bolts, kk = d.kk, ox = c.x, oy = c.gy + c.y, n, m, b;
		ctx.lineJoin = ctx.lineCap = 'round';
		ctx.beginPath();
		for (n = 0; n < list.length; n++) {
			b = list[n];
			for (m = 0; m < b.length; m += 2) { if (m) ctx.lineTo(ox + b[m] * kk, oy + b[m + 1] * kk); else ctx.moveTo(ox + b[m] * kk, oy + b[m + 1] * kk); }
		}
		ctx.globalAlpha = K.clamp((TIP - (X.clock - d.tipAt)) / 0.5, 0, 1);
		ctx.lineWidth = 6 * kk; ctx.strokeStyle = 'rgba(255,196,40,.55)'; ctx.stroke(); ctx.lineWidth = 2 * kk; ctx.strokeStyle = '#fffbe0'; ctx.stroke();
		ctx.globalAlpha = 1;
	}

	// ---- What each robot is doing ----
	// Bends one arm so its hand lands on a point of the street, telescoping when the point is out of reach.
	function reach(c, s, wx, wy) {
		var d = c.d, side = s ? 1 : -1, sh = SHOULDER[d.shape], dx = side * ((wx - c.x) / d.kk - d.sway) - sh[0], dy = (wy - c.gy - c.y) / d.kk + BASE[d.drive] + sh[1];
		var dist = Math.sqrt(dx * dx + dy * dy), th = Math.atan2(dx, dy);
		if (dist >= L1 + L2) { AT[s] = AT[s + 1] = th; AT[4] = Math.min(18, dist - L1 - L2); return; }
		dist = Math.max(dist, 3);
		AT[s] = th - Math.acos(K.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
		AT[s + 1] = Math.atan2(dx - Math.sin(AT[s]) * L1, dy - Math.cos(AT[s]) * L1);
	}
	// Where the arms should be: upper arm and forearm for the left arm then the right, how far the reaching arm
	// telescopes, and how far the head slides to one side. Returns how far the head should tilt.
	function pose(c, X, moving, air) {
		var d = c.d, a = c.act, t = c.t, now = X.clock, o = c.mate, side = o ? (o.x > c.x ? 1 : -1) : c.dir, s = side > 0 ? 2 : 0, f = 2 - s, tilt = 0, w;
		AT[0] = AT[2] = REST[0]; AT[1] = AT[3] = REST[1]; AT[4] = AT[5] = 0; d.aim = side > 0 ? 1 : 0;
		if (a === 'fly') { w = Math.sin(now * 22) * 0.4; AT[0] = 2.5 + w; AT[2] = 2.5 - w; AT[1] = AT[3] = 2.9; }
		else if (a === 'dance') {
			// The robot dance: upper arms straight out, forearms snapping up or down at right angles on each beat.
			w = Math.floor(t * 2.4) % 4;
			AT[0] = AT[2] = 1.5708; AT[1] = w === 0 || w === 2 ? PI : 0; AT[3] = w === 1 || w === 2 ? PI : 0;
			tilt = w % 2 ? 0.2 : -0.2;
		} else if (a === 'wave') { AT[s] = 1.95; AT[s + 1] = PI + (Math.floor(t * 5) % 2 ? 0.6 : -0.45); AT[f] = 0.75; AT[f + 1] = -0.55; tilt = side * 0.07; }
		else if (a === 'hug') {
			if (c.both && o) { reach(c, s, (c.x + o.x) / 2, X.GY - 60); tilt = side * 0.1; }
			else { AT[s] = 1.1; AT[s + 1] = 1.5; }
			AT[f] = 0.5; AT[f + 1] = 0.5;
		} else if (a === 'duel') { AT[s] = 1.45; AT[s + 1] = 1.62; AT[f] = 0.8; AT[f + 1] = -0.6; }
		else if (a === 'beep') { AT[0] = AT[2] = 1; AT[1] = AT[3] = 2.5; }
		else if (a === 'scan') { AT[s] = 0.95; AT[s + 1] = 1.3; tilt = side * 0.12; }
		else if (a === 'spin') { w = Math.sin(K.clamp(t / 1.15, 0, 1) * PI); AT[0] = AT[2] = 0.2 + w * 1.2; AT[1] = AT[3] = 0.04 + w * 1.4; }
		else if (a === 'charge') { if (d.full) { AT[0] = AT[2] = 2.3; AT[1] = AT[3] = 2.8; } else { AT[0] = AT[2] = 0.06; AT[1] = AT[3] = 0; } }
		else if (air && (a === 'jump' || a === 'enter')) { if (d.cheer) { AT[0] = AT[2] = 2.4; AT[1] = AT[3] = 2.8; } else { AT[0] = AT[2] = 0.85; AT[1] = AT[3] = 0.5; } }
		else if (now - d.tipAt < TIP) { w = Math.sin(now * 19) * 0.14; AT[0] = 2.3 + w; AT[2] = 2.3 - w; AT[1] = AT[3] = 2.85; }
		else if (moving && d.drive === 'legs') { w = Math.sin(d.gait) * 0.3; AT[0] = 0.25 + w; AT[2] = 0.25 - w; }
		else if (a === 'idle') {
			// Now and then a robot turns its head to look about.
			w = now * 0.17 + d.ph * 7;
			if (w % 1 < 0.3) AT[5] = Math.floor(w) % 2 ? 3.5 : -3.5;
		}
		return tilt;
	}
	function stepBot(c, dt, X) {
		var d = c.d, a = c.act, now = X.clock, moving = X.moving(c), air = c.y < 0, o = c.mate, sway = 0, n, s, mode;
		d.kk = d.kq * grown(c, now);
		if (a !== d.was) {
			if (a === 'jump') K.fx.spark(c.x, c.gy + c.y, '#ffb347', 9, 260, 4, 0.4);
			// A duel is fought from further apart than a hug, so the lasers have room to meet.
			if (a === 'duel' && o && !c.met) c.tx = K.clamp(c.tx + (c.tx < o.tx ? -1 : 1) * 38, 40, X.st.W - 40);
			if (a === 'dance') { d.beat = -1; K.fx.pop(C(0x266B), c.x, c.gy - 150 * c.k, '#9ff0ff', 34); }
			d.was = a;
		}
		// Wheels and treads turn with the ground covered; a walker's stride lengthens with its speed.
		if (c.moved) d.roll += c.dir * c.moved / d.kk;
		else if (a === 'fly') d.roll += dt * 90;
		if (moving) { s = Math.sqrt(c.speed / 54); d.gait += dt * 6.9 * s; d.stride = Math.min(8, 4 * s); }
		if (d.drive === 'legs' && moving && !air) {
			s = Math.sin(d.gait) > 0;
			if (s !== d.foot) { d.foot = s; d.hv += 16; K.fx.spark(c.x + (s ? 11 : -11) * d.kk, c.gy + 2, '#aab4c8', 1, 90, 3, 0.22); }
		}
		// The body leans into a move and rocks back as it stops. The head rides on a sprung neck.
		s = moving && !air ? c.dir * LEAN[d.drive] * K.clamp(c.speed / 110, 0.6, 1.5) : 0;
		d.lv += ((s - d.lean) * 110 - d.lv * 10) * dt; d.lean += d.lv * dt;
		if (d.air && !air) d.hv += 18 + c.squash * 50;
		d.air = air;
		d.hv += (-d.hy * 260 - d.hv * 13) * dt; d.hy += d.hv * dt;
		// The screen: a lightning bolt after a tip, a face after a duel, the owner's emoji when they talk, else their picture.
		mode = now - d.tipAt < TIP ? BOLT : now < d.faceTo ? d.face : now - d.emoAt < 1.5 ? d.emo : '';
		if (mode !== d.mode || c.p.photo !== d.photo) paintHead(c, mode, X);
		if (a === 'dance') {
			n = Math.floor(c.t * 2.4);
			if (n !== d.beat) { d.beat = n; d.lampAt = now; if (n % 4 === 3 && c.y >= 0) c.vy = -190; }
			sway = n % 2 ? 4 : -4;
		} else if (a === 'duel' && c.both && o) sway = o.x > c.x ? -2.5 : 2.5;
		else if (a === 'spin' && !d.rung && c.t >= 1.15) { d.rung = true; d.lampAt = now; d.hv -= 26; K.fx.spark(c.x, c.gy - 122 * d.kk, '#ffffff', 7, 200, 4, 0.35); }
		else if (a === 'charge' && !d.full && c.t >= 3.2) { d.full = true; K.fx.spark(c.x, c.gy - 48 * d.kk, '#7dff8a', 16, 320, 5, 0.5); if (c.y >= 0) c.vy = -240; }
		// Sparks that keep coming while something is going on.
		if (now >= d.fxAt) {
			d.fxAt = now + 0.07;
			if (now - d.tipAt < TIP) { strike(d); if (Math.random() < 0.4) K.fx.spark(c.x + K.rand(-40, 40) * d.kk, c.gy + c.y - K.rand(10, 125) * d.kk, '#ffe066', 1, 200, 3, 0.3); }
			if (a === 'fly') K.fx.spark(c.x, c.gy + c.y - 60 * d.kk, '#9fe8ff', 1, 220, 3, 0.3);
			else if (a === 'duel' && c.both && c.lead && o && c.t > 0.18) K.fx.spark((c.x + o.x) / 2, X.GY - 62, '#fff3b0', 2, 300, 4, 0.3);
			else if (a === 'hug' && c.both && c.lead && o && Math.random() < 0.5) K.fx.spark((c.x + o.x) / 2, X.GY - 60, '#ffb3c8', 1, 170, 3, 0.3);
			else if (a === 'charge' && !d.full && Math.random() < 0.3) K.fx.spark(c.x - c.dir * 17 * d.kk, c.gy - (BASE[d.drive] + 9) * d.kk, '#ffe066', 1, 130, 3, 0.25);
		}
		// Arms ease toward their pose. Once they hang at rest again the body picture carries them.
		s = pose(c, X, moving, air);
		mode = a === 'dance' || a === 'wave' ? 22 : 14;
		d.rest = AT[4] === 0 && d.ext < 0.05;
		for (n = 0; n < 4; n++) { d.arm[n] = K.approach(d.arm[n], AT[n], mode, dt); if (AT[n] !== REST[n] || Math.abs(d.arm[n] - REST[n]) > 0.012) d.rest = false; }
		d.ext = K.approach(d.ext, AT[4], 14, dt); d.tilt = K.approach(d.tilt, s, 14, dt); d.sway = K.approach(d.sway, sway, 14, dt); d.look = K.approach(d.look, AT[5], 9, dt);
		d.turn = a === 'spin' && c.t < 1.15 ? TAU * K.ease(c.t / 1.15) : 0;
	}

	window.SSNBotSquad = window.SSNCrowd.run({
		room: 70, gap: 44, heart: 150, windup: 1.1, jump: 600,
		alias: { hi: 'wave', boogie: 'dance', boost: 'jump', zap: 'duel' },
		demo: ['!jump', '!wave', '!dance', '!hug', '!duel', '!beep', '!scan', '!spin', '!charge', '!boost', '!hi', '!boogie', '!zap', '!beep', '!scan', '!spin', '!charge'],
		// The top of the antenna, so the name sits just above it. The kit multiplies this by its own size for the robot.
		top: function (c) { var d = c.d; return (BASE[d.drive] + CH + NECK - 1 + HH + TALL[d.aerial] + (d.drive === 'hover' ? 2 : 0)) * d.kk / c.k; },
		// A newcomer's build comes from who they are, so the same chatter always gets the same robot.
		join: function (c, msg, X) {
			var d = c.d, key = c.p.key;
			d.shape = SHAPES[Math.floor(K.hash('shape:' + key) * 4)]; d.drive = DRIVES[Math.floor(K.hash('drive:' + key) * 4)];
			d.aerial = AERIALS[Math.floor(K.hash('aerial:' + key) * 4)]; d.lamp = LAMPS[Math.floor(K.hash('lamp:' + key) * 4)]; d.ph = K.hash('phase:' + key);
			// One of five sizes, near the size the kit gave it, so that robots of a size can share their pictures.
			d.kq = d.kk = Math.round(c.k * 16) / 16; d.S = X.st.k * d.kq;
			d.arm = REST.slice(); d.rest = true; d.ext = 0; d.aim = 1; d.lean = 0; d.lv = 0; d.hy = 0; d.hv = 0; d.tilt = 0; d.sway = 0; d.look = 0; d.roll = 0; d.turn = 0; d.gait = 0; d.stride = 4;
			d.was = ''; d.air = true; d.foot = false; d.beat = -1; d.fxAt = 0; d.full = false; d.rung = false; d.cheer = false; d.bolts = null;
			d.chatAt = d.emoAt = d.tipAt = d.lampAt = -99; d.emo = ''; d.face = ''; d.faceTo = 0;
			d.hx = d.ax = c.x; d.hw = d.ay = 0; d.head = null; d.mode = null; d.photo = null;
			paintHead(c, '', X);
		},
		command: function (c, cmd, msg, X) {
			var d = c.d;
			if (cmd !== 'beep' && cmd !== 'scan' && cmd !== 'spin' && cmd !== 'charge') return false;
			if (!X.free(c)) return true;
			if (cmd === 'beep') { beeps++; X.act(c, 'beep', 1.7); }
			else if (cmd === 'scan') { scans++; X.act(c, 'scan', 2.7); }
			else if (cmd === 'spin') { d.rung = false; X.act(c, 'spin', 1.6); }
			else { d.full = false; X.act(c, 'charge', 4.4); }
			return true;
		},
		// Their owner spoke: the antenna flutters, the screen flashes their emoji and the robot gives a small servo hop.
		chat: function (c, msg, X) {
			var d = c.d;
			d.chatAt = X.clock;
			if (c.bubble) { d.emo = c.bubble; d.emoAt = X.clock; }
			if (c.y >= 0 && X.free(c)) { c.vy = -230; K.fx.spark(c.x, c.gy, '#cfd8e6', 3, 120, 3, 0.25); }
		},
		tip: function (c, msg, X) {
			c.d.tipAt = X.clock; c.d.fxAt = 0;
			K.fx.burst(c.x, c.gy + c.y - 110 * c.k, GOLD, 26, 420);
			K.fx.spark(c.x, c.gy + c.y - 70 * c.k, '#fff3b0', 18, 420, 5, 0.6);
		},
		land: function (c, X) {
			var hard = c.act === 'fly';
			K.fx.spark(c.x, c.gy, hard ? '#ffb347' : '#dfe6f2', hard ? 14 : 7, hard ? 300 : 170, 4, 0.4);
			if (hard) { K.shake(X.st, 3); c.d.face = DIZZY; c.d.faceTo = X.clock + 1.6; }
			c.d.cheer = false;
		},
		// After the lasers: the winner looks pleased with itself and the loser sees stars.
		clash: function (win, lose, X) {
			win.d.cheer = true; win.d.face = COOL; win.d.faceTo = X.clock + 2;
			lose.d.face = DIZZY; lose.d.faceTo = X.clock + 3;
			K.fx.spark(lose.x, lose.gy - 70 * lose.k, '#9fe8ff', 14, 380, 4, 0.5);
		},
		step: stepBot,
		draw: drawBot,
		over: function (ctx, X) {
			var n, c, a;
			ctx.save();
			for (n = 0; n < X.crowd.length; n++) {
				c = X.crowd[n]; a = c.act;
				if (a === 'beep') rings(ctx, c);
				else if (a === 'scan') fan(ctx, c);
				else if (a === 'duel' && c.both && c.mate) beam(ctx, c, X);
				else if (a === 'hug' && c.both && c.lead && c.mate) heart(ctx, c, X);
				if (c.d.bolts && X.clock - c.d.tipAt < TIP) crackle(ctx, c, X);
			}
			ctx.restore();
		},
		state: function (X) {
			return { shapes: X.crowd.map(function (c) { return c.d.shape; }), drives: X.crowd.map(function (c) { return c.d.drive; }), beeps: beeps, scans: scans };
		}
	});
})();
