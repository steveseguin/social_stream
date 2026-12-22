(function () {
	const CONFIG = {
		SOURCE_TYPE: "xive",
		CONTAINER_SELECTOR: "[data-watch-chat-list], div.overflow-y-auto.p-3.space-y-2\\.5",
		ROW_SELECTOR: "div.group.flex.items-start",
		EVENT_SELECTOR: "div.xive-chat-event",
		NAME_SELECTOR: "span[data-chat-user], span.font-semibold.cursor-pointer",
		BADGE_SELECTOR: ".xive-chat-badge-mark",
		BADGE_IMG_SELECTOR: "img.xive-chat-badge-img"
	};

	let settings = {};
	let isExtensionOn = true;
	let chatObserverTarget = null;
	let channel = "";
	let previous = [];
	const seen = new Set();
	const observer = new MutationObserver(function(){
		if (!chatObserverTarget.isConnected || channel !== location.pathname){ attachObserver(); return; }
		processRender(false);
	});

	function escapeHtml(unsafe){
		try {
			if (!unsafe){ return ""; }
			if (settings.textonlymode){ return unsafe; }
			return (unsafe + "")
				.replace(/&/g, "&amp;")
				.replace(/</g, "&lt;")
				.replace(/>/g, "&gt;")
				.replace(/\"/g, "&quot;")
				.replace(/'/g, "&#039;");
		} catch(e){
			return "";
		}
	}

	function baseData(){
		return {
			chatname: "",
			chatbadges: [],
			backgroundColor: "",
			textColor: "",
			nameColor: "",
			chatmessage: "",
			chatimg: "",
			hasDonation: "",
			membership: "",
			contentimg: "",
			event: "",
			textonly: settings.textonlymode || false,
			type: CONFIG.SOURCE_TYPE
		};
	}

	function parseRow(row){
		if (!row || !row.matches){ return null; }
		try {
			if (row.matches(CONFIG.EVENT_SELECTOR)){ return null; }
		} catch(e){}
		// Only group rows are messages; an event row nested inside a
		// wrapper is also skipped here.
		if (row.querySelector && row.querySelector(CONFIG.EVENT_SELECTOR) &&
			!row.querySelector(CONFIG.NAME_SELECTOR)){ return null; }

		const nameEl = row.querySelector(CONFIG.NAME_SELECTOR);
		if (!nameEl){ return null; }
		const username = (nameEl.textContent || "").trim();
		if (!username){ return null; }

		let nameColor = "";
		try { nameColor = (nameEl.style && nameEl.style.color) || ""; } catch(e){}

		const badges = [];
		try {
			row.querySelectorAll(CONFIG.BADGE_SELECTOR).forEach(function(b){
				const t = (b.getAttribute("title") || "").trim() ||
					((b.querySelector("img") || {}).alt || "").trim();
				if (t){ badges.push(t); }
			});
		} catch(e){}

		const flex = row.querySelector("div.flex-1");
		if (!flex){ return null; }
		// Read the message after the author, skipping the reply quote, badges
		// and separator. Nested spans must only contribute their text once.
		let message = "";
		let contentimg = "";
		let part = nameEl.nextElementSibling;
		if (part && part.textContent.trim() === ":"){ part = part.nextElementSibling; }
		for (; part; part = part.nextElementSibling){
			if (part.tagName === "IMG"){
				if (!part.matches(CONFIG.BADGE_IMG_SELECTOR)){ contentimg = part.src; }
			} else {
				message += part.textContent;
			}
		}
		message = message.trim();
		if (!message && !contentimg){ return null; }

		const data = baseData();
		data.chatname = username;
		data.nameColor = nameColor;
		data.chatmessage = escapeHtml(message);
		data.chatimg = "";
		// Text badges: plain strings are read as image URLs by the overlay.
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";

		return data;
	}

	// Xive replaces every row on a redraw. Signed-in users get message IDs
	// on the action menus. For viewers without menus, match each prior row
	// at most once, in order, allowing for pruning and moderation removals.
	function processRender(history){
		const current = [];
		let next = 0;
		chatObserverTarget.querySelectorAll(CONFIG.ROW_SELECTOR).forEach(function(row){
			if (row.matches(CONFIG.EVENT_SELECTOR)){ return; }
			const menu = row.querySelector("[data-watch-chat-menu]");
			const id = menu && menu.getAttribute("data-watch-chat-menu");
			const data = parseRow(row);
			const author = row.querySelector(CONFIG.NAME_SELECTOR);
			const uid = author && author.getAttribute("data-chat-user");
			const key = id || (data && JSON.stringify([uid, data.chatname, data.chatmessage, data.contentimg]));
			let known = history || !isExtensionOn || (id && seen.has(id));
			if (key){
				for (let i = next; i < previous.length; i++){
					const old = previous[i];
					if (old.key !== key){ continue; }
					next = i + 1;
					known = known || old.done;
					break;
				}
			}
			// Keep an incomplete row in its position. When it fills in, it
			// is still eligible even if a later message was already delivered.
			if (!id && !known && previous[next] && !previous[next].key && previous[next].uid === uid){
				known = previous[next++].done;
			}
			if (data && !known){ pushMessage(data); }
			if (id && (data || known)){
				seen.add(id);
				if (seen.size > 5000){ seen.delete(seen.values().next().value); }
			}
			current.push({ key: key, uid: uid, done: !!(known || data) });
		});
		previous = current;
	}

	function sendToApp(request, callback){
		try {
			if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id){
				chrome.runtime.sendMessage(chrome.runtime.id, request, callback || function(){});
			} else if (window.ninjafy && window.ninjafy.sendMessage){
				window.ninjafy.sendMessage(null, request, callback || null, window.__SSAPP_TAB_ID__);
			}
		} catch(e){}
	}

	function pushMessage(data){
		if (isExtensionOn){ sendToApp({ message: data }); }
	}

	function chatInput(){
		if (!(chatObserverTarget && chatObserverTarget.isConnected)){ return null; }
		const input = document.querySelector("[data-watch-chat-input], input[aria-label=\"Chat message\"], textarea[aria-label=\"Chat message\"]");
		if (!input || input.disabled || input.readOnly || input.getAttribute("aria-disabled") === "true"){ return null; }
		return input;
	}

	function updateSettings(request){
		if (!request || typeof request !== "object"){ return; }
		if ("settings" in request){ settings = request.settings || {}; }
		if ("state" in request){ isExtensionOn = !!request.state; }
	}

	if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage){
		chrome.runtime.onMessage.addListener(function(request, sender, respond){
			if (request === "getSource"){ respond(chatInput() ? CONFIG.SOURCE_TYPE : false); return; }
			if (request === "focusChat"){
				const input = chatInput();
				if (input){ input.focus(); }
				respond(!!input && document.activeElement === input);
				return;
			}
			if (request && typeof request === "object" && ("settings" in request || "state" in request)){
				updateSettings(request);
				respond(true);
				return;
			}
			respond(false);
		});
	}
	sendToApp({ getSettings: true }, updateSettings);

	function findContainer(){
		try {
			const cont = document.querySelector(CONFIG.CONTAINER_SELECTOR);
			if (cont){ return cont; }
		} catch(e){}
		// Fallback: the scroll container inside the "Live Chat" section.
		try {
			const headings = Array.from(document.querySelectorAll("*"))
				.filter(function(el){ return el.children.length === 0 && (el.textContent || "").trim() === "Live Chat"; });
			for (const h of headings){
				let section = h.closest("section");
				if (section){
					const cont = section.querySelector("div.overflow-y-auto");
					if (cont){ return cont; }
				}
			}
		} catch(e){}
		return null;
	}

	function attachObserver(){
		const target = findContainer();
		if (channel !== location.pathname){
			channel = location.pathname;
			seen.clear();
		} else if (target === chatObserverTarget){ return; }
		observer.disconnect();
		chatObserverTarget = target;
		previous = [];
		if (!target){ return; }
		keepChatActive();
		processRender(true);
		observer.observe(target, { childList: true, subtree: true, characterData: true,
			attributes: true, attributeFilter: ["src", "data-watch-chat-menu"] });
	}

	attachObserver();
	setInterval(function(){
		if (!chatObserverTarget || !chatObserverTarget.isConnected || channel !== location.pathname){ attachObserver(); }
	}, 1000);

	// Start the background-tab workaround only when there is a chat to capture.
	function keepChatActive(){
		if (keepChatActive.started){ return; }
		keepChatActive.started = true;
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
	}
})();
