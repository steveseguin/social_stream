/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* A four-person, turn-based party using the platformer's pose and palette atlas. */
(function () {
	"use strict";
	var A = SSO.arcade,
		R = A.rect,
		L = A.line,
		P = A.poly,
		word = A.label;
	var heroes = [
		["BRYN", "knight", "CLEAVE", "#ffce83"],
		["KITE", "ninja", "STARFALL", "#a8ceff"],
		["MOSS", "cat", "MEND", "#8febbd"],
		["ION", "", "ARC BOLT", "#c0b4ff"]
	];
	var foes = [
		["MOTH REGENT", "forest", "#9b658a", "#efb08e"],
		["GLACIAL WYRM", "ice", "#517aa2", "#a0e9ee"],
		["CINDER STAG", "castle", "#a05b4e", "#ffd67b"]
	];
	var spriteCache = {},
		palette = SSO.rpArt.PAL.map(function (entry) {
			return parseInt(entry[1], 16);
		});
	function sprite(cast, pose) {
		var key = cast + pose;
		if (spriteCache[key]) return spriteCache[key];
		var bm = SSO.heroPose(cast || "bit", pose),
			cv = document.createElement("canvas");
		cv.width = bm.w;
		cv.height = bm.h;
		var g = cv.getContext("2d");
		var pixels = g.createImageData(bm.w, bm.h);
		for (var i = 0; i < bm.d.length; i++) {
			if (!bm.d[i]) continue;
			var rgb = palette[bm.d[i] - 1],
				offset = i * 4;
			pixels.data[offset] = rgb >> 16;
			pixels.data[offset + 1] = (rgb >> 8) & 255;
			pixels.data[offset + 2] = rgb & 255;
			pixels.data[offset + 3] = 255;
		}
		g.putImageData(pixels, 0, 0);
		return (spriteCache[key] = cv);
	}
	var monsterFrames = [[], [], []];
	function monster(g, id, x, y, time, hit) {
		// Keep the body moving smoothly while its pixel-art wing and spine poses repeat.
		var pose =
			id === 0
				? 5 + Math.round(Math.sin(time * 5) * 5)
				: id === 1
					? Math.floor((((time * 0.85) % (2 * Math.PI)) * 48) / (2 * Math.PI))
					: 0;
		var key = pose + (hit ? 48 : 0),
			frames = monsterFrames[id];
		if (!frames[key]) {
			var cv = SSO.kit.canvas(96, 72),
				ink = cv.getContext("2d");
			ink.translate(48, 49);
			paintMonster(ink, id, pose, hit);
			frames[key] = cv;
		}
		g.drawImage(frames[key], Math.round(x) - 48, Math.round(y + Math.sin(time * 3) * 1.5) - 49);
	}
	function paintMonster(g, id, pose, hit) {
		var pal = foes[id],
			edge = "#1c2235",
			mid = hit ? "#ffe9b5" : pal[2],
			light = hit ? "#fffbea" : pal[3];
		function shape(pts, fill) {
			P(g, edge, pts);
			g.save();
			g.translate(0, -1);
			P(
				g,
				fill,
				pts.map(function (n, i) {
					return i % 2 ? n * 0.92 : n * 0.94;
				})
			);
			g.restore();
		}
		g.save();
		if (id === 1) g.scale(1.2, 1.25);
		if (id === 0) {
			for (var side = -1; side <= 1; side += 2) {
				g.save();
				g.scale(side, 1);
				var flap = pose - 5;
				shape([0, -7, 9, -24, 31, -33 + flap, 39, -33 + flap, 34, -16, 26, -7, 18, -4, 29, -2, 25, 6, 14, 9, 4, 3], mid);
				shape([6, -9, 15, -20, 31, -27 + flap, 24, -16, 16, -12, 11, -6], light);
				shape([15, -15, 20, -21, 24, -20, 23, -15, 19, -12], edge);
				R(g, "#f9dc9b", 19, -18, 3, 3);
				L(g, light, 6, 0, 20, 4);
				L(g, mid, 2, -12, 8, -21);
				L(g, light, 8, -21, 13, -23);
				g.restore();
			}
			shape([-5, -11, 0, -16, 5, -12, 4, 1, 0, 13, -4, 2], mid);
		} else if (id === 1) {
			for (var i = 8; i >= 0; i--) {
				var xx = -i * 3,
					yy = 6 - Math.sin(i * 0.64 + (pose * Math.PI) / 24) * 4 - Math.max(0, i - 4) * 4,
					sz = 10 - i * 0.72;
				shape(
					[
						xx - sz,
						yy,
						xx - sz * 0.6,
						yy - sz,
						xx,
						yy - sz - 6,
						xx + 2,
						yy - sz,
						xx + sz,
						yy - 3,
						xx + sz,
						yy + 4,
						xx,
						yy + sz * 0.65
					],
					mid
				);
				L(g, light, xx - 4, yy + 3, xx, yy + 5);
				R(g, "#a2cbd0", xx - 4, yy - 5, 4, 2);
				P(g, light, [xx - 5, yy - sz + 1, xx - 3, yy - sz - 5, xx, yy - sz + 1]);
			}
			shape([-4, -5, 2, -16, 10, -22, 9, -16, 17, -19, 14, -12, 25, -8, 23, -1, 14, 0, 8, 6, 1, 5], mid);
			R(g, light, 17, -4, 8, 2);
			P(g, "#d8f2ef", [16, -2, 19, -2, 17, 2]);
			P(g, light, [6, -14, 4, -27, 9, -21, 11, -13]);
			L(g, "#d1e9e7", 15, -9, 23, -8);
		} else {
			shape([-22, -4, -16, -14, 0, -13, 8, -20, 13, -18, 23, -12, 21, -7, 12, -8, 6, 1, -6, 6, -18, 3], mid);
			for (var i = 0; i < 4; i++) {
				var xx = -16 + i * 7;
				L(g, i % 2 ? mid : edge, xx, 2, xx - 2, 14, 3);
				L(g, light, xx - 2, 14, xx + 1, 14);
			}
			for (var i = 0; i < 2; i++) {
				var xx = 8 + i * 5;
				L(g, light, xx, -18, xx - 5, -28, 2);
				L(g, light, xx - 5, -28, xx - 4, -36, 2);
				L(g, light, xx - 5, -27, xx - 13, -32, 2);
				L(g, light, xx - 10, -30, xx - 11, -37);
			}
			L(g, light, -20, -6, -26, -14, 3);
			P(g, "#d79864", [-15, -12, -5, -11, 6, -18, 8, -16, 2, -9, -10, -4]);
			L(g, "#f7c384", -14, -11, -5, -10);
			for (var k = 0; k < 3; k++) {
				R(g, "#f7c384", -11 + k * 4, -7 + (k % 2) * 2, 2, 1);
			}
			L(g, light, 10, -20, 18, -29, 2);
			L(g, light, 17, -28, 21, -29);
			L(g, mid, 9, -7, 17, -6);
		}
		R(g, "#fff8bd", id === 0 ? -4 : id === 1 ? 12 : 15, id === 0 ? -10 : id === 1 ? -12 : -15, 3, 2);
		g.restore();
	}
	A.register(
		{
			id: "relicparty",
			name: "Relic Party",
			category: "worlds",
			description:
				"Four adventurers take turns against the Moth Regent, Glacial Wyrm and Cinder Stag. Watch the command menu for a sword rush, a thrown star, a healing spell or a charged bolt.",
			fields: [
				{
					key: "encounter",
					label: "First encounter",
					type: "select",
					group: "Game",
					default: "forest",
					options: foes.map(function (f) {
						return [f[1], f[0]];
					})
				},
				A.pace,
				A.screen,
				SSO.kit.CANVAS_FIELD
			],
			presets: foes.map(function (f) {
				return A.preset("Relic Party: " + f[0], { encounter: f[1] });
			})
		},
		function (host, c) {
			var id = Math.max(
					0,
					foes.findIndex(function (f) {
						return f[1] === c.encounter;
					})
				),
				order = [0, 1, 4, 2, 3, 4],
				slot = 0,
				turn = 0,
				beat = 0,
				round = 1,
				impact = false,
				hp = [91, 78, 72, 80],
				boss = 168,
				move = "",
				target = 0,
				damage = 0,
				result = 0,
				won = true,
				images = {},
				backdrop,
				paintedImage;
			foes.forEach(function (f) {
				var img = new Image();
				img.src = "fighters/" + f[1] + ".png";
				images[f[1]] = img;
			});
			function choose() {
				impact = false;
				damage = 0;
				beat = 0;
				var living = [0, 1, 2, 3].filter(function (i) {
					return hp[i] > 0;
				});
				target = turn === 4 ? living[(round + slot + id) % living.length] : hp.indexOf(Math.min.apply(null, hp));
				move =
					turn === 2 && hp[target] === 0
						? "REVIVE"
						: turn === 4
							? ["DUST VEIL", "FROST BITE", "ANTLER RUSH"][id]
							: turn === 2 && hp[target] > 74
								? "THORN"
								: heroes[turn][2];
			}
			choose();
			A.scene(host, c, function (g, w, h, dt, time) {
				var tall = h > w,
					W = tall ? 224 : 320,
					H = (h * W) / w;
				g.save();
				g.scale(w / W, w / W);
				var menu = tall ? H - 81 : H - 49,
					ground = tall ? H * 0.63 : menu - Math.min(27, H * 0.13),
					mx = tall ? 47 : 74,
					my = ground - 8,
					back = images[foes[id][1]];
				var pos = heroes.map(function (_, i) {
					return tall ? [139 + (i % 2) * 49, ground + (i < 2 ? -24 : 17)] : [212 + (i % 2) * 40, ground - (i < 2 ? 22 : 0)];
				});
				if (result > 0) {
					result -= dt;
					if (result <= 0) {
						id = (id + 1) % 3;
						boss = 168;
						slot = 0;
						turn = 0;
						round = 1;
						hp = [91, 78, 72, 80];
						choose();
					}
				} else {
					beat += dt;
					if (!impact && beat >= 1.25) {
						impact = true;
						if (window.SSNSound) SSNSound.cue(turn === 4 ? "impact" : move === "MEND" || move === "REVIVE" ? "heal" : "power");
						if (turn === 4) {
							damage = 24 + ((round * 7 + id * 3 + slot) % 18);
							hp[target] = Math.max(0, hp[target] - damage);
						} else if (move === "MEND" || move === "REVIVE") {
							damage = 28;
							hp[target] = Math.min(99, hp[target] + damage);
						} else {
							damage = [19, 15, 11, 23][turn] + ((round * 3 + turn * 2) % 7);
							boss = Math.max(0, boss - damage);
						}
					}
					if (beat >= 2.05) {
						if (
							boss <= 0 ||
							!hp.some(function (n) {
								return n > 0;
							})
						) {
							won = boss <= 0;
							if (window.SSNSound) SSNSound.cue(won ? "win" : "miss");
							result = 2.2;
						} else {
							do {
								slot = (slot + 1) % order.length;
								if (!slot) round++;
								turn = order[slot];
							} while (turn < 4 && hp[turn] === 0);
							choose();
						}
					}
				}
				if (back.complete && back.naturalWidth) {
					if (
						back !== paintedImage ||
						!backdrop ||
						backdrop.width !== W ||
						backdrop.height !== Math.max(1, Math.ceil(menu))
					) {
						backdrop = SSO.kit.canvas(W, Math.ceil(menu));
						var stage = backdrop.getContext("2d"),
							ratio = Math.max(W / back.naturalWidth, menu / back.naturalHeight);
						var bw = back.naturalWidth * ratio,
							bh = back.naturalHeight * ratio;
						stage.imageSmoothingEnabled = false;
						stage.drawImage(back, (W - bw) / 2, (menu - bh) * 0.75, bw, bh);
						paintedImage = back;
					}
					g.drawImage(backdrop, 0, 0);
				} else R(g, "#293341", 0, 0, W, H);
				var healing = move === "MEND" || move === "REVIVE";
				var foeMove = turn === 4 && id !== 0 ? Math.max(0, 1 - Math.abs(beat - 1.25) / 0.4) : 0;
				var dx = foeMove * (pos[target][0] - mx - 23),
					dy = foeMove * (pos[target][1] - 13 - my);
				if (boss > 0 || result <= 0) {
					R(g, "rgba(12,16,31,.5)", mx - 25 + dx, my + 9 + dy, 49, 3);
					monster(
						g,
						id,
						mx + dx - (turn < 4 && !healing && impact && beat < 1.47 ? 4 : 0),
						my + dy,
						time,
						turn < 4 && !healing && impact && beat < 1.39
					);
				}
				heroes.forEach(function (hero, i) {
					if (!hp[i]) {
						g.save();
						g.translate(pos[i][0], pos[i][1]);
						g.rotate(-Math.PI / 2);
						g.drawImage(sprite(hero[1], "hurt"), 0, -9, 20, 17);
						g.restore();
						return;
					}
					var act = i === turn && beat > 0.7 && beat < 1.63,
						melee = act && i === 0,
						progress = melee ? Math.max(0, 1 - Math.abs(beat - 1.25) / 0.38) : 0;
					var x = pos[i][0] - (pos[i][0] - mx - 25) * progress,
						y = pos[i][1] + (my + 10 - pos[i][1]) * progress;
					R(g, "rgba(12,16,31,.5)", x - 10, y, 20, 3);
					g.save();
					g.translate(Math.round(x), Math.round(y + (act ? -1 : Math.sin(time * 3 + i) > 0.6 ? -1 : 0)));
					g.scale(-1, 1);
					g.drawImage(
						sprite(
							hero[1],
							result > 0 && won
								? "win"
								: turn === 4 && target === i && impact && beat < 1.48
									? "hurt"
									: act
										? "aim"
										: "idle0"
						),
						-11,
						-24
					);
					g.restore();
					if (turn === i && beat < 0.77 && result <= 0) {
						var arrow = Math.round(y - 29 - (Math.sin(time * 5) > 0.3 ? 1 : 0));
						P(g, "#192037", [x - 4, arrow - 1, x + 4, arrow - 1, x, arrow + 4]);
						P(g, "#ffe29c", [x - 3, arrow, x + 3, arrow, x, arrow + 3]);
					}
					if (melee) {
						var angle = ((beat - 0.87) / 0.75) * 3 - 0.9;
						var handX = x - 8,
							handY = y - 12,
							tipX = handX - 18 * Math.cos(angle),
							tipY = handY + 18 * Math.sin(angle);
						L(g, "#26334a", handX, handY, tipX, tipY, 3);
						L(g, "#b9d9e4", handX, handY, tipX, tipY, 2);
						L(g, "#fff3c8", tipX + 3 * Math.cos(angle), tipY - 3 * Math.sin(angle), tipX, tipY);
						R(g, "#d1a05d", handX - 2, handY - 1, 4, 2);
					}
				});
				if (turn === 4 && beat > 0.52 && beat < 1.48) {
					var tx = pos[target][0],
						ty = pos[target][1] - 12,
						charge = Math.min(1, Math.max(0, (beat - 0.72) / 0.53)),
						col = foes[id][3];
					if (beat < 1.25) {
						L(g, col, tx - 8, ty + 14, tx - 4, ty + 14);
						L(g, col, tx + 4, ty + 14, tx + 8, ty + 14);
					}
					if (id === 0) {
						for (var j = 0; j < 8; j++) {
							var a = j * 0.79 + time * 3,
								rx = mx + (tx - mx) * charge,
								ry = my + (ty - my) * charge;
							R(g, j % 2 ? col : "#e6b6d0", rx + Math.cos(a) * 8, ry + Math.sin(a) * 5, 2, 2);
						}
					} else if (id === 1) {
						L(g, col, mx + dx + 18, my + dy - 5, mx + dx + 22 + charge * 5, my + dy - 3, 2);
					}
				}
				if (impact && beat < 1.45 && result <= 0) {
					var hx = turn === 4 || healing ? pos[target][0] : mx + 9,
						hy = turn === 4 || healing ? pos[target][1] - 13 : my - 5,
						r = 4 + (beat - 1.25) * 36;
					for (var spike = 0; spike < 6; spike++) {
						var angle = (spike * Math.PI) / 3;
						L(
							g,
							healing ? "#9bffd3" : "#fff1c2",
							hx + Math.cos(angle) * r,
							hy + Math.sin(angle) * r,
							hx + Math.cos(angle) * (r + 3),
							hy + Math.sin(angle) * (r + 3)
						);
					}
				}
				if (turn < 4 && turn > 0 && beat > 0.78 && beat < 1.42) {
					var heal = healing,
						f = Math.min(1, (beat - 0.78) / 0.47),
						x = pos[turn][0] - 10,
						y = pos[turn][1] - 12,
						ex = heal ? pos[target][0] : mx + 9,
						ey = heal ? pos[target][1] - 12 : my - 5;
					var xx = x + (ex - x) * f,
						yy = y + (ey - y) * f - Math.sin(f * Math.PI) * (turn === 3 ? 0 : 13),
						col = heroes[turn][3];
					if (turn === 3) {
						L(g, col, xx + 10, yy, xx, yy, 2);
						R(g, "#fffbed", xx, yy, 6, 1);
					} else {
						var a = beat * 16;
						for (var j = 0; j < 4; j++) {
							L(g, col, xx, yy, xx + 6 * Math.cos(a + j * 1.57), yy + 6 * Math.sin(a + j * 1.57), 2);
						}
					}
				}
				if (impact && beat < 1.98 && result <= 0) {
					var onParty = turn === 4 || healing,
						x = onParty ? pos[target][0] : mx,
						y = (onParty ? pos[target][1] - 29 : my - 31) - (beat - 1.25) * 9;
					word(g, (healing ? "+" : "") + damage, x + 1, y + 1, "#151822", 2, "center");
					word(g, (healing ? "+" : "") + damage, x, y, healing ? "#a6ffc5" : "#ffe4a3", 2, "center");
				}
				R(g, "#141b32", 4, 4, 111, 17);
				word(g, foes[id][0], 8, 6, "#ffe5ac");
				R(g, "#474458", 8, 16, 103, 2);
				R(g, "#e78370", 8, 16, (103 * boss) / 168, 2);
				R(g, "#10162d", 0, menu, W, H - menu);
				R(g, "#99b0c2", 0, menu, W, 2);
				R(g, "#526378", tall ? 83 : 125, menu + 5, 1, H - menu - 12);
				word(g, result > 0 ? (won ? "VICTORY" : "RETREAT") : turn === 4 ? "MONSTER" : heroes[turn][0], 8, menu + 8, "#a8c7e5");
				var options = turn === 2 ? ["THORN", move === "REVIVE" ? "REVIVE" : "MEND"] : [move];
				if (result > 0) options = [won ? "RELIC FOUND" : "REGROUP"];
				options.forEach(function (opt, i) {
					var y = menu + 22 + i * 10,
						active = result > 0 || opt === move;
					if (active) P(g, "#f7cd81", [8, y, 13, y + 3, 8, y + 6]);
					word(g, opt, 17, y, active ? "#ffdf9c" : "#8c9ab1", 1, "left", tall ? 62 : 102);
				});
				heroes.forEach(function (p, i) {
					var x = tall ? 96 : 136 + (i % 2) * 94,
						y = menu + 8 + (tall ? i : Math.floor(i / 2)) * 18;
					word(g, p[0], x, y, p[3]);
					word(g, String(hp[i]), x + 76, y, "#fff3d4", 1, "right");
					R(g, "#3c485b", x, y + 9, 76, 2);
					R(g, p[3], x, y + 9, (76 * hp[i]) / 99, 2);
				});
				g.restore();
			});
		}
	);
})();
