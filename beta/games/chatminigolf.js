/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay;
	var board = D.board('Chat Mini Golf', 533, ['#103e36', '#b2d19b', '#fff7d6', '#c2e1c7'], 'Georgia, serif');
	var courses = [
		{
			name: 'The practice green',
			tee: [82, 248],
			cup: [626, 210],
			posts: [
				[341, 231, 28],
				[468, 311, 18]
			],
			sand: [245, 136, 65, 25]
		},
		{
			name: 'Windmill alley',
			tee: [83, 326],
			cup: [624, 135],
			posts: [[250, 293, 20]],
			mill: [379, 223],
			sand: [540, 320, 66, 29]
		},
		{
			name: 'The back nine',
			tee: [90, 132],
			cup: [625, 322],
			posts: [
				[280, 173, 28],
				[429, 208, 22],
				[466, 331, 20]
			],
			sand: [330, 282, 65, 26]
		}
	];
	var colors = ['#fff5b8', '#b4edff', '#ffcdc3'],
		names = ['Straight', 'Upper bank', 'Lower bank'];
	var votes = D.ballot(3),
		duration = K.num('turn', K.demo ? 4 : 9, 3, 45),
		voters = new Map();
	var hole = -1,
		strokes,
		total = 0,
		course,
		ball,
		options,
		phase,
		left,
		clock = 0,
		shot = 0,
		trail = [],
		trailTime = 0,
		turf;
	var xmin = 44,
		xmax = 676,
		ymin = 100,
		ymax = 373,
		drag = 86;
	var surface = new Image();
	surface.onload = function () {
		if (course) turf = paintTurf();
	};
	surface.src = 'art/putting-green.webp';
	function line(g, x, y, xx, yy, w, color) {
		g.beginPath();
		g.moveTo(x, y);
		g.lineTo(xx, yy);
		g.strokeStyle = color;
		g.lineWidth = w;
		g.stroke();
	}
	function paintTurf() {
		return K.layer(720, 394, function (g) {
			D.panel(g, 23, 78, 674, 317, 25, '#6a493b', '#b69267');
			g.save();
			K.rr(g, 24, 78, 672, 312, 25);
			g.clip();
			if (surface.naturalWidth) g.drawImage(surface, 24, 78, 672, 312);
			else D.panel(g, 36, 85, 648, 293, 17, '#397c51');
			var s = course.sand;
			D.oval(g, s[0], s[1] + 2, s[2] + 3, s[3] + 4, '#356d49');
			D.oval(g, s[0], s[1], s[2], s[3], '#e7c484');
			for (var i = 0; i < 7; i++) {
				g.beginPath();
				g.ellipse(s[0], s[1], s[2] - 7 - i * 6, s[3] * (0.87 - i * 0.08), 0, 0.18, 2.7);
				g.strokeStyle = '#caa768';
				g.lineWidth = 1;
				g.stroke();
			}
			for (i = 0; i < 130; i++) {
				var angle = K.hash('sand' + i) * 2 * Math.PI,
					r = Math.sqrt(K.hash('r' + i)) * 0.96;
				g.fillStyle = i % 2 ? '#d2ad71' : '#f3d397';
				g.fillRect(s[0] + Math.cos(angle) * r * s[2], s[1] + Math.sin(angle) * r * s[3], 1.4, 1.1);
			}
			course.posts.forEach(function (p) {
				D.oval(g, p[0] + 3, p[1] + 5, p[2] + 2, p[2], '#387648');
				D.oval(g, p[0], p[1], p[2], p[2], '#795741');
				D.oval(g, p[0] - 1, p[1] - 4, p[2] - 2, p[2] - 3, '#d29b67');
				D.oval(g, p[0] - 2, p[1] - 5, p[2] * 0.67, p[2] * 0.65, '#b4805a');
			});
			var h = course.cup;
			D.oval(g, h[0], h[1], 14, 12, '#b6d68f');
			D.oval(g, h[0], h[1] - 1, 11, 9, '#17372d');
			line(g, h[0] + 3, h[1] - 3, h[0] + 3, h[1] - 51, 4, '#fff1cc');
			g.fillStyle = '#e77352';
			g.beginPath();
			g.moveTo(h[0] + 4, h[1] - 52);
			g.lineTo(h[0] + 38, h[1] - 44);
			g.lineTo(h[0] + 4, h[1] - 35);
			g.fill();
			g.restore();
		});
	}
	function setOptions() {
		options = [course.cup[1], 2 * ymin - course.cup[1], 2 * ymax - course.cup[1]].map(function (targetY, i) {
			var dx = course.cup[0] - ball.x,
				dy = targetY - ball.y,
				len = Math.max(1, Math.hypot(dx, dy));
			var speed = Math.sqrt(2 * drag * len) * (i ? 1.1 : 1.015);
			var preview = { x: ball.x, y: ball.y, vx: (dx / len) * speed, vy: (dy / len) * speed },
				dots = [];
			for (var step = 1; step <= 90; step++) {
				var result = advanceBall(preview, 1 / 120, (clock + step / 120) * 0.8);
				if (step % 6 === 0 || result) dots.push([preview.x, preview.y]);
				if (result) break;
			}
			return { vx: (dx / len) * speed, vy: (dy / len) * speed, dots: dots };
		});
		votes.clear();
		left = duration;
		phase = 'aim';
	}
	function nextHole() {
		hole = (hole + 1) % courses.length;
		if (hole === 0) total = 0;
		course = courses[hole];
		strokes = 0;
		ball = { x: course.tee[0], y: course.tee[1], vx: 0, vy: 0 };
		voters.clear();
		trail = [];
		turf = paintTurf();
		setOptions();
	}
	function endHole(made) {
		phase = made ? 'sunk' : 'limit';
		if (window.SSNSound) SSNSound.cue(made ? "land" : "miss");
		left = 5;
		total += strokes;
		if (made)
			voters.forEach(function (p) {
				K.award(p, 1, false);
			});
	}
	function repel(ball, x, y, r) {
		var dx = ball.x - x,
			dy = ball.y - y,
			len = Math.hypot(dx, dy);
		if (len >= r || len < 0.0001) return;
		dx /= len;
		dy /= len;
		ball.x = x + dx * r;
		ball.y = y + dy * r;
		var toward = ball.vx * dx + ball.vy * dy;
		if (toward < 0) {
			ball.vx -= 1.78 * toward * dx;
			ball.vy -= 1.78 * toward * dy;
		}
	}
	function advanceBall(ball, dt, angle) {
		ball.x += ball.vx * dt;
		ball.y += ball.vy * dt;
		if (ball.x < xmin || ball.x > xmax) {
			ball.x = K.clamp(ball.x, xmin, xmax);
			ball.vx *= -0.88;
		}
		if (ball.y < ymin || ball.y > ymax) {
			ball.y = K.clamp(ball.y, ymin, ymax);
			ball.vy *= -0.88;
		}
		course.posts.forEach(function (p) {
			repel(ball, p[0], p[1], p[2] + 6);
		});
		if (course.mill) {
			for (var i = 0; i < 4; i++) {
				var a = angle + (i * Math.PI) / 2,
					dx = Math.cos(a),
					dy = Math.sin(a),
					m = course.mill;
				var along = K.clamp((ball.x - m[0]) * dx + (ball.y - m[1]) * dy, 0, 61);
				repel(ball, m[0] + dx * along, m[1] + dy * along, 12);
			}
		}
		var s = course.sand,
			sand = Math.pow((ball.x - s[0]) / s[2], 2) + Math.pow((ball.y - s[1]) / s[3], 2) < 1;
		var speed = Math.hypot(ball.vx, ball.vy),
			factor = Math.max(0, 1 - (drag * (sand ? 2.7 : 1) * dt) / Math.max(1, speed));
		ball.vx *= factor;
		ball.vy *= factor;
		if (Math.hypot(ball.x - course.cup[0], ball.y - course.cup[1]) < 12 && speed < 190) {
			ball.x = course.cup[0];
			ball.y = course.cup[1];
			return 'sunk';
		}
		return speed < 5 ? 'stopped' : '';
	}
	K.onChat(function (m) {
		if (phase !== 'aim' && phase !== 'vote') return;
		if (votes.vote(m)) {
			if (voters.size < 1000) voters.set(m.player.key, m.player);
			phase = 'vote';
		}
	});
	function update(dt) {
		clock += dt;
		if (phase === 'aim') return;
		if (phase === 'roll') {
			var steps = Math.ceil(dt * 120);
			for (var i = 0; i < steps && phase === 'roll'; i++) {
				var result = advanceBall(ball, dt / steps, (clock - dt + ((i + 1) * dt) / steps) * 0.8);
				if (result === 'sunk') endHole(true);
				else if (result === 'stopped') {
					if (strokes >= 8) endHole(false);
					else setOptions();
				}
			}
			trailTime += dt;
			if (trailTime > 0.05) {
				trail.push([ball.x, ball.y]);
				if (trail.length > 10) trail.shift();
				trailTime = 0;
			}
		} else if ((left -= dt) <= 0) {
			if (phase === 'vote') {
				shot = votes.result();
				ball.vx = options[shot].vx;
				ball.vy = options[shot].vy;
				strokes++;
				trail = [];
				phase = 'roll';
			} else nextHole();
		}
	}
	function draw() {
		var g = board.start('Hole ' + (hole + 1) + ' / 3');
		g.drawImage(turf, 0, 0);
		if (course.mill) {
			g.save();
			g.translate(course.mill[0], course.mill[1]);
			g.rotate(clock * 0.8);
			for (var i = 0; i < 4; i++) {
				g.rotate(Math.PI / 2);
				D.panel(g, 0, -6, 61, 12, 3, '#a04b36', '#593c31');
				g.fillStyle = '#fff0cf';
				for (var k = 15; k < 58; k += 9) g.fillRect(k, -5, 4, 10);
			}
			D.oval(g, 0, 0, 11, 11, '#f2c78d');
			g.restore();
		}
		if (phase === 'aim' || phase === 'vote') {
			options.forEach(function (v, i) {
				v.dots.forEach(function (p) {
					D.oval(g, p[0], p[1], 2.5, 2.5, colors[i]);
				});
				var end = v.dots[v.dots.length - 1];
				D.oval(g, end[0], end[1], 10, 10, colors[i]);
				D.label(g, i + 1, end[0], end[1], 15, '#183d33', 'center');
			});
		}
		if (phase === 'roll' && !K.calm)
			trail.forEach(function (p, i) {
				D.oval(g, p[0], p[1], 2 + i * 0.15, 2 + i * 0.15, 'rgba(252,255,224,.4)');
			});
		if (phase !== 'sunk') {
			D.oval(g, ball.x + 2.5, ball.y + 3, 8, 5, 'rgba(21,52,33,.4)');
			D.oval(g, ball.x, ball.y, 7, 7, '#feffe9');
			D.oval(g, ball.x - 2, ball.y - 2, 2, 2, 'white');
		}
		for (var j = 0; j < 3; j++) {
			var x = 27 + j * 225;
			D.panel(g, x, 404, 216, 42, 11, '#184d41', colors[j]);
			D.label(g, j + 1 + '  ' + names[j], x + 13, 425, 21, colors[j], 'left', 157);
			D.label(g, votes.totals[j], x + 200, 425, 22, '#fff7d6', 'right', 38);
		}
		if (phase === 'aim' || phase === 'vote')
			board.prompt(
				g,
				'Vote 1, 2 or 3',
				course.name + '   /   Stroke ' + (strokes + 1) + (phase === 'vote' ? '   /   ' + Math.ceil(left) + 's' : '')
			);
		else if (phase === 'roll') board.prompt(g, names[shot] + ' shot', course.name);
		else
			board.prompt(
				g,
				phase === 'sunk' ? (strokes === 1 ? 'Hole in one!' : 'In the cup in ' + strokes) : 'Stroke limit reached',
				hole === 2 ? 'Three-hole score: ' + total : 'Next hole in ' + Math.ceil(left) + 's'
			);
	}
	nextHole();
	if (K.demo)
		K.every(
			function () {
				if (phase === 'aim' || phase === 'vote')
					K.say(K.pick(K.names), String(Math.random() < 0.55 ? 1 : K.pick([2, 3])));
			},
			550,
			1100
		);
	K.loop(update, draw);
	K.start();
})();
