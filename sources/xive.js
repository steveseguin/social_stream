(function () {
	if (window.__SSN_XIVE_ACTIVE__) return;
	window.__SSN_XIVE_ACTIVE__ = true;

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
	let snapshot = null;
	const seen = new Map();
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
		// Match the source codes even when the rendered message uses glyphs or
		// images. Keep the match independent of the user's text-only setting.
		let text = "";
		let message = "";
		let contentimg = "";
		function append(node){
			if (node.nodeType === 3){
				text += node.nodeValue;
				message += escapeHtml(node.nodeValue);
				return;
			}
			if (node.nodeType !== 1){ return; }
			if (node.classList.contains("xive-chat-emote")){
				const label = node.alt || node.textContent || node.dataset.emote || "";
				const code = (node.title || "").match(/:[\w+-]{1,24}:$/);
				text += code ? code[0] : "\u0000" + (node.dataset.emote || label) + "\u0000";
				if (!settings.textonlymode && node.tagName === "IMG" && /^https:\/\/media\.xivecdn\.com\//i.test(node.src)){
					message += '<img class="regular-emote" src="' + escapeHtml(node.src) + '" alt="' + escapeHtml(label) + '">';
				} else {
					message += escapeHtml(label);
				}
				return;
			}
			node.childNodes.forEach(append);
		}
		let part = nameEl.nextElementSibling;
		if (part && part.textContent.trim() === ":"){ part = part.nextElementSibling; }
		for (; part; part = part.nextElementSibling){
			if (part.tagName === "IMG" && !part.classList.contains("xive-chat-emote")){
				if (!part.matches(CONFIG.BADGE_IMG_SELECTOR)){ contentimg = part.src; }
			} else {
				append(part);
			}
		}
		message = message.trim();
		if (!message && !contentimg){ return null; }

		const data = baseData();
		data.chatname = username;
		data.nameColor = nameColor;
		data.chatmessage = message;
		data.chatimg = "";
		// Text badges: plain strings are read as image URLs by the overlay.
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";

		return { data: data, text: text.trim() };
	}

	// Xive announces the rows it is about to paint, including IDs that
	// signed-out viewers cannot read from the moderation menus.
	document.addEventListener("xive:stream-chat-messages", function(event){
		const root = chatObserverTarget && chatObserverTarget.closest("[data-watch-chat]");
		const detail = event.detail;
		if (!root || !detail || !detail.streamId || root.dataset.streamId !== detail.streamId ||
			!Array.isArray(detail.messages) || channel !== location.pathname){ return; }
		const ids = new Set();
		const byText = new Map();
		detail.messages.forEach(function(m){
			if (!m || !m.id || m.is_system || m.stream_id !== detail.streamId){ return; }
			ids.add(m.id);
			if (!m.user_id || typeof m.content !== "string"){ return; }
			// Linked emotes include an asset ID in the feed, but only the name
			// in the row. Leave malformed codes literal, just as the renderer does.
			const text = m.content.trim()
				.replace(/\[7tv:[0-9A-Z]{26}:([^\]\s<>"'`]{1,100})\]/g, "\u0000$1\u0000")
				.replace(/\[xe:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/\d{6,20}_[a-f0-9]{2,32}\.(?:png|webp|gif|jpe?g):([a-z0-9_+-]{2,24})\]/g, ":$1:");
			const key = JSON.stringify([m.user_id, text]);
			if (!byText.has(key)){ byText.set(key, []); }
			byText.get(key).push(m.id);
		});
		// The main stream retains only its last 100 messages. A growing
		// window can lose older IDs without the broadcaster deleting them.
		if (snapshot && snapshot.stream === detail.streamId && isExtensionOn &&
			!detail.opponentStreamId && detail.messages.length < 100 && ids.size < snapshot.ids.size){
			// A poll can repaint once per deletion before the DOM observer runs.
			snapshot.ids.forEach(function(id){
				if (ids.has(id) || !seen.get(id)){ return; }
				seen.set(id, false);
				sendToApp({ delete: { type: CONFIG.SOURCE_TYPE, meta: { messageId: detail.streamId + ":" + id } } });
			});
		}
		snapshot = { stream: detail.streamId, ids: ids, byText: byText };
	});

	// Xive replaces every row on a redraw. Signed-in users get message IDs
	// on the action menus. For viewers without menus, match each prior row
	// at most once, in order, allowing for pruning and moderation removals.
	function processRender(history){
		const current = [];
		let next = 0;
		const offsets = new Map();
		chatObserverTarget.querySelectorAll(CONFIG.ROW_SELECTOR).forEach(function(row){
			if (row.matches(CONFIG.EVENT_SELECTOR)){ return; }
			const menu = row.querySelector("[data-watch-chat-menu]");
			let id = menu && menu.getAttribute("data-watch-chat-menu");
			const parsed = parseRow(row);
			const data = parsed && parsed.data;
			const author = row.querySelector(CONFIG.NAME_SELECTOR);
			const uid = author && author.getAttribute("data-chat-user");
			if (snapshot && data && uid){
				const text = JSON.stringify([uid, parsed.text]);
				const matches = snapshot.byText.get(text);
				const index = offsets.get(text) || 0;
				if (matches && !id){ id = matches[index]; }
				offsets.set(text, index + 1);
			}
			const key = data && JSON.stringify([uid, data.chatname, parsed.text, data.contentimg]);
			let known = history || !isExtensionOn || (id && seen.has(id));
			if (id || key){
				for (let i = next; i < previous.length; i++){
					const old = previous[i];
					if (id && old.id ? old.id !== id : !key || old.key !== key){ continue; }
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
			if (data && !known){
				if (snapshot && id && snapshot.ids.has(id)){
					data.meta = { messageId: snapshot.stream + ":" + id };
				}
				pushMessage(data);
			}
			if (id && (data || known) && !seen.has(id)){
				seen.set(id, !!(data && data.meta && data.meta.messageId));
				if (seen.size > 5000){ seen.delete(seen.keys().next().value); }
			}
			current.push({ key: key, uid: uid, id: id, done: !!(known || data) });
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
		snapshot = null;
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
