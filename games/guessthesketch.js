/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade, W = 344, H = 300, bag = [], previous, picture, lines, distance;
	var age = 0, finish = 0, winner = '', answered = false, page = 0;
	var duration = K.num('drawtime', K.demo ? 9 : 20, 5, 90);
	var st = K.stage({ place: function (ww, wh) {
		var margin = Math.min(ww, wh) * 0.018, align = K.align || 'bottom-right';
		var scale = Math.min(ww * (wh > ww ? 0.66 : 0.33) / W, wh * 0.43 / H) * K.scale;
		scale = Math.min(scale, (ww - margin * 2) / W, (wh - margin * 2) / H);
		var w = W * scale, h = H * scale;
		return { x: align.indexOf('left') >= 0 ? margin : ww - w - margin, y: align.indexOf('top') >= 0 ? margin : wh - h - margin, w: w, h: h, s: scale };
	} });
	var status = document.getElementById('sketch-status'), finishedFrame = false;
	st.onresize = function () { finishedFrame = false; };
	function normalize(text) {
		return text.toLowerCase().replace(/^!guess\s+/, '').replace(/^(?:a|an|the)\s+/, '').replace(/[-\s]+/g, ' ').replace(/[.!?]+$/, '').trim();
	}
	function newPage() {
		if (!bag.length) {
			bag = window.SSNSketches.slice();
			for (var i = bag.length - 1; i > 0; i--) {
				var j = Math.floor(Math.random() * (i + 1)), item = bag[i]; bag[i] = bag[j]; bag[j] = item;
			}
			if (bag.length > 1 && bag[bag.length - 1] === previous) bag.unshift(bag.pop());
		}
		picture = bag.pop(); previous = picture; distance = 0; page++;
		lines = picture.strokes.map(function (stroke) {
			var accent = stroke.charAt(0) === '*', path = accent ? stroke.slice(1) : stroke;
			var guide = document.createElementNS('http://www.w3.org/2000/svg', 'path');
			guide.setAttribute('d', path);
			var length = guide.getTotalLength(), start = distance;
			distance += length + 9;
			return { path: new Path2D(path), guide: guide, accent: accent, start: start, length: length };
		});
		age = 0; finish = 0; winner = ''; answered = false; finishedFrame = false;
		status.textContent = 'New sketch. Type your guess in chat.';
	}
	function reveal(name) {
		if (window.SSNSound) SSNSound.cue(name ? "answer" : "reveal");
		answered = true; winner = name; finish = 0;
		status.textContent = picture.name + (name ? ', solved by ' + name : '') + '.';
	}
	K.onChat(function (msg) {
		if (answered || msg.private || msg.event || !msg.text || msg.text.length > 80) return;
		if (picture.answers.indexOf(normalize(msg.text)) >= 0) reveal(msg.player.name);
	});
	function update(dt) {
		if (answered) { finish += dt; if (finish >= 6) newPage(); return; }
		age += dt;
		if (K.demo && age >= duration * 0.88) K.say(K.names[page % K.names.length], picture.answers[0]);
		else if (age >= duration + 12) reveal('');
	}
	function card(g, x, y, w, h, r, color) {
		K.rr(g, x, y, w, h, r); g.fillStyle = color; g.fill();
	}
	function paperArt() {
		var k = st.k;
		return K.sprite('sketch-pad:' + Math.round(k * 1000), W * k, H * k, function (g) {
			g.scale(k, k);
			card(g, 8, 17, 328, 278, 12, '#315a58'); card(g, 10, 14, 324, 276, 10, '#b19b78');
			card(g, 10, 10, 324, 276, 9, '#e3d9c3'); card(g, 9, 7, 324, 275, 9, '#faf2dc');
			g.save(); K.rr(g, 10, 7, 322, 274, 9); g.clip();
			var wash = g.createLinearGradient(0, 10, W, H);
			wash.addColorStop(0, '#fff9e9'); wash.addColorStop(0.63, '#faf1d9'); wash.addColorStop(1, '#ecdcbd');
			g.fillStyle = wash; g.fillRect(8, 7, 326, 277);
			for (var i = 0; i < 1300; i++) {
				g.fillStyle = i % 3 ? 'rgba(97,72,41,.06)' : 'rgba(255,255,255,.55)';
				g.fillRect(10 + K.hash('paperx'+i)*323, 7 + K.hash('papery'+i)*276, 1.2, 0.8);
			}
			for (var y = 58; y < 234; y += 13) {
				for (var x = 37; x < 321; x += 13) {
					g.fillStyle = '#d9ccaf'; g.fillRect(x, y, 1.15, 1.15);
				}
			}
			g.restore();
			for (var n = 0; n < 9; n++) {
				var px = 36 + n * 34;
				g.fillStyle = '#9c896b'; g.beginPath(); g.ellipse(px, 15, 3.5, 3.9, 0, 0, 7); g.fill();
				g.lineCap = 'round'; g.beginPath(); g.moveTo(px, 15); g.bezierCurveTo(px + 3, -1, px - 6, -1, px - 7, 7);
				g.strokeStyle = '#454b43'; g.lineWidth = 3.3; g.stroke();
			}
			g.fillStyle = '#214f52'; g.font = 'bold 19px Georgia, serif'; g.fillText('Guess the Sketch', 29, 44);
			g.fillStyle = '#a89879'; g.fillRect(29, 53, 284, 1); g.fillRect(29, 231, 284, 1);
		});
	}
	function pencil(g, x, y) {
		g.save(); g.translate(x, y); g.rotate(0.58);
		card(g, -2.5, -22, 5, 17, 1, '#bb653e'); g.fillStyle = '#e6ba83';
		g.beginPath(); g.moveTo(-2.5,-5); g.lineTo(2.5,-5); g.lineTo(0,0); g.fill();
		g.fillStyle = '#303a3d'; g.fillRect(-0.65,-1.7,1.3,1.7); g.restore();
	}
	function draw() {
		if (finishedFrame) return;
		var g = K.begin(st), progress = answered ? 1 : K.clamp(age / duration, 0, 1);
		g.drawImage(paperArt(), 0, 0, W, H);
		g.fillStyle = '#75654e'; g.textAlign = 'right'; g.font = '13px Georgia, serif';
		g.fillText(('0' + page).slice(-2), 311, 43); g.textAlign = 'left';
		g.save(); g.translate(54, 57); g.scale(1.17, 1.17); g.lineJoin = 'round'; g.lineCap = 'round';
		var tip;
		lines.forEach(function (line) {
			var drawn = distance * progress - line.start;
			if (drawn <= 0) return;
			g.strokeStyle = line.accent ? '#b65a3c' : '#2d4144'; g.lineWidth = line.accent ? 2.15 : 2.7;
			if (drawn < line.length) { g.setLineDash([drawn, line.length + 1]); tip = line.guide.getPointAtLength(drawn); }
			else g.setLineDash([]);
			g.stroke(line.path);
		});
		g.setLineDash([]); if (tip && !K.calm) pencil(g, tip.x, tip.y); g.restore();
		if (answered) {
			g.fillStyle = '#244c4c'; g.font = 'bold 18px Georgia, serif'; g.fillText(picture.name, 29, 253);
			g.fillStyle = '#956044'; g.font = 'italic 15px Georgia, serif';
			g.fillText(winner ? 'Solved by ' + K.short(winner, 25) : 'Time is up', 29, 273, 282);
			finishedFrame = true;
		} else {
			g.fillStyle = '#4c554d'; g.font = '16px Georgia, serif'; g.fillText('Type your guess in chat', 29, 263);
			card(g, 271, 252, 42, 4, 2, '#d2c5a9');
			card(g, 271, 252, Math.max(3, 42 * (1 - age / (duration + 12))), 4, 2, '#72918a');
		}
	}
	newPage(); K.loop(update, draw); K.start();
})();
