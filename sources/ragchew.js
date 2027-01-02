'use strict';

(() => {
	if (location.origin !== "https://ragchew.site" || !/^\/net\/[^/]+\/?$/.test(location.pathname)) return;
	const rootSelector = '[data-component="Net"]';
	const inputSelector = 'form input[type="text"][name="message"]';
	const seen = new Map();
	let ready = false;
	let scheduled = false;
	let enabled = false;

	function input() {
		const field = document.querySelector(rootSelector + " " + inputSelector);
		return field && !field.disabled && field.getClientRects().length ? field : null;
	}

	chrome.runtime.onMessage.addListener((request, sender, respond) => {
		if (request === "getSource") return respond(input() ? "ragchew" : false);
		if (request === "focusChat") {
			const field = input();
			if (!field || field.value) return respond(false);
			field.focus();
			return respond(document.activeElement === field);
		}
		if (request && typeof request.state === "boolean") enabled = request.state;
		respond(false);
	});

	function scan() {
		scheduled = false;
		const root = document.querySelector(rootSelector);
		if (!root || !root.querySelector(inputSelector)) {
			ready = false;
			seen.clear();
			return;
		}
		// The form can render before the site's initial message list arrives.
		const updated = root.querySelector(".timestamps");
		if (!ready && updated && !/Last updated\s+\d/i.test(updated.textContent)) return;
		const rows = Array.from(root.querySelectorAll(".blue-screen .chat-message"));
		if (root.querySelector("#reverse-messages:checked")) rows.reverse();
		// RagChew redraws the whole log, including when reactions or sort order change.
		// Count occurrences so two identical messages in the same second both survive.
		const counts = new Map();
		for (const row of rows) {
			const sender = row.querySelector(".chat-sender")?.textContent.trim();
			const time = row.querySelector(".chat-timestamp")?.textContent.trim();
			const text = row.querySelector(".chat-message-text")?.textContent.trim();
			if (!sender || !time || !text || / - sending\.\.\.$/i.test(sender)) continue;
			const key = JSON.stringify([time, sender, text]);
			const count = (counts.get(key) || 0) + 1;
			counts.set(key, count);
			if ((seen.get(key) || 0) >= count) continue;
			seen.set(key, count);
			if (!ready || !enabled) continue;
			const message = { type: "ragchew", chatname: sender, chatmessage: text, textonly: true };
			chrome.runtime.sendMessage(chrome.runtime.id, { message }, () => {});
		}
		ready = true;
	}

	chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, response => {
		enabled = !!response?.state;
		scan();
		new MutationObserver(changes => {
			if (scheduled) return;
			for (const change of changes) {
				const element = change.target.nodeType === 1 ? change.target : change.target.parentElement;
				if (element?.closest(".blue-screen") || (change.type === "childList" &&
					[...change.addedNodes, ...change.removedNodes].some(node =>
						node.matches?.(rootSelector + ", .blue-screen, form") || node.querySelector?.(inputSelector))) ||
					(!ready && element?.closest(rootSelector))) {
					scheduled = true;
					setTimeout(scan, 50);
					break;
				}
			}
		}).observe(document.body, { childList: true, subtree: true, characterData: true });
	});
})();
