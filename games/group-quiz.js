// Shared display, anonymous vote and ten-second clock for the group quiz games.
window.SSNGroupQuiz = function (onClose, draw) {
	'use strict';
	var K = window.SSNArcade,
		letters = 'ABCD',
		get = function (id) {
			return document.getElementById(id);
		},
		make = function (tag, name) {
			var el = document.createElement(tag);
			if (name) el.className = name;
			return el;
		};
	var rows = get('answers'),
		timer = get('timer-fill'),
		quiz = get('quiz'),
		result = get('result'),
		score = get('score'),
		paper = result.parentNode,
		answerSeconds = 10,
		deliveryMs = 5000,
		question,
		ballot,
		openedAt = 0,
		deadline = 0,
		voting = false;
	var next, shownSecond, barStep, dots;
	var still = !!K.calm || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
	// The faces of the people who have voted. Their choices stay hidden until the reveal.
	var FACES = 6,
		FACE = 40,
		STEP = 27,
		DENSITY = 3;
	var foot = make('div', 'foot'),
		said = make('div', 'said'),
		crowd = make('div', 'crowd off'),
		facebox = make('div', 'facebox'),
		faces = make('canvas'),
		tally = make('span', 'tally'),
		pen = faces.getContext('2d');
	var voters = new Map(),
		shown = [],
		order = 0,
		news = false,
		newsDue = 0,
		stale = true,
		lastScore = score.textContent;
	paper.insertBefore(foot, result);
	said.appendChild(result);
	said.appendChild(get('sample'));
	foot.appendChild(said);
	facebox.appendChild(faces);
	crowd.appendChild(facebox);
	crowd.appendChild(tally);
	crowd.setAttribute('aria-hidden', 'true');
	foot.appendChild(crowd);
	faces.width = ((FACES - 1) * STEP + FACE) * DENSITY;
	faces.height = FACE * DENSITY;
	if (still) quiz.classList.add('calm');
	function restart(el, name) {
		el.classList.remove(name);
		if (still) return;
		void el.offsetWidth;
		el.classList.add(name);
	}
	function paintFaces() {
		if (!stale) return;
		stale = false;
		var list = shown.slice(-FACES),
			r = FACE / 2;
		pen.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
		pen.clearRect(0, 0, faces.width, faces.height);
		for (var i = 0; i < list.length; i++) K.face(pen, list[i], r + i * STEP, r, r);
	}
	function showCrowd(first, text) {
		var n = Math.min(FACES, shown.length),
			label = make('span');
		facebox.style.width = (n ? (n - 1) * STEP + FACE : 0) + 'px';
		tally.textContent = '';
		if (first) {
			var who = make('b');
			who.textContent = first;
			tally.appendChild(who);
		}
		label.textContent = text;
		tally.appendChild(label);
		crowd.classList.remove('off');
		stale = true;
	}
	function countCrowd() {
		news = false;
		if (voters.size) showCrowd('', voters.size + (voters.size === 1 ? ' vote' : ' votes'));
	}
	function stop() {
		voting = false;
		next = null;
		deadline = 0;
		quiz.classList.remove('collecting');
		quiz.classList.remove('urgent');
		quiz.removeAttribute('data-dots');
		get('clock').textContent = '';
		timer.style.transform = 'scaleX(0)';
	}
	function show(q) {
		stop();
		question = q;
		ballot = window.SSNArcadeDisplay.ballot(q.choices.length, Infinity);
		voters = new Map();
		shown = [];
		order = 0;
		news = false;
		stale = true;
		crowd.classList.add('off');
		quiz.classList.remove('revealed');
		get('category').textContent = q.category;
		get('question').textContent = q.prompt;
		result.textContent = '';
		get('sample').textContent = '';
		rows.textContent = '';
		q.choices.forEach(function (choice, i) {
			var row = document.createElement('li'),
				letter = document.createElement('b'),
				text = document.createElement('span');
			letter.textContent = letters[i];
			text.textContent = choice;
			row.appendChild(letter);
			row.appendChild(text);
			rows.appendChild(row);
		});
		restart(paper, 'enter');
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
		quiz.classList.toggle('urgent', seconds > 0 && seconds <= 3);
		get('clock').textContent = seconds ? seconds + 's' : 'Counting votes';
		if (still || !seconds) timer.style.transform = 'scaleX(' + seconds / answerSeconds + ')';
		// A profile photo may have finished loading since the strip was last painted.
		stale = true;
	}
	// The bar and the waiting dots move a few times a second from here. A CSS animation would have the browser
	// work on every frame, which costs the most where a browser source is drawn without a GPU.
	function setBar(ms) {
		var step = Math.ceil(ms / 80);
		if (step === barStep) return;
		barStep = step;
		timer.style.transform = 'scaleX(' + Math.min(1, (step * 80) / (answerSeconds * 1000)).toFixed(4) + ')';
	}
	function setDots(n) {
		if (n === dots) return;
		dots = n;
		quiz.setAttribute('data-dots', n);
	}
	function hint() {
		var count = question.choices.length,
			spoken = make('span', 'sr'),
			line = make('span', 'hint');
		spoken.textContent = 'Type ' + letters.slice(0, count).split('').join(', ') + ' or the answer in chat.';
		line.setAttribute('aria-hidden', 'true');
		line.appendChild(document.createTextNode('Vote in chat'));
		for (var i = 0; i < count; i++) {
			var key = make('i', 'key');
			key.textContent = letters[i];
			line.appendChild(key);
		}
		result.textContent = '';
		result.appendChild(spoken);
		result.appendChild(line);
	}
	function open() {
		voting = true;
		next = null;
		openedAt = performance.now();
		deadline = openedAt + answerSeconds * 1000 + deliveryMs;
		shownSecond = -1;
		barStep = dots = -1;
		setClock(answerSeconds);
		if (!still) setBar(answerSeconds * 1000);
		hint();
	}
	function verdict(right, note, spoken) {
		var words = make('span', 'sr'),
			stamp = make('b', 'stamp ' + (right ? 'good' : 'bad'));
		words.textContent = spoken;
		stamp.setAttribute('aria-hidden', 'true');
		stamp.textContent = right ? 'Correct!' : 'Missed it';
		result.textContent = '';
		result.appendChild(words);
		result.appendChild(stamp);
		if (note) {
			var tag = make('span', 'note');
			tag.setAttribute('aria-hidden', 'true');
			tag.textContent = note;
			result.appendChild(tag);
		}
	}
	// The reveal names the first voter with the right answer and shows who else found it.
	function credit() {
		var right = [];
		voters.forEach(function (voter) {
			if (voter.choice === question.correct) right.push(voter);
		});
		if (!right.length) return;
		right.sort(function (a, b) {
			return a.order - b.order;
		});
		shown = right.slice(0, FACES).map(function (voter) {
			return voter.player;
		});
		showCrowd(right[0].player.name, (right.length > 1 ? ' +' + (right.length - 1) : '') + ' got it');
	}
	function burst(row) {
		var box = make('div', 'burst'),
			colors = ['#2f7a4a', '#e0a93b', '#cf6538', '#1f5f8b', '#9c3b35'];
		box.setAttribute('aria-hidden', 'true');
		box.style.left = row.offsetLeft + row.offsetWidth / 2 + 'px';
		box.style.top = row.offsetTop + row.offsetHeight / 2 + 'px';
		for (var i = 0; i < 16; i++) {
			var bit = make('i'),
				angle = (i / 16) * 6.2832 + K.rand(-0.2, 0.2),
				reach = K.rand(70, 150);
			bit.style.background = colors[i % colors.length];
			bit.style.setProperty('--x', Math.round(Math.cos(angle) * reach) + 'px');
			bit.style.setProperty('--y', Math.round(Math.sin(angle) * reach * 0.7 - 20) + 'px');
			bit.style.setProperty('--r', Math.round(K.rand(-400, 400)) + 'deg');
			box.appendChild(bit);
		}
		paper.appendChild(box);
		setTimeout(function () {
			if (box.parentNode) box.parentNode.removeChild(box);
		}, 1800);
	}
	function reveal(winner, totals) {
		var sum = totals.reduce(function (a, b) {
			return a + b;
		}, 0);
		quiz.classList.add('revealed');
		rows.children[question.correct].classList.add('correct');
		countCrowd();
		if (winner < 0) {
			result.textContent = 'No votes. The answer was ' + question.choices[question.correct] + '.';
			return;
		}
		question.choices.forEach(function (choice, i) {
			var pct = Math.round((100 * totals[i]) / sum) + '%',
				row = rows.children[i];
			row.style.setProperty('--fill', (totals[i] / sum).toFixed(3));
			row.setAttribute('data-share', pct);
			row.setAttribute('aria-label', letters[i] + ', ' + choice + ', ' + pct + ' of votes');
		});
		var leaders = totals.slice().sort(function (a, b) { return b - a; });
		var tied = leaders[0] === leaders[1],
			right = winner === question.correct;
		rows.children[winner].classList.add('picked');
		if (!right) rows.children[winner].classList.add('incorrect');
		verdict(
			right,
			tied ? 'Tie-break' : leaders[1] > 0 && leaders[0] - leaders[1] === 1 ? 'One vote decided it' : '',
			(tied ? 'Tie-break' : 'Chat chose') +
				': ' +
				question.choices[winner] +
				' (' +
				rows.children[winner].getAttribute('data-share') +
				'). ' +
				(right ? 'Correct!' : 'The answer was ' + question.choices[question.correct] + '.')
		);
		credit();
		if (right && !still) burst(rows.children[winner]);
	}
	function hold(ms, fn) {
		stop();
		deadline = performance.now() + ms;
		next = fn;
	}
	K.onChat(function (msg) {
		if (!voting || msg.receivedAt < openedAt || msg.receivedAt >= deadline) return;
		var choice = index(msg.text);
		if (!ballot.cast(msg, choice)) return;
		var fresh = !voters.has(msg.player.key);
		// A changed vote moves that voter to the back of the line.
		voters.set(msg.player.key, { player: msg.player, choice: choice, order: ++order });
		if (!fresh) return;
		shown.push(msg.player);
		if (shown.length > FACES * 2) shown.shift();
		news = true;
	});
	function tick() {
		if (score.textContent !== lastScore) {
			lastScore = score.textContent;
			restart(score, 'bump');
		}
		if (!deadline) return;
		var now = performance.now(),
			left = deadline - now;
		// A busy chat updates the strip of faces four times a second, not once for every vote.
		if (news && now >= newsDue) {
			newsDue = now + 250;
			countCrowd();
		}
		if (voting) {
			setClock(Math.max(0, Math.ceil((left - deliveryMs) / 1000)));
			if (!still && left > deliveryMs) setBar(left - deliveryMs);
			else if (!still) setDots(Math.floor(now / 400) % 4);
		}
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
	K.loop(tick, function () {
		paintFaces();
		if (draw) draw();
	});
	K.start();
	return { show: show, open: open, reveal: reveal, hold: hold, stop: stop, get: get };
};
