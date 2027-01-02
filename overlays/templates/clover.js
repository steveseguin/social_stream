/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Clover the garden bunny, a persistent read-only companion for Overlay Studio. */
(function () {
	"use strict";
	var minute = 60000, day = 1440 * minute, week = 7 * day;
	var rewards = [["treat", "Feed Clover"], ["toy", "Play with a toy"], ["pet", "Head rub"], ["hop", "Happy hop"], ["", "Off"]];
	var dishes = ["carrot", "berry", "apple", "greens", "tug", "picnic"];
	var guests = ["robin", "mouse", "hedgehog", "squirrel"];
	var triggers = [
		["donation", "Donations", "treat"], ["bits", "Bits", "treat"], ["sub", "Subscriptions", "pet"],
		["gift", "Gifts and gifted subs", "toy"], ["follow", "Follows", "hop"]
	];

	function rewardType(data, worth) {
		var event = worth.event;
		if (data.reward || /^(reward|channel_points|membermilestone|member_milestone|giftredemption|gifted_membership)$/.test(event) ||
			data.membership === "gift_recipient" || ((data.isGift || worth.meta.isGift) && event === "new_subscriber")) return "";
		if (worth.follow) return "follow";
		if (worth.gifted || /^(gift|gift_sent|subgift|jeweldonation|giftcontribution|giftfunded)$/.test(event)) return "gift";
		if (worth.subs) return "sub";
		if (worth.bits || event === "bits" || event === "cheer") return "bits";
		if (worth.label || Number(data.donoValue) > 0 || /^(donation|tip|superchat|supersticker|thankyou)$/.test(event)) return "donation";
		return "";
	}

	function render(root, cfg, ctx) {
		var host = document.createElement("div");
		host.style.cssText = "position:absolute;left:0;bottom:0;width:100%;height:100%;max-width:384px;max-height:256px;pointer-events:none";
		root.appendChild(host);
		var opened = Date.now(), room = String(cfg.session || "").trim();
		var key = !ctx.preview && room ? "clover:" + room : "";
		var care = { since: opened, meal: 0, visit: opened, interval: 8 * minute, meals: 0, days: 0, growth: 0, watered: 0, friends: [], weeks: 0, week: 0, toy: null, bed: null, supporters: [] };
		var seen = new Map(), played = new Map();
		function load() {
			if (!key) return;
			try {
				var saved = JSON.parse(SSO.store.get(key));
				if (saved && Number.isFinite(saved.since) && Number.isFinite(saved.meal) && Number.isFinite(saved.visit) && Number.isFinite(saved.interval)) {
					var now = Date.now();
					care.since = Math.min(now, saved.since);
					care.meal = Math.min(now, saved.meal);
					care.visit = Math.min(now, saved.visit);
					care.interval = SSO.clamp(saved.interval, minute, 45 * minute);
					care.meals = Number.isSafeInteger(saved.meals) && saved.meals > 0 ? saved.meals : 0;
					care.days = Number.isSafeInteger(saved.days) && saved.days > 0 ? saved.days : 0;
					care.growth = Number.isSafeInteger(saved.growth) && saved.growth > 0 ? saved.growth : 0;
					care.watered = Math.min(Date.now(), Number(saved.watered) || 0);
					care.friends = Array.isArray(saved.friends) ? saved.friends.slice(-256) : [];
					care.weeks = Number.isSafeInteger(saved.weeks) && saved.weeks > 0 ? saved.weeks : 0;
					care.week = Number(saved.week) || 0;
					care.toy = saved.toy || null;
					care.bed = saved.bed || null;
					care.supporters = Array.isArray(saved.supporters) ? saved.supporters.slice(-256).filter(function (p) { return p && Array.isArray(p.visits); }) : [];
					if (Array.isArray(saved.recent)) seen = new Map(saved.recent);
				}
			} catch (_) {}
		}
		load();
		seen.forEach(function (receipt, id) { played.set(id, [Array.isArray(receipt) ? receipt[0] : receipt, receipt[7] || 0]); });
		function save() {
			if (key) SSO.store.set(key, JSON.stringify(Object.assign({ recent: Array.from(seen) }, care)));
		}
		if (key && !SSO.store.get(key)) save();

		function mood() {
			var now = Date.now(), quiet = (now - care.visit) / care.interval;
			if (quiet >= 4) return "sleepy";
			if (quiet >= 2.5) return "bored";
			if (now - (care.meal || care.since) >= 1.4 * care.interval) return "hungry";
			return "content";
		}
		// Each set deals every item once. Its last item also differs from the first in the next set.
		function deal(index, choices, kind) {
			var n = choices.length, set = Math.floor(index / n), first = set % n;
			var items = choices.slice(first).concat(choices.slice(0, first));
			var random = SSO.seeded(room + "/" + kind + "/" + set);
			for (var i = n - 1; i > 1; i--) {
				var j = 1 + Math.floor(random() * i), swap = items[i]; items[i] = items[j]; items[j] = swap;
			}
			if (items[n - 1] === choices[(first + 1) % n]) {
				var last = items[n - 1]; items[n - 1] = items[1]; items[1] = last;
			}
			return items[index % n];
		}
		var view = { steps: -1, beds: [], guest: "", craving: "" }, lastMeal = -1, lastWeek = -1;
		function nest(days) {
			if (days < 7) return days < 3 ? -1 : 0;
			return 1 + (Math.floor(days / 7) - 1) % 5;
		}
		function garden() {
			var now = Date.now();
			view.toy = care.toy && care.toy.until > now ? care.toy : null;
			view.bed = care.bed && care.bed.until > now ? care.bed : null;
			view.supporters = care.supporters;
			view.nest = nest(care.days);
			if (view.steps !== care.growth) {
				view.steps = care.growth; view.beds = [];
				var last = Math.floor((care.growth - 1) / 3);
				for (var i = Math.max(0, last - 2); i <= last; i++) {
					view.beds[i % 3] = { flower: deal(i, [2, 3, 4, 5, 6, 7], "flowers"), stage: Math.min(3, care.growth - i * 3) };
				}
			}
			if (lastMeal !== care.meals) { lastMeal = care.meals; view.craving = deal(lastMeal, dishes, "food"); }
			if (lastWeek !== care.weeks) { lastWeek = care.weeks; view.guest = lastWeek ? deal(lastWeek - 1, guests, "visitors") : ""; }
			return view;
		}
		var routes = ["tips", "Bits", "subs", "gifts", "follows"].filter(function (_, i) { return cfg[triggers[i][0]] === "treat"; });
		var hint = routes.length ? "Feed Clover with " + routes.slice(0, 2).join(" or ") : "";
		var player = SSO.cloverMeadow(host, mood, cfg.names, garden, !cfg.wake && cfg.hints && (key || ctx.preview) ? hint : "", !!cfg.wake);

		function supporterId(data) {
			var meta = data.meta || {}, who = data.userid || meta.userId || data.username || data.chatname;
			var unnamed = /^(anonymous(?:[ _-]?(?:gifter|cheerer|donor|user))?|ananonymousgifter|someone|guest|viewer)$/i;
			if (!who || data.anonymous || data.isAnonymous || data.is_anonymous || meta.anonymous || meta.isAnonymous || meta.is_anonymous ||
				unnamed.test(String(who).trim()) || unnamed.test(String(data.chatname || "").trim())) return "";
			var random = SSO.seeded(room + "/" + data.type + "/" + String(who).trim().toLowerCase());
			return Math.floor(random() * 4294967296).toString(36) + "-" + Math.floor(random() * 4294967296).toString(36);
		}
		function rememberFeeder(token, now) {
			if (!token) return false;
			var today = new Date(now).toDateString(), known = care.friends.find(function (f) { return f[0] === token; });
			if (known) care.friends.splice(care.friends.indexOf(known), 1);
			care.friends.push([token, today]);
			if (care.friends.length > 256) care.friends.shift();
			return !!known && known[1] !== today;
		}
		function tidy(now) {
			var changed = false;
			["toy", "bed"].forEach(function (slot) {
				if (care[slot] && !(care[slot].until > now)) { care[slot] = null; changed = true; }
			});
			care.supporters = care.supporters.filter(function (p) {
				while (p.visits.length && p.visits[0] <= now - week) { p.visits.shift(); changed = true; }
				if (p.name && !(p.until > now)) { p.name = ""; changed = true; }
				if (p.visits.length || p.until > now) return true;
				changed = true; return false;
			});
			return changed;
		}
		function giveItem(slot, kind, name, now, duration, earnedByVisits) {
			var current = care[slot];
			if (current && current.until > now) {
				if (current.kind !== kind && (current.kind === "basket" || current.kind === "radish")) return "";
				if (earnedByVisits && current.kind === kind && current.giver === name && now < current.until - duration / 3) return "";
			}
			care[slot] = { kind: kind, giver: name, since: now, until: now + duration };
			return kind;
		}
		function giftLevel(price, gifts, visits) {
			if (price >= 50 || gifts >= 10) return 3;
			if (price >= 15 || gifts >= 3 || visits >= 5) return 2;
			return price >= 5 || gifts >= 1 || visits >= 3 ? 1 : 0;
		}
		function valueOfGift(data, worth) {
			var payment = data;
			if (worth.bits && !worth.label) payment = Object.assign({}, data, { hasDonation: worth.bits + " bits" });
			else if (worth.gifted && !worth.label) payment = Object.assign({}, data, { hasDonation: "", donation: "", donationAmount: "" });
			return typeof getDonationValueUSD === "function" ? getDonationValueUSD(payment) : 0;
		}
		function keepsake(action, kind, price, gifts, token, name, now, streakUpdate) {
			var visits = 0, person;
			if (token && (price > 0 || kind === "sub" || kind === "gift")) {
				var idx = care.supporters.findIndex(function (p) { return p.id === token; });
				person = idx < 0 ? { id: token, visits: [], name: "", until: 0 } : care.supporters.splice(idx, 1)[0];
				if (!streakUpdate || !person.visits.length) {
					person.visits.push(now);
					if (person.visits.length > 5) person.visits.shift();
				}
				visits = person.visits.length;
				care.supporters.push(person);
				if (care.supporters.length > 256) care.supporters.shift();
			}
			var level = giftLevel(price, gifts, visits), earnedByVisits = level > giftLevel(price, gifts, 0);
			var bed = "", toy = "";
			if (level >= 2) bed = giveItem("bed", level === 3 ? "basket" : "quilt", name, now, level === 3 ? 2 * week : week, earnedByVisits);
			if (action === "toy" || level === 1) {
				toy = giveItem("toy", level ? "radish" : "ball", name, now, level ? week : day / 4, earnedByVisits);
			}
			if (person && level) {
				person.name = name; person.until = Math.max(person.until, now + (level === 3 ? 2 * week : week));
			}
			return bed || toy ? { bed: bed, toy: toy } : null;
		}
		function credit(action, kind, price, gifts, token, name) {
			var now = Date.now();
			tidy(now);
			// Saved receipts keep their original meal, visitor and nest slots. New slots hold the item
			// granted with the event, then the highest TikTok gift tier and its upgrade for other displays.
			var receipt = [now];
			if (action === "treat") {
				// Learn the spacing of actual meals. A night between streams isn't a new feeding schedule.
				var gap = now - care.meal;
				if (care.meal && gap > 0 && gap <= 2 * 60 * minute) {
					care.interval += 0.25 * (SSO.clamp(gap, minute, 45 * minute) - care.interval);
				}
				var date = new Date(now);
				var newDay = !care.days || date.toDateString() !== new Date(care.meal).toDateString();
				care.meal = now;
				// Monday starts a new visiting week. Use civil dates so daylight-saving shifts don't split a week.
				var calendarWeek = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000 + 3) / 7);
				receipt.push(care.meals++, rememberFeeder(token, now), 0, "");
				if (!care.weeks || calendarWeek > care.week) {
					care.week = calendarWeek; receipt[4] = deal(care.weeks++, guests, "visitors");
				}
				if (!care.growth || now - care.watered >= 45 * minute || new Date(care.watered).toDateString() !== new Date(now).toDateString()) {
					care.watered = now; care.growth++;
					receipt[3] = care.growth;
				}
				if (newDay) {
					var oldNest = nest(care.days++);
					if (nest(care.days) !== oldNest) receipt[5] = nest(care.days);
				}
			}
			care.visit = now;
			var item = keepsake(action, kind, price, gifts, token, name, now);
			if (item) receipt[6] = item;
			return receipt;
		}
		var closed = false;
		function withCare(update) {
			function run() { if (!closed) { load(); update(); } }
			if (key && navigator.locks) navigator.locks.request("sso:" + key, run).catch(function (err) {
				if (err.name === "SecurityError" || err.name === "NotSupportedError") run();
				else console.warn("Clover could not share this visit", err);
			});
			else run();
		}
		function receive(data, selected) {
			if (Array.isArray(data)) { data.forEach(function (item) { receive(item); }); return; }
			if (!SSNSessionStats.isCountable(data) || data.filtered || data.private || data.delete || data.type === "captions" ||
				(!selected && data.target && data.target !== "dock" && data.target !== "null")) return;
			var nested = data.overlayNinja || data.messages || data.content;
			if (nested && typeof nested === "object") { receive(nested); return; }
			var worth = SSNSessionStats.classify(data), kind = rewardType(data, worth), action = selected || cfg[kind];
			if (!action) return;
			var meta = data.meta || {}, streak = data.type === "tiktok" && meta.tiktokGiftStreakId;
			var id = streak || meta.webhookId || meta.messageId || meta.eventId || data.mid;
			if (id == null || id === "") id = data.id;
			var identity = id == null || id === "" ? "" : JSON.stringify([data.type, data.videoid || data.sourceName || "", streak ? "streak" : "row", id]);
			var now = Date.now(), token = supporterId(data);
			var name = token && typeof data.chatname === "string" ? Array.from(data.chatname.trim()).slice(0, 28).join("") : "";
			var price = kind === "follow" ? 0 : valueOfGift(data, worth), gifts = kind === "gift" ? worth.gifted : 0;
			var level = streak ? giftLevel(price, gifts, 0) : 0, prior = played.get(identity);
			var repeat = prior && now - prior[0] < 30 * minute;
			if (identity) {
				if (repeat && level <= prior[1]) return;
				played.delete(identity); played.set(identity, [now, level]);
				if (played.size > 256) played.delete(played.keys().next().value);
			}
			// Two OBS sources can show the same bunny. Both act, but an identified gift is credited once.
			withCare(function () {
				var receipt = identity && seen.get(identity);
				var at = Array.isArray(receipt) ? receipt[0] : receipt;
				if (!receipt || now - at >= 30 * minute) {
					// A completed crowdfund can play the gift action. Its contributions already earned supporter credit.
					receipt = credit(action, kind, price, gifts, worth.event === "giftfunded" ? "" : token, name);
					if (streak) receipt[7] = level;
					if (identity) {
						seen.delete(identity); seen.set(identity, receipt);
						if (seen.size > 256) seen.delete(seen.keys().next().value);
					}
					save();
				} else if (streak && level > (receipt[7] || 0)) {
					// The updated amount is the whole streak. Upgrade the item without feeding twice.
					if (!Array.isArray(receipt)) { receipt = [at]; seen.set(identity, receipt); }
					receipt[0] = now;
					receipt[7] = level;
					receipt[8] = keepsake(action, kind, price, gifts, token, name, now, true);
					save();
				}
				if (repeat) {
					if (level === receipt[7] && receipt[8]) player.play("keepsake", name, "", false, 0, "", null, receipt[8]);
					return;
				}
				if (window.SSNSound) SSNSound.cue(receipt[6] ? "gift" : action === "treat" ? "chomp" : "hop", 1200);
				player.play(action, name, action === "treat" ? deal(receipt[1] || 0, dishes, "food") : "", receipt[2], receipt[3], receipt[4], receipt[5], receipt[6]);
			});
		}

		SSO.onCleanup(host, function () { closed = true; });
		if (cfg.wake) {
			SSO.petEvents.bind(root, cfg, ctx, function (cue) {
				if (SSO.petEvents.local(cue.kind)) player.play(cue.action, "");
				else receive(cue.data, cue.action);
			});
			if (ctx.preview) return;
		}
		if (!ctx.preview) {
			function expire() {
				if (care.toy || care.bed || care.supporters.length) withCare(function () { if (tidy(Date.now())) save(); });
			}
			expire();
			var expiryTimer = setInterval(expire, minute);
			function sync(event) { if (key && event.key === "sso:" + key) load(); }
			window.addEventListener("storage", sync);
			SSO.onCleanup(host, function () { clearInterval(expiryTimer); window.removeEventListener("storage", sync); });
			if (!cfg.wake) SSO.arcade.connectFeed(host, cfg, receive, true);
			return;
		}
		// The editor and gallery have their own clock and never join or write to the streamer's session.
		var samples = {
			donation: { hasDonation: "$5", chatname: "Fern" }, bits: { event: "cheer", chatname: "Pip" },
			sub: { event: "resub", chatname: "Juniper" }, gift: { event: "gift", chatname: "Wren" },
			follow: { event: "new_follower", chatname: "Maple" }
		};
		function sample(kind) {
			player.clear();
			if (kind === "sleepy") {
				care.visit = Date.now() - 5 * care.interval;
			} else if (kind === "hungry") {
				care.meal = Date.now() - 2 * care.interval; care.visit = Date.now();
			} else if (kind === "bloom") {
				care.growth += (2 - care.growth % 3); care.watered = 0;
				var receipt = credit("treat", "donation", 0, 0, supporterId(samples.donation), "Fern");
				player.play("treat", "Fern", "picnic", false, receipt[3]);
			} else if (kind === "guest") {
				care.weeks++; player.play("treat", "Fern", "berry", false, 0, garden().guest);
			} else if (kind === "nest") {
				care.days = 21; player.play("treat", "Pip", "greens", false, 0, "", garden().nest);
			} else if (kind === "basket" || kind === "radish") {
				var giver = kind === "basket" ? "Fern" : "Pip";
				giveItem(kind === "basket" ? "bed" : "toy", kind, giver, Date.now(), kind === "basket" ? 2 * week : week);
				player.play(kind === "basket" ? "pet" : "toy", giver, "", false, 0, "", null, kind === "basket" ? { bed: kind } : { toy: kind });
			} else if (kind === "mended") {
				care.bed = { kind: "basket", giver: "Fern", since: Date.now() - 11 * day, until: Date.now() + 3 * day };
				care.visit = Date.now() - 5 * care.interval;
			} else if (Object.prototype.hasOwnProperty.call(samples, kind)) {
				receive(samples[kind]);
			}
		}
		var order = ["donation", "gift", "bloom", "sub", "sleepy", "follow"], idx = 0, timer;
		function tour() {
			var kind = order[idx++ % order.length];
			sample(kind);
			timer = setTimeout(tour, kind === "donation" || kind === "bloom" ? 14500 : 8200);
		}
		timer = setTimeout(tour, 2300);
		function test(event) {
			if (event.source !== window.parent || !event.data || !event.data.ssoCloverSample) return;
			if (event.origin !== location.origin && !(location.protocol === "file:" && event.origin === "null")) return;
			clearTimeout(timer);
			sample(event.data.ssoCloverSample);
		}
		window.addEventListener("message", test);
		SSO.onCleanup(host, function () { clearTimeout(timer); window.removeEventListener("message", test); });
	}
	SSO.register({
		id: "clover", name: "Clover the garden bunny", category: "pets", size: [384, 256],
		description: "Feed Clover to grow wildflowers and help a robin raise her chicks. She brings daisies to returning feeders and remembers who gave her a favorite toy or a cozy bed.",
		fields: SSO.arcade.roomFields.concat(triggers.map(function (trigger) {
			return { key: trigger[0], label: trigger[1], default: trigger[2], type: "select", group: "Viewer rewards", options: rewards };
		}), [{ key: "names", label: "Show viewer names", type: "bool", default: true, group: "Viewer rewards" },
			{ key: "hints", label: "Show feeding hints", type: "bool", default: true, group: "Viewer rewards" }]),
		presets: [{ name: "Clover's meadow", values: {}, tags: ["cute", "cozy"] }],
		libs: ["shared/session-stats.js", "currency.js", "overlays/scenery/clover/animation.js?v=870deccd6e"],
		render: render
	});
})();
