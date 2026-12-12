/* The hooks follow the painted boughs. The tree, ornaments and parcels scale together from the foot of the pot. */
(function () {
	"use strict";
	var W = 360, H = 448, PI = Math.PI, cell = 160, hooks = [];
	[[63, [-14, 15]], [102, [-35, 1, 34]], [144, [-52, -17, 19, 52]],
		[185, [-72, -36, 2, 39, 73]], [225, [-91, -54, -19, 16, 54, 90]],
		[264, [-113, -76, -37, 0, 39, 75, 112]], [302, [-91, -49, -4, 43, 88]]].forEach(function (row) {
		row[1].forEach(function (x, i) { hooks.push([x, row[0] + (i % 2 ? 3 : -3)]); });
	});
	var ground = [[-82, 368, 57], [77, 370, 59], [-39, 377, 53], [118, 381, 53],
		[-120, 384, 56], [43, 385, 60], [1, 387, 52]];
	function unit(n) { return Math.max(0, Math.min(1, n)); }
	function ease(n) { n = unit(n); return n * n * (3 - 2 * n); }
	function oval(g, x, y, w, h, color) {
		g.fillStyle = color; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 2 * PI); g.fill();
	}
	function glint(g, x, y, r) {
		g.fillStyle = "#fff1b0"; g.beginPath(); g.moveTo(x, y - r);
		g.quadraticCurveTo(x + 0.6, y - 0.6, x + r * 0.8, y);
		g.quadraticCurveTo(x + 0.6, y + 0.6, x, y + r);
		g.quadraticCurveTo(x - 0.6, y + 0.6, x - r * 0.8, y);
		g.quadraticCurveTo(x - 0.6, y - 0.6, x, y - r); g.fill();
	}
	SSO.givingTreeScene = function (host, cfg, records, pictures) {
		var sc = SSO.kit.scene(host, { transparent: true, fps: 30, paced: true });
		sc.cv.setAttribute("role", "img");
		var base = SSO.assetBase() + "overlays/scenery/giving-tree/", fir = new Image(), atlas = new Image();
		fir.src = base + "fir.webp"; atlas.src = base + "decorations.webp";
		var dirty = true, rows = [], items = new Map(), branches = [], parcels = [], total = 0, progress = 0;
		var queue = [], active = "", age = 0, duration = 0, arriving = false, quiet = 0, recall = 0, scale = 0;
		var portraits = new Map(), lights = [], initial = true, starAge = 10;
		// Strings drape between branches. Their bulbs and bows fill out even a small stream's tree.
		for (var k = 0; k < 5; k++) {
			var bulbs = [], half = 32 + k * 19, count = 7 + k * 3;
			for (var j = 0; j <= count; j++) {
				var p = j / count;
				bulbs.push([half * (2 * p - 1), 83 + k * 47 + Math.sin(p * PI) * (12 + 2 * k) + (p - 0.5) * (k % 2 ? 10 : -10)]);
			}
			lights.push(bulbs);
		}
		function amount(row) { return row.usd === null ? row.subs * cfg.subvalue : row.usd; }
		function tier(row) {
			var value = amount(row);
			if (value >= cfg.parcel) return 2;
			return value >= cfg.locket ? 1 : 0;
		}
		function changed(id, before) {
			dirty = true;
			if (!id || (before && tier(before) === tier(records.get(id)))) return;
			if (queue.indexOf(id) < 0) queue.push(id);
			// Keep the live thank-yous timely. Earlier gifts also take turns in the quiet-time dedications.
			if (queue.length > 32) queue.shift();
		}
		function rebuild() {
			var wasFull = progress >= 1;
			rows = Array.from(records.values()).sort(function (a, b) {
				return a.at - b.at || a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
			});
			branches = []; parcels = []; items.clear(); total = 0;
			var boxes = 0;
			rows.forEach(function (row, i) {
				var level = tier(row), slot = (10 + i * 13) % hooks.length, variation = row.order % 4;
				var item = { row: row, level: level, tile: level ? 4 + row.order % 2 : variation, hook: slot, parcel: -1 };
				branches[slot] = item;
				if (level === 2) { item.parcel = boxes++ % ground.length; parcels[item.parcel] = item; }
				items.set(row.id, item); total += amount(row);
			});
			// Fractional-cent gifts count toward the goal. Remove floating-point noise from the final sum.
			progress = unit(cfg.goalby === "amount" ? Number(total.toFixed(8)) / cfg.dollars : rows.length / cfg.gifts);
			if (progress >= 1 && !wasFull && !initial) starAge = 0;
			initial = false;
			if (!items.has(active)) { active = ""; age = 0; }
			sc.cv.setAttribute("aria-label", "The Giving Tree, " + rows.length + (rows.length === 1 ? " contribution" : " contributions") + (progress >= 1 ? ", star lit" : ""));
			dirty = false;
		}
		function tile(g, num, x, top, w) {
			if (atlas.naturalWidth) g.drawImage(atlas, num % 4 * cell, Math.floor(num / 4) * cell, cell, cell, x - w / 2, top, w, w);
		}
		function photo(row) {
			var src = cfg.avatars && row.photo && pictures.get(row.photo);
			if (!src || !/^(https?:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(src)) return null;
			var image = portraits.get(src);
			if (!image) {
				image = new Image();
				image.referrerPolicy = "no-referrer";
				image.src = src; portraits.set(src, image);
				if (portraits.size > 64) portraits.delete(portraits.keys().next().value);
			}
			return image.complete && image.naturalWidth ? image : null;
		}
		function portrait(g, image, x, y, rx, ry) {
			var w = Math.min(image.naturalWidth, image.naturalHeight * rx / ry), h = w * ry / rx;
			g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 2 * PI); g.clip();
			g.drawImage(image, (image.naturalWidth - w) / 2, (image.naturalHeight - h) / 2, w, h, x - rx, y - ry, rx * 2, ry * 2); g.restore();
		}
		function lightsOn(g, t) {
			lights.forEach(function (bulbs, row) {
				var lit = Math.ceil(bulbs.length * unit(progress * 1.55 - Math.abs(row - 2) * 0.14));
				if (!lit) return;
				g.beginPath(); g.moveTo(bulbs[0][0], bulbs[0][1]);
				for (var i = 1; i < lit; i++) g.lineTo(bulbs[i][0], bulbs[i][1]);
				g.strokeStyle = "#756a3a"; g.lineWidth = 0.85; g.stroke();
				for (var b = 0; b < lit; b++) {
					var x = bulbs[b][0], y = bulbs[b][1], glow = 0.74 + 0.22 * Math.sin(t * 1.7 + b * 2.1 + row);
					oval(g, x, y, 3.9 * glow, 3.9 * glow, "rgba(255,192,80,.19)");
					oval(g, x, y, 1.45 * glow, 1.8 * glow, b % 4 ? "#ffe6a3" : "#ffa776");
				}
			});
			[[-42, 124], [55, 168], [-78, 210], [87, 248], [13, 283]].forEach(function (at, i) {
				if (progress >= (i + 1) * 0.175) tile(g, 7, at[0], at[1], 24);
			});
		}
		function ornament(g, item, focus, t) {
			var pos = hooks[item.hook], w = item.level ? 37 : 28, intro = focus && arriving ? ease(age / 0.72) : 1;
			g.save(); g.translate(pos[0], pos[1] - (1 - intro) * 38); g.globalAlpha *= 0.1 + 0.9 * intro;
			var angle = 0.018 * Math.sin(t * 1.3 + item.hook);
			if (focus && arriving) angle += Math.sin(age * 8) * Math.exp(-age * 2.3) * 0.36;
			g.rotate(angle);
			g.strokeStyle = "#c5a363"; g.lineWidth = 0.85;
			g.beginPath(); g.moveTo(-2, -2); g.quadraticCurveTo(-1, -5, 0, 4); g.stroke();
			tile(g, item.tile, 0, 3, w);
			var cy = 3 + w * 0.57, img = item.level && photo(item.row);
			if (img) portrait(g, img, 0, cy, w * 0.173, w * 0.273);
			else {
				var letters = Array.from(item.row.name), short = letters.length <= 5 ? item.row.name : letters[0];
				if (short) {
					g.font = "bold italic " + (letters.length === 1 || letters.length > 5 ? 12 : 9) + "px Georgia,serif";
					g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 1.8;
					g.strokeStyle = "#624621"; g.fillStyle = "#fff2c7";
					g.strokeText(short, 0, cy, w * 0.67); g.fillText(short, 0, cy, w * 0.67);
				} else glint(g, 0, cy, 4);
			}
			if (focus && age < 2.6) glint(g, w * 0.28, 3 + w * 0.29, 1 + 4 * Math.pow(Math.max(0, Math.sin(age * 4)), 2));
			g.restore();
		}
		function parcel(g, item, focus) {
			var pos = ground[item.parcel], w = pos[2], y = pos[1];
			var drop = focus && arriving ? ease((age - 0.15) / 0.65) : 1;
			y -= (1 - drop) * 32;
			g.save(); g.globalAlpha *= drop;
			tile(g, 8 + item.row.order % 4, pos[0], y - w, w);
			var x = pos[0] + 3;
			g.translate(x, y - w * 0.27); g.rotate(-0.08);
			g.fillStyle = "#f8e8c6"; g.fillRect(-16, -5, 32, 10);
			g.fillStyle = "#543a2b"; g.textAlign = "center"; g.textBaseline = "middle";
			g.font = "italic bold 8px Georgia,serif";
			var name = Array.from(item.row.name || "Anonymous");
			g.fillText(name.length > 9 ? name.slice(0, 8).join("") + "\u2026" : name.join(""), 0, 0, 29);
			g.restore();
		}
		function dedication(g, item) {
			var name = item.row.name || "Anonymous", what = ["Bauble", "Locket", "Present"][item.level];
			var avatar = item.level && photo(item.row);
			var title = what + " from " + name;
			g.save(); g.globalAlpha *= Math.min(ease(age / 0.24), ease((duration - age) / 0.45));
			g.font = "bold italic 16px Georgia,serif";
			var ink = Math.min(271, g.measureText(title).width), width = ink + (avatar ? 62 : 37), x = (W - width) / 2;
			g.translate(x, 416); g.fillStyle = "#fcf0d5"; g.lineWidth = 1.4; g.strokeStyle = "#947341";
			g.beginPath(); g.moveTo(1, 12); g.lineTo(12, 0); g.lineTo(width - 4, 0);
			g.quadraticCurveTo(width, 0, width, 4); g.lineTo(width, 22); g.quadraticCurveTo(width, 26, width - 4, 26);
			g.lineTo(12, 26); g.closePath(); g.fill(); g.stroke();
			oval(g, 11, 13, 2.3, 2.3, "#997845");
			g.strokeStyle = "#af403e"; g.lineWidth = 1.7;
			g.beginPath(); g.moveTo(10, 13); g.bezierCurveTo(-4, 15, -4, -1, 2, 1); g.bezierCurveTo(7, 2, 5, 8, -3, 9); g.stroke();
			if (avatar) portrait(g, avatar, 33, 13, 10, 10);
			g.fillStyle = "#563d31"; g.textAlign = "left"; g.textBaseline = "middle";
			g.fillText(title, avatar ? 49 : 23, 13, ink); g.restore();
		}
		sc.frame = function (g, dt, t) {
			if (dirty) rebuild();
			if (!fir.naturalWidth || !atlas.naturalWidth) return;
			if (active) { age += dt; if (age >= duration) { active = ""; quiet = 0; } }
			if (!active) {
				quiet += dt;
				while (queue.length && !active) { var id = queue.shift(); if (items.has(id)) active = id; }
				arriving = !!active;
				if (!active && rows.length && quiet >= 12) active = rows[(recall++) % rows.length].id;
				if (active) { age = 0; duration = arriving && queue.length > 3 ? 1.65 : 4.8; }
			}
			var selected = items.get(active), target = 0.72 + 0.28 * Math.sqrt(progress);
			scale = scale ? scale + (target - scale) * Math.min(1, dt * 2) : target;
			var cw = sc.cv.width, ch = sc.cv.height, fit = Math.min(cw / W, ch / H);
			g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
			g.setTransform(fit, 0, 0, fit, (cw - W * fit) / 2, ch - H * fit);
			g.save(); g.translate(W / 2, 404); g.scale(scale, scale); g.translate(0, -376);
			g.drawImage(fir, -150, 0, 300, 376); lightsOn(g, t);
			branches.forEach(function (item, i) {
				if (!selected || selected.hook !== i) ornament(g, item, false, t);
			});
			// Bring an older giver's own ornament forward on its hook for the dedication.
			if (selected) ornament(g, selected, true, t);
			if (progress >= 1) {
				starAge += dt;
				g.save(); g.globalAlpha *= 0.12 + 0.88 * ease(starAge / 0.8);
				oval(g, 0, -4, 19, 18, "rgba(255,211,112,.12)");
				tile(g, 6, 0, -24, 40); glint(g, -6, -8, 2 + 2 * Math.sin(t * 1.8)); g.restore();
			}
			ground.forEach(function (_, i) {
				var item = selected && selected.parcel === i ? selected : parcels[i];
				if (item) parcel(g, item, item === selected);
			});
			g.restore();
			if (selected) dedication(g, selected);
		};
		function reset() { dirty = initial = true; queue.length = 0; active = ""; quiet = recall = scale = 0; starAge = 10; }
		return { changed: changed, reset: reset };
	};
})();
