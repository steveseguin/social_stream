/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Self-playing garden, clockwork and snow mazes for backgrounds and break screens. */
(function () {
	"use strict";
	var K = SSO.kit, turn = Math.PI * 2;
	var north = 1, east = 2, south = 4, west = 8;

	// Carve a spanning tree, recording the walk (including backtracking) until the goal is found.
	// On the clock face a row is a ring, and its two ends are neighbours.
	function carve(cols, rows, rings, goal, random) {
		var count = cols * rows, walls = new Uint8Array(count).fill(15), seen = new Uint8Array(count);
		var start = rings ? (rows - 1) * cols : 0, stack = [start], walk = [start], found = false;
		seen[start] = 1;
		while (stack.length) {
			var here = stack[stack.length - 1], x = here % cols, y = Math.floor(here / cols), next = [];
			if (y > 0) { next.push([here - cols, north, south]); }
			if (x + 1 < cols || rings) { next.push([y * cols + (x + 1) % cols, east, west]); }
			if (y + 1 < rows) { next.push([here + cols, south, north]); }
			if (x > 0 || rings) { next.push([y * cols + (x + cols - 1) % cols, west, east]); }
			next = next.filter(function (edge) { return !seen[edge[0]]; });
			if (next.length) {
				var edge = next[Math.floor(random() * next.length)], cell = edge[0];
				walls[here] &= ~edge[1]; walls[cell] &= ~edge[2];
				seen[cell] = 1; stack.push(cell);
			} else { stack.pop(); }
			if (!found && stack.length) {
				var last = stack[stack.length - 1];
				walk.push(last); found = last === goal;
			}
		}
		if (rings) { walls[goal] &= ~north; walk.push(-1); }
		return { walls: walls, walk: walk, cols: cols, rows: rows, goal: goal };
	}

	function circle(g, x, y, radius, color) {
		g.fillStyle = color; g.beginPath(); g.arc(x, y, radius, 0, turn); g.fill();
	}
	function oval(g, x, y, w, h, angle, color) {
		g.fillStyle = color; g.beginPath(); g.ellipse(x, y, w, h, angle, 0, turn); g.fill();
	}
	function polygon(g, points, color) {
		g.beginPath(); g.moveTo(points[0], points[1]);
		for (var i = 2; i < points.length; i += 2) { g.lineTo(points[i], points[i + 1]); }
		g.fillStyle = color; g.closePath(); g.fill();
	}
	function gear(g, x, y, radius, teeth, angle, metal) {
		g.save(); g.translate(x, y); g.rotate(angle);
		g.beginPath();
		for (var i = 0; i < teeth * 4; i++) {
			var a = turn * i / (teeth * 4), r = radius * (i % 4 < 2 ? 1 : 0.9);
			g.lineTo(r * Math.cos(a), r * Math.sin(a));
		}
		g.closePath(); g.fillStyle = metal; g.fill();
		g.lineWidth = radius * 0.014; g.strokeStyle = "#c79e64"; g.stroke();
		circle(g, 0, 0, radius * 0.74, "#192426");
		for (i = 0; i < 6; i++) {
			g.rotate(turn / 6); g.fillStyle = metal; g.fillRect(-radius * 0.065, -radius * 0.78, radius * 0.13, radius * 0.8);
		}
		circle(g, 0, 0, radius * 0.20, "#b89058"); circle(g, 0, 0, radius * 0.10, "#293737");
		g.restore();
	}
	function fox(g, stride, coat) {
		// Facing right: a white-tipped brush, pointed ears, dark feet and a narrow muzzle.
		var wag = Math.sin(stride) * 0.045;
		polygon(g, [-0.14, 0.01, -0.43, -0.14 + wag, -0.64, -0.10 + wag, -0.45, 0.065 + wag, -0.18, 0.14], coat);
		polygon(g, [-0.64, -0.10 + wag, -0.48, -0.135 + wag, -0.48, -0.04 + wag, -0.44, 0.065 + wag], "#fff4d9");
		oval(g, 0, 0.04, 0.28, 0.145, -0.07, coat);
		[-1, 1].forEach(function (side) {
			var dx = side * Math.sin(stride) * 0.055;
			oval(g, dx - 0.14, side * 0.13 + 0.04, 0.08, 0.033, -0.12, "#462c28");
			oval(g, 0.17 - dx, side * 0.11 + 0.04, 0.07, 0.033, 0, "#462c28");
		});
		polygon(g, [0.09, -0.11, 0.10, -0.27, 0.21, -0.17, 0.27, -0.24, 0.32, -0.07, 0.46, 0.015, 0.27, 0.13, 0.11, 0.09], coat);
		polygon(g, [0.25, 0.075, 0.44, 0.01, 0.28, 0.14, 0.17, 0.12], "#ffead3");
		circle(g, 0.30, -0.044, 0.022, "#261e21"); circle(g, 0.435, 0.013, 0.032, "#261e21");
	}
	function gardener(g, stride, coat, lantern) {
		g.fillStyle = "#503a29";
		g.fillRect(-0.21 + 0.045 * Math.sin(stride), -0.16, 0.2, 0.10);
		g.fillRect(-0.21 - 0.045 * Math.sin(stride), 0.06, 0.2, 0.10);
		oval(g, -0.02, 0, 0.22, 0.19, 0, coat);
		oval(g, 0.19, -0.16, 0.10, 0.055, -0.2, "#d8a77c");
		if (lantern) {
			g.fillStyle = "#332b26"; g.fillRect(0.25, -0.22, 0.14, 0.14);
			circle(g, 0.32, -0.15, 0.052, "#fff0a6");
		}
		oval(g, 0.015, 0, 0.205, 0.224, -0.22, "#b28146");
		oval(g, 0.04, -0.025, 0.145, 0.16, -0.22, "#67472e");
		oval(g, 0.056, -0.04, 0.135, 0.145, -0.22, "#efd397");
	}

	function startMaze(id, host, o) {
		var clock = id === "clockmaze", snow = id === "snowmaze", garden = !clock && !snow;
		var sc = K.scene(host, { fps: 30, paced: true }), round, seed, steps, unit, ox, oy;
		var light = "day", weather = "clear", elapsed = 0, duration = Math.max(2, Number(o.minutes || 3) * 60);
		var sector, core = 1.55, angle0, endAngle, stepIndex = 0;
		var printed = 0, facing, tiles = [], walkerSheet, drum, lastPicture, blend = 0;
		function loadArt(name, prepare) {
			var image = new Image();
			image.onload = function () {
				if (prepare) { prepare(image); }
				sc.drop("board");
			};
			image.src = "scenery/maze-" + name + ".webp";
			SSO.onCleanup(host, function () { image.onload = null; });
			return image;
		}
		function terrain(image) {
			for (var i = snow ? 2 : 0; i < (snow ? 4 : 2); i++) {
				var tile = K.canvas(256, 256), tg = tile.getContext("2d"), size = image.width / 2;
				tg.drawImage(image, (i % 2) * size + 2, Math.floor(i / 2) * size + 2, size - 4, size - 4, 0, 0, 256, 256);
				if (i === (snow ? 3 : 0)) {
					tg.globalCompositeOperation = "color";
					tg.fillStyle = o.c2; tg.globalAlpha = 0.75; tg.fillRect(0, 0, 256, 256);
				}
				// Reflect the edges so the landscape can extend across wide sources without square seams.
				var repeat = K.canvas(512, 512), rg = repeat.getContext("2d");
				for (var side = 0; side < 2; side++) {
					for (var row = 0; row < 2; row++) {
						rg.setTransform(side ? -1 : 1, 0, 0, row ? -1 : 1, side * 512, row * 512);
						rg.drawImage(tile, 0, 0);
					}
				}
				tiles[i] = rg.createPattern(repeat, "repeat");
				var span = [1.75, 2.7, 4.8, 1.65][i];
				tiles[i].setTransform(new DOMMatrix().scale(span / 256));
			}
		}
		function walkers(image) {
			walkerSheet = image;
			var custom = K.toRgb(o.c3), original = snow ? [213,107,48] : [56,104,136];
			if (custom.every(function (n, i) { return n === original[i]; })) { return; }
			var sheet = K.canvas(image.width, image.height), ctx = sheet.getContext("2d");
			ctx.drawImage(image, 0, 0);
			var y = snow ? 0 : image.height / 2, pixels;
			try { pixels = ctx.getImageData(0, y, image.width, image.height / 2); }
			catch (e) { return; } // Local files may forbid reading image pixels.
			var d = pixels.data;
			for (var i = 0; i < d.length; i += 4) {
				var r = d[i], g = d[i+1], b = d[i+2];
				if (!d[i+3] || (snow ? r < g * 1.22 || g < b * 1.18 : b < r || b <= g)) { continue; }
				var value = snow ? r / 195 : b / 118;
				for (var j = 0; j < 3; j++) { d[i+j] = custom[j] * value + Math.max(0, value - 1) * 52; }
			}
			ctx.putImageData(pixels, 0, y); walkerSheet = sheet;
		}
		var pieces = clock ? null : loadArt("pieces");
		var movement = clock ? loadArt("movement", function (image) {
			// Reconstruct the part of the barrel behind the brass bridge from its exposed half.
			drum = K.canvas(350, 350);
			var dg = drum.getContext("2d");
			dg.translate(175, 175);
			for (var half = 0; half < 2; half++) {
				dg.save(); dg.beginPath(); dg.rect(0, -175, 175, 350); dg.clip();
				dg.drawImage(image, -1430, -663, 1672, 941); dg.restore(); dg.rotate(Math.PI);
			}
		}) : null;
		if (!clock) { loadArt("materials", terrain); loadArt("walkers", walkers); }
		function piece(g, index, x, y, size) {
			if (!pieces || !pieces.complete || !pieces.naturalWidth) { return false; }
			var edge = pieces.naturalWidth / 3;
			g.drawImage(pieces, index % 3 * edge, Math.floor(index / 3) * edge, edge, edge, x - size / 2, y - size, size, size);
			return true;
		}
		function nextRound() {
			seed = Math.random().toString(36);
			var random = K.seeded(seed), aspect = sc.W / (sc.H - sc.top * 2);
			var cols = clock ? 20 : aspect > 3 ? 27 : aspect >= 1 ? 15 : 9;
			var rows = clock ? 6 : aspect > 3 ? 5 : aspect >= 1 ? 9 : 15;
			var goal = clock ? Math.floor(random() * cols) : snow ? cols * rows - 1 : Math.floor(cols * rows / 2);
			round = carve(cols, rows, clock, goal, random);
			sector = turn / cols; angle0 = -Math.PI / 2 - sector / 2;
			endAngle = angle0 + (goal + 0.5) * sector;
			// Distances along the walk keep the marble rolling at the same speed on every ring.
			steps = [0]; stepIndex = 0; facing = [];
			var face = 1;
			for (var i = 1; i < round.walk.length; i++) {
				var a = round.walk[i - 1], b = round.walk[i], length = 1;
				if (clock && b < 0) { length = core + 0.5; }
				else if (clock && Math.floor(a / cols) === Math.floor(b / cols)) { length = (core + Math.floor(a / cols) + 0.5) * sector; }
				steps.push(steps[i - 1] + length);
				if (!clock && Math.floor(a / cols) === Math.floor(b / cols)) { face = b > a ? 1 : -1; }
				facing.push(face);
			}
			fit(); sc.drop("board"); sc.drop("tracks");
		}
		function fit() {
			var height = (sc.H - sc.top * 2) * (o.layout === "corner" && !o.separateCaption ? 0.84 : 1);
			if (clock) {
				unit = Math.min(sc.W * 0.92, height * 0.91) / (2 * (core + round.rows + 0.95));
				ox = sc.W / 2; oy = sc.top + height / 2;
			} else {
				var wide = sc.W >= height;
				unit = Math.min(sc.W / (round.cols + (wide ? 3.3 : 1.6)), height / (round.rows + (wide ? 1.55 : 3.1)));
				ox = (sc.W - unit * round.cols) / 2; oy = sc.top + (height - unit * round.rows) / 2;
			}
		}
		function transform(g) { g.translate(ox, oy); g.scale(unit, unit); }
		function gardenWalls(g) {
			var w = round.cols, h = round.rows;
			var path = new Path2D(), rng = K.seeded(seed + "edges");
			function edge(x, y, dx, dy) {
				var lean = (rng() - 0.5) * (snow ? 0.36 : 0.1);
				path.moveTo(x, y);
				path.quadraticCurveTo(x + dx * 0.5 + dy * lean, y + dy * 0.5 + dx * lean, x + dx, y + dy);
			}
			for (var i = 0; i < round.walls.length; i++) {
				var x = i % w, y = Math.floor(i / w), mask = round.walls[i];
				if (mask & north) { edge(x, y, 1, 0); }
				if (mask & west) { edge(x, y, 0, 1); }
				if (x === w - 1) { edge(w, y, 0, 1); }
				if (y === h - 1) { edge(x, h, 1, 0); }
			}
			g.lineCap = "round"; g.lineJoin = "round";
			g.save(); g.translate(0.072, 0.115);
			g.lineWidth = 0.40; g.strokeStyle = snow ? "rgba(49,79,109,.28)" : "rgba(41,39,23,.32)"; g.stroke(path);
			g.restore();
			g.lineWidth = 0.36; g.strokeStyle = snow ? "#7994aa" : K.shade(o.c2, 0.54); g.stroke(path);
			g.save(); g.translate(-0.022, -0.066);
			g.lineWidth = 0.31; g.strokeStyle = tiles[snow ? 3 : 0] || K.shade(o.c2, 1.19); g.stroke(path);
			g.restore();
		}
		function gardenEdge(g, side, space) {
			var cols = round.cols, rows = round.rows;
			var edge = side < 0 ? -space / 2 : cols + space / 2;
			var scale = Math.min(3.2, space * 0.94);
			if (scale < 1.05) { return; }
			if (!snow) {
				g.save(); g.beginPath(); g.moveTo(edge + scale * 0.08, -scale);
				g.bezierCurveTo(edge - scale * 0.48, rows * 0.32, edge + scale * 0.48, rows * 0.65, edge - scale * 0.14, rows + scale);
				g.strokeStyle = "rgba(213,196,147,.28)"; g.lineWidth = scale * 0.25; g.stroke(); g.restore();
			}
			// Anchor the largest buildings on opposite diagonals. Group low planting at their feet.
			var landmarks = side < 0 ? [
				[snow ? 3 : 1, -0.15, 0.09, 0.68], [snow ? 7 : 6, 0.02, 0.38, 1],
				[snow ? 5 : 0, 0.18, 0.43, 0.42], [snow ? 3 : 0, -0.05, 0.78, 0.77],
				[snow ? 3 : 1, 0.12, 0.98, 0.59]
			] : [
				[snow ? 3 : 0, -0.10, 0.12, 0.63], [snow ? 5 : 1, 0.06, 0.38, 0.56],
				[snow ? 3 : 8, 0.02, 0.75, 0.93], [snow ? 5 : 0, -0.20, 0.82, 0.38],
				[snow ? 3 : 1, 0.08, 1.04, 0.66]
			];
			landmarks.forEach(function (item) {
				var x = edge + item[1] * scale, y = item[2] * rows, size = item[3] * scale;
				oval(g, x + size * 0.08, y - size * 0.08, size * 0.44, size * 0.105, -0.08, snow ? "rgba(49,71,99,.17)" : "rgba(20,37,22,.26)");
				piece(g, item[0], x, y, size);
			});
		}
		function paintGround(g, w, h) {
			var rng = K.seeded(seed + "ground"), grad = g.createLinearGradient(0, 0, w, h);
			grad.addColorStop(0, K.shade(o.c1, 1.15)); grad.addColorStop(1, K.shade(o.c1, 0.69));
			g.fillStyle = grad; g.fillRect(0, 0, w, h);
			g.save(); transform(g);
			var cols = round.cols, rows = round.rows, margin = ox / unit, above = (oy - sc.top) / unit;
			if (tiles[snow ? 2 : 0]) {
				g.globalAlpha = snow ? 0.52 : 0.22; g.fillStyle = tiles[snow ? 2 : 0];
				g.fillRect(-ox / unit, -oy / unit, w / unit, h / unit); g.globalAlpha = 1;
			}
			gardenEdge(g, -1, margin); gardenEdge(g, 1, margin);
			if (above > 1.4) {
				var size = Math.min(above * 0.87, 2.6);
				for (var k = 0; k < 5; k++) {
					var pos = (0.5 + k) / 5 * cols;
					piece(g, snow ? (k === 1 ? 7 : k % 2 ? 5 : 3) : [0,1,6,1,0][k], pos, -0.23, size * (k % 2 ? 0.71 : 1));
					piece(g, snow ? (k % 2 ? 3 : 5) : [1,0,8,0,1][k], pos, rows + above - 0.15, size * (k % 2 ? 0.65 : 0.94));
				}
			}
			g.fillStyle = snow ? "#a4bbcc" : "#68664e"; g.fillRect(-0.26, -0.22, cols + 0.55, rows + 0.56);
			g.fillStyle = snow ? "#edf5f7" : "#d5bd8e"; g.fillRect(-0.2, -0.22, cols + 0.4, rows + 0.43);
			if (tiles[snow ? 2 : 1]) {
				g.globalAlpha = snow ? 0.48 : 0.72; g.fillStyle = tiles[snow ? 2 : 1];
				g.fillRect(-0.2, -0.22, cols + 0.4, rows + 0.43); g.globalAlpha = 1;
			}
			if (garden && (weather === "rain" || weather === "storm")) {
				for (var i = 0; i < cols * rows / 5; i++) {
					var x = Math.floor(rng() * cols) + 0.5, y = Math.floor(rng() * rows) + 0.57;
					oval(g, x, y, 0.21, 0.075, -0.13, "rgba(104,135,144,.57)");
					oval(g, x - 0.04, y - 0.025, 0.13, 0.012, -0.12, "#d9e8d9");
				}
			}
			gardenWalls(g);
			if (snow && !piece(g, 4, cols - 0.5, rows - 0.22, 1.07)) {
				oval(g, cols - 0.5, rows - 0.5, 0.3, 0.19, 0, "#456070");
			}
			g.restore();
		}
		// Turn the case in portrait while keeping the dial upright.
		function caseTransform(g) {
			if (sc.W < sc.H - sc.top * 2) { g.rotate(Math.PI / 2); }
			var scale = (core + round.rows + 0.79) / 437;
			g.scale(scale, scale); g.translate(-820, -465);
		}
		function paintClock(g, w, h) {
			var enamel = g.createRadialGradient(ox, oy, unit, ox, oy, Math.max(w, h) * 0.62);
			enamel.addColorStop(0, K.shade(o.c1, 1.14)); enamel.addColorStop(1, K.shade(o.c1, 0.45));
			g.fillStyle = enamel; g.fillRect(0, 0, w, h);
			var visible = h - 2 * sc.top;
			if (w > visible * 3 && movement.complete && movement.naturalWidth) {
				g.save(); g.globalAlpha = 0.37;
				g.drawImage(movement, 0, oy - w * 0.28, w, w * 0.56); g.restore();
			}
			g.strokeStyle = "#72634b"; g.lineWidth = 1.8; g.strokeRect(15, sc.top + 15, w - 30, visible - 30);
			g.strokeStyle = "#443f32"; g.strokeRect(22, sc.top + 22, w - 44, visible - 44);
			[33, w - 33].forEach(function (x) {
				[sc.top + 33, h - sc.top - 33].forEach(function (y) {
					circle(g, x, y, 6, "#121c1d"); circle(g, x - 1, y - 1, 5, "#ac8e61");
					g.strokeStyle = "#524736"; g.beginPath(); g.moveTo(x - 3, y + 1); g.lineTo(x + 2, y - 3); g.stroke();
				});
			});
			g.save(); transform(g);
			if (movement.complete && movement.naturalWidth) {
				g.save(); caseTransform(g); g.drawImage(movement, 0, 0, 1672, 941); g.restore();
			}
			var rim = core + round.rows, metal = g.createLinearGradient(-rim, -rim, rim, rim);
			metal.addColorStop(0, "#fae3af"); metal.addColorStop(0.27, o.c2); metal.addColorStop(0.53, K.shade(o.c2, 0.83)); metal.addColorStop(0.78, "#efce92"); metal.addColorStop(1, o.c2);
			circle(g, 0, 0, rim + 0.87, "#111a1e"); circle(g, 0, 0, rim + 0.77, metal);
			circle(g, 0, 0, rim + 0.68, "#313533"); circle(g, 0, 0, rim + 0.13, metal);
			var face = g.createRadialGradient(-2, -3, 0, 0, 0, rim);
			face.addColorStop(0, K.shade(o.c1, 1.10)); face.addColorStop(1, K.shade(o.c1, 0.65));
			circle(g, 0, 0, rim + 0.03, face);
			// Engine-turned arcs engraved into the enamel, below the raised brass rails.
			g.save(); g.beginPath(); g.arc(0, 0, rim, 0, turn); g.clip();
			g.strokeStyle = "rgba(235,210,151,.075)"; g.lineWidth = 0.016;
			for (var line = 0; line < 120; line++) {
				g.rotate(turn / 120); g.beginPath(); g.ellipse(2.4, 0, 5.35, 1.72, 0.33, 0, turn); g.stroke();
			}
			g.restore();
			for (var i = 0; i < 60; i++) {
				g.save(); g.rotate(i * turn / 60); g.fillStyle = i % 5 ? "#a9926d" : "#f4d99f";
				g.fillRect(-0.023, -rim - 0.61, i % 5 ? 0.028 : 0.066, i % 5 ? 0.14 : 0.38); g.restore();
			}
			g.beginPath();
			for (i = 0; i < round.walls.length; i++) {
				var r = core + Math.floor(i / round.cols), a = angle0 + (i % round.cols) * sector;
				if (round.walls[i] & north) { g.moveTo(r * Math.cos(a), r * Math.sin(a)); g.arc(0, 0, r, a, a + sector); }
				if (round.walls[i] & west) { g.moveTo(r * Math.cos(a), r * Math.sin(a)); g.lineTo((r + 1) * Math.cos(a), (r + 1) * Math.sin(a)); }
			}
			g.lineJoin = "round"; g.lineCap = "round";
			g.lineWidth = 0.18; g.strokeStyle = "#604733"; g.stroke();
			g.lineWidth = 0.09; g.strokeStyle = metal; g.stroke();
			circle(g, 0, 0, core * 0.51, metal); circle(g, 0, 0, core * 0.38, "#20393d");
			for (i = 0; i < 8; i++) {
				g.rotate(turn / 8);
				polygon(g, [-0.055, -0.20, 0, -0.50, 0.055, -0.20], "#dfc894");
			}
			g.restore();
		}

		// Position between connected cells. Follow the arc itself, including across twelve o'clock.
		function position(index, f) {
			var a = round.walk[index], b = round.walk[index + 1], cols = round.cols;
			var x = a % cols, y = Math.floor(a / cols), dx = b % cols - x, dy = Math.floor(b / cols) - y;
			if (!clock) { return { x: x + 0.5 + dx * f, y: y + 0.5 + dy * f, dir: Math.atan2(dy, dx) }; }
			var radius = core + y + 0.5, angle = angle0 + (x + 0.5) * sector;
			if (b < 0) { radius *= 1 - f; angle = endAngle; }
			else if (dy) { radius += dy * f; }
			else { dx = Math.abs(dx) === 1 ? dx : -Math.sign(dx); angle += dx * sector * f; }
			return { x: radius * Math.cos(angle), y: radius * Math.sin(angle), dir: angle };
		}
		function tracks(distance, opacity) {
			var count = Math.floor(distance * 3 + 0.5);
			if (printed > count) { sc.drop("tracks"); }
			var layer = sc.layer("tracks", function (g) { printed = 0; transform(g); });
			var g = layer.getContext("2d");
			while (printed < count) {
				var p = position(Math.floor(printed / 3), (printed % 3 + 0.5) / 3);
				var side = (printed % 2 ? 1 : -1) * 0.066;
				var x = p.x - Math.sin(p.dir) * side, y = p.y + Math.cos(p.dir) * side;
				oval(g, x, y, snow ? 0.054 : 0.070, 0.037, p.dir, snow ? "#7897ae" : "#927b59");
				if (snow) {
					for (var toe = -1; toe <= 1; toe++) {
						circle(g, x + Math.cos(p.dir + toe * 0.47) * 0.068, y + Math.sin(p.dir + toe * 0.47) * 0.068, 0.015, "#829fb3");
					}
				}
				printed++;
			}
			sc.put(layer, opacity);
		}
		function fountain(g, t) {
			var x = round.goal % round.cols + 0.5, y = Math.floor(round.goal / round.cols) + 0.5;
			if (piece(g, 2, x, y + 0.25, 1.12)) {
				g.save(); g.translate(x, y - 0.04); g.scale(1, 0.35);
				g.lineWidth = 0.018; g.strokeStyle = "rgba(227,255,249,.76)";
				g.beginPath(); g.arc(0, 0, 0.18 + (t * 0.16 % 0.18), 0.2, 2.85); g.stroke(); g.restore();
				for (var i = 0; i < 4; i++) {
					var f = (t * 0.85 + i * 0.25) % 1;
					oval(g, x + (i % 2 ? -1 : 1) * (0.04 + f * 0.16), y - 0.50 + f * f * 0.36, 0.012, 0.025, 0, "#e2fff3");
				}
			} else {
				circle(g, x, y, 0.4, "#807d64"); circle(g, x, y - 0.036, 0.32, "#55a69c");
				oval(g, x, y - 0.11, 0.065, 0.13, 0.06, "#e2fff3");
			}
		}
		function gardenAir(g, t) {
			var margin = ox / unit, size = Math.min(3.2, margin * 0.94);
			if (size < 1.05) { return; }
			if (snow) {
				var chimneyX = -margin * 0.5 - size * 0.25, chimneyY = round.rows * 0.38 - size * 0.88;
				for (var i = 0; i < 5; i++) {
					var rise = (t * 0.29 + i / 5) % 1, width = (0.046 + rise * 0.075) * size;
					var x = chimneyX + (rise * rise * 0.38 + Math.sin(t * 0.8 + rise * 4) * 0.03) * size;
					oval(g, x, chimneyY - rise * size * 0.65, width, width * 0.71, -0.3, "rgba(240,244,245," + (0.23 * (1 - rise)) + ")");
				}
			} else if (weather === "clear" || weather === "partly") {
				for (var j = 0; j < 4; j++) {
					var side = j % 2 ? -1 : 1;
					var px = (side < 0 ? -margin / 2 : round.cols + margin / 2) + Math.sin(t * 0.39 + j * 3.6) * size * 0.35;
					var py = round.rows * (0.18 + j * 0.2) + Math.sin(t * 0.66 + j * 2) * 0.32;
					if (light === "night") {
						g.globalAlpha = 0.45 + 0.4 * Math.sin(t * 1.2 + j);
						circle(g, px, py, 0.082, "rgba(252,220,116,.36)"); circle(g, px, py, 0.032, "#fff1ad");
					} else {
						var wing = 0.034 + Math.abs(Math.cos(t * 7 + j)) * 0.045;
						oval(g, px - wing * 0.56, py, wing, 0.035, 0.65, "#efbe76");
						oval(g, px + wing * 0.56, py, wing, 0.035, -0.65, "#fff1bc");
					}
				}
				g.globalAlpha = 1;
			}
		}
		function sky(g, t, amount, lampX, lampY) {
			if (garden && light !== "day") {
				if (light === "night") {
					var lamplight = g.createRadialGradient(lampX, lampY, unit * 0.12, lampX, lampY, unit * 1.58);
					lamplight.addColorStop(0, "rgba(255,213,129,.10)");
					lamplight.addColorStop(1, "rgba(16,31,65,.62)"); g.fillStyle = lamplight;
				} else { g.fillStyle = "rgba(177,97,54,.23)"; }
				g.fillRect(0, 0, sc.W, sc.H);
			}
			if (garden && weather !== "clear") {
				g.fillStyle = weather === "fog" ? "rgba(205,218,210,.18)" : weather === "partly" ? "rgba(51,74,92,.08)" : "rgba(51,74,92,.19)";
				g.fillRect(0, 0, sc.W, sc.H);
				if (weather === "fog") {
					for (var bank = 0; bank < 3; bank++) {
						var cx = ((bank * 0.43 + t * 0.012) % 1.6 - 0.3) * sc.W, cy = sc.H * (0.28 + bank * 0.25);
						g.save(); g.translate(cx, cy); g.scale(1, 0.44);
						var radius = Math.max(sc.W * 0.46, 390), mist = g.createRadialGradient(0, 0, 0, 0, 0, radius);
						mist.addColorStop(0, "rgba(223,232,219,.37)"); mist.addColorStop(1, "rgba(223,232,219,0)");
						circle(g, 0, 0, radius, mist); g.restore();
					}
				}
			}
			var flakes = snow || weather === "snow", rain = weather === "rain" || weather === "storm";
			if (!flakes && !rain) { return; }
			g.beginPath();
			for (var i = 0; i < (snow ? 28 + Math.floor(125 * amount) : 100); i++) {
				var y = (i * 83.75 + t * (flakes ? 18 + i % 23 : 440 + i % 100)) % sc.H;
				var x = (i * 371.13 + (flakes ? 22 * Math.sin(t * 0.4 + i) : -y * 0.17) + sc.W) % sc.W;
				if (flakes) { var r = 1.5 + i % 3; g.moveTo(x + r, y); g.arc(x, y, r, 0, turn); }
				else { g.moveTo(x, y); g.lineTo(x - 3, y + 18); }
			}
			if (flakes) { g.fillStyle = "rgba(255,255,255,.8)"; g.fill(); }
			else { g.lineWidth = 1.8; g.strokeStyle = "rgba(213,234,247,.52)"; g.stroke(); }
		}
		nextRound(); sc.onresize = fit;
		if (garden && o.time === "local" && SSO.sceneTime) { SSO.sceneTime(host, o.time, function (phase) { light = phase; }); }
		if (garden && o.weather === "local" && SSO.sceneWeather) { SSO.sceneWeather(host, o.place, function (kind) { weather = kind; sc.drop("board"); }); }
		sc.frame = function (g, dt, t) {
			var progress, cover = 0;
			if (o.deadline != null) {
				progress = o.deadline <= o.started ? 1 : K.clamp((Date.now() - o.started) / (o.deadline - o.started), 0, 1);
			} else {
				elapsed += dt * (o.speed || 1);
				if (elapsed >= duration) {
					lastPicture = K.canvas(sc.cv.width, sc.cv.height);
					lastPicture.getContext("2d").drawImage(sc.cv, 0, 0); blend = 1;
					elapsed %= duration; nextRound();
				}
				progress = Math.min(1, elapsed / (duration * 0.92));
				cover = K.ramp(duration * 0.93, duration, elapsed);
			}
			var distance = steps[steps.length - 1] * progress;
			while (stepIndex < steps.length - 2 && steps[stepIndex + 1] <= distance) { stepIndex++; }
			while (stepIndex && steps[stepIndex] > distance) { stepIndex--; }
			var p = position(stepIndex, (distance - steps[stepIndex]) / (steps[stepIndex + 1] - steps[stepIndex]));
			var arrival = stepIndex === steps.length - 2 ? K.ramp(steps[stepIndex], steps[stepIndex + 1], distance) : 0;
			var standBack = garden ? (Math.sin(p.dir) > 0.5 ? 0.82 : 0.67) * arrival : 0;
			var actorX = p.x - Math.cos(p.dir) * standBack, actorY = p.y - Math.sin(p.dir) * standBack + (snow ? arrival * 0.13 : 0);
			var behindFountain = garden && Math.abs(actorX - (round.goal % round.cols + 0.5)) < 1.10 && actorY < Math.floor(round.goal / round.cols) + 0.66;
			sc.put(sc.layer("board", clock ? paintClock : paintGround));
			if (!clock) { tracks(distance - standBack, snow ? 1 - cover : 0.78); }
			g.save(); transform(g);
			if (clock) {
				var spin = t * 0.12 * (o.speed || 1);
				if (drum) {
					g.save(); caseTransform(g); g.translate(1430, 663);
					// Keep the bridge, jewel setting and centre screw above the moving face.
					g.beginPath(); g.moveTo(-44, -215); g.lineTo(-92, -131); g.lineTo(-132, -61); g.lineTo(-176, 5);
					g.lineTo(-170, 39); g.lineTo(-198, 73); g.lineTo(-198, 200); g.lineTo(200, 200); g.lineTo(200, -215); g.closePath(); g.clip();
					g.beginPath(); g.arc(0, 0, 174, 0, turn); g.arc(0, 0, 63, 0, turn, true); g.clip("evenodd");
					g.rotate(spin); g.drawImage(drum, -175, -175); g.restore();
				} else {
					g.save(); if (sc.W < sc.H) { g.rotate(Math.PI / 2); }
					gear(g, -10.5, 0, 2.66, 24, spin, "#64503b");
					gear(g, 10.5, 0, 2.66, 24, -spin, "#8c6741"); g.restore();
				}
				// A seconds hand sweeps inside the central jewel setting.
				g.save(); g.rotate(t * turn / 60);
				polygon(g, [-0.035, 0.11, -0.025, -0.48, 0, -0.56, 0.034, -0.43, 0.035, 0.11], "#e4ae70");
				circle(g, 0, 0, 0.105, "#b58852"); circle(g, -0.013, -0.018, 0.065, "#9b4244"); g.restore();
			} else {
				if (garden && !behindFountain) { fountain(g, t); }
				gardenAir(g, t);
			}
			g.restore();
			g.save(); transform(g); g.translate(actorX, actorY);
			if (clock) {
				var ball = g.createRadialGradient(-0.10, -0.13, 0.015, 0, 0, 0.31);
				ball.addColorStop(0, "#fff9df"); ball.addColorStop(0.29, o.c3); ball.addColorStop(0.7, "#aa742e"); ball.addColorStop(1, "#493327");
				circle(g, 0.045, 0.08, 0.31, "#100e0b"); circle(g, 0, 0, 0.30, ball);
				g.save(); g.rotate(distance * 2.2);
				g.beginPath(); g.ellipse(0, 0, 0.13, 0.28, 0.7, 0.35, 2.55);
				g.strokeStyle = "rgba(125,75,29,.66)"; g.lineWidth = 0.023; g.stroke(); g.restore();
			} else {
				var atGoal = progress === 1, face = facing[stepIndex], size = snow ? 1.22 : 1.02;
				g.scale(face, 1);
				oval(g, 0, 0.09, snow ? 0.36 : 0.24, 0.065, 0, "rgba(48,48,47,.34)");
				if (garden && light === "night") {
					var glow = g.createRadialGradient(0.27, -0.22, 0, 0.27, -0.22, 1.24);
					glow.addColorStop(0, "rgba(255,214,119,.76)"); glow.addColorStop(1, "rgba(255,201,95,0)");
					circle(g, 0.27, -0.22, 1.24, glow);
				}
				if (walkerSheet) {
					var cell = walkerSheet.width / 4, walkFrame = atGoal ? 3 : [0,1,2,1][Math.floor(distance * 4.5) % 4];
					var bob = atGoal ? 0 : Math.sin(distance * 4.5 * Math.PI) * 0.016;
					g.drawImage(walkerSheet, walkFrame * cell, snow ? 0 : cell, cell, cell, -size / 2, -size * (snow ? 0.70 : 0.91) + 0.12 + bob, size, size);
				} else if (snow) { fox(g, distance * 9, o.c3); }
				else { gardener(g, distance * 8, o.c3, light === "night"); }
			}
			g.restore();
			if (behindFountain) { g.save(); transform(g); fountain(g, t); g.restore(); }
			if (!clock) { sky(g, t, cover, ox + (actorX + facing[stepIndex] * 0.27) * unit, oy + (actorY - 0.22) * unit); }
			if (lastPicture) {
				blend = Math.max(0, blend - dt / 0.64);
				g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = blend;
				g.drawImage(lastPicture, 0, 0, sc.cv.width, sc.cv.height); g.restore();
				if (!blend) { lastPicture = null; }
			}
		};
		return sc;
	}

	[
		["hedgemaze", "Garden hedge maze", ["526b48", "4d7849", "386888"], ["cozy", "spring"]],
		["clockmaze", "Clockwork marble maze", ["203033", "bc925c", "f3cb75"], ["retro", "elegant"]],
		["snowmaze", "Snow fox maze", ["8ca9bc", "c7deea", "d56b30"], ["winter", "cozy"]]
	].forEach(function (style) {
		var id = style[0], name = style[1], colors = style[2], tags = style[3];
		K.addEngine({ id: id, label: name, colors: colors, start: function (host, o) { return startMaze(id, host, o); } });
		K.addPresets("backdrop", [{ name: name, tags: tags, thumbnail: "thumbs/" + id + ".webp?v=2", values: { engine: id } }]);
		K.addPresets("screen", [{ name: name + " BRB", tags: tags, thumbnail: "thumbs/" + id + "-brb.webp?v=2", values: {
			backdrop: id, c1: colors[0], c2: colors[1], c3: colors[2], title: "Be right back", subtitle: "",
			minutes: 0, layout: "corner", panel: true, font: "Playfair Display", fontsize: 40, dim: 0
		} }]);
	});
	if (SSO.registerLocalBackground) { SSO.registerLocalBackground("hedgemaze", true); }
})();
