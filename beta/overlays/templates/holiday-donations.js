/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 */
(function () {
	"use strict";
	var fx = SSO.kit.donationEffects, part = fx.part, ease = fx.ease, progress = fx.progress;
	var sin = Math.sin, cos = Math.cos, pi = Math.PI, tau = 2 * pi;
	function pulse(t, start, end) { return sin(pi * progress(t, start, end)); }

	// The rounded end of the stick meets the drum. The shoulder and elbow follow the wrist.
	function drummerArm(g, p, side, lift, flourish) {
		var shoulderX = side * 33, shoulderY = -38;
		var handX = side * (53 + 12 * lift + 5 * flourish), handY = 24 - 42 * lift - 36 * flourish;
		var dx = handX - shoulderX, dy = handY - shoulderY, dist = Math.sqrt(dx * dx + dy * dy);
		var bend = Math.sqrt(Math.max(0, 33 * 33 - dist * dist / 4));
		var elbowX = (shoulderX + handX) / 2 + side * dy / dist * bend;
		var elbowY = (shoulderY + handY) / 2 - side * dx / dist * bend;
		var upperAngle = Math.atan2(shoulderX - elbowX, elbowY - shoulderY);
		var foreAngle = Math.atan2(elbowX - handX, handY - elbowY);
		part(g, p, 3, shoulderX, shoulderY, 27, 43, .5, .13, upperAngle);
		part(g, p, 4, elbowX, elbowY, 17, 42, .5, .12, foreAngle);
		g.save(); g.translate(handX, handY); g.scale(-side, 1);
		part(g, p, 5, 0, 0, 67, 7, .16, .5, .38 - 1.21 * lift - .97 * flourish);
		g.restore();
	}
	function nutcracker(g, art, t, p, seconds) {
		var enter = ease(t, 0, 1.12), leave = ease(t, 4.95, 5.96);
		var x = -310 * (1 - enter) + 320 * leave, walk = 1 - ease(t, .76, 1.21) + ease(t, 4.82, 5.29);
		var step = x / 19, bow = pulse(t, 4.27, 4.94);
		var flourish = pulse(t, 3.91, 4.39), playing = ease(t, .86, 1.34) * (1 - ease(t, 3.95, 4.15));
		// Accelerando into a double roll, then both sticks rise and the drummer bows.
		var roll = Math.max(0, t - 2.23), rhythm = 8.4 * t + 3.7 * roll * roll;
		var bounce = 2.5 * Math.abs(sin(rhythm)) * playing + 5 * Math.abs(sin(step)) * walk;
		fx.shadow(g, x, 149, 80, .52);
		g.save(); g.translate(x, -bounce);
		for (var s = -1; s <= 1; s += 2) {
			var swing = s * sin(step) * walk, footY = 145 - Math.max(0, swing) * 14;
			var footX = s * 16 + swing * 18;
			part(g, p, 6, s * 16, 42, 17, footY - 69, .5, 0, -swing * .21);
			part(g, p, 7, footX, footY, 31, 48, .44, 1, -.09 * swing);
		}
		g.rotate(-.035 * sin(step) * walk + .07 * bow);
		part(g, p, 1, 0, -51, 82, 111, .5, 0, 0);
		var nod = .027 * sin(rhythm) * playing + .17 * bow;
		g.save(); g.translate(0, -44 + 5 * bow); g.rotate(nod); g.scale(1, 1 - .12 * bow);
		part(g, p, 0, 0, 0, 86, 118, .5, 1, 0);
		part(g, p, 2, 0, -10 + 3 * (.5 + .5 * sin(rhythm)) * playing, 26, 27, .5, .20, 0);
		g.restore();
		fx.line(g, -25, -39, 35, 28, 4, "#d7a452");
		part(g, p, 8, 0, 23 + playing * Math.abs(sin(rhythm)) * 1.5, 109, 80, .5, 0, 0);
		for (var side = -1; side <= 1; side += 2) {
			var lift = .27 + .13 * side * sin(step) * walk + playing * (.26 + .47 * side * cos(rhythm));
			drummerArm(g, p, side, lift, flourish);
			var hit = Math.max(0, -side * cos(rhythm) - .79) * playing;
			if (hit > 0) { fx.star(g, side * 5, 36, hit * 30, "#ffe5a0"); }
		}
		g.restore();
	}

	function trainPosition(t) { return -496 * (1 - ease(t, -.12, 1.62)) + 540 * ease(t, 4.22, 6); }
	function northPole(g, art, t, p) {
		var x = trainPosition(t), angle = x / 21, rolling = 1 - ease(t, .87, 1.60) + ease(t, 4.23, 5.33);
		var rail = ease(t, 0, .59) * (1 - ease(t, 5.18, 6));
		g.save(); g.globalAlpha *= rail;
		for (var i = -7; i <= 7; i++) { fx.line(g, i * 31 - 6, 107, i * 31 + 6, 99, 5, "#916447"); }
		fx.line(g, -234, 101, 234, 101, 4, "#6c7182");
		fx.line(g, -234, 99, 234, 99, 1.5, "#cdd3d9");
		part(g, p, 8, 208, 99, 36, 116, .5, 1, 0);
		g.globalAlpha *= ease(t, 3.86, 4.04);
		part(g, p, 9, 208, 99, 36, 116, .5, 1, 0); g.restore();
		// Each puff retains the chimney position where it was emitted.
		for (var n = 0; n < 29; n++) {
			var born = n * .216, age = t - born;
			if (age <= 0 || age >= 1.16) { continue; }
			var px = trainPosition(born) + 142 - age * 49, py = -47 - age * 57;
			g.save(); g.globalAlpha *= .46 * sin(pi * age / 1.16);
			for (var j = 0; j < 3; j++) {
				var r = 5 + age * 13;
				var sx = px + (j - 1) * r * .69 + 4 * sin(n + age * 2.1), sy = py - (j % 2) * r * .61;
				var mist = g.createRadialGradient(sx, sy, 0, sx, sy, r);
				mist.addColorStop(0, "rgba(244,245,233,.88)"); mist.addColorStop(.56, "rgba(224,234,234,.63)");
				mist.addColorStop(1, "rgba(194,213,222,0)");
				fx.oval(g, sx, sy, r, r, mist);
			}
			g.restore();
		}
		g.save(); g.translate(x, 0);
		fx.shadow(g, 0, 100, 219, .52);
		fx.line(g, -18, 66, 16, 66, 6, "#705347");
		var wheels = [-158, -62, 34, 87, 140];
		for (var k = 0; k < wheels.length; k++) { part(g, p, 1, wheels[k], 80, 42, 42, .5, .5, angle); }
		var crankX = 10 * cos(angle), crankY = 10 * sin(angle);
		fx.line(g, 34 + crankX, 80 + crankY, 140 + crankX, 80 + crankY, 5, "#d4b176");
		var bob = 1.3 * rolling * sin(2 * angle);
		part(g, p, 0, 81, 72 + bob, 190, 117, .5, 1, 0);
		part(g, p, 2, -105, 73 - bob, 188, 96, .5, 1, 0);
		// A parcel lands on either side of the bear before the last one arrives on top.
		var arrivals = [1.35, 1.81, 2.66], targets = [-155, -58, -68], sizes = [57, 56, 42];
		for (var box = 0; box < 3; box++) {
			var a = progress(t, arrivals[box], arrivals[box] + .61);
			if (a <= 0) { continue; }
			var settle = t - arrivals[box] - .61, rebound = settle > 0 ? 16 * Math.abs(sin(settle * 8)) * Math.exp(-settle * 5) : 0;
			var by = (box === 2 ? -55 : -5) - 190 * (1 - a * a) - rebound - bob;
			g.save(); g.globalAlpha *= ease(a, 0, .28);
			part(g, p, 3 + box, targets[box] - 36 * (1 - a), by, sizes[box], sizes[box], .5, 1, (1 - a) * (box % 2 ? -.43 : .42) + rebound * .005);
			g.restore();
		}
		var peek = ease(t, 2.16, 2.83), duck = pulse(t, 2.90, 3.46);
		g.save(); g.beginPath(); g.rect(-195, -170, 177, 163); g.clip();
		part(g, p, 6, -110, 72 - 75 * peek + 11 * duck - bob, 60, 76, .5, 1, .095 * sin(t * 4) * peek); g.restore();
		part(g, p, 7, 9, 9 + bob, 26, 28, .5, .06, .28 * sin(3 * angle) * rolling + .21 * sin(10 * t) * pulse(t, 3.6, 4.48));
		g.restore();
	}

	function fireworks(g, t, x, y, seed, color) {
		if (t < 0 || t >= 1.38) { return; }
		var launch = progress(t, 0, .26), age = t - .26;
		if (age < 0) {
			var ly = y + 78 * (1 - launch) * (1 - launch);
			fx.line(g, x, ly + 12 * sin(pi * launch), x, ly, 2, color);
			fx.star(g, x, ly, 3, "#fff4c5"); return;
		}
		g.save(); g.globalAlpha *= 1 - ease(age, .50, 1.12);
		for (var i = 0; i < 27; i++) {
			var a = i * tau / 27 + seed, speed = 47 + 52 * fx.noise(i + seed);
			var past = Math.max(0, age - .23);
			var vx = speed * cos(a), vy = speed * sin(a);
			var px = x + vx * age, py = y + vy * age + age * age * 35;
			var tailX = x + vx * past, tailY = y + vy * past + past * past * 35;
			g.save(); g.globalAlpha *= .35;
			fx.line(g, tailX, tailY, px, py, 3.1, color); g.restore();
			fx.line(g, tailX * .56 + px * .44, tailY * .56 + py * .44, px, py, 1.3, color);
			if (!(i % 3)) { fx.star(g, px, py, 2.6, "#fff3cf"); }
		}
		g.restore();
	}
	function midnight(g, art, t, p) {
		var build = ease(t, .03, 1.09), drop = progress(t, 1.67, 3.17);
		var ballY = -132 + 119 * drop + 4 * pulse(t, 3.17, 3.40);
		var fan = ease(t, 2.96, 3.81), dim = 1 - ease(t, 5.15, 5.94);
		fireworks(g, t - 2.91, -136, -87, 3, "#ffdc80");
		fireworks(g, t - 3.17, 131, -121, 9, "#83f7ef");
		fireworks(g, t - 3.77, -151, -9, 12, "#fab0b5");
		fireworks(g, t - 4.20, 127, -52, 18, "#edc884");
		g.save(); g.translate(0, 113 * (1 - build) + 55 * (1 - dim));
		fx.shadow(g, 0, 151, 113, .60);
		for (var s = -1; s <= 1; s += 2) {
			g.save(); g.translate(s * 23, 111); g.scale(s, 1); g.rotate(.13 + fan * .76);
			part(g, p, 5, 0, 0, 112, 88 + 47 * fan, .5, 1, 0);
			g.restore();
		}
		part(g, p, 1, 0, 67, 14, 228 * build, .5, 1, 0);
		part(g, p, 6, 0, 69 - 228 * build, 30, 35, .5, 1, 0);
		part(g, p, 4, 0, 85, 153, 105, .5, 1, 0);
		part(g, p, 2, 0, 150, 166, 125, .5, 1, 0);
		part(g, p, 3, 0, 83, 82, 82, .5, .5, 0);
		var minute = -1.38 * (1 - ease(t, .72, 3.17)), hour = minute / 12;
		fx.line(g, 0, 83, 21 * sin(hour), 83 - 21 * cos(hour), 5, "#e8af5c");
		fx.line(g, 0, 83, 32 * sin(minute), 83 - 32 * cos(minute), 2.6, "#fff2c6");
		fx.oval(g, 0, 83, 3, 3, "#ffd786");
		var by = 50 + (ballY - 50) * build;
		part(g, p, 0, 0, by, 88, 89, .5, .5, 0);
		var shine = .5 + .5 * sin(t * 4);
		fx.star(g, 21 * sin(t * 2.1), by - 21 - 6 * shine, 2 + 4 * shine, "#fff9d4");
		if (t >= 1.67 && t < 3.17) {
			var elapsed = (t - 1.67) * 2, num = 3 - Math.floor(elapsed);
			var scale = 1 + .12 * (1 - ease(elapsed % 1, 0, .30));
			g.save(); g.translate(0, by); g.scale(scale, scale);
			g.font = "bold 45px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
			g.lineJoin = "round"; g.lineWidth = 5; g.strokeStyle = "#1f3140"; g.fillStyle = "#fff2ce";
			g.strokeText(String(num), 0, 2); g.fillText(String(num), 0, 2); g.restore();
		}
		var age = t - 3.17;
		if (age > 0) {
			for (var i = 0; i < 29; i++) {
				var u = age - i * .023;
				if (u <= 0 || u >= 2) { continue; }
				var px = (fx.noise(i + 64) - .5) * 183 * u;
				var py = by - 16 - (90 + 94 * fx.noise(i + 80)) * u + 105 * u * u;
				g.save(); g.globalAlpha *= 1 - ease(u, 1.22, 1.9);
				var size = 7 + 10 * fx.noise(i);
				part(g, p, i % 3 === 0 ? 7 : 8, px, py, size * (.4 + .6 * Math.abs(cos(u * 4 + i))), size, .5, .5, i + u * 2.8);
				g.restore();
			}
		}
		g.restore();
	}

	function penguin(g, art, t, p, seconds) {
		var enter = ease(t, 0, 1.11), exit = ease(t, 4.90, 5.98);
		var x = -287 * (1 - enter) + 302 * exit, step = x / 22;
		var walking = 1 - ease(t, .76, 1.21) + ease(t, 4.86, 5.44);
		var lift = ease(t, 1.14, 2.27) - ease(t, 4.16, 4.72);
		var lean = .084 * sin(step) * walking - .083 * lift + .12 * pulse(t, 4.39, 4.98);
		var bob = -5 * Math.abs(sin(step)) * walking + 2 * sin(seconds * 2.6);
		fx.shadow(g, x, 138, 92, .55);
		g.save(); g.translate(x, bob);
		var bx = -100 + 9 * sin(seconds * 1.7) - 18 * walking, by = -103 + 6 * sin(seconds * 2);
		g.strokeStyle = "#e0bc8d"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bx, by + 23);
		g.bezierCurveTo(bx - 18, by + 95, -56, 3, -45, 49); g.stroke();
		part(g, p, 8, bx, by, 70, 73, .5, .54, .09 * sin(seconds * 1.8));
		for (var s = -1; s <= 1; s += 2) {
			var stride = s * sin(step) * walking;
			part(g, p, 4, s * 28 + stride * 9, 135 - Math.max(0, stride) * 12, 49, 25, .5, 1, -.13 * stride);
		}
		g.rotate(lean);
		part(g, p, 3, -42, 7, 38, 86, .45, .10, .37 + .23 * sin(step) * walking + .37 * lift);
		part(g, p, 1, 0, 123, 116, 124, .5, 1, 0);
		var headTilt = -.09 * lift + .065 * sin(t * 5) + .12 * pulse(t, 4.46, 4.95);
		g.save(); g.translate(-1, 12); g.rotate(headTilt);
		part(g, p, 0, 0, 0, 117, 104, .52, .91, 0);
		part(g, p, 2, -13, -79, 63, 74, .5, .91, -.13 + .055 * sin(seconds * 3.8 - .4));
		var blow = ease(t, 2.51, 2.75) - ease(t, 3.11, 3.42) + .88 * (ease(t, 3.47, 3.67) - ease(t, 3.91, 4.17));
		part(g, p, 6, 46, -35, 29, 10, 0, .5, .34);
		g.save(); g.translate(73, -25); g.rotate(.34);
		var len = 7 + 54 * blow;
		for (var n = 0; n < 12; n++) {
			var a = n / 12, b = (n + 1) / 12;
			fx.line(g, a * len, -5 * sin(a * pi) * blow, b * len, -5 * sin(b * pi) * blow, 6, n % 3 ? "#ffca64" : "#df5976");
		}
		part(g, p, 7, len, 0, 14 + 9 * (1 - blow), 15, .5, .5, .7 * blow);
		g.restore(); g.restore();
		// The glass stays upright as the flipper brings its stem from waist to eye level.
		var angle = -.34 - 1.68 * lift + .055 * sin(seconds * 3);
		g.save(); g.translate(40, 16); g.rotate(angle);
		part(g, p, 3, 0, 0, 33, 78, .49, .10, 0); g.translate(9, 64); g.rotate(-angle - lean + .05 * sin(seconds * 4.3));
		part(g, p, 5, 0, 0, 46, 57, .51, .83, 0);
		for (var j = 0; j < 8; j++) {
			var u = (seconds * .57 + j / 8) % 1;
			g.save(); g.globalAlpha *= lift * sin(pi * u);
			fx.oval(g, 10 * sin(j * 2.9 + u * 2), -32 - 35 * u, 1.5 + u, 1.5 + u, "#fff3c4", 1.2); g.restore();
		}
		g.restore(); g.restore();
	}

	function mimic(g, art, t, p, seconds) {
		var entry = ease(t, .01, 1.08), exit = ease(t, 4.87, 5.98);
		var x = -282 * (1 - entry) + 321 * exit;
		var hop = 55 * Math.abs(sin(entry * 2 * pi)) * (1 - entry) + 26 * Math.abs(sin(exit * 3 * pi)) * exit;
		var sniff = pulse(t, 1.11, 1.54) + .72 * pulse(t, 1.62, 2.02);
		var jaw = .20 * sniff + ease(t, 2.10, 2.59) - .83 * ease(t, 3.28, 3.52) +
			.78 * ease(t, 3.53, 3.89) - .92 * ease(t, 4.33, 4.64);
		var sway = .045 * sin(t * 16) * sniff + .065 * sin(x / 27) * (1 - entry + exit);
		fx.shadow(g, x, 133, 125 - hop * .40, .52);
		g.save(); g.translate(x, -hop); g.rotate(sway);
		var walk = 1 - ease(t, .78, 1.08) + ease(t, 4.72, 5.28);
		var braced = pulse(t, 2.18, 3.03) + .65 * pulse(t, 3.66, 4.41);
		for (var side = -1; side <= 1; side += 2) {
			var stride = side * sin(x / 17) * walk;
			g.save(); g.translate(side * 74 + stride * 10, 125 - 12 * Math.max(0, stride)); g.scale(side, 1);
			part(g, p, 6, 0, 0, 39, 50, .46, 1, -.13 * braced - .19 * stride); g.restore();
		}
		var lidY = 56 - 120 * jaw, tilt = -.11 * jaw;
		// The leather lining unfolds between the back hinge and the top jaw.
		g.beginPath(); g.moveTo(-93, 30); g.lineTo(-87, lidY - 12); g.quadraticCurveTo(-4, lidY - 39, 90, lidY - 19);
		g.lineTo(91, 32); g.quadraticCurveTo(3, 72, -93, 30); g.fillStyle = "#301629"; g.fill();
		part(g, p, 0, 0, 107, 222, 122, .5, 1, 0);
		if (jaw > .04) {
			g.save(); g.globalAlpha *= ease(jaw, .04, .36);
			var tongue = Math.max(0, jaw * (1 - .48 * pulse(t, 3.02, 3.49)));
			part(g, p, 4, 3, lidY + 6, 58 * tongue, 116 * tongue, .47, .03, -.23 + .17 * sin(seconds * 4));
			g.restore();
		}
		g.save(); g.translate(0, lidY); g.rotate(tilt);
		part(g, p, 3, 0, -18, 193, 8 + 42 * jaw, .5, .08, 0);
		part(g, p, 1, 0, 4, 225, 95 - 23 * jaw, .5, 1, 0);
		part(g, p, 2, 0, -69 + 20 * jaw, 81, 59, .5, .73, .10 * sin(seconds * 4.6) * jaw);
		g.save(); g.globalAlpha *= ease(t, 1.12, 1.45) - ease(t, 4.50, 4.84);
		part(g, p, 7, -1, -26, 102, 17 + 7 * jaw, .5, .5, 0);
		g.restore(); g.restore();
		// A crystal leaps out, slows at its apex and disappears back between the teeth.
		var fly = progress(t, 2.49, 3.43);
		if (fly > 0 && fly < 1) {
			var arc = 4 * fly * (1 - fly), px = 28 * sin(tau * fly), py = -46 - 130 * arc;
			g.save(); g.globalAlpha *= ease(fly, 0, .10) * (1 - ease(fly, .85, 1));
			part(g, p, 5, px, py, 45 * (.5 + .5 * Math.abs(cos(fly * tau))), 53, .5, .5, fly * 1.3 - .6);
			fx.star(g, px + 16, py - 10, 6 * arc, "#d6ffff"); g.restore();
		}
		for (var i = 0; i < 7; i++) {
			var coin = progress(t, 2.55 + i * .10, 3.99 + i * .07);
			if (coin <= 0 || coin >= 1) { continue; }
			var height = 4 * coin * (1 - coin), dir = i % 2 ? 1 : -1;
			var cx = dir * height * (51 + 15 * i), cy = -31 - (100 + 18 * (i % 3)) * height;
			g.save(); g.globalAlpha *= ease(coin, 0, .14) * (1 - ease(coin, .82, 1));
			part(g, p, 8, cx, cy, 23 * (.21 + .79 * Math.abs(cos(coin * 9 + i))), 24, .5, .5, .45 * dir * sin(coin * pi));
			g.restore();
		}
		g.restore();
	}

	[
		{ id: "nutcrackerdrum", name: "Nutcracker drumroll", description: "A Christmas toy soldier marches in, plays a snare solo and takes a bow.", tags: ["christmas", "winter", "celebrate"], draw: nutcracker, sound: "sfx-drumroll-reveal", cue: 1.35, pose: 2.60 },
		{ id: "northpoleparcel", name: "North Pole parcel express", description: "A Christmas steam train stops for a shower of presents. A stowaway teddy peeks out of the parcel wagon.", tags: ["christmas", "winter", "cozy"], draw: northPole, sound: "sfx-sleigh-bells", cue: 1.56, pose: 3.56 },
		{ id: "midnightspire", name: "Midnight ball drop", description: "Count down to New Year's with a jeweled ball, a gold clock tower and fireworks at midnight.", tags: ["newyear", "celebrate"], draw: midnight, sound: "sfx-fireworks-finale", cue: 3.17, pose: 3.63 },
		{ id: "penguintoast", name: "Penguin's midnight toast", description: "A penguin in a party hat waddles in, raises a sparkling glass and blows a party horn for New Year's.", tags: ["newyear", "cute", "celebrate"], draw: penguin, sound: "sfx-party-horn", cue: 2.55, pose: 2.88 },
		{ id: "frostmimic", name: "Frostbite mimic", description: "A ribbon-wrapped dungeon chest bares its fangs, tosses its frozen loot and scuttles away.", tags: ["gaming", "winter", "christmas"], draw: mimic, sound: "sfx-treasure-open", cue: 2.23, pose: 2.85 }
	].forEach(function (effect) {
		effect.partsOnly = true;
		fx.register(effect);
	});
})();
