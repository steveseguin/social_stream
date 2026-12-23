(function () {
	if (window.__SSN_SVER_ACTIVE__) return;
	window.__SSN_SVER_ACTIVE__ = true;

	const CONFIG = {
		SOURCE_TYPE: "sver",
		LOG_SELECTOR: 'ol.chat-messages, section[aria-label="Chat"] ol, ol[role="log"]'
	};
	let settings = {};
	let isExtensionOn = true;
	let chatObserverTarget = null;
	const observer = new MutationObserver(onMutations);
	const done = new WeakSet();
	const receipts = new WeakMap();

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

	//////////////////////////////
	// Message text comes from .chat-body ONLY, so the ":" separator,
	// timestamp, badges, quick-mod buttons and the actions panel
	// can never leak into it. A row with no username or no message
	// text is dropped (system lines and "No messages yet." have
	// no .chat-body and no .chat-name).
	//////////////////////////////
	function parseRow(row){
		if (!row || !row.querySelector){ return null; }

		const bodyEl = row.querySelector(".chat-body");
		if (!bodyEl){ return null; }

		// Username: .chat-name, a button (signed in) or a strong
		// (signed out). Either way its text is the display name.
		const nameEl = row.querySelector(".chat-name");
		let username = nameEl ? (nameEl.textContent || "").trim() : "";
		if (!username){
			// Fallback: the quick-mod delete button is labelled
			// "Delete message from <display_name>".
			try {
				const del = row.querySelector('button[aria-label^="Delete message from"]');
				if (del){
					const m = (del.getAttribute("aria-label") || "").match(/^Delete message from\s+(.+)$/i);
					if (m){ username = m[1].trim(); }
				}
			} catch(e){}
		}
		if (!username){ return null; }

		let nameColor = "";
		if (nameEl){
			try { nameColor = (nameEl.style && nameEl.style.color) || ""; } catch(e){}
			if (!nameColor){
				try { nameColor = window.getComputedStyle ? getComputedStyle(nameEl).color : ""; } catch(e){}
			}
		}

		// Badges: every .badge span (role, creator tier, sub,
		// supporter, MAGNet), plus the faction icon's alt for any
		// img outside the body.
		const badges = [];
		try {
			row.querySelectorAll(".badge").forEach(function(b){
				const t = (b.textContent || "").trim().replace(/\s+/g, " ");
				if (t){ badges.push(t); }
			});
			row.querySelectorAll("img").forEach(function(img){
				if (bodyEl.contains(img)){ return; }
				const alt = (img.getAttribute("alt") || "").trim();
				if (alt){ badges.push(alt); }
			});
		} catch(e){}

		const emotes = bodyEl.querySelectorAll("img.chat-emote");
		let message = "";
		let contentimg = "";
		if (emotes.length > 1){
			// Keep emotes in place, including those wrapped in a picture or signature.
			function append(node){
				if (node.nodeType === 3){
					message += escapeHtml(node.nodeValue);
					return;
				}
				if (node.nodeType !== 1 || node.matches(".signature-card")){ return; }
				if (node.matches("img.chat-emote")){
					const src = node.src || node.currentSrc || "";
					const label = node.alt || node.title || "";
					if (!settings.textonlymode && /^https:\/\//i.test(src)){
						message += '<img class="regular-emote" src="' + escapeHtml(src) + '" alt="' + escapeHtml(label) + '">';
					} else {
						message += escapeHtml(label);
					}
					return;
				}
				node.childNodes.forEach(append);
			}
			bodyEl.childNodes.forEach(append);
			message = message.trim();
		} else {
			message = escapeHtml((bodyEl.textContent || "").trim());
		}
		// Keep the existing attachment for a single emote or an unlabeled image.
		if (emotes.length === 1 || (!message && emotes.length)){
			contentimg = emotes[0].src || emotes[0].currentSrc || "";
			if (!message){ message = escapeHtml((emotes[0].alt || "").trim()); }
		}
		if (!message && !contentimg){ return null; }

		const data = baseData();
		data.chatname = username;
		data.nameColor = nameColor;
		data.chatmessage = message;
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";
		return { data: data };
	}

	function processRow(row, history){
		if (!row || row.parentElement !== chatObserverTarget || done.has(row)){ return; }
		const send = isExtensionOn && !history;
		const parsed = send && parseRow(row);
		// A live row may still be waiting for its author, text or emote.
		if (send && !parsed){ return; }
		done.add(row);
		if (send){
			const receipt = { path: location.pathname, removed: false };
			receipts.set(row, receipt);
			sendToApp({ message: parsed.data }, function(response){
				if (!response || !response.id){ return; }
				receipt.id = response.id;
				if (receipt.removed){ removeMessage(receipt); }
			});
		}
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

	// S.V.E.R doesn't put its message ID on the row. Use the exact
	// ID allocated by SSN, including when removal beats the receipt.
	function removeMessage(receipt){
		receipt.removed = true;
		if (receipt.id && isExtensionOn && receipt.path === location.pathname){
			sendToApp({ delete: { type: CONFIG.SOURCE_TYPE, id: receipt.id } });
		}
	}

	function chatInput(){
		if (!(chatObserverTarget && chatObserverTarget.isConnected)){ return null; }
		const input = document.querySelector("form.chat-form textarea, textarea[aria-label=\"Message\"]");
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

	function onMutations(records){
		if (!chatObserverTarget.isConnected){ attachObserver(); return; }
		const changed = new Set();
		const removed = new Set();
		let appended = false;
		let trimmed = false;
		// S.V.E.R turns live announcements on after rendering its initial snapshot.
		const history = chatObserverTarget.getAttribute("aria-live") === "off";
		records.forEach(function(record){
			if (record.target === chatObserverTarget){
				// S.V.E.R trims back to 100 rows within 80px of the bottom.
				const log = chatObserverTarget;
				if (record.removedNodes.length && record.nextSibling === log.firstElementChild &&
					log.childElementCount === 100 && log.scrollHeight - log.scrollTop - log.clientHeight < 80){
					trimmed = true;
				}
				record.removedNodes.forEach(function(node){
					if (node.nodeType === 1 && node.matches("li")){ removed.add(node); }
				});
				record.addedNodes.forEach(function(node){
					if (node.nodeType !== 1){ return; }
					if (node.matches("li:not(.muted)")){ appended = true; }
					if (node.matches("li")){ changed.add(node); }
				});
			} else {
				const el = record.target.nodeType === 1 ? record.target : record.target.parentElement;
				if (el){ changed.add(el.closest("li")); }
			}
		});
		// Skip timed overlays, snapshots, replacements and scrollback trimming.
		if (isExtensionOn && !history && !appended && !trimmed && removed.size &&
			chatObserverTarget.matches("section.chat.panel ol.chat-messages[role=log]")){
			removed.forEach(function(row){
				const receipt = receipts.get(row);
				if (!row.isConnected && receipt){
					receipts.delete(row);
					removeMessage(receipt);
				}
			});
		}
		changed.forEach(function(row){ processRow(row, history); });
	}

	function attachObserver(){
		const target = document.querySelector(CONFIG.LOG_SELECTOR);
		if (target === chatObserverTarget){ return; }
		observer.disconnect();
		chatObserverTarget = target;
		if (!target){ return; }
		keepChatActive();
		target.querySelectorAll(":scope > li").forEach(function(row){ processRow(row, true); });
		observer.observe(target, { childList: true, subtree: true, characterData: true,
			attributes: true, attributeFilter: ["class", "src", "alt"] });
	}

	attachObserver();
	setInterval(attachObserver, 1000);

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
