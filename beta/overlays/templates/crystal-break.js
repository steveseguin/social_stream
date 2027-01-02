/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	var minerals = {
		ice: ["#091542", "#103378", "#1969be", "#2ebee0", "#a8faff", "#f5ffff"],
		amethyst: ["#180e39", "#38135f", "#6936ae", "#bd63ee", "#ffa9f0", "#fff6ff"],
		ember: ["#2a0d33", "#711335", "#ba2346", "#f1602a", "#ffbc52", "#fff2ba"]
	};
	function facet(a, b, d) {
		var path = new Path2D();
		path.moveTo(a.x, a.y);
		path.lineTo(b.x, b.y);
		path.lineTo(d.x, d.y);
		path.closePath();
		return path;
	}
	function glint(g, x, y, size) {
		g.save();
		g.translate(x, y);
		g.scale(size * .75, size);
		g.beginPath();
		g.moveTo(0, -1);
		g.quadraticCurveTo(0, 0, 1, 0);
		g.quadraticCurveTo(0, 0, 0, 1);
		g.quadraticCurveTo(0, 0, -1, 0);
		g.quadraticCurveTo(0, 0, 0, -1);
		g.fillStyle = "#fff";
		g.fill();
		g.restore();
	}
	// Radius of a familiar heart outline along the ray to this chip, measured from the middle.
	function heartOrder(x, y) {
		var angle = Math.atan2(Math.abs(x), -y), lo = 0, hi = Math.PI, u, v;
		for (var i = 0; i < 14; i++) {
			var a = (lo + hi) * .5;
			u = Math.pow(Math.sin(a), 3);
			v = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
			if (Math.atan2(u, v) < angle) lo = a;
			else hi = a;
		}
		return Math.hypot(x, y) / Math.hypot(u, v);
	}
	// Make an opaque, deterministic mosaic once. Adjacent facets share vertices so a refresh opens the same holes.
	function mosaic(g, cfg, w, h, colors) {
		var rand = SSO.seeded("ice:" + cfg.run), faces = [];
		var size = Math.sqrt(w * h / ({ large: 100, medium: 525, fine: 1300 }[cfg.pieces]));
		var nx = Math.max(3, Math.round(w / size)), ny = Math.max(3, Math.round(h / size));
		var dx = w / nx, dy = h / ny, prev;
		function add(a, b, d) {
			var x = (a.x + b.x + d.x) / 3, y = (a.y + b.y + d.y) / 3;
			var u = x / w * 2 - 1, v = y / h * 2 - 1, dist = Math.hypot(u, v);
			var brightness = (1 - dist) * 1.45 + Math.sin(x / size * .8 - y / size * .5) * .5 + rand() * 1.8;
			var k = SSO.clamp(Math.floor(brightness + 1), 0, 3);
			var path = facet(a, b, d), grad = g.createLinearGradient(a.x, a.y, d.x, d.y);
			grad.addColorStop(0, colors[k]);
			grad.addColorStop(1, colors[k + 1]);
			g.fillStyle = grad;
			g.fill(path);
			g.strokeStyle = "rgba(184,231,255,.26)";
			g.lineWidth = 1;
			g.stroke(path);
			g.fillStyle = rand() < .5 ? "rgba(255,255,255,.13)" : "rgba(16,4,47,.13)";
			g.fill(facet(a, b, { x: x, y: y }));
			if (rand() > .75) {
				g.fillStyle = "rgba(255,255,255,.4)";
				g.fill(facet(a, b, { x: a.x * .92 + d.x * .08, y: a.y * .92 + d.y * .08 }));
			}
			if (rand() < .055) glint(g, a.x, a.y, size * (.1 + rand() * .31));
			var order = rand();
			if (cfg.pattern === "edges") order = 1 - Math.max(Math.abs(u), Math.abs(v)) + rand() * .09;
			if (cfg.pattern === "heart") {
				order = heartOrder(u * Math.max(1, w / h), (v + .2) * Math.max(1, h / w) * 1.15);
			}
			faces.push({ x: x, y: y, shape: path, color: colors[k + 1], order: order, size: size });
		}
		g.fillStyle = colors[1];
		g.fillRect(0, 0, w, h);
		for (var j = 0; j <= ny; j++) {
			var row = [];
			for (var i = 0; i <= nx; i++) {
				row.push({ x: dx * (i + (!i || i === nx ? 0 : (rand() - .5) * .62)),
					y: dy * (j + (!j || j === ny ? 0 : (rand() - .5) * .62)) });
				if (!j || !i) continue;
				if (rand() < .5) {
					add(prev[i - 1], prev[i], row[i]);
					add(row[i], row[i - 1], prev[i - 1]);
				} else {
					add(row[i - 1], prev[i - 1], prev[i]);
					add(prev[i], row[i], row[i - 1]);
				}
			}
			prev = row;
		}
		faces.sort(function (a, b) { return a.order - b.order; });
		return faces;
	}
	function jewel(g, colors) {
		var points = [[0, -10], [-10, -19], [-21, -17], [-26, -6], [-22, 5], [0, 25], [22, 5], [26, -6], [21, -17], [10, -19]];
		var light = [4, 5, 3, 2, 3, 2, 3, 4, 3, 5];
		g.lineWidth = 1;
		g.strokeStyle = "#ffffff85";
		points.forEach(function (p, i) {
			var q = points[(i + 1) % points.length];
			var tri = facet({ x: p[0], y: p[1] }, { x: q[0], y: q[1] }, { x: -3, y: 1 });
			g.fillStyle = colors[light[i]];
			g.fill(tri);
			g.stroke(tri);
		});
		glint(g, -14, -14, 11);
	}
	function meter(g, c, w, h, colors, count, goal, pulse) {
		g.save();
		var s = Math.min(w / 485, h / 465);
		g.translate(w / 2, h - 62 * s);
		g.scale(s, s);
		g.fillStyle = "#070f23f5";
		g.strokeStyle = colors[4];
		g.lineWidth = 2;
		g.beginPath();
		g.moveTo(-216, 0);
		g.lineTo(-184, -42);
		g.lineTo(184, -42);
		g.lineTo(216, 0);
		g.lineTo(184, 42);
		g.lineTo(-184, 42);
		g.closePath();
		g.fill();
		g.stroke();
		g.save();
		g.translate(-157, -1);
		g.scale(1 + .2 * pulse, 1 + .2 * pulse);
		jewel(g, colors);
		g.restore();
		g.fillStyle = "#fff";
		g.font = '800 24px "Segoe UI",sans-serif';
		g.fillText(Array.from(c.title).slice(0, 40).join(""), -112, -9, 284);
		g.font = '700 18px "Segoe UI",sans-serif';
		g.fillStyle = colors[4];
		var unit = SSO.heartWords(c, goal).unit;
		g.fillText(count.toLocaleString("en-US") + " / " + goal.toLocaleString("en-US") + " " + unit, -112, c.title ? 14 : 4, 286);
		g.fillStyle = "#34415a";
		g.fillRect(-112, 23, 282, 5);
		g.fillStyle = colors[4];
		g.fillRect(-112, 23, 282 * count / goal, 5);
		g.restore();
	}
	SSO.heartScenes.crystalbreak = function (host, c, goal) {
		var colors = minerals[c.mineral], cv = K.canvas(1, 1), fx = K.canvas(1, 1);
		var ice = cv.getContext("2d"), g = fx.getContext("2d");
		cv.style.cssText = fx.style.cssText = "position:absolute;top:0;left:0;width:100%;height:100%";
		cv.setAttribute("role", "img");
		host.appendChild(cv);
		host.appendChild(fx);
		var w, h, faces, opened = 0, target = 0, count = 0, frame, shards = [], hit = -1000;
		var reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
		function remove(to, animate, now) {
			ice.save();
			ice.globalCompositeOperation = "destination-out";
			ice.lineWidth = 2.5;
			ice.lineJoin = "round";
			ice.strokeStyle = ice.fillStyle = "#000";
			for (; opened < to; opened++) {
				var f = faces[opened];
				ice.fill(f.shape);
				ice.stroke(f.shape);
				if (animate && shards.length < 80) {
					shards.push({ face: f, start: now, spin: (Math.random() - .5) * 9,
						dx: (f.x - w * .5) * .45 + (Math.random() - .5) * h * .32, dy: h * (.16 + Math.random() * .32) });
				}
			}
			ice.restore();
			if (opened === faces.length) ice.clearRect(0, 0, w, h);
		}
		function draw(now) {
			frame = 0;
			g.clearRect(0, 0, w, h);
			if (opened < target) remove(opened + Math.ceil((target - opened) / 4), true, now);
			var t = Math.max(0, 1 - (now - hit) / 460);
			if (t && opened < faces.length) {
				g.strokeStyle = colors[5];
				g.globalAlpha = t;
				g.lineWidth = 1 + 3 * t;
				g.stroke(faces[opened].shape);
				glint(g, faces[opened].x, faces[opened].y, faces[opened].size * t * .75);
				g.globalAlpha = 1;
			}
			shards = shards.filter(function (item) {
				var dt = (now - item.start) / 800;
				if (dt >= 1) return false;
				var f = item.face;
				g.save();
				g.translate(f.x + item.dx * dt, f.y - item.dy * dt + 1.6 * h * dt * dt);
				g.rotate(dt * item.spin);
				g.scale(Math.cos(item.spin * dt) * (1 - dt), 1 - dt);
				g.translate(-f.x, -f.y);
				g.globalAlpha = 1 - dt;
				g.fillStyle = dt < .08 ? colors[5] : f.color;
				g.fill(f.shape);
				g.strokeStyle = colors[4];
				g.stroke(f.shape);
				g.restore();
				return true;
			});
			if (c.meter && count < goal) meter(g, c, w, h, colors, count, goal, t);
			if (shards.length || t || opened < target) frame = requestAnimationFrame(draw);
		}
		function paint(instant) {
			// Even a six-figure goal opens a chip on the first tap. Keep the last one until the goal.
			target = count ? Math.max(1, Math.floor(faces.length * count / goal)) : 0;
			if (instant || reduced) {
				shards = [];
				hit = -1000;
				remove(target, false, 0);
				cancelAnimationFrame(frame);
				draw(performance.now());
			} else {
				hit = performance.now();
				if (!frame) frame = requestAnimationFrame(draw);
			}
		}
		function build() {
			var scale = Math.min(1, 2048 / Math.max(host.clientWidth, host.clientHeight));
			w = cv.width = fx.width = Math.max(1, Math.round(host.clientWidth * scale));
			h = cv.height = fx.height = Math.max(1, Math.round(host.clientHeight * scale));
			opened = 0;
			faces = mosaic(ice, c, w, h, colors);
			paint(true);
		}
		function update(state, delta) {
			var old = count;
			count = Math.min(goal, state.total);
			cv.setAttribute("aria-label", "Reveal " + count + " / " + goal);
			if (!faces || count < old) build();
			else paint(!delta);
		}
		window.addEventListener("resize", build);
		SSO.onCleanup(host, function () {
			window.removeEventListener("resize", build);
			cancelAnimationFrame(frame);
		});
		return { update: update };
	};
})();
