(function () {
	"use strict";
	if (window.__ssnStreamElementsSource) return;
	window.__ssnStreamElementsSource = true;

	var recentIds = new Set();
	var chatRows = new Map();
	var includeBotChat = new URLSearchParams(location.search).has("ssnbotchat");

	function seen(key) {
		if (!key) return false;
		if (recentIds.has(key)) return true;
		recentIds.add(key);
		if (recentIds.size > 4000) recentIds.delete(recentIds.values().next().value);
		return false;
	}

	function send(message) {
		chrome.runtime.sendMessage(chrome.runtime.id, {message: message}, function () {
			void chrome.runtime.lastError;
		});
	}

	function chat(provider, channel, name, text, userId, id, bot) {
		if (!provider || !name || typeof text !== "string" || !text || seen(id && "chat/" + provider + "/" + id)) return;
		var message = {type: provider, chatname: name, chatmessage: text, textonly: true};
		if (userId) message.userid = String(userId);
		if (id) {
			message.meta = {messageId: id};
			chatRows.set(provider + "/" + id, {provider: provider, channel: channel, userId: userId, id: id});
			if (chatRows.size > 4000) chatRows.delete(chatRows.keys().next().value);
		}
		if (bot) message.bot = true;
		send(message);
	}

	function deleteChat(provider, id) {
		var key = provider + "/" + id;
		seen("chat/" + key); // A delete can arrive before the message.
		if (!chatRows.delete(key)) return;
		chrome.runtime.sendMessage(chrome.runtime.id, {delete: {type: provider, id: id, meta: {messageId: id}}});
	}

	function clearChat(provider, channel, userId) {
		if (!channel) return;
		chatRows.forEach(function (row) {
			if (row.provider === provider && row.channel === channel && (!userId || row.userId === userId)) {
				deleteChat(provider, row.id);
			}
		});
	}

	function activity(record, frameId, legacy) {
		if (!record || typeof record.type !== "string") return;
		var detail = record.data || {};
		var provider = record.provider || "streamelements";
		var id = record.activityId || record._id || frameId;
		var message = {
			type: provider, chatname: detail.username || detail.displayName || "",
			chatimg: detail.avatar || "", nameColor: "", backgroundColor: "", textColor: "",
			chatbadges: [], textonly: !legacy, timestamp: Date.now()
		};
		if (legacy) message.data = record;
		if (id) message.meta = {activityId: id};
		switch (record.type) {
			case "follow":
			case "follower":
				message.event = "follow";
				message.chatmessage = "New follower!";
				break;
			case "tip":
			case "donation":
				message.event = "donation";
				message.title = "TIP";
				message.currency = detail.currency || "USD";
				message.hasDonation = (detail.amount || 0) + " " + message.currency;
				if (String(message.currency).toUpperCase() === "USD") message.donoValue = Number(detail.amount) || 0;
				message.chatmessage = detail.message || "";
				break;
			case "subscriber":
			case "subscription":
				message.event = "new-subscriber";
				message.membership = "SUBSCRIBER";
				var months = detail.amount || detail.months || 1;
				message.subtitle = months + (Number(months) === 1 ? " month" : " months");
				message.chatmessage = detail.message || "Subscribed for " + message.subtitle + "!";
				if (detail.gifted || detail.sender) {
					message.event = "giftredemption";
					message.chatmessage = "Gift subscription from " + (detail.sender || "someone") + "!";
				}
				break;
			case "raid":
			case "host":
				message.event = record.type;
				message.viewers = detail.viewers || detail.amount || 0;
				message.chatmessage = (record.type === "raid" ? "Raiding" : "Hosting") + " with " + message.viewers + " viewers!";
				break;
			case "cheer":
			case "bits":
				message.event = "donation";
				message.title = "CHEERS";
				message.hasDonation = (detail.amount || 0) + " bits";
				message.donoValue = (detail.amount || 0) / 100;
				message.chatmessage = detail.message || "";
				break;
			case "chat":
			case "message":
				message.event = false;
				message.chatmessage = detail.message || detail.text || "";
				message.userid = detail.userId || detail.providerId || "";
				break;
			case "redemption":
			case "channelPointsRedemption":
				message.event = "reward";
				message.chatmessage = "Redeemed " + (detail.redemptionName || "reward");
				message.hasDonation = (detail.amount || 0) + " points";
				break;
			case "communityGiftPurchase":
				message.event = "giftpurchase";
				message.chatmessage = "Gifted " + (detail.amount || 0) + " subscriptions!";
				break;
			default:
				message.event = true;
				message.chatmessage = record.type + " event";
		}
		if (!seen(id && "activity/" + provider + "/" + id)) send(message);
	}

	function astro(frame) {
		if (!frame || frame.type !== "message" || !frame.data) return;
		var data = frame.data;
		if (frame.topic === "channel.activities") {
			activity(data, frame.id, false);
		} else if (frame.topic === "channel.chat") {
			var channel = data.channel && (data.channel.login || data.channel.id);
			if (data.event === "message" && data.author) {
				chat(data.provider, channel, data.author.name || data.author.login, data.text, data.author.id,
					data.id || frame.id, data.provider === "twitch" && data.author.login === "streamelements");
			} else if (data.event === "message_deleted" && data.message_id) {
				deleteChat(data.provider, data.message_id);
			} else if (data.event === "user_cleared" && data.user && data.user.id) {
				clearChat(data.provider, channel, data.user.id);
			} else if (data.event === "chat_cleared") {
				clearChat(data.provider, channel);
			}
		} else if (frame.topic === "channel.chat.message" && data.chatter_user_login && data.message) {
			chat("twitch", data.broadcaster_user_login, data.chatter_user_name || data.chatter_user_login, data.message.text,
				data.chatter_user_id, data.message_id || frame.id, data.chatter_user_login === "streamelements");
		}
	}

	function twitchBotChat(raw) {
		raw.split("\r\n").forEach(function (line) {
			var match = /^(?:@([^ ]+) )?:(\S+) (PRIVMSG|CLEARMSG|CLEARCHAT) #(\S+)(?: :(.*))?$/i.exec(line);
			if (!match) return;
			var tags = Object.create(null);
			(match[1] || "").split(";").forEach(function (tag) {
				var split = tag.indexOf("=");
				if (split !== -1) tags[tag.slice(0, split)] = tag.slice(split + 1);
			});
			if (match[3] === "PRIVMSG" && /^streamelements!/i.test(match[2])) {
				chat("twitch", match[4], tags["display-name"] || "StreamElements", match[5], tags["user-id"], tags.id, true);
			} else if (match[3] === "CLEARMSG" && tags["target-msg-id"]) {
				deleteChat("twitch", tags["target-msg-id"]);
			} else if (match[3] === "CLEARCHAT" && (!match[5] || tags["target-user-id"])) {
				clearChat("twitch", match[4], tags["target-user-id"]);
			}
		});
	}

	function receive(packet) {
		if (!packet || typeof packet.url !== "string") return;
		try {
			var url = new URL(packet.url);
			if (url.hostname === "irc-ws.chat.twitch.tv") {
				if (includeBotChat && packet.type === "message" && typeof packet.data === "string") twitchBotChat(packet.data);
				return;
			}
			if (url.hostname !== "streamelements.com" && !url.hostname.endsWith(".streamelements.com")) return;
			if (packet.type === "open" || packet.type === "close") {
				send({type: "streamelements", source: "socketio", timestamp: Date.now(),
					url: url.origin + url.pathname, event: packet.type === "open" ? "connection_opened" : "connection_closed"});
			} else if (packet.type === "message" && typeof packet.data === "string") {
				if (/^42\s*\[/.test(packet.data)) {
					var pair = JSON.parse(packet.data.slice(2));
					if (pair[0] === "event") activity(pair[1], "", true);
				} else if (url.hostname === "astro.streamelements.com" && packet.data.charAt(0) === "{") {
					astro(JSON.parse(packet.data));
				}
			}
		} catch (e) {}
	}

	if (window.ninjafy && typeof window.ninjafy.onWebSocketMessage === "function") {
		window.ninjafy.onWebSocketMessage(receive);
	} else {
		window.addEventListener("message", function (event) {
			if (event.source === window && event.data && event.data.source === "streamelements-ws-interceptor") {
				receive(event.data);
			}
		});
	}
	send({type: "streamelements", source: "socketio", event: "interceptor_initialized", timestamp: Date.now()});
})();
