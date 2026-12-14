/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Shared turn timing and drawing tools for the illustrated voting games.
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay;
	var calm = K.calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var artRevision = 0;
	function artwork(path) {
		var image = new Image();
		image.onload = function () {
			artRevision++;
		};
		image.src = path;
		return image;
	}
	function line(g, x, y, xx, yy, color, width) {
		g.beginPath();
		g.moveTo(x, y);
		g.lineTo(xx, yy);
		g.strokeStyle = color;
		g.lineWidth = width;
		g.stroke();
	}
	function shape(g, points, fill, stroke, width) {
		g.beginPath();
		g.moveTo(points[0], points[1]);
		for (var i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
		g.closePath();
		g.fillStyle = fill;
		g.fill();
		if (stroke) {
			g.strokeStyle = stroke;
			g.lineWidth = width || 1;
			g.stroke();
		}
	}
	function gradient(g, x, y, xx, yy, colors) {
		var grad = g.createLinearGradient(x, y, xx, yy);
		colors.forEach(function (color, i) {
			grad.addColorStop(i / (colors.length - 1), color);
		});
		return grad;
	}
	function int(low, high) {
		return low + Math.floor(Math.random() * (high - low + 1));
	}
	// Each illustration sheet holds two columns of three square prints.
	function printAtlas(path) {
		var image = artwork(path);
		return function (g, index, x, y, w, h) {
			if (!image.naturalWidth) {
				g.fillStyle = '#668c84';
				g.fillRect(x, y, w, h);
				return;
			}
			var cellW = image.naturalWidth / 2,
				cellH = image.naturalHeight / 3;
			var cropW = Math.min(cellW, (cellH * w) / h),
				cropH = Math.min(cellH, (cellW * h) / w);
			var sx = (index % 2) * cellW + (cellW - cropW) / 2;
			var sy = Math.floor(index / 2) * cellH + (cellH - cropH) / 2;
			g.drawImage(image, sx, sy, cropW, cropH, x, y, w, h);
		};
	}
	function shuffled(list) {
		var out = list.slice();
		for (var i = out.length - 1; i > 0; i--) {
			var j = int(0, i),
				temp = out[i];
			out[i] = out[j];
			out[j] = temp;
		}
		return out;
	}
	function choices(g, names, totals, colors, selected, portrait) {
		var cols = portrait && names.length === 4 ? 2 : names.length;
		var width = ((portrait ? 458 : 666) - (cols - 1) * 8) / cols;
		names.forEach(function (name, i) {
			var x = (portrait ? 21 : 27) + (width + 8) * (i % cols),
				y = portrait ? (cols === 2 ? 485 : 538) + Math.floor(i / cols) * 51 : 398,
				active = selected === i;
			D.panel(g, x, y, width, 47, 8, active ? colors[2] : colors[0], active ? colors[2] : colors[1]);
			var ink = active ? colors[0] : colors[2];
			if (width < 115 && name) {
				D.label(
					g,
					i + 1 + ' ' + name,
					x + (width - (totals[i] ? 32 : 0)) / 2,
					y + 23,
					18,
					ink,
					'center',
					width - (totals[i] ? 43 : 12)
				);
			} else if (name) {
				D.label(g, i + 1, x + 12, y + 23, 23, ink, 'left', 20);
				D.label(g, name, x + 38, y + 23, 21, ink, 'left', width - (totals[i] ? 83 : 49));
			} else D.label(g, i + 1, x + width / 2 - (totals[i] ? 16 : 0), y + 23, 27, ink, 'center', 36);
			if (totals[i]) {
				D.panel(g, x + width - 37, y + 9, 30, 28, 10, active ? colors[0] : colors[1]);
				D.label(
					g,
					totals[i],
					x + width - 22,
					y + 23,
					17,
					active ? colors[2] : colors[0],
					'center',
					25
				);
			}
		});
	}
	function sceneDescription() {
		var status = document.getElementById('game-status'),
			description = document.createElement('p');
		description.id = 'game-description';
		description.style.cssText = status.style.cssText;
		status.setAttribute('aria-describedby', description.id);
		document.body.appendChild(description);
		return function (text) {
			if (description.textContent !== text) description.textContent = text;
		};
	}
	// Reuse the moving object from the landscape scene when a portrait layout repositions its controls or legend.
	function sceneCrop(paint, source, target) {
		var layer, context;
		return function (g, state, turn) {
			if (!layer) {
				layer = K.layer(720, 390, function () {});
				context = layer.getContext('2d');
			}
			context.clearRect(0, 0, 720, 390);
			paint(context, state, turn);
			g.drawImage(
				layer,
				source[0],
				source[1],
				source[2],
				source[3],
				target[0],
				target[1],
				target[2],
				target[3]
			);
		};
	}
	function play(spec) {
		var board = D.board(
			spec.title,
			532,
			spec.colors,
			spec.font || 'Georgia, serif',
			spec.paintNarrow ? { w: 500, h: 675 } : null
		);
		var canvas = document.querySelector('body > canvas');
		var dirty = true,
			lastWidth,
			lastHeight,
			lastSecond,
			lastArt;
		function needsPaint() {
			dirty = true;
		}
		document.addEventListener('visibilitychange', needsPaint);
		window.addEventListener('resize', needsPaint);
		window.addEventListener('pageshow', needsPaint);
		var describe = sceneDescription();
		var votes = D.ballot(spec.count),
			duration = K.num('turn', K.demo ? 3.5 : 9, 3, 45);
		var round = 0,
			state,
			outcome,
			phase,
			remaining,
			selected,
			elapsed,
			clock = 0,
			supporters = new Map();
		function clearTurn() {
			dirty = true;
			votes.clear();
			phase = 'ready';
			selected = -1;
			outcome = null;
			elapsed = 0;
			remaining = duration;
			describe(spec.describe(state));
		}
		function nextRound() {
			round++;
			state = spec.make(round);
			supporters.clear();
			clearTurn();
		}
		K.onChat(function (msg) {
			if (phase === 'reveal' || msg.private || msg.event) return;
			if (spec.command) {
				var number = spec.command(msg.lower);
				if (number) msg = { lower: String(number), player: msg.player };
			}
			if (votes.vote(msg)) {
				dirty = true;
				phase = 'voting';
				if (window.SSNSound) SSNSound.cue("round");
				if (supporters.size < 1000) supporters.set(msg.player.key, msg.player);
			}
		});
		function update(dt) {
			clock += dt;
			if (phase === 'ready') return;
			remaining -= dt;
			if (phase === 'reveal') {
				elapsed += dt;
				if (remaining > 0) return;
				if (outcome.next) nextRound();
				else {
					if (spec.after) spec.after(state, outcome);
					clearTurn();
				}
			} else if (remaining <= 0) {
				selected = votes.result();
				outcome = spec.choose(state, selected);
				describe(spec.describe(state));
				if (outcome.award)
					supporters.forEach(function (p) {
						K.award(p, 1, false);
					});
				phase = 'reveal';
				if (window.SSNSound) SSNSound.cue("reveal");
				elapsed = 0;
				remaining = outcome.seconds || 3.5;
			}
		}
		function draw() {
			// Leave a still board on the OBS canvas until something visible has changed.
			var second = Math.ceil(remaining);
			if (
				phase !== 'reveal' &&
				!(spec.idleMotion && !calm) &&
				!dirty &&
				lastArt === artRevision &&
				lastWidth === canvas.width &&
				lastHeight === canvas.height &&
				lastSecond === second
			)
				return;
			dirty = false;
			lastArt = artRevision;
			lastWidth = canvas.width;
			lastHeight = canvas.height;
			lastSecond = second;
			var g = board.start(spec.counter ? spec.counter(state, round) : 'Round ' + round);
			g.save();
			var portrait = board.portrait();
			K.rr(
				g,
				portrait ? 17 : 22,
				72,
				portrait ? 466 : 676,
				portrait ? (spec.count === 4 ? 403 : 450) : 313,
				13
			);
			g.clip();
			var view = { selected: selected, elapsed: elapsed, clock: clock, outcome: outcome };
			if (portrait) spec.paintNarrow(g, state, view);
			else spec.paint(g, state, view);
			g.restore();
			var labels = spec.labels(state);
			choices(g, labels, votes.totals, spec.colors, selected, portrait);
			var prompt = outcome ? [outcome.title, outcome.detail] : spec.prompt(state);
			var detail = prompt[1] + (phase === 'voting' ? '  /  ' + Math.ceil(remaining) + 's' : '');
			board.prompt(g, prompt[0], detail);
		}
		nextRound();
		if (K.demo)
			K.every(
				function () {
					if (phase !== 'reveal') K.say(K.pick(K.names), String(spec.demo(state) + 1));
				},
				600,
				1050
			);
		K.loop(update, draw);
		K.start();
	}
	window.SSNTabletop = {
		calm: calm,
		artwork: artwork,
		line: line,
		shape: shape,
		gradient: gradient,
		int: int,
		shuffled: shuffled,
		printAtlas: printAtlas,
		sceneDescription: sceneDescription,
		sceneCrop: sceneCrop,
		play: play
	};
})();
