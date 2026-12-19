/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Stop the Hordes. The simulation and the weapon tips share the same siege coordinates. */
(function () {
	"use strict";
	var A = SSO.arcade,
		R = A.rect,
		L = A.line,
		P = A.poly,
		word = A.label;
	var troops = [
		{ id: "walker", hp: 3, pace: 12, body: "#758647", light: "#bdc879", shade: "#3e5041", coat: "#465161", size: 1 },
		{ id: "hound", hp: 3, pace: 30, body: "#906153", light: "#ef9970", shade: "#523f49", coat: "#503e4c", size: 1 },
		{ id: "iron", hp: 8, pace: 9, body: "#758597", light: "#ccd3be", shade: "#38455e", coat: "#6b5366", size: 1.16 },
		{ id: "warden", hp: 45, pace: 5.2, body: "#a06b5b", light: "#f7bd81", shade: "#533d52", coat: "#654857", size: 1.95 }
	];
	function mobArt(u, step, fallen) {
		var cv = document.createElement("canvas");
		cv.width = 32;
		cv.height = 28;
		var g = cv.getContext("2d"),
			dark = "#201c30",
			k = step % 2,
			bob = step === 1 || step === 3 ? 1 : 0;
		g.translate(0, bob);
		if (u.id === "hound") {
			P(g, dark, [2, 13, 7, 11, 10, 6, 14, 12, 23, 11, 31, 6, 28, 14, 23, 18, 12, 20, 4, 18]);
			P(g, u.body, [3, 14, 8, 13, 10, 9, 14, 14, 21, 12, 27, 11, 21, 16, 12, 18, 4, 16]);
			L(g, u.light, 12, 13, 23, 12);
			R(g, "#ffce53", 6, 14, 2, 1);
			R(g, "#ead1b0", 3, 17, 3, 2);
			L(g, u.shade, 10, 18, k ? 5 : 14, 24 - bob, 2);
			L(g, u.body, 21, 16, k ? 24 : 17, 24 - bob, 2);
		} else {
			L(g, dark, 15, 16, k ? 10 : 19, 24 - bob, 4);
			L(g, u.shade, 15, 17, k ? 10 : 19, 24 - bob, 2);
			L(g, dark, 20, 17, k ? 24 : 15, 24 - bob, 4);
			L(g, u.body, 20, 17, k ? 24 : 15, 24 - bob, 2);
			R(g, dark, k ? 7 : 16, 24 - bob, 5, 2);
			R(g, dark, k ? 21 : 12, 24 - bob, 5, 2);
			P(g, dark, [11, 7, 18, 5, 22, 8, 25, 13, 22, 20, 14, 21, 11, 16]);
			P(g, u.coat, [12, 9, 19, 7, 22, 10, 23, 14, 20, 18, 15, 19, 12, 13]);
			L(g, u.light, 14, 10, 19, 9);
			R(g, u.shade, 16, 14, 6, 3);
			P(g, dark, [7, 4, 9, 1, 16, 1, 19, 5, 17, 10, 12, 12, 7, 9]);
			R(g, u.body, 8, 4, 9, 5);
			R(g, u.light, 10, 2, 6, 3);
			R(g, u.shade, 9, 8, 6, 2);
			R(g, "#ffae54", 8, 5, 3, 1);
			R(g, dark, 8, 8, 4, 1);
			L(g, dark, 14, 12, 7, 13 + k * 2, 4);
			L(g, u.body, 13, 12, 6, 12 + k * 2, 2);
			R(g, u.light, 3, 12 + k * 2, 4, 2);
			if (u.id === "iron" || u.id === "warden") {
				R(g, dark, 7, 1, 11, 4);
				R(g, u.light, 9, 1, 7, 1);
				R(g, u.shade, 7, 3, 12, 2);
				P(g, dark, [4, 12, 9, 10, 12, 13, 11, 20, 7, 23, 3, 19]);
				P(g, u.body, [5, 13, 9, 12, 10, 14, 9, 19, 7, 21, 5, 18]);
				L(g, u.light, 5, 13, 5, 18);
				R(g, u.shade, 7, 15, 2, 5);
			}
			if (u.id === "warden") {
				P(g, dark, [18, 7, 24, 8, 31, 23, 23, 22, 20, 25, 16, 17]);
				P(g, "#9e584d", [20, 9, 23, 10, 28, 21, 23, 19, 22, 22]);
				P(g, dark, [11, 10, 14, 8, 21, 7, 24, 10, 20, 14, 13, 13]);
				P(g, "#b29b83", [12, 10, 15, 9, 21, 8, 22, 10, 18, 12]);
				R(g, "#f0cf93", 15, 9, 4, 1);
				L(g, "#392c38", 6, 15, 2, 22, 3);
				P(g, "#aeb8bc", [2, 20, 5, 22, 3, 26, 0, 24]);
				R(g, "#e9cf9d", 1, 23, 2, 1);
				P(g, "#e0b586", [7, 4, 4, 0, 4, 5, 9, 7]);
				P(g, "#e0b586", [16, 3, 22, 0, 20, 6, 16, 7]);
				R(g, "#ff834d", 14, 11, 4, 3);
			}
		}
		if (fallen) {
			g.globalCompositeOperation = "source-atop";
			g.fillStyle = "rgba(255,217,153,.65)";
			g.fillRect(0, -1, 32, 29);
		}
		return cv;
	}
	var art = troops.map(function (u) {
		var frames = [];
		for (var i = 0; i < 8; i++) {
			frames.push(mobArt(u, i % 4, i >= 4));
		}
		return frames;
	});
	var looks = {
		vesper: ["#252744", "#65516b", "#dd866a", "#34394f", "#514556", "#b5a193", "#f5bd73"],
		frost: ["#152d4b", "#416079", "#a8c5c0", "#284256", "#4c6472", "#a4c5c8", "#f4ca8d"],
		cinder: ["#2b1927", "#6a3745", "#f78c58", "#3d2b40", "#574048", "#bb9078", "#ffe4a0"]
	};
	function scenery(w, h, look) {
		var cv = document.createElement("canvas");
		cv.width = w;
		cv.height = h;
		var g = cv.getContext("2d"),
			c = looks[look] || looks.vesper,
			rng = SSO.kit.seeded("wall" + look),
			y = Math.round(h * 0.64);
		var sky = g.createLinearGradient(0, 0, 0, y);
		sky.addColorStop(0, c[0]);
		sky.addColorStop(0.7, c[1]);
		sky.addColorStop(1, c[2]);
		g.fillStyle = sky;
		g.fillRect(0, 0, w, h);
		for (var i = 0; i < 85; i++) {
			var sx = rng() * w,
				sy = rng() * y * 0.86;
			R(g, i % 6 ? c[1] : "#cdb9b9", sx, sy, 1, 1);
		}
		var mx = w * 0.76,
			my = y * 0.36;
		for (var j = -15; j <= 15; j++) {
			var d = Math.floor(Math.sqrt(225 - j * j));
			R(g, j % 5 === 1 ? c[2] : "#f2c49c", mx - d, my + j, d * 2, 1);
		}
		for (var n = 0; n < 3; n++) {
			var pts = [0, y];
			for (var x = 0; x <= w + 8; x += 8) {
				pts.push(x, y - 8 - (2 - n) * 12 - Math.abs(Math.sin(x / (42 - n * 8) + n) * 15 + Math.sin(x / 17 + n * 4) * 6));
			}
			pts.push(w, y + 4);
			P(g, [c[1], c[3], c[4]][n], pts);
		}
		for (var tx = 83; tx < w; tx += 3 + Math.floor(rng() * 7)) {
			var tree = 5 + rng() * 18;
			P(g, c[3], [tx, y - tree, tx - 5, y - 2, tx - 2, y - 3, tx - 5, y + 1, tx + 6, y + 1, tx + 3, y - 4, tx + 6, y - 3]);
		}
		R(g, c[3], 0, y, w, h - y);
		for (var i = 0; i < 900; i++) {
			var fy = y + rng() * (h - y);
			R(g, i % 5 ? c[4] : c[1], rng() * w, fy, 1 + ((fy - y) / (h - y)) * 4, 1);
		}
		for (var i = 0; i < 13; i++) {
			var gx = 92 + rng() * (w - 94),
				gy = y + 3 + rng() * 12;
			R(g, "#393748", gx, gy - 7, 3, 8);
			R(g, "#393748", gx - 2, gy - 5, 7, 2);
		}
		// Worn paving leads from the gate to the vanishing point behind the attackers.
		var edge = [
			[34, y + 21],
			[86, y + 16],
			[157, y + 10],
			[241, y + 2],
			[319, y - 2]
		];
		for (var lane = 0; lane < 2; lane++) {
			for (var z = 1; z < edge.length; z++) {
				var a = edge[z - 1],
					b = edge[z],
					spread = lane ? 9 - z : 0;
				L(g, c[4], a[0], a[1] + spread, b[0], b[1] + spread);
			}
		}
		// Lights behind the wall and the courses of masonry in front of them.
		for (var bx = -4; bx < 50; bx += 12) {
			var by = y - 20 - rng() * 14;
			R(g, "#403849", bx, by, 14, y - by + 5);
			P(g, c[3], [bx - 4, by, bx + 5, by - 11, bx + 16, by]);
			R(g, c[6], bx + 3, by + 5, 2, 4);
			R(g, c[2], bx + 9, by + 5, 2, 3);
		}
		// A lit belfry and steep roofs show what the gate crew is defending.
		var steeple = y - 52;
		R(g, c[4], 29, steeple, 11, 27);
		P(g, c[3], [25, steeple + 1, 34, steeple - 17, 44, steeple + 1]);
		L(g, c[5], 26, steeple, 34, steeple - 16);
		R(g, "#302c3d", 31, steeple + 4, 7, 8);
		R(g, c[6], 32, steeple + 6, 2, 4);
		R(g, c[2], 36, steeple + 6, 1, 4);
		R(g, c[5], 28, steeple + 13, 13, 1);
		for (var roof = 0; roof < 3; roof++) {
			var rx = 47 + roof * 10,
				ry = y - 38 + roof * 4;
			R(g, c[4], rx - 5, ry, 12, 20);
			P(g, c[3], [rx - 8, ry + 1, rx, ry - 9, rx + 9, ry + 1]);
			L(g, c[5], rx - 7, ry, rx, ry - 8);
			R(g, c[6], rx - 2, ry + 3, 2, 3);
			R(g, c[2], rx + 3, ry + 3, 1, 3);
		}
		function tower(x, top, ww, bottom) {
			R(g, "#292735", x - 2, top + 2, ww + 4, bottom - top);
			R(g, c[4], x, top, ww, bottom - top);
			for (var ry = top + 3, row = 0; ry < bottom; ry += 5, row++) {
				for (var rx = x - (row % 2 ? 4 : 0); rx < x + ww; rx += 9) {
					var start = Math.max(x, rx),
						end = Math.min(x + ww, rx + 8);
					if (end > start) {
						R(g, rng() < 0.32 ? c[1] : c[3], start, ry, end - start, 3);
						R(g, rng() < 0.3 ? c[5] : c[4], start, ry, end - start, 1);
					}
				}
			}
			R(g, c[5], x - 2, top, ww + 4, 2);
			for (var a = x; a < x + ww; a += 7) {
				R(g, c[3], a, top - 5, 4, 5);
				R(g, c[5], a, top - 5, 4, 1);
			}
		}
		var foot = y + 22;
		tower(1, y - 45, 24, foot + 5);
		tower(25, y - 25, 31, foot + 3);
		tower(52, y - 35, 20, foot);
		// The gatehouse meets the causeway here. Buttresses and its open arch ground the wall.
		P(g, "#282835", [
			0,
			foot + 4,
			23,
			foot + 4,
			25,
			foot + 6,
			55,
			foot + 2,
			74,
			foot - 1,
			80,
			foot + 1,
			64,
			foot + 6,
			1,
			foot + 10
		]);
		P(g, "#292631", [27, foot, 27, y + 2, 31, y - 5, 38, y - 8, 45, y - 6, 50, y, 50, foot]);
		P(g, "#49373e", [30, foot, 30, y + 2, 34, y - 3, 39, y - 5, 45, y - 2, 47, y + 2, 47, foot]);
		for (var bar = 31; bar < 49; bar += 3) {
			R(g, c[5], bar, y, 1, 9 - Math.abs(39 - bar) * 0.4);
		}
		L(g, c[5], 27, y + 1, 32, y - 6, 2);
		L(g, c[5], 32, y - 6, 39, y - 9, 2);
		L(g, c[5], 39, y - 9, 46, y - 6, 2);
		L(g, c[5], 46, y - 6, 50, y + 1, 2);
		for (var post = 0; post < 3; post++) {
			var xx = post === 0 ? 0 : post === 1 ? 24 : 69;
			P(g, c[4], [xx, y - 9, xx + 2, y - 10, xx + 3, foot - 5, xx + 7, foot + 1, xx - 1, foot + 1]);
			R(g, c[5], xx, y - 8, 1, foot - y);
		}
		P(g, "#a05552", [3, y - 39, 10, y - 39, 10, y - 23, 7, y - 20, 3, y - 23]);
		L(g, "#d5a46b", 6, y - 36, 6, y - 27);
		for (var i = 0; i < 30; i++) {
			var xx = 84 + rng() * 236,
				yy = foot + 7 + rng() * Math.max(4, h - foot - 9);
			R(g, "#333442", xx, yy, 5, 1);
			R(g, c[1], xx + 1, yy - 1, 2, 1);
		}
		for (var i = 0; i < 4; i++) {
			var xx = 90 + i * 62,
				yy = foot + 15 + (i % 2) * 6;
			L(g, c[3], xx - 3, yy - 5, xx + 3, yy, 2);
			L(g, c[4], xx + 1, yy, xx + 4, yy - 6, 2);
		}
		for (var b = 7; b < 67; b += 21) {
			R(g, "#211f2c", b, y - 15, 4, 10);
			R(g, c[6], b + 1, y - 14, 2, 6);
		}
		R(g, "#242433", 64, y - 7, 8, 22);
		for (var z = 0; z < 3; z++) {
			R(g, c[5], 64 + z * 3, y - 9, 1, 25);
		}
		L(g, c[5], 8, y - 47, 8, y - 71);
		P(g, "#c6504b", [9, y - 71, 25, y - 68, 19, y - 64, 9, y - 65]);
		return cv;
	}
	function game(host, c) {
		var rng = SSO.kit.seeded("siege" + c.keep),
			foes = [],
			paintOrder = [],
			sortLanes = true,
			alive = [],
			shots = [],
			sparks = [],
			drops = [],
			pending = [],
			kills = 0,
			wave = 0,
			clock = 0,
			spawn = 0,
			pack = 0,
			wall = 100,
			boost = 0,
			raid = 0,
			serial = 0,
			banner = "",
			bannerT = 0,
			viewWidth = 320,
			camera = 0,
			bg;
		var guns = [
			{ x: 64, y: -39, period: 0.53, cd: 0.3 },
			{ x: 37, y: -28, period: 2.65, cd: 0.9 },
			{ x: 15, y: -51, period: 3.45, cd: 2 }
		];
		var crowd = A.audience(host, c, function (kind, name) {
			if (kind === "follow") {
				if (drops.length < 12) drops.push({ name: name, t: 0 });
			}
			if (kind === "raid") {
				raid = Math.min(raid + 12, 48);
				announce(name + " RAID");
			}
			if (kind === "support") {
				if (pending.length < 32) pending.push(name);
				announce(name + "  /  WARDEN STRIKE");
			}
		});
		function announce(s) {
			banner = s;
			bannerT = 2.2;
		}
		function unit(type, x, charging) {
			if (foes.length >= 88) return;
			sortLanes = true;
			var u = troops[type],
				runner = charging && type === 1,
				hp = u.hp + (runner ? 2 : 0);
			foes.push({
				id: ++serial,
				type: type,
				x: x,
				lane: Math.floor(rng() * 26),
				walk: rng() * 8,
				hp: hp,
				max: hp,
				runner: runner,
				hit: 0,
				dead: 0,
				attack: rng(),
				speed: u.pace * (runner ? 1.7 : 1) * (0.86 + rng() * 0.27),
				name: serial % 7 === 0 ? crowd.next() : ""
			});
		}
		function spark(x, y, color, count) {
			for (var i = 0; i < count && sparks.length < 180; i++)
				sparks.push({ x: x, y: y, vx: (rng() - 0.5) * 46, vy: -rng() * 36, life: 0.22 + rng() * 0.2, color: color });
		}
		function sizeOf(e) {
			return troops[e.type].size * (0.83 + e.lane * 0.008);
		}
		function center(e) {
			return e.lane - 11 * sizeOf(e);
		}
		function hit(e, power, color) {
			if (!e || e.hp <= 0) return;
			e.hp = Math.max(0, e.hp - power);
			e.hit = 0.15;
			spark(e.x, center(e), color, 4);
			if (!e.hp) {
				kills++;
				if (window.SSNSound) SSNSound.cue("stomp", 1300);
				e.dead = 0.31;
			}
		}
		function discharge(index, gun, target) {
			var t = index === 1 ? 0.87 : Math.max(0.16, (target.x - gun.x) / 245),
				dest = Math.max(77, target.x - target.speed * t);
			gun.angle = Math.atan2(center(target) - gun.y - (index === 1 ? 140 : 0), dest - gun.x);
			var x = gun.x + (index === 2 ? 0 : Math.cos(gun.angle) * 8),
				y = gun.y + (index === 2 ? -5 : Math.sin(gun.angle) * 8);
			if (index === 2) {
				var chain = [target],
					last = target;
				for (var i = 0; i < 2; i++) {
					var next = foes
						.filter(function (e) {
							return e.hp > 0 && chain.indexOf(e) < 0 && Math.abs(e.x - last.x) < 42;
						})
						.sort(function (a, b) {
							return Math.abs(a.x - last.x) - Math.abs(b.x - last.x);
						})[0];
					if (!next) break;
					chain.push(next);
					last = next;
				}
				var pts = [[x, y]];
				chain.forEach(function (e) {
					pts.push([e.x, center(e)]);
					hit(e, 2, "#8be9ef");
				});
				shots.push({ kind: 2, pts: pts, t: 0, end: 0.17 });
				return;
			}
			shots.push({ kind: index, x: x, y: y, from: x, top: y, dx: dest, dy: center(target), t: 0, end: t, angle: 0 });
		}
		function step(dt) {
			clock -= dt;
			boost = Math.max(0, boost - dt);
			bannerT -= dt;
			spawn -= dt;
			if (clock <= 0) {
				wave++;
				clock = 16;
				pack = 8 + Math.min(wave, 10);
				announce(wave % 3 === 0 ? "THE WARDEN" : "WAVE " + String(wave).padStart(2, "0"));
				if (wave % 3 === 0) unit(3, 306);
			}
			if (spawn <= 0) {
				spawn = raid > 0 ? 0.075 : pack > 0 ? 0.14 : Math.max(0.24, 0.43 - wave * 0.009);
				var charging = pack > 0 && wave % 3 !== 1;
				if (pack > 0) pack--;
				var type = serial % 8 === 5 ? 2 : serial % 3 === 1 ? 1 : 0;
				if (charging) type = pack % 4 === 0 ? 2 : 1;
				unit(type, 316 + rng() * 9, charging);
				if (raid > 0) raid--;
			}
			var ranks = [0, 0, 0, 0, 0];
			foes.forEach(function (e) {
				if (e.hp <= 0) {
					e.dead -= dt;
					return;
				}
				e.hit -= dt;
				if (e.creditT > 0) e.creditT -= dt;
				var lane = Math.min(4, Math.floor(e.lane / 5)),
					stop = 77;
				if (e.x < 121) {
					stop += ranks[lane] * 8;
					if (e.x <= stop + 4) ranks[lane]++;
				}
				if (e.x > stop) {
					var dx = Math.min(e.x - stop, e.speed * dt);
					e.x -= dx;
					e.walk += dx / 4;
				} else if (e.x < 82) {
					e.attack -= dt;
					if (e.attack <= 0) {
						wall -= e.type === 3 ? 8 : 1;
						e.attack = 1.1;
						spark(73, e.lane - 7, "#efbb75", 3);
					}
				}
			});
			if (wall <= 0) {
				wall = 75;
				foes.forEach(function (e) {
					if (e.x < 145) hit(e, 12, "#f8b85c");
				});
				announce("INNER GATE  /  RALLY");
			}
			alive.length = 0;
			for (var i = 0; i < foes.length; i++) {
				if (foes[i].hp > 0) alive.push(foes[i]);
			}
			alive.sort(function (a, b) {
				return a.x - b.x;
			});
			var boss = alive.find(function (e) {
				return e.type === 3;
			});
			// A vertical source tracks the Warden until the battle reaches the gate.
			var focus = boss ? Math.max(0, Math.min(320 - viewWidth, boss.x + 22 - viewWidth)) : 0;
			camera += Math.max(-95 * dt, Math.min(95 * dt, focus - camera));
			if (boss && pending.length && boss.hit <= 0 && boss.x <= camera + viewWidth - 10) {
				var name = pending.shift();
				hit(boss, 9, "#ffd984");
				shots.push({
					kind: 2,
					pts: [
						[boss.x - 24, -69],
						[boss.x, center(boss)]
					],
					t: 0,
					end: 0.24
				});
				boss.credit = name;
				boss.creditT = 1;
				announce(name + "  -9 HP");
			}
			guns.forEach(function (gun, i) {
				gun.cd -= dt;
				gun.flash = Math.max(0, (gun.flash || 0) - dt);
				if (gun.cd <= 0 && alive.length && shots.length < 45) {
					var reach = [213, 252, 174][i];
					var target = null,
						limit = i === 1 ? 5 : 1;
					for (var j = 0; j < alive.length && alive[j].x <= reach; j++) {
						if (alive[j].hp <= 0) continue;
						target = alive[j];
						if (--limit === 0) break;
					}
					if (!target) return;
					discharge(i, gun, target);
					gun.cd = gun.period * (boost > 0 ? 0.65 : 1);
					gun.flash = 0.16;
				}
			});
			shots.forEach(function (s) {
				s.t += dt;
				if (s.kind >= 2) return;
				var u = Math.min(1, s.t / s.end),
					lastX = s.x,
					lastY = s.y;
				s.x = s.from + (s.dx - s.from) * u;
				s.y = s.top + (s.dy - s.top) * u - (s.kind === 1 ? 140 * u * (1 - u) : 0);
				s.angle = Math.atan2(s.y - lastY, s.x - lastX);
				if (s.kind === 0) {
					var victim = alive.find(function (e) {
						return e.hp > 0 && e.x >= lastX - 5 && e.x <= s.x + 5 && Math.abs(center(e) - s.y) < 9 * troops[e.type].size;
					});
					if (victim) {
						hit(victim, 3, "#f3dca6");
						s.t = s.end;
					}
				} else if (u === 1) {
					shots.push({ kind: 3, x: s.x, y: s.y, t: 0, end: 0.32 });
					spark(s.x, s.y, "#ffad60", 17);
					alive.forEach(function (e) {
						if (Math.hypot(e.x - s.x, center(e) - s.y) < 18) hit(e, 4, "#ff955e");
					});
				}
			});
			shots = shots.filter(function (s) {
				return s.t < s.end;
			});
			foes = foes.filter(function (e) {
				if (e.hp > 0 || e.dead > 0) return true;
				sortLanes = true;
				return false;
			});
			drops.forEach(function (d) {
				d.t += dt;
				if (d.t >= 1 && !d.used) {
					d.used = true;
					boost = 7;
					wall = Math.min(100, wall + 9);
					announce(d.name + "  /  SUPPLIES");
				}
			});
			drops = drops.filter(function (d) {
				return d.t < 1.15;
			});
			sparks.forEach(function (s) {
				s.life -= dt;
				s.x += s.vx * dt;
				s.y += s.vy * dt;
				s.vy += 80 * dt;
			});
			sparks = sparks.filter(function (s) {
				return s.life > 0;
			});
		}
		for (var i = 0; i < 24; i++) unit(i % 5 === 1 ? 1 : i % 7 === 0 ? 2 : 0, 116 + i * 8 + rng() * 9);
		A.scene(host, c, function (g, W, H, dt, time) {
			viewWidth = H > W ? 226 : 320;
			if (viewWidth === 320) camera = 0;
			var steps = Math.max(1, Math.ceil(dt / 0.035));
			for (var i = 0; i < steps; i++) step(dt / steps);
			var scale = W / viewWidth,
				h = Math.round(H / scale),
				y = Math.round(h * 0.64);
			if (!bg || bg.height !== h) bg = scenery(320, h, c.keep);
			g.save();
			g.scale(scale, scale);
			g.translate(-Math.round(camera), 0);
			g.drawImage(bg, 0, 0);
			g.translate(0, y);
			for (var fire = 0; fire < 2; fire++) {
				var fx = fire ? 49 : 26,
					fy = -8,
					flicker = Math.sin(time * 10 + fire);
				R(g, "#372d38", fx - 1, fy, 3, 6);
				P(g, "#dc794f", [fx - 2, fy, fx + flicker, fy - 6, fx + 3, fy - 1, fx + 1, fy + 1]);
				R(g, "#ffdb78", fx, fy - 2, 1, 3);
			}
			guns.forEach(function (v, i) {
				var x = v.x,
					sy = v.y;
				R(g, "#211e32", x - 8, sy - 1, 10, 7);
				R(g, i === 2 ? "#4e7688" : "#95605b", x - 7, sy - 1, 5, 6);
				R(g, "#1b2232", x - 7, sy - 8, 6, 7);
				R(g, "#768497", x - 7, sy - 8, 5, 3);
				R(g, "#c9c1b0", x - 6, sy - 9, 3, 2);
				R(g, "#e7bc8a", x - 5, sy - 5, 4, 3);
				R(g, "#272637", x - 3, sy - 5, 1, 1);
				L(g, "#cc9f79", x - 5, sy, x - 1, sy + 1, 2);
				if (i === 0) {
					R(g, "#ae7054", x - 8, sy - 6, 3, 2);
				}
				if (i < 2) {
					g.save();
					g.translate(x, sy);
					g.rotate(v.angle || (i ? -0.6 : 0.1));
					var rear = v.flash > 0 ? -2 : 0;
					if (i === 0) {
						L(g, "#ceac7b", rear - 3, 1, 8, 0, 2);
						L(g, "#efe0ad", 4, -3, 8, 0);
						L(g, "#dbac76", 8, 0, 4, 4);
					} else {
						R(g, "#292c38", rear - 3, -2, 11 - rear, 5);
						R(g, "#a69786", rear - 2, -2, 10 - rear, 2);
						R(g, "#ddd6af", 7, -2, 2, 4);
					}
					if (v.flash > 0.1) R(g, "#ffe1a1", 9, -1, 3, 2);
					g.restore();
				}
				if (i === 2) {
					L(g, "#9e998c", x + 1, sy + 3, x, sy - 5, 2);
					R(g, v.flash ? "#ffffff" : "#74cfdf", x - 2, sy - 6, 5, 4);
				}
			});
			if (sortLanes) {
				paintOrder = foes.slice().sort(function (a, b) {
					return a.lane - b.lane;
				});
				sortLanes = false;
			}
			paintOrder.forEach(function (e) {
				var u = troops[e.type],
					size = sizeOf(e),
					sw = 32 * size,
					sh = 28 * size;
				g.save();
				g.translate(Math.round(e.x), Math.round(e.lane));
				R(g, "#2c2b38", -6 * size, 0, 13 * size, 2);
				if (e.hp <= 0) {
					g.rotate(-(1 - e.dead / 0.31) * 1.45);
					g.globalAlpha = e.dead / 0.31;
				}
				var f = Math.floor(e.walk + (e.x <= 77 ? time * 5 : 0)) % 4;
				if (e.runner && e.hp > 0 && e.x > 81) {
					R(g, "#bd846b", 12 * size, -2 - (f % 2), 3 + f, 1);
				}
				g.drawImage(
					art[e.type][f + (e.hit > 0 ? 4 : 0)],
					Math.round(-sw / 2),
					Math.round(-26 * size),
					Math.round(sw),
					Math.round(sh)
				);
				g.restore();
				if (e.hp > 0 && (e.type === 3 || e.name)) {
					var hy = e.lane - 26 * size - 7;
					word(g, e.name || "WARDEN", e.x, hy, "#ffe5ac", 1, "center", 53);
					if (e.creditT > 0) {
						word(g, e.credit, e.x, hy - 14, "#fff1bc", 1, "center", 70);
					}
					if (e.type === 3) {
						R(g, "#392637", e.x - 15, hy - 4, 30, 2);
						R(g, "#ff8861", e.x - 15, hy - 4, (30 * e.hp) / e.max, 2);
					}
				}
			});
			shots.forEach(function (s) {
				if (s.kind === 3) {
					var r = 2 + (21 * s.t) / s.end;
					g.save();
					g.globalAlpha = 1 - s.t / s.end;
					for (var j = 0; j < 14; j++) {
						var a = (j * Math.PI) / 7;
						R(g, j % 3 ? "#f0ac71" : "#ffdb91", s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.55, 3, 2);
					}
					g.restore();
				} else if (s.kind === 2) {
					for (var i = 1; i < s.pts.length; i++) {
						var a = s.pts[i - 1],
							b = s.pts[i],
							mx = (a[0] + b[0]) / 2,
							my = (a[1] + b[1]) / 2 - 4;
						var span = b[0] - a[0],
							kink = Math.min(5, Math.abs(span) * 0.08);
						L(g, "#80cde3", a[0], a[1], mx + kink, my - 2);
						L(g, "#f7ffff", mx + kink, my - 2, mx - kink, my + 3);
						L(g, "#aeedf5", mx - kink, my + 3, b[0], b[1]);
						R(g, "#f8ffe0", b[0] - 2, b[1], 5, 1);
					}
				} else if (s.kind === 0) {
					L(g, "#c6a875", s.x - 9 * Math.cos(s.angle), s.y - 9 * Math.sin(s.angle), s.x, s.y);
					R(g, "#fff5c2", s.x, s.y, 2, 1);
				} else {
					R(g, "#bb6042", s.x - 4, s.y - 2, 5, 4);
					R(g, "#ffe4a0", s.x - 1, s.y - 2, 3, 3);
				}
			});
			sparks.forEach(function (s) {
				R(g, s.color, s.x, s.y, 2, 1);
			});
			drops.forEach(function (d) {
				var dy = -80 + Math.min(1, d.t) * 45;
				P(g, "#d9bc89", [41, dy - 7, 46, dy - 11, 52, dy - 7]);
				L(g, "#d9bc89", 41, dy - 7, 46, dy - 2);
				L(g, "#d9bc89", 52, dy - 7, 47, dy - 2);
				R(g, "#e99d55", 43, dy - 2, 7, 5);
				R(g, "#6a463d", 46, dy - 2, 1, 5);
			});
			if (c.keep !== "vesper") {
				for (var i = 0; i < 25; i++) {
					var wind = c.keep === "frost",
						sx = (i * 79 + time * (wind ? 7 : 3)) % 320,
						sy = ((((i * 43 + time * (wind ? 12 : -9)) % h) + h) % h) - y;
					R(g, wind ? "#abbcc1" : "#d7885d", sx, sy, 1, wind ? 1 : 2);
				}
			}
			g.restore();
			R(g, "#171927", 0, 0, W, 19);
			word(g, "GATE", 6, 6, "#efd6a3");
			R(g, "#4e4853", 34, 7, 40, 4);
			R(g, boost ? "#7de8cb" : "#e4af69", 34, 7, (40 * wall) / 100, 4);
			word(g, "WAVE " + wave, W / 2, 6, "#f6e5c4", 1, "center");
			word(g, String(kills).padStart(4, "0") + " KO", W - 6, 6, "#d2c4ab", 1, "right");
			if (bannerT > 0) {
				var bw = Math.min(W - 8, Array.from(banner).length * 6 + 14);
				R(g, "#232032", (W - bw) / 2, 23, bw, 13);
				word(g, banner, W / 2, 26, "#ffdf97", 1, "center", bw - 7);
			}
		});
	}
	A.register(
		{
			id: "hordes",
			name: "Stop the Hordes",
			category: "worlds",
			description:
				"An arcade siege at the town wall. The bolt crew, mortar and storm beacon hold off runners, shield bearers and the Warden. Follows drop supplies, subs and tips strike the Warden, and raids bring reinforcements for the horde.",
			fields: [
				{
					key: "keep",
					label: "Stronghold",
					type: "select",
					group: "Game",
					default: "vesper",
					options: [
						["vesper", "Vesper Gate"],
						["frost", "Frostwatch"],
						["cinder", "Cinder Keep"]
					]
				},
				A.pace,
				A.screen,
				SSO.kit.CANVAS_FIELD
			].concat(A.roomFields),
			presets: [
				A.preset("Stop the Hordes: Vesper Gate"),
				A.preset("Frostwatch siege", { keep: "frost" }),
				A.preset("Cinder Keep on the arcade monitor", { keep: "cinder", tv: "arcade" })
			]
		},
		game
	);
})();
