/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Self-playing TMNT scenes for the Overlay Studio. All stage positions are NES art pixels. */
(function () {
	"use strict";
	var K = SSO.kit, base = new URL("../turtles/", document.currentScript.src).href;
	var brothers = ["leo", "raph", "don", "mike"];
	var turtleOptions = [["team", "All four turtles"], ["leo", "Leonardo"], ["raph", "Raphael"], ["don", "Donatello"], ["mike", "Michelangelo"], ["none", "Scenery only"]];
	var stages = [
		{ id: "tmntrooftop", art: "roof", name: "TMNT Rooftop Patrol", description: "The turtles cross rainy Manhattan rooftops, leap over steam vents and face the Foot Clan.", floor: 132, pace: 108, ambient: 13.8, offset: 0, focus: 5.15, ledge: 4.45,
			events: [["foot", 1.0], ["vent", 2.25], ["star", 3.85], ["ambush", 5.15], ["foot", 5.78], ["vent", 6.95], ["star", 8.5], ["foot", 9.55]] },
		{ id: "tmntsewer", art: "sewer", name: "TMNT Sewer Run", description: "Fight past snapping Mousers and face Bebop at the sewer exit.", floor: 144, pace: 100, ambient: 12.6, offset: 2, focus: 8.75, ledge: 4.32,
			events: [["mouser", 1.05], ["bite", 2.4], ["vent", 3.65], ["mouser", 4.95], ["mouser", 5.59], ["vent", 6.84], ["bebop", 8.75]] },
		{ id: "tmntdam", art: "dam", name: "TMNT Dam Dive", description: "A turtle swims through electric seaweed to disarm the dam's blinking charges.", pace: 82, ambient: 10.8, offset: 1, focus: 6.3,
			events: [["weed", 1.25], ["lower", 2.65], ["lowgate", 4.6], ["weed", 6.3], ["lowgate", 7.65], ["upper", 9.2]] }
	];
	var mission = { id: "tmnt", name: "TMNT Manhattan Mission", description: "The Teenage Mutant Ninja Turtles cross Manhattan rooftops, battle Bebop in the sewers and disarm the dam in one self-playing NES adventure." };
	var map = { id: "tmntvan", art: "map", name: "TMNT Turtle Van Overworld", description: "Follow the Turtle Van around an overhead map of New York as it picks up the Teenage Mutant Ninja Turtles at manholes." };
	var LAP = 11.5, HATCH = 10.36;
	function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
	function mod(x, n) { return (x % n + n) % n; }
	function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
	function arc(t, middle, half, height) {
		var u = (t - middle) / half;
		return Math.max(0, 1 - u * u) * height;
	}
	function rect(g, color, x, y, w, h) {
		g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h);
	}
	var images = {};
	function load(name) {
		if (!images[name]) {
			var im = new Image();
			im.src = base + name + ".png" + (name === "team" ? "?v=5" : name === "map" ? "" : "?v=2");
			images[name] = im;
		}
		return images[name];
	}
	function ready(im) { return im && im.complete && im.naturalWidth > 0; }

	// These small sprites sit on the same pixel grid as the turtles and tile maps.
	var inks = { k: "#080817", p: "#633898", l: "#b77acf", h: "#eac990", w: "#e7e5de", s: "#688797", d: "#35435a", r: "#e35051", o: "#f18b3d", y: "#ffcf69" };
	function pixelSprite(rows) {
		var cv = document.createElement("canvas");
		cv.width = Math.max.apply(null, rows.map(function (row) { return row.length; }));
		cv.height = rows.length;
		var g = cv.getContext("2d");
		rows.forEach(function (row, y) {
			for (var x = 0; x < row.length; x++) {
				var ink = inks[row.charAt(x)];
				if (ink) { rect(g, ink, x, y, 1, 1); }
			}
		});
		return cv;
	}
	var props;
	function equipment() {
		if (props) { return props; }
		var hood = ["......kkkkk.....", ".....kllpppk....", "....kpppppppk...", "....khhkhhppk...", ".....kpppppk....", "......kpppk.....", "...kkklppppkk...", "..kplplpplpppk..", ".kpllpkppkllppk.", "khhpk.kpppkllpk.", "khhk.kppppkhhk..", ".kk..ksssskkhk..", "....kppppppkk..."];
		var jaw = [".....kkkkkkkk....", "...kkwwwwwwssk...", ".kkwwwwwrrwwwsk..", "kwwwwssskksssssk.", ".kkkkksswwwwwssk.", "..kwkwkkkkksssdk.", "...kk...kwkssdk..", ".....kkkssssk....", "....kwwssddk.....", ".....kdsssk......"];
		// Bebop faces left. The crest, visor, tusks and torn vest define his silhouette.
		var bebop = ["..............p.l.........","............plplp.........","..........kpllplpkk.......",".........kplppppkhhk......",
			"........khhhhhhhhok.......",".......kppppwwwpphk.......","......khppkkppkkhhk.......","....kkhhhhhhohhhhhk.......",
			"..kkohhhhhhhoohhhk........",".khkkhhhhhwwhoohk.........",".khkkhhhhhwkwoohkk........","..kkkkhhhhwkoohhrkk.......",
			".....kkoooohhhhrhhrkk.....","......kkrrhhssrhhhhhkk....",".....khkrrrssrrhhhoohhk...","....khhkrrohrrrhhhooohk...",
			"...khhokrroohrrhhkhoohhk..","..ksoohkrrhhhrrhhhkoohhk..","..kwwwkkrrhhrrrhkkkssssk..","..kdddkkrroorrrrk.kswwsk..",
			".khhhhkkrrhrrrrrk.kddddk..",".khhok.krrsssrrrk.khohhk..","..kkk..kkddwsddkk..khhhk..",".......kssdddddsk...kkk..."];
		props = {
			foot: [
				pixelSprite(hood.concat(["....kppkklppk...", "...kpppk..kppk..", "..kpppk...kllk..", "..kppk.....kpk..", ".kppk.....kppk..", "ksssk.....ksssk."])),
				pixelSprite(hood.concat(["....klpppppk....", "....kllppkpk....", ".....kppkkppk...", ".....kppk.kppk..", "....kppk..kpk...", "...ksssk.kssk..."]))
			],
			mouser: [
				pixelSprite(jaw.concat(["....kssk.ksk.....", "...kssk...ksk....", ".kssssk..ksssk..."])),
				pixelSprite(jaw.concat([".....ksskksk.....", "......ksskssk....", "....ksssk.ksssk.."]))
			],
			bebop: [
				pixelSprite(bebop.concat(["......ksdddksdddk.......",".....ksdddk..kdddk......","....ksdddk...ksdddk.....","....kdddk.....kdddk.....","...krwwrk.....krwwrk....","..krrrrrk.....krrrrk....",".kwwwwwsk....kwwwwsk...."])),
				pixelSprite(bebop.concat([".......ksdddsddk........",".......ksdddkkddk.......","........ksddksdddk......","........kddk..kddk......",".......krwrk..krwrk.....","......krrrrk..krrrk.....",".....kwwwwsk.kwwwsk....."]))
			],
			pizza: pixelSprite([".kkkkkkkkk", "kooooooook", ".kyyryyyk.", ".kyyyrrk..", "..kryyk...", "..kyyk....", "...kk....."])
		};
		return props;
	}
	function burst(g, x, y, age, cold) {
		if (age < 0 || age > 0.48) { return; }
		var steps = Math.floor(age * 20);
		for (var i = 0; i < 8; i++) {
			var angle = i * Math.PI / 4, r = 3 + steps * (i % 2 ? 1.2 : 2);
			rect(g, cold ? (i % 2 ? "#9bd2cc" : "#52aacf") : (i % 2 ? "#ffcd71" : "#ee8653"), x + Math.cos(angle) * r, y + Math.sin(angle) * r + steps * steps * 0.05, steps < 5 ? 3 : 1, 2);
		}
	}
	// The character stops briefly for a hit or a switch. Deriving travel from the same
	// clock as contact keeps weapons, devices and feet in sync after a slow frame.
	// Frame 3 is contact. Each boss sequence pairs a swing start with a sprite stance:
	// standing, low, airborne, or backhand. Reach is in art pixels from the planted turtle.
	var weapons = [
		{ reach: 39, frames: [0,.05,.10,.15,.20,.25], combo: [[0,0],[.50,1]], knock: 19, lift: 8 },
		{ reach: 26, frames: [0,.035,.072,.105,.16,.22], combo: [[0,0],[.24,3],[.48,1]], knock: 13, lift: 4 },
		{ reach: 46, frames: [0,.055,.12,.18,.23,.27], combo: [[0,3],[.48,1]], knock: 25, lift: 12 },
		{ reach: 36, frames: [0,.04,.095,.145,.19,.246], combo: [[0,0],[.245,3],[.50,1]], knock: 18, lift: 10 }
	];
	var SWING = .30;
	var BITE_PEAK = .025, BITE_LUNGE = 23;
	var encounters = {
		vent: { pause: 0, contact: 0, points: 100 },
		foot: { pause: SWING, approach: 28, points: 200 },
		star: { pause: SWING, approach: 28, points: 200 },
		ambush: { pause: SWING, approach: 28, points: 200 },
		mouser: { pause: SWING, approach: 37, points: 200 },
		bite: { pause: SWING, approach: 37, points: 200 },
		bebop: { pause: .80, approach: 54, points: 800 },
		weed: { pause: 0, contact: 0, points: 0 },
		lowgate: { pause: 0, contact: 0, points: 0 },
		lower: { pause: .66, contact: .48, points: 500 },
		upper: { pause: .66, contact: .48, points: 500 }
	};
	var returnPatrol = [
		Object.assign({}, stages[0], { ledge: 5.0, focus: 5.58,
			events: [["ambush", 1.0], ["foot", 1.66], ["star", 3.10], ["vent", 4.36], ["foot", 5.58], ["ambush", 6.21], ["star", 7.65], ["vent", 9.20]] }),
		Object.assign({}, stages[1], { ledge: 1.62, focus: 8.8,
			events: [["vent", 1.10], ["mouser", 2.25], ["bite", 2.90], ["mouser", 4.50], ["vent", 5.68], ["mouser", 7.05], ["bebop", 8.80]] }),
		Object.assign({}, stages[2], { focus: 5.75,
			events: [["lowgate", 1.18], ["upper", 2.65], ["weed", 4.55], ["lowgate", 5.75], ["weed", 7.50], ["lower", 9.16]] })
	];
	function travel(stage, t) {
		var moving = t;
		stage.events.forEach(function (e) { moving -= clamp(t - e[1], 0, encounters[e[0]].pause); });
		return moving * stage.pace;
	}
	function measureStage(stage) {
		stage.eventX = stage.events.map(function (event) { return travel(stage, event[1]); });
		stage.focusX = travel(stage, stage.focus);
		stage.ledgeX = stage.ledge ? travel(stage, stage.ledge) : 0;
		stage.hatchX = travel(stage, HATCH);
		stage.length = travel(stage, LAP);
		return stage;
	}
	stages.concat(returnPatrol).forEach(function (stage) {
		measureStage(stage);
		if (!stage.floor) { return; }
		stage.byWeapon = weapons.map(function (weapon) {
			var events = stage.events.map(function (event) {
				var foe = encounters[event[0]];
				if (!foe.approach) { return event; }
				// The encounter marker is 13 pixels short of the foe's leading edge.
				// Plant early enough to finish the wind-up as the foe enters this weapon's reach.
				var lead = (weapon.reach - 13) / (stage.pace + foe.approach);
				return [event[0], event[1] - lead - weapon.frames[3]];
			});
			return measureStage(Object.assign({}, stage, { events: events }));
		});
	});
	function backdrop(g, im, width, y, h, camera, mirror, frameY) {
		var period = im.naturalWidth, first = Math.floor(camera / period);
		var srcY = y + (frameY || 0);
		var at = -Math.floor(mod(camera, period));
		for (var i = first; at < width; i++, at += period) {
			if (mirror && mod(i, 2)) {
				g.save(); g.translate(at + period, 0); g.scale(-1, 1);
				g.drawImage(im, 0, srcY, period, h, 0, y, period, h); g.restore();
			} else { g.drawImage(im, 0, srcY, period, h, at, y, period, h); }
		}
	}
	// The runner and encounters occupy the same world. Let the runner cross the screen
	// at the entrance, hold on the fight, then stop the camera ahead of the exit.
	function tracking(width, stage, distance, end, hatchExit) {
		var start = Math.min(20, width * .15), hold = Math.min(width * .14, 48);
		var toFight = distance - stage.focusX;
		var lead = clamp(Math.min(hold + toFight, hold - toFight * .5), 0, hold);
		var pan = Math.max(0, start + end - (hatchExit ? width * .7 : width + 30));
		var camera = clamp(start + distance - width * .38 - lead, 0, pan);
		return { runner: start + distance - camera, camera: camera, pan: pan };
	}
	function turtle(g, im, row, pose, x, foot) {
		var cw = 64, ch = 44;
		g.drawImage(im, pose * cw, row * ch, cw, ch, Math.round(x) - 26, Math.round(foot) - 40, cw, ch);
	}
	function strike(g, im, row, stance, age, x, foot) {
		// Six frames per swing: ready, coil, swing, contact, follow-through, recover.
		var times = weapons[row].frames, frame = 0;
		while (frame < 5 && age >= times[frame + 1]) { frame++; }
		g.drawImage(im, (stance * 6 + frame) * 96, 176 + row * 72, 96, 72,
			Math.round(x) - 34, Math.round(foot) - 63, 96, 72);
	}
	function skyRain(g, w, t, ground) {
		var n = Math.ceil(w / 5);
		for (var i = 0; i < n; i++) {
			var y = mod(i * 53 + t * (64 + i % 4 * 7), 177);
			var x = mod(i * 79 - t * (19 + i % 3 * 3), w + 8) - 4;
			if (y < ground) {
				rect(g, i % 4 ? "#283b6c" : "#5863a4", x, y, 1, 2);
				rect(g, i % 4 ? "#283b6c" : "#5863a4", x - 1, y + 2, 1, 2);
			} else if (y < ground + 4) { rect(g, "#6671a4", x - 1, ground, 3, 1); }
		}
	}
	function water(g, w, t, cam, floor) {
		for (var i = 0; i < Math.ceil(w / 8); i++) {
			var x = mod(i * 59 - cam - Math.floor(t * 5), w + 8) - 4;
			var y = 171 + (i * 7) % 9;
			rect(g, i % 3 ? "#177369" : "#6fc1a1", x, y, 2 + (i + Math.floor(t * 3)) % 4, 1);
		}
		// A leak in a repeat of the overhead pipe, with a little splash on the walkway.
		for (var j = 0; j < 3; j++) {
			var dx = mod(38 + j * 107 - cam * .82, 320);
			for (var xx = dx - 320; xx < w; xx += 320) {
				var drop = mod(t * .76 + j * .37, 1);
				if (drop < .76) { rect(g, "#4f9cba", xx, 32 + Math.pow(drop / .76, 2) * (floor - 35), 1, 3); }
				else if (drop < .88) { rect(g, "#6fc1a1", xx - 2, floor - 2, 1, 1); rect(g, "#6fc1a1", xx + 2, floor - 2, 1, 1); }
			}
		}
	}
	function grate(g, x, y, t, sewer) {
		rect(g, "#090e20", x - 7, y - 11, 15, 11);
		rect(g, sewer ? "#25817d" : "#596a92", x - 6, y - 10, 13, 9);
		rect(g, sewer ? "#75b8a4" : "#a1a5be", x - 8, y - 12, 17, 2);
		for (var i = -4; i < 6; i += 3) { rect(g, "#182638", x + i, y - 8, 1, 6); }
		for (var j = 0; j < 3; j++) {
			var f = mod(t + j / 3, 1);
			var sx = x + Math.round(Math.sin(f * 6 + j) * 2);
			rect(g, f < .5 ? "#8999ad" : "#55657f", sx, y - 14 - f * 11, f < .6 ? 3 : 2, 1);
		}
	}
	function biteReaches(row) {
		var weapon = weapons[row];
		var jaw = weapon.reach + (weapon.frames[3] - BITE_PEAK) * encounters.bite.approach - BITE_LUNGE;
		return jaw <= 10; // front of the turtle's guard
	}
	function landEvent(g, which, age, x, floor, t, sewer, sprites, ledgeX, ledgeWidth, row) {
		if (which === "vent") {
			grate(g, x, floor, t, sewer);
			if (age < 0) { g.drawImage(sprites.pizza, Math.round(x) - 4, floor - 46 + Math.round(Math.sin(t * 5))); }
			else { burst(g, x, floor - 42, age, false); }
			return;
		}
		var weapon = weapons[row], reach = weapon.reach, hit = weapon.frames[3], contactX = x + reach;
		if (which === "bebop") {
			var combo = weapon.combo, last = combo.length - 1;
			var stagger = clamp((age - combo[last][0] - hit) / .36, 0, 1);
			var rush = clamp(hit - age, 0, 1.2);
			var flinch = 0;
			for (var i = 0; i < last; i++) {
				var recoilTime = Math.min(.12, (combo[i + 1][0] - combo[i][0]) * .45);
				flinch += arc(age, combo[i][0] + hit + recoilTime, recoilTime, weapon.knock * .6);
			}
			if (stagger < 1) {
				var frame = sprites.bebop[Math.floor(encounters.bebop.approach * rush * rush / 7) % 2];
				var bossX = contactX - 4 + encounters.bebop.approach * rush * rush + flinch + stagger * (13 + weapon.knock);
				g.save();
				g.translate(Math.round(bossX + 13), Math.round(floor - weapon.lift * 6 * stagger * (1 - stagger)));
				if (row !== 0) { g.rotate(flinch * .013 + stagger * weapon.lift * .058); }
				g.drawImage(frame, -13, -frame.height);
				g.restore();
			}
			for (var j = 0; j <= last; j++) {
				if (j === last || age < combo[j + 1][0] + hit) {
					burst(g, contactX, floor - (combo[j][1] === 1 ? 10 : 20), age - combo[j][0] - hit, false);
				}
			}
			return;
		}
		var mouse = which === "mouser" || which === "bite";
		var approach = clamp(hit - age, 0, 2.8) * encounters[which].approach;
		var foeX = contactX + 7 + approach;
		var lunge = which === "bite" ? arc(age, BITE_PEAK, Math.min(.11, hit - BITE_PEAK), BITE_LUNGE) : 0;
		var offset = foeX - lunge - ledgeX;
		if (offset >= 0 && offset < ledgeWidth) { floor -= 16; }
		else if (ledgeWidth && offset >= ledgeWidth && offset < ledgeWidth + 15) {
			var hop = 1 - (offset - ledgeWidth) / 15;
			floor -= 16 * hop + 24 * hop * (1 - hop);
		}
		var flight = age + .98 + (reach - 13 + hit * encounters.star.approach) / 160;
		if (which === "star" && flight > 0 && age < -.08) {
			var star = foeX - 2 - 160 * flight, sy = floor - 12;
			rect(g, "#b8d5dc", star - 3, sy, 7, 1);
			rect(g, "#e8e8d5", star, sy - 3 + Math.floor(t * 18) % 2, 1, 5);
		}
		var hitAge = age - hit;
		var hopIn = which === "ambush" ? arc(age, hit - .12, .36, 23) : 0;
		if (hitAge < .23) {
			var stride = Math.floor(approach / (mouse ? 5 : 8)) % 2;
			var im = (mouse ? sprites.mouser : sprites.foot)[stride];
			var w = im.width + (mouse ? 0 : 4), h = im.height + (mouse ? 0 : 6);
			var knock = clamp(hitAge / .23, 0, 1);
			g.save();
			g.translate(Math.round(foeX - lunge + weapon.knock * knock), Math.round(floor - h / 2 - lunge * .85 - hopIn - weapon.lift * knock));
			if (knock) { g.rotate(knock * .9); }
			g.drawImage(im, -Math.round(w / 2), -Math.round(h / 2), w, h);
			g.restore();
		}
		burst(g, contactX, floor - (mouse ? 10 : 20) - (which === "ambush" ? 18 : 0), hitAge, mouse);
	}
	function hatch(g, x, floor, t, roof) {
		x = Math.round(x);
		var lift = ease((t - HATCH + .32) / .30);
		rect(g, "#180f1b", x - 11, floor - 1, 23, 14);
		rect(g, "#526361", x - 8, floor + 1, 2, 12); rect(g, "#526361", x + 6, floor + 1, 2, 12);
		for (var y = 3; y < 13; y += 5) { rect(g, "#799491", x - 6, floor + y, 12, 1); }
		var lid = Math.max(3, Math.round(23 * (1 - lift)));
		rect(g, roof ? "#74505a" : "#426467", x - 12, floor - 3 - lift * 7, lid, 3 + lift * 7);
		rect(g, roof ? "#cb9080" : "#8ec8bb", x - 12, floor - 3 - lift * 7, lid, 1);
	}
	function patrol(g, stage, W, total, cam, t, dist, X, hero, row, actors, touring, im, rain) {
		var floor = stage.floor, roof = stage.art === "roof";
		// The sheet has a 48-pixel stride sampled every two pixels of ground travel.
		var pose = 11 + Math.floor(dist / 2) % 24, jump = 0, turn = 0, recoil = 0;
		var swing = -1, stance = 0, weapon = weapons[row], hit = weapon.frames[3];
		var sprites = equipment();
		var ledgeAt = stage.ledgeX, ledgeWidth = touring ? 144 : 0, rise = 0;
		var ledgeX = Math.round(actors ? X + ledgeAt - dist : ledgeAt - cam);
		if (touring) {
			for (var bx = 0; bx < ledgeWidth; bx += 16) {
				g.drawImage(im, bx, floor, 16, 16, ledgeX + bx, floor - 16, 16, 16);
			}
			// Take off before the lip, land on top, then spring clear of the far edge.
			var along = dist - ledgeAt;
			if (along >= 0 && along < ledgeWidth) { rise = 16; }
			if (along > -20 && along < 13) {
				var up = (along + 20) / 33;
				rise = 16 * up + 60 * up * (1 - up);
				pose = 2;
			} else if (along >= ledgeWidth - 5 && along < ledgeWidth + 27) {
				var down = (along - ledgeWidth + 5) / 32;
				rise = 16 * (1 - down) + 46 * down * (1 - down);
				pose = 2;
			}
		}
		// Include the neighboring rooms at the edge of a wide source.
		for (var room = touring ? 0 : -1; room <= (touring ? 0 : 1); room++) {
			stage.events.forEach(function (e, index) {
				var age = t - room * LAP - e[1], kind = e[0];
				var x = X + room * stage.length + stage.eventX[index] - dist;
				if (actors && x > -68 && x < W + 102) { landEvent(g, kind, age, x, floor, total, !roof, sprites, ledgeX, ledgeWidth, row); }
				if (room !== 0) { return; }
				if (kind === "vent") {
					jump = Math.max(jump, arc(age, 0, .41, 34));
					if (Math.abs(age) < .34) { turn = ease((age + .34) / .68) * Math.PI * 2; }
				}
				if (kind === "star") { jump = Math.max(jump, arc(age, -.50, .33, 29)); }
				if (kind === "ambush") { jump = Math.max(jump, arc(age, hit - .015, .34, 18)); }
				if (kind === "bite" && biteReaches(row)) {
					var flinch = Math.min(.055, (hit - BITE_PEAK) / 2);
					recoil = arc(age, BITE_PEAK + flinch, flinch, 4);
				}
				if (encounters[kind].approach && age >= 0 && age < encounters[kind].pause) {
					swing = age;
					stance = kind === "ambush" ? 2 : kind === "mouser" || kind === "bite" ? 1 : 0;
					if (kind === "star" && row !== 0) { stance = 3; }
					if (kind === "bebop") {
						for (var n = 0; n < weapon.combo.length && age >= weapon.combo[n][0]; n++) {
							swing = age - weapon.combo[n][0]; stance = weapon.combo[n][1];
						}
					}
					pose = 7; // guard between swings
				}
			});
		}
		if (touring && actors) { hatch(g, X + stage.hatchX - dist, floor, t, roof); }
		if (actors) {
			if (touring && t >= HATCH) {
				g.save(); g.beginPath(); g.rect(0, 0, W, floor + 3); g.clip();
				turtle(g, hero, row, 9 + Math.floor((t - HATCH) * 9) % 2, X, floor + (t - HATCH) * 46);
				g.restore();
			} else {
				var shadow = Math.round(9 - jump / 7);
				rect(g, roof ? "#22213a" : "#583321", X - shadow, floor - (touring && along >= 0 && along < ledgeWidth ? 16 : 0), shadow * 2, 1);
				g.save(); g.translate(Math.round(X - recoil), Math.round(floor - rise - jump - recoil - 18));
				if (turn) { g.rotate(Math.round(turn / (Math.PI / 4)) * Math.PI / 4); }
				if (swing >= 0 && swing < SWING) { strike(g, hero, row, stance, swing, 0, 18); }
				else { turtle(g, hero, row, jump > 1 ? 2 : pose, 0, 18); }
				g.restore();
			}
		}
		if (!roof) { water(g, W, total, cam, floor); } else if (rain) { skyRain(g, W, total, floor); }
	}
	function bubble(g, x, y, large) {
		if (large) {
			rect(g, "#2c82a3", x - 1, y, 1, 2); rect(g, "#2c82a3", x + 2, y, 1, 2);
			rect(g, "#93cdce", x, y - 1, 2, 1); rect(g, "#2959ab", x, y + 2, 2, 1);
		} else { rect(g, "#4d9bb4", x, y, 1, 2); }
	}
	function charge(g, x, y, age, t, hanging) {
		var armed = age < encounters.lower.contact, lamp = armed ? (Math.floor(t * 4) % 2 ? "#ff715d" : "#9d3348") : "#89d87a";
		var top = hanging ? 0 : y + 7, height = hanging ? y : 180 - top;
		rect(g, "#242946", x + 1, top, 2, height);
		rect(g, "#465575", x + 3, top, 1, height);
		if (!armed) { burst(g, x, y, age - encounters.lower.contact, true); }
		rect(g, "#080916", x - 6, y - 7, 15, 14);
		rect(g, "#63718a", x - 5, y - 6, 13, 12);
		rect(g, "#323958", x - 4, y - 4, 11, 9);
		rect(g, "#101a32", x - 3, y - 3, 6, 5);
		rect(g, lamp, x - 2, y - 2, 4, 2);
		rect(g, "#101a32", x - 6, y - 5, 3, 6);
		rect(g, "#f2b866", x - 6, y - (armed ? 4 : 1), 3, 2);
		rect(g, "#bf995c", x + 4, y - 2, 1, 4);
		rect(g, "#242c46", x - 3, y + 5, 9, 1);
		if (armed && age > 0) { rect(g, "#a8d8c4", x - 4, y + 3, 1 + Math.floor(7 * age / encounters.lower.contact), 1); }
	}
	// Root the fronds in the bottom rock. Tips and current move on the cartridge's
	// coarse animation cadence, independently of the diver and the bubble trail.
	function kelp(g, x, t, electrified) {
		var frame = Math.floor(t * 4);
		for (var k = 0; k < 3; k++) {
			var old = 0, len = 21 + k * 7;
			for (var j = 0; j < len; j++) {
				var tip = Math.round(Math.sin(j * .38 + frame * .45 + k) * (1.1 + j * .038));
				rect(g, j % 5 === 2 && electrified ? "#f588bb" : k % 2 ? "#ce3d86" : "#842565", x + k * 4 + Math.min(tip, old), 157 - j, 2 + Math.abs(old - tip), 1);
				old = tip;
			}
		}
		if (electrified && frame % 6 < 2) {
			for (var i = 0; i < 11; i++) { rect(g, "#9fbec6", x + i, 127 - Math.abs((i + frame) % 5 - 2), 1, 1); }
		}
	}
	function currentGate(g, x, t, opening) {
		var phase = Math.floor(t * 7);
		[32, 145].forEach(function (end, i) {
			rect(g, "#143a57", x - 4, end - 3, 8, 6);
			rect(g, "#a0d9ce", x - 3, end - 2, 6, 2);
			var length = Math.abs(end - opening) - 16;
			for (var j = 0; j < length; j += 2) {
				var xx = x + Math.abs((j + phase) % 10 - 5) - 2;
				rect(g, phase % 3 ? "#91cad1" : "#5397c7", xx, end + (i ? -j : j), 2, 2);
			}
		});
	}
	function dive(g, stage, W, total, cam, t, dist, X, hero, row, actors, touring) {
		var mid = 83 + Math.sin(dist / 29) * 6, working = false;
		for (var i = 0; i < Math.ceil(W / 17); i++) {
			var by = mod(i * 47 - total * (5 + i % 5), 177);
			var bx = mod(i * 87 - cam * .79 + Math.sin(by / 9 + i) * 2, W + 6) - 3;
			bubble(g, bx, by, i % 4 === 0);
		}
		if (!actors) {
			for (var kx = -mod(cam, 164); kx < W; kx += 164) { kelp(g, kx, total, true); }
			return;
		}
		for (var room = touring ? 0 : -1; room <= (touring ? 0 : 1); room++) {
			stage.events.forEach(function (e, index) {
				var age = t - e[1] - room * LAP;
				var x = X + room * stage.length + stage.eventX[index] - dist;
				if (e[0] === "weed" || e[0] === "lowgate") {
					var opening = e[0] === "lowgate" ? 104 : 66;
					if (x > -16 && x < W + 8) { kelp(g, x - 4, total, true); currentGate(g, x, total, opening); }
					if (room === 0) { mid += (opening - mid) * ease((.75 - Math.abs(age)) / .49); }
					return;
				}
				var hanging = e[0] === "upper", y = hanging ? 62 : 104;
				// The extended hand is 20 pixels ahead of the swimmer. It meets the near switch at x + 26 - 6.
				if (x > -42 && x < W + 18) { charge(g, x + 26, y, age, total, hanging); }
				if (room === 0 && actors) {
					var reach = ease((age + .72) / .72) * (1 - ease((age - .65) / .60));
					mid += (y - mid) * reach;
					if (age >= 0 && age < encounters[e[0]].pause) { working = true; }
				}
			});
		}
		var frame = working ? 4 : 4 + Math.floor(dist / 15) % 2;
		turtle(g, hero, row, frame, X, mid + 7);
		for (var j = 0; j < 4; j++) {
			var age = mod(total * .75 + j * .25, 1);
			bubble(g, X + 10 - age * (working ? 5 : 30), mid - 3 - age * 19, j === 1);
		}
	}
	// Coordinates are the centerlines and manhole stops on the overworld tile map.
	var route = [[45,49], [103,49,1], [160,49], [160,115], [222,115,1], [275,115], [275,49], [160,49], [160,115], [90,115,1], [45,115], [45,49]];
	var roads = [], driveTime = 0;
	for (var r = 1; r < route.length; r++) {
		var from = route[r-1], to = route[r], dx = to[0] - from[0], dy = to[1] - from[1];
		var seconds = (Math.abs(dx) + Math.abs(dy)) / 19;
		var road = { x: from[0], y: from[1], dx: dx, dy: dy, start: driveTime, drive: seconds, stop: to[2] ? 2.2 : .16 };
		driveTime += seconds + road.stop; roads.push(road);
	}
	function van(g, x, y, dx, dy, parked) {
		g.save(); g.translate(Math.round(x), Math.round(y));
		if (dy) { g.rotate(dy > 0 ? Math.PI / 2 : -Math.PI / 2); } else if (dx < 0) { g.scale(-1, 1); }
		rect(g, "#151d22", -11, -5, 20, 10); rect(g, "#151d22", 9, -4, 2, 8);
		rect(g, "#111820", -7, -6, 4, 12); rect(g, "#111820", 4, -6, 4, 12);
		rect(g, "#dda33d", -10, -4, 19, 8); rect(g, "#f3ca61", 6, -3, 4, 6);
		rect(g, "#4c6336", -8, -4, 10, 8); rect(g, "#8eaa46", -7, -3, 8, 6);
		rect(g, "#586d32", -6, 0, 5, 1); rect(g, "#586d32", -3, -2, 1, 2);
		rect(g, "#586d32", -5, 1, 1, 2); rect(g, "#bac265", -7, -3, 5, 1);
		rect(g, "#203744", 2, -4, 3, 8); rect(g, "#5995aa", 3, -3, 2, 6);
		rect(g, "#b2dbd1", 3, -3, 1, 3); rect(g, "#bc4e3a", -9, 4, 16, 1);
		rect(g, "#b84332", -10, -4, 2, 8); rect(g, "#f7844b", -10, -4, 1, 6);
		rect(g, "#fff0ac", 9, -3, 1, 2); rect(g, "#fff0ac", 9, 2, 1, 2);
		rect(g, parked ? "#ff6b49" : "#853934", -11, 2, 1, 2);
		g.restore();
	}
	function overworld(g, im, W, t, traffic) {
		var lap = mod(t, driveTime), seg = roads[0];
		for (var i = 1; i < roads.length && roads[i].start <= lap; i++) { seg = roads[i]; }
		var u = clamp((lap - seg.start) / seg.drive, 0, 1), idle = lap - seg.start - seg.drive;
		var x = seg.x + seg.dx * u, y = seg.y + seg.dy * u;
		var zoom = 1.35;
		W /= zoom;
		g.save(); g.scale(zoom, zoom);
		g.translate(0, -Math.round(clamp(y - 90 / zoom, 0, 180 - 180 / zoom)));
		var camera = clamp(x - W / 2, 0, Math.max(0, 320 - W));
		if (W > 320) { camera = (320 - W) / 2; }
		backdrop(g, im, W, 0, 180, camera, true);
		g.save(); g.translate(-Math.round(camera), 0);
		route.forEach(function (stop, index) {
			if (!stop[2]) { return; }
			var xx = stop[0], yy = stop[1] + 7;
			rect(g, "#2a343b", xx - 3, yy - 1, 7, 2);
			rect(g, "#71858e", xx - 2, yy - 1, 5, 1);
			if (idle > 0 && seg.stop > 1 && x === xx && y === stop[1]) {
				var f = clamp(idle / seg.stop, 0, 1);
				rect(g, "#17202c", xx - 2, yy, 5, 2);
				rect(g, "#71858e", xx, yy + 2, 5, 1);
				if (f < .8) {
					var headY = yy - Math.round(4 * ease(f / .23) + 4 * ease((f - .32) / .42));
					var band = ["#7393ec", "#d95648", "#ab6ebd", "#ea8d3c"][(index + Math.floor(t / driveTime)) % 4];
					rect(g, "#233325", xx - 2, headY, 5, 5);
					rect(g, "#79a949", xx - 1, headY, 4, 3); rect(g, band, xx - 1, headY + 1, 4, 1);
				}
			}
		});
		if (traffic) {
			// The Foot soldier stays on the sidewalk beside the park.
			var robotX = 265, robotY = 60 + (1 - Math.cos(t * .41)) * 21;
			rect(g, "#171523", robotX - 3, robotY - 4, 6, 8);
			rect(g, "#8b5ca2", robotX - 2, robotY - 3, 4, 5);
			rect(g, "#d99c75", robotX - 1, robotY - 2, 3, 1);
			rect(g, "#412e58", robotX + Math.floor(t * 4) % 2 - 2, robotY + 2, 3, 2);
		}
		van(g, x, y, seg.dx, seg.dy, idle >= 0);
		g.restore();
		g.restore();
	}
	// Contact, scoring and the HUD all use the same stage clock as the sprites.
	function scoreRoom(run, stage, row, t) {
		while (run.event < stage.events.length) {
			var e = stage.events[run.event], kind = e[0], age = t - e[1];
			var charge = kind === "upper" || kind === "lower";
			if (kind === "bite" && age >= BITE_PEAK && !run.grazed && biteReaches(row)) {
				run.health[row] = Math.max(1, run.health[row] - 2);
				run.grazed = true;
			}
			var contact = encounters[kind].contact;
			if (encounters[kind].approach) {
				var weapon = weapons[row];
				contact = weapon.frames[3];
				if (kind === "bebop") { contact += weapon.combo[weapon.combo.length - 1][0]; }
			}
			if (age < contact) { break; }
			run.event++;
			if (kind === "vent") { run.health[row] = Math.min(8, run.health[row] + 2); }
			if (charge) { run.charges++; }
			run.score += encounters[kind].points;
		}
		if (!run.cleared && t >= LAP - .4 && run.event === stage.events.length) {
			run.cleared = true; run.score += 1000;
		}
		run.high = Math.max(run.high, run.score);
	}
	var letters = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-.!/";
	function print(g, sheet, text, x, y) {
		for (var i = 0; i < text.length; i++) {
			var k = letters.indexOf(text.charAt(i));
			if (k >= 0) { g.drawImage(sheet, k * 6, 0, 5, 7, x + i * 6, y, 5, 7); }
		}
	}
	function hud(g, sheet, width, y, run, area, row) {
		var compact = width < 200, tiny = width < 110;
		rect(g, "#050508", 0, y, Math.ceil(width), 25);
		var left = compact ? 3 : Math.round((width - 205) / 2);
		var points = ("000000" + run.score).slice(-6), high = ("000000" + run.high).slice(-6);
		var narrow = width < 149;
		print(g, sheet, (tiny ? "" : "PTS.") + points, left, y + (narrow ? 1 : 3));
		print(g, sheet, (tiny ? "" : "HI  ") + high, left, y + (narrow ? 9 : 14));
		var hp = left + (tiny ? 38 : 65), step = compact ? 3 : 5;
		for (var i = 0; i < 8; i++) {
			rect(g, i < run.health[row] ? "#c53c23" : "#b3a9a4", hp + i * step, y + 4, step - 1, 5);
			if (i >= run.health[row]) { rect(g, "#050508", hp + i * step + 1, y + 5, Math.max(1, step - 3), 3); }
		}
		var name = ["LEO","RAPH","DON","MIKE"][row];
		if (!narrow) { print(g, sheet, name, hp, y + 14); }
		var icon = hp + 8 * step + 3;
		g.drawImage(sheet, row * 16, 9, 15, 15, icon, y + 4, 15, 15);
		var areaX = icon + 20;
		var label = run.cleared ? "CLEAR" : ["ROOFTOPS", "SEWERS", "DAM " + run.charges + "/2"][area];
		if (narrow) {
			print(g, sheet, "1-" + (area + 1) + " " + label + " " + name, left, y + 17);
		} else if (areaX + 17 <= width) {
			print(g, sheet, compact ? "1-" + (area + 1) : "AREA 1-" + (area + 1), areaX, y + 3);
			if (areaX + label.length * 6 <= width) { print(g, sheet, label, areaX, y + 14); }
		}
	}
	function drawScene(def, host, c) {
		var sc = K.scene(host, { artPixel: 6, pixelated: true, fps: 30, fixedGrid: true, paced: true, maxDelta: 0.16 });
		var touring = def === mission, isMap = def === map, actors = !isMap && c.turtle !== "none";
		var levels = touring ? stages : [def], area = 0, visit = 0;
		var backgrounds = levels.map(function (stage) { return load(stage.art); });
		var hero = actors ? load("team") : null, elapsed = actors ? .36 : 2.7;
		var duration = actors ? LAP : 24;
		var panel = touring && actors && c.hud ? load("hud") : null;
		if (touring) {
			// One backing pixel per art pixel avoids dropping strokes from the 5x7 score font.
			sc.onresize = function () {
				var zoom = Math.max(sc.hostH / (180 + (panel ? 25 : 0)), sc.hostW / 450);
				sc.cv.width = Math.ceil(sc.hostW / zoom); sc.cv.height = Math.round(sc.hostH / zoom) || 1;
				sc.cv.style.width = "100%"; sc.cv.style.height = "100%";
			};
			sc.onresize();
		}
		var run = { event: 0, charges: 0, score: 0, high: 0, health: [8,8,8,8], cleared: false, grazed: false };
		var screen = c.tv ? K.crt(host, sc.cv, c.tv) : null;
		if (screen) { SSO.onCleanup(host, screen.stop); }
		else if (c.tv) {
			var scan = document.createElement("div");
			scan.style.cssText = "position:absolute;left:0;right:0;top:0;bottom:0;pointer-events:none;background:repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(0,0,0,.18) 3px,rgba(0,0,0,.18) 4px)";
			host.appendChild(scan);
		}
		sc.frame = function (g, dt) {
			var stage = levels[area], im = backgrounds[area];
			if (!ready(im)) { return; }
			if (!actors || hero.complete) { elapsed += dt * c.speed; }
			if (touring && elapsed >= duration) {
				var next = (area + 1) % levels.length;
				if (run.cleared && ready(backgrounds[next])) {
					area = next; visit++; elapsed -= duration;
					if (!area && actors) { levels = levels === stages ? returnPatrol : stages; }
					stage = levels[area]; im = backgrounds[area];
					run.event = 0; run.charges = 0; run.cleared = false; run.grazed = false;
					if (!area) { run.score = 0; run.health = [8,8,8,8]; }
				} else { elapsed = duration - .001; }
			}
			var w = sc.cv.width, h = sc.cv.height;
			// Keep a navigable band in view, including the characters' feet, even on a short source.
			var panelH = panel ? 25 : 0, unit = Math.max(h / (180 + panelH), w / 450), W = w / unit;
			var visible = h / unit, panelY = Math.max(0, Math.round(visible - Math.min(panelH, visible * .25)));
			var top = (isMap ? .48 : stage.art === "dam" ? .50 : .62) * Math.max(0, 180 - panelY);
			g.setTransform(unit, 0, 0, unit, 0, -Math.round(top * unit)); g.imageSmoothingEnabled = false;
			if (isMap) { overworld(g, im, W, elapsed, c.traffic); }
			else {
				var cycle = Math.floor(elapsed / duration), t = mod(elapsed, duration);
				var selected = brothers.indexOf(c.turtle), row = selected >= 0 ? selected : (touring ? visit : cycle + stage.offset) % 4;
				if (actors && stage.byWeapon) { stage = stage.byWeapon[row]; }
				var hatchExit = touring && stage.art !== "dam", end = hatchExit ? HATCH : LAP;
				var dist = travel(stage, Math.min(t, end));
				var track = tracking(W, stage, dist, hatchExit ? stage.hatchX : stage.length, hatchExit);
				var camera = actors ? cycle * track.pan + track.camera : c.scroll === false ? 0 : elapsed * stage.ambient;
				if (stage.art === "dam") {
					backdrop(g, im, W, 0, 180, camera, false, (Math.floor(elapsed * 4) % 6) * 180);
					dive(g, stage, W, elapsed, camera, t, dist, track.runner, hero, row, actors && ready(hero), touring);
				} else {
					backdrop(g, im, W, 0, stage.floor, camera * (stage.art === "roof" ? .39 : 1), false);
					backdrop(g, im, W, stage.floor, 180 - stage.floor, camera, false);
					patrol(g, stage, W, elapsed, camera, t, dist, track.runner, hero, row, actors && ready(hero), touring, im, actors || c.rain !== false);
				}
				if (touring) {
					scoreRoom(run, stage, row, t);
					g.setTransform(unit, 0, 0, unit, 0, 0);
					// A short tile shutter connects the ladder or swim exit to the next area.
					var shutter = Math.max(1 - t / .22, (t - duration + .22) / .22);
					if (shutter > 0) {
						for (var x = 0; x < W; x += 8) { rect(g, "#050508", x, 0, Math.ceil(8 * shutter), panelY); }
					}
					if (ready(panel)) { hud(g, panel, W, panelY, run, area, row); }
				}
			}
			if (screen) { screen.draw(); }
		};
	}
	[mission, map].concat(stages).forEach(function (stage) {
		var cast = stage.art === "map"
			? { key: "traffic", label: "Foot patrol", type: "bool", group: "Scene", default: true }
			: { key: "turtle", label: "Turtle", type: "select", group: "Scene", default: "team", options: turtleOptions };
		var fields = [cast, { key: "speed", label: "Pace", group: "Scene", type: "range", min: .5, max: 1.5, step: .1, default: 1 }];
		var rooftop = stage.art === "roof";
		if (rooftop) {
			fields.push({ key: "scroll", label: "Scroll rooftops", type: "bool", group: "Scene", default: true, show: { turtle: "none" } },
				{ key: "rain", label: "Falling rain", type: "bool", group: "Scene", default: true, show: { turtle: "none" } });
		}
		if (stage === mission) { fields.push({ key: "hud", label: "Score panel", type: "bool", group: "Look", default: true }); }
		fields.push({ key: "tv", label: "Screen", group: "Look", type: "select", default: "", options: K.CRT_OPTIONS }, K.CANVAS_FIELD);
		SSO.register({
			id: stage.id, name: stage.name, description: stage.description, category: "worlds",
			directOnly: stages.indexOf(stage) >= 0,
			size: [1920, 1080], sizeFor: K.stageSize,
			fields: fields,
			presets: [{ name: stage.name, tags: ["retro", "gaming", "console"], values: {} }].concat(rooftop ? [
				{ name: "TMNT Manhattan rooftops in the rain", gallery: true, tags: ["retro", "gaming", "console", "city", "rain"], values: { turtle: "none" } }
			] : []),
			render: function (root, c) {
				var host = document.createElement("div");
				host.style.cssText = "position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;background:#080817";
				root.appendChild(host); drawScene(stage, host, c);
			}
		});
	});
})();
