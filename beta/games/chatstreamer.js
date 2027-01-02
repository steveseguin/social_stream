/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		round = 0,
		chat = 0,
		host = 0,
		pick = -1,
		accepting = false,
		current;
	var ui = window.SSNGroupQuiz(function (q, winner, totals) {
		if (winner < 0) {
			ui.get('result').textContent = 'No chat votes. New question for this round.';
			round--;
			ui.hold(3000, start);
			return;
		}
		ui.reveal(winner, totals);
		if (winner === q.correct) chat++;
		if (pick === q.correct) host++;
		ui.get('sample').textContent =
			'Streamer picked ' + q.choices[pick] + (pick === q.correct ? ' · Correct' : ' · Miss');
		ui.get('score').textContent = 'Chat ' + chat + '  /  Streamer ' + host;
		if (round === 5) {
			ui.get('comparison').textContent =
				(chat === host ? 'Match tied' : chat > host ? 'Chat wins!' : 'Streamer wins!') +
				'  ·  ' +
				chat +
				' to ' +
				host;
			ui.hold(9000, newMatch);
		} else ui.hold(5500, start);
	});
	function newMatch() {
		round = 0;
		chat = 0;
		host = 0;
		ui.get('score').textContent = 'Chat 0  /  Streamer 0';
		start();
	}
	function lock(i) {
		if (!accepting || i < 0 || i >= current.choices.length) return;
		accepting = false;
		pick = i;
		ui.open();
	}
	function start() {
		round++;
		pick = -1;
		accepting = true;
		current = window.SSNChatBrainQuestion();
		ui.show(current);
		ui.get('comparison').textContent = 'Round ' + round + ' of 5';
		ui.get('result').textContent = 'Streamer is choosing…';
		if (K.demo)
			ui.hold(2200, function () {
				lock(Math.random() < 0.55 ? current.correct : Math.floor(Math.random() * current.choices.length));
			});
	}
	window.addEventListener('keydown', function (event) {
		if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
		var i = ['a', 'b', 'c', 'd'].indexOf(event.key.toLowerCase());
		if (accepting && i >= 0 && i < current.choices.length) {
			event.preventDefault();
			lock(i);
		}
	});
	// OBS Interact delivers keys to this display. Chat messages cannot lock a host answer.
	newMatch();
})();
