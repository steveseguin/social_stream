/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay;
	var board = D.board('Spot the Change', 600, ['#302820', '#967952', '#ffedc5', '#d9c299'], 'Georgia, serif');
	var cabinet = new Image(),
		props = new Image();
	cabinet.src = 'art/clockwork-cabinet.webp';
	props.src = 'art/cabinet-objects.webp';
	var objects = [
		{ name: 'clock', match: /\b(clock|timepiece|mantel clock)\b/, change: 'The clock lost a hand' },
		{ name: 'kettle', match: /\b(kettle|teapot|tea pot)\b/, change: 'The kettle turned around' },
		{ name: 'radio', match: /\b(radio|wireless|antenna|aerial)\b/, change: 'The radio gained an antenna' },
		{ name: 'bottle', match: /\b(bottle|flask|potion|vial)\b/, change: 'The bottle changed color' },
		{ name: 'plant', match: /\b(plant|flower|flowerpot|houseplant|leaves)\b/, change: 'The plant disappeared' },
		{ name: 'hourglass', match: /\b(hourglass|hour glass|sand timer|sandglass)\b/, change: 'The hourglass tipped over' }
	];
	var study = K.num('study', K.demo ? 4 : 8, 3, 40),
		guess = K.num('guess', K.demo ? 7 : 22, 5, 90);
	var phase = 'loading',
		left = 0,
		round = 0,
		order = [],
		bag = [],
		target = -1,
		sign = '',
		clock = 0,
		demoDelay = 0,
		tintedBottle;
	function shuffle(items) {
		for (var i = items.length - 1; i > 0; i--) {
			var j = Math.floor(Math.random() * (i + 1)),
				v = items[i];
			items[i] = items[j];
			items[j] = v;
		}
		return items;
	}
	function startRound() {
		if (!bag.length) {
			bag = shuffle([0, 1, 2, 3, 4, 5]);
			if (bag[5] === target) bag.unshift(bag.pop());
		}
		target = bag.pop();
		order = shuffle([0, 1, 2, 3, 4, 5]);
		round++;
		phase = 'study';
		left = study;
		sign = '';
		demoDelay = K.rand(2.1, 4.3);
	}
	function reveal(p) {
		if (window.SSNSound) SSNSound.cue(p ? "answer" : "reveal");
		phase = 'reveal';
		left = 5;
		sign = p ? K.short(p.name, 18) : '';
		if (p) K.award(p, 3, true);
	}
	K.onChat(function (m) {
		if (phase !== 'guess' || m.event || m.private || !m.text || m.text.length > 100) return;
		var words = m.lower.replace(/^!guess\s+/, '').replace(/[-_]/g, ' ');
		var matches = objects.filter(function (o) {
			return o.match.test(words);
		});
		if (matches.length === 1 && matches[0] === objects[target]) reveal(m.player);
	});
	function update(dt) {
		clock += dt;
		if (phase === 'loading') {
			if (props.naturalWidth && cabinet.naturalWidth) {
				tintedBottle = K.layer(360, 360, function (g) {
					g.filter = 'hue-rotate(136deg)';
					g.drawImage(props, 0, 360, 360, 360, 0, 0, 360, 360);
					// Keep the cork its original color.
					g.filter = 'none';
					g.drawImage(props, 0, 360, 360, 80, 0, 0, 360, 80);
				});
				startRound();
			}
			return;
		}
		left -= dt;
		if (K.demo && phase === 'guess' && guess - left > demoDelay) {
			K.say(K.pick(K.names), objects[target].name);
			return;
		}
		if (left > 0) return;
		if (phase === 'study') {
			phase = 'dark';
			left = 0.8;
		} else if (phase === 'dark') {
			phase = 'guess';
			left = guess;
		} else if (phase === 'guess') reveal(null);
		else startRound();
	}
	function hand(g, x, y, angle, len, w) {
		g.beginPath();
		g.moveTo(x, y);
		g.lineTo(x + Math.sin(angle) * len, y - Math.cos(angle) * len);
		g.lineWidth = w;
		g.lineCap = 'round';
		g.strokeStyle = '#42291b';
		g.stroke();
	}
	function prop(g, id, slot, changed) {
		var x = 154 + (slot % 3) * 206,
			base = slot < 3 ? 254 : 435,
			size = 148,
			y = base - size * 0.46;
		if (changed && id === 4) return;
		g.save();
		g.translate(x, y);
		if (changed && id === 1) g.scale(-1, 1);
		if (changed && id === 5) {
			g.translate(0, 17);
			g.rotate(Math.PI / 2);
		}
		if (changed && id === 2) {
			hand(g, 30, -28, 0.46, 37, 4);
			D.oval(g, 46, -61, 4, 4, '#ebd5ad');
		}
		if (id === 3 && changed) g.drawImage(tintedBottle, -size / 2, -size / 2, size, size);
		else g.drawImage(props, (id % 3) * 360, Math.floor(id / 3) * 360, 360, 360, -size / 2, -size / 2, size, size);
		if (id === 0) {
			var cx = -0.7,
				cy = -6.5;
			hand(g, cx, cy, 1.05, 25, 4);
			if (!changed) hand(g, cx, cy, -0.98, 17, 5);
			D.oval(g, cx, cy, 3.1, 3.1, '#c59346');
		}
		g.restore();
	}
	function draw() {
		var g = board.start('Round ' + Math.max(1, round));
		g.save();
		K.rr(g, 17, 70, 686, 445, 12);
		g.clip();
		if (cabinet.naturalWidth) g.drawImage(cabinet, 17, 70, 686, 445);
		if (phase !== 'loading') {
			var changed = phase === 'guess' || phase === 'reveal';
			order.forEach(function (id, i) {
				if (phase === 'reveal' && id === target) {
					g.save();
					g.setLineDash([8, 6]);
					K.rr(g, 76 + (i % 3) * 206, i < 3 ? 111 : 292, 156, 151, 15);
					g.lineWidth = 3;
					g.strokeStyle = '#ffdf8a';
					g.stroke();
					g.restore();
				}
				prop(g, id, i, changed && id === target);
			});
			if (phase === 'dark') {
				g.fillStyle = '#101814';
				g.fillRect(17, 70, 686, 445);
			}
		}
		g.restore();
		var title, detail;
		if (phase === 'loading') {
			title = 'Opening the cabinet';
			detail = '';
		} else if (phase === 'study') {
			title = 'Remember the shelf';
			detail = 'Lights out in ' + Math.ceil(left) + 's';
		} else if (phase === 'dark') {
			title = 'Lights out';
			detail = '';
		} else if (phase === 'guess') {
			title = 'Which object changed?';
			detail = 'Type its name in chat   /   ' + Math.ceil(left) + 's';
		} else {
			title = objects[target].change;
			detail = sign ? 'Spotted by ' + sign : 'Time is up';
		}
		board.prompt(g, title, detail);
	}
	K.loop(update, draw);
	K.start();
})();
