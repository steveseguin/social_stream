/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		g = new Chess(),
		id = function (key) {
			return document.getElementById(key);
		};
	var board = window.SSNChessBoard(id('board'), g),
		ctx = id('arrows').getContext('2d');
	var positions = [
		'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
		'rn1q1bnr/ppp1kB1p/3p2p1/4N3/4P3/2N5/PPPP1PPP/R1BbK2R w KQ - 1 7',
		'rnbqkbnr/ppppp2p/5p2/6p1/3PP3/8/PPP2PPP/RNBQKBNR w KQkq g6 0 3',
		'6k1/5ppp/8/8/8/8/4RPPP/6K1 w - - 0 1',
		'7k/5K2/8/8/8/8/R7/8 w - - 0 1',
		'6rk/6pp/8/4N3/8/8/8/K7 w - - 0 1',
		'7k/5K1p/6P1/8/8/8/8/8 w - - 0 1',
		'7k/5K1p/8/6B1/8/8/8/8 w - - 0 1',
		'1k6/ppp5/8/8/8/8/1P3PPP/3R2K1 w - - 0 1',
		'6k1/5ppp/8/8/8/8/2P2PPP/3Q2K1 w - - 0 1'
	];
	var colors = ['#89362c', '#155b85', '#593883'],
		letters = 'ABC',
		queue = [],
		moves,
		votes,
		phase,
		openedAt,
		until,
		choice,
		escape;
	var round = 0,
		points = 0,
		turn = K.num('turn', 15, 5, 90);
	var p = K.params,
		session = p.get('session') || p.get('room') || p.get('s') || p.get('id') || 'local';
	function bestScore(save) {
		if (K.demo) return null;
		var key = 'ssnMateInOne:' + session + ':';
		try {
			if (save) localStorage.setItem(key + points, '1');
			for (var n = 5; n >= 0; n--) if (localStorage.getItem(key + n) === '1') return n;
		} catch (_) {}
		return null;
	}
	function shuffle(a) {
		for (var i = a.length - 1; i > 0; i--) {
			var j = Math.floor(Math.random() * (i + 1)),
				tmp = a[i];
			a[i] = a[j];
			a[j] = tmp;
		}
		return a;
	}
	function center(square) {
		return [(square.charCodeAt(0) - 97) * 100 + 50, (8 - Number(square[1])) * 100 + 50];
	}
	function arrows() {
		ctx.clearRect(0, 0, 800, 800);
		moves.forEach(function (m, i) {
			var a = center(m.from),
				b = center(m.to),
				dx = b[0] - a[0],
				dy = b[1] - a[1],
				len = Math.sqrt(dx * dx + dy * dy);
			ctx.save();
			ctx.strokeStyle = colors[i];
			ctx.fillStyle = colors[i];
			ctx.translate(a[0], a[1]);
			ctx.rotate(Math.atan2(dy, dx));
			ctx.lineWidth = 10;
			ctx.beginPath();
			ctx.moveTo(21, 0);
			ctx.lineTo(len - 27, 0);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(len - 9, 0);
			ctx.lineTo(len - 32, -13);
			ctx.lineTo(len - 32, 13);
			ctx.closePath();
			ctx.fill();
			ctx.restore();
		});
		moves.forEach(function (m, i) {
			var b = center(m.to),
				x = b[0] + 28,
				y = b[1] - 28;
			ctx.fillStyle = colors[i];
			ctx.beginPath();
			ctx.arc(x, y, 19, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = '#fff';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.font = 'bold 26px system-ui';
			ctx.fillText(letters[i], x, y);
		});
	}
	function score() {
		id('puzzle-score').textContent = 'Chat ' + points + ' / 5';
	}
	function start() {
		if (!queue.length) queue = shuffle(positions.slice());
		round++;
		g.load(queue.pop());
		var legal = shuffle(g.moves({ verbose: true })),
			mate = legal.find(function (m) {
				return m.san.endsWith('#');
			});
		moves = [mate];
		legal.forEach(function (m) {
			if (
				moves.length < 3 &&
				!moves.some(function (p) {
					return p.to === m.to;
				})
			)
				moves.push(m);
		});
		shuffle(moves);
		votes = window.SSNArcadeDisplay.ballot(3, Infinity);
		phase = 'vote';
		openedAt = performance.now();
		until = 0;
		id('position').textContent = 'Position ' + round + ' of 5';
		score();
		id('turn').textContent = 'White to mate in one';
		id('hint').textContent = 'Vote a letter or type the move.';
		var best = bestScore(false);
		id('clock').textContent = turn + 's';
		id('last').textContent = best === null ? '' : 'Chat best · ' + best + ' / 5';
		id('votes').textContent = '';
		moves.forEach(function (m, i) {
			var li = document.createElement('li'),
				letter = document.createElement('b');
			letter.style.color = colors[i];
			letter.textContent = letters[i];
			li.appendChild(letter);
			li.appendChild(document.createTextNode(m.san.replace(/[+#]/g, '')));
			id('votes').appendChild(li);
		});
		board.draw();
		arrows();
	}
	function play() {
		choice = votes.result();
		var played = g.move(moves[choice]),
			won = g.in_checkmate();
		if (won) points++;
		if (window.SSNSound) SSNSound.cue(won ? "answer" : "piece");
		if (round === 5) bestScore(true);
		id('turn').textContent = won
			? 'Checkmate!'
			: g.in_stalemate()
				? 'Stalemate'
				: g.in_draw()
					? 'Draw'
					: 'Black can escape';
		id('hint').textContent = 'Chat played ' + played.san + '.';
		id('last').textContent = won
			? ''
			: 'The mate was ' +
				moves.find(function (m) {
					return m.san.endsWith('#');
				}).san +
				'.';
		id('votes').children[choice].classList.add('chosen');
		score();
		id('clock').textContent = '';
		ctx.clearRect(0, 0, 800, 800);
		board.draw(played);
		escape = g.game_over() ? null : g.moves()[0];
		phase = escape ? 'escape' : 'reveal';
		until = performance.now() + (escape ? 2000 : 5500);
	}
	function newSet() {
		round = 0;
		points = 0;
		start();
	}
	function tick() {
		if (!until) return;
		if (performance.now() < until) {
			if (phase === 'vote') {
				var remaining = Math.ceil((until - performance.now()) / 1000) + 's';
				if (id('clock').textContent !== remaining) id('clock').textContent = remaining;
			}
			return;
		}
		if (phase === 'vote') {
			if (K.hasQueuedChatBefore(until)) return;
			play();
		} else if (phase === 'escape') {
			var reply = g.move(escape);
			id('hint').textContent += ' Black plays ' + reply.san + '.';
			board.draw(reply);
			phase = 'reveal';
			until = performance.now() + 3500;
		} else if (phase === 'reveal' && round < 5) start();
		else if (phase === 'reveal') {
			phase = 'done';
			until = K.demo ? performance.now() + 7000 : 0;
			id('turn').textContent = points + ' of 5 solved';
			id('hint').textContent = 'Type !play for five more.';
			var best = bestScore(false);
			if (best !== null) id('last').textContent = 'Chat best · ' + best + ' / 5';
		} else newSet();
	}
	K.onChat(function (msg) {
		if (msg.private || msg.event) return;
		if (phase === 'done' && msg.lower === '!play') {
			newSet();
			return;
		}
		if (phase !== 'vote' || msg.receivedAt < openedAt || (until && msg.receivedAt >= until)) return;
		var i = msg.text.length === 1 ? letters.indexOf(msg.text.toUpperCase()) : -1;
		if (i < 0) i = board.moveIndex(msg.text, moves);
		if (votes.cast(msg, i) && !until) until = msg.receivedAt + turn * 1000;
	});
	newSet();
	window.SSNFitCard(id('match'), K.params);
	if (K.demo)
		K.every(
			function () {
				if (phase === 'vote') K.say(K.pick(K.names), K.pick(letters.split('')));
			},
			350,
			750
		);
	K.loop(tick);
	K.start();
})();
