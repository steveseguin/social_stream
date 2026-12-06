// Quiz Night: the whole show. Clue rounds, picture rounds and emoji riddles take turns.
// The show itself is quiz-kit.js (rules, scoring, chat) and quiz-view.js (drawing).
(function () {
	'use strict';
	window.SSNQuizNight = window.SSNQuiz.run({ kinds: ['clue', 'pic', 'emoji'] });
})();
