(function () {
	// Twitch's chat row and moderation feed are in the page world. SSApp already
	// runs there. The extension requests the row ID across its isolated world.
	function installTwitchModerationReader() {
		if (window.__ssnTwitchModerationReader || window.self !== window.top ||
			!/(^|\.)twitch\.tv$/.test(location.hostname) || !/^\/popout\/[^/]+\/chat\/?$/.test(location.pathname)) return;
		window.__ssnTwitchModerationReader = true;
		function readHighlight(banner, type) {
			if (!banner.matches || !banner.matches("[class*='community-highlight']")) return;
			var key = Object.keys(banner).find(function (name) { return name.indexOf("__reactFiber$") === 0; });
			for (var fiber = key && banner[key], depth = 0; fiber && depth < 12; fiber = fiber.return, depth++) {
				var props = fiber.memoizedProps;
				var highlight = props && props.highlight && props.highlight.event;
				if (highlight && highlight.type === type) return highlight;
			}
		}
		// Read train details that Twitch can omit from the visible banner.
		document.addEventListener("ssn-twitch-read-train", function (event) {
			var banner = event.target;
			var train = readHighlight(banner, "hype_train");
			if (!train) return;
			if (train.hypeTrainType === "TREASURE") banner.setAttribute("data-ssn-treasure-train", "1");
			if (train.isSharedHypeTrain && typeof train.eventID === "string") {
				banner.setAttribute("data-ssn-shared-train", train.eventID);
			}
		});
		document.addEventListener("ssn-twitch-read-pinata", function (event) {
			var banner = event.target;
			var pinata = readHighlight(banner, "pinata");
			if (!pinata || pinata.loading || pinata.outcome || typeof pinata.pinataID !== "string" ||
				!pinata.pinataID || !Number.isFinite(pinata.expiresAt) || pinata.expiresAt <= Date.now()) return;
			banner.setAttribute("data-ssn-pinata-id", pinata.pinataID);
			banner.setAttribute("data-ssn-pinata-expires", pinata.expiresAt);
		});
		var subscribed = null;
		function onModeration(message) {
			if (!message) return;
			var id;
			// Twitch delivers CLEARMSG to readers and also delivers a moderator action to mods.
			if (message.moderationType === 2) id = message.targetMessageID;
			else if (message.level === "User" && message.moderationActionType === "delete") id = message.messageID;
			if (typeof id === "string" && id) document.dispatchEvent(new CustomEvent("ssn-twitch-deleted-id", { detail: id }));
		}
		document.addEventListener("ssn-twitch-read-id", function (event) {
			var row = event.target;
			if (!row.matches || !row.matches(".chat-line__message")) return;
			var key = Object.keys(row).find(function (name) { return name.indexOf("__reactFiber$") === 0; });
			var id, api;
			for (var fiber = key && row[key], depth = 0; fiber && depth < 100; fiber = fiber.return, depth++) {
				var props = (fiber.stateNode && fiber.stateNode.props) || fiber.memoizedProps;
				if (!props) continue;
				if (!id && typeof props.isDeleted === "boolean" && props.message) {
					id = props.message.id;
					var user = props.message.user;
					if (user && typeof user.userLogin === "string" && user.userID) {
						row.setAttribute("data-ssn-twitch-sender", JSON.stringify([user.userID, user.userLogin]));
					}
					var reply = props.message.reply;
					if (reply && !reply.parentDeleted) {
						row.setAttribute("data-ssn-twitch-reply", JSON.stringify([reply.parentMsgId, reply.parentUid, reply.parentUserLogin]));
					}
					if (event.detail === "startup" && !props.isDeleted && !props.message.isHistorical &&
						props.message.user && Number.isFinite(props.message.timestamp)) {
						row.setAttribute("data-ssn-twitch-live-at", String(props.message.timestamp));
					}
				}
				if (!api && props.messageHandlerAPI && typeof props.messageHandlerAPI.addMessageHandler === "function" &&
					typeof props.messageHandlerAPI.removeMessageHandler === "function") api = props.messageHandlerAPI;
				if (id && api) break;
			}
			if (typeof id === "string" && id) row.setAttribute("data-ssn-twitch-id", id);
			if (api && api !== subscribed) {
				if (subscribed) subscribed.removeMessageHandler(onModeration);
				api.addMessageHandler(onModeration);
				subscribed = api;
			}
		});
	}
	if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
		installTwitchModerationReader();
		return;
	}
	if (window.ninjafy) installTwitchModerationReader();
	if (window.__ssnTwitchChatCapture) return;
	window.__ssnTwitchChatCapture = true;
	var isExtensionOn = true;
	var twitchCaptureStartedAt = Date.now();
	var initialTwitchRows = new WeakSet(document.querySelectorAll(".chat-line__message"));

	async function fetchWithTimeout(URL, timeout = 8000) {
		// ref: https://dmitripavlutin.com/timeout-fetch-request/
		try {
			const controller = new AbortController();
			const timeout_id = setTimeout(() => controller.abort(), timeout);
			const response = await fetch(URL, {
				...{
					timeout: timeout
				},
				signal: controller.signal
			});
			clearTimeout(timeout_id);
			return response;
		} catch (e) {
			errorlog(e);
			return await fetch(URL); // iOS 11.x/12.0
		}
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

	const hideContentInParentheses = str => str.replace(/\(.*?\)/g, "");

	function normalizeDisplayName(name) {
		if (!name) {
			return "";
		}
		return hideContentInParentheses(escapeHtml(name)).trim();
	}

	function getTwitchAvatarImage(username) {
		fetchWithTimeout("https://api.socialstream.ninja/twitch/avatar?username=" + encodeURIComponent(username))
			.then(response => {
				response.text().then(function (text) {
					if (text.startsWith("https://")) {
						brandedImageURL = text;
					}
				});
			})
			.catch(error => {
				//console.log("Couldn't get avatar image URL. API service down?");
			});
	}
	var channelName = "";
	var brandedImageURL = "";
	var activeHypeTrainDom = null;
	var waitingForHypeTrainLevel = false;
	var hypeTrainMissingSince = 0;
	var lastHypeTrainDomSignature = "";
	var lastHypeTrainDomSentAt = 0;
	var xx = window.location.pathname.split("/");
	xx = xx.filter(segment => !['chat', 'u', 'moderator', 'dashboard', '', 'popout'].includes(segment));
	if (xx[0]) {
		channelName = xx[0];
		getTwitchAvatarImage(xx[0]);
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

	function stripHtmlContent(html) {
		if (!html) {
			return "";
		}
		// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
		if (settings.textonlymode) return String(html).trim();
		const tempDiv = document.createElement("template");
		tempDiv.innerHTML = html;
		tempDiv.content.querySelectorAll("img").forEach(img => {
			const altText = img.getAttribute("alt") || img.getAttribute("title") || "";
			if (altText) {
				const textNode = document.createTextNode(altText);
				img.parentNode.replaceChild(textNode, img);
			} else {
				img.remove();
			}
		});
		return (tempDiv.content.textContent || "").trim();
	}

	function parseHypeTrainNumber(value) {
		var numeric = parseFloat(String(value || "").replace(/[^0-9.]/g, ""));
		return isNaN(numeric) ? null : numeric;
	}

	function parseHypeTrainSeconds(text) {
		var timerMatch = String(text || "").match(/\b(\d{1,2}):([0-5]\d)\b/);
		if (timerMatch) {
			return (parseInt(timerMatch[1], 10) * 60) + parseInt(timerMatch[2], 10);
		}
		var minuteMatch = String(text || "").match(/\b(\d+)\s+minutes?\s+left\b/i);
		if (minuteMatch) {
			return parseInt(minuteMatch[1], 10) * 60;
		}
		var secondMatch = String(text || "").match(/\b(\d+)\s+seconds?\s+left\b/i);
		if (secondMatch) {
			return parseInt(secondMatch[1], 10);
		}
		return null;
	}

	function findHypeTrainHighlight(root) {
		var scope = root && root.querySelectorAll ? root : document;
		var selectors = ".sticky-community-highlight, .community-highlight, [class*='community-highlight']";
		var nodes = [];
		try {
			if (scope.matches && scope.matches(selectors)) {
				nodes.push(scope);
			}
		} catch (e) {}
		try {
			var found = scope.querySelectorAll(selectors);
			for (var i = 0; i < found.length; i++) {
				nodes.push(found[i]);
			}
		} catch (e) {}
		for (var j = 0; j < nodes.length; j++) {
			var text = normalizeHypeTrainText(nodes[j]);
			if (/\bHype Train\b/i.test(text) || /\bTreasure Train\b/i.test(text) || /\bGolden Kappa\b/i.test(text)) {
				return nodes[j];
			}
		}
		return null;
	}

	function normalizeHypeTrainText(ele) {
		var text = getTextWithSpaces(ele);
		if (Array.isArray(text)) {
			return text.join(" ");
		}
		return String(text || "");
	}

	// Twitch reuses the sticky banner while the countdown, hits and rewards change.
	var seenPinatas = [];
	function checkTwitchPinata() {
		if (!isExtensionOn || settings.hideevents || !channelName || isEmbeddedPopout()) return;
		var banners = document.getElementsByClassName("sticky-community-highlight");
		for (var i = 0; i < banners.length; i++) {
			var banner = banners[i];
			banner.dispatchEvent(new Event("ssn-twitch-read-pinata", { bubbles: true }));
			var id = banner.getAttribute("data-ssn-pinata-id");
			if (!id) continue;
			var expiresAt = Number(banner.getAttribute("data-ssn-pinata-expires"));
			banner.removeAttribute("data-ssn-pinata-id");
			banner.removeAttribute("data-ssn-pinata-expires");
			if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) continue;
			// A reload of this popout can restore the same active Piñata.
			var key = "ssn-twitch-pinata:" + channelName.toLowerCase();
			if (!seenPinatas.length) {
				try {
					var saved = JSON.parse(sessionStorage.getItem(key));
					if (Array.isArray(saved)) seenPinatas = saved.slice(-8);
				} catch (e) {}
			}
			if (seenPinatas.includes(id)) continue;
			var message = {
				type: "twitch", event: "pinata", sourceName: channelName, textonly: true,
				chatmessage: getTranslation("twitch-pinata-start", "A Twitch Piñata is live!"),
				meta: { eventId: id, expiresAt: expiresAt }
			};
			if (brandedImageURL) message.sourceImg = brandedImageURL;
			try {
				chrome.runtime.sendMessage(chrome.runtime.id, { message: message }, function () {});
				seenPinatas.push(id);
				if (seenPinatas.length > 8) seenPinatas.shift();
				sessionStorage.setItem(key, JSON.stringify(seenPinatas));
			} catch (e) {}
		}
	}

	function publishHypeTrain(meta) {
		try {
			chrome.runtime.sendMessage(
				chrome.runtime.id,
				{ message: { type: "twitch", event: "hype_train", meta: meta } },
				function (e) {}
			);
		} catch (e) {}
	}

	function sendHypeTrainFromDom(root, watching) {
		if (!isExtensionOn || settings.hideevents) {
			return false;
		}
		var now = Date.now();
		var ele = findHypeTrainHighlight(root);
		if (!ele) {
			if (watching) waitingForHypeTrainLevel = false;
			// A missing child says nothing about the whole page. Allow Twitch to redraw the banner.
			if (watching && activeHypeTrainDom) {
				if (!hypeTrainMissingSince) hypeTrainMissingSince = now;
				if (now - hypeTrainMissingSince >= 4000 && (!activeHypeTrainDom.expiresAt || now >= activeHypeTrainDom.expiresAt)) {
					publishHypeTrain(Object.assign({}, activeHypeTrainDom, { phase: "end", endedAt: now }));
					activeHypeTrainDom = null;
					lastHypeTrainDomSignature = "";
				}
			}
			return false;
		}
		hypeTrainMissingSince = 0;
		var text = normalizeHypeTrainText(ele);
		if (!text) {
			return false;
		}

		var levelMatch = text.match(/\bLvl\s*(\d+)/i) || text.match(/\bLevel\s*(\d+)/i);
		// Treasure Train banners can put a gift-sub discount before the level.
		var percentPattern = /\b(\d+(?:\.\d+)?)\s*%(?!\s*off\b)/i;
		var percentMatch = (levelMatch && text.slice(levelMatch.index).match(percentPattern)) || text.match(percentPattern);
		var secondsLeft = parseHypeTrainSeconds(text);
		var level = levelMatch ? parseHypeTrainNumber(levelMatch[1]) : null;
		var progressPercent = percentMatch ? parseHypeTrainNumber(percentMatch[1]) : null;
		// Twitch alternates the full banner with a rounded "N minutes left" reminder.
		// Keep the precise deadline and progress until the full banner returns.
		if (level === null && progressPercent === null) {
			waitingForHypeTrainLevel = !activeHypeTrainDom;
			return false;
		}
		waitingForHypeTrainLevel = false;
		if (activeHypeTrainDom && level === null) level = activeHypeTrainDom.level;
		if (activeHypeTrainDom && level === activeHypeTrainDom.level && progressPercent === null) {
			progressPercent = activeHypeTrainDom.progressPercent;
		}
		if (watching && activeHypeTrainDom && activeHypeTrainDom.level === level && activeHypeTrainDom.progressPercent === progressPercent) {
			return true;
		}
		var signature = [level, progressPercent, secondsLeft].join("|");
		if (signature === lastHypeTrainDomSignature && now - lastHypeTrainDomSentAt < 10000) {
			return true;
		}
		lastHypeTrainDomSignature = signature;
		lastHypeTrainDomSentAt = now;

		var expiresAt = activeHypeTrainDom ? activeHypeTrainDom.expiresAt : null;
		if (secondsLeft !== null) {
			expiresAt = now + (secondsLeft * 1000);
		}

		var sharedId = "";
		var treasure = /\bTreasure Train\b/i.test(text) || (activeHypeTrainDom && activeHypeTrainDom.trainType === "treasure");
		if (!activeHypeTrainDom) {
			ele.dispatchEvent(new Event("ssn-twitch-read-train", { bubbles: true }));
			treasure = treasure || ele.hasAttribute("data-ssn-treasure-train");
			ele.removeAttribute("data-ssn-treasure-train");
			sharedId = ele.getAttribute("data-ssn-shared-train");
			ele.removeAttribute("data-ssn-shared-train");
			if (!twitchMessageIdPattern.test(sharedId)) sharedId = "";
		}
		var meta = {
			phase: "progress",
			id: activeHypeTrainDom ? activeHypeTrainDom.id : sharedId || "twitch-dom-hype-train-" + (channelName || "unknown") + "-" + now,
			broadcasterUserId: "",
			broadcasterUserLogin: channelName || "",
			broadcasterUserName: channelName || "",
			total: null,
			progress: null,
			goal: null,
			progressPercent: progressPercent,
			level: level,
			topContributions: [],
			lastContribution: null,
			sharedTrainParticipants: [],
			startedAt: null,
			expiresAt: expiresAt,
			endedAt: null,
			cooldownEndsAt: null,
			isSharedTrain: !!sharedId || !!(activeHypeTrainDom && activeHypeTrainDom.isSharedTrain) || /\bShared Hype Train\b/i.test(text),
			trainType: treasure ? "treasure" : "regular",
			allTimeHighLevel: null,
			allTimeHighTotal: null,
			sourceMode: "dom",
			eventSubType: "dom.community_highlight"
		};

		activeHypeTrainDom = meta;
		publishHypeTrain(meta);
		return true;
	}

	function sanitizeReplyMarkup(html) {
		if (!html) {
			return "";
		}
		// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
		if (settings.textonlymode) return String(html).trim();
		const tempDiv = document.createElement("template");
		tempDiv.innerHTML = html;
		tempDiv.content.querySelectorAll("svg").forEach(svg => svg.remove());
		return tempDiv.innerHTML.trim();
	}

	function getReplyTarget(ele) {
		try {
			const ariaLabel = ele?.getAttribute?.("aria-label") || "";
			if (!ariaLabel) {
				return "";
			}
			const match = ariaLabel.match(/Replying to\s+([^,]+)/i);
			if (match && match[1]) {
				return match[1].trim();
			}
		} catch (e) {}
		return "";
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

	function isEmbeddedPopout() {
		try {
			// Twitch sets referrer to the popout URL even for standalone tabs now.
			// Use frame context to detect actual embedding and avoid double-processing only when framed.
			return window.self !== window.top || !!window.frameElement;
		} catch (e) {
			return true;
		}
	}
	
	const SELECTORS = {
		displayName: ".chat-author__display-name, .chatter-name, .seventv-chat-user-username,  [data-test-selector='extension-message-name'], .seventv-chat-user-username",
		messageBody: ".seventv-chat-message-body, .seventv-message-context, [data-test-selector='chat-line-message-body'], [data-a-target='chat-line-message-body'], .message,  [data-a-target='chat-message-text']",
		chatBadges: "img.chat-badge[src], img.chat-badge[srcset], .seventv-chat-badge>img[src], .seventv-chat-badge>img[srcset], .ffz-badge, .user-pronoun, img.chat-badge[src]",
		contentImage: "img[src].chat-line__message--emote-gigantified, [data-test-selector='chat-line-message-body'] img[src][class*='gifImage--'], [data-a-target='chat-line-message-body'] img[src][class*='gifImage--']",
		messageContainer: ".chat-line__message, .seventv-message, .paid-pinned-chat-message-content-wrapper, .room-message"
	};
	// Exact Twitch logins only; custom bot accounts can still be assigned in settings.
	const TWITCH_BOT_LOGINS = new Set([
		"botrixoficial",
		"fossabot",
		"kofistreambot",
		"moobot",
		"nightbot",
		"own3d",
		"pokemoncommunitygame",
		"pretzelrocks",
		"sery_bot",
		"soundalerts",
		"streamelements",
		"streamlabs",
		"tangiabot",
		"twitchmusicid",
		"wizebot"
	]);
	const TWITCH_BOT_BADGE_IMAGE_ID = "3ffa9565-c35b-4cad-800b-041e60659cf2";

	function isBotBadgeId(value) {
		return typeof value === "string" && value.split("/")[0].trim().toLowerCase() === "bot-badge";
	}

	function isTwitchBotBadge(badge) {
		if (!badge || !badge.getAttribute) return false;
		var sources = [badge.src, badge.srcset, badge.getAttribute("data-src"), badge.style && badge.style.backgroundImage];
		if (badge.classList && badge.classList.contains("ffz-badge")) {
			try { sources.push(getComputedStyle(badge).backgroundImage); } catch (e) {}
		}
		if (sources.some(function (source) {
			return String(source || "").toLowerCase().indexOf("/badges/v1/" + TWITCH_BOT_BADGE_IMAGE_ID + "/") !== -1;
		})) return true;

		var nodes = [badge, badge.parentElement];
		var attributes = ["data-a-badge", "data-badge", "data-badge-id", "data-a-badge-id", "data-badge-set-id", "data-set-id"];
		for (var i = 0; i < nodes.length; i++) {
			if (!nodes[i] || !nodes[i].getAttribute) continue;
			for (var j = 0; j < attributes.length; j++) {
				if (isBotBadgeId(nodes[i].getAttribute(attributes[j]))) return true;
			}
		}
		// Exact badge labels only, never message text or a username containing "bot".
		return [badge.alt, badge.getAttribute("aria-label"), badge.getAttribute("title")].some(function (label) {
			return /^(chat bot|bot)( badge)?$/i.test(String(label || "").trim());
		});
	}

	const TWITCH_MODERATOR_BADGE_IMAGE_IDS = new Set([
		"3267646d-33f0-4b17-b3df-f923a41db1d0"
	]);

	function isTwitchModeratorBadgeIdentifier(value) {
		const normalized = String(value || "").trim().toLowerCase();
		return normalized === "moderator"
			|| normalized === "global_mod"
			|| normalized.startsWith("moderator/")
			|| normalized.startsWith("global_mod/");
	}

	function isTwitchModeratorBadge(badge) {
		if (!badge) {
			return false;
		}

		// Twitch localizes badge labels, but the badge asset ID is shared across locales.
		const sourceValues = [
			badge.src,
			badge.srcset,
			badge.getAttribute && badge.getAttribute("data-src"),
			badge.style && badge.style.backgroundImage
		];
		if (badge.classList && badge.classList.contains("ffz-badge")) {
			try {
				sourceValues.push(getComputedStyle(badge).backgroundImage);
			} catch (e) {}
		}
		for (const sourceValue of sourceValues) {
			const matches = String(sourceValue || "").match(/\/badges\/v1\/([^/\s,)]+)/gi) || [];
			for (const match of matches) {
				const idMatch = match.match(/\/badges\/v1\/([^/\s,)]+)/i);
				if (idMatch && TWITCH_MODERATOR_BADGE_IMAGE_IDS.has(idMatch[1].toLowerCase())) {
					return true;
				}
			}
		}

		const metadataNodes = [badge, badge.parentElement];
		const metadataAttributes = [
			"data-a-badge",
			"data-badge",
			"data-badge-id",
			"data-a-badge-id",
			"data-badge-set-id",
			"data-set-id"
		];
		for (const node of metadataNodes) {
			if (!node || !node.getAttribute) {
				continue;
			}
			for (const attribute of metadataAttributes) {
				if (isTwitchModeratorBadgeIdentifier(node.getAttribute(attribute))) {
					return true;
				}
			}
		}

		// Retain the native English fallback for older or third-party badge markup.
		const badgeText = (badge.alt || badge.getAttribute("aria-label") || badge.getAttribute("title") || "").trim().toLowerCase();
		return badgeText === "moderator"
			|| badgeText === "moderator badge"
			|| badgeText === "badge moderator"
			|| badgeText.startsWith("moderator, ");
	}
	const trackedTwitchMessageIds = new Map();
	const MAX_TRACKED_TWITCH_MESSAGE_IDS = 500;
	const nativeTwitchMids = new Map();
	// A zero means the native delete went out before the row's SSN ID was known.
	const deletedTwitchIds = new Map();
	const twitchMessageIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

	function readNativeTwitchId(row, startup) {
		if (!row.ssnTwitchId && row.isConnected && row.matches(".chat-line__message")) {
			row.dispatchEvent(new CustomEvent("ssn-twitch-read-id", { bubbles: true, detail: startup ? "startup" : null }));
			var id = row.getAttribute("data-ssn-twitch-id");
			if (id && twitchMessageIdPattern.test(id)) row.ssnTwitchId = id;
			row.removeAttribute("data-ssn-twitch-id");
			var sender = row.getAttribute("data-ssn-twitch-sender");
			if (sender) {
				row.removeAttribute("data-ssn-twitch-sender");
				try {
					var [senderId, login] = JSON.parse(sender);
					if (row.ssnTwitchId && (typeof senderId === "string" || Number.isSafeInteger(senderId)) &&
						/^[1-9][0-9]*$/.test(senderId) && typeof login === "string" && login) {
						row.ssnTwitchSender = { userid: String(senderId), login: login.toLowerCase() };
					}
				} catch (e) {}
			}
			var raw = row.getAttribute("data-ssn-twitch-reply");
			if (raw) {
				row.removeAttribute("data-ssn-twitch-reply");
				try {
					var [messageId, userId, username] = JSON.parse(raw);
					var reply = {};
					if (typeof messageId === "string" && twitchMessageIdPattern.test(messageId)) reply.messageId = messageId;
					if (/^[1-9][0-9]*$/.test(userId)) reply.userId = String(userId);
					if (typeof username === "string" && /^[a-z0-9_]+$/i.test(username)) reply.username = username;
					if (reply.messageId || reply.userId || reply.username) row.ssnTwitchReply = reply;
				} catch (e) {}
			}
		}
		return row.ssnTwitchId;
	}

	function deleteNativeTwitchMessage(id, row) {
		if (typeof id !== "string" || !twitchMessageIdPattern.test(id)) return;
		var mid = nativeTwitchMids.get(id);
		if (!row && !mid) {
			if (deletedTwitchIds.get(id)) return;
			// A Brief-mode notice can be the only delete signal. The row may still
			// be on screen after cache eviction, or Twitch may only now expose its ID.
			for (const candidate of document.querySelectorAll(".chat-line__message")) {
				if ((candidate.dataset.mid || candidate.ssnMidPending) && readNativeTwitchId(candidate) === id) {
					row = candidate;
					break;
				}
			}
		}
		mid = Number(row && row.dataset.mid) || mid || 0;
		if (deletedTwitchIds.has(id) && (!mid || deletedTwitchIds.get(id) === mid)) return;
		deletedTwitchIds.set(id, mid);
		if (deletedTwitchIds.size > 2000) deletedTwitchIds.delete(deletedTwitchIds.keys().next().value);
		var deletion = { type: "twitch", id: mid || id };
		// Docks prefer meta.messageId when present. Use it only if the original
		// capture included it, or if the native ID is all we have.
		if (!mid || !row || row.ssnSentTwitchId === id) deletion.meta = { messageId: id };
		chrome.runtime.sendMessage(chrome.runtime.id, { delete: deletion }, function () {});
	}
	document.addEventListener("ssn-twitch-deleted-id", function (event) {
		if (isExtensionOn && !isEmbeddedPopout()) deleteNativeTwitchMessage(event.detail);
	});

	function getMessageContainer(ele) {
		if (!ele || ele.nodeType !== 1) {
			return null;
		}
		if (ele.matches?.(SELECTORS.messageContainer)) {
			return ele;
		}
		return ele.closest?.(SELECTORS.messageContainer) || ele.querySelector?.(SELECTORS.messageContainer) || null;
	}

	function getComputedAccentColor(ele) {
		if (!ele || ele.nodeType !== 1) {
			return "";
		}
		try {
			var computed = getComputedStyle(ele);
			var color = computed.backgroundColor;
			if (color == "rgba(0, 0, 0, 0)") {
				color = "";
			}
			if (!color && (computed.borderWidth != "0px")) {
				color = computed.borderColor;
				if (color == "rgba(0, 0, 0, 0)") {
					color = "";
				}
			}
			return color || "";
		} catch (e) {}
		return "";
	}

	function getHighlightColor(ele) {
		if (!ele || ele.nodeType !== 1) {
			return "";
		}

		var noticeAttachment = null;
		var inlineHighlight = ele.querySelector(".chat-line__message-body--highlighted");
		var legacyHighlight = ele.querySelector(".has-highlight");
		try {
			noticeAttachment = ele.closest(".user-notice-line, [data-test-selector='user-notice-line']");
		} catch (e) {}

		var candidates = [ele, inlineHighlight, legacyHighlight];
		if (!inlineHighlight && noticeAttachment) {
			inlineHighlight = noticeAttachment.querySelector(".chat-line__message-body--highlighted");
		}
		if (inlineHighlight) {
			candidates.push(noticeAttachment);
			candidates.push(noticeAttachment ? noticeAttachment.previousElementSibling : null);
		}

		for (var i = 0; i < candidates.length; i++) {
			var color = getComputedAccentColor(candidates[i]);
			if (color) {
				return color;
			}
		}
		return "";
	}

	function getTrackedMessageKey(ele, fallbackChatname = "", fallbackMessage = "") {
		const ariaLabel = ele?.getAttribute?.("aria-label") || "";
		if (ariaLabel) {
			return ariaLabel.trim();
		}
		const textMessage = stripHtmlContent(fallbackMessage);
		if (fallbackChatname && textMessage) {
			return `${fallbackChatname}: ${textMessage}`.trim();
		}
		return "";
	}

	function rememberTrackedMessageId(ele, id, fallbackChatname = "", fallbackMessage = "") {
		if (!ele || !id) {
			return;
		}
		ele.dataset.mid = id;
		if (ele.ssnSentTwitchId) {
			nativeTwitchMids.set(ele.ssnSentTwitchId, id);
			if (nativeTwitchMids.size > MAX_TRACKED_TWITCH_MESSAGE_IDS) nativeTwitchMids.delete(nativeTwitchMids.keys().next().value);
		}
		ele.ssnMidPending = false;
		if (deletedTwitchIds.size && deletedTwitchIds.has(readNativeTwitchId(ele))) {
			deleteNativeTwitchMessage(ele.ssnTwitchId, ele);
		}
		if (ele.ssnDeletePending) {
			ele.ssnDeletePending = false;
			deleteThis(ele);
		}
		const key = getTrackedMessageKey(ele, fallbackChatname, fallbackMessage);
		if (!key) {
			return;
		}
		if (trackedTwitchMessageIds.has(key)) {
			trackedTwitchMessageIds.delete(key);
		}
		trackedTwitchMessageIds.set(key, id);
		if (trackedTwitchMessageIds.size > MAX_TRACKED_TWITCH_MESSAGE_IDS) {
			const oldestKey = trackedTwitchMessageIds.keys().next().value;
			if (oldestKey) {
				trackedTwitchMessageIds.delete(oldestKey);
			}
		}
	}

	function getTrackedMessageId(ele) {
		const midSource = ele?.dataset?.mid
			? ele
			: ele?.querySelector?.("[data-mid]") || ele?.closest?.("[data-mid]") || null;
		if (midSource?.dataset?.mid) {
			const parsedId = parseInt(midSource.dataset.mid, 10);
			return isNaN(parsedId) ? null : parsedId;
		}
		const key = getTrackedMessageKey(ele);
		if (!key || !trackedTwitchMessageIds.has(key)) {
			return null;
		}
		const parsedId = parseInt(trackedTwitchMessageIds.get(key), 10);
		return isNaN(parsedId) ? null : parsedId;
	}

	function getDeleteChatName(ele) {
		const displayNameEle = ele?.querySelector?.(SELECTORS.displayName);
		if (displayNameEle?.innerText) {
			return normalizeDisplayName(displayNameEle.innerText);
		}
		const ariaLabel = ele?.getAttribute?.("aria-label") || "";
		if (ariaLabel.includes(":")) {
			return normalizeDisplayName(ariaLabel.split(":")[0]);
		}
		return "";
	}

	function getDeleteUsername(ele) {
		const usernameEle = ele?.querySelector?.(".chat-author__intl-login");
		if (!usernameEle?.innerText) {
			return "";
		}
		return usernameEle.innerText.replace(/^\s*\(@?/, "").replace(/\)\s*$/, "").trim();
	}

	function getTwitchDeleteMarker(node) {
		if (!node || node.nodeType !== 1) return null;
		const selector = "[data-a-target='chat-deleted-message-placeholder'], .chat-line__message--deleted-notice";
		const marker = node.matches(selector) ? node : node.querySelector(selector);
		// Brief summaries carry a count and can be inserted beside unrelated rows.
		return marker && !marker.closest(".chat-line__status") ? marker : null;
	}

	const KNOCK_QUEUE_SELECTOR = "[data-a-target='chat-alert-queue']";
	const KNOCK_PRIMARY_PATTERNS = [/wants to collaborate/i];
	const KNOCK_FALLBACK_PATTERNS = [/stream together/i, /co-?stream/i];
	
	const emoteRegex = /(?<=^|\s)(\S+?)(?=$|\s)/g;
	
	function replaceEmotesWithImages(text) {
		if (!EMOTELIST) {
			return text;
		}
		
		return text.replace(emoteRegex, (match, emoteMatch) => {
			const emote = EMOTELIST[emoteMatch];
			if (!emote) return match;
			
			const escapedMatch = escapeHtml(emoteMatch);
			const isZeroWidth = typeof emote !== "string" && emote.zw;
			return `<img src="${typeof emote === 'string' ? emote : emote.url}" alt="${escapedMatch}" title="${escapedMatch}" class="${isZeroWidth ? 'zero-width-emote-centered' : 'regular-emote'}"/>`;
		});
	}
	

	function getAllContentNodes(element,type="message") {
		let result = '';
		let pendingRegularEmote = null;
		let pendingSpace = "";

		function processNode(node, checkIgnore=true) {
			if (!node) return;
    
			if (checkIgnore && node.dataset?.ignore) return;
			// Twitch adds clip cards beside the original link. Their title, artwork
			// and curator attribution are preview UI, not the viewer's message.
			if (type === "message" && node.nodeType === 1 && node.classList &&
				Array.from(node.classList).some(name => name === "chat-card" || name.startsWith("chatCard--"))) return;
			
			if (node.nodeType === 3) { // Text node
				if (node.textContent.length === 0) return;
				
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
				try {
					tempDiv.innerHTML = processedText;
				} catch(e){}
				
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
				
				if (type == "event" && (node.classList.contains("seventv-message") || node.classList.contains("chat-line__message") || node.classList.contains("paid-pinned-chat-message-content-wrapper"))){
					return;
				}
				node.dataset.ignore = type;
				
				// Element node
				if (node.nodeName === "IMG") {
					processEmote(node);
				} else if (node.nodeName.toLowerCase() === "svg" && node.classList.contains("seventv-chat-emote")) {
					// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
					if (settings.textonlymode){
						return;
					}
					const resolvedSvg = cloneSvgWithResolvedUse(node);
					resolvedSvg.style = "";
					result += resolvedSvg.outerHTML;
				} else if (node.nodeName.toLowerCase() === "svg"){
					// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
					if (settings.textonlymode){
						if (pendingSpace){
							result += pendingSpace;
							pendingSpace = null;
						} 
						pendingSpace = " ";
						return;
					}
					if (pendingSpace){
						result += pendingSpace;
						pendingSpace = null;
					}
					const resolvedSvg = cloneSvgWithResolvedUse(node);
					resolvedSvg.style="width:24px;height:24px"
					resolvedSvg.removeAttribute("width");
					resolvedSvg.removeAttribute("height");
					pendingSpace = " " + resolvedSvg.outerHTML + " " ;
				} else if (node.childNodes.length) {
					Array.from(node.childNodes).forEach(processNode);
				}
			}
		}
		
		const baseUrl = `${window.location.protocol}//${window.location.host}`;
		
		function getAbsoluteSrc(imgNode) {
		  if (imgNode.src.startsWith('http')) {
			return imgNode.src;
		  } else if (imgNode.src.startsWith('/')) {
			return baseUrl + imgNode.src;
		  } else {
			return `${baseUrl}/${imgNode.src}`;
		  }
		}

		function processEmote(emoteNode) {
			let emoteAlt = emoteNode.alt || "";
			// Twitch repeats the amount in both the image alt and the adjacent
			// visible label. Keep the label, and use only the cheer name as alt.
			const cheer = emoteNode.closest && emoteNode.closest(".chat-image-wrapper");
			const amountNode = cheer && cheer.querySelector(".chat-line__message--cheer-amount");
			const amount = amountNode && amountNode.textContent.trim();
			if (amount && /^\d+$/.test(amount) && emoteAlt.endsWith(" " + amount)) {
				emoteAlt = emoteAlt.slice(0, -amount.length - 1);
			}
			// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
			if (settings.textonlymode){
				if (emoteAlt){
					result += escapeHtml(emoteAlt);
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
					
					const newImageURL = getAbsoluteSrc(emoteNode);
					newImgAttributes += ` src="${newImageURL.replace('/1.0', '/2.0')}"`;
				}
				if (emoteNode.srcset) {
					let newSrcset = emoteNode.srcset.replace(/^[^,]+,\s*/, ''); // remove first low-res srcset.
					if (newSrcset) {
						newImgAttributes += ` srcset="${newSrcset}"`;
					}
				}
				
				if (emoteAlt) {
					newImgAttributes += ` alt="${emoteAlt}" title="${emoteAlt}"`;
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

		processNode(element, false);

		if (pendingRegularEmote) {
			result += pendingRegularEmote;
		}
		if (pendingSpace){
			result += pendingSpace;
		}

		return result;
	}
	
	function getTextWithSpaces(element) {
	  let textArray = [];
	  
	  function traverse(node) {
		if (node.nodeType === Node.TEXT_NODE) {
		  const trimmed = node.textContent.trim();
		  if (trimmed) {
			textArray.push(trimmed);
		  }
		} else if (node.nodeType === Node.ELEMENT_NODE) {
		  if (node.tagName !== 'SCRIPT' && node.tagName !== 'STYLE') {
			for (const child of node.childNodes) {
			  traverse(child);
			}
		  }
		}
	  }
	  
	  traverse(element);
		return textArray;
	}

	function getTwitchCheerActionBits(ele, chatmessage) {
		var total = 0;

		function parseAmount(value) {
			value = (value || "").replace(/,/g, "").trim();
			if (!/^\d+$/.test(value)) {
				return 0;
			}
			return parseInt(value, 10) || 0;
		}

		function isCheerActionSource(value) {
			return !!(value && value.indexOf("d3aqoihi2n8ty8.cloudfront.net/actions/") !== -1);
		}

		try {
			var cheerImages = ele.querySelectorAll(".seventv-chat-message-body img.seventv-chat-emote[src], .seventv-chat-message-body img.seventv-chat-emote[srcset]");
			for (var i = 0; i < cheerImages.length; i++) {
				var img = cheerImages[i];
				var src = img.getAttribute("srcset") || img.getAttribute("src") || "";
				if (!isCheerActionSource(src)) {
					continue;
				}

				var emoteBox = img.closest ? img.closest(".seventv-emote-box") : img.parentElement;
				var amountNode = emoteBox && emoteBox.nextElementSibling;
				total += parseAmount(amountNode ? amountNode.textContent : "");
			}
		} catch (e) {}

		if (!total && chatmessage) {
			try {
				var cheerRegex = /<img\b(?=[^>]*(?:src|srcset)=["'][^"']*d3aqoihi2n8ty8\.cloudfront\.net\/actions\/[^"']*["'])[^>]*>\s*([0-9][\d,]*)/gi;
				var match;
				while ((match = cheerRegex.exec(chatmessage))) {
					total += parseAmount(match[1]);
				}
			} catch (e) {}
		}

		return total;
	}

	function findKnockMessageNode(root, patterns) {
		if (!root || !root.querySelectorAll) {
			return null;
		}
		const nodes = root.querySelectorAll("p, span");
		for (const node of nodes) {
			const text = node.textContent ? node.textContent.trim() : "";
			if (!text) {
				continue;
			}
			for (const pattern of patterns) {
				if (pattern.test(text)) {
					return node;
				}
			}
		}
		return null;
	}

	function extractKnockMessage(root) {
		const primaryNode = findKnockMessageNode(root, KNOCK_PRIMARY_PATTERNS);
		if (primaryNode) {
			return { node: primaryNode, text: primaryNode.textContent.trim() };
		}
		const fallbackNode = findKnockMessageNode(root, KNOCK_FALLBACK_PATTERNS);
		if (fallbackNode) {
			return { node: fallbackNode, text: fallbackNode.textContent.trim() };
		}
		return null;
	}

	function findKnockAlertContainer(node) {
		if (!node || node.nodeType !== 1) {
			return null;
		}
		// The loop can find a queue above the search area or inside a newly inserted subtree.
		const searchRoot = node.parentNode?.parentNode || node.parentNode || node;
		if (searchRoot.closest && !searchRoot.closest(KNOCK_QUEUE_SELECTOR) && !searchRoot.querySelector(KNOCK_QUEUE_SELECTOR)) {
			return null;
		}
		let anchor = null;
		let current = node;
		for (let depth = 0; depth < 3 && current; depth++) {
			const messageMatch = extractKnockMessage(current);
			const openCallNode = current.matches?.("[class*='openCallingAlert']") ? current : current.querySelector?.("[class*='openCallingAlert']");
			anchor = messageMatch?.node || openCallNode;
			if (anchor) {
				break;
			}
			current = current.parentNode;
		}
		if (!anchor) {
			return null;
		}
		const queueRoot = anchor.closest?.(KNOCK_QUEUE_SELECTOR);
		if (!queueRoot) {
			return null;
		}
		const container = anchor.closest("[class*='engagement--']") || anchor.closest("[class*='expanded--']") || anchor;
		if (!container || container.dataset.ignore) {
			return null;
		}
		return container;
	}

	async function processKnockAlert(container) {
		if (!container || container.dataset.ignore) {
			return;
		}
		container.dataset.ignore = true;

		const messageMatch = extractKnockMessage(container);
		if (!messageMatch || !messageMatch.text) {
			// Twitch can insert the invitation shell before its text. Watch only that shell.
			container.dataset.ignore = "pending-knock";
			const observer = new MutationObserver(function () {
				const queue = container.closest(KNOCK_QUEUE_SELECTOR) || container.querySelector(KNOCK_QUEUE_SELECTOR);
				if (!queue || !container.isConnected || container.dataset.ignore !== "pending-knock" ||
					!twitchChatObserverTarget?.contains(container) || !isExtensionOn || isEmbeddedPopout()) {
					observer.disconnect();
					return;
				}
				const match = extractKnockMessage(container);
				if (!match || !queue.contains(match.node)) return;
				observer.disconnect();
				delete container.dataset.ignore;
				checkList.push([processKnockAlert, container]);
				checkNextList(container);
			});
			observer.observe(container, { childList: true, subtree: true, characterData: true });
			return;
		}
		const messageText = messageMatch.text.trim();
		if (!messageText) {
			return;
		}

		const now = Date.now();
		if (messageText === lastKnockMessage && now - lastKnockAt < 5000) {
			return;
		}
		lastKnockMessage = messageText;
		lastKnockAt = now;

		let chatname = "";
		const nameMatch = messageText.match(/^(.+?)\s+wants to collaborate/i);
		if (nameMatch && nameMatch[1]) {
			chatname = nameMatch[1].trim();
		}

		let avatarSrc = "";
		const avatarImg = container.querySelector("img[alt]");
		if (avatarImg) {
			if (!chatname) {
				chatname = avatarImg.getAttribute("alt") || "";
			}
			avatarSrc = avatarImg.getAttribute("src") || "";
		}

		var data = {};
		data.chatname = escapeHtml(chatname);
		data.chatbadges = [];
		data.nameColor = "";
		data.chatmessage = escapeHtml(messageText);
		data.chatimg = avatarSrc;
		data.hasDonation = "";
		data.membership = "";
		data.type = "twitch";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.event = "knock";
		const check = globalThis.SSNChatRetention?.check(data);
		if (check && (await check)?.matched) return;

		if (brandedImageURL) {
			data.sourceImg = brandedImageURL;
		}
		if (channelName){
			data.sourceName = channelName;
		}

		try {
			chrome.runtime.sendMessage(
				chrome.runtime.id,
				{
					message: data
				},
				function (e) {}
			);
		} catch (e) {
			//
		}
	}

	const SUBSCRIBER_PATTERNS = [
		{ keyword: "subscriber", label: "Subscriber" },
		{ keyword: "suscriptor", label: "Suscriptor" },
		{ keyword: "abonné", label: "Abonné" },
		{ keyword: "abonnent", label: "Abonnent" },
		{ keyword: "abbonato", label: "Abbonato" },
		{ keyword: "assinante", label: "Assinante" },
		{ keyword: "abonnee", label: "Abonnee" },
		{ keyword: "prenumerant", label: "Prenumerant" },
		{ keyword: "подписчик", label: "Подписчик" },
		{ keyword: "订阅者", label: "订阅者" },
		{ keyword: "購読者", label: "購読者" },
		{ keyword: "구독자", label: "구독자" }
	];

	const SUBSCRIBER_SET_IDS = new Set(["subscriber"]);

	function matchSubscriberKeyword(text) {
		if (!text) {
			return null;
		}
		const lower = text.toLowerCase();
		for (const pattern of SUBSCRIBER_PATTERNS) {
			if (lower.includes(pattern.keyword)) {
				return pattern.label;
			}
		}
		return null;
	}

	function isSubscriptionNoticeText(text) {
		if (!text) {
			return false;
		}
		if (matchSubscriberKeyword(text)) {
			return true;
		}
		return /\bresub(?:scribed)?\b|\bsubscribed\b|\bsubbed\b|\bprime\s+sub\b|\bsubscription\b|\bgift(?:ed|ing)\s+\d*\s*sub(?:s)?\b/i.test(text);
	}

	function buildSubscriberSubtitle(text, label) {
		if (!text) {
			return "";
		}
		let cleaned = text.replace(/\s*\([^)]*\)/g, "");
		if (label) {
			try {
				const labelRegex = new RegExp(label, "i");
				cleaned = cleaned.replace(labelRegex, "");
			} catch (e) {
				cleaned = cleaned.replace(label, "");
			}
		}
		cleaned = cleaned.replace(/badge/i, "");
		cleaned = cleaned.replace(/\s+/g, " ").trim();
		if (!cleaned) {
			return "";
		}
		if (cleaned.endsWith("-Month") && cleaned !== "1-Month") {
			cleaned += "s";
		}
		return cleaned;
	}

	function getSubscriberInfoFromBadge(badge) {
		const textCandidates = new Set();

		if (badge.alt) {
			textCandidates.add(badge.alt);
		}

		const ariaLabel = badge.getAttribute("aria-label");
		if (ariaLabel) {
			textCandidates.add(ariaLabel);
		}

		const title = badge.getAttribute("title");
		if (title) {
			textCandidates.add(title);
		}

		if (badge.dataset) {
			const datasetKeys = ["aBadge", "badge", "badgeId", "aBadgeId", "badgeTooltip", "aBadgeTooltip"];
			for (const key of datasetKeys) {
				if (badge.dataset[key]) {
					textCandidates.add(badge.dataset[key]);
				}
			}

			const badgeData = badge.dataset.aBadgeData || badge.dataset.badgeData;
			if (badgeData) {
				try {
					const parsed = JSON.parse(badgeData);
					const setId = (parsed.setID || parsed.setId || parsed.badgeID || parsed.badgeId || "").toLowerCase();

					if (setId && SUBSCRIBER_SET_IDS.has(setId)) {
						const display = parsed.title || parsed.tooltip || parsed.badgeId || parsed.badgeID || "Subscriber";
						return {
							label: "Subscriber",
							text: display
						};
					}

					const parsedKeys = ["title", "tooltip", "badgeID", "badgeId", "setID", "setId"];
					for (const key of parsedKeys) {
						if (parsed[key]) {
							textCandidates.add(String(parsed[key]));
						}
					}
				} catch (e) {}
			}
		}

		for (const text of textCandidates) {
			const label = matchSubscriberKeyword(text);
			if (label) {
				return {
					label: label,
					text: text
				};
			}
		}

		const srcCandidates = [badge.src, badge.getAttribute("data-src")];
		for (const src of srcCandidates) {
			if (!src) {
				continue;
			}
			const lowerSrc = src.toLowerCase();
			for (const id of SUBSCRIBER_SET_IDS) {
				if (lowerSrc.includes(id)) {
					return {
						label: "Subscriber",
						text: ""
					};
				}
			}
		}

		return null;
	}

	var lastMessage = "";
	var lastUser = "";
	var lastEle = null;
	var lastKnockMessage = "";
	var lastKnockAt = 0;
	//var midList = [];
	
	function sleep(ms) {
		return new Promise(resolve => setTimeout(resolve, ms));
	}


	async function processMessage(ele, event=false) {
		
		ele.dataset.ignore = true;
		
		if (settings.delaytwitch){
		  await sleep(3000);
	    }
	  
	    if (!ele){return;}
	    if (getTwitchDeleteMarker(ele) || ele.querySelector(".deleted")) {
		  // already deleted.
		  return;
	    }
	  
	    if (!ele.isConnected){
			return;}
		readNativeTwitchId(ele);
		
		if (ele.classList.contains("chat-line__unpublished-message-body") || ele.querySelector(".chat-line__unpublished-message-body")){
			return;
		}

		var chatsticker = false;
		var chatmessage = "";
		var nameColor = "";
		var donations = 0;
		var highlightColor = "";
		
		try { 
			var displayNameEle = ele.querySelector(SELECTORS.displayName); 
			var displayName = displayNameEle.innerText;
			var username = displayName;
			var usernameEle = ele.querySelector(".chat-author__intl-login");
			if (usernameEle) {
				username = usernameEle.innerText.slice(2, -1);
			}

			username = escapeHtml(username);
			displayName = normalizeDisplayName(displayName);

			try {
				nameColor = displayNameEle.style.color || ele.querySelector(".seventv-chat-user, .chat-line__username").style.color;
			} catch (e) {}
		} catch (e) {}

		var chatbadges = [];
		var subscriber = "";
		var subtitle = "";
		var eventtype = ""; 
		var crossChat = "";
		
		var mod = false;
		var vip = false;
		var loginElement = displayNameEle && displayNameEle.closest("[data-a-user]");
		var login = loginElement ? loginElement.getAttribute("data-a-user") : username;
		var userid = ele.ssnTwitchSender && ele.ssnTwitchSender.login === (login || username || "").toLowerCase()
			? ele.ssnTwitchSender.userid : undefined;
		var bot = TWITCH_BOT_LOGINS.has((login || "").trim().toLowerCase());
		// Standard capture has no native auto-ban step. Stop before duplicate tracking and PluralMind.
		const check = globalThis.SSNChatRetention?.check({
			type: "twitch", userid, username: login || username, meta: { reply: ele.ssnTwitchReply }
		}, true);
		const privacy = check && await check;
		if (privacy?.matched || ele.deleted) return;
		
		try {
			const badges = ele.querySelectorAll(SELECTORS.chatBadges);
			for (const badge of badges) {
				if (!subscriber) {
					const subscriberInfo = getSubscriberInfoFromBadge(badge);
					if (subscriberInfo) {
						subscriber = subscriberInfo.label;
						const subtitleSource = subscriberInfo.text || badge.alt || badge.getAttribute("aria-label") || "";
						subtitle = buildSubscriberSubtitle(subtitleSource, subscriber);
					}
				}

				const badgeText = (badge.alt || badge.getAttribute("aria-label") || badge.getAttribute("title") || "").trim();
				const loweredBadgeText = badgeText.toLowerCase();

				if (badgeText && badgeText.includes(", ")) {
					const name11 = badgeText.split(", ").pop();
					if (name11) {
						crossChat = "https://api.socialstream.ninja/twitch/?username=" + encodeURIComponent(name11);
					}
				}

				if (!mod && isTwitchModeratorBadge(badge)) {
					mod = true;
				}
				if (!bot && isTwitchBotBadge(badge)) {
					bot = true;
				}
				if (!vip && loweredBadgeText === "vip") {
					vip = true;
				}

				if (badge.srcset) {
					let bb = badge.srcset.split("https://").pop();
					if (bb) {
						bb = "https://" + bb.split(" ")[0];
						if (!chatbadges.includes(bb)) {
							chatbadges.push(bb);
						}
					}
				} else if (badge.src && !chatbadges.includes(badge.src)) {
					chatbadges.push(badge.src);
				} else if (badge.classList && badge.classList.contains("ffz-badge")) {
					try {
						var computed = getComputedStyle(badge);
						if (computed.backgroundImage) {
							var bage = {};
							bage.src = computed.backgroundImage.split('"')[1].split('"')[0];
							bage.type = "img";
							if (computed.backgroundColor) {
								bage.bgcolor = computed.backgroundColor;
							}
							if (computed) {
								chatbadges.push(bage);
							}
						}
					} catch (e) {}
				}
				/* else if (badge.classList.contains("user-pronoun")) { // I'm doing this via the official API now instead
					var bage = {};
					bage.text = escapeHtml(badge.textContent);
					bage.type = "text";
					bage.bgcolor = "#000";
					bage.color = "#FFF";
					chatbadges.push(bage);
				} */
			}
		} catch (e) {}
		
		const hasEventPill = !!ele.querySelector(".message-event-pill");
		const isNoticeAttachment = hasEventPill || (typeof ele.closest === "function" && !!ele.closest(".user-notice-line, [data-test-selector='user-notice-line']"));
		const markSubscriberAsMembership = !!subscriber && (!settings.limitedtwitchmemberchat || isNoticeAttachment);

		if (settings.memberchatonly && !markSubscriberAsMembership){
			return;
		}

		try {
			var BTT = ele.querySelectorAll(".bttv-tooltip");
			for (var i = 0; i < BTT.length; i++) {
				BTT[i].outerHTML = "";
			}
		} catch (e) {}
		
		let crossChatChannelIcon = ele.querySelector(".tw-image-avatar[src]");
		if (crossChatChannelIcon){
			crossChatChannelIcon = crossChatChannelIcon.src;
		}

		var contentimg = ele.querySelector(SELECTORS.contentImage) || "";
		
		if (contentimg){
			contentimg = contentimg.src;
			
			if (lastMessage === contentimg && lastUser === username && (!lastEle || !lastEle.isConnected)) {
				lastMessage = "";
				username = "";
				return;
			} else {
				lastMessage = contentimg;
				lastUser = username;
				lastEle = ele;
			}
			
		} else {
			try {
				if (event){
					var eleContent = ele.childNodes[0];
				} else {
					var eleContent = ele.querySelector(SELECTORS.messageBody);
				}

				chatmessage = getAllContentNodes(eleContent);

				if (!highlightColor && chatmessage && eleContent.querySelector(".chat-message-mention, .mention-fragment--recipient[data-a-target='chat-message-mention']")) {
					highlightColor = "rgba(225, 20, 20, 0.3)";
				}
			} catch (e) {}

			if (!chatmessage && !event) {
				try {
					var eleContent = ele.querySelector("span.message");
					chatmessage = getAllContentNodes(eleContent);
					if (!highlightColor && chatmessage && eleContent.querySelector(".chat-message-mention, .mention-fragment--recipient[data-a-target='chat-message-mention']")) {
						highlightColor = "rgba(225, 20, 20, 0.3)";
					}
				} catch (e) {}
			}

			if (!chatmessage && !event) {
				try {
					var eleContent = ele.querySelector(".chat-line__message-container .chat-line__username-container").nextElementSibling.nextElementSibling;
					chatmessage = getAllContentNodes(eleContent);
					eleContent = eleContent.nextElementSibling;
					var count = 0;
					while (eleContent) {
						count++;
						chatmessage += getAllContentNodes(eleContent);
						eleContent = eleContent.nextElementSibling;
						if (count > 20) {
							break;
						}
					}
					if (!highlightColor && chatmessage && eleContent.querySelector(".chat-message-mention, .mention-fragment--recipient[data-a-target='chat-message-mention']")) {
						highlightColor = "rgba(225, 20, 20, 0.3)";
					}
				} catch (e) {}
			}

			if (!chatmessage && !event) {
				try {
					var eleContent = ele.querySelector(".paid-pinned-chat-message-content-container").childNodes;

					if (eleContent.length > 1) {
						chatmessage = getAllContentNodes(eleContent[0]);
						donations = escapeHtml(eleContent[1].textContent);
					} else {
						donations = escapeHtml(eleContent[0].textContent);
					}
				} catch (e) {}
			}

			if (chatmessage) {
				chatmessage = chatmessage.trim();
			}
			
			if (lastMessage === chatmessage && lastUser === username && (!lastEle || !lastEle.isConnected)) {
				lastMessage = "";
				username = "";
				return;
			} else {
				lastMessage = chatmessage;
				lastUser = username;
				lastEle = ele;
			}
			if (chatmessage && chatmessage.includes(" (Deleted by ")) {
				return; // I'm assuming this is a deleted message
			}

			if (chatmessage && chatmessage.includes(" Timeout by ")) {
				return; // I'm assuming this is a timed out message
			}

			if (chatmessage && chatmessage.includes(" (Banned by ")) {
				return; // I'm assuming this is a banning message
			}
		}
		
		if (channelName && settings.customtwitchstate) {
			if (settings.customtwitchaccount && settings.customtwitchaccount.textsetting && settings.customtwitchaccount.textsetting.toLowerCase() !== channelName.toLowerCase()) {
				return;
			} else if (!settings.customtwitchaccount) {
				return;
			}
		}

		try {
			if (!donations) {
				var elements = ele.querySelectorAll(".chat-line__message--cheer-amount"); // FFZ support

				for (var i = 0; i < elements.length; i++) {
					donations += parseInt(elements[i].innerText);
				}
				if (donations == 1) {
					donations += " " + getTranslation("bit");
				} else if (donations > 1) {
					donations += " " + getTranslation("bits");
				}
			}
		} catch (e) {}

		if (!donations) {
			try {
				var elements = ele.querySelectorAll(".paid-pinned-chat-message-content-container")[1]; // FFZ support
				donations = escapeHtml(elements.textContent);
			} catch (e) {}
		}

		if (!donations) {
			try {
				var cheerActionBits = getTwitchCheerActionBits(ele, chatmessage);
				if (cheerActionBits == 1) {
					donations = cheerActionBits + " " + getTranslation("bit");
				} else if (cheerActionBits > 1) {
					donations = cheerActionBits + " " + getTranslation("bits");
				}
			} catch (e) {}
		}
		

		var hasDonation = "";
		if (donations) {
			hasDonation = donations;
		}

		
		if (!chatmessage && !contentimg) {
			try {
				chatmessage = getAllContentNodes(ele.querySelector(".seventv-reward-message-container")).trim();
				eventtype = "reward";
			} catch (e) {}
		}

		if (eventtype && chatmessage) {
			// pass
		} else if (!chatmessage && !hasDonation && !username && !contentimg) {
			return;
		}

		if (settings.pluralmind && !event && chatmessage && !contentimg && !isWatchStreakNotice(ele, chatmessage) && globalThis.SSNPluralmindIntegration) {
			var pluralmindResult = await globalThis.SSNPluralmindIntegration.resolveRenderedMessage({
				username: username,
				message: chatmessage,
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				textOnly: settings.textonlymode || false,
				documentRef: document
			});
			if (pluralmindResult) {
				displayName = escapeHtml(pluralmindResult.name);
				chatmessage = pluralmindResult.cleanedMessage;
				if (pluralmindResult.color) {
					nameColor = pluralmindResult.color;
				}
				var pluralmindPronounBadge = globalThis.SSNPluralmindIntegration.createPronounBadge(pluralmindResult.pronouns);
				if (pluralmindPronounBadge) {
					chatbadges.push(pluralmindPronounBadge);
				}
			}
		}
		
		var originalMessage = "";
	    var ReplyMessage = "";
		var replyMessage = "";
		var rawReplyMarkup = "";
		var replyTarget = "";
		var hasReply = false;

		try {
			if (!privacy?.parentMatched && !settings.excludeReplyingTo && chatmessage) {
				try {
					var t = ele.querySelector(".chat-line__message-container [title], .seventv-reply-message-part");
					if (t){
						rawReplyMarkup = getAllContentNodes(t).trim();
					}
					if (!rawReplyMarkup && ele.querySelector(".reply-line--mentioned")) {
						rawReplyMarkup = getAllContentNodes(ele.querySelector(".reply-line--mentioned").parentNode).trim();
					}
					if (!rawReplyMarkup) {
						let l = ele.querySelector('path[d="M11 8h2v2h-2V8zM9 8H7v2h2V8z"]');
						if (l){
							rawReplyMarkup = getAllContentNodes(l.parentNode.parentNode.parentNode).trim();
						}
					}
				} catch (e) {
					try {
						rawReplyMarkup = getAllContentNodes(ele.querySelector(".reply-line--mentioned").parentNode).trim();
					} catch (ee) {
					}
				}

					replyTarget = getReplyTarget(ele);
					if (rawReplyMarkup) {
						replyMessage = sanitizeReplyMarkup(rawReplyMarkup);
					}

					if (replyTarget) {
						const normalizedTarget = replyTarget.startsWith("@") ? replyTarget : "@" + replyTarget;
						const replyText = stripHtmlContent(replyMessage);
						if (!replyMessage || !replyText || replyText.toLowerCase() === replyTarget.toLowerCase() || replyText.toLowerCase() === normalizedTarget.toLowerCase()) {
							replyMessage = getTranslation("replying-to", "Replying to") + " " + escapeHtml(normalizedTarget);
						}
					}

				if (!replyMessage && rawReplyMarkup) {
					const fallbackText = stripHtmlContent(rawReplyMarkup);
					if (fallbackText) {
						replyMessage = escapeHtml(fallbackText);
					}
				}

				if (replyMessage) {
					ReplyMessage = replyMessage;
					originalMessage = chatmessage;
					hasReply = true;
					// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
					if (settings.textonlymode) {
						var replyTextOnly = stripHtmlContent(replyMessage);
						if (!replyTextOnly && replyTarget) {
							const normalizedTarget = replyTarget.startsWith("@") ? replyTarget : "@" + replyTarget;
							replyTextOnly = getTranslation("replying-to", "Replying to") + " " + normalizedTarget;
						}
						if (!replyTextOnly && rawReplyMarkup) {
							replyTextOnly = stripHtmlContent(rawReplyMarkup);
						}
						replyTextOnly = replyTextOnly || getTranslation("replying-to", "Replying to");
						chatmessage = replyTextOnly + ": " + chatmessage;
					} else {
						chatmessage = "<i><small>" + replyMessage + ":&nbsp;</small></i> " + chatmessage;
					}
				}
			}
		} catch (e) {}

		try {
			if (!highlightColor) {
				highlightColor = getHighlightColor(ele);
			}
		} catch (e) {}
			
			
			if (!hasReply && !contentimg && ele.querySelector(".message-event-pill")){
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode){
					chatmessage = "<i class='event-pill'>"+getAllContentNodes(ele.querySelector(".message-event-pill")) + "</i> " + chatmessage;
				} else {
					chatmessage = getAllContentNodes(ele.querySelector(".message-event-pill")) + "  " + chatmessage;
				}
			}

		var data = {};
		
		if (ReplyMessage){
			data.initial = ReplyMessage;
		}
	    if (originalMessage){
			data.reply = originalMessage;
		}
		
		data.contentimg = contentimg;
		data.chatname = displayName;
		data.username = username;
		if (userid) data.userid = userid;
		data.chatbadges = chatbadges;
		data.nameColor = nameColor;
		data.chatmessage = chatmessage;
		data.highlightColor = highlightColor;
		data.event = eventtype;
		try {
			data.chatimg = "https://api.socialstream.ninja/twitch/?username=" + encodeURIComponent(username); // this is CORS restricted to socialstream, but this is to ensure reliability for all
		} catch (e) {
			data.chatimg = "";
		}
		data.hasDonation = hasDonation;
		data.membership = markSubscriberAsMembership ? subscriber : "";
		data.subtitle = subtitle;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "twitch";
		
		if (mod){
			data.mod = true;
		}
		if (bot){
			data.bot = true;
		}
		if (vip){
			data.vip = true;
		}


		if (brandedImageURL) {
			data.sourceImg = brandedImageURL;
		}
		if (channelName){
			data.sourceName = channelName;
		}
		if (crossChat){
			data.sourceImg = crossChat;
		}
		if (crossChatChannelIcon){
			data.sourceImg = crossChatChannelIcon;
		}
		
		if (data.hasDonation){
			data.title = getTranslation("cheers", "CHEERS");
		}

		if (privacy?.matched || ele.deleted || deletedTwitchIds.has(ele.ssnTwitchId)) return;
		ele.ssnSentTwitchId = ele.ssnTwitchId;
		if (ele.ssnSentTwitchId) {
			data.meta = { messageId: ele.ssnSentTwitchId };
			if (ReplyMessage && ele.ssnTwitchReply) data.meta.reply = ele.ssnTwitchReply;
		}
		ele.ssnMidPending = true;
		try {
			chrome.runtime.sendMessage(
				chrome.runtime.id,
				{
					message: data
				},
				function (e) {
					ele.ssnMidPending = false;
					if (e?.id){
						rememberTrackedMessageId(ele, e.id, data.chatname, data.chatmessage);
					}
				}
			);
		} catch (e) {
			//
		}
	}
	
	var settings = {};
	var BTTV = false;
	var SEVENTV = false;
	var FFZ = false;
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents

	if (chrome && chrome.runtime) {
		chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
			try {
				if ("getSource" === request) {
					sendResponse("twitch");
					return;
				}
				if ("focusChat" == request) {
					// console.log("FOCUS");
					if (!isExtensionOn || isEmbeddedPopout()) {
						return;
					}
						
					const input = document.querySelector('[data-a-target="chat-input"]');
					// Slate leaves a zero-width marker in an empty box. Let the sender
					// retry focus if Twitch is still clearing the last post. Never submit a draft.
					if (!input || (input.value || input.textContent || "").replace(/\uFEFF/g, "") ||
						input.querySelector("img, [data-slate-void]")) {
						sendResponse(false);
						return;
					}
					input.focus();
					simulateFocus(input);
					
					sendResponse(true);
					return;
				}
				
				if (typeof request === "object") {
					if ("state" in request) {
						if (!isExtensionOn || !request.state) twitchCaptureStartedAt = Date.now();
						isExtensionOn = request.state;
					}
					if ("settings" in request) {
						settings = request.settings;
						sendResponse(true);
						//console.log(settings);
						if (settings.bttv) {
							chrome.runtime.sendMessage(chrome.runtime.id, { getBTTV: true, channel: channelName ? channelName.toLowerCase() : null, type:"twitch" }, function (response) {});
						}
						if (settings.seventv) {
							chrome.runtime.sendMessage(chrome.runtime.id, { getSEVENTV: true, channel: channelName ? channelName.toLowerCase() : null, type:"twitch" }, function (response) {});
						}
						if (settings.ffz) {
							chrome.runtime.sendMessage(chrome.runtime.id, { getFFZ: true, channel: channelName ? channelName.toLowerCase() : null, type:"twitch"}, function (response) {});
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
				}

				// twitch doesn't capture avatars already.
			} catch (e) {console.error(e);}
			sendResponse(false);
		});

		chrome.runtime.sendMessage(
			chrome.runtime.id, {getSettings: true},	function (response) {
				// {"state":isExtensionOn,"streamID":channel, "settings":settings}
				//console.log(response, response.settings);
				
				if (response && "settings" in response) {
					settings = response.settings;
					//console.log({...settings});
					if (settings.bttv && !BTTV) {
						chrome.runtime.sendMessage(chrome.runtime.id, { getBTTV: true, channel: channelName ? channelName.toLowerCase() : null, type:"twitch" }, function (response) {
								//console.log(response);
						});
					}
					if (settings.seventv && !SEVENTV) {
						chrome.runtime.sendMessage(chrome.runtime.id, { getSEVENTV: true, channel: channelName ? channelName.toLowerCase() : null, type:"twitch" }, function (response) {
								//console.log(response);
						});
					}
					if (settings.ffz && !FFZ) {
						chrome.runtime.sendMessage(chrome.runtime.id, { getFFZ: true, channel: channelName ? channelName.toLowerCase() : null, type:"twitch" }, function (response) {
								//console.log(response);
						});
					}
				}
				if (response && "state" in response) {
					
					isExtensionOn = response.state;
					
					checkFollowers();
				}
			}
		);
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
				} catch (e) {}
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

	function getWatchStreakCount(message) {
		var plainMessage = String(message || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
		var match = plainMessage.match(/watched\s+(\d+)\s+consecutive\s+streams?.*watch\s+streak/i)
			|| plainMessage.match(/(\d+).*watch\s+streak/i);
		return match ? parseInt(match[1], 10) || 0 : 0;
	}

	function isWatchStreakNotice(ele, message) {
		var marker = "";
		try {
			marker = [
				ele && ele.getAttribute("data-a-target"),
				ele && ele.getAttribute("data-test-selector"),
				ele && ele.className
			].filter(Boolean).join(" ").toLowerCase();
		} catch (e) {}
		return marker.indexOf("watch-streak") !== -1
			|| marker.indexOf("watch_streak") !== -1
			|| /watch\s+streak/i.test(String(message || "").replace(/<[^>]*>/g, " "));
	}

	async function processEvent(ele) {
		
		ele.dataset.ignore = true;
		
		var data = {};
		var displayName = "";
		var displayNameEle = ele.querySelector(SELECTORS.displayName); 
		if (displayNameEle){
			displayName = displayNameEle.innerText;
			if (displayName){
				displayName = normalizeDisplayName(displayName);
			}
		}
		data.chatname = displayName;
		// Rewards and resubs can show a localized name instead of the account login.
		const login = displayNameEle?.closest("[data-a-user]")?.getAttribute("data-a-user") || getDeleteUsername(ele);
		if (login) data.username = login;
		data.chatbadges = [];
		data.nameColor = "";
		data.chatmessage = getAllContentNodes(ele,"event");
		data.chatimg = "";
		data.hasDonation = "";
		data.membership = "";
		data.type = "twitch";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.event = true;
		
		if (!data.chatmessage) {
			return;
		}
		
		var isWatchStreak = isWatchStreakNotice(ele, data.chatmessage);
		if (isWatchStreak && !settings.showtwitchwatchstreaks) {
			return;
		}

		const giftBundle = data.chatmessage.match(/\bgifting\s+(\d+)\s+(?:tier\s*[123]\s+)?sub(?:scription)?s?\b/i);
		if (isWatchStreak) {
			data.event = "watch_streak";
			data.meta = {
				streakCount: getWatchStreakCount(data.chatmessage),
				milestoneId: ele.getAttribute("data-id") || ele.id || ""
			};
		} else if (ele.querySelector("[class*='channel-points-reward']")){
			data.event = "reward";
		} else if (giftBundle || (data.chatmessage.includes(" gifting ") && data.chatmessage.includes(" Sub"))) {
			data.event = "giftpurchase";
			if (giftBundle) data.giftCount = Number(giftBundle[1]);
		} else if ((data.chatmessage.includes(" gifted ") && data.chatmessage.includes(" Sub")) ||
			/\bgifted\s+(?:a|\d+)\s+(?:tier\s*[123]\s+)?sub(?:scription)?s?\b/i.test(data.chatmessage)) {
			data.event = "subscription_gift";
		} else {
			// Twitch can announce a renewal as "subscribed" followed by the cumulative duration.
			const duration = data.chatmessage.match(/\bthey(?:['\u2019]ve|&#0*39;ve|\s+have)\s+subscribed\s+for\s+(\d+)\s+months?\b/i);
			if (duration && Number(duration[1]) > 1) {
				data.event = "resub";
				data.meta = { cumulativeMonths: Number(duration[1]) };
			}
		}

		const check = globalThis.SSNChatRetention?.check(data);
		if (check && (await check)?.matched) return;

		const isMembershipNotice = (data.event === "giftpurchase") || (data.event === "subscription_gift") || isSubscriptionNoticeText(data.chatmessage);
		if (isMembershipNotice) {
			data.membership = getTranslation("subscriber", "SUBSCRIBER");
		}
		

		if (brandedImageURL) {
			data.sourceImg = brandedImageURL;
		}
		if (channelName){
			data.sourceName = channelName;
		}

		try {
			chrome.runtime.sendMessage(
				chrome.runtime.id,
				{
					message: data
				},
				function (e) {}
			);
		} catch (e) {
			//
		}
	}

	function deleteThis(ele) {
		try {
			const messageEle = getMessageContainer(ele) || ele;
			if (!messageEle || messageEle.nodeType !== 1) {
				return;
			}
			messageEle.dataset.ignore = true;
			if (messageEle.deleted) {
				return;
			}
			if (readNativeTwitchId(messageEle)) {
				messageEle.deleted = true;
				deleteNativeTwitchMessage(messageEle.ssnTwitchId, messageEle);
				return;
			}
			if (messageEle.ssnMidPending && !messageEle.dataset.mid) {
				messageEle.ssnDeletePending = true;
				return;
			}
			messageEle.deleted = true;

			var data = {};
			data.type = "twitch";

			const trackedId = getTrackedMessageId(messageEle);
			if (trackedId !== null) {
				data.id = trackedId;
			}

			const chatname = getDeleteChatName(messageEle) || getDeleteChatName(ele);
			if (chatname) {
				data.chatname = chatname;
			}
			if (settings.pluralmind) {
				const username = getDeleteUsername(messageEle) || getDeleteUsername(ele);
				if (username) {
					data.username = username;
					data.meta = { pluralmind: true };
				}
			}

			if (!data.id && !data.username && !data.chatname) {
				return;
			}

			try {
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					{
						delete: data
					},
					function (e) {}
				);
			} catch (e) {
				//
			}
		} catch (e) {}
	}
	
	function checkMessage(ele){
		if (ele.classList.contains("seventv-message") || ele.classList.contains("chat-line__message") || ele.classList.contains("paid-pinned-chat-message-content-wrapper")){
			checkList.push([processMessage,(ele)]);
		} else {
			let nextElement = ele.querySelector(SELECTORS.messageContainer);
			if (nextElement){
				if (nextElement.dataset.ignore) {
					return;
				}
				checkList.push([processMessage,(nextElement)]); // good
			}
		}
	}
					
	var twitchChatObserver = null;
	var twitchChatObserverTarget = null;
	var twitchChatObserverWatchdog = null;

	function onElementInsertedTwitch(target) {
		// A reopened pop-out can receive a deletion before its next new chat row.
		const existingRow = target.querySelector(".chat-line__message");
		if (existingRow) readNativeTwitchId(existingRow);
		var onMutationsObserved = function(mutations) {
			if (!isExtensionOn || isEmbeddedPopout()) {
				return;
			}
			
			const len = mutations.length;
			for (let i = 0; i < len; i++) {
				const mutation = mutations[i];
				
				if (mutation.target === target) continue;
				
				if (mutation.type === "attributes") {
					const marker = mutation.target.classList.contains("deleted") ? mutation.target : getTwitchDeleteMarker(mutation.target);
					if (marker) deleteThis(marker);
					continue;
				}
				
				if (mutation.type !== "childList" || !mutation.addedNodes.length) continue;
				
				const nodes = mutation.addedNodes;
				const nodesLen = nodes.length;
				
				for (let j = 0; j < nodesLen; j++) {
					const node = nodes[j];
					if (!node || !node.dataset || node.nodeType === 3) continue;
					
					try {
						sendHypeTrainFromDom(node);

						const marker = getTwitchDeleteMarker(node);
						if (marker) {
							deleteThis(marker);
							continue;
						}

						const knockElement = findKnockAlertContainer(node);
						if (knockElement){
							checkList.push([processKnockAlert, knockElement]);
							continue;
						}

						// Always capture stream events (resubs, etc.)
						nextElement = node.querySelector('.user-notice-line, [data-test-selector="user-notice-line"]');
						if (nextElement){
							if (nextElement.dataset.ignore) {
								continue;
							}
							checkMessage(node);
							checkList.push([processEvent,(nextElement)]);

						} else if ((node.dataset.testSelector == "user-notice-line") || node.classList.contains("user-notice-line")) {
							checkMessage(node);
							checkList.push([processEvent,(node)]);

						} else if ((node.parentNode.dataset.testSelector == "user-notice-line") || node.parentNode.classList.contains("user-notice-line")) {
							if (node.parentNode.dataset.ignore){
								continue;
							}
							checkMessage(node.parentNode);
							checkList.push([processEvent,(node.parentNode)]);

						} else if ((node.parentNode.parentNode.dataset.testSelector == "user-notice-line") || node.parentNode.parentNode.classList.contains("user-notice-line")) {
							if (node.parentNode.parentNode.dataset.ignore){
								continue;
							}
							checkMessage(node.parentNode.parentNode);
							checkList.push([processEvent,(node.parentNode.parentNode)]);
						} else {
							checkMessage(node);
						}
					} catch (e) {
						console.error(e);
					}
				}
				checkNextList(mutation.target);
			};
		}

		var config = {
			childList: true, // Observe the addition of new child nodes
			subtree: true, // Observe the target node and its descendants
			attributes: true, // Observe attributes changes
			attributeOldValue: true, // Optionally capture the old value of the attribute
			attributeFilter: ["data-a-target", "class"] // Observe Twitch delete markers on current and legacy DOMs
		};
		replaceTwitchChatObserver(target, onMutationsObserved, config);
	}

	function replaceTwitchChatObserver(target, onMutationsObserved, config) {
		if (!target) {
			return false;
		}
		if (twitchChatObserver && twitchChatObserverTarget === target && target.isConnected) {
			return true;
		}
		if (twitchChatObserver) {
			try {
				twitchChatObserver.disconnect();
			} catch(e) {}
		}
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		twitchChatObserver = new MutationObserver(onMutationsObserved);
		twitchChatObserver.observe(target, config);
		twitchChatObserverTarget = target;
		return true;
	}

	function refreshTwitchChatObserver() {
		var target = document.querySelector(checkElement);
		if (!target) {
			return false;
		}
		if (twitchChatObserver && twitchChatObserverTarget === target && target.isConnected) {
			return true;
		}
		onElementInsertedTwitch(target);
		return true;
	}

	function startTwitchChatObserverWatchdog() {
		if (twitchChatObserverWatchdog) {
			return;
		}
		twitchChatObserverWatchdog = setInterval(function () {
			if (refreshTwitchChatObserver() && (activeHypeTrainDom || waitingForHypeTrainLevel) && !isEmbeddedPopout()) {
				sendHypeTrainFromDom(document, true);
			}
			checkTwitchPinata();
		}, 1000);
	}

	console.log("Social Stream Ninja injected");

	var counter = 0;
	var checkElement = ".chat-list--other, .chat-list--default, .chat-room__content";
	
	var checkList = [];
	var checkListTimer = null;
	var processingCheckList = false;

	function checkNextList(changedNode) {
		if (processingCheckList) return;
		if (checkListTimer !== null) {
			// Let the next row finish assembling, but do not let unrelated DOM activity
			// keep postponing messages already waiting to be captured.
			const nextRow = checkList.length && checkList[0][1];
			if (!changedNode || !nextRow || nextRow.dataset.ignore || !nextRow.contains(changedNode)) return;
			clearTimeout(checkListTimer);
		}
		
		checkListTimer = setTimeout(() => {
			checkListTimer = null;
			processingCheckList = true;
			
			try {
				// Process one item at a time to maintain original behavior
				while (checkList.length) {
					const func = checkList[0];
					if (func[1] && !func[1].dataset.ignore && func[1].isConnected) {
						func[0](func[1]);
						break; // Process one item then wait
					}
					checkList.shift();
				}
			} catch(e) {
				console.error(e);
			}
			
			processingCheckList = false;
			
			if (checkList.length) {
				checkNextList(); // Schedule next batch after 20ms
			}
		}, 20);
	}

	var checkReady = null;

	function queueTwitchStartupRows(target) {
		// Keep history skipped, but capture live rows delivered while the pop-out was settling.
		var capture = isExtensionOn && !isEmbeddedPopout();
		var seen = new Set();
		var rows = document.querySelectorAll("seventv-container, .seventv-message, .chat-line__message, .paid-pinned-chat-message-content-wrapper");
		for (var row of rows) {
			if (capture && !row.dataset.ignore && !initialTwitchRows.has(row) &&
				target.contains(row) && row.matches(".chat-line__message") && !row.closest('.user-notice-line, [data-test-selector="user-notice-line"]')) {
				var id = readNativeTwitchId(row, true);
				var sentAt = Number(row.getAttribute("data-ssn-twitch-live-at"));
				row.removeAttribute("data-ssn-twitch-live-at");
				if (id && sentAt >= twitchCaptureStartedAt && !seen.has(id)) {
					seen.add(id);
					checkMessage(row);
					continue;
				}
			}
			row.dataset.ignore = true;
		}
		if (seen.size) checkNextList();
	}

	function startChatWatcher() {
		return setInterval(function () {
			counter += 1;
			
			if (counter == 10) {
				checkElement = ".chat-list--other, .chat-list--default, .chat-room__content, #root";
			}
			
			const initialTarget = document.querySelector(checkElement);
			
			if (initialTarget) {
				// just in case
				console.log("Social Stream Ninja Start");
				clearInterval(checkReady);
				setTimeout(function () {
					console.log("Social Stream Ninja ready to go");

					let target = initialTarget.isConnected ? initialTarget : document.querySelector(checkElement);
					if (!target) {
						console.warn("Social Stream Ninja: chat container missing, retrying…");
						checkReady = startChatWatcher();
						return;
					}

					queueTwitchStartupRows(target);
					onElementInsertedTwitch(target);
					startTwitchChatObserverWatchdog();

					if (document.querySelector('[data-a-target="consent-banner-accept"]')) {
						document.querySelector('[data-a-target="consent-banner-accept"]').click();
						if (document.querySelector(".consent-banner")) {
							document.querySelector(".consent-banner").remove();
						}
					}
				}, 3000);
			}

			if (document.querySelector('[data-a-target="consent-banner-accept"]')) {
				document.querySelector('[data-a-target="consent-banner-accept"]').click();
				if (document.querySelector(".consent-banner")) {
					document.querySelector(".consent-banner").remove();
				}
			}
		}, 500);
	}

	checkReady = startChatWatcher();
	
	function checkFollowers(){
		sendHypeTrainFromDom(document);

		if (channelName && isExtensionOn && (settings.showviewercount || settings.hypemode)){
			fetch('https://api.socialstream.ninja/twitch/viewers?username='+channelName)
			  .then(response => response.text())
			  .then(count => {
				let viewerCount = 0; // Default to 0 if invalid
				try {
					if (count == parseInt(count)){
						viewerCount = parseInt(count);
					}
				} catch (e) {
					//console.log(e);
				}

				// Always send viewer update (even if 0) to clear stale counts
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					({message:{
							type: 'twitch',
							event: 'viewer_update',
							meta: viewerCount
						}
					}),
					function (e) {}
				);
				  //console.log('Viewer count:', viewerCount);
			  })
			  .catch(error => {
				// Send 0 on fetch error to clear stale counts
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					({message:{
							type: 'twitch',
							event: 'viewer_update',
							meta: 0
						}
					}),
					function (e) {}
				);
			  });
		}
		
		if (isExtensionOn && document.querySelector(".community-highlight")){
			let message = getTextWithSpaces(document.querySelector(".community-highlight"));
			
			chrome.runtime.sendMessage(
				chrome.runtime.id,
				({message:{ 
						type: 'twitch',
						event: 'community_highlight',
						meta: message
					}
				}),
				function (e) {}
			);
		}
	}
	
	setInterval(function(){checkFollowers()},30000);
	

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
