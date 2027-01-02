/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var R = window.SSNRetro, K = window.SSNArcade, g = R.g, text = R.text, box = R.box;
	var timer = R.timer(K.num('casttime', K.demo ? 5 : 25, 5, 180)), host = { name: 'Host' };
	var room = 0, cleared = 0, turn, saved, grid, seals, phase, draft, elapsed, demoIndex, runners, runs = new Map();
	var tiles = 77, home = 38, colors = ['#ffe162','#78ffcf','#ff90bc'], dark = '#16132c', purple = '#342947';
	var directions = { U:-11, R:1, D:11, L:-1 }, moves = Object.keys(directions), limit = 8;
	function move(at, dir) {
		var to = at + directions[dir];
		return to < 0 || to >= tiles || grid[to] || Math.abs(at % 11 - to % 11) > 1 ? at : to;
	}
	function paths() {
		var path = [], queue = [home];
		path[home] = '';
		for (var i = 0; i < queue.length; i++) {
			var at = queue[i];
			if (path[at].length === limit) continue;
			moves.forEach(function (dir) {
				var next = move(at, dir);
				if (path[next] !== undefined) return;
				path[next] = path[at] + dir;
				queue.push(next);
			});
		}
		return path;
	}
	// Only place seals reachable in one recording, in different parts of the room.
	function newRoom() {
		room++;
		for (var attempt = 0; attempt <= 30; attempt++) {
			grid = Array(tiles).fill(false).map(function (_, i) {
				return attempt < 30 && i !== home && Math.random() < Math.min(0.31, 0.18 + room * 0.02);
			});
			var path = paths(), zones = [[], [], []];
			path.forEach(function (s, at) {
				var zone = at % 11 < 3 ? 0 : at % 11 > 7 ? 2 : 1;
				if (s.length >= Math.min(zone === 1 ? 5 : 6, room + 3)) zones[zone].push(at);
			});
			if (zones.every(function (zone) { return zone.length; })) {
				seals = zones.map(function (zone, n) {
					var at = K.pick(zone);
					return { at: at, route: path[at], owner: null, color: colors[n] };
				});
				break;
			}
		}
		turn = 0;
		begin();
	}
	function begin() {
		phase = 'plan'; turn++; runs.clear(); timer.reset();
		draft = ''; elapsed = demoIndex = 0;
		runners = [];
	}
	function submit(key, player, route) {
		if (player !== host && runs.size >= 100 && !runs.has(key)) return;
		runs.set(key, { player: player, route: route, color: player === host ? '#ffcf53' : player.color });
		timer.open();
	}
	function chat(msg) {
		var match = /^!run\s+([udlr]{1,8})$/.exec(msg.lower);
		if (phase === 'plan' && match && timer.accepts(msg)) submit(msg.voterKey, msg.player, match[1].toUpperCase());
	}
	function key(k) {
		if (phase !== 'plan' || !timer.accepts()) return;
		var dir = { arrowup:'U', arrowdown:'D', arrowleft:'L', arrowright:'R' }[k];
		if (dir && draft.length < limit) draft += dir;
		else if (k === 'backspace') draft = draft.slice(0, -1);
		else if (k === 'enter' && draft) { submit('host', host, draft); draft = ''; R.chime(440, 550); }
		else return false;
		return true;
	}
	function trace(route) {
		var steps = [home];
		route.split('').forEach(function (dir) { steps.push(move(steps[steps.length - 1], dir)); });
		return steps;
	}
	function play() {
		phase = 'play'; elapsed = 0;
		seals.forEach(function (s) {
			if (s.owner) runners.push({ steps: trace(s.owner.route), color: s.color, ghost: true });
		});
		runs.forEach(function (run) {
			run.steps = trace(run.route);
			runners.push(run);
		});
		R.chime(330, 494);
	}
	function settle() {
		elapsed = 0; saved = 0;
		seals.forEach(function (s) {
			if (s.owner) return;
			var arrived = runners.filter(function (r) { return !r.ghost && r.steps[r.steps.length - 1] === s.at; });
			if (!arrived.length) return;
			saved++;
			s.owner = K.pick(arrived);
			if (s.owner.player !== host) K.award(s.owner.player, 2, false);
			if (!K.calm) K.fx.spark(tx(s.at), ty(s.at), s.color, 16, 85, 2);
		});
		if (seals.every(function (s) { return s.owner; })) {
			phase = 'open'; cleared++; R.chime(392, 523, 659, 784, 1047);
		} else if (turn >= 3) { phase = 'miss'; R.chime(330, 294, 247); }
		else { phase = 'hold'; R.chime(494, 587); }
	}
	function step(dt) {
		elapsed += dt;
		if (phase === 'plan') {
			if (K.demo && demoIndex < 6 && elapsed > 0.2 + demoIndex * 0.69) {
				var needed = seals.filter(function (s) { return !s.owner; });
				var route = demoIndex === 1 ? needed[0].route : Array.from({ length: 7 }, function () { return K.pick(moves); }).join('');
				K.say(K.names[demoIndex + (turn - 1) * 6], '!run ' + route);
				demoIndex++;
			}
			if (timer.done()) play();
		} else if (phase === 'play' && elapsed >= 4.25) settle();
		else if (phase === 'hold' && elapsed >= 3) begin();
		else if ((phase === 'miss' || phase === 'open') && elapsed > (phase === 'miss' ? 8 : 5)) newRoom();
	}
	function tx(i) { return R.w / 2 + (i % 11 - 5) * 24; }
	function ty(i) { return (R.tall ? 194 : 130) + (Math.floor(i / 11) - 3) * 24; }

	var stone = R.sprite([
		'.kkkkkkkkkkkkkkkkkkkkkk.',
		'kttttttttttttttttttttttk',
		'ktllllllllllllllllllllhk',
		'ktlllhhhhhhhlllhhhhhhhhk',
		'ktlhhhhhhhhhhhhhhhhhhhdk',
		'ktlhhhhhhhhhhhhhhhhhhddk',
		'ktlhhhhhhllllllhhhhhdddk',
		'ktlhhhhhhhhhhhhhhhhhhddk',
		'ktlhhhhhhhhhhhhhhhhhhddk',
		'ktlhhdddhhhhhhhhddhhdddk',
		'ktlhhhhhhhhhhhhhhhhddddk',
		'ktlhhhhhhhhhhhhhhhdddddk',
		'klhhhhhhhhhhhhhhhhdddddk',
		'khhhhhhhhhhhhhhhhddddddk',
		'khhddddddddddddddddddddk',
		'kddddddddddddddddddddddk',
		'kkkkkkkkkkkkkkkkkkkkkkkk',
		'kbhhhhhhhhdkbhhhhhhhhddk',
		'kdhhhhhhdddkdhhhhhhddddk',
		'kddddddddddkdddddddddddk',
		'kkkkkkkkkkkkkkkkkkkkkkkk',
		'kdddkdddddddddddkddddddk',
		'kdddkdddddddddddkddddddk',
		'.kkkkkkkkkkkkkkkkkkkkkk.'
	], { k:'#141027', t:'#9991cb', l:'#72669d', h:'#514879', d:'#362c58', b:'#6c578c' });
	var knight = ['......kkk......','.....kwwwk.....','....kwcccck....','...kwcccccck...','..kwcccccccck..',
		'..kcckkkkkkck..','.kcckbbbbbbkck.','.kcckbwbbwbkck.','kccckbwbbwbkcck','kccckbbbbbbkcck',
		'.kkckkkkkkkckk.','..kccyyyyccck..','..kbcbyycbcbk..','.kbcccbbcccbck.','.kccckbbbkccck.',
		'..kkk.kkk.kkk..'];
	var spirits = {};
	['#c3adff','#ffcf53'].concat(colors, K.colors).forEach(function (color) {
		spirits[color] = R.sprite(knight, { k:'#120f25', b:'#362456', c:color, w:'#fffffc', y:'#ffa630' });
	});
	function flame(x, y) {
		box(x - 2, y + 2, 5, 12, '#100f23');
		box(x - 5, y + 1, 11, 3, '#c46b39');
		K.glow(g, x, y - 4, 27, '#ff742c', 0.43, true);
		for (var i = -4; i <= 4; i++) {
			var h = 4 + (4 - Math.abs(i)) * 2 + 2 * Math.sin(i + Math.floor(R.time * 9));
			box(x + i, y - h, 1, h + 1, '#ff6e38');
			box(x + i, y - h / 2, 1, Math.ceil(h / 2), '#fff691');
		}
	}
	function dungeon() {
		var w = R.w, h = R.h, cx = w / 2, y = ty(home), i, x;
		box(0, 0, w, h, dark);
		for (var j = 0; j < h; j += 11) {
			for (i = -1; i < w / 22; i++) {
				x = i * 22 + (j % 2) * 11;
				box(x, j, 21, 10, '#28203f');
				box(x, j, 21, 1, purple);
			}
		}
		var edge = R.tall ? 8 : 94;
		for (i = 0; i < 2; i++) {
			x = i ? w - edge : edge;
			for (j = 0; j < h; j += 20) {
				box(x - 8, j, 16, 19, '#342b52'); box(x - 6, j, 3, 18, '#493767');
			}
			flame(i ? w - 40 : 40, y - (R.tall ? 108 : 61));
			for (j = 0; j < 19; j++) {
				var q = i ? w - j * 5 : j * 5;
				var len = Math.floor(5 + 4 * Math.cos(j * 1.5) + 4 * Math.sin(j * 3));
				for (var k = 0; k < len; k++) {
					box(q + k % 2, k * 4, 4, 5, '#164447');
					box(q - k % 2, k * 4, 3, 2, k % 3 ? '#247566' : '#49b17d');
				}
			}
		}
		box(cx - 136, y - 88, 272, 176, '#8a6785');
		box(cx - 135, y - 87, 270, 174, dark);
		for (i = 0; i < tiles; i++) {
			x = tx(i);
			var top = ty(i);
			box(x - 12, top - 12, 23, 23, (i + room) % 2 ? '#345063' : '#30485f');
			box(x - 10, top - 12, 20, 1, '#406077');
			box(x - 9 + (i * 7) % 9, top + 4, 4, 1, '#2b4256');
			box(x + 4, top - 6, 2, 2, '#456179');
			if (grid[i]) R.blit(stone, x, top);
		}
		R.disc(cx, y, 11, '#9d80d7'); R.disc(cx, y, 9, purple);
		if (phase === 'plan') R.blit(spirits['#c3adff'], cx, y - 2 + Math.sin(R.time * 4));
	}
	function seal(s, i) {
		var x = tx(s.at), y = ty(s.at);
		K.glow(g, x, y, 22, s.color, 0.3, true);
		var r = 11;
		for (var dy = -r; dy <= r; dy++) {
			var dx = r - Math.abs(dy);
			box(x - dx, y + dy, dx * 2 + 1, 1, s.color);
			if (dx > 1) box(x - dx + 2, y + dy, dx * 2 - 3, 1, dark);
		}
		text(i + 1, x, y - 3, 1, s.color);
		if (s.owner && phase !== 'play') R.blit(spirits[s.color], x, y - 2);
	}
	function trail(steps, until, color) {
		g.globalAlpha = 0.72;
		for (var i = 1; i < steps.length && i <= until; i++) {
			var a = steps[i - 1], b = steps[i];
			for (var n = 1; n < 4; n++) {
				box(K.lerp(tx(a), tx(b), n / 4) - 1, K.lerp(ty(a), ty(b), n / 4) - 1, 3, 3, color);
			}
		}
		g.globalAlpha = 1;
	}
	function playGhosts() {
		var tick = elapsed * 2.25, index = Math.floor(tick), t = K.ease(tick - index);
		runners.forEach(function (r) {
			if (r.ghost || runners.length <= 12 || r.player === host) trail(r.steps, index, r.color);
		});
		runners.forEach(function (r) {
			var n = r.steps.length - 1, a = r.steps[Math.min(n, index)], b = r.steps[Math.min(n, index + 1)];
			var x = K.lerp(tx(a), tx(b), t), y = K.lerp(ty(a), ty(b), t);
			g.globalAlpha = r.ghost ? 0.58 : 1;
			R.blit(spirits[r.color], x, y - 1 - Math.sin(t * Math.PI) * 3);
			g.globalAlpha = 1;
		});
	}
	function draw() {
		var cx = R.w / 2, h = R.h, tall = R.tall, active = phase === 'plan';
		dungeon();
		if (active) {
			seals.forEach(function (s) { if (s.owner) trail(s.owner.steps, limit, s.color); });
			if (draft) trail(trace(draft), limit, R.gold);
		}
		seals.forEach(seal);
		if (phase === 'play') playGhosts();
		text('ECHO KEEP', cx, tall ? 23 : 9, 2, R.gold);
		text('ROOM ' + room + '   CAST ' + turn + '/3', cx, tall ? 45 : 29, 1, '#dfcbff');
		var seconds = timer.left(), count = seals.filter(function (s) { return s.owner; }).length;
		var status = active ? 'LAND ON 1 2 3' : phase === 'play' ? 'REPLAYING' : phase === 'open' ? 'GATE OPEN!' : phase === 'miss' ? 'PATHS' : 'ECHO SAVED';
		if (phase === 'hold' && !saved) status = 'TRY AGAIN';
		var tx0 = tall ? cx : 43;
		text(status, tx0, tall ? 72 : 115, 1, R.mint);
		text(active && seconds ? seconds + 'S' : count + '/3', tx0, tall ? 84 : 131, 2, R.white);
		text('CLEAR ' + cleared, tall ? 228 : 43, tall ? 63 : 167, 1, R.gold);
		if (!tall) text('SEALS', R.w - 43, 105, 1, '#d9c3ff');
		seals.forEach(function (s, i) {
			var x = tall ? 52 + i * 92 : R.w - 43, y = tall ? 297 : 121 + i * 32;
			text(i + 1 + (s.owner ? ' SET' : ' ...'), x, y, 1, s.color);
			if (s.owner) R.name(s.owner.player.name, x, y + 16, 76);
			else if (phase === 'miss') text(s.route, x, y + 13, 1, R.gold);
		});
		var bottom = tall ? 336 : 223;
		box(0, bottom, R.w, h - bottom, dark);
		var prompt = active ? 'CHAT  !RUN UURR' : phase === 'open' ? 'ROOM CLEARED!' : phase === 'miss' ? 'TIME LOOP ENDS' : phase === 'hold' ? 'NEXT CAST SOON' : 'GHOST REPLAY';
		var hint = active ? 'U D L R / UP TO 8 STEPS' : count + ' OF 3 SEALS HELD';
		text(prompt, cx, bottom + (tall ? 13 : 4), 2, R.gold);
		text(hint, cx, bottom + (tall ? 39 : 23), 1, R.white);
		var local = draft ? draft + '  ENTER' : runs.has('host') ? 'HOST ' + runs.get('host').route : 'HOST ARROWS + ENTER';
		text((active ? local : 'ECHOES REPLAY EACH CAST') + '   RUNS ' + runs.size, cx, h - (tall ? 31 : 12), 1, '#c3adff');
		R.status('Room ' + room + '. Cast ' + turn + '. ' + status + '. ' + prompt + '. ' + hint + '. ' + local + '. Runs ' + runs.size + '. ' + seconds + 's. ' +
			seals.map(function (s, i) { return (i + 1) + ' ' + (s.owner ? s.owner.player.name : phase === 'miss' ? s.route : 'empty'); }).join(', '));
	}
	newRoom();
	R.run({ chat: chat, key: key, step: step, draw: draw });
})();
