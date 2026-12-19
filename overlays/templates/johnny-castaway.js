/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Johnny Castaway for Overlay Studio. The original 640x480 picture always fits in the source. */
(function () {
	"use strict";
	var K = SSO.kit;
	var tags = ["retro", "cozy"];

	function soundPlayer(waves) {
		var audio = new AudioContext(), buffers = {}, playing;
		Object.keys(waves).forEach(function (id) {
			audio.decodeAudioData(waves[id].slice(0)).then(function (buffer) { buffers[id] = buffer; }).catch(function () {});
		});
		function resume() { if (audio.state === "suspended") audio.resume().catch(function () {}); }
		document.addEventListener("click", resume);
		resume();
		return {
			play: function (id) {
				if (!buffers[id] || audio.state !== "running") return;
				if (playing) playing.stop();
				playing = audio.createBufferSource();
				playing.buffer = buffers[id];
				playing.connect(audio.destination);
				playing.start();
			},
			stop: function () {
				document.removeEventListener("click", resume);
				audio.close().catch(function () {});
			}
		};
	}

	function render(root, cfg, context) {
		var host = document.createElement("div"), canvas = document.createElement("canvas");
		host.className = "castaway-stage";
		host.setAttribute("aria-busy", "true");
		var picture = document.createElement("div");
		picture.className = "castaway-picture";
		canvas.className = "castaway-original";
		canvas.setAttribute("aria-label", "Johnny Castaway on his island");
		picture.appendChild(canvas);
		host.appendChild(picture);
		if (cfg.title) {
			var caption = document.createElement("div");
			caption.className = "castaway-caption";
			caption.textContent = cfg.title;
			host.appendChild(caption);
		}
		root.appendChild(host);
		function viewport() {
			var width = picture.clientWidth, height = picture.clientHeight;
			if (!width || !height) return [640, 480];
			if (width * 480 > height * 640) return [width * 480 / height, 480];
			return [640, height * 640 / width];
		}

		var player, audio, frame = 0, visible = true, alive = true;
		function resize() { if (player && alive) player.resize(); }
		var observer = cfg.extend && window.ResizeObserver && new ResizeObserver(resize);
		if (observer) observer.observe(picture);
		else if (cfg.extend) window.addEventListener("resize", resize);
		function animate(now) {
			player.step(now);
			frame = requestAnimationFrame(animate);
		}
		function visibility() {
			cancelAnimationFrame(frame);
			if (alive && player && visible && !document.hidden) {
				player.resume(performance.now());
				frame = requestAnimationFrame(animate);
			}
		}
		var off = SSO.obs.on("obsSourceVisibleChanged", function (event) {
			if (typeof event.visible === "boolean" && event.visible !== visible) {
				visible = event.visible;
				visibility();
			}
		});
		document.addEventListener("visibilitychange", visibility);
		SSO.onCleanup(host, function () {
			alive = false;
			removeRecovery();
			if (observer) observer.disconnect();
			else if (cfg.extend) window.removeEventListener("resize", resize);
			cancelAnimationFrame(frame);
			off();
			document.removeEventListener("visibilitychange", visibility);
			if (audio) audio.stop();
		});

		var key = "ssn.johnny-castaway.story";
		var settings = {
			read: function () { try { return localStorage.getItem(key); } catch (e) { return null; } },
			write: function (value) { if (!context.preview) { try { localStorage.setItem(key, value); } catch (e) {} } }
		};
		var panel;
		function removeRecovery(event) {
			if (!panel || (event && event.persisted)) return;
			panel.remove();
			panel = null;
			window.removeEventListener("pagehide", removeRecovery);
		}
		async function start(file) {
			removeRecovery();
			host.setAttribute("aria-busy", "true");
			host.classList.remove("castaway-offline");
			try {
				var data = await CastawayData.load(file);
				if (!alive) return;
				if (cfg.sound && window.AudioContext) audio = soundPlayer(data.sounds);
				player = JohnnyReborn.createPlayer(canvas, data.map, data.archive, settings, function (id) {
					if (audio) audio.play(id);
				}, cfg.extend ? viewport : null);
				host.setAttribute("aria-busy", "false");
				visibility();
			} catch (error) {
				if (!alive) return;
				host.setAttribute("aria-busy", "false");
				if (audio) { audio.stop(); audio = null; }
				console.warn("Johnny Castaway could not start", error);
				host.classList.add("castaway-offline");
				var preview = context.preview && window.frameElement;
				if (!preview || !preview.matches(".studio-editor #stage #preview")) return;
				var editor = preview.ownerDocument;
				panel = editor.createElement("div");
				panel.className = "ed-tools";
				var message = editor.createElement("span");
				message.className = "grp";
				message.setAttribute("role", "status");
				message.textContent = file ? "Choose the original johncast.exe freeware download." : "Could not load Johnny Castaway.";
				panel.appendChild(message);
				var retry = editor.createElement("button");
				retry.className = "btn small";
				retry.textContent = "Retry";
				retry.onclick = function () {
					if (!window.CastawayData || !window.JSZip || !window.JohnnyReborn) { location.reload(); return; }
					start();
				};
				panel.appendChild(retry);
				if (window.CastawayData && window.JSZip && window.JohnnyReborn && window.crypto && crypto.subtle) {
					var browse = editor.createElement("button"), input = editor.createElement("input");
					browse.className = "btn small";
					browse.textContent = "Open johncast.exe";
					input.type = "file";
					input.hidden = true;
					input.accept = ".exe";
					browse.onclick = function () { input.click(); };
					input.onchange = function () {
						if (input.files.length) start(input.files[0]);
					};
					panel.appendChild(browse);
					panel.appendChild(input);
				}
				preview.closest("#stage").before(panel);
				window.addEventListener("pagehide", removeRecovery);
			}
		}
		start();
	}
	SSO.register({
		id: "johnnycastaway", name: "Johnny Castaway", category: "worlds",
		description: "The 1992 island screensaver, with its rare visitors, eleven-day story and holiday surprises. The first visit downloads the original freeware from the Internet Archive.",
		size: [1920, 1080], sizeFor: function (c, thumb) {
			if (c.canvas === "classic") return thumb ? [640, 480] : [1440, 1080];
			if (c.canvas === "square") return thumb ? [540, 540] : [1080, 1080];
			if (c.canvas === "ultrawide") return thumb ? [1280, 540] : [2560, 1080];
			return K.stageSize(c, thumb);
		},
		fields: [
			{ key: "title", label: "Break message", group: "Scene", type: "text", default: "" },
			{ key: "sound", label: "Original sounds", group: "Scene", type: "bool", default: false },
			{ key: "extend", label: "Extend scenery", group: "Style", type: "bool", default: true },
			Object.assign({}, K.CANVAS_FIELD, { options: K.CANVAS_FIELD.options.concat([
				["classic", "Classic (4:3)"], ["square", "Square (1:1)"], ["ultrawide", "Ultrawide (21:9)"]
			]) })
		],
		presets: [
			{ name: "Johnny Castaway", tags: tags, values: {}, thumbnail: "thumbs/johnnycastaway.webp?v=3" },
			{ name: "Johnny Castaway: starting soon", tags: tags, values: { title: "Starting soon" }, thumbnail: "thumbs/johnnycastaway-start.webp?v=3" },
			{ name: "Johnny Castaway: be right back", tags: tags, values: { title: "Be right back" }, thumbnail: "thumbs/johnnycastaway-brb.webp?v=3" }
		],
		libs: ["thirdparty/jszip.min.js", "thirdparty/johnny-reborn/engine.js?v=3", "overlays/templates/castaway-data.js?v=2"],
		css: ".castaway-stage{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;align-items:stretch;background:#000;overflow:hidden}" +
			".castaway-picture{position:relative;z-index:0;flex:1 1 0;min-height:0;overflow:hidden}" +
			".castaway-picture canvas{position:absolute;top:0;left:0;width:100%;height:100%;image-rendering:pixelated}" +
			".castaway-picture canvas:not([width='640']),.castaway-picture canvas:not([height='480']){object-fit:cover;image-rendering:auto}" +
			".castaway-original{z-index:1;object-fit:contain}" +
			".castaway-stage[aria-busy=true] .castaway-original,.castaway-offline .castaway-original{background:center/contain no-repeat url(thumbs/johnnycastaway.webp?v=3)}" +
			".castaway-caption{flex:none;align-self:center;box-sizing:border-box;max-width:96%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:.55em 0 .65em;color:#fff5cf;font:bold 5vmin/1.1 'Courier New',monospace;letter-spacing:.08em;text-align:center}",
		render: render
	});
})();
