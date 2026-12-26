/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Keep the scenery on screen between reactions. Only an explicitly selected viewer event needs a session.
(function () {
	"use strict";

	var events = [
		["donations", "Tips, Supers, Bits & gifts"], ["tip", "Tips"], ["superchat", "Super Chats"], ["supersticker", "Super Stickers"],
		["bits", "Bits / cheers"], ["gift", "Paid gifts"], ["sub", "New subscriptions / memberships"],
		["renew", "Renewals"], ["giftsub", "Gifted subscriptions"], ["follow", "Follows"], ["raid", "Raids"],
		["firstchat", "First chat"], ["chat", "Chat messages"], ["command", "Chat command"], ["share", "Shares"],
		["like", "Likes"], ["reaction", "Reactions"], ["reward", "Channel rewards"], ["hype", "Hype Train level"],
		["event", "Other SSN event"], ["timer", "Timer"], ["obsSourceVisibleChanged", "Source shown"],
		["obsSceneChanged", "Scene changed"], ["obsStreamingStarting", "Stream starting"], ["obsStreamingStarted", "Live"],
		["obsStreamingStopped", "Stream ended"], ["hour", "Each hour live"], ["obsRecordingStarted", "Recording started"],
		["obsRecordingStopped", "Recording stopped"], ["obsRecordingPaused", "Recording paused"],
		["obsRecordingUnpaused", "Recording resumed"], ["obsReplaybufferSaved", "Replay saved"],
		["obsVirtualcamStarted", "Virtual camera started"], ["obsVirtualcamStopped", "Virtual camera stopped"]
	];
	function money(kind) { return /^(donations|tip|superchat|supersticker|bits|gift)$/.test(kind); }
	function local(kind) { return /^(obs|timer$|hour$)/.test(kind); }
	function enabled(def, c) { return def.id !== "pixelscenes" || c.scene === "flamingo"; }
	function rules(c) {
		if (c.wake === "donations") return [{ event: "donations", min: c.wakemin, match: c.wakematch, max: c.wakemax }];
		if (c.wake !== "custom") return [];
		try {
			var list = JSON.parse(c.wakerules);
			if (Array.isArray(list)) return list.filter(function (r) {
				return r && events.some(function (ev) { return ev[0] === r.event; });
			});
		} catch (_) {}
		return [];
	}
	function needsSession(c) { return rules(c).some(function (r) { return !local(r.event) && r.action !== "off"; }); }

	function setup(id, actions, normal) {
		var d = SSO.get(id);
		if (!d) return;
		d.petActions = actions;
		var group = id === "pets" ? "Behaviour" : "Triggers";
		var fields = [
			{ key: "wake", label: normal ? "Play on" : "Wake on", type: "select", group: group, default: "",
				options: [["", normal || (id === "pets" ? "OBS and timer" : id === "clover" ? "Viewer rewards" : d.cornerPet ? "Scene changes and going live" : "Original animation")],
					["donations", "Donations only"], ["custom", "Custom"]] }
		];
		if (id !== "clover") fields.push(
			{ key: "session", label: "SSN session ID", type: "text", group: group },
			{ key: "password", label: "Session password (if set)", type: "password", group: group, show: { session: "!" }, keep: true }
		);
		fields.push(
			{ key: "wakematch", label: "Match donations of", type: "select", group: group, default: "minimum",
				options: [["minimum", "At least"], ["exact", "Exactly"]], show: { wake: "donations" } },
			{ key: "wakemin", label: "Amount (USD)", type: "number", group: group, default: 0, min: 0, step: 0.01, show: { wake: "donations" } },
			{ key: "wakemax", label: "Less than (USD, 0 = no limit)", type: "number", group: group, default: 0, min: 0, step: 0.01, show: { wake: "donations", wakematch: "minimum" } },
			{ key: "wakerules", label: "Events", type: "petRules", group: group, show: { wake: "custom" } }
		);
		var at = d.fields.findIndex(function (f) { return f.key === "sleepy" || f.key === "pose" || f.key === "session" || f.key === "pet" || normal && (f.key === "scene" || f.key === "interval" || f.key === "gap" || f.key === "every"); });
		fields.forEach(function (f) { f.keep = true; });
		d.fields.splice.apply(d.fields, [Math.max(0, at), 0].concat(fields));
	}
	setup("pets", [["party","Celebrate"],["play","Play"],["zoomies","Zoomies"],["wave","Wave"],["watch","Watch"],["nap","Nap"],["hide","Hide"]]);
	setup("owl", [["flutter","Flutter wings"],["listen","Tilt head"],["wink","Wink"],["firefly","Follow a firefly"]]);
	setup("fox", [["nuzzle","Tail hug"],["listen","Perk ears"],["paw","Wave a paw"],["leaf","Catch a leaf"]]);
	setup("ember", [["sneeze","Fire sneeze"],["stretch","Stretch wings"],["glow","Light the crystal"],["peek","Peek around"]]);
	setup("napcorner", [["lift","Look up"],["perk","Perk up"]]);
	setup("cat", [["look","Look up"],["sit","Sit up"],["peek","Peek"]]);
	setup("clover", [["treat","Feed Clover"],["toy","Play with a toy"],["pet","Head rub"],["hop","Happy hop"]]);
	setup("seasonalvisitor", [["visit","Visit"]], "Timed visits");
	setup("parade", [["walk","Walk by"]], "Regular parade");
	setup("sleighflyby", [["fly","Fly past"]], "Timer");
	setup("pixelscenes", [["drink","Go for a drink"]], "Dog's usual routine");

	function classify(data, w) {
		var e = w.event;
		if (e === "super_chat") e = "superchat";
		if (e === "super_sticker") e = "supersticker";
		if (data.membership === "gift_recipient" || /^(giftredemption|gifted_membership|membermilestone|member_milestone|giftfunded)$/.test(e) ||
			(e === "new_subscriber" && (data.isGift || w.meta.isGift))) return "";
		if (data.reward || /^(channel_points|reward)$/.test(e)) return "reward";
		if (w.follow || /^(channel_followed|follower_added)$/.test(e)) return "follow";
		if (w.raid || /^(incoming_raid|channel_raid|host|hosting|redirect)$/.test(e)) return "raid";
		if (w.gifted || /^(subscription_gifts?|giftpurchase|gift_subscription|subgift|channel_subscription_gifts?)$/.test(e)) return "giftsub";
		if (/^(resub|membershiprenewal|renewed_member|subscription_renewal)$/.test(e)) return "renew";
		if (w.subs || /^channel_subscription(_new|_start)?$/.test(e)) return "sub";
		if (w.bits || /^(bits|cheer|channel_cheer)$/.test(e)) return "bits";
		if (e === "superchat" || e === "supersticker") return e;
		if (/^(gift|gift_sent|gift_send|gift_sent_to_user|giftcontribution|gift_message|live_gift|tiktok_gift|jeweldonation)$/.test(e)) return "gift";
		if (e === "like" || e === "liked") return "like";
		if (e === "reaction") return "reaction";
		if (e === "share" || e === "shared") return "share";
		if (e === "hype_train") return "hype";
		if (/^(tip|donation|thankyou|support)$/.test(e) || !e && (w.label || Number(data.donoValue) > 0)) return "tip";
		if (!e && data.chatname && String(data.chatmessage || "").trim()) return data.firsttime ? "firstchat" : "chat";
		return e ? "event" : "";
	}

	function amountMatches(r, usd) {
		if (!(usd > 0)) return false;
		if (r.match === "exact") return r.min > 0 && Math.round(usd * 100) === Math.round(r.min * 100);
		return !(r.min > usd || r.max > 0 && usd >= r.max);
	}
	function matches(r, kind, data, usd) {
		if (r.source && String(r.source).toLowerCase().trim() !== data.type) return false;
		var filter = String(r.filter || "").toLowerCase().trim();
		if (r.event === "command") return /^(firstchat|chat)$/.test(kind) && filter && String(data.chatmessage).trim().toLowerCase() === filter;
		if (r.event === "event") return filter && !local(kind) && filter === String(data.event || "").toLowerCase();
		if (r.event === "chat") return kind === "chat" || kind === "firstchat";
		if (r.event !== kind && !(r.event === "donations" && money(kind))) return false;
		if (money(kind)) return amountMatches(r, usd);
		if (kind === "obsSceneChanged") return !filter || String(data.name || "").toLowerCase().indexOf(filter) !== -1;
		if (kind === "reward" && filter) return String(data.reward && (data.reward.title || data.reward) || "").toLowerCase() === filter;
		return true;
	}
	// Scene replay replaces the drawing, but the channel 7 subscriptions last for the life of the page.
	var relayListeners = {}, seen = new Map();
	function subscribe(root, ctx, c, list, receive) {
		list = list.filter(function (r) { return r.action !== "off"; });
		var relay = SocialStreamLocalServer.getChatRelayConfig(ctx.params);
		function wants(pattern) { return list.some(function (r) { return pattern.test(r.event); }); }
		function channel(target) {
			if (!relayListeners[target]) {
				relayListeners[target] = {};
				SSNOverlayControl.connect(ctx.params, c.session.trim(), target, function (packet) {
					if (relayListeners[target].receive && SSNOverlayControl.accept(packet, target)) relayListeners[target].receive(packet);
				}, { studioEvents: target === "alerts" });
			}
			relayListeners[target].receive = receive;
			SSO.onCleanup(root, function () { relayListeners[target].receive = null; });
		}
		var chat = wants(/^(chat|firstchat|command)$/), reactions = wants(/^(like|reaction)$/);
		var alerts = list.some(function (r) { return !local(r.event) && !/^(chat|firstchat|command|like|reaction)$/.test(r.event); });
		if (relay.enabled) {
			if (chat || alerts) SSO.arcade.connectFeed(root, c, receive, true);
			if (alerts && relay.in === 4 && window.SSNOverlayControl) channel("alerts");
			if (reactions && window.SSNOverlayControl) channel("reactions");
		} else {
			if (chat) SSO.arcade.connectFeed(root, c, function (data) { receive(data, "dock"); }, true);
			if (alerts) SSO.arcade.connectFeed(root, c, function (data) { receive(data, "alerts"); }, true, "alerts");
			if (reactions) SSO.arcade.connectFeed(root, c, function (data) { receive(data, "reactions"); }, true, "reactions");
		}
	}

	function bind(root, c, ctx, play) {
		var list = rules(c), def = SSO.get(ctx.params.get("t")), disposed = false;
		if (!def || !def.petActions || !enabled(def, c) || ctx.hosted) return;
		SSO.onCleanup(root, function () { disposed = true; });

		function react(r, data, kind, usd, upgrade) {
			if (r.action === "off" || disposed || root.style.visibility === "hidden" || root.style.opacity === "0") return;
			if (!upgrade && !ctx.preview) {
				if (r.until > Date.now()) return;
				r.until = Date.now() + (Number(r.cooldown) || 0) * 1000;
			}
			var text = String(r.text || "").replace(/\{(name|amount)\}/g, function (_, key) {
				if (key === "name") return window.SSNSessionStats && SSNSessionStats.isAnonymousSupporter(data) ? "" : data.chatname || "";
				return data.hasDonation || (usd ? "$" + usd.toFixed(2) : "");
			});
			var action = def.petActions.some(function (a) { return a[0] === r.action; }) ? r.action : def.petActions[0][0];
			play({ action: action, text: Array.from(text).slice(0, 64).join(""), target: r.target,
				seconds: SSO.clamp(Number(r.seconds) || 4, 1, 60), kind: kind, data: data });
		}
		function trigger(kind, data, usd) {
			var best, rank = -1;
			list.forEach(function (r) {
				if (!matches(r, kind, data, usd)) return;
				var score = (r.event === "command" || r.event === "event" ? 8 : r.event === kind ? 4 : 0) +
					(r.source ? 2 : 0) + (r.filter ? 1 : 0);
				if (score > rank || (score === rank && ((Number(r.min) || 0) > (Number(best.min) || 0) ||
					Number(r.min) === Number(best.min) && r.match === "exact" && best.match !== "exact"))) { rank = score; best = r; }
			});
			if (!best || best.action === "off") return;
			var meta = data.meta || {};
			var streak = data.type === "tiktok" && meta.tiktokGiftStreakId;
			var id = streak || meta.messageId || meta.webhookId || meta.eventId || data.mid || data.id;
			var upgrade = false;
			if (kind === "hype" && meta.id) id = [meta.id, meta.level];
			if (id != null && id !== "") {
				var key = JSON.stringify([data.type, data.videoid || meta.roomId || data.sourceName || "", streak ? "streak" : "row", id]);
				// A streak wakes once. Clover also uses increasing totals to upgrade a keepsake without a second meal.
				if (seen.has(key)) {
					if (!streak || def.id !== "clover" || usd <= seen.get(key)) return;
					upgrade = true;
				}
				if (!upgrade && best.until > Date.now()) return;
				seen.set(key, usd);
				if (seen.size > 4096) seen.delete(seen.keys().next().value);
			}
			react(best, data, kind, usd, upgrade);
		}
		function receive(data, feed) {
			if (Array.isArray(data)) { data.forEach(function (item) { receive(item, feed); }); return; }
			if (disposed || !SSNSessionStats.isCountable(data) || data.filtered || data.private || data.delete || data.type === "captions" ||
				(data.target && !/^(dock|null|alerts|reactions)$/.test(data.target))) return;
			var nested = data.overlayNinja || data.messages || data.content;
			if (nested && typeof nested === "object") { receive(nested, feed); return; }
			var worth = SSNSessionStats.classify(data), kind = classify(data, worth);
			if (!kind) return;
			var route = /^(firstchat|chat)$/.test(kind) ? "dock" : /^(reaction|like)$/.test(kind) ? "reactions" : "alerts";
			if (feed && route !== feed) return;
			var value = money(kind) && window.getDonationValueUSD && SSNSessionStats.supportValue(data, getDonationValueUSD, worth);
			trigger(kind, data, value ? value.usd : 0);
		}
		if (ctx.preview) {
			function sample(e) {
				if (!SSO.isPreviewMessageFrom(e, window.parent) || !e.data || !e.data.ssoPetSample) return;
				var r = list[Number(e.data.ssoPetSample) - 1];
				if (!r) return;
				var value = r.min > 0 ? Number(r.min) : 5;
				if (!r.min && r.max > 0 && r.max <= value) value = Number(r.max) / 2;
				react(r, { chatname: "Fern", hasDonation: money(r.event) ? "$" + value.toFixed(2) : "", type: "youtube" }, r.event, value);
			}
			window.addEventListener("message", sample);
			if (window.parent !== window) window.parent.postMessage({ ssoPetReady: true }, location.protocol === "file:" ? "*" : location.origin);
			SSO.onCleanup(root, function () { window.removeEventListener("message", sample); });
		} else if (c.session.trim() && needsSession(c) && SSO.arcade && window.SSNSessionStats && window.SocialStreamLocalServer) {
			subscribe(root, ctx, c, list, receive);
		}
		function on(name, fn) { SSO.onCleanup(root, SSO.obs.on(name, fn)); }
		function repeat(fn, ms) {
			var id = setInterval(fn, ms);
			SSO.onCleanup(root, function () { clearInterval(id); });
		}
		var listening = {};
		list.forEach(function (r) {
			if (!local(r.event)) return;
			if (r.event === "timer") {
				repeat(function () { react(r, {}, "timer"); }, SSO.clamp(Number(r.interval) || 60, 1, 86400) * 1000);
				return;
			}
			if (listening[r.event]) return;
			listening[r.event] = true;
			if (r.event === "hour") {
				var since = 0, hour = 0;
				function live(start) {
					since = start;
					hour = Math.floor((Date.now() - since) / 3600000);
					if (start) SSO.store.set("pets:live", String(start));
					else SSO.store.remove("pets:live");
				}
				SSO.obs.status(function (s) {
					if (!disposed && s && s.streaming) live(Number(SSO.store.get("pets:live")) || Date.now());
				});
				on("obsStreamingStarted", function () { live(Date.now()); });
				on("obsStreamingStopped", function () { live(0); });
				repeat(function () {
					var h = Math.floor((Date.now() - since) / 3600000);
					if (since && h > hour) { hour = h; trigger("hour", {}); }
				}, 10000);
			} else {
				on(r.event, function (data) {
					if (r.event === "obsSourceVisibleChanged" && !data.visible) return;
					trigger(r.event, data);
				});
			}
		});
		if (ctx.replayScene && listening.obsSceneChanged) trigger("obsSceneChanged", ctx.replayScene);
	}
	SSO.petEvents = { bind: bind, enabled: enabled, rules: rules, needsSession: needsSession,
		events: events, money: money, local: local };
})();
