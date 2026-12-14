/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay;
	var board = D.board("Don't Wake the Dragon", 594, ['#151f22', '#90764c', '#ffedba', '#d4c5a4'], 'Georgia, serif');
	var dragon = new Image();
	dragon.src = 'art/dragon.webp';
	var duration = K.num('turn', K.demo ? 4 : 9, 3, 45);
	var crew = new Map(),
		shown = [],
		round = 0,
		turn,
		stirsOn,
		wakesOn,
		phase,
		left,
		clock = 0,
		settled,
		result,
		pose,
		lastPose,
		poseAge;
	function reset() {
		crew.clear();
		shown.length = 0;
		round++;
		turn = 1;
		stirsOn = 2 + Math.floor(Math.random() * 2);
		wakesOn = stirsOn + Math.floor(Math.random() * 4);
		phase = 'waiting';
		left = duration;
		settled = '';
		result = '';
		pose = lastPose = 0;
		poseAge = 1;
	}
	function setPose(n) {
		if (n !== pose) {
			lastPose = pose;
			pose = n;
			poseAge = 0;
		}
	}
	function finish(awake) {
		if (window.SSNSound) SSNSound.cue(awake ? "rumble" : "coins");
		phase = 'result';
		left = 5;
		var winners = [],
			high = 0;
		crew.forEach(function (e) {
			if (!e.safe) {
				e.coins = 0;
				return;
			}
			if (!e.coins) return;
			if (e.coins > high) {
				high = e.coins;
				winners = [];
			}
			if (e.coins === high) winners.push(e);
		});
		crew.forEach(function (e) {
			if (e.safe && e.coins) K.award(e.p, e.coins === high ? 3 : 1, e.coins === high);
		});
		result = winners.length
			? (winners.length === 1 ? K.short(winners[0].p.name, 16) : winners.length + ' viewers') +
				' escaped with ' +
				high +
				(high === 1 ? ' coin' : ' coins') +
				(winners.length > 1 ? ' each' : '')
			: 'The dragon kept its gold';
		setPose(awake ? 2 : 0);
	}
	function resolve() {
		var staying = 0,
			taken = 0,
			escaped = 0;
		crew.forEach(function (e) {
			if (e.safe) return;
			if (e.choice === 'leave') {
				e.safe = true;
				e.departed = clock;
				escaped++;
			} else {
				staying++;
				if (e.choice === 'grab' && turn < wakesOn) {
					e.coins++;
					e.collected = clock;
					taken++;
				}
			}
			e.choice = '';
		});
		if (!staying || turn === wakesOn) {
			finish(!!staying);
			return;
		}
		settled = escaped ? escaped + ' escaped' : taken ? taken + (taken === 1 ? ' coin taken' : ' coins taken') : '';
		turn++;
		left = duration;
		setPose(turn >= stirsOn ? 1 : 0);
	}
	K.onChat(function (m) {
		if (m.private || m.event || phase === 'result') return;
		var cmd = m.lower.replace(/^!/, '');
		if (cmd !== 'grab' && cmd !== 'leave') return;
		var e = crew.get(m.player.key);
		if (!e) {
			if (cmd !== 'grab' || crew.size >= 300) return;
			e = { p: m.player, coins: 0, choice: '', safe: false, departed: -2, collected: -2 };
			crew.set(m.player.key, e);
		}
		if (e.safe) return;
		e.choice = cmd;
		if (shown.indexOf(e) < 0) {
			if (shown.length === 6) shown.shift();
			shown.push(e);
		}
		if (phase === 'waiting') phase = 'choosing';
	});
	var chamber = K.layer(720, 336, function (g) {
		var light = g.createRadialGradient(280, 260, 20, 340, 230, 440);
		light.addColorStop(0, '#77603c');
		light.addColorStop(0.5, '#334137');
		light.addColorStop(1, '#152326');
		g.fillStyle = light;
		g.fillRect(0, 0, 720, 336);
		for (var i = 0; i < 22; i++) {
			var x = i * 37,
				y = 30 + ((i * 97) % 130);
			g.strokeStyle = 'rgba(176,159,97,.09)';
			g.lineWidth = 2;
			g.beginPath();
			g.moveTo(x, 0);
			g.lineTo(x + 13, y);
			g.lineTo(x - 12, y + 42);
			g.stroke();
		}
		D.oval(g, 377, 303, 290, 21, 'rgba(12,17,13,.55)');
	});
	function drawDragon(g, n, breath) {
		if (dragon.naturalWidth) g.drawImage(dragon, 0, n * 480, 896, 480, 42, 389 - 331 * breath, 636, 331 * breath);
	}
	function drawCrew(g) {
		var i, e, x;
		if (!shown.length) {
			for (i = 0; i < 3; i++) coin(g, 325 + i * 35, 450, 13);
			return;
		}
		var pitch = Math.min(108, 626 / shown.length);
		for (i = 0; i < shown.length; i++) {
			e = shown[i];
			x = 360 + (i - (shown.length - 1) / 2) * pitch;
			var bob = K.calm ? 0 : Math.sin(clock * 3 + i) * 2,
				y = 430 + bob;
			var travel = K.calm ? 1 : K.clamp((clock - e.departed) / 0.72, 0, 1);
			if (!e.safe || travel < 1) {
				g.save();
				g.translate(x + (e.safe ? travel * 60 : 0), y);
				g.globalAlpha = e.safe ? 1 - travel : 1;
				D.oval(g, 0, 27, 20, 4, '#0e1517');
				var step = e.safe ? Math.sin(travel * 24) * 4 : 0;
				D.oval(g, -7 + step, 24, 6, 4, '#a88a69');
				D.oval(g, 7 - step, 24, 6, 4, '#a88a69');
				D.panel(g, -13, -1, 26, 23, 8, '#78494a');
				D.panel(g, -13, 11, 26, 4, 1, '#d7a454');
				D.oval(g, 0, -8, 21, 22, '#73494a');
				K.face(g, e.p, 0, -8, 17);
				g.restore();
			} else {
				D.oval(g, x, y + 9, 19, 15, '#c08c4f');
				D.panel(g, x - 9, y - 6, 18, 5, 2, '#684932');
				coin(g, x, y + 9, 7);
			}
			var flight = (clock - e.collected) / 0.8;
			if (!K.calm && flight >= 0 && flight < 1)
				coin(g, K.lerp(193, x, flight), K.lerp(367, y, flight) - 50 * Math.sin(Math.PI * flight), 8);
			D.label(g, K.short(e.p.name, 9), x, 477, 18, '#fbefd4', 'center', pitch - 3);
			D.label(
				g,
				e.safe
					? 'SAFE · ' + e.coins
					: e.choice === 'leave'
						? 'LEAVING'
						: e.coins + (e.coins === 1 ? ' coin' : ' coins') + (e.choice === 'grab' ? ' +1' : ''),
				x,
				499,
				17,
				e.safe ? '#a4e0c2' : '#ffcf73',
				'center',
				pitch - 2
			);
		}
		if (crew.size > shown.length) D.label(g, '+' + (crew.size - shown.length), 689, 414, 17, '#f3dcad', 'right', 62);
	}
	function coin(g, x, y, r) {
		D.oval(g, x, y + 2, r, r * 0.84, '#955325');
		D.oval(g, x, y, r, r * 0.84, '#f9c951');
		D.oval(g, x, y, r * 0.69, r * 0.56, '#d89531');
		D.oval(g, x - 1, y - 1, r * 0.34, r * 0.34, '#ffe58b');
	}
	function draw() {
		var g = board.start('Round ' + round + '   /   Turn ' + turn);
		g.save();
		K.rr(g, 15, 68, 690, 333, 13);
		g.clip();
		g.drawImage(chamber, 0, 65);
		var breath = K.calm ? 1 : 1 + Math.sin(clock * (pose === 2 ? 4 : 1.65)) * (pose === 2 ? 0.012 : 0.018);
		if (poseAge < 0.25 && !K.calm) {
			drawDragon(g, lastPose, breath);
			g.globalAlpha = poseAge / 0.25;
		}
		drawDragon(g, pose, breath);
		g.globalAlpha = 1;
		if (!K.calm) {
			for (var i = 0; i < (pose === 1 ? 5 : 2); i++) {
				var t = (clock * 0.45 + i * 0.24) % 1;
				g.globalAlpha = (1 - t) * 0.22;
				D.oval(g, 121 - t * 50, 290 - t * 60 + Math.sin(t * 6 + i) * 5, 3 + 12 * t, 3 + 8 * t, '#dfd7b1');
			}
			g.globalAlpha = 1;
		}
		g.restore();
		var caption = pose === 2 ? 'AWAKE!' : pose === 1 ? 'ONE EYE OPEN' : 'SOUND ASLEEP';
		D.panel(g, 28, 80, 180, 31, 14, 'rgba(12,25,22,.88)');
		D.label(g, caption, 118, 96, 17, pose === 2 ? '#ffc38d' : '#f8e4b6', 'center', 165);
		drawCrew(g);
		if (phase === 'result') board.prompt(g, result, pose === 2 ? 'The dragon woke up!' : 'Everyone got away');
		else
			board.prompt(
				g,
				'Type grab or leave',
				phase === 'waiting'
					? 'Grab one coin per turn. Leave to keep your gold.'
					: (settled ? settled + '   /   ' : '') + 'Choose within ' + Math.ceil(left) + 's'
			);
	}
	reset();
	if (K.demo)
		K.every(
			function () {
				if (phase === 'result') return;
				var name = K.names[Math.floor(Math.random() * 6)];
				K.say(name, turn > 1 && Math.random() < (pose === 1 ? 0.48 : 0.12) ? 'leave' : 'grab');
			},
			450,
			900
		);
	K.loop(function (dt) {
		clock += dt;
		poseAge += dt;
		if (phase === 'waiting') return;
		left -= dt;
		if (left <= 0) {
			if (phase === 'result') reset();
			else resolve();
		}
	}, draw);
	K.start();
})();
