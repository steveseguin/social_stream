/* Two miniature worlds. Each person keeps their own house or star as their gifts add up. */
(function () {
	"use strict";
	var TAU = 2 * Math.PI;
	var charts = [
		{
			name: "The Big Dipper",
			stars: [
				[-76, -29],
				[-53, -24],
				[-32, -9],
				[-7, -2],
				[24, 4],
				[57, -15],
				[57, 19]
			],
			edges: [
				[0, 1],
				[1, 2],
				[2, 3],
				[3, 4],
				[4, 6],
				[6, 5],
				[5, 3]
			]
		},
		{
			name: "Orion",
			stars: [
				[-42, -38],
				[39, -45],
				[-14, -1],
				[0, -6],
				[14, -11],
				[-30, 39],
				[39, 31]
			],
			edges: [
				[0, 1],
				[0, 2],
				[2, 3],
				[3, 4],
				[4, 1],
				[2, 5],
				[4, 6]
			]
		},
		{
			name: "The Northern Cross",
			stars: [
				[-40, 41],
				[-18, 20],
				[4, -2],
				[28, -28],
				[44, -43],
				[-45, -33],
				[53, 27]
			],
			edges: [
				[0, 1],
				[1, 2],
				[2, 3],
				[3, 4],
				[5, 2],
				[2, 6]
			]
		}
	];
	function dot(g, x, y, r, fill) {
		g.beginPath();
		g.arc(x, y, r, 0, TAU);
		g.fillStyle = fill;
		g.fill();
	}
	function star(g, x, y, r, fill) {
		g.beginPath();
		for (var i = 0; i < 8; i++) {
			var a = (i * TAU) / 8,
				s = i % 2 ? r * 0.22 : r,
				px = x + Math.sin(a) * s,
				py = y - Math.cos(a) * s;
			if (i) g.lineTo(px, py);
			else g.moveTo(px, py);
		}
		g.closePath();
		g.fillStyle = fill;
		g.fill();
	}
	function text(g, words, x, y, font, ink, width) {
		g.fillStyle = ink;
		g.font = font;
		g.textAlign = "center";
		g.textBaseline = "middle";
		g.fillText(words, x, y, width);
	}
	function shortened(name, length) {
		var chars = Array.from(name);
		return chars.length > length ? chars.slice(0, length - 1).join("") + "\u2026" : name;
	}
	function ease(n) {
		n = Math.max(0, Math.min(1, n));
		return n * n * (3 - 2 * n);
	}
	SSO.seasonalKeepsake = function (host, cfg, receipts, id) {
		var street = id === "gingerbreadlane",
			size = SSO.get(id).size,
			W = size[0],
			H = size[1],
			perPage = street ? 3 : 7;
		var sc = SSO.kit.scene(host, { transparent: true, fps: 24, paced: true });
		var base = SSO.assetBase() + "overlays/scenery/seasonal-keepsakes/",
			art = new Image(),
			detail = new Image();
		var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		sc.cv.setAttribute("role", "img");
		art.src = base + (street ? "houses.webp" : "observatory.webp");
		detail.src = base + (street ? "courier.webp" : "engravings.webp");
		var people = [],
			byGiver = new Map(),
			dirty = true,
			pending = new Map(),
			focus = null,
			spotlight = 0,
			ceremony = "",
			cursor = 0;
		var ready = false,
			full = false,
			festival = 0,
			progress = 0,
			currentPage = -1,
			pageAge = 1,
			revealAge = 0,
			count = 0;
		var captionLayout;
		function giver(row) {
			return row.giver || row.name || row.id;
		}
		function value(row) {
			return row.usd === null ? row.subs * cfg.subvalue : row.usd;
		}
		function rebuild() {
			var ledger = Array.from(receipts.values()).sort(function (a, b) {
				return a.at - b.at || a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
			});
			var total = 0,
				previous = byGiver;
			people = [];
			byGiver = new Map();
			ledger.forEach(function (row) {
				var key = giver(row),
					person = byGiver.get(key);
				if (!person) {
					// A neighbor leaving the street must not repaint someone else's house or star.
					person = previous.get(key) || { key: key, design: Math.floor(SSO.seeded(key)() * 12) };
					person.index = people.length;
					person.visits = person.value = 0;
					people.push(person);
					byGiver.set(key, person);
				}
				person.name = row.name || "Anonymous";
				var usd = value(row);
				total += usd;
				person.value += usd;
				person.visits++;
			});
			people.forEach(function (p) {
				p.major = Number(p.value.toFixed(8)) >= cfg.major;
			});
			pending.forEach(function (_, key) {
				if (!byGiver.has(key)) pending.delete(key);
			});
			count = ledger.length;
			progress = Math.min(1, cfg.goalby === "amount" ? Number(total.toFixed(8)) / cfg.dollars : count / cfg.gifts);
			if (progress >= 1 && !full && ready) festival = 7;
			if (progress < 1) festival = 0;
			full = progress >= 1;
			ready = true;
			if (focus) focus = byGiver.get(focus.key) || null;
			sc.cv.setAttribute(
				"aria-label",
				SSO.get(id).name +
					", " +
					count +
					(count === 1 ? " contribution, " : " contributions, ") +
					people.length +
					(people.length === 1 ? " supporter" : " supporters") +
					(full ? ", goal reached" : "")
			);
			dirty = false;
		}
		function changed(receipt, previous) {
			dirty = true;
			var row = receipts.get(receipt);
			if (!row) return;
			// A streak or a handful of tips from one person gets one turn while other people are waiting.
			var key = giver(row),
				ticket = pending.get(key) || { delta: 0, visits: 0 };
			ticket.delta += value(row) - (previous ? value(previous) : 0);
			if (!previous) ticket.visits++;
			pending.set(key, ticket);
			if (pending.size > 24) pending.delete(pending.keys().next().value);
		}
		function reset() {
			focus = null;
			pending.clear();
			ceremony = "";
			cursor = spotlight = festival = revealAge = 0;
			currentPage = -1;
			ready = true;
			full = false;
			dirty = true;
		}
		function choose(dt) {
			if (!people.length) return;
			spotlight += dt;
			if (focus && ceremony && spotlight < (pending.size > 3 ? 2.1 : 3.6)) return;
			while (pending.size) {
				var keys = pending.keys(),
					key = keys.next().value;
				if (pending.size > 1 && focus && key === focus.key) key = keys.next().value;
				var ticket = pending.get(key),
					next = byGiver.get(key);
				pending.delete(key);
				var upgrade = next.major && Number((next.value - ticket.delta).toFixed(8)) < cfg.major;
				if (!ticket.visits && !upgrade) continue;
				ceremony = upgrade ? "upgrade" : next.visits === ticket.visits ? "arrival" : "return";
				focus = next;
				if (window.SSNSound) {
					var degree = next.index % 7;
					if (street) SSNSound.cue(upgrade ? "bell" : "gift");
					else if (upgrade || (degree === 6 && ceremony === "arrival")) SSNSound.cue("nova");
					else SSNSound.cue("twinkle", 500, [0.5,0.56,0.63,0.75,0.84,0.94,1][degree]);
				}
				spotlight = 0;
				return;
			}
			if (focus && spotlight < 6.5) return;
			var resident = people[cursor++ % people.length];
			if (resident === focus && people.length > 1) resident = people[cursor++ % people.length];
			focus = resident;
			ceremony = "";
			spotlight = 0;
		}
		function tile(g, n, x, feet, w) {
			g.drawImage(art, (n % 3) * 256, Math.floor(n / 3) * 256, 256, 256, x - w / 2, feet - w, w, w);
		}
		function icing(g, x, y, w) {
			g.beginPath();
			g.ellipse(x, y, w, 5.2, 0, 0, TAU);
			g.fillStyle = "#dcc8ac";
			g.fill();
			g.beginPath();
			g.ellipse(x, y - 1.8, w, 4.8, 0, 0, TAU);
			g.fillStyle = "#fff1d8";
			g.fill();
		}
		function sign(g, name, x, y, width) {
			g.font = "bold italic 13px Georgia,serif";
			var w = Math.min(width - 4, Math.max(42, g.measureText(name).width + 14)),
				h = 17;
			g.fillStyle = "#795338";
			g.fillRect(x - 2, y - 4, 4, 13);
			g.beginPath();
			g.moveTo(x - w / 2, y - h / 2);
			g.quadraticCurveTo(x, y - h / 2 - 4, x + w / 2, y - h / 2);
			g.lineTo(x + w / 2 - 2, y + h / 2);
			g.quadraticCurveTo(x, y + h / 2 - 2, x - w / 2 + 2, y + h / 2);
			g.closePath();
			g.fillStyle = "#fff1d5";
			g.fill();
			g.strokeStyle = "#996b43";
			g.lineWidth = 1;
			g.stroke();
			text(g, name, x, y, "bold italic 13px Georgia,serif", "#593225", w - 7);
		}
		function snow(g, t, x, width) {
			for (var i = 0; i < 31; i++) {
				var px = x + ((i * 71.8 + Math.sin(t * 0.55 + i) * 5) % width),
					py = (i * 27.5 + t * (8 + (i % 6))) % 141;
				dot(g, px, py, 0.7 + (i % 3) * 0.3, "rgba(252,248,227,.78)");
			}
		}
		function garland(g, x1, x2) {
			var width = x2 - x1,
				lit = progress * 12;
			[x1, x2].forEach(function (x) {
				g.fillStyle = "#a78669";
				g.fillRect(x - 2, 14, 4, 135);
				g.fillStyle = "#f6deba";
				g.fillRect(x - 1.5, 14, 2.5, 135);
				g.strokeStyle = "#ab5a50";
				g.lineWidth = 1.5;
				g.beginPath();
				for (var y = 18; y < 147; y += 9) {
					g.moveTo(x - 1.5, y + 2);
					g.lineTo(x + 1.5, y);
				}
				g.stroke();
				dot(g, x, 13, 3, "#aa5846");
				dot(g, x - 0.7, 12.2, 1, "#ffdeb5");
			});
			g.strokeStyle = "#958059";
			g.lineWidth = 1;
			g.beginPath();
			g.moveTo(x1, 15);
			g.quadraticCurveTo((x1 + x2) / 2, 37, x2, 15);
			g.stroke();
			for (var i = 0; i < 12; i++) {
				var p = (i + 0.5) / 12,
					x = x1 + p * width,
					y = 16 + 44 * p * (1 - p);
				dot(g, x, y + 1.3, 1.9, "#71664a");
				if (i >= lit) continue;
				g.save();
				g.globalAlpha *= Math.min(1, lit - i);
				dot(g, x, y + 1.3, 4.9, "rgba(255,202,108,.23)");
				dot(g, x, y + 1.3, 1.8, i % 3 === 1 ? "#ffb388" : "#ffedb3");
				g.restore();
			}
		}
		function courier(g, t, bakery, door, dir) {
			if (!detail.naturalWidth) return;
			var start = bakery + dir * 31,
				x = start,
				pose = 3,
				feet = 154,
				w = 34,
				opacity = 1;
			if (ceremony && focus && spotlight < 3.4) {
				var walk = motion.matches ? 1 : ease(spotlight / 1.12);
				x += (door - dir * 22 - start) * walk;
				w = 42;
				if (walk < 1) {
					pose = Math.floor(spotlight * 7) % 2;
					feet -= Math.abs(Math.sin(spotlight * 7 * Math.PI)) * 2;
				} else if (spotlight < 1.95) pose = 2;
				if (!motion.matches) opacity = ease(spotlight / 0.15) * ease((3.4 - spotlight) / 0.5);
			} else if (!motion.matches) {
				feet -= Math.pow(Math.max(0, Math.sin(t * 0.9)), 4) * 1.1;
			}
			g.save();
			g.globalAlpha *= opacity;
			g.translate(x, feet);
			g.scale(dir, 1);
			if (ceremony && spotlight < 3.4) {
				g.shadowColor = "#ffe3ad";
				g.shadowBlur = 1.7;
			}
			g.drawImage(detail, pose * 144, 0, 144, 144, -w / 2, -w, w, w);
			g.restore();
		}
		function lane(g, t, page) {
			var start = page * perPage,
				residents = people.slice(start, start + perPage),
				spots = residents.length + 1;
			var dir = cfg.corner === "right" ? -1 : 1,
				pitch = 105,
				bakery = dir > 0 ? 72 : W - 72,
				feet = 153;
			var end = bakery + dir * (spots - 1) * pitch,
				center = (bakery + end) / 2;
			var door = focus ? bakery + dir * ((focus.index % perPage) + 1) * pitch : bakery;
			if (residents.length) garland(g, bakery - dir * 54, end + dir * 54);
			icing(g, center, feet - 1, (spots * pitch) / 2 + 4);
			g.save();
			g.globalAlpha *= Math.min(1, 0.5 + pageAge * 2.5);
			tile(g, full ? 5 : 1, bakery, feet + 1, full ? 133 : 106);
			sign(g, full ? "Carousel" : "The Bakery", bakery, feet + 4, pitch);
			if (full) {
				for (var j = 0; j < 9; j++) {
					var a = t * 0.65 + j * 0.7;
					star(g, bakery + Math.cos(a) * 45, feet - 64 + Math.sin(a) * 9, 1.6 + Math.sin(a) * 0.6, "#fff3a7");
				}
			}
			residents.forEach(function (p, i) {
				var x = bakery + dir * (i + 1) * pitch,
					selected = p === focus,
					major = p.major;
				var w = major ? 128 : 104,
					lift =
						selected && ceremony && !motion.matches && spotlight < 0.8
							? Math.sin((Math.PI * spotlight) / 0.8) * 3
							: 0;
				tile(g, major ? 4 : [0, 3, 2, 1][p.design % 4], x, feet - lift, w);
				for (var k = 0; k < Math.min(5, p.visits - 1); k++) {
					var cx = x - 30 + k * 14,
						cy = feet - 6;
					dot(g, cx, cy, 4, k % 2 ? "#b5d465" : "#e74e68");
					dot(g, cx - 1, cy - 1.4, 1.3, "#fff4cf");
				}
				sign(g, shortened(p.name, 13), x, feet + 4, pitch);
				if (selected && ceremony && !motion.matches && spotlight < 3.2)
					star(g, x + w * 0.27, feet - w * 0.8, 3 + 2 * Math.cos(spotlight * 5), "#fff3a7");
			});
			g.restore();
			courier(g, t, bakery, door, dir);
			if (full && !motion.matches) snow(g, t, Math.min(end, bakery) - 43, spots * pitch - 6);
			if (focus) {
				var caption = focus.name + (focus.major ? "'s clock tower" : "'s cottage");
				if (ceremony === "return") caption = "Candy for " + focus.name;
				ribbon(g, caption, 185, W - 16, "#4c2d27", "#f7e2b3", center);
			}
		}
		function fitCaption(g, label, max) {
			var font = "bold italic 15px Georgia,serif",
				words = label,
				lines,
				available = max - 24;
			g.font = font;
			if (g.measureText(words).width > available) words = focus.name;
			lines = [words];
			if (g.measureText(words).width > available) {
				var chars = Array.from(words),
					half = g.measureText(words).width / 2,
					split = 1,
					best = Infinity;
				for (var i = 1; i < chars.length; i++) {
					var diff = Math.abs(g.measureText(chars.slice(0, i).join("")).width - half);
					var boundary =
						/[\s_.-]/.test(chars[i - 1]) ||
						chars[i] === " " ||
						(/[a-z0-9]/.test(chars[i - 1]) && /[A-Z]/.test(chars[i]));
					if (!boundary) diff += 20;
					if (diff < best) {
						best = diff;
						split = i;
					}
				}
				lines = [chars.slice(0, split).join("").trim(), chars.slice(split).join("").trim()];
				font = "bold 13px Georgia,serif";
				g.font = font;
			}
			var widest = Math.max.apply(
				null,
				lines.map(function (line) {
					return g.measureText(line).width;
				})
			);
			return { label: label, lines: lines, font: font, width: Math.min(max, Math.max(90, widest + 26)) };
		}
		function ribbon(g, label, y, max, fill, ink, center) {
			if (!captionLayout || captionLayout.label !== label) captionLayout = fitCaption(g, label, max);
			var w = captionLayout.width,
				two = captionLayout.lines.length > 1,
				h = two ? 14 : 10;
			center = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, center || W / 2));
			var x = center - w / 2;
			g.beginPath();
			g.moveTo(x, y - h);
			g.quadraticCurveTo(center, y - h - 3, x + w, y - h);
			g.lineTo(x + w - 5, y);
			g.lineTo(x + w, y + h);
			g.quadraticCurveTo(center, y + h - 2, x, y + h);
			g.lineTo(x + 5, y);
			g.closePath();
			g.fillStyle = fill;
			g.fill();
			g.strokeStyle = "#c69d58";
			g.lineWidth = 1.1;
			g.stroke();
			captionLayout.lines.forEach(function (line, i) {
				text(g, line, center, two ? y - 7 + i * 13 : y - 1, captionLayout.font, ink, w - 16);
			});
		}
		function sky(g, t, page) {
			var h = 339,
				w = (h * art.naturalWidth) / art.naturalHeight;
			g.drawImage(art, (W - w) / 2, 2, w, h);
			var chart = charts[page % charts.length],
				start = page * perPage;
			g.save();
			g.translate(W / 2, 136);
			g.beginPath();
			g.ellipse(0, 0, 96, 103, 0, 0, TAU);
			g.clip();
			if (people[start + perPage - 1] && detail.naturalWidth) {
				g.save();
				g.globalAlpha = 0.74 * (motion.matches ? 1 : ease(revealAge / 1.15));
				g.drawImage(detail, (page % charts.length) * 228, 0, 228, 228, -76, -65, 152, 152);
				g.restore();
			}
			// The chapter ring fills clockwise as the whole stream approaches its goal.
			for (var mark = 0; mark < 12; mark++) {
				var angle = (mark / 12) * TAU,
					sx = Math.sin(angle),
					sy = -Math.cos(angle);
				var warmth = Math.min(1, Math.max(0, progress * 12 - mark));
				g.strokeStyle = "rgba(226,189,105," + (0.22 + warmth * 0.78) + ")";
				g.lineWidth = mark % 3 ? 1.4 : 2.2;
				g.beginPath();
				g.moveTo(sx * 88, sy * 92);
				g.lineTo(sx * 92, sy * 96);
				g.stroke();
			}
			text(g, chart.name, 0, -63, "italic 12px Georgia,serif", "#ccbb8e", 132);
			chart.edges.forEach(function (pair) {
				var a = chart.stars[pair[0]],
					b = chart.stars[pair[1]],
					lit = people[start + Math.max(pair[0], pair[1])];
				g.strokeStyle = lit ? "#bbab78" : "rgba(179,185,192,.16)";
				g.lineWidth = lit ? 1.25 : 0.65;
				g.beginPath();
				g.moveTo(a[0], a[1]);
				g.lineTo(b[0], b[1]);
				g.stroke();
			});
			chart.stars.forEach(function (pos, i) {
				var x = pos[0],
					y = pos[1],
					p = people[start + i];
				if (!p) {
					dot(g, x, y, 1.6, "#757a88");
					return;
				}
				var major = p.major,
					pulse = Math.sin(t * 1.8 + i);
				var r = (major ? 7.7 : 4.1) + Math.min(3, p.visits - 1) * 0.55 + pulse * 0.55;
				var color = major ? "#ffd585" : ["#c6eeff", "#ffd4af", "#b9d0ff"][p.design % 3];
				dot(g, x, y, r * 1.5, major ? "rgba(255,193,99,.14)" : "rgba(169,210,255,.13)");
				star(g, x, y, r, color);
				dot(g, x, y, 1.5, "#fff8df");
				if (p === focus) {
					g.strokeStyle = "#d9c687";
					g.lineWidth = 0.8;
					g.beginPath();
					g.arc(x, y, r + 4, 0, TAU);
					g.stroke();
					if (ceremony && !motion.matches && spotlight < 1.25) {
						var f = 1 - ease(spotlight / 1.25),
							side = x > 0 ? -1 : 1,
							cx = x + side * 123 * f,
							cy = y - (44 + 28 * (1 - f)) * f;
						g.strokeStyle = "rgba(254,227,165," + (0.85 - f * 0.45) + ")";
						g.lineWidth = 1.65;
						g.beginPath();
						g.moveTo(cx + side * (5 + 22 * f), cy - 4 - f * 11);
						g.quadraticCurveTo(cx + side * 7, cy - 4, cx, cy);
						g.stroke();
						star(g, cx, cy, 4.4, "#fff1c2");
					}
				}
			});
			if (!motion.matches && festival > 0) {
				var age = 7 - festival;
				for (var k = 0; k < 3; k++) {
					var ph = (age * 0.54 + k / 3) % 1,
						cx = [-47, 35, 4][k],
						cy = [-29, -40, 26][k];
					g.globalAlpha = 0.95 * (1 - ph);
					var color = ["#ffe0a2", "#a8ddff", "#f4afc1"][k];
					for (var j = 0; j < 16; j++) {
						var a = (j * TAU) / 16 + k,
							dx = Math.cos(a) * ph * 32,
							dy = Math.sin(a) * ph * 29;
						g.strokeStyle = color;
						g.lineWidth = 1;
						g.beginPath();
						g.moveTo(cx + dx * 0.72, cy + dy * 0.72 + ph * ph * 5);
						g.lineTo(cx + dx, cy + dy + ph * ph * 8);
						g.stroke();
						dot(g, cx + dx, cy + dy + ph * ph * 8, 1.45 - ph * 0.6, color);
					}
				}
			}
			g.restore();
			if (focus)
				ribbon(
					g,
					ceremony === "return"
						? focus.name + "'s star brightened"
						: focus.name + (focus.major ? "'s nova" : "'s star"),
					351,
					W - 12,
					"#102236",
					"#ffe8aa"
				);
		}
		sc.frame = function (g, dt, t) {
			if (dirty) rebuild();
			if (!art.naturalWidth) return;
			choose(dt);
			var page = focus ? Math.floor(focus.index / perPage) : 0;
			if (page !== currentPage) {
				currentPage = page;
				pageAge = 0;
				revealAge = 0;
			} else pageAge += dt;
			if (people[page * perPage + perPage - 1]) revealAge += dt;
			else revealAge = 0;
			var cw = sc.cv.width,
				ch = sc.cv.height,
				k = Math.min(cw / W, ch / H);
			g.setTransform(1, 0, 0, 1, 0, 0);
			g.clearRect(0, 0, cw, ch);
			g.setTransform(k, 0, 0, k, (cw - W * k) / 2, ch - H * k);
			if (street) lane(g, motion.matches ? 0 : t, page);
			else sky(g, motion.matches ? 0 : t, page);
			festival = Math.max(0, festival - dt);
		};
		return { changed: changed, reset: reset };
	};
})();
