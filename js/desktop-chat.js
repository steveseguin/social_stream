// Loaded only in the Chrome extension's background page.
(function () {
	"use strict";

	const tabs = new Map();
	const popups = new Map();
	const MAX_MESSAGES = 2000;

	function notify(tabId, status) {
		const tab = tabs.get(tabId);
		if (tab && status !== undefined) tab.status = status;
		const warning = tab && tab.skipped ? " Some messages could not be sent." : "";
		for (const [port, id] of popups) {
			if (id !== tabId) continue;
			try { port.postMessage({ active: !!tab, status: tab ? tab.status + warning : status }); } catch (_) {}
		}
	}

	function stop(tabId, reason) {
		const tab = tabs.get(tabId);
		if (!tab) return;
		tabs.delete(tabId);
		clearTimeout(tab.retry);
		if (tab.socket) tab.socket.close();
		for (const callback of tab.pending.values()) callback({});
		for (const entry of tab.queue) entry.callback({});
		notify(tabId, reason || "");
	}

	function connect(tab) {
		const socket = new WebSocket("ws://127.0.0.1:17778/ssn-chat");
		tab.socket = socket;
		socket.onopen = function () {
			if (tabs.get(tab.id) !== tab) return socket.close();
			socket.send(JSON.stringify({ hello: 1, source: tab.source, host: tab.host }));
			notify(tab.id, "Check SSN Desktop for approval.");
		};
		socket.onmessage = function (event) {
			if (tabs.get(tab.id) !== tab) return;
			let reply;
			try { reply = JSON.parse(event.data); } catch (_) { return; }
			if (reply.ready === true) {
				tab.connected = true;
				tab.ready = true;
			}
			if (tab.ready && typeof reply.paused === "boolean") {
				tab.paused = reply.paused;
				notify(tab.id, tab.paused ? "Turn on capture in SSN Desktop." : "Sending to SSN Desktop");
				for (const entry of tab.queue) {
					if (tab.paused) entry.callback({});
					else {
						tab.pending.set(entry.seq, entry.callback);
						socket.send(entry.packet);
					}
				}
				tab.queue.length = 0;
				tab.queuedBytes = 0;
			}
			if (tab.pending.has(reply.seq)) {
				const callback = tab.pending.get(reply.seq);
				tab.pending.delete(reply.seq);
				callback(Number.isSafeInteger(reply.id) ? { id: reply.id } : {});
			}
		};
		socket.onclose = function (event) {
			if (tabs.get(tab.id) !== tab) return;
			tab.ready = false;
			if (event.code === 1000 || event.code === 1008) {
				stop(tab.id, event.code === 1008 ? "SSN Desktop declined the connection." : "");
			} else if (!tab.connected) {
				stop(tab.id, "In SSN Desktop, turn on File > Receive chat from Chrome.");
			} else {
				// Never reroute a disconnected tab to the extension's own overlays.
				// Only queue unsent messages. Replaying sent rows could duplicate chat.
				for (const callback of tab.pending.values()) callback({});
				tab.pending.clear();
				notify(tab.id, "Reconnecting to SSN Desktop");
				tab.retry = setTimeout(function () { connect(tab); }, 2000);
			}
		};
	}

	function send(tab, item, callback) {
		const seq = ++tab.seq;
		const packet = JSON.stringify(Object.assign({ seq: seq }, item));
		const bytes = new TextEncoder().encode(packet).length;
		// Keep accepted rows and the selected destination even if one more row won't fit.
		if (bytes > 2 * 1024 * 1024 || tab.pending.size + tab.queue.length >= MAX_MESSAGES || tab.queuedBytes + bytes > 4000000) {
			callback({});
			if (!tab.skipped) {
				tab.skipped = true;
				notify(tab.id);
			}
			return;
		}
		if (tab.ready && tab.socket.readyState === WebSocket.OPEN) {
			tab.pending.set(seq, callback);
			tab.socket.send(packet);
		} else {
			tab.queue.push({ seq, packet, callback });
			tab.queuedBytes += bytes;
		}
	}

	function forward(sender, request, respond) {
		const tab = tabs.get(sender.id);
		if (!tab || !tab.connected || !isExtensionOn || request.target || request.cmd) return false;
		if (sender.url !== tab.url) {
			stop(sender.id);
			return false;
		}
		if (!request.message && !request.delete && !Array.isArray(request.messages)) return false;
		if (tab.paused) {
			respond({});
			return true;
		}
		if (request.message || request.delete) {
			const item = request.message || request.delete;
			if (!checkIfAllowed(item.type)) {
				respond({});
				return true;
			}
			// The two apps allocate IDs independently. Keep the source's ID in
			// Chrome's sequence so a deletion after Stop cannot hit a different row.
			if (request.message) {
				send(tab, { message: item }, function (reply) {
					if (reply.id) {
						const local = item.id || ++messageCounter;
						tab.desktopIds.set(String(local), reply.id);
						if (tab.desktopIds.size > 10000) tab.desktopIds.delete(tab.desktopIds.keys().next().value);
						reply.id = local;
					}
					respond(reply);
				});
			} else {
				if (item.id && !(item.meta && item.meta.messageId)) {
					const id = tab.desktopIds.get(String(item.id));
					if (!id) return false; // A row captured by the extension before the handoff.
					item.id = id;
				}
				send(tab, { delete: item }, respond);
			}
			return true;
		}
		for (const message of request.messages) {
			if (tabs.get(sender.id) !== tab) break;
			if (message && checkIfAllowed(message.type)) send(tab, { message: message }, function () {});
		}
		respond({});
		return true;
	}

	chrome.runtime.onConnect.addListener(function (port) {
		if (port.name !== "ssn-desktop-chat" || port.sender.id !== chrome.runtime.id ||
			(port.sender.url || "").split("?")[0] !== chrome.runtime.getURL("popup.html")) return;
		port.onDisconnect.addListener(function () { popups.delete(port); });
		port.onMessage.addListener(async function (request) {
			const id = request.tabId;
			popups.set(port, id);
			if (request.action === "stop" && tabs.has(id)) return stop(id);
			if (request.action !== "start" || tabs.has(id)) return notify(id);
			const source = await getSourceType(id, 1000);
			if (!source || typeof source !== "string" || !checkIfAllowed(source)) {
				return notify(id, "Open a supported chat and reload the tab.");
			}
			chrome.tabs.get(id, function (info) {
				if (chrome.runtime.lastError || !info || !info.active || !/^https?:/.test(info.url) || !isExtensionOn) {
					return notify(id, "Open the extension on the chat tab.");
				}
				if (tabs.has(id)) return notify(id);
				const tab = { id: id, source: source, url: info.url, host: new URL(info.url).hostname,
					seq: 0, queue: [], queuedBytes: 0, pending: new Map(), desktopIds: new Map() };
				tabs.set(id, tab);
				notify(id, "Connecting to SSN Desktop");
				connect(tab);
			});
		});
	});

	chrome.tabs.onRemoved.addListener(function (id) { stop(id); });
	chrome.tabs.onUpdated.addListener(function (id, change) {
		if (change.url && tabs.has(id) && change.url !== tabs.get(id).url) stop(id);
	});
	window.desktopChat = { forward: forward, stopAll: function () { for (const id of tabs.keys()) stop(id); } };
})();
