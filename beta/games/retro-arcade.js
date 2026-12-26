/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = window.SSNArcade, status = document.getElementById('game-status');
	var R = window.SSNRetro = { time: 0, ink: '#100e29', white: '#fff9e3', gold: '#ffdc55', mint: '#68ffcc' };
	var screen = document.createElement('canvas'), g = R.g = screen.getContext('2d');
	var stage = K.stage({ place: function (w, h) {
		R.tall = h > w * 1.08;
		R.w = screen.width = R.tall ? 288 : 480;
		R.h = screen.height = R.tall ? 432 : 270;
		return K.fit({ W: w, H: h }, R.w, R.h);
	} });

	function box(x, y, w, h, color) {
		g.fillStyle = color;
		g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
	}
	R.box = box;
	R.disc = function (x, y, r, color) {
		var dot = K.sprite('disc:' + r + ':' + color, 2 * r + 1, 2 * r + 1, function (c) {
			c.fillStyle = color;
			for (var i = -r; i <= r; i++) {
				var dx = Math.round(Math.sqrt(r * r - i * i));
				c.fillRect(r - dx, r + i, dx * 2 + 1, 1);
			}
		});
		g.drawImage(dot, Math.round(x - r), Math.round(y - r));
	};
	R.sky = function (y, height, colors) {
		var grad = g.createLinearGradient(0, y, 0, y + height);
		colors.forEach(function (color, i) { grad.addColorStop(i / (colors.length - 1), color); });
		box(0, y, R.w, height, grad);
	};
	R.sprite = function (rows, palette) {
		return K.layer(rows[0].length, rows.length, function (c) {
			rows.forEach(function (row, y) {
				for (var x = 0; x < row.length; x++) {
					var color = palette[row[x]];
					if (color) { c.fillStyle = color; c.fillRect(x, y, 1, 1); }
				}
			});
		});
	};
	R.blit = function (img, x, y, scale) {
		scale = scale || 1;
		g.drawImage(img, Math.round(x - img.width * scale / 2), Math.round(y - img.height * scale / 2),
			Math.round(img.width * scale), Math.round(img.height * scale));
	};
	// Five columns per glyph, low bit at the top. Keep names in the system font for all scripts.
	var glyphs = {
		A:'7e0909097e',B:'7f49494936',C:'3e41414122',D:'7f4141221c',E:'7f49494941',F:'7f09090901',
		G:'3e4141497a',H:'7f0808087f',I:'41417f4141',J:'2040413f01',K:'7f08142241',L:'7f40404040',
		M:'7f0204027f',N:'7f0408107f',O:'3e4141413e',P:'7f09090906',Q:'3e4151215e',R:'7f09192946',
		S:'2649494932',T:'01017f0101',U:'3f4040403f',V:'1f2040201f',W:'7f2010207f',X:'6314081463',
		Y:'0304780403',Z:'6151494543',0:'3e5149453e',1:'00427f4000',2:'6251494946',3:'2241494936',
		4:'1814127f10',5:'2745454539',6:'3e49494932',7:'0101710907',8:'3649494936',9:'264949493e',
		'!':'00005f0000','?':'0201510906','+':'08083e0808','-':'0808080808','/':'6010080403',
		'.':'0000606000',':':'0036360000','<':'0814224100','>':'0041221408',"'":'0000030000'
	};
	R.text = function (str, x, y, scale, color, align) {
		str = String(str).toUpperCase();
		scale = scale || 1;
		var width = (6 * str.length - 1) * scale;
		x = Math.round(x - (align === 'left' ? 0 : align === 'right' ? width : width / 2));
		y = Math.round(y);
		for (var i = 0; i < str.length; i++) {
			var code = glyphs[str[i]];
			if (!code) continue;
			var a = x + i * 6 * scale;
			var mark = K.sprite('retro:' + code + (color || R.white), 5, 8, function (c) {
				c.shadowOffsetY = 1;
				c.shadowColor = R.ink;
				c.fillStyle = color || R.white;
				for (var u = 0; u < 5; u++) {
					var bits = parseInt(code.slice(u * 2, u * 2 + 2), 16);
					for (var v = 0; v < 7; v++) if (bits & (1 << v)) c.fillRect(u, v, 1, 1);
				}
			});
			g.drawImage(mark, a, y, 5 * scale, 8 * scale);
		}
	};
	R.name = function (name, x, y, width, color) {
		window.SSNArcadeDisplay.label(g, K.short(name, 22), x, y, 11, color || R.white, 'center', width);
	};
	R.status = function (s) { if (status.textContent !== s) status.textContent = s; };

	var audio;
	var effects = !K.demo && !K.params.has('preview') && K.params.get('ssnsfx') === '1';
	var muted = false;
	function toggleSound() {
		if (effects) {
			muted = !muted;
			R.status(muted ? "Sound off" : "Sound on");
			if (!muted && window.SSNSound) SSNSound.cue("choose");
			return;
		}
		if (audio) { audio.close(); audio = null; R.status('Sound off'); return; }
		if (!window.AudioContext) return;
		audio = new AudioContext();
		R.status('Sound on');
		R.chime(440, 660);
	}
	R.chime = function () {
		if (effects) {
			if (muted || !window.SSNSound) return;
			var n = arguments.length;
			SSNSound.cue(n === 1 ? "peg" : arguments[n-1] < arguments[0] ? "miss" : n >= 4 ? "win" : null, 160);
			return;
		}
		if (!audio) return;
		for (var i = 0; i < arguments.length; i++) {
			var t = audio.currentTime + i * 0.085, osc = audio.createOscillator(), gain = audio.createGain();
			osc.type = 'square';
			osc.frequency.value = arguments[i];
			gain.gain.setValueAtTime(0.032, t);
			gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.145);
			osc.connect(gain); gain.connect(audio.destination);
			osc.start(t); osc.stop(t + 0.15);
		}
	};
	// Countdown starts with the first valid move. Use arrival times for queued chat on a slow frame.
	R.timer = function (seconds) {
		var start = performance.now(), end = 0;
		return {
			reset: function () { start = performance.now(); end = 0; },
			accepts: function (msg) {
				var at = msg ? msg.receivedAt : performance.now();
				return at >= start && (!end || at < end);
			},
			open: function () { if (!end) end = performance.now() + seconds * 1000; },
			left: function () { return end ? Math.max(0, Math.ceil((end - performance.now()) / 1000)) : 0; },
			done: function () { return end && performance.now() >= end && !K.hasQueuedChatBefore(end); }
		};
	};
	R.run = function (game) {
		K.onChat(function (msg) {
			if (!msg.private && !msg.event && msg.text) game.chat(msg);
		});
		window.addEventListener('keydown', function (e) {
			if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
			if (e.key.toLowerCase() === 'm') toggleSound();
			else if (!game.key(e.key.toLowerCase())) return;
			e.preventDefault();
		});
		if (game.tap) {
			stage.canvas.style.touchAction = 'none';
			stage.canvas.addEventListener('pointerdown', function (e) {
				var b = stage.canvas.getBoundingClientRect();
				game.tap((e.clientX - b.left) * R.w / b.width, (e.clientY - b.top) * R.h / b.height);
			});
		}
		K.start();
		K.fx.scale = 0.24;
		K.loop(function (dt) {
			R.time += dt;
			K.fx.update(dt);
			game.step(dt);
		}, function () {
			var c = K.begin(stage);
			g.imageSmoothingEnabled = c.imageSmoothingEnabled = false;
			game.draw();
			K.fx.draw(g);
			c.drawImage(screen, 0, 0);
		});
	};
})();
