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
	function board(title, height, colors, family) {
		var st = K.stage({
			place: function (ww, wh) {
				var fit = K.fit({ W: ww, H: wh }, 720, height, 'center', Math.min(ww, wh) * 0.025);
				var scale = Math.min(fit.s, ww / 720, wh / height),
					w = 720 * scale,
					h = height * scale;
				return { x: K.clamp(fit.x, 0, ww - w), y: K.clamp(fit.y, 0, wh - h), w: w, h: h, s: scale };
			}
		});
		var status = document.getElementById('game-status');
		return {
			start: function (counter) {
				var g = K.begin(st);
				panel(g, 3, 3, 714, height - 6, 22, colors[0], colors[1]);
				label(g, title, 28, 39, 35, colors[2], 'left', 470, family);
				label(g, counter, 690, 40, 21, colors[2], 'right', 195);
				return g;
			},
			prompt: function (g, text, detail) {
				var fit = st.box.s / K.scale;
				label(g, text, 360, height - (detail ? 56 : 39), K.clamp(15 / fit, 29, 36), colors[2], 'center', 658);
				if (detail) label(g, detail, 360, height - 24, K.clamp(12 / fit, 21, 28), colors[3], 'center', 662);
				var message = text + (detail ? '. ' + detail : '');
				if (status.textContent !== message) status.textContent = message;
			}
		};
	}
	// A viewer can change their lane until voting closes. Ignore ordinary chat and repeated votes.
	function ballot(count) {
		var choices = new Map(),
			totals = Array(count).fill(0);
		return {
			totals: totals,
			vote: function (msg) {
				var match = /^(?:!vote\s+)?([1-9])$/.exec(msg.lower);
				if (!match || msg.private || msg.event) return false;
				var n = Number(match[1]) - 1,
					key = msg.player.key,
					old = choices.get(key);
				if (n >= count || old === n || (old === undefined && choices.size >= 5000)) return false;
				if (old !== undefined) totals[old]--;
				choices.set(key, n);
				totals[n]++;
				return true;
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
