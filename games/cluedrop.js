/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Clue Drop: four clues come out one at a time, hardest first, and chat types what they describe.
// The show itself is quiz-kit.js (rules, scoring, chat) and quiz-view.js (drawing).
(function () {
	'use strict';
	window.SSNClueDrop = window.SSNQuiz.run({ kinds: ['clue'] });
})();
