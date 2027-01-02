/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";

	// Use the same native dimensions for the OBS source, gallery and live preview.
	var PI = Math.PI;
	function withText(c) {
		return c.wake === "custom" && SSO.petEvents.rules(c).some(function (r) { return r.text && r.action !== "off"; });
	}
	function dimensions(c, box) {
		var k = c.size / box.unit;
		return [Math.round(box.width * k), Math.round(box.height * k) + (withText(c) ? 48 : 0)];
	}

	SSO.cornerPet = function (def, layout, makeArt) {
		def.cornerPet = true;
		def.sizeFor = function (c) { return dimensions(c, layout(c)); };
		def.render = function (root, c, ctx) { render(root, c, ctx, layout(c), makeArt); };
		SSO.register(def);
	};

	function render(root, c, ctx, box, makeArt) {
		var left = c.corner.charAt(1) === "l", top = c.corner.charAt(0) === "t";
		var stage = document.createElement("div"), cv = document.createElement("canvas"), note;
		stage.style.cssText = "position:absolute;pointer-events:none;" + (left ? "left" : "right") + ":0;" + (top ? "top" : "bottom") + ":0;";
		cv.style.cssText = "position:absolute;bottom:0;left:0;width:100%;";
		stage.appendChild(cv);
		root.appendChild(stage);
		var g = cv.getContext("2d");
		if (withText(c)) {
			note = document.createElement("div");
			note.style.cssText = "position:absolute;left:50%;top:1%;box-sizing:border-box;max-width:98%;width:max-content;padding:.24em .66em;border-radius:1.2em;background:#fff6df;color:#362131;box-shadow:0 2px 6px #160c2655;font:600 15px/1.12 system-ui,sans-serif;text-align:center;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;opacity:0;transform:translate(-50%,6px);transition:transform .22s,opacity .18s";
			stage.appendChild(note);
		}
		var fontSize = 0;
		function fitNote() {
			if (!note) return;
			note.style.fontSize = fontSize + "px";
			// Keep short messages large and fit longer thanks into the two-line reserve.
			for (var f = fontSize - 1; f >= 10 && note.scrollHeight > note.clientHeight + 1; f--) {
				note.style.fontSize = f + "px";
			}
		}
		function resize() {
			var size = dimensions(c, box);
			var fit = Math.min(1, (root.clientWidth || size[0]) / size[0], (root.clientHeight || size[1]) / size[1]);
			var w = size[0] * fit, h = Math.round(c.size * box.height / box.unit) * fit;
			stage.style.width = w + "px";
			stage.style.height = size[1] * fit + "px";
			cv.style.height = h + "px";
			var density = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
			cv.width = Math.round(w * density);
			cv.height = Math.round(h * density);
			fontSize = Math.min(16 * fit, Math.max(10, Math.round(w * 0.078)));
			fitNote();
		}

		// Paint the textured parts once. Moving reflections, eyelids and cast shadows are drawn in local space.
		function bake(x, y, w, h, paint) {
			var canvas = document.createElement("canvas"), main = g;
			canvas.width = 3 * w;
			canvas.height = 3 * h;
			g = canvas.getContext("2d");
			g.setTransform(3, 0, 0, 3, -x * 3, -y * 3);
			g.lineCap = g.lineJoin = "round";
			paint(g);
			g = main;
			return function () { g.drawImage(canvas, x, y, w, h); };
		}
		function stops(gradient, colors) {
			colors.forEach(function (color, i) { gradient.addColorStop(i / (colors.length - 1), color); });
			return gradient;
		}
		function shade(x, y, x2, y2, colors) { return stops(g.createLinearGradient(x, y, x2, y2), colors); }
		function radial(x, y, r, colors) { return stops(g.createRadialGradient(x, y, 0, x, y, r), colors); }
		function path(d, fill, line, width) {
			var p = new Path2D(d);
			if (fill) { g.fillStyle = fill; g.fill(p); }
			if (line) { g.strokeStyle = line; g.lineWidth = width || 1.5; g.stroke(p); }
			return p;
		}
		function oval(x, y, rx, ry, color, a) {
			g.beginPath(); g.ellipse(x, y, rx, ry, a || 0, 0, 2 * PI);
			g.fillStyle = color; g.fill();
		}
		function bloom(x, y, w, h, color) {
			g.save(); g.translate(x, y); g.scale(w, h);
			oval(0, 0, 1, 1, radial(0, 0, 1, [color, color.slice(0, 7) + "00"]));
			g.restore();
		}
		function sides(fn) {
			for (var side = -1; side <= 1; side += 2) {
				g.save(); g.scale(side, 1); fn(side); g.restore();
			}
		}
		function smooth(x) { x = Math.max(0,Math.min(1,x)); return x*x*(3-2*x); }
		function pulse(t, a, b, d) { return smooth((t-a)/(b-a)) - smooth((t-b)/(d-b)); }
		function blink(t) { return pulse(t, 0, .069, .184); }

		var draw = makeArt(c, {
			g: g, bake: bake, shade: shade, radial: radial, path: path, oval: oval,
			bloom: bloom, sides: sides, pulse: pulse, smooth: smooth, blink: blink
		});
		var current = null, waiting = [], since = 0, raf = 0, timer = 0, demo;
		var rest = c.wake || c.sleepy ? 0 : 1;
		var up = rest, open = rest, fromUp = rest, fromOpen = rest, settling = false;
		function start(cue) {
			current = cue;
			settling = false;
			fromUp = up;
			fromOpen = open;
			since = performance.now();
			if (note) {
				note.textContent = cue.text || "";
				fitNote();
				note.style.opacity = cue.text ? "1" : "0";
				note.style.transform = "translate(-50%,0)";
			}
		}
		function react(cue) {
			if (root.style.visibility === "hidden" || root.style.opacity === "0") return;
			clearTimeout(demo);
			if (current && !ctx.preview) {
				if (waiting.length < 20) waiting.push(cue);
				return;
			}
			start(cue);
			clearTimeout(timer);
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(frame);
		}
		function frame(now) {
			var t = now / 1000, age = Math.max(0, (now-since)/1000);
			if (current && age >= current.seconds) {
				if (note) { note.style.opacity = "0"; note.style.transform = "translate(-50%,6px)"; }
				current = null;
				if (waiting.length) { start(waiting.shift()); age = 0; }
			}
			// Keep the gesture short even when a caption is held for longer.
			var action = current ? current.action : "", hold = current ? current.seconds : 4;
			var u = age * 4 / Math.min(4,hold);
			var end = current ? (hold-age)*4/Math.min(4,hold) : 0;
			// Stay up for queued cues. If the pet has already started settling,
			// let that motion finish instead of snapping upright on the next frame.
			if (!waiting.length && end < .72) settling = true;
			up = open = rest;
			if (current && !rest) {
				up = fromUp + (1 - fromUp) * smooth(u / .42);
				open = fromOpen + (1 - fromOpen) * smooth((u - .04) / .2);
				if (settling) {
					up *= smooth(end / .72);
					open *= smooth((end - .1) / .4);
				}
			}
			g.setTransform(cv.width / box.width, 0, 0, cv.height / box.height, cv.width / 2, box.baseline * cv.height / box.height);
			g.clearRect(-box.width / 2, -box.baseline, box.width, box.height);
			g.lineCap = g.lineJoin = "round";
			if (left) g.scale(-1, 1);
			var idleBlink = rest ? blink(t % 4.51) : u > 4 ? blink((u - 2.78) % 4.51) : 0;
			draw(t, action, u, up, open * (1 - idleBlink), rest);
			// A sleeping pet only needs a few drawings a second.
			timer = setTimeout(function () { raf = requestAnimationFrame(frame); }, current ? 14 : rest ? 42 : 80);
		}

		resize();
		frame(performance.now());
		window.addEventListener("resize",resize);
		if (c.wake) SSO.petEvents.bind(root,c,ctx,react);
		else if (!ctx.hosted) {
			function watch(name,action) {
				SSO.onCleanup(root,SSO.obs.on(name,function () { react({action:action,seconds:4}); }));
			}
			watch("obsSceneChanged",box.scene);
			watch("obsStreamingStarted",box.live);
			if (ctx.replayScene) react({action:box.scene,seconds:4});
			else if (ctx.preview) demo = setTimeout(function () { react({action:box.live,seconds:4}); },450);
		}
		SSO.onCleanup(root,function () {
			cancelAnimationFrame(raf);clearTimeout(timer);clearTimeout(demo);
			window.removeEventListener("resize",resize);
		});
	}
})();
