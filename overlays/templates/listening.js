/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var SSO = window.SSO, K = SSO.kit, TAU = K.TAU;
	// Coordinates refer to the 640 by 360 gallery print. Keep the earcup and
	// the listener's gaze in frame when the same scene fills a vertical source.
	var scenes = [
		{ id: "afterhours", name: "Spin cycle (Lo-fi beats)", bpm: 76, tags: "rain night cozy cat city", focus: 0.812, ear: [509, 100, 22, "#ffac55"] },
		{ id: "sundial", name: "Lemon terrace (Bossa nova)", bpm: 104, tags: "summer ocean sunrise", focus: 0.068, ear: [85, 135, 32, "#ffcb56"] },
		{ id: "redline", name: "Redline (Synthwave)", bpm: 116, tags: "city neon night rain retro", focus: 0.906, ear: [562, 128, 29, "#45ebff"] },
		{ id: "hearth", name: "First snow (Acoustic folk)", bpm: 72, tags: "winter snow cozy cat", focus: 0.87, ear: [538, 96, 19, "#ff9f3f"] },
		{ id: "jelly", name: "Jellyfish lullaby (Dream pop)", bpm: 84, tags: "ocean night aquarium", focus: 0.111, ear: [111, 139, 23, "#ff9dcc"] },
		{ id: "wavelength", name: "Island sound (Dub)", bpm: 80, tags: "summer ocean vinyl", focus: 0.316, ear: [208, 126, 32, "#ffb032"] },
		{ id: "express", name: "Coast express (City pop)", bpm: 112, tags: "sunset ocean retro", focus: 0.829, ear: [513, 115, 22, "#ffe5ac"] },
		{ id: "bluehour", name: "Blue hour (Jazz)", bpm: 88, tags: "vinyl night analog cozy", focus: 0.125, ear: [98, 110, 25, "#ffbd47"] },
		{ id: "fieldwork", name: "Daisy chain (Indie folk)", bpm: 98, tags: "summer nature cat sunset", focus: 0.233, ear: [143, 130, 33, "#ff9763"] },
		{ id: "zenith", name: "Rings of dawn (Space ambient)", bpm: 60, tags: "space sci-fi", focus: 0.792, ear: [489, 120, 21, "#ffbf8a"] },
		{ id: "fern", name: "Rain garden (Piano)", bpm: 68, tags: "rain nature spring cozy cat", focus: 0.154, ear: [132, 83, 22, "#80ffb1"] },
		{ id: "cosmos", name: "Painted desert (Post-rock)", bpm: 92, tags: "stars nature night", focus: 0.242, ear: [194, 73, 15, "#ebb1fc"] },
		{ id: "tokyo", name: "Extra credit (Chiptune)", bpm: 144, tags: "arcade gaming neon retro cat", focus: 0.762, ear: [488, 88, 30, "#ff498b"] },
		{ id: "paper", name: "Between chapters (Classical)", bpm: 72, tags: "cozy cat study autumn", focus: 0.217, ear: [154, 124, 25, "#ffb849"] },
		{ id: "voltage", name: "Concrete pulse (Techno)", bpm: 132, tags: "industrial neon night", focus: 0.13, ear: [114, 93, 29, "#ff3625"] },
		{ id: "mango", name: "Side B (R&B)", bpm: 82, tags: "vinyl cat cozy", focus: 0.676, ear: [395, 142, 24, "#ffa7bc"] },
		{ id: "alpine", name: "First lift (Melodic house)", bpm: 124, tags: "snow winter sunrise nature cat", focus: 0.812, ear: [492, 117, 18, "#ff9955"] },
		{ id: "koi", name: "Lotus lantern (Meditation)", bpm: 60, tags: "nature fireflies night", focus: 0.153, ear: [144, 83, 13, "#ffce3e"] },
		{ id: "vinyl", name: "Water tower (Hip-hop)", bpm: 90, tags: "city sunset", focus: 0.783, ear: [492, 64, 22, "#ff4624"] },
		{ id: "tide", name: "Moon tide (Sleep)", bpm: 52, tags: "ocean night cat cozy", focus: 0.02, ear: [76, 132, 22, "#fcc488"] },
		{ id: "solstice", name: "Polar lights (Orchestral)", bpm: 74, tags: "nature winter night aurora", focus: 0.901, ear: [552, 109, 22, "#85ffe1"] },
		{ id: "maple", name: "Maple tea (Acoustic guitar)", bpm: 80, tags: "nature autumn cozy cat", focus: 0.88, ear: [531, 111, 18, "#ffb33c"] },
		{ id: "diner", name: "Last booth (Blues rock)", bpm: 106, tags: "retro neon rain night", focus: 0.16, ear: [124, 110, 25, "#ff3838"] },
		{ id: "sketch", name: "Paris in pencil (Chamber pop)", bpm: 79, tags: "drawing artist sketchbook work study summer bird", focus: 0.675, ear: [0, 0, 0, "#ff983a"] },
		{ id: "workshop", name: "First take (Future soul)", bpm: 103, tags: "studio piano keyboard producer night work", focus: 0.302, ear: [131, 99, 31, "#ffa5df"] },
		{ id: "gym", name: "Morning miles (Dance)", bpm: 128, tags: "exercise treadmill running workout sunrise", focus: 0.464, ear: [0, 0, 0, "#ff9a54"] },
		{ id: "novel", name: "The herbarium (Chamber folk)", bpm: 84, tags: "reading book research study cat spring", focus: 0.765, ear: [0, 0, 0, "#ffd070"] },
		{ id: "feed", name: "One more post (Chillhop)", bpm: 92, tags: "phone scrolling night social rain", focus: 0.399, ear: [188, 123, 21, "#ffd485"] },
		{ id: "sleeper", name: "Night train (Sleep)", bpm: 52, tags: "sleeping travel stars moon cozy cat snow lake", focus: 0.058, ear: [0, 0, 0, "#ffb259"] },
		{ id: "fireside", name: "Ember blanket (Soft piano)", bpm: 68, tags: "sleeping cat fireplace cozy winter snow", focus: 0.714, ear: [431, 150, 20, "#ffb55c"] }
	];

	SSO.register({
		id: "listening",
		name: "Listening scenes",
		category: "worlds",
		description: "Animated listening scenes for working, relaxing and sleeping. Choose a soundtrack and room sounds, or sync the pulse to your own music.",
		size: [1920, 1080],
		fields: [
			{ key: "scene", label: "Scene", type: "select", group: "Scene", default: scenes[0].id,
				options: scenes.map(function (s) { return [s.id, s.name]; }) },
			{ key: "sync", label: "Beat source", type: "select", group: "Music", default: "scene",
				options: [["scene", "Scene tempo"], ["tempo", "Set BPM"], ["mic", "Microphone"], ["share", "Tab or system audio"], ["off", "Off"]],
				help: "For audio, choose Open or use Interact in OBS. Move the pointer over the scene and click the audio button. Include audio when sharing." },
			{ key: "bpm", label: "Beats per minute", type: "range", group: "Music", default: 90, min: 40, max: 200, step: 1, show: { sync: "tempo" } },
			{ key: "strength", label: "Pulse strength", type: "range", group: "Music", default: 1, min: 0.1, max: 2, step: 0.1, show: { sync: ["scene", "tempo", "mic", "share"] } },
			{ key: "speed", label: "Motion speed", type: "range", group: "Motion", default: 1, min: 0, max: 2, step: 0.1 },
			K.frameRateField()
		],
		presets: scenes.map(function (s) {
			return { name: s.name, tags: ["music", "lo-fi", "headphones", "vertical"].concat(s.tags.split(" ")),
				thumbnail: "thumbs/listening/" + s.id + ".webp", values: { scene: s.id } };
		}),
		render: function (root, c, ctx) {
			var scene = scenes.find(function (s) { return s.id === c.scene; }) || scenes[0];
			var art = new Image();
			art.alt = scene.name;
			art.style.cssText = "position:absolute;width:100%;height:100%;object-fit:cover";
			art.style.objectPosition = (100 * scene.focus) + "% 40%";
			art.onerror = function () {
				art.onerror = null;
				art.src = "thumbs/listening/" + scene.id + ".webp";
			};
			var layered = scene.id === "gym" || scene.id === "novel" || scene.id === "sleeper" || scene.id === "sketch";
			var poster = !SSO.listeningMotion && layered;
			if (poster) art.onerror();
			else art.src = "scenery/listening/" + scene.id + ".webp";
			root.appendChild(art);
			var reactive = c.sync !== "off";
			var still = !c.speed && !reactive;
			if (still && !layered) return;
			var stage = K.scene(root, { transparent: true, fps: 30, paced: true, variableFps: "listening" });
			var read, bpm = c.sync === "tempo" ? c.bpm : scene.bpm;
			if (reactive && !ctx.preview && (c.sync === "mic" || c.sync === "share")) read = audioInput(root, c.sync);
			var beat = { bass: 0, high: 0 };
			var draw = effects(stage.g, scene, beat, art);
			var wLast, hLast, lastCue = 0, painted = false;
			var cueTime = { feed: [5.9, 36], novel: [10, 26], sketch: [2, 16], workshop: [0.5, 16], gym: [1, 18] };
			var timing = cueTime[scene.id] || [4.5, 21];
			stage.frame = function (g, dt, time) {
				if (!art.naturalWidth || (still && painted && wLast === stage.cv.width && hLast === stage.cv.height)) return;
				// Match the image's cover crop, including narrow and ultrawide sources.
				var w = stage.cv.width, h = stage.cv.height, ratio = art.naturalWidth / art.naturalHeight;
				var width = Math.max(w, h * ratio), height = width / ratio;
				g.setTransform(1, 0, 0, 1, 0, 0);
				g.clearRect(0, 0, w, h);
				g.setTransform(width / 640, 0, 0, height / 360, (w - width) * scene.focus, (h - height) * 0.4);
				var seconds = time * c.speed, phase = time * bpm / 60;
				beat.count = seconds * bpm / 60;
				var track = ctx.soundtrack;
				if (c.sync === "scene" && track && track.bpm && !track.audio.paused && track.audio.readyState >= 2) {
					phase = track.audio.currentTime * track.bpm / 60;
					if (c.speed === 1) beat.count = phase;
				}
				beat.bass = Math.pow(0.5 + 0.5 * Math.cos(phase * TAU), 3);
				beat.high = Math.pow(0.5 + 0.5 * Math.cos((phase + 0.16) * TAU * 2), 4);
				beat.live = false;
				if (read) read(beat, dt);
				beat.bass *= reactive ? c.strength : 0;
				beat.high *= reactive ? c.strength : 0;
				painted = draw(seconds);
				wLast = w; hLast = h;
				if (c.ssnsfx && !ctx.preview && window.SSNSound && seconds >= timing[0]) {
					var cue = 1 + Math.floor((seconds - timing[0]) / timing[1]);
					if (cue !== lastCue) window.SSNSound.cue(null, 4000);
					lastCue = cue;
				}
			};
		}
	});

	// The display owns the input. A saved URL only chooses which button is available.
	function audioInput(root, mode) {
		var share = mode === "share", name = share ? "Share audio" : "Start microphone";
		var button = document.createElement("button"), timer, disposed = false, current = null;
		button.type = "button";
		button.style.cssText = "position:absolute;left:14px;bottom:14px;max-width:calc(100% - 28px);padding:9px 15px;border:1px solid #fff9;border-radius:6px;background:#14131ded;color:white;font:600 15px system-ui;cursor:pointer;opacity:0;pointer-events:none";
		button.textContent = name;
		root.appendChild(button);

		function reveal() {
			clearTimeout(timer);
			button.style.opacity = "1";
			button.style.pointerEvents = "auto";
			timer = setTimeout(function () {
				if (document.activeElement === button) return;
				button.style.opacity = "0";
				button.style.pointerEvents = "none";
			}, 3200);
		}
		function stop(message) {
			var input = current;
			current = null;
			if (input) {
				if (input.stream) input.stream.getTracks().forEach(function (track) { track.stop(); });
				if (input.context) input.context.close().catch(function () {});
			}
			button.textContent = message || name;
			if (!disposed) reveal();
		}
		async function toggle() {
			button.blur();
			if (current) { stop(); return; }
			var devices = navigator.mediaDevices, Audio = window.AudioContext || window.webkitAudioContext;
			if (!Audio || !devices || !(share ? devices.getDisplayMedia : devices.getUserMedia)) {
				stop("Audio unavailable here"); return;
			}
			var input = current = {};
			button.textContent = "Cancel";
			try {
				input.context = new Audio();
				var ready = input.context.resume().then(function () { return true; }, function () { return false; });
				var stream = await (share ? devices.getDisplayMedia({ audio: true, video: true, systemAudio: "include" }) :
					devices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }));
				// Screen pickers require a video track. Never display or retain it.
				stream.getVideoTracks().forEach(function (track) { track.stop(); });
				if (current !== input) { stream.getTracks().forEach(function (track) { track.stop(); }); return; }
				input.stream = stream;
				var track = stream.getAudioTracks()[0];
				if (!track || track.readyState === "ended") { stop("No audio. Try again with audio enabled"); return; }
				track.onended = function () { if (current === input) stop(); };
				if (!(await ready)) throw new Error("Audio unavailable");
				if (current !== input) return;
				var node = input.context.createAnalyser();
				node.fftSize = 2048;
				node.smoothingTimeConstant = 0.35;
				node.minDecibels = -90;
				node.maxDecibels = -12;
				input.bins = new Uint8Array(node.frequencyBinCount);
				input.source = input.context.createMediaStreamSource(stream);
				input.source.connect(node);
				input.node = node;
				button.textContent = share ? "Stop sharing" : "Stop microphone";
				reveal();
			} catch (err) {
				if (current === input) stop("Audio not started. Try again");
			}
		}
		root.addEventListener("pointermove", reveal);
		root.addEventListener("pointerdown", reveal);
		button.onfocus = button.onblur = reveal;
		button.onclick = toggle;
		function release() { stop(); }
		window.addEventListener("pagehide", release);
		SSO.onCleanup(root, function () {
			disposed = true;
			stop();
			clearTimeout(timer);
			root.removeEventListener("pointermove", reveal);
			root.removeEventListener("pointerdown", reveal);
			window.removeEventListener("pagehide", release);
		});

		// Short attack, softer release. Track each band's recent floor so a
		// sustained sound settles and a new note stands out even at low volume.
		var low = {}, high = {};
		function energy(input, band, from, to, dt) {
			var scale = input.node.fftSize / input.context.sampleRate;
			var first = Math.max(1, Math.round(from * scale)), end = Math.min(input.bins.length, Math.ceil(to * scale));
			var sum = 0;
			for (var i = first; i < end; i++) sum += input.bins[i] * input.bins[i];
			var rms = Math.sqrt(sum / Math.max(1, end - first)) / 255;
			band.mean = K.lerp(band.mean || 0, rms, 1 - Math.exp(-dt * 2));
			var level = K.clamp(0.38 * rms + 2.7 * (rms - band.mean), 0, 1);
			band.value = Math.max(level, (band.value || 0) * Math.exp(-dt * 5));
			return band.value;
		}
		return function (beat, dt) {
			if (!current || !current.node) return;
			current.node.getByteFrequencyData(current.bins);
			beat.bass = energy(current, low, 40, 240, dt);
			beat.high = energy(current, high, 400, 5200, dt);
		};
	}

	function effects(g, scene, beat, art) {
		var t, sin = Math.sin, cos = Math.cos;
		var rand = K.seeded(scene.id), seeds = [], masks = {};
		for (var i = 0; i < 300; i++) seeds.push({ x: rand(), y: rand(), z: rand(), a: rand() });
		function fade(v) { return Math.min(1, Math.max(0, v)); }
		function light(x, y, rx, ry, color, power) {
			if (power <= 0) return;
			g.globalAlpha = fade(power);
			g.drawImage(K.glow(color, 128, 0.12), x - rx, y - ry, rx * 2, ry * 2);
		}
		function line(x, y, x2, y2, width, color, alpha) {
			g.globalAlpha = fade(alpha);
			g.strokeStyle = color;
			g.lineWidth = width;
			g.beginPath();
			g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
		}
		function dot(x, y, rx, ry, color, alpha) {
			g.globalAlpha = fade(alpha);
			g.fillStyle = color;
			g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
		}
		function mask(outline, rule) {
			g.save();
			if (!masks[outline]) masks[outline] = new Path2D(outline);
			g.clip(masks[outline], rule || "nonzero");
		}
		// Fast streaks outdoors and slower, beaded trails on the glass.
		function rain(w, h, tilt) {
			for (var i = 0; i < 265; i++) {
				var p = seeds[i], bead = i < 64;
				var u = (p.a + t * (bead ? 0.1 + p.z * 0.12 : 1.3 + p.z * 1.4)) % 1;
				var x = w * p.x, y = u * (h + 24), len = 6 + p.z * 12;
				if (bead) {
					y = p.y * h + (u * u * u - 0.5) * 60;
					x += sin(y * 0.14 + p.z) * 0.48;
					var a = sin(u * Math.PI);
					line(x, y, x, y - len * u, 0.7, "#d0efff", a * 0.32);
					dot(x, y, 0.7, 1.2, "#ebfbff", a * 0.65);
				} else {
					x -= (u - 0.5) * tilt * h;
					line(x, y, x + tilt * len, y - len, 0.35 + p.z * 0.45, "#cae6ff", 0.14 + p.y * 0.24);
				}
			}
		}
		function snow(w, h) {
			for (var i = 0; i < 180; i++) {
				var p = seeds[i], z = p.z * p.z;
				var x = (p.x * (w + 50) + t * (3 + z * 6)) % (w + 50) - 25 + 9 * sin(t * 0.9 + i);
				var y = (p.y * (h + 10) + t * (9 + z * 29)) % (h + 10) - 5;
				dot(x, y, 0.4 + z, 0.5 + z, "#f1f9ff", 0.4 + p.a * 0.5);
			}
		}
		// Successive puffs carry the air's earlier direction up from the rim.
		// A broad translucent plume thins and disperses at the top.
		function steam(x, y, h) {
			var plume = K.glow("#ffeedc",64,.18);
			g.save();
			for (var j = -1; j <= 1; j++) {
				for (var i = 0; i < 57; i++) {
					var u = i/57, wind = t - 2.7*u - 1.33*u*u;
					var dx = (j*.035 + .11*sin(wind*1.83+j*.63) + .063*sin(wind*3.22))*h*(u+.16);
					var r = h*(.069+.11*u+.016*sin(wind*4+j));
					g.globalAlpha = (j ? .029 : .057)*sin(Math.PI*Math.sqrt(u))*(1+.4*sin(wind*2.1+j));
					g.drawImage(plume,x+dx-r,y-h*u-r,2*r,2*r);
				}
			}
			g.restore();
		}
		function drift(color, count, fireflies) {
			for (var i = 0; i < count; i++) {
				var p = seeds[i], r = 0.35 + p.z * 0.8;
				var x = p.x * 640 + sin(t * 0.46 + i) * (fireflies ? 24 : 7);
				var y = (p.y * 400 + 400 - (t * (fireflies ? 1 : 3 + p.z * 5)) % 400) % 400 - 20 + 12 * cos(t * 0.66 + i * 7);
				var a = Math.pow(0.5 + 0.5 * cos(t * (1.2 + p.a) + i * 7.8), 3);
				if (fireflies) light(x, y, 11, 11, color, a * (0.56 + 0.3 * beat.high));
				dot(x, y, r, r, color, a * (fireflies ? 1 : 0.64));
			}
		}
		function water(x, y, w, h, color) {
			for (var i = 0; i < 165; i++) {
				var p = seeds[i], s = t * (2.1 + p.z * 2) + i;
				var power = Math.pow(0.5 + 0.5 * sin(s), 5);
				var rx = x + p.x * w + sin(s * 0.31) * 6, ry = y + h * p.y + cos(s * 0.4);
				var len = (0.8 + p.y * 3.5) * power;
				dot(rx, ry, len, 0.34 + p.z * 0.36, color, power * 0.9);
				if (p.a < 0.17) light(rx, ry, 11, 6, color, power * (0.48 + beat.high * 0.36));
			}
		}
		function stars(x, y, w, h) {
			for (var i = 0; i < 130; i++) {
				var p = seeds[i], a = Math.pow(0.5 + 0.5 * sin(t * (0.6 + p.z) + i), 2);
				var sx = x + w * p.x, sy = y + h * p.y;
				if (i < 16) light(sx, sy, 3, 5, "#b8dfff", a * (0.6 + beat.high * 0.36));
				dot(sx, sy, 0.56, 0.56, "#e4faff", a * 0.85);
			}
			var phase = (t + 11) % 17;
			if (phase < 1) {
				var mx = x + w * (0.88 - phase * 0.52), my = y + h * (0.14 + phase * 0.5);
				var tail = g.createLinearGradient(mx, my, mx + w * 0.16, my - h * 0.15);
				tail.addColorStop(0, "#ffffff"); tail.addColorStop(1, "#c4e3ff00");
				line(mx, my, mx + w * 0.16, my - h * 0.15, 0.8, tail, sin(Math.PI * phase));
			}
		}

		// Animate the label and a catchlight on the grooves at 33 1/3 rpm.
		function record(x, y, rx, ry, label, striped) {
			g.save(); g.translate(x, y); g.scale(rx, ry);
			g.rotate(t * TAU / 1.8);
			if (striped) {
				g.globalAlpha = 1;
				["#d54521", "#35804f"].forEach(function (color, i) {
					g.fillStyle = color;
					g.beginPath(); g.arc(0, 0, label, i * Math.PI, (i + 1) * Math.PI); g.fill();
				});
				g.fillStyle = "#f6c43b";
				g.fillRect(-label * 0.93, -label * 0.25, label * 1.86, label * 0.5);
			}
			dot(0, label * 0.7, label * 0.08, label * 0.12, "#fbe4aa", 0.85);
			g.strokeStyle = "#ffeec0"; g.lineWidth = 0.045; g.globalAlpha = 0.44;
			g.beginPath(); g.arc(0, 0, label * 0.73, 3.4, 4.8); g.stroke();
			g.globalAlpha = 0.2; g.lineWidth = 0.008;
			for (var i = 0; i < 5; i++) {
				g.beginPath(); g.arc(0, 0, 0.56 + i * 0.071, 0.1 * i, 0.1 * i + 0.45); g.stroke();
			}
			g.restore();
		}
		function glance(outline, dx) {
			mask(outline);
			g.drawImage(art,dx,0,640,360);
			g.restore();
		}
		// A lid crosses the iris on the way down, then opens more slowly.
		// Keep the lash on the moving edge and vary pauses between blinks.
		function blink(x, y, skin, lid, lashes) {
			var u = (t + (x%7)*.16) % 27;
			function close(at, stay) {
				return fade((u-at+.103)/.103)*fade((at+stay+.17-u)/.17);
			}
			var listening = /^(express|hearth|koi|redline|alpine|maple)$/.test(scene.id);
			var d = Math.max(close(3.2,.057),close(8.76,listening ? 2.43 : .072),close(14.77,.04),
				close(15.15,.04),close(19.22,.064),close(24.8,.078));
			if (d < .35) {
				// A small change of focus precedes the head turn. Only the
				// inside of each eye moves, under the original lash and rim.
				var focus = fade((u-1.37)*10)*fade((4.81-u)*8) + .67*fade((u-17.3)*9)*fade((21.1-u)*6);
				if (scene.id === "paper") {
					var lineTime = t%4.78;
					focus = (Math.floor(lineTime*1.1)/5 + .14*fade((lineTime-3.9)*6))*fade((4.78-lineTime)*9);
				}
				if (focus > 0) {
					g.save(); g.globalAlpha = 1;
					switch (scene.id) {
					case "express": glance("M449 98Q455 96 465 99L451 106L449 106Z",1.49*focus); break;
					case "alpine": glance("M423 94Q429 94 436 96L423 99Z",1.07*focus); break;
					case "tokyo": glance("M411 90Q411 79 427 80L412 91ZM386 100L393 99L394 105L389 108Z",2.09*focus); break;
					case "redline": glance("M455 97L469 97L455 102Z",1.78*focus); break;
					case "jelly": glance("M138 112L155 107L156 114L142 113Z",-1.28*focus); break;
					case "maple": glance("M489 95L495 97L489 99Z",.74*focus); break;
					case "koi": glance("M168 69L173 66L173 70Z",-.59*focus); break;
					case "solstice": glance("M496 81L504 82L495 84Z",.91*focus); break;
					case "hearth": glance("M488 93L496 91L489 95Z",1.03*focus); break;
					case "paper": glance("M209 124L217 126L216 129L208 126ZM234 133L241 135L240 138L233 135Z",.94*focus); break;
					}
					g.restore();
				}
			}
			if (!d) return;
			d *= d*(3-2*d);
			g.save();
			g.translate(x-60,y-98/3);
			g.scale(1/3,1/3);
			g.globalAlpha = fade(3*d);
			var path = new Path2D(lid);
			g.save();
			g.clip(path);
			g.fillStyle = skin;
			if (scene.id === "tokyo") {
				g.fillRect(148,19,110,25+62*d);
				g.fillRect(80,95,65,14+48*d);
			} else {
				g.fillRect(90,49,185,36+41*d);
				if (scene.id === "express") g.fillRect(110,106,25,34*d);
				if (scene.id === "paper") g.fillRect(191,105,55,31*d);
			}
			g.restore();
			var lash = new Path2D(lashes);
			g.save();
			g.translate(0,(scene.id === "tokyo" ? 29 : 15)*(d-1));
			g.fillStyle = "#2d171a"; g.fill(lash);
			g.restore();
			g.restore();
			if (scene.id === "paper") {
				// The brass rims lie in front of the eyelids.
				mask("M209 119L211 120Q206 124 205 130L203 130Q204 123 209 119ZM232 132L233 132L231 139L229 138Z");
				g.globalAlpha = fade(3*d);
				g.drawImage(art,0,0,640,360);
				g.restore();
			}
		}
		function flight(x, y, w, size) {
			for (var i = 0; i < 4; i++) {
				var u = (t + i * 1.14 + 4) % 18 / 18, a = Math.sin(Math.PI * u);
				var sx = x + w * u, sy = y + 4 * sin(t * 0.64 + i) - i * 2;
				var lift = size * (0.14 + 0.94 * sin(t * 6.4 + i * 2.3));
				g.globalAlpha = a * 0.72; g.strokeStyle = "#394052"; g.lineWidth = size * 0.29;
				g.beginPath(); g.moveTo(sx - size, sy - lift);
				g.quadraticCurveTo(sx - size * 0.3, sy - lift, sx, sy);
				g.quadraticCurveTo(sx + size * 0.3, sy - lift, sx + size, sy - lift); g.stroke();
			}
		}
		function mapleLeaves() {
			var colors = ["#f78418", "#e64512", "#af2410", "#ffb312"];
			for (var i = 0; i < 39; i++) {
				var p = seeds[i], v = t * (0.95 + p.z), radius = 2.2 + p.z * p.z * 3.6;
				var y = (p.y * 420 + t * (15 + p.z * 23)) % 420 - 30;
				var x = (p.x * 760 + t * (10 + p.a * 16)) % 760 - 60 + sin(v + i) * 19;
				g.save(); g.translate(x, y); g.rotate(sin(v * 1.3) + i + 0.4 * v);
				g.scale(radius, radius * cos(v * 1.2 + i)); g.fillStyle = colors[i % 4];
				g.globalAlpha = 0.62 + p.z * 0.35;
				var shape = "M-1 0L-.5-.2L-.7-.68L-.12-.47L.16-1L.36-.34L1 0L.36.34L.16 1L-.12.47L-.7.68L-.5.2Z";
				if (!masks[shape]) masks[shape] = new Path2D(shape);
				g.fill(masks[shape]); g.restore();
			}
		}
		function hearth() {
			mask("M33 228Q44 204 77 201V248L34 264ZM85 201Q96 199 104 202V285L85 280ZM110 204Q123 208 125 220V286L110 284Z");
			for (var i = 0; i < 15; i++) {
				var p = seeds[i], x = 38 + p.x * 82, y = 277 - p.y * 18;
				var u = t * 6 + i * 4, h = (0.7 + 0.24 * sin(u) + 0.15 * sin(1.7 * u)) * (22 + 30 * p.z);
				var dx = 7 * sin(u * 0.82);
				g.globalAlpha = 0.32 + 0.12 * sin(u);
				g.fillStyle = i < 7 ? "#ff731a" : "#ffdc61";
				g.beginPath(); g.moveTo(x - 5, y);
				g.bezierCurveTo(x - 8, y - h * 0.46, x + dx, y - h * 0.51, x - dx, y - h);
				g.bezierCurveTo(x - dx * 0.3, y - h * 0.54, x + 11, y - h * 0.4, x + 5, y);
				g.quadraticCurveTo(x, y + 6, x - 5, y); g.fill();
			}
			g.restore();
			light(81, 253, 113, 103, "#ff8e22", 0.21 + 0.06 * sin(16 * t) + beat.bass * 0.24);
		}

		function aquarium() {
			mask("M170 65L293 0H640V254L287 220L260 195L173 184L192 122Z");
			for (var i = 0; i < 62; i++) {
				var p = seeds[i], u = (p.y + t * (0.03 + p.a * 0.05)) % 1;
				var x = 196 + p.x * 444 + 6 * sin(11 * u + i), y = 260 - u * 270;
				var r = 0.42 + 1.7 * p.z * p.z;
				g.strokeStyle = "#a8e7ff"; g.lineWidth = 0.46; g.globalAlpha = 0.55 * sin(u * Math.PI);
				g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
				dot(x - 0.4 * r, y - 0.4 * r, r * 0.32, r * 0.32, "#fcffff", g.globalAlpha);
			}
			// A school of fish in the distance, with a ripple through the formation.
			for (var j = 0; j < 14; j++) {
				var f = seeds[j], v = t - f.x * 2;
				var fx = ((v + 21) % 22) * 26 + 126, fy = 161 + 15 * sin(v * 0.55) + 19 * f.y;
				var tail = 1.8 * sin(t * 10 + j);
				dot(fx, fy, 3.2, 0.87, "#72cdfb", 0.52);
				line(fx - 2.5, fy, fx - 4.7, fy + tail, 0.83, "#a3e1ff", 0.6);
			}
			for (var k = 0; k < 5; k++) {
				var sx = 244 + k * 88 + sin(t * 0.6 + k) * 15;
				var beam = g.createLinearGradient(sx, 0, sx - 97, 220);
				beam.addColorStop(0, "#8de5ff"); beam.addColorStop(1, "#8de5ff00");
				line(sx, -2, sx - 97, 220, 14 + 11 * sin(k), beam, 0.06 + 0.04 * sin(t + k));
			}
			g.restore();
			light(511, 61, 114, 84, "#ff84cb", 0.14 + 0.1 * sin(1.84 * t) + 0.21 * beat.bass);
			light(260, 135, 50, 39, "#ff7cc7", 0.18 + 0.13 * sin(1.47 * t) + 0.12 * beat.high);
			light(491, 324, 87, 42, "#ffa2ca", 0.08 + 0.07 * sin(1.84 * t) + 0.1 * beat.bass);
			light(161, 132 + 19 * sin(t * 0.77), 54, 74, "#f58ad0", 0.13 + 0.08 * sin(1.84 * t) + 0.12 * beat.high);
		}
		function lasers(x, y, side) {
			for (var i = 0; i < 6; i++) {
				var angle = 0.37 + 0.15 * i + 0.22 * sin(t * 0.94 + i * 0.2);
				var dx = x + side * 232 * cos(angle), dy = y - 232 * sin(angle);
				var beam = g.createLinearGradient(x, y, dx, dy);
				beam.addColorStop(0, "#ffe1c7"); beam.addColorStop(0.17, "#ff422a"); beam.addColorStop(1, "#ff170000");
				line(x, y, dx, dy, 1.1, beam, 0.42 + beat.high * 0.35);
			}
			light(x, y, 70, 49, "#ff2020", 0.22 + beat.bass * 0.4);
		}
		function aurora() {
			mask("M0 0H592L565 42L488 46L439 133L378 165L280 170L116 104L0 85Z");
			for (var i = 0; i < 142; i++) {
				var x = i * 3.7, wave = sin(x * 0.023 + t * 0.48);
				var y = 76 - 39 * cos(x * 0.013) + 12 * wave + 7 * sin(x * 0.04 - t * 0.66);
				var power = (0.7 + 0.22 * sin(i * 2.3 + t)) * (0.62 + 0.3 * wave + beat.bass * 0.2);
				var curtain = g.createLinearGradient(x, y, x + 22, y - 83);
				curtain.addColorStop(0, "#81ffd800"); curtain.addColorStop(0.2, "#8affbf");
				curtain.addColorStop(0.62, "#be8cff6b"); curtain.addColorStop(1, "#9971f700");
				line(x, y, x + 22, y - 83, 11, curtain, power * 0.17);
			}
			stars(0, 0, 590, 105); g.restore();
			light(206 + 39 * sin(t * 0.52), 246, 74, 25, "#69ffa6", 0.15 + 0.08 * sin(t * 0.56) + beat.bass * 0.09);
		}
		function radar() {
			var a = t * 1.2;
			for (var i = 0; i < 18; i++) {
				var sweep = a - i * 0.03;
				line(626, 149, 626 + 16 * cos(sweep), 149 + 16 * sin(sweep), 0.8, "#ffad67", 0.56 * (1 - i / 18));
			}
			light(615, 100, 5, 5, "#ffcc75", 0.5 + 0.5 * sin(4 * t));
			light(630, 99, 5, 5, "#ffcc75", beat.high * 0.66);
		}
		function lightRail(night) {
			if (night) {
				for (var i = 0; i < 18; i++) {
					var p = seeds[i], x = (p.x * 610 + t * (120 + 201 * p.z)) % 610 - 100;
					var y = 174 + 42 * p.a - x * 0.055;
					var color = i % 3 === 0 ? "#5becff" : "#ff3675";
					line(x, y, x - 22 - p.a * 34, y + 2, 0.7 + p.y, color, 0.6);
					light(x, y, 23, 5, color, 0.72);
				}
				light(540 - (t * 228) % 685, 68, 112, 140, "#9454ff", 0.24);
			} else {
				// Reflections of the passing supports and the carriage lights.
				var pass = (t * 224) % 625 - 100;
				line(pass, -15, pass - 42, 315, 11, "#382b53", 0.24);
				line(pass + 6, -15, pass - 36, 315, 1.8, "#f4b881", 0.36);
				light(pass + 26, 171, 49, 153, "#ffc07d", 0.17);
			}
		}

		function face() {
			var ear = scene.ear, bass = beat.bass, high = beat.high;
			switch (scene.id) {
			case "paper":
				blink(222,129,"#c67c45",
					"M139 77L175 85L177 101L136 100ZM216 106L245 115L244 125L211 119Z",
					"M139 88Q152 96 173 97L171 100Q150 100 139 88ZM212 113Q230 122 242 121Q236 127 212 113Z");
				break;
			case "zenith":
				blink(460,109,"#874838","M173 85L180 88L188 99L176 106L177 95Z","M175 102L187 98L184 101L174 105Z");
				break;
			case "redline":
				blink(461, 97, "#95424c",
					"M146 94Q154 81 168 84Q187 84 210 89L242 87L232 103L187 113L153 122L150 111Z",
					"M153 106Q184 108 216 97L229 94L212 102L221 101Q188 115 159 110L149 106L159 108Z");
				break;
			case "hearth":
				blink(492, 92, "#a25539",
					"M123 119L132 113L128 126ZM159 92Q175 83 204 89L209 99L159 115Z",
					"M123 122L129 120L126 124ZM162 102Q182 103 202 94Q186 107 161 105L158 102Z");
				break;
			case "jelly":
				blink(152, 110, "#995f5c",
					"M159 103L175 87L198 80L203 103L197 112L160 108Z",
					"M159 102Q178 104 192 98L201 92L197 99L202 97Q181 110 159 102Z");
				break;
			case "express":
				blink(453, 100, "#e1885c",
					"M113 119L125 114L127 129L116 136ZM150 87Q154 76 174 81Q197 83 222 92L209 110L167 124L157 109Z",
					"M114 132Q120 132 125 124Q122 134 114 132ZM158 95Q176 105 200 99L217 93L205 101L214 100Q195 113 166 104L162 103L156 100L163 101Z");
				break;
			case "tokyo":
				blink(411, 93, "#f78e5f",
					"M159 65Q171 42 214 40L249 33L249 53L219 85L177 104L164 90ZM94 111L123 109Q141 116 135 138L119 154L108 138Z",
					"M167 73Q189 82 228 61L245 49L237 60L247 55L232 68L240 66Q194 94 173 80L162 73L171 76ZM101 128L109 131L104 126Q122 138 135 122Q126 147 101 128Z");
				break;
			case "alpine":
				blink(428, 97, "#d77949",
					"M155 85Q177 76 208 98L204 108L156 111Z",
					"M157 96Q177 103 202 98Q182 108 163 102L155 97Z");
				break;
			case "koi":
				blink(171, 67, "#b47653",
					"M207 86L217 84L216 100L207 98ZM158 107L174 90L191 87L193 109L169 112Z",
					"M208 92L217 91L216 94L208 95ZM159 103Q177 106 190 99Q180 111 159 103Z");
				break;
			case "solstice":
				blink(500, 81, "#9e5d3d",
					"M159 89L185 91L206 104L181 109L160 114Z",
					"M159 97Q174 106 201 102Q177 110 162 101Z");
				break;
			case "maple":
				blink(491, 96, "#e79360",
					"M161 91L176 84L202 105L165 114Z",
					"M163 97Q174 105 195 102Q181 109 166 101Z");
				break;
			}
			if (scene.id === "redline") {
				g.globalAlpha = fade(0.15 + 0.77 * bass);
				g.lineWidth = 1.8; g.strokeStyle = "#79ffff";
				g.beginPath(); g.ellipse(563, 128, 26, 28, 0.23, t, t + 5.6); g.stroke();
			}
			light(ear[0], ear[1], ear[2] * 1.56, ear[2] * 1.56, ear[3], 0.2 * bass);
			light(ear[0] - ear[2] * 0.49, ear[1] - ear[2] * 0.48, ear[2] * 0.48, ear[2] * 0.36, ear[3], 0.26 * high);
		}
		var animate = SSO.listeningMotion && SSO.listeningMotion(g, scene.id, art, beat, face, light, steam, flight);
		return function (time) {
			t = time;
			var bass = beat.bass, high = beat.high;
			var i, p, x, y, a;
			g.lineCap = "round";
			switch (scene.id) {
			case "afterhours":
				mask("M0 0H59V186L31 175L0 181ZM66 0H145V227L91 247L87 205L66 191ZM155 15L164 22V220L155 224Z");
				rain(172, 253, 0.06); g.restore();
				light(40, 129, 69, 24, "#ff2e5d", 0.18 + bass * 0.25);
				light(131, 263, 30, 97, "#ff346a", 0.14 + bass * 0.16);
				light(446, 92, 72, 98, "#ff9754", 0.085 + 0.068 * sin(2.8 * t) + high * 0.08);
				light(390, 288, 82, 33, "#ffbc5f", 0.075 + 0.052 * sin(2.8 * t) + bass * 0.085);
				light(238, 143, 57, 60, "#ffab42", 0.17 + 0.17 * high);
				steam(188, 157, 32);
				// Reflections tumble behind the dryer door.
				g.save(); g.translate(628, 92); g.scale(0.6, 1);
				for (i = 0; i < 3; i++) {
					a = t * 1.7 + i * TAU / 3;
					light(55 * cos(a), 55 * sin(a), 24, 24, "#ffc45a", 0.36);
				}
				g.restore();
				a = Math.floor(t) * TAU / 60;
				line(282, 63, 282 + sin(a) * 15, 63 - cos(a) * 15, 0.58, "#8d2720", 0.9);
				break;
			case "sundial":
				mask("M401 142L469 130L640 118V173L598 207L526 194Z");
				water(417, 121, 228, 88, "#fffbe2"); g.restore();
				flight(366, 63, 261, 3.5);
				light(574, 162, 65, 23, "#fffacd", 0.13 + high * 0.23);
				light(438, 224, 28, 21, "#ffda6d", 0.2 + bass * 0.2);
				light(146 + 18 * sin(t), 113, 57, 58, "#ffde89", 0.1 + 0.07 * sin(1.6 * t));
				drift("#fff0b3", 42);
				break;
			case "redline":
				mask("M0 0H351Q391 2 395 54L406 167Q407 196 383 198L0 231Z");
				rain(435, 229, 0.44); lightRail(true); g.restore();
				light(430, 116, 90, 120, "#ff336e", 0.26 * Math.pow(0.5 + 0.5 * sin(t * 2.76), 4));
				light(316, 239, 102, 9, "#4bcef7", high * 0.33);
				break;
			case "hearth":
				mask("M61 0L195 15V97L61 89ZM61 97L194 104V160H166V189H135L122 137L61 131ZM208 16L297 26V100L208 97ZM208 105L304 109V165L239 180H227L208 160Z");
				snow(312, 190); g.restore();
				hearth(); steam(545, 252, 51);
				light(442, 223, 95, 55, "#ff8431", 0.12 + 0.04 * sin(t * 8) + high * 0.1);
				break;
			case "jelly":
				aquarium();
				break;
			case "wavelength":
				water(483, 158, 149, 23, "#e3ffff");
				flight(459, 95, 112, 2.4);
				mask("M367 224H537V257H367ZM466 234L528 225V235L469 244ZM445 234H449V241H445Z", "evenodd");
				record(447, 239, 72, 9.5, 0.31, true); g.restore();
				steam(448, 304, 47);
				light(472, 32, 108, 101, "#ffe095", 0.19 + 0.07 * sin(t) + 0.16 * high);
				light(244 + 26 * sin(t * 0.86), 88, 99, 72, "#ffb955", 0.12 + 0.08 * sin(t * 1.26));
				drift("#ffe8a7", 48);
				for (i = 0; i < 2; i++) {
					g.globalAlpha = fade(0.06 + 0.15 * bass);
					g.strokeStyle = "#ffad4b"; g.lineWidth = 1.6;
					g.beginPath(); g.ellipse(71 - i * 8, 111 + i * 111, 25 + i * 3 + bass, 34 + i * 11 + bass, 0.08, 1.84, 4.21); g.stroke();
				}
				break;
			case "express":
				mask("M5 0H311L359 28V207L331 215L322 247L5 291Z");
				water(13, 174, 128, 39, "#ffdb91");
				if (!animate) lightRail(false);
				g.restore();
				light(57, 155, 78, 59, "#ffac52", 0.16 + bass * 0.2);
				light(448, 138, 64, 82, "#ffba76", 0.1 + 0.07 * sin(t * 2.25) + high * 0.09);
				break;
			case "bluehour":
				mask("M400 228H650V323H400ZM559 274L646 241V256L586 284V295H560ZM535 260H539V275H535Z", "evenodd");
				record(537, 272, 128, 35, 0.31, false); g.restore(); steam(208, 284, 60);
				drift("#ffdc91", 62);
				for (i = 0; i < 2; i++) {
					x = 519 + 32 * i;
					a = 0.48 * ((i ? high : bass) - 0.5) + 0.18 * sin(t * 4 + i);
					line(x, 179, x + a * 12, 168, 0.8, "#6c2411", 0.92);
					light(x, 172, 24, 15, "#ffba4f", 0.25 + bass * 0.25);
				}
				light(586, 56, 98, 74, "#ffae38", 0.14 + 0.11 * high);
				break;
			case "fieldwork":
				drift("#fff9bf", 113);
				light(248, 36, 149, 122, "#ffbf47", 0.13 + 0.05 * sin(t * 0.9) + 0.14 * bass);
				for (i = 0; i < 23; i++) {
					p = seeds[i]; x = p.x * 330; y = 295 - p.y * 50;
					a = 28 * sin(t * 1.56 + x * 0.015) + 8 * sin(t * 2.2 + i * 0.1);
					g.globalAlpha = 0.42; g.lineWidth = 0.7 + p.z;
					g.strokeStyle = i % 2 ? "#fdd267" : "#bc842e";
					g.beginPath(); g.moveTo(x - 32, 363); g.quadraticCurveTo(x - 10, y, x + a + 21, y - 11); g.stroke();
					g.save(); g.translate(x + a + 21, y - 11);
					g.rotate(-0.44 + a * 0.01);
					light(0, 0, 13, 3.2, "#ffc657", 0.63 + high * 0.16);
					dot(0, 0, 6.9, 0.94, "#ffdb82", 0.45 + high * 0.14);
					g.restore();
				}
				break;
			case "zenith":
				mask("M99 0H291Q217 52 196 128L23 167Z");
				stars(50, 0, 199, 137); g.restore();
				radar();
				light(42, 251, 72, 67, "#ffac48", 0.23 + 0.14 * high);
				light(282 + 63 * sin(t * 0.27), 188, 95, 13, "#ffb6a2", 0.15 + 0.15 * bass);
				light(451, 139, 56, 51, "#ffb7ac", 0.1 + 0.07 * sin(t * 0.7) + 0.11 * high);
				break;
			case "fern":
				mask("M375 42L433 24V119L375 126ZM398 128L431 124V138H398ZM440 18L481 8V112L440 117ZM441 124L482 119V166H441ZM500 6L561 0V99L500 107ZM500 116L561 106V176H500ZM571 0H640V87L571 97ZM572 105L640 96V157L573 169Z");
				rain(653, 202, 0.12); g.restore();
				if (!animate) steam(223, 107, 42);
				light(546, 52, 113, 101, "#d3f6c1", 0.14 + 0.09 * sin(t * 0.62) + high * 0.09);
				light(17, 80, 65, 58, "#ffb45d", 0.23 + bass * 0.23);
				light(189, 65, 67, 60, "#fff496", 0.09 + 0.065 * sin(t * 0.62));
				break;
			case "cosmos":
				mask("M0 0H640V131L308 184L291 104L223 93L204 25L132 37L89 89L63 36L0 34Z");
				stars(0, 0, 640, 157); g.restore();
				light(70, 208, 58, 72, "#ffae3c", 0.25 + 0.07 * sin(t * 6.5) + bass * 0.19);
				steam(114, 229, 36);
				light(444, 97, 96, 70, "#ef90ea", 0.08 + high * 0.1);
				break;

			case "tokyo":
				mask("M18 56L34 34L82 65L150 248L89 292Z");
				for (i = 0; i < 8; i++) {
					y = 184 - (t * 85 + i * 24) % 180;
					x = 92 - 0.31 * (184 - y);
					line(x, y, x - 1.3, y - 4, 0.9, "#ff98c7", 0.78);
					light(x, y, 4, 6, "#ff579a", 0.52);
				}
				y = (t * 62) % 310;
				line(12, y, 154, y - 30, 4, "#cdfaff", 0.16);
				light(92, 196, 27, 28, "#63e8ff", 0.28 + high * 0.44);
				g.restore();
				light(221, 325, 22, 15, "#ff3685", bass * 0.63);
				light(286, 329, 23, 19, "#3efcff", high * 0.56);
				break;
			case "paper":
				drift("#ffe0a4", 101);
				light(584, 172, 89, 64, "#ffcc54", 0.13 + bass * 0.19);
				light(467, 71, 125, 120, "#ffe4a1", 0.17 + 0.09 * sin(0.74 * t) + high * 0.11);
				steam(157, 301, 56);
				// A small moth by the reading lamp.
				x = 504 + 26 * cos(t * 1.55) + 3 * sin(t * 7);
				y = 124 + 12 * sin(t * 3.1) + 4 * cos(t * 5);
				g.save(); g.translate(x, y); g.rotate(0.45 * sin(2.4 * t));
				g.scale(0.2 + 0.8 * Math.abs(sin(t * 13)), 1);
				g.globalAlpha = 0.9; g.fillStyle = "#ffecad";
				g.fill(new Path2D("M0 2Q-6 3-6-4Q-3-4 0 0Q3-4 6-4Q6 3 0 2"));
				g.restore(); dot(x, y + 1, 0.7, 2.3, "#ad642e", 1);
				break;
			case "voltage":
				mask("M352 0H469V226H352ZM497 0H640V164L545 216H497Z");
				lasers(379, 209, -1); lasers(392, 210, 1); lasers(548, 209, 1); g.restore();
				light(438, 321, 73, 16, "#ff281f", 0.2 + bass * 0.5);
				light(382, 223, 59, 32, "#ff3235", 0.14 + bass * 0.36);
				light(186, 74, 33, 17, "#ff3927", high * 0.26);
				light(142 + 62 * sin(t * 2), 64, 46, 76, "#ff3b25", 0.12 + 0.18 * bass);
				break;
			case "mango":
				g.save(); g.translate(84, 235); g.rotate(-0.26);
				mask("M-78 0A78 59 0 1 0 78 0A78 59 0 1 0-78 0ZM30 28L48-50L63-43L44 30Z", "evenodd");
				record(0, 0, 78, 59, 0.338, false);
				g.scale(1, 0.755);
				var label = g.createLinearGradient(-20, 14, 18, -11);
				label.addColorStop(0, "#be4625"); label.addColorStop(0.4, "#faad69");
				label.addColorStop(0.64, "#e67142"); label.addColorStop(1, "#cc5429");
				g.fillStyle = label; g.globalAlpha = 0.96;
				g.beginPath(); g.ellipse(0, 0, 26, 26, 0, 0, TAU); g.fill();
				g.rotate(t * TAU / 1.8);
				g.strokeStyle = "#ffb264"; g.lineWidth = 5.3;
				g.beginPath(); g.moveTo(-23, 1); g.bezierCurveTo(-8, 16, 8, -16, 23, -1); g.stroke();
				g.strokeStyle = "#932b1f"; g.lineWidth = 0.45;
				g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.stroke();
				g.rotate(-t * TAU / 1.8);
				dot(0, -0.8, 1.95, 3.4, "#6b422b", 1);
				dot(0, -3.5, 1.7, 1.4, "#ffdfa6", 1);
				g.restore(); g.restore();
				drift("#ffdfaa", 62);
				light(364, 28, 41, 42, "#ff9222", 0.24 + 0.09 * sin(t * 6.9) + high * 0.2);
				light(52, 236, 51, 49, "#ffcb64", bass * 0.22);
				break;
			case "alpine":
				snow(640, 360); steam(544, 261, 49);
				light(63, 116, 79, 54, "#ffda74", 0.24 + bass * 0.21);
				light(437 + 5 * sin(t), 68, 19, 11, "#ffbd4d", 0.28 + high * 0.36);
				break;
			case "koi":
				steam(102, 241, 28);
				mask("M192 0H640V360H312L343 215L275 165L203 128Z");
				drift("#f5ff66", 72, true); g.restore();
				water(501, 191, 47, 69, "#ffe8a5");
				for (i = 0; i < 5; i++) {
					a = (t * 0.32 + i * 0.27) % 1;
					g.globalAlpha = 0.47 * sin(Math.PI * a);
					g.lineWidth = 0.6; g.strokeStyle = "#80d5d5";
					g.beginPath(); g.ellipse([427, 362, 270, 382, 462][i], [312, 297, 316, 268, 291][i], 26 * a, 7 * a, -0.1, 0, TAU); g.stroke();
				}
				light(53, 209, 68, 66, "#ffa93b", 0.16 + 0.08 * sin(2.4 * t) + bass * 0.25);
				light(531, 46, 53, 53, "#ffe9aa", 0.08 + high * 0.15);
				break;
			case "vinyl":
				flight(1, 52, 300, 3.1);
				light(62, 125, 92, 63, "#ff872c", 0.16 + 0.1 * sin(t * 0.7) + high * 0.14);
				// Light the two pads under the fingertips.
				if (!animate) light(396, 286, 21, 11, "#ff911c", 0.1 + 0.76 * bass);
				if (!animate) light(446, 302, 17, 10, "#ffbf2e", 0.16 + 0.77 * high);
				light(384, 296, 71, 26, "#ff6838", 0.26 * bass);
				drift("#ffca87", 38);
				break;
			case "tide":
				mask("M397 0H620Q669 94 594 190L490 238Q354 221 360 94Q360 38 397 0Z");
				stars(376, 0, 253, 101);
				water(485, 150, 68, 52, "#d2e6ff");
				a = sin(t * 0.64);
				var sweep = g.createLinearGradient(571, 110, 571 + 238 * a, 109);
				sweep.addColorStop(0, "#ffe7b7"); sweep.addColorStop(1, "#ffe2af00");
				g.globalAlpha = 0.32 * Math.abs(a); g.fillStyle = sweep;
				g.beginPath(); g.moveTo(571, 109); g.lineTo(571 + 238 * a, 72);
				g.lineTo(571 + 238 * a, 126); g.lineTo(571, 111); g.fill();
				light(571, 110, 26, 22, "#ffe299", 0.12 + 0.76 * Math.pow(Math.max(0, cos(t * 0.64)), 16));
				g.restore();
				steam(414, 244, 34);
				light(305, 169, 58, 82, "#ff9933", 0.27 + 0.06 * sin(t * 7) + 0.16 * bass);
				light(140, 153, 89, 119, "#ff8a40", 0.095 + 0.023 * sin(t * 7) + 0.037 * sin(t * 2.41) + 0.076 * bass);
				light(531, 41, 53, 53, "#cddaff", 0.08 + high * 0.1);
				break;
			case "solstice":
				aurora();
				water(72, 205, 76, 19, "#ffdc9d");
				break;
			case "maple":
				if (!animate) steam(456, 139, 43);
				mask("M0 0H355V235L190 303L0 356Z");
				mapleLeaves(); g.restore();
				light(62, 34, 94, 90, "#ffb452", 0.26 + 0.12 * sin(t * 0.86) + 0.18 * high);
				light(581, 56, 48, 43, "#ffb552", 0.17 + bass * 0.18);
				y = 241 + (t * 36) % 29;
				dot(72, y, 0.95, 2.2, "#d4e9ef", 0.78);
				water(56, 269, 40, 6, "#ffeac0");
				break;
			case "diner":
				mask("M0 0H110L80 74L81 148H0ZM127 0H333V144H282L262 112L220 98L203 19L155 6L127 11Z");
				rain(346, 154, 0.11); g.restore();
				steam(351, 249, 58);
				light(613, 302, 43, 52, "#ff5338", 0.2 + 0.09 * sin(5.7 * t) + high * 0.16);
				light(570, 108, 70, 114, "#ff9236", 0.1 + 0.29 * bass);
				light(565, 279, 46, 92, "#ff7248", 0.06 + 0.15 * bass);
				for (i = 0; i < 6; i++) {
					a = (t * 1.34 + i * 0.42) % Math.PI;
					light(570 + 48 * cos(a), 101 - 52 * sin(a), 9, 10, "#ffdc78", 0.53 * sin(a));
				}
				break;
			case "feed":
				mask("M340 0H482V111L340 114ZM505 0H640V110L505 111ZM340 123L482 119V222L387 215L386 153L340 151ZM506 121L640 118V130L614 149L573 167L559 220H506Z");
				// Headlights pass behind the wet glass, briefly reflected on the sill.
				x = 290 + (t * 61) % 780;
				light(x, 177, 31, 18, "#ffcf86", .59);
				light(x + 12, 177, 25, 16, "#ffdfa4", .48);
				light(x, 205, 17, 30, "#ffb757", .31);
				g.translate(332, 0); rain(322, 226, .023);
				// Beads collect, slip and leave a thin trail on the pane.
				for (i = 0; i < 49; i++) {
					p = seeds[i];
					a = (p.a + t * (.097 + .098 * p.z)) % 1;
					y = 222 * p.y + 63 * a * a * a - 26;
					x = 317 * p.x + .45 * sin(y * .29 + i);
					var bead = Math.min(1, 7 * a, 7 * (1 - a));
					line(x, y - a * 19, x, y, .95, "#b4d2ed", .21 * bead);
					dot(x, y, .8, 1.18 + a, "#122242", .62 * bead);
					dot(x - .16, y + .72, .44, .66, "#dbefff", .93 * bead);
				}
				g.restore();
				light(28, 115, 73, 84, "#ffad51", .1 + .08 * bass);
				break;
			case "novel":
				flight(92, 112, 242, 3.2);
				mask("M170 189H364V232L250 266H184L231 238Z");
				water(172, 186, 176, 78, "#fff4c9"); g.restore();
				drift("#ffe7ab", 58);
				break;
			case "workshop":
				if (!animate) steam(593, 225, 41);
				light(205, 91, 67, 125, "#ff8bd0", 0.09 + bass * 0.23);
				break;
			case "fireside":
				g.save(); g.translate(474, 0);
				mask("M5 0H27V25L5 31ZM5 36L28 29V81L5 86ZM34 0H70V7L34 21ZM34 26L70 14V76L34 81ZM87 12L134 0V61L87 72ZM141 0H166V58L141 61ZM5 94L28 90V112L5 119ZM34 87L70 82V120L34 131ZM87 79L134 69V108L87 119ZM141 67L166 64V97L141 105Z");
				snow(177, 139); g.restore(); g.restore();
				break;
			case "gym":
				flight(139, 113, 354, 3.42);
				mask("M111 222L506 214L501 266L482 292L528 301L512 354H111Z");
				water(387, 215, 118, 138, "#ffeeb6");
				water(141, 232, 232, 110, "#b2f7fc");
				g.restore();
				light(458,202,98,82,"#ffbd62",.19+.035*sin(t*.53));
				// A reflection travels around the spinning record.
				a = t * TAU * 5/9;
				dot(45+9*cos(a),292.8+.93*sin(a),1.3,.45,"#4c2b30",.89);
				light(45+17*cos(a),292.8+2*sin(a),6,1.1,"#ffb672",.38);
				break;
			}
			g.globalAlpha = 1;
			if (animate) return animate(t);
			face();
			return true;
		};
	}
})();
