// The same pack IDs are used by the quiz pages, popup, gallery and Game Rotation.
(function () {
	'use strict';
	var packs = [
		{ id: 'breaktime', name: 'Break Time', quiz: 'Solve short puzzles about races, patterns and words.', games: ['chatbrain', 'reefrush', 'vowelvault', 'lanternlift', 'gemmath', 'skiweave', 'wiretrail', 'orbitdash', 'linkword', 'mirrorflip'] },
		{ id: 'christmas', name: 'Christmas Workshop', quiz: 'Vote on Christmas songs, stories and gift-wrapping puzzles.', games: ['chatbrain', 'trimthetree', 'snowballfight', 'christmasmouse'] },
		{ id: 'newyear', name: "New Year's Eve", quiz: 'Race the clock on midnight traditions, time zones and countdown puzzles.', games: ['chatbrain', 'musicalchairs', 'groupphoto', 'encore'] },
		{ id: 'gaming', name: 'Gaming & Esports', quiz: 'Call the damage, read the minimap and work out what it takes to win the bracket.', games: ['chatbrain', 'mazeraid', 'chatblocks', 'meteorshield'] },
		{ id: 'chatting', name: 'Just Chatting', quiz: 'Take on wordplay, trick questions and everyday logic as a group.', games: ['chatbrain', 'pocketheadlines', 'minorityclub', 'howmany'] },
		{ id: 'travel', name: 'IRL & Travel', quiz: 'Read maps, catch trains and find your way around unfamiliar cities.', games: ['chatbrain', 'deadletteroffice', 'nightcourier', 'signalbox'] },
		{ id: 'sports', name: 'Sports Watchalong', quiz: 'Read the scoreboard and call the rules across football, basketball, tennis and more.', games: ['chatbrain', 'chatminigolf', 'grandprix', 'tugofwar'] },
		{ id: 'music', name: 'Music & DJs', quiz: 'Count beats, read a set list and name the controls on a mixing desk.', games: ['chatbrain', 'rhythmpulse', 'creaturechoir', 'colorsymphony'] },
		{ id: 'kitchen', name: 'Kitchen & Baking', quiz: 'Scale recipes, time a bake and name the tools and techniques.', games: ['chatbrain', 'crewkitchen', 'tidemarket', 'howmany'] },
		{ id: 'art', name: 'Art & Makers', quiz: 'Mix light, spot patterns and identify tools from the studio and workbench.', games: ['chatbrain', 'prismpress', 'shadowtheatre', 'kiteparade'] }
	];
	window.SSNStreamPacks = {
		get: function (id) { return packs.find(function (pack) { return pack.id === id; }); },
		addOptions: function (select, translate) {
			packs.forEach(function (pack) { select.add(new Option(translate ? translate(pack.name) : pack.name, pack.id)); });
		},
		parameterFor: function (path) {
			if (path === 'games/chatbrain.html' || path === 'games/chatstreamer.html') return 'pack';
			if (path === 'games/rotation.html') return 'lineup';
			return '';
		}
	};
})();
