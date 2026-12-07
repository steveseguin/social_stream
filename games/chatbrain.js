/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var correct = 0, answered = 0, surveyCount = 0, surveyCorrect = 0, surveyExpected = 0, meters;
	// Two bars under the card: chat's science score beside the survey average for the same questions.
	function meter(name, label) {
		var row = document.createElement('span'), bar = document.createElement('i'), fill = document.createElement('u'), value = document.createTextNode('');
		row.className = 'vs ' + name;
		bar.appendChild(fill);
		row.appendChild(document.createTextNode(label));
		row.appendChild(bar);
		row.appendChild(value);
		return { row: row, set: function (pct) { fill.style.width = pct + '%'; value.nodeValue = pct + '%'; } };
	}
	function compare(chat, survey) {
		var box = ui.get('comparison');
		if (!meters) {
			meters = [meter('us', 'Science rounds: Chat'), meter('them', 'US ages 18-24')];
			box.appendChild(meters[0].row);
			box.appendChild(meters[1].row);
			void box.offsetWidth;
		}
		box.setAttribute('aria-label', 'Science rounds. Chat ' + chat + '%. US ages 18-24 averaged ' + survey + '%.');
		meters[0].set(chat);
		meters[1].set(survey);
	}
	var ui = window.SSNGroupQuiz(function (q, winner, totals) {
		ui.reveal(winner, totals);
		if (winner >= 0) {
			answered++;
			if (winner === q.correct) correct++;
			ui.get('score').textContent = 'Chat ' + correct + ' / ' + answered;
			if (q.benchmark !== undefined) {
				surveyCount++;
				if (winner === q.correct) surveyCorrect++;
				surveyExpected += q.benchmark;
				ui.get('sample').textContent = q.benchmark + '% of US adults aged 18-24 got this right in the 2018 survey.';
				compare(Math.round(100 * surveyCorrect / surveyCount), Math.round(surveyExpected / surveyCount));
			}
		}
		ui.hold(4800, start);
	});
	function start() { ui.show(window.SSNChatBrainQuestion()); ui.open(); }
	start();
})();
