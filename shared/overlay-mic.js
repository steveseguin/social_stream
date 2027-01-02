/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// A display owns one input. Opening a link never starts capture or connects to OBS.
(function () {
	"use strict";
	var script = document.currentScript;
	var params = new URLSearchParams(location.search);
	var inputs = [["mic","Microphone"],["share","Tab or system audio"],["app","SSApp microphone"],["obs","OBS mixer level"]];
	var modes = [["","Off"],["1","Follow volume"],["talk","While speaking"],["peak","On loud sound"]];
	var games = "rhythmpulse colorsymphony creaturechoir dancingparade chatcrowd pixelpals bitbunch botsquad monstermob moonwalkers petparade pixelheroes frontrow encore christmasmouse cranberryturkey chatcampfire aquarium kiteparade emojirain seismograph quakecity chatvolcano".split(" ");

	// SSApp sends a level and 24 spectrum bars, never a microphone stream.
	function followApp(receive, offline) {
		var socket, retry, stopped = false;
		function connect() {
			if (stopped || socket) return;
			try {
				socket = new WebSocket("ws://127.0.0.1:17779/overlay-mic");
				socket.binaryType = "arraybuffer";
				socket.onmessage = function (event) {
					if (stopped || !(event.data instanceof ArrayBuffer) || event.data.byteLength !== 25) return;
					var bytes = new Uint8Array(event.data);
					receive(bytes[0] ? Math.pow(10, (bytes[0] * 90 / 255 - 90) / 20) : 0,bytes.subarray(1));
				};
				socket.onclose = function () {
					socket = null;
					if (!stopped) retry = setTimeout(connect,2500);
					if (!stopped && offline) offline();
				};
			} catch (e) { socket = null; }
		}
		function close() {
			clearTimeout(retry);
			if (socket) { socket.onmessage = socket.onclose = null; socket.close(); socket = null; }
		}
		window.addEventListener("pagehide",close);
		window.addEventListener("pageshow",connect);
		connect();
		return function () {
			stopped = true;
			window.removeEventListener("pagehide",close);
			window.removeEventListener("pageshow",connect);
			close();
		};
	}

	// A lightweight gate for sustained energy across several voice bands.
	// Reject isolated clicks, low hum and high hiss without transcribing audio.
	function voiceBands(bins, rate) {
		var low = 0, mid = 0, high = 0, above = 0;
		for (var i = 0; i < bins.length; i++) {
			var hz = rate ? i * rate : 60 + 8400 * Math.pow((i + .5) / 24,2);
			if (hz > 8500) break;
			var v = bins[i];
			if (hz < 100) low = Math.max(low,v);
			else if (hz < 3400) { mid = Math.max(mid,v); if (v > 90) above++; }
			else high = Math.max(high,v);
		}
		return above >= 3 && mid > high + 8 && mid >= low - 12;
	}

	function start(c, update, inline, onLevel) {
		var source = c.ssninput, share = source === "share", obs = source === "obs";
		var app = source === "app", voiceSince = 0;
		var obsMic = !inline && window.obsstudio && (!source || source === "mic");
		var memory = "ssn-input-" + (obs ? "obs" : "mic") + "-" + (params.get("t") || location.pathname);
		var saved = "";
		try { saved = localStorage.getItem(memory) || ""; } catch (e) {}
		var state = { level:0, talking:false, live:false, bins:null, rate:0, history:new Float32Array(160) };
		var visible = true, active = true;
		var current = null, raf, last = 0, lastPeak = -Infinity, quietSince = 0, armed = true;
		var panel = document.createElement("div"), button = document.createElement("button");
		var timer, password, picker = document.createElement("select");
		var label = inline && !onLevel ? "Test input (preview only)" : obs ? "Connect OBS" : share ? "Share audio" : "Start microphone";
		if (inline && !onLevel) button.title = "Tests the editor preview only. Copy the updated link into OBS.";
		panel.style.cssText = "position:fixed;left:6px;bottom:6px;max-width:calc(100% - 12px);z-index:2147483647;opacity:0;pointer-events:none;display:flex;align-items:center;gap:4px";
		button.type = "button"; button.textContent = label;
		button.style.cssText = picker.style.cssText = "min-width:0;max-width:100%;padding:5px 8px;border:1px solid #fff9;border-radius:5px;background:#14131d;color:white;font:600 13px system-ui;cursor:pointer;pointer-events:inherit";
		picker.setAttribute("aria-label", obs ? "OBS audio input" : "Microphone");
		picker.style.display = "none";
		if (obsMic) {
			// OBS Interact skips native popup menus. Expand the same select inside the source.
			panel.style.alignItems = "flex-end";
			button.style.flexShrink = "0";
			button.style.maxWidth = "48%";
			picker.style.colorScheme = "dark";
			picker.style.overflowY = "auto";
			picker.style.maxHeight = "calc(100vh - 12px)";
			function expand(event) {
				event.preventDefault();
				picker.size = Math.min(5, picker.options.length);
				picker.focus();
				var selected = picker.options[picker.selectedIndex];
				if (selected) selected.scrollIntoView({block:"nearest"});
			}
			picker.onmousedown = function (event) {
				if (!event.button && picker.size <= 1) expand(event);
			};
			picker.onkeydown = function (event) {
				if (event.key === "Escape") picker.blur();
				else if (event.key === " " || event.key === "Enter" || (event.altKey && event.key === "ArrowDown")) {
					if (picker.size <= 1) expand(event);
					else picker.blur();
				}
			};
			picker.onclick = function (event) { if (event.target !== picker) picker.blur(); };
			picker.onblur = function () { picker.size = 1; };
			window.addEventListener("blur",hide);
		}
		if (obs) {
			password = document.createElement("input");
			password.type = "password"; password.autocomplete = "off";
			password.placeholder = "OBS password";
			password.title = "OBS WebSocket password";
			password.setAttribute("aria-label",password.title);
			password.style.cssText = button.style.cssText;
			password.style.width = "132px";
			panel.appendChild(password);
		}
		panel.appendChild(button); panel.appendChild(picker);
		if (inline) {
			panel.style.cssText = "display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:8px";
			[button,picker,password].forEach(function (el) {
				if (!el) return;
				el.className = el === button ? "btn small" : "";
				el.style.cssText = "min-width:0;max-width:100%;flex:1 1 auto";
			});
			picker.style.display = "none";
			inline.appendChild(panel);
		} else if (!app) document.body.appendChild(panel);
		function hide() {
			panel.style.opacity = "0"; panel.style.pointerEvents = "none";
		}
		function reveal() {
			if (inline || app) return;
			clearTimeout(timer);
			panel.style.opacity = "1"; panel.style.pointerEvents = "auto";
			timer = setTimeout(function () { if (!panel.contains(document.activeElement)) hide(); }, 3000);
		}
		function stop(message) {
			var input = current;
			current = null;
			cancelAnimationFrame(raf);
			if (input) {
				input.password = "";
				if (input.startTimer) clearTimeout(input.startTimer);
				if (input.disconnect) input.disconnect();
				if (input.processor) {
					input.processor.onaudioprocess = null;
					input.processor.disconnect();
				}
				if (input.stream) input.stream.getTracks().forEach(function (track) { track.stop(); });
				if (input.context) input.context.close().catch(function () {});
				if (input.client) input.client.disconnect().catch(function () {});
			}
			state.live = state.talking = false;
			state.level = state.raw = state.rate = voiceSince = 0; state.bins = null; state.history.fill(0);
			quietSince = 0; armed = true; lastPeak = -Infinity;
			update(state, false);
			if (obsMic) {
				picker.disabled = false;
				if (!saved) picker.selectedIndex = 0;
			} else {
				picker.style.display = "none"; picker.textContent = "";
			}
			if (password) { password.value = ""; password.style.display = ""; }
			button.textContent = message || label;
			reveal();
		}
		// Energy in a band of the spectrum, or recent loudness when OBS supplies a meter only.
		state.band = function (i, n) {
			if (!state.level) return 0;
			if (!state.bins) return state.history[Math.floor(i * 159 / Math.max(1,n-1))] * 0.8 + state.level * 0.2;
			if (app) {
				var at = i * 23 / Math.max(1,n-1), x = Math.floor(at);
				var value = state.bins[x] + (state.bins[Math.min(23,x+1)] - state.bins[x]) * (at-x);
				return Math.min(1,Math.sqrt(state.level) * (.08 + 1.35 * value / 255));
			}
			var first = Math.floor((60 + 8400 * Math.pow(i / n, 2)) / state.rate);
			var end = Math.ceil((60 + 8400 * Math.pow((i+1) / n, 2)) / state.rate);
			var max = 0;
			for (var j = first; j < end && j < state.bins.length; j++) max = Math.max(max, state.bins[j]);
			return Math.min(1, Math.sqrt(state.level) * (0.08 + 1.35 * max / 255));
		};
		// Use the live time-domain samples for oscilloscope lines.
		state.wave = function (fraction, layer) {
			if (!state.level) return 0;
			if (!current || !current.samples) {
				return Math.sin(fraction * (14 + 5 * layer)) * state.band(Math.floor(fraction * 159),160);
			}
			var samples = current.samples;
			var sample = samples[Math.floor((samples.length - 1) * (.15 * layer + .65 * fraction))];
			return Math.max(-1,Math.min(1,sample * c.ssngain)) * Math.sqrt(state.level);
		};
		function frame(now) {
			var input = current;
			if (!input) return;
			raf = requestAnimationFrame(frame);
			if (now - last < 16) return;
			var dt = Math.min(100,now - last), amplitude = 0;
			last = now;
			if (obs || app) {
				state.connected = now - input.time < 300;
				if (state.connected) amplitude = input.amplitude;
			} else {
				var samples = input.samples, sum = 0;
				input.node.getFloatTimeDomainData(samples);
				for (var i = 0; i < samples.length; i++) sum += samples[i]*samples[i];
				amplitude = Math.sqrt(sum / samples.length);
				input.node.getByteFrequencyData(state.bins);
			}
			state.raw = amplitude;
			var mode = c.ssnmic, cooldown = c.ssncooldown * 1000;
			var target = Math.min(1, Math.max(0,amplitude - Math.pow(10,c.ssngate/20)) * c.ssngain);
			if (c.ssnvoice && !obs) {
				if (!target || !state.bins || !voiceBands(state.bins,state.rate)) voiceSince = 0;
				else if (!voiceSince) voiceSince = now;
				if (!voiceSince || now - voiceSince < 75) target = 0;
			}
			var peak = false;
			if (target > (mode === "peak" ? .4 : mode === "talk" ? .04 : 0)) {
				quietSince = 0;
				state.talking = true;
				if (armed && target >= 0.75) {
					armed = false;
					if (now - lastPeak >= cooldown) { peak = true; lastPeak = now; }
				}
			} else {
				if (!quietSince) quietSince = now;
				if (now - quietSince > 200) { state.talking = false; armed = true; }
			}
			if (mode === "talk") target = state.talking ? 1 : 0;
			if (mode === "peak") target = peak ? 1 : 0;
			state.level = Math.max(target, state.level * Math.exp(-dt / (mode === "peak" ? 320 : 115)));
			if (state.level < .003) state.level = 0;
			state.history.copyWithin(1,0,159);
			state.history[0] = state.level;
			update(state, peak && visible && active && !document.hidden);
		}
		function ready() {
			state.live = true;
			button.textContent = inline ? "Stop test" : obs ? "Disconnect" : share ? "Stop sharing" : "Stop microphone";
			reveal();
			raf = requestAnimationFrame(frame);
		}
		function option(text, value) {
			var item = document.createElement("option");
			if (obsMic) item.style.cssText = "padding:4px 0;white-space:normal;overflow-wrap:anywhere";
			item.textContent = text; item.value = value; picker.appendChild(item);
		}
		function listMicrophones(input, device, track) {
			var devices = navigator.mediaDevices;
			if (!devices || !devices.enumerateDevices) return;
			devices.enumerateDevices().then(function (list) {
				if (current !== input) return;
				picker.textContent = "";
				list.forEach(function (d) {
					if (d.kind !== "audioinput" || (!input && (!d.label || !d.deviceId))) return;
					option(d.label || "Microphone",d.deviceId);
				});
				picker.style.display = picker.options.length > 1 ? "" : "none";
				if (picker.options.length > 1) {
					picker.value = device || (track && track.getSettings && track.getSettings().deviceId) || picker.options[0].value;
					if (!input && picker.selectedIndex < 0) {
						option("Mic missing",device);
						picker.lastChild.disabled = true;
						picker.value = device;
					}
				}
			}).catch(function () {});
		}
		// OBS exposes volume but no frequency bins. Use only the selected input's post-mute level.
		async function mixer(input) {
			if (!window.OBSWebSocket) {
				await new Promise(function (resolve,reject) {
					var tag = document.createElement("script");
					tag.src = new URL("../thirdparty/obs-websocket.min.js",script.src).href;
					tag.onload = resolve; tag.onerror = reject;
					document.head.appendChild(tag);
				});
			}
			if (current !== input) return;
			var client = input.client = new OBSWebSocket(), seen = Object.create(null);
			input.amplitude = 0; input.time = -Infinity;
			option("Choose OBS input","");
			client.on("InputVolumeMeters",function (data) {
				if (current !== input) return;
				data.inputs.forEach(function (item) {
					if (!seen[item.inputName]) { seen[item.inputName] = true; option(item.inputName,item.inputName); if (saved === item.inputName) picker.value = saved; }
					if (picker.value !== item.inputName) return;
					input.amplitude = item.inputLevelsMul.reduce(function (v,channel) { return Math.max(v,channel[0] || 0); },0);
					input.time = performance.now();
				});
			});
			client.on("ConnectionClosed",function () { if (current === input) stop("OBS disconnected. Retry"); });
			await client.connect("ws://127.0.0.1:4455",input.password,{eventSubscriptions:65536});
			input.password = "";
			if (current !== input) { client.disconnect().catch(function () {}); return; }
			picker.style.display = "";
			ready();
		}
		async function open(device) {
			var input = current = {};
			button.textContent = "Cancel";
			state.connected = false;
			if (app) {
				input.time = -Infinity;
				input.disconnect = followApp(function (volume,bins) {
					input.time = performance.now();
					input.amplitude = volume;
					state.bins = bins;
				});
				ready();
				return;
			}
			try {
				if (obs) {
					input.password = password.value || undefined;
					password.value = ""; password.style.display = "none";
					await mixer(input);
					return;
				}
				var devices = navigator.mediaDevices, Audio = window.AudioContext || window.webkitAudioContext;
				if (!Audio || !devices || !(share ? devices.getDisplayMedia : devices.getUserMedia)) {
					stop("Audio unavailable here"); return;
				}
				if (obsMic) picker.disabled = true;
				input.context = new Audio();
				var resumed = input.context.resume().then(function () { return true; },function () { return false; });
				var constraints = { echoCancellation:false, noiseSuppression:false, autoGainControl:false };
				if (device) constraints.deviceId = { exact:device };
				var stream = await (share ? devices.getDisplayMedia({audio:true,video:true,systemAudio:"include"}) :
					devices.getUserMedia({audio:constraints}));
				stream.getVideoTracks().forEach(function (track) { track.stop(); });
				if (current !== input) { stream.getTracks().forEach(function (track) { track.stop(); }); return; }
				input.stream = stream;
				var track = stream.getAudioTracks()[0];
				if (!track || track.readyState === "ended") {
					stop(share || onLevel ? "Include audio and retry" : "Check your mic and retry");
					return;
				}
				track.onended = function () { if (current === input) stop(); };
				// Inline controls time out only after the user grants capture.
				if (inline) {
					input.startTimer = setTimeout(function () {
						if (current === input) stop("Audio did not start. Retry");
					}, 6000);
				}
				if (!(await resumed)) throw Error("Audio unavailable");
				if (current !== input) return;
				if (input.startTimer) {
					clearTimeout(input.startTimer);
					input.startTimer = null;
				}
				// The Dock needs levels even when a background tab stops painting frames.
				// Follow the desktop captions audio callback. Leave the output silent.
				if (onLevel) {
					input.source = input.context.createMediaStreamSource(stream);
					var processor = input.processor = input.context.createScriptProcessor(2048, 1, 1);
					processor.onaudioprocess = function (event) {
						if (current !== input) return;
						var samples = event.inputBuffer.getChannelData(0), sum = 0;
						for (var i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
						event.outputBuffer.getChannelData(0).fill(0);
						onLevel(Math.sqrt(sum / samples.length));
					};
					input.source.connect(processor);
					processor.connect(input.context.destination);
					state.live = true;
					button.textContent = "Stop microphone";
					listMicrophones(input,device,track);
					update(state, false);
					return;
				}
				var node = input.node = input.context.createAnalyser();
				node.fftSize = 2048; node.smoothingTimeConstant = .35;
				node.minDecibels = -90; node.maxDecibels = -12;
				input.samples = new Float32Array(node.fftSize);
				state.bins = new Uint8Array(node.frequencyBinCount);
				state.rate = input.context.sampleRate / node.fftSize;
				input.source = input.context.createMediaStreamSource(stream);
				input.source.connect(node);
				if (obsMic) picker.disabled = false;
				ready();
				if (!share) listMicrophones(input,device,track);
			} catch (err) {
				if (current !== input) return;
				var reason = err && err.name;
				if (device && (reason === "OverconstrainedError" || reason === "NotFoundError")) {
					saved = "";
					try { localStorage.removeItem(memory); } catch (e) {}
					stop("Mic missing. Retry default");
				} else if (obs) stop("Check OBS WebSocket and retry");
				else if (share || onLevel) stop("Audio blocked. Retry");
				else if (reason === "NotAllowedError") stop(obsMic ? "Mic denied. Retry or use SSApp mic" : "Allow mic access and retry");
				else if (reason === "NotFoundError") stop("Connect a mic and retry");
				else if (reason === "NotReadableError") stop("Can't open mic. Retry or switch mics");
				else if (reason === "AbortError") stop("Mic start interrupted. Retry");
				else stop("Mic failed to start. Retry");
			}
		}
		picker.onchange = function () {
			var id = saved = picker.value;
			try { localStorage.setItem(memory,id); } catch (e) {}
			picker.blur();
			if (!current) return;
			if (!obs) { stop(); open(id); }
			else { current.amplitude = 0; current.time = -Infinity; }
		};
		button.onclick = function () {
			if (!inline) button.blur();
			if (current) { stop(); return; }
			open(!share && !obs && saved || undefined);
		};
		function leave() { stop(); clearTimeout(timer); hide(); }
		if (inline) {
			if (onLevel) window.addEventListener("pagehide", function () { stop(); });
			state.configure = function (config) { c = config; };
			state.dispose = function () { stop(); panel.remove(); };
			return state;
		}
		window.addEventListener("obsSourceVisibleChanged",function (e) { visible = !e.detail || e.detail.visible !== false; });
		window.addEventListener("obsSourceActiveChanged",function (e) { active = !e.detail || e.detail.active !== false; });
		if (app) open();
		else {
			// OBS may already expose named inputs. Choosing one never starts capture.
			if (obsMic) listMicrophones(null,saved);
			window.addEventListener("pointermove",reveal);
			window.addEventListener("pointerdown",reveal);
			panel.onfocusin = panel.onfocusout = reveal;
			window.addEventListener("pagehide",leave);
		}
		return state;
	}

	function settings() {
		function number(key,value,min,max) {
			var v = parseFloat(params.get(key));
			return isFinite(v) ? Math.max(min,Math.min(v,max)) : value;
		}
		return { ssnvoice:params.get("ssnvoice") === "1", ssnmic:params.get("ssnmic"), ssninput:params.get("ssninput"), ssngain:number("ssngain",10,1,60),
			ssngate:number("ssngate",-48,-80,-15), ssncooldown:number("ssncooldown",3,.5,60) };
	}
	function controls(parent, fields, burst) {
		function select(key, name, values) {
			var row = document.createElement("label"), field = document.createElement("select");
			row.className = "mic-option";
			row.textContent = name + " ";
			field.name = key;
			values.forEach(function (item) { field.add(new Option(item[1],item[0])); });
			row.appendChild(field);
			parent.appendChild(row);
			fields.push(field);
			return field;
		}
		var mode = select("ssnmic","React to sound",burst ? [modes[0],modes[3]] : modes);
		var source = select("ssninput","Input",inputs);
		var gain = select("ssngain","Sensitivity",[["","Normal"],["4","Low"],["25","High"]]);
		var gate = select("ssngate","Noise gate",[["","Normal"],["-60","Quiet room"],["-32","Noisy room"]]);
		var voice = select("ssnvoice","Voice focus",[["","Off"],["1","On"]]);
		voice.title = "Ignore short clicks, low hum and high hiss";
		var delay = select("ssncooldown","Cooldown",[["","3 seconds"],["1","1 second"],["10","10 seconds"],["30","30 seconds"]]);
		var hint = document.createElement("small");
		hint.textContent = "Use OBS Interact to start audio. ";
		var guide = document.createElement("a");
		guide.href = "overlay-microphone.html";
		guide.target = "_blank"; guide.rel = "noopener";
		guide.textContent = "Microphone setup";
		guide.style.textDecoration = "underline";
		hint.appendChild(guide);
		parent.appendChild(hint);
		function toggle() {
			hint.firstChild.nodeValue = !mode.value ? "" : source.value === "app" ? "SSApp > File > Overlay microphone. " :
				source.value === "mic" ? "For OBS, try SSApp microphone. " : "Use OBS Interact to start audio. ";
			voice.parentNode.hidden = voice.disabled = !mode.value || source.value === "obs";
			[source,gain,gate].forEach(function (field) {
				field.parentNode.hidden = field.disabled = !mode.value;
			});
			delay.parentNode.hidden = delay.disabled = mode.value !== "peak";
		}
		source.onchange = source.oninput = mode.onchange = mode.oninput = toggle;
		toggle();
	}
	window.SSNMic = { controls:controls, start:start, followApp:followApp, modes:modes, inputs:inputs, games:games };

	// Standalone displays keep chat, game state and alert scheduling independent of the artwork.
	var id = script && script.dataset && script.dataset.reaction;
	if (!id || window.parent !== window || params.has("preview") || params.has("demo") || params.has("staticart") ||
		!/^(1|talk|peak)$/.test(params.get("ssnmic") || "")) return;
	var config = settings();
	if (id === "confetti" || id === "christmasmouse" || id === "cranberryturkey") config.ssnmic = "peak";
	var target = {
		"compact-clean":".scene-window,.collection .message,.message:last-child",
		"compact-glass":"#chat-container canvas,.message:last-child",
		"overlay-particles":"#particle-canvas", "overlay-bubbles":"#background-bubbles,#water-caustics",
		"overlay-neon-cyberpunk":"#digital-rain,.message", "featured-modern":"#output",
		"featured-dynamic":"#output", "featured-retro":"#output", "multi-alerts":"#alert-stage",
		emotes:".el-wrap", reactions:"#stage", "cohost-overlay":"#avatarWrap", "spotify-overlay":"#overlay",
		dancingparade:"#parade-track", colorsymphony:"#symphony-stage", rhythmpulse:"#pads",
		seismograph:"#paper-graph", emojirain:"#game-container"
	}[id] || "body canvas";
	var style = document.createElement("style");
	var glow = target.split(",").map(function (s) { return "html.ssn-reacting "+s; }).join(",");
	style.textContent = glow+"{filter:brightness(calc(1 + var(--ssn-level)*.16)) saturate(calc(1 + var(--ssn-level)*.24))}" +
		"html.ssn-reacting .style-music .message:after,html.ssn-reacting .theme-music .alert-shell:after{height:calc(4px + 12px*var(--ssn-level));opacity:.85}";
	document.head.appendChild(style);
	var prev = -1;
	window.ssnMicInput = start(config,function (mic,peak) {
		if (peak) {
			if (id === "confetti" && typeof window.createConfetti === "function") window.createConfetti(80);
			if (mic.visit) mic.visit();
		}
		var level = Math.round(mic.level*100)/100;
		if (prev === level) return;
		if (level && prev <= 0 && mic.wake) mic.wake();
		prev = level;
		document.documentElement.classList.toggle("ssn-reacting",level > 0);
		document.documentElement.style.setProperty("--ssn-level",level);
	});
})();
