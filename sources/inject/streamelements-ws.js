(function () {
	"use strict";
	if (window.__ssnStreamElementsSockets) return;
	window.__ssnStreamElementsSockets = true;
	var includeBotChat = new URLSearchParams(location.search).has("ssnbotchat");
	window.WebSocket = class extends window.WebSocket {
		constructor(...args) {
			super(...args);
			var url = new URL(this.url);
			if (url.hostname !== "streamelements.com" && !url.hostname.endsWith(".streamelements.com") &&
				!(includeBotChat && url.hostname === "irc-ws.chat.twitch.tv")) return;
			var address = url.origin + url.pathname;
			function forward(event) {
				if (event.type === "message") {
					if (typeof event.data !== "string") return;
					if (url.hostname !== "irc-ws.chat.twitch.tv" && !/^42\s*\[\s*"event"\s*,/.test(event.data)) {
						if (url.hostname !== "astro.streamelements.com" || event.data.charAt(0) !== "{") return;
						try {
							var frame = JSON.parse(event.data);
							if (frame.type !== "message" || ["channel.activities", "channel.chat", "channel.chat.message"].indexOf(frame.topic) < 0) return;
						} catch (e) { return; }
					}
				}
				window.postMessage({source: "streamelements-ws-interceptor", type: event.type,
					url: address, data: event.type === "message" ? event.data : undefined}, location.origin);
			}
			this.addEventListener("open", forward);
			this.addEventListener("message", forward);
			this.addEventListener("close", forward);
		}
	};
})();
