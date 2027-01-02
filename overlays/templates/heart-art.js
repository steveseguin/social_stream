/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	var signs = {
		"♥": "M0 9 C-2 7 -11 2 -10 -4 C-9 -10 -3 -10 0 -6 C3 -10 9 -10 10 -4 C11 2 2 7 0 9Z",
		"★": "M0 -10 L3 -3.4 10 -3 5 2 6 9 0 6 -6 9 -5 2 -10 -3 -3 -3.4Z",
		"+": "M-6 -5 A4 4 0 1 1 2 -5 A4 4 0 1 1 -6 -5 M-10 8 Q-10 0 -2 0 Q4 0 5 8Z M5 -6 H7 V-3 H10 V-1 H7 V2 H5 V-1 H2 V-3 H5Z",
		"👍": "M-10 -2 H-7 V8 H-10Z M-5 -2 Q0 -5 0 -10 Q5 -10 3 -3 H8 Q11 -3 9 1 L7 7 Q6 9 3 9 L-5 8Z",
		"✦": "M0 -11 Q1 -1 10 0 Q1 1 0 11 Q-1 1 -10 0 Q-1 -1 0 -11"
	};
	SSO.audienceSign = function (a, icon, x, y, size, color) {
		var g = a.g;
		g.save();
		g.translate(x, y);
		g.scale(size / 20, size / 20);
		if (Object.prototype.hasOwnProperty.call(signs, icon)) a.path(signs[icon], color);
		else a.label(icon, 0, 0, 21, color, 24);
		g.restore();
	};
	SSO.prizeConfetti = function (a, age, colors) {
		if (a.reduced || age < 0 || age > 2.5) return;
		var g = a.g, rand = K.seeded("party");
		g.save();
		g.globalAlpha = K.ramp(2.5, 1.8, age);
		for (var i = 0; i < 88; i++) {
			var t = age - rand() * .45;
			var x = (18 + t * (55 + 330 * rand())) * (i % 2 ? 1 : -1);
			var y = 740 - t * (570 + 650 * rand()) + 510 * t * t;
			if (t < 0 || y < -10 || y > 970) continue;
			g.save();
			g.translate(i % 2 ? x : 540 + x, y);
			g.rotate(i + 5 * t);
			g.scale(Math.sin(i + t * 10), 1);
			g.fillStyle = colors[i % colors.length];
			g.fillRect(-4, -7, 8, 14);
			g.restore();
		}
		g.restore();
	};
	// Draw in design coordinates. Stop requesting frames when a scene has settled.
	SSO.heartArt = function (host, w, h, draw, cover) {
		var cv = K.canvas(2 * w, 2 * h), g = cv.getContext("2d"), last = 0, frame;
		var reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
		cv.style.cssText = "display:block;width:100%;height:100%;object-fit:contain";
		cv.setAttribute("role", "img");
		host.appendChild(cv);
		function resize() {
			if (cover) {
				var scale = Math.min(1, 2048 / Math.max(host.clientWidth, host.clientHeight));
				cv.width = Math.max(1, Math.round(host.clientWidth * scale));
				cv.height = Math.max(1, Math.round(host.clientHeight * scale));
			}
			g.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0);
			g.lineJoin = g.lineCap = "round";
			if (cover && !frame) frame = requestAnimationFrame(tick);
		}
		if (cover) {
			cv.style.objectFit = "fill";
			window.addEventListener("resize", resize);
		}
		resize();
		function paint(color, edge, weight, shape) {
			if (color) {
				g.fillStyle = color;
				if (shape) g.fill(shape); else g.fill();
			}
			if (edge) {
				g.strokeStyle = edge;
				g.lineWidth = weight || 3;
				if (shape) g.stroke(shape); else g.stroke();
			}
		}
		function path(d, color, edge, weight) {
			var shape = new Path2D(d);
			paint(color, edge, weight, shape);
			return shape;
		}
		function oval(x, y, rx, ry, color, edge, weight, tilt) {
			g.beginPath();
			g.ellipse(x, y, rx, ry, tilt || 0, 0, K.TAU);
			paint(color, edge, weight);
		}
		function box(x, y, width, height, r, color, edge, weight) {
			K.rr(g, x, y, width, height, r);
			paint(color, edge, weight);
		}
		function gradient(a, b, colors, across) {
			var grad = across ? g.createLinearGradient(a, 0, b, 0) : g.createLinearGradient(0, a, 0, b);
			colors.forEach(function (c, i) { grad.addColorStop(i / (colors.length - 1), c); });
			return grad;
		}
		function label(str, x, y, size, color, width, font, align) {
			g.textAlign = align || "center";
			g.textBaseline = "middle";
			g.font = font ? font.replace("#", size + "px") : '900 ' + size + 'px "Segoe UI",sans-serif';
			g.fillStyle = color;
			g.fillText(str, x, y, width || w);
		}
		function tick(t) {
			frame = 0;
			if (t - last >= 32) {
				var dt = Math.min(0.1, (t - last) / 1000);
				last = t;
				g.clearRect(0, 0, w, h);
				if (!draw(t / 1000, dt)) return;
			}
			frame = requestAnimationFrame(tick);
		}
		function wake(description) {
			cv.setAttribute("aria-label", description);
			if (!frame) frame = requestAnimationFrame(tick);
		}
		SSO.onCleanup(host, function () {
			cancelAnimationFrame(frame);
			if (cover) window.removeEventListener("resize", resize);
		});
		return { g: g, reduced: reduced, path: path, oval: oval, box: box, paint: paint, label: label, gradient: gradient, wake: wake };
	};
})();
