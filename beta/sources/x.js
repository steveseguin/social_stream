(function () {

	function isSupportedXLivePage() {
		try {
			var path = (window.location.pathname || "").toLowerCase();
			var liveMatch = path.match(/^\/([^\/]+)\/(chat|live|livechat)\/?$/);
			var reservedRoutes = ["i", "messages", "notifications", "bookmarks", "settings", "compose"];
			return !!(liveMatch && (reservedRoutes.indexOf(liveMatch[1]) === -1)) ||
				path.startsWith("/i/broadcasts/");
		} catch(e) {
			return false;
		}
	}
	 
	function toDataURL(url, callback) {
	  var xhr = new XMLHttpRequest();
	  xhr.onload = function() {
		  
		var blob = xhr.response;
    
		if (blob.size > (55 * 1024)) {
		  callback(url); // Image size is larger than 25kb.
		  return;
		}

		var reader = new FileReader();
		
		
		reader.onloadend = function() {
		  callback(reader.result);
		}
		reader.readAsDataURL(xhr.response);
	  };
	  xhr.open('GET', url);
	  xhr.responseType = 'blob';
	  xhr.send();
	}

	function escapeHtml(unsafe){ // when goofs be trying to hack me
		return unsafe
			 .replace(/&/g, "&amp;")
			 .replace(/</g, "&lt;")
			 .replace(/>/g, "&gt;")
			 .replace(/"/g, "&quot;")
			 .replace(/'/g, "&#039;") || "";
	}

	function getAllContentNodes(element) { // takes an element.
		var resp = "";
		
		if (!element){return resp;}
		
		if (!element.childNodes || !element.childNodes.length){
			if (element.textContent){
				return escapeHtml(element.textContent) || "";
			} else {
				return "";
			}
		}
		
		element.childNodes.forEach(node=>{
			if (node.childNodes.length){
				resp += getAllContentNodes(node)
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)){
				resp += escapeHtml(node.textContent)+" ";
			} else if (node.nodeType === 1){
				// Capture contract: textonly=true means a literal chatmessage string, not HTML.
				// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
				// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode){ 
					if ((node.nodeName == "IMG") && node.src){
						node.src = node.src+"";
					}
					resp += node.outerHTML;
				}
			}
		});
		return resp;
	}
	
	function isColorVeryDark(color) {
		const rgb = color.match(/\d+/g).map(Number);

		const R = rgb[0] / 255;
		const G = rgb[1] / 255;
		const B = rgb[2] / 255;

		const luminance = 0.2126 * R + 0.7152 * G + 0.0722 * B;

		const darkThreshold = 0.2; 

		return luminance < darkThreshold;
	}

	const MESSAGE_KEY_TTL = 5 * 60 * 1000;
	const MAX_MESSAGE_KEYS = 500;
	var seenMessageKeys = new Map();
	var legacyRowKeys = new WeakMap();
	var pendingMessageNodes = new WeakSet();
	var messageRetryCounts = new WeakMap();
	var observedContainer = null;
	const X_CHAT_LIST = '[role="region"][data-element-scroller]';
	var lastChatIndex = null;
	var incompleteChatRows = new Set();
	var xStudioResolverFrame = null;
	var xStudioResolverStarted = false;
	var xNotLiveReloadTimer = null;
	var xChatOnlyContainer = null;
	var xChatOnlyPreviousBackgroundValue = "";
	var xChatOnlyPreviousBackgroundPriority = "";
	const X_STUDIO_MESSAGE_TYPE = "socialstream-x-studio-broadcasts";
	const X_CHAT_ONLY_QUERY = "socialstream=chat";
	const X_NOT_LIVE_RELOAD_DELAY = 15000;

	function getXLiveScreenName() {
		try {
			var match = (window.location.pathname || "").match(/^\/([^\/]+)\/(chat|live|livechat)\/?$/i);
			return match ? decodeURIComponent(match[1]).toLowerCase() : "";
		} catch(e) {
			return "";
		}
	}

	function isXChatOnlyBroadcastPage() {
		try {
			return /^\/i\/broadcasts\/[^\/]+\/?$/i.test(window.location.pathname || "") &&
				/(?:^|[?&])socialstream=chat(?:&|$)/i.test(window.location.search || "");
		} catch(e) {
			return false;
		}
	}

	// Intentional scope: Studio resolution is only a best-effort browser helper
	// for username-style /live URLs. Direct /i/broadcasts/ pages are the capture
	// surface; Electron must not depend on, bundle, or repeatedly restart this
	// hidden Studio iframe unless the resolver becomes a supported desktop feature.
	// Electron instead retains the guarded not-live reload fallback below.
	function startXStudioResolver() {
		if (xStudioResolverStarted || !getXLiveScreenName()) {
			return;
		}
		xStudioResolverStarted = true;
		try {
			xStudioResolverFrame = document.createElement("iframe");
			xStudioResolverFrame.setAttribute("aria-hidden", "true");
			xStudioResolverFrame.src = "https://studio.x.com/live?rwebShell=1&socialstreamResolver=1";
			xStudioResolverFrame.style.cssText = "position:fixed!important;width:1px!important;height:1px!important;left:-10px!important;top:-10px!important;opacity:0!important;pointer-events:none!important;border:0!important;";
			(document.body || document.documentElement).appendChild(xStudioResolverFrame);
			console.log("Resolving active X broadcast through Live Studio.");
		} catch(e) {
			xStudioResolverStarted = false;
			xStudioResolverFrame = null;
		}
	}

	window.addEventListener("message", function(event) {
		if (!xStudioResolverFrame || (event.source !== xStudioResolverFrame.contentWindow) ||
			(event.origin !== "https://studio.x.com")) {
			return;
		}
		var data = event.data;
		if (!data || (data.type !== X_STUDIO_MESSAGE_TYPE) || !Array.isArray(data.broadcasts)) {
			return;
		}
		var screenName = getXLiveScreenName();
		for (var i = 0; i < data.broadcasts.length; i++) {
			var broadcast = data.broadcasts[i] || {};
			if (String(broadcast.ownerScreenName || "").toLowerCase() !== screenName ||
				String(broadcast.stateName || "").toLowerCase() !== "running" ||
				!/^[A-Za-z0-9_-]+$/.test(String(broadcast.broadcastId || ""))) {
				continue;
			}
			window.location.replace("https://x.com/i/broadcasts/" + broadcast.broadcastId + "?" + X_CHAT_ONLY_QUERY);
			return;
		}
	});

	function clearXChatOnlyLayout() {
		var style = document.getElementById("socialstream-x-chat-only-style");
		if (style && style.parentNode) {
			style.parentNode.removeChild(style);
		}
		try {
			var markedNodes = document.querySelectorAll("[data-socialstream-x-chat-only], [data-socialstream-x-chat-path]");
			for (var i = 0; i < markedNodes.length; i++) {
				markedNodes[i].removeAttribute("data-socialstream-x-chat-only");
				markedNodes[i].removeAttribute("data-socialstream-x-chat-path");
			}
		} catch(e) {}
		if (xChatOnlyContainer && xChatOnlyContainer.style) {
			if (xChatOnlyPreviousBackgroundValue) {
				xChatOnlyContainer.style.setProperty("background-color", xChatOnlyPreviousBackgroundValue, xChatOnlyPreviousBackgroundPriority);
			} else {
				xChatOnlyContainer.style.removeProperty("background-color");
			}
		}
		xChatOnlyContainer = null;
		xChatOnlyPreviousBackgroundValue = "";
		xChatOnlyPreviousBackgroundPriority = "";
	}

	function applyXChatOnlyLayout() {
		if (!isXChatOnlyBroadcastPage()) {
			clearXChatOnlyLayout();
			return;
		}
		if (xChatOnlyContainer && xChatOnlyContainer.isConnected) {
			return;
		}
		if (xChatOnlyContainer) {
			clearXChatOnlyLayout();
		}
		var composer = getChatComposer(document);
		if (!composer) {
			return;
		}
		var current = composer;
		while (current && (current !== document.body)) {
			var rect = current.getBoundingClientRect ? current.getBoundingClientRect() : null;
			if (rect && (rect.height >= (window.innerHeight * 0.6)) && (rect.width >= 240)) {
				xChatOnlyContainer = current;
				break;
			}
			current = current.parentElement;
		}
		if (!xChatOnlyContainer) {
			return;
		}
		xChatOnlyPreviousBackgroundValue = xChatOnlyContainer.style.getPropertyValue("background-color");
		xChatOnlyPreviousBackgroundPriority = xChatOnlyContainer.style.getPropertyPriority("background-color");
		xChatOnlyContainer.setAttribute("data-socialstream-x-chat-only", "true");
		current = xChatOnlyContainer.parentElement;
		while (current && (current !== document.documentElement)) {
			current.setAttribute("data-socialstream-x-chat-path", "true");
			current = current.parentElement;
		}
		try {
			xChatOnlyContainer.style.setProperty("background-color", window.getComputedStyle(document.body).backgroundColor, "important");
		} catch(e) {}
		var style = document.getElementById("socialstream-x-chat-only-style");
		if (!style) {
			style = document.createElement("style");
			style.id = "socialstream-x-chat-only-style";
			style.textContent = "html,body{overflow:hidden!important;}[data-socialstream-x-chat-path='true']{transform:none!important;filter:none!important;perspective:none!important;contain:none!important;}[data-socialstream-x-chat-path='true']>:not([data-socialstream-x-chat-path='true']):not([data-socialstream-x-chat-only='true']){display:none!important;}[data-socialstream-x-chat-only='true']{position:fixed!important;inset:0!important;width:100vw!important;max-width:none!important;height:100vh!important;margin:0!important;border:0!important;border-radius:0!important;z-index:2147483647!important;background:inherit!important;}";
			(document.head || document.documentElement).appendChild(style);
		}
	}

	function pruneSeenMessageKeys() {
		const cutoff = Date.now() - MESSAGE_KEY_TTL;
		seenMessageKeys.forEach(function(timestamp, key){
			if (!timestamp || (timestamp < cutoff)) {
				seenMessageKeys.delete(key);
			}
		});
		while (seenMessageKeys.size > MAX_MESSAGE_KEYS) {
			const oldestKey = seenMessageKeys.keys().next().value;
			if (typeof oldestKey === "undefined") {
				break;
			}
			seenMessageKeys.delete(oldestKey);
		}
	}

	function normalizeMessageKey(value) {
		return String(value || "").replace(/\s+/g, " ").trim();
	}

	function isLikelyTimeLabel(value) {
		const text = normalizeMessageKey(value).toLowerCase();
		if (!text) {
			return false;
		}
		return /^\d{1,2}:\d{2}\s?(am|pm)$/.test(text);
	}

	function rememberMessageKey(key) {
		if (!key) {
			return;
		}
		if (seenMessageKeys.has(key)) {
			seenMessageKeys.delete(key);
		}
		seenMessageKeys.set(key, Date.now());
		pruneSeenMessageKeys();
	}

	function hasSeenMessageKey(key) {
		if (!key) {
			return false;
		}
		pruneSeenMessageKeys();
		if (!seenMessageKeys.has(key)) {
			return false;
		}
		rememberMessageKey(key);
		return true;
	}

	function getAvatarContainer(ele) {
		if (!ele || (ele.nodeType !== 1)) {
			return null;
		}
		if (ele.matches && ele.matches("[data-testid^='UserAvatar-Container-']")) {
			return ele;
		}
		try {
			return ele.querySelector("[data-testid^='UserAvatar-Container-']");
		} catch(e) {
			return null;
		}
	}

	function getChatComposer(root) {
		const scope = root && root.querySelector ? root : document;
		try {
			return scope.querySelector("textarea[aria-label='Send a message'], textarea[placeholder='Send a message'], textarea[inputmode='text']");
		} catch(e) {
			return null;
		}
	}

	function getAvatarContainers(root) {
		if (!root || !root.querySelectorAll) {
			return [];
		}
		try {
			return root.querySelectorAll("[data-testid^='UserAvatar-Container-']");
		} catch(e) {
			return [];
		}
	}

	function getLegacyDisplayNameElement(ele) {
		if (!ele || !ele.querySelector) {
			return null;
		}
		try {
			return ele.querySelector("span[style*='color']");
		} catch(e) {
			return null;
		}
	}

	function getDisplayNameElement(ele) {
		if (!ele || !ele.querySelectorAll) {
			return getLegacyDisplayNameElement(ele);
		}
		try {
			const candidates = ele.querySelectorAll("a[href^='/'] span");
			for (let i = 0; i < candidates.length; i++) {
				const candidate = candidates[i];
				const text = (candidate.textContent || "").trim();
				if (!text || text.startsWith("@")) {
					continue;
				}
				if (candidate.closest("[data-testid^='UserAvatar-Container-']")) {
					continue;
				}
				return candidate;
			}
		} catch(e) {}
		return getLegacyDisplayNameElement(ele);
	}

	function getLegacyMessageContentNode(ele) {
		if (!ele) {
			return null;
		}
		try {
			if (ele.childNodes && (ele.childNodes.length > 1) && ele.childNodes[1]) {
				return ele.childNodes[1];
			}
		} catch(e) {}
		try {
			const button = ele.querySelector ? ele.querySelector("button") : null;
			if (button) {
				return button;
			}
		} catch(e) {}
		try {
			if (ele.querySelectorAll) {
				const spans = ele.querySelectorAll("span");
				if (spans.length) {
					return spans[spans.length - 1];
				}
			}
		} catch(e) {}
		return null;
	}

	function getMessageContentNode(ele) {
		if (!ele || !ele.querySelectorAll) {
			return getLegacyMessageContentNode(ele);
		}
		try {
			const spans = ele.querySelectorAll("span");
			let candidate = null;
			let bestScore = 0;
			for (let i = 0; i < spans.length; i++) {
				const span = spans[i];
				if (span.closest("a[href^='/']")) {
					continue;
				}
				if (span.closest("[data-testid^='UserAvatar-Container-']")) {
					continue;
				}
				if (span.closest("button")) {
					continue;
				}
				if (span.querySelector("[data-testid='icon-verified']")) {
					continue;
				}
				const hasImage = !!span.querySelector("img[src]");
				const text = (span.textContent || "").trim();
				if (!text && !hasImage) {
					continue;
				}
				const content = normalizeMessageKey(getAllContentNodes(span));
				const score = content.length + (hasImage ? 25 : 0);
				if ((score >= bestScore) || !candidate) {
					bestScore = score;
					candidate = span;
				}
			}
			if (candidate) {
				return candidate;
			}
		} catch(e) {}
		return getLegacyMessageContentNode(ele);
	}

	function isLikelyLegacyMessageRow(ele) {
		if (!ele || (ele.nodeType !== 1)) {
			return false;
		}
		try {
			if (!getLegacyDisplayNameElement(ele)) {
				return false;
			}
			const messageNode = getLegacyMessageContentNode(ele);
			if (!messageNode) {
				return false;
			}
			const messageText = normalizeMessageKey(getAllContentNodes(messageNode));
			return !!messageText;
		} catch(e) {}
		return false;
	}

	function isLikelyMessageRow(ele) {
		if (!ele || (ele.nodeType !== 1) || !ele.querySelectorAll) {
			return false;
		}
		try {
			if (ele.querySelectorAll("[data-testid^='UserAvatar-Container-']").length !== 1) {
				return false;
			}
			if (!getDisplayNameElement(ele)) {
				return false;
			}
			if (!getMessageContentNode(ele)) {
				return false;
			}
			return true;
		} catch(e) {}
		return false;
	}

	function findLegacyMessageRow(ele) {
		let current = ele;
		while (current && (current.nodeType === 1)) {
			if (isLikelyLegacyMessageRow(current)) {
				return current;
			}
			const parent = current.parentElement;
			if (!parent || (parent === document.body)) {
				break;
			}
			if (getChatComposer(parent)) {
				break;
			}
			current = parent;
		}
		return isLikelyLegacyMessageRow(ele) ? ele : null;
	}

	function getMessageRow(ele) {
		const avatar = getAvatarContainer(ele);
		if (!avatar) {
			return findLegacyMessageRow(ele);
		}
		let current = avatar;
		let lastMatch = null;
		while (current && (current.nodeType === 1)) {
			if (isLikelyMessageRow(current)) {
				lastMatch = current;
			}
			const parent = current.parentElement;
			if (!parent) {
				break;
			}
			try {
				if (parent.querySelectorAll("[data-testid^='UserAvatar-Container-']").length > 1) {
					break;
				}
			} catch(e) {}
			if (parent.matches && parent.matches('[data-testid="chatContainer"]')) {
				break;
			}
			if (getChatComposer(parent)) {
				break;
			}
			current = parent;
		}
		return lastMatch;
	}

	function getUsernameFromRow(row) {
		if (!row || !row.querySelectorAll) {
			return "";
		}
		try {
			const explicitLinks = row.querySelectorAll("a[href^='/'] span");
			for (let i = 0; i < explicitLinks.length; i++) {
				const text = (explicitLinks[i].textContent || "").trim();
				if (text.startsWith("@")) {
					return escapeHtml(text.replace(/^@+/, ""));
				}
			}
		} catch(e) {}
		try {
			const avatar = getAvatarContainer(row);
			if (!avatar) {
				throw new Error("Missing avatar container");
			}
			const avatarId = avatar.getAttribute("data-testid") || "";
			if (avatarId.startsWith("UserAvatar-Container-")) {
				return escapeHtml(avatarId.replace("UserAvatar-Container-", ""));
			}
		} catch(e) {}
		try {
			const nameElement = getDisplayNameElement(row);
			if (nameElement && nameElement.parentNode && nameElement.parentNode.parentNode && nameElement.parentNode.parentNode.nextSibling) {
				const fallbackUsername = escapeHtml(nameElement.parentNode.parentNode.nextSibling.textContent.trim());
				if (fallbackUsername.startsWith("@")) {
					return fallbackUsername.replace(/^@+/, "");
				}
			}
		} catch(e) {}
		return "";
	}

	function buildMessageKey(row, username, chatname, msg) {
		let avatarKey = "";
		try {
			const avatar = getAvatarContainer(row);
			if (avatar) {
				avatarKey = avatar.getAttribute("data-testid") || "";
			}
		} catch(e) {}
		const key = [
			avatarKey,
			String(username || chatname || "").toLowerCase(),
			normalizeMessageKey(msg)
		].join("|");
		// Identical rows still on screen together are separate messages. Rebuilding
		// the same list must yield the same keys, even with new DOM nodes.
		legacyRowKeys.set(row, key);
		let occurrence = 0;
		for (let prior = row.previousElementSibling; prior; prior = prior.previousElementSibling) {
			if (legacyRowKeys.get(prior) === key) occurrence++;
		}
		return occurrence ? occurrence + "|" + key : key;
	}

	function buildMessageKeyFromRow(row) {
		try {
			if (!row || !row.querySelectorAll) {
				return "";
			}
			const nameElement = getDisplayNameElement(row);
			const messageNode = getMessageContentNode(row);
			if (!nameElement || !messageNode) {
				return "";
			}
			const chatname = escapeHtml((nameElement.textContent || "").trim().split(":")[0] || "");
			const msg = normalizeMessageKey(getAllContentNodes(messageNode));
			if (!chatname || !msg) {
				return "";
			}
			const username = getUsernameFromRow(row);
			return buildMessageKey(row, username, chatname, msg);
		} catch(e) {
			return "";
		}
	}

	function scheduleProcessMessage(ele, delay) {
		const row = getMessageRow(ele);
		if (!row || row.skip || pendingMessageNodes.has(row)) {
			return;
		}
		pendingMessageNodes.add(row);
		setTimeout(function() {
			pendingMessageNodes.delete(row);
			if (!row || !row.isConnected || row.skip) {
				return;
			}
			processMessage(row);
		}, typeof delay === "number" ? delay : 350);
	}

	function markExistingMessagesAsSkipped(container) {
		if (!container || !container.querySelectorAll) {
			return;
		}
		const avatars = getAvatarContainers(container);
		const seenRows = new WeakSet();
		for (let i = 0; i < avatars.length; i++) {
			const row = getMessageRow(avatars[i]);
			if (!row || seenRows.has(row)) {
				continue;
			}
			seenRows.add(row);
			const rowKey = buildMessageKeyFromRow(row);
			if (rowKey) {
				rememberMessageKey(rowKey);
			}
			row.skip = true;
			try {
				pendingMessageNodes.delete(row);
			} catch(e) {}
			try {
				messageRetryCounts.delete(row);
			} catch(e) {}
		}
	}

	function resolveChatContainer() {
		try {
			const direct = document.querySelector('[data-testid="chatContainer"]');
			if (direct) {
				return direct;
			}
			const list = document.querySelector(X_CHAT_LIST + '[aria-label="Chat messages"]');
			if (list) return list;
			// The label is translated. Keep the fallback local to the chat panel.
			const composer = document.querySelector('textarea[aria-autocomplete="list"]');
			if (composer) {
				let panel = composer.parentElement;
				while (panel && panel !== document.body && !panel.matches("main")) {
					const region = panel.querySelector(X_CHAT_LIST + "[aria-label]");
					if (region) return region;
					panel = panel.parentElement;
				}
			}
		} catch(e) {}

		try {
			const composer = getChatComposer(document);
			if (composer) {
				const semanticContainer = composer.closest('[data-testid="chatContainer"]');
				if (semanticContainer) {
					return semanticContainer;
				}
				let current = composer.parentElement;
				let bestMatch = null;
				while (current && (current !== document.body)) {
					const avatarCount = getAvatarContainers(current).length;
					if (avatarCount) {
						bestMatch = current;
						if (avatarCount > 1) {
							return current;
						}
					}
					current = current.parentElement;
				}
				if (bestMatch) {
					return bestMatch;
				}
			}
		} catch(e) {}

		try {
			const avatar = document.querySelector("[data-testid^='UserAvatar-Container-']");
			if (avatar) {
				const row = getMessageRow(avatar);
				if (row) {
					const semanticContainer = row.closest('[data-testid="chatContainer"]');
					if (semanticContainer) {
						return semanticContainer;
					}
					let current = row.parentElement;
					let bestMatch = row.parentElement || row;
					while (current && (current !== document.body)) {
						const avatarCount = getAvatarContainers(current).length;
						if (avatarCount) {
							bestMatch = current;
						}
						if (avatarCount > 1 && getChatComposer(current)) {
							return current;
						}
						current = current.parentElement;
					}
					return bestMatch;
				}
			}
		} catch(e) {}

		return null;
	}
	
	// X virtualizes the list. Indexes survive scrolls and list rebuilds, while
	// nodes can be reused and two messages can have the same author and text.
	function readChatList(target) {
		if (target !== observedContainer || !target.isConnected || lastXRoute !== location.pathname) return;
		const history = lastChatIndex === null;
		const previous = history ? -1 : lastChatIndex;
		lastChatIndex = previous;
		const rows = target.querySelectorAll("ul > li[data-index]");
		for (const row of rows) {
			const index = Number(row.dataset.index);
			if (!Number.isSafeInteger(index) || index < 0) continue;
			if (index <= previous && !incompleteChatRows.has(index)) continue;
			lastChatIndex = Math.max(lastChatIndex, index);
			if (history || !isExtensionOn) continue;

			const name = row.querySelector('a[href^="/"] [dir="auto"]');
			const body = row.querySelector(".whitespace-pre-wrap");
			const text = body && body.textContent.trim();
			if (!name || !name.textContent.trim() || !text) {
				incompleteChatRows.add(index);
				continue;
			}
			incompleteChatRows.delete(index);
			const username = name.closest("a").pathname.slice(1);
			const avatar = row.querySelector(".x-avatar img");
			sendChatMessage(name.textContent.trim(), username, settings.textonlymode ? text : escapeHtml(text),
				avatar ? avatar.currentSrc || avatar.src : "", "");
		}
		for (const index of incompleteChatRows) {
			if (index < lastChatIndex - MAX_MESSAGE_KEYS) incompleteChatRows.delete(index);
		}
	}

	function processMessage(ele){
		if (!isSupportedXLivePage()){
			return;
		}
		
		const row = getMessageRow(ele) || ele;
		if (!row || row.skip){
			return;
		}
		
		var chatname="";
		var msg="";
		var chatimg = "";
		var username = "";
		var nameElement = "";
		try {
			nameElement = getDisplayNameElement(row);
			if (!nameElement){
				throw new Error("Missing display name");
			}
			chatname = escapeHtml(nameElement.textContent.trim());
			chatname = chatname.split(":")[0];
			if (!chatname){
				throw new Error("Missing chat name");
			}
		} catch(e){
			let attempts = (messageRetryCounts.get(row) || 0) + 1;
			if (attempts <= 4){
				messageRetryCounts.set(row, attempts);
				scheduleProcessMessage(row, 250 * attempts);
				return;
			}
			row.skip = true;
			return;
		}
		
		username = getUsernameFromRow(row);
		
		try {
			var node = getMessageContentNode(row);
			if (!node){
				throw new Error("Missing message node");
			}
			msg = getAllContentNodes(node);
			msg = msg.trim();
		} catch(e){
			let attempts = (messageRetryCounts.get(row) || 0) + 1;
			if (attempts <= 4){
				messageRetryCounts.set(row, attempts);
				scheduleProcessMessage(row, 250 * attempts);
				return;
			}
			row.skip = true;
			return;
		}
		
		try {
			const avatarImage = row.querySelector("[data-testid^='UserAvatar-Container-'] img[src], a[href] img[alt][src]");
			chatimg = avatarImage ? avatarImage.src : "";
		} catch(e){
			chatimg = "";
		}
		
		
		var nameColor = "";
		try {
			nameColor = getComputedStyle(nameElement).color;
			if (nameColor){
				 if (isColorVeryDark(nameColor)){ // we want to exclude very dark names.
					 nameColor = "";
				 }
			}
		} catch(e){
		//	console.warn(e);
		}
		if (chatname.startsWith("This broadcast has ended")){
			return;
		}

		//console.log(msg);
		//console.log(chatname);
		if (!msg || !chatname){
			let attempts = (messageRetryCounts.get(row) || 0) + 1;
			if (attempts <= 4){
				messageRetryCounts.set(row, attempts);
				scheduleProcessMessage(row, 250 * attempts);
				return;
			}
			row.skip = true;
			return;
		}

		if (isLikelyTimeLabel(msg)) {
			row.skip = true;
			return;
		}
		
		const currentMsg = buildMessageKey(row, username, chatname, msg);
		if (hasSeenMessageKey(currentMsg)) {
			row.skip = true;
			return;
		}
		rememberMessageKey(currentMsg);
		messageRetryCounts.delete(row);
		row.skip = true;
		sendChatMessage(chatname, username, msg, chatimg, nameColor);
	}

	function sendChatMessage(chatname, username, msg, chatimg, nameColor) {
		var data = {};
		data.chatname = chatname;
		if (username){
			data.username = username;
		}
		data.chatbadges = "";
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = nameColor;
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = "";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		
		//console.log(data);
		
		if (settings.detweet){
			data.type = "twitter";
		} else {
			data.type = "x";
		}
		if (isExtensionOn){
			pushMessage(data);
		}
	}

	function pushMessage(data){
		if (!isSupportedXLivePage()){
			return;
		}
		try{
			chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(e){});
		} catch(e){
		}
	}
	
	var settings = {};
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents
	
	var isExtensionOn = true;
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if ("settings" in response){
			settings = response.settings;
		}
		if ("state" in response){
			isExtensionOn = response.state;
		}
	});

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				if (isExtensionOn){
					if ("getSource" == request){
						if (!isSupportedXLivePage()) {
							sendResponse(false);
							return;
						}
						
						if (settings.detweet) {
							sendResponse("twitter");
						} else {
							sendResponse("x");
						}
						return;	
						
					}
					if ("focusChat" == request){ // if (prev.querySelector('[id^="message-username-"]')){ //slateTextArea-
						if (!isSupportedXLivePage()) {
							sendResponse(false);
							return;
						}
						let composer = getChatComposer(document);
						if (composer && composer.focus){
							composer.focus();
							sendResponse(true);
							return;
						}
					}
				}
				if (typeof request === "object"){
					if ("settings" in request){
						settings = request.settings;
						sendResponse(true);
						return;
					}
				}
			} catch(e){}
			sendResponse(false);
		}
	);

	var lastURL =  "";
	var observer = null;

	function stopObservingXChat() {
		if (observer) {
			try {
				observer.disconnect();
			} catch(e) {}
			observer = null;
		}
		if (observedContainer) {
			observedContainer.marked = false;
			observedContainer = null;
		}
		if (xNotLiveReloadTimer) {
			clearTimeout(xNotLiveReloadTimer);
			xNotLiveReloadTimer = null;
		}
	}

	var lastXRoute = window.location.pathname || "";

	function handleXRouteChange() {
		var currentRoute = window.location.pathname || "";
		if (currentRoute === lastXRoute) {
			return;
		}
		lastXRoute = currentRoute;
		lastChatIndex = null;
		incompleteChatRows.clear();
		clearXViewerCount();
		stopObservingXChat();
		clearXChatOnlyLayout();
	}

	window.addEventListener("popstate", handleXRouteChange);
	window.addEventListener("hashchange", handleXRouteChange);
	window.addEventListener("pagehide", clearXViewerCount);
	setInterval(handleXRouteChange, 250);
	
	
	var lastXViewerCountAt = 0;

	function parseXViewerCount(text) {
		text = String(text || "").replace(/\s+/g, " ").trim();
		var match = text.match(/^(?:live\s+)?(\d[\d., ]*?)\s*([kmb])?\s+(?:views?|viewers?|watching(?:\s+now)?)(?:\s+live)?$/i);
		if (!match) return null;
		var number = match[1].trim();
		var suffix = (match[2] || "").toLowerCase();
		if (suffix) {
			if (!/^\d+(?:[.,]\d+)?$/.test(number)) return null;
			number = number.replace(",", ".");
		} else {
			if (!/^\d+$/.test(number) && !/^\d{1,3}(?:,\d{3})+$/.test(number) &&
				!/^\d{1,3}(?:\.\d{3})+$/.test(number) && !/^\d{1,3}(?: \d{3})+$/.test(number)) return null;
			number = number.replace(/[., ]/g, "");
		}
		var multiplier = suffix === "k" ? 1000 : suffix === "m" ? 1000000 : suffix === "b" ? 1000000000 : 1;
		var count = Math.round(Number(number) * multiplier);
		return Number.isSafeInteger(count) && count >= 0 ? count : null;
	}

	function findXViewerCount() {
		// Read only the broadcast player, never chat text, post views or recommendations.
		var videos = document.querySelectorAll("video");
		for (var i = 0; i < videos.length; i++) {
			if (videos[i].closest("article, aside, [data-testid='tweet']")) continue;
			var player = videos[i].closest("[data-testid='videoPlayer']") || videos[i].parentElement;
			if (!player) continue;
			var nodes = player.querySelectorAll("span, div, [aria-label]");
			for (var j = 0; j < nodes.length; j++) {
				var node = nodes[j];
				if (node.closest("button, a, [role='button']")) continue;
				var text = (node.textContent || "").trim();
				var label = (node.getAttribute("aria-label") || "").trim();
				if (!/^live$/i.test(text) && !/^live$/i.test(label)) continue;
				// The live badge and its count are siblings. Do not use a replay's title
				// or the player's LIVE seek button as evidence that the broadcast is live.
				var siblings = node.parentElement.children;
				for (var k = 0; k < siblings.length; k++) {
					if (siblings[k].matches("button, a, [role='button']")) continue;
					var count = parseXViewerCount(siblings[k].getAttribute("aria-label"));
					if (count === null) count = parseXViewerCount(siblings[k].textContent);
					if (count !== null) return count;
				}
			}
			return null;
		}
		return null;
	}

	function sendXViewerCount(count) {
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, {
				message: { type: "x", event: "viewer_update", meta: count }
			}, function () {});
		} catch(e) {}
	}

	function clearXViewerCount() {
		if (!lastXViewerCountAt) return;
		sendXViewerCount(0);
		lastXViewerCountAt = 0;
	}

	function checkViewers() {
		if (!isSupportedXLivePage() || !isExtensionOn || !(settings.showviewercount || settings.hypemode)) {
			clearXViewerCount();
			return;
		}
		try {
			var count = findXViewerCount();
			if (count !== null) {
				sendXViewerCount(count);
				lastXViewerCountAt = Date.now();
			} else if (lastXViewerCountAt && Date.now() - lastXViewerCountAt >= 15000) {
				// Allow short player rebuilds, but do not leave an ended stream's count behind.
				clearXViewerCount();
			}
		} catch(e) {}
	}

	function isXLiveRetryUrl() {
		try {
			return /^\/[^\/]+\/(chat|live|livechat)\/?$/i.test(window.location.pathname || "");
		} catch(e) {
			return false;
		}
	}

	function hasRetryButtonNear(ele) {
		var current = ele;
		var depth = 0;
		while (current && (current.nodeType === 1) && (depth < 5)) {
			try {
				var buttons = current.querySelectorAll("button");
				for (var i = 0; i < buttons.length; i++) {
					if (normalizeMessageKey(buttons[i].textContent).toLowerCase() === "retry") {
						return true;
					}
				}
			} catch(e) {}
			current = current.parentElement;
			depth++;
		}
		return false;
	}

	function isXNotLiveScreen() {
		if (!isXLiveRetryUrl()) {
			return false;
		}
		try {
			var nodes = document.querySelectorAll("span, div");
			for (var i = 0; i < nodes.length; i++) {
				var text = normalizeMessageKey(nodes[i].textContent).toLowerCase();
				if (!text || (text.length > 120)) {
					continue;
				}
				if (/\bis not live$/.test(text) && hasRetryButtonNear(nodes[i])) {
					return true;
				}
			}
		} catch(e) {}
		return false;
	}

	function checkXNotLiveResolver() {
		if (!isExtensionOn || !isXNotLiveScreen()) {
			if (xNotLiveReloadTimer) {
				clearTimeout(xNotLiveReloadTimer);
				xNotLiveReloadTimer = null;
			}
			return;
		}
		startXStudioResolver();
		var isElectronSource = typeof window.__SSAPP_TAB_ID__ !== "undefined" ||
			!!window.ninjafy || !!window.electronApi || !!window.__ssapp;
		if (isElectronSource && !xNotLiveReloadTimer) {
			console.log("X live page is not live yet; reloading in 15 seconds.");
			xNotLiveReloadTimer = setTimeout(function(){
				xNotLiveReloadTimer = null;
				if (isExtensionOn && isXNotLiveScreen()) {
					window.location.reload();
				}
			}, X_NOT_LIVE_RELOAD_DELAY);
		}
	}
	
	setTimeout(function(){checkViewers();},2000);
	setInterval(function(){checkViewers()},5000);
	setInterval(applyXChatOnlyLayout, 500);
	
	
	function onElementInserted(target) {
		if (!target) {
			return;
		}
		if (observer) {
			try {
				observer.disconnect();
			} catch(e) {}
		}
		observedContainer = target;
		if (target.matches(X_CHAT_LIST)) {
			readChatList(target);
			observer = new window.MutationObserver(function() { readChatList(target); });
			observer.observe(target, { childList: true, subtree: true, characterData: true, attributeFilter: ["data-index"] });
			return;
		}
		markExistingMessagesAsSkipped(target);

		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				if (mutation.addedNodes.length) {
					try {
						for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
							const addedNode = mutation.addedNodes[i];
							if (!addedNode || (addedNode.nodeType !== 1)) {
								continue;
							}
							scheduleProcessMessage(addedNode, 350);
							if (addedNode.querySelectorAll) {
								const avatars = addedNode.querySelectorAll("[data-testid^='UserAvatar-Container-']");
								for (let j = 0; j < avatars.length; j++) {
									scheduleProcessMessage(avatars[j], 350);
								}
							}
						}
					} catch(e){}
				}
			});
		};
		
		var config = { childList: true, subtree: true };
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		
		observer = new MutationObserver(onMutationsObserved);
		observer.observe(target, config);
	}
	
	console.log("Social Stream Ninja injected");

	function findElementByAttributeAndChildren(parentQuery, childAttrs) {
	  const potentialParents = document.querySelectorAll(parentQuery);
	  for (let parent of potentialParents) {
		let allChildrenMatch = true;
		for (let attr of childAttrs) {
		  if (!parent.querySelector(attr)) {
			allChildrenMatch = false;
			break;
		  }
		}
		if (allChildrenMatch) {
		  return parent;
		}
	  }
	  return null;
	}
	
	try {
		window.onblur = null;
		window.blurred = false;
		document.hidden = false;
		document.visibilityState = "visible";
		document.mozHidden = false;
		document.webkitHidden = false;
	} catch(e){	}

	var originalDocumentHasFocus = null;
	try {
		originalDocumentHasFocus = document.hasFocus.bind(document);
	} catch(e) {}

	function getNativeDocumentValue(propertyName, fallbackValue) {
		try {
			var prototype = Object.getPrototypeOf(document);
			while (prototype) {
				var descriptor = Object.getOwnPropertyDescriptor(prototype, propertyName);
				if (descriptor && (typeof descriptor.get === "function")) {
					return descriptor.get.call(document);
				}
				prototype = Object.getPrototypeOf(prototype);
			}
		} catch(e) {}
		return fallbackValue;
	}

	function overrideDocumentVisibilityProperty(propertyName, liveValue, fallbackValue) {
		try {
			Object.defineProperty(document, propertyName, {
				configurable: true,
				get: function() {
					if (isSupportedXLivePage()) {
						return liveValue;
					}
					return getNativeDocumentValue(propertyName, fallbackValue);
				}
			});
		} catch(e) {}
	}

	try {
		document.hasFocus = function () {
			if (isSupportedXLivePage()) {
				return true;
			}
			return originalDocumentHasFocus ? originalDocumentHasFocus() : false;
		};
		window.onFocus = function () {return true;};

		overrideDocumentVisibilityProperty("mozHidden", false, getNativeDocumentValue("hidden", false));
		overrideDocumentVisibilityProperty("msHidden", false, getNativeDocumentValue("hidden", false));
		overrideDocumentVisibilityProperty("webkitHidden", false, getNativeDocumentValue("hidden", false));
		overrideDocumentVisibilityProperty("visibilityState", "visible", "visible");
		overrideDocumentVisibilityProperty("hidden", false, false);
		
		setInterval(function(){
			if (!isSupportedXLivePage()) {
				return;
			}
			console.log("set visibility");
			window.onblur = null;
			window.blurred = false;
			document.hidden = false;
			document.visibilityState = "visible";
			document.mozHidden = false;
			document.webkitHidden = false;
			document.dispatchEvent(new Event("visibilitychange"));
		},200);
	} catch(e){	}

	try {
		document.onvisibilitychange = function(){
			if (!isSupportedXLivePage()) {
				return;
			}
			window.onFocus = function () {return true;};
			
		};
	} catch(e){	}

	try {
		for (event_name of ["visibilitychange",
			"webkitvisibilitychange",
			"blur", // may cause issues on some websites
			"mozvisibilitychange",
			"msvisibilitychange"]) {
				try{
					window.addEventListener(event_name, function(event) {
						if (!isSupportedXLivePage()) {
							return;
						}
						event.stopImmediatePropagation();
						event.preventDefault();
					}, true);
				} catch(e){}
		}
	} catch(e){	}

	setInterval(function(){
		try {
			if (!isSupportedXLivePage()) {
				stopObservingXChat();
				return;
			}
			if (observedContainer && !observedContainer.isConnected) {
				var disconnectedContainer = observedContainer;
				try {
					if (observer) {
						observer.disconnect();
					}
				} catch(e) {}
				disconnectedContainer.marked = false;
				observedContainer = null;
				observer = null;
			}
			checkXNotLiveResolver();
			var container = resolveChatContainer();
			if (!container) {
				container = findElementByAttributeAndChildren("[tabIndex='0']",["textarea[inputmode='text']"]);
			}
			if (container && container !== observedContainer && !container.marked){
				container.marked=true;
				setTimeout(function(container){
					console.log("Social Stream Ninja started");
					if (container && (observedContainer !== container)){
						onElementInserted(container);
					}

				},1000, container);
			}
		} catch(e){
			//console.warn(e);
		}
	},2000);
})();
