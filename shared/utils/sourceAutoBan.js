/* Shared chat word matching and channel-specific moderation for authenticated connections. */
(function () {
	"use strict";
	var substitutions = { a: "a4@", e: "e3", i: "i1!", o: "o0", s: "s5$", t: "t7" };
	var wordCharacter = /[\p{L}\p{M}\p{N}_]/u;
	var SPLIT_GAP_MS = 3000;

	function normalize(text, disguised) {
		if (disguised) text = text.normalize("NFKC").replace(/[\u200b-\u200d\u2060\ufeff]/g, "");
		else text = text.normalize();
		return text.replace(/\s+/g, " ");
	}

	function matchesSpelling(parts, text, pos, whole) {
		for (var part of parts) {
			if (!/^[a-z]{3,}$/.test(part)) {
				if (!text.startsWith(part, pos)) return false;
				pos += part.length;
				continue;
			}
			var hasLetter = false;
			for (var i = 0; i < part.length; i++) {
				if (i && /[._-]/.test(text.charAt(pos))) pos++;
				var c = text[pos++];
				if (!c || !(substitutions[part[i]] || part[i]).includes(c)) return false;
				if (c === part[i]) hasLetter = true;
			}
			// A number or punctuation alone should not stand in for a word (e.g. 455 for "ass").
			if (!hasLetter) return false;
		}
		return pos === text.length || (!whole && !wordCharacter.test(String.fromCodePoint(text.codePointAt(pos))));
	}

	function compileWords(lines, disguised, preview, whole) {
		var byFirstChar = new Map(), labels = [];
		var terms = lines.split(/\r?\n/).map(function (line) {
			var term = normalize(line, disguised).trim();
			if (!term) return "";
			var label = line.trim();
			if (disguised && /[a-z]{3}/i.test(term)) {
				var parts = term.toLowerCase().match(/[a-z]+|[^a-z]+/g);
				var first = String.fromCodePoint(parts[0].codePointAt(0));
				var initials = /^[a-z]{3,}$/.test(parts[0]) ? substitutions[first] || first : first;
				for (var c of initials) {
					if (!byFirstChar.has(c)) byFirstChar.set(c, []);
					byFirstChar.get(c).push({ parts: parts, label: label });
				}
			}
			var escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			if (!preview) return escaped;
			labels.push(label);
			return "(" + escaped + ")";
		}).filter(Boolean);
		if (!terms.length) return null;
		var alternatives = "(?:" + terms.join("|") + ")";
		var literal = new RegExp(whole ? "^" + alternatives + "$" :
			"(?:^|[^\\p{L}\\p{M}\\p{N}_])" + alternatives + "(?=$|[^\\p{L}\\p{M}\\p{N}_])", "iu");
		return function (text) {
			text = normalize(text, disguised);
			if (preview) {
				var hit = literal.exec(text);
				if (hit) return labels[hit.slice(1).findIndex(Boolean)];
			} else if (literal.test(text)) return true;
			if (!byFirstChar.size) return false;
			text = text.toLowerCase();
			var pos = 0, boundary = true;
			for (var c of text) {
				if (boundary && byFirstChar.has(c)) {
					for (var rule of byFirstChar.get(c)) {
						if (matchesSpelling(rule.parts, text, pos, whole)) return rule.label;
					}
				}
				if (whole) break;
				boundary = !wordCharacter.test(c);
				pos += c.length;
			}
			return false;
		};
	}

	function trackSplitWords(lines, disguised, holdMessages) {
		var match = compileWords(lines, disguised, !holdMessages, true);
		var runs = new Map(), seen = new Map(), generation = 0;
		var initials = new Set();
		if (holdMessages) {
			for (var line of lines.split(/\r?\n/)) {
				var first = Array.from(normalize(line, disguised).trim().toLowerCase())[0];
				if (first) for (var initial of (disguised && substitutions[first]) || first) initials.add(initial);
			}
		}
		function remember(id, entry) {
			var now = Date.now();
			for (var pair of seen) {
				if (seen.size < 4096 && now - pair[1].time < 120000) break;
				seen.delete(pair[0]);
			}
			entry.time = now;
			seen.set(id, entry);
		}
		function finish(sender, evaluate) {
			var run = runs.get(sender);
			if (!run) return;
			clearTimeout(run.timer);
			runs.delete(sender);
			var onMatch = run.onMatch, version = generation;
			run.onMatch = null;
			run.scope = null;
			var hit = evaluate && run.count > 1 && run.text && match && match(run.text);
			if (run.resolve) run.resolve(!!hit);
			if (hit && onMatch) onMatch(hit, function () { return generation === version && !!run.text; });
		}
		function forget(id) {
			if (id == null) {
				generation++;
				runs.forEach(function (_, sender) { finish(sender, false); });
			} else {
				id = String(id);
				var entry = seen.get(id);
				if (entry && entry.run) entry.run.text = "";
				if (!entry) remember(id, {});
			}
		}
		function ignoreSender(sender) {
			var run = runs.get(String(sender));
			if (run) run.text = "";
		}
		function push(sender, id, text, sent, scope, polled, onMatch) {
			var part = normalize(text, disguised).trim();
			if (!/^[\p{L}\p{M}\p{N}@!$]{1,3}$/u.test(part)) part = "";
			id = String(id);
			var previous = seen.get(id);
			if (previous) {
				if (previous.sender !== sender || previous.part !== part) forget(id);
				return previous.run && previous.run.decision;
			}
			var run = runs.get(sender);
			if (run && (run.scope !== scope || sent - run.last > SPLIT_GAP_MS)) {
				finish(sender, run.scope === scope);
				run = null;
			}
			var entry = { sender: sender, part: part };
			remember(id, entry);
			if (run && sent < run.last) { run.text = ""; return; }
			if (!part) {
				finish(sender, true);
				// Release the earlier fragments before the message that ended their run.
				return run && run.decision && run.decision.then(function () { return false; });
			}
			if (!run) {
				if (runs.size >= 512) return;
				run = { text: "", count: 0, first: sent, scope: scope };
				if (holdMessages && initials.has(Array.from(part.toLowerCase())[0])) {
					run.decision = new Promise(function (resolve) { run.resolve = resolve; });
				}
				runs.set(sender, run);
			}
			// Keep an overlong or retracted run invalid until the sender pauses.
			if ((!run.count || run.text) && run.count < 16 && sent - run.first <= 15000) run.text += part;
			else {
				run.text = "";
				if (run.resolve) run.resolve(false);
			}
			run.count++;
			run.last = sent;
			run.polled = polled;
			run.onMatch = onMatch;
			entry.run = run;
			clearTimeout(run.timer);
			// Polling can deliver a continuation in the next batch. Only a completed poll
			// can establish silence there. Drop abandoned polling runs without acting.
			run.timer = setTimeout(function () { finish(sender, !polled); }, polled ? 120000 : SPLIT_GAP_MS);
			return run.decision;
		}
		function pollComplete(through, scope) {
			runs.forEach(function (run, sender) {
				if (run.polled && run.scope === scope && through - run.last > SPLIT_GAP_MS) finish(sender, true);
			});
		}
		return { push: push, forget: forget, ignoreSender: ignoreSender, pollComplete: pollComplete };
	}

	window.SSNWordFilter = { compile: compileWords, trackSplitWords: trackSplitWords };

	// Manual controls work independently of Dock sync and the automatic word list.
	window.bindSourceModeration = function (getContext, moderate) {
		const panel = document.getElementById("manual-moderation");
		if (!panel) return;
		const name = panel.querySelector("#mod-username");
		const time = panel.querySelector('input[type="number"]');
		const reason = panel.querySelector("#mod-reason");
		const status = panel.querySelector("#mod-status");
		const fields = panel.querySelectorAll("input,button");
		let context, busy = false;
		function refresh() {
			const next = getContext();
			if (next !== context) {
				name.value = status.textContent = "";
				if (reason) reason.value = "";
				context = next;
			}
			panel.hidden = !context;
		}
		panel.addEventListener("click", async function (event) {
			const button = event.target.closest("button");
			if (!button || busy || panel.hidden) return;
			const action = button.id.slice(4);
			if (!["ban", "timeout", "unban"].includes(action)) return;
			refresh();
			if (!context || !name.reportValidity()) return;
			// A missing duration would turn a timeout into a permanent ban.
			if (action === "timeout" && !time.reportValidity()) return;
			const selected = context;
			busy = true;
			fields.forEach(field => { field.disabled = true; });
			status.textContent = "Checking account...";
			try {
				const result = await moderate(action, name.value.trim(), time.valueAsNumber, reason ? reason.value.trim() : "");
				if (selected === getContext()) status.textContent = result;
			} catch (_) {
				status.textContent = "Action not confirmed. Check the channel before retrying.";
			} finally {
				busy = false;
				fields.forEach(field => { field.disabled = false; });
				refresh();
			}
		});
		refresh();
		return refresh;
	};

	window.createSourceAutoBan = function (platform, getChannel, log) {
		var channel = "", key = "", policy = {}, matcher = null, opened = Date.now();
		var toggle, words, spellings, split, sample, result, saved, tracker;
		var recentMessages = new Map();
		var service = { kick: "Kick", twitch: "Twitch", youtube: "YouTube" }[platform];
		var confirmations = new Map();

		// The API response and the chat event can arrive in either order. Pair them
		// only in the pop-out feed. Neither one controls message delivery or retries.
		function report(action, userId, name, duration, fromChat) {
			var target = name || userId || "a viewer";
			var now = Date.now();
			if (userId) {
				var key = JSON.stringify([channel, String(userId), action === "ban", Number(duration) || 0]);
				var previous = confirmations.get(key);
				if (previous && previous.fromChat !== !!fromChat && now - previous.time < 10000) {
					confirmations.delete(key);
					return;
				}
				if (confirmations.size >= 100) confirmations.delete(confirmations.keys().next().value);
				confirmations.set(key, { time: now, fromChat: !!fromChat });
			}
			var length = duration ? " for " + duration + "s" : "";
			log(service + (action === "ban" ? " banned " + target : " timed out " + target + length) + ".");
		}

		function syncEnabled(action) {
			var input = document.getElementById(action === "ban" ? "sync-block-users" : "sync-timeout-users");
			return !!(input && input.checked);
		}

		// Both the channel word list and synced rules can match the same message in multiple source windows.
		async function reserve(origin, id, sender, action, duration, valid) {
			var ruleKey = "ssn:autoBan:" + platform + ":" + origin;
			return navigator.locks.request(ruleKey, function () {
				if (!valid()) return false;
				var receiptKey = ruleKey + ":attempts", now = Date.now();
				var recent = JSON.parse(localStorage.getItem(receiptKey) || "[]").filter(function (row) { return row.until > now; });
				var previous = recent.find(function (row) {
					return (row.id === id || row.sender === sender) && ((row.action || "ban") === "ban" || (action === "mute" && row.duration === duration));
				});
				if (previous) {
					if (platform === "kick" && previous.id !== id && action === "ban") {
						log("Kick ban skipped for " + sender + ". A recent ban attempt is still on record.", "warning");
					}
					return false;
				}
				var attempt = { id: id, sender: sender, action: action, duration: duration, until: now + (action === "mute" ? Math.min(125000, duration * 1000) : 125000) };
				recent.push(attempt);
				localStorage.setItem(receiptKey, JSON.stringify(recent));
				return attempt;
			});
		}

		// A failed Kick room lookup precedes the ban request. Keep the message ID
		// reserved across tabs, but allow a new message from the same sender.
		async function releaseUnsentBan(origin, attempt) {
			var ruleKey = "ssn:autoBan:" + platform + ":" + origin;
			await navigator.locks.request(ruleKey, function () {
				var receiptKey = ruleKey + ":attempts";
				var recent = JSON.parse(localStorage.getItem(receiptKey) || "[]");
				var row = recent.find(function (item) {
					return item.action === "ban" && item.id === attempt.id && item.sender === attempt.sender && item.until === attempt.until;
				});
				if (!row) return;
				delete row.sender;
				localStorage.setItem(receiptKey, JSON.stringify(recent));
			});
		}

		async function moderate(payload) {
			var action = payload.action, duration = Number(payload.duration);
			if (action !== "ban" && action !== "mute") return { ok: false, message: "Unknown moderation action." };
			if (!syncEnabled(action)) return { ok: false, message: "Moderation sync is off for this source." };
			if (action === "mute" && (!Number.isInteger(duration) || duration < 1 || duration > 1209600)) return { ok: false, message: "Invalid mute duration." };
			if (action === "mute" && platform === "kick" && (duration % 60 || duration > 604800)) return { ok: false, message: "Kick accepts whole minutes from 1 minute to 7 days." };
			var id = String(payload.messageId || ""), entry = recentMessages.get(id);
			if (!entry || String(payload.userid || payload.username || "").toLowerCase() !== entry.sender.toLowerCase()) {
				return { ok: false, message: "Could not verify this sender in the connected chat." };
			}
			function valid() {
				return recentMessages.get(id) === entry && String(getChannel() || "") === entry.origin &&
					Date.now() - entry.sent < 120000 && syncEnabled(action);
			}
			try {
				if (!valid()) return { ok: false, message: "The message expired or the channel changed." };
				var attempt = await reserve(entry.origin, id, entry.sender, action, duration, valid);
				if (!attempt || !valid()) {
					return { ok: false, message: "Action already requested or no longer active." };
				}
				var ok = await entry.ban(valid, action === "mute" ? duration : 0);
				if (platform === "kick" && ok && ok.message) {
					if (action === "ban" && ok.roomUnverified) await releaseUnsentBan(entry.origin, attempt);
					log(ok.message, "warning");
					return { ok: false, message: ok.message };
				}
				if (ok === true) {
					if (service) report(action, entry.sender, entry.name, action === "mute" ? duration : 0);
					else log((action === "mute" ? "Muted " : "Banned ") + entry.sender + " from SSN.");
					return { ok: true };
				}
				log("Moderation not confirmed for " + entry.sender + ". Check the channel's moderation log.");
				return { ok: false, message: "The platform did not confirm the moderation action." };
			} catch (_) {
				log("Moderation not confirmed for " + (entry.name || entry.sender) + ". Check the channel before retrying.");
				return { ok: false, unconfirmed: true, message: "No moderation confirmation received. Check the channel." };
			}
		}
		function updatePreview() {
			if (!sample || !result) return;
			result.textContent = "";
			if (!sample.value || !channel) return;
			var disguised = !!(spellings && spellings.checked);
			var preview = compileWords(words.value, disguised, true);
			var hit = false;
			var messages = sample.value.split(/\r?\n/);
			var testRun = split && split.checked && messages.length > 1 && trackSplitWords(words.value, disguised);
			messages.forEach(function (message, index) {
				if (!hit && preview) hit = preview(message);
				if (testRun) testRun.push("preview", index, message, index, null, true, function (word) { if (!hit) hit = word; });
			});
			if (testRun) testRun.pollComplete(Infinity, null);
			result.textContent = hit ? 'Matches "' + hit + '"' : "No match";
		}
		function load() {
			if (tracker) tracker.forget();
			tracker = null;
			policy = {};
			matcher = null;
			try {
				saved = channel && localStorage.getItem(key);
				policy = JSON.parse(saved || "{}") || {};
				if (toggle && policy.enabled === true && typeof policy.words === "string" &&
					Number.isFinite(policy.since) && policy.since > 0 && navigator.locks) {
					matcher = compileWords(policy.words, policy.disguised === true);
					if (matcher && policy.split === true) tracker = trackSplitWords(policy.words, policy.disguised === true);
				}
			} catch (_) { matcher = null; }
			if (toggle) {
				toggle.checked = !!matcher;
				toggle.disabled = !channel;
				words.disabled = !channel;
				words.readOnly = !!matcher;
				words.title = matcher ? "Turn off auto-ban to edit the words." : "";
				words.setCustomValidity("");
				words.value = typeof policy.words === "string" ? policy.words : "";
				if (spellings) {
					spellings.checked = policy.disguised === true;
					spellings.disabled = !channel || !!matcher;
				}
				if (sample) sample.disabled = !channel;
				if (split) {
					split.checked = policy.split === true;
					split.disabled = !channel || !!matcher;
				}
				updatePreview();
			}
		}
		function refresh() {
			var next = String(getChannel() || "");
			if (next === channel) return;
			channel = next;
			recentMessages.clear();
			confirmations.clear();
			key = "ssn:autoBan:" + platform + ":" + channel;
			if (sample) sample.value = "";
			load();
		}
		function bind() {
			toggle = document.getElementById("auto-ban-sender");
			words = document.getElementById("auto-ban-words");
			if (!toggle || !words) { toggle = null; return; }
			spellings = document.getElementById("auto-ban-spellings");
			split = document.getElementById("auto-ban-split");
			sample = document.getElementById("auto-ban-test");
			result = document.getElementById("auto-ban-result");
			refresh();
			load();
			toggle.addEventListener("change", function () {
				if (!channel || String(getChannel() || "") !== channel) { refresh(); return; }
				var disguised = !!(spellings && spellings.checked);
				if (toggle.checked && (!compileWords(words.value, disguised) || !navigator.locks)) {
					toggle.checked = false;
					words.setCustomValidity(navigator.locks ? "Enter at least one ban word." : "Secure browser storage is required for auto-ban.");
					words.reportValidity();
					return;
				}
				try {
					localStorage.setItem(key, JSON.stringify({ enabled: toggle.checked, words: words.value.trim(), disguised: disguised, split: !!(split && split.checked), since: Date.now() }));
				} catch (_) { log("Could not save the auto-ban setting."); }
				load();
			});
			words.addEventListener("input", function () { words.setCustomValidity(""); updatePreview(); });
			if (spellings) spellings.addEventListener("change", function () { words.setCustomValidity(""); updatePreview(); });
			if (sample) sample.addEventListener("input", updatePreview);
			if (split) split.addEventListener("change", updatePreview);
			window.addEventListener("storage", function (event) {
				if (event.key === key || event.key === null) load();
			});
		}
		if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind, { once: true });
		else bind();

		// Reserve before sending, including across two tabs watching the same channel.
		// Keep uncertain attempts until the originating message is too old to act on.
		async function check(origin, id, sender, text, sent, ban, scope, polled, name) {
			if (channel !== String(origin) || !id || !sender || typeof text !== "string" || !Number.isFinite(sent)) return;
			id = String(id);
			sender = String(sender);
			var now = Date.now();
			if ((syncEnabled("ban") || syncEnabled("mute")) && sent >= opened && sent <= now + 5000 && now - sent < 120000 && !recentMessages.has(id)) {
				if (recentMessages.size >= 4096) recentMessages.delete(recentMessages.keys().next().value);
				recentMessages.set(id, { origin: String(origin), sender: sender, name: name, sent: sent, ban: ban });
			}
			if (!matcher) return;
			var rule = policy, ruleKey = key, ruleValue = saved;
			function currentMessage() {
				var now = Date.now();
				return sent >= Math.max(opened, rule.since) && sent <= now + 5000 && now - sent < 120000;
			}
			function stillEnabled() {
				return policy === rule && String(getChannel() || "") === String(origin) && currentMessage() && localStorage.getItem(ruleKey) === ruleValue;
			}
			async function banSender(valid) {
				function allowed() { return stillEnabled() && (!valid || valid()); }
				try {
					if (!allowed()) {
						if (platform === "kick" && !currentMessage()) {
							log("Kick auto-ban skipped for " + (name || sender) + ". Check the message time and system clock.", "warning");
						}
						return;
					}
					var reserved = await reserve(origin, id, sender, "ban", 0, allowed);
					if (!reserved || !allowed()) return;
					var ok = await ban(allowed);
					if (platform === "kick" && ok && ok.message) {
						if (ok.roomUnverified) await releaseUnsentBan(origin, reserved);
						log(ok.message, "warning");
					} else if (ok === true && service) report("ban", sender, name);
					else if (ok === true) log("Auto-ban confirmed for " + sender + ".");
					else if (ok === false) log("Auto-ban was not confirmed for " + (name || sender) + ". Check this channel's moderation log and permissions.");
				} catch (_) { log("Auto-ban was not confirmed for " + (name || sender) + ". Check this channel's moderation log."); }
			}
			try {
				if (tracker && stillEnabled()) {
					tracker.push(sender, id, text, sent, scope, polled, function (_, valid) { banSender(valid); });
				}
				if (matcher(text)) return banSender();
			} catch (_) { log("Could not check the auto-ban words."); }
		}
		return {
			report: report,
			matches: function (text) { return !!matcher && typeof text === "string" && !!matcher(text); },
			refresh: refresh, check: check, moderate: moderate, get enabled() { return !!matcher || syncEnabled("ban") || syncEnabled("mute"); },
			forgetSplit: function (id) { if (id == null) recentMessages.clear(); else recentMessages.delete(String(id)); if (tracker) tracker.forget(id); },
			ignoreSplitSender: function (sender) { if (tracker) tracker.ignoreSender(sender); },
			pollComplete: function (through, scope) { if (tracker) tracker.pollComplete(through, scope); }
		};
	};
})();
