/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var alphabet = 'BCDFGHJKLMNPQRSTVWXYZ';
	function encode(n) {
		return String(n) + alphabet[(n * 7 + 13) % alphabet.length];
	}
	function decode(value) {
		var code = String(value || '')
			.toUpperCase()
			.replace(/[ -]/g, '');
		if (!/^[1-9][0-9]{2}[A-Z]$/.test(code)) return null;
		var n = parseInt(code.slice(0, 3), 10);
		if (encode(n) !== code) return null;
		return {
			code: code,
			symbol: n % 3,
			notches: (Math.floor(n / 3) % 3) + 1,
			edge: Math.floor(n / 9) % 3
		};
	}
	var symbols = ['Arc', 'Star', 'Ring'],
		edges = ['Rounded', 'Clipped', 'Stepped'];
	function border(g, edge) {
		g.beginPath();
		if (edge === 0) {
			g.moveTo(64, 20);
			g.arcTo(330, 20, 330, 190, 24);
			g.arcTo(330, 190, 30, 190, 24);
			g.arcTo(30, 190, 30, 20, 24);
			g.arcTo(30, 20, 330, 20, 24);
		} else if (edge === 1) {
			g.moveTo(53, 20);
			g.lineTo(307, 20);
			g.lineTo(330, 43);
			g.lineTo(330, 167);
			g.lineTo(307, 190);
			g.lineTo(53, 190);
			g.lineTo(30, 167);
			g.lineTo(30, 43);
		} else {
			g.moveTo(55, 20);
			[
				[305, 20],
				[305, 33],
				[319, 33],
				[319, 46],
				[330, 46],
				[330, 164],
				[319, 164],
				[319, 177],
				[305, 177],
				[305, 190],
				[55, 190],
				[55, 177],
				[41, 177],
				[41, 164],
				[30, 164],
				[30, 46],
				[41, 46],
				[41, 33],
				[55, 33]
			].forEach(function (p) {
				g.lineTo(p[0], p[1]);
			});
		}
		g.closePath();
	}
	function paintPlate(g, order) {
		g.clearRect(0, 0, 360, 210);
		var metal = g.createLinearGradient(25, 20, 320, 180);
		['#a07548', '#ecd09c', '#c49662', '#e0b984', '#8f6949'].forEach(function (c, i) {
			metal.addColorStop(i / 4, c);
		});
		border(g, order.edge);
		g.fillStyle = metal;
		g.fill();
		g.strokeStyle = '#664a3a';
		g.lineWidth = 4;
		g.stroke();
		g.save();
		g.clip();
		for (var i = 0; i < 52; i++) {
			var x = (i * 113) % 320,
				y = (i * 67) % 190;
			g.strokeStyle = '#f4d6ac55';
			g.lineWidth = 0.8;
			g.beginPath();
			g.moveTo(x, y);
			g.lineTo(x + 13, y - 3);
			g.stroke();
		}
		g.restore();
		g.strokeStyle = '#553b30';
		g.lineJoin = 'round';
		g.lineWidth = 10;
		g.beginPath();
		if (order.symbol === 0) g.arc(180, 126, 44, Math.PI, 2 * Math.PI);
		else if (order.symbol === 2) g.arc(180, 101, 35, 0, Math.PI * 2);
		else {
			for (i = 0; i < 10; i++) {
				var a = -Math.PI / 2 + (Math.PI * i) / 5,
					r = i % 2 ? 18 : 41;
				g.lineTo(180 + r * Math.cos(a), 100 + r * Math.sin(a));
			}
			g.closePath();
		}
		g.stroke();
		for (i = 0; i < order.notches; i++) {
			var xx = 180 + (i - (order.notches - 1) / 2) * 26;
			g.fillStyle = '#513c34';
			g.fillRect(xx - 6, 155, 12, 26);
			g.fillStyle = '#e3b782';
			g.fillRect(xx + 4, 157, 2, 24);
		}
	}
	window.SSNWeatherPress = {
		encode: encode,
		decode: decode,
		symbols: symbols,
		edges: edges,
		paintPlate: paintPlate
	};
})();
