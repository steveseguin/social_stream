// Shared display, anonymous vote and ten-second clock for the group quiz games.
window.SSNGroupQuiz = function (onClose, draw) {
	'use strict';
	var K = window.SSNArcade,
		letters = 'ABCD',
		get = function (id) {
			return document.getElementById(id);
		};
	var rows = get('answers'),
		timer = get('timer-fill'),
		quiz = get('quiz'),
		answerSeconds = 10,
		deliveryMs = 5000,
		question,
		ballot,
		openedAt = 0,
		deadline = 0,
		voting = false;
	var next, shownSecond;
	function stop() {
		voting = false;
		next = null;
		deadline = 0;
		quiz.classList.remove('collecting');
		get('clock').textContent = '';
		timer.style.transform = 'scaleX(0)';
	}
	function show(q) {
		stop();
		question = q;
		ballot = window.SSNArcadeDisplay.ballot(q.choices.length, Infinity);
		get('category').textContent = q.category;
		get('question').textContent = q.prompt;
		get('result').textContent = '';
		get('sample').textContent = '';
		rows.textContent = '';
		q.choices.forEach(function (choice, i) {
			var row = document.createElement('li'),
				letter = document.createElement('b');
			letter.textContent = letters[i];
			row.appendChild(letter);
			row.appendChild(document.createTextNode(choice));
			rows.appendChild(row);
		});
	}
	function index(text) {
		var key = text
			.trim()
			.toLowerCase()
			.replace(/[.!?]+$/, '');
		if (!key) return -1;
		for (var i = 0; i < question.choices.length; i++) {
			var choice = question.choices[i].toLowerCase();
			if (key === choice || (choice === 'true' && key === 't') || (choice === 'false' && key === 'f'))
				return i;
		}
		return key.length === 1 ? letters.slice(0, question.choices.length).indexOf(key.toUpperCase()) : -1;
	}
	function setClock(seconds) {
		if (shownSecond === seconds) return;
		shownSecond = seconds;
		if (seconds === 0) quiz.classList.add('collecting');
		get('clock').textContent = seconds ? seconds + 's' : 'Waiting for chat votes...';
		timer.style.transform = 'scaleX(' + seconds / answerSeconds + ')';
	}
	function open() {
		voting = true;
		next = null;
		openedAt = performance.now();
		deadline = openedAt + answerSeconds * 1000 + deliveryMs;
		shownSecond = -1;
		setClock(answerSeconds);
		get('result').textContent =
			'Type ' + letters.slice(0, question.choices.length).split('').join(', ') + ' or the answer in chat.';
	}
	function reveal(winner, totals) {
		var sum = totals.reduce(function (a, b) {
			return a + b;
		}, 0);
		rows.children[question.correct].classList.add('correct');
		if (winner < 0) {
			get('result').textContent = 'No votes. The answer was ' + question.choices[question.correct] + '.';
			return;
		}
		question.choices.forEach(function (choice, i) {
			var pct = Math.round((100 * totals[i]) / sum) + '%',
				row = rows.children[i];
			row.setAttribute('data-share', pct);
			row.setAttribute('aria-label', letters[i] + ', ' + choice + ', ' + pct + ' of votes');
		});
		var leaders = totals.slice().sort(function (a, b) { return b - a; });
		var tied = leaders[0] === leaders[1];
		var decision =
			(tied ? 'Tie-break' : 'Chat chose') +
			' · ' +
			question.choices[winner] +
			' (' +
			rows.children[winner].dataset.share +
			'). ';
		if (winner !== question.correct) rows.children[winner].classList.add('incorrect');
		get('result').textContent =
			decision +
			(winner === question.correct
				? 'Correct!'
				: 'The answer was ' + question.choices[question.correct] + '.');
		if (leaders[1] > 0 && leaders[0] - leaders[1] === 1)
			get('result').textContent += ' One vote decided it.';
	}
	function hold(ms, fn) {
		stop();
		deadline = performance.now() + ms;
		next = fn;
	}
	K.onChat(function (msg) {
		if (voting && msg.receivedAt >= openedAt && msg.receivedAt < deadline) ballot.cast(msg, index(msg.text));
	});
	function tick() {
		if (!deadline) return;
		var left = deadline - performance.now();
		if (voting) setClock(Math.max(0, Math.ceil((left - deliveryMs) / 1000)));
		if (left > 0 || (voting && K.hasQueuedChatBefore(deadline))) return;
		var action = next,
			wasVoting = voting;
		stop();
		if (wasVoting) onClose(question, ballot.result(), ballot.totals.slice());
		else if (action) action();
	}
	if (K.demo)
		K.every(
			function () {
				if (voting)
					K.say(
						K.pick(K.names),
						Math.random() < 0.48 ? question.choices[question.correct] : K.pick(question.choices)
					);
			},
			320,
			760
		);
	window.SSNFitCard(get('quiz'), K.params);
	K.loop(tick, draw);
	K.start();
	return { show: show, open: open, reveal: reveal, hold: hold, stop: stop, get: get };
};
