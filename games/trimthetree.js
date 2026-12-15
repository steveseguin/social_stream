/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Trim the Tree: a corner piece for the holidays. Everyone who chats hangs a bauble with their own picture on the tree, and
// the string lights come on a few at a time as more people join in. When enough have, the star lights up. A tip leaves a
// present under the tree with the tipper's picture on its tag. Nothing to type and nothing to read.
// Only the corner is drawn. &align=left|center|right and top|bottom move it, &skin=frost makes it a winter tree.
(function () {
	'use strict';
	var K = window.SSNArcade, DW = 520, DH = 780, CX = 260, R = 28, SWING = 26, STAR = 118;
	var st = K.stage({ place: function (ww, wh) {
		var m = Math.min(ww, wh) * 0.02, a = K.align, h = K.clamp(wh * (wh > ww ? 0.4 : 0.68), 200, 1200) * K.scale, w;
		if (h * DW / DH > ww - m * 2) h = (ww - m * 2) * DH / DW;
		w = h * DW / DH;
		return { x: a.indexOf('left') >= 0 ? m : a.indexOf('center') >= 0 ? (ww - w) / 2 : ww - w - m, y: a.indexOf('top') >= 0 ? m : wh - h - m * 0.5, w: w, h: h, s: h / DH };
	} });
	var SKINS = {
		xmas: { leaf: '#377661', light: '#74a487', dark: '#173f36', trunk: '#8a5a2b', pot: '#e03131', potDark: '#a61e1e', rim: '#ffd43b', star: '#ffd43b', starDark: '#b8860b', bulbs: ['#ff6b6b', '#ffd43b', '#4dabf7', '#b197fc', '#ff922b'], line: 'rgba(14,34,22,.9)' },
		frost: { leaf: '#568395', light: '#c9e0df', dark: '#2d5364', trunk: '#8795b3', pot: '#5c7cfa', potDark: '#3b4fc4', rim: '#e7f5ff', star: '#e7f5ff', starDark: '#7aa7d9', bulbs: ['#ffffff', '#a5d8ff', '#d0bfff', '#99e9f2', '#ffe8a3'], line: 'rgba(22,34,58,.9)' }
	};
	var SKIN = SKINS[K.word('skin', 'xmas')] || SKINS.xmas;
	var goal = Math.round(K.num('goal', K.demo ? 10 : 12, 2, 200));
	// The five tiers of the tree, top first: where each starts, where its hem is and half its width there.
	var TIERS = [[138, 262, 92], [202, 362, 134], [294, 464, 174], [390, 566, 210], [486, 664, 244]];
	// Visit each tier once per pass. The columns put neighbours on different sides of the tree.
	// Each row lists its height, half-width, and the order in which its hooks fill.
	var ROWS = [
		[198, 34, [0, 1]], [494, 144, [3, 0, 4, 1, 2]], [392, 113, [1, 3, 0, 2]],
		[592, 170, [1, 4, 0, 5, 2, 3]], [290, 74, [2, 0, 1]]
	];
	var GIFTS = [[118, 752, 78], [398, 754, 84], [188, 762, 60], [334, 764, 64], [56, 766, 54], [464, 766, 56], [258, 770, 50]];
	var GIFT_COLORS = [['#ff6b6b', '#ffd43b'], ['#4dabf7', '#ffffff'], ['#69db7c', '#ff6b6b'], ['#b197fc', '#ffd43b'], ['#ffd43b', '#ff6b6b']];
	var hooks = [], bulbs = [], flakes = [], hung = [], byKey = {}, known = {}, knownCount = 0, falling = [], gifts = [], rings = [];
	var count = 0, lit = false, litT = 99, waveT = 99, nextWave = 0, clock = 0, breeze = 6, hello = null, M = null, giftTurn = 0;
	if (K.params.has('chroma')) document.body.classList.add('chroma');
	(function () {
		var n, i, row, t, m, w;
		for (n = 0; n < ROWS.length; n++) {
			row = ROWS[n];
			for (i = 0; i < row[2].length; i++) {
				w = row[2][i] / (row[2].length - 1);
				hooks.push({ x: CX + (2 * w - 1) * row[1], y: row[0], order: i * ROWS.length + n, taken: null });
			}
		}
		// Five curved strands run between the outer boughs.
		for (n = 0; n < TIERS.length; n++) {
			t = TIERS[n]; m = 3 + n * 2;
			for (i = 0; i < m; i++) {
				w = i / (m - 1);
				bulbs.push({ x: CX + (w * 2 - 1) * t[2] * (0.48 + n * 0.075), y: t[1] - 31 + Math.sin(w * Math.PI) * (13 + n) + (w - 0.5) * 11,
					color: SKIN.bulbs[bulbs.length % SKIN.bulbs.length], seed: bulbs.length * 1.9, order: noise(bulbs.length), first: i === 0 });
			}
		}
		// Give every bulb a distinct turn without changing the order of the strands.
		bulbs.slice().sort(function (a, b) { return a.order - b.order; }).forEach(function (b, rank) { b.order = rank; });
		for (n = 0; n < 14; n++) flakes.push({ x: K.rand(10, DW - 10), y: K.rand(0, DH), v: K.rand(22, 46), r: K.rand(2, 4), seed: Math.random() * 6 });
	})();

	// ---- Sprites: painted at the size they are shown, then copied to whole pixels ----
	function sprite(key, w, h, paint) { var k = st.k; return K.sprite('tt:' + key + '@' + Math.round(k * 1000), w * k, h * k, function (g) { g.scale(k, k); paint(g); }); }
	function stamp(ctx, c, x, y) {
		if (M) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.drawImage(c, Math.round(M.a * x + M.e - c.width / 2), Math.round(M.d * y + M.f - c.height / 2));
			ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
		} else ctx.drawImage(c, x - c.width / st.k / 2, y - c.height / st.k / 2, c.width / st.k, c.height / st.k);
	}
	// A spray fans into short branchlets, with needles on both sides of each stem.
	function spray(g, x, y, dx, dy, width, seed, light) {
		var len = Math.sqrt(dx * dx + dy * dy), vx = dx / len, vy = dy / len, nx = -vy, ny = vx;
		var bend = Math.min(13, len * 0.13), steps = Math.max(7, Math.round(len / 7));
		g.strokeStyle = light ? SKIN.leaf : SKIN.dark; g.lineWidth = Math.max(2, width * 0.35);
		g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x + dx * 0.48, y + dy * 0.5 + bend, x + dx, y + dy); g.stroke();
		for (var n = 0; n < steps; n++) {
			var u = n / steps, px = x + dx * u, py = y + dy * u + 2 * bend * u * (1 - u);
			for (var side = -1; side <= 1; side += 2) {
				var r = noise(seed + n * 23 + side), w = (0.23 + 0.77 * Math.sin(Math.PI * (u * 0.79 + 0.17))) * width * (0.76 + r * 0.38);
				var tx = px + vx * w * 1.25 + nx * w * side, ty = py + vy * w * 1.25 + ny * w * side;
				g.beginPath(); g.moveTo(px - vx * 3, py - vy * 3);
				g.quadraticCurveTo(px + nx * side * w * 0.66, py + ny * side * w * 0.66 + 3, tx, ty);
				g.quadraticCurveTo(px + vx * w * 0.85, py + vy * w * 0.85, px, py);
				g.fillStyle = light && r > 0.28 ? SKIN.leaf : SKIN.dark; g.fill();
				g.beginPath();
				for (var k = 1; k <= 4; k++) {
					var v = k * 0.19, qx = px + (tx - px) * v, qy = py + (ty - py) * v;
					g.moveTo(qx, qy); g.lineTo(qx + (tx - px) * 0.26 + nx * side * 2, qy + (ty - py) * 0.26 - 2);
				}
				g.strokeStyle = light && r > 0.45 ? SKIN.light : SKIN.leaf; g.lineWidth = 1.3; g.stroke();
				if (light && r > 0.88 && u > 0.4) {
					g.beginPath(); g.moveTo(tx - vx * 5, ty - vy * 5); g.lineTo(tx, ty);
					g.strokeStyle = '#d6e5de'; g.lineWidth = 2.1; g.stroke();
				}
			}
		}
	}
	function noise(seed) { var s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }
	function starPath(g, x, y, r) {
		var n, a;
		g.beginPath();
		for (n = 0; n < 10; n++) { a = -1.5708 + n * 0.62832; g.lineTo(x + Math.cos(a) * (n % 2 ? r * 0.48 : r), y + Math.sin(a) * (n % 2 ? r * 0.48 : r)); }
		g.closePath();
	}
	// The whole tree, unlit: snow bank, pot, trunk, snow-tipped boughs, the light strings and the dark bulbs.
	function tree() {
		return sprite('tree', DW, DH, function (g) {
			var n, grad, b;
			g.lineJoin = 'round'; g.lineCap = 'round';
			// Snow bank.
			g.beginPath(); g.moveTo(8, DH); g.bezierCurveTo(40, 722, 150, 728, CX, 724); g.bezierCurveTo(370, 728, 480, 722, DW - 8, DH); g.closePath();
			g.fillStyle = '#ffffff'; g.fill(); g.save(); g.clip(); g.fillStyle = '#d3e3f4'; g.fillRect(0, 760, DW, 30); g.restore();
			g.lineWidth = 3; g.strokeStyle = 'rgba(22,34,58,.55)'; g.stroke();
			// Trunk and pot.
			g.fillStyle = SKIN.trunk; g.fillRect(238, 650, 44, 60); g.lineWidth = 4; g.strokeStyle = SKIN.line; g.strokeRect(238, 650, 44, 60);
			g.beginPath(); g.moveTo(196, 700); g.lineTo(324, 700); g.lineTo(308, 752); g.lineTo(212, 752); g.closePath(); grad = g.createLinearGradient(196,700,325,738); grad.addColorStop(0,SKIN.potDark); grad.addColorStop(0.32,SKIN.pot); grad.addColorStop(1,SKIN.potDark); g.fillStyle = grad; g.fill();
			g.save(); g.clip(); g.fillStyle = SKIN.potDark; g.fillRect(280, 694, 60, 62); g.restore(); g.stroke();
			K.rr(g, 188, 688, 144, 20, 9); g.fillStyle = SKIN.rim; g.fill(); g.stroke();
			// One dark crown behind the sprays. The side branches project sideways; the front ones
			// droop towards us and cover the trunk, breaking up the gaps between whorls.
			grad = g.createLinearGradient(64, 360, 440, 560);
			grad.addColorStop(0, SKIN.leaf); grad.addColorStop(0.64, SKIN.dark); grad.addColorStop(1, '#183c39');
			g.beginPath(); g.moveTo(CX, 136);
			g.bezierCurveTo(236,245,147,469,39,644); g.quadraticCurveTo(237,690,476,653);
			g.bezierCurveTo(365,477,290,250,CX,136); g.fillStyle = grad; g.fill();
			for (n = 17; n >= 0; n--) {
				var u = n / 17, base = 148 + u * 471, radius = 7 + 213 * Math.pow(u, 0.93);
				for (var k = 0; k < 7; k++) {
					var branch = [0,6,1,5,2,4,3][k], seed = n * 129 + branch * 17;
					var angle = (branch / 6) * Math.PI + (noise(seed) - 0.5) * 0.35;
					var dx = Math.cos(angle) * radius * (0.9 + 0.13 * noise(seed + 2));
					var dy = (17 + 35 * u) * (0.54 + Math.sin(angle) * 0.84) + noise(seed + 1) * 15;
					spray(g, CX + 6 * Math.sin(n * 1.4), base - 9 + noise(seed + 3) * 9, dx, dy,
						(5 + 15 * u) * (0.7 + 0.45 * noise(seed + 4)), seed, k >= 2 || n % 3 === 1);
				}
			}
			g.beginPath();
			bulbs.forEach(function (lamp) { if (lamp.first) g.moveTo(lamp.x, lamp.y); else g.lineTo(lamp.x, lamp.y); });
			g.lineWidth = 2.6; g.strokeStyle = '#31483d'; g.stroke();
			// The lights along the hems, every bulb dark.
			for (n = 0; n < bulbs.length; n++) { b = bulbs[n]; g.beginPath(); g.arc(b.x, b.y, 4.3, 0, 6.2832); g.fillStyle = 'rgba(20,34,28,.85)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke(); }
		});
	}
	function bulbOn(color) {
		return sprite('bulb' + color, 64, 64, function (g) {
			g.translate(8, 8);
			var grad = g.createRadialGradient(24, 24, 1, 24, 24, 31);
			grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(0.14, color); grad.addColorStop(0.3, 'rgba(255,198,116,.48)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
			g.globalAlpha = 0.6; g.beginPath(); g.arc(24, 24, 31, 0, 6.2832); g.save(); g.clip(); g.fillStyle = grad; g.fillRect(-8, -8, 64, 64); g.restore();
			g.globalAlpha = 1; g.beginPath(); g.arc(24, 24, 4.8, 0, 6.2832); g.fillStyle = color; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
			g.beginPath(); g.arc(21.8, 21.8, 2.4, 0, 6.2832); g.fillStyle = '#ffffff'; g.fill();
		});
	}
	function star(on) {
		return sprite('star' + (on ? 1 : 0), 160, 160, function (g) {
			var grad;
			if (on) { grad = g.createRadialGradient(80, 80, 10, 80, 80, 80); grad.addColorStop(0, 'rgba(255,244,190,.9)'); grad.addColorStop(0.45, 'rgba(255,224,102,.4)'); grad.addColorStop(1, 'rgba(255,224,102,0)'); g.fillStyle = grad; g.fillRect(0, 0, 160, 160); }
			g.lineJoin = 'round';
			starPath(g, 80, 82, 44); g.fillStyle = on ? SKIN.star : SKIN.starDark; g.fill();
			if (on) { g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(66, 66, 26, 0, 6.2832); g.fill(); g.restore(); }
			else { g.save(); g.clip(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(80, 30, 60, 110); g.restore(); }
			starPath(g, 80, 82, 44); g.lineWidth = 4; g.strokeStyle = SKIN.line; g.stroke();
		});
	}
	function rays() {
		return K.sprite('tt:rays', 400, 400, function (g) {
			var grad = g.createRadialGradient(200, 200, 20, 200, 200, 200), n;
			grad.addColorStop(0, 'rgba(255,236,150,.65)'); grad.addColorStop(1, 'rgba(255,236,150,0)');
			g.fillStyle = grad;
			for (n = 0; n < 12; n++) { g.beginPath(); g.moveTo(200, 200); g.arc(200, 200, 200, n * 0.5236, n * 0.5236 + 0.2618); g.closePath(); g.fill(); }
		});
	}
	// A bauble: the chatter's face under glass, with a cap and a loop to hang by. Members get a gold band.
	function bauble(o) {
		var p = o.p, k = st.k, key = Math.round(k * 1000) + (o.member ? 'm' : '');
		if (o.art && o.artKey === key && o.artPhoto === p.photo) return o.art;
		o.artKey = key; o.artPhoto = p.photo;
		return (o.art = K.layer((R * 2 + 12) * k, (R * 2 + 24) * k, function (g) {
			var c = R + 6, cy = R + 18;
			g.scale(k, k);
			g.beginPath(); g.arc(c, 7, 5, 0, 6.2832); g.lineWidth = 2.5; g.strokeStyle = '#ffe9a8'; g.stroke();
			K.rr(g, c - 7, 9, 14, 10, 3); g.fillStyle = '#ffd43b'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke();
			g.beginPath(); g.arc(c, cy, R + 1.5, 0, 6.2832); g.fillStyle = o.member ? '#ffd43b' : p.color; g.fill();
			K.face(g, p, c, cy, R - (o.member ? 2.5 : 0));
			K.gloss(g, c, cy, R);
			g.beginPath(); g.arc(c, cy, R + 1.5, 0, 6.2832); g.lineWidth = 2.5; g.strokeStyle = 'rgba(22,34,58,.9)'; g.stroke();
		}));
	}
	function giftArt(color, size) {
		return sprite('gift' + color + ':' + size, size + 10, size + 24, function (g) {
			var c = GIFT_COLORS[color], w = size, h = size * 0.82, x = 5, y = 19;
			g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(22,34,58,.9)';
			K.rr(g, x, y, w, h, 6); g.fillStyle = c[0]; g.fill();
			g.save(); K.rr(g, x, y, w, h, 6); g.clip(); g.fillStyle = 'rgba(0,0,30,.18)'; g.fillRect(x + w * 0.62, y, w, h); g.fillStyle = c[1]; g.fillRect(x + w / 2 - 6, y, 12, h); g.fillRect(x, y + h * 0.45, w, 10); g.restore();
			K.rr(g, x, y, w, h, 6); g.stroke();
			// The bow.
			g.fillStyle = c[1];
			g.beginPath(); g.ellipse(x + w / 2 - 11, y - 4, 12, 8, -0.5, 0, 6.2832); g.fill(); g.stroke();
			g.beginPath(); g.ellipse(x + w / 2 + 11, y - 4, 12, 8, 0.5, 0, 6.2832); g.fill(); g.stroke();
			g.beginPath(); g.arc(x + w / 2, y - 1, 5.5, 0, 6.2832); g.fill(); g.stroke();
		});
	}

	// ---- What chat does ----
	function greet(p) {
		var name = K.short(p.name, 14);
		st.ctx.font = K.font(44);
		hello = { p: p, name: name, w: st.ctx.measureText(name).width * 22 / 44, t: 0 };
	}
	function sparkle(x, y, n) { K.fx.spark(x, y, '#fff3c4', n, 240, 5, 0.6); }
	function shine() {
		var n;
		lit = true; litT = 0; waveT = 0;
		for (n = 0; n < 4; n++) sparkle(CX + K.rand(-30, 30), STAR + K.rand(-20, 20), 16);
		if (window.SSNSound) SSNSound.cue("bell");
		K.fx.burst(CX, STAR + 50, '#ffd43b', 40, 520); K.fx.burst(CX, STAR + 50, '#ffffff', 30, 420);
		for (n = 0; n < hung.length; n++) { hung[n].om += K.rand(-3, 3); K.award(hung[n].p, 1, false); }
	}
	function hang(p, member) {
		var o = byKey[p.key], free = null, quiet = null, n, h;
		if (o) {
			// Already on the tree: their bauble gives a little swing so they can spot it.
			o.p = p; o.seen = clock;
			if (clock - o.nudged > 1.5) { o.nudged = clock; o.om += (Math.random() < 0.5 ? -1 : 1) * 2.4; rings.push({ o: o, t: 0 }); }
			return;
		}
		for (n = 0; n < hooks.length; n++) { h = hooks[n]; if (!h.taken && (!free || h.order < free.order)) free = h; }
		if (!free) {
			// A full tree: whoever has been quiet longest gives up their hook.
			for (n = 0; n < hung.length; n++) if (!quiet || hung[n].seen < quiet.seen) quiet = hung[n];
			free = quiet.hook; delete byKey[quiet.p.key]; hung.splice(hung.indexOf(quiet), 1);
			if (falling.length < 12) falling.push({ o: quiet, x: free.x, y: free.y, vy: -120, vx: K.rand(-60, 60), t: 0 });
		}
		o = { p: p, hook: free, th: K.rand(-0.5, 0.5), om: K.rand(-2, 2), born: clock, seen: clock, nudged: clock, member: !!member, art: null, artKey: '', artPhoto: null };
		free.taken = o; hung.push(o); byKey[p.key] = o;
		greet(p);
		if (!known[p.key]) {
			if (knownCount > 6000) { known = {}; knownCount = 0; }
			known[p.key] = true; knownCount++; count++;
			if (!lit && count >= goal) shine();
			else if (lit && count % goal === 0) { waveT = 0; sparkle(CX, STAR, 14); }
		}
	}
	function give(p, amount) {
		var slot = giftTurn % GIFTS.length, g = GIFTS[slot];
		gifts[slot] = { p: p, slot: slot, color: giftTurn % GIFT_COLORS.length, size: Math.round(K.clamp(g[2] * (1 + Math.min(amount, 50) * 0.004), g[2], g[2] * 1.2) / 2) * 2, born: clock };
		giftTurn++;
		waveT = Math.min(waveT, 1.2);
		K.fx.burst(g[0], g[1] - 60, null, 14, 300);
		if (window.SSNSound) SSNSound.cue("ornament");
	}
	K.onChat(function (msg) {
		hang(msg.player, msg.member);
		if (msg.donation) { give(msg.player, msg.amount); greet(msg.player); }
	});

	function update(dt) {
		var n, o, f;
		clock += dt; litT += dt; waveT += dt;
		// Now and then a draught sets a few baubles swinging.
		if (clock > breeze) { breeze = clock + K.rand(6, 11); for (n = 0; n < hung.length; n++) if (Math.random() < 0.4) hung[n].om += K.rand(-1.1, 1.1); }
		for (n = 0; n < hung.length; n++) { o = hung[n]; o.om += (-o.th * 34 - o.om * 1.5) * dt; o.th += o.om * dt; if (Math.abs(o.th) < 0.004 && Math.abs(o.om) < 0.02) { o.th = 0; o.om = 0; } }
		for (n = falling.length - 1; n >= 0; n--) { f = falling[n]; f.t += dt; f.vy += 1300 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.t > 0.9) falling.splice(n, 1); }
		for (n = rings.length - 1; n >= 0; n--) { rings[n].t += dt; if (rings[n].t > 0.5) rings.splice(n, 1); }
		for (n = 0; n < flakes.length; n++) { f = flakes[n]; f.y += f.v * dt; if (f.y > DH + 6) { f.y = -6; f.x = K.rand(10, DW - 10); } }
		if (hello) { hello.t += dt; if (hello.t > 2.8) hello = null; }
		// Once the star is lit, a slow sparkle keeps the tree alive.
		if (lit && clock > nextWave) { nextWave = clock + K.rand(1.2, 2.6); sparkle(CX + K.rand(-150, 150), K.rand(200, 640), Math.ceil(3 * K.q)); }
		K.fx.update(dt);
	}

	function lightsOn() {
		if (!count) return 0;
		return lit ? bulbs.length : Math.max(1, Math.floor(bulbs.length * count / goal));
	}
	function draw() {
		var ctx = K.begin(st), on = lightsOn(), n, o, b, f, x, y, e, a, g, art;
		M = ctx.getTransform ? ctx.getTransform() : null;
		if (M && Math.abs(M.a - st.k) > 1e-6) M = null;
		// The star's light, behind everything, while it is new.
		if (lit && litT < 7) {
			ctx.globalAlpha = K.clamp(litT / 0.4, 0, 1) * K.clamp((7 - litT) / 1.5, 0, 1);
			ctx.save(); ctx.translate(CX, STAR); ctx.rotate(clock * 0.35); ctx.drawImage(rays(), -150, -150, 300, 300); ctx.restore();
			ctx.globalAlpha = 1;
		}
		stamp(ctx, tree(), DW / 2, DH / 2);
		// Bulbs that are on, each with its own slow flicker; a wave runs down the strings when something happens.
		for (n = 0; n < bulbs.length; n++) {
			b = bulbs[n];
			if (b.order >= on) continue;
			a = 0.72 + 0.28 * Math.sin(clock * 2.6 + b.seed);
			if (waveT < 3 && !K.calm) a = 0.45 + 0.55 * Math.abs(Math.sin(clock * 9 - n * 0.7));
			ctx.globalAlpha = a; stamp(ctx, bulbOn(b.color), b.x, b.y);
		}
		ctx.globalAlpha = 1;
		// Threads first, in one stroke, then the baubles on the end of them.
		ctx.beginPath();
		for (n = 0; n < hung.length; n++) { o = hung[n]; e = K.clamp((clock - o.born) / 0.4, 0, 1); o.x = o.hook.x + Math.sin(o.th) * SWING; o.y = o.hook.y + Math.cos(o.th) * SWING - (1 - bounce(e)) * 120; ctx.moveTo(o.hook.x, o.hook.y - R - 4); ctx.lineTo(o.x, o.y - R - 8); }
		ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,233,168,.9)'; ctx.stroke();
		for (n = 0; n < hung.length; n++) { o = hung[n]; ctx.globalAlpha = Math.min(1, (clock - o.born) * 6); stamp(ctx, bauble(o), o.x, o.y - 6); }
		ctx.globalAlpha = 1;
		for (n = 0; n < rings.length; n++) { o = rings[n]; e = o.t / 0.5; ctx.globalAlpha = 1 - e; ctx.beginPath(); ctx.arc(o.o.x, o.o.y, R + 4 + e * 18, 0, 6.2832); ctx.lineWidth = 3; ctx.strokeStyle = '#fff3c4'; ctx.stroke(); }
		for (n = 0; n < falling.length; n++) { f = falling[n]; art = bauble(f.o); ctx.globalAlpha = K.clamp(1 - f.t / 0.9, 0, 1); ctx.drawImage(art, f.x - art.width / st.k / 2, f.y - art.height / st.k / 2, art.width / st.k, art.height / st.k); }
		ctx.globalAlpha = 1;
		// The star: dull until enough people have joined in.
		e = lit ? K.clamp(litT / 0.5, 0, 1) : 0;
		if (lit && e < 1) { art = star(true); a = (1 + (1 - e) * 0.5) * 160 * K.back(e); ctx.drawImage(art, CX - a / 2, STAR - a / 2, a, a); }
		else stamp(ctx, star(lit), CX, STAR);
		// Presents, newest drawn last.
		for (n = 0; n < GIFTS.length; n++) {
			g = gifts[n]; if (!g) continue;
			e = K.clamp((clock - g.born) / 0.5, 0, 1); x = GIFTS[n][0]; y = GIFTS[n][1] - (1 - bounce(e)) * 220;
			ctx.globalAlpha = Math.min(1, e * 4);
			stamp(ctx, giftArt(g.color, g.size), x, y - g.size * 0.41 - 7);
			ctx.beginPath(); ctx.arc(x + g.size * 0.3, y - g.size * 0.78, 16, 0, 6.2832); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(22,34,58,.9)'; ctx.stroke();
			K.face(ctx, g.p, x + g.size * 0.3, y - g.size * 0.78, 14);
		}
		ctx.globalAlpha = 1;
		ctx.fillStyle = '#ffffff';
		for (n = 0; n < flakes.length; n++) { f = flakes[n]; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(f.x + Math.sin(clock * 0.9 + f.seed) * 12, f.y, f.r, 0, 6.2832); ctx.fill(); }
		ctx.globalAlpha = 1;
		// The newest name, long enough for them to find themselves.
		if (hello) {
			o = hello; e = K.clamp(o.t / 0.3, 0, 1); y = 28 - (1 - K.back(e)) * 24;
			ctx.globalAlpha = Math.min(1, e * 3) * K.clamp((2.8 - o.t) * 3, 0, 1);
			K.panel(ctx, CX - o.w / 2 - 38, y - 24, o.w + 76, 48, 24, 'rgba(12,16,28,.94)');
			K.face(ctx, o.p, CX - o.w / 2 - 14, y, 19);
			K.label(ctx, o.name, CX + 14, y + 1, 22);
			ctx.globalAlpha = 1;
		}
		if (!hung.length) K.bubble(ctx, CX + 150, 350, 0.8, clock);
		K.fx.draw(ctx);
	}
	function bounce(t) {
		if (t < 0.3636) return 7.5625 * t * t;
		if (t < 0.7273) { t -= 0.5455; return 7.5625 * t * t + 0.75; }
		if (t < 0.9091) { t -= 0.8182; return 7.5625 * t * t + 0.9375; }
		t -= 0.9545; return 7.5625 * t * t + 0.984375;
	}

	if (K.demo) {
		K.every(function () { var name = K.pick(K.names); K.say(name, 'happy holidays', { membership: K.hash(name) < 0.25 ? 'Member' : '' }); }, 600, 1900);
		K.every(function () { var name = K.pick(K.names); if (clock > 6) K.say(name, 'for the tree', { hasDonation: '$5.00', donoValue: 5, membership: K.hash(name) < 0.25 ? 'Member' : '' }); }, 9000, 15000);
	}
	window.SSNTrimTheTree = {
		state: function () {
			return {
				baubles: hung.length, hooks: hooks.length, people: count, goal: goal, lit: lit, lights: lightsOn(), bulbs: bulbs.length,
				presents: gifts.filter(Boolean).length, members: hung.filter(function (o) { return o.member; }).length, names: hung.map(function (o) { return o.p.name; }), showing: hello ? hello.name : ''
			};
		}
	};
	K.loop(update, draw);
	K.start();
})();
