/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Original arcade fighter for Overlay Studio. The simulation runs in arena coordinates,
   independently of the browser source's aspect ratio and pixel size. */
(function () {
	"use strict";
	var base = new URL("../fighters/", document.currentScript.src).href;
	var cast = [
		{ id: "brass", name: "BRASS", color: "#ffac49", range: 43, pace: 86, special: "upper", superMove: "barrage", finish: "TEN COUNT" },
		{ id: "vesper", name: "VESPER", color: "#dba1ff", range: 69, pace: 99, special: "lunge", superMove: "blades", finish: "BLACK IRIS" },
		{ id: "kiln", name: "KILN", color: "#ff844a", range: 38, pace: 73, special: "lift", superMove: "quake", finish: "FAULT LINE" },
		{ id: "relay", name: "RELAY", color: "#7deaff", range: 64, pace: 111, special: "wheel", superMove: "storm", finish: "BLACKOUT" },
		{ id: "morrow", name: "MORROW", color: "#8dffd3", range: 105, pace: 75, special: "spirit", superMove: "haunt", finish: "LAST LIGHT" },
		{ id: "jackal", name: "JACKAL", color: "#ff7374", range: 56, pace: 105, special: "dive", superMove: "meteor", finish: "RED ECLIPSE" }
	];
	var venues = {
		city: "Neon Wharf",
		robot: "The Foundry",
		castle: "Iron Chapel",
		forest: "Lantern Shrine",
		desert: "The Boneyard",
		ice: "Polar Relay",
		sea: "Pressure Lock",
		sky: "Sky Dock"
	};
	var styles = {
		brass: "PRESSURE BOXER",
		vesper: "SABRE DUELIST",
		kiln: "IRON GRAPPLER",
		relay: "KICKBOXER",
		morrow: "SPIRIT CASTER",
		jackal: "LUCHADOR"
	};
	var supers = {
		barrage: "RING THE BELL",
		blades: "NIGHT PARADE",
		quake: "AFTERSHOCK",
		storm: "LIVE CURRENT",
		haunt: "SOUL CHOIR",
		meteor: "SKY BURIAL"
	};
	// Times are seconds. Each hit has its own contact time. A missed strike still has to recover.
	function move(pose, reach, damage, startup, recovery, extra) {
		return Object.assign(
			{ pose: pose, reach: reach, damage: damage, beats: [startup], end: startup + recovery, stun: 0.25, push: 65 },
			extra
		);
	}
	var moves = {
		jab: move(4, 57, 4, 0.11, 0.24, { chain: "cross", stun: 0.32 }),
		cross: move(5, 66, 6, 0.15, 0.32, { chain: "signature", drift: 44, stun: 0.36 }),
		kick: move(6, 75, 9, 0.22, 0.38, { push: 150 }),
		sweep: move(7, 65, 7, 0.19, 0.44, { low: true, lift: 108, push: 95 }),
		knee: move(8, 54, 9, 0.21, 0.36, { leap: 185, drift: 115, high: true, push: 100 }),
		toss: move(5, 42, 12, 0.19, 0.53, { grab: true, lift: 190, push: 165 }),
		upper: move(9, 63, 10, 0.21, 0.44, { lift: 226, drift: 42, push: 132 }),
		thrust: move(4, 87, 6, 0.14, 0.31, { chain: "signature", stun: 0.36 }),
		lunge: move(9, 98, 11, 0.23, 0.4, { drift: 131, push: 145, trail: true }),
		lift: move(9, 49, 15, 0.22, 0.54, { grab: true, lift: 120, push: 133 }),
		wheel: move(9, 76, 6, 0.17, 0.57, { beats: [0.17, 0.34], lift: 102, drift: 85, trail: true }),
		spirit: move(9, 180, 12, 0.29, 0.45, { projectile: true, push: 132 }),
		fade: move(9, 0, 0, 0.19, 0.25),
		dive: move(9, 69, 12, 0.32, 0.39, { leap: 201, drift: 150, high: true, lift: 116, push: 150 }),
		barrage: move(9, 69, 6, 0.18, 0.88, { beats: [0.18, 0.33, 0.49, 0.7], drift: 66, lift: 240, trail: true }),
		blades: move(9, 94, 8, 0.21, 0.72, { beats: [0.21, 0.38, 0.55], drift: 114, lift: 150, trail: true }),
		quake: move(9, 95, 22, 0.42, 0.62, { low: true, lift: 252, push: 168, ground: true }),
		storm: move(9, 84, 6, 0.16, 0.86, { beats: [0.16, 0.31, 0.47, 0.65], drift: 99, lift: 175, trail: true }),
		haunt: move(9, 200, 8, 0.24, 0.84, { beats: [0.24, 0.44, 0.65], projectile: true, lift: 120 }),
		meteor: move(9, 79, 20, 0.37, 0.59, { leap: 242, drift: 155, high: true, lift: 208, push: 166, trail: true })
	};
	function clamp(v, min, max) {
		return Math.max(min, Math.min(max, v));
	}
	function mix(a, b, t) {
		return a + (b - a) * clamp(t, 0, 1);
	}
	function roster(value, random) {
		var members = [],
			used = Object.create(null),
			seen = Object.create(null);
		var order = cast.slice(),
			i,
			n,
			temp;
		for (i = order.length - 1; i > 0; i--) {
			n = Math.floor(random() * (i + 1));
			temp = order[i];
			order[i] = order[n];
			order[n] = temp;
		}
		function add(s, c) {
			var letters = Array.from(s),
				label = letters.slice(0, 10).join(""),
				count = 1,
				suffix;
			while (used[label]) {
				suffix = "-" + ++count;
				label = letters.slice(0, 10 - suffix.length).join("") + suffix;
			}
			used[label] = true;
			members.push({ name: label, art: c });
		}
		String(value || "")
			.split(/[,|\n]+/)
			.forEach(function (s) {
				s = s.trim().toUpperCase().normalize("NFC");
				if (!s || seen[s] || members.length >= 24) {
					return;
				}
				seen[s] = true;
				add(s, order[members.length % order.length]);
			});
		if (!members.length) {
			order.forEach(function (c) {
				add(c.name, c);
			});
		}
		if (members.length === 1) {
			var opponent = order.filter(function (c) {
				return c !== members[0].art && !used[c.name];
			})[0];
			add(opponent.name, opponent);
		}
		return members;
	}

	// A palette wipe draws both machines in the same frame. Each skin owns its
	// converted images and releases them when the wipe or the scene ends.
	var artwork = Object.create(null);
	function asset(id) {
		if (!artwork[id]) {
			var im = new Image();
			im.src = base + id + ".png";
			artwork[id] = im;
		}
		return artwork[id];
	}
	var paintingEra,
		colors = Object.create(null);
	function tone(hex) {
		if (!paintingEra.map || hex.charAt(0) !== "#") {
			return hex;
		}
		var pal = colors[paintingEra.id] || (colors[paintingEra.id] = Object.create(null));
		if (!pal[hex]) {
			var n = parseInt(hex.slice(1), 16),
				rgb = paintingEra.map([
					[0, 0, 0],
					[n >> 16, (n >> 8) & 255, n & 255]
				])[1];
			pal[hex] = "rgb(" + rgb.join(",") + ")";
		}
		return pal[hex];
	}
	function bitmap(id, skin) {
		var im = asset(id),
			era = skin.era;
		if (!im.complete || !im.naturalWidth) {
			return null;
		}
		if (!era.map) {
			return im;
		}
		var cache = skin.fighterImages || (skin.fighterImages = {});
		if (cache[id]) {
			return cache[id];
		}
		var cv = document.createElement("canvas");
		cv.width = im.width;
		cv.height = im.height;
		var ctx = cv.getContext("2d");
		ctx.drawImage(im, 0, 0);
		try {
			var tint = venues[id] && (skin.time === "night" ? [23, 22, 66, 0.19] : skin.time === "sunset" ? [197, 89, 44, 0.12] : null);
			var frame = ctx.getImageData(0, 0, cv.width, cv.height),
				p = frame.data,
				lut = Object.create(null),
				i,
				key,
				color;
			for (i = 0; i < p.length; i += 4) {
				if (!p[i + 3]) {
					continue;
				}
				key = p[i] * 65536 + p[i + 1] * 256 + p[i + 2];
				color = lut[key];
				if (!color) {
					color = [p[i], p[i + 1], p[i + 2]];
					if (tint) {
						color = color.map(function (v, j) {
							return mix(v, tint[j], tint[3]);
						});
					}
					lut[key] = color = era.map([[0, 0, 0], color])[1];
				}
				p[i] = color[0];
				p[i + 1] = color[1];
				p[i + 2] = color[2];
			}
			ctx.putImageData(frame, 0, 0);
		} catch (e) {
			cv = im;
		} // Local-file previews can restrict canvas readback.
		cache[id] = cv;
		return cv;
	}
	function create(G, o, random) {
		var list = roster(o.names, random),
			cursor = 0;
		var V = { st: "intro", round: 0, fights: 0, t: 0, clock: 60, board: Object.create(null), shots: [], effects: [], stop: 0 };
		function fresh(member, x, dir, champ) {
			return {
				member: member,
				name: member.name,
				art: member.art,
				x: x,
				dir: dir,
				y: 0,
				vy: 0,
				vx: 0,
				walk: 0,
				hp: champ ? Math.min(100, champ.hp + 45) : 100,
				trailHp: champ ? Math.min(100, champ.hp + 45) : 100,
				wins: champ ? champ.wins : 0,
				meter: 20 + random() * 15,
				stun: 0,
				guard: 0,
				parry: 0,
				low: false,
				plan: 0.15 + random() * 0.22,
				retreat: false,
				action: null,
				combo: 0,
				tally: 0,
				label: "",
				labelT: 0,
				phase: random() * 6,
				specialWait: 0,
				stride: 0,
				impulse: 0,
				dodge: 0,
				escapeWait: 0
			};
		}
		function challenger(other, retired) {
			var i, m;
			for (i = 0; i < list.length * 2; i++) {
				m = list[cursor++ % list.length];
				if (m !== other && (m !== retired || list.length < 3) && (!other || m.art !== other.art || i >= list.length)) {
					if (o.audience && !String(o.names || "").trim()) {
						var name = o.audience.next(other && other.name);
						if (!name && other && m.name === other.name) { continue; }
						if (name && (!retired || name !== retired.name) && (!other || name !== other.name)) { return { name: name, art: m.art }; }
					}
					return m;
				}
			}
		}
		function next() {
			var old = V.won,
				champ = old && old.wins < 5 ? old : null;
			var retired = old && !champ ? old.member : null;
			var left = champ ? champ.member : challenger(null, retired);
			V.a = fresh(left, 87, 1, champ);
			V.b = fresh(challenger(left, retired), 217, -1);
			V.st = "intro";
			V.t = 0;
			V.round++;
			V.clock = 60;
			V.stop = 0;
			V.won = null;
			V.lost = null;
			V.grapple = null;
			V.shots = [];
			V.effects = [];
			V.lastHit = null;
			asset(V.a.art.id);
			asset(V.b.art.id);
		}
		function arena() {
			if (!G.vs) {
				G.vs = V;
				next();
			}
			asset(G.stage.theme.id);
		}
		function ready() {
			return asset(G.stage.theme.id).complete && asset(V.a.art.id).complete && asset(V.b.art.id).complete;
		}
		function effect(kind, x, y, color, dir, life) {
			if (V.effects.length >= 44) {
				V.effects.shift();
			}
			V.effects.push({ kind: kind, x: x, y: y, color: color, dir: dir, t: 0, life: life, seed: random() * 6.28 });
		}
		function callout(f, str, time) {
			f.label = str;
			f.labelT = time || 0.95;
		}
		function act(f, key) {
			var m = moves[key];
			f.action = { key: key, m: m, t: 0, index: 0, connected: false, chained: false, startDir: f.dir };
			f.guard = 0;
			f.walk = 0;
			f.retreat = false;
			if (m.leap && !f.y) {
				f.vy = m.leap;
			}
			if (key === f.art.special) {
				f.specialWait = 1.1 + random();
			}
			if (key === f.art.superMove) {
				f.meter = 0;
				callout(f, supers[key], 1);
				effect("charge", f.x, 48, f.art.color, f.dir, 0.38);
			}
		}
		function punch(f, target, m, dir, last, attack) {
			if (target.hp <= 0) {
				return false;
			}
			var block = target.guard > 0 && !target.stun && !m.grab && (!m.low || target.low) && (!m.high || !target.low);
			var y = m.low ? 18 : Math.min(75, target.y + 48);
			if (block) {
				target.vx = dir * 74;
				target.meter = Math.min(100, target.meter + 5);
				if (f.art.superMove === attack) {
					target.hp = Math.max(1, target.hp - 1);
				}
				f.combo = 0;
				effect("guard", target.x - dir * 14, y, "#b8d9ff", dir, 0.23);
				V.stop = 0.035;
				if (target.art.id === "vesper" && target.parry > 0 && !m.projectile && !m.low) {
					target.vx = 0;
					act(target, "lunge");
					target.action.t = 0.12;
					callout(target, "RIPOSTE", 0.75);
				}
				return false;
			}
			var chain = target.stun > 0 || (target.y > 0 && target.impulse > 0);
			var counter = target.action && target.action.t < target.action.m.beats[0];
			f.combo = chain ? f.combo + 1 : 1;
			f.tally = Math.max(f.tally, f.combo);
			target.action = null;
			target.guard = 0;
			target.combo = 0;
			target.walk = 0;
			target.hp = Math.max(0, target.hp - Math.max(2, Math.round((m.damage + (counter ? 2 : 0)) * (1 - 0.08 * Math.min(5, f.combo - 1)))));
			target.stun = m.stun;
			target.impulse = 0.48;
			target.vx = dir * (last ? m.push : 28);
			target.plan = 0.1 + random() * 0.14;
			if (last && m.lift) {
				target.vy = m.lift;
				target.y = Math.max(1, target.y);
			}
			if (counter && f.combo < 2) {
				callout(f, "COUNTER", 0.64);
			}
			if (f.combo >= 2) {
				callout(f, f.combo + " HIT COMBO");
			}
			if (m.grab && f.combo < 2) {
				callout(f, "THROW", 0.7);
			}
			f.meter = Math.min(100, f.meter + 5);
			target.meter = Math.min(100, target.meter + 8);
			V.lastHit = f;
			if (target.hp > 0 && window.SSNSound) SSNSound.cue(m.damage >= 10 ? "impact" : "thump", 450);
			V.stop = last && m.damage >= 9 ? 0.077 : 0.047;
			G.shake = last && (m.damage >= 10 || f.combo >= 3) ? 0.13 : 0.045;
			effect(m.grab || m.ground ? "ground" : "hit", target.x - dir * 11, m.ground ? 3 : y, f.art.color, dir, 0.27);
			return true;
		}
		function advance(f, e, dt) {
			var a = f.action,
				m = a.m,
				dir = a.startDir,
				gap;
			a.t += dt;
			if (m.drift && a.t < m.beats[m.beats.length - 1] + 0.08) {
				f.x += dir * m.drift * dt;
			}
			while (a.index < m.beats.length && a.t >= m.beats[a.index]) {
				a.index++;
				gap = Math.abs(e.x - f.x);
				if (a.key === "fade") {
					effect("charge", f.x, 44, f.art.color, dir, 0.3);
					f.x = clamp(e.x + dir * 78, 21, 283);
					f.dir = e.x >= f.x ? 1 : -1;
					effect("charge", f.x, 44, f.art.color, f.dir, 0.3);
				} else if (m.projectile) {
					V.shots.push({ owner: f, x: f.x + dir * 30, y: 42, dir: dir, t: 0, key: a.key, last: a.index === m.beats.length });
				} else if (gap <= m.reach && (e.x - f.x) * dir >= -15 && Math.abs(e.y - f.y) < (m.grab ? 20 : 65)) {
					if (m.grab) {
						V.grapple = { holder: f, held: e, key: a.key, t: 0, dir: dir, origin: e.x };
						e.guard = 0;
						e.action = null;
						return;
					}
					a.connected = punch(f, e, m, dir, a.index === m.beats.length, a.key);
				}
				if (m.ground) {
					effect("ground", f.x, 2, f.art.color, dir, 0.45);
				}
			}
			if (a.connected && m.chain && a.t >= m.beats[0] + 0.1 && !a.chained) {
				a.chained = true;
				if (random() < 0.76 && e.hp > 0) {
					var key = m.chain === "signature" ? f.art.special : m.chain;
					if (key === "spirit" || (key === "lift" && Math.abs(e.x - f.x) > 47)) {
						key = "kick";
					}
					act(f, key);
					return;
				}
			}
			if (a.t >= m.end) {
				f.action = null;
				f.plan = 0.08 + random() * 0.2;
			}
		}
		function think(f, e, dt) {
			var gap = Math.abs(e.x - f.x),
				id = f.art.id,
				near = gap < f.art.range + 9;
			f.dir = e.x >= f.x ? 1 : -1;
			if (f.dodge > 0) {
				f.walk = -1;
				f.stride += dt * 10;
				return;
			}
			if (f.guard > 0 || f.y > 0) {
				f.walk = 0;
				return;
			}
			f.plan -= dt;
			if (f.plan <= 0) {
				f.plan = 0.16 + random() * 0.25;
				f.retreat = false;
				var threat =
					(e.action && e.action.t < e.action.m.beats[0] && gap < e.action.m.reach + 12) ||
					V.shots.some(function (s) {
						return s.owner !== f && (f.x - s.x) * s.dir > 0 && Math.abs(f.x - s.x) < 72;
					});
				// The duelist and conjurer need room to use their range. If the corner
				// cuts off a backstep, commit to a jump over the advancing opponent.
				var ranged = id === "morrow" || id === "vesper";
				if (f.escapeWait <= 0 && gap < (ranged ? 63 : 45) && random() < (ranged ? 0.68 : 0.22)) {
					f.escapeWait = ranged ? 1.05 : 1.8;
					if (f.dir > 0 ? f.x < 55 : f.x > 249) {
						if (id === "morrow") {
							act(f, "fade");
							f.escapeWait = 2.3;
						} else {
							act(f, "knee");
							f.vy = 236;
							f.vx = f.dir * 310;
						}
					} else {
						f.vx = -f.dir * (ranged ? 265 : 205);
						f.dodge = 0.23;
						f.walk = -1;
						effect("dust", f.x, 0, f.art.color, -f.dir, 0.2);
					}
					return;
				}
				if (threat && random() < 0.65) {
					if (gap > 68 && random() < 0.35) {
						act(f, "knee");
						return;
					}
					f.guard = 0.24 + random() * 0.21;
					f.parry = 0.16;
					f.low = random() < 0.5;
					f.walk = 0;
					return;
				}
				if (f.meter >= 96 && gap < moves[f.art.superMove].reach + 12) {
					act(f, f.art.superMove);
					return;
				}
				if (f.specialWait <= 0 && gap < moves[f.art.special].reach + 8 && random() < 0.48) {
					act(f, f.art.special);
					return;
				}
				if (id === "vesper" && gap >= 56 && gap < 85 && random() < 0.65) {
					act(f, "thrust");
					return;
				}
				if (gap < 44 && (e.guard > 0 || id === "kiln") && random() < 0.6) {
					act(f, "toss");
					return;
				}
				if (gap < 77 && random() < (near ? 0.78 : 0.4)) {
					var roll = random();
					act(f, gap < 56 && roll < 0.49 ? "jab" : roll < 0.72 && gap < 65 ? "sweep" : "kick");
					return;
				}
				if (gap > 68 && gap < 131 && random() < (id === "jackal" ? 0.43 : 0.19)) {
					act(f, id === "jackal" ? "dive" : "knee");
					return;
				}
				f.retreat = gap < f.art.range - 7 && random() < 0.65;
			}
			f.walk = f.retreat ? -1 : gap > f.art.range - 6 ? 1 : 0;
			f.x += f.dir * f.walk * f.art.pace * dt;
			f.stride += f.walk ? dt * 7 : 0;
		}
		function motion(f, dt) {
			f.dodge = Math.max(0, f.dodge - dt);
			f.escapeWait -= dt;
			f.guard = Math.max(0, f.guard - dt);
			f.parry = Math.max(0, f.parry - dt);
			f.stun = Math.max(0, f.stun - dt);
			f.impulse = Math.max(0, f.impulse - dt);
			f.labelT -= dt;
			f.specialWait -= dt;
			f.meter = Math.min(100, f.meter + dt * 1.8);
			f.x += f.vx * dt;
			f.vx *= Math.max(0, 1 - dt * 6);
			if (f.y > 0 || f.vy > 0) {
				f.y += f.vy * dt;
				f.vy -= 560 * dt;
				if (f.y <= 0) {
					f.y = 0;
					f.vy = 0;
					effect("dust", f.x, 1, "#bba99b", f.dir, 0.24);
				}
			}
		}
		function turn(f, e, dt) {
			if (f.stun > 0 || (f.impulse > 0 && f.y > 0)) {
				return;
			}
			if (f.action) {
				advance(f, e, dt);
			} else {
				think(f, e, dt);
			}
		}
		function grapple(dt) {
			var grab = V.grapple,
				f = grab.holder,
				e = grab.held,
				slam = grab.key === "lift";
			var span = slam ? 0.65 : 0.48;
			grab.t += dt;
			var p = clamp(grab.t / span, 0, 1),
				dir = grab.dir;
			f.y = 0;
			f.vx = e.vx = f.vy = e.vy = 0;
			if (slam) {
				e.y = p < 0.74 ? 68 * Math.min(1, p / 0.55) : 68 * (1 - Math.pow((p - 0.74) / 0.26, 2));
				e.x = mix(grab.origin, f.x + dir * 12, p * 3);
			} else {
				e.x = mix(grab.origin, clamp(f.x - dir * 38, 21, 283), p);
				e.y = 43 * Math.sin(p * Math.PI);
			}
			if (p >= 1) {
				dir = e.x >= f.x ? 1 : -1;
				f.dir = dir;
				e.dir = -dir;
				punch(f, e, moves[grab.key], dir, true, grab.key);
				effect("ground", e.x, 0, f.art.color, dir, 0.35);
				f.action = null;
				f.plan = 0.24;
				V.grapple = null;
			}
		}
		function endBout(w, l, timed) {
			V.won = w;
			V.lost = l;
			w.wins++;
			V.fights++;
			if (o.audience && !V.board[w.name]) {
				var ranked = Object.keys(V.board);
				if (ranked.length >= 100) {
					var lowest = ranked.reduce(function (a, b) { return V.board[a] <= V.board[b] ? a : b; });
					delete V.board[lowest];
				}
			}
			V.board[w.name] = (V.board[w.name] || 0) + 1;
			V.st = timed ? "result" : "finish";
			V.t = 0;
			V.timed = timed;
			V.stop = 0;
			V.shots.length = 0;
			w.action = l.action = null;
			w.walk = l.walk = 0;
			w.guard = l.guard = 0;
			w.labelT = l.labelT = 0;
			w.dir = l.x >= w.x ? 1 : -1;
			l.dir = -w.dir;
			// Leave room for the launch on either side of a corner.
			V.mark = clamp((w.x + l.x) * 0.5, 77, 227);
			V.face = w.dir;
			V.wx = w.x;
			V.lx = l.x;
			V.wy = w.y;
			V.ly = l.y;
			V.beat = 0;
			w.vx = l.vx = 0;
			w.vy = l.vy = 0;
			w.frame = 11;
			l.frame = timed ? 2 : 3;
			if (timed) {
				w.y = l.y = 0;
			}
		}
		function finale() {
			var w = V.won,
				l = V.lost,
				t = V.t,
				d = V.face,
				c = V.mark,
				id = w.art.id;
			var u = clamp((t - 0.66) / 0.58, 0, 1),
				v = clamp((t - 1.24) / 0.74, 0, 1),
				land = clamp((t - 1.98) / 0.45, 0, 1);
			w.x = mix(V.wx, c - d * 41, t / 0.55);
			l.x = mix(V.lx, c + d * 21, t / 0.55);
			w.y = mix(V.wy, 0, t / 0.45);
			l.y = mix(V.ly, 0, t / 0.45);
			w.frame = t < 0.36 ? 0 : 2;
			l.frame = 3;
			if (t >= 0.66) {
				w.frame = 9;
				if (id === "brass") {
					w.x += d * 36 * u;
					w.y = 14 * Math.sin(u * Math.PI);
					l.y = 71 * Math.sin(v * Math.PI);
					l.x += d * 42 * v;
				} else if (id === "vesper") {
					w.x += d * (31 * u + 69 * v);
					l.x -= d * 14 * v;
					l.y = 23 * Math.sin(v * Math.PI);
					if (v > 0.72) {
						w.dir = -d;
					}
				} else if (id === "kiln") {
					w.x += d * 36 * u;
					l.x -= d * 20 * u;
					l.y = 75 * u * (1 - v * v);
					l.frame = v < 0.8 ? 10 : 3;
				} else if (id === "relay") {
					w.x += d * (38 * u + 15 * v);
					w.y = 29 * Math.sin(u * Math.PI) + 31 * Math.sin(v * Math.PI);
					l.y = 43 * Math.sin(v * Math.PI);
					l.x += d * 36 * v;
				} else if (id === "morrow") {
					w.x += d * 7 * u;
					l.y = 46 * u + 18 * Math.sin(v * Math.PI) - 46 * land;
					l.x += d * 23 * v;
				} else {
					w.x += d * (48 * u + 13 * v);
					w.y = 65 * Math.sin(u * Math.PI * 0.65) * (1 - v);
					l.y = 47 * u * (1 - v * v);
					l.x += d * 5 * u;
					l.frame = v > 0.1 ? 10 : 3;
				}
				if (t >= 1.98) {
					l.frame = 10;
					if (id !== "morrow") {
						l.y = 0;
					}
					w.frame = land > 0.5 ? 11 : 9;
				}
			}
			var beat = t < 0.66 ? 0 : t < 1.24 ? 1 : t < 1.98 ? 2 : 3;
			if (beat !== V.beat) {
				V.beat = beat;
				if (beat === 1) {
					effect("charge", w.x, 45, w.art.color, d, 0.46);
				}
				if (beat === 2) {
					G.shake = 0.17;
					effect("hit", l.x, l.y + 42, w.art.color, d, 0.36);
				}
				if (beat === 3) {
					G.shake = 0.2;
					effect("ground", l.x, 2, w.art.color, d, 0.49);
				}
			}
			if (t >= 2.58) {
				V.st = "result";
				V.t = 0;
				w.frame = 11;
				l.frame = 10;
				w.y = l.y = 0;
			}
		}
		function step(dt) {
			V.a.trailHp = Math.max(V.a.hp, V.a.trailHp - dt * 19);
			V.b.trailHp = Math.max(V.b.hp, V.b.trailHp - dt * 19);
			V.effects.forEach(function (e) {
				e.t += dt;
			});
			while (V.effects.length && V.effects[0].t >= V.effects[0].life) {
				V.effects.shift();
			}
			if (V.stop > 0) {
				V.stop -= dt;
				return;
			}
			V.t += dt;
			if (V.st === "intro") {
				if (V.t > 1.75 && ready()) {
					V.st = "fight";
					V.t = 0;
				}
				return;
			}
			if (V.st === "finish") {
				finale();
				return;
			}
			if (V.st === "result") {
				if (V.t >= 3.15) {
					var change = V.fights % 3 === 0 && !o.stage;
					next();
					if (change) {
						G.phase = "close";
						G.pt = 0;
					}
				}
				return;
			}
			V.clock = Math.max(0, V.clock - dt);
			var a = V.a,
				b = V.b;
			if (V.grapple) {
				grapple(dt);
				if (V.grapple) {
					return;
				}
			} else {
				motion(a, dt);
				motion(b, dt);
			}
			// Alternate first consideration for attacks landing on the same simulation step.
			var first = V.initiative ? b : a,
				second = first === a ? b : a;
			V.initiative = !V.initiative;
			if (a.hp > 0 && b.hp > 0) {
				turn(first, second, dt);
				if (!V.grapple && second.hp > 0) {
					turn(second, first, dt);
				}
				if (V.grapple) {
					return;
				}
			}
			var i, s, target, m;
			for (i = V.shots.length - 1; i >= 0; i--) {
				s = V.shots[i];
				s.x += s.dir * 190 * dt;
				s.t += dt;
				target = s.owner === a ? b : a;
				m = moves[s.key];
				if (Math.abs(target.x - s.x) < 20 && target.y < s.y + 2 && !(target.guard && target.low && s.key === "spirit")) {
					punch(s.owner, target, m, s.dir, s.last, s.key);
					V.shots.splice(i, 1);
				} else if (s.t > 1.6 || s.x < 0 || s.x > 304) {
					V.shots.splice(i, 1);
				}
			}
			a.x = clamp(a.x, 21, 283);
			b.x = clamp(b.x, 21, 283);
			var dx = b.x - a.x,
				space = 35 - Math.abs(dx);
			if (space > 0 && Math.abs(a.y - b.y) < 27) {
				var d = dx >= 0 ? 1 : -1,
					left = d > 0 ? a : b,
					right = d > 0 ? b : a;
				left.x = clamp(left.x - space / 2, 21, 248);
				right.x = left.x + 35;
			}
			if (a.hp <= 0 || b.hp <= 0 || V.clock <= 0) {
				var win = a.hp === b.hp ? V.lastHit || first : a.hp > b.hp ? a : b;
				if (window.SSNSound) SSNSound.cue("finish");
				endBout(win, win === a ? b : a, V.clock <= 0 && a.hp > 0 && b.hp > 0);
			}
		}

		function pose(f) {
			if (V.st === "finish" || V.st === "result") {
				return f.frame;
			}
			if (V.grapple) {
				return V.grapple.holder === f ? (V.grapple.t < 0.12 ? 5 : 9) : 10;
			}
			if (f.stun > 0 || (f.impulse > 0 && f.y > 0)) {
				return 3;
			}
			if (f.action) {
				var a = f.action,
					m = a.m;
				if (a.t < m.beats[0] * 0.63) {
					return m.leap ? 8 : 2;
				}
				if (a.t > m.beats[m.beats.length - 1] + 0.19) {
					return f.y > 0 ? 8 : 0;
				}
				if (a.key === "barrage") {
					return [4, 5, 4, 9][Math.min(3, a.index)];
				}
				if (a.key === "storm" || a.key === "wheel") {
					return a.index % 2 ? 6 : 9;
				}
				return m.pose;
			}
			if (f.y > 2) {
				return 8;
			}
			if (f.guard > 0) {
				return 2;
			}
			return f.walk && Math.floor(f.stride) % 2 === 0 ? 1 : 0;
		}
		function sprite(g, im, p, x, y, dir) {
			if (!im) {
				return;
			}
			g.save();
			g.translate(Math.round(x), Math.round(y));
			g.scale(dir, 1);
			g.drawImage(im, (p % 4) * 144, Math.floor(p / 4) * 104, 144, 104, -62, -100, 144, 104);
			g.restore();
		}
		function poly(g, color, points) {
			g.fillStyle = tone(color);
			g.beginPath();
			g.moveTo(points[0], points[1]);
			for (var i = 2; i < points.length; i += 2) {
				g.lineTo(points[i], points[i + 1]);
			}
			g.closePath();
			g.fill();
		}
		function line(g, color, x1, y1, x2, y2, width) {
			g.strokeStyle = tone(color);
			g.lineWidth = width || 1;
			g.beginPath();
			g.moveTo(x1, y1);
			g.lineTo(x2, y2);
			g.stroke();
		}
		function ellipse(g, color, x, y, rx, ry) {
			g.fillStyle = tone(color);
			g.beginPath();
			g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
			g.fill();
		}
		function paintEffect(g, e, floor) {
			var t = e.t / e.life,
				x = e.x,
				y = floor - e.y,
				i,
				n,
				angle,
				len,
				dist,
				ex,
				ey;
			if (t >= 1) {
				return;
			}
			g.save();
			g.globalAlpha = 1 - t * t;
			if (e.kind === "dust" || e.kind === "ground") {
				n = e.kind === "ground" ? 14 : 6;
				for (i = 0; i < n; i++) {
					angle = ((i + 0.5) * Math.PI) / n;
					dist = (12 + ((i * 17) % 33)) * t;
					ex = x + Math.cos(angle) * dist;
					ey = y - Math.sin(angle) * (8 + (i % 13)) * Math.sin(t * Math.PI);
					g.fillStyle = tone(i % 3 ? e.color : "#fff1d4");
					g.fillRect(Math.round(ex), Math.round(ey), (i % 3) + 2, 2);
				}
				if (e.kind === "ground") {
					line(g, e.color, x - 45 * t, y, x + 45 * t, y, 2 - t);
				}
			} else if (e.kind === "guard" || e.kind === "charge") {
				n = e.kind === "charge" ? 12 : 7;
				for (i = 0; i < n; i++) {
					angle = e.kind === "charge" ? (i * 6.28) / n : (i / n - 0.5) * 2.8 + (e.dir > 0 ? Math.PI : 0);
					len = e.kind === "charge" ? 34 * (1 - t) + 3 : 11 + 8 * t;
					line(
						g,
						e.color,
						x + Math.cos(angle) * len,
						y + Math.sin(angle) * len,
						x + Math.cos(angle) * (len + 5),
						y + Math.sin(angle) * (len + 5),
						2
					);
				}
			} else {
				for (i = 0; i < 12; i++) {
					angle = e.seed + (i * Math.PI) / 6;
					len = (10 + ((i * 11) % 17)) * (1 - 0.42 * t);
					dist = 6 + 11 * t;
					ex = Math.cos(angle);
					ey = Math.sin(angle);
					poly(g, i % 3 ? e.color : "#fff6cf", [
						x + ex * dist - ey * 2,
						y + ey * dist + ex * 2,
						x + ex * (dist + len),
						y + ey * (dist + len),
						x + ex * dist + ey * 2,
						y + ey * dist - ex * 2
					]);
				}
				if (t < 0.33) {
					ellipse(g, "#fff8d4", x, y, 7, 6);
				}
			}
			g.restore();
		}
		function signatureFx(g, w, l, floor) {
			var t = V.t,
				d = V.face,
				col = w.art.color,
				x = l.x,
				y = floor - l.y - 36,
				i,
				a;
			if (t < 0.77 || t > 2.3) {
				return;
			}
			var p = clamp((t - 0.77) / 0.55, 0, 1),
				fade = clamp((2.3 - t) / 0.45, 0, 1);
			g.save();
			g.globalAlpha = fade * 0.85;
			switch (w.art.id) {
				case "vesper":
					for (i = 0; i < 3; i++) {
						a = i % 2 ? 1 : -1;
						line(
							g,
							i === 1 ? "#f8e8ff" : col,
							x - d * 51 * p,
							y - a * (18 + i * 5) * p,
							x + d * 52 * p,
							y + a * (18 + i * 5) * p,
							2
						);
					}
					break;
				case "relay":
					for (i = 0; i < 3; i++) {
						var sx = w.x + d * 22,
							sy = floor - w.y - 43 + i * 4;
						for (var j = 1; j < 7; j++) {
							var ex = mix(w.x + d * 22, x, j / 6),
								ey = mix(sy, y, j / 6) + Math.sin(t * 29 + j * 9 + i) * 10;
							line(g, i === 1 ? "#ecffff" : col, sx, sy, ex, ey, 1.5);
							sx = ex;
							sy = ey;
						}
					}
					break;
				case "morrow":
					for (i = 0; i < 4; i++) {
						g.strokeStyle = tone(i % 2 ? col : "#c1ffed");
						g.lineWidth = 1.5;
						g.beginPath();
						g.ellipse(x, y - 22 + i * 14, 12 + 13 * p, 4, Math.sin(t * 5 + i) * 0.25, t * 6 + i, t * 6 + i + 4.6);
						g.stroke();
					}
					break;
				case "kiln":
					if (t > 1.8) {
						for (i = 0; i < 8; i++) {
							a = i * 2.4;
							var kx = x + Math.cos(a) * 25,
								ky = floor + Math.sin(a) * 4;
							line(g, col, x, floor, kx, ky, 2);
							line(g, col, kx, ky, kx + Math.cos(a + 0.4) * 22, ky + Math.sin(a) * 5);
						}
					}
					break;
				case "brass":
					if (t < 1.68) {
						for (i = 0; i < 5; i++) {
							line(g, col, w.x + d * (10 + i * 4), floor - 20 - i * 3, w.x + d * (18 + i * 5), floor - 36 - i * 6 - 28 * p, 2);
						}
					}
					break;
				case "jackal":
					for (i = 0; i < 3; i++) {
						g.strokeStyle = tone(i === 1 ? "#ffe3ba" : col);
						g.lineWidth = 2;
						g.beginPath();
						g.arc(w.x, floor - w.y - 30, 21 + i * 5, t * 8 + i, t * 8 + i + 2.3);
						g.stroke();
					}
					break;
			}
			g.restore();
		}
		function strikeFx(g, f, floor) {
			var a = f.action;
			if (!a || (a.key !== f.art.special && a.key !== f.art.superMove)) {
				return;
			}
			var start = a.m.beats[0],
				t = a.t - start;
			if (t < -0.06 || t > a.m.beats[a.m.beats.length - 1] - start + 0.17) {
				return;
			}
			var x = f.x,
				y = floor - f.y,
				col = f.art.color;
			g.save();
			g.translate(x, y);
			g.scale(f.dir, 1);
			if (f.art.id === "vesper") {
				poly(g, col, [15, -54, 58, -64, 80, -65, 50, -60]);
				line(g, "#fff0ff", 36, -58, 82, -66, 1);
			} else if (f.art.id === "relay") {
				for (var i = 0; i < 2; i++) {
					var dx = i * 13,
						dy = Math.round(Math.sin(t * 36 + i) * 3);
					line(g, col, 12 + dx, -48 + dy, 25 + dx, -59, 2);
					line(g, "#e9fbff", 25 + dx, -59, 24 + dx, -54);
					line(g, col, 24 + dx, -54, 41 + dx, -66 + dy, 2);
				}
			} else if (f.art.id === "brass" && (a.key === "upper" || a.index >= 3)) {
				for (var k = 0; k < 3; k++) {
					line(g, k === 1 ? "#fff1b5" : col, 10 + k * 4, -36 - k * 3, 20 + k * 5, -56 - k * 6, 2);
				}
			} else if (a.key === "quake") {
				for (var j = 0; j < 5; j++) {
					var xx = j * 18 + 6;
					line(g, col, xx, 0, xx + 6, -6 + (j % 2) * 3, 2);
					line(g, col, xx + 6, -6 + (j % 2) * 3, xx + 16, 0);
				}
			} else if (f.art.id === "jackal") {
				line(g, col, -16, -53, 6, -39, 2);
				line(g, "#ffeab9", -18, -49, 0, -36);
			}
			g.restore();
		}
		// Small details behind the fighters keep the arena moving between attacks.
		function atmosphere(g, id, W, H) {
			var t = G.T,
				i,
				x,
				y,
				limit = H * 0.73;
			if (id === "city" || id === "ice") {
				g.fillStyle = id === "city" ? "rgba(150,190,230,.31)" : "rgba(233,247,255,.6)";
				for (i = 0; i < 16; i++) {
					x = (i * 73 + t * (id === "city" ? -27 : 9)) % W;
					y = (i * 47 + t * (id === "city" ? 95 : 15)) % limit;
					g.fillRect(Math.round((x + W) % W), Math.round(y), 1, id === "city" ? 4 : 1);
				}
			} else if (id === "forest" || id === "robot" || id === "sea") {
				for (i = 0; i < 12; i++) {
					x = W * (((i * 37) % 97) / 97) + Math.sin(t * 1.1 + i) * 3;
					y = limit - ((i * 29 + t * (id === "robot" ? 22 : 8)) % (limit * 0.72));
					g.fillStyle =
						id === "robot"
							? "rgba(255,172,65,.7)"
							: id === "sea"
								? "rgba(163,225,229,.54)"
								: "rgba(249,237,148," + (0.32 + 0.25 * Math.sin(t * 2 + i)) + ")";
					g.fillRect(Math.round(x), Math.round(y), 1, id === "robot" ? 2 : 1);
				}
			}
		}
		function display(g, str, x, y, size, ink, maxWidth) {
			g.save();
			g.translate(Math.round(x), Math.round(y));
			g.transform(1, 0, -0.12, 1, 0, 0);
			g.textAlign = "center";
			g.textBaseline = "middle";
			g.font = "900 " + size + "px Impact, 'Arial Black', sans-serif";
			g.lineJoin = "round";
			g.lineWidth = Math.max(2, size * 0.13);
			g.strokeStyle = tone("#160f23");
			g.strokeText(str, 0, 2, maxWidth);
			g.strokeText(str, 0, 0, maxWidth);
			g.fillStyle = tone(ink);
			g.fillText(str, 0, 0, maxWidth);
			g.restore();
		}
		function head(g, f, skin, x, y, face) {
			var im = bitmap(f.art.id, skin);
			if (!im) {
				return;
			}
			g.save();
			g.translate(x + (face < 0 ? 24 : 0), y);
			g.scale(face, 1);
			var crop = { brass: [56, 17], vesper: [60, 16], kiln: [64, 8], relay: [52, 20], morrow: [58, 17], jackal: [58, 19] }[f.art.id];
			g.drawImage(im, crop[0], crop[1], 25, 24, 0, 0, 24, 23);
			g.restore();
		}
		function bars(g, text, f, W, side, skin) {
			var portrait = W >= 265,
				margin = portrait ? 32 : 7,
				mid = W / 2,
				end = mid - 19,
				width = end - margin,
				tint = side === 1 ? "#f4b049" : "#67cde7";
			g.save();
			if (side === -1) {
				g.translate(W, 0);
				g.scale(-1, 1);
			}
			poly(g, "#151221", [margin - 1, 8, end + 4, 8, end - 2, 23, margin - 1, 23]);
			poly(g, "#ac9e95", [margin, 10, end, 10, end - 4, 21, margin, 21]);
			poly(g, "#4f1820", [margin + 2, 12, end - 3, 12, end - 6, 19, margin + 2, 19]);
			var full = width - 5;
			g.save();
			g.beginPath();
			g.moveTo(margin + 2, 12);
			g.lineTo(end - 3, 12);
			g.lineTo(end - 6, 19);
			g.lineTo(margin + 2, 19);
			g.closePath();
			g.clip();
			var edge = end - 3,
				hp = (full * f.hp) / 100,
				lag = (full * f.trailHp) / 100;
			g.fillStyle = tone("#c3473d");
			g.fillRect(edge - lag, 12, lag, 7);
			g.fillStyle = tone(f.hp <= 25 ? "#f06445" : "#efa42f");
			g.fillRect(edge - hp, 12, hp, 7);
			g.fillStyle = tone(f.hp <= 25 ? "#ffbc8c" : "#ffec92");
			g.fillRect(edge - hp, 12, hp, 2);
			g.fillStyle = tone("#fff4cf");
			g.fillRect(edge - 1, 12, 1, 7);
			g.restore();
			g.fillStyle = tone("#171221");
			g.fillRect(margin, 23, Math.min(width - 8, Math.max(32, Array.from(f.name).length * 6 + 4)), 11);
			g.fillStyle = tone(tint);
			g.fillRect(margin, 22, Math.min(width - 8, Math.max(32, Array.from(f.name).length * 6 + 4)), 1);
			g.restore();
			text(g, f.name, side === 1 ? margin + 2 : W - margin - 2, 25, 1, width - 9, side === 1 ? "left" : "right");
			if (portrait) {
				var hx = side === 1 ? 7 : W - 31;
				g.fillStyle = tone("#191521");
				g.fillRect(hx - 1, 8, 26, 26);
				g.fillStyle = tone(tint);
				g.fillRect(hx, 32, 24, 1);
				head(g, f, skin, hx, 9, side);
			}
			if (V.st === "intro") {
				var role = f.name === f.art.name ? styles[f.art.id] : f.art.name;
				text(g, role, side === 1 ? 7 : W - 7, 37, 1, W / 2 - 12, side === 1 ? "left" : "right");
			}
		}
		function power(g, text, f, W, H, side) {
			var width = Math.min(65, Math.floor(W * 0.27)),
				x = side === 1 ? 8 : W - width - 8,
				y = H - 11;
			g.fillStyle = tone("#171421");
			g.fillRect(x - 1, y - 2, width + 2, 7);
			g.fillStyle = tone("#6d686e");
			g.fillRect(x, y - 1, width, 1);
			g.fillStyle = tone("#403747");
			g.fillRect(x, y, width, 3);
			var n = Math.round((width * f.meter) / 100);
			g.fillStyle = tone(f.meter >= 96 ? "#fff4a5" : f.art.color);
			g.fillRect(side === 1 ? x : x + width - n, y, n, 3);
			g.fillStyle = tone("#171421");
			for (var i = 1; i < 4; i++) {
				g.fillRect(x + Math.floor((i * width) / 4), y, 1, 3);
			}
			if (f.meter >= 96) {
				text(g, "SUPER", side === 1 ? x : x + width, y - 10, 1, width, side === 1 ? "left" : "right");
			}
		}
		function draw(g, skin, text) {
			paintingEra = skin.era;
			var unit = Math.min(G.H / 180, G.W / 205),
				W = G.W / unit,
				H = G.H / unit,
				tall = H > W;
			var a = V.a,
				b = V.b,
				id = G.stage.theme.id,
				floor = H * 0.855,
				center = (a.x + b.x) / 2;
			var zoom = Math.min(1, (W - 22) / (Math.abs(a.x - b.x) + 85));
			if (V.st === "finish") {
				zoom *= 1 + 0.07 * Math.sin(Math.PI * Math.min(1, V.t / 2.58));
			}
			// Pull back on a launch so the airborne fighter clears the life bars.
			zoom = Math.min(zoom, (floor - 36) / Math.max(a.y + 92, b.y + 92));
			var camera = clamp(center, Math.min(152, W / (2 * zoom)), Math.max(152, 304 - W / (2 * zoom)));
			var follow = V.st === "result" ? 1 : V.st === "finish" ? mix(0.58, 1, V.t / 0.8) : 0.58;
			camera = mix(camera, center, follow);
			var bg = bitmap(id, skin),
				leftArt = bitmap(a.art.id, skin),
				rightArt = bitmap(b.art.id, skin);
			g.save();
			g.translate(0, -G.yo);
			g.scale(unit, unit);
			g.imageSmoothingEnabled = false;
			g.fillStyle = tone("#211e32");
			g.fillRect(0, 0, W, H);
			if (bg) {
				var scale = Math.max(W / 480, H / 270) * 1.13,
					bw = 480 * scale,
					bh = 270 * scale;
				var bx = (W - bw) * 0.5 - clamp((camera - 152) * 0.4, -(bw - W) / 2, (bw - W) / 2);
				g.drawImage(bg, Math.round(bx), Math.round(clamp(floor - bh * 0.85, H - bh, 0)), Math.ceil(bw), Math.ceil(bh));
			}
			if (!skin.era.map && skin.time === "night") {
				g.fillStyle = "rgba(23,22,66,.19)";
				g.fillRect(0, 0, W, H);
			} else if (!skin.era.map && skin.time === "sunset") {
				g.fillStyle = "rgba(197,89,44,.12)";
				g.fillRect(0, 0, W, H);
			}
			atmosphere(g, id, W, H);
			if (V.st === "finish") {
				g.fillStyle = "rgba(12,7,23," + 0.52 * Math.min(1, V.t / 0.5, Math.max(0, (2.58 - V.t) / 0.35)) + ")";
				g.fillRect(0, 0, W, H);
			}
			g.save();
			g.translate(Math.round(W / 2 - camera * zoom), Math.round(floor * (1 - zoom)));
			g.scale(zoom, zoom);
			function fighter(f, im) {
				var p = pose(f),
					dir = f.dir,
					h = f.y;
				var idle = p === 0,
					bob = idle ? Math.round(Math.sin(G.T * 5 + f.phase)) : 0;
				var px = f.x,
					py = floor - h + bob;
				if (f.action && f.action.t < f.action.m.beats[0] * 0.65) {
					px -= dir * 3;
				}
				if (p === 3 && f.impulse > 0) {
					px += Math.sin(f.impulse * 27) * 2;
				}
				var ghost =
					(f.action && f.action.m.trail && f.action.t > 0.12 && f.action.t < 0.46) ||
					(V.st === "finish" && f === V.won && V.t > 0.8 && V.t < 1.75 && /relay|vesper|jackal/.test(f.art.id));
				if (ghost) {
					g.save();
					g.globalAlpha = 0.23;
					sprite(g, im, p, px - dir * 12, py + 2, dir);
					g.restore();
				}
				sprite(g, im, p, px, py, dir);
				if (V.st === "fight") {
					strikeFx(g, f, floor);
				}
			}
			[a, b].forEach(function (f) {
				var r = Math.max(12, 29 - f.y * 0.13);
				ellipse(g, "rgba(9,7,18,.55)", f.x, floor + 1, r, 4);
			});
			if (a.y > b.y || (V.st === "finish" && V.won === a)) {
				fighter(b, rightArt);
				fighter(a, leftArt);
			} else {
				fighter(a, leftArt);
				fighter(b, rightArt);
			}
			V.shots.forEach(function (s) {
				var x = s.x,
					y = floor - s.y,
					col = s.owner.art.color,
					wave = Math.sin(s.t * 24);
				poly(g, "#2a564d", [x - s.dir * 28, y - 4, x + s.dir * 5, y - 7, x + s.dir * 10, y, x, y + 7, x - s.dir * 22, y + 3]);
				poly(g, col, [x - s.dir * 23, y + wave * 3, x, y - 6, x + s.dir * 8, y, x, y + 5]);
				ellipse(g, "#e5fff0", x, y, 5, 3);
			});
			if (V.st === "finish") {
				signatureFx(g, V.won, V.lost, floor);
			}
			V.effects.forEach(function (e) {
				paintEffect(g, e, floor);
			});
			g.restore();
			bars(g, text, a, W, 1, skin);
			bars(g, text, b, W, -1, skin);
			poly(g, "#100d19", [W / 2 - 16, 5, W / 2 + 16, 5, W / 2 + 12, 24, W / 2 - 12, 24]);
			display(g, String(Math.ceil(V.clock)), W / 2, 15, 18, "#ffdb80", 28);
			if (V.st === "fight" || V.st === "intro") {
				power(g, text, a, W, H, 1);
				power(g, text, b, W, H, -1);
			}
			if (V.st === "fight") {
				[a, b].forEach(function (f) {
					if (f.labelT > 0) {
						var left = f === a;
						text(g, f.label, left ? 9 : W - 9, 39, 1, W / 2 - 12, left ? "left" : "right");
					}
				});
			} else if (V.st === "intro") {
				var top = tall ? H * 0.32 : 50;
				if (V.t < 1.18) {
					poly(g, "rgba(18,14,27,.86)", [W / 2 - 63, top - 10, W / 2 + 68, top - 10, W / 2 + 63, top + 13, W / 2 - 68, top + 13]);
					display(g, "BOUT " + String(V.round).padStart(2, "0"), W / 2, top, 19, "#ffdd89", 105);
					text(g, venues[id].toUpperCase(), W / 2, top + 18, 1, 150, "center");
				} else {
					display(g, "FIGHT!", W / 2, top + 8, 31, "#fff0af", 120);
				}
			} else if (V.st === "finish") {
				if (V.t > 0.82) {
					display(g, V.won.art.finish, W / 2, tall ? H * 0.42 : H - 14, 21, "#ffe3a0", W - 32);
				}
			} else {
				var w = V.won,
					cy = tall ? H * 0.34 : 49;
				display(g, V.timed ? "TIME UP" : "K.O.", W / 2, cy, 22, "#ffc465", 90);
				if (V.t > 0.32) {
					var band = Math.min(W - 20, Math.max(112, Array.from(w.name).length * 7 + 72)),
						bx = (W - band) / 2,
						by = tall ? cy + 15 : H - 30;
					poly(g, "#211a28", [bx + 4, by, bx + band, by, bx + band - 4, by + 25, bx, by + 25]);
					g.fillStyle = tone(w.art.color);
					g.fillRect(bx + 4, by, band - 5, 1);
					head(g, w, skin, bx + 3, by + 1, 1);
					text(g, w.name + " WINS", bx + 30, by + 4, 1, band - 31);
					text(g, w.wins >= 5 ? "RETIRED" : w.wins + " WIN STREAK", bx + 30, by + 15, 1, band - 31);
					var leaders = Object.keys(V.board)
						.sort(function (x, y) {
							return V.board[y] - V.board[x];
						})
						.slice(0, 3);
					if (leaders.length && (tall || V.t > 1.55)) {
						var listY = tall ? by + 37 : Math.max(65, cy + 18);
						leaders.forEach(function (name, i) {
							var xx = tall ? W / 2 : 8;
							var msg = i + 1 + ". " + name + " " + V.board[name];
							text(g, msg, xx, listY + i * 10, 1, Math.min(103, W * 0.47), tall ? "center" : "left");
						});
					}
				}
			}
			g.restore();
		}
		return { arena: arena, ready: ready, step: step, draw: draw };
	}
	window.SSO.arcadeFight = { create: create, venues: venues };
})();
