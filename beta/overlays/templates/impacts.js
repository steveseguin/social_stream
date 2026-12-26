/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Transparent screen impacts for Overlay Studio and Multi-Alerts. */
(function () {
	"use strict";
	var K = SSO.kit,
		turn = Math.PI * 2;
	function clamp(v) {
		return Math.max(0, Math.min(1, v));
	}
	function ellipse(g, x, y, rx, ry, angle, color) {
		g.fillStyle = color;
		g.beginPath();
		g.ellipse(x, y, rx, ry, angle, 0, turn);
		g.fill();
	}
	function tomato(g, t, x, y, scale, seed) {
		if (t < 0) {
			return;
		}
		g.save();
		var hit = 0.65,
			age = t - hit,
			rnd = K.seeded(seed),
			i,
			a,
			r;
		if (age < 0) {
			var u = t / hit;
			g.translate(x + (1 - u) * (seed % 2 ? 190 : -190) * scale, y + (1 - u) * (1 - 2 * u) * 182 * scale);
			g.scale(scale * (0.06 + 0.94 * u * u), scale * (0.06 + 0.94 * u * u));
			g.rotate((u - 1) * 5);
			var skin = g.createRadialGradient(-22, -25, 4, 6, 6, 85);
			skin.addColorStop(0, "#ffad65");
			skin.addColorStop(0.27, "#f95832");
			skin.addColorStop(0.72, "#d82421");
			skin.addColorStop(1, "#7f1524");
			ellipse(g, -18, 0, 54, 56, -0.19, skin);
			ellipse(g, 15, 2, 56, 55, 0.18, skin);
			for (i = 0; i < 5; i++) {
				g.save();
				g.translate(0, -38);
				g.rotate((i * turn) / 5);
				g.fillStyle = i % 2 ? "#387442" : "#518743";
				g.beginPath();
				g.moveTo(0, 4);
				g.quadraticCurveTo(-7, -4, 1, -25);
				g.quadraticCurveTo(8, -9, 6, 2);
				g.fill();
				g.restore();
			}
			ellipse(g, -35, -20, 11, 4, -0.64, "rgba(255,227,165,.68)");
		} else {
			var pop = 1 + 0.2 * Math.sin(Math.min(age * 15, Math.PI)) * Math.exp(-6 * age);
			g.translate(x, y);
			g.scale(scale * pop, scale * pop);
			var lobes = [];
			for (i = 0; i < 27; i++) {
				a = (i * turn) / 27;
				r = (i % 3 === 0 ? 99 : 53) + rnd() * 42;
				lobes.push([Math.cos(a) * r, Math.sin(a) * r * 0.72]);
			}
			var juice = g.createRadialGradient(-12, -16, 8, 0, 0, 120);
			juice.addColorStop(0, "#f6602d");
			juice.addColorStop(0.55, "#de3223");
			juice.addColorStop(1, "#9a1926");
			g.fillStyle = juice;
			g.beginPath();
			var last = lobes[lobes.length - 1];
			g.moveTo((last[0] + lobes[0][0]) / 2, (last[1] + lobes[0][1]) / 2);
			lobes.forEach(function (p, j) {
				var next = lobes[(j + 1) % lobes.length];
				g.quadraticCurveTo(p[0], p[1], (p[0] + next[0]) / 2, (p[1] + next[1]) / 2);
			});
			g.fill();
			for (i = 0; i < 21; i++) {
				a = rnd() * turn;
				r = 106 + rnd() * 76;
				var size = 2 + rnd() * 7,
					flight = 0.55 + 0.45 * clamp(age / 0.12);
				ellipse(g, Math.cos(a) * r * flight, Math.sin(a) * r * 0.7 * flight, size * 1.6, size, a, "#d63a25");
			}
			for (i = 0; i < 4; i++) {
				var dx = (rnd() - 0.5) * 114,
					drop = 15 + clamp(age / (1.3 + rnd())) * (19 + rnd() * 60);
				g.strokeStyle = "#c42a20";
				g.lineCap = "round";
				g.lineWidth = 4 + rnd() * 6;
				g.beginPath();
				g.moveTo(dx, 23);
				g.quadraticCurveTo(dx - 2, drop * 0.7, dx, drop);
				g.stroke();
				ellipse(g, dx, drop, g.lineWidth * 0.63, g.lineWidth * 0.85, 0, "#cf3220");
			}
			// The torn skin curls away from the softer, seed-filled lobes.
			for (i = 0; i < 4; i++) {
				a = (i * turn) / 4 + 0.35;
				ellipse(g, Math.cos(a) * 25, Math.sin(a) * 16, 17, 7, a, "#be2e20");
				ellipse(g, Math.cos(a) * 24, Math.sin(a) * 15 - 1, 13, 4, a, "#ed7235");
			}
			g.save();
			g.translate(-20, -13);
			g.rotate(-0.3);
			for (i = 0; i < 5; i++) {
				g.rotate(turn / 5);
				g.fillStyle = i % 2 ? "#516a34" : "#698041";
				g.beginPath();
				g.moveTo(-2, 3);
				g.quadraticCurveTo(-6, -7, 2, -17);
				g.quadraticCurveTo(5, -4, 2, 3);
				g.fill();
			}
			g.restore();
			for (i = 0; i < 17; i++) {
				a = rnd() * turn;
				r = 14 + rnd() * 54;
				ellipse(
					g,
					Math.cos(a) * r,
					Math.sin(a) * r * 0.6,
					2 + rnd() * 3,
					1.7,
					a,
					i % 3 ? "#ffc772" : "#ff9460"
				);
			}
		}
		g.restore();
	}
	// Shared corners give neighbouring panes the same fracture before they separate.
	function fracturedPane() {
		var rnd = K.seeded("shop-window"),
			rings = [],
			pieces = [],
			spokes = 17;
		var angles = Array.from({ length: spokes }, function (_, i) {
			return ((i + rnd() * 0.45) * turn) / spokes;
		});
		[0.017, 0.069, 0.16, 0.33, 0.64, 1.7].forEach(function (radius, ring) {
			var points = angles.map(function (a) {
				var r = radius * (0.76 + rnd() * 0.34),
					tilt = a + (rnd() - 0.5) * 0.13;
				return [Math.cos(tilt) * r, Math.sin(tilt) * r];
			});
			points.forEach(function (p, i) {
				var j = (i + 1) % spokes,
					prev = rings[ring - 1];
				var verts = prev ? [prev[i], p, points[j], prev[j]] : [[0, 0], p, points[j]];
				var cx = 0,
					cy = 0;
				verts.forEach(function (v) {
					cx += v[0];
					cy += v[1];
				});
				pieces.push({
					v: verts,
					x: cx / verts.length,
					y: cy / verts.length,
					delay: ring * 0.035 + rnd() * 0.045,
					spin: (rnd() - 0.5) * 3.4,
					fall: 0.35 + rnd() * 0.42,
					shine: rnd(),
					rim: ring < 4 || i % 3 === 0
				});
			});
			rings.push(points);
		});
		return pieces;
	}
	function glass(g, pieces, t, W, H) {
		var size = Math.max(W, H),
			x = W * 0.53,
			y = H * 0.41;
		pieces.forEach(function (p) {
			var age = t - 0.17 - p.delay;
			if (age < 0) {
				return;
			}
			var fall = Math.max(0, t - 1.12 - p.delay * 2),
				f = fall * fall;
			g.save();
			g.translate(x + size * p.x * (1 + fall * 0.28), y + size * p.y * (1 + fall * 0.22) + H * f * p.fall);
			g.rotate(p.spin * fall * 0.31);
			g.scale(Math.max(0.035, Math.abs(Math.cos(p.spin * fall))), 1);
			g.beginPath();
			p.v.forEach(function (v, i) {
				var px = (v[0] - p.x) * size,
					py = (v[1] - p.y) * size;
				if (i) {
					g.lineTo(px, py);
				} else {
					g.moveTo(px, py);
				}
			});
			var gleam = Math.max(0, 1 - age * 3) + Math.pow(Math.abs(Math.sin(fall * 2 + p.shine * 5)), 12) * 0.35;
			g.fillStyle = "rgba(171,219,241," + (0.025 + gleam * 0.19) + ")";
			g.closePath();
			g.fill();
			g.lineWidth = Math.max(1.5, Math.min(W, H) / 360);
			g.strokeStyle = "rgba(24,55,76," + (0.43 + gleam * 0.25) + ")";
			g.stroke();
			g.beginPath();
			g.moveTo((p.v[0][0] - p.x) * size, (p.v[0][1] - p.y) * size);
			for (var i = 1; i < (p.rim ? 3 : 2); i++) {
				g.lineTo((p.v[i][0] - p.x) * size, (p.v[i][1] - p.y) * size);
			}
			g.lineWidth *= 0.52;
			g.strokeStyle = "rgba(225,250,255," + (0.48 + gleam * 0.31) + ")";
			g.stroke();
			if (p.shine > 0.4 && p.rim) {
				var v = p.v[1],
					w = p.v[2];
				var sx = (v[0] - p.x) * size,
					sy = (v[1] - p.y) * size;
				var dx = (w[0] - v[0]) * size,
					dy = (w[1] - v[1]) * size;
				g.beginPath();
				g.moveTo(sx, sy);
				g.lineTo(sx + dx * 0.18 - dy * 0.045, sy + dy * 0.18 + dx * 0.045);
				g.lineTo(sx + dx * 0.4, sy + dy * 0.4);
				g.strokeStyle = "rgba(152,198,213,.72)";
				g.stroke();
			}
			g.restore();
		});
	}
	var pastryArt = {};
	function pastry(flavor) {
		if (!pastryArt[flavor]) {
			var art = { flight: new Image(), face: new Image() };
			art.flight.src = "scenery/donut-" + flavor + "-flight.webp";
			art.face.src = "scenery/donut-" + flavor + ".webp";
			pastryArt[flavor] = art;
		}
		return pastryArt[flavor];
	}
	function toss(g, t, x, y, radius, hand, art, cocoa) {
		if (t < 0) return;
		var age = t - 0.76,
			u = clamp(t / 0.76);
		g.save();
		g.translate(x, y);
		if (age >= 0) {
			// The frosting stays on the glass as the pastry peels away.
			g.save();
			g.scale(radius, radius);
			var stain = cocoa ? "#88543d" : "#ed83a2";
			// Uneven arcs pick up icing from the high points of the glaze.
			g.lineCap = "round";
			for (var n = 0; n < 4; n++) {
				var start = [-0.78, 0.34, 1.38, 3.0][n] + hand * 0.21,
					span = [0.68, 0.79, 0.97, 0.55][n];
				g.beginPath();
				for (var k = 0; k <= 12; k++) {
					var a = start + (span * k) / 12,
						r = 0.65 + 0.027 * Math.sin(a * 11 + hand);
					var px = r * Math.cos(a),
						py = r * Math.sin(a);
					if (k) g.lineTo(px, py);
					else g.moveTo(px, py);
				}
				g.lineWidth = 0.024 + 0.013 * n;
				g.strokeStyle = stain;
				g.stroke();
				var drip = Math.min(0.5, Math.max(0, age - 0.3) * 0.16) * (n === 2 ? 1 : 0.34);
				ellipse(g, px, py + drip * 0.49, 0.027, 0.03 + drip * 0.54, 0.05, stain);
			}
			for (var j = 0; j < 19; j++) {
				var angle = j * 2.4 + hand,
					flight = Math.min(age, 1.1),
					distance = 0.72 + flight * (1.25 + 0.38 * Math.sin(j));
				var cx = Math.cos(angle) * distance,
					cy = Math.sin(angle) * distance + 1.4 * flight * flight;
				if (age < 1.1)
					ellipse(
						g,
						cx,
						cy,
						0.028,
						0.015,
						angle + flight * 4,
						["#e1ac79", "#f7df82", "#f089a0", "#85bfc4"][j % 4]
					);
			}
			g.restore();
		}
		if (age < 1.5) {
			var scale = 0.075 + 0.925 * Math.pow(u, 2.05),
				flatten = 1,
				stretch = 1;
			var lift = 0;
			if (age < 0) {
				g.translate(hand * radius * 1.6 * (1 - u), radius * (0.65 * (1 - u) - 1.15 * Math.sin(u * Math.PI)));
			} else {
				var release = Math.max(0, age - 0.12),
					squash = Math.exp(-age * 8) * Math.sin(age * 29);
				scale = 1 - 0.26 * Math.sin((Math.min(1, release / 0.5) * Math.PI) / 2);
				flatten += 0.17 * squash;
				stretch -= 0.15 * squash;
				lift = release * release * radius * 5.8 - release * radius * 0.92;
				g.translate(hand * release * radius * 0.37, lift);
			}
			g.rotate(hand * ((1 - u) * 2.4 - 0.18 + Math.max(0, age - 0.12) * 1.35));
			g.scale(scale * flatten, scale * stretch);
			var diameter = radius * 2.25;
			if (u >= 0.96 && art.face.naturalWidth) {
				g.drawImage(art.face, -diameter / 2, -diameter / 2, diameter, diameter);
			} else if (art.flight.naturalWidth) {
				var pose = Math.min(17, Math.round(u * 17)),
					tile = art.flight.naturalWidth / 6;
				g.drawImage(
					art.flight,
					(pose % 6) * tile,
					Math.floor(pose / 6) * tile,
					tile,
					tile,
					-diameter / 2,
					-diameter / 2,
					diameter,
					diameter
				);
			}
		}
		g.restore();
	}

	[
		{ id: "tomatosplat", name: "Tomato splat", preset: "Flying tomatoes", sound: "sfx-rubber-boing" },
		{ id: "donuttoss", name: "Flying donuts", preset: "Pink sprinkle barrage", sound: "sfx-rubber-boing" },
		{ id: "glassbreak", name: "Breaking glass", preset: "Shop window shatter", sound: "sfx-crystal-notice" }
	].forEach(function (effect) {
		var tomatoes = effect.id === "tomatosplat",
			donuts = effect.id === "donuttoss";
		SSO.register({
			id: effect.id,
			name: effect.name,
			category: "rewards",
			donations: "all",
			size: [1920, 1080],
			sizeFor: K.stageSize,
			description: donuts
				? "Frosted donuts tumble toward the lens, squash on contact and leave icing and crumbs on the glass."
				: tomatoes
					? "Three tomatoes tumble toward the camera and splatter against the screen, leaving seeds and slow drips."
					: "A star of cracks races across the screen before the glass separates and falls away in glinting shards.",
			fields: (donuts
				? [
						{
							key: "glaze",
							label: "Glaze",
							type: "select",
							group: "Style",
							default: "berry",
							options: [
								["berry", "Strawberry"],
								["cocoa", "Chocolate"],
								["mixed", "Mixed box"]
							]
						}
					]
				: []
			).concat(
				[
					{
						key: "name",
						label: "Viewer name",
						type: "text",
						group: "Moment",
						default: "SkyPilot",
						live: true
					},
					{ key: "amount", label: "Amount", type: "text", group: "Moment", default: "$20", live: true },
					{ key: "caption", label: "Show donor and amount", type: "bool", group: "Moment", default: true },
					K.CANVAS_FIELD
				],
				K.whenFields({ length: 6, min: 4 }),
				K.soundFields("sound", "Impact sound", effect.sound),
				[K.VOLUME_FIELD]
			),
			presets: donuts
				? ["Pink sprinkle barrage", "Chocolate donut toss", "Mixed box"].map(function (name, i) {
						return {
							name: name,
							tags: ["gaming", "celebrate"],
							thumbnail: "scenery/previews/donuttoss-" + (i + 1) + ".webp",
							values: { glaze: ["berry", "cocoa", "mixed"][i] }
						};
					})
				: [{ name: effect.preset, tags: ["gaming", "celebrate"], values: {} }],
			render: function (root, c, ctx) {
				var st = K.stage(root),
					elapsed = 0,
					active = false,
					played = false,
					pieces = effect.id === "glassbreak" ? fracturedPane() : null;
				var box = [];
				if (donuts) {
					for (var i = 0; i < (c.glaze === "mixed" ? 6 : 3); i++) {
						var chocolate = c.glaze === "cocoa" || (c.glaze === "mixed" && i % 2 === 1);
						box.push({ art: pastry(chocolate ? "cocoa" : "berry"), cocoa: chocolate });
					}
				}
				var tag = document.createElement("div");
				tag.style.cssText =
					"position:absolute;left:5%;bottom:10%;width:90%;text-align:center;font:700 4.4vmin/1.15 system-ui,sans-serif;font-size:clamp(16px,4.4vmin,68px);color:white;text-shadow:0 2px 5px #182033,0 0 16px #111827;overflow-wrap:anywhere;opacity:0";
				tag.textContent = [c.name, c.amount].filter(Boolean).join("  /  ");
				st.mid.appendChild(tag);
				st.tick = function (dt) {
					if (!active) {
						return false;
					}
					elapsed += dt;
					if (!played && elapsed >= (donuts ? 0.76 : tomatoes ? 0.65 : 0.17)) {
						played = true;
						K.playSound(c.sound, c.volume, ctx);
					}
					var fade = clamp((c.length - elapsed) / 0.65);
					tag.style.opacity = c.caption ? clamp((elapsed - 0.9) * 3) * fade : 0;
					if (elapsed >= c.length) {
						active = false;
					}
					return active;
				};
				st.draw = function (g) {
					g.save();
					g.globalAlpha = clamp((c.length - elapsed) / 0.65);
					if (donuts) {
						var size = Math.min(st.W, st.H);
						var xs = [0.32, 0.69, 0.51, 0.23, 0.73, 0.48],
							ys = [0.4, 0.34, 0.51, 0.56, 0.57, 0.28];
						box.forEach(function (item, i) {
							toss(
								g,
								elapsed - i * 0.33,
								st.W * xs[i],
								st.H * ys[i],
								size * (i % 3 === 2 ? 0.142 : 0.105),
								i % 2 ? -1 : 1,
								item.art,
								item.cocoa
							);
						});
					} else if (tomatoes) {
						var scale = Math.min(st.W, st.H) / 690;
						tomato(g, elapsed, st.W * 0.35, st.H * 0.43, scale, 41);
						tomato(g, elapsed - 0.34, st.W * 0.68, st.H * 0.38, scale * 0.75, 60);
						tomato(g, elapsed - 0.69, st.W * 0.52, st.H * 0.57, scale * 1.18, 15);
					} else {
						glass(g, pieces, elapsed, st.W, st.H);
					}
					g.restore();
				};
				K.bindTriggers(
					root,
					c,
					ctx,
					function () {
						elapsed = 0;
						active = true;
						played = false;
					},
					c.length
				);
			}
		});
	});
})();
