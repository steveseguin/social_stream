/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	if (window.name === 'ssn-game-rotation' && window.parent !== window) document.documentElement.style.colorScheme = 'normal';
	var Hype = window.SSNHypeGame;
	var params = new URLSearchParams(location.search), mode = document.body.dataset.game;
	var demo = params.has('demo');
	var chatRelay = SocialStreamLocalServer.getChatRelayConfig(params);
	var canvas = document.getElementById('playfield'), ctx = canvas.getContext('2d');
	var summary = document.getElementById('summary');
	var FONT = 'px system-ui, -apple-system, "Segoe UI", sans-serif';
	var INK = '#eef4f8', MUTED = '#a9bac8', PLATE = 'rgba(8,13,20,.74)', EDGE = 'rgba(255,255,255,.15)', HOT = '#ff6b4a';

	// ---- Options (all optional URL parameters) ----
	function number(name, fallback, min, max) { var v = parseFloat(params.get(name)); return isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback; }
	function hex(name, fallback) { var v = (params.get(name) || '').trim().replace(/^#/, ''); return /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? '#' + v : fallback; }
	function list(name) { return (params.get(name) || '').toLowerCase().split(',').map(function (v) { return v.trim(); }).filter(Boolean); }
	function off(name) { var v = (params.get(name) || '').toLowerCase(); return v === '0' || v === 'false' || v === 'off' || v === 'no'; }
	var scale = number('scale', 1, 0.4, 3), accent = hex('color', ''), only = list('onlytype'), hide = list('hidetype');
	// &membersonly: only members and subscribers (and paid messages) move the meter.
	var membersOnly = params.has('membersonly') || params.has('showonlymembers') || params.has('subsonly');
	var showHud = !off('hud'), shakeOn = !off('shake'), showBand = !off('bg');
	// &skin=winter|spooky|autumn|spring|love|party: a light drift of themed pieces over the game, and a matching colour unless &color is set.
	var SKINS = { winter: ['\u2744', '#8fd3ff', 0, 1], spooky: ['\uD83E\uDD87', '#ff922b', 1, 0], autumn: ['\uD83C\uDF42', '#f59f00', 0, 1], spring: ['\uD83C\uDF38', '#ff8fab', 0, 1], love: ['\uD83D\uDC97', '#ff6b9d', 0, -1], party: ['\uD83C\uDF89', '#ffd43b', 0, 1] };
	var skinName = (params.get('skin') || '').toLowerCase(), skin = Object.prototype.hasOwnProperty.call(SKINS, skinName) ? SKINS[skinName] : null, drift = [], driftSprite = null;
	if (skin && !accent) accent = skin[1];
	var paperPanel = mode === 'seismo' && params.get('style') === 'paper' && document.getElementById('paper-panel');
	var align = (params.get('align') || params.get('side') || '').toLowerCase(), span = number('window', paperPanel ? 90 : 60, 15, 300);
	var paperPen, lastPaperUpdate = -1;
	if (paperPanel) {
		var night = params.get('theme') === 'night';
		paperPen = hex('accent', accent || (night ? '#ff8977' : '#b43d30'));
		paperPanel.style.setProperty('--pen', paperPen);
		paperPanel.style.setProperty('--paper', hex('paper', night ? '#202d30' : '#f2ecdc'));
		paperPanel.style.setProperty('--ink', hex('ink', night ? '#e2e9df' : '#353429'));
		paperPanel.style.zoom = scale;
		paperPanel.dataset.size = params.get('size') || 'm';
		paperPanel.dataset.position = params.get('position') || 'br';
		paperPanel.classList.toggle('graph-only', !showHud);
		paperPanel.classList.toggle('clear', !showBand);
		document.getElementById('paper-graph').appendChild(canvas);
		document.getElementById('paper-span').textContent = span + ' SECONDS';
		document.getElementById('paper-demo').hidden = !demo;
		paperPanel.hidden = false;
	}
	var W = 1, H = 1, dpr = 1, view = { x: 0, y: 0, w: 1, h: 1 };
	// Each game only draws in part of the window (a strip along the bottom, a column, a corner). The canvas covers just that
	// part, so the browser has far fewer pixels to push every frame. Positions are still worked out against the whole window.
	function region() {
		if (mode === "seismo") { return [0, H - 300, W, 300]; }
		if (mode === "city") { return [0, H - 520, W, 520]; }
		if (mode === "flight") { return [0, H - 440, W, 440]; }
		if (mode === "rocket") { return [align === "left" ? 0 : W - 700, 0, 700, H]; }
		if (mode === "campfire") { return [W * (align === "right" ? 0.84 : align === "center" ? 0.5 : 0.16) - 400, H - 580, 800, 580]; }
		return [0, 0, W, H];
	}
	// Keep the destination and HUD in frame in compact sources. An explicit scale
	// still permits intentional crops in OBS.
	var fit = !params.has('scale') && ({ rocket: [310, 420], campfire: [540, 432], volcano: [500, 440] })[mode];
	var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (reduced && !params.has('shake') && /^(city|rocket|volcano)$/.test(mode)) shakeOn = false;
	function resize() {
		if (fit) scale = Math.min(1, Math.max(1, window.innerWidth) / fit[0], Math.max(1, window.innerHeight) / fit[1]);
		dpr = Math.min(2, window.devicePixelRatio || 1);
		W = Math.max(1, window.innerWidth / scale);
		H = Math.max(1, window.innerHeight / scale);
		if (paperPanel) {
			paperPanel.style.maxWidth = Math.max(1, W - 40) + 'px';
			view = { x: 0, y: 0, w: canvas.clientWidth, h: canvas.clientHeight };
			canvas.width = Math.max(1, Math.round(view.w * scale * dpr));
			canvas.height = Math.max(1, Math.round(view.h * scale * dpr));
			return;
		}
		var r = region(), x0 = Math.max(0, Math.floor(r[0])), y0 = Math.max(0, Math.floor(r[1])), x1 = Math.min(W, Math.ceil(r[0] + r[2])), y1 = Math.min(H, Math.ceil(r[1] + r[3]));
		view = { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
		canvas.style.left = view.x * scale + "px"; canvas.style.top = view.y * scale + "px";
		canvas.style.width = view.w * scale + "px"; canvas.style.height = view.h * scale + "px";
		canvas.width = Math.max(1, Math.round(view.w * scale * dpr));
		canvas.height = Math.max(1, Math.round(view.h * scale * dpr));
	}
	window.addEventListener('resize', resize);
	resize();
	var game = new Hype.Game(mode, { sensitivity: (params.get('sensitivity') || '').toLowerCase(), warmup: demo ? 4 : 15, buildings: Math.max(8, Math.min(30, Math.round(W / 84))) });

	if (demo) document.body.classList.add('demo');
	if (params.has('chroma')) document.body.classList.add('chroma');

	// ---- Small drawing helpers ----
	function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
	function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
	function hash(n) { var v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
	function rand(a, b) { return a + Math.random() * (b - a); }
	var parsed = {};
	function rgb(color) {
		if (parsed[color]) return parsed[color];
		var h = color.replace('#', '');
		if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
		var n = parseInt(h, 16);
		return (parsed[color] = [n >> 16, (n >> 8) & 255, n & 255]);
	}
	function mix(a, b, t, alpha) {
		var x = rgb(a), y = rgb(b);
		t = clamp(t, 0, 1);
		return 'rgba(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' + Math.round(x[1] + (y[1] - x[1]) * t) + ',' + Math.round(x[2] + (y[2] - x[2]) * t) + ',' + (alpha == null ? 1 : alpha) + ')';
	}
	function rr(x, y, w, h, r) {
		r = Math.min(r, w / 2, h / 2);
		ctx.beginPath();
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + w, y, x + w, y + h, r);
		ctx.arcTo(x + w, y + h, x, y + h, r);
		ctx.arcTo(x, y + h, x, y, r);
		ctx.arcTo(x, y, x + w, y, r);
		ctx.closePath();
	}
	function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); }
	// Outlined so it stays readable over any video behind the overlay.
	function text(value, x, y, size, color, alignTo, weight) {
		ctx.font = (weight || 600) + ' ' + size + FONT;
		ctx.textAlign = alignTo || 'left';
		ctx.textBaseline = 'alphabetic';
		ctx.lineJoin = 'round';
		ctx.lineWidth = Math.max(2.5, size / 4.5);
		ctx.strokeStyle = 'rgba(4,8,14,.75)';
		ctx.strokeText(value, x, y);
		ctx.fillStyle = color || INK;
		ctx.fillText(value, x, y);
	}
	function meterBar(x, y, w, h, value, color) {
		rr(x, y, w, h, h / 2);
		ctx.fillStyle = 'rgba(255,255,255,.14)';
		ctx.fill();
		if (value > 0.005) { rr(x, y, Math.max(h, w * clamp(value, 0, 1)), h, h / 2); ctx.fillStyle = color; ctx.fill(); }
	}
	// A small info card. Drawn upward from its bottom edge; returns its height.
	function plate(x, bottom, w, lines, bar, barColor) {
		if (!showHud || (!lines.length && bar == null)) return 0;
		var h = 14 + lines.length * 22 + (bar == null ? 0 : 16);
		rr(x, bottom - h, w, h, 10);
		ctx.fillStyle = PLATE;
		ctx.fill();
		ctx.lineWidth = 1;
		ctx.strokeStyle = EDGE;
		ctx.stroke();
		var y = bottom - h + 4;
		for (var i = 0; i < lines.length; i++) { y += 22; text(lines[i], x + 12, y, i ? 14 : 18, i ? MUTED : INK, 'left', 700); }
		if (bar != null) meterBar(x + 12, y + 9, w - 24, 6, bar, barColor || INK);
		return h;
	}
	function clock(seconds) { seconds = Math.floor(seconds); return Math.floor(seconds / 60) + ':' + (seconds % 60 < 10 ? '0' : '') + seconds % 60; }

	// ---- Particles: dust, smoke, sparks, lava, floating labels ----
	var parts = [];
	var effectClips = { quake:"rumble", collapse:"crumble", rebuild:"level", gate:"checkpoint", bonk:"bump",
		takeoff:"jet", erupt:"boom", launch:"jet", arrive:"land", out:"hiss", lit:"spark", log:"knock" };
	function soundEffect(type) {
		if (window.SSNSound && effectClips[type]) SSNSound.cue(effectClips[type], 1250);
	}
	function emit(p) { if (parts.length < 700) { p.age = 0; parts.push(p); } }
	function stepParts(dt) {
		for (var i = parts.length - 1; i >= 0; i--) {
			var p = parts[i];
			p.age += dt;
			if (p.age >= p.life) { parts.splice(i, 1); continue; }
			p.vy += (p.g || 0) * dt;
			if (p.drag) { p.vx *= Math.max(0, 1 - p.drag * dt); p.vy *= Math.max(0, 1 - p.drag * dt); }
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			if (p.spin) p.rot = (p.rot || 0) + p.spin * dt;
		}
	}
	function drawParts(smokeOnly) {
		for (var i = 0; i < parts.length; i++) {
			var p = parts[i], k = p.age / p.life, alpha = (p.alpha == null ? 1 : p.alpha) * (1 - k);
			if (smokeOnly != null && smokeOnly !== (p.kind === 'smoke')) continue;
			if (p.kind === 'smoke') {
				circle(p.x, p.y, p.size * (1 + k * (p.grow || 1.5)));
				ctx.fillStyle = mix(p.color, p.color, 0, alpha * Math.min(1, p.age * 6));
				ctx.fill();
			} else if (p.kind === 'rect') {
				ctx.save();
				ctx.translate(p.x, p.y);
				ctx.rotate(p.rot || 0);
				ctx.fillStyle = mix(p.color, p.color, 0, Math.min(1, alpha * 2));
				ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
				ctx.restore();
			} else if (p.kind === 'text') {
				ctx.globalAlpha = Math.min(1, alpha * 2.5);
				text(p.text, p.x, p.y, p.size, p.color, 'center', 700);
				ctx.globalAlpha = 1;
			} else {
				circle(p.x, p.y, p.size * (1 - k * 0.5));
				ctx.fillStyle = p.to ? mix(p.color, p.to, k, Math.min(1, alpha * 1.6)) : mix(p.color, p.color, 0, alpha);
				ctx.fill();
			}
		}
	}
	function puff(x, y, count, color, size, speed) {
		for (var i = 0; i < count; i++) emit({ kind: 'smoke', x: x + rand(-8, 8), y: y + rand(-4, 4), vx: rand(-speed, speed), vy: rand(-speed, -speed * 0.2), life: rand(0.8, 1.8), size: rand(size * 0.6, size), grow: 2, color: color, alpha: 0.36, drag: 1.2 });
	}
	function sparkle(x, y, count, color, speed) {
		for (var i = 0; i < count; i++) { var a = Math.random() * Math.PI * 2, v = rand(speed * 0.3, speed); emit({ kind: 'dot', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, life: rand(0.5, 1.1), size: rand(1.5, 3.2), color: color, drag: 1.5 }); }
	}
	function floatText(value, x, y, color, size) { emit({ kind: 'text', text: value, x: x, y: y, vx: 0, vy: -34, life: 1.6, size: size || 14, color: color || '#ffffff' }); }

	var banner = null;
	function announce(title, color, y, x) { banner = { title: title, sub: '', color: color || INK, y: y, x: x, until: performance.now() / 1000 + 4.5 }; }
	function drawBanner(now) {
		if (!banner) return;
		var left = banner.until - now;
		if (left <= 0) { banner = null; return; }
		ctx.globalAlpha = clamp(left / 0.6, 0, 1) * clamp((4.5 - left) / 0.25, 0, 1);
		var size = Math.min(40, W / 16), small = Math.max(12, size * 0.42);
		ctx.font = '800 ' + size + FONT;
		var half = ctx.measureText(banner.title).width / 2;
		ctx.font = '600 ' + small + FONT;
		half = Math.max(half, ctx.measureText(banner.sub).width / 2) + 14;
		var x = half * 2 >= W ? W / 2 : clamp(banner.x == null ? W / 2 : banner.x, half, W - half);
		text(banner.title, x, banner.y, size, banner.color, 'center', 800);
		if (banner.sub) text(banner.sub, x, banner.y + size * 0.72, small, INK, 'center', 600);
		ctx.globalAlpha = 1;
	}
	// How many messages arrived since the last frame, for per-message feedback.
	var seenInputs = 0;
	function newInputs() { var n = game.inputs - seenInputs; seenInputs = game.inputs; return n > 0 ? n : 0; }

	var RENDER = {}, SUMMARY = {};

	// ---- Chat Quake ----
	var trace = [], marks = [], pen = { env: 0, phase: 0, kick: 0, heat: 0, sampled: -1 };
	function paperText(id, value) {
		var field = document.getElementById(id);
		if (field.textContent !== value) field.textContent = value;
	}
	function drawPaper(now) {
		var mid = view.h / 2;
		ctx.beginPath();
		ctx.moveTo(0, mid);
		for (var i = 0; i < trace.length; i++) {
			var x = view.w * (1 - (game.time - trace[i].t) / span);
			ctx.lineTo(x, mid - trace[i].v * (mid - 8));
		}
		ctx.lineWidth = 1.8;
		ctx.strokeStyle = paperPen;
		ctx.stroke();
		if (!showHud || now - lastPaperUpdate < 0.15) return;
		lastPaperUpdate = now;
		var quake = game.hype.burst, history = game.state.quakes;
		var latest = quake || history[history.length - 1];
		paperText('paper-magnitude', latest ? latest.magnitude.toFixed(1) : '0.0');
		paperText('paper-rate', game.hype.rate.toFixed(1) + ' hype/s');
		paperText('paper-relative', game.hype.ratio.toFixed(1) + 'x normal');
		paperPanel.classList.toggle('shaking', !!quake && shakeOn);
		document.getElementById('paper-quake').hidden = !quake;
		if (quake) {
			paperText('paper-epicenter', quake.word ? 'Epicenter: ' + quake.word : '');
			paperText('paper-count', quake.messages + ' messages / ' + quake.chatters + ' chatters');
		}
		document.getElementById('paper-recent').hidden = !history.length;
		paperText('paper-history', history.slice(-3).reverse().map(function (item) {
			return 'M' + item.magnitude.toFixed(1) + '   ' + (item.word || 'Quake') + '   ' + clock(item.start);
		}).join('\n'));
	}
	RENDER.seismo = function (dt, now) {
		var st = game.state, s = game.hype, color = accent || '#5eead4';
		game.takeEffects().forEach(function (e) {
			soundEffect(e.type);
			if (e.type === 'burst') marks.push({ id: e.data.id, start: e.data.start, end: null, magnitude: 0, word: '' });
			if (e.type === 'quake') {
				marks.forEach(function (m) { if (m.id === e.data.quake.id) { m.end = e.data.quake.end; m.magnitude = e.data.quake.magnitude; m.word = e.data.quake.word; } });
				if (!paperPanel && e.data.record && st.count > 1) announce('\u2605 M' + e.data.quake.magnitude.toFixed(1), '#ffd166', Math.max(70, H - 230));
			}
		});
		if (dt > 0) {
			pen.kick = Math.min(0.3, pen.kick * Math.exp(-dt / 0.25) + newInputs() * 0.07);
			var target = Math.pow(s.level, 1.25);
			pen.env += (target - pen.env) * (1 - Math.exp(-dt / (target > pen.env ? 0.25 : 0.9)));
			pen.heat += (clamp((s.level - 0.35) / 0.4, 0, 1) - pen.heat) * (1 - Math.exp(-dt / 0.5));
			pen.phase += dt * (9 + 14 * s.level);
			if (game.time - pen.sampled >= 1 / 60) {
				var amp = Math.min(1, pen.env * 0.95 + pen.kick);
				trace.push({ t: game.time, v: amp * (Math.sin(pen.phase) * 0.78 + Math.sin(pen.phase * 2.31 + 1.3) * 0.22) + 0.012 * Math.sin(pen.phase * 0.37) });
				pen.sampled = game.time;
			}
			while (trace.length && trace[0].t < game.time - span - 1) trace.shift();
			while (marks.length && marks[0].end !== null && marks[0].end < game.time - span - 1) marks.shift();
		}
		if (paperPanel) { drawPaper(now); return; }
		var bh = 150, m = 14, bw = W - m * 2, x0 = m, y0 = H - bh - m, side = showHud ? (W < 700 ? 132 : 204) : 16;
		ctx.save();
		if (s.burst && shakeOn) ctx.translate((Math.random() - 0.5) * (1 + s.burst.magnitude * 0.9), (Math.random() - 0.5) * (1 + s.burst.magnitude * 0.6));
		if (showBand) { rr(x0, y0, bw, bh, 14); ctx.fillStyle = PLATE; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = EDGE; ctx.stroke(); }
		var live = mix(color, HOT, pen.heat);
		if (showHud) {
			var last = st.quakes[st.quakes.length - 1], shown = s.burst ? s.burst.magnitude : last ? last.magnitude : 0, small = W < 700;
			text('M' + shown.toFixed(1), x0 + 16, y0 + 70, small ? 40 : 52, s.burst ? live : INK, 'left', 800);
			if (st.record) text('\u2605 M' + st.record.magnitude.toFixed(1), x0 + 16, y0 + 112, small ? 15 : 19, '#ffd166', 'left', 700);
		}
		var tx0 = x0 + side, tx1 = x0 + bw - 18, ty = y0 + bh / 2, th = bh / 2 - 18;
		function xAt(t) { return tx1 - (game.time - t) / span * (tx1 - tx0); }
		ctx.save();
		ctx.beginPath();
		ctx.rect(tx0, y0 + 4, tx1 - tx0 + 8, bh - 8);
		ctx.clip();
		var step = span <= 60 ? 10 : span <= 150 ? 30 : 60;
		for (var back = step; back < span; back += step) {
			var gx = xAt(game.time - back);
			ctx.fillStyle = 'rgba(255,255,255,.1)';
			ctx.fillRect(gx, y0 + 12, 1, bh - 24);
			text('-' + back + 's', gx + 4, y0 + bh - 12, 9.5, 'rgba(169,186,200,.75)', 'left', 500);
		}
		marks.forEach(function (mark) {
			var a = Math.max(tx0, xAt(mark.start)), b = xAt(mark.end === null ? game.time : mark.end);
			if (b < tx0) return;
			ctx.fillStyle = 'rgba(255,107,74,.16)';
			ctx.fillRect(a, y0 + 8, Math.max(2, b - a), bh - 16);
			ctx.fillStyle = 'rgba(255,107,74,.8)';
			ctx.fillRect(a, y0 + 8, 1.5, bh - 16);
			var magnitude = mark.end === null && s.burst ? s.burst.magnitude : mark.magnitude, word = mark.end === null && s.burst ? s.burst.word : mark.word;
			if (magnitude) text('M' + magnitude.toFixed(1) + (word ? ' ' + word.slice(0, 14) : ''), a + 6, y0 + 23, 11.5, '#ffd9cf', 'left', 700);
		});
		ctx.fillStyle = 'rgba(255,255,255,.16)';
		ctx.fillRect(tx0, ty - 0.5, tx1 - tx0, 1);
		if (trace.length > 1) {
			ctx.beginPath();
			for (var i = 0; i < trace.length; i++) {
				var px = xAt(trace[i].t), py = ty + trace[i].v * th;
				if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
			}
			ctx.lineJoin = 'round';
			ctx.lineWidth = 5;
			ctx.strokeStyle = mix(color, HOT, pen.heat, 0.22);
			ctx.stroke();
			ctx.lineWidth = 1.8;
			ctx.strokeStyle = live;
			ctx.stroke();
			circle(tx1, ty + trace[trace.length - 1].v * th, 3.5);
			ctx.fillStyle = live;
			ctx.fill();
		}
		ctx.restore();
		ctx.restore();
	};
	SUMMARY.seismo = function () { var st = game.state; return 'Chat Quake: ' + game.hype.rate.toFixed(1) + ' messages per second, ' + st.count + ' quakes' + (st.record ? ', record magnitude ' + st.record.magnitude.toFixed(1) : ''); };

	// ---- Quake City ----
	var CITY = [
		{ body: '#8d5b47', shade: '#6f4536', lit: '#ffd98a', dark: '#3a2a26', roof: '#5c3a2e' },
		{ body: '#7d8894', shade: '#636e7a', lit: '#ffe9a8', dark: '#39424c', roof: '#4d5661' },
		{ body: '#3f6f9c', shade: '#2f5881', lit: '#c8ecff', dark: '#1f3c5a', roof: '#274a6c' },
		{ body: '#43347c', shade: '#32275f', lit: '#7df9ff', dark: '#221a45', roof: '#2a2050' }
	];
	RENDER.city = function (dt, now) {
		var st = game.state, n = st.buildings.length, band = 32, groundY = H - band, slot = W / n, floorH = params.has('scale') ? 15 : clamp((H - 72) / 12, 6, 15);
		var pal = CITY[Math.min(3, Math.floor((st.level - 1) / 2))], shake = shakeOn ? st.shake : 0;
		var gx = Math.sin(now * 51) * shake * 4.5, gy = Math.abs(Math.sin(now * 37)) * shake * 2.5;
		game.takeEffects().forEach(function (e) {
			soundEffect(e.type);
			if (e.type === 'collapse') {
				var b = st.buildings[e.data.index], x = (e.data.index + 0.5) * slot, top = b.floors * floorH;
				puff(x, groundY - 6, 8, '#b9ad9f', 11, 70);
				puff(x, groundY - top * 0.5, 4, '#b9ad9f', 9, 50);
				for (var i = 0; i < 9; i++) emit({ kind: 'rect', x: x + rand(-slot * 0.3, slot * 0.3), y: groundY - rand(0, top), vx: rand(-120, 120), vy: rand(-260, -40), g: 620, life: rand(0.7, 1.3), size: rand(4, 9), color: pal.body, spin: rand(-9, 9) });
			}
			if (e.type === 'repair') sparkle((e.data.index + 0.5) * slot, groundY - 20, 6, '#ffe9a8', 90);
			if (e.type === 'rebuild') announce('\u25B2 ' + e.data.level, '#9be7a8', Math.max(70, groundY - 250));
		});
		if (dt > 0 && shake > 0.25 && Math.random() < dt * 9 * shake) puff(rand(0, W), groundY - 4, 1, '#b9ad9f', 9, 30);
		for (var i = 0; i < n; i++) {
			var b = st.buildings[i], bw = slot * b.width * 0.88, cx = (i + 0.5) * slot, full = b.floors * floorH + 8;
			var since = game.time - b.moved, h = full, tilt = 0, rising = false;
			if (b.down) { var p = clamp(since / 1, 0, 1); h = full * (1 - p * p); tilt = (b.seed - 0.5) * 0.24 * p; }
			else if (since < 0) h = 0;
			else if (since < 2.4) { h = full * ease(since / 2.4); rising = true; }
			if (h < full * 0.3) {
				// What is left of it.
				ctx.fillStyle = pal.shade;
				ctx.beginPath();
				ctx.moveTo(cx - bw * 0.56, groundY);
				for (var r = 0; r <= 6; r++) ctx.lineTo(cx - bw * 0.56 + bw * 1.12 * r / 6, groundY - (r === 0 || r === 6 ? 0 : 5 + hash(b.seed * 90 + r) * 11));
				ctx.closePath();
				ctx.fill();
			}
			if (h < 2) continue;
			var stress = b.down ? 1 : clamp(1 - (st.integrity - b.breakAt) / 0.14, 0, 1);
			ctx.save();
			ctx.beginPath();
			ctx.rect(cx - slot, groundY - full - 60, slot * 2, full + 60);
			ctx.clip();
			ctx.translate(cx + gx * (0.5 + b.seed), groundY + (full - h) - gy * b.seed);
			ctx.rotate(tilt);
			ctx.fillStyle = pal.body;
			ctx.fillRect(-bw / 2, -full, bw, full);
			ctx.fillStyle = b.seed > 0.5 ? 'rgba(255,255,255,' + (b.seed - 0.5) * 0.22 + ')' : 'rgba(0,0,0,' + (0.5 - b.seed) * 0.3 + ')';
			ctx.fillRect(-bw / 2, -full, bw, full);
			ctx.fillStyle = pal.shade;
			ctx.fillRect(bw / 2 - bw * 0.16, -full, bw * 0.16, full);
			ctx.fillStyle = pal.roof;
			ctx.fillRect(-bw / 2 - 2, -full - 4, bw + 4, 6);
			ctx.fillStyle = 'rgba(255,232,196,.36)';
			ctx.fillRect(-bw / 2 - 2, -full - 4, bw + 4, 1.5);
			ctx.fillRect(-bw / 2, -full + 2, 1.5, full - 2);
			ctx.fillStyle = pal.roof;
			if (b.style === 1) {
				ctx.fillRect(-1, -full - 26, 2, 24);
				ctx.fillRect(-bw * 0.16, -full - 10, bw * 0.32, 7);
				ctx.fillStyle = HOT;
				circle(0, -full - 26, 2); ctx.fill();
				if (!reduced && Math.sin(now * 3 + i) > 0.5) {
					ctx.fillStyle = 'rgba(255,99,55,.24)';
					circle(0, -full - 26, 5); ctx.fill();
				}
			}
			else if (b.style === 2) { ctx.fillRect(-bw * 0.28, -full - 16, bw * 0.3, 13); ctx.fillRect(bw * 0.1, -full - 9, bw * 0.2, 6); }
			else if (b.style === 3) { ctx.beginPath(); ctx.moveTo(-bw * 0.3, -full - 4); ctx.lineTo(0, -full - 22); ctx.lineTo(bw * 0.3, -full - 4); ctx.closePath(); ctx.fill(); }
			var cols = Math.max(1, Math.floor(bw / 12)), cell = bw * 0.76 / cols;
			var pane = Math.min(8, cell * (b.style === 2 ? 0.8 : 0.56));
			for (var row = 0; row < b.floors; row++) for (var col = 0; col < cols; col++) {
				var lit = hash(b.seed * 913 + row * 17.3 + col * 31.7) > 0.42;
				if (lit && stress > 0 && hash(b.seed * 77 + row * 5 + col + Math.floor(now * 9)) < stress * 0.55) lit = false;
				var wx = -bw * 0.46 + (col + 0.5) * cell - pane / 2, wy = -full + 5 + row * floorH;
				ctx.fillStyle = pal.dark;
				ctx.fillRect(wx, wy, pane, floorH * 0.62);
				if (lit) {
					ctx.fillStyle = pal.lit;
					ctx.fillRect(wx, wy + 1, pane, floorH * 0.52);
					ctx.fillStyle = 'rgba(255,255,255,.45)';
					ctx.fillRect(wx, wy + 1, pane, 1.5);
				}
			}
			if (stress > 0.15 && !rising) {
				ctx.strokeStyle = 'rgba(12,10,14,' + Math.min(0.85, stress) + ')';
				ctx.lineWidth = 1.5;
				for (var c = 0; c < 3; c++) {
					var crackX = (hash(b.seed * 31 + c) - 0.5) * bw * 0.7, crackY = -full * hash(b.seed * 57 + c) * 0.9;
					ctx.beginPath();
					ctx.moveTo(crackX, crackY);
					for (var seg = 1; seg <= 4; seg++) ctx.lineTo(crackX + (hash(b.seed * 11 + c * 7 + seg) - 0.5) * 16, crackY + seg * 9 * stress + 4);
					ctx.stroke();
				}
			}
			if (rising) {
				ctx.strokeStyle = 'rgba(255,214,102,.8)';
				ctx.lineWidth = 1;
				ctx.beginPath();
				for (var sy = 0; sy < full; sy += 15) { ctx.moveTo(-bw / 2 - 3, -sy); ctx.lineTo(bw / 2 + 3, -sy); }
				ctx.moveTo(-bw / 2 - 3, 0); ctx.lineTo(-bw / 2 - 3, -full);
				ctx.moveTo(bw / 2 + 3, 0); ctx.lineTo(bw / 2 + 3, -full);
				ctx.stroke();
			}
			ctx.restore();
		}
		// Street lights and a pair of cars along the foreground.
		ctx.fillStyle = '#29303e';
		ctx.fillRect(0, groundY - 5, W, 5);
		for (var lamp = slot; lamp < W; lamp += slot * 2) {
			ctx.fillStyle = '#343443';
			ctx.fillRect(lamp - 1, groundY - 22, 2, 17);
			ctx.fillStyle = pal.lit;
			circle(lamp, groundY - 23, 2.5); ctx.fill();
			ctx.fillStyle = 'rgba(255,209,115,.16)';
			circle(lamp, groundY - 23, 6); ctx.fill();
		}
		if (!reduced && st.phase !== 'rubble') {
			for (var lane = 0; lane < 2; lane++) {
				ctx.save();
				ctx.translate(lane ? W : 0, groundY - (lane ? 3 : 6));
				ctx.scale(lane ? -1 : 1, 1);
				var car = (game.time * (lane ? 57 : 86) + W * 0.38) % (W + 36) - 18;
				ctx.fillStyle = lane ? '#ea8266' : '#80c9d4';
				rr(car - 11, -5, 22, 5, 2); ctx.fill();
				rr(car - 7, -9, 12, 6, 3); ctx.fill();
				ctx.fillStyle = '#1c2537'; ctx.fillRect(car - 5, -8, 8, 3);
				circle(car - 6, 0, 2); ctx.fill(); circle(car + 6, 0, 2); ctx.fill();
				ctx.fillStyle = '#fff1b7'; ctx.fillRect(car + 8, -4, 3, 2);
				ctx.restore();
			}
		}
		drawParts();
		ctx.fillStyle = PLATE;
		ctx.fillRect(0, groundY, W, band);
		ctx.fillStyle = EDGE;
		ctx.fillRect(0, groundY, W, 1);
		if (!showHud) return;
		var small = W < 700, strength = st.phase === 'rubble' ? 0 : st.integrity, barW = Math.min(260, W * 0.3), barX = (W - barW) / 2;
		text('\u25B2 ' + st.level, 14, groundY + 21, 17, INK, 'left', 700);
		meterBar(barX, groundY + 13, barW, 7, strength, mix('#ff6b4a', '#9be7a8', strength));
		if (st.knockdowns) text('\u25BC ' + st.knockdowns, W - 14, groundY + 21, 17, MUTED, 'right', 700);
	};
	SUMMARY.city = function () { var st = game.state; return 'Quake City: level ' + st.level + ', strength ' + Math.round(st.integrity * 100) + ' percent, knocked down ' + st.knockdowns + ' times'; };

	// ---- Hype Flight ----
	var flight = { alt: 0, trail: 0 };
	RENDER.flight = function (dt, now) {
		var st = game.state, band = 30, groundY = H - band, fh = Math.min(300, H - band - 70), bx = W * Hype.BIRD_X;
		function yAt(alt) { return groundY - 18 - alt * (fh - 18); }
		var by = yAt(st.alt), climb = dt > 0 ? (st.alt - flight.alt) / dt : 0;
		flight.alt = st.alt;
		game.takeEffects().forEach(function (e) {
			soundEffect(e.type);
			if (e.type === 'gate') { floatText('+1', bx + 30, by - 18, '#9be7a8', 16); sparkle(bx + 20, by, 6, '#fff2a8', 120); if (e.data.streak % 10 === 0) announce('\u00D7' + e.data.streak, '#9be7a8', Math.max(60, groundY - fh - 30)); }
			if (e.type === 'bonk') { floatText('bonk!', bx, by - 26, '#ffb4a2', 15); sparkle(bx, by, 10, '#ffd166', 170); }
			if (e.type === 'takeoff') puff(bx, groundY - 6, 6, '#c9d6df', 10, 60);
		});
		if (dt > 0 && st.phase === 'flying' && (flight.trail += dt) > 0.09) { flight.trail = 0; emit({ kind: 'smoke', x: bx - 16, y: by + 3, vx: -W * 0.1, vy: 0, life: 0.7, size: 3.5, grow: 1.2, color: '#dfe9f0', alpha: 0.28 }); }
		st.gates.forEach(function (gate) {
			var x = gate.x * W, low = yAt(gate.low), top = yAt(gate.top), i, y;
			// Bamboo growing up from the ground.
			for (i = -1; i <= 1; i += 2) {
				var sx = x + i * 9, tall = groundY - low - (i < 0 ? 0 : 12);
				ctx.fillStyle = '#5faa62';
				rr(sx - 6.5, groundY - tall, 13, tall + 4, 5);
				ctx.fill();
				ctx.fillStyle = 'rgba(255,255,255,.22)';
				ctx.fillRect(sx - 4, groundY - tall + 3, 3, tall - 3);
				ctx.fillStyle = '#3f7d49';
				for (y = groundY - 20; y > groundY - tall + 6; y -= 24) ctx.fillRect(sx - 6.5, y, 13, 2);
				ctx.fillStyle = '#7fcf79';
				ctx.beginPath();
				ctx.ellipse(sx + i * 11, groundY - tall + 5, 11, 4, i * -0.5, 0, Math.PI * 2);
				ctx.fill();
			}
			// A storm cloud hanging above: the gap is between the two.
			if (gate.top < 1.02) {
				ctx.fillStyle = gate.hit ? '#7a6470' : '#5a6682';
				circle(x - 32, top - 15, 17); ctx.fill();
				circle(x - 8, top - 24, 24); ctx.fill();
				circle(x + 20, top - 19, 21); ctx.fill();
				circle(x + 40, top - 13, 14); ctx.fill();
				rr(x - 48, top - 16, 102, 16, 8); ctx.fill();
				ctx.fillStyle = 'rgba(255,255,255,.16)';
				circle(x - 12, top - 30, 13); ctx.fill();
			}
		});
		drawParts();
		// The bird: a small ninja with a red headband.
		var resting = st.phase === 'resting', sinceFlap = game.time - st.flapAt;
		ctx.save();
		ctx.translate(bx, resting ? groundY - 17 : by);
		ctx.rotate(st.stun > 0 ? (1.2 - st.stun) * 11 : clamp(-climb * 1.6, -0.5, 0.55));
		ctx.scale(1.3, 1.3);
		ctx.strokeStyle = '#ff5a5f';
		ctx.lineWidth = 3;
		ctx.lineCap = 'round';
		for (var tail = 0; tail < 2; tail++) {
			ctx.beginPath();
			ctx.moveTo(-12, -7);
			ctx.quadraticCurveTo(-22, -9 + tail * 5 + Math.sin(now * 9 + tail) * 3, -30 - tail * 3, -5 + tail * 7 + Math.sin(now * 7 + tail * 2) * 4);
			ctx.stroke();
		}
		ctx.fillStyle = '#27344f';
		ctx.beginPath(); ctx.ellipse(0, 0, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
		ctx.fillStyle = '#eef2f7';
		ctx.beginPath(); ctx.ellipse(4, 5, 10, 7.5, 0, 0, Math.PI * 2); ctx.fill();
		ctx.strokeStyle = '#ff5a5f';
		ctx.lineWidth = 4.5;
		ctx.beginPath(); ctx.arc(0, 0, 14, Math.PI * 1.13, Math.PI * 1.87); ctx.stroke();
		ctx.fillStyle = '#ffffff';
		circle(8, -3, 4.4); ctx.fill();
		ctx.fillStyle = '#131a29';
		if (resting) ctx.fillRect(5, -3.5, 7, 1.6); else { circle(9.2, -3, 2.1); ctx.fill(); }
		ctx.fillStyle = '#ffb347';
		ctx.beginPath(); ctx.moveTo(15, -1); ctx.lineTo(25, 2.5); ctx.lineTo(15, 6); ctx.closePath(); ctx.fill();
		ctx.fillStyle = '#3b4c70';
		ctx.save();
		ctx.translate(-5, 2);
		ctx.rotate(resting ? 0.3 : -1.1 * Math.max(0, 1 - sinceFlap / 0.22) + Math.sin(now * 14) * 0.25);
		ctx.beginPath(); ctx.ellipse(-3, 0, 10, 5.5, 0, 0, Math.PI * 2); ctx.fill();
		ctx.restore();
		ctx.restore();
		if (resting) {
			text('z', bx + 20, groundY - 30 - Math.sin(now * 2) * 3, 13, MUTED, 'left', 700);
			text('z', bx + 30, groundY - 43 - Math.sin(now * 2 + 1) * 3, 16, MUTED, 'left', 700);
			text('Chat to take off!', bx + 52, groundY - 16, 15, INK, 'left', 700);
		}
		ctx.fillStyle = PLATE;
		ctx.fillRect(0, groundY, W, band);
		ctx.fillStyle = 'rgba(127,207,121,.75)';
		ctx.fillRect(0, groundY, W, 2);
		if (!showHud) return;
		text(String(st.streak), W / 2, groundY + 22, 20, st.streak >= 5 ? '#9be7a8' : INK, 'center', 800);
		if (st.best) text('\u2605 ' + st.best, W - 14, groundY + 21, 17, '#ffd166', 'right', 700);
	};
	SUMMARY.flight = function () { var st = game.state; return 'Hype Flight: ' + (st.phase === 'resting' ? 'resting' : 'streak ' + st.streak) + ', best ' + st.best; };

	// ---- Chat Volcano ----
	var VEINS = [[[-0.5, 0.06], [-0.9, 0.3], [-0.75, 0.55], [-1.2, 0.85]], [[0.4, 0.06], [0.75, 0.28], [0.6, 0.5], [1.05, 0.8]], [[-0.1, 0.08], [-0.25, 0.3], [0.05, 0.5], [-0.15, 0.78]], [[0.75, 0.1], [1.25, 0.4], [1.5, 0.7]], [[-0.8, 0.12], [-1.45, 0.45], [-1.7, 0.72]]];
	RENDER.volcano = function (dt, now) {
		var st = game.state, k = 1 + Math.min(st.size - 1, 10) * 0.06, erupting = st.phase === 'erupting';
		var cx = W * (align === 'left' ? 0.2 : align === 'center' ? 0.5 : 0.8), bw = Math.min(430 * k, W * 0.9), vh = 220 * k, cw = Math.min(44 * k, bw * 0.13), topY = H - vh;
		if (fit) cx = clamp(cx, bw / 2, W - bw / 2);
		var heat = erupting ? 1 : st.pressure, rumble = !shakeOn ? 0 : erupting ? 3 : st.pressure > 0.7 ? (st.pressure - 0.7) * 7 : 0;
		var jx = (Math.random() - 0.5) * rumble, jy = (Math.random() - 0.5) * rumble;
		game.takeEffects().forEach(function (e) {
			soundEffect(e.type);
			if (e.type === 'cool') announce(Math.round(e.data.seconds) + 's', '#ffd166', Math.max(70, topY - 250), cx);
		});
		if (dt > 0) {
			var impacts = newInputs();
			if (impacts && !erupting && !reduced) {
				for (var j = 0; j < Math.min(impacts, 4) * 2; j++) emit({ kind: 'dot', x: cx + rand(-cw, cw) * 0.45, y: topY + 6, vx: rand(-66, 66), vy: -rand(110, 185), g: 330, life: 0.83, size: rand(1, 3), color: '#fff29b', to: '#f53c14' });
			}
			var smoke = erupting ? 9 : 0.5 + st.pressure * 4;
			if (Math.random() < dt * smoke) emit({ kind: 'smoke', x: cx + rand(-cw * 0.4, cw * 0.4), y: topY + 4, vx: rand(-14, 22), vy: -rand(26, 70) - (erupting ? 60 : 0), life: rand(2, 3.6), size: erupting ? rand(16, 30) : rand(6, 11) * k, grow: 2.2, color: erupting ? '#3d373c' : '#8d8a90', alpha: erupting ? 0.5 : 0.34 });
			if (erupting) {
				var count = Math.round(st.power * 150 * dt + Math.random());
				for (var i = 0; i < count; i++) emit({ kind: 'dot', x: cx + rand(-cw * 0.4, cw * 0.4), y: topY + 8, vx: rand(-260, 260) * st.power, vy: -rand(430, 1050) * st.power * Math.sqrt(k), g: 900, life: rand(1.3, 2.4), size: rand(2.5, 6.5), color: '#fff2a8', to: '#d8321c' });
			}
		}
		ctx.save();
		ctx.translate(jx, jy);
		drawParts(true);
		if (heat > 0.02) {
			var glow = ctx.createRadialGradient(cx, topY + 6, 0, cx, topY + 6, 110 * k);
			glow.addColorStop(0, 'rgba(255,150,50,' + 0.75 * heat + ')');
			glow.addColorStop(1, 'rgba(255,90,30,0)');
			ctx.fillStyle = glow;
			ctx.fillRect(cx - 120 * k, topY - 110 * k, 240 * k, 220 * k);
		}
		if (erupting) {
			var fh = (130 + 230 * st.power) * k * (0.86 + 0.14 * Math.sin(now * 23)), fountain = ctx.createLinearGradient(0, topY + 10, 0, topY - fh);
			fountain.addColorStop(0, '#fff3b0');
			fountain.addColorStop(0.45, '#ff9a2e');
			fountain.addColorStop(1, 'rgba(216,50,28,0)');
			ctx.fillStyle = fountain;
			ctx.beginPath();
			ctx.moveTo(cx - cw * 0.5, topY + 12);
			ctx.bezierCurveTo(cx - cw * 0.95, topY - fh * 0.3, cx - cw * 0.25, topY - fh * 0.7, cx + Math.sin(now * 5) * 8, topY - fh);
			ctx.bezierCurveTo(cx + cw * 0.25, topY - fh * 0.7, cx + cw * 0.95, topY - fh * 0.3, cx + cw * 0.5, topY + 12);
			ctx.closePath();
			ctx.fill();
		}
		// The far rim stays behind the near edge and the molten pool.
		ctx.fillStyle = '#452635';
		ctx.beginPath(); ctx.ellipse(cx, topY + 2, cw, k * 10, 0, 0, Math.PI * 2); ctx.fill();
		ctx.fillStyle = mix('#8b3a39', '#ff9a27', heat);
		ctx.beginPath(); ctx.ellipse(cx, topY + 6, cw * 0.88, k * 8, 0, 0, Math.PI * 2); ctx.fill();
		ctx.fillStyle = mix('#be4736', '#fff79a', heat);
		ctx.beginPath(); ctx.ellipse(cx, topY + 6, cw * (0.4 + 0.21 * heat), k * 4, 0, 0, Math.PI * 2); ctx.fill();
		var rock = ctx.createLinearGradient(0, topY, 0, H);
		rock.addColorStop(0, mix('#72545b', '#c45338', heat));
		rock.addColorStop(0.42, '#523745');
		rock.addColorStop(1, '#241c2c');
		ctx.fillStyle = rock;
		ctx.beginPath();
		ctx.moveTo(cx - bw / 2, H + 4);
		ctx.bezierCurveTo(cx - bw * 0.3, H - vh * 0.22, cx - cw * 1.7, topY + vh * 0.28, cx - cw, topY);
		ctx.lineTo(cx - cw * 0.5, topY + 12 * k);
		ctx.lineTo(cx + cw * 0.5, topY + 12 * k);
		ctx.lineTo(cx + cw, topY);
		ctx.bezierCurveTo(cx + cw * 1.7, topY + vh * 0.28, cx + bw * 0.3, H - vh * 0.22, cx + bw / 2, H + 4);
		ctx.closePath();
		ctx.fill();
		ctx.lineWidth = 1;
		ctx.strokeStyle = 'rgba(255,255,255,.12)';
		ctx.stroke();
		ctx.save();
		ctx.clip();
		// Seeded, angular planes follow the slope as the mountain grows.
		for (var facet = 0; facet < 18; facet++) {
			var edge = facet / 18 - 0.5, sign = edge < 0 ? -1 : 1;
			ctx.fillStyle = facet % 2 ? 'rgba(255,178,117,.12)' : 'rgba(20,13,33,.27)';
			ctx.beginPath();
			ctx.moveTo(cx + edge * cw * 2, topY);
			ctx.lineTo(cx + edge * bw * 0.58 - sign * 7, topY + vh * (0.3 + 0.27 * hash(facet)));
			ctx.lineTo(cx + edge * bw, H);
			ctx.lineTo(cx + (edge + 0.087) * bw, H);
			ctx.lineTo(cx + (edge + 0.05) * bw * 0.46, topY + vh * 0.36);
			ctx.closePath(); ctx.fill();
		}
		for (var stone = 0; stone < 58; stone++) {
			var depth = hash(102 + stone), rx = cx + (hash(75 + stone) - 0.5) * (cw * 2 + depth * bw), ry = topY + depth * vh;
			ctx.fillStyle = stone % 3 ? 'rgba(21,10,36,.36)' : 'rgba(255,211,132,.21)';
			ctx.fillRect(rx, ry, k * (2 + hash(stone) * 6), k * (1 + depth * 2));
		}
		if (heat > 0.03) {
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			VEINS.forEach(function (vein, index) {
				var reach = erupting ? 1 : clamp(heat * 1.4 - index * 0.08, 0, 1);
				if (reach <= 0) return;
				ctx.beginPath();
				ctx.moveTo(cx + vein[0][0] * cw * 0.6, topY + 6 * k);
				for (var p = 0; p < vein.length; p++) {
					var vx = cx + vein[p][0] * cw, vy = topY + 12 * k + vein[p][1] * (vh - 12 * k);
					ctx.lineTo(vx, vy);
				}
				ctx.setLineDash([vh * reach, vh * 2]);
				ctx.lineWidth = 11 * k;
				ctx.strokeStyle = 'rgba(255,50,12,' + 0.32 * reach + ')';
				ctx.stroke();
				ctx.lineWidth = 6 * k;
				ctx.strokeStyle = 'rgba(255,110,40,' + 0.6 * reach * (0.8 + 0.2 * Math.sin(now * 4 + index)) + ')';
				ctx.stroke();
				ctx.lineWidth = 1.8 * k;
				ctx.strokeStyle = 'rgba(255,225,150,' + 0.85 * reach + ')';
				ctx.stroke();
				if (!reduced) {
					ctx.save();
					ctx.setLineDash([6 * k, vh * 2]);
					ctx.lineDashOffset = -((now * 0.32 + index * 0.31) % 1) * vh;
					if (-ctx.lineDashOffset < vh * reach - 6 * k) {
						ctx.strokeStyle = '#fff1a3'; ctx.lineWidth = 3 * k; ctx.stroke();
					}
					ctx.restore();
				}
			});
		}
		ctx.restore();
		ctx.restore();
		drawParts(false);
		var pw = Math.min(170, W - 20), px = align === 'left' ? Math.min(W - pw - 10, cx + bw / 2 - 30) : align === 'center' ? 12 : Math.max(10, cx - bw / 2 - pw + 30);
		plate(px, H - 14, pw, st.longest ? ['\u2605 ' + Math.round(st.longest) + 's'] : [], heat, mix('#ffd166', HOT, heat));
	};
	SUMMARY.volcano = function () { var st = game.state; return 'Chat Volcano: ' + (st.phase === 'erupting' ? 'erupting' : 'pressure ' + Math.round(st.pressure * 100) + ' percent') + ', ' + st.eruptions + ' eruptions'; };

	// ---- Hype Rocket ----
	function destinationArt(x, y, mission, now) {
		var kind = Math.min(mission, 8);
		ctx.save();
		ctx.translate(x, y);
		if (kind === 0) { ctx.fillStyle = '#e9f1f7'; circle(-12, 4, 10); ctx.fill(); circle(2, -3, 14); ctx.fill(); circle(16, 5, 9); ctx.fill(); rr(-22, 4, 46, 11, 5); ctx.fill(); }
		else if (kind === 1) { ctx.strokeStyle = '#7cc4ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 46, 54, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); ctx.fillStyle = '#fff'; circle(-14, -12, 1.6); ctx.fill(); circle(10, -16, 1.3); ctx.fill(); circle(18, -4, 1.8); ctx.fill(); }
		else if (kind === 2) { ctx.fillStyle = '#4f9fe0'; circle(0, 0, 13); ctx.fill(); ctx.fillStyle = '#7bd389'; circle(-4, -3, 5); ctx.fill(); circle(5, 5, 3.5); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, 23, 8, -0.4, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#fff'; circle(Math.cos(now * 1.5) * 23 * 0.92, Math.sin(now * 1.5) * 8 - Math.cos(now * 1.5) * 9, 2.4); ctx.fill(); }
		else if (kind === 3) { ctx.fillStyle = '#d7dbe0'; circle(0, 0, 16); ctx.fill(); ctx.fillStyle = '#aab1ba'; circle(-5, -4, 4); ctx.fill(); circle(6, 3, 3); ctx.fill(); circle(-2, 8, 2.2); ctx.fill(); }
		else if (kind === 4) { ctx.fillStyle = '#d9643a'; circle(0, 0, 16); ctx.fill(); ctx.fillStyle = '#b54a2a'; circle(-4, 4, 5); ctx.fill(); circle(6, -5, 3.5); ctx.fill(); }
		else if (kind === 5) { ctx.fillStyle = '#9a9086'; circle(-12, 2, 7); ctx.fill(); circle(4, -6, 9); ctx.fill(); circle(15, 7, 5); ctx.fill(); ctx.fillStyle = '#6f675f'; circle(2, -8, 3); ctx.fill(); }
		else if (kind === 6) { ctx.fillStyle = '#d9b48a'; circle(0, 0, 18); ctx.fill(); ctx.save(); circle(0, 0, 18); ctx.clip(); ctx.fillStyle = '#b98658'; ctx.fillRect(-18, -8, 36, 4); ctx.fillRect(-18, 3, 36, 5); ctx.fillStyle = '#c4573a'; circle(6, 6, 3.5); ctx.fill(); ctx.restore(); }
		else if (kind === 7) { ctx.strokeStyle = '#e6d3a3'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 27, 8, -0.35, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#e3c27e'; circle(0, 0, 14); ctx.fill(); }
		else { ctx.fillStyle = '#fff2a8'; ctx.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + now * 0.3, d = i % 2 ? 6 : 18; ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.closePath(); ctx.fill(); }
		ctx.restore();
	}
	RENDER.rocket = function (dt, now) {
		var st = game.state, s = game.hype, right = align !== 'left', tx = right ? W - 76 : 76, inward = right ? -1 : 1;
		var yPad = H - 96, yTop = Math.min(yPad - 120, 170), y = yPad + (yTop - yPad) * st.progress, arrived = st.phase === 'arrived';
		var falling = !arrived && s.level < 0.03 && st.progress > 0.02, flame = arrived ? 0 : st.thrust;
		game.takeEffects().forEach(function (e) {
			soundEffect(e.type);
			if (e.type === 'arrive') { announce(e.data.destination.toUpperCase(), '#ffd166', Math.max(70, H * 0.34), tx + 260 * inward); sparkle(tx, yTop, 26, '#fff2a8', 260); }
			if (e.type === 'launch') puff(tx, yPad + 26, 10, '#d5dde3', 16, 90);
		});
		if (dt > 0 && flame > 0.04 && Math.random() < dt * (10 + flame * 40)) emit({ kind: 'smoke', x: tx + rand(-4, 4), y: y + 46, vx: rand(-16, 16), vy: rand(50, 130), life: rand(0.6, 1.3), size: rand(4, 8), grow: 2, color: '#d5dde3', alpha: 0.34 });
		ctx.strokeStyle = 'rgba(255,255,255,.3)';
		ctx.lineWidth = 2;
		ctx.setLineDash([3, 9]);
		ctx.beginPath(); ctx.moveTo(tx, yPad + 24); ctx.lineTo(tx, yTop - 84); ctx.stroke();
		ctx.setLineDash([]);
		for (var tick = 1; tick < 4; tick++) {
			var tyy = yPad + (yTop - yPad) * tick / 4;
			ctx.fillStyle = 'rgba(255,255,255,.4)';
			ctx.fillRect(tx - 26 * inward - (inward > 0 ? 9 : 0), tyy, 9, 1.5);
			if (showHud) text(tick * 25 + '%', tx - 40 * inward, tyy + 4, 10.5, MUTED, right ? 'left' : 'right', 500);
		}
		destinationArt(tx, yTop - 112, st.mission, now);
		if (showHud) text(st.destination, tx + 36 * inward, yTop - 107, 13.5, INK, right ? 'right' : 'left', 700);
		var padY = yPad + 34;
		ctx.fillStyle = '#283448';
		rr(tx - 37, padY, 74, 11, 3); ctx.fill();
		ctx.fillStyle = '#8092a9';
		ctx.fillRect(tx - 35, padY, 70, 2);
		for (var side = -1; side <= 1; side += 2) {
			ctx.fillStyle = '#5b6672';
			ctx.fillRect(tx + side * 24 - 3, padY + 11, 6, 11);
			ctx.fillStyle = '#283448';
			ctx.fillRect(tx + side * 24 - 7, padY + 20, 14, 3);
			ctx.fillStyle = flame > 0.04 ? '#77ffb6' : '#ff655d';
			circle(tx + side * 33, padY - 2, 2.3); ctx.fill();
		}
		ctx.fillStyle = '#ffc55d';
		for (var stripe = -24; stripe <= 18; stripe += 9) {
			ctx.save(); ctx.translate(tx + stripe, padY + 3); ctx.transform(1, 0, -0.5, 1, 0, 0);
			ctx.fillRect(0, 0, 4, 6); ctx.restore();
		}
		if (newInputs() && !arrived && !reduced) {
			for (var spark = 0; spark < 5; spark++) emit({ kind: 'dot', x: tx, y: y + 32, vx: rand(-48, 48), vy: rand(95, 176), life: 0.58, size: 2.1, color: '#fffbd9', to: '#ff875b' });
		}
		drawParts();
		ctx.save();
		ctx.translate(tx + (shakeOn && flame > 0.05 ? (Math.random() - 0.5) * flame * 2.2 : 0), y + (arrived ? Math.sin(now * 3) * 4 : 0));
		ctx.scale(1.35, 1.35);
		if (falling) {
			ctx.strokeStyle = 'rgba(255,255,255,.7)';
			ctx.lineWidth = 1;
			ctx.beginPath(); ctx.moveTo(-22, -62); ctx.lineTo(-6, -40); ctx.moveTo(22, -62); ctx.lineTo(6, -40); ctx.moveTo(0, -66); ctx.lineTo(0, -44); ctx.stroke();
			ctx.fillStyle = '#ff8a5c';
			ctx.beginPath(); ctx.arc(0, -62, 24, Math.PI, 0); ctx.closePath(); ctx.fill();
			ctx.fillStyle = '#ffe1b3';
			ctx.beginPath(); ctx.arc(0, -62, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
		}
		if (flame > 0.04) {
			var len = (16 + 52 * flame) * (reduced ? 0.86 : 0.83 + 0.1 * Math.sin(now * 27) + 0.07 * Math.sin(now * 37));
			var jet = ctx.createLinearGradient(0, 24, 0, 24 + len);
			jet.addColorStop(0, '#fffccb'); jet.addColorStop(0.46, '#ffb526'); jet.addColorStop(1, 'rgba(255,69,26,0)');
			ctx.fillStyle = jet;
			ctx.beginPath(); ctx.moveTo(-7, 22); ctx.quadraticCurveTo(-12, 32, 0, 24 + len); ctx.quadraticCurveTo(12, 32, 7, 22); ctx.fill();
			ctx.fillStyle = '#fffde3';
			ctx.beginPath(); ctx.moveTo(-5, 22); ctx.lineTo(0, 24 + len * 0.56); ctx.lineTo(5, 22); ctx.fill();
		}
		ctx.fillStyle = '#ff5a5f';
		ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(-21, 24); ctx.lineTo(-11, 20); ctx.closePath(); ctx.fill();
		ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(21, 24); ctx.lineTo(11, 20); ctx.closePath(); ctx.fill();
		ctx.fillStyle = '#35435d';
		rr(-8, 19, 16, 7, 2); ctx.fill();
		ctx.fillStyle = '#93a2b6';
		ctx.fillRect(-7, 23, 14, 1);
		var hull = ctx.createLinearGradient(-11, 0, 11, 0);
		hull.addColorStop(0, '#a7bccf'); hull.addColorStop(0.25, '#ffffff');
		hull.addColorStop(0.6, '#eff6ff'); hull.addColorStop(1, '#8299b7');
		ctx.fillStyle = hull;
		rr(-11, -24, 22, 46, 7); ctx.fill();
		ctx.fillStyle = '#ec4253';
		ctx.fillRect(-11, 12, 22, 3);
		ctx.fillStyle = '#697c9e';
		for (var stud = -8; stud <= 8; stud += 4) { circle(stud, 9, 0.8); ctx.fill(); }
		var nose = ctx.createLinearGradient(-11, 0, 11, 0);
		nose.addColorStop(0, '#e52d48'); nose.addColorStop(0.32, '#ff7966'); nose.addColorStop(1, '#b72046');
		ctx.fillStyle = nose;
		ctx.beginPath(); ctx.moveTo(-11, -18); ctx.quadraticCurveTo(-10, -42, 0, -50); ctx.quadraticCurveTo(10, -42, 11, -18); ctx.closePath(); ctx.fill();
		ctx.fillStyle = '#27344f';
		circle(0, -5, 7); ctx.fill();
		var glass = ctx.createLinearGradient(-4, -10, 3, 0);
		glass.addColorStop(0, '#d9fffd'); glass.addColorStop(0.53, '#57cfea'); glass.addColorStop(1, '#286ab8');
		ctx.fillStyle = glass;
		circle(0, -5, 5); ctx.fill();
		ctx.fillStyle = '#fff';
		circle(-1.8, -7, 1.5); ctx.fill();
		ctx.restore();
		if (showHud && !arrived) text(Math.round(st.progress * 100) + '%', tx + 40 * inward, y + 2, 13, flame > 0.5 ? '#ffd166' : INK, right ? 'right' : 'left', 700);
		var pw = Math.min(170, W - 20);
		plate(right ? Math.max(10, tx - 46 - pw) : Math.min(W - pw - 10, tx + 46), H - 12, pw, [st.destination]);
	};
	SUMMARY.rocket = function () { var st = game.state; return 'Hype Rocket: ' + Math.round(st.progress * 100) + ' percent of the way to ' + st.destination + ', ' + st.completed + ' missions flown'; };

	// ---- Chat Campfire ----
	var fire = { label: 0, flare: 0 };
	RENDER.campfire = function (dt, now) {
		var st = game.state, f = st.fuel, cx = W * (align === 'right' ? 0.84 : align === 'center' ? 0.5 : 0.16), baseY = H - 26;
		if (fit) cx = clamp(cx, 104, W - 104);
		var color = accent || '#ff9a1f', height = 44 + 300 * f, spread = 20 + 44 * f, logs = newInputs();
		fire.flare = Math.max(0, fire.flare - dt * 2.5);
		fire.label -= dt;
		game.takeEffects().forEach(function (e) {
			soundEffect(e.type);
			if (e.type === 'out') announce(clock(e.data.seconds), '#ffd166', Math.max(70, baseY - 400), cx);
		});
		if (dt > 0) {
			if (logs) {
				fire.flare = Math.min(1, fire.flare + 0.35 * logs);
				for (var i = 0; i < Math.min(logs, 4) * 3; i++) emit({ kind: 'dot', x: cx + rand(-spread, spread) * 0.6, y: baseY - 16 - rand(0, height * 0.4), vx: rand(-50, 50), vy: -rand(90, 240), g: -20, life: rand(0.7, 1.5), size: rand(1.3, 2.6), color: '#fff2a8', to: '#ff7a1f', drag: 0.6 });
				if (fire.label <= 0 && game.lastName) { fire.label = 0.9; fire.turn = -(fire.turn || 1); floatText(game.lastName.slice(0, 18), clamp(cx + fire.turn * rand(46, 84), 96, W - 96), baseY - 40 - height * 0.5, '#ffe9c4', 13); }
			}
			if (Math.random() < dt * (1 + f * 16)) emit({ kind: 'dot', x: cx + rand(-spread, spread) * 0.5, y: baseY - 14 - rand(0, height * 0.6), vx: rand(-24, 24), vy: -rand(50, 150), g: -14, life: rand(0.9, 2.2), size: rand(1, 2.2), color: '#ffe9a8', to: '#ff6a1f', drag: 0.4 });
			if (f < 0.1 && Math.random() < dt * 3) emit({ kind: 'smoke', x: cx + rand(-10, 10), y: baseY - 14, vx: rand(-8, 14), vy: -rand(22, 44), life: rand(2, 3.4), size: rand(5, 9), grow: 2.4, color: '#9a989c', alpha: 0.3 });
		}
		var lift = f + fire.flare * 0.06;
		if (lift > 0.02) {
			var glow = ctx.createRadialGradient(cx, baseY - 30 - 90 * f, 0, cx, baseY - 30 - 90 * f, 110 + 260 * lift);
			glow.addColorStop(0, mix(color, color, 0, 0.12 + 0.26 * Math.min(1, lift)));
			glow.addColorStop(1, mix(color, color, 0, 0));
			ctx.fillStyle = glow;
			ctx.fillRect(cx - 400, baseY - 460, 800, 500);
		}
		function stone(x, y, i) {
			var r = 14 + hash(i) * 4;
			ctx.save();
			ctx.translate(x, y); ctx.rotate(hash(i * 6.4) * 0.46 - 0.23);
			ctx.beginPath(); ctx.ellipse(0, 0, r, 8 + hash(i + 8) * 3, 0, 0, Math.PI * 2); ctx.clip();
			var rock = ctx.createLinearGradient(0, -10, 0, 9);
			rock.addColorStop(0, mix('#9799a6', '#ffbe63', lift));
			rock.addColorStop(0.38, mix('#626879', '#aa5240', lift));
			rock.addColorStop(1, '#312b38');
			ctx.fillStyle = rock; ctx.fillRect(-r, -12, 2 * r, 24);
			ctx.fillStyle = 'rgba(22,16,28,.27)';
			ctx.beginPath(); ctx.moveTo(-r, 4); ctx.lineTo(6, 2); ctx.lineTo(r, -6); ctx.lineTo(r, 12); ctx.lineTo(-r, 12); ctx.fill();
			ctx.restore();
		}
		for (var back = 0; back < 5; back++) stone(cx - 58 + back * 29, baseY - 4, back + 1);
		if (f > 0.015) {
			var tongues = 5, layers = [[mix(color, '#e0381f', 0.52, 0.88), 1, 1], [mix(color, color, 0, 0.96), 0.78, 0.78], ['#ffe073', 0.54, 0.54], ['#fff5be', 0.28, 0.3]];
			if (reduced) now *= 0.22;
			layers.forEach(function (layer, depth) {
				ctx.fillStyle = layer[0];
				for (var j = 0; j < tongues; j++) {
					var at = tongues > 1 ? j / (tongues - 1) - 0.5 : 0, x = cx + at * 2 * spread * layer[1];
					var flick = 0.8 + 0.14 * Math.sin(now * (6.5 + j * 1.3) + j * 2.1 + depth) + 0.06 * Math.sin(now * (11 + j) + j);
					var hj = (height * (1 + fire.flare * 0.18)) * layer[2] * flick * (1 - Math.abs(at) * 1.15), wj = (17 + 30 * f) * layer[1] * (1 - Math.abs(at) * 0.5), sway = Math.sin(now * 2.6 + j * 1.7) * (4 + 10 * f);
					var y0 = baseY - 16 - Math.abs(at) * spread * 0.42;
					var bend = Math.sin(now * 5 + j * 2.4) * wj * 0.55, tip = x + sway - at * spread * 0.55;
					ctx.beginPath();
					ctx.moveTo(x - wj * 0.52, y0);
					ctx.bezierCurveTo(x - wj * 1.6, y0 - hj * 0.32, x + bend - wj * 0.2, y0 - hj * 0.5, tip, y0 - hj);
					ctx.bezierCurveTo(tip - bend, y0 - hj * 0.61, x + wj * 1.65, y0 - hj * 0.28, x + wj * 0.52, y0);
					ctx.quadraticCurveTo(x, y0 + 12, x - wj * 0.52, y0);
					ctx.closePath();
					ctx.fill();
				}
			});
		}
		for (var side = -1; side <= 1; side += 2) {
			ctx.save();
			ctx.translate(cx, baseY - 14);
			ctx.rotate(side * 0.19);
			var bark = ctx.createLinearGradient(0, -10, 0, 9);
			bark.addColorStop(0, mix('#ac7255', '#ffab42', lift));
			bark.addColorStop(0.4, '#824126'); bark.addColorStop(1, '#391f20');
			ctx.fillStyle = bark; rr(-56, -10, 112, 20, 8); ctx.fill();
			for (var line = 0; line < 12; line++) {
				ctx.fillStyle = line % 3 ? '#4a261e' : mix('#72392a', '#ff7519', lift);
				ctx.fillRect(-42 + hash(line + 12) * 60, -6 + hash(line + 7) * 12, 8 + hash(line) * 16, 1.5);
			}
			ctx.fillStyle = '#efac68'; circle(-side * 49, 0, 8); ctx.fill();
			ctx.strokeStyle = '#98532b'; ctx.lineWidth = 1.5;
			circle(-side * 49, 0, 5); ctx.stroke(); circle(-side * 49, 0, 2); ctx.stroke();
			ctx.restore();
		}
		for (var front = 0; front < 4; front++) stone(cx - 42 + front * 28, baseY + 5, front + 9);
		drawParts();
		var pw = Math.min(170, W - 20), px = align === 'right' ? Math.max(10, cx - 96 - pw) : Math.min(W - pw - 10, cx + 96);
		plate(px, H - 14, pw, st.lit ? [clock(st.burning) + (st.best > st.burning + 1 ? '   \u2605 ' + clock(st.best) : '')] : st.best ? ['\u2605 ' + clock(st.best)] : [], f, mix('#ffd166', HOT, f));
	};
	SUMMARY.campfire = function () { var st = game.state; return 'Chat Campfire: ' + Hype.STAGES[st.stage] + (st.lit ? ', burning for ' + clock(st.burning) : ''); };

	// ---- Clock: ticks on real time, so a hidden browser source keeps the game honest ----
	var wall = performance.now() / 1000;
	function advance() {
		var now = performance.now() / 1000, gap = Math.min(30, Math.max(0, now - wall)), left = gap;
		wall = now;
		while (left > 0.0001) { var step = Math.min(0.1, left); game.tick(step); left -= step; }
		return Math.min(gap, 0.1);
	}
	function drawSkin(dt) {
		var n, f, g, want = Math.round(clamp(view.w * view.h / 30000, 8, 30));
		if (!driftSprite) {
			driftSprite = document.createElement('canvas'); driftSprite.width = driftSprite.height = 64; g = driftSprite.getContext('2d');
			g.font = '44px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(skin[0], 32, 35);
		}
		while (drift.length < want) drift.push({ x: view.x + Math.random() * view.w, y: view.y + Math.random() * view.h, s: 9 + Math.random() * 13, v: 20 + Math.random() * 34, p: Math.random() * 6.28 });
		if (drift.length > want) drift.length = want;
		for (n = 0; n < drift.length; n++) {
			f = drift[n]; f.p += dt * 1.4; f.x += skin[2] * f.v * 2.2 * dt; f.y += skin[3] * f.v * dt;
			// Anything that leaves the game's area comes back in on the other side.
			if (f.y > view.y + view.h + 24) { f.y = view.y - 24; f.x = view.x + Math.random() * view.w; }
			else if (f.y < view.y - 24) { f.y = view.y + view.h + 24; f.x = view.x + Math.random() * view.w; }
			if (f.x > view.x + view.w + 24) { f.x = view.x - 24; f.y = view.y + Math.random() * view.h * 0.6; }
			ctx.save(); ctx.globalAlpha = 0.85;
			ctx.translate(f.x + (skin[2] ? 0 : Math.sin(f.p) * 14), f.y + (skin[2] ? Math.sin(f.p * 1.7) * 16 : 0));
			if (skin[2]) ctx.scale(1, 0.7 + Math.abs(Math.sin(f.p * 6)) * 0.45); else ctx.rotate(Math.sin(f.p * 0.8) * 0.5);
			ctx.drawImage(driftSprite, -f.s, -f.s, f.s * 2, f.s * 2); ctx.restore();
		}
	}
	function frame() {
		var dt = advance(), now = performance.now() / 1000;
		if (dt > 0) stepParts(dt);
		ctx.setTransform(dpr * scale, 0, 0, dpr * scale, -view.x * dpr * scale, -view.y * dpr * scale);
		ctx.clearRect(view.x, view.y, view.w, view.h);
		RENDER[mode](dt, now);
		if (skin && !paperPanel) drawSkin(dt);
		drawBanner(now);
		requestAnimationFrame(frame);
	}
	setInterval(function () { advance(); summary.textContent = SUMMARY[mode](); }, 1000);
	requestAnimationFrame(frame);

	// ---- Chat in ----
	function receive(payload) {
		advance();
		var batch = Array.isArray(payload) ? payload.slice(0, 100) : [payload];
		batch.forEach(function (m) {
			if (m && m.content) m = m.content;
			if (!m || typeof m !== 'object') return;
			// Captions are the host's own speech shown as text. They are not chat activity.
			if (m.type === 'captions') return;
			var type = String(m.type || '').toLowerCase();
			if ((only.length && only.indexOf(type) < 0) || hide.indexOf(type) >= 0) return;
			if (membersOnly && !m.membership && !m.hasDonation && type !== 'demo') return;
			var copy = Object.assign({}, m);
			/* Preserve the chatmessage format: textonly=true is literal text, without HTML parsing/filtering; false/missing permits HTML checked at its ingress boundary. */
			if (typeof copy.chatmessage === 'string' && copy.chatmessage.length <= 2000 && !copy.textonly) {
				var t = document.createElement('template');
				t.innerHTML = copy.chatmessage;
				// Emote-only chat still counts. Unlabelled images get a non-word marker.
				Array.prototype.forEach.call(t.content.querySelectorAll('img'), function (img) {
					var label = img.getAttribute('alt') || img.getAttribute('title') || '\uFFFC';
					img.parentNode.replaceChild(document.createTextNode(' ' + label + ' '), img);
				});
				copy.chatmessage = t.content.textContent || '';
			}
			game.input(copy);
		});
	}
	if (demo) {
		// Simulated chat only: calm chatter with a burst of excitement every so often.
		var n = 0, names = ['Nova', 'Milo', 'Juniper', 'River', 'Ava', 'CosmicCat', 'Pixel', 'Sunny', 'Echo', 'Tango', 'Wren', 'Zed'], tags = ['', '_tv', '99', '_xo', 'HD'];
		var calm = ['hello!', 'nice stream', 'what game is this?', 'lol', 'good one', 'first time here', 'that was close'], hot = ['LETS GO', 'hype hype hype', 'no way!!', 'HYPE', 'what a play', 'hype train'];
		(function next() {
			var cycle = (performance.now() / 1000) % 24, burst = cycle > 8 && cycle < 16;
			n++;
			receive({ id: 'demo-' + n, type: 'demo', chatname: names[n % names.length] + tags[Math.floor(n / names.length) % tags.length], chatmessage: (burst ? hot : calm)[Math.floor(Math.random() * (burst ? hot : calm).length)], /* textonly=true declares a literal chatmessage string, not HTML; preserve its characters and keep display formatting out of the payload. */ textonly: true });
			setTimeout(next, burst ? rand(80, 200) : rand(800, 2600));
		})();
		return;
	}
	var session = params.get('session') || params.get('room') || params.get('s') || params.get('id');
	if (!session) return;
	if (chatRelay.enabled) {
		var endpoint = chatRelay.url, socket, retry, closed = false;
		try { var parsedUrl = new URL(endpoint); if (parsedUrl.protocol !== 'ws:' && parsedUrl.protocol !== 'wss:') throw new Error(); }
		catch (_) { return; }
		var connect = function () {
			if (closed) return;
			try { socket = new WebSocket(endpoint); }
			catch (_) { return; }
			socket.onopen = function () { socket.send(JSON.stringify({ join: session.split(',')[0], out: chatRelay.out, in: chatRelay.in })); };
			socket.onmessage = function (event) { if (typeof event.data !== 'string' || event.data.length > 256000) return; try { receive(JSON.parse(event.data)); } catch (_) {} };
			socket.onerror = function () { socket.close(); };
			socket.onclose = function () { if (!closed) { retry = setTimeout(connect, 5000); } };
		};
		window.addEventListener('beforeunload', function () { closed = true; clearTimeout(retry); if (socket) socket.close(); });
		connect();
		return;
	}
	var bridge = document.createElement('iframe');
	bridge.title = 'SSN chat connection';
	bridge.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-100px;top:-100px';
	bridge.src = 'https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&notmobile&password=' + encodeURIComponent(params.get('password') || 'false') + '&solo&view=' + encodeURIComponent(session) + '&novideo&noaudio&label=dock&cleanoutput&room=' + encodeURIComponent(session);
	window.addEventListener('message', function (event) { if (event.source !== bridge.contentWindow) return; var data = event.data && event.data.dataReceived; if (data && data.overlayNinja) receive(data.overlayNinja); });
	document.body.appendChild(bridge);
})();
