/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Loaded by the operator Dock only when microphone ducking is enabled.
(function () {
	"use strict";
	var params = new URLSearchParams(location.search);
	var percent = params.get("ttsduck");
	if (!/^\d{1,3}$/.test(percent) || Number(percent) > 100) return;
	var reduced = Number(percent) / 100;
	var sensitivity = params.get("ttsducksensitivity");
	var threshold = sensitivity === "low" ? .032 : sensitivity === "high" ? .004 : .012;
	var app = params.get("ttsduckmic") === "app";
	var lastLoud = -Infinity, previous = 0, watchdog;
	var active = false, disconnect;

	// Use incoming levels as the clock. Hidden tabs can clamp timers to one second.
	function level(volume) {
		var now = performance.now();
		if (volume >= threshold) lastLoud = now;
		var target = now - lastLoud < 350 ? reduced : 1;
		var gain = TTS.duckGain === undefined ? 1 : TTS.duckGain;
		var elapsed = Math.min(100, now - previous);
		previous = now;
		if (gain === target && gain === 1) return;
		clearTimeout(watchdog);
		watchdog = setTimeout(reset, 750);
		if (gain === target) return;
		var next = target + (gain - target) * Math.exp(-elapsed / (target < gain ? 35 : 155));
		TTS.duckGain = Math.abs(next - target) < .001 ? target : next;
		TTS.applyVolume(TTS.audio);
	}

	function reset() {
		clearTimeout(watchdog);
		lastLoud = -Infinity;
		previous = 0;
		if (TTS.duckGain !== undefined) {
			delete TTS.duckGain;
			TTS.applyVolume(TTS.audio);
		}
	}

	var button = document.createElement("button");
	button.type = "button";
	button.id = "ttsMic";
	button.className = "imgButton imgSmallButton";
	button.textContent = "🎙️";
	var panel = document.createElement("div");
	panel.id = "ttsMicPanel";
	panel.hidden = true;
	button.setAttribute("aria-controls", panel.id);
	button.setAttribute("aria-expanded", "false");

	function status(live) {
		active = live;
		button.title = "TTS microphone" + (live ? " on" : app && disconnect ? " waiting for SSApp" : " off");
		button.setAttribute("aria-label", button.title);
		button.dataset.state = live ? "1" : "0";
		if (!live) reset();
	}

	function display(open) {
		panel.hidden = !open;
		button.setAttribute("aria-expanded", String(open));
	}
	button.onclick = function () { display(panel.hidden); };
	document.addEventListener("click", function (event) {
		if (event.target !== button && !panel.contains(event.target)) display(false);
	});
	panel.onkeydown = button.onkeydown = function (event) {
		if (event.key === "Escape") { display(false); button.focus(); }
	};

	function setup() {
		var speaker = document.getElementById("tts");
		if (!speaker || !window.SSNMic) return;
		speaker.parentNode.after(button, panel);
		if (!app) {
			status(false);
			SSNMic.start({ ssninput:"mic" }, function (mic) {
				status(mic.live);
			}, panel, level);
			return;
		}

		var state = document.createElement("span");
		state.setAttribute("role", "status");
		var toggle = document.createElement("button");
		toggle.type = "button";
		panel.append(state, toggle);
		function waiting() {
			status(false);
			state.textContent = "In SSApp, use File > Overlay microphone > Start sharing.";
		}
		function connect() {
			disconnect = SSNMic.followApp(function (volume) {
				if (!active) {
					status(true);
					state.textContent = "Using SSApp microphone";
				}
				level(volume);
			}, waiting);
			toggle.textContent = "Disconnect";
			waiting();
		}
		toggle.onclick = function () {
			if (!disconnect) return connect();
			disconnect();
			disconnect = null;
			status(false);
			state.textContent = "SSApp microphone disconnected";
			toggle.textContent = "Connect";
		};
		connect();
		window.addEventListener("pagehide", function () { if (disconnect) waiting(); });
	}

	if (TTS.TTSProvider === "system" && (!TTS.getDesktopSystemTtsBridge() || !/^Win/.test(navigator.platform))) {
		showDockActionNotice("For microphone ducking, choose a voice such as Piper or eSpeak.");
		return;
	}
	if (app && location.origin !== "https://socialstream.ninja" && location.origin !== "https://beta.socialstream.ninja") {
		showDockActionNotice("SSApp microphone needs a hosted Dock. Choose This device for a local Dock.");
		return;
	}
	var script = document.createElement("script");
	script.src = "shared/overlay-mic.js";
	script.onload = setup;
	script.onerror = function () { showDockActionNotice("Couldn't load microphone controls."); };
	document.head.appendChild(script);
})();
