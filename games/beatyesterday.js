/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		p = K.params,
		session = p.get('session') || p.get('room') || p.get('s') || p.get('id') || 'local';
	var store = window.SSNDailyScore(session, K.demo),
		state,
		day,
		mode = 'loading',
		generation = 0;
	function puzzle(date, n) {
		// Local calendar days choose new values. Every day uses the same five rules and number ranges.
		var parts = date.split('-').map(Number),
			ordinal = Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
		var a = 3 + ((ordinal + 3 * n) % 9),
			b = 2 + ((Math.floor(ordinal / 9) + ordinal + n) % 5);
		var prompt, value, category, choices;
		switch (n) {
			case 0:
				category = 'Number pattern';
				prompt = [a, a + b, a + 2 * b, a + 3 * b, '?'].join('   ·   ');
				value = a + 4 * b;
				break;
			case 1:
				category = 'Mental math';
				prompt = 'A pack holds ' + a + ' cards. How many cards are in ' + b + ' packs?';
				value = a * b;
				break;
			case 2:
				category = 'Time';
				prompt =
					'A clock reads ' + a + ':50. How many minutes until ' + ((a % 12) + 1) + ':' + (10 + b) + '?';
				value = 20 + b;
				break;
			case 3:
				category = 'Working backwards';
				prompt = 'I double a number and add ' + b + '. I get ' + (a * 2 + b) + '. What was my number?';
				value = a;
				break;
			default:
				category = 'Mental rotation';
				choices = ['North', 'East', 'South', 'West'];
				var start = ordinal % 4, facing = start, turns = [];
				for (var t = 0; t < 3; t++) {
					var right = (Math.floor(ordinal / 4) >> t) & 1;
					turns.push(right ? 'right' : 'left');
					facing = (facing + (right ? 1 : 3)) % 4;
				}
				prompt = 'Face ' + choices[start].toLowerCase() + '. Turn ' + turns.join(', then ') + '. Which way are you facing?';
				value = choices[facing];
		}
		// Shuffle the answer position independently of its value and the other rounds.
		var seed = (Math.imul(ordinal, 2654435761) ^ Math.imul(n + 1, 2246822519)) >>> 0;
		var offset = (seed >>> 22) % 4;
		if (!choices) choices = [0, 1, 2, 3].map(function (i) {
			return String(value + i - offset);
		});
		for (var i = 3; i > 0; i--) {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			var j = Math.floor((seed / 4294967296) * (i + 1)),
				temp = choices[j];
			choices[j] = choices[i];
			choices[i] = temp;
		}
		return { category: category, prompt: prompt, choices: choices, correct: choices.indexOf(String(value)) };
	}
	function total() {
		return state.marks.filter(Boolean).length;
	}
	function scores() {
		ui.get('score').textContent = 'Today ' + total() + ' / 5';
		ui.get('comparison').textContent =
			state.yesterday === null
				? "Finish all five to set tomorrow's score."
				: 'Yesterday' + (K.demo ? ' (demo)' : '') + ' ' + state.yesterday + ' / 5';
	}
	function lobby() {
		mode = 'ready';
		ui.show({ category: 'Daily five', prompt: "Ready for today's five?", choices: [] });
		scores();
		ui.get('result').textContent = state.marks.length
			? 'Type !play to resume at question ' + (state.marks.length + 1) + '.'
			: 'Type !play to start.';
		if (K.demo) ui.hold(1200, start);
	}
	function finish() {
		mode = 'complete';
		var title = "Today's score is " + total() + ' / 5';
		if (state.yesterday !== null)
			title =
				total() > state.yesterday
					? 'Chat beat yesterday!'
					: total() === state.yesterday
						? 'Chat tied yesterday!'
						: "Yesterday's chat wins";
		ui.show({ category: 'Daily five', prompt: title, choices: [] });
		scores();
		ui.get('result').textContent = 'Five new puzzles tomorrow.';
		if (state.yesterday === null) ui.get('comparison').textContent = "Tomorrow's target · " + total() + ' / 5';
	}
	function start() {
		if (state.date !== store.dates().today) {
			load();
			return;
		}
		if (state.marks.length === 5) {
			finish();
			return;
		}
		mode = 'vote';
		var q = puzzle(state.date, state.marks.length);
		q.category = state.marks.length + 1 + ' / 5   ·   ' + q.category;
		ui.show(q);
		scores();
		ui.open();
	}
	function unavailable() {
		mode = 'unavailable';
		ui.show({ category: 'Daily five', prompt: 'Daily score unavailable', choices: [] });
		ui.get('result').textContent = 'Allow browser storage for this source and reload.';
	}
	function load(play) {
		var current = ++generation;
		mode = 'loading';
		ui.stop();
		day = store.dates().today;
		store.update().then(function (record) {
			if (current !== generation) return;
			state = record;
			if (state.marks.length === 5) finish();
			else if (play === true) start();
			else lobby();
		}, unavailable);
	}
	var ui = window.SSNGroupQuiz(function (q, winner, totals) {
		if (state.date !== store.dates().today) {
			load();
			return;
		}
		if (winner < 0) {
			lobby();
			return;
		}
		mode = 'saving';
		var index = state.marks.length,
			current = generation,
			right = winner === q.correct;
		store.update(state.date, index, right).then(function (record) {
			if (current !== generation) return;
			state = record;
			if (record.date !== day) {
				load();
				return;
			}
			if (record.marks.length !== index + 1 || record.marks[index] !== right) {
				if (record.marks.length === 5) finish();
				else lobby();
				return;
			}
			ui.reveal(winner, totals);
			scores();
			mode = 'reveal';
			ui.hold(5000, start);
		}, unavailable);
	});
	K.onChat(function (msg) {
		if (mode === 'ready' && !msg.private && !msg.event && msg.lower === '!play') load(true);
	});
	load();
	setInterval(function () {
		if (store.dates().today !== day) load();
	}, 1000);
})();
