/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var print = T.printAtlas('art/newsroom-etchings.webp'),
		describe = T.sceneDescription();
	var board = D.board(
		'Pocket Headlines',
		482,
		['#383731', '#a49a7d', '#f7ebce', '#ddd2b4'],
		'Georgia, serif',
		{ w: 500, h: 675 }
	);
	var stories = [
		[
			'Race day',
			[
				['Snail', 'Underdog', 'Pit crew'],
				['outruns', 'challenges', 'startles'],
				['the field', 'local hare', 'the press']
			]
		],
		[
			'Opening night',
			[
				['Goose', 'Maestro', 'Mouse'],
				['conducts', 'upstages', 'surprises'],
				['the band', 'the brass', 'the crowd']
			]
		],
		[
			'County fair',
			[
				['Pumpkin', 'Gardener', 'Judge'],
				['claims', 'upends', 'outgrows'],
				['the fair', 'the podium', 'first prize']
			]
		],
		[
			'Night watch',
			[
				['Tabby', 'Astronomer', 'Stargazer'],
				['discovers', 'greets', 'surveys'],
				['the moon', 'a comet', 'new worlds']
			]
		],
		[
			'Tea time',
			[
				['Teapot', 'Balloon', 'Pilot'],
				['circles', 'overshoots', 'visits'],
				['the village', 'the bakery', 'cloud nine']
			]
		],
		[
			'Morning service',
			[
				['Raccoon', 'Engineer', 'Commuter'],
				['runs', 'boards', 'diverts'],
				['the express', 'the local', 'the sleeper']
			]
		]
	];
	var entries,
		finalists,
		votes,
		winner,
		story,
		storyId,
		bag = [],
		phase,
		left,
		edition = 0,
		example,
		latest;
	var duration = K.num('turn', K.demo ? 6 : 24, 3, 45);
	function headline(code) {
		return code
			.split('')
			.map(function (d, i) {
				return story[1][i][Number(d) - 1];
			})
			.join(' ');
	}
	function newDesk() {
		if (!bag.length) bag = T.shuffled([0, 1, 2, 3, 4, 5]);
		storyId = bag.pop();
		story = stories[storyId];
		edition++;
		entries = new Map();
		finalists = [];
		votes = null;
		winner = null;
		phase = 'ready';
		left = duration;
		example = '123';
		latest = '';
		describe(
			story[0] +
				'. ' +
				story[1]
					.map(function (col, i) {
						return (
							['Who', 'Action', 'Ending'][i] +
							': ' +
							col
								.map(function (word, n) {
									return n + 1 + ' ' + word;
								})
								.join(', ')
						);
					})
					.join('. ') +
				'. Example !write 123.'
		);
	}
	function publish(entry) {
		winner = entry;
		phase = 'print';
		left = 6;
		entry.authors.slice(0, 300).forEach(function (p) {
			K.award(p, 1, false);
		});
		describe('Published: ' + headline(entry.code) + '. By ' + entry.authors[0].name + '.');
	}
	function shortlist() {
		var grouped = {};
		entries.forEach(function (entry) {
			var code = entry.code;
			if (!grouped[code]) grouped[code] = { code: code, authors: [] };
			grouped[code].authors.push(entry.player);
		});
		finalists = T.shuffled(
			Object.keys(grouped).map(function (key) {
				return grouped[key];
			})
		)
			.sort(function (a, b) {
				return b.authors.length - a.authors.length;
			})
			.slice(0, 4);
		if (finalists.length === 1) {
			publish(finalists[0]);
			return;
		}
		phase = 'vote';
		left = duration;
		votes = D.ballot(finalists.length);
		describe(
			'Vote for a headline. ' +
				finalists
					.map(function (e, i) {
						return i + 1 + ': ' + headline(e.code);
					})
					.join('. ')
		);
	}
	K.onChat(function (m) {
		if (m.private || m.event) return;
		if (phase === 'vote') {
			votes.vote(m);
			return;
		}
		if (phase !== 'ready' && phase !== 'write') return;
		var match = /^!write ([1-3]{3})$/.exec(m.lower);
		if (!match) return;
		var old = entries.get(m.player.key);
		if (!old && entries.size >= 1000) return;
		if (old && old.code === match[1]) return;
		entries.set(m.player.key, { code: match[1], player: m.player });
		latest = match[1];
		phase = 'write';
	});
	function update(dt) {
		if (phase === 'ready') return;
		left -= dt;
		if (left > 0) return;
		if (phase === 'write') shortlist();
		else if (phase === 'vote') {
			var chosen = votes.result();
			publish(finalists[chosen < 0 ? 0 : chosen]);
		} else newDesk();
	}
	function drawNarrow(g) {
		D.panel(g, 17, 74, 466, 500, 3, '#f0e5cc', '#ad9e84');
		D.label(g, 'The Pocket Gazette', 33, 106, 29, '#33382f', 'left', 424, 'Georgia, serif');
		T.line(g, 32, 132, 468, 132, '#49483c', 2);
		if (phase === 'print') {
			print(g, storyId, 34, 148, 432, 205);
			winner.code.split('').forEach(function (d, i) {
				D.label(
					g,
					story[1][i][Number(d) - 1],
					38,
					388 + i * 53,
					43,
					'#343a31',
					'left',
					421,
					'Georgia, serif'
				);
			});
			D.label(g, 'Filed by ' + winner.authors[0].name, 37, 543, 20, '#5e6253', 'left', 416);
			board.prompt(g, 'Hot off the press!', headline(winner.code));
			return;
		}
		print(g, storyId, 34, 148, 192, 171);
		D.label(g, 'CITY DESK', 247, 171, 17, '#756656', 'left', 210, 'monospace');
		D.label(g, story[0], 247, 205, 25, '#363e34', 'left', 204, 'Georgia, serif');
		if (latest) {
			latest.split('').forEach(function (d, i) {
				D.label(
					g,
					story[1][i][Number(d) - 1],
					247,
					246 + i * 28,
					22,
					'#605d4e',
					'left',
					207,
					'Georgia, serif'
				);
			});
		}
		if (phase === 'vote') {
			finalists.forEach(function (e, i) {
				var y = 356 + i * 57;
				D.panel(g, 30, y - 21, 440, 45, 4, '#e2d8bf', '#b6ae97');
				D.label(g, i + 1, 42, y + 1, 24, '#4c5144', 'left', 26);
				D.label(
					g,
					headline(e.code),
					78,
					y + 1,
					23,
					'#353e33',
					'left',
					votes.totals[i] ? 337 : 372,
					'Georgia, serif'
				);
				if (votes.totals[i]) {
					D.panel(g, 424, y - 12, 34, 26, 8, '#616752');
					D.label(g, votes.totals[i], 441, y + 1, 17, '#fff4da', 'center', 25);
				}
			});
			board.prompt(
				g,
				'Vote 1 to ' + finalists.length,
				'Choose the morning headline  /  ' + Math.ceil(left) + 's'
			);
			return;
		}
		['WHO', 'ACTION', 'ENDING'].forEach(function (label, col) {
			var x = 27 + col * 150;
			D.label(g, label, x + 4, 352, 17, '#676452', 'left', 138, 'monospace');
			story[1][col].forEach(function (word, i) {
				var y = 393 + i * 62;
				D.panel(g, x, y - 24, 144, 48, 3, '#fbf5e5', '#bdae96');
				D.label(g, i + 1, x + 6, y, 16, '#806344', 'left', 17, 'monospace');
				D.label(g, word, x + 25, y, 23, '#2f3932', 'left', 113, 'Georgia, serif');
			});
		});
		board.prompt(
			g,
			'Type !write ' + example,
			'Pick a WHO, ACTION and ENDING' + (phase === 'write' ? '  /  ' + Math.ceil(left) + 's' : '')
		);
	}
	function draw() {
		var g = board.start('Edition ' + edition);
		if (board.portrait()) {
			drawNarrow(g);
			return;
		}
		D.panel(g, 23, 74, 674, 316, 3, '#f0e5cc', '#ad9e84');
		D.label(g, 'The Pocket Gazette', 42, 107, 31, '#33382f', 'left', 378, 'Georgia, serif');
		D.label(g, story[0].toUpperCase(), 676, 109, 17, '#6c6153', 'right', 201, 'monospace');
		T.line(g, 38, 132, 682, 132, '#49483c', 2.6);
		T.line(g, 38, 137, 682, 137, '#777363', 1);
		if (phase === 'print') {
			print(g, storyId, 42, 148, 225, 220);
			D.label(g, 'MORNING EDITION', 288, 169, 16, '#756656', 'left', 347, 'monospace');
			var words = winner.code.split('').map(function (d, i) {
				return story[1][i][Number(d) - 1];
			});
			words.forEach(function (w, i) {
				D.label(g, w, 288, 213 + i * 50, 44, '#2e342e', 'left', 381, 'Georgia, serif');
			});
			var by =
				winner.authors[0].name +
				(winner.authors.length > 1 ? ' + ' + (winner.authors.length - 1) : '');
			D.label(g, 'Filed by ' + by, 288, 354, 18, '#5e6253', 'left', 370);
			board.prompt(g, 'Hot off the press!', headline(winner.code));
			return;
		}
		print(g, storyId, 40, 149, 211, 201);
		D.label(g, 'CITY DESK  /  ' + String(edition), 42, 369, 13, '#66614f', 'left', 193, 'monospace');
		if (phase === 'vote') {
			D.label(g, 'Choose the front page', 270, 166, 24, '#394036', 'left', 390, 'Georgia, serif');
			finalists.forEach(function (e, i) {
				var y = 204 + i * 46;
				D.panel(g, 267, y - 17, 407, 35, 3, '#e2d8bf', '#b6ae97');
				D.label(g, i + 1, 279, y, 21, '#4c5144', 'left', 24);
				D.label(g, headline(e.code), 307, y, 19, '#353e33', 'left', 327, 'Georgia, serif');
				if (votes.totals[i]) D.label(g, votes.totals[i], 663, y, 16, '#636854', 'right', 24);
			});
			board.prompt(
				g,
				'Vote 1 to ' + finalists.length,
				'Choose the morning headline  /  ' + Math.ceil(left) + 's'
			);
			return;
		}
		['WHO', 'ACTION', 'ENDING'].forEach(function (label, col) {
			var x = 263 + col * 139;
			D.label(g, label, x + 5, 165, 16, '#676452', 'left', 126, 'monospace');
			story[1][col].forEach(function (word, i) {
				var y = 205 + i * 48;
				D.panel(g, x, y - 18, 134, 36, 3, '#fbf5e5', '#bdae96');
				D.label(g, i + 1, x + 6, y, 15, '#8d6d4f', 'left', 17, 'monospace');
				D.label(g, word, x + 23, y, 19, '#2f3932', 'left', 107, 'Georgia, serif');
			});
		});
		D.label(
			g,
			latest ? headline(latest) : 'Choose one word from each column',
			270,
			351,
			19,
			'#605d4e',
			'left',
			398,
			'Georgia, serif'
		);
		board.prompt(
			g,
			'Type !write ' + example,
			'Pick a WHO, ACTION and ENDING' +
				(phase === 'write' ? '  /  ' + entries.size + ' filed  /  ' + Math.ceil(left) + 's' : '')
		);
	}
	newDesk();
	if (K.demo)
		K.every(
			function () {
				if (phase === 'ready' || phase === 'write')
					K.say(K.pick(K.names), '!write ' + T.int(1, 3) + T.int(1, 3) + T.int(1, 3));
				if (phase === 'vote') K.say(K.pick(K.names), String(T.int(1, finalists.length)));
			},
			650,
			1000
		);
	K.loop(update, draw);
	K.start();
})();
