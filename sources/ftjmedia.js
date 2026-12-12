(function () {
	if (location.protocol !== "https:" || !/^(www\.)?ftjmedia\.com$/.test(location.hostname) ||
		window.__SSN_FTJMEDIA_ACTIVE__) return;
	window.__SSN_FTJMEDIA_ACTIVE__ = true;

	var settings = {};
	var enabled = true;
	var stream = "";
	var list = null;
	var loading = false;
	var historyId = 0;
	var seen = new Set();
	var observer = new MutationObserver(onChanges);

	function hasRuntime() {
		return typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id;
	}

	function sendToApp(payload, callback) {
		try {
			if (hasRuntime()) {
				chrome.runtime.sendMessage(chrome.runtime.id, payload, callback || function () {});
			} else if (window.ninjafy && typeof window.ninjafy.sendMessage === "function") {
				window.ninjafy.sendMessage(null, payload, callback || null, window.__SSAPP_TAB_ID__);
			}
		} catch (e) {}
	}

	function streamId() {
		var id = new URLSearchParams(location.search).get("id");
		return /^\/live-watch\/?$/.test(location.pathname) && /^\d+$/.test(id) ? id : "";
	}

	function capture(row) {
		var id = Number(row.dataset.id);
		if (!Number.isSafeInteger(id) || id <= historyId || seen.has(id)) return;

		// Only public FTJ rows have a front face or a Superchat. Whispers,
		// system notices and messages imported from other sites stay out.
		var front = row.querySelector(".hype-front");
		var paid = row.querySelector(".ftj-sc-txt");
		var user, text = "", image = "", amount = "";
		if (front) {
			if (front.querySelector(".lw-plat")) return;
			user = front.querySelector(".chat-user");
			var body = front.querySelector(".chat-text");
			if (!body) return;
			text = body.textContent.trim();
			var picture = front.querySelector("img.chat-picture");
			if (picture && /^https?:\/\//.test(picture.src)) image = picture.src;
		} else if (paid) {
			user = paid.querySelector(".ftj-sc-user");
			var price = paid.querySelector(".ftj-sc-amt");
			if (!price) return;
			amount = price.textContent.trim();
			for (var node = price.nextSibling; node; node = node.nextSibling) text += node.textContent;
			text = text.replace(/^:\s*/, "").trim();
		}
		if (!user || !(text || image || amount)) return;
		var name = (user.dataset.username || user.textContent.replace(/:$/, "")).trim();
		if (!name) return;

		seen.add(id);
		if (seen.size > 5000) {
			var oldest = seen.values().next().value;
			seen.delete(oldest);
			historyId = Math.max(historyId, oldest);
		}
		if (!enabled) return;
		var data = {
			type: "ftjmedia", chatname: name, nameColor: user.style.color || "",
			chatmessage: settings.textonlymode ? text : text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
			textonly: !!settings.textonlymode, contentimg: image, hasDonation: amount,
			meta: { messageId: stream + ":" + id }
		};
		if (user.dataset.uid && user.dataset.uid !== "0") data.userid = user.dataset.uid;
		if (amount) data.event = "superchat";
		sendToApp({ message: data });
	}

	function scan(skip) {
		list.querySelectorAll(":scope > .chat-msg[data-id]").forEach(function (row) {
			if (skip) historyId = Math.max(historyId, Number(row.dataset.id) || 0);
			else capture(row);
		});
	}

	function onChanges(records) {
		if (!list.isConnected || stream !== streamId()) return watchChat();
		// FTJ removes the loading placeholder in the same batch as its first
		// history page, even if that page contains no messages.
		if (loading) {
			loading = !!list.querySelector("[data-placeholder]");
			scan(true);
			return;
		}
		var changed = new Set();
		var size = list.children.length;
		for (var i = records.length - 1; i >= 0; i--) {
			var record = records[i];
			if (record.target !== list) continue;
			// FTJ trims one old row immediately after each append above 400.
			// A single removal below that cap is a deletion, not scrollback.
			if (size < 400 && record.removedNodes.length === 1 && !record.addedNodes.length) {
				var old = record.removedNodes[0];
				var id = old.dataset && Number(old.dataset.id);
				if (enabled && seen.has(id) && !list.querySelector('.chat-msg[data-id="' + id + '"]')) {
					sendToApp({ delete: { type: "ftjmedia", meta: { messageId: stream + ":" + id } } });
				}
			}
			size += record.removedNodes.length - record.addedNodes.length;
		}
		records.forEach(function (record) {
			if (record.target === list) {
				record.addedNodes.forEach(function (node) {
					if (node.nodeType === 1 && node.matches(".chat-msg")) changed.add(node);
				});
			} else {
				var target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
				if (target) changed.add(target.closest(".chat-msg"));
			}
		});
		changed.forEach(function (row) {
			if (row && row.parentNode === list) capture(row);
		});
	}

	function watchChat() {
		var id = streamId();
		var next = id ? document.querySelector("#chat-box #chat-messages") : null;
		if (id === stream && next === list) return;
		observer.disconnect();
		var newStream = stream !== id;
		if (newStream) {
			stream = next ? id : "";
			historyId = 0;
			seen.clear();
		}
		list = next;
		if (!list) return;
		loading = !!list.querySelector("[data-placeholder]");
		scan(newStream || loading);
		observer.observe(list, { childList: true, subtree: true, characterData: true,
			attributes: true, attributeFilter: ["data-id", "data-username", "src"] });
	}

	function updateSettings(request) {
		if (!request || typeof request !== "object") return;
		if ("settings" in request) settings = request.settings || {};
		if ("state" in request) enabled = !!request.state;
	}

	if (hasRuntime()) {
		chrome.runtime.onMessage.addListener(function (request, sender, respond) {
			if (request === "getSource") { respond(streamId() ? "ftjmedia" : false); return; }
			if (request && typeof request === "object") {
				updateSettings(request);
				respond(true);
				return;
			}
			respond(false);
		});
	}
	sendToApp({ getSettings: true }, updateSettings);
	watchChat();
	setInterval(watchChat, 1000);
})();
