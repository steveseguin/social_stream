/* Channel-specific moderation for authenticated chat connections. */
(function () {
	"use strict";
	window.createSourceAutoBan = function (platform, getChannel, log) {
		var channel = "", key = "", policy = {}, matcher = null, opened = Date.now();
		var toggle, words, saved;
		function load() {
			policy = {};
			matcher = null;
			try {
				saved = channel && localStorage.getItem(key);
				policy = JSON.parse(saved || "{}") || {};
				if (toggle && policy.enabled === true && typeof policy.words === "string" &&
					Number.isFinite(policy.since) && policy.since > 0 && navigator.locks) {
					var terms = policy.words.normalize().split(/\r?\n/).map(function (term) {
						return term.trim().replace(/\s+/g, " ").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
					}).filter(Boolean);
					if (terms.length) matcher = new RegExp("(?:^|[^\\p{L}\\p{M}\\p{N}_])(?:" + terms.join("|") + ")(?=$|[^\\p{L}\\p{M}\\p{N}_])", "iu");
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
			}
		}
		function refresh() {
			var next = String(getChannel() || "");
			if (next === channel) return;
			channel = next;
			key = "ssn:autoBan:" + platform + ":" + channel;
			load();
		}
		function bind() {
			toggle = document.getElementById("auto-ban-sender");
			words = document.getElementById("auto-ban-words");
			if (!toggle || !words) { toggle = null; return; }
			refresh();
			load();
			toggle.addEventListener("change", function () {
				if (!channel || String(getChannel() || "") !== channel) { refresh(); return; }
				if (toggle.checked && (!words.value.trim() || !navigator.locks)) {
					toggle.checked = false;
					words.setCustomValidity(words.value.trim() ? "Secure browser storage is required for auto-ban." : "Enter at least one ban word.");
					words.reportValidity();
					return;
				}
				try {
					localStorage.setItem(key, JSON.stringify({ enabled: toggle.checked, words: words.value.trim(), since: Date.now() }));
				} catch (_) { log("Could not save the auto-ban setting."); }
				load();
			});
			words.addEventListener("input", function () { words.setCustomValidity(""); });
			window.addEventListener("storage", function (event) {
				if (event.key === key || event.key === null) load();
			});
		}
		if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind, { once: true });
		else bind();

		// Reserve before sending, including across two tabs watching the same channel.
		// Keep uncertain attempts until the originating message is too old to act on.
		async function check(origin, id, sender, text, sent, ban) {
			if (!matcher || channel !== String(origin) || !id || !sender || typeof text !== "string" || !Number.isFinite(sent)) return;
			var rule = policy, ruleKey = key, ruleValue = saved;
			function stillEnabled() {
				var now = Date.now();
				return policy === rule && String(getChannel() || "") === String(origin) && sent >= Math.max(opened, rule.since) &&
					sent <= now + 5000 && now - sent < 120000 && localStorage.getItem(ruleKey) === ruleValue;
			}
			try {
				if (!matcher.test(text.normalize().replace(/\s+/g, " ")) || !stillEnabled()) return;
				var reserved = await navigator.locks.request(ruleKey, function () {
					if (!stillEnabled()) return false;
					var receiptKey = ruleKey + ":attempts", now = Date.now();
					var recent = JSON.parse(localStorage.getItem(receiptKey) || "[]").filter(function (row) { return row.until > now; });
					if (recent.some(function (row) { return row.id === id || row.sender === sender; })) return false;
					recent.push({ id: id, sender: sender, until: now + 125000 });
					localStorage.setItem(receiptKey, JSON.stringify(recent));
					return true;
				});
				if (!reserved || !stillEnabled()) return;
				var ok = await ban(stillEnabled);
				if (ok === true) log("Auto-ban confirmed for " + sender + ".");
				else if (ok === false) log("Auto-ban was not confirmed for " + sender + ". Check this channel's moderation log and permissions.");
			} catch (_) { log("Auto-ban was not confirmed for " + sender + ". Check this channel's moderation log."); }
		}
		return { refresh: refresh, check: check, get enabled() { return !!matcher; } };
	};
})();
