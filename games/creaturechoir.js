/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var voices = ['frog', 'owl', 'fox', 'cat'],
		inks = ['#b6d57e', '#edc77e', '#f5aa76', '#a7cbe2'];
	var board = D.board(
		'Creature Choir',
		532,
		['#273e38', '#a9ae80', '#f6e9bd', '#c8d6b4'],
		'Georgia, serif'
	);
	var describe = T.sceneDescription();
	var cast = new Image();
	cast.src = 'art/woodland-choir.webp';
	var stage = K.layer(720, 388, function (g) {
		g.fillStyle = T.gradient(g, 0, 70, 0, 388, ['#192e32', '#36564e', '#947c58']);
		g.fillRect(21, 71, 680, 315);
		for (var i = 0; i < 58; i++) {
			var x = 28 + K.hash('stem' + i) * 658,
				y = 84 + K.hash('root' + i) * 182,
				w = 2 + K.hash('radius' + i) * 9;
			T.shape(g, [x - w, 333, x + w, 333, x + 3, y, x, y - 12], '#233b35');
			T.line(g, x, y + 45, x - 15, y + 12, '#233b35', 3);
		}
		for (i = 0; i < 70; i++) {
			x = 29 + K.hash('seed' + i) * 658;
			y = 83 + K.hash('leaf' + i) * 64;
			D.oval(
				g,
				x,
				y,
				5 + K.hash('size' + i) * 14,
				4 + K.hash('size' + i) * 6,
				i % 2 ? '#314a3f' : '#3b5343'
			);
		}
		for (i = 0; i < 21; i++) {
			x = 41 + i * 32;
			y = 94 + 21 * Math.sin(((x - 30) / 660) * Math.PI);
			T.line(g, x - 18, y - 3, x + 15, y + 2, '#2a3c32', 2);
			K.glow(g, x, y + 4, 11, '#ffd291', 0.37, true);
			D.oval(g, x, y + 4, 2.7, 3.7, '#f1dc9f');
		}
		g.fillStyle = T.gradient(g, 0, 305, 0, 386, ['#987e53', '#514b37', '#694f36']);
		g.fillRect(22, 305, 676, 83);
		for (i = 0; i < 8; i++)
			T.line(g, 360 + (i - 3.4) * 91, 305, 360 + (i - 3.4) * 116, 386, '#4d4837', 1.3);
		T.line(g, 22, 307, 698, 307, '#c2a477', 3);
		T.line(g, 22, 377, 698, 377, '#c2a477', 2);
	});
	var period = K.num('turn', K.demo ? 5 : 18, 3, 45),
		beatSeconds = 60 / K.num('bpm', 96, 60, 150),
		sound = K.params.has('sound');
	var notes = [130.81, 196, 261.63, 329.63],
		timbres = ['triangle', 'sine', 'triangle', 'sine'],
		audio;
	function audioReady() {
		if (!sound) return;
		try {
			var Audio = window.AudioContext || window.webkitAudioContext;
			if (!Audio) return;
			if (!audio) audio = new Audio();
			if (audio.state === 'suspended') audio.resume().catch(function () {});
		} catch (_) {}
	}
	if (sound) {
		audioReady();
		document.addEventListener('pointerdown', audioReady);
		document.addEventListener('keydown', audioReady);
	}
	function tone(voice, beat, volume) {
		if (!audio || audio.state !== 'running') return;
		try {
			var now = audio.currentTime,
				osc = audio.createOscillator(),
				gain = audio.createGain(),
				frequency = notes[voice] * [1, 1.125, 1.25, 1][beat];
			osc.type = timbres[voice];
			osc.frequency.setValueAtTime(frequency * 1.02, now);
			osc.frequency.exponentialRampToValueAtTime(frequency, now + 0.08);
			gain.gain.value = 0.0001;
			gain.gain.exponentialRampToValueAtTime(Math.max(0.01, 0.105 * volume), now + 0.055);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + beatSeconds * 0.87);
			osc.connect(gain);
			gain.connect(audio.destination);
			osc.onended = function () {
				osc.disconnect();
				gain.disconnect();
			};
			osc.start(now);
			osc.stop(now + beatSeconds * 0.9);
		} catch (_) {}
	}
	var score,
		composers,
		phase,
		left,
		elapsed,
		nextBeat,
		beat = -1,
		song = 1,
		clock = 0;
	function clear() {
		composers = new Map();
		score = voices.map(function () {
			return [0, 0, 0, 0];
		});
		phase = 'ready';
		left = period;
		elapsed = 0;
		nextBeat = 0;
		beat = -1;
		describe(
			'Choose frog, owl, fox or cat and a beat from 1 to 4. You can choose a different singer on every beat.'
		);
	}
	K.onChat(function (m) {
		if (m.private || m.event || (phase !== 'ready' && phase !== 'compose')) return;
		var match = /^!sing (frog|owl|fox|cat) ([1-4])$/.exec(m.lower);
		if (!match) return;
		var voice = voices.indexOf(match[1]),
			column = Number(match[2]) - 1,
			player = composers.get(m.player.key);
		if (!player) {
			if (composers.size >= 1000) return;
			player = { p: m.player, picks: [-1, -1, -1, -1] };
			composers.set(m.player.key, player);
		}
		if (player.picks[column] === voice) return;
		if (player.picks[column] >= 0) score[player.picks[column]][column]--;
		player.picks[column] = voice;
		score[voice][column]++;
		phase = 'compose';
		describe(
			[0, 1, 2, 3]
				.map(function (b) {
					var v = voices.filter(function (n, i) {
						return score[i][b] > 0;
					});
					return 'Beat ' + (b + 1) + ': ' + (v.join(', ') || 'rest');
				})
				.join('. ') + '.'
		);
	});
	function soundBeat() {
		beat = nextBeat++ % 4;
		var active = voices.filter(function (v, i) {
			return score[i][beat] > 0;
		}).length;
		voices.forEach(function (v, i) {
			if (score[i][beat]) tone(i, beat, 1 / Math.sqrt(active));
		});
	}
	function update(dt) {
		clock += dt;
		if (phase === 'ready') return;
		if (phase === 'perform') {
			elapsed += dt;
			while (nextBeat < 8 && elapsed >= nextBeat * beatSeconds) soundBeat();
			if (elapsed >= 8 * beatSeconds) {
				phase = 'bow';
				left = 3.4;
				beat = -1;
				composers.forEach(function (c) {
					K.award(c.p, 1, false);
				});
			}
		} else if ((left -= dt) <= 0) {
			if (phase === 'compose') {
				phase = 'perform';
				elapsed = 0;
				nextBeat = 0;
				soundBeat();
			} else {
				song++;
				clear();
			}
		}
	}
	function draw() {
		var g = board.start('Take ' + song);
		g.drawImage(stage, 0, 0);
		voices.forEach(function (name, i) {
			var x = 112 + i * 165,
				singing = phase === 'perform' && beat >= 0 && score[i][beat] > 0;
			var pulse = singing ? 1 - K.clamp((elapsed % beatSeconds) / beatSeconds, 0, 1) : 0;
			if (singing) {
				g.save();
				g.globalAlpha = 0.14 + 0.13 * pulse;
				T.shape(g, [x - 21, 78, x + 16, 78, x + 63, 316, x - 65, 316], inks[i]);
				g.restore();
			}
			K.shadow(g, x, 307, 47, 6, 0.53);
			var idle = T.calm ? 0 : Math.sin(clock * 1.4 + i) * 1.5,
				rise = T.calm ? 0 : pulse * 7;
			if (cast.naturalWidth) {
				g.drawImage(
					cast,
					(i % 2) * 320,
					Math.floor(i / 2) * 400,
					320,
					400,
					x - 61,
					158 + idle - rise,
					122,
					152 + rise
				);
			} else {
				D.oval(g, x, 242, 43, 52, inks[i]);
				D.label(g, name, x, 241, 18, '#253b35', 'center');
			}
			D.label(g, name.toUpperCase(), x, 331, 20, inks[i], 'center', 145, 'monospace');
			for (var b = 0; b < 4; b++) {
				var xx = x - 49 + b * 32,
					filled = score[i][b] > 0,
					active = beat === b && phase === 'perform';
				D.panel(
					g,
					xx - 12,
					348,
					24,
					21,
					4,
					filled ? inks[i] : '#384439',
					active ? '#ffefb5' : '#72816a'
				);
				D.label(g, b + 1, xx, 359, 14, filled ? '#273b32' : '#b4bca1', 'center', 18, 'monospace');
			}
			if (singing)
				D.label(
					g,
					['Bop', 'Hoo', 'La', 'Mew'][i],
					x,
					145 - rise,
					21,
					inks[i],
					'center',
					105,
					'Georgia, serif'
				);
		});
		var activeBeat = phase === 'perform' ? beat + 1 : 0;
		for (var j = 0; j < 4; j++) {
			var xx = 247 + j * 75;
			D.panel(g, xx - 23, 402, 46, 37, 18, activeBeat === j + 1 ? '#f5d98c' : '#40554a', '#829378');
			D.label(
				g,
				j + 1,
				xx,
				422,
				21,
				activeBeat === j + 1 ? '#3f4636' : '#dddeb9',
				'center',
				30,
				'monospace'
			);
		}
		if (phase === 'perform')
			board.prompt(
				g,
				'Listen to your arrangement',
				'Bar ' + (nextBeat > 4 ? '2' : '1') + ' of 2  /  Beat ' + activeBeat
			);
		else if (phase === 'bow')
			board.prompt(
				g,
				'Take a bow!',
				composers.size + ' composer' + (composers.size === 1 ? '' : 's') + '  /  Next take coming'
			);
		else
			board.prompt(
				g,
				'Type !sing frog 3',
				'Choose a singer and a beat from 1 to 4' +
					(phase === 'compose' ? '  /  ' + Math.ceil(left) + 's' : '')
			);
	}
	clear();
	if (K.demo)
		K.every(
			function () {
				if (phase === 'ready' || phase === 'compose')
					K.say(K.pick(K.names), '!sing ' + K.pick(voices) + ' ' + T.int(1, 4));
			},
			420,
			780
		);
	K.loop(update, draw);
	K.start();
})();
