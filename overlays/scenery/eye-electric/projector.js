/* One focal point, a constant optical speed and one continuous clock for the entire drawing. */
(function () {
	"use strict";
	var step = 0.176,
		twist = 0.22,
		duration = 13,
		base = "overlays/scenery/eye-electric/";
	function makeDeck(seed) {
		var all = [],
			bag = [],
			recent = [],
			last = "",
			opening = ["eye", "moth", "ammonite", "photo-camera"],
			first = true;
		function random() {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			return seed / 4294967296;
		}
		Object.keys(SSO.eyeImpressions).forEach(function (family) {
			Object.keys(SSO.eyeImpressions[family]).forEach(function (name) {
				all.push({ name: name, family: family });
			});
		});
		["eye", "moth", "eclipse"].forEach(function (name) {
			all.push({ name: name, family: "Woodcut" });
		});
		return function () {
			if (!bag.length) {
				bag = all.slice();
				for (var i = bag.length - 1; i > 0; i--) {
					var k = Math.floor(random() * (i + 1)),
						item = bag[i];
					bag[i] = bag[k];
					bag[k] = item;
				}
				if (recent.length)
					bag = bag
						.filter(function (s) {
							return recent.indexOf(s) !== -1;
						})
						.concat(
							bag.filter(function (s) {
								return recent.indexOf(s) === -1;
							})
						);
			}
			var i = bag.length - 1;
			if (first && opening.length) {
				var name = opening.shift();
				i = bag.findIndex(function (s) {
					return s.name === name;
				});
				if (!opening.length) first = false;
			} else while (i > 0 && bag[i].family === last) i--;
			var s = bag.splice(i, 1)[0];
			recent.push(s);
			if (recent.length > 48) recent.shift();
			last = s.family;
			return SSO.eyeInk.make(s);
		};
	}
	function projection(canvas, seed) {
		var g = SSO.vectorInk ? SSO.vectorInk.renderer(canvas) : canvas.getContext("2d", { alpha: false }),
			next = makeDeck(seed),
			layers = [null],
			index = 0;
		var mini,
			miniContext,
			miniSubject,
			miniTime = -1,
			miniExtent = 1664;
		var clearRadius = {
			eye: 94,
			moth: 70,
			eclipse: 103,
			shell: 64,
			shutter: 61,
			arch: 87,
			canopy: 103,
			corolla: 68,
			chrysalis: 67,
			feathers: 65,
			gears: 64,
			tide: 65,
			strings: 43,
			clock: 57,
			maw: 54,
			orrery: 57,
			crystal: 95,
			web: 72,
			medusa: 6,
			cassette: 60,
			lantern: 46,
			sand: 29,
			loom: 60,
			keys: 77,
			visor: 61,
			owl: 35,
			rigging: 75,
			valley: 62
		};
		if (!g) throw new Error("2D projection unavailable");
		function advance() {
			var previous = layers[layers.length - 1], subject = next();
			if (previous) subject.passage = SSO.eyeInk.passage(previous, subject);
			layers.push(subject);
		}
		while (layers.length < 7) advance();
		return function (width, height, time) {
			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}
			if (g.beginFrame) g.beginFrame(width, height);
			var position = time / duration,
				whole = Math.floor(position),
				u = position - whole;
			while (index < whole) {
				layers.shift();
				advance();
				index++;
			}
			var unit = Math.max(width, height) / 1024,
				halfDiag = Math.hypot(width, height) * 0.5,
				zoom = Math.pow(step, -u);
			g.lineJoin = "round";
			g.lineCap = "round";
			// Keep the receding foreground until even its innermost edge lies outside the frame.
			// Resetting the transform for the child lets a wing or shutter move without steering the camera.
			function layer(ctx, i, size, a, cx, cy) {
				if (i >= layers.length || size * 512 < 1) return;
				function inner() {
					layer(ctx, i + 1, size * step, a - twist, cx, cy);
				}
				var d = layers[i];
				if (!d || (ctx === g && halfDiag < size * clearRadius[d.stage])) {
					inner();
					return;
				}
				ctx.save();
				ctx.setTransform(size * Math.cos(a), size * Math.sin(a), -size * Math.sin(a), size * Math.cos(a), cx, cy);
				if (!g.beginFrame && ctx === g && size <= 0.085) {
					// This entire distant world occupies at most 283 screen pixels. Never enlarge this cache.
					if (!mini) {
						mini =
							typeof OffscreenCanvas !== "undefined"
								? new OffscreenCanvas(288, 288)
								: document.createElement("canvas");
						mini.width = mini.height = 288;
						miniContext = mini.getContext("2d", { alpha: false });
						miniContext.lineJoin = miniContext.lineCap = "round";
					}
					if (d !== miniSubject || time - miniTime >= 0.125) {
						layer(miniContext, i, 144 / miniExtent, 0, 144, 144);
						miniSubject = d;
						miniTime = time;
					}
					ctx.drawImage(mini, -miniExtent, -miniExtent, 2 * miniExtent, 2 * miniExtent);
				} else {
					var child = layers[i + 1];
					if (child && child.passage && size * 100 > 16) {
						inner.fringe = function () {
							var cs = size * step * Math.cos(a - twist), sn = size * step * Math.sin(a - twist);
							ctx.setTransform(cs, sn, -sn, cs, cx, cy);
							SSO.eyeInk.drawPassage(ctx, child.passage, true);
						};
					}
					var age = time - (whole + i - 1) * duration;
					SSO.eyeInk.scene(ctx, d, age + (d.family === "Woodcut" ? 0 : 65), inner, age);
				}
				ctx.restore();
			}
			layer(g, 0, (unit * zoom) / step, twist * (1 + u), width / 2, height / 2);
			if (g.endFrame) g.endFrame();
			return layers[1].name;
		};
	}
	SSO.eyeProjection = projection;
	if (typeof document === "undefined") return;

	SSO.playEyeElectric = function (host, c, still, fallback) {
		var canvas,
			previous,
			worker,
			draw,
			closed = false,
			busy = false,
			visible = true,
			firstFrame = false,
			started = false,
			local = false,
			seed = (Math.random() * 4294967296) >>> 0;
		var reduced = window.matchMedia("(prefers-reduced-motion: reduce)"),
			raf = 0,
			fadeTimer = 0;
		var elapsed = 0,
			last = null,
			nextFrame = 0,
			width = 1,
			height = 1,
			lastWidth = 0,
			lastHeight = 0;
		function surface() {
			canvas = document.createElement("canvas");
			canvas.setAttribute("aria-hidden", "true");
			canvas.style.cssText =
				"position:absolute;top:0;left:0;width:100%;height:100%;opacity:0;transition:opacity 300ms linear;pointer-events:none";
			host.appendChild(canvas);
		}
		function paused() {
			return !visible || document.hidden || still(c.motion, reduced);
		}
		function fit() {
			var w = host.clientWidth || 1,
				h = host.clientHeight || 1,
				dpr = window.devicePixelRatio || 1;
			// Render vector edges at source resolution, with a ceiling for oversized browser sources.
			var scale = Math.min(dpr, Math.sqrt((3840 * 2160) / (w * h)));
			width = Math.max(1, Math.round(w * scale));
			height = Math.max(1, Math.round(h * scale));
			if (!closed && !busy && (worker || draw)) send();
		}
		function presented(name) {
			if (closed) return;
			busy = false;
			canvas.dataset.print = name;
			if (!firstFrame) {
				firstFrame = true;
				canvas.style.opacity = "1";
				fadeTimer = setTimeout(function () {
					if (previous) {
						previous.remove();
						previous = null;
					}
					started = true;
					sync();
				}, 310);
			}
			if (width !== lastWidth || height !== lastHeight) send();
		}
		function send() {
			if (closed || busy || (!worker && !draw)) return;
			busy = true;
			lastWidth = width;
			lastHeight = height;
			if (worker) worker.postMessage({ width: width, height: height, time: elapsed });
			else {
				try {
					presented(draw(width, height, elapsed));
				} catch (e) {
					classic();
				}
			}
		}
		function frame(now) {
			raf = 0;
			if (closed || paused() || !started) return;
			if (now >= nextFrame - 0.2 && !busy) {
				var interval = 1000 / (local ? 24 : 30);
				if (last !== null) elapsed += Math.min(0.1, (now - last) * 0.001);
				last = now;
				nextFrame = nextFrame && now - nextFrame < interval ? nextFrame + interval : now + interval;
				send();
			}
			if (!closed) raf = requestAnimationFrame(frame);
		}
		function sync() {
			if (raf) cancelAnimationFrame(raf);
			raf = 0;
			last = null;
			nextFrame = 0;
			if (!closed && started && !paused()) raf = requestAnimationFrame(frame);
		}
		function stop() {
			if (closed) return;
			closed = true;
			clearTimeout(fadeTimer);
			cancelAnimationFrame(raf);
			if (worker) worker.terminate();
			worker = null;
			document.removeEventListener("visibilitychange", sync);
			window.removeEventListener("resize", fit);
			reduced.removeListener(sync);
			off();
		}
		function classic() {
			if (!closed) {
				stop();
				fallback();
			}
		}
		function inPage() {
			if (closed || local) return;
			local = true;
			busy = false;
			if (worker) {
				worker.terminate();
				worker = null;
				previous = canvas;
				surface();
			}
			firstFrame = false;
			started = false;
			clearTimeout(fadeTimer);
			sync();
			SSO.loadScripts(
				[base + "impressions.js", base + "print-room.js?v=engraving1", base + "woodcuts.js?v=engraving1"],
				function () {
					if (closed) return;
					try {
						draw = projection(canvas, seed);
						fit();
					} catch (e) {
						classic();
					}
				}
			);
		}
		var off = SSO.obs.on("obsSourceVisibleChanged", function (e) {
			if (e && typeof e.visible === "boolean") {
				visible = e.visible;
				sync();
			}
		});
		document.addEventListener("visibilitychange", sync);
		window.addEventListener("resize", fit);
		reduced.addListener(sync);
		SSO.onCleanup(host, stop);
		surface();
		fit();
		if (canvas.transferControlToOffscreen && window.Worker && location.protocol !== "file:") {
			try {
				worker = new Worker("scenery/eye-electric/press-worker.js?v=engraving1");
				worker.onerror = function (e) { e.preventDefault(); inPage(); };
				worker.onmessage = function (e) {
					if (e.data.error) inPage();
					else presented(e.data.name);
				};
				var offscreen = canvas.transferControlToOffscreen();
				worker.postMessage({ canvas: offscreen, seed: seed }, [offscreen]);
				send();
			} catch (e) {
				inPage();
			}
		} else inPage();
	};
})();
