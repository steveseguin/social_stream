/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// A fitted canvas with a live status for chat games that have a title and a changing play prompt.
(function () {
	'use strict';
	var K = window.SSNArcade;
	function panel(g, x, y, w, h, r, fill, edge) {
		K.rr(g, x, y, w, h, r);
		g.fillStyle = fill;
		g.fill();
		if (edge) {
			g.strokeStyle = edge;
			g.lineWidth = 2;
			g.stroke();
		}
	}
	function oval(g, x, y, rx, ry, color) {
		g.beginPath();
		g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
		g.fillStyle = color;
		g.fill();
	}
	function label(g, text, x, y, size, color, align, width, family) {
		g.font = 'bold ' + size + 'px ' + (family || 'system-ui, sans-serif');
		g.fillStyle = color;
		g.textAlign = align || 'left';
		g.textBaseline = 'middle';
		if (width) g.fillText(String(text), x, y, width);
		else g.fillText(String(text), x, y);
	}
	function board(title, height, colors, family, portraitSize) {
		var designWidth = 720, designHeight = height, portrait = false;
		var st = K.stage({
			place: function (ww, wh) {
				portrait = !!portraitSize && wh > ww * 1.12;
				designWidth = portrait ? portraitSize.w : 720;
				designHeight = portrait ? portraitSize.h : height;
				var fit = K.fit({ W: ww, H: wh }, designWidth, designHeight, 'center', Math.min(ww, wh) * 0.025);
				var scale = Math.min(fit.s, ww / designWidth, wh / designHeight),
					w = designWidth * scale,
					h = designHeight * scale;
				return { x: K.clamp(fit.x, 0, ww - w), y: K.clamp(fit.y, 0, wh - h), w: w, h: h, s: scale };
			}
		});
		var status = document.getElementById('game-status');
		return {
			portrait: function () { return portrait; },
			start: function (counter) {
				var g = K.begin(st);
				panel(g, 3, 3, designWidth - 6, designHeight - 6, 22, colors[0], colors[1]);
				label(g, title, 28, 39, 35, colors[2], 'left', portrait ? 315 : 470, family);
				label(g, counter, designWidth - 30, 40, 21, colors[2], 'right', portrait ? 120 : 195);
				return g;
			},
			prompt: function (g, text, detail) {
				var fit = st.box.s / K.scale;
				label(g, text, designWidth / 2, designHeight - (detail ? 56 : 39), K.clamp(15 / fit, 29, 36), colors[2], 'center', designWidth - 62);
				if (detail) label(g, detail, designWidth / 2, designHeight - 24, K.clamp(12 / fit, 21, 28), colors[3], 'center', designWidth - 58);
				var message = text;
				if (detail) message += (/[.!?]$/.test(text) ? ' ' : '. ') + detail;
				if (status.textContent !== message) status.textContent = message;
			}
		};
	}
	// A viewer can change their lane until voting closes. Ignore ordinary chat and repeated votes.
	function ballot(count, maxVoters) {
		var choices = new Map(),
			totals = Array(count).fill(0);
		if (maxVoters === undefined) maxVoters = 5000;
		function cast(msg, n) {
			if (msg.private || msg.event || !Number.isInteger(n) || n < 0 || n >= count) return false;
			var key = msg.voterKey || msg.player.key, old = choices.get(key);
			if (old === n || (old === undefined && choices.size >= maxVoters)) return false;
			if (old !== undefined) totals[old]--;
			choices.set(key, n);
			totals[n]++;
			return true;
		}
		return {
			totals: totals,
			cast: cast,
			vote: function (msg) {
				var match = /^(?:!vote\s+)?([1-9])$/.exec(msg.lower);
				return !!match && cast(msg, Number(match[1]) - 1);
			},
			result: function () {
				var max = Math.max.apply(null, totals),
					tied = [];
				if (!max) return -1;
				totals.forEach(function (n, i) {
					if (n === max) tied.push(i);
				});
				return K.pick(tied);
			},
			clear: function () {
				choices.clear();
				totals.fill(0);
			}
		};
	}
	window.SSNArcadeDisplay = { board: board, panel: panel, oval: oval, label: label, ballot: ballot };
})();
