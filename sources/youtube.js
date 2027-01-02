(function () {

	function readYouTubeAuthor(row) {
		var model = row.data || (row.__data && row.__data.data);
		if (!model || (model.id && row.id && model.id !== row.id)) return;
		var userid = model.authorExternalChannelId;
		var isOwner = Array.isArray(model.authorBadges) && model.authorBadges.some(function(badge) {
			return badge?.liveChatAuthorBadgeRenderer?.icon?.iconType === "OWNER";
		});
		return { userid: userid, isOwner: isOwner };
	}

	// Only the page world can see YouTube's row model. The extension requests
	// the current row synchronously, just as it does for Twitch chat.
	if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
		document.addEventListener("ssn-youtube-read-author", function(event) {
			var row = event.target;
			if (!row.tagName || !/^(YT-LIVE-CHAT-|YTD-SPONSORSHIPS-|YT-GIFT-MESSAGE-)/.test(row.tagName)) return;
			try {
				var author = readYouTubeAuthor(row);
				if (author) row.setAttribute("data-ssn-youtube-author", JSON.stringify(author));
			} catch (e) {}
		});
		return;
	}

	function addYouTubeAuthor(data, row) {
		var author;
		try {
			if (window.ninjafy) {
				author = readYouTubeAuthor(row);
			} else {
				row.removeAttribute("data-ssn-youtube-author");
				row.dispatchEvent(new Event("ssn-youtube-read-author", { bubbles: true }));
				var raw = row.getAttribute("data-ssn-youtube-author");
				row.removeAttribute("data-ssn-youtube-author");
				if (raw) author = JSON.parse(raw);
			}
		} catch (e) {}
		if (typeof author?.userid === "string" && /^UC[\w-]{22}$/.test(author.userid)) {
			data.userid = author.userid;
		}
		if (row.getAttribute("author-type") === "owner" || author?.isOwner === true) {
			data.meta = data.meta || {};
			data.meta.isOwner = true;
		}
	}

	var urlParams = new URLSearchParams(window.location.search);
	//var channelName = "";
	var isExtensionOn = true;
	var videoId = urlParams.get("v") || false;
	var youtubeCaptureStatus = "";

	function notifyYouTubeCaptureStatus(status, message) {
		// Standard capture windows use the same app status bridge as WebSocket sources.
		if (!window.ninjafy || youtubeCaptureStatus === status) return;
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, {
				wssStatus: { platform: "youtube", status: status, message: message }
			}, function () {});
			youtubeCaptureStatus = status;
		} catch (e) {}
	}
	
	var debugmode = urlParams.has("debug") || false;
	try {
		if (!videoId){
			const parentUrl = window.top.location.href;
			const parentStudioMatch = parentUrl.match(/\/video\/([^\/]+)/);
			if (parentStudioMatch) {
				videoId = parentStudioMatch[1];
			}
		}
	} catch(e){}
	
	var channelName = "";
	var channelThumbnail = "";
	
	const getChannelInfo = async (videoId) => {
		const response = await fetch(`https://api.socialstream.ninja/youtube/channel_info?video=${videoId}`);
		const data = await response.json();

		if (data.error) {
		  throw new Error(data.error);
		}
		
		channelName = data.channelName,
		channelThumbnail =  data.channelThumbnail
	};
	
	if (videoId){
		setTimeout(function(videoId){getChannelInfo(videoId)},1000,videoId);
	}

	function getTranslation(key, value = false) {
		if (settings.translation && settings.translation.innerHTML && key in settings.translation.innerHTML) {
			// these are the proper translations
			return settings.translation.innerHTML[key];
		} else if (settings.translation && settings.translation.miscellaneous && settings.translation.miscellaneous && key in settings.translation.miscellaneous) {
			return settings.translation.miscellaneous[key];
		} else if (value !== false) {
			return value;
		} else {
			return key.replaceAll("-", " "); //
		}
	}

	function getCustomDonationThankYouText() {
		var customText = "";
		try {
			if (settings.customDonationThankYou && settings.customDonationThankYou.textsetting) {
				customText = settings.customDonationThankYou.textsetting.trim();
			}
		} catch(e){}
		return escapeHtml(customText || getTranslation("thank-you", "Thank you for your donation!"));
	}

	function escapeHtml(unsafe) {
		try {
			// Capture contract: textonly=true means a literal chatmessage string, not HTML.
			// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
			// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
			// Plain capture returns literal characters for text rendering; HTML mode escapes text for markup construction. Do not HTML-sanitize the plain string.
			if (settings.textonlymode) {
				return unsafe;
			}
			return unsafe.replace(/[&<>"']/g, function(m) {
				return {
					'&': '&amp;',
					'<': '&lt;',
					'>': '&gt;',
					'"': '&quot;',
					"'": '&#039;'
				}[m];
			}) || "";
		} catch (e) {
			return "";
		}
	}

	function normalizeDonationText(text) {
		if (text === undefined || text === null) {
			return "";
		}
		return String(text).replace(/\s+/g, " ").trim();
	}

	function looksLikeDonationText(text) {
		text = normalizeDonationText(text);
		if (!text || !/\d/.test(text)) {
			return false;
		}
		if (/[\u0024\u20ac\u00a3\u00a5\u20b9\u20a9\u20aa\u20b1\u0e3f\u20ab\u20b4\u20a6\u20a1\u20b2\u20b5\u20ad\u20ae\u20b8\u20ba\u20bd\u20bc\u20be\u20bf]/.test(text)) {
			return true;
		}
		return /\b(USD|CAD|AUD|NZD|EUR|GBP|JPY|CNY|HKD|TWD|KRW|INR|BRL|MXN|ARS|CLP|COP|PEN|PHP|SGD|MYR|THB|IDR|VND|ILS|TRY|ZAR|SEK|NOK|DKK|CHF|PLN|CZK|HUF|RON|RUB|UAH)\b/i.test(text);
	}

	function getElementTextValue(element) {
		if (!element) {
			return "";
		}
		return normalizeDonationText(element.innerText || element.textContent || element.getAttribute("aria-label") || element.getAttribute("title") || "");
	}

	function isYouTubePaidChatNode(ele) {
		return !!(ele && (ele.tagName == "YT-LIVE-CHAT-PAID-MESSAGE-RENDERER" || ele.tagName == "YT-LIVE-CHAT-PAID-STICKER-RENDERER"));
	}

	function getYouTubeDonationAmount(ele) {
		var selectors = [
			"#purchase-amount",
			"#purchase-amount-chip",
			"[id*='purchase-amount']",
			"[class*='purchase-amount']"
		];
		for (var i = 0; i < selectors.length; i++) {
			try {
				var matches = ele.querySelectorAll(selectors[i]);
				for (var j = 0; j < matches.length; j++) {
					var directText = getElementTextValue(matches[j]);
					if (directText) {
						return escapeHtml(directText);
					}
				}
			} catch (e) {}
		}
		if (!isYouTubePaidChatNode(ele)) {
			return "";
		}
		try {
			var labelled = ele.querySelectorAll("[aria-label], [title]");
			for (var k = 0; k < labelled.length; k++) {
				var labelText = getElementTextValue(labelled[k]);
				if (labelText.length <= 80 && looksLikeDonationText(labelText)) {
					return escapeHtml(labelText);
				}
			}
		} catch (e) {}
		try {
			var textNodes = ele.querySelectorAll("span, div, yt-formatted-string");
			for (var n = 0; n < textNodes.length; n++) {
				var text = getElementTextValue(textNodes[n]);
				if (text.length <= 40 && looksLikeDonationText(text)) {
					return escapeHtml(text);
				}
			}
		} catch (e) {}
		return "";
	}

	function getYouTubeJewelDonationNode(ele) {
		try {
			if (!ele || !ele.tagName) {
				return null;
			}
			if (ele.tagName == "YT-GIFT-MESSAGE-VIEW-MODEL") {
				return ele;
			}
			if (ele.querySelector) {
				return ele.querySelector("yt-gift-message-view-model");
			}
		} catch (e) {}
		return null;
	}

	function getYouTubeMessageId(ele) {
		if (!ele) return "";
		if (ele.id) return ele.id;
		// SSApp can read the page's gift model. YouTube leaves these rows' HTML
		// IDs empty even though each gift has a native message ID in its data.
		if (window.ninjafy) {
			try {
				var gift = getYouTubeJewelDonationNode(ele);
				if (gift && gift.data && typeof gift.data.id === "string") return gift.data.id;
			} catch (e) {}
		}
		return "";
	}

	function getYouTubeMessageTimestamp(ele) {
		// Page models are available in SSApp, but not in extension isolated worlds.
		if (!window.ninjafy || !ele) return 0;
		try {
			var model = ele.data || (ele.__data && ele.__data.data);
			var value = model && model.timestampUsec;
			if (typeof value !== "string" && typeof value !== "number") return 0;
			var timestamp = Number(value);
			return Number.isSafeInteger(timestamp) && timestamp > 0 ? timestamp : 0;
		} catch (e) {}
		return 0;
	}

	function normalizeYouTubeGiftImageUrl(url) {
		url = normalizeDonationText(url);
		if (!url) {
			return "";
		}
		if (url.indexOf("//") === 0) {
			return "https:" + url;
		}
		return url;
	}

	function getYouTubeGiftElementText(ele, selector) {
		try {
			var node = ele.querySelector(selector);
			if (node) {
				return normalizeDonationText(node.innerText || node.textContent || node.getAttribute("aria-label") || node.getAttribute("title") || "");
			}
		} catch (e) {}
		return "";
	}

	function getYouTubeJewelDonationDetails(ele) {
		var giftNode = getYouTubeJewelDonationNode(ele) || ele;
		var textParts = [];
		function addText(value) {
			value = normalizeDonationText(value);
			if (value && textParts.indexOf(value) === -1) {
				textParts.push(value);
			}
		}
		function collectText(node) {
			if (!node) {
				return;
			}
			try {
				addText(node.innerText || node.textContent || "");
				addText(node.getAttribute("aria-label") || "");
				addText(node.getAttribute("title") || "");
			} catch (e) {}
			try {
				node.querySelectorAll("[aria-label], [title], img[alt]").forEach(function (labelled) {
					addText(labelled.getAttribute("aria-label") || "");
					addText(labelled.getAttribute("title") || "");
					addText(labelled.getAttribute("alt") || "");
				});
			} catch (e) {}
		}
		collectText(ele);
		if (giftNode !== ele) {
			collectText(giftNode);
		}

		var allText = normalizeDonationText(textParts.join(" "));
		var jewelMatch = allText.match(/([0-9][0-9,]*)\s*Jewels?\b/i);
		if (!jewelMatch && !getYouTubeJewelDonationNode(ele)) {
			return null;
		}

		var jewelAmount = jewelMatch ? jewelMatch[1].replace(/,/g, "") : "";
		var messageText = getYouTubeGiftElementText(giftNode, "#message-v2, #message, yt-attributed-string[id*='message']");
		var plainMessage = messageText || normalizeDonationText((giftNode && (giftNode.innerText || giftNode.textContent)) || (ele.innerText || ele.textContent) || allText);
		var authorName = "";
		try {
			var authorNode = giftNode.querySelector("#author-name-v2, #author-name, yt-attributed-string[id*='author-name']");
			if (authorNode) {
				authorName = normalizeDonationText(authorNode.innerText || authorNode.textContent || "");
				authorName = normalizeDonationText(authorName.replace(/^@/, ""));
			}
		} catch (e) {}
		if (!authorName) {
			var authorMatch = plainMessage.match(/^(.+?)\s+sent\b/i) || allText.match(/^(.+?)\s+sent\b/i);
			if (authorMatch && authorMatch[1]) {
				authorName = normalizeDonationText(authorMatch[1].replace(/^@/, ""));
			}
		}

		var giftName = "";
		if (messageText) {
			var messageGiftMatch = messageText.match(/\bsent\s+(.+?)$/i);
			if (messageGiftMatch && messageGiftMatch[1]) {
				giftName = normalizeDonationText(messageGiftMatch[1].replace(/^a\s+gift\s*:?\s*/i, ""));
			}
		}
		var giftPatterns = [
			/\bsent\s+(?:a\s+)?gift\s*:\s*(.+?)\s*(?:\(|for\s+[0-9,]+\s+Jewels?\b|$)/i,
			/\bsent\s+(.+?)\s+for\s+[0-9,]+\s+Jewels?\b/i,
			/\bsent\s+(.+?)\s*\(\s*[0-9,]+\s+Jewels?\s*\)/i,
			/\bsent\s+(.+?)$/i
		];
		if (!giftName) {
			for (var i = 0; i < giftPatterns.length; i++) {
				var giftMatch = allText.match(giftPatterns[i]);
				if (giftMatch && giftMatch[1]) {
					giftName = normalizeDonationText(giftMatch[1].replace(/^a\s+gift\s*:?\s*/i, ""));
					break;
				}
			}
		}

		var giftUrl = "";
		try {
			var giftImage = giftNode.querySelector("#gift-image img[src], yt-image#gift-image img[src], img[src*='/pdg/gift/assets/']");
			if (giftImage) {
				giftUrl = normalizeYouTubeGiftImageUrl(giftImage.getAttribute("src") || giftImage.src || "");
			}
		} catch (e) {}

		if (!plainMessage) {
			plainMessage = authorName ? authorName + " sent a gift" : getTranslation("youtube-gift-sent-message", "sent a gift");
			if (giftName) {
				plainMessage += ": " + giftName;
			}
			if (jewelAmount) {
				plainMessage += " (" + jewelAmount + " Jewels)";
			}
		}

		var metaGift = {};
		if (giftName) {
			metaGift.giftName = giftName;
		}
		if (jewelAmount) {
			metaGift.jewelsAmount = parseInt(jewelAmount, 10);
		}
		if (giftUrl) {
			metaGift.giftUrl = giftUrl;
		}

		return {
			chatname: authorName,
			chatmessage: escapeHtml(plainMessage),
			hasDonation: jewelAmount ? jewelAmount + " Jewels" : "1 YouTube Gift",
			giftName: giftName,
			jewelsAmount: jewelAmount ? parseInt(jewelAmount, 10) : "",
			giftUrl: giftUrl,
			meta: {
				youtubeGift: metaGift
			}
		};
	}

	const deletedYouTubeMessageIds = new Set();
	document.addEventListener("yt-action", function (event) {
		try {
			var detail = event.detail;
			if (!detail || detail.actionName !== "yt-live-chat-actions" || !detail.args || !Array.isArray(detail.args[0])) return;
			detail.args[0].forEach(function (action) {
				var removal = action.removeChatItemAction || action.markChatItemAsDeletedAction;
				var id = removal && removal.targetItemId;
				if (!id || deletedYouTubeMessageIds.has(id)) return;
				deletedYouTubeMessageIds.add(id);
				if (deletedYouTubeMessageIds.size > 2000) deletedYouTubeMessageIds.delete(deletedYouTubeMessageIds.values().next().value);
				var row = document.getElementById(id);
				if (row) row.deleted = true;
				// Only an explicit YouTube moderation action deletes a destination row.
				// Normal list pruning also removes DOM nodes and must not delete chat.
				chrome.runtime.sendMessage(chrome.runtime.id, { "delete": {
					type: youtubeShorts ? "youtubeshorts" : "youtube",
					meta: { messageId: id }
				}}, function () {});
			});
		} catch (e) {}
	}, true);

	function setupDeletionObserver(target) {
	  const deletionObserver = new MutationObserver((mutations) => {
		mutations.forEach((mutation) => {
		  if (mutation.type === 'attributes' && mutation.attributeName === 'is-deleted') {
			deleteThis(mutation.target);
		  }
		});
	  });

	  deletionObserver.observe(target, {
		attributes: true,
		attributeFilter: ['is-deleted'],
		subtree: true
	  });
	  return deletionObserver;
	}
	
	// SSApp's legacy sendMessage callback returns before the background assigns an MID.
	// Match its later tab reply to this row; this request reference is not a message ID.
	const pendingMessageReplies = new Map();
	const messageReplyPrefix = Date.now().toString(36) + ":";
	let messageReplyCounter = 0;

	function receiveMessageReply(requestId, response) {
		const pending = pendingMessageReplies.get(requestId);
		if (!pending || !response || !Number.isSafeInteger(response.id) || response.id <= 0) return;
		pendingMessageReplies.delete(requestId);
		clearTimeout(pending.timer);
		pending.ele.dataset.mid = response.id;
		pending.ele.ssnMidPending = false;
		if (pending.ele.ssnDeletePending || pending.ele.hasAttribute("is-deleted")) {
			pending.ele.ssnDeletePending = false;
			deleteThis(pending.ele);
		}
	}

	function sendYouTubeMessage(data, ele) {
		if (ele.deleted || deletedYouTubeMessageIds.has(ele.id)) return;
		const requestId = messageReplyPrefix + (++messageReplyCounter);
		const request = { message: data };
		if (window.ninjafy) request.youtubeMessageRequestId = requestId;
		ele.ssnMidPending = true;
		const timer = setTimeout(function () {
			pendingMessageReplies.delete(requestId);
			ele.ssnMidPending = false;
			console.warn("[YouTube] No MID received for captured message");
		}, 30000);
		pendingMessageReplies.set(requestId, { ele: ele, timer: timer });
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, request, function (response) {
				receiveMessageReply(requestId, response);
			});
			if (ele.tagName === "YT-LIVE-CHAT-TEXT-MESSAGE-RENDERER" && ele.id.length >= 40) {
				sentChatIds.add(ele.id);
				if (sentChatIds.size > 5000) sentChatIds.delete(sentChatIds.values().next().value);
			}
		} catch (error) {
			pendingMessageReplies.delete(requestId);
			clearTimeout(timer);
			ele.ssnMidPending = false;
		}
	}

	function deleteThis(ele) {
	  if (ele.deleted) return;
	  if (ele.ssnMidPending && !ele.dataset.mid) {
		  ele.ssnDeletePending = true;
		  return;
	  }
	  try {
		const chatname = ele.querySelector("#author-name");
		const id = parseInt(ele.dataset.mid, 10);
		// A row deleted before capture has no destination message to remove. Falling
		// back to its author would also delete that author's unrelated earlier chat.
		if (!Number.isSafeInteger(id) || id <= 0) return;
		if (chatname || Number.isFinite(id)) {
		  const data = {
			type: (youtubeShorts ? "youtubeshorts" : "youtube")
		  };
		  if (chatname) data.chatname = escapeHtml(chatname.innerText);
		  if (Number.isFinite(id)) data.id = id;
		  if (!data.id && !data.chatname) return;
		  ele.deleted = true;
		  chrome.runtime.sendMessage(chrome.runtime.id, { "delete": data }, function(e) {});
		}
	  } catch (e) {
		console.error("Error in deleteThis:", e);
	  }
	}

	const messageHistory = new Set();
	// A rebuilt list can replay older chat. Keep stable IDs longer than temporary rows and gifts.
	const sentChatIds = new Set();
	var youtubeChatInitialized = false;
	var youtubeHistoryCutoffUsec = 0;
	var youtubeStaleRecoveryKey = "ssn_youtube_stale_recovery";
	var youtubeRecoveryMids = {};
	try {
		// Only an automatic stale-chat reload resumes unseen rows from the new snapshot.
		// Opening a chat or manually reloading it still skips its existing history.
		var recovery = JSON.parse(sessionStorage.getItem(youtubeStaleRecoveryKey) || "null");
		sessionStorage.removeItem(youtubeStaleRecoveryKey);
		if (recovery && recovery.url === window.location.href && Array.isArray(recovery.ids) &&
			Date.now() - recovery.at < 10 * 60 * 1000) {
			recovery.ids.slice(-300).forEach(function (id) { messageHistory.add(id); });
			youtubeRecoveryMids = recovery.mids || {};
			youtubeChatInitialized = true;
			if (window.ninjafy && Number.isSafeInteger(recovery.historyCutoffUsec) && recovery.historyCutoffUsec > 0) {
				youtubeHistoryCutoffUsec = recovery.historyCutoffUsec;
			}
		}
	} catch (e) {}
	const avatarHistory = new Map();
	const removedJewelDonationSlots = new Set();
	const removedJewelDonationSlotOrder = [];
	const removedJewelDonationSlotLimit = 300;

	function getYouTubeJewelDonationHistoryText(ele) {
		try {
			var giftNode = getYouTubeJewelDonationNode(ele) || ele;
			var giftImage = giftNode && giftNode.querySelector ? giftNode.querySelector("#gift-image img, yt-image#gift-image img, img[alt]") : null;
			return normalizeDonationText(
				((giftNode && giftNode.textContent) || "") + " " +
				((giftNode && giftNode.getAttribute && giftNode.getAttribute("aria-label")) || "") + " " +
				((giftImage && giftImage.getAttribute("alt")) || "")
			);
		} catch (e) {}
		return "";
	}

	function getYouTubeJewelDonationNeighborText(node) {
		try {
			// A moderation edit can change the neighboring text while YouTube rebuilds
			// the same gift row. Use the chat message's identity when it is available.
			if (node && node.id) {
				return "id:" + node.id;
			}
			var giftNode = getYouTubeJewelDonationNode(node);
			if (giftNode) {
				return getYouTubeJewelDonationHistoryText(giftNode).substring(0, 120);
			}
			return normalizeDonationText(
				((node && node.textContent) || "") + " " +
				((node && node.getAttribute && node.getAttribute("aria-label")) || "")
			).substring(0, 120);
		} catch (e) {}
		return "";
	}

	function getYouTubeJewelDonationSlotKeyFromParts(textKey, previousText, nextText) {
		return "jd_slot_" + textKey.substring(0, 200) +
			"|p:" + (previousText || "") +
			"|n:" + (nextText || "");
	}

	function getYouTubeJewelDonationSlotKey(ele, previousSibling, nextSibling) {
		try {
			var slotNode = ele;
			var giftNode = getYouTubeJewelDonationNode(ele) || ele;
			var nativeId = getYouTubeMessageId(giftNode);
			if (nativeId) return "jd_id_" + nativeId;
			var textKey = getYouTubeJewelDonationHistoryText(giftNode);
			if (!textKey) {
				return "";
			}
			if (previousSibling === undefined && nextSibling === undefined && slotNode.__ssnJewelDonationSlotKey) {
				return slotNode.__ssnJewelDonationSlotKey;
			}
			if (previousSibling === undefined && nextSibling === undefined && slotNode.__ssnJewelPreviousSiblingText !== undefined) {
				return getYouTubeJewelDonationSlotKeyFromParts(textKey, slotNode.__ssnJewelPreviousSiblingText, slotNode.__ssnJewelNextSiblingText);
			}
			var prevNode = previousSibling !== undefined ? previousSibling : slotNode.previousSibling;
			var nextNode = nextSibling !== undefined ? nextSibling : slotNode.nextSibling;
			return getYouTubeJewelDonationSlotKeyFromParts(
				textKey,
				getYouTubeJewelDonationNeighborText(prevNode),
				getYouTubeJewelDonationNeighborText(nextNode)
			);
		} catch (e) {}
		return "";
	}

	function rememberInsertedYouTubeJewelDonationSlot(ele, previousSibling, nextSibling) {
		try {
			var giftNode = getYouTubeJewelDonationNode(ele);
			if (!giftNode) {
				return;
			}
			ele.__ssnJewelPreviousSiblingText = getYouTubeJewelDonationNeighborText(previousSibling);
			ele.__ssnJewelNextSiblingText = getYouTubeJewelDonationNeighborText(nextSibling);
			var historyKey = getYouTubeJewelDonationSlotKey(ele, previousSibling, nextSibling);
			if (historyKey) {
				ele.__ssnJewelDonationSlotKey = historyKey;
			}
		} catch (e) {}
	}

	function isYouTubeJewelDonationProcessed(ele) {
		try {
			var giftNode = getYouTubeJewelDonationNode(ele) || ele;
			if (ele && (ele.skip || (ele.dataset && ele.dataset.mid))) {
				return true;
			}
			if (giftNode && (giftNode.skip || (giftNode.dataset && giftNode.dataset.mid))) {
				return true;
			}
		} catch (e) {}
		return false;
	}

	function rememberRemovedYouTubeJewelDonationSlot(ele, previousSibling, nextSibling) {
		try {
			var giftNode = getYouTubeJewelDonationNode(ele);
			if (!giftNode || !isYouTubeJewelDonationProcessed(ele)) {
				return;
			}
			var historyKey = getYouTubeJewelDonationSlotKey(ele, previousSibling, nextSibling);
			if (!historyKey || removedJewelDonationSlots.has(historyKey)) {
				return;
			}
			removedJewelDonationSlots.add(historyKey);
			removedJewelDonationSlotOrder.push(historyKey);
			while (removedJewelDonationSlotOrder.length > removedJewelDonationSlotLimit) {
				removedJewelDonationSlots.delete(removedJewelDonationSlotOrder.shift());
			}
		} catch (e) {}
	}

	function isKnownRemovedYouTubeJewelDonationSlot(ele) {
		var historyKey = getYouTubeJewelDonationSlotKey(ele);
		if (!historyKey) {
			return false;
		}
		return removedJewelDonationSlots.has(historyKey);
	}

	function queueYouTubeMessage(ele, eventType, wait) {
		if (!ele || ele.ssnYouTubeCaptureTimer) return;
		ele.ssnYouTubeCaptureTimer = setTimeout(function () {
			ele.ssnYouTubeCaptureTimer = null;
			processMessage(ele, eventType);
		}, wait);
	}

	function retryYouTubeMessageWhenReady(ele, eventType) {
		try {
			if (!ele || !ele.isConnected) {
				return false;
			}
			// Keep incomplete rows eligible for their later DOM updates, even after the
			// short timer retries finish. Do not poll empty rows indefinitely.
			ele.ssnYouTubePending = true;
			ele.skip = false;
			var messageId = getYouTubeMessageId(ele);
			if (messageId) {
				messageHistory.delete(messageId);
			}
			var retryCount = parseInt(ele.dataset.ssnRetryCount || "0", 10) || 0;
			if (retryCount >= 4) return false;
			ele.dataset.ssnRetryCount = String(retryCount + 1);
			queueYouTubeMessage(ele, eventType, Math.max(captureDelay || 200, 500));
			return true;
		} catch (e) {
			return false;
		}
	}
	
	function cloneSvgWithResolvedUse(svgElement) {
		const clonedSvg = svgElement.cloneNode(true);

		const useElements = clonedSvg.querySelectorAll("use");
		useElements.forEach(use => {
			const refId = use.getAttribute("href") || use.getAttribute("xlink:href");
			if (refId) {
				const id = refId.startsWith("#") ? refId.slice(1) : refId;
				const referencedElement = document.getElementById(id);
				if (referencedElement) {
					const clonedReferencedElement = referencedElement.cloneNode(true);
					use.parentNode.replaceChild(clonedReferencedElement, use);
				}
			}
		});

		return clonedSvg;
	}
	
	function replaceEmotesWithImages(text) {
		if (!EMOTELIST) {
			return text;
		}
		
		return text.replace(/(?<=^|\s)(\S+?)(?=$|\s)/g, (match, emoteMatch) => {
			const emote = EMOTELIST[emoteMatch];
			if (emote) {
				const escapedMatch = escapeHtml(emoteMatch);
				const isZeroWidth = typeof emote !== "string" && emote.zw;
				return `<img src="${typeof emote === 'string' ? emote : emote.url}" alt="${escapedMatch}" title="${escapedMatch}" class="${isZeroWidth ? 'zero-width-emote-centered' : 'regular-emote'}"/>`;
			}
			return match;
		});
	}
	
	function isEmoji(char) {
		const emojiRegex = /(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u;
		return emojiRegex.test(char);
	}
	
	const policy = (() => {
		if (!window.trustedTypes || typeof window.trustedTypes.createPolicy !== "function") {
			return null;
		}
		try {
			return window.trustedTypes.createPolicy("socialstream-youtube", {
				createHTML: (string) => string
			});
		} catch (error) {
			try {
				return typeof window.trustedTypes.getPolicy === "function"
					? window.trustedTypes.getPolicy("socialstream-youtube")
					: null;
			} catch (_) {}
		}
		return null;
	})();

	function toTrustedHTML(html) {
		const normalized = (typeof html === "string") ? html : ((html === undefined || html === null) ? "" : String(html));
		if (policy && typeof policy.createHTML === "function") {
			try {
				return policy.createHTML(normalized);
			} catch (e) {}
		}
		return normalized;
	}

	function setSafeHTML(element, html) {
		if (!element) {
			return false;
		}
		try {
			element.innerHTML = toTrustedHTML(html);
			return true;
		} catch (error) {}
		if (!html) {
			try {
				element.replaceChildren();
				return true;
			} catch (err) {}
		}
		return false;
	}

	function parseSafeHTMLDocument(html) {
		try {
			const parser = new DOMParser();
			return parser.parseFromString(toTrustedHTML(html), "text/html");
		} catch (error) {}
		try {
			const doc = document.implementation.createHTMLDocument("");
			if (doc && doc.body && setSafeHTML(doc.body, html)) {
				return doc;
			}
		} catch (err) {}
		return null;
	}

	function getAllContentNodes(element) {
		let result = '';
		let pendingRegularEmote = null;
		let pendingSpace = "";

		function processNode(node) {
			if (node.nodeType === 3 && node.textContent.length > 0) {
				// Text node
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (settings.textonlymode){
					result += node.textContent;
					return;
				}
				if (!EMOTELIST){
					if (pendingRegularEmote && node.textContent.trim()) {
						result += pendingRegularEmote;
						pendingRegularEmote = null;
						
					}
					if (pendingSpace){
						result += pendingSpace;
						pendingSpace = null;
					} 
					pendingSpace = escapeHtml(node.textContent);
					return;
				}
				const processedText = replaceEmotesWithImages(escapeHtml(node.textContent)); 
				const tempDiv = document.createElement('div');
				if (!setSafeHTML(tempDiv, processedText)) {
					tempDiv.textContent = processedText;
				}
				
				Array.from(tempDiv.childNodes).forEach(child => {
					if (child.nodeType === 3) {
						
						if (pendingRegularEmote && child.textContent.trim()) {
							result += pendingRegularEmote;
							pendingRegularEmote = null;
						}
						
						if (pendingSpace){
							result += pendingSpace;
							pendingSpace = null;
						} 
						pendingSpace = escapeHtml(child.textContent);
						
					} else if (child.nodeName === 'IMG') {
						processEmote(child);
					}
				});
			} else if (node.nodeType === 1) {
				// Element node
				if (node.nodeName === "IMG") {
					processEmote(node);
				} else /* textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode. */ if (!settings.textonlymode && node.href && (node.nodeName === "A")) {
					
					if (pendingSpace){
						result += pendingSpace;
						pendingSpace = null;
					} 
					pendingSpace = " <a href='"+node.href+"' target='_blank'>"+escapeHtml(node.textContent)+"</a> ";
					
				} else if (node.nodeName.toLowerCase() === "svg" && node.classList.contains("seventv-chat-emote")) {
					// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
					if (settings.textonlymode){
						return;
					}
					const resolvedSvg = cloneSvgWithResolvedUse(node);
					resolvedSvg.style = "";
					result += resolvedSvg.outerHTML;
				} else if (node.childNodes.length) {
					Array.from(node.childNodes).forEach(processNode);
				} else /* textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode. */ if (!settings.textonlymode && (node.nodeName.toLowerCase() === "svg")){
					result += node.outerHTML;
				}
			}
		}

		function processEmote(emoteNode) {
			// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
			if (settings.textonlymode){
				if (emoteNode.alt && isEmoji(emoteNode.alt)){
					result += escapeHtml(emoteNode.alt);
				}
				return;
			}
			const isZeroWidth = emoteNode.classList.contains("zero-width-emote") || 
								emoteNode.classList.contains("zero-width-emote-centered");
								
			if (isZeroWidth && pendingRegularEmote) {
				result += `<span class="emote-container">${pendingRegularEmote}${emoteNode.outerHTML}</span>`;
				pendingRegularEmote = null;
				if (pendingSpace){
					result += pendingSpace;
					pendingSpace = null;
				}
			} else if (!isZeroWidth) {
				if (pendingRegularEmote) {
					result += pendingRegularEmote;
					pendingRegularEmote = null;
				}
				if (pendingSpace){
					result += pendingSpace;
					pendingSpace = null;
				}
				
				let newImgAttributes = 'class="regular-emote"';
				if (emoteNode.src) {
					newImgAttributes += ` src="${emoteNode.src.replace('/1.0', '/2.0')}"`;
				}
				if (emoteNode.srcset) {
					let newSrcset = emoteNode.srcset.replace(/^[^,]+,\s*/, ''); // remove first low-res srcset.
					if (newSrcset) {
						newImgAttributes += ` srcset="${newSrcset}"`;
					}
				}
				
				if (emoteNode.alt) {
					newImgAttributes += ` alt="${emoteNode.alt}" title="${emoteNode.alt}"`;
				}
				
				pendingRegularEmote = `<img ${newImgAttributes}>`;
			} else {
				if (pendingSpace){
					result += pendingSpace;
					pendingSpace = null;
				}
				emoteNode.classList.add("regular-emote");
				result += emoteNode.outerHTML;
			}
		}

		processNode(element);

		if (pendingRegularEmote) {
			result += pendingRegularEmote;
		}
		if (pendingSpace){
			result += pendingSpace;
		}

		return result;
	}
	
	
	function deepMerge(target, source) {
	  for (let key in source) {
		if (source.hasOwnProperty(key)) {
		  if (typeof source[key] === 'object' && source[key] !== null) {
			target[key] = target[key] || {};
			deepMerge(target[key], source[key]);
		  } else {
			target[key] = source[key];
		  }
		}
	  }
	  return target;
	}

	function stripHtmlContent(html) {
		if (!html) {
			return "";
		}
		try {
			const doc = parseSafeHTMLDocument(html);
			if (doc && doc.body) {
				doc.body.querySelectorAll("img").forEach((img) => {
					const altText = img.getAttribute("alt") || img.getAttribute("title") || "";
					const textNode = doc.createTextNode(altText);
					img.replaceWith(textNode);
				});
				const text = doc.body.textContent || "";
				return text.replace(/\s+/g, " ").trim();
			}
		} catch (e) {}
		try {
			const tempDiv = document.createElement("div");
			if (!setSafeHTML(tempDiv, html)) {
				return typeof html === "string"
					? html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
					: "";
			}
			const text = tempDiv.textContent || tempDiv.innerText || "";
			return text.replace(/\s+/g, " ").trim();
		} catch (err) {}
		return typeof html === "string" ? html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
	}

	function extractReplyDetails(ele, currentPlainMessage = "") {
		if (!ele) {
			return null;
		}

		const normalizedCurrent = typeof currentPlainMessage === "string"
			? currentPlainMessage.trim().toLowerCase()
			: "";

		const selectors = [
			'yt-live-chat-text-message-renderer #reply-message',
			'#reply-message',
			'yt-live-chat-text-message-reply-renderer',
			'yt-live-chat-text-message-reply-view-model',
			'.yt-live-chat-text-message-reply-view-model',
			'.yt-live-chat-text-message-renderer-reply',
			'[id*="reply-view-model"]',
			'[id*="reply-message"]',
			'[data-reply-message]'
		];

		for (const selector of selectors) {
			let node = null;
			try {
				node = ele.querySelector(selector);
			} catch (error) {
				node = null;
			}
			if (!node) {
				continue;
			}
			let html = "";
			try {
				html = getAllContentNodes(node);
			} catch (e) {
				html = node.textContent || "";
			}
			const text = stripHtmlContent(html);
			const label = (text || html || "").replace(/\s+/g, " ").trim();
			if (!label || label.toLowerCase() === "reply") {
				continue;
			}
			if (normalizedCurrent && label.toLowerCase() === normalizedCurrent) {
				continue;
			}
			return {
				label,
				text: text || label
			};
		}

		const dataset = ele.dataset || {};
		for (const key in dataset) {
			if (!Object.prototype.hasOwnProperty.call(dataset, key)) {
				continue;
			}
			if (!key.toLowerCase().includes("reply")) {
				continue;
			}
			const rawValue = (dataset[key] || "").toString();
			const normalizedValue = rawValue.replace(/\s+/g, " ").trim();
			if (!normalizedValue || normalizedValue.toLowerCase() === "reply") {
				continue;
			}
			if (normalizedCurrent && normalizedValue.toLowerCase() === normalizedCurrent) {
				continue;
			}
			return {
				label: normalizedValue,
				text: normalizedValue
			};
		}

		try {
			const ariaLabel = ele.getAttribute("aria-label") || "";
			const match = ariaLabel.match(/Replying to\s+([^:]+)(?::\s*(.*))?/i);
			if (match && match[1]) {
				const target = match[1].trim();
				const remainder = match[2] ? match[2].trim() : "";
				if (normalizedCurrent && remainder && remainder.toLowerCase() === normalizedCurrent) {
					return {
						label: `${getTranslation("replying-to", "Replying to")} ${target}`,
						text: remainder
					};
				}
				const parts = [];
				if (target) {
					parts.push(target);
				}
				if (remainder) {
					parts.push(remainder);
				}
				const label = parts.join(": ").replace(/\s+/g, " ").trim();
				if (!label || label.toLowerCase() === "reply") {
					return null;
				}
				return {
					label,
					text: remainder ? remainder.replace(/\s+/g, " ").trim() : label
				};
			}
		} catch (e) {}

		return null;
	}

	var EMOTELIST = false;
	function mergeEmotes(){ // BTTV takes priority over 7TV in this all.
		
		EMOTELIST = {};
		
		if (BTTV) {
			//console.log(BTTV);
			if (settings.bttv) {
				try {
					if (BTTV.channelEmotes) {
						EMOTELIST = BTTV.channelEmotes;
					}
					if (BTTV.sharedEmotes) {
						EMOTELIST = deepMerge(BTTV.sharedEmotes, EMOTELIST);
					}
					if (BTTV.globalEmotes) {
						EMOTELIST = deepMerge(BTTV.globalEmotes, EMOTELIST);
					}
				} catch (e) {console.warn(e);}
			}
		}
		if (SEVENTV) {
			//console.log(SEVENTV);
			if (settings.seventv) {
				try {
					if (SEVENTV.channelEmotes) {
						EMOTELIST = deepMerge(SEVENTV.channelEmotes, EMOTELIST);
					}
				} catch (e) {}
				try {
					if (SEVENTV.globalEmotes) {
						EMOTELIST = deepMerge(SEVENTV.globalEmotes, EMOTELIST);
					}
				} catch (e) {}
			}
		}
		if (FFZ) {
			//console.log(FFZ);
			if (settings.ffz) {
				try {
					if (FFZ.channelEmotes) {
						EMOTELIST = deepMerge(FFZ.channelEmotes, EMOTELIST);
					}
				} catch (e) {}
				try {
					if (FFZ.globalEmotes) {
						EMOTELIST = deepMerge(FFZ.globalEmotes, EMOTELIST);
					}
				} catch (e) {}
			}
		}
		
		// for testing.
 		//EMOTELIST = deepMerge({
		//	 "ASSEMBLE0":{url:"https://cdn.7tv.app/emote/641f651b04bb57ba4db57e1d/2x.webp","zw":true},
		//	 "oEDM": {url:"https://cdn.7tv.app/emote/62127910041f77b2480365f4/2x.webp","zw":true},
		//	 "widepeepoHappy": "https://cdn.7tv.app/emote/634493ce05c2b2cd864d5f0d/2x.webp"
		// }, EMOTELIST);
		//console.log(EMOTELIST);
	}

	function extractYouTubeRedirectUrl(youtubeUrl) {
		const url = new URL(youtubeUrl);
		if (url.hostname === "www.youtube.com" && url.pathname === "/redirect") {
			const actualUrl = url.searchParams.get("q");
			if (actualUrl) {
				return actualUrl.replace(/\&/g, "&amp;");
			} else {
				return youtubeUrl;
			}
		} else {
			return youtubeUrl;
		}
	}

	function getAllContentNodes2(element) {
		var resp = "";
		element.childNodes.forEach(node => {
			if (node.childNodes.length) {
				resp += getAllContentNodes(node);
			} else if (node.nodeType === 3) {
				resp += escapeHtml(node.textContent);
			} else if (node.nodeType === 1) {
				if (node.nodeName === "IMG" && node.src) {
					resp += `<img src="${node.src}">`;
				} else {
					resp += node.outerHTML;
				}
			}
		});
		return resp;
	}


	function findSingleInteger(input) {
		// Ensure the input is a string
		const str = String(input);

		const matches = str.match(/\d+/g);
		if (matches && matches.length === 1) {
			return parseInt(matches[0], 10);
		} else {
			return false;
		}
	}
	
	function isHTMLElement(variable) {
	  return variable instanceof HTMLElement || variable instanceof Node;
	}

	function isObject(variable) {
	  return typeof variable === 'object' && variable !== null && !isHTMLElement(variable);
	}
	
	function delay(ms) {
	  return new Promise(resolve => setTimeout(resolve, ms));
	}

	async function processMessage(ele, eventType=false) {
		if (!ele || !ele.isConnected){
			return 1;
		}
		// Redirect banners have no chat-row ID and live outside #items.
		if (eventType === "redirect") {
			processYouTubeRedirect(ele);
			return;
		}
		if (ele.hasAttribute("is-deleted")) {
			deleteThis(ele)
			return 2;
		}
		if (settings.customyoutubestate) {
			return 3;
		}
		var messageId = getYouTubeMessageId(ele);
		try {
			if (ele.skip) {
				return 4;
			} else if (eventType === "jeweldonation" && isKnownRemovedYouTubeJewelDonationSlot(ele)) {
				ele.skip = true;
				return 5;
			} else if (messageId) {
				if (messageHistory.has(messageId) || sentChatIds.has(messageId)) return 5;
				messageHistory.add(messageId);
				if (messageHistory.size > 300) { // 250 seems to be Youtube's max?
				    const iterator = messageHistory.values();
				    messageHistory.delete(iterator.next().value);	  
				}
				if (ele.id && ele.id.length<40){
					setTimeout(()=>{
						if (ele.id.length<40){
							setTimeout(()=>{
								if (ele.id.length<40){
									setTimeout(()=>{
										if (ele.skip) messageHistory.add(ele.id);
									},2000);
								} else {
									if (ele.skip) messageHistory.add(ele.id);
								}
							},2000);
						} else {
							if (ele.skip) messageHistory.add(ele.id);
						}
					},2000);
				}
				//console.log(messageHistory);
		    } else if (eventType !== "jeweldonation") {
				retryYouTubeMessageWhenReady(ele, eventType);
				return 6; // no id.
		    }
			if (ele.querySelector("[in-banner]")) {
				//console.log("Message in-banner");
				return 7;
			}
		} catch (e) {}

		ele.skip = true;
		ele.ssnYouTubePending = false;

		//console.log(ele);

		var hasMembership = "";
		var subtitle = "";
		var giftCount = 0;

		var chatmessage = "";
		var chatname = "";
		var chatimg = "";
		var nameColor = "";
		var member = false;
		var mod = false;
		
		
		var donoValue = "";

		var srcImg = ""; // what shows up as the source image; blank is default (dock decides).
		
		try {
			var nameElement = ele.querySelector("#author-name");
			if (!nameElement && ele.tagName === "YT-LIVE-CHAT-TEXT-MESSAGE-RENDERER") {
				retryYouTubeMessageWhenReady(ele, eventType);
				return 8;
			}
			chatname = escapeHtml(nameElement.innerText);
			if (!chatname){
				retryYouTubeMessageWhenReady(ele, eventType);
				return 8;
			}
			
			ele.querySelectorAll('yt-live-chat-author-badge-renderer[type]').forEach(type=>{
				if (type.getAttribute("type")=="mod"){
					mod=true;
				} else if (type.getAttribute("type")=="member"){
					member=true;
				}
			});

			if (!settings.nosubcolor) {
				if (mod || nameElement.classList.contains("moderator")) {
					nameColor = "#5e84f1";
					mod = true;
				} else if (member || nameElement.classList.contains("member")) {
					nameColor = "#107516";
					member = true;
					
					subtitle = nameElement.getAttribute("aria-label") || "";
				} 
			}
			
		} catch (e) {}

		try {
			var BTT = ele.querySelectorAll(".bttv-tooltip");
			for (var i = 0; i < BTT.length; i++) {
				BTT[i].outerHTML = "";
			}
		} catch (e) {}

		// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
		if (!settings.textonlymode) {
			try {
				chatmessage = getAllContentNodes(ele.querySelector("#message, .seventv-yt-message-content"));
			} catch (e) {
				//console.warn(ele);
				//console.error(e);
			}
		} else {
			try {
				var cloned = ele.querySelector("#message, .seventv-yt-message-content").cloneNode(true);
				//var children = cloned.querySelectorAll("[alt]");
				//for (var i =0;i<children.length;i++){
				//	children[i].outerHTML = children[i].alt;
				//}
				var children = cloned.querySelectorAll('[role="tooltip"]');
				for (var i = 0; i < children.length; i++) {
					children[i].outerHTML = "";
				}
				chatmessage = getAllContentNodes(cloned);
			} catch (e) {
				//console.error(e);
			}
		}

		var jewelDonation = false;
		if (eventType === "jeweldonation") {
			try {
				jewelDonation = getYouTubeJewelDonationDetails(ele);
				if (jewelDonation) {
					if (!chatname && jewelDonation.chatname) {
						chatname = escapeHtml(jewelDonation.chatname);
					}
					if (!chatmessage && jewelDonation.chatmessage) {
						chatmessage = jewelDonation.chatmessage;
					}
					if (!subtitle && jewelDonation.giftName) {
						subtitle = escapeHtml(jewelDonation.giftName);
					}
				}
			} catch (e) {
				console.error("Error processing jewel donation:", e);
			}
		}


		
		// https://yt3.ggpht.com/y0njK_GOHV6k7ZlW4qQbVxTt3z3Hs1eXBi2LeYJ-7hFT7KWXXKvcsl0FhYMWsHJh2VEoQvZrsko=w48-h48-c-k-nd

		try {
			chatimg = ele.querySelector("#img[src], #author-photo img[src]").src;
			if (chatimg.startsWith("data:image/gif;base64")) { 
				await delay(500);//console.log(ele);
				chatimg = document.querySelector("#"+ele.id+" #author-photo img[src]:not([src^='data:image/gif;base64'])") || "";
				if (chatimg){
					chatimg = chatimg.src;
				}
			}
		} catch (e) {
			//console.log(e);
			chatimg = "";
		}
		if (ele.hasAttribute("is-deleted")) {
			deleteThis(ele);
			return 2;
		}
		
		if (chatimg){
			chatimg = chatimg.replace("=s32-", "=s64-"); 
			avatarHistory.set(chatname, chatimg);
		} else {
			chatimg = avatarHistory.get(chatname) || "";
			// console.log("no image..", chatimg);
		}

		var chatdonation = "";
		try {
			chatdonation = getYouTubeDonationAmount(ele);
		} catch (e) {}

		var chatmembership = "";
		try {
			chatmembership = ele.querySelector(".yt-live-chat-membership-item-renderer #header-subtext").innerHTML;
			member = true;
		} catch (e) {}
		
		
/* 		var treatAsMemberChat = false;
		if (settings.allmemberchat && member) {
			treatAsMemberChat = true;
		} else if (chatmembership) {
			treatAsMemberChat = true;
		} */
		
		var treatAsMemberChat = false;
		
		if (settings.limitedyoutubememberchat && member){
			if (chatmembership) {
				treatAsMemberChat = true;
			}
		} else if (member) {
			treatAsMemberChat = true;
		} else if (chatmembership) {
			treatAsMemberChat = true;
		}
		
		var chatsticker = "";
		try {
			chatsticker = ele.querySelector(".yt-live-chat-paid-sticker-renderer #sticker>#img[src]").src;
		} catch (e) {}

		if (chatsticker) {
			try {
				chatdonation = chatdonation || getYouTubeDonationAmount(ele);
			} catch (e) {}
		}

		var isPaidChatNode = isYouTubePaidChatNode(ele);
		if (isPaidChatNode && !chatdonation) {
			if (retryYouTubeMessageWhenReady(ele, eventType)) {
				return 11;
			}
			chatdonation = getTranslation("donation", "DONATION");
		}

		var chatbadges = [];  
		try {
			ele.querySelectorAll(".yt-live-chat-author-badge-renderer img, .yt-live-chat-author-badge-renderer svg").forEach(img => {
				if (img.tagName.toLowerCase() == "img") {
					var html = {};
					
					let badgesrc = img.src.trim();
					badgesrc = badgesrc.replaceAll("=w16-h16-", "=w48-h48-"); // increases the resolution of emojis
					badgesrc = badgesrc.replaceAll("=w24-h24-", "=w64-h64-");
					badgesrc = badgesrc.replaceAll("=s16-", "=s48-");
					badgesrc = badgesrc.replaceAll("=s24-", "=s48-");
					
					html.src = badgesrc;
					html.type = "img";
					chatbadges.push(html);
				} else if (img.tagName.toLowerCase() == "svg") {
					var html = {};
					img.style.fill = window.getComputedStyle(img).color;
					html.html = img.outerHTML;
					html.type = "svg";
					chatbadges.push(html);
				}
			});
			
			ele.querySelectorAll(".yt-spec-button-shape-next--icon-leading[aria-label]").forEach(img => {
			try {
				if (img.ariaLabel.startsWith("Like")){return;}
				if (img.ariaLabel.startsWith("Reply")){return;}
				var html = {};
				html.html = `
					<svg xmlns="http://www.w3.org/2000/svg" width="28" height="16" viewBox="0 0 28 16" fill="rgb(54, 0, 140)" stroke="rgb(255,255,255)" focusable="false" aria-hidden="true" style="width: 100%; height: 100%; background-color:rgb(54, 0, 140); border-radius:3px; margin:0 2px;">
					  <g fill="rgb(54, 0, 140)" stroke="rgb(255, 255, 255)">
						<path clip-rule="evenodd" d="M4.5 6 8 2l3.5 4L15 3.5V14H1V3.5L4.5 6ZM2 12v1h12v-1H2Zm12-1H2V5.443L4.656 7.34 8 3.52l3.344 3.821L14 5.443V11Z" fill-rule="evenodd"></path>
					  </g>
					  <text x="17" y="12" font-family="Arial, sans-serif" font-size="10" font-weight="lighter" fill="rgb(255,255,255)">${img.ariaLabel}</text>
					</svg>
				`;
				html.type = "svg";
				chatbadges.push(html);
			} catch(e) {
				// Handle error
			}
		});
			
		} catch (e) {}

		var hasDonation = "";
		if (chatdonation) {
			hasDonation = chatdonation;
		}
		if (jewelDonation && jewelDonation.hasDonation) {
			hasDonation = jewelDonation.hasDonation;
		}


		var giftedmemembership = ele.querySelector("#primary-text.ytd-sponsorships-live-chat-header-renderer");

		if (treatAsMemberChat || eventType === "giftpurchase" || eventType === "giftredemption") {
			if (eventType === "giftpurchase") {
			  try {
				var giftedBy = ele.querySelector("#primary-text");
				if (giftedBy) {
				  chatmessage = giftedBy.innerText.trim();
				  const giver = nameElement && nameElement.innerText.trim();
				  const notice = giver && chatmessage.startsWith(giver + " ") ? chatmessage.slice(giver.length) : chatmessage;
				  // A counter can be attached to the quantity, while a channel name can contain a standalone number.
				  const quantity = notice.match(/\b(?:gifted|sent|bought|purchased)\s+(\d+)\b/i) || notice.match(/(\d+)\s*(?:개|件|個)/);
				  if (quantity) {
					  giftCount = parseInt(quantity[1], 10);
				  } else {
					  const numbers = notice.match(/(?:^|\s)\d+(?=\s|$)/g);
					  giftCount = numbers && numbers.length === 1 ? parseInt(numbers[0], 10) : findSingleInteger(notice);
				  }
				  var membershipWord = giftCount > 1 ? getTranslation("membership-plural", "memberships") : getTranslation("membership-singular", "membership");
				  subtitle = (giftCount || 1) + " " + membershipWord;
				  hasMembership = "gift_giver";
				  eventType = "giftpurchase";
				}
			  } catch (e) {
				console.error("Error processing gift purchase:", e);
			  }
			} else if (eventType === "giftredemption") {
			  try {
				var messageElement = ele.querySelector("#message");
				if (messageElement) {
				  chatmessage = messageElement.innerText.trim();
				  eventType = "giftredemption";
				  var gifterElement = messageElement.querySelector(".bold.italic");
				  if (gifterElement) {
					subtitle = getTranslation("gifted-by", "Gifted by") + " " + gifterElement.innerText;
				  }
				  hasMembership = getTranslation("membership", "MEMBERSHIP");
				}
			  } catch (e) {
				console.error("Error processing gift redemption:", e);
			  }
			} else if (chatmessage) {
				if (!eventType && ele.tagName === "YT-LIVE-CHAT-MEMBERSHIP-ITEM-RENDERER") {
					eventType = "membermilestone";
				}
				//if (mod) {
				//	hasMembership = chatmembership || getTranslation("moderator-chat", "MODERATOR");
				//} else {
				hasMembership = chatmembership || getTranslation("member-chat", "MEMBERSHIP");
				//}
				var membershipLength = ele.querySelector("#header-subtext.yt-live-chat-membership-item-renderer, #header-primary-text.yt-live-chat-membership-item-renderer") || false;
				if (membershipLength) {
					membershipLength = getAllContentNodes(membershipLength);
					membershipLength = findSingleInteger(membershipLength);
				}
				if (membershipLength) {
					if (membershipLength == 1) {
						subtitle = membershipLength + " " + getTranslation("month", "month");
					} else {
						subtitle = membershipLength + " " + getTranslation("months", "months");
					}
				}
			} else if (giftedmemembership) {
			  hasMembership = getTranslation("sponsorship", "SPONSORSHIP");
			  chatmessage = getAllContentNodes(giftedmemembership);
			  eventType = "sponsorship";

			} else {
				// Consolidated handler for new members, renewals, and upgrades.
				try {
					const headerSubtext = ele.querySelector("#header-subtext");
					const headerText = ele.querySelector("#header-primary-text");
					
					// Check if this is specifically a new member welcome (has subtext but no message content)
					const hasEmptyMessage = !ele.querySelector("#message")?.textContent?.trim();
					const isNewMemberStructure = headerSubtext && hasEmptyMessage && 
					                            ele.hasAttribute("show-only-header") && 
					                            ele.hasAttribute("modern");

					if (headerSubtext) {
						const subtextContent = getAllContentNodes(headerSubtext);
						// The chat message can contain markup. The membership level is plain text.
						const levelText = headerSubtext.textContent.trim() || subtextContent;

						if (subtextContent.toLowerCase().includes("upgraded")) {
							chatmessage = subtextContent;
							hasMembership = getTranslation("member-chat", "MEMBERSHIP");
							eventType = "resub";
							const tierMatch = levelText.match(/to\s+(.+?)(?:\s*!)?$/i);
							if (tierMatch && tierMatch[1]) {
								subtitle = tierMatch[1].trim();
							}
						} else if (subtextContent.toLowerCase().includes("welcome to") || subtextContent.toLowerCase().includes("willkommen bei")) {
							chatmessage = subtextContent;
							hasMembership = getTranslation("member-chat", "MEMBERSHIP");
							eventType = "sponsorship";
							// Updated regex to handle both English and German patterns
							const tierMatch = levelText.match(/(?:welcome to|willkommen bei)\s+(.+?)(?:\s*!)?$/i);
							if (tierMatch && tierMatch[1]) {
								subtitle = tierMatch[1].trim();
							}
						} else if (isNewMemberStructure && subtextContent) {
							// Structure-based detection for new members in any language
							// Only triggers for membership items with the specific structure
							chatmessage = subtextContent;
							hasMembership = getTranslation("member-chat", "MEMBERSHIP");
							eventType = "sponsorship";
							// Try to extract channel/tier name - look for text after common prepositions
							const tierMatch = levelText.match(/(?:(?:^|\s)(?:bun\s+venit\s+la|maligayang\s+pagdating\s+sa|to|bei|à|a|para|для|у|na|في|में)|へ|に|에)\s+(.+?)(?:\s*[!.。！])?$/i);
							if (tierMatch && tierMatch[1]) {
								subtitle = tierMatch[1].trim();
							}
						} else if (headerText) {
							chatmessage = getAllContentNodes(headerText);
							hasMembership = getTranslation("member-chat", "MEMBERSHIP");
							const monthMatch = chatmessage.match(/(\d+)\s+month/);
							if (monthMatch && monthMatch[1]) {
								const months = parseInt(monthMatch[1]);
								subtitle = months === 1 ? `${months} ${getTranslation("month", "month")}` : `${months} ${getTranslation("months", "months")}`;
							}
							if (subtextContent) {
								subtitle = (subtitle ? subtitle + " - " : "") + subtextContent;
							}
						}
					} else if (headerText) {
						chatmessage = getAllContentNodes(headerText);
						hasMembership = getTranslation("member-chat", "MEMBERSHIP");
						const monthMatch = chatmessage.match(/(\d+)\s+month/);
						if (monthMatch && monthMatch[1]) {
							const months = parseInt(monthMatch[1]);
							subtitle = months === 1 ? `${months} ${getTranslation("month", "month")}` : `${months} ${getTranslation("months", "months")}`;
						}
					}
				} catch (e) {
					console.error("Error processing membership item:", e);
				}
			}

			if (!hasMembership) {
				if (member) {
					hasMembership = getTranslation("member-chat", "MEMBERSHIP");
				} //else if (mod) {
				//	hasMembership = getTranslation("moderator-chat", "MODERATOR");
				//}
			}
		} else if (!chatmessage && giftedmemembership) {
			eventType = "sponsorship";
			chatmessage = getAllContentNodes(giftedmemembership);
			hasMembership = getTranslation("sponsorship", "SPONSORSHIP");
		} else if (!chatmessage && chatmembership) {
			chatmessage = chatmembership;
		} else if (eventType === "jeweldonation") {
			try {
				jewelDonation = jewelDonation || getYouTubeJewelDonationDetails(ele);
				if (jewelDonation) {
				  hasDonation = jewelDonation.hasDonation;
				  if (!chatmessage) {
					chatmessage = jewelDonation.chatmessage;
				  }
				  if (!chatname && jewelDonation.chatname) {
					chatname = escapeHtml(jewelDonation.chatname);
				  }
				  if (!subtitle && jewelDonation.giftName) {
					subtitle = escapeHtml(jewelDonation.giftName);
				  }
				  // textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				  if (chatmessage && !settings.textonlymode){
					chatmessage += ' <svg xmlns="http://www.w3.org/2000/svg" style="fill: red;" viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M19.28 3.61c-.96-.81-2.51-.81-3.47 0-.68.58-1.47 2.66-1.81 3.64-.34-.98-1.13-3.06-1.81-3.64-.96-.81-2.51-.81-3.47 0-.96.81-.96 2.13 0 2.94.62.53 2.7 1.12 3.94 1.45H5v13h14V8h-3.66c1.24-.32 3.32-.92 3.94-1.45.96-.81.96-2.13 0-2.94zM6 9h8v6H6V9zm0 11v-4h8v4H6zm12 0h-3v-4h3v4zm0-11v6h-3V9h3zM9.43 5.89c-.58-.43-.58-1.13 0-1.57.29-.21.67-.32 1.05-.32s.76.11 1.04.32c.39.29 1.02 1.57 1.48 2.68-1.48-.35-3.18-.82-3.57-1.11zm9.14 0c-.39.29-2.09.76-3.57 1.11.46-1.11 1.09-2.39 1.48-2.68.29-.21.67-.32 1.04-.32.38 0 .76.11 1.04.32.58.44.58 1.14.01 1.57z"></path></svg>';
				  }
				}
			} catch (e) {
			  console.error("Error processing jewel donation:", e);
			}
		}
		
		
		if (settings.memberchatonly && !hasMembership){
			return 9;
		}

		if (chatsticker) {
			if (!eventType) {
				eventType = "supersticker";
			}
			// A Super Sticker is standalone paid media; render it once through contentimg.
			chatmessage = "";
		}

		var backgroundColor = "";

		var textColor = "";
		if (ele.style.getPropertyValue("--yt-live-chat-paid-message-primary-color")) {
			backgroundColor = ele.style.getPropertyValue("--yt-live-chat-paid-message-primary-color");
			textColor = "#111;";
		}

		if (ele.style.getPropertyValue("--yt-live-chat-sponsor-color")) {
			backgroundColor = ele.style.getPropertyValue("--yt-live-chat-sponsor-color");
			textColor = "#111;";
		}
		
		
		

		srcImg = document.querySelector("#input-panel");
		if (srcImg) {
			srcImg = srcImg.querySelector("#img[src]");
			if (srcImg) {
				srcImg = srcImg.src || "";
			} else {
				srcImg = "";
			}
		} else {
			srcImg = "";
		}

		if (!chatmessage && !hasDonation) {
			let donat = ele.querySelector("#text.yt-live-chat-donation-announcement-renderer");
			if (donat){
				chatmessage = getAllContentNodes(donat).trim();
				eventType = "donation";
				if (chatmessage.split(" donated ").length>=2){
					hasDonation = chatmessage.split(" donated ").pop().trim();
				}
			}
			
			if (!chatmessage){
				retryYouTubeMessageWhenReady(ele, eventType);
				return 10;
			}
		}
		
		chatmessage = chatmessage.trim();
		chatmessage = chatmessage.replaceAll("=w16-h16-", "=w48-h48-"); // increases the resolution of emojis
		chatmessage = chatmessage.replaceAll("=w24-h24-", "=w64-h64-");
		chatmessage = chatmessage.replaceAll("=s16-", "=s48-");
		chatmessage = chatmessage.replaceAll("=s24-", "=s48-");
		
		if (isHTMLElement(chatmessage)){
			//console.error(chatmessage);
			chatmessage = escapeHtml(chatmessage.textContent.trim());
		} else if (isObject(chatmessage)){
			//console.error(chatmessage);
			chatmessage = "";
		}

		var originalMessage = "";
		var replyLabel = "";
		if (!settings.excludeReplyingTo && chatmessage) {
			const baseMessagePlain = stripHtmlContent(chatmessage);
			const replyInfo = extractReplyDetails(ele, baseMessagePlain);
			if (replyInfo && replyInfo.label) {
				replyLabel = replyInfo.label;
				originalMessage = chatmessage;
				const replyPlainText = replyInfo.text || replyLabel;
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (settings.textonlymode) {
					const prefix = replyLabel ? `${replyLabel}: ` : "";
					const combined = `${prefix}${baseMessagePlain}`.trim();
					chatmessage = combined || baseMessagePlain || replyPlainText || replyLabel || chatmessage;
				} else {
					const safeReply = escapeHtml(replyLabel);
					chatmessage = "<i><small>" + safeReply + ":&nbsp;</small></i> " + chatmessage;
				}
			}
		}
		
		if (!chatname && chatmessage.startsWith("Subscribers-only mode.")){
			return;
		}
		
		if (!chatname && !chatimg && !eventType && !hasDonation && !donoValue && !hasMembership){
			return;
		}
		
		var data = {};
		data.chatname = chatname;
		data.nameColor = nameColor;
		data.chatbadges = chatbadges;
		data.backgroundColor = backgroundColor;
		data.textColor = textColor;
		data.chatmessage = chatmessage;
		data.chatimg = chatimg;
		if (replyLabel) {
			data.initial = replyLabel;
		}
		if (originalMessage) {
			data.reply = originalMessage;
		}
		data.hasDonation = hasDonation;
		if (donoValue){
			data.donoValue = donoValue;
		}
		data.membership = hasMembership;
		if (mod){
			data.mod = mod;
		}
		if (member){
			data.member = member;
		}
		data.subtitle = subtitle;
		if (giftCount) data.giftCount = giftCount;
		if (videoId){
			data.videoid = videoId;
		}
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "youtube"; 
		if (chatsticker) {
			data.contentimg = chatsticker;
		} else if (jewelDonation && jewelDonation.giftUrl) {
			data.contentimg = jewelDonation.giftUrl;
		}
		if (jewelDonation && jewelDonation.meta) {
			data.meta = Object.assign({}, data.meta, jewelDonation.meta);
		}
		messageId = getYouTubeMessageId(ele);
		if (messageId) {
			data.meta = Object.assign({}, data.meta, { messageId: messageId });
		}
		addYouTubeAuthor(data, ele);
		
		if (channelName){
			data.sourceName = channelName;
		}
		if (channelThumbnail){
			data.sourceImg = channelThumbnail;
		}
		
		if (youtubeShorts){
			data.type = "youtubeshorts";
		}
		
		//console.log(data);
		
		if (data.hasDonation){
			data.title = getTranslation("donation", "DONATION");
			if (!data.chatmessage && !chatsticker){
				data.chatmessage = getCustomDonationThankYouText();
				if (!eventType){
					eventType = "thankyou";
				}
			}
		}
		
		if (eventType) {
			data.event = eventType;
		}
		
		//if (eventType){
			//console.log(data);
		//}

		sendYouTubeMessage(data, ele);
	}
	var settings = {};
	var youtubeSettingsLoaded = false;
	var BTTV = false;
	var videosMuted = false;
	var SEVENTV = false;
	var FFZ = false;
	
	function containsShorts(url) {
		const urlObj = new URL(url);
		const searchParams = new URLSearchParams(urlObj.search);
		const hasShortsParam = searchParams.has('shorts');
		const hasShortsPath = urlObj.pathname.includes('/shorts');
		return hasShortsParam || hasShortsPath;
	}
	
	var youtubeShorts = false;
	if (containsShorts(window.location.href)){
		youtubeShorts = true;
	}
	
	chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
		try {
			if ("getSource" == request){sendResponse("youtube");	return;	}
			if (request === "hasYouTubeGiveawayInput") {
				const input = document.querySelector('yt-live-chat-text-input-field-renderer div#input[contenteditable]') ||
					document.querySelector("div#input");
				sendResponse(input && input.isContentEditable && input.getAttribute("aria-disabled") !== "true" ? "ready" : "unavailable");
				return;
			}
			if ("focusChat" == request) {
				const editableInput = document.querySelector('yt-live-chat-text-input-field-renderer div#input[contenteditable]');
				if (editableInput) {
					editableInput.focus();
					simulateFocus(editableInput);
					if ((editableInput.textContent && editableInput.textContent.length) || editableInput.childNodes.length) {
						editableInput.textContent = "";
						try {
							editableInput.replaceChildren();
						} catch (e) {}
						try {
							const inputEvent = new InputEvent("input", { bubbles: true, cancelable: true });
							editableInput.dispatchEvent(inputEvent);
						} catch (e) {}
					}
					sendResponse(true);
					return;
				}
				const fallbackInput = document.querySelector("div#input");
				if (fallbackInput) {
					fallbackInput.focus();
					simulateFocus(fallbackInput);
				}
				sendResponse(true);
				return;
			}
			if (typeof request === "object") {
				if (request.youtubeMessageResponse) {
					receiveMessageReply(request.youtubeMessageResponse.requestId, request.youtubeMessageResponse);
					sendResponse(true);
					return;
				}
				
				if ("state" in request) {
					isExtensionOn = request.state;
				}
				
				if ("settings" in request) {
					settings = request.settings;
					youtubeSettingsLoaded = true;
					sendResponse(true);
					if (settings.bttv) {
						chrome.runtime.sendMessage(chrome.runtime.id, { getBTTV: true }, function (response) {});
					}
					if (settings.seventv) {
						chrome.runtime.sendMessage(chrome.runtime.id, { getSEVENTV: true }, function (response) {});
					}
					if (settings.ffz) {
						chrome.runtime.sendMessage(chrome.runtime.id, { getFFZ: true }, function (response) {});
					}
					if (settings.delayyoutube){
						captureDelay = 3200;
						//console.log(captureDelay);
					} else {
						captureDelay = 200;
						//console.log(captureDelay);
					}
					// Apply or remove larger font when settings change
					if (settings.youtubeLargerFont) {
						applyLargerFont();
					} else {
						removeLargerFont();
					}
					return;
				}
				if ("SEVENTV" in request) {
					SEVENTV = request.SEVENTV;
					//console.log(SEVENTV);
					sendResponse(true);
					mergeEmotes();
					return;
				}
				if ("BTTV" in request) {
					BTTV = request.BTTV;
					//console.log(BTTV);
					sendResponse(true);
					mergeEmotes();
					return;
				}
				if ("FFZ" in request) {
					FFZ = request.FFZ;
					//console.log(FFZ);
					sendResponse(true);
					mergeEmotes();
					return;
				}

				if ("muteWindow" in request) {
					if (request.muteWindow) {
						clearInterval(videosMuted);
						videosMuted = setInterval(function () {
							document.querySelectorAll("video").forEach(v => {
								v.muted = true;
								v.pause();
							});
						}, 1000);
						document.querySelectorAll("video").forEach(v => {
							v.muted = true;
							v.pause();
						});
						sendResponse(true);
						return;
					} else {
						if (videosMuted) {
							clearInterval(videosMuted);
							document.querySelectorAll("video").forEach(v => {
								v.muted = false;
								v.play();
							});
						} else {
							clearInterval(videosMuted);
						}
						videosMuted = false;
						sendResponse(true);
						return;
					}
				}
			}
		} catch (e) {}
		sendResponse(false);
	});

	var captureDelay = 200;

	chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, function (response) {
		// {"state":isExtensionOn,"streamID":channel, "settings":settings}
		
		if (!response){return;}
		
		if ("state" in response){
			isExtensionOn = response.state;
		}
		
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if ("settings" in response) {
			settings = response.settings;
			youtubeSettingsLoaded = true;

			if (settings.bttv && !BTTV) {
				chrome.runtime.sendMessage(chrome.runtime.id, { getBTTV: true }, function (response) {
					//	console.log(response);
				});
			}
			if (settings.seventv && !SEVENTV) {
				chrome.runtime.sendMessage(chrome.runtime.id, { getSEVENTV: true }, function (response) {
					//	console.log(response);
				});
			}
			if (settings.ffz && !FFZ) {
				chrome.runtime.sendMessage(chrome.runtime.id, { getFFZ: true }, function (response) {
					//	console.log(response);
				});
			}

			if (settings.delayyoutube){
				captureDelay = 2000;
				//console.log(captureDelay);
			} else {
				captureDelay = 200;
				//console.log(captureDelay);
			}

			// Apply larger font if enabled on startup
			if (settings.youtubeLargerFont) {
				applyLargerFont();
			}
		}
	});
	
	function checkType(ele, callback) {
	  // Handle redirect banners (YouTube Raids) specifically before skipping other banners
	  if (ele.tagName == "yt-live-chat-banner-redirect-renderer".toUpperCase()) {
		callback(ele, "redirect");
		return;
	  }
	  if (getYouTubeJewelDonationNode(ele)) {
		callback(ele, "jeweldonation");
		return;
	  }
	  if (ele && ele.classList && ele.classList.contains("yt-live-chat-banner-renderer")) {
		return;
	  } else if (ele.tagName == "yt-live-chat-text-message-renderer".toUpperCase()) {
		callback(ele);
	  } else if (ele.tagName == "yt-live-chat-paid-message-renderer".toUpperCase()) {
		callback(ele, "superchat");
	  } else if (ele.tagName == "yt-live-chat-membership-item-renderer".toUpperCase()) {
		if (ele.hasAttribute("show-only-header") && ele.hasAttribute("modern")) {
		  callback(ele, "membershiprenewal");
		} else {
		  callback(ele);
		}
	  } else if (ele.tagName == "yt-live-chat-paid-sticker-renderer".toUpperCase()) {
		callback(ele, "supersticker");
	  } else if (ele.tagName == "ytd-sponsorships-live-chat-gift-redemption-announcement-renderer".toUpperCase()) {
		callback(ele, "giftredemption");
	  } else if (ele.tagName == "ytd-sponsorships-live-chat-gift-purchase-announcement-renderer".toUpperCase()) {
		callback(ele, "giftpurchase");
	  } else if (ele.tagName == "yt-gift-message-view-model".toUpperCase()) {
		callback(ele, "jeweldonation");
	  } else if (ele.tagName.startsWith("ytd-sponsorship") || ele.tagName.startsWith("yt-live-chat")) {
		callback(ele);
	  } else if (ele.tagName && (ele.tagName.startsWith("YTD-SPONSORSHIP") || ele.tagName.startsWith("YT-LIVE-CHAT"))) {
		callback(ele);
	  } else if (ele.tagName == "ytd-sponsorships-live-chat-header-renderer".toUpperCase()) {
		callback(ele, "sponsorship");
	  }
	}

	function onElementInserted(target, callback) {
	  //console.log(target);
	  var onMutationsObserved = function (mutations) {
		mutations.forEach(function (mutation) {
		  if (mutation.target !== target) {
			// YouTube can insert a row before assigning its ID, author or text.
			// Only revisit incomplete rows; edits to delivered messages are not new chat.
			var row = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
			while (row && row.parentElement !== target) row = row.parentElement;
			if (row && row.ssnYouTubePending) checkType(row, callback);
			return;
		  }
		  //console.log(mutation.addedNodes);
		  if (mutation.removedNodes.length) {
			for (var j = 0, jlen = mutation.removedNodes.length; j < jlen; j++) {
			  try {
				var previousRemovedSibling = j > 0 ? mutation.removedNodes[j - 1] : mutation.previousSibling;
				var nextRemovedSibling = (j + 1) < jlen ? mutation.removedNodes[j + 1] : mutation.nextSibling;
				rememberRemovedYouTubeJewelDonationSlot(mutation.removedNodes[j], previousRemovedSibling, nextRemovedSibling);
			  } catch (e) {}
			}
		  }
		  if (mutation.addedNodes.length) {
			for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
			  try {
				var previousAddedSibling = i > 0 ? mutation.addedNodes[i - 1] : mutation.previousSibling;
				var nextAddedSibling = (i + 1) < len ? mutation.addedNodes[i + 1] : mutation.nextSibling;
				rememberInsertedYouTubeJewelDonationSlot(mutation.addedNodes[i], previousAddedSibling, nextAddedSibling);
				checkType(mutation.addedNodes[i], callback);
			  } catch (e) {}
			}
		  }
		});
	  };
	  if (!target) {
		return;
	  }
	  var config = {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["id"]};
	  var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
	  var observer = new MutationObserver(onMutationsObserved);
	  observer.observe(target, config);
	  return observer;
	}

	console.log("Social Stream Ninja inserted");
	var marked = false;
	var largerFontApplied = false;
	var youtubeChatObserver = null;
	var youtubeDeletionObserver = null;
	var youtubeChatStructureObserver = null;
	var youtubeReactionObserver = null;
	var youtubeReactionObserverTarget = null;
	var youtubeBannerObserver = null;
	var youtubeBannerObserverTarget = null;
	var youtubeNetworkReactions = false;
	var youtubeReactionSequence = 0;
	var youtubeReactionImages = new Map();
	var youtubeEffectHistoryKey = "ssn_youtube_effects:" + videoId;
	var youtubeEffectHistory = new Set();
	try {
		var savedEffects = JSON.parse(sessionStorage.getItem(youtubeEffectHistoryKey) || "[]");
		if (Array.isArray(savedEffects)) youtubeEffectHistory = new Set(savedEffects.slice(-200));
	} catch (e) {}
	var youtubeGiftOverlayObserver = null;
	var youtubeGiftOverlayObserverTarget = null;
	var youtubeObservedItems = null;
	var youtubeObservedItemsHost = null;
	var youtubeChatHadMessages = false;
	var youtubeEmptySince = 0;
	var youtubeLastObserverRefreshAt = 0;
	var youtubeObserverRefreshCooldownMs = 4000;
	var youtubeLastAutoScrollAt = 0;
	var youtubeAutoScrollCooldownMs = 250;
	var youtubeAutoScrollDelayMs = 3000;
	var youtubeAutoScrollTimer = null;
	var youtubeAutoScrollOffBottomSince = 0;
	var youtubeLastChatActivityAt = Date.now();
	var youtubeLiveChatActivityCount = 0;
	var youtubeRecentChatActivityTimes = [];
	var youtubeLastResourceCount = 0;
	var youtubeResourceActivitySampled = false;
	var youtubeLastResourceActivityAt = Date.now();
	var youtubeResourceObserver = null;
	var youtubeStaleReloadMinMs = 60 * 1000;
	var youtubeStaleReloadMaxMs = 5 * 60 * 1000;
	var youtubeStaleReloadActivityWindowMs = 5 * 60 * 1000;
	var youtubeStaleReloadResourceGraceMs = 90 * 1000;
	var youtubeStaleReloadMinMessages = 3;
	var youtubeStaleReloadStorageKey = "ssn_youtube_stale_reload_times";
	var youtubeStaleReloadWindowMs = 60 * 60 * 1000;
	var youtubeStaleReloadMaxPerWindow = 60;

	var youtubeChatThemeAttempt = "";

	async function syncYouTubeChatTheme() {
		if (!/^(www\.)?youtube\.com$/.test(location.hostname) || location.pathname !== "/live_chat") return;
		var root = document.documentElement;
		var baseCSS = document.querySelector('link#base-css[rel="stylesheet"]');
		if (!root || !baseCSS || !baseCSS.sheet) return;
		var dark = root.hasAttribute("dark");
		var background = getComputedStyle(root).getPropertyValue("--yt-live-chat-background-color").trim().toLowerCase();
		if (!(dark ? /^#fff(?:fff)?$/.test(background) : background === "#0f0f0f")) {
			youtubeChatThemeAttempt = "";
			return;
		}
		var theme = dark ? "1" : "0";
		if (youtubeChatThemeAttempt === theme) return;
		youtubeChatThemeAttempt = theme;
		var originalCSS = baseCSS.href;
		try {
			// Device theme can change the text without changing YouTube's token stylesheet.
			// Request the matching palette without reloading chat or saving a theme preference.
			var url = new URL(location.href);
			url.searchParams.set("dark_theme", theme);
			var response = await fetch(url.href);
			if (!response.ok || new URL(response.url).origin !== location.origin) return;
			var themeDocument = parseSafeHTMLDocument(await response.text());
			var themeCSS = themeDocument && themeDocument.querySelector('link#base-css[rel="stylesheet"]');
			if (!themeCSS || !themeCSS.getAttribute("href")) return;
			var cssURL = new URL(themeCSS.getAttribute("href"), response.url);
			if (cssURL.origin !== location.origin || !cssURL.pathname.startsWith("/s/")) return;
			if (root.hasAttribute("dark") !== dark || !baseCSS.isConnected || baseCSS.href !== originalCSS) return;
			var replacement = baseCSS.cloneNode(false);
			replacement.removeAttribute("id");
			replacement.media = "not all";
			replacement.onload = function () {
				replacement.onload = null;
				replacement.onerror = null;
				if (root.hasAttribute("dark") !== dark || !baseCSS.isConnected || baseCSS.href !== originalCSS) {
					replacement.remove();
					return;
				}
				replacement.media = baseCSS.media;
				replacement.id = baseCSS.id;
				baseCSS.replaceWith(replacement);
			};
			replacement.onerror = function () { replacement.remove(); };
			replacement.href = cssURL.href;
			baseCSS.after(replacement);
		} catch (e) {}
	}

	function applyYouTubeChatBackgroundFix() {
		if (typeof window.__SSAPP_TAB_ID__ === "undefined") {
			return;
		}
		syncYouTubeChatTheme();
		if (!document.head || document.getElementById("ssn-youtube-chat-background-fix")) {
			return;
		}
		var style = document.createElement("style");
		style.id = "ssn-youtube-chat-background-fix";
		style.textContent = `
			html,
			body,
			yt-live-chat-app,
			yt-live-chat-renderer,
			#input-panel > yt-live-chat-message-renderer,
			yt-live-chat-goal-banner-view-model,
			yt-live-chat-ticker-creator-goal-view-model,
			yt-creator-goal-progress-flow-view-model,
			yt-creator-goal-set-up-flow-view-model {
				background-color: var(--yt-live-chat-background-color, #0f0f0f) !important;
			}
			yt-live-chat-text-message-renderer[author-is-owner]:not([enable-banner-update]) {
				background-color: var(--yt-live-chat-background-color, #0f0f0f) !important;
			}
			yt-live-chat-text-message-renderer[author-is-owner]:not([enable-banner-update]) #menu {
				background: linear-gradient(
					to right,
					transparent 0,
					var(--yt-live-chat-background-color, #0f0f0f) 100%
				) !important;
			}
		`;
		document.head.appendChild(style);
	}

	try {
		if (performance && performance.setResourceTimingBufferSize) {
			performance.setResourceTimingBufferSize(10000);
		}
		if (typeof PerformanceObserver === "function") {
			youtubeResourceObserver = new PerformanceObserver(function (list) {
				if (list.getEntries().length) youtubeLastResourceActivityAt = Date.now();
			});
			youtubeResourceObserver.observe({ entryTypes: ["resource"] });
		}
	} catch (e) { youtubeResourceObserver = null; }

	function applyLargerFont() {
		if (!largerFontApplied) {
			var style = document.createElement("style");
			style.id = "youtube-larger-font-style";
			style.textContent = `
				yt-live-chat-text-message-renderer {
					font-size: 24px !important;
				}
			`;
			document.head.appendChild(style);
			largerFontApplied = true;
		}
	}

	function removeLargerFont() {
		if (largerFontApplied) {
			var styleElement = document.getElementById("youtube-larger-font-style");
			if (styleElement) {
				styleElement.remove();
			}
			largerFontApplied = false;
		}
	}

	function getYouTubeChatItemsElement() {
		let ele = document.querySelector("yt-live-chat-app #items.yt-live-chat-item-list-renderer");
		if (!ele && document.querySelector("iframe") && !(document.querySelector("iframe[src]") && document.querySelector("iframe[src]").src.includes("truffle.vip"))) {
			ele = document.querySelector("iframe")?.contentWindow?.document?.body?.querySelector("#chat-messages #chat #contents > #item-scroller > #item-offset > #items.yt-live-chat-item-list-renderer");
		}
		return ele || null;
	}

	function getYouTubeChatItemsHost(ele) {
		if (!ele) {
			return null;
		}
		try {
			if (ele.parentElement && ele.parentElement.id === "item-offset") {
				return ele.parentElement;
			}
		} catch (e) {}
		return ele.parentElement || null;
	}

	function getYouTubeChatScrollerElement(ele) {
		var doc = (ele && ele.ownerDocument) ? ele.ownerDocument : document;
		var scroller = null;
		try {
			if (ele && typeof ele.closest === "function") {
				scroller = ele.closest("#item-scroller");
			}
		} catch (e) {}
		if (!scroller) {
			try {
				scroller = doc.querySelector("yt-live-chat-item-list-renderer #item-scroller, #chat-messages #item-scroller, #item-scroller");
			} catch (e) {}
		}
		return scroller || null;
	}

	function shouldKeepYouTubeChatAtBottom() {
		return !!(youtubeSettingsLoaded && isExtensionOn && !settings.disableYoutubeAutoScroll);
	}

	function isYouTubeChatNearBottom(ele) {
		var scroller = getYouTubeChatScrollerElement(ele);
		var target = scroller || ele;
		try {
			return (target.scrollHeight - target.scrollTop - target.clientHeight) <= 80;
		} catch (e) {}
		return true;
	}

	function clickYouTubeShowMoreButton(ele) {
		var doc = (ele && ele.ownerDocument) ? ele.ownerDocument : document;
		var showMore = null;
		try {
			showMore = doc.querySelector("yt-live-chat-item-list-renderer #show-more button, #show-more button, #show-more");
		} catch (e) {}
		if (!showMore) {
			return false;
		}
		try {
			var wrapper = showMore.closest ? (showMore.closest("#show-more") || showMore) : showMore;
			var style = doc.defaultView && doc.defaultView.getComputedStyle ? doc.defaultView.getComputedStyle(wrapper) : null;
			if (wrapper.hidden || (style && (style.display === "none" || style.visibility === "hidden"))) {
				return false;
			}
		} catch (e) {}
		try {
			showMore.click();
			return true;
		} catch (e) {}
		return false;
	}

	function keepYouTubeChatAtBottom(ele, force) {
		if (!ele || !ele.isConnected || !shouldKeepYouTubeChatAtBottom()) {
			return;
		}
		var now = Date.now();
		if (!force && (now - youtubeLastAutoScrollAt) < youtubeAutoScrollCooldownMs) {
			return;
		}
		youtubeLastAutoScrollAt = now;
		var scroller = getYouTubeChatScrollerElement(ele);
		var target = scroller || ele;
		clickYouTubeShowMoreButton(ele);
		try {
			target.scrollTop = target.scrollHeight;
			if (typeof target.scrollTo === "function") {
				target.scrollTo(0, target.scrollHeight);
			}
			target.dispatchEvent(new Event("scroll", { bubbles: true }));
		} catch (e) {}
		try {
			if (ele.lastElementChild && typeof ele.lastElementChild.scrollIntoView === "function") {
				ele.lastElementChild.scrollIntoView(false);
			}
		} catch (e) {}
		try {
			var listRenderer = ele.closest && ele.closest("yt-live-chat-item-list-renderer");
			if (listRenderer && typeof listRenderer.scrollToBottom === "function") {
				listRenderer.scrollToBottom();
			} else if (listRenderer && typeof listRenderer.scrollToBottom_ === "function") {
				listRenderer.scrollToBottom_();
			}
		} catch (e) {}
		youtubeAutoScrollOffBottomSince = 0;
	}

	function scheduleYouTubeChatAutoScroll(ele) {
		if (!ele || !shouldKeepYouTubeChatAtBottom()) {
			return;
		}
		if (isYouTubeChatNearBottom(ele)) {
			youtubeAutoScrollOffBottomSince = 0;
			try {
				clearTimeout(youtubeAutoScrollTimer);
			} catch (e) {}
			youtubeAutoScrollTimer = null;
			return;
		}
		if (!youtubeAutoScrollOffBottomSince) {
			youtubeAutoScrollOffBottomSince = Date.now();
		}
		if (youtubeAutoScrollTimer) {
			return;
		}
		youtubeAutoScrollTimer = setTimeout(function () {
			youtubeAutoScrollTimer = null;
			if (!ele || !ele.isConnected || !shouldKeepYouTubeChatAtBottom()) {
				return;
			}
			if (isYouTubeChatNearBottom(ele)) {
				youtubeAutoScrollOffBottomSince = 0;
				return;
			}
			keepYouTubeChatAtBottom(ele, true);
		}, Math.max(0, youtubeAutoScrollDelayMs - (Date.now() - youtubeAutoScrollOffBottomSince)));
	}

	function markYouTubeChatActivity() {
		var now = Date.now();
		youtubeLastChatActivityAt = now;
		youtubeLiveChatActivityCount += 1;
		youtubeRecentChatActivityTimes.push(now);
		if (youtubeRecentChatActivityTimes.length > 30) {
			youtubeRecentChatActivityTimes.shift();
		}
	}

	function isYouTubeChatActivityNode(ele) {
		try {
			return !!(ele && ele.tagName && (
				ele.tagName.startsWith("YT-LIVE-CHAT-") ||
				ele.tagName.startsWith("YTD-SPONSORSHIPS-") ||
				ele.tagName === "YT-GIFT-MESSAGE-VIEW-MODEL"
			));
		} catch (e) {}
		return false;
	}

	function normalizeYouTubeEffectImageUrl(url) {
		url = normalizeDonationText(url);
		if (!url) {
			return "";
		}
		if (url.indexOf("//") === 0) {
			return "https:" + url;
		}
		return url;
	}

	function escapeYouTubeAttribute(value) {
		return String(value || "").replace(/[&<>"']/g, function (character) {
			return {
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&#039;"
			}[character];
		});
	}

	function sendYouTubeTargetedMessage(data, target) {
		if (!youtubeSettingsLoaded || !isExtensionOn || !data || !target) {
			return;
		}
		try {
			chrome.runtime.sendMessage(
				chrome.runtime.id,
				{
					message: data,
					target: target
				},
				function () {}
			);
		} catch (e) {}
	}

	function getYouTubeGiftAssetKey(url) {
		url = normalizeYouTubeEffectImageUrl(url);
		if (!url) {
			return "";
		}
		try {
			var path = url.split("?")[0].split("=")[0];
			var filename = path.split("/").pop() || "";
			return filename.replace(/\.(?:png|jpe?g|gif|webp)$/i, "").toLowerCase();
		} catch (e) {}
		return "";
	}

	function getYouTubeRecentGiftDetails(authorName) {
		var giftNodes = [];
		var normalizedAuthor = normalizeDonationText(authorName).replace(/^@/, "").toLowerCase();
		try {
			giftNodes = document.querySelectorAll("yt-live-chat-item-list-renderer #items > yt-gift-message-view-model");
		} catch (e) {
			return null;
		}
		for (var i = giftNodes.length - 1; i >= 0; i--) {
			var giftNode = giftNodes[i];
			var nodeAuthor = getYouTubeGiftElementText(giftNode, "#author-name-v2, #author-name").replace(/^@/, "");
			if (normalizedAuthor && nodeAuthor.toLowerCase() !== normalizedAuthor) {
				continue;
			}
			var message = getYouTubeGiftElementText(giftNode, "#message-v2, #message");
			var giftName = normalizeDonationText(message.replace(/^sent\s+/i, ""));
			var image = null;
			try {
				image = giftNode.querySelector("#gift-image img[src]");
			} catch (e) {}
			return {
				giftName: giftName,
				giftUrl: image ? normalizeYouTubeEffectImageUrl(image.getAttribute("src") || image.src || "") : ""
			};
		}
		return null;
	}

	function getYouTubeGiftAttribution(manager, animationUrl) {
		var attributions = [];
		var animationKey = getYouTubeGiftAssetKey(animationUrl);
		try {
			attributions = manager.querySelectorAll("ytls-gift-attribution-item-view-model");
		} catch (e) {
			return null;
		}
		if (!attributions.length) {
			return null;
		}
		var selected = attributions[attributions.length - 1];
		if (animationKey) {
			for (var i = attributions.length - 1; i >= 0; i--) {
				var candidateImage = attributions[i].querySelector(".ytlsGiftAttributionItemViewModelGiftImage[src]");
				if (candidateImage && getYouTubeGiftAssetKey(candidateImage.getAttribute("src") || candidateImage.src || "") === animationKey) {
					selected = attributions[i];
					break;
				}
			}
		}

		var authorNode = selected.querySelector(".ytlsGiftAttributionItemViewModelAuthorName");
		var avatarNode = selected.querySelector(".ytlsGiftAttributionItemViewModelAvatar img[src], avatar-view-model img[src]");
		var giftImageNode = selected.querySelector(".ytlsGiftAttributionItemViewModelGiftImage[src]");
		return {
			authorName: normalizeDonationText(authorNode ? authorNode.innerText || authorNode.textContent || "" : "").replace(/^@/, ""),
			avatarUrl: avatarNode ? normalizeYouTubeEffectImageUrl(avatarNode.getAttribute("src") || avatarNode.src || "") : "",
			giftUrl: giftImageNode ? normalizeYouTubeEffectImageUrl(giftImageNode.getAttribute("src") || giftImageNode.src || "") : "",
			description: normalizeDonationText(giftImageNode ? giftImageNode.getAttribute("alt") || "" : "")
		};
	}

	function emitYouTubeGiftOverlay(overlayNode) {
		if (!overlayNode || overlayNode.youtubeSocialStreamHandled) {
			return;
		}

		var animationImage = null;
		try {
			animationImage = overlayNode.querySelector("img[src]");
		} catch (e) {}
		if (!animationImage) {
			return;
		}
		var animationUrl = normalizeYouTubeEffectImageUrl(animationImage.getAttribute("src") || animationImage.src || "");
		if (!animationUrl) {
			return;
		}
		overlayNode.youtubeSocialStreamHandled = true;

		var manager = null;
		try {
			manager = overlayNode.closest("ytls-widget-overlay-manager");
		} catch (e) {}
		var attribution = manager ? getYouTubeGiftAttribution(manager, animationUrl) : null;
		var recentGift = getYouTubeRecentGiftDetails(attribution ? attribution.authorName : "");
		var giftName = recentGift && recentGift.giftName ? recentGift.giftName : "";
		var giftUrl = recentGift && recentGift.giftUrl ? recentGift.giftUrl : (attribution ? attribution.giftUrl : "");
		var animationDescription = normalizeDonationText(animationImage.getAttribute("alt") || "");
		var overlayWidget = null;
		try {
			overlayWidget = overlayNode.closest("ytls-interactivity-widget");
		} catch (e) {}

		var youtubeGiftMeta = {
			animationUrl: animationUrl,
			source: "dom_overlay"
		};
		if (giftName) {
			youtubeGiftMeta.giftName = giftName;
		}
		if (giftUrl) {
			youtubeGiftMeta.giftUrl = giftUrl;
		}
		if (animationDescription || (attribution && attribution.description)) {
			youtubeGiftMeta.animationDescription = animationDescription || attribution.description;
		}
		if (overlayWidget && overlayWidget.id) {
			youtubeGiftMeta.overlayId = overlayWidget.id;
		}

		sendYouTubeTargetedMessage({
			chatname: attribution ? attribution.authorName : "",
			chatmessage: "",
			chatimg: attribution ? attribution.avatarUrl : "",
			contentimg: animationUrl,
			hasDonation: "1 YouTube Gift",
			subtitle: giftName,
			// HTML-mode chatmessage may contain formatting/emotes; keep its normal HTML sanitization boundary.
			textonly: false,
			type: youtubeShorts ? "youtubeshorts" : "youtube",
			event: "jeweldonation",
			meta: {
				youtubeGift: youtubeGiftMeta
			}
		}, "gif");
	}

	function rememberYouTubeEffect(id) {
		if (youtubeEffectHistory.has(id)) return false;
		youtubeEffectHistory.add(id);
		if (youtubeEffectHistory.size > 200) youtubeEffectHistory.delete(youtubeEffectHistory.values().next().value);
		try { sessionStorage.setItem(youtubeEffectHistoryKey, JSON.stringify(Array.from(youtubeEffectHistory))); } catch (e) {}
		return true;
	}

	function processYouTubeRedirect(ele, historyOnly) {
		if (!ele || !ele.isConnected || !youtubeSettingsLoaded) return;
		var bannerText = ele.querySelector("#banner-text");
		if (!bannerText || !normalizeDonationText(bannerText.textContent)) return;
		var wrapper = ele.closest("yt-live-chat-banner-renderer") || ele;
		var model = window.ninjafy && (wrapper.data || (wrapper.__data && wrapper.__data.data));
		var nativeId = (model && model.actionId) || ele.id || "";
		if (wrapper.youtubeSocialStreamRedirect === nativeId) return;
		wrapper.youtubeSocialStreamRedirect = nativeId;
		if (nativeId && !rememberYouTubeEffect("redirect:" + nativeId)) return;
		if (historyOnly || !isExtensionOn || settings.customyoutubestate || ele.hasAttribute("is-deleted")) return;
		var redirector = bannerText.querySelector(".bold");
		var data = {
			chatname: redirector ? normalizeDonationText(redirector.textContent).replace(/^@/, "") : "",
			chatmessage: getAllContentNodes(bannerText),
			membership: getTranslation("redirect", "REDIRECT"),
			textonly: settings.textonlymode || false,
			type: "youtube",
			event: "redirect"
		};
		if (nativeId) data.meta = { messageId: nativeId };
		if (videoId) data.videoid = videoId;
		if (channelName) data.sourceName = channelName;
		if (channelThumbnail) data.sourceImg = channelThumbnail;
		sendYouTubeMessage(data, ele);
	}

	function observeYouTubeRedirects() {
		var target = document.querySelector("yt-live-chat-app");
		if (!target || target === youtubeBannerObserverTarget) return;
		if (youtubeBannerObserver) youtubeBannerObserver.disconnect();
		var firstBinding = !youtubeBannerObserverTarget;
		youtubeBannerObserverTarget = target;
		target.querySelectorAll("yt-live-chat-banner-redirect-renderer").forEach(function (ele) {
			processYouTubeRedirect(ele, firstBinding);
		});
		function scan(node) {
			if (node.nodeType !== 1) node = node.parentElement;
			if (!node) return;
			var banner = node.closest("yt-live-chat-banner-redirect-renderer");
			if (banner) processYouTubeRedirect(banner);
			node.querySelectorAll("yt-live-chat-banner-redirect-renderer").forEach(function (ele) {
				processYouTubeRedirect(ele);
			});
		}
		youtubeBannerObserver = new MutationObserver(function (mutations) {
			mutations.forEach(function (mutation) {
				var parent = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
				var banner = parent && parent.closest("yt-live-chat-banner-redirect-renderer");
				if (banner) processYouTubeRedirect(banner);
				mutation.addedNodes.forEach(scan);
			});
		});
		youtubeBannerObserver.observe(target, { childList: true, subtree: true, characterData: true });
	}

	function sendYouTubeReaction(reactionType, imageUrl, id) {
		var chatmessage = reactionType;
		if (!settings.textonlymode) {
			chatmessage = '<img class="youtube-live-reaction" src="' + escapeYouTubeAttribute(imageUrl) + '" alt="' + escapeYouTubeAttribute(reactionType) + '">';
		}
		sendYouTubeTargetedMessage({
			id: id,
			chatname: "YouTube Live",
			chatmessage: chatmessage,
			chatimg: "",
			contentimg: imageUrl,
			textonly: settings.textonlymode || false,
			type: youtubeShorts ? "youtubeshorts" : "youtube",
			event: "reaction",
			meta: {
				reactionType: reactionType,
				reactionImage: imageUrl,
				source: "youtube_live_reactions"
			}
		}, "reactions");
	}

	function captureYouTubeReactionResponse(payload) {
		var mutations = payload && payload.frameworkUpdates && payload.frameworkUpdates.entityBatchUpdate;
		mutations = mutations && mutations.mutations;
		if (!Array.isArray(mutations)) return;
		mutations.forEach(function (mutation) {
			var entity = mutation.payload && mutation.payload.emojiFountainDataEntity;
			if (!entity || !entity.updateTimeUsec || !Array.isArray(entity.reactionBuckets)) return;
			var batchId = "reaction:" + videoId + ":" + entity.updateTimeUsec;
			if (!rememberYouTubeEffect(batchId)) return;
			// Paused capture must not replay effects when resumed.
			if (!youtubeSettingsLoaded || !isExtensionOn || settings.customyoutubestate) return;
			entity.reactionBuckets.forEach(function (bucket, bucketIndex) {
				if (!Array.isArray(bucket.reactionsData)) return;
				bucket.reactionsData.forEach(function (reaction, reactionIndex) {
					var emoji = reaction.unicodeEmojiId || (reaction.videoReactionType === "VIDEO_REACTION_TYPE_LIKE" ? "\uD83D\uDC4D" : "");
					var count = Number(reaction.reactionCount);
					if (!emoji || !Number.isSafeInteger(count) || count <= 0) return;
					// A local emoji image also works in text-only mode and when YouTube's
					// signed-out chat omits the emoji picker and animation components.
					var imageKey = emoji.replace(/\uFE0F/g, "");
					var imageUrl = youtubeReactionImages.get(imageKey);
					if (!imageUrl) {
						var canvas = document.createElement("canvas");
						canvas.width = canvas.height = 72;
						var context = canvas.getContext("2d");
						context.font = '60px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
						context.textAlign = "center";
						context.textBaseline = "middle";
						context.fillText(emoji === "\u2764" ? "\u2764\uFE0F" : emoji, 36, 38);
						imageUrl = canvas.toDataURL("image/png");
						youtubeReactionImages.set(imageKey, imageUrl);
					}
					for (var i = 0; i < count; i++) {
						sendYouTubeReaction(emoji, imageUrl, batchId + ":" + bucketIndex + ":" + reactionIndex + ":" + i);
					}
				});
			});
		});
	}

	function observeYouTubeReactionResponses() {
		// SSApp injects into the page world. Extensions retain the DOM observer.
		if (!window.ninjafy || !/(^|\.)youtube\.com$/.test(location.hostname) || location.pathname !== "/live_chat") return;
		function isChatResponse(url) {
			try {
				var parsed = new URL(url, location.href);
				return parsed.origin === location.origin && parsed.pathname === "/youtubei/v1/live_chat/get_live_chat";
			} catch (e) { return false; }
		}
		var originalFetch = window.fetch;
		window.fetch = function () {
			var request = arguments[0];
			var matches = isChatResponse(request && request.url ? request.url : request);
			var result = originalFetch.apply(this, arguments);
			if (matches) result.then(function (response) {
				if (response.ok) response.clone().json().then(captureYouTubeReactionResponse).catch(function () {});
			}).catch(function () {});
			return result;
		};
		var originalOpen = XMLHttpRequest.prototype.open;
		XMLHttpRequest.prototype.open = function (method, url) {
			var result = originalOpen.apply(this, arguments);
			if (isChatResponse(url)) {
				this.addEventListener("load", function () {
					try {
						if (this.status >= 200 && this.status < 300 && isChatResponse(this.responseURL)) {
							captureYouTubeReactionResponse(this.responseType === "json" ? this.response : JSON.parse(this.responseText));
						}
					} catch (e) {}
				}, { once: true });
			}
			return result;
		};
		youtubeNetworkReactions = true;
	}

	observeYouTubeReactionResponses();

	function rememberYouTubeReactionImage(imageNode) {
		var emoji = (imageNode.getAttribute("alt") || "").trim();
		var url = normalizeYouTubeEffectImageUrl(imageNode.getAttribute("src") || "");
		if (url && /^\p{Extended_Pictographic}[\uFE0E\uFE0F\p{Emoji_Modifier}]*$/u.test(emoji)) {
			youtubeReactionImages.set(emoji.replace(/\uFE0F/g, ""), url);
		}
	}

	function emitYouTubeReactionImage(imageNode) {
		if (!imageNode) {
			return;
		}
		// Network batches supply the counts. Keep the matching artwork seen in the fountain.
		if (youtubeNetworkReactions && !imageNode.getAttribute("data-emoji-id")) {
			rememberYouTubeReactionImage(imageNode);
			return;
		}
		var sourceAttribute = imageNode.getAttribute("src");
		var imageUrl = normalizeYouTubeEffectImageUrl(sourceAttribute === null ? (imageNode.src || "") : sourceAttribute);
		if (!imageUrl) {
			imageNode.youtubeSocialStreamHandledUrl = "";
			return;
		}
		if (imageNode.youtubeSocialStreamHandledUrl === imageUrl) {
			return;
		}
		imageNode.youtubeSocialStreamHandledUrl = imageUrl;
		var reactionType = normalizeDonationText(imageNode.getAttribute("alt") || "") || "emoji";
		sendYouTubeReaction(reactionType, imageUrl, "reaction:" + messageReplyPrefix + (++youtubeReactionSequence));
	}

	function processYouTubeEffectMutationNode(node) {
		if (!node || node.nodeType !== 1) {
			return;
		}
		try {
			if (node.tagName === "YTLS-GIFT-OVERLAY-ITEM-VIEW-MODEL") {
				emitYouTubeGiftOverlay(node);
			}
			var parentGiftOverlay = node.closest("ytls-gift-overlay-item-view-model");
			if (parentGiftOverlay) {
				emitYouTubeGiftOverlay(parentGiftOverlay);
			}
			node.querySelectorAll("ytls-gift-overlay-item-view-model").forEach(function (overlayNode) {
				emitYouTubeGiftOverlay(overlayNode);
			});
		} catch (e) {}
		try {
			if (node.tagName === "IMG" && node.closest("yt-emoji-fountain-view-model #emoji-container")) {
				emitYouTubeReactionImage(node);
			}
			node.querySelectorAll("yt-emoji-fountain-view-model #emoji-container img[src]").forEach(function (imageNode) {
				emitYouTubeReactionImage(imageNode);
			});
		} catch (e) {}
	}

	function bindYouTubeSupplementalEffectObserver(target, type) {
		if (!target) {
			return null;
		}
		var selector = type === "gift" ? "ytls-gift-overlay-item-view-model" : "img[src]";
		try {
			target.querySelectorAll(selector).forEach(function (node) {
				if (type === "gift" && node.querySelector("img[src]")) {
					node.youtubeSocialStreamHandled = true;
				} else if (type !== "gift") {
					if (youtubeNetworkReactions && !node.getAttribute("data-emoji-id")) rememberYouTubeReactionImage(node);
					var sourceAttribute = node.getAttribute("src");
					node.youtubeSocialStreamHandledUrl = normalizeYouTubeEffectImageUrl(sourceAttribute === null ? (node.src || "") : sourceAttribute);
				}
			});
		} catch (e) {}
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		var observer = new MutationObserver(function (mutations) {
			mutations.forEach(function (mutation) {
				if (mutation.type === "attributes") {
					processYouTubeEffectMutationNode(mutation.target);
				}
				for (var i = 0; i < mutation.addedNodes.length; i++) {
					processYouTubeEffectMutationNode(mutation.addedNodes[i]);
				}
			});
		});
		observer.observe(target, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["src"]
		});
		return observer;
	}

	function observeYouTubeSupplementalEffects() {
		if (!youtubeSettingsLoaded || !isExtensionOn) {
			return;
		}
		observeYouTubeRedirects();
		var reactionTarget = document.querySelector("yt-emoji-fountain-view-model #emoji-container");
		if (reactionTarget && reactionTarget !== youtubeReactionObserverTarget) {
			try {
				if (youtubeReactionObserver) {
					youtubeReactionObserver.disconnect();
				}
			} catch (e) {}
			youtubeReactionObserverTarget = reactionTarget;
			youtubeReactionObserver = bindYouTubeSupplementalEffectObserver(reactionTarget, "reaction");
		}

		var giftTarget = document.querySelector("ytls-widget-overlay-manager");
		if (giftTarget && giftTarget !== youtubeGiftOverlayObserverTarget) {
			try {
				if (youtubeGiftOverlayObserver) {
					youtubeGiftOverlayObserver.disconnect();
				}
			} catch (e) {}
			youtubeGiftOverlayObserverTarget = giftTarget;
			youtubeGiftOverlayObserver = bindYouTubeSupplementalEffectObserver(giftTarget, "gift");
		}
	}

	function updateYouTubeResourceActivity(now) {
		// The observer continues receiving entries after the page's timing buffer fills.
		if (youtubeResourceObserver) return false;
		try {
			if (!performance || !performance.getEntriesByType) {
				return false;
			}
			var resourceCount = performance.getEntriesByType("resource").length || 0;
			if (!youtubeResourceActivitySampled) {
				youtubeLastResourceCount = resourceCount;
				youtubeResourceActivitySampled = true;
				return false;
			}
			if (resourceCount !== youtubeLastResourceCount) {
				youtubeLastResourceCount = resourceCount;
				youtubeLastResourceActivityAt = now;
				return true;
			}
		} catch (e) {}
		return false;
	}

	function getRecentYouTubeStaleReloads(now) {
		try {
			var raw = sessionStorage.getItem(youtubeStaleReloadStorageKey);
			var values = raw ? JSON.parse(raw) : [];
			if (!Array.isArray(values)) {
				values = [];
			}
			values = values
				.map(function (value) {
					return parseInt(value, 10) || 0;
				})
				.filter(function (value) {
					return value > 0 && now - value < youtubeStaleReloadWindowMs;
				});
			sessionStorage.setItem(youtubeStaleReloadStorageKey, JSON.stringify(values));
			return values;
		} catch (e) {
			return [];
		}
	}

	function recordYouTubeStaleReload(now) {
		try {
			var values = getRecentYouTubeStaleReloads(now);
			values.push(now);
			sessionStorage.setItem(youtubeStaleReloadStorageKey, JSON.stringify(values));
		} catch (e) {}
	}

	function getYouTubeStaleReloadMs(now) {
		youtubeRecentChatActivityTimes = youtubeRecentChatActivityTimes.filter(function (value) {
			return value > 0 && now - value < youtubeStaleReloadActivityWindowMs;
		});
		if (youtubeRecentChatActivityTimes.length < 5) {
			return youtubeStaleReloadMaxMs;
		}
		var gapTotal = 0;
		var gapCount = 0;
		for (var i = 1; i < youtubeRecentChatActivityTimes.length; i++) {
			var gap = youtubeRecentChatActivityTimes[i] - youtubeRecentChatActivityTimes[i - 1];
			if (gap > 0) {
				gapTotal += gap;
				gapCount += 1;
			}
		}
		if (!gapCount) {
			return youtubeStaleReloadMaxMs;
		}
		var averageGap = gapTotal / gapCount;
		return Math.min(youtubeStaleReloadMaxMs, Math.max(youtubeStaleReloadMinMs, averageGap * 6));
	}

	// YouTube live chat can stall in Electron while the page is still alive:
	// resource activity continues, but yt-live-chat-item-list-renderer stops adding chat DOM nodes.
	// Soak tests on 2026-05-24:
	// - Reloading the live_chat popout consistently restarted DOM/message flow.
	// - Trusted Electron wheel input via webContents.sendInputEvent also restarted the feed repeatedly
	//   without sending a chat message. Standalone could do this from the main process, but
	//   youtube.js cannot create that trusted input by itself, and we are not using it yet because
	//   it may steal focus from fullscreen apps/games.
	// - Synthetic WheelEvent/scroll/focus/visibility/online events from page JS did not restart it.
	// - show-more clicks, scrollTop nudges, window resize, and YouTube component requestUpdate/
	//   notifyResize/yt-resize nudges did not reliably restart it.
	// - Reinjecting this source script once appeared to coincide with recovery in a harness run, but
	//   it risks duplicate observers and does not address the underlying stalled YouTube DOM feed.
	// Keep the reload as the common extension/browser fallback until standalone has a verified
	// no-focus-steal main-process bridge for trusted wheel input.
	function maybeReloadStaleYouTubeChat(ele) {
		if (!ele || !ele.isConnected || !youtubeSettingsLoaded || !isExtensionOn) {
			return;
		}
		if (settings.disableYoutubeStaleReload) {
			return;
		}
		if (!window.location.href.includes("youtube.com/live_chat") && !window.location.href.includes("studio.youtube.com/live_chat")) {
			return;
		}
		if (youtubeLiveChatActivityCount < youtubeStaleReloadMinMessages) {
			return;
		}

		var now = Date.now();
		updateYouTubeResourceActivity(now);
		var staleReloadMs = getYouTubeStaleReloadMs(now);

		if (now - youtubeLastChatActivityAt < staleReloadMs) {
			return;
		}
		if (now - youtubeLastResourceActivityAt > youtubeStaleReloadResourceGraceMs) {
			return;
		}

		var reloads = getRecentYouTubeStaleReloads(now);
		if (reloads.length >= youtubeStaleReloadMaxPerWindow) {
			return;
		}

		console.info("[YouTube] Live chat DOM appears stale while network activity continues; reloading chat popout.", {
			secondsSinceChatActivity: Math.round((now - youtubeLastChatActivityAt) / 1000),
			staleReloadSeconds: Math.round(staleReloadMs / 1000)
		});
		recordYouTubeStaleReload(now);
		try {
			var recoveryMids = {};
			Array.from(ele.children).forEach(function (row) {
				var mid = parseInt(row.dataset.mid, 10);
				var messageId = getYouTubeMessageId(row);
				if (messageId && Number.isSafeInteger(mid) && mid > 0) recoveryMids[messageId] = mid;
			});
			sessionStorage.setItem(youtubeStaleRecoveryKey, JSON.stringify({
				url: window.location.href, at: now, ids: Array.from(messageHistory).slice(-300), mids: recoveryMids,
				historyCutoffUsec: youtubeHistoryCutoffUsec
			}));
		} catch (e) {}
		try {
			window.location.reload();
		} catch (e) {
			try {
				window.location.href = window.location.href;
			} catch (e2) {}
		}
	}

	function disconnectYouTubeChatObservers() {
		try {
			if (youtubeChatObserver) {
				youtubeChatObserver.disconnect();
			}
		} catch (e) {}
		try {
			if (youtubeDeletionObserver) {
				youtubeDeletionObserver.disconnect();
			}
		} catch (e) {}
		try {
			if (youtubeChatStructureObserver) {
				youtubeChatStructureObserver.disconnect();
			}
		} catch (e) {}
		try {
			clearTimeout(youtubeAutoScrollTimer);
		} catch (e) {}
		youtubeAutoScrollTimer = null;
		youtubeAutoScrollOffBottomSince = 0;
		youtubeChatObserver = null;
		youtubeDeletionObserver = null;
		youtubeChatStructureObserver = null;
		youtubeObservedItems = null;
		youtubeObservedItemsHost = null;
	}

	function seedYouTubeChatItems(ele, captureExisting) {
		if (!ele || !ele.children) {
			return;
		}
		try {
			[...ele.children].forEach(ele4 => {
				var messageId = getYouTubeMessageId(ele4);
				// ID-less gifts in a replacement/reload snapshot cannot be distinguished
				// from already delivered gifts. Keep the history exclusion for those rows;
				// newly inserted gifts still go through the normal observer.
				if (captureExisting && !messageId && getYouTubeJewelDonationNode(ele4) &&
					!ele4.ssnYouTubeCaptureTimer && !ele4.ssnYouTubePending) {
					ele4.skip = true;
					return;
				}
				if (captureExisting) {
					var mid = youtubeRecoveryMids[messageId];
					if (Number.isSafeInteger(mid) && mid > 0) ele4.dataset.mid = mid;
					checkType(ele4, captureExisting);
					return;
				}
				if (debugmode) {
					checkType(ele4, processMessage);
				} else {
					// Keep the initial history boundary in YouTube's clock. Top -> Live chat
					// can reveal older IDs later; advancing this on rebind would lose new rows.
					youtubeHistoryCutoffUsec = Math.max(youtubeHistoryCutoffUsec, getYouTubeMessageTimestamp(ele4));
				}
				ele4.skip = true;
				cleared = true;
				if (messageId) {
					messageHistory.add(messageId);
				}
			});
		} catch (e) {}
	}

	function observeYouTubeChatStructure(host) {
		if (!host) {
			return null;
		}
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		var observer = new MutationObserver(function () {
			try {
				var latestItems = getYouTubeChatItemsElement();
				if (latestItems && latestItems !== youtubeObservedItems) {
					bindYouTubeChatObserver(latestItems, true);
				}
			} catch (e) {}
		});
		observer.observe(host, {
			childList: true,
			subtree: false
		});
		return observer;
	}

	function bindYouTubeChatObserver(ele, forceRefresh) {
		if (!ele) {
			return;
		}
		if (!forceRefresh && youtubeObservedItems === ele && youtubeChatObserver && youtubeDeletionObserver) {
			return;
		}
		if (youtubeObservedItems && youtubeObservedItems !== ele) {
			// Replacing the entire list does not remove rows through its own observer.
			// Keep handled gift identities even if regular chat has filled the ID cache.
			Array.from(youtubeObservedItems.children).forEach(function (row) {
				rememberRemovedYouTubeJewelDonationSlot(row);
			});
		}
		disconnectYouTubeChatObservers();
		ele.skip = true;
		youtubeObservedItems = ele;
		youtubeObservedItemsHost = getYouTubeChatItemsHost(ele);
		youtubeDeletionObserver = setupDeletionObserver(ele);
		function captureRow(ele2, eventtype=false) {
			var messageId = getYouTubeMessageId(ele2);
			if (ele2.skip) return;
			var timestamp = getYouTubeMessageTimestamp(ele2);
			if (timestamp && timestamp < youtubeHistoryCutoffUsec) {
				ele2.skip = true;
				return;
			}
			if (messageId && (messageHistory.has(messageId) || sentChatIds.has(messageId))) {
				// A rebuilt gift is still handled after ordinary chat ages its ID out
				// of the shared history; retain it for the gift replacement check.
				if (eventtype === "jeweldonation") ele2.skip = true;
				return;
			}
			if (!ele2.ssnYouTubePending && isYouTubeChatActivityNode(ele2)) {
				markYouTubeChatActivity();
			}
			scheduleYouTubeChatAutoScroll(ele);
			queueYouTubeMessage(ele2, eventtype, captureDelay);
		}
		youtubeChatObserver = onElementInserted(ele, captureRow);
		seedYouTubeChatItems(ele, youtubeChatInitialized ? captureRow : null);
		youtubeRecoveryMids = {};
		youtubeChatInitialized = true;
		youtubeChatStructureObserver = observeYouTubeChatStructure(youtubeObservedItemsHost);
		youtubeEmptySince = 0;
		youtubeLastObserverRefreshAt = Date.now();
		youtubeChatHadMessages = (ele.childElementCount || 0) > 1;
		keepYouTubeChatAtBottom(ele, true);
		scheduleYouTubeChatAutoScroll(ele);
	}

	function maybeRefreshYouTubeChatObserver(ele) {
		if (!ele) {
			return;
		}
		if (!youtubeObservedItems || youtubeObservedItems !== ele || !youtubeChatObserver || !youtubeDeletionObserver) {
			bindYouTubeChatObserver(ele, false);
			return;
		}
		if (!youtubeObservedItems.isConnected) {
			bindYouTubeChatObserver(ele, true);
			return;
		}
		var itemCount = ele.childElementCount || 0;
		if (itemCount > 1) {
			youtubeChatHadMessages = true;
			youtubeEmptySince = 0;
			scheduleYouTubeChatAutoScroll(ele);
			return;
		}
		if (itemCount > 0 || !youtubeChatHadMessages) {
			youtubeEmptySince = 0;
			return;
		}
		if (!youtubeEmptySince) {
			youtubeEmptySince = Date.now();
			return;
		}
		if ((Date.now() - youtubeEmptySince) < 1000) {
			return;
		}
		if ((Date.now() - youtubeLastObserverRefreshAt) < youtubeObserverRefreshCooldownMs) {
			return;
		}
		bindYouTubeChatObserver(ele, true);
	}

	const checkTimer = setInterval(function () {
	  applyYouTubeChatBackgroundFix();
	  observeYouTubeSupplementalEffects();
	  let ele = getYouTubeChatItemsElement();
	  if (ele) {
		// Older error rows can remain in the chat history after messages resume.
		if (window.ninjafy && ele.lastElementChild && ele.lastElementChild.tagName === "YT-LIVE-CHAT-SERVER-ERROR-MESSAGE") {
			notifyYouTubeCaptureStatus("error", "YouTube reports a chat connection error. Reveal the capture page or use Reload to reconnect.");
		} else {
			notifyYouTubeCaptureStatus("connected");
		}
		maybeRefreshYouTubeChatObserver(ele);
		scheduleYouTubeChatAutoScroll(ele);
		maybeReloadStaleYouTubeChat(ele);
	  } else if (!ele && document.querySelector("iframe#hyperchat") && !document.querySelector("iframe#hyperchat").marked) {
			try {
				var ele22 = document.querySelector("iframe#hyperchat").contentWindow.document.body.querySelector(".content");
				if (ele22 && ele22.childNodes.length){
					var onMutationsObserved2 = function (mutations) {
						mutations.forEach(function (mutation) {
							if (mutation.addedNodes.length) {
								for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
									try {
										processHyperChat(mutation.addedNodes[i]);
									} catch (e) {
										//console.log(e);
									}
								}
							}
						});
					};
					var config2 = {childList: true, subtree: false};
					var MutationObserver2 = window.MutationObserver || window.WebKitMutationObserver;
					var observer2 = new MutationObserver2(onMutationsObserved2);
					observer2.observe(ele22, config2);
					document.querySelector("iframe#hyperchat").marked = true;
				}
			} catch(e){console.log(e);}
	  } else if (!ele){
		 const message = document.querySelector("yt-live-chat-app yt-formatted-string.yt-live-chat-message-renderer");
		if (message && !document.getElementById("videoIdInput")) {
			notifyYouTubeCaptureStatus("error", "YouTube chat is unavailable. Reveal the capture page to check the video or sign in, or select another live stream.");
			message.innerText = 
				"It doesn't seem like we've been able to find any active live Youtube chat.\n\n" +
				"➡️ Your Youtube stream must be already Live, active, and public for this option to work.\n\n" +
				"Please stop and reactivate this Youtube option once your video is public and live.\n\n\n\n\n" +
				"For unlisted videos, you can use a specific video ID instead.\n\n" +
				"If you know the video ID, you can try loading it specifically below:\n\n\n";

			// Create input element
			const input = document.createElement('input');
			input.type = 'text';
			input.id = 'videoIdInput';
			input.placeholder = 'Enter video ID';
			message.parentNode.insertBefore(input, message.nextSibling);

			// Create button element
			const button = document.createElement('button');
			button.id = 'loadChatButton';
			button.textContent = 'Load Chat';
			message.parentNode.insertBefore(button, input.nextSibling);

			// Add event listener to the button
			button.addEventListener('click', () => {
				const videoId123 = input.value.trim();
				if (videoId123) {
					window.location.href = `https://www.youtube.com/live_chat?is_popout=1&v=${videoId123}`;
				} else {
					alert('Please enter a valid video ID');
				}
			});
		}
	  }
	  
	  // style-scope yt-live-chat-message-renderer
	  
	  if (youtubeSettingsLoaded && !settings.disableAutoLiveYoutube && document.querySelector("#trigger") && !marked){
			marked = true;
			document.querySelector("#trigger").click()
			document.querySelector('[slot="dropdown-content"] [tabindex="0"]').click()
			var waitTilClear = setInterval(function(){
				if (document.querySelectorAll('#menu > a').length>=2){
					clearInterval(waitTilClear);
					document.querySelectorAll('#menu > a')[1].click()
					document.querySelector("yt-live-chat-header-renderer").style.maxHeight = "10px";
				}
			},100)
	  } else if (document.querySelector("#trigger") && settings.disableAutoLiveYoutube && marked){
		  document.querySelector("yt-live-chat-header-renderer").style.maxHeight = "unset";
		  marked = false;
	  }

	  // Apply or remove larger font based on settings
	  if (settings.youtubeLargerFont) {
		  applyLargerFont();
	  } else {
		  removeLargerFont();
	  }
	}, 1000);

	
	function processHyperChat(ele) {
		try {
			var data = {};
			data.chatname = getAllContentNodes(ele.querySelector(".text-owner-light, .text-owner-dark"));
			data.chatmessage = getAllContentNodes(ele.querySelector("span.cursor-auto.align-middle"));
			data.type = "youtube";
			sendYouTubeMessage(data, ele);
		} catch (e) {}
	}
	
	
	var viewerCheckInterval = null;
	var isInFallbackMode = false;
	
	function checkViewers(){
		if (videoId && isExtensionOn && (settings.showviewercount || settings.hypemode)){
			fetch('https://api.socialstream.ninja/youtube/viewers?video='+videoId)
			  .then(response => {
				// Check if response is not ok (including 400 errors)
				if (!response.ok) {
					return response.json().then(errorData => {
						// Check if it's a quota error
						if (errorData && errorData.error && errorData.error.includes("quota")) {
							console.log("API quota exceeded, falling back to page scraping");
							// Switch to fallback mode with slower interval
							if (!isInFallbackMode) {
								isInFallbackMode = true;
								// Clear existing interval and set new one for 2 minutes
								if (viewerCheckInterval) {
									clearInterval(viewerCheckInterval);
								}
								viewerCheckInterval = setInterval(function(){checkViewers()}, 118000); // 1:58 seconds
							}
							// Fallback to scraping the YouTube page
							return fetchViewerCountFromPage(videoId);
						}
						throw new Error('API request failed');
					});
				}
				// API call successful, ensure we're in normal mode
				if (isInFallbackMode) {
					isInFallbackMode = false;
					// Reset to normal 30-second interval
					if (viewerCheckInterval) {
						clearInterval(viewerCheckInterval);
					}
					viewerCheckInterval = setInterval(function(){checkViewers()}, 30000);
				}
				return response.json();
			  })
			  .then(data => {
				try {
					if (data && ("viewers" in data)){
						chrome.runtime.sendMessage(
							chrome.runtime.id,
							({message:{
									type: (youtubeShorts ? "youtubeshorts" : "youtube"),
									event: 'viewer_update',
									meta: parseInt(data.viewers)
									//chatmessage: data.data[0] + " has started following"
								}
							}),
							function (e) {}
						);
					}
				} catch (e) {
					//console.log(e);
				}
			  })
			  .catch(error => {
				console.log("Error checking viewers:", error);
				// Switch to fallback mode on any error
				if (!isInFallbackMode) {
					isInFallbackMode = true;
					// Clear existing interval and set new one for 2 minutes
					if (viewerCheckInterval) {
						clearInterval(viewerCheckInterval);
					}
					viewerCheckInterval = setInterval(function(){checkViewers()}, 118000); // 1:58 minutes
				}
				// Try fallback method on any error
				fetchViewerCountFromPage(videoId);
			  });
		}
	}
	
	function fetchViewerCountFromPage(videoId) {
		return fetch('https://www.youtube.com/watch?v=' + videoId)
			.then(response => response.text())
			.then(html => {
				let viewerCount = 0; // Default to 0 if not found
				try {
					// Look for the pattern in the HTML - matches any number in originalViewCount
					const viewerMatch = html.match(/"isLive"\s*:\s*true\s*,\s*"originalViewCount"\s*:\s*"(\d+)"/);

					if (viewerMatch && viewerMatch[1]) {
						const parsedCount = parseInt(viewerMatch[1]);

						// Validate the viewer count is reasonable
						if (!isNaN(parsedCount) && parsedCount >= 0 && parsedCount < 1000000000) {
							viewerCount = parsedCount;
							console.log("Successfully scraped viewer count:", viewerCount);
						} else {
							console.log("Invalid viewer count scraped:", parsedCount);
						}
					} else {
						console.log("Could not find viewer count in page HTML, defaulting to 0");
					}
				} catch (e) {
					console.error("Error parsing viewer count from page:", e);
				}

				// Always send the viewer count update (even if 0)
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					({message:{
							type: (youtubeShorts ? "youtubeshorts" : "youtube"),
							event: 'viewer_update',
							meta: viewerCount
						}
					}),
					function (e) {}
				);

				return { viewers: viewerCount };
			})
			.catch(error => {
				console.error("Error fetching YouTube page for viewer count:", error);

				// Send 0 on fetch error to clear stale counts
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					({message:{
							type: (youtubeShorts ? "youtubeshorts" : "youtube"),
							event: 'viewer_update',
							meta: 0
						}
					}),
					function (e) {}
				);

				return { viewers: 0 };
			});
	}
	
	setTimeout(function(){checkViewers();},2500);
	viewerCheckInterval = setInterval(function(){checkViewers()},30000);
	

	///////// the following is a loopback webrtc trick to get chrome to not throttle this tab when not visible.
	try {
		var receiveChannelCallback = function (event) {
			remoteConnection.datachannel = event.channel;
			remoteConnection.datachannel.onmessage = function (e) {};
			remoteConnection.datachannel.onopen = function (e) {};
			remoteConnection.datachannel.onclose = function (e) {};
			setInterval(function () {
				remoteConnection.datachannel.send("KEEPALIVE");
			}, 1000);
		};
		var errorHandle = function (e) {};
		var localConnection = new RTCPeerConnection();
		var remoteConnection = new RTCPeerConnection();
		localConnection.onicecandidate = e => !e.candidate || remoteConnection.addIceCandidate(e.candidate).catch(errorHandle);
		remoteConnection.onicecandidate = e => !e.candidate || localConnection.addIceCandidate(e.candidate).catch(errorHandle);
		remoteConnection.ondatachannel = receiveChannelCallback;
		localConnection.sendChannel = localConnection.createDataChannel("sendChannel");
		localConnection.sendChannel.onopen = function (e) {
			localConnection.sendChannel.send("CONNECTED");
		};
		localConnection.sendChannel.onclose = function (e) {};
		localConnection.sendChannel.onmessage = function (e) {};
		localConnection
			.createOffer()
			.then(offer => localConnection.setLocalDescription(offer))
			.then(() => remoteConnection.setRemoteDescription(localConnection.localDescription))
			.then(() => remoteConnection.createAnswer())
			.then(answer => remoteConnection.setLocalDescription(answer))
			.then(() => {
				localConnection.setRemoteDescription(remoteConnection.localDescription);
				console.log("KEEP ALIVE TRICk ENABLED");
			})
			.catch(errorHandle);
	} catch (e) {
		console.log(e);
	}
	
	function simulateFocus(element) {
		// Create and dispatch focusin event
		const focusInEvent = new FocusEvent('focusin', {
			view: window,
			bubbles: true,
			cancelable: true
		});
		element.dispatchEvent(focusInEvent);

		// Create and dispatch focus event
		const focusEvent = new FocusEvent('focus', {
			view: window,
			bubbles: false,
			cancelable: true
		});
		element.dispatchEvent(focusEvent);
	}

	
	function preventBackgroundThrottling() {
		window.onblur = null;
		window.blurred = false;
		document.hidden = false;
		document.mozHidden = false;
		document.webkitHidden = false;
		
		document.hasFocus = () => true;
		window.onFocus = () => true;

		Object.defineProperties(document, {
			mozHidden: { value: false, configurable: true },
			msHidden: { value: false, configurable: true },
			webkitHidden: { value: false, configurable: true },
			hidden: { value: false, configurable: true, writable: true },
			visibilityState: { 
				get: () => "visible",
				configurable: true
			}
		});
	}

	const events = [
		"visibilitychange",
		"webkitvisibilitychange",
		"blur",
		"mozvisibilitychange",
		"msvisibilitychange"
	];

	events.forEach(event => {
		window.addEventListener(event, (e) => {
			e.stopImmediatePropagation();
			e.preventDefault();
		}, true);
	});

	setInterval(preventBackgroundThrottling, 200);
})();
