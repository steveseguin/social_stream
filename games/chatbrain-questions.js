// The science percentages are correct responses among US respondents ages 18-24 in
// the 2018 General Social Survey, National Science Board table S7-27. See docs/chat-games.html.
(function () {
	'use strict';
	var K = window.SSNArcade;
	function shuffle(items) {
		for (var i = items.length - 1; i > 0; i--) {
			var j = integer(0, i), temp = items[i];
			items[i] = items[j]; items[j] = temp;
		}
		return items;
	}
	function integer(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
	function deck(items) {
		var queue = [], previous;
		return function () {
			if (!queue.length) {
				queue = shuffle(items.slice());
				var last = queue.length - 1;
				if (last > 0 && queue[last] === previous) {
					var other = integer(0, last - 1);
					queue[last] = queue[other];
					queue[other] = previous;
				}
			}
			previous = queue.pop();
			return previous;
		};
	}
	function question(category, prompt, correct, alternatives) {
		var choices = shuffle([correct].concat(alternatives).map(String));
		return { category: category, prompt: prompt, choices: choices, correct: choices.indexOf(String(correct)) };
	}
	function numeric(category, prompt, value, offsets) {
		return question(category, prompt, value, offsets.map(function (n) { return value + n; }));
	}
	var science = deck([
		['The center of the Earth is very hot.', true, 90],
		['The continents have been moving for millions of years and will continue to move.', true, 86],
		['All radioactivity is man-made.', false, 59],
		['Antibiotics kill viruses as well as bacteria.', false, 34],
		['Electrons are smaller than atoms.', true, 48],
		['Lasers work by focusing sound waves.', false, 41]
	]);
	var logic = deck([
		['Ava finished before Jo. Jo finished before Kit. Who finished last?', 'Kit', 'Ava', 'Jo', 'Cannot tell'],
		['Some red tiles are round. Must every round tile be red?', 'No', 'Yes'],
		['Every glip is a zor. No zor is blue. Can a glip be blue?', 'No', 'Yes'],
		['Exactly one of two lamps is on. The left lamp is off. Which lamp is on?', 'Right', 'Left', 'Both', 'Neither'],
		['You pass the runner in second place. What place are you in?', 'Second', 'First', 'Third', 'Fourth'],
		['One of the red, blue and green boxes is empty. Red and blue contain coins. Which is empty?', 'Green', 'Red', 'Blue', 'None'],
		['Mia is older than Lou. Kai is older than Lou. Who must be youngest?', 'Lou', 'Mia', 'Kai', 'Cannot tell'],
		['Seed is to tree as egg is to what?', 'Bird', 'Nest', 'Shell', 'Branch'],
		['Minute is to hour as inch is to what?', 'Foot', 'Clock', 'Second', 'Milepost'],
		['Every blue card has a dot. A card has a dot. Must it be blue?', 'No', 'Yes'],
		['Two fair coins are tossed. How many different ordered results are possible?', '4', '2', '3', '8'],
		['North, east, south, west, north. Which direction comes next?', 'East', 'South', 'West', 'North']
	]);
	var arithmetic = deck(['percent', 'pairs', 'balance', 'speed', 'sum']);
	var pattern = deck(['step', 'double', 'alternating', 'letters', 'triangle', 'rotate']);
	// A short cycle guarantees reasoning and benchmark rounds even on a short stream.
	var category = deck(['logic', 'math', 'pattern', 'science']);
	var selected = window.SSNStreamPacks && window.SSNStreamPacks.get(K.params.get('pack'));
	var themedQuestion = selected && deck(window.SSNStreamQuestions[selected.id]);
	if (selected) document.body.dataset.streamPack = selected.id;
	window.SSNChatBrainQuestion = function () {
		if (themedQuestion) {
			var row = themedQuestion();
			return question(selected.name, row[0], row[1], row.slice(2));
		}
		var type = category(), item, q, a, b, step;
		if (type === 'science') {
			item = science();
			q = { category: 'Science', prompt: item[0], choices: ['True', 'False'], correct: item[1] ? 0 : 1, benchmark: item[2] };
		} else if (type === 'logic') {
			item = logic();
			q = question('Reasoning', item[0], item[1], item.slice(2));
		} else if (type === 'math') {
			a = integer(3, 12); b = integer(2, 8);
			switch (arithmetic()) {
				case 'percent': q = numeric('Mental math', 'What is 25% of ' + (a * 4) + '?', a, [-2, 2, 4]); break;
				case 'pairs': q = numeric('Mental math', a + ' bikes and ' + b + ' tricycles. How many wheels?', a * 2 + b * 3, [-2, 2, 3]); break;
				case 'balance': q = numeric('Mental math', 'Three equal weights plus ' + b + ' kg weigh ' + (a * 3 + b) + ' kg. How heavy is one weight in kg?', a, [-1, 1, 3]); break;
				case 'speed': q = numeric('Mental math', 'At ' + (a * 4) + ' km/h, how many kilometres do you travel in 15 minutes?', a, [-1, 2, 3]); break;
				default: q = numeric('Mental math', 'What is ' + a + ' + ' + b + ' × 3?', a + 3 * b, [-2, 3, 2 * a]);
			}
		} else {
			a = integer(2, 8); step = integer(2, 5);
			switch (pattern()) {
				case 'double': item = [a, a * 2, a * 4, a * 8]; b = a * 16; break;
				case 'alternating': item = [a, a + step, a + step - 1, a + 2 * step - 1, a + 2 * step - 2]; b = a + 3 * step - 2; break;
				case 'triangle': item = [a, a + 1, a + 3, a + 6, a + 10]; b = a + 15; break;
				case 'letters':
					var start = integer(65, 68), jump = integer(2, 4), letter = function (n) { return String.fromCharCode(start + n * jump); };
					return question('Letter pattern', [letter(0), letter(1), letter(2), letter(3), '?'].join('   ·   '), letter(4),
						[-2, 1, 3].map(function (d) { return String.fromCharCode(start + 4 * jump + d); }));
				case 'rotate':
					var arrows = ['Up', 'Right', 'Down', 'Left'], arrow = ['↑', '→', '↓', '←'], turn = K.pick([1, 3]);
					item = [0, 1, 2, 3, 4].map(function (n) { return arrow[(a + n * turn) % 4]; });
					b = arrows[(a + 5 * turn) % 4];
					return question('Rotation', item.concat('?').join('   '), b, arrows.filter(function (direction) { return direction !== b; }));
				default: item = [a, a + step, a + step * 2, a + step * 3]; b = a + step * 4;
			}
			q = numeric('Number pattern', item.concat('?').join('   ·   '), b, [-2, 1, 3]);
		}
		return q;
	};
})();
