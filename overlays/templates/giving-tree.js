/* A Christmas tree decorated by the stream's paid support. */
(function () {
	"use strict";
	var lifetime = 14 * 60 * 60 * 1000;
	function contribution(data) {
		var w = SSNSessionStats.classify(data), e = w.event, m = w.meta;
		if (data.reward || w.follow || w.raid || data.membership === "gift_recipient" ||
			/^(reward|channel_points|giftredemption|gifted_membership|giftfunded|purchase|membermilestone|member_milestone)$/.test(e) ||
			(e === "new_subscriber" && (data.isGift || m.isGift))) return null;
		var units = w.gifted || w.subs;
		if (!units && (/^(subscription_gift|giftpurchase|gift_subscription)$/.test(e) || data.membership === "gift_giver")) return null;
		var paidGift = /^(gift|gift_sent|subgift|jeweldonation|giftcontribution|superchat|supersticker)$/.test(e);
		var raw = data.donoValue, override = (typeof raw === "number" || typeof raw === "string" && raw.trim() !== "") && isFinite(Number(String(raw).replace(/,/g, "")));
		if (!units && !paidGift && !w.bits && !w.label && !override && !/^(tip|donation|cheer|bits|thankyou)$/.test(e)) return null;
		// Gift counts and subscription tiers are not currency amounts.
		var payment = w.label ? data : Object.assign({}, data, { hasDonation: w.bits ? w.bits + " bits" : "", donation: "", donationAmount: "" });
		var usd = Math.max(0, getDonationValueUSD(payment));
		if (!usd && !units && !paidGift) return null;
		return { usd: !usd && !override && units ? null : usd, subs: units };
	}
	function anonymous(data) {
		var m = data.meta || {};
		return data.anonymous || data.isAnonymous || data.is_anonymous || m.anonymous || m.isAnonymous || m.is_anonymous ||
			/^(anonymous([ _-]?(gifter|cheerer|donor|user))?|ananonymousgifter|someone|guest)$/i.test(String(data.chatname || "").trim());
	}
	function render(root, cfg, ctx) {
		var host = document.createElement("div");
		host.style.cssText = "position:absolute;bottom:0;width:100%;height:100%;max-width:360px;max-height:448px;pointer-events:none";
		host.style[cfg.corner === "right" ? "right" : "left"] = "0";
		root.appendChild(host);
		var room = String(cfg.session || "").trim(), prefix = "sso:givingtree:" + JSON.stringify(room) + ":";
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
		var scene = SSO.givingTreeScene(host, cfg, records, pictures);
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
				var name = anonymous(data) ? "" : Array.from(String(data.chatname || "").trim()).slice(0, 48).join("");
				var ref = name && data.chatimg ? JSON.stringify([data.type || "", data.userid || m.userId || name]) : "";
				row = { id: id, at: at, order: ++sequence, name: name, usd: paid.usd, subs: paid.subs, photo: ref };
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
				var paid = contribution(data);
				if (paid) gifts.push([data, paid]);
			}
			collect(packet);
			if (!gifts.length) return;
			function apply() { if (!closed) gifts.forEach(function (pair) { accept(pair[0], pair[1]); }); }
			if (storage && navigator.locks) navigator.locks.request(prefix, apply).catch(function (err) {
				if (err.name === "SecurityError" || err.name === "NotSupportedError") apply();
				else console.warn("Giving Tree could not save this gift", err);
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
		var sampleId = 0;
		function sample(amount, quiet) {
			var n = sampleId++, id = "preview-" + n;
			records.set(id, { id: id, order: n + 1, at: Date.now(), name: names[n % names.length], usd: amount, subs: 0, photo: "" });
			scene.changed(quiet ? null : id);
		}
		function populate(full) {
			records.clear(); scene.reset();
			var count = cfg.goalby === "amount" ? 24 : Math.ceil(cfg.gifts);
			count = full ? count : Math.min(14, Math.max(1, Math.floor(count * 0.4)));
			for (var n = 0; n < count; n++) {
				var amount = n % 9 === 3 ? Math.max(cfg.parcel, cfg.locket) : n % 3 === 1 ? cfg.locket : cfg.locket / 2;
				if (full && cfg.goalby === "amount") amount = Math.max(amount, cfg.dollars / count);
				sample(amount, true);
			}
		}
		populate(false);
		var demo = setInterval(function () {
			if (records.size >= 48) populate(false);
			sample(sampleId % 4 === 0 ? Math.max(cfg.parcel, cfg.locket) : cfg.locket);
		}, 8000);
		function test(e) {
			if (e.source !== window.parent || (e.origin !== location.origin && !(location.protocol === "file:" && e.origin === "null")) || !e.data) return;
			var mode = e.data.ssoTreeSample;
			if (["small", "locket", "parcel", "full", "empty"].indexOf(mode) === -1) return;
			clearInterval(demo);
			if (mode === "empty") { records.clear(); scene.reset(); }
			else if (mode === "full") populate(true);
			else sample(mode === "small" ? cfg.locket / 2 : mode === "locket" ? cfg.locket : Math.max(cfg.parcel, cfg.locket));
		}
		window.addEventListener("message", test);
		SSO.onCleanup(host, function () { clearInterval(demo); window.removeEventListener("message", test); });
	}
	SSO.register({
		id: "givingtree", name: "The Giving Tree", category: "rewards", galleryInput: "donations", size: [360, 448],
		description: "Viewers decorate a Christmas tree with tips, cheers, subs and gifts. Each gift carries a name for 14 hours. Reach the stream goal to light the star.",
		fields: SSO.arcade.roomFields.concat([
			{ key: "locket", label: "Portrait locket from (USD)", type: "number", default: 5, min: 0.01, max: 1000000, step: 0.01, group: "Decorations" },
			{ key: "parcel", label: "Wrapped present from (USD)", type: "number", default: 25, min: 0.01, max: 1000000, step: 0.01, group: "Decorations", help: "Smaller gifts hang glass baubles. Presents also hang a locket." },
			{ key: "subvalue", label: "Unpriced sub value (USD)", type: "number", default: 5, min: 0, max: 10000, step: 0.01, group: "Decorations", help: "Applies per subscription or gifted sub when the source supplies no price." },
			{ key: "avatars", label: "Show avatars in lockets", type: "bool", default: true, group: "Decorations" },
			{ key: "goalby", label: "Light the star by", type: "select", default: "count", options: [["count","Number of contributions"],["amount","Total value in USD"]], group: "Stream goal" },
			{ key: "gifts", label: "Expected contributions", type: "number", default: 30, min: 1, max: 10000, step: 1, show: { goalby: "count" }, group: "Stream goal", help: "A bundle of gifted subs counts as one contribution." },
			{ key: "dollars", label: "Expected total (USD)", type: "number", default: 150, min: 0.01, max: 1000000, step: 0.01, show: { goalby: "amount" }, group: "Stream goal" },
			{ key: "corner", label: "Corner", type: "select", default: "left", options: [["left","Bottom left"],["right","Bottom right"]], group: "Placement" }
		]),
		presets: [{ name: "The Giving Tree", tags: ["christmas", "cozy", "festive"], values: {} }],
		libs: ["shared/session-stats.js", "currency.js", "overlays/scenery/giving-tree/paint.js?v=4414456dee"], render: render
	});
})();
