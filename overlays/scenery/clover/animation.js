/* Painted cels share a paw baseline. Each little scene stages the prop, the rabbit's gaze and the follow-through. */
(function () {
	"use strict";
	var cell = 320, ground = 209, home = 172, size = 161;
	var cel = { sit: 0, listen: 1, eat: 2, leap: 3, nuzzle: 4, sleep: 5, coil: 6, land: 7, wash: 8, forage: 9, ball: 10, carrot: 11, blink: 12, nibble: 13, full: 14,
		berry: 15, apple: 16, greens: 17, tug: 18, flop: 19, daisy: 20 };
	var servings = { carrot: "A carrot from ", berry: "A strawberry from ", apple: "An apple slice from ", greens: "Fresh clover from ", tug: "A carrot from ", picnic: "A picnic from " };
	var flowers = ["Bluebells", "Poppies", "Sunflowers", "Clover", "Cosmos", "Daisies"];
	var nestNotes = ["Someone is collecting twigs", "The robin finished her nest", "Three little blue eggs!", "The first chick hatched!", "Two hungry little beaks", "Someone is trying their wings"];
	var plots = [[103, 189], [277, 182], [195, 182]];
	var basketX = 166, toyX = 296;
	var giftNames = { ball: "A willow ball", radish: "A plush radish", quilt: "A patchwork quilt", basket: "A wicker bed" };
	var captions = { treat: "A carrot from ", toy: "A ball from ", pet: "A head rub from ", hop: "A hop for " };
	var plurals = { treat: " treats", toy: " willow balls", pet: " head rubs", hop: " happy hops" };
	function unit(n) { return Math.min(1, Math.max(0, n)); }
	function ease(n) { n = unit(n); return n * n * (3 - 2 * n); }
	function mix(a, b, n) { return a + (b - a) * n; }
	function oval(g, x, y, w, h, color) {
		g.fillStyle = color;
		g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI); g.fill();
	}

	SSO.cloverMeadow = function (host, mood, names, garden, feedHint, sleepBetween) {
		var sc = SSO.kit.scene(host, { transparent: true, fps: 30, paced: true });
		sc.cv.setAttribute("role", "img");
		var atlas = new Image(), meadow = new Image(), base = SSO.assetBase() + "overlays/scenery/clover/";
		atlas.src = base + "clover.webp"; meadow.src = base + "meadow.webp";
		var picnic = new Image(), plants = new Image(), wildlife = new Image();
		picnic.src = base + "picnic.webp"; plants.src = base + "garden.webp"; wildlife.src = base + "visitors.webp";
		var nests = new Image(); nests.src = base + "nest.webp";
		var gifts = new Image(); gifts.src = base + "keepsakes.webp";
		var queue = [], active, elapsed = 0, idleTime = 0, idleFrom = home, from = home, x = home, facing = 1;
		var idleMood = "", routine = "", habits = [], idleLength = 0, nextHint = 0, hintUntil = 0;
		var pose, lift, tilt, stretch, ear, now, status = "", lastGrowth = garden().steps, unfurl = -10;
		var playingWith = "", toyNudge = 0, tucked = false, memory = "", lastMemory = "", memoryAt = 0, nextMemory = 18;
		var bubbleRight = true, bubbleY = 0, bubbleLast = -10;
		function label(value) {
			if (status === value) return;
			status = value;
			sc.cv.setAttribute("aria-label", "Clover the garden bunny: " + value);
		}
		function start(scene) {
			elapsed = pose === "sleep" ? -0.8 : 0;
			idleMood = ""; active = scene; from = x;
			label(scene.action);
		}
		function play(action, name, dish, familiar, growth, guest, nest, gift) {
			var scene = { action: action, name: name, count: 1, dish: dish || "carrot", familiar: familiar, friend: familiar && name, growth: growth, guest: guest, nest: nest, gift: gift, giver: name };
			if (!active) { start(scene); return; }
			// Show individual rewards first. Group a rush of the same reward and credit the whole batch.
			if (queue.length >= 4) {
				var batch = queue.find(function (s) { return s.action === action; });
				if (batch) {
					batch.count++;
					if (guest) batch.guest = guest;
					if (growth) batch.growth = growth;
					if (nest != null) batch.nest = nest;
					if (familiar && !batch.familiar) { batch.familiar = true; batch.friend = name; }
					if (gift && (!batch.gift || gift.bed || !batch.gift.bed)) { batch.gift = gift; batch.giver = name; }
					return;
				}
			}
			queue.push(scene);
		}
		function clear() {
			if (active) idleMood = "";
			active = null; queue.length = 0;
		}

		// The upper part of a cel can bend at the ears while the paws stay planted.
		function stamp(g, frame, w, bend, split) {
			var image = atlas;
			if (frame >= 15) {
				if (picnic.naturalWidth) { image = picnic; frame -= 15; }
				else frame = cel.sit;
			}
			var sx = frame % 3 * cell, sy = Math.floor(frame / 3) * cell;
			if (!bend) { g.drawImage(image, sx, sy, cell, cell, -w / 2, -w, w, w); return; }
			var edge = Math.round(cell * split), top = w * edge / cell, joint = top - w;
			// An underlap keeps subpixel antialiasing from opening a hairline through the fur.
			var lower = edge - 4, lowerHeight = w * (cell - lower) / cell;
			g.drawImage(image, sx, sy + lower, cell, cell - lower, -w / 2, -lowerHeight, w, lowerHeight);
			g.save(); g.transform(1, 0, bend, 1, -bend * joint, 0);
			g.drawImage(image, sx, sy, cell, edge, -w / 2, -w, w, top);
			g.restore();
		}
		function prop(g, frame, px, py, w, angle) {
			g.save(); g.translate(px, py); g.rotate(angle || 0);
			// Props rotate around their painted centre inside the bottom-aligned atlas cell.
			g.translate(0, w * (frame === cel.ball ? 0.23 : 0.26));
			stamp(g, frame, w); g.restore();
		}
		function giftSprite(g, item, px, py, width, angle, rim) {
			if (item.kind === "ball") { prop(g, cel.ball, px, py - 9, 49, angle); return; }
			if (!gifts.naturalWidth) return;
			var cell = 288, col = item.kind === "quilt" ? 0 : item.kind === "basket" ? 1 : 2;
			var row = Date.now() >= item.since + (item.until - item.since) * 2 / 3 ? 1 : 0;
			// Draw just the near rim over Clover's paws when she is tucked inside the basket.
			var band = rim ? 34 : cell, h = width * band / cell;
			g.save(); g.translate(px, py);
			if (angle) { g.translate(0, -width / 2); g.rotate(angle); g.translate(0, width / 2); }
			g.drawImage(gifts, col * cell, row * cell + cell - band, cell, band, -width / 2, -h, width, h);
			g.restore();
		}
		function bedTag(g, item, width) {
			if (!names || !item.giver || !gifts.naturalWidth) return;
			var initial = Array.from(item.giver)[0];
			g.save(); g.translate(basketX + width * 0.39, ground + 1); g.rotate(-0.12);
			g.beginPath(); g.moveTo(-8, -7); g.lineTo(7, -7); g.lineTo(8, 6); g.quadraticCurveTo(0, 9, -8, 6); g.closePath();
			g.fillStyle = "#f3dfb8"; g.fill(); g.lineWidth = 1; g.strokeStyle = "#977354"; g.stroke();
			g.beginPath(); g.moveTo(-6, -5); g.lineTo(-4, -5); g.moveTo(4, -5); g.lineTo(6, -5); g.stroke();
			g.fillStyle = "#684739"; g.font = "italic bold 12px Georgia,serif"; g.textAlign = "center"; g.textBaseline = "middle";
			g.fillText(initial, 0, 1, 12); g.restore();
		}
		function thought(g, name, age) {
			if (!names || !name || age < 0 || age >= 3.8) return;
			g.save(); g.globalAlpha = Math.min(ease(age / 0.28), ease((3.8 - age) / 0.45));
			g.font = "italic bold 16px Georgia,serif"; g.textAlign = "left"; g.textBaseline = "middle";
			var ink = Math.min(117, g.measureText(name).width), w = ink + 35;
			var low = pose === "sleep" || pose === "flop" || pose === "forage" || pose === "tug" || pose === "land";
			var targetY = low ? 93 : pose === "coil" ? 70 : 43;
			if (now - bubbleLast > 0.4) { bubbleRight = x < 191; bubbleY = targetY; }
			else bubbleY += (targetY - bubbleY) * unit((now - bubbleLast) * 9);
			bubbleLast = now;
			var right = bubbleRight, bx = right ? Math.min(378 - w, x + 32) : Math.max(6, x - w - 30);
			var by = bubbleY, tail = right ? bx + 10 : bx + w - 10;
			g.fillStyle = "#fff5de"; g.strokeStyle = "#866d50"; g.lineWidth = 1.4;
			g.beginPath(); g.moveTo(bx + 13, by); g.quadraticCurveTo(bx - 2, by + 1, bx, by + 15);
			g.quadraticCurveTo(bx + 1, by + 28, bx + 16, by + 28); g.lineTo(bx + w - 15, by + 27);
			g.quadraticCurveTo(bx + w + 1, by + 26, bx + w, by + 13); g.quadraticCurveTo(bx + w, by, bx + w - 15, by);
			g.closePath(); g.fill(); g.stroke();
			oval(g, tail, by + 32, 3.7, 3, "#fff5de"); oval(g, tail + (right ? -6 : 6), by + 38, 2, 1.6, "#fff5de");
			g.save(); g.beginPath(); g.rect(bx, by, w * ease(age / 0.67), 28); g.clip();
			g.fillStyle = "#574331"; g.fillText(name, bx + 10, by + 14, ink);
			heart(g, bx + w - 13, by + 14, 4.2); g.restore(); g.restore();
		}
		function hop(t, origin, dest, height) {
			var p = unit(t), flight = unit((p - 0.17) / 0.67);
			facing = dest >= origin ? 1 : -1;
			x = mix(origin, dest, ease(flight));
			lift = height * 4 * flight * (1 - flight);
			if (p < 0.17) { pose = "coil"; stretch = 1 - 0.06 * Math.sin(Math.PI * p / 0.17); }
			else if (p < 0.64) { pose = "leap"; tilt = -0.08 + 0.12 * flight; }
			else if (p < 0.85) { pose = "land"; tilt = 0.06 * (1 - flight); }
			else { pose = "coil"; stretch = 1 - 0.09 * Math.sin(Math.PI * (p - 0.85) / 0.15); }
		}
		function heart(g, px, py, r) {
			g.save(); g.translate(px, py); g.scale(r, r); g.fillStyle = "#d8797c"; g.strokeStyle = "#884e4d"; g.lineWidth = 0.13;
			g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-0.4, 0.5, -1.4, -0.12, -0.86, -0.7);
			g.bezierCurveTo(-0.5, -1.08, -0.12, -0.87, 0, -0.55); g.bezierCurveTo(0.58, -1.5, 1.81, -0.55, 0, 1);
			g.fill(); g.stroke(); g.restore();
		}
		function affection(g, t) {
			for (var i = 0; i < 3; i++) {
				var age = t - i * 0.45;
				if (age < 0 || age > 1.5) continue;
				g.save(); g.globalAlpha = Math.sin(Math.PI * age / 1.5);
				heart(g, x + facing * (42 + i * 6 + Math.sin(age * 3 + i) * 5), ground - 94 - age * 29, 4 + i * 0.7);
				g.restore();
			}
		}
		function gardenSprite(g, tile, px, py, w, tilt, flip) {
			if (!plants.naturalWidth) return;
			g.save(); g.translate(px, py); g.rotate(tilt || 0);
			if (flip) g.scale(-1, 1);
			g.drawImage(plants, (tile % 4) * 144, Math.floor(tile / 4) * 144, 144, 144, -w / 2, -w, w, w);
			g.restore();
		}
		function flowerBed(g) {
			var bed = garden();
			if (bed.nest >= 0 && nests.naturalWidth) {
				g.drawImage(nests, (bed.nest % 3) * 144, Math.floor(bed.nest / 3) * 144, 144, 144, 22, 100, 81, 81);
			}
			if (bed.steps !== lastGrowth) { lastGrowth = bed.steps; unfurl = now; }
			bed.beds.forEach(function (plant, i) {
				var h = plant.stage === 1 ? 28 : plant.stage === 2 ? 40 : 61;
				if (i === Math.floor((bed.steps - 1) / 3) % 3) h *= 0.35 + 0.65 * ease((now - unfurl) / 1.6);
				gardenSprite(g, plant.stage < 3 ? plant.stage - 1 : plant.flower, plots[i][0], plots[i][1], h, Math.sin(now * 1.4 + i) * 0.028);
			});
		}
		// A robin glides down, folds its wings, hops twice to the crumbs and pecks before taking off.
		function robin(g, t, perch) {
			if (t < 0 || t > 5.6) return;
			var entry = ease(t / 1.35), exit = ease((t - 4.3) / 1.3);
			var flight = t < 1.35 || t > 4.3;
			var px = mix(403, perch + 15, entry) - 15 * ease((t - 1.45) / 1.0) - 180 * exit;
			var bounce = Math.sin(Math.PI * unit((t - 1.4) / 0.46)) + Math.sin(Math.PI * unit((t - 1.88) / 0.42));
			var py = ground - 3 - (1 - entry) * 122 - exit * 150 - 7 * bounce;
			if (flight) py += Math.sin(t * 14) * 1.8;
			var peck = flight || t < 2.4 ? 0 : -0.38 * Math.pow(Math.max(0, Math.sin(t * 7)), 2);
			gardenSprite(g, flight ? 9 : 8, px, py, flight ? 47 : 39, peck);
		}
		function visitor(g, kind, t, perch) {
			if (kind === "robin") { robin(g, t, perch); return; }
			if (!wildlife.naturalWidth || t < 0 || t >= 5.6) return;
			var col = ["mouse", "hedgehog", "squirrel"].indexOf(kind);
			if (col < 0) return;
			var entry = ease(t / 1.65), exit = ease((t - 3.95) / 1.65);
			var px = mix(419, perch, entry) + (419 - perch) * exit;
			var watching = t >= 1.65 && t <= 3.95;
			var cycle = Math.sin(t * (col === 1 ? 14 : 11)), bounce = col === 1 ? 1.4 : col === 0 ? 3 : 9;
			var h = [51, 61, 76][col], py = ground - 1 - (watching ? 0 : Math.abs(cycle) * bounce);
			g.save(); g.translate(px, py); if (exit > 0) g.scale(-1, 1);
			g.rotate(watching ? 0.025 * Math.sin(t * 5) : cycle * 0.05);
			g.drawImage(wildlife, col * 144, watching ? 144 : 0, 144, 144, -h / 2, -h, h, h);
			g.restore();
		}
		function picnicMeal(g, t, dish) {
			var destination = dish === "berry" ? 216 : dish === "apple" ? 145 : dish === "greens" ? 121 : 182;
			var left = dish === "apple" || dish === "greens";
			if (t < 0.55) { pose = "listen"; facing = left ? -1 : 1; }
			else if (t < 1.55) hop(t - 0.55, from, destination, dish === "berry" ? 36 : 19);
			else { x = destination; facing = left ? -1 : 1; pose = "forage"; }
			var nose = destination + (left ? -40 : 40);
			if (dish === "picnic") {
				robin(g, t - 0.8, 259);
				if (t >= 1.8) pose = t < 3 ? "eat" : t < 4.2 ? "nibble" : "listen";
				if (t > 2.8 && t < 5.3) {
					for (var i = 0; i < 4; i++) {
						var p = unit((t - 2.8 - i * 0.1) / 0.7);
						if (p > 0 && t < 4.2 + i * 0.3) oval(g, mix(x + 32, 237 + i * 3, p), mix(ground - 58, ground - 3, p * p), 2, 1.4, "#c87938");
					}
				}
				return 6.6;
			}
			if (t < 1.9 && (dish === "apple" || dish === "berry")) {
				var roll = ease(t / 1.4);
				var arc = dish === "berry" ? 32 * Math.abs(Math.sin(roll * Math.PI * 2)) * (1 - roll) : 5 * Math.sin(roll * Math.PI);
				gardenSprite(g, dish === "berry" ? 10 : 11, mix(left ? 14 : 367, nose, roll), ground - arc - 4, 27, (1 - roll) * (left ? -2.8 : 2));
			}
			if (t >= 1.9) {
				pose = dish; ear = Math.sin(t * 11) * 0.024;
				tilt = Math.sin(t * (dish === "tug" ? 9 : 7)) * (dish === "tug" ? 0.08 : 0.024);
				if (dish === "tug") {
					if (t < 3.35) x += 3 * Math.sin(t * 9);
					else if (t < 3.85) { x -= 27 * ease((t - 3.35) / 0.5); pose = "flop"; }
					else { x -= 27; pose = t < 4.25 ? "flop" : "eat"; }
				} else if (t > 4.2) pose = dish === "berry" ? "wash" : dish === "greens" ? "flop" : "full";
			}
			return 5.55;
		}
		function treat(g, t) {
			var dish = 251;
			facing = 1;
			if (t < 0.6) pose = "listen";
			else if (t < 1.48) hop((t - 0.6) / 0.88, from, dish, 22);
			else {
				x = dish;
				if (t < 1.95) pose = "forage";
				else if (t < 3.05) pose = "eat";
				else if (t < 4.1) pose = "nibble";
				else pose = "full";
			}
			if (t < 1.95) {
				var drop = ease(t / 0.88);
				prop(g, cel.carrot, mix(352, dish + 43, drop), mix(80, ground - 14, drop) - 29 * Math.sin(drop * Math.PI), 62, -1.1 + drop * 1.35);
			}
			if (pose === "eat" || pose === "nibble") {
				var chew = Math.sin((t - 1.95) * 14);
				stretch *= 1 + chew * 0.014; tilt = chew * 0.012; ear += chew * 0.021;
				for (var i = 0; i < 3; i++) {
					var crumb = ((t - 1.95) * 1.5 + i / 3) % 1;
					oval(g, x + 37 + i * 3 + crumb * 9, ground - 56 + crumb * crumb * 42, (1 - crumb) * 2 + 0.2, 1.2, "#cf8545");
				}
			}
			return 5.1;
		}
		function toy(g, t) {
			var contact = from + 44, end = from < 166 ? 264 : 108, direction = end > from ? 1 : -1;
			var roll = ease(t / 0.95), rebound = ease((t - 1.16) / 1.05), ballX = mix(mix(346, contact, roll), end + direction * 45, rebound);
			if (t < 1.3) { pose = t < 0.85 ? "listen" : "forage"; facing = 1; }
			else if (t < 2.35) hop((t - 1.3) / 1.05, from, end, 32);
			else { x = end; facing = direction; pose = t < 3.15 ? "forage" : "nuzzle"; }
			var tap = ease((t - 2.7) / 1.2);
			ballX += direction * 28 * tap;
			var bounce = 14 * Math.abs(Math.sin(roll * 2 * Math.PI)) * (1 - roll) + 16 * Math.sin(rebound * Math.PI);
			var kind = active.gift && active.gift.toy || "ball", saved = garden().toy;
			var stays = saved && saved.kind === kind;
			if (stays) ballX = mix(ballX, toyX, ease((t - 3.5) / 1));
			playingWith = kind;
			g.save(); g.globalAlpha = stays ? 1 : 1 - ease((t - 3.8) / 0.65);
			giftSprite(g, stays ? saved : { kind: kind }, ballX, ground + 5 - bounce, 37, (ballX - (stays ? toyX : 346)) / (kind === "ball" ? 14 : 62));
			g.restore();
			return 4.5;
		}
		function greeting(t) {
			var dest = from <= home ? 240 : 126;
			if (t < 0.38) pose = "listen";
			else if (t < 1.25) hop((t - 0.38) / 0.87, from, dest, 43);
			else if (t < 1.5) pose = "coil";
			else if (t < 2.27) hop((t - 1.5) / 0.77, dest, home, 27);
			else { x = home; facing = 1; pose = "nuzzle"; }
			return 3.3;
		}
		function nap(g, t) {
			pose = "sleep"; facing = 1;
			for (var i = 0; i < 2; i++) {
				var p = (t / 3.6 + i * 0.5) % 1;
				g.save(); g.globalAlpha = 0.85 * Math.sin(Math.PI * p);
				g.font = "italic bold " + (10 + p * 6) + "px Georgia,serif";
				g.lineWidth = 2; g.strokeStyle = "#665747"; g.fillStyle = "#fff6df";
				var xx = x + 55 + p * 13, yy = ground - 45 - p * 27;
				g.strokeText("z", xx, yy); g.fillText("z", xx, yy); g.restore();
			}
		}
		function butterfly(g, t) {
			var px = 90 + Math.sin(t * 1.8) * 19, py = 133 - Math.sin(t * 1.4) * 12;
			g.save(); g.globalAlpha = Math.min(ease(t * 2), ease((6 - t) * 2));
			g.translate(px, py); g.rotate(-0.4 + Math.sin(t * 3) * 0.22);
			var wing = 2.6 + 2 * Math.sin(t * 20);
			oval(g, -wing / 2, -2, wing, 4.5, "#d39449"); oval(g, wing / 2, -2, wing, 4.5, "#f3cc79");
			oval(g, 0, 0, 0.8, 3.2, "#624c34"); g.restore();
		}
		function idle(g, dt) {
			if (sleepBetween) {
				var dest = garden().bed ? basketX : home;
				if (idleMood !== "sleep") { idleMood = "sleep"; idleFrom = x; idleTime = 0; }
				idleTime += dt;
				if (Math.abs(idleFrom - dest) > 3 && idleTime < 0.85) { hop(idleTime / 0.85, idleFrom, dest, 14); return; }
				x = dest;
				if (garden().bed) { tucked = true; lift = 8; }
				// Fold down onto the paws before dozing off after a visit.
				var rest = idleTime - (Math.abs(idleFrom - dest) > 3 ? 0.85 : 0);
				if (status && status !== "sleepy" && rest < 0.58) {
					pose = rest < 0.26 ? "blink" : "coil";
					stretch = 1 - 0.05 * Math.sin(Math.PI * rest / 0.58);
					return;
				}
				label("sleepy"); nap(g, now); return;
			}
			var state = mood();
			if (idleMood !== state || idleTime >= idleLength) {
				var entering = idleMood !== state;
				idleMood = state; idleFrom = x; idleTime = 0;
				idleLength = 14 + Math.random() * 17;
				if (!habits.length) {
					habits = ["explore", "wash", "butterfly", "flop", "bowl"];
					if (garden().guest) habits.push("visitor");
					if (garden().nest >= 0) habits.push("nest");
					if (garden().toy) habits.push("keepsake");
				}
				var choices = habits.filter(function (item) { return item !== routine; });
				routine = SSO.kit.pick(choices.length ? choices : habits);
				habits.splice(habits.indexOf(routine), 1);
				if (state === "sleepy") {
					idleLength = (entering ? 28 : 46) + Math.random() * 24;
					if (entering) routine = "bowl";
				}
				if (feedHint && state === "content" && !garden().steps && now < 1) { routine = "welcome"; idleLength = 13; }
				label(state);
			}
			idleTime += dt;
			var t = idleTime;
			if (state === "sleepy") {
				t -= idleLength - 17;
				if (t < 0) {
					if (garden().bed && Math.abs(idleFrom - basketX) > 3 && idleTime < 1) { hop(idleTime, idleFrom, basketX, 15); return; }
					if (garden().bed) { x = basketX; tucked = true; lift = 8; }
					nap(g, now); return;
				}
				if (t < 1.5) { pose = "flop"; return; }
				if (garden().bed) idleFrom = basketX;
				t -= 1.5;
			}
			if (state === "bored") { pose = t < 2 ? "listen" : t < 7 ? "wash" : "flop"; return; }
			var searching = state === "hungry" || routine === "welcome" || (state === "sleepy" && routine === "bowl");
			var atFlowers = !searching && routine === "butterfly";
			var hasToy = routine === "keepsake" && garden().toy;
			var dest = searching || routine === "bowl" ? 248 : hasToy ? toyX - 43 : routine === "nest" ? 138 : atFlowers ? 124 : (idleFrom < home ? 201 : 147);
			if (t < 3) { pose = "sit"; }
			else if (t < 3.9) { hop((t - 3) / 0.9, idleFrom, dest, 14); }
			else {
				x = dest; facing = searching ? 1 : atFlowers ? -1 : facing;
				if (searching) pose = t % 6 < 3.7 ? "forage" : "listen";
				else if (hasToy && t < 9) { pose = t < 7 ? "forage" : "nuzzle"; facing = 1; toyNudge = Math.max(0, Math.sin((t - 3.9) * 3)); }
				else if (routine === "nest") { facing = -1; pose = t < 9 ? "listen" : "nuzzle"; }
				else if (routine === "visitor" && t < 9.5) { facing = 1; pose = "listen"; visitor(g, garden().guest, t - 3.9, x + 75); }
				else if (atFlowers && t < 9.9) { pose = "listen"; butterfly(g, t - 3.9); }
				else if (routine === "flop") pose = t < 5.5 ? "wash" : "flop";
				else if (routine === "wash" || t < 8) pose = routine === "wash" ? "wash" : "forage";
				if (searching && now >= nextHint) { hintUntil = now + 4; nextHint = now + 160; }
				if (searching && t % 9 < 3) {
					var p = t % 9 / 3;
					g.save(); g.globalAlpha = Math.sin(p * Math.PI) * 0.9;
					oval(g, x + 48, 86, 19, 17, "#fff5df"); oval(g, x + 37, 103, 3, 2.5, "#fff5df");
					var next = garden().craving;
					if (next === "berry" || next === "apple" || next === "greens") {
						gardenSprite(g, next === "berry" ? 10 : next === "apple" ? 11 : 5, x + 48, 96, 24, -0.15);
					} else prop(g, cel.carrot, x + 48, 85, 37, -0.15);
					g.restore();
				}
			}
		}
		function lettering(g, title, alpha) {
			g.save(); g.globalAlpha = unit(alpha); g.font = "bold 17px Georgia,serif"; g.textAlign = "center"; g.lineJoin = "round";
			var half = Math.min(175, g.measureText(title).width / 2);
			g.lineCap = "round"; g.strokeStyle = "rgba(47,28,17,.82)"; g.lineWidth = 24;
			g.beginPath(); g.moveTo(192 - half, 229); g.lineTo(192 + half, 229); g.stroke();
			g.strokeStyle = "#533e33"; g.lineWidth = 2; g.fillStyle = "#fff8e9";
			g.strokeText(title, 192, 235, 350); g.fillText(title, 192, 235, 350); g.restore();
		}
		sc.frame = function (g, dt, time) {
			now = time;
			var w = sc.cv.width, h = sc.cv.height, scale = Math.min(w / 384, h / 256);
			g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
			g.setTransform(scale, 0, 0, scale, (w - scale * 384) / 2, h - scale * 256);
			if (!atlas.naturalWidth || !meadow.naturalWidth) return;
			g.drawImage(meadow, 3, 126, 378, 126);
			flowerBed(g);
			var meadowItems = garden(), bedItem = meadowItems.bed, toyItem = meadowItems.toy;
			var bedWidth = bedItem && bedItem.kind === "basket" ? 180 : 157;
			if (bedItem) { giftSprite(g, bedItem, basketX, ground + 8, bedWidth); bedTag(g, bedItem, bedWidth); }
			playingWith = ""; toyNudge = 0; tucked = false;
			pose = "sit"; lift = 0; tilt = 0; stretch = 1; ear = 0;
			var duration = Infinity, reply = "", showGiver = true;
			if (active) {
				elapsed += dt;
				if (elapsed < 0) {
					pose = elapsed < -0.55 ? "sleep" : elapsed < -0.23 ? "coil" : "blink";
					stretch = 1 + Math.sin(Math.PI * (elapsed + 0.8) / 0.8) * 0.055;
				} else {
					switch (active.action) {
						case "treat":
							duration = active.dish === "carrot" ? treat(g, elapsed) : picnicMeal(g, elapsed, active.dish);
							showGiver = elapsed < duration;
							if (active.growth === 1 && elapsed >= 3.15 && showGiver) {
								reply = names && active.name ? active.name + " grew the first sprout" : "The first sprout!";
							}
							if (active.guest && elapsed >= duration) {
								var guestTime = elapsed - duration;
								pose = "listen"; facing = 1; tilt = 0; ear = 0;
								visitor(g, active.guest, guestTime, Math.min(x + 75, 331));
								if (guestTime < 4.5) reply = "A " + active.guest + " came to visit";
							}
							if (active.guest) duration += 5.6;
							if (active.nest != null) {
								if (elapsed >= duration) {
									var look = elapsed - duration;
									if (look < 1.15) hop(look / 1.15, x, 143, 23);
									else { x = 143; facing = -1; pose = look < 3 ? "listen" : "nuzzle"; }
									reply = nestNotes[active.nest];
								}
								duration += 4.2;
							}
							if (active.familiar || active.growth && active.growth % 3 === 0) {
								if (elapsed >= duration) {
									pose = "daisy"; facing = 1; ear = 0; tilt = -0.035 * Math.sin((elapsed - duration) * 3);
									var bed = garden().beds[Math.floor((active.growth - 1) / 3) % 3];
									reply = "";
									if (names && active.friend) reply = "A daisy for " + active.friend;
									else if (bed && active.growth % 3 === 0) reply = flowers[bed.flower - 2] + " in bloom";
								}
								duration += 2.35;
							}
							break;
						case "toy": duration = toy(g, elapsed); break;
						case "hop": duration = greeting(elapsed); break;
						case "pet":
							pose = elapsed < 0.46 ? "listen" : "nuzzle";
							tilt = -0.055 * Math.sin(elapsed * 4); ear = 0.08 * Math.sin(elapsed * 4);
							affection(g, elapsed - 0.32); duration = 3.65; break;
						case "keepsake": duration = 0; showGiver = false; break;
					}
					var present = active.gift && (active.gift.bed || (active.action !== "toy" && active.gift.toy));
					var item = present && (active.gift.bed ? bedItem : toyItem);
					if (item && item.kind === present) {
						var age = elapsed - duration;
						if (age >= 0) {
							// Fix the takeoff point once; the preceding action can end in a different spot each time.
							if (active.takeoff == null) active.takeoff = x;
							var dest = active.gift.bed ? basketX : toyX - 44;
							if (age < 0.95) hop(age / 0.95, active.takeoff, dest, 17);
							else {
								x = dest; facing = 1;
								if (active.gift.bed) { tucked = true; lift = 8; nap(g, now); }
								else { pose = "forage"; toyNudge = Math.max(0, Math.sin((age - 0.95) * 3)); }
							}
							reply = giftNames[present] + " for Clover";
						}
						duration += 4.6;
					}
				}
			} else { idle(g, dt); }
			if (toyItem && toyItem.kind !== playingWith) giftSprite(g, toyItem, toyX + 6 * toyNudge, ground + 5 - toyNudge * 2, 37, toyNudge * 0.24);

			if (pose === "sit" && now % 4.65 > 4.45) pose = "blink";
			var sleeping = pose === "sleep", breath = Math.sin(now * (sleeping ? 2.1 : 3.4));
			if (pose === "wash" || pose === "forage") tilt += 0.039 * Math.sin(now * (pose === "wash" ? 8 : 5));
			stretch += breath * (sleeping ? 0.023 : 0.009);
			var shadow = 1 - 0.48 * lift / 45;
			oval(g, x, ground - 1, (sleeping ? 60 : 44) * shadow, 5 * shadow, "rgba(68,66,40,.18)");
			g.save(); g.translate(x, ground - lift); g.scale(facing, 1); g.rotate(tilt); g.scale(1 / Math.sqrt(stretch), stretch);
			var earsUp = pose === "sit" || pose === "listen" || pose === "nuzzle" || pose === "eat" || pose === "wash";
			if (earsUp) {
				var twitch = (now + 1.2) % 4.9;
				if (twitch < 0.52) ear += 0.11 * Math.sin(twitch * 16) * Math.sin(Math.PI * twitch / 0.52);
			}
			stamp(g, cel[pose], size, ear, pose === "listen" ? 0.46 : 0.36); g.restore();
			if (tucked && bedItem && bedItem.kind === "basket") {
				giftSprite(g, bedItem, basketX, ground + 8, bedWidth, 0, true); bedTag(g, bedItem, bedWidth);
			}
			if (!active && names && now >= nextMemory) {
				var wall = Date.now(), remembered = meadowItems.supporters.filter(function (p) { return p.name && p.until > wall; });
				var other = remembered.filter(function (p) { return p.name !== lastMemory; });
				var owner = tucked && bedItem ? bedItem.giver : toyNudge && toyItem ? toyItem.giver : "";
				var chosen = owner && owner !== lastMemory ? owner : remembered.length ? SSO.kit.pick(other.length ? other : remembered).name : owner;
				if (!chosen) chosen = toyItem && toyItem.giver || bedItem && bedItem.giver;
				if (chosen) { memory = lastMemory = chosen; memoryAt = now; }
				nextMemory = now + (chosen ? 82 + Math.random() * 55 : 16);
			}
			if (active && active.gift && (active.takeoff != null || active.action === "toy" && active.gift.toy === "radish")) {
				if (active.thoughtAt == null) active.thoughtAt = now;
				thought(g, active.giver, now - active.thoughtAt - 0.35);
			} else if (!active && memory) thought(g, memory, now - memoryAt);
			if (active && (reply || (showGiver && ((names && active.name) || active.count > 1)))) {
				var caption = active.action === "treat" ? servings[active.dish] : captions[active.action];
				var title = active.count > 1 ? active.count + plurals[active.action] + " for Clover" : caption + active.name;
				if (active.action === "toy" && active.count === 1 && active.gift && active.gift.toy === "radish") title = "A plush radish for Clover";
				var fade = sleepBetween ? (elapsed + 0.32) / 0.32 : elapsed / 0.25;
				lettering(g, reply || title, Math.min(ease(fade), ease((duration - elapsed) / 0.5)));
			} else if (!active && feedHint && hintUntil > now) lettering(g, feedHint, Math.min(ease((now - hintUntil + 4) / 0.3), ease((hintUntil - now) / 0.5)));
			if (active && elapsed >= duration) {
				active = null; idleMood = "";
				if (queue.length) start(queue.shift());
			}
		};
		return { play: play, clear: clear };
	};
})();
