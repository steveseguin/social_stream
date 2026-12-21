(function () {
	"use strict";

	if (location.protocol !== "https:" || location.hostname !== "vidstur.com" || window.__ssnVidstur) return;
	// The desktop app supplies the same chrome.runtime bridge as the extension.
	if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) return;
	window.__ssnVidstur = true;

	var settings = {};
	var enabled = true;
	var address = "";
	var page = "";
	var list = null;
	var emptySince = 0;
	var rows = new WeakMap();
	var lastViewerCount = null;
	var lastViewerSent = 0;
	var awake = null;
	var observer = new MutationObserver(onChanges);

	// Vidstur is a single-page site, so the script loads everywhere and only
	// reads chat while a live stream is open.
	function livePage() {
		return /^\/live\/[^/]+\/?$/.test(location.pathname);
	}

	function send(payload, callback) {
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, payload, callback || function () {
				void chrome.runtime.lastError;
			});
		} catch (e) {}
	}

	function escapeHtml(value) {
		return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
			.replace(/"/g, "&quot;").replace(/'/g, "&#039;");
	}

	function hasMessages() {
		return !!list.querySelector(":scope > .vs-live-chat-msg");
	}

	function removeMessage(entry) {
		send({ delete: { type: "vidstur", id: entry.id } });
	}

	function capture(row) {
		var entry = {};
		rows.set(row, entry);
		var user = row.querySelector(".vs-live-chat-user");
		var body = row.querySelector(".vs-live-chat-body");
		if (!enabled || !user || !body) return;
		// The verified or artist icon sits inside the name element.
		var name = "";
		for (var node = user.firstChild; node; node = node.nextSibling) {
			if (node.nodeType === 3) name += node.textContent;
		}
		name = name.trim();
		var text = body.textContent.trim();
		if (!name || !text) return;

		var avatar = row.querySelector("img.vs-live-chat-avatar-img");
		var badges = [];
		var icon = user.querySelector(".channel-badge svg");
		if (icon) {
			var badge = icon.cloneNode(true);
			badge.removeAttribute("class");
			badge.removeAttribute("style");
			badge.setAttribute("width", "16");
			badge.setAttribute("height", "16");
			badge.setAttribute("fill", window.getComputedStyle(icon).fill);
			badges.push({ type: "svg", html: badge.outerHTML });
		}
		var data = {
			chatname: name,
			chatmessage: settings.textonlymode ? text : escapeHtml(text),
			chatimg: avatar && /^https?:\/\//.test(avatar.src) ? avatar.src : "",
			chatbadges: badges,
			nameColor: "",
			backgroundColor: "",
			textColor: "",
			hasDonation: "",
			membership: "",
			contentimg: "",
			textonly: !!settings.textonlymode,
			type: "vidstur"
		};
		var channel = /^\/channel\/([^/?#]+)/.exec(user.getAttribute("href") || "");
		if (channel) data.userid = channel[1];
		send({ message: data }, function (response) {
			if (chrome.runtime.lastError || !response || response.id === undefined) return;
			entry.id = response.id;
			if (entry.removed) removeMessage(entry);
		});
	}

	function scan(history) {
		for (var row = list.firstElementChild; row; row = row.nextElementSibling) {
			if (rows.has(row) || !row.matches(".vs-live-chat-msg")) continue;
			if (history) rows.set(row, {});
			else capture(row);
		}
	}

	function onChanges(records) {
		// After a page change the one-second check below picks the chat up again.
		if (!list.isConnected || page !== location.pathname) return;
		// Vidstur empties the list when the stream or its chat session changes.
		// Those rows were not moderated, so nothing is deleted.
		if (!hasMessages()) {
			emptySince = Date.now();
			return;
		}
		var full = list.childElementCount >= 300;
		records.forEach(function (record) {
			// Vidstur keeps 300 rows and drops the oldest as new ones arrive.
			// Any other removal is a moderator taking the message down.
			if (full && !record.previousSibling) return;
			record.removedNodes.forEach(function (row) {
				var entry = rows.get(row);
				if (!entry || row.isConnected) return;
				entry.removed = true;
				if (entry.id !== undefined) removeMessage(entry);
			});
		});
		// The list stays empty until the site's first chat request returns, so
		// rows that fill an empty list within ten seconds are history.
		scan(emptySince && Date.now() - emptySince < 10000);
		emptySince = 0;
	}

	function register() {
		send({ getSettings: true }, function (response) {
			if (chrome.runtime.lastError || !response) return;
			settings = response.settings || {};
			if ("state" in response) enabled = !!response.state;
			checkViewers();
		});
	}

	// Vidstur fetches new chat on a timer, and Chrome slows the timers of a tab
	// that has been hidden for five minutes. An open data channel keeps them
	// running, as in the Twitch, YouTube and Kick sources.
	function keepAwake() {
		if (awake) return;
		try {
			var local = new RTCPeerConnection();
			var remote = new RTCPeerConnection();
			var ignore = function () {};
			awake = [local, remote];
			local.onicecandidate = function (event) {
				if (event.candidate) remote.addIceCandidate(event.candidate).catch(ignore);
			};
			remote.onicecandidate = function (event) {
				if (event.candidate) local.addIceCandidate(event.candidate).catch(ignore);
			};
			remote.ondatachannel = function (event) {
				setInterval(function () {
					try { event.channel.send("KEEPALIVE"); } catch (e) {}
				}, 1000);
			};
			local.createDataChannel("sendChannel");
			local.createOffer().then(function (offer) {
				return local.setLocalDescription(offer);
			}).then(function () {
				return remote.setRemoteDescription(local.localDescription);
			}).then(function () {
				return remote.createAnswer();
			}).then(function (answer) {
				return remote.setLocalDescription(answer);
			}).then(function () {
				return local.setRemoteDescription(remote.localDescription);
			}).catch(ignore);
		} catch (e) {
			awake = true;
		}
	}

	function watchChat() {
		var live = livePage();
		// The extension lists a tab as a chat source when it asks for settings,
		// and forgets it whenever the address changes. Each live page asks again,
		// as a newly loaded page would.
		if (address !== location.href) {
			address = location.href;
			if (live) {
				register();
				keepAwake();
			}
		}
		var next = live ? document.querySelector(".vs-live-chat .vs-live-chat-list") : null;
		if (next === list && page === location.pathname) return;
		observer.disconnect();
		list = next;
		page = location.pathname;
		lastViewerCount = null;
		if (!list) return;
		// Rows already here are history. After moving between streams they
		// can be the previous stream's rows, which the site is about to clear.
		scan(true);
		emptySince = hasMessages() ? 0 : Date.now();
		observer.observe(list, { childList: true });
	}

	function checkViewers() {
		if (!enabled || !livePage() || !(settings.showviewercount || settings.hypemode)) return;
		// The page reads "12 watching" while live and "Offline" once the stream
		// ends. Before the stream has loaded there is no label and nothing to report.
		var label = document.querySelector(".vs-live-watch-section .views-date p");
		var text = label ? label.textContent.trim() : "";
		var match = /^(\d+) watching$/.exec(text);
		if (!match && text !== "Offline") return;
		var count = match ? Number(match[1]) : 0;
		// An unchanged count is repeated every 30 seconds, as other sources do,
		// so a restarted background page gets it back.
		if (count === lastViewerCount && Date.now() - lastViewerSent < 30000) return;
		lastViewerCount = count;
		lastViewerSent = Date.now();
		send({ message: { type: "vidstur", event: "viewer_update", meta: count } });
	}

	chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
		try {
			if (request === "getSource") {
				sendResponse(livePage() ? "vidstur" : false);
				return;
			}
			if (request === "focusChat") {
				var input = list && list.isConnected && list.parentNode.querySelector('.vs-live-chat-form input[type="text"]');
				if (input && !input.disabled) input.focus();
				sendResponse(!!input && document.activeElement === input);
				return;
			}
			if (request && typeof request === "object") {
				if ("settings" in request) settings = request.settings || {};
				if ("state" in request) enabled = !!request.state;
				lastViewerCount = null;
				checkViewers();
				sendResponse(true);
				return;
			}
		} catch (e) {}
		sendResponse(false);
	});

	watchChat();
	setInterval(function () {
		watchChat();
		checkViewers();
	}, 1000);
})();
