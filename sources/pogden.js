(function () {
	if (window.__SSN_POGDEN_ACTIVE__) return;
	window.__SSN_POGDEN_ACTIVE__ = true;

	const CONFIG = {
		SOURCE_TYPE: "pogden",
		LOG_SELECTOR: 'ol.c2-log, ol[aria-label="Chat messages"]'
	};
	let settings = {};
	let isExtensionOn = true;
	let chatObserverTarget = null;
	const observer = new MutationObserver(onMutations);
	const done = new WeakSet();
	const seen = new Map();
	const frameHistory = new Map();
	let openingRows = null;
	let channel = location.pathname;

	function remember(map, id, value){
		map.set(id, value);
		if (map.size > 5000){ map.delete(map.keys().next().value); }
	}

	// Pogden can render history and live messages in the same DOM update.
	// Reserve live IDs until their rows are ready. Keep the DOM as the source
	// of message content, moderation state and emotes.
	function noteMessages(path, ids, history){
		if (!path){ return; }
		const room = location.pathname.match(/\/(?:popout\/chat|c)\/([^/]+)/i);
		if (room && path.toLowerCase() !== "/ws/chat/" + room[1].toLowerCase()){ return; }
		if (channel !== location.pathname){ attachObserver(); }
		// The desktop monitor can deliver the history frame after the page renders.
		if (ids === null){ openingRows = new Map(); return; }
		if (!Array.isArray(ids)){ return; }
		ids.forEach(function(id){
			if (!Number.isSafeInteger(id) || id <= 0){ return; }
			const key = String(id);
			if (!seen.has(key) && !frameHistory.has(key)){
				remember(frameHistory, key, history || !isExtensionOn);
			}
		});
		if (openingRows){
			const rows = openingRows;
			if (history){ openingRows = null; }
			rows.forEach(function(initial, row){
				if (!history && !frameHistory.has(row.dataset.msgId)){ return; }
				rows.delete(row);
				processRow(row, initial);
			});
		}
	}

	if (window.ninjafy && window.ninjafy.onWebSocketMessage){
		window.ninjafy.onWebSocketMessage(function(event){
			try {
				const url = new URL(event.url);
				if (!/^wss:\/\/(?:www\.)?pogden\.com\/ws\/chat\//i.test(url.href)){ return; }
				if (event.type === "open"){ noteMessages(url.pathname, null); return; }
				if (event.type !== "message" || typeof event.data !== "string"){ return; }
				const frame = JSON.parse(event.data);
				if (frame.type === "history"){ noteMessages(url.pathname, frame.messages.map(m => m.id), true); }
				if (frame.type === "msg"){ noteMessages(url.pathname, [frame.id], false); }
			} catch(e){}
		});
	} else {
		document.addEventListener("ssn-pogden-chat", function(event){
			const data = event.detail;
			if (data && typeof data.path === "string" && Array.isArray(data.ids)){
				noteMessages(data.path, data.ids, data.history === true);
			}
		});
	}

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

	function authorFromString(s){
		if (!s){ return ""; }
		const m = s.match(/@([A-Za-z0-9_]+)/);
		return m ? m[1] : "";
	}

	// Tertiary author fallback only: the row action button's
	// accessible description carries the author as "@name".
	function reactButtonAuthor(btn){
		if (!btn){ return ""; }
		let author = authorFromString(btn.getAttribute("aria-label") || "");
		if (author){ return author; }
		author = authorFromString(btn.getAttribute("title") || "");
		if (author){ return author; }
		try {
			const describedBy = btn.getAttribute("aria-describedby") || "";
			if (describedBy){
				describedBy.split(/\s+/).forEach(function(id){
					if (author){ return; }
					const target = document.getElementById(id);
					if (target){ author = authorFromString(target.textContent || ""); }
				});
			}
		} catch(e){}
		if (author){ return author; }
		return authorFromString(btn.textContent || "");
	}

	//////////////////////////////
	// Message text comes from .c2-body ONLY, so the timestamp,
	// badges, flags, row actions and the React button can never
	// leak into it. A row with no username or no message text is
	// dropped (system lines and deleted rows have no .c2-body).
	//////////////////////////////
	function parseRow(row){
		if (!row || !row.querySelector){ return null; }

		const bodyEl = row.querySelector(".c2-body");
		if (!bodyEl || row.matches(".c2-msg--deleted, .c2-msg--held, .c2-hl") || bodyEl.classList.contains("c2-body--struck")){ return null; }

		// Username: button.c2-name, its text is the display
		// name, its title is "@loginId".
		const nameEl = row.querySelector("button.c2-name");
		let username = nameEl ? (nameEl.textContent || "").trim() : "";
		const login = nameEl ? authorFromString(nameEl.getAttribute("title") || "") : "";
		if (!username && nameEl){
			username = login;
		}
		if (!username){
			// Tertiary fallback: the row action button's
			// accessible description ("@name").
			try {
				const btns = row.querySelectorAll("button");
				for (let i = 0; i < btns.length && !username; i++){
					if (btns[i] === nameEl){ continue; }
					username = reactButtonAuthor(btns[i]);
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
			// Name colors also live in --nc-d / --nc-l CSS vars.
			if (!nameColor){
				try {
					const cs = window.getComputedStyle ? getComputedStyle(nameEl) : null;
					if (cs){ nameColor = cs.getPropertyValue("--nc-l") || cs.getPropertyValue("--nc-d") || ""; }
				} catch(e){}
			}
		}

		// Badges: .c2-badges children (alt, then title, then
		// text), plus .c2-flag spans (new account / first chat).
		const badges = [];
		try {
			row.querySelectorAll(".c2-badges *").forEach(function(b){
				const t = ((b.getAttribute("alt") || b.getAttribute("title") || b.textContent || "") + "").trim();
				if (t){ badges.push(t); }
			});
			row.querySelectorAll(".c2-flag").forEach(function(f){
				const t = (f.textContent || "").trim();
				if (t){ badges.push(t); }
			});
		} catch(e){}

		// Message: .c2-body parts in order. Text stays as written;
		// every emote keeps its label (alt/title), in both text and
		// HTML modes. The first emote image populates contentimg.
		const messageParts = [];
		let contentimg = "";
		function collectBodyParts(node){
			if (!node){ return; }
			if (node.nodeType === 3){
				const t = node.textContent || "";
				if (t){ messageParts.push(t); }
				return;
			}
			if (node.nodeType !== 1){ return; }
			const tag = (node.tagName || "").toLowerCase();
			if (tag === "img"){
				const cls = " " + ((node.className || "").toString()) + " ";
				if (cls.indexOf(" c2-emote ") === -1){ return; }
				const src = node.src || node.currentSrc || "";
				if (src && !contentimg){ contentimg = src; }
				const label = (node.getAttribute("alt") || node.getAttribute("title") || "").trim();
				if (label){ messageParts.push(" " + label + " "); }
				return;
			}
			if (tag === "br"){ messageParts.push(" "); return; }
			try {
				const kids = node.childNodes || [];
				for (let i = 0; i < kids.length; i++){ collectBodyParts(kids[i]); }
			} catch(e){}
		}
		try { collectBodyParts(bodyEl); } catch(e){}
		const message = messageParts.join("").replace(/\s+/g, " ").trim();
		if (!message && !contentimg){ return null; }

		const data = baseData();
		data.chatname = username;
		data.nameColor = nameColor;
		data.chatmessage = escapeHtml(message);
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";
		if (login){ data.username = login; }
		return { data: data };
	}

	function processRow(row, history){
		if (!row || row.parentElement !== chatObserverTarget){ return; }
		const id = row.dataset.msgId;
		// Pogden marks the existing line deleted, including in moderator view.
		const deleted = row.matches(".c2-msg--deleted") || row.querySelector(".c2-deleted");
		if (deleted && id && seen.get(id)){
			seen.set(id, false);
			if (isExtensionOn){
				sendToApp({ delete: { type: CONFIG.SOURCE_TYPE, meta: { messageId: channel + ":" + id } } });
			}
		}
		if (done.has(row) || (id && seen.has(id))){ return; }
		if (id && frameHistory.has(id)){
			history = frameHistory.get(id);
		} else if (openingRows && id && !deleted && isExtensionOn){
			openingRows.set(row, history);
			return;
		}
		if (deleted || row.matches(".c2-hl")){ history = true; }
		const send = isExtensionOn && !history;
		const parsed = send && parseRow(row);
		// A live row may still be waiting for its author, text or emote.
		if (send && !parsed){ return; }
		done.add(row);
		if (id){
			frameHistory.delete(id);
			remember(seen, id, send);
			if (send){ parsed.data.meta = { messageId: channel + ":" + id }; }
		}
		if (send){ pushMessage(parsed.data); }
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
		const input = document.querySelector(".c2-foot .c2-input__edit[contenteditable=\"true\"], textarea[aria-label=\"Chat message\"], input[aria-label=\"Chat message\"]");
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
		if (!chatObserverTarget.isConnected || location.pathname !== channel){ attachObserver(); return; }
		const changed = new Set();
		records.forEach(function(record){
			if (record.target === chatObserverTarget){
				record.addedNodes.forEach(function(node){
					if (node.nodeType !== 1){ return; }
					if (node.matches("li")){ changed.add(node); }
				});
			} else {
				const el = record.target.nodeType === 1 ? record.target : record.target.parentElement;
				if (el){ changed.add(el.closest("li")); }
			}
		});
		changed.forEach(function(row){ processRow(row, false); });
	}

	function attachObserver(){
		const target = document.querySelector(CONFIG.LOG_SELECTOR);
		if (channel !== location.pathname){
			channel = location.pathname;
			seen.clear();
			frameHistory.clear();
			openingRows = null;
		} else if (target === chatObserverTarget){ return; }
		observer.disconnect();
		chatObserverTarget = target;
		if (!target){ return; }
		keepChatActive();
		target.querySelectorAll(":scope > li").forEach(function(row){ processRow(row, true); });
		observer.observe(target, { childList: true, subtree: true, characterData: true,
			attributes: true, attributeFilter: ["class", "src", "alt", "data-msg-id"] });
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
