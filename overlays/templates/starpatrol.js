/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Side-scrolling flight shared by Sky Patrol and the platformer's stage exits. */
(function () {
	"use strict";
	var A = SSO.arcade,
		R = A.rect,
		L = A.line,
		P = A.poly;
	var colors = { k: "#151c37", b: "#35507c", s: "#829db6", w: "#e4e9db", r: "#df674f", c: "#75e1dc", o: "#ffd187", v: "#8d5276" };
	var craft = A.stamp(
		[
			".....kkk................",
			".....krbk...............",
			".....kwbbkkk............",
			"...kkkwsbbbskkkk........",
			".kkbswssskccckwwkkk.....",
			"kbbwwwwwkccckwwwwwwwwkk.",
			"krrssssssbbbbssssoooowwk",
			".kkbbbbbbswwwwssskkkkk..",
			"...kkkkkwwsbbkkk........",
			"......kwsbbkk...........",
			".....krbkkk.............",
			".....kkk................"
		],
		colors
	);
	var drones = [
		A.stamp(
			[
				".....kkkkkk.....",
				"..kkkvvvvvvkkk..",
				".kvvsswsswssvvk.",
				"krrkcccccccckrrk",
				".kkkvvoooovvkkk.",
				"....kkvkkvkk....",
				".....rk..kr....."
			],
			colors
		),
		A.stamp(
			[
				"..kk..........kk..",
				".kvvk........kvvk.",
				"kvssvkkk..kkkvssvk",
				"..kssssskksssssk..",
				"...kkrrrccrrrkk...",
				".....kkwoowkk.....",
				".......kkkk......."
			],
			colors
		),
		A.stamp(
			[
				"............kkkk.....",
				"..........kkwsbk.....",
				".....kkkkkwssbkk.kk..",
				"..kkksbbssssbk..kwbk.",
				".krrbcccsssssbkkbsbkk",
				"kwrrccwwcccwwssskrrrk",
				".krrbbsssssbbbkkboook",
				"..kkkvkkksssbbk..kkk.",
				".......kkvsssbkk.....",
				".........kkbsssbk....",
				"...........kkkkkk...."
			],
			colors
		)
	];
	var skies = [
		["#141c3b", "#714770", "#eb9874", "#695372", "#3a3554", "#242a40"],
		["#0c263e", "#38657a", "#8bc5bb", "#446b7a", "#264555", "#1b3147"],
		["#211636", "#674261", "#e18667", "#764e60", "#4b374d", "#2c293d"]
	];
	function makeSky(w, h, sector) {
		var cv = document.createElement("canvas");
		cv.width = w;
		cv.height = h;
		var g = cv.getContext("2d"),
			c = skies[sector % 3],
			rng = SSO.kit.seeded("orbital" + sector);
		var gr = g.createLinearGradient(0, 0, 0, h);
		gr.addColorStop(0, c[0]);
		gr.addColorStop(0.63, c[1]);
		gr.addColorStop(1, c[2]);
		g.fillStyle = gr;
		g.fillRect(0, 0, w, h);
		for (var i = 0; i < 90; i++) R(g, i % 5 ? c[1] : "#dfd4c9", rng() * w, rng() * h * 0.7, 1, 1);
		var x = Math.round(w * 0.7),
			y = Math.round(h * 0.28),
			rad = Math.min(29, Math.round(h * 0.15));
		function ring(front) {
			for (var dx = -Math.floor(rad * 1.86); dx <= rad * 1.86; dx++) {
				var curve = Math.sqrt(Math.max(0, 1 - (dx * dx) / (rad * rad * 1.86 * 1.86)));
				var ry = y - dx * 0.27 + (front ? 1 : -1) * curve * rad * 0.22;
				R(g, front ? c[2] : c[3], x + dx, ry, 1, 3);
				R(g, front ? "#e7d4c4" : c[2], x + dx, ry, 1, 1);
			}
		}
		ring(false);
		for (var dy = -rad; dy <= rad; dy++) {
			var half = Math.floor(Math.sqrt(rad * rad - dy * dy));
			var band = (dy + rad) % 17;
			R(g, c[3], x - half, y + dy, half * 2 + 1, 1);
			R(g, band === 4 || band === 5 ? c[1] : c[2], x - half, y + dy, Math.round(half * 1.63), 1);
			if (band === 9 && half > 8) R(g, "#ddc6ac", x - half + 3, y + dy, half * 0.7, 1);
		}
		ring(true);
		if (sector % 3 === 1) {
			for (var i = 0; i < 7; i++) {
				var ix = Math.floor(rng() * w),
					iy = h * (0.44 + rng() * 0.17),
					iw = 10 + rng() * 25;
				P(g, c[3], [
					ix - iw,
					iy,
					ix - iw * 0.6,
					iy - 3,
					ix + iw,
					iy - 2,
					ix + iw * 0.7,
					iy + 3,
					ix + iw * 0.2,
					iy + 5,
					ix + iw * 0.1,
					iy + 13,
					ix - iw * 0.3,
					iy + 5
				]);
				P(g, "#78a3a9", [ix - iw, iy, ix - iw * 0.55, iy - 4, ix - iw * 0.24, iy - 3, ix, iy - 9, ix + iw * 0.35, iy - 3, ix + iw, iy - 2]);
				L(g, "#c6e1d3", ix - 3, iy - 6, ix, iy - 9);
				L(g, "#a6cbc2", ix - iw * 0.7, iy - 2, ix + iw * 0.7, iy - 2);
				L(g, c[4], ix + iw * 0.2, iy + 2, ix + iw * 0.1, iy + 11);
			}
		} else if (sector % 3 === 2) {
			for (var i = 0; i < 8; i++) {
				var ix = i * 48 - 11,
					iy = h * (0.5 + 0.13 * rng());
				if (i % 2 === 0) {
					var deck = Math.round(h * 0.65);
					R(g, c[4], ix, deck, 52, 2);
					for (var bay = 0; bay < 48; bay += 12) {
						L(g, c[3], ix + bay, deck - 4, ix + bay + 6, deck);
						L(g, c[3], ix + bay + 6, deck, ix + bay + 12, deck - 4);
					}
					R(g, c[3], ix, deck - 5, 50, 1);
				}
				R(g, c[3], ix, iy, 11, h - iy);
				R(g, c[4], ix + 8, iy, 3, h - iy);
				R(g, c[3], ix - 4, iy + 4, 19, 3);
				R(g, c[4], ix + 3, iy - 14, 4, 14);
				R(g, "#c8806d", ix + 3, iy - 14, 4, 2);
				R(g, c[3], ix + 2, iy - 12, 6, 2);
				for (var win = 0; win < 4; win++) {
					R(g, c[2], ix + 1, iy + 9 + win * 5, 2, 1);
				}
			}
		}
		return cv;
	}
	A.drawCraft = function (g, x, y, time) {
		P(g, colors.o, [x - 10, y - 2, x - 18 - Math.sin(time * 33) * 3, y, x - 10, y + 2]);
		g.drawImage(craft, Math.round(x - 12), Math.round(y - 6));
	};
	// Each ridge wraps on a whole cycle. Only the offset changes while the camera flies.
	function makeRidges(sector) {
		var c = skies[sector % 3];
		return [0, 1, 2].map(function (j) {
			var cv = document.createElement("canvas");
			cv.width = 448;
			cv.height = 26;
			var g = cv.getContext("2d");
			for (var x = 0; x < cv.width; x++) {
				var a = (x * Math.PI * 2) / cv.width;
				var y = 15 - Math.round(Math.abs(Math.sin(2 * a + j) * 9 + Math.cos(5 * a + j) * 4));
				R(g, c[3 + j], x, y, 1, cv.height - y);
				if (x % 17 < 3 && j === 2) R(g, c[4], x, y + 2, 1, 1);
			}
			return cv;
		});
	}
	A.flight = function (sector, bank) {
		var time = 0,
			age = 0,
			spawn = 0.12,
			volley = 0.3,
			enemyShot = 1,
			foes = [],
			bolts = [],
			dust = [],
			count = 0,
			serial = 0,
			shield = 0,
			px = 43,
			py = 81,
			W = 320,
			H = 180,
			ridges = makeRidges(sector),
			sky;
		function newGroup() {
			var type = serial++ % 3,
				mid = H * (0.33 + 0.29 * (0.5 + 0.5 * Math.sin(serial * 2.4))),
				n = type === 2 ? 2 : 4;
			for (var i = 0; i < n; i++)
				foes.push({
					x: W + (serial === 1 ? -66 : 9) + i * (type === 2 ? 41 : 17),
					y: mid,
					base: mid + (type === 2 ? i * 13 - 6 : type === 1 ? i * 6 : 0),
					p: i * 0.5,
					type: type,
					hp: type === 2 ? 3 : 1,
					hit: 0
				});
		}
		function burst(x, y) {
			for (var i = 0; i < 9; i++) dust.push({ x: x, y: y, vx: Math.cos(i * 2) * 28, vy: Math.sin(i * 2) * 24, t: 0.35 });
		}
		function step(dt) {
			time += dt;
			age += dt;
			spawn -= dt;
			volley -= dt;
			enemyShot -= dt;
			shield = Math.max(0, shield - dt);
			if (spawn <= 0) {
				newGroup();
				spawn = 2.15;
			}
			foes.forEach(function (e) {
				e.x -= dt * (e.type === 2 ? 47 : 69);
				e.p += dt * (e.type === 1 ? 3 : 1.8);
				e.y = e.base + Math.sin(e.p) * (e.type === 2 ? 5 : 12);
				e.hit -= dt;
			});
			if (
				!shield &&
				foes.some(function (e) {
					return e.hp > 0 && Math.abs(e.x - px) < 12 && Math.abs(e.y - py) < 7;
				})
			) {
				shield = 1;
				burst(px, py);
			}
			var target = foes.find(function (e) {
				return e.x > px + 19 && e.x < W + 35 && e.hp > 0;
			});
			px = 42 + Math.sin(time * 0.91) * 8 - Math.max(0, 1 - time) * 63;
			var wanted = target ? target.y + Math.cos(target.p) * 3 : H * (0.5 + 0.13 * Math.sin(time));
			var danger = bolts.find(function (b) {
				return b.hostile && b.x > px && b.x < px + 37 && Math.abs(b.y - py) < 10;
			});
			if (danger) wanted = py + (py > H * 0.55 ? -17 : 17);
			py += Math.max(-81 * dt, Math.min(81 * dt, Math.max(17, Math.min(H - 16, wanted)) - py));
			if (volley <= 0 && time > 0.65) {
				bolts.push({ x: px + 12, y: py, vx: 207, vy: 0, hostile: false });
				volley = 0.29;
			}
			if (enemyShot <= 0 && target && target.x < W - 4) {
				var dx = px - target.x,
					dy = py - target.y,
					m = Math.hypot(dx, dy) || 1;
				bolts.push({ x: target.x - 8, y: target.y, vx: (dx / m) * 79, vy: (dy / m) * 79, hostile: true });
				enemyShot = 1.1;
			}
			bolts.forEach(function (b) {
				var prev = b.x;
				b.x += b.vx * dt;
				b.y += b.vy * dt;
				if (b.hostile) {
					if (!shield && Math.abs(b.x - px) < 8 && Math.abs(b.y - py) < 5) {
						b.used = true;
						shield = 0.8;
						burst(px, py);
					}
					return;
				}
				var e = foes.find(function (f) {
					return (
						f.hp > 0 &&
						f.x + (f.type === 2 ? 14 : 8) >= prev &&
						f.x - (f.type === 2 ? 14 : 8) <= b.x &&
						Math.abs(b.y - f.y) < (f.type === 2 ? 7 : 5)
					);
				});
				if (e) {
					b.used = true;
					if (window.SSNSound) SSNSound.cue("zap", 1350);
					e.hp--;
					e.hit = 0.11;
					if (!e.hp) {
						count++;
						burst(e.x, e.y);
					}
				}
			});
			foes = foes.filter(function (e) {
				return e.hp > 0 && e.x > -18;
			});
			bolts = bolts.filter(function (b) {
				return !b.used && b.x > -9 && b.x < W + 10 && b.y > 0 && b.y < H;
			});
			dust.forEach(function (p) {
				p.t -= dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
			});
			dust = dust.filter(function (p) {
				return p.t > 0;
			});
		}
		function draw(g, w, h, interlude) {
			W = h > w ? 224 : 320;
			H = Math.max(50, Math.round((h * W) / w));
			if (!sky || sky.height !== H || sky.width !== W) sky = makeSky(W, H, sector);
			var c = skies[sector % 3];
			g.save();
			g.scale(w / W, h / H);
			g.drawImage(sky, 0, 0);
			for (var j = 0; j < 3; j++) {
				var ridge = ridges[j],
					top = Math.round(H * (0.69 + j * 0.11)) - 15;
				var start = -Math.floor(time * (7 + j * 11)) % ridge.width;
				for (var x = start; x < W; x += ridge.width) g.drawImage(ridge, x, top);
				R(g, c[3 + j], 0, top + ridge.height, W, Math.max(0, H - top - ridge.height));
			}
			for (var i = 0; i < 7; i++) {
				var x = ((((i * 61 - time * 53) % (W + 80)) + W + 80) % (W + 80)) - 30,
					y = H - 8 - Math.round(Math.sin(i * 3) * 4);
				R(g, c[5], x, y - 12, 5, 18);
				L(g, c[4], x + 1, y - 12, x + 1, y - 20);
				R(g, Math.sin(time * 3 + i) > 0 ? colors.r : c[4], x, y - 20, 2, 1);
				R(g, c[5], x - 5, y + 1, 16, 9);
				R(g, c[4], x - 4, y, 14, 1);
				R(g, c[3], x - 1, y + 3, 2, 1);
				if (i % 3 === 0) {
					L(g, c[4], x + 2, y - 11, x + 11, y - 6, 2);
					L(g, c[4], x + 11, y - 6, x + 3, y - 4);
					R(g, c[3], x + 10, y - 6, 2, 1);
				}
			}
			foes.forEach(function (e) {
				var s = drones[e.type];
				var z = e.type === 2 ? 1.65 : 1;
				g.drawImage(
					s,
					Math.round(e.x - (s.width * z) / 2),
					Math.round(e.y - (s.height * z) / 2),
					Math.round(s.width * z),
					Math.round(s.height * z)
				);
				if (e.hit > 0) R(g, colors.w, e.x - 3, e.y - 1, 5, 2);
			});
			bolts.forEach(function (b) {
				R(g, b.hostile ? colors.r : colors.c, b.x - 4, b.y - 1, b.hostile ? 5 : 10, 3);
				R(g, b.hostile ? colors.o : colors.w, b.x - 1, b.y, b.hostile ? 2 : 8, 1);
			});
			var lift = interlude ? Math.max(0, time - 13) * 32 : 0,
				x = px + lift * 2,
				y = py - lift;
			A.drawCraft(g, x, y, time);
			if (shield > 0) {
				g.strokeStyle = colors.c;
				g.beginPath();
				g.arc(x, y, 14, -1.15, 1.15);
				g.stroke();
			}
			dust.forEach(function (p) {
				R(g, p.t > 0.18 ? colors.o : colors.r, p.x, p.y, 3, 2);
			});
			var zone = "SECTOR " + String(sector + 1).padStart(2, "0");
			A.label(g, zone, 5, 5, colors.w);
			A.label(g, String((bank || 0) + count * 100).padStart(6, "0"), W - 5, 5, colors.o, 1, "right");
			g.restore();
		}
		return {
			step: step,
			draw: draw,
			finished: function () {
				return age >= 14;
			},
			score: function () {
				return count * 100;
			}
		};
	};
	A.register(
		{
			id: "starpatrol",
			name: "Sky Patrol",
			category: "worlds",
			description:
				"A self-flying interceptor hunts formations over ringed planets. Watch it line up a shot, dodge return fire and cross into the next sector.",
			fields: [
				{
					key: "sector",
					label: "Launch sector",
					type: "select",
					group: "Game",
					default: "rings",
					options: [
						["rings", "Copper rings"],
						["glacier", "Glacier isles"],
						["foundry", "Ember foundry"]
					]
				},
				A.pace,
				A.screen,
				SSO.kit.CANVAS_FIELD
			],
			presets: [
				A.preset("Sky Patrol: orbital run"),
				A.preset("Glacier patrol on an arcade monitor", { sector: "glacier", tv: "arcade" }),
				A.preset("Sky Patrol: Ember Foundry", { sector: "foundry" })
			]
		},
		function (host, c) {
			var sector = ["rings", "glacier", "foundry"].indexOf(c.sector),
				bank = 0,
				run = A.flight(sector),
				clock = 0;
			A.scene(host, c, function (g, w, h, dt) {
				var steps = Math.max(1, Math.ceil(dt / 0.035));
				for (var i = 0; i < steps; i++) run.step(dt / steps);
				clock += dt;
				if (clock >= 24) {
					bank += run.score();
					run = A.flight(++sector, bank);
					clock = 0;
				}
				run.draw(g, w, h, false);
			});
		}
	);
})();
