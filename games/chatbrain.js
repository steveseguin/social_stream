(function () {
	'use strict';
	var correct = 0, answered = 0, surveyCount = 0, surveyCorrect = 0, surveyExpected = 0;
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
				ui.get('comparison').textContent = 'Science rounds  ·  Chat ' + Math.round(100 * surveyCorrect / surveyCount) + '%  ·  US ages 18-24 averaged ' + Math.round(surveyExpected / surveyCount) + '%';
			}
		}
		ui.hold(4800, start);
	});
	function start() { ui.show(window.SSNChatBrainQuestion()); ui.open(); }
	start();
})();
