/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade, game = new Chess();
	var byId = function (id) { return document.getElementById(id); };
	var view = window.SSNChessBoard(byId('board'), game);
	var moves, ballot, votesChanged, phase, openedAt, deadline, previous, pair = '', moveNumber = 0;
	var seconds = K.num('turn', 15, 5, 90);

	function renderVotes() {
		votesChanged = false;
		var list = byId('votes');
		list.textContent = '';
		moves.map(function (move, i) { return { san: move.san, count: ballot.totals[i] }; })
			.filter(function (entry) { return entry.count > 0; })
			.sort(function (a, b) { return b.count - a.count; })
			.slice(0, 4).forEach(function (entry) {
				var row = document.createElement('li'), count = document.createElement('b');
				row.textContent = entry.san;
				count.textContent = entry.count;
				row.appendChild(count);
				list.appendChild(row);
			});
	}
	function beginTurn() {
		moves = game.moves({ verbose: true });
		ballot = window.SSNArcadeDisplay.ballot(moves.length, Infinity);
		phase = 'vote';
		openedAt = performance.now();
		deadline = 0; // The first legal vote starts the clock.
		byId('turn').textContent = game.in_check() ? 'White in check' : 'White to move';
		var example = moves.find(function (m) { return m.san === 'e4'; }) || moves[0];
		byId('hint').textContent = 'Vote a move, e.g. ' + example.san + ' or ' + example.from + example.to + (example.promotion || '') + '.';
		byId('clock').textContent = seconds + 's';
		renderVotes();
	}
	K.onChat(function (msg) {
		if (phase !== 'vote' || msg.receivedAt < openedAt || (deadline && msg.receivedAt >= deadline)) return;
		if (ballot.cast(msg, view.moveIndex(msg.text, moves))) {
			if (!deadline) deadline = msg.receivedAt + seconds * 1000;
			votesChanged = true;
		}
	});
	function easyMove() {
		var options = game.moves({ verbose: true }), values = { p: 1, n: 3, b: 3, r: 5, q: 9 };
		if (Math.random() < 0.4) return K.pick(options);
		var best, bestScore = -Infinity;
		options.forEach(function (m) {
			var score = (values[m.captured] || 0) + (m.promotion === 'q' ? 8 : 0) + Math.random() * 3;
			if (m.san.indexOf('#') !== -1) score += 20;
			if (score > bestScore) { bestScore = score; best = m; }
		});
		return best;
	}
	function play(move) {
		previous = game.move(move);
		if (window.SSNSound) SSNSound.cue(game.in_checkmate() ? "champion" : previous.captured ? "capture" : "piece");
		if (previous.color === 'w') pair = (++moveNumber) + '. ' + previous.san;
		else pair += '  ' + previous.san;
		byId('last').textContent = pair;
		view.draw(previous);
		if (game.game_over()) {
			phase = 'end';
			deadline = performance.now() + 9000;
			byId('turn').textContent = game.in_checkmate() ? (game.turn() === 'b' ? 'Chat wins!' : 'Computer wins') : 'Draw';
			byId('hint').textContent = game.in_checkmate() ? 'Checkmate' : game.in_stalemate() ? 'Stalemate' : 'Drawn position';
			byId('clock').textContent = '';
		} else if (game.turn() === 'b') {
			phase = 'computer';
			deadline = performance.now() + 1800;
			byId('turn').textContent = 'Computer to move';
			byId('hint').textContent = 'Chat played ' + previous.san;
			byId('clock').textContent = '';
		} else beginTurn();
	}
	function tick() {
		var now = performance.now();
		if (votesChanged) renderVotes();
		if (!deadline) return;
		if (now < deadline) {
			if (phase === 'vote') {
				var remaining = Math.ceil((deadline - now) / 1000) + 's';
				if (byId('clock').textContent !== remaining) byId('clock').textContent = remaining;
			}
			return;
		}
		if (phase === 'vote') {
			if (K.hasQueuedChatBefore(deadline)) return;
			play(moves[ballot.result()]);
		} else if (phase === 'computer') play(easyMove());
		else {
			game.reset();
			moveNumber = 0; pair = ''; previous = null;
			byId('last').textContent = '';
			view.draw(previous); beginTurn();
		}
	}
	view.draw(previous); beginTurn();
	window.SSNFitCard(byId('match'), K.params);
	if (K.demo) K.every(function () {
		if (phase !== 'vote') return;
		var options = moves.filter(function (m) { return /^(e4|d4|Nf3|Nc3)$/.test(m.san) || m.captured; });
		K.say(K.pick(K.names), K.pick(options.length ? options : moves).san);
	}, 350, 850);
	K.loop(tick);
	K.start();
})();
