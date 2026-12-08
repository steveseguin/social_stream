/* Live ink drawings. Each opening and its foreground share the same local coordinates. */
(function () {
	"use strict";
	var Path2D = SSO.vectorInk ? SSO.vectorInk.Path : self.Path2D;
	var TAU = Math.PI * 2,
		cache = new Map();
	function path(d) {
		if (typeof d !== "string") return d;
		if (!cache.has(d)) cache.set(d, new Path2D(d));
		return cache.get(d);
	}
	function ink(g, d, fill, edge, w) {
		var shape = path(d);
		if (fill) {
			g.fillStyle = fill;
			g.fill(shape);
		}
		if (edge) {
			g.strokeStyle = edge;
			g.lineWidth = w;
			g.stroke(shape);
		}
	}
	function oval(x, y, rx, ry) {
		var p = new Path2D();
		p.ellipse(x, y, rx, ry, 0, 0, TAU);
		return p;
	}
	function pen(g, x, y, rx, ry, fill, edge, w) {
		ink(g, oval(x, y, rx, ry), fill, edge, w);
	}
	function repeat(d, count, radius, start) {
		var shape = new Path2D();
		for (var i = 0; i < count; i++) {
			var a = (start || 0) + (TAU * i) / count,
				c = Math.cos(a),
				s = Math.sin(a);
			shape.addPath(path(d), { a: c, b: s, c: -s, d: c, e: radius * c, f: radius * s });
		}
		return shape;
	}
	function turn(g, a, fn) {
		g.save();
		g.rotate(a);
		fn();
		g.restore();
	}
	var palettes = [
		["#211932", "#55334e", "#291b30", "#ed6849", "#408e88", "#ffdda4"],
		["#123a40", "#24575a", "#132a36", "#ee895a", "#77c4a5", "#ffe0a4"],
		["#272641", "#4f466b", "#201d32", "#de80a4", "#83bec8", "#ffda9c"],
		["#562a3f", "#88404f", "#302138", "#f49b42", "#71b5a1", "#ffe4ac"],
		["#213b3b", "#445647", "#1b2c32", "#e39956", "#99c799", "#f7dcad"],
		["#1a2b47", "#344c68", "#182239", "#e78a59", "#9acacb", "#ffe1b0"]
	];
	var familyStage = {
		Tidepool: "tide",
		Canopy: "canopy",
		Aviary: "feathers",
		Herbarium: "corolla",
		Entomology: "chrysalis",
		Planetarium: "orrery",
		Sound: "strings",
		Invention: "gears",
		Passage: "tide",
		Monuments: "arch",
		Myth: "maw",
		Curios: "crystal",
		Workshop: "gears",
		Dreamscape: "crystal"
	};
	var stages = {
		"drakkar-dragon": "rigging", sail: "rigging", sailboat: "rigging", trireme: "rigging",
		"ship-wheel": "rigging", anchor: "rigging", sextant: "rigging",
		waterfall: "valley", mountains: "valley", iceberg: "valley", volcano: "valley",
		ammonite: "shell",
		"spiral-shell": "shell",
		"oyster-pearl": "shell",
		snail: "shell",
		"photo-camera": "shutter",
		telescope: "shutter",
		observatory: "shutter",
		"magnifying-glass": "shutter",
		"film-projector": "shutter",
		"cuckoo-clock": "clock",
		"pendulum-swing": "clock",
		lighthouse: "arch",
		"mushroom-house": "arch",
		"crystal-ball": "orrery",
		"g-clef": "strings",
		"shark-jaws": "maw",
		"dragon-head": "maw",
		cave: "crystal",
		prism: "crystal",
		agave: "corolla",
		"spider-web": "web",
		"hanging-spider": "web",
		"dream-catcher": "web",
		jellyfish: "medusa",
		"giant-squid": "medusa",
		octopus: "medusa",
		"kraken-tentacle": "medusa",
		"audio-cassette": "cassette",
		boombox: "cassette",
		lantern: "lantern",
		"asian-lantern": "lantern",
		hourglass: "sand",
		"sewing-string": "loom",
		"sewing-needle": "loom",
		"musical-keyboard": "keys",
		"piano-keys": "keys",
		xylophone: "keys",
		"astronaut-helmet": "visor",
		owl: "owl",
		"falcon-moon": "owl"
	};
	var colours = {
		rigging: 1, valley: 2,
		tide: 1,
		shell: 1,
		canopy: 4,
		feathers: 2,
		chrysalis: 1,
		corolla: 4,
		orrery: 5,
		strings: 0,
		gears: 1,
		arch: 3,
		maw: 3,
		crystal: 2,
		shutter: 0,
		clock: 3,
		web: 2,
		medusa: 1,
		cassette: 0,
		lantern: 3,
		sand: 3,
		loom: 4,
		keys: 0,
		visor: 5,
		owl: 4
	};
	function seed(name) {
		var h = 2166136261;
		for (var i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
		return h >>> 0;
	}
	function make(subject) {
		var name = subject.name,
			stage = stages[name] || familyStage[subject.family] || name,
			h = seed(name);
		var p = palettes[colours[stage] || 0].slice();
		if (h % 3 === 0 && subject.family !== "Woodcut") p[3] = palettes[(h >>> 12) % palettes.length][3];
		var outlines = SSO.eyeImpressions[subject.family],
			shape = outlines ? new Path2D(outlines[name]) : null;
		return { name: name, family: subject.family, stage: stage, p: p, shape: shape, seed: h, phase: (h % 628) * 0.01 };
	}
	// Each pair of drawings shares an engraving. Its outer marks pass over the old lip,
	// split inside it, and take on the shape and ink of the approaching subject.
	var engraving = {
		eye: "iris",
		eclipse: "iris",
		shutter: "iris",
		orrery: "iris",
		visor: "iris",
		moth: "wing",
		feathers: "wing",
		chrysalis: "wing",
		owl: "wing",
		web: "wing",
		canopy: "leaf",
		corolla: "leaf",
		lantern: "leaf",
		shell: "shell",
		medusa: "shell",
		tide: "shell",
		maw: "shell",
		arch: "stone",
		clock: "stone",
		sand: "stone",
		crystal: "stone",
		strings: "wire",
		cassette: "wire",
		keys: "wire",
		loom: "wire",
		gears: "wire",
		rigging: "wire",
		valley: "stone"
	};
	// Two cubic sides of an iris fibre, wing scale, leaf, shell chamber, jewel and nib.
	// The common endpoints let one silhouette grow into another along a single stroke.
	var forms = {
		iris: [0.23, -0.05, 0.74, -0.48, 1, 0, 0.74, 0.32, 0.34, 0.08],
		wing: [0.28, -0.01, 0.47, -0.66, 1, -0.42, 1.04, 0.11, 0.57, 0.35],
		leaf: [0.18, -0.48, 0.7, -0.28, 1, -0.22, 0.75, -0.1, 0.59, 0.52],
		shell: [0.58, 0.14, 0.35, -0.81, 0.95, -0.58, 1.28, -0.26, 0.98, 0.54],
		stone: [0.16, -0.18, 0.32, -0.36, 0.67, -0.38, 1.43, -0.05, 0.76, 0.31],
		wire: [0.37, -0.03, 0.5, -0.39, 0.92, -0.29, 1.17, 0.44, 0.45, 0.18]
	};
	// Matched landmarks around the outside and through the middle of each small print.
	// An eyelid can open into two wings while its pupil uncurls into their veins.
	var emblems = {
		eye: [
			[-53, 0, -37, -13, -26, -19, -12, -24, 0, -23, 14, -24, 27, -18, 43, -10, 53, 0, 39, 13, 26, 19, 13, 25, 0, 24, -14, 24, -27, 18, -41, 11, -53, 0],
			[0, -18, 25, -16, 24, 17, 0, 18, -25, 17, -24, -16, 0, -18, -15, -10, -12, 10, 0, 10, 14, 9, 13, -8, 0, -9]
		],
		wing: [
			[-51, -26, -25, -29, 0, -4, 24, -28, 51, -26, 48, -4, 29, 4, 42, 17, 18, 30, 9, 38, 0, 9, -10, 37, -19, 30, -41, 17, -29, 4, -47, -3, -51, -26],
			[-31, -15, -22, -12, -14, -3, 0, 2, 15, -2, 21, -14, 33, -17, 30, -7, 12, 5, 2, 5, 10, 10, 18, 15, 23, 17]
		],
		shell: [
			[-44, 1, -44, -17, -30, -27, -21, -34, -3, -34, 18, -35, 31, -22, 47, -8, 48, 6, 33, 13, 22, 9, 14, 32, -2, 31, -22, 31, -30, 19, -43, 13, -44, 1],
			[43, 4, 39, -26, 4, -35, -15, -22, -43, -5, -25, 22, -4, 18, 16, 18, 23, -4, 9, -11, -7, -22, -19, 2, -4, 4]
		],
		iris: [
			[-41, 0, -41, -12, -31, -23, -20, -34, -1, -34, 15, -34, 30, -24, 42, -14, 42, 0, 42, 15, 31, 24, 15, 34, 0, 34, -15, 34, -31, 24, -41, 13, -41, 0],
			[2, -30, 15, -27, 27, -10, 25, 4, 5, 10, 0, 19, -19, 14, -23, -4, -20, -12, -6, -19, 4, -13, 10, -3, 10, 10]
		],
		leaf: [
			[-52, 12, -37, -4, -32, -15, -16, -29, 0, -24, 21, -21, 29, -28, 42, -28, 51, -31, 45, -9, 29, 4, 22, 21, 0, 24, -19, 29, -28, 19, -41, 11, -52, 12],
			[-41, 13, -18, 7, 1, 1, 38, -22, 21, -10, 11, 2, 0, 6, -3, 1, -10, -10, -12, -13, -10, -6, -13, 4, -17, 8]
		],
		stone: [
			[-46, 9, -37, -5, -28, -17, -19, -24, 0, -36, 15, -26, 26, -19, 38, -2, 46, 9, 34, 16, 23, 20, 14, 25, 0, 31, -18, 23, -24, 20, -37, 14, -46, 9],
			[-43, 8, -22, 7, 0, 4, 42, 8, 25, 5, 12, -6, 0, -31, -12, -11, -16, -2, -20, 6, -15, 12, -7, 23, 0, 27]
		],
		wire: [
			[-48, -2, -46, -17, -33, -18, -20, -26, -4, -18, 14, -15, 25, -21, 47, -24, 47, -4, 46, 8, 30, 12, 20, 20, 1, 16, -11, 13, -29, 19, -48, 22, -48, -2],
			[-39, -2, -26, -18, -14, 17, -1, 0, 14, -23, 29, 9, 40, -9, 29, 9, 13, -8, 2, 7, -17, 24, -24, -10, -39, 5]
		]
	};
	function emblemType(stage) {
		return stage === "eye" ? "eye" : engraving[stage];
	}
	function emblemPaths(start, end, u) {
		function part(index) {
			var p = new Path2D(), a = start[index], b = end[index];
			function at(k) { return a[k] + (b[k] - a[k]) * u; }
			p.moveTo(at(0), at(1));
			if (index === 0) {
				for (var k = 2; k < a.length; k += 4) p.quadraticCurveTo(at(k), at(k+1), at(k+2), at(k+3));
				p.closePath();
			} else {
				for (var k = 2; k < a.length; k += 6) p.bezierCurveTo(at(k), at(k+1), at(k+2), at(k+3), at(k+4), at(k+5));
			}
			return p;
		}
		return [part(0), part(1)];
	}
	var fixedEmblems = {};
	Object.keys(emblems).forEach(function (name) {
		fixedEmblems[name] = emblemPaths(emblems[name], emblems[name], 0);
	});
	function morph(g, link, age) {
		var p = link.pins;
		for (var i = 0; i < p.length; i++) {
			var pin = p[i],
				u = Math.max(0, Math.min(1, (age + 14 - i * 2.3) / 16));
			u = u * u * (3 - 2 * u);
			g.save();
			g.translate(pin[0], pin[1]);
			g.rotate(pin[2] + 0.09 * Math.sin(age * 0.48 + i));
			g.scale(pin[3], pin[3] * (0.92 + 0.08 * Math.cos(age * 0.9 + i)));
			var shape;
			if (u === 0 || link.start === link.end) shape = fixedEmblems[link.start];
			else if (u === 1) shape = fixedEmblems[link.end];
			else shape = emblemPaths(emblems[link.start], emblems[link.end], u);
			ink(g,shape[0],link.colors[i%3],link.outline,2.8);
			ink(g,shape[1],null,link.etching,1.9);
			g.restore();
		}
	}
	function mixInk(a, b, u) {
		var left = parseInt(a.slice(1), 16),
			right = parseInt(b.slice(1), 16),
			rgb = 0;
		for (var shift = 0; shift <= 16; shift += 8) rgb |= Math.round(((left >> shift) & 255) * (1 - u) + ((right >> shift) & 255) * u) << shift;
		return "#" + ("000000" + rgb.toString(16)).slice(-6);
	}
	function passage(parent, child) {
		var from = engraving[parent.stage],
			to = engraving[child.stage],
			start = forms[from],
			end = forms[to],
			n = to === "wing" ? 14 : to === "stone" ? 9 : 11,
			offset = child.name === "moth" ? 0 : (child.seed % 31) * 0.019,
			marks = [new Path2D(), new Path2D(), new Path2D()],
			cuts = new Path2D(),
			forks = new Path2D(),
			pins = [];
		var oldInk = parent.name === "moth" ? "#edac53" : parent.name === "eye" ? "#74bbab" : parent.p[4],
			ground = child.name === "moth" ? "#163738" : child.p[0],
			colors = [mixInk(ground, oldInk, 0.55), mixInk(ground, child.p[4], 0.46), mixInk(ground, child.p[3], 0.49)];
		function point(a, u, side) {
			var radius = 1550 * Math.pow(0.106, u),
				inner = u * u * (3 - 2 * u),
				bend = 0;
			if (to === "shell") bend = 2.32*u;
			else if (to === "wing") bend = -0.48*Math.sin(2*a);
			else if (to === "leaf") bend = 0.82*Math.sin(3*a+2*u)*u;
			else if (to === "iris") bend = 0.94*u;
			var angle = a + bend + (1 - inner) * (from === "shell" ? -0.58 * u : 0.16 * Math.sin(2 * a + 4 * u)) + side;
			var x = radius * Math.cos(angle),
				y = radius * Math.sin(angle);
			if (to === "wing") {
				// Four fans of pinions converge at the wing roots.
				x += Math.sign(Math.cos(a)) * 116 * inner;
				y = y * (0.88 - 0.45 * inner) + Math.sign(Math.sin(a)) * 58 * Math.sin(Math.PI * u);
			} else if (to === "stone") {
				// Ribbed vaults rise vertically before turning towards the keystone.
				x *= 0.76 + 0.47 * Math.abs(Math.sin(a));
				y = y * 0.81 - (1 - Math.abs(Math.cos(a))) * radius * 0.32;
				x += Math.cos(a) * 118 * Math.sin(Math.PI * u);
			} else if (to === "wire") {
				// Parallel runs gather on opposite sides of a soundboard or loom.
				x += 215 * Math.cos(a) * inner;
				y = y * 0.7 + 90 * Math.sin(5 * u + 2 * a) * Math.sin(Math.PI * u);
			}
			return [x, y];
		}
		function ribbon(path, a, begin, finish, fork, width) {
			for (var face = 0; face < 2; face++) {
				for (var k = 0; k <= 20; k++) {
					var v = face ? 1 - k / 20 : k / 20,
						u = begin + v * (finish - begin),
						side = fork * v * v + (face ? -1 : 1) * width * Math.sin(Math.PI * v) * (0.55 + 0.45 * v),
						q = point(a, u, side);
					if (!face && !k) path.moveTo(q[0], q[1]);
					else path.lineTo(q[0], q[1]);
				}
			}
			path.closePath();
		}
		for (var j = 0; j < n; j++) {
			var a = ((j + 0.18 * Math.sin(j * 2.43)) * TAU) / n + offset,
				sign = j % 2 ? 1 : -1;
			ribbon(marks[j % 2], a, 0, 1, 0, j % 3 ? 0.055 : 0.085);
			ribbon(cuts, a + 0.015, 0.11, 0.98, 0, 0.007);
			ribbon(forks, a, 0.21, 0.72, sign * 0.13, 0.011);
			if (j === 1 || j === Math.floor(n / 2) || j === n - 2) {
				var root = point(a, 0.47 + (j % 3) * 0.065, 0);
				pins.push([root[0], root[1], 0.46 * Math.sin(a), 0.82 + (j % 3) * 0.26]);
			}
			for (var k = 0; k < 4; k++) {
				var u = 0.18 + k * 0.192 + 0.022 * Math.sin(j),
					q = point(a, u, 0),
					v = point(a, u + 0.024, 0),
					direction = Math.atan2(v[1] - q[1], v[0] - q[0]) + sign * (0.62 + 0.09 * k),
					len = 160 * Math.pow(0.14, u),
					cs = len * Math.cos(direction),
					sn = len * Math.sin(direction),
					outline = [],
					f = u * u * (3 - 2 * u);
				for (var m = 0; m < start.length; m++) outline[m] = start[m] + f * (end[m] - start[m]);
				var leaf = new Path2D();
				leaf.moveTo(0, 0);
				leaf.bezierCurveTo(outline[0], outline[1], outline[2], outline[3], outline[4], outline[5]);
				leaf.bezierCurveTo(outline[6], outline[7], outline[8], outline[9], 0, 0);
				leaf.closePath();
				var matrix = { a: cs, b: sn, c: -sign * sn, d: sign * cs, e: q[0], f: q[1] };
				marks[k < 1 ? 0 : 2].addPath(leaf, matrix);
				var split = new Path2D();
				split.moveTo(0.12, 0);
				split.quadraticCurveTo(0.46, 0.035, outline[4] * 0.94, outline[5] * 0.91);
				split.quadraticCurveTo(0.53, 0.13, 0.12, 0);
				cuts.addPath(split, matrix);
				sign = -sign;
			}
		}
		return {
			marks: marks,
			cuts: cuts,
			forks: forks,
			colors: colors,
			etching: mixInk(ground, child.p[5], 0.71),
			outline: child.p[2],
			pins: pins,
			start: emblemType(parent.stage),
			end: emblemType(child.stage)
		};
	}
	function drawPassage(g, passage, fringe, age) {
		// Only the fine engraving crosses the edge. The wider colour stays on the inside.
		if (!fringe) {
			for (var j = 0; j < 3; j++) ink(g, passage.marks[j], passage.colors[j]);
		}
		ink(g, passage.forks, passage.colors[0]);
		ink(g, passage.cuts, passage.etching);
		if (!fringe) morph(g, passage, age);
	}
	function fringe(g, hole, inside) {
		if (!inside.fringe) return;
		g.save();
		g.scale(1.16, 1.16);
		g.clip(hole);
		inside.fringe();
		g.restore();
	}
	// The heralds inhabit the scene on either side of the passage. Ink bands run inside their contours.
	var wash = path("M-20 353 Q105 261 234 319 T545 215 V544 H-20Z");
	var cut = path("M-20 371 Q112 277 235 334 T550 227 M-20 380 Q112 286 235 343 T550 236");
	function figure(g, d, x, y, size, angle, flip, flex) {
		if (!d.shape) return;
		var p = d.p;
		g.save();
		g.translate(x, y);
		g.rotate(angle);
		g.scale((flip * size) / 512, size / 512);
		g.transform(1, 0, flex || 0, 1, 0, 0);
		g.translate(-256, -256);
		ink(g, d.shape, p[5], p[2], 9);
		g.clip(d.shape);
		ink(g, wash, p[3]);
		ink(g, cut, null, p[2], 2.2);
		g.restore();
	}
	var glints = new Path2D(),
		specks = new Path2D(),
		flash = path("M0 -8 Q1 -1 6 0 Q1 1 0 8 Q-1 1 -6 0 Q-1 -1 0 -8Z");
	for (var j = 0; j < 117; j++) {
		var sx = ((j * 353) % 1399) - 699,
			sy = ((j * 241) % 1193) - 596;
		if (j % 4) specks.addPath(oval(sx, sy, 1.6 + (j % 3), 1 + (j % 3)));
		else glints.addPath(flash, { a: 0.5 + (j % 3) * 0.2, d: 0.5 + (j % 3) * 0.2, e: sx, f: sy });
	}
	var rays = repeat("M156 -3 Q362 -64 835 -94 L835 -52 Q395 -44 156 3Z", 32, 0);
	var etch = repeat("M182 -1 Q332 -25 710 -35", 32, 0, 0.045);
	var currents = new Path2D(),
		foam = new Path2D(),
		vaults = new Path2D(),
		grooves = new Path2D(),
		leaves = new Path2D(),
		map = new Path2D();
	for (var k = -8; k <= 8; k++) {
		for (var j = 0; j < 3; j++) {
			var y = k * 91 + j * 6;
			currents.moveTo(-950, y);
			for (var x = -950; x < 960; x += 150) currents.bezierCurveTo(x + 45, y - 27, x + 96, y + 28, x + 150, y);
		}
		foam.moveTo(k * 150, 0);
		foam.bezierCurveTo(k * 150 + 12, -5, k * 150 + 24, -28, k * 150 + 37, -18);
		foam.bezierCurveTo(k * 150 + 28, -16, k * 150 + 31, -7, k * 150 + 45, -2);
		vaults.moveTo(k * 176 - 86, 510);
		vaults.lineTo(k * 176 - 86, -80);
		vaults.quadraticCurveTo(k * 176 - 80, -145, k * 176, -187);
		vaults.quadraticCurveTo(k * 176 + 83, -143, k * 176 + 86, -80);
		vaults.lineTo(k * 176 + 86, 510);
		if (k > 0) {
			grooves.addPath(oval(0, 0, 80 + k * 58, 60 + k * 40));
			grooves.addPath(oval(0, 0, 84 + k * 58, 63 + k * 40));
		}
		map.moveTo(-790, k * 98);
		map.lineTo(790, k * 98);
		map.moveTo(k * 98, -790);
		map.lineTo(k * 98, 790);
	}
	for (var k = 0; k < 50; k++) {
		var x = ((k * 277) % 1523) - 760,
			y = ((k * 359) % 1109) - 555,
			a = k * 1.59,
			s = 0.35 + (k % 5) * 0.14;
		leaves.addPath(path("M0 0 Q18 -45 73 -62 Q52 -11 0 0Z M3 -2 L60 -50"), {
			a: s * Math.cos(a),
			b: s * Math.sin(a),
			c: -s * Math.sin(a),
			d: s * Math.cos(a),
			e: x,
			f: y
		});
	}
	function sky(g, d, t) {
		var p = d.p;
		g.save();
		switch (d.stage) {
			case "tide":
			case "shell":
			case "medusa":
			case "rigging":
				g.translate(150 * Math.sin(t * 0.21), 17 * Math.sin(t * 0.48));
				ink(g, currents, null, p[1], 2.4);
				for (var j = -2; j <= 2; j++) {
					g.translate(27, 84);
					ink(g, foam, null, p[4], 2);
				}
				break;
			case "canopy":
			case "chrysalis":
			case "corolla":
			case "feathers":
			case "web":
			case "owl":
				g.rotate(0.037 * Math.sin(t * 0.63));
				ink(g, leaves, p[1], p[2], 2);
				break;
			case "valley":
				g.translate(20*Math.sin(t*0.22),0);
				ink(g,"M-900 -229 Q-680 -277 -505 -242 T-117 -246 M-595 -264 Q-428 -278 -327 -253 M204 -207 Q383 -250 581 -224 T911 -239",null,p[1],4);
				break;
			case "arch":
			case "clock":
			case "lantern":
			case "sand":
				ink(g, vaults, null, p[1], 18);
				g.translate(0, -7);
				ink(g, vaults, null, p[2], 2);
				break;
			case "gears":
			case "shutter":
			case "cassette":
			case "loom":
				g.rotate(-0.19);
				ink(g, map, null, p[1], 2);
				turn(g, t * 0.07, function () {
					ink(g, grooves, null, p[1], 3);
				});
				break;
			case "strings":
			case "orrery":
			case "keys":
			case "visor":
				g.rotate(-0.32 + 0.08 * Math.sin(t * 0.35));
				ink(g, grooves, null, p[1], 4);
				break;
			default:
				turn(g, 0.085 * Math.sin(t * 0.39), function () {
					ink(g, rays, p[1]);
					ink(g, etch, null, p[2], 2);
				});
		}
		g.restore();
		ink(g, specks, p[4]);
		g.save();
		g.globalAlpha = 0.66 + 0.24 * Math.sin(t * 1.3);
		ink(g, glints, p[5]);
		g.restore();
	}
	// The path that clips the next world is also used to ink its lip. It never positions the camera.
	function opening(g, d, hole, inside, edge, width) {
		if (edge) ink(g, hole, d.p[2], edge, width);
		fringe(g, hole, inside);
		g.save();
		g.clip(hole);
		inside();
		g.restore();
	}
	var leaf = path("M0 0 C-14 -32 -31 -60 1 -124 C35 -77 28 -28 0 0Z");
	var leafVein = path("M0 -4 Q6 -53 1 -110 M4 -43 L-12 -67 M4 -66 L16 -83");
	function blade(g, x, y, s, a, p) {
		g.save();
		g.translate(x, y);
		g.rotate(a);
		g.scale(s, s);
		ink(g, leaf, p[4], p[2], 3);
		ink(g, leafVein, null, p[2], 2);
		g.restore();
	}
	function swim(g, d, t) {
		for (var i = 0; i < 4; i++) {
			var u = (t * 0.057 + i * 0.25 + d.phase) % 1,
				x = -690 + u * 1380,
				y = (i % 2 ? 1 : -1) * (110 + 44 * Math.sin(TAU * u + i));
			figure(g, d, x, y, i % 2 ? 131 : 208, 0.1 * Math.cos(TAU * u + i), 1, 0.09 * Math.sin(t * 2.4 + i));
		}
	}
	var wave = path("M-810 10 Q-730 -38 -650 3 T-490 3 T-330 3 T-170 3 T-10 3 T150 3 T310 3 T470 3 T630 3 T790 3 T950 3");
	function tide(g, d, t, inside) {
		var p = d.p;
		for (var j = 0; j < 6; j++) {
			g.save();
			g.translate((t * (j % 2 ? 16 : -14)) % 320, -320 + j * 128);
			ink(g, wave, null, p[1], 15);
			g.translate(0, -11);
			ink(g, wave, null, p[4], 1.8);
			g.restore();
		}
		swim(g, d, t);
		var lift = 13 * Math.sin(t * 1.05),
			hole = new Path2D();
		hole.moveTo(-201, 65);
		hole.bezierCurveTo(-174, 28, -192, -115, -70, -145 + lift);
		hole.bezierCurveTo(-106, -100, -82, -62, -56, -79);
		hole.bezierCurveTo(1, -145, 110, -131 - lift, 166, -64);
		hole.bezierCurveTo(109, -77, 110, -39, 149, -19);
		hole.bezierCurveTo(218, 24, 170, 122, 78, 130);
		hole.bezierCurveTo(8, 151, -88, 91, -201, 65);
		hole.closePath();
		g.save();
		g.scale(1.12, 1.14);
		ink(g, hole, p[4], p[2], 11);
		g.restore();
		opening(g, d, hole, inside, p[5], 4);
		for (var i = 0; i < 12; i++) {
			var u = (t * 0.24 + i * 0.123) % 1;
			pen(g, -185 + i * 33 + Math.sin(u * 5 + i) * 15, -83 - 114 * u, 2.6 * (1 - u) + 1, 2.6 * (1 - u) + 1, p[5]);
		}
	}
	var petal = path("M89 -27 C121 -85 223 -142 309 -97 C300 -25 227 26 111 34Z");
	var petalVeins = path("M99 11 C171 -42 236 -74 286 -89 M154 -17 Q167 -54 208 -82 M180 -35 Q227 -30 258 -50");
	function blossom(g, d, t, inside) {
		var p = d.p,
			n = 7 + (d.seed % 4),
			breathe = Math.sin(t * 1.1);
		for (var j = 0; j < 2; j++)
			for (var i = 0; i < n; i++) {
				g.save();
				g.rotate(
					(i * TAU) / n +
						(j * Math.PI) / n +
						0.1 * Math.sin(t * 0.55) +
						(0.09 + 0.045 * j) * Math.sin(t * 1.1 + i * 0.19)
				);
				g.scale(j ? 1 : 1.27, (j ? 0.91 : 1.09) + 0.1 * breathe);
				ink(g, petal, j ? p[3] : p[4], p[2], 5);
				ink(g, petalVeins, null, j ? p[5] : p[2], 2.6);
				g.restore();
			}
		for (var s = -1; s <= 1; s += 2) {
			blade(g, s * 280, 137, 0.78, s * (0.78 + 0.18 * breathe), p);
			figure(g, d, s * 355, -94, 145, s * (0.12 + 0.09 * breathe), s, 0);
		}
		var h = new Path2D();
		for (var k = 0; k <= 96; k++) {
			var a = (k * TAU) / 96,
				r = 103 + (13 + breathe * 5) * Math.cos(n * a + t * 0.34);
			if (k) h.lineTo(Math.cos(a) * r, Math.sin(a) * r);
			else h.moveTo(r, 0);
		}
		h.closePath();
		opening(g, d, h, inside, p[2], 6);
		for (var k = 0; k < n; k++) {
			var a = (k * TAU) / n + t * 0.09,
				end = a + 0.13 * Math.sin(t * 1.5 + k);
			g.beginPath();
			g.moveTo(Math.cos(a) * 142, Math.sin(a) * 142);
			g.quadraticCurveTo(Math.cos(a) * 121, Math.sin(a) * 121, Math.cos(end) * 110, Math.sin(end) * 110);
			g.strokeStyle = p[2];
			g.lineWidth = 3;
			g.stroke();
			pen(g, Math.cos(end) * 110, Math.sin(end) * 110, 4, 6, p[5]);
		}
	}
	var branch = path(
		"M-560 315 C-349 264 -282 135 -274 -16 C-251 -157 -164 -196 -54 -225 C-177 -153 -206 -82 -202 -14 C-188 112 -39 143 72 155 C-91 176 -169 165 -246 115 Q-324 265 -560 342Z"
	);
	var bough = path("M-550 294 Q-319 222 -263 60 Q-252 -127 -129 -183 M-276 126 Q-219 97 -173 116");
	var forestHole = path(
		"M-211 117 Q-251 -33 -179 -122 Q-99 -165 0 -196 Q92 -165 175 -127 Q239 -43 211 117 Q140 176 0 159 Q-135 183 -211 117Z"
	);
	function canopy(g, d, t, inside) {
		var p = d.p;
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			ink(g, branch, p[1], p[2], 6);
			ink(g, bough, null, p[4], 4);
			g.restore();
		}
		opening(g, d, forestHole, inside, p[1], 12);
		for (var i = 0; i < 12; i++) {
			var a = Math.PI + (i * Math.PI) / 11,
				x = 200 * Math.cos(a),
				y = 153 * Math.sin(a) - 13;
			blade(g, x, y, 0.48 + (i % 3) * 0.12, a + 1.1 + 0.21 * Math.sin(t * 1.3 + i * 0.61), p);
		}
		for (var s = -1; s <= 1; s += 2)
			figure(
				g,
				d,
				s * (280 + 13 * Math.sin(t * 0.72)),
				66 + 8 * Math.sin(t * 1.4),
				221,
				s * (0.055 * Math.sin(t * 1.4) - 0.08),
				-s,
				0.038 * Math.sin(t * 1.4)
			);
	}
	var feather = path("M-20 13 C-2 -22 97 -88 276 -110 C250 -57 207 -20 153 -4 L180 -27 Q82 18 -20 13Z");
	var quill = path("M-15 10 Q106 -35 258 -98 M58 -20 L77 -48 M91 -32 L130 -66 M120 -45 L175 -80 M167 -60 L211 -86");
	var wingGap = path(
		"M-179 3 Q-125 -27 -59 -94 Q-22 -114 0 -139 Q39 -125 85 -86 Q127 -46 179 3 Q107 23 40 96 L0 125 Q-70 90 -179 3Z"
	);
	function feathers(g, d, t, inside) {
		var p = d.p;
		opening(g, d, wingGap, inside, p[4], 6);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			for (var i = 0; i < 7; i++) {
				g.save();
				g.translate(112 + i * 4, -54 + i * 16);
				g.rotate(-0.34 + i * 0.125 + (0.15 + i * 0.015) * Math.sin(t * 1.65 + i * 0.12));
				ink(g, feather, i % 3 === 0 ? p[3] : i % 3 === 1 ? p[4] : p[5], p[2], 4);
				ink(g, quill, null, p[2], 2.6);
				g.restore();
			}
			g.restore();
			figure(
				g,
				d,
				s * (245 + 36 * Math.sin(t * 0.64)),
				-120 + 18 * Math.cos(t * 1.28),
				146,
				-s * 0.22,
				s,
				0.13 * Math.sin(t * 2.4)
			);
		}
	}
	// The seven-ribbed wing cases open on a hinge. The transparent flight wings unfold underneath.
	var caseWing = path(
		"M-4 0 C-67 -12 -132 -104 -128 -205 C-127 -285 -68 -348 -16 -340 C25 -297 33 -212 18 -110 Q9 -33 -4 0Z"
	);
	var wingCuts = path(
		"M-13 -8 Q-84 -151 -50 -319 M-30 -45 Q-94 -140 -81 -281 M-10 -52 Q-44 -175 -24 -292 M-56 -135 L-97 -174 M-55 -169 L-102 -213 M-53 -207 L-90 -242"
	);
	var caseGap = path("M0 -142 Q-72 -109 -108 -45 Q-145 49 -55 112 L0 147 L55 112 Q145 49 108 -45 Q72 -109 0 -142Z");
	function chrysalis(g, d, t, inside) {
		var p = d.p,
			swing = 0.23 + 0.19 * Math.sin(t * 1.29);
		opening(g, d, caseGap, inside, p[2], 5);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			g.translate(117, 112);
			g.rotate(0.66 + swing);
			g.save();
			g.rotate(0.33 + 0.14 * Math.sin(t * 3.8));
			g.scale(1.21, 0.93);
			ink(g, caseWing, p[5], p[2], 3);
			ink(g, wingCuts, null, p[3], 2);
			g.restore();
			ink(g, caseWing, p[4], p[2], 5);
			ink(g, wingCuts, null, p[2], 3);
			for (var j = 0; j < 7; j++) {
				var y = -72 - j * 30;
				pen(g, -59 - (j % 3) * 7, y, 8, 12, p[3], p[2], 2);
			}
			g.restore();
			figure(g, d, s * 268, -23 + 12 * Math.sin(t * 1.2), 192, s * (0.14 + 0.09 * Math.sin(t * 1.6)), s, 0);
		}
	}
	// The inner chamber, the septa and the outer lip meet on the same logarithmic spiral.
	var chamber = new Path2D(),
		shellBody = new Path2D(),
		cells = [],
		sutures = new Path2D(),
		ribs = new Path2D();
	function whorl(u, outer) {
		var a = 0.4 + (u - 1) * TAU,
			r = (outer ? 157 : 72) * Math.exp(0.78 * u);
		return [r * Math.cos(a), r * Math.sin(a) * 0.9];
	}
	function spiralLine(p, u0, u1, outer, move) {
		var count = Math.max(5, Math.ceil(Math.abs(u1 - u0) * 236));
		for (var j = 0; j <= count; j++) {
			var v = whorl(u0 + ((u1 - u0) * j) / count, outer);
			if (j === 0 && move) p.moveTo(v[0], v[1]);
			else p.lineTo(v[0], v[1]);
		}
	}
	spiralLine(chamber, 0, 1, false, true);
	chamber.closePath();
	spiralLine(shellBody, 0, 1, true, true);
	shellBody.closePath();
	for (var j = 0; j < 24; j++) {
		var u = j / 24,
			v = (j + 1) / 24,
			c = new Path2D(),
			a = whorl(u, false),
			b = whorl(u, true),
			e = whorl(v, false),
			f = whorl(v, true);
		c.moveTo(a[0], a[1]);
		c.quadraticCurveTo(b[0] * 0.82 + b[1] * 0.16, b[1] * 0.82 - b[0] * 0.16, b[0], b[1]);
		spiralLine(c, u, v, true, false);
		c.quadraticCurveTo(f[0] * 0.82 + f[1] * 0.16, f[1] * 0.82 - f[0] * 0.16, e[0], e[1]);
		spiralLine(c, v, u, false, false);
		c.closePath();
		cells.push(c);
		for (var k = 1; k <= 4; k++) {
			var m = whorl(u + 0.0027 * k, false),
				n = whorl(u + 0.0027 * k, true);
			sutures.moveTo(m[0], m[1]);
			sutures.quadraticCurveTo(n[0] * 0.82 + n[1] * 0.16, n[1] * 0.82 - n[0] * 0.16, n[0] * 0.986, n[1] * 0.986);
		}
	}
	for (var i = 0; i < 3; i++) {
		var ss = 1 - 0.017 * i;
		ribs.addPath(shellBody, { a: ss, d: ss });
	}
	function shell(g, d, t, inside) {
		var p = d.p;
		g.save();
		g.rotate(-0.04 + 0.07 * Math.sin(t * 0.88));
		for (var i = 0; i < 14; i++) {
			var xx = 211 + i * 4,
				yy = 79 + i * 2,
				sway = Math.sin(t * 1.5 + i * 0.32);
			g.beginPath();
			g.moveTo(xx, yy);
			g.bezierCurveTo(
				xx + 69,
				yy + 56 + sway * 28,
				299 + i * 4,
				73 - sway * 61,
				322 + i * 6,
				112 + 52 * Math.sin(t * 1.5 + i * 0.32 - 0.95)
			);
			g.strokeStyle = p[2];
			g.lineWidth = 12 - i * 0.5;
			g.stroke();
			g.strokeStyle = i % 2 ? p[4] : p[3];
			g.lineWidth = 7 - i * 0.36;
			g.stroke();
		}
		ink(g, "M132 52 Q184 30 250 54 Q298 58 297 90 Q266 83 243 104 Q209 135 165 111Z", p[4], p[2], 4);
		pen(g, 259, 79, 13, 11, p[5], p[2], 3);
		pen(g, 262, 79, 5, 7, p[2]);
		ink(g, shellBody, p[3], p[2], 6);
		for (var j = 0; j < cells.length; j++) ink(g, cells[j], j % 5 === 0 ? p[3] : j % 2 ? p[5] : p[4], p[2], 2.8);
		ink(g, sutures, null, p[1], 1.4);
		ink(g, ribs, null, p[2], 1.8);
		opening(g, d, chamber, inside, p[2], 4);
		g.restore();
		for (var k = 0; k < 12; k++) {
			var u = (t * 0.11 + k * 0.139) % 1;
			pen(g, -262 + 32 * Math.sin(k + u * 5) + k * 5, 173 - 400 * u, 2 + 4 * u, 2 + 4 * u, null, p[4], 1.6);
		}
		if (d.name !== "ammonite") figure(g, d, -266, 62, 148, -0.18 + 0.08 * Math.sin(t), 1, 0);
	}

	var archHole = path("M-127 142 V-23 Q-125 -93 0 -168 Q125 -93 127 -23 V142Z");
	var upperArch = path(
		"M-212 159 V-12 Q-212 -135 0 -238 Q213 -135 212 -12 V159 H133 V-20 Q128 -95 0 -175 Q-128 -95 -133 -20 V159Z"
	);
	var fluting = path("M-164 -13 V153 M-174 -9 V153 M-194 -7 V155 M-207 36 H-139 M-207 41 H-139 M-207 114 H-139");
	var aisle = path("M140 160 V-40 Q145 -161 289 -226 Q407 -171 420 -95 V149 H391 V-82 Q381 -149 290 -196 Q179 -138 174 -38 V154Z");
	var tracery = path(
		"M177 -55 Q207 -110 210 -143 M210 -102 Q223 -163 289 -194 Q335 -160 345 -110 M289 -193 V-152 M325 -140 Q335 -161 348 -160 Q346 -142 325 -140Z"
	);
	var pavement = path(
		"M-562 312 L-176 157 M-405 312 L-142 157 M-202 312 L-105 157 M0 312 V157 M202 312 L105 157 M405 312 L142 157 M562 312 L176 157 M-650 234 H650 M-650 268 H650 M-650 305 H650"
	);
	function arch(g, d, t, inside) {
		var p = d.p;
		ink(g, pavement, null, p[1], 3);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			g.save();
			g.translate(202, -32);
			g.scale(0.86, 0.86);
			ink(g, aisle, p[1], p[2], 4);
			ink(g, tracery, null, p[4], 3);
			g.restore();
			ink(g, aisle, p[1], p[2], 5);
			ink(g, tracery, null, p[5], 2.6);
			g.restore();
		}
		ink(g, upperArch, p[3], p[2], 6);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			ink(g, fluting, null, p[2], 2.3);
			for (var k = 0; k < 7; k++) {
				var a = (k * Math.PI) / 15,
					x = -195 * Math.cos(a),
					y = -15 - 193 * Math.sin(a);
				g.beginPath();
				g.moveTo(x - 6, y - 6);
				g.lineTo(x * 0.67, y * 0.72);
				g.strokeStyle = p[2];
				g.lineWidth = 4;
				g.stroke();
			}
			g.restore();
			figure(g, d, s * 296, -5, 209, 0, s, 0);
		}
		opening(g, d, archHole, inside, p[5], 6);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.translate(s * 124, -100);
			g.rotate(0.17 * Math.sin(t * 1.55 + s * 0.5));
			ink(g, "M0 0 V81 M-9 87 L0 78 L9 87", null, p[5], 2.2);
			ink(g, "M-13 88 H13 L9 111 L0 120 L-9 111Z", p[3], p[2], 3);
			pen(g, 0, 101, 3, 6 + 2 * Math.sin(t * 4 + s), p[5]);
			g.restore();
		}
		ink(g, "M-250 154 H250 L311 172 H-312Z M-314 179 H314 L383 201 H-383Z", p[1], p[2], 3);
	}
	var soundHole = path(
		"M-144 69 C-197 44 -170 -15 -131 -14 C-107 -17 -101 -1 -113 13 C-70 -6 -57 -103 4 -116 C61 -128 106 -100 136 -107 C192 -122 200 -65 168 -47 C144 -34 130 -50 140 -63 C91 -40 94 54 37 92 C-28 133 -93 114 -144 69Z"
	);
	var soundBoard = path(
		"M-350 -91 C-304 -178 -246 -151 -183 -147 C-98 -134 -85 -207 24 -203 C130 -200 145 -125 249 -121 C325 -119 375 -61 352 24 C328 105 246 98 175 107 C75 128 60 202 -37 191 C-128 181 -147 126 -234 132 C-324 140 -391 30 -350 -91Z"
	);
	function strings(g, d, t, inside) {
		var p = d.p;
		ink(g, soundBoard, p[3], p[2], 8);
		g.save();
		g.scale(0.91, 0.88);
		ink(g, soundBoard, null, p[5], 3);
		g.restore();
		opening(g, d, soundHole, inside, p[2], 9);
		for (var s = -1; s <= 1; s += 2) {
			figure(g, d, s * 244, -s * 17, 138, s * 0.19, s, 0);
			for (var j = 0; j < 4; j++) {
				var x = s * (66 + j * 13),
					beat = (t * 1.15 + j * 0.21) % 1;
				var bend = 11 * Math.exp(-4 * beat) * Math.sin(beat * TAU * 3);
				g.beginPath();
				g.moveTo(x - 36, -194);
				g.quadraticCurveTo(x + bend, 0, x + 36, 188);
				g.strokeStyle = j % 2 ? p[2] : p[5];
				g.lineWidth = j % 2 ? 3 : 2.2;
				g.stroke();
			}
		}
	}
	function gear(teeth, outer, inner) {
		var h = new Path2D();
		for (var i = 0; i < teeth; i++)
			for (var j = 0; j < 4; j++) {
				var a = ((i + [0, 0.2, 0.49, 0.7][j]) * TAU) / teeth,
					r = j === 1 || j === 2 ? outer : inner;
				if (i || j) h.lineTo(r * Math.cos(a), r * Math.sin(a));
				else h.moveTo(r, 0);
			}
		h.closePath();
		return h;
	}
	var cog = gear(18, 136, 120),
		spokes = repeat("M30 -5 L98 -13 Q107 -9 104 -2 L34 9Z", 6, 0);
	function wheel(g, p, x, y, r, t, fill) {
		g.save();
		g.translate(x, y);
		g.rotate(t);
		g.scale(r / 136, r / 136);
		ink(g, cog, fill, p[2], 4);
		pen(g, 0, 0, 103, 103, p[2], p[5], 2);
		ink(g, spokes, fill);
		pen(g, 0, 0, 28, 28, p[3], p[2], 4);
		ink(g, "M-11 0 H11", null, p[2], 4);
		g.restore();
	}
	var gearHole = path("M-163 -81 L-89 -132 L102 -132 L163 -75 V83 L99 125 H-85 L-163 65Z");
	function mechanism(g, d, t, inside) {
		var p = d.p;
		opening(g, d, gearHole, inside, p[1], 20);
		for (var s = -1; s <= 1; s += 2) {
			wheel(g, p, s * 216, -45, 142, s * t * 0.44, p[4]);
			wheel(g, p, s * 123, 133, 77, (-s * t * 0.44 * 18) / 10, p[3]);
			figure(g, d, s * 312, 98, 148, 0.05 * Math.sin(t * 2), s, 0);
		}
		ink(g, "M-207 -138 L-112 -173 H116 L208 -135 M-223 116 L-137 163 H102", null, p[5], 5);
	}
	var cameraBody = path(
		"M-295 -117 H-184 L-148 -162 H-47 L-18 -124 H259 Q282 -122 282 -97 V130 Q282 146 263 146 H-277 Q-295 146 -295 126Z"
	);
	var lensKnurl = repeat("M136 -1 L146 -3 M137 1 L143 0", 70, 0);
	var meterScale = path("M-28 1 Q0 -17 28 1 M-26 -1 l-3 -6 M-16 -5 l-2 -4 M-6 -8 v-5 M6 -8 v-5 M16 -5 l2 -4 M26 -1 l3 -6");
	function shutter(g, d, t, inside) {
		var p = d.p;
		ink(g, cameraBody, p[3], p[2], 8);
		ink(g, "M-279 -65 H-131 V89 H-279Z M147 -62 H267 V98 H144Z", p[1], p[2], 4);
		ink(g, "M-252 -119 V-133 H-216 V-119 M167 -118 V-130 H219 V-118", p[1], p[2], 4);
		ink(g, "M-158 -126 L-142 -152 H-61 L-47 -126Z M151 -105 H208 V-78 H151Z", p[2], p[5], 2.5);
		ink(g, "M156 -100 H187 L168 -82 H156Z", p[4]);
		g.save();
		g.translate(-210, 82);
		ink(g, "M-36 -17 H36 V14 H-36Z", p[5], p[2], 3);
		ink(g, meterScale, null, p[2], 1.8);
		turn(g, 0.45 * Math.sin(t * 1.15), function () {
			ink(g, "M-1 10 L0 -10 L2 10Z", p[3]);
		});
		g.restore();
		for (var s = -1; s <= 1; s += 2) {
			for (var i = 0; i < 9; i++) {
				var x = s * (162 + i * 11);
				g.fillStyle = i % 2 ? p[2] : p[4];
				g.fillRect(x, -52, 2, s < 0 ? 114 : 138);
			}
		}
		if (d.name !== "photo-camera") figure(g, d, 220, -8, 93, 0, 1, 0);
		pen(g, 0, 0, 150, 150, p[2], p[5], 4);
		pen(g, 0, 0, 138, 138, p[1], p[4], 4);
		ink(g, lensKnurl, null, p[5], 1.5);
		var twist = 0.32 * Math.sin(t * 1.15),
			r = 84 + 19 * Math.sin(t * 1.15 + 0.45),
			h = new Path2D(),
			n = 7;
		for (var j = 0; j < n; j++) {
			var a = (TAU * j) / n + twist,
				b = a + TAU / n;
			var x = r * Math.cos(a),
				y = r * Math.sin(a),
				x2 = r * Math.cos(b),
				y2 = r * Math.sin(b);
			if (!j) h.moveTo(x, y);
			h.lineTo(x2, y2);
			var bladePath = new Path2D();
			bladePath.moveTo(x, y);
			bladePath.lineTo(x2, y2);
			bladePath.lineTo(134 * Math.cos(b + 0.66), 134 * Math.sin(b + 0.66));
			bladePath.arc(0, 0, 134, b + 0.66, a + 0.66, true);
			bladePath.closePath();
			ink(g, bladePath, j % 2 ? p[4] : p[1], p[2], 2.5);
			var scratch = new Path2D();
			for (var k = 1; k <= 3; k++) {
				var v = k * 0.053;
				scratch.moveTo(x * (1 - v) + x2 * v, y * (1 - v) + y2 * v);
				scratch.lineTo(132 * Math.cos(a + 0.66 + v), 132 * Math.sin(a + 0.66 + v));
			}
			ink(g, scratch, null, j % 2 ? p[1] : p[4], 1.2);
		}
		h.closePath();
		opening(g, d, h, inside, p[5], 2.5);
	}
	var clockDoor = path("M-112 136 V-48 Q-109 -132 0 -142 Q107 -132 112 -48 V136Z");
	function clockwork(g, d, t, inside) {
		var p = d.p;
		ink(g, "M-193 158 V-101 L0 -222 L193 -101 V158Z", p[3], p[2], 8);
		ink(g, "M-221 -95 L0 -244 L221 -95 L212 -80 L0 -220 L-212 -80Z", p[5], p[2], 5);
		opening(g, d, clockDoor, inside, p[2], 10);
		for (var s = -1; s <= 1; s += 2) {
			figure(g, d, s * 272, 17, 155, 0, s, 0);
			g.save();
			g.translate(s * 99, -118);
			g.rotate(0.17 * Math.sin(t * 2) * s);
			ink(g, "M0 0 V221", null, p[5], 4);
			pen(g, 0, 224, 16, 25, p[3], p[2], 3);
			g.restore();
		}
		g.save();
		g.translate(0, -170);
		pen(g, 0, 0, 26, 26, p[2], p[5], 3);
		turn(g, t * 0.52, function () {
			ink(g, "M0 5 V-20 M0 0 L-8 -6", null, p[5], 2.4);
		});
		g.restore();
	}
	var orbit = oval(0, 0, 225, 95),
		worldHole = oval(0, 0, 102, 102),
		zodiac = repeat("M106 -1 L127 -1 M116 3 L124 3 M117 7 L124 7", 32, 0),
		planetBands = path("M-36 -15 Q-5 -21 9 -15 T37 -13 M-33 -6 Q-6 -11 6 -4 T38 -1 M-36 4 Q-2 -1 11 6 T36 7 M-30 16 Q-4 10 22 21");
	var chart = path(
		"M-510 -173 L-430 -218 L-378 -168 L-284 -193 L-233 -145 M-430 -218 L-389 -281 M254 -177 L327 -222 L366 -176 L424 -190 L473 -124 M327 -222 L341 -268 M-492 88 L-415 137 L-369 107 M250 182 L291 150 L362 169 L396 121 L444 142"
	);
	var chartStars = new Path2D();
	[
		[-510, -173],
		[-430, -218],
		[-378, -168],
		[-284, -193],
		[-233, -145],
		[-389, -281],
		[254, -177],
		[327, -222],
		[366, -176],
		[424, -190],
		[473, -124],
		[341, -268],
		[-492, 88],
		[-415, 137],
		[-369, 107],
		[250, 182],
		[291, 150],
		[362, 169],
		[396, 121],
		[444, 142]
	].forEach(function (v, i) {
		chartStars.addPath(flash, { a: i % 4 ? 0.55 : 1.12, d: i % 4 ? 0.55 : 1.12, e: v[0], f: v[1] });
	});
	function planet(g, p, x, y, r, a, j) {
		g.save();
		g.translate(x, y);
		g.rotate(j ? 0.29 : -0.4);
		g.scale(r / 29, r / 29);
		if (j === 2) ink(g, "M-51 7 Q-36 -19 27 -20 Q57 -18 53 -10 Q47 -2 24 6", null, p[5], 4);
		var disc = oval(0, 0, 28, 28);
		ink(g, disc, j === 1 ? p[3] : p[4], p[2], 3);
		g.save();
		g.clip(disc);
		if (j !== 1) {
			g.save();
			g.translate(3 * Math.sin(a), 0);
			ink(g, planetBands, null, p[5], 2.7);
			g.restore();
		} else {
			pen(g, -11, -9, 7, 4, p[1]);
			pen(g, 2, 8, 4.2, 5.5, p[1]);
			pen(g, -14, 14, 3.6, 2.5, p[5]);
		}
		ink(g, "M8 -32 Q37 -3 3 32 H42 V-32Z", p[1]);
		g.restore();
		if (j === 2) ink(g, "M-51 6 C-48 22 38 4 52 -10", null, p[5], 4.2);
		g.restore();
	}
	function orrery(g, d, t, inside) {
		var p = d.p;
		ink(g, chart, null, p[4], 1.4);
		ink(g, chartStars, p[5]);
		ink(g, "M-147 164 Q-56 162 -44 118 L43 118 Q55 157 146 164 L152 177 H-152Z M-182 184 H182 L196 197 H-196Z", p[1], p[2], 4);
		ink(g, "M-120 170 H120 M-52 158 Q-16 145 -18 130 M52 158 Q16 145 18 130", null, p[5], 2.3);
		g.save();
		g.rotate(-0.29);
		ink(g, orbit, null, p[4], 3);
		g.restore();
		pen(g, 0, 0, 135, 135, p[3], p[2], 5);
		turn(g, t * 0.071, function () {
			ink(g, zodiac, null, p[2], 2.4);
		});
		opening(g, d, worldHole, inside, p[5], 4);
		for (var j = 0; j < 3; j++) {
			var a = t * (0.68 - j * 0.13) + j * 2.34 + d.phase;
			g.save();
			g.rotate(-0.29 + j * 0.28);
			var x = (207 + j * 38) * Math.cos(a),
				y = (83 + j * 25) * Math.sin(a);
			planet(g, p, x, y, 20 + j * 5, a, j);
			g.restore();
		}
		for (var s = -1; s <= 1; s += 2) figure(g, d, s * (289 + 24 * Math.cos(t * 0.39)), -s * 61 + 18 * Math.sin(t * 0.65), 169, s * 0.17, s, 0);
		g.save();
		g.rotate(-0.29);
		g.beginPath();
		g.ellipse(0, 0, 225, 95, 0, 0.12, Math.PI - 0.12);
		g.strokeStyle = p[5];
		g.lineWidth = 7;
		g.stroke();
		g.restore();
	}
	var jawHole = path("M-210 11 Q-124 -115 -9 -112 Q100 -131 205 -21 Q160 51 82 95 Q-60 147 -210 11Z");
	var teeth = path(
		"M-187 -16 Q-129 -92 -100 -96 L-95 -54 L-78 -106 L-59 -112 L-49 -86 L-29 -114 L-8 -117 L1 -81 L21 -115 L45 -111 L58 -78 L75 -109 L103 -98 L104 -53 L125 -90 Q166 -74 193 -42 Q96 -154 0 -139 Q-101 -154 -187 -16Z"
	);
	function maw(g, d, t, inside) {
		var p = d.p;
		g.save();
		g.scale(1, 0.96 + 0.13 * Math.sin(t * 1.25));
		opening(g, d, jawHole, inside, p[3], 16);
		ink(g, teeth, p[5], p[2], 3.5);
		g.save();
		g.scale(-0.89, -0.9);
		ink(g, teeth, p[5], p[2], 3.4);
		g.restore();
		g.restore();
		for (var s = -1; s <= 1; s += 2) {
			figure(g, d, s * 267, -36, 211, -s * (0.14 + 0.06 * Math.sin(t * 1.25)), s, 0);
			pen(g, s * 167, -74, 19, 11, p[3], p[2], 3);
			pen(g, s * 167 + 3 * Math.sin(t * 0.8), -74, 3, 8, p[2]);
		}
	}
	var jewel = path("M-157 -39 L-55 -144 L102 -124 L167 -24 L99 129 L-33 148 L-148 62Z");
	var facets = path(
		"M-157 -39 L-55 -144 L-95 -217 L-239 -61Z M-55 -144 L102 -124 L161 -189 L-95 -217Z M102 -124 L167 -24 L266 32 L161 -189Z M167 -24 L99 129 L126 205 L266 32Z M99 129 L-33 148 L-53 213 L126 205Z M-33 148 L-148 62 L-232 123 L-53 213Z M-148 62 L-157 -39 L-239 -61 L-232 123Z"
	);
	function crystal(g, d, t, inside) {
		var p = d.p;
		g.save();
		g.rotate(0.085 * Math.sin(t * 0.8));
		ink(g, facets, p[4], p[2], 5);
		g.save();
		g.clip(facets);
		g.rotate(t * 0.37);
		for (var j = 0; j < 4; j++) {
			g.rotate(Math.PI / 2);
			ink(g, "M-25 0 L25 0 L68 368 L-4 350Z", p[5]);
			ink(g, "M46 0 L54 0 L108 384 L89 390Z", p[3]);
		}
		g.restore();
		opening(g, d, jewel, inside, p[2], 6);
		g.restore();
		for (var s = -1; s <= 1; s += 2)
			figure(g, d, s * 295, 11 * Math.sin(t + s), 169, s * 0.11 + 0.14 * Math.sin(t * 0.8), s, 0);
	}
	var legs = path("M-6 -4 L-23 -19 L-38 -11 M-8 -1 L-29 -10 L-43 1 M-9 3 L-25 8 L-35 24 M-7 7 L-19 20 L-19 34");
	function web(g, d, t, inside) {
		var p = d.p,
			n = 10,
			ring = new Path2D(),
			silk = new Path2D();
		function point(i, r) {
			var a = (i * TAU) / n + 0.09 * Math.sin(t * 0.8 + i * 0.6);
			return [
				Math.cos(a) * r * (1 + 0.11 * Math.sin(i * 3.3 + t * 0.76)),
				Math.sin(a) * r * (1 + 0.09 * Math.cos(i + t * 0.61))
			];
		}
		for (var i = 0; i < n; i++) {
			var v = point(i, 119),
				w = point(i + 1, 119),
				far = point(i, 660);
			if (!i) ring.moveTo(v[0], v[1]);
			ring.quadraticCurveTo((v[0] + w[0]) * 0.428, (v[1] + w[1]) * 0.428, w[0], w[1]);
			silk.moveTo(v[0], v[1]);
			silk.lineTo(far[0], far[1]);
			for (var r = 147; r < 570; r += 33 + r * 0.14) {
				var a = point(i, r),
					b = point(i + 1, r);
				silk.moveTo(a[0], a[1]);
				silk.quadraticCurveTo((a[0] + b[0]) * 0.42, (a[1] + b[1]) * 0.42, b[0], b[1]);
			}
		}
		ring.closePath();
		ink(g, silk, null, p[4], 2.5);
		opening(g, d, ring, inside, p[5], 4);
		g.save();
		g.translate(175 + 15 * Math.sin(t * 0.7), -45 + 68 * Math.sin(t * 0.62));
		ink(g, "M0 -450 Q-5 -120 0 -6", null, p[5], 1.9);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			g.rotate(s * 0.13 * Math.sin(t * 2.3));
			ink(g, legs, null, p[3], 3);
			g.restore();
		}
		pen(g, 0, 6, 12, 18, p[2], p[3], 3);
		pen(g, 0, -9, 8, 8, p[3]);
		g.restore();
		if (d.name !== "spider-web") figure(g, d, -248, 32, 180, -0.18, 1, 0);
	}
	var bell = path(
		"M-188 -6 C-177 -145 -120 -214 -4 -222 C113 -230 197 -129 206 -6 Q165 -51 131 -10 Q101 -45 67 -7 Q30 -47 -3 -12 Q-43 -51 -73 -11 Q-113 -48 -143 -12 Q-165 -45 -188 -6Z"
	);
	var mantle = path(
		"M-159 -14 Q-129 -127 -48 -148 Q48 -193 133 -103 Q161 -66 166 -17 Q101 8 86 90 Q41 132 -13 123 Q-92 129 -116 54Z"
	);
	function medusa(g, d, t, inside) {
		var p = d.p,
			pulse = Math.sin(t * 1.57);
		g.save();
		g.scale(1 + 0.105 * pulse, 1 - 0.06 * pulse);
		opening(g, d, mantle, inside, p[4], 4);
		for (var i = 0; i < 16; i++) {
			var s = i % 2 ? -1 : 1,
				x = s * (100 + (i >> 1) * 12);
			g.beginPath();
			g.moveTo(x, -24);
			g.bezierCurveTo(
				x + 25 * Math.sin(t * 1.57 + i * 0.14),
				60,
				x - 45 * Math.sin(t * 1.57 + i * 0.14 - 0.8),
				128,
				x + 35 * Math.sin(t * 1.57 + i * 0.14 - 1.6),
				192 + (i % 4) * 21
			);
			g.strokeStyle = i % 3 ? p[4] : p[3];
			g.lineWidth = i % 3 ? 3 : 6;
			g.stroke();
		}
		g.translate(0, -27);
		ink(g, bell, p[4], p[2], 5);
		for (var i = -4; i <= 4; i++) {
			g.beginPath();
			g.moveTo(i * 6, -210);
			g.quadraticCurveTo(i * 36, -132, i * 42, -30);
			g.strokeStyle = i % 2 ? p[5] : p[1];
			g.lineWidth = 3;
			g.stroke();
		}
		g.restore();
		for (var s = -1; s <= 1; s += 2) figure(g, d, s * 302, 58 * Math.sin(t * 0.58 + s), 130, s * 0.13, s, 0.11 * pulse);
	}
	var caseBody = path("M-303 -146 H266 Q302 -146 302 -112 V126 Q302 148 281 148 H-280 Q-303 148 -303 127Z");
	var tapeWindow = path("M-128 -77 Q-160 -70 -160 -22 V35 Q-155 66 -118 68 H121 Q156 67 160 34 V-30 Q157 -76 116 -77Z"),
		reel = repeat("M25 -6 L43 -8 L46 1 L28 5Z", 6, 0);
	function cassette(g, d, t, inside) {
		var p = d.p;
		ink(g, caseBody, p[3], p[2], 8);
		g.save();
		g.scale(0.91, 0.79);
		ink(g, caseBody, p[5], p[2], 5);
		g.restore();
		opening(g, d, tapeWindow, inside, p[2], 8);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.translate(s * 185, -7);
			pen(g, 0, 0, 54, 54, p[2], p[4], 4);
			turn(g, -t * 1.45, function () {
				ink(g, reel, p[5]);
			});
			pen(g, 0, 0, 16, 16, p[3]);
			g.restore();
		}
		ink(g, "M-184 49 L-225 99 H225 L184 49", null, p[2], 4);
		for (var j = 0; j < 12; j++) {
			g.fillStyle = p[4];
			g.fillRect(-206 + j * 37 + ((t * 41) % 37), 97, 9, 3);
		}
		if (d.name === "boombox") for (var s = -1; s <= 1; s += 2) figure(g, d, s * 369, 22, 125, 0, s, 0);
	}
	var lampGlass = path("M-148 -109 L-86 -143 H91 L147 -103 L126 97 L49 160 H-47 L-125 98Z");
	var sidePane = path("M83 -137 L143 -102 L123 94 L75 128Z");
	var lampFlower = path(
		"M79 91 Q115 52 128 -64 M109 28 Q87 10 91 -16 Q109 -7 109 28Z M118 -8 Q115 -43 127 -63 Q132 -32 118 -8Z M96 63 Q108 30 129 28 Q122 48 96 63Z"
	);
	var tassel = path("M0 1 Q-3 22 -10 39 L-5 37 L-5 45 L0 38 L4 44 L6 36 L10 39 Q5 20 2 1Z");
	function lantern(g, d, t, inside) {
		var p = d.p;
		g.save();
		g.rotate(0.085 * Math.sin(t * 0.85));
		ink(g, "M-173 -114 L-44 -185 V-217 H45 V-185 L175 -114Z M-130 101 L-49 174 H50 L131 98 L97 169 L0 206 L-95 169Z", p[3], p[2], 5);
		opening(g, d, lampGlass, inside, p[5], 8);
		for (var side = -1; side <= 1; side += 2) {
			g.save();
			g.scale(side, 1);
			ink(g, sidePane, p[3], p[2], 3.5);
			ink(g, lampFlower, p[5], p[1], 1.9);
			g.save();
			g.translate(91, 157);
			g.rotate(0.18 * Math.sin(t * 1.2 + side));
			ink(g, "M0 0 V28", null, p[5], 2.4);
			g.translate(0, 29);
			ink(g, tassel, p[3], p[2], 2.2);
			ink(g, "M0 7 L-4 32 M1 7 L3 35", null, p[5], 1.2);
			g.restore();
			g.restore();
		}
		ink(g, "M-81 -141 L-72 122 L-48 160 M83 -141 L72 122 L48 160", null, p[2], 6);
		ink(g, "M-133 -117 Q-72 -134 -45 -170 M-102 -128 Q-55 -149 -35 -175 M133 -117 Q72 -134 45 -170 M102 -128 Q55 -149 35 -175", null, p[5], 2.7);
		g.restore();
		for (var s = -1; s <= 1; s += 2) figure(g, d, s * 275, 15 * Math.sin(t * 0.85 + s), 142, s * 0.09 * Math.sin(t * 0.85), s, 0);
	}
	var glass = path("M-136 -173 H136 Q145 -101 77 -44 Q29 -3 69 30 Q149 92 138 170 H-137 Q-145 98 -69 31 Q-28 -4 -75 -46 Q-141 -108 -136 -173Z");
	var pillar = path(
		"M-187 -176 H-158 L-161 -157 Q-177 -146 -161 -131 L-164 -94 L-161 89 L-158 128 Q-178 146 -158 155 V174 H-188 L-184 155 Q-169 146 -186 131 L-182 89 L-185 -94 L-185 -130 Q-168 -146 -187 -158Z"
	);
	var gauge = path("M-129 -143 h17 M-122 -123 h11 M-114 -104 h15 M-101 -85 h9 M-87 -69 h13 M-101 82 h11 M-115 103 h18 M-125 123 h10 M-130 144 h18");
	var sandGrain = new Path2D();
	for (var i = 0; i < 69; i++) {
		var dx = ((i * 139) % 231) - 115,
			dy = 179 - ((i * 67) % 29);
		sandGrain.addPath(oval(dx, dy, 1.3 + (i % 3), 1.2));
	}
	function sand(g, d, t, inside) {
		var p = d.p;
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			ink(g, pillar, p[3], p[2], 4);
			ink(g, "M-175 -91 V86 M-185 -120 H-161 M-183 112 H-162", null, p[5], 2.8);
			g.restore();
		}
		ink(
			g,
			"M-207 -182 Q-205 -200 -176 -200 H177 Q203 -197 208 -182 L186 -176 H-185Z M-185 176 H186 L207 184 Q200 198 173 199 H-172 Q-197 197 -207 184Z",
			p[3],
			p[2],
			4
		);
		opening(g, d, glass, inside, p[4], 8);
		g.save();
		g.clip(glass);
		var h = 12 * Math.sin(0.54 * t);
		g.beginPath();
		g.moveTo(-127, -150 + h);
		g.quadraticCurveTo(-9, -123 + h, 84, -150 + h);
		g.lineTo(103, -163);
		g.lineTo(-132, -163);
		g.closePath();
		g.fillStyle = p[3];
		g.fill();
		for (var i = 0; i < 22; i++) {
			var u = (((t * 0.68 + i / 22) % 1) + 1) % 1;
			pen(g, 38 + 6 * Math.sin(u * 7 + i), -143 + u * 300, 1.8, 3, p[5]);
		}
		ink(g, "M-140 163 Q-40 160 34 110 Q65 138 142 159 V184 H-140Z", p[3], p[1], 2.5);
		ink(g, "M31 116 Q8 147 -49 159 M44 125 L84 151 M-26 161 L-61 166", null, p[5], 2);
		ink(g, sandGrain, p[5]);
		ink(g, gauge, null, p[5], 2.2);
		ink(g, "M121 -143 Q122 -103 91 -70 M90 73 Q118 101 120 126", null, p[5], 3);
		g.restore();
		ink(g, "M-161 -177 H159 M-160 177 H161", null, p[5], 11);
	}
	function loom(g, d, t, inside) {
		var p = d.p,
			hole = path("M-166 -75 L-88 -147 L163 -62 L106 124 L-132 96Z");
		opening(g, d, hole, inside, p[2], 5);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			ink(g, "M133 -192 H344 L360 -175 H138Z M172 155 H364 L350 178 H178Z", p[3], p[2], 4);
			g.restore();
			for (var j = 0; j < 11; j++) {
				var x = s * (104 + j * 17),
					v = s * 12 * Math.sin(t * 1.65 + j * 0.44);
				g.beginPath();
				g.moveTo(x - 62, -278);
				g.quadraticCurveTo(x + v, 0, x + 69, 280);
				g.strokeStyle = j % 2 ? p[5] : p[4];
				g.lineWidth = j % 2 ? 4 : 7;
				g.stroke();
			}
			g.save();
			g.scale(s, 1);
			g.translate(207 + 56 * Math.sin(t * 1.65), 111);
			g.rotate(-0.17);
			ink(g, "M-72 0 Q-28 -25 42 -13 L77 -2 Q40 14 -18 18Z", p[3], p[2], 3);
			ink(g, "M-35 1 Q-4 -9 39 -4 Q11 9 -28 8Z", p[1]);
			ink(g, "M-14 -1 L-11 8 M-7 -3 L-4 8 M1 -4 L4 6 M9 -5 L12 5 M17 -5 L20 3", null, p[5], 2);
			g.restore();
			figure(g, d, s * 286, 98 * Math.sin(t * 0.76 + s), 120, s * 0.35, s, 0);
		}
	}
	function keys(g, d, t, inside) {
		var p = d.p,
			slot = path("M-178 -87 Q0 -144 178 -87 L151 84 Q0 135 -151 84Z");
		opening(g, d, slot, inside, p[3], 8);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(1, s);
			for (var i = -7; i <= 7; i++) {
				var x = i * 38,
					y = 108 + 0.0017 * x * x,
					drop = 16 * Math.max(0, Math.sin(t * 3 - i * 0.83));
				g.save();
				g.translate(x, y + drop);
				g.rotate(x * 0.0017);
				ink(g, "M-16 0 H16 L20 111 H-20Z", p[5], p[2], 3);
				if (i % 3) ink(g, "M11 34 H25 L28 108 H12Z", p[2]);
				g.restore();
			}
			g.restore();
		}
		for (var s = -1; s <= 1; s += 2) figure(g, d, s * 311, -19, 106, s * 0.15, s, 0);
	}
	var visorGlass = path(
		"M-166 47 C-181 -43 -122 -131 -27 -140 C55 -147 143 -112 170 -32 Q193 41 124 88 Q17 135 -101 104 Q-146 94 -166 47Z"
	);
	function visor(g, d, t, inside) {
		var p = d.p;
		ink(g, "M-212 102 Q-242 -108 -103 -189 Q46 -254 176 -145 Q233 -81 214 73 L158 148 L168 187 H-157 L-171 130Z", p[5], p[2], 7);
		opening(g, d, visorGlass, inside, p[3], 9);
		ink(g, "M-148 141 Q-2 180 156 125 L153 146 Q-8 199 -148 162Z", p[1], p[2], 3);
		ink(g, "M-107 -166 Q-55 -206 48 -190 M-78 -166 Q-35 -190 20 -186 M-128 151 Q-8 183 132 142", null, p[3], 2.8);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			ink(g, "M177 -73 Q216 -65 222 -30 V43 L193 72 L180 51Z", p[1], p[2], 4);
			pen(g, 202, 3, 11, 19, p[3], p[2], 2);
			ink(g, "M191 -42 L207 -34 M192 -34 L209 -26 M194 39 L207 26", null, p[5], 2.4);
			g.restore();
		}
		g.save();
		g.clip(visorGlass);
		g.translate(50 * Math.sin(t * 0.65), 0);
		ink(g, "M-177 -4 Q-143 -107 -62 -118 M-167 16 Q-145 -74 -94 -95", null, p[5], 4);
		g.restore();
		for (var s = -1; s <= 1; s += 2) figure(g, d, s * 321, 40 * Math.sin(t * 0.5 + s), 111, s * 0.18, s, 0);
	}
	function owl(g, d, t, inside) {
		var p = d.p,
			squint = 1 - 0.27 * Math.pow(Math.max(0, Math.sin(t * 1.1)), 6);
		ink(
			g,
			"M-387 -170 Q-238 -143 -168 -98 Q-56 -177 195 -176 Q168 -91 167 -13 Q163 136 14 193 Q-91 239 -192 165 Q-354 154 -374 14Z",
			p[4],
			p[2],
			6
		);
		ink(g, "M-336 -80 Q-266 -151 -177 -61 Q-233 45 -291 22 Q-336 9 -336 -80Z", p[5], p[2], 5);
		pen(g, -258, -54, 31, 32 * squint, p[3], p[2], 4);
		pen(g, -253 + 5 * Math.sin(t), -51, 14, 23 * squint, p[2]);
		ink(g, "M-193 -21 Q-147 -41 -117 -3 L-153 82 Q-180 65 -193 -21Z", p[3], p[2], 5);
		for (var i = 0; i < 22; i++) {
			g.save();
			g.translate(-322 + i * 18, 99 + 37 * Math.sin(i * 0.31));
			ink(g, "M-9 -8 Q0 2 13 -9 Q10 12 0 19 Q-10 9 -9 -8Z", i % 2 ? p[1] : p[5]);
			g.restore();
		}
		g.save();
		g.scale(1, squint);
		var socket = path("M-132 -19 Q-37 -126 82 -85 Q130 -63 151 -38 Q105 72 1 89 Q-109 87 -132 -19Z");
		opening(g, d, socket, inside, p[3], 6);
		g.restore();
		for (var i = 0; i < 12; i++) {
			g.save();
			g.translate(26 + i * 17, -89 + i * 0.5);
			g.rotate(-0.42 + 0.12 * Math.sin(t + i * 0.23));
			ink(g, "M0 0 Q14 -57 45 -84 Q42 -28 11 7Z", i % 2 ? p[5] : p[4], p[2], 2.5);
			g.restore();
		}
		if (d.name !== "owl") figure(g, d, 302, -79, 126, 0.18, 1, 0);
	}
	// Look out from the stern. The two sails, the yard and the gunwale form the opening.
	var rigGap = path("M-218 -162 Q-22 -127 219 -161 Q189 -82 183 -16 Q167 26 200 101 Q78 113 0 141 Q-102 114 -203 103 Q-171 37 -178 -16 Q-181 -92 -218 -162Z");
	var sailCloth = path("M-493 -202 Q-334 -151 -212 -160 Q-164 -53 -183 40 Q-190 75 -199 105 Q-293 63 -448 117 Q-392 14 -493 -202Z");
	var sailSeams = path(
		"M-463 -174 Q-370 -32 -408 105 M-404 -169 Q-318 -26 -345 85 M-337 -162 Q-266 -30 -284 80 M-274 -158 Q-214 -28 -231 89 M-450 -134 Q-327 -85 -204 -103 M-403 42 Q-308 -10 -181 17"
	);
	var hullGrain = path("M-498 118 Q-279 94 -52 141 M-470 128 Q-315 110 -192 125 M-350 138 Q-235 126 -144 144 M-496 148 Q-270 115 -31 154");
	function rigging(g, d, t, inside) {
		var p = d.p,
			wind = Math.sin(t * 0.77);
		ink(g, "M-1750 58 Q-800 27 -412 65 Q-261 84 -180 75 L0 119 L180 75 Q404 53 615 68 Q1044 34 1750 62 V1200 H-1750Z", p[1]);
		g.save();
		g.translate(15 * wind, 78);
		ink(g, wave, null, p[4], 2.5);
		g.restore();
		opening(g, d, rigGap, inside);
		ink(g, "M-1800 85 Q-1000 36 -510 105 Q-247 83 0 139 Q247 83 510 105 Q1000 36 1800 85 V1800 H-1800Z", p[1], p[2], 3);
		ink(
			g,
			"M-368 132 L-1360 920 M-202 127 L-769 920 M-88 144 L-291 920 M88 144 L291 920 M202 127 L769 920 M368 132 L1360 920 M-1200 271 Q0 192 1200 271 M-1300 395 Q0 282 1300 395 M-1300 597 Q0 412 1300 597",
			null,
			p[2],
			3.5
		);
		ink(g, "M-16 211 L-25 304 L-52 317 H52 L25 304 L16 211Z", p[3], p[2], 4);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			g.save();
			g.translate(-209, -156);
			g.transform(1, 0, 0.026 * wind, 1, 0, 0);
			g.translate(209, 156);
			ink(g, sailCloth, p[5], p[2], 4);
			g.save();
			g.clip(sailCloth);
			ink(g, "M-438 -203 Q-280 -32 -316 123 L-351 137 Q-321 -16 -477 -197Z M-313 -192 Q-213 -25 -243 115 L-260 116 Q-240 -34 -338 -194Z", p[3]);
			ink(g, sailSeams, null, p[1], 2.4);
			figure(g, d, -314, -22, 83, 0.09, -s, 0);
			g.restore();
			g.restore();
			ink(
				g,
				"M-565 -207 Q-325 -153 -206 -164 Q-110 -137 0 -142 M-490 176 L-427 -161 M-472 174 L-407 -155 M-452 127 L-474 124 M-449 102 L-470 98 M-442 66 L-461 62 M-437 39 L-456 35",
				null,
				p[2],
				6
			);
			ink(g, "M-559 -210 Q-328 -156 -206 -167 Q-102 -140 0 -145", null, p[3], 3.5);
			ink(g, "M-510 106 Q-324 73 -201 99 L0 138 V168 Q-244 117 -510 163Z", p[3], p[2], 4);
			ink(g, hullGrain, null, p[1], 2);
			g.restore();
		}
		for (var i = 0; i < 5; i++) {
			g.save();
			g.translate((i - 2) * 57, -143 - Math.abs(i - 2) * 4);
			g.transform(1, 0, 0.18 * Math.sin(t * 1.8 + i), 1, 0, 0);
			ink(g, "M-10 0 L9 0 L3 21Z", i % 2 ? p[5] : p[3], p[2], 1.5);
			g.restore();
		}
		g.save();
		g.translate(0, 220);
		g.rotate(0.14 * Math.sin(t * 0.56));
		ink(g, repeatWheel, null, p[3], 6);
		pen(g, 0, 0, 60, 60, null, p[2], 13);
		pen(g, 0, 0, 60, 60, null, p[3], 7);
		pen(g, 0, 0, 12, 12, p[5], p[2], 3);
		g.restore();
	}
	var repeatWheel = repeat("M10 0 H77 M71 -2 H80", 8, 0);
	// A hanging valley opens between the two escarpments. The river runs out towards the viewer.
	var valleyGap = path(
		"M-244 -82 Q-143 -126 -78 -118 Q3 -114 57 -138 Q127 -146 234 -107 L195 -32 L136 -47 L113 22 L85 54 L70 101 L28 133 L-48 122 L-96 97 L-103 65 L-144 44 L-172 -21 L-207 -6Z"
	);
	var ridge = path(
		"M-1580 750 V-124 L-1170 -213 L-879 -95 L-735 -158 L-631 -65 L-527 -116 L-496 -87 L-417 -179 L-379 -142 L-328 -202 L-256 -144 L-204 -58 L-171 -20 L-143 41 L-103 64 L-93 94 L-43 120 L-14 149 L-72 252 L-194 339 L-307 572Z"
	);
	var rockPlanes = path(
		"M-500 -82 L-418 -178 L-394 -148 L-433 -110 L-442 -42Z M-423 -72 L-328 -200 L-348 -116 L-376 -81 L-363 -42Z M-337 -122 L-322 -186 L-252 -141 L-240 -114 L-275 -121 L-234 -41Z M-231 -87 L-170 -19 L-144 42 L-183 15Z"
	);
	var strata = path(
		"M-516 -30 L-466 -66 L-441 -60 M-437 -100 L-421 -121 M-354 -100 L-345 -117 M-322 -142 L-294 -111 L-272 -103 M-321 -125 L-291 -96 M-286 -70 L-220 -38 L-208 -16 M-231 21 L-191 42 L-155 47 M-202 58 L-165 73 L-123 79 M-266 82 L-220 92 L-197 92"
	);
	var river = path(
		"M-45 114 Q-3 124 34 114 Q86 141 26 160 Q-74 188 34 211 Q213 236 207 369 Q189 561 738 632 L1180 1220 H-930 Q-412 615 -248 494 Q-64 338 -180 252 Q-276 202 -104 165 Q-22 150 -45 114Z"
	);
	var waterCuts = path(
		"M-25 128 Q31 137 -10 151 M-44 165 Q-130 185 -124 197 M-116 202 Q-98 211 -65 219 M-33 227 Q60 244 82 268 M18 252 Q59 284 43 314 M-99 245 Q-70 261 -76 281 M-180 212 Q-170 224 -144 230"
	);
	var pine = path("M0 -22 L8 -8 L4 -9 L12 2 L6 1 L16 13 L3 11 V20 H-2 V11 L-15 15 L-7 3 L-11 4 L-4 -8 L-8 -6Z");
	var treeLine = new Path2D();
	for (var i = 0; i < 30; i++) {
		var x = -544 + i * 15,
			scale = 0.55 + ((i * 7) % 11) * 0.085;
		treeLine.addPath(pine, { a: scale, d: scale, e: x, f: 73 + (x + 410) * 0.13 + Math.sin(i * 0.44) * 17 });
	}
	function valley(g, d, t, inside) {
		var p = d.p,
			ice = d.name === "iceberg" || d.name === "mountains",
			lava = d.name === "volcano";
		opening(g, d, valleyGap, inside);
		ink(g, "M-1720 159 Q-983 43 -540 77 Q-301 55 -104 91 Q0 156 104 91 Q454 52 630 78 Q1000 51 1720 142 V1800 H-1720Z", p[1]);
		ink(
			g,
			"M-263 -87 Q-230 -154 -157 -158 Q-121 -191 -81 -168 Q-25 -202 21 -174 Q92 -221 139 -174 Q206 -190 247 -108 Q149 -149 59 -132 Q-7 -110 -82 -116 Q-146 -125 -247 -78Z",
			p[1],
			p[2],
			3
		);
		g.save();
		g.translate(7 * Math.sin(t * 0.45), 0);
		ink(g, "M-198 -127 Q-150 -146 -110 -136 Q-72 -154 -33 -145 M-98 -164 Q-74 -172 -51 -163 M47 -149 Q111 -174 155 -155 Q175 -163 193 -151", null, p[4], 2.7);
		g.restore();
		ink(g, "M105 -187 Q139 -224 165 -186 Q127 -210 111 -176Z", p[5]);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, s < 0 ? 0.87 : 1);
			if (s < 0) g.translate(0, 16);
			ink(g, ridge, p[1], p[2], 4);
			ink(g, rockPlanes, ice ? p[5] : p[4]);
			ink(g, strata, null, p[3], 2.4);
			if (!lava && d.name !== "iceberg") ink(g, treeLine, p[2]);
			g.restore();
		}
		ink(
			g,
			"M-980 272 Q-482 93 -268 118 Q-184 129 -120 156 Q-358 151 -525 226 Q-683 292 -980 330Z M950 328 Q516 131 280 134 Q153 136 93 158 Q386 151 581 252 Q741 339 950 417Z",
			p[2]
		);
		ink(g, "M-592 252 Q-387 153 -210 155 M-512 249 Q-356 179 -283 175 M214 167 Q411 165 653 297 M333 196 Q483 218 554 256", null, p[4], 2.1);
		ink(g, river, lava ? p[3] : p[4], p[2], 3.5);
		if (d.name === "waterfall") {
			ink(
				g,
				"M-284 -51 Q-262 -56 -238 -48 Q-244 30 -209 65 Q-193 78 -197 104 Q-188 137 -116 158 Q-179 158 -212 134 Q-237 115 -231 91 Q-294 43 -284 -51Z",
				p[4],
				p[2],
				2
			);
			g.save();
			g.translate(0, 2.7 * Math.sin(t * 2.2));
			ink(g, "M-275 -45 Q-278 20 -246 63 M-264 -48 Q-271 19 -228 73 Q-211 87 -217 109 M-251 -45 Q-251 10 -233 38 M-209 116 Q-193 137 -156 148", null, p[5], 4);
			g.restore();
			for (var k = 0; k < 10; k++) {
				var u = (t * 0.66 + k * 0.1) % 1;
				if (u < 0) u++;
				pen(g, -202 + u * (29 + 4 * k), 130 - 31 * Math.sin(Math.PI * u) + 19 * u, 1.5 + 2 * (1 - u), 1.6, p[5]);
			}
		} else if (lava) {
			ink(
				g,
				"M-333 -198 L-319 -187 L-287 -151 L-294 -137 L-262 -94 L-270 -86 L-220 -30 L-188 40 L-134 81 M-293 -137 L-279 -108 L-253 -90 M-261 -93 L-238 -73",
				null,
				p[3],
				4
			);
			for (var k = 0; k < 11; k++) {
				var u = (t * 0.28 + k / 11) % 1;
				if (u < 0) u++;
				pen(g, -325 + (k - 5) * 13 * u, -200 - 87 * Math.sin(u * Math.PI) + 28 * u, 3 * (1 - u) + 1, 2.5, p[3]);
			}
		} else if (d.name === "iceberg") {
			ink(g, "M-481 165 L-372 139 L-311 152 L-351 172Z M162 189 L227 161 L281 169 L250 191Z M-27 281 L64 251 L96 268 L70 283Z", p[5], p[2], 3);
			ink(g, "M-474 164 L-379 154 L-352 169 M171 187 L225 176 L247 188", null, p[4], 3);
		}
		g.save();
		g.clip(river);
		g.translate(0, 4 * Math.sin(t * 0.9));
		ink(g, waterCuts, null, p[5], 2.5);
		for (var j = 0; j < 9; j++) {
			var u = (t * 0.16 + j / 9) % 1;
			if (u < 0) u++;
			var x = -78 * Math.sin(u * TAU * 1.1) + 29 * Math.sin(j * 12.1);
			pen(g, x, 125 + u * u * 215, 2 + 9 * u, 1.5 + u, null, lava ? p[2] : p[5], 1.8);
		}
		g.restore();
	}
	var draw = {
		rigging: rigging,
		valley: valley,
		web: web,
		medusa: medusa,
		cassette: cassette,
		lantern: lantern,
		sand: sand,
		loom: loom,
		keys: keys,
		visor: visor,
		owl: owl,
		tide: tide,
		shell: shell,
		canopy: canopy,
		feathers: feathers,
		chrysalis: chrysalis,
		corolla: blossom,
		strings: strings,
		arch: arch,
		shutter: shutter,
		gears: mechanism,
		clock: clockwork,
		maw: maw,
		orrery: orrery,
		crystal: crystal
	};
	function scene(g, d, t, inside, age) {
		if (d.family === "Woodcut") {
			SSO.eyeWoodcuts(g, d.name, t, inside, d.passage);
			return;
		}
		g.fillStyle = d.p[0];
		g.fillRect(-4096, -4096, 8192, 8192);
		sky(g, d, t * 0.65 + d.phase);
		if (d.passage) drawPassage(g, d.passage, false, age === undefined ? t : age);
		draw[d.stage](g, d, t + d.phase, inside);
	}
	SSO.eyeInk = { make: make, scene: scene, passage: passage, drawPassage: drawPassage, fringe: fringe,
		path: path, ink: ink, pen: pen, oval: oval, repeat: repeat, turn: turn };
})();
