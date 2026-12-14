/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* One input per display, never add a room total to its taps. */
(function () {
	"use strict";
	var scenes = SSO.heartScenes = {};
	var relayReceiver, relayStarted = false;
	var lifetime = 14 * 3600000;

	function feed(host, cfg, ctx, target, receive) {
		if (target === "dock") {
			SSO.arcade.connectFeed(host, cfg, receive, true);
		} else if (SocialStreamLocalServer.getChatRelayConfig(ctx.params).enabled) {
			// The overlay control socket lasts for the page. OBS scene replay replaces just the painter and scorer.
			relayReceiver = receive;
			if (!relayStarted) {
				relayStarted = true;
				SSNOverlayControl.connect(ctx.params, cfg.session.trim(), target, function (packet) {
					if (relayReceiver) relayReceiver(packet);
				});
			}
			SSO.onCleanup(host, function () { relayReceiver = null; });
		} else {
			SSO.arcade.connectFeed(host, cfg, receive, true, target);
		}
	}

	function positiveReaction(meta, data) {
		var type = String(meta.reactionType || (data.textonly ? data.chatmessage : "") || "").trim();
		return /^(?:like[ds]?|love|(?:red[ _-]?)?heart|thumbs?[ _-]?up|[♥❤💕💗💖💜💙💚🧡💛🩷]|👍[🏻-🏿]?)\uFE0F?$/iu.test(type);
	}
	function normalized(value) {
		return String(value || "").trim().toLowerCase().replace(/[\uFE0E\uFE0F]/g, "");
	}
	function matchesPlatform(filter, type) {
		return filter === "all" || filter === type || (filter === "youtube" && type === "youtubeshorts");
	}
	function matches(cfg, data, meta) {
		var like = data.event !== "reaction";
		if (!cfg.count || cfg.count === "likes") return like || positiveReaction(meta, data);
		if (cfg.count === "reactions") return true;
		var type = normalized(meta.reactionType || (!like && data.textonly ? data.chatmessage : ""));
		switch (cfg.count) {
			case "likesOnly": return like && !type || /^like[ds]?$/.test(type);
			case "hearts": return /^(?:love|(?:red[ _-]?)?heart|[♥❤💕💗💖💜💙💚🧡💛🩷🖤🩵🩶🤍🤎💓💞💘💝💟❣]|❤‍🔥|❤‍🩹)$/u.test(type);
			case "thumbs": return /^(?:thumbs?[ _-]?up|👍[🏻-🏿]?)$/u.test(type);
			case "stars": return /^(?:stars?|glowing[ _-]?star|[★⭐🌟])$/u.test(type);
			case "specific": return !!type && type === normalized(cfg.match);
		}
		return false;
	}
	function text(value) {
		return Array.from(String(value || "").trim()).slice(0, 60).join("");
	}
	function initial(start) {
		return { total: start, high: {}, players: new Map(), streak: 0, end: 0, result: "", until: 0 };
	}
	function recover(key, start) {
		if (key) try {
			var saved = JSON.parse(SSO.store.get(key));
			if (saved && saved.at > Date.now() - lifetime && Number.isSafeInteger(saved.total)) {
				saved.players = new Map(saved.players);
				return saved;
			}
		} catch (_) {}
		return initial(start);
	}

	SSO.heartDisplay = function (root, cfg, ctx, id) {
		var board = id === "heartleague", game = id === "honeyjar";
		var named = SSO.get(id).namedLikes;
		var support = cfg.count === "support", totals = cfg.count === "youtube" || cfg.count === "tiktok";
		var community = cfg.count === "follows" || cfg.count === "subs";
		var target = support || community ? "dock" : totals ? "hype" : "reactions";
		var room = cfg.session.trim(), goal = Math.round(cfg.goal || 1);
		if (id === "prizeladder") {
			var steps = SSO.prizeSteps(cfg.steps);
			if (!steps.length) return;
			goal = steps[steps.length - 1].n;
		}
		var absolute = totals && cfg.firstTotal;
		var start = absolute ? 0 : Math.min(goal, Math.round(cfg.startAt || 0));
		var roundGoal = (game || id === "crittercup" || id === "dragonhatch" || id === "orbitrush" || id === "daredrop" || id === "snackstack" || id === "luckylines") && goal;
		var identity = [id, room, cfg.run, cfg.count, target === "reactions" && cfg.source, roundGoal, cfg.seconds];
		if (cfg.count === "specific") identity.push(normalized(cfg.match));
		if (community) identity.push(cfg.activitySource);
		if (cfg.startAt != null) identity.push(start, !!absolute, goal);
		var key = !ctx.preview && cfg.save && room && "heart:" + JSON.stringify(identity);
		var state = recover(key, start), seen = new Set(state.ids || []), saveTimer, drawTimer, pending = 0;
		var host = document.createElement("div");
		host.style.cssText = "position:absolute;top:0;left:0;width:100%;height:100%;overflow:hidden;pointer-events:none";
		root.appendChild(host);
		var scene = scenes[id](host, cfg, goal, steps);
		var singleGoal = !board && !game && !scene.continuous;
		function save() {
			if (!saveTimer) return;
			clearTimeout(saveTimer);
			saveTimer = null;
			SSO.store.set(key, JSON.stringify(Object.assign({}, state, {
				at: Date.now(), players: Array.from(state.players), ids: Array.from(seen).slice(support ? -4096 : -256)
			})));
		}
		function changed(amount) {
			if (key && !saveTimer) saveTimer = setTimeout(save, 750);
			pending += amount || 0;
			if (!drawTimer) drawTimer = requestAnimationFrame(function () {
				drawTimer = null;
				scene.update(state, pending);
				// One-shot goals celebrate only on the live transition, never on a restored display.
				if (singleGoal && pending && state.total >= goal && id !== "prizeladder" && window.SSNSound) SSNSound.cue();
				pending = 0;
			});
		}
		function finish(won) {
			if (won && window.SSNSound) SSNSound.cue(null, 3000);
			// Keep the finished jar on screen while the next taps accumulate. Never spend round time on the celebration.
			state.streak = won ? state.streak + Math.floor(state.total / goal) : 0;
			state.finished = won ? goal : state.total;
			state.total = won ? state.total % goal : 0;
			state.result = won ? "win" : "timeout";
			state.until = Date.now() + 3000;
			state.end = state.total ? state.until + cfg.seconds * 1000 : 0;
			changed();
		}
		function checkClock() {
			if (state.end && Date.now() >= state.end) finish(false);
			if (state.until && Date.now() >= state.until) {
				state.result = "";
				state.until = 0;
				changed();
			}
		}
		function score(amount, player) {
			if (amount <= 0 || singleGoal && state.total >= goal) return;
			if (singleGoal) amount = Math.min(amount, goal - state.total);
			if (scene.tap) scene.tap(state, player, amount);
			if (game) {
				checkClock();
				if (!state.end) state.end = Math.max(Date.now(), state.until) + cfg.seconds * 1000;
			}
			state.total += amount;
			if (game && state.total >= goal) finish(true);
			if (singleGoal && state.total >= goal) state.total = goal;
			changed(amount);
		}
		function counter(type, raw) {
			if (!matchesPlatform(cfg.count, type)) return;
			if (typeof raw !== "number" && !(typeof raw === "string" && /^\d+$/.test(raw))) return;
			var value = Number(raw), old = state.high[type];
			if (!Number.isSafeInteger(value) || value < 0 || old >= value) return;
			// A repeated snapshot, a dip and a recovery must not earn the same hearts again.
			state.high[type] = value;
			if (absolute) score(value - state.total);
			else if (old == null) changed();
			else score(value - old);
		}
		function duplicate(data, meta) {
			var batch = support && meta.tiktokGiftStreakId || meta.messageId || meta.likeBatchId || meta.webhookId ||
				meta.eventId || data.mid || data.msgId;
			// Numeric row IDs start over when the SSN host restarts. Prefer the delivery ID for those rows.
			if (!batch) batch = typeof data.id === "string" && data.id || (data.ssnControl && data.ssnControl.id) ||
				(data.id && [data.id, data.timestamp || ""]);
			if (!batch) return false;
			var token = JSON.stringify([data.type, meta.roomId || data.videoid || data.sourceName || "", batch]);
			if (seen.has(token)) return true;
			seen.add(token);
			if (seen.size > 8192) seen.delete(seen.values().next().value);
			return false;
		}
		function receive(data) {
			if (singleGoal && state.total >= goal) return;
			if (Array.isArray(data)) { data.forEach(receive); return; }
			if (!SSNSessionStats.isCountable(data) || data.filtered || data.private || data.delete || data.type === "captions" ||
				(data.target && data.target !== "null" && data.target !== target)) return;
			if (support || community) {
				var nested = data.overlayNinja || data.messages || data.content;
				if (nested && typeof nested === "object") { receive(nested); return; }
				if (community) {
					if (!matchesPlatform(cfg.activitySource, data.type)) return;
					var activity = SSNSessionStats.classify(data);
					if (!(cfg.count === "follows" ? activity.follow : activity.subs) || duplicate(data, data.meta || {})) return;
					var display = text(data.chatname) || text(data.username);
					var letters = Array.from(display);
					score(1, { name: letters.length > 23 ? letters.slice(0, 22).join("") + "..." : display });
					return;
				}
				if (SSNSessionStats.supportValue(data, getDonationValueUSD) && !duplicate(data, data.meta || {})) score(1);
				return;
			}
			if (!SSNOverlayControl.accept(data, target)) return;
			if (totals) {
				if (data.event === "likes_update") counter(data.type, data.meta);
				var likes = data.hype && data.hype.likes;
				if (likes) Object.keys(likes).forEach(function (type) { counter(type, likes[type]); });
				return;
			}
			var meta = data.meta || {}, type = data.type, event = data.event;
			if (type === "instagram" || meta.source === "popup_test") return;
			if (!matchesPlatform(cfg.source, type)) return;
			if (!matches(cfg, data, meta)) return;
			var amount = 1, player;
			if (event === "reaction") {
				// Display names on visual reactions can be the platform itself, e.g. "YouTube Live".
				if (named) return;
			} else if (event === "liked" || event === "like") {
				if (meta.likeCount != null) {
					if (!Number.isSafeInteger(meta.likeCount) || meta.likeCount <= 0) return;
					amount = meta.likeCount;
				}
				if (named) {
					var name = text(data.chatname) || text(data.username);
					if (!name || SSNSessionStats.isAnonymousSupporter(data)) return;
					var who = text(data.userid || meta.userId) || text(data.username);
					if (type === "tiktok" && !who && name === "System") return;
					player = { key: JSON.stringify([type, who || name]), name: name, type: type };
				}
			} else return;
			if (!duplicate(data, meta)) score(amount, player);
		}
		if (game) {
			checkClock();
			var timer = setInterval(checkClock, 150);
			SSO.onCleanup(host, function () { clearInterval(timer); });
		}
		window.addEventListener("pagehide", save);
		SSO.onCleanup(host, function () {
			save();
			window.removeEventListener("pagehide", save);
			cancelAnimationFrame(drawTimer);
		});
		if (!ctx.preview) {
			scene.update(state, 0);
			if (room) feed(host, cfg, ctx, target, receive);
			return;
		}

		// Only the editor and gallery get a sample audience. No live subscription or writes to the display's score.
		var names = ["Juniper", "Mochi", "Orbit", "Robin", "Luna", "Ember", "Kai", "Peach", "Sunny", "Clover"];
		var serial = 0, turn = 0, demo;
		function sample(n, index) {
			if (n < 1) return;
			var type = cfg.source === "all" ? "tiktok" : cfg.source;
			if (totals) {
				if (state.high[cfg.count] == null) counter(cfg.count, absolute ? 0 : 5000);
				receive({ event: "likes_update", type: cfg.count, meta: state.high[cfg.count] + n });
			} else if (community) {
				var name = names[index || 0];
				if (n > 1) score(n, { name: name });
				else receive({ type: cfg.activitySource === "all" ? "twitch" : cfg.activitySource, id: ++serial, chatname: name,
					event: cfg.count === "follows" ? "new_follower" : "new_subscriber" });
			} else if (support) {
				// A large simulated crowd can finish even a million-gift preview in one frame.
				if (n > 1) score(n);
				else receive({ type: "youtube", id: ++serial, hasDonation: "$5", donoValue: 5 });
			} else if (cfg.count && cfg.count !== "likes" && cfg.count !== "likesOnly") {
				var reaction = { hearts: "heart", thumbs: "👍", stars: "⭐", specific: cfg.match, reactions: "clap" }[cfg.count];
				if (n > 1 && normalized(reaction)) score(n);
				else receive({ type: type, id: ++serial, event: "reaction", meta: { reactionType: reaction } });
			} else {
				receive({ type: type, event: "liked", chatname: names[index || 0], meta: { messageId: ++serial, likeCount: n } });
			}
		}
		function reset() {
			state = initial(start);
			seen.clear();
			pending = 0;
			scene.update(state, 0);
		}
		if (scene.preview) scene.preview("init", state, sample);
		else if (board) [1280, 965, 720, 570, 420, 386, 282, 197, 150, 84].forEach(sample);
		else if (goal > start + 1) sample(Math.max(1, Math.floor((goal - start) * (id === "crystalbreak" ? 0.22 : 0.52))));
		pending = 0;
		scene.update(state, 0);
		function test(e) {
			if (!SSO.isPreviewMessageFrom(e, window.parent) || !e.data || !e.data.ssoHeartSample) return;
			clearInterval(demo);
			var mode = e.data.ssoHeartSample;
			if (mode === "reset") reset();
			else if (scene.preview) scene.preview(mode, state, sample);
			else if (mode === "timeout" && game) finish(false);
			else if (mode === "finish") sample(board ? state.total + 1 : scene.continuous ? goal - state.total % goal : Math.max(1, goal - state.total), 1 + turn++ % 4);
			else if (mode === "burst") sample(board ? 350 : Math.max(1, Math.ceil(goal / 8)), 1 + turn++ % 4);
			else if (mode === "test") sample(1, 0);
		}
		if (ctx.params.get("preview") === "gallery") {
			demo = setInterval(function () {
				if (singleGoal && state.total >= goal) { reset(); return; }
				if (scene.preview) scene.preview("burst", state, sample);
				else sample(board ? 187 : Math.ceil(goal / 10), turn++ % 5);
			}, 2200);
		}
		window.addEventListener("message", test);
		SSO.onCleanup(host, function () { clearInterval(demo); window.removeEventListener("message", test); });
	};
})();
