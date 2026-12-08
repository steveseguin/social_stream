/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade,
		D = window.SSNArcadeDisplay,
		T = window.SSNTabletop;
	var names = ['Upper', 'Middle', 'Lower'],
		laneY = [76, 103, 130];
	var town = T.artwork('art/courier-town.webp');
	var scenery = K.layer(336, 155, function (g) {
		function rect(x, y, w, h, c) {
			g.fillStyle = c;
			g.fillRect(x, y, w, h);
		}
		var i, x;
		rect(0, 0, 336, 57, '#383448');
		rect(0, 55, 336, 4, '#30334a');
		rect(0, 59, 336, 3, '#c38c83');
		for (i = 0; i < 3; i++) {
			rect(0, 62 + 27 * i, 336, 25, i % 2 ? '#404354' : '#464657');
			rect(0, 86 + 27 * i, 336, 2, '#333749');
		}
		rect(0, 145, 336, 10, '#292f3e');
		rect(0, 146, 336, 1, '#ad7f75');
		for (i = 0; i < 30; i++) {
			x = Math.floor(K.hash('roadx' + i) * 331);
			var row = 65 + Math.floor(K.hash('roady' + i) * 75);
			rect(x, row, 4, 1, '#505564');
		}
	});
	var pixel = K.layer(336, 155, function () {});
	function rect(g, x, y, w, h, c) {
		g.fillStyle = c;
		g.fillRect(Math.round(x), Math.round(y), w, h);
	}
	function wheel(g, x, y, frame) {
		rect(g, x - 3, y - 4, 6, 8, '#232a39');
		rect(g, x - 4, y - 2, 8, 4, '#232a39');
		rect(g, x - 2, y - 2, 4, 4, '#b6c6bc');
		rect(g, x - 1, y - 2, 2, 4, '#4b5461');
		if (frame) rect(g, x - 2, y, 4, 1, '#e0cfac');
		else rect(g, x, y - 2, 1, 4, '#e0cfac');
	}
	function rider(g, x, y, frame, impact) {
		g.save();
		g.translate(Math.round(x), Math.round(y));
		g.scale(1.18, 1.18);
		rect(g, -13, 3, 28, 2, '#303547');
		wheel(g, -7, 0, frame);
		wheel(g, 8, 0, frame);
		g.beginPath();
		g.moveTo(-7, 0);
		g.lineTo(-2, -6);
		g.lineTo(2, 0);
		g.lineTo(7, -7);
		g.lineTo(8, 0);
		g.strokeStyle = '#e8a668';
		g.lineWidth = 1.5;
		g.stroke();
		rect(g, -1, -10, 3, 7, '#223444');
		rect(g, 0, -4, 4, 2, '#cab996');
		rect(g, -4, -15, 7, 8, impact ? '#df7c76' : '#61b6b1');
		rect(g, 1, -12, 5, 2, '#8fd3be');
		rect(g, 6, -11, 3, 2, '#dab59c');
		rect(g, -9, -15, 6, 7, '#c79954');
		rect(g, -8, -14, 5, 2, '#f1c87f');
		rect(g, -1, -20, 6, 6, '#e1b395');
		rect(g, -3, -22, 7, 4, '#d67176');
		rect(g, -2, -21, 9, 2, '#f2948d');
		rect(g, 3, -18, 1, 1, '#49425a');
		g.restore();
	}
	function parcel(g, x, y) {
		rect(g, x - 8, y - 10, 16, 12, '#724b3f');
		rect(g, x - 8, y - 12, 15, 12, '#dfa957');
		rect(g, x - 6, y - 11, 4, 2, '#fad497');
		rect(g, x - 2, y - 12, 3, 12, '#f1d297');
		rect(g, x + 3, y - 5, 3, 2, '#8e6544');
	}
	function cone(g, x, y) {
		rect(g, x - 6, y, 13, 3, '#232f3c');
		rect(g, x - 5, y - 2, 11, 3, '#ef9675');
		rect(g, x - 3, y - 6, 7, 5, '#d97858');
		rect(g, x - 2, y - 8, 5, 3, '#fbe6bb');
		rect(g, x - 1, y - 11, 3, 4, '#de8067');
	}
	function make() {
		var rows = [],
			lane = 1;
		for (var i = 0; i < 6; i++) {
			var choices = [0, 1, 2].filter(function (n) {
				return Math.abs(n - lane) <= 1;
			});
			lane = K.pick(choices);
			var obstacle = K.pick(
				[0, 1, 2].filter(function (n) {
					return n !== lane;
				})
			);
			rows.push({ parcel: lane, cone: obstacle });
		}
		return { rows: rows, step: 0, lane: 1, old: 1, haul: 0, bumps: 0 };
	}
	function paint(g, s, t) {
		var c = pixel.getContext('2d');
		c.clearRect(0, 0, 336, 155);
		c.drawImage(scenery, 0, 0);
		var progress = t.outcome ? K.ease(Math.min(1, t.elapsed / 1.5)) : 0,
			frac = progress,
			scroll = Math.round(progress * 95);
		if (town.naturalWidth) {
			c.save();
			c.beginPath();
			c.rect(0, 0, 336, 60);
			c.clip();
			c.imageSmoothingEnabled = false;
			c.drawImage(town, -Math.round((s.step + progress) * 10), -17, 408, 79);
			c.restore();
		}
		for (var lane = 0; lane < 3; lane++) {
			for (var x = 3 - (scroll % 18); x < 335; x += 18) rect(c, x, 85 + 27 * lane, 7, 1, '#8c8484');
		}
		// See two crossings in advance. The rider takes at most one lane per block.
		for (var ahead = 0; ahead < 3; ahead++) {
			var block = s.rows[s.step + ahead];
			if (!block) continue;
			x = 150 + ahead * 95 - scroll;
			var collected = ahead === 0 && progress > 0.94 && s.lane === block.parcel;
			if (!collected) parcel(c, x, laneY[block.parcel]);
			cone(c, x, laneY[block.cone]);
			rect(c, x - 10, 148, 19, 7, '#5c4e59');
			c.font = 'bold 6px monospace';
			c.textAlign = 'center';
			c.fillStyle = '#e5c1a4';
			c.textBaseline = 'middle';
			c.fillText(s.step + ahead + 1, x, 151);
		}
		var riderLane = t.outcome ? K.lerp(s.old, s.lane, frac) : s.lane;
		rider(
			c,
			55,
			laneY[0] + 27 * riderLane,
			Math.floor(t.clock * (T.calm ? 0 : 8)) % 2,
			t.outcome && t.outcome.bump && progress > 0.8
		);
		g.save();
		g.imageSmoothingEnabled = false;
		g.drawImage(pixel, 23, 73, 674, 312);
		g.restore();
		D.panel(g, 34, 84, 191, 41, 4, '#27283ce8', '#ad8998');
		D.label(g, 'PARCELS  ' + s.haul + ' / 4', 46, 105, 20, '#ffdb97', 'left', 168, 'monospace');
		[0, 1, 2].forEach(function (i) {
			D.panel(g, 30, 73 + laneY[i] * 2 - 25, 26, 23, 3, '#312e41');
			D.label(g, i + 1, 43, 73 + laneY[i] * 2 - 13, 17, '#ffe0ab', 'center', 20, 'monospace');
		});
	}
	T.play({
		title: 'Night Courier',
		idleMotion: true,
		count: 3,
		colors: ['#2d2b40', '#a28493', '#ffdcad', '#d3c6ce'],
		font: 'monospace',
		make: make,
		describe: function (s) {
			return (
				'Bike in lane ' +
				(s.lane + 1) +
				'. ' +
				s.rows
					.slice(s.step, s.step + 2)
					.map(function (b, i) {
						return (
							(i ? 'Following' : 'Next') +
							' block: parcel in lane ' +
							(b.parcel + 1) +
							', cone in lane ' +
							(b.cone + 1)
						);
					})
					.join('. ') +
				'.'
			);
		},
		counter: function (s) {
			return 'Block ' + (s.step + 1) + ' / 6';
		},
		labels: function () {
			return names;
		},
		prompt: function () {
			return ['Steer into a parcel lane', 'Vote 1 to 3  /  One lane per block  /  Deliver 4 parcels'];
		},
		demo: function (s) {
			return s.rows[s.step].parcel;
		},
		paint: paint,
		after: function (s) {
			s.step++;
		},
		choose: function (s, i) {
			s.old = s.lane;
			s.lane += K.clamp(i - s.lane, -1, 1);
			var b = s.rows[s.step],
				got = s.lane === b.parcel,
				bump = s.lane === b.cone;
			if (got) s.haul++;
			if (bump) s.bumps++;
			var finish = s.step === 5,
				title = got ? 'Parcel collected!' : bump ? 'Traffic cone!' : 'Clear lane';
			if (finish) title = s.haul >= 4 ? 'Delivery complete!' : 'Shift complete';
			return {
				title: title,
				detail:
					s.haul +
					(s.haul === 1 ? ' parcel  /  ' : ' parcels  /  ') +
					s.bumps +
					(s.bumps === 1 ? ' cone  /  ' : ' cones  /  ') +
					(finish ? 'Next shift coming' : 'Next block ahead'),
				next: finish,
				award: finish && s.haul >= 4,
				bump: bump,
				seconds: finish ? 4.5 : 2.6
			};
		}
	});
})();
