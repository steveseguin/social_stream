/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Browser-local gift receipts for the seasonal supporter displays. */
(function () {
	"use strict";
	var lifetime = 14 * 60 * 60 * 1000;
	SSO.renderSupportDisplay = function (root, cfg, ctx, display, paint) {
		var size = SSO.get(display).size, tree = display === "givingtree";
		var host = document.createElement("div");
		host.style.cssText = "position:absolute;bottom:0;width:100%;height:100%;max-width:" + size[0] + "px;max-height:" + size[1] + "px;pointer-events:none";
		host.style[cfg.corner === "right" ? "right" : "left"] = "0";
		root.appendChild(host);
		var room = String(cfg.session || "").trim(), prefix = "sso:" + display + ":" + JSON.stringify(room) + ":";
		var storage, records = new Map(), pictures = new Map(), decoding = new Set(), sequence = 0, closed = false;
		if (room && !ctx.preview) { try { storage = window.localStorage; } catch (_) {} }
		function read(key) { try { return storage && storage.getItem(prefix + key); } catch (_) { return null; } }
		function write(key, value) {
			if (!storage) return false;
			try {
				if (value === null) storage.removeItem(prefix + key);
				else storage.setItem(prefix + key, value);
				return true;
			} catch (_) { return false; }
		}
		function unpack(text) {
			try {
				var row = JSON.parse(text);
				if (row && typeof row.id === "string" && typeof row.name === "string" && Number.isFinite(row.at) &&
					Number.isFinite(row.order) && (Number.isFinite(row.usd) || row.usd === null) && Number.isFinite(row.subs)) return row;
			} catch (_) {}
			return null;
		}
		function sweep() {
			var cutoff = Date.now() - lifetime, used = new Set(), changed = false;
			records.forEach(function (row, id) {
				if (row.at <= cutoff) { records.delete(id); write("g/" + id, null); changed = true; }
				else if (row.photo) used.add(row.photo);
			});
			pictures.forEach(function (_, ref) {
				if (!used.has(ref)) { pictures.delete(ref); write("p/" + ref, null); }
			});
			if (changed && scene) scene.changed();
		}
		if (storage) {
			try {
				for (var i = 0; i < storage.length; i++) {
					var key = storage.key(i);
					if (!key || key.indexOf(prefix) !== 0) continue;
					var part = key.slice(prefix.length), value = storage.getItem(key);
					if (part.indexOf("p/") === 0) pictures.set(part.slice(2), value);
					else if (part.indexOf("g/") === 0) {
						var saved = unpack(value);
						if (saved && saved.id === part.slice(2)) { records.set(saved.id, saved); sequence = Math.max(sequence, saved.order); }
					}
				}
			} catch (_) {}
			sweep();
		}
		var scene = paint(host, cfg, records, pictures);
		// Store one thumbnail per giver, separately from the gift receipts. Embedded source avatars can be large.
		function portrait(ref, src) {
			if (!ref || !src || typeof src !== "string") return;
			function save(url) { pictures.set(ref, url); write("p/" + ref, url); }
			if (/^https?:\/\//i.test(src) && src.length <= 2048) {
				if (pictures.get(ref) !== src) save(src);
			} else if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src) && src.length < 1500000 && !pictures.has(ref) && !decoding.has(ref)) {
				var img = new Image(); decoding.add(ref);
				img.onerror = function () { decoding.delete(ref); };
				img.onload = function () {
					decoding.delete(ref);
					if (closed || pictures.has(ref) || !img.naturalWidth || !img.naturalHeight) return;
					var cv = document.createElement("canvas"); cv.width = cv.height = 48;
					var side = Math.min(img.naturalWidth, img.naturalHeight);
					cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 48, 48);
					save(cv.toDataURL("image/webp", 0.68));
				};
				img.src = src;
			}
		}
		function accept(data, paid) {
			var now = Date.now(), m = data.meta || {}, streak = data.type === "tiktok" && m.tiktokGiftStreakId;
			var nativeId = streak || m.webhookId || m.messageId || m.eventId || data.mid;
			var identity = [data.type || "", data.videoid || data.sourceName || ""];
			if (nativeId != null && nativeId !== "") identity.push(streak ? "streak" : "native", nativeId);
			else if (data.id != null && data.id !== "") identity.push("row", data.id, data.timestamp || "");
			else identity.push("arrival", now.toString(36), Math.random().toString(36).slice(2));
			var id = JSON.stringify(identity);
			var row = records.get(id), stored = unpack(read("g/" + id)), before = row;
			if (stored && (!row || (stored.usd || 0) > (row.usd || 0))) row = stored;
			if (row && row.at <= now - lifetime) row = null;
			var changed = false;
			if (!row) {
				var stamp = Number(data.timestamp);
				if (stamp > 1000000000 && stamp < 10000000000) stamp *= 1000;
				var at = stamp >= 1000000000000 ? Math.min(now, stamp) : now;
				if (at <= now - lifetime) return;
				var name = SSNSessionStats.isAnonymousSupporter(data) ? "" : String(data.chatname || "").trim();
				var ref = tree && name && data.chatimg ? JSON.stringify([data.type || "", data.userid || m.userId || name]) : "";
				row = { id: id, at: at, order: ++sequence, name: Array.from(name).slice(0, 48).join(""), usd: paid.usd, subs: paid.subs, photo: ref };
				if (!tree && name) row.giver = JSON.stringify([data.type || "", data.userid || name]);
				changed = true;
			} else if (streak && paid.usd > (row.usd || 0)) {
				row = Object.assign({}, row, { usd: paid.usd }); changed = true;
			}
			if (changed) {
				if (!write("g/" + id, JSON.stringify(row)) && storage) {
					// Make room for names and amounts first if the browser is out of storage.
					pictures.forEach(function (_, key) { write("p/" + key, null); });
					write("g/" + id, JSON.stringify(row));
				}
			}
			if (tree && changed && !before && window.SSNSound) SSNSound.cue("ornament", 900);
			if (changed || !before || before.usd !== row.usd) {
				sequence = Math.max(sequence, row.order); records.set(id, row); scene.changed(id, before);
			}
			if (cfg.avatars && row.photo) portrait(row.photo, data.chatimg);
		}
		function receive(packet) {
			var gifts = [];
			function collect(data) {
				if (Array.isArray(data)) { data.forEach(collect); return; }
				if (!SSNSessionStats.isCountable(data) || data.filtered || data.private || data.delete || data.type === "captions" ||
					(data.target && data.target !== "dock" && data.target !== "null")) return;
				var nested = data.overlayNinja || data.messages || data.content;
				if (nested && typeof nested === "object") { collect(nested); return; }
				var paid = SSNSessionStats.supportValue(data, getDonationValueUSD);
				if (paid) gifts.push([data, paid]);
			}
			collect(packet);
			if (!gifts.length) return;
			function apply() { if (!closed) gifts.forEach(function (pair) { accept(pair[0], pair[1]); }); }
			if (storage && navigator.locks) navigator.locks.request(prefix, apply).catch(function (err) {
				if (err.name === "SecurityError" || err.name === "NotSupportedError") apply();
				else console.warn("Could not save a gift for " + display, err);
			});
			else apply();
		}
		function sync(event) {
			if (event.storageArea !== storage) return;
			if (event.key === null) { records.clear(); pictures.clear(); scene.changed(); return; }
			if (event.key.indexOf(prefix) !== 0) return;
			var part = event.key.slice(prefix.length), id = part.slice(2);
			// Another display may already have raised a streak again before this notification arrives.
			var current = read(part);
			if (part.indexOf("p/") === 0) {
				if (current) pictures.set(id, current); else pictures.delete(id);
			} else if (part.indexOf("g/") === 0) {
				var row = unpack(current), old = records.get(id);
				if (!row || row.at <= Date.now() - lifetime) { records.delete(id); scene.changed(); }
				else if (!old || row.usd !== old.usd) {
					sequence = Math.max(sequence, row.order); records.set(id, row); scene.changed(id, old);
				}
			}
		}
		SSO.onCleanup(host, function () { closed = true; });
		if (!ctx.preview) {
			var timer = setInterval(sweep, 15000);
			function visible() { if (!document.hidden) sweep(); }
			document.addEventListener("visibilitychange", visible);
			window.addEventListener("storage", sync);
			SSO.onCleanup(host, function () { clearInterval(timer); document.removeEventListener("visibilitychange", visible); window.removeEventListener("storage", sync); });
			SSO.arcade.connectFeed(host, cfg, receive, true);
			return;
		}
		// Samples are local to this preview, including when opened from a configured editor.
		var names = ["Fern", "Holly", "Juniper", "Pip", "Rowan", "Maple", "Wren", "Clara", "Noel", "Cedar", "Ivy", "Robin"];
		var sampleId = 0, lastName = "", middle = tree ? cfg.locket : cfg.major, large = tree ? Math.max(cfg.parcel, cfg.locket) : cfg.major;
		function sample(amount, quiet, recipient) {
			var n = sampleId++, id = "preview-" + n;
			lastName = recipient || names[n % names.length];
			records.set(id, { id: id, order: n + 1, at: Date.now(), name: lastName, usd: amount, subs: 0, photo: "" });
			scene.changed(quiet ? null : id);
		}
		function populate(full) {
			records.clear(); scene.reset();
			var count = cfg.goalby === "amount" ? 24 : Math.ceil(cfg.gifts);
			count = full ? count : Math.min(14, Math.max(1, Math.floor(count * 0.4)));
			if (!tree && !full) count = Math.min(count, display === "midnightatlas" ? 4 : 2);
			for (var n = 0; n < count; n++) {
				var amount = n % 9 === 3 ? large : tree && n % 3 === 1 ? middle : middle / 2;
				if (full && cfg.goalby === "amount") amount = Math.max(amount, cfg.dollars / count);
				sample(amount, true);
			}
		}
		populate(false);
		var demo = setInterval(function () {
			if (records.size >= 48) populate(false);
			sample(sampleId % 4 === 0 ? large : tree ? middle : middle / 2);
		}, 8000);
		function test(e) {
			if (e.source !== window.parent || (e.origin !== location.origin && !(location.protocol === "file:" && e.origin === "null")) || !e.data) return;
			var mode = tree ? e.data.ssoTreeSample : e.data.ssoKeepsakeSample;
			var repeat = !tree && mode === "return", chart = display === "midnightatlas" && mode === "chart";
			if (!repeat && !chart && ["small", "locket", "parcel", "full", "empty"].indexOf(mode) === -1) return;
			clearInterval(demo);
			if (mode === "empty") { records.clear(); lastName = ""; scene.reset(); }
			else if (mode === "full") populate(true);
			else if (chart) {
				records.clear(); scene.reset();
				for (var i = 0; i < 7; i++) sample(middle / 4, i < 6);
			} else if (repeat) sample(middle / 4, false, lastName);
			else if (!tree && mode === "parcel") sample(large, false, lastName);
			else sample(mode === "small" ? middle / 2 : mode === "locket" ? middle : large);
		}
		window.addEventListener("message", test);
		SSO.onCleanup(host, function () { clearInterval(demo); window.removeEventListener("message", test); });
	};
})();
