/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 */
(function () {
	"use strict";
	var K = SSO.kit, tau = Math.PI * 2;
	var sheets = {};
	function sheetFor(id) {
		if (!sheets[id]) {
			var image = new Image();
			sheets[id] = image;
			image.onerror = function () { delete sheets[id]; };
			image.src = "scenery/donation-effects/" + id + ".webp";
		}
		return sheets[id];
	}
	function progress(t, from, to) {
		return Math.min(1, Math.max(0, (t - from) / (to - from)));
	}
	function ease(t, from, to) {
		var p = progress(t, from, to);
		return p * p * (3 - 2 * p);
	}
	function noise(i) {
		var n = Math.sin(i * 78.233 + 31.41) * 43758.5453;
		return n - Math.floor(n);
	}
	function oval(g, x, y, rx, ry, color, stroke) {
		g.beginPath();
		g.ellipse(x, y, rx, ry, 0, 0, tau);
		if (stroke) { g.strokeStyle = color; g.lineWidth = stroke; g.stroke(); }
		else { g.fillStyle = color; g.fill(); }
	}
	function line(g, x1, y1, x2, y2, width, color) {
		g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
		g.strokeStyle = color; g.lineWidth = width; g.stroke();
	}
	function star(g, x, y, size, color) {
		g.beginPath();
		for (var i = 0; i < 8; i++) {
			var a = i * tau / 8, r = i % 2 ? size * 0.27 : size;
			if (i) { g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
			else { g.moveTo(x + r, y); }
		}
		g.closePath(); g.fillStyle = color; g.fill();
	}
	// Each sheet holds two independently trimmed, square cells. Pinata halves share the same pivot.
	function sprite(g, image, cell, x, y, size, angle, half) {
		if (!image.naturalHeight || size <= 0) { return; }
		var side = image.naturalHeight;
		g.save(); g.translate(x, y); g.rotate(angle || 0);
		if (half) {
			// The same torn edge belongs to both pieces, even while they rotate apart.
			var edge = size * half / 2;
			g.beginPath(); g.moveTo(edge, -size / 2); g.lineTo(0, -size / 2);
			for (var i = 0; i <= 16; i++) {
				g.lineTo((noise(i) - .5) * size * .1, size * (i / 16 - .5));
			}
			g.lineTo(edge, size / 2); g.closePath(); g.clip();
		}
		g.drawImage(image, cell * side, 0, side, side, -size / 2, -size / 2, size, size);
		g.restore();
	}
	// Local artwork pivots let the painted limbs rotate at their joints.
	function part(g, atlas, cell, x, y, w, h, pivotX, pivotY, angle) {
		var side = atlas.naturalWidth / 4;
		if (!side || w <= 0 || h <= 0) { return; }
		g.save(); g.translate(x, y); g.rotate(angle || 0);
		g.drawImage(atlas, cell % 4 * side + 2, Math.floor(cell / 4) * side + 2, side - 4, side - 4,
			-w * pivotX, -h * pivotY, w, h);
		g.restore();
	}
	function contactShadow(g, x, y, radius, opacity) {
		g.save(); g.translate(x, y); g.scale(1, .135);
		var ink = g.createRadialGradient(0, 0, 0, 0, 0, radius);
		ink.addColorStop(0, "rgba(34,23,35," + opacity + ")"); ink.addColorStop(1, "rgba(34,23,35,0)");
		g.fillStyle = ink; g.fillRect(-radius, -radius, 2 * radius, 2 * radius); g.restore();
	}
	function calf(g, p, lift, t, seconds) {
		var pedal = Math.sin(seconds * 6.8), alarm = ease(t, 1.05, 1.85);
		var swing = .06 * Math.sin(seconds * 2) + alarm * (.16 + .55 * pedal);
		part(g, p, 4, 34, -4, 47, 51, .10, .93, -.13 + .26 * Math.sin(seconds * 4.6));
		part(g, p, 3, 28, 5, 29, 54, .49, .12, -swing);
		part(g, p, 2, -27, 7, 24, 52, .65, .12, swing);
		part(g, p, 1, 0, 0, 100, 62, .5, .55, -.04 * pedal * alarm);
		part(g, p, 3, 29, 6, 31, 57, .50, .12, swing);
		part(g, p, 2, -26, 8, 24, 53, .64, .12, -swing);
		part(g, p, 5, -36, -8, 12, 21, .48, .08, swing * .8);
		part(g, p, 0, -31, -17, 67, 54, .75, .65, .09 * Math.sin(seconds * 2.4) + .27 * alarm - .1 * lift);
	}
	function ufo(g, art, t, p, seconds) {
		var arrive = ease(t, 0, 1.25), leave = ease(t, 4.5, 5.85);
		var x = -650 * (1 - arrive) + 690 * leave, y = -90 - 85 * (1 - arrive) - 165 * leave + 5 * Math.sin(t * 4);
		var lift = ease(t, 1.65, 4.15), beam = ease(t, 1.15, 1.75) * (1 - ease(t, 3.85, 4.45));
		if (lift < 1) { contactShadow(g, 1, 157, 77, .32 * (1 - lift)); }
		if (beam > 0) {
			g.save(); g.globalAlpha *= beam;
			var glow = g.createLinearGradient(0, y, 0, 150);
			glow.addColorStop(0, "rgba(93,255,212,.86)"); glow.addColorStop(1, "rgba(110,255,227,.12)");
			g.fillStyle = glow; g.beginPath(); g.moveTo(x - 32, y + 32); g.lineTo(x + 32, y + 32);
			g.lineTo(x + 115, 142); g.quadraticCurveTo(x, 171, x - 115, 142); g.fill();
			for (var i = 0; i < 4; i++) {
				var ring = (i / 4 + 1 - t * .42 % 1) % 1;
				oval(g, x, y + 44 + 204 * ring, 35 + 76 * ring, 4 + 6 * ring, "rgba(172,255,230,.5)", 2);
			}
			g.restore();
		}
		var cowY = 99 * (1 - lift) + (y + 105) * lift;
		if (p.naturalWidth && lift < 1) {
			g.save(); g.translate(19 * Math.sin(lift * tau), cowY); g.rotate(-.34 * Math.sin(lift * Math.PI));
			g.scale(1.13 * (1 - lift), 1.13 * (1 - lift)); calf(g, p, lift, t, seconds); g.restore();
		} else { sprite(g, art, 1, 19 * Math.sin(lift * tau), cowY, 162 * (1 - lift)); }
		g.save(); g.translate(x, y); g.rotate(-.25 * (1 - arrive) - .32 * leave);
		sprite(g, art, 0, 0, 0, 308);
		// Chase the running lights around the rim while the tractor beam is powered.
		for (var lamp = 0; lamp < 3; lamp++) {
			var glow = .5 + .5 * Math.cos(seconds * 6.2 - lamp * 1.1);
			oval(g, [-93, 2, 94][lamp], [69, 57, 69][lamp], 9 + 5 * glow, 3 + 3 * glow, "rgba(255,228,138," + (.1 + .52 * glow) + ")");
		}
		g.restore();
	}
	// Place the joint between two painted bones while keeping the foot or paw on its target.
	function bend(x, y, tipX, tipY, upper, lower, side) {
		var dx = tipX - x, dy = tipY - y;
		var d = Math.max(.01, Math.sqrt(dx * dx + dy * dy));
		var reach = Math.min(upper + lower - .01, Math.max(Math.abs(upper - lower) + .01, d));
		var along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
		var across = side * Math.sqrt(Math.max(0, upper * upper - along * along));
		return { x: x + (dx * along - dy * across) / d, y: y + (dy * along + dx * across) / d };
	}
	function leg(g, p, phase, stride, hip, ground, far) {
		var stance = .57, swing = Math.max(0, (phase - stance) / (1 - stance));
		var ankleX = (phase < stance ? 30 - 60 * phase / stance : -30 + 60 * ease(swing, 0, 1)) + (far ? -10 : 1);
		ankleX = ankleX * stride + (far ? -22 : 14) * (1 - stride);
		var ankleY = ground - 11 - 32 * Math.sin(Math.PI * swing) * stride;
		var hx = far ? -14 : -5, k = bend(hx, hip, ankleX, ankleY, 42, 44, -1);
		part(g, p, 6, hx, hip, 38, 59, .48, .15, Math.atan2(k.y - hip, k.x - hx) - Math.PI / 2);
		part(g, p, 7, k.x, k.y, 21, 53, .49, .11, Math.atan2(ankleY - k.y, ankleX - k.x) - Math.PI / 2);
		part(g, p, 8, ankleX, ankleY, 37, 21, .20, .37, -.32 * Math.sin(swing * tau) * stride);
	}
	function arm(g, p, sx, sy, handX, handY) {
		var elbow = bend(sx, sy, handX, handY, 34, 44, 1);
		part(g, p, 3, sx, sy, 48, 23, .18, .44, Math.atan2(elbow.y - sy, elbow.x - sx));
		part(g, p, 4, elbow.x, elbow.y, 53, 23, .14, .52, Math.atan2(handY - elbow.y, handX - elbow.x));
	}
	function heistX(t) {
		return -480 + 398 * ease(t, 0, 1.38) + 82 * ease(t, 1.8, 2.74) + 620 * ease(t, 4.05, 5.95);
	}
	function raccoon(g, art, t, p, seconds) {
		var x = heistX(t), stride = Math.min(1, (heistX(t + .015) - heistX(t - .015)) / 2.9);
		var phase = ((x + 500) / 105 + .27) % 1, gather = ease(t, 2.13, 2.8);
		var nibble = ease(t, 2.85, 3.28) - ease(t, 3.77, 4.05);
		var peer = Math.sin(Math.PI * progress(t, 1.05, 2.15));
		var chew = nibble * (.5 + .5 * Math.cos((t - 3.31) * tau / .27));
		var bob = 7 * stride * Math.cos(phase * tau * 2) + 1.4 * Math.sin(seconds * 3) + 15 * peer;
		var hip = 49 + bob, shoulder = -11 + bob + 8 * gather;
		var cookieX = 103 * (1 - gather) + (x + 83 - 29 * nibble) * gather;
		var cookieY = 20 * (1 - gather) + (shoulder + 12 - 40 * nibble) * gather;
		var handX = 24 + 28 * Math.sin(phase * tau) * (1 - gather);
		var handY = shoulder + 42;
		var frontX = handX * (1 - gather) + (cookieX - x - 22) * gather;
		var frontY = handY * (1 - gather) + (cookieY + 14) * gather;
		g.save(); g.translate(x, 0);
		contactShadow(g, -3, 138, 62, .37);
		if (p.naturalWidth) {
			part(g, p, 2, -27, hip - 1, 111, 66, .92, .62, .1 + .26 * Math.sin(phase * tau - .65) + .12 * Math.sin(seconds * 2));
			leg(g, p, (phase + .5) % 1, stride, hip, 133, true);
			arm(g, p, 5, shoulder, 35 - 23 * Math.sin(phase * tau) * (1 - gather) + 35 * gather, frontY - 9);
			leg(g, p, phase, stride, hip + 2, 136, false);
			part(g, p, 1, -4, hip + 5, 82, 111, .50, .88, .10 + .08 * Math.sin(phase * tau));
			var pitch = -.05 + .10 * Math.sin(phase * tau) * stride + .27 * peer + .19 * nibble + .06 * chew;
			g.save(); g.translate(2 + 10 * peer, shoulder - 27); g.rotate(pitch);
			var blink = Math.max(0, 1 - Math.abs((seconds + .7) % 3.3 - 1.65) / .12);
			part(g, p, blink > .42 ? 10 : (chew > .52 ? 9 : 0), 0, 0, 111, 96, .46, .88, 0);
			g.restore();
		} else { sprite(g, art, 0, 0, 20, 272); }
		g.save(); g.translate(cookieX - x, cookieY);
		if (t > 3.31) {
			g.beginPath(); g.rect(-52, -52, 104, 104);
			g.moveTo(-11, -24); g.arc(-23, -24, 12, 0, tau);
			if (t > 3.58) { g.moveTo(-21, -10); g.arc(-31, -10, 10, 0, tau); }
			g.clip("evenodd");
		}
		sprite(g, art, 1, 0, 0, 75, .08); g.restore();
		if (p.naturalWidth) {
			arm(g, p, 9, shoulder, frontX, frontY);
			if (gather > 0) { part(g, p, 5, frontX, frontY, 18 * gather, 16 * gather, .34, .61, -.45); }
		}
		for (var i = 0; i < 14; i++) {
			var age = t - (i % 2 ? 3.31 : 3.58) - noise(i) * .08;
			if (age > 0 && age < .65) {
				oval(g, 32 + (noise(i + 4) - .35) * age * 106, -47 - age * 60 + 235 * age * age, 3 * (1 - age), 2.6 * (1 - age), "#df9a4f");
			}
		}
		g.restore();
	}
	function popcorn(g, art, t, parts, seconds) {
		var land = ease(t, 0, .85), leave = ease(t, 4.9, 6);
		var heat = ease(t, .78, 1.45) * (1 - ease(t, 4.32, 4.86));
		var jolt = heat * Math.sin(seconds * 17);
		var bounce = Math.sin(progress(t, .72, 1.15) * Math.PI);
		g.save(); g.translate(-12 + 250 * leave, 51 - 355 * (1 - land) + 300 * leave);
		g.rotate(.038 * jolt + .65 * leave); g.translate(0, 118);
		g.scale(1 + .11 * bounce + .035 * jolt, 1 - .16 * bounce - .043 * jolt); g.translate(0, -118);
		if (parts.naturalWidth) {
			var rattle = heat * (4 + 6 * Math.sin(seconds * 13));
			part(g, parts, 0, 0, 5 - rattle, 258, 258 + rattle, .5, .5, .012 * jolt);
			part(g, parts, 1, 0, 0, 258, 258, .5, .5, 0);
		} else { sprite(g, art, 0, 0, 0, 258); }
		g.restore();
		for (var i = 0; i < 49; i++) {
			// A few kernels pop first, followed by three successively fuller bursts.
			var launch = i < 3 ? 1.05 + i * .19 : 1.64 + Math.floor((i - 3) / 16) * .99 + noise(i + 12) * .63;
			var age = t - launch, vx = (noise(i) - .5) * 370, vy = 210 + 180 * noise(i + 60);
			if (age < 0) { continue; }
			var px = -12 + 83 * (noise(i + 40) - .5) + vx * age, py = -36 - vy * age + 198 * age * age;
			var pop = progress(age, .11, .24), size = (i < 3 ? 38 : 21) + 23 * noise(i + 90);
			g.save(); g.translate(px, py); g.rotate(age * (noise(i + 20) - .5) * 8);
			var spin = Math.cos(age * (2.7 + noise(i) * 3) + i);
			g.scale(.66 + .34 * Math.abs(spin), 1);
			var diameter = size * (.30 + .70 * pop + .13 * Math.sin(Math.PI * pop));
			if (parts.naturalWidth && (pop < 1 || i % 2 === 0)) {
				part(g, parts, pop < .16 ? 2 : (pop < .67 ? 3 : 4), 0, 0, diameter, diameter, .5, .5, 0);
			} else {
				sprite(g, art, 1, 0, 0, diameter);
			}
			g.restore();
		}
	}
	// Shear adjoining bands of the same painting. Motion travels from the attached base to the loose tip.
	function flex(g, atlas, cell, width, height, anchor, phase, amplitude) {
		var side = atlas.naturalWidth / 4, span = side - 4, steps = 12, dx = 0;
		for (var j = 0; j < steps; j++) {
			var v = (j + 1) / steps, next = amplitude * v * v * Math.sin(phase - v * 3.6);
			var row = height / steps, srcY = span * j / steps;
			var overlap = j + 1 < steps ? .6 : 0;
			g.save(); g.translate(dx, j * row); g.transform(1, 0, (next - dx) / row, 1, 0, 0);
			g.drawImage(atlas, cell % 4 * side + 2, Math.floor(cell / 4) * side + 2 + srcY, span, span / steps + overlap,
				-width * anchor, 0, width, row + overlap * height / span);
			g.restore(); dx = next;
		}
	}
	var arms = [[2.2, 119, 72], [-2.18, 118, 77], [1.48, 123, 80], [-1.48, 127, 84],
		[.98, 108, 84], [-1.02, 111, 85], [.52, 98, 98], [-.42, 88, 88]];
	function kraken(g, art, t, parts, seconds) {
		var rise = ease(t, 0, 1.3), dive = ease(t, 3.7, 4.95);
		var recoil = 0;
		for (var k = 0; k < 3; k++) {
			var beat = t - (1.55 + .65 * k);
			recoil += .08 * Math.sin(Math.PI * progress(beat, -.22, 0)) - .12 * Math.sin(Math.PI * progress(beat, 0, .26));
		}
		for (var i = 0; i < 3; i++) {
			var p = (t * .48 + i / 3) % 1;
			oval(g, -52, 103 + p * 6, 74 + 137 * p, 8 + 16 * p, "rgba(53,215,207," + (.8 * (1 - p) * (1 - dive)) + ")", 4);
		}
		// Only the part above the near edge of the ripple has broken the surface.
		g.save(); g.beginPath(); g.moveTo(-275, -190); g.lineTo(140, -190); g.lineTo(140, 98);
		g.quadraticCurveTo(-52, 130, -275, 98); g.closePath(); g.clip();
		var baseY = 11 + (1 - rise + dive) * 300 + 4 * Math.sin(seconds * 2.2);
		if (parts.naturalWidth) {
			g.translate(-65, baseY);
			for (i = 0; i < arms.length; i++) {
				var armPose = arms[i], offset = seconds * 3.2 + i * 1.47;
				g.save(); g.translate((i % 2 ? 1 : -1) * (26 - i * 2.5), -15 + 1.6 * i);
				g.rotate(armPose[0] + .19 * Math.sin(offset) + recoil * (i % 2 ? -2 : 2));
				flex(g, parts, 1 + i % 2, armPose[2], armPose[1], i % 2 ? .61 : .40, offset, 24); g.restore();
			}
			var breath = .025 * Math.sin(seconds * 3.4) + recoil;
			part(g, parts, 0, 0, 8, 141 * (1 + breath), 147 * (1 - breath), .5, .92, .045 * Math.sin(seconds * 2));
		} else { sprite(g, art, 0, -68, baseY - 25, 263); }
		g.restore();
		for (i = 0; i < 3; i++) {
			var shot = t - (1.55 + .65 * i), travel = ease(shot, 0, .26), impact = ease(shot, .26, .44);
			var sx = [111, -216, 188][i], sy = [-14, -74, 92][i];
			if (shot > 0 && shot < .29 && parts.naturalWidth) {
				part(g, parts, 3, -59 + (sx + 59) * travel, baseY - 40 + (sy - baseY + 40) * travel - 23 * Math.sin(travel * Math.PI),
					8 + 26 * travel, 13 + 28 * travel, .5, .5, sx > 0 ? -1 : .8);
			}
			var drip = ease(shot, .40, 2.7);
			if (drip) {
				g.lineCap = "round"; line(g, sx + 12, sy + 13, sx + 12, sy + 13 + 76 * drip, 6, "#53155c");
				oval(g, sx + 12, sy + 14 + 76 * drip, 4.3, 7, "#53155c");
			}
			sprite(g, art, 1, sx, sy, [205, 119, 93][i] * impact * (1 + .19 * Math.sin(Math.PI * impact)), i * 1.7 - .23 * impact);
		}
	}
	function clock(g, art, t, parts, seconds) {
		var arrival = ease(t, 0, 1.1), exit = ease(t, 4.92, 6);
		g.save(); g.translate(-40, -358 * (1 - arrival + exit)); g.rotate(.055 * Math.sin(t * 4));
		line(g, 0, -650, 0, -97, 4, "#ae8755");
		var swing = Math.sin(seconds * 4) * 35;
		line(g, 0, 47, swing, 137, 6, "#84512d"); line(g, 1, 47, swing + 1, 137, 2, "#e3b96c");
		var brass = g.createLinearGradient(swing - 17, 126, swing + 16, 151);
		brass.addColorStop(0, "#885126"); brass.addColorStop(.28, "#f1c469"); brass.addColorStop(.43, "#fff0b0"); brass.addColorStop(.67, "#d69d47"); brass.addColorStop(1, "#84502b");
		oval(g, swing, 139, 17, 22, brass); oval(g, swing, 139, 14, 18, "#a37339", 1.4);
		sprite(g, art, 0, 0, -20, 273);
		var open = ease(t, .95, 1.47) - ease(t, 4.75, 5.12);
		for (var side = -1; side <= 1; side += 2) {
			g.save(); g.translate(side * 20, -67); g.scale(-side * (1 - open * .95), 1);
			g.fillStyle = "#845027"; g.fillRect(0, -15, 20, 33);
			g.strokeStyle = "#d19a50"; g.lineWidth = 1.3; g.strokeRect(3, -11, 14, 24);
			oval(g, 16, 5, 1.8, 2.1, "#ffd783"); g.restore();
		}
		var emerge = ease(t, 1.32, 2.08), home = ease(t, 4.2, 4.83), flight = emerge - home;
		var birdX = 6 + 140 * flight, birdY = -66 - 24 * Math.sin(flight * Math.PI) + 5 * flight * Math.sin(seconds * 5);
		var flap = Math.sin(seconds * 10), call = Math.sin(Math.PI * progress((t - 2 + .36) % .36, .04, .25));
		if (parts.naturalWidth && flight > 0) {
			g.save(); g.translate(birdX, birdY); g.scale(flight, flight);
			part(g, parts, 2, -15, 9, 52, 27, .93, .51, -.13 + .18 * flap);
			part(g, parts, 1, -2, 0, 64, 39, .94, .58, .46 + .72 * flap);
			part(g, parts, 0, 0, 0, 76, 64, .50, .50, 0);
			part(g, parts, 3, 28, -15, 15, 4.7, .12, .64, t >= 2 && t <= 4 ? .52 * call : .04);
			part(g, parts, 1, 0, 4, 67, 43, .94, .58, .23 + .84 * flap);
			g.restore();
		} else { sprite(g, art, 1, birdX, birdY, 103 * flight); }
		for (var i = 0; i < 5; i++) {
			var p = progress(t, 2 + .36 * i, 3.2 + .36 * i);
			if (p <= 0 || p >= 1) { continue; }
			g.save(); g.globalAlpha *= Math.sin(p * Math.PI);
			g.translate(191 + p * 63, -80 - p * 83 + 12 * Math.sin(i)); g.rotate(.12 + p * .2);
			oval(g, 0, 0, 9, 6, "#ffc857"); line(g, 6, 0, 6, -24, 4, "#ffc857"); line(g, 6, -23, 18, -16, 4, "#ffc857"); g.restore();
		}
		g.restore();
	}
	function flask(g, parts, x, y, angle, tilt, t, seconds) {
		g.save(); g.translate(x, y); g.rotate(angle); g.save();
		g.beginPath(); g.moveTo(-26, -104); g.lineTo(-24, -50);
		g.bezierCurveTo(-28, -30, -83, -24, -84, 42); g.bezierCurveTo(-88, 139, 87, 139, 84, 42);
		g.bezierCurveTo(83, -17, 33, -32, 25, -50); g.lineTo(26, -104); g.closePath(); g.clip();
		g.rotate(-angle);
		var drained = ease(t, 2.46, 4.48);
		var level = (-31 + 91 * drained) * (1 - tilt) + (-29 + 45 * drained) * tilt;
		var wave = (4 + 8 * Math.sin(tilt * Math.PI)) * Math.sin(seconds * 4.3);
		var liquid = g.createLinearGradient(0, level - 5, 12, level + 102);
		liquid.addColorStop(0, "#fc85db"); liquid.addColorStop(.13, "#f52faf"); liquid.addColorStop(.64, "#a40e83"); liquid.addColorStop(1, "#5b135f");
		g.beginPath(); g.moveTo(-180, level);
		g.bezierCurveTo(-85, level + wave * 2, -4, level - wave * 2, 52, level + wave * .4);
		g.quadraticCurveTo(115, level + wave, 180, level); g.lineTo(180, 190); g.lineTo(-180, 190); g.closePath();
		g.fillStyle = liquid; g.fill(); g.strokeStyle = "rgba(255,196,239,.9)"; g.lineWidth = 2; g.stroke(); g.clip();
		for (var i = 0; i < 10; i++) {
			var cycle = (seconds * (.20 + noise(i) * .15) + i * .37) % 1;
			var bx = -75 + 150 * noise(i + 6) + 7 * Math.sin(cycle * tau + i), by = 129 - 155 * cycle;
			oval(g, bx, by, 1.7 + 3 * cycle, 2.1 + 3 * cycle, "rgba(255,208,242,.69)", 1.3);
		}
		g.restore(); part(g, parts, 0, 0, 0, 243, 243, .5, .5, 0); g.restore();
	}
	function potion(g, art, t, parts, seconds) {
		var arrive = ease(t, 0, .92), tilt = ease(t, 1.75, 2.65) * (1 - ease(t, 4.2, 5));
		var x = -67 - 350 * (1 - arrive), y = 29 + 7 * Math.sin(t * 4) + 300 * ease(t, 5, 6);
		var angle = 1.86 * tilt;
		var pool = ease(t, 2.62, 3.4) * (1 - ease(t, 4.85, 5.63));
		if (pool > 0) {
			var syrup = g.createLinearGradient(99, 98, 113, 119);
			syrup.addColorStop(0, "#ed78c2"); syrup.addColorStop(.48, "#cf3ca2"); syrup.addColorStop(1, "#741658");
			oval(g, 116, 108, 69 * pool, 11 * pool, syrup);
			var ripple = (seconds * 1.4) % 1;
			oval(g, 116, 106, (8 + ripple * 38) * pool, (1.5 + 4 * ripple) * pool, "rgba(255,196,230," + (.8 * (1 - ripple)) + ")", 1.5);
		}
		var head = progress(t, 2.32, 2.67), tail = progress(t, 4.48, 4.83);
		if (head > tail) {
			// A falling strand starts at the lower lip of the rotating bottle.
			var lipX = x + 20 * Math.cos(angle) + 108 * Math.sin(angle);
			var lipY = y + 20 * Math.sin(angle) - 108 * Math.cos(angle);
			var dx = 116 - lipX, dy = 106 - lipY;
			g.beginPath(); g.moveTo(lipX + dx * tail, lipY + dy * tail * tail);
			g.quadraticCurveTo(lipX + dx * (head + tail) / 2, lipY + dy * tail * head, lipX + dx * head, lipY + dy * head * head);
			g.lineCap = "round"; g.strokeStyle = "#962f9a"; g.lineWidth = 10 * tilt; g.stroke();
			g.strokeStyle = "#ff7ccd"; g.lineWidth = 4 * tilt; g.stroke();
		}
		for (var i = 0; i < 24; i++) {
			var age = t - 2.67 - .075 * i;
			if (age < 0 || age > 2) { continue; }
			var bx = 106 + (noise(i) - .5) * age * 137, by = 101 - age * (80 + noise(i + 8) * 80);
			var r = (6 + noise(i + 32) * 12) * Math.sin(age * Math.PI / 2);
			oval(g, bx, by, r, r, "rgba(189,52,159,.31)"); oval(g, bx, by, r, r, "#eda0dc", 1.5);
			oval(g, bx - r * .36, by - r * .40, r * .23, r * .13, "#ffe8ff");
		}
		if (parts.naturalWidth) { flask(g, parts, x, y, angle, tilt, t, seconds); }
		else { sprite(g, art, 0, x, y, 243, angle); }
		var pop = progress(t, 1.17, 2.75);
		sprite(g, art, 1, x - 178 * pop, y - 102 - 395 * pop + 612 * pop * pop, 51 * (1 - ease(t, 2.2, 2.75)), -pop * 5);
	}
	// These pieces retain the original positions of the pins in the 320-unit drawing.
	function hinge(g, parts, cell, x, y, angle) {
		part(g, parts, cell, x, y, 320, 320, x / 320, y / 320, angle);
	}
	function claw(g, art, t, parts, seconds) {
		var descend = ease(t, .65, 2.22), lift = ease(t, 2.7, 3.72);
		var carry = ease(t, 3.64, 4.65), release = ease(t, 4.7, 5.03);
		var x = -334 * (1 - ease(t, 0, 1.02)) + 183 * carry + 85 * ease(t, 5.1, 6);
		var y = -201 + 210 * descend - 135 * lift - 205 * ease(t, 5, 6);
		var grip = ease(t, 2.08, 2.63) - release, sway = .04 * Math.sin(seconds * 3.2) + .11 * Math.sin(carry * tau);
		line(g, x, -1200, x, y - 63, 8, "#373a53"); line(g, x - 1, -1200, x - 1, y - 63, 2, "#c7e9ed");
		var drop = Math.max(0, t - 4.84);
		var plushX = 183 * carry - 49 * sway * lift + 19 * drop;
		var plushY = 111 - 135 * lift + 695 * drop * drop;
		if (parts.naturalWidth) {
			g.save(); g.translate(plushX, plushY); g.rotate(sway * lift + .37 * drop);
			g.scale(.49 * (1 - .075 * grip), .49 * (1 + .065 * grip)); g.translate(-160, -160);
			hinge(g, parts, 6, 236, 229, .08 * Math.sin(seconds * 3.4) + .18 * Math.sin(carry * tau));
			hinge(g, parts, 5, 158, 179, .055 * Math.sin(seconds * 2.3) * lift);
			hinge(g, parts, 4, 156, 181, -.025 * Math.sin(seconds * 3) - .075 * grip);
			g.restore();
			g.save(); g.translate(x, y); g.rotate(sway); g.scale(175 / 320, 175 / 320); g.translate(-160, -160);
			var jaw = .29 - .57 * grip;
			hinge(g, parts, 1, 94, 169, jaw);
			hinge(g, parts, 2, 209, 169, -jaw);
			part(g, parts, 3, 0, -28 * (1 - grip), 320, 320, 0, 0, 0);
			part(g, parts, 0, 0, 0, 320, 320, 0, 0, 0); g.restore();
		} else { sprite(g, art, 1, plushX, plushY, 153, sway); sprite(g, art, 0, x, y, 175, sway); }
		var shine = Math.sin(progress(t, 2.25, 3.1) * Math.PI);
		if (shine > .01) {
			star(g, x + 83, y + 76, 19 * shine, "#ffd46d"); star(g, x - 64, y + 38, 12 * shine, "#fff2b0");
		}
	}
	function pinata(g, art, t, parts, seconds) {
		var phase = Math.sin(Math.min(t, 2.32) * 3.4);
		var tug = Math.sin(Math.PI * progress(t, .98, 1.32)) + Math.sin(Math.PI * progress(t, 1.64, 2.02)) + .85 * Math.sin(Math.PI * progress(t, 2.12, 2.36));
		var swing = .13 * phase + .07 * tug, x = -44 * phase, age = Math.max(0, t - 2.32);
		var y = -16 - 335 * (1 - ease(t, 0, 1.08)), fall = age * age * 127;
		y += 13 * tug;
		// Follow the painted loop on the piñata's back as it swings.
		var loopX = x - 25 * Math.cos(swing) + 38 * Math.sin(swing);
		var loopY = y - 25 * Math.sin(swing) - 38 * Math.cos(swing);
		line(g, 0, -950, loopX, loopY - ease(t, 2.32, 3.1) * 455, 4, "#bb985c");
		if (age < .43) {
			// Pull-string pinata: the paper star takes the tension before the belly tears.
			var reel = ease(age, 0, .43), knotX = x - 18 - 108 * age;
			var stringX = knotX + 15 + 21 * Math.sin(seconds * 2.8), endY = y + 127 + 23 * tug + fall - 65 * reel;
			g.save(); g.globalAlpha *= 1 - reel;
			g.strokeStyle = "#ffc345"; g.lineWidth = 3; g.beginPath(); g.moveTo(knotX, y + 34 + fall);
			g.quadraticCurveTo(knotX - 15 * Math.sin(seconds * 2.8), y + 91 + fall, stringX, endY); g.stroke();
			star(g, stringX, endY, 9 + 2 * tug, "#ffce5e"); g.restore();
		}
		if (age === 0 && parts.naturalWidth) {
			g.save(); g.translate(x, y); g.rotate(swing); g.translate(0, -142.5);
			flex(g, parts, 2, 285, 285, .5, seconds * 4.1 - .8, 7 + 10 * tug);
			flex(g, parts, 1, 285, 285, .5, seconds * 4.1 - .4, 5 + 8 * tug);
			part(g, parts, 0, 0, 0, 285, 285, .5, 0, 0); g.restore();
		} else if (age === 0) { sprite(g, art, 0, x, y, 285, swing); }
		else {
			for (var half = -1; half <= 1; half += 2) {
				var halfX = x + half * age * 108, halfAngle = swing + half * age * .91;
				if (parts.naturalWidth) { part(g, parts, half < 0 ? 3 : 4, halfX, y + fall, 285, 285, .5, .5, halfAngle); }
				else { sprite(g, art, 0, halfX, y + fall, 285, halfAngle, half); }
			}
			for (var i = 0; i < 45; i++) {
				var a = age - i * .018;
				if (a <= 0) { continue; }
				var px = x + (noise(i) - .5) * a * 410, py = y - a * (160 + noise(i + 5) * 190) + 142 * a * a;
				if (i % 3 === 0) {
					g.save(); g.translate(px, py); g.rotate(a * 3 + i);
					g.scale(.58 + .42 * Math.abs(Math.cos(a * 5 + i)), 1);
					var kind = i / 3 % 4, size = 29 + 19 * noise(i + 15);
					if (kind && parts.naturalWidth) {
						part(g, parts, 4 + kind, 0, 0, size, size * (kind === 1 ? .50 : .92), .5, .5, 0);
					} else { sprite(g, art, 1, 0, 0, size); }
					g.restore();
				}
				else {
					g.save(); g.translate(px, py); g.rotate(i + a * 5);
					g.fillStyle = ["#ffb436", "#46dfcf", "#f25b97", "#a889ff"][i % 4]; g.fillRect(-4, -7, 8, 14); g.restore();
				}
			}
		}
	}
	var effects = [
		{ id: "ufopickup", name: "UFO cattle call", description: "A flying saucer beams up a cow and banks out of sight.", draw: ufo, sound: "sfx-space-signal", cue: 1.25, pose: 2.62 },
		{ id: "cookieheist", name: "Cookie heist", description: "A raccoon snatches a cookie and makes a dash for it.", draw: raccoon, sound: "sfx-quick-swish", cue: 2.35, pose: 2.6 },
		{ id: "popcornpanic", name: "Popcorn panic", description: "A bouncing popcorn carton erupts in a shower of kernels.", draw: popcorn, sound: "sfx-confetti-pop", cue: 1.05, pose: 2.83 },
		{ id: "krakenink", name: "Kraken ink", description: "A little octopus surfaces and leaves three dripping ink spots on the glass.", draw: kraken, sound: "sfx-ocean-wave", cue: 1.72, pose: 2.97 },
		{ id: "cuckoocall", name: "Cuckoo call", description: "A carved clock swings into view and its cuckoo sings a few notes.", draw: clock, sound: "sfx-twin-chime", cue: 2.05, pose: 2.86 },
		{ id: "potionspill", name: "Potion spill", description: "A potion bottle pops its cork and pours a pool of bubbling pink magic.", draw: potion, sound: "sfx-champagne-pop", cue: 1.2, pose: 3.44 },
		{ id: "prizeclaw", name: "Arcade prize claw", description: "An arcade claw scoops up a plush axolotl and carries it away.", draw: claw, sound: "sfx-prize-reveal", cue: 2.35, pose: 2.78 },
		{ id: "pinataparty", name: "Piñata party", description: "A swinging piñata splits open and scatters wrapped candy and confetti.", draw: pinata, sound: "sfx-confetti-pop", cue: 2.32, pose: 2.88 }
	];
	var selected = new URLSearchParams(location.search);
	function threshold(key, label, usd) {
		return { key: key, label: label, type: "number", group: "Celebration (USD, 0 = off)", default: usd, min: 0, step: 0.01 };
	}
	// The alert box has already converted the contribution. A standalone preview only knows its typed label.
	function celebration(ctx, config) {
		var usd = ctx.donationUSD, label = config.amount;
		if (usd == null && /^\s*(?:USD\s*|\$)\d+(?:,\d{3})*(?:\.\d{1,2})?\s*$/i.test(label)) {
			usd = Number(label.replace(/USD|[$,\s]/gi, ""));
		}
		function reached(min) { return min > 0 && usd >= min; }
		return { sparkles: reached(config.sparkleusd), confetti: reached(config.confettiusd),
			fireworks: reached(config.fireworkusd), finale: reached(config.finaleusd) };
	}
	// Two comets curl around the artwork and open into gold stars. Fit the flight and
	// falling trails between the effect's cue and the fade, even for late reveals.
	function finale(g, t, side, tint) {
		var i, q, x, y, a, r, j, d, cx, cy, alpha = g.globalAlpha;
		var launch = (t - 0.23) / 0.38, burst = (t - 0.61) / 0.39;
		if (launch < 0 || burst > 1) { return; }
		g.save(); g.scale(side, 1);
		g.lineCap = "round";
		for (i = 38; i >= 0; i--) {
			q = launch - i * 0.011;
			if (q < 0 || q > 1) { continue; }
			x = 44 + 152 * q + 103 * Math.sin(Math.PI * q);
			y = 135 - 230 * q * q;
			r = 1 - i / 39;
			g.globalAlpha = alpha * r * r;
			oval(g, x, y, 9 * r, 9 * r, i % 3 ? "#ffad36" : tint);
			if (i % 3 === 0) { star(g, x + Math.sin(i) * 21, y + Math.cos(i) * 17, 6 * r, "#ffdd72"); }
			if (!i) { star(g, x, y, 20, "#fffbe0"); }
		}
		if (burst >= 0) {
			g.translate(196, -95);
			for (i = 0; i < 19; i++) {
				a = i * tau / 19;
				d = 46 + 32 * noise(i + 31);
				for (j = 4; j >= 0; j--) {
					q = burst - j * 0.028;
					if (q < 0) { continue; }
					r = d * (1 - Math.pow(1 - q, 4));
					cx = Math.cos(a) * r; cy = Math.sin(a) * r + 128 * q * q;
					g.globalAlpha = alpha * (1 - j / 5) * (1 - ease(q, 0.32, 0.87));
					star(g, cx, cy, (j ? 4 : 8) * (1 - q), j ? "#ffbc50" : i % 2 ? tint : "#fff9dd");
				}
			}
			g.globalAlpha = alpha * (1 - ease(burst, 0.65, 1));
			g.translate(0, 62 * burst * burst);
			g.rotate(-0.42 + 0.76 * burst);
			r = 31 * (1 + Math.sin(burst * Math.PI * 3) * (1 - burst) * 0.32) * ease(burst, 0, 0.1);
			g.beginPath();
			for (i = 0; i < 10; i++) {
				a = i * tau / 10 - Math.PI / 2; d = i % 2 ? r * 0.53 : r;
				g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
			}
			g.closePath(); g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = "#9c551b"; g.stroke();
			g.fillStyle = "#ffbc2e"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#fff6c2"; g.stroke();
			star(g, -r * 0.19, -r * 0.18, r * 0.49, "#fffce6");
		}
		g.restore();
	}
	// The sparkles start with the effect's own cue and stay behind the artwork, clear of the caption.
	function celebrate(g, elapsed, layers, tint, cue) {
		if (!layers || elapsed < 0 || elapsed > Math.max(3.6, layers.finale ? 5.7 - cue : 0)) { return; }
		var i, side, age, a, x, y, r, c, alpha = g.globalAlpha;
		g.save();
		for (side = -1; side <= 1; side += 2) {
			if (layers.finale) { finale(g, elapsed / (5.7 - cue), side, tint); }
			for (i = 0; layers.sparkles && i < 7; i++) {
				age = (elapsed - i * 0.14) / 0.85;
				if (age < 0 || age > 1) { continue; }
				a = (i + age) * 0.36;
				x = side * (131 + 69 * Math.sin(a)); y = 100 - a * 98;
				star(g, x, y, Math.sin(age * Math.PI) * (i % 2 ? 8 : 15), i % 2 ? tint : "#fff3bc");
			}
			for (i = 0; layers.confetti && i < 18; i++) {
				age = (elapsed - noise(i + 11) * 0.55) / 2;
				if (age < 0 || age > 1) { continue; }
				x = side * (60 + (115 + noise(i) * 88) * ease(age, 0, 0.9));
				y = 90 + 64 * age - (145 + 145 * noise(i + 23)) * 4 * age * (1 - age);
				c = i % 3 === 0 ? "#ffcf58" : i % 3 === 1 ? "#fff6e4" : tint;
				g.globalAlpha = alpha * (1 - ease(age, 0.75, 1));
				a = i + age * 12;
				line(g, x, y, x + 9 * Math.cos(a), y + 13 * Math.sin(a), 3 + 2 * Math.cos(a), c);
			}
			g.globalAlpha = alpha;
			if (!layers.fireworks) { continue; }
			for (i = 0; i < 32; i++) {
				age = (elapsed - (side > 0 ? 1.24 : 0.82) - (i % 2) * 0.82) / 1.36;
				if (age < 0 || age > 1) { continue; }
				a = i * tau / 32; r = 94 * (1 - (1 - age) * (1 - age));
				x = side * (168 - 90 * (i % 2)) + Math.cos(a) * r;
				y = -118 + Math.sin(a) * r + 72 * age * age;
				g.globalAlpha = alpha * (1 - ease(age, 0.42, 1));
				line(g, x, y, x - Math.cos(a) * 22 * (1 - age), y - Math.sin(a) * 22 * (1 - age) - 12 * age, 3, i % 2 ? tint : "#ffbb45");
				star(g, x, y, 7 * (1 - age), "#fffce5");
			}
			g.globalAlpha = alpha;
		}
		g.restore();
	}
	function register(effect) {
		var id = effect.id, name = effect.name;
		// The alert receiver parks its viewer before the first donation.
		if (selected.has("hosted") && selected.get("t") === id) {
			if (!effect.partsOnly) { sheetFor(id); }
			sheetFor(id + "-parts");
		}
		var template = {
			id: id, name: name, description: effect.description, category: "rewards", donations: "all",
			size: [1920, 1080], sizeFor: K.stageSize,
			fields: [
				{ key: "name", label: "Donor", type: "text", group: "Moment", default: "SkyPilot", live: true },
				{ key: "amount", label: "Amount", type: "text", group: "Moment", default: "$20", live: true },
				{ key: "caption", label: "Show donor and amount", type: "bool", group: "Moment", default: true },
				threshold("sparkleusd", "Sparkles from", 10),
				threshold("confettiusd", "Confetti from", 50),
				threshold("fireworkusd", "Fireworks from", 100),
				threshold("finaleusd", "Grand finale from", 500),
				K.CANVAS_FIELD
			].concat(K.whenFields({ length: 12, min: 4 }), K.soundFields("sound", "Effect sound", effect.sound), [K.VOLUME_FIELD]),
			presets: [{ name: name, tags: effect.tags || ["gaming", "celebrate"], thumbnail: "scenery/previews/" + id + "-1.webp", values: {} }],
			render: function (root, c, ctx) {
				if (id === "pinataparty" && c.playon === "pinata") {
					// A link without a session must never announce a live Piñata on load.
					if (!ctx.preview && !ctx.studioAlert) return;
					c = Object.assign({}, c, { name: "Twitch Piñata is live!", amount: "", caption: true });
				}
				var art = effect.partsOnly ? null : sheetFor(id), parts = sheetFor(id + "-parts");
				var st = K.stage(root), elapsed = 0, active = false, sounded = false, scale = 1;
				// One pose for a visitor who asked for less motion. On stream the donor's animation always plays.
				var calm = !SSO.onStream() && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
				var layers = calm ? null : celebration(ctx, c);
				var tint = /ufo|kraken|frost|penguin/.test(id) ? "#73edff" : /potion|pinata|claw/.test(id) ? "#ff87cc" : "#ffa462";
				var caption = document.createElement("div");
				caption.style.cssText = "position:absolute;left:5%;width:90%;display:flex;justify-content:center;align-items:baseline;white-space:nowrap;font:800 4.6vmin/1.13 system-ui,sans-serif;font:800 clamp(16px,4.6vmin,72px)/1.13 system-ui,sans-serif;color:#fff9ea;text-shadow:0 2px 0 #242130,2px 0 0 #242130,-2px 0 0 #242130,0 -2px 0 #242130,0 3px 7px #181423;opacity:0";
				var donor = document.createElement("span"), amount = document.createElement("span");
				donor.style.cssText = "min-width:0;overflow:hidden;text-overflow:ellipsis;padding:3px";
				donor.textContent = c.name;
				amount.style.cssText = "flex:none;max-width:60%;overflow:hidden;text-overflow:ellipsis;padding:3px";
				amount.textContent = c.name && c.amount ? "/ " + c.amount : c.amount;
				caption.appendChild(donor); caption.appendChild(amount);
				st.mid.appendChild(caption);
				st.onfit = function () {
					scale = Math.min(st.W / 565, st.H / 510);
					caption.style.top = (st.H * .44 + 177 * scale) + "px";
				};
				st.onfit();
				st.tick = function (dt) {
					if (!active) { return false; }
					elapsed += dt;
					var t = elapsed * 6 / c.length;
					if (!sounded && t >= effect.cue) {
						sounded = true; K.playSound(c.sound, c.volume, ctx);
					}
					caption.style.opacity = c.caption ? ease(t, .65, 1.12) * (1 - ease(t, 5.15, 5.95)) : 0;
					active = t < 6;
					return active;
				};
				st.draw = function (g) {
					var t = elapsed * 6 / c.length;
					g.save(); g.translate(st.W / 2, st.H * .44); g.scale(scale, scale);
					g.globalAlpha = ease(t, 0, .34) * (1 - ease(t, 5.15, 5.95));
					celebrate(g, t - effect.cue, layers, tint, effect.cue);
					effect.draw(g, art, calm ? effect.pose : t, parts, calm ? effect.pose * 2 : elapsed);
					g.restore();
				};
				K.bindTriggers(root, c, ctx, function () { elapsed = 0; sounded = false; active = true; }, c.length);
			}
		};
		if (id === "pinataparty") {
			template.donations = false;
			template.donationThreshold = true;
			template.alertTrigger = function (c) {
				if (c.playon === "manual") return "";
				return c.playon === "pinata" ? "pinata" : "donation";
			};
			template.fields.forEach(function (field) {
				if (field.group === "Moment" || /usd$/.test(field.key)) {
					field.show = { playon: "!pinata" };
				}
			});
		}
		SSO.register(template);
		if (id === "pinataparty") {
			// Put the trigger above the session and donation filters added by register().
			template.fields.unshift({ key: "playon", label: "Play on", type: "select", group: "Event alerts", keep: true,
				default: "donation", options: [["donation", "Donations"], ["pinata", "Twitch Piñata"], ["manual", "Manual / OBS"]] });
		}
	}
	effects.forEach(register);
	K.donationEffects = { register: register, part: part, ease: ease, progress: progress, noise: noise,
		oval: oval, line: line, star: star, shadow: contactShadow };
})();
