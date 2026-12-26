(function () {
	if (window.__SSN_ZYLFR_ACTIVE__) return;
	window.__SSN_ZYLFR_ACTIVE__ = true;

	const CONFIG = {
		SOURCE_TYPE: "zylfr",
		LOG_SELECTOR: '#chatLog, [role="log"][aria-label="Chat messages"], aside[aria-label="Live chat"] [role="log"]'
	};
	let settings = {};
	let isExtensionOn = true;
	let chatObserverTarget = null;
	const observer = new MutationObserver(onMutations);
	const done = new WeakSet();
	const seen = new Map();
	let channel = "";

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
		try {
			if (!row || !row.matches){ return null; }
		} catch(e){ return null; }
		const body = row.querySelector ? row.querySelector("div.body") : null;
		if (!body){ return null; }

		let avatar = "";
		try {
			const img = row.querySelector(".pic img");
			if (img){
				avatar = img.src || img.currentSrc || "";
			}
		} catch(e){}

		let username = "";
		let nameColor = "";
		const badges = [];
		const msgParts = [];
		let contentimg = "";

		Array.from(body.childNodes).forEach(function(node){
			if (node.nodeType === 1){
				const tag = (node.tagName || "").toUpperCase();
				if (tag === "TIME"){ return; }
				const cls = (node.className || "").toString();
				const hasClass = function(c){ return (" " + cls + " ").indexOf(" " + c + " ") !== -1; };
				if (hasClass("glv")){
					const n = (node.textContent || "").trim();
					if (n){ badges.push("Level " + n); }
					return;
				}
				if (hasClass("who")){
					username = (node.textContent || "").trim();
					try {
						nameColor = (node.style && node.style.getPropertyValue && node.style.getPropertyValue("--c")) || "";
						if (!nameColor){ nameColor = (node.style && node.style.color) || ""; }
					} catch(e){}
					if (!nameColor){
						try { nameColor = window.getComputedStyle ? getComputedStyle(node).color : ""; } catch(e){}
					}
					return;
				}
				if (hasClass("clv")){
					const n = (node.textContent || "").trim();
					if (n){ badges.push("Chat level " + n); }
					return;
				}
				if (hasClass("role")){
					const t = (node.textContent || "").trim();
					if (t){ badges.push(t); }
					return;
				}
				if (!username){ return; }
				const t = (node.textContent || "").trim();
				if (t){ msgParts.push(t); }
				try {
					const imgs = tag === "IMG" ? [node] : node.querySelectorAll("img");
					if (imgs.length && !contentimg){
						contentimg = imgs[0].src || imgs[0].currentSrc || "";
					}
				} catch(e){}
				return;
			}
			if (node.nodeType === 3){
				const t = (node.textContent || "").trim();
				if (!t){ return; }
				if (!username){ return; }
				msgParts.push(t);
				return;
			}
		});

		const message = msgParts.join(" ").replace(/\s+/g, " ").trim();
		if (!username || (!message && !contentimg)){ return null; }

		const data = baseData();
		data.chatname = username;
		data.nameColor = nameColor;
		data.chatmessage = escapeHtml(message);
		data.chatimg = avatar || "";
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";

		return { data: data };
	}

	function processRow(row, history){
		if (!row || row.parentElement !== chatObserverTarget || done.has(row)){ return; }
		const id = row.dataset.mid;
		if (id && seen.has(id)){ return; }
		const time = row.querySelector("time[datetime]");
		if (time && Date.parse(time.dateTime) < performance.timeOrigin){ history = true; }
		const send = isExtensionOn && !history;
		const parsed = send && parseRow(row);
		// A live row may still be waiting for its author, text or emote.
		if (send && !parsed){ return; }
		done.add(row);
		if (id){
			seen.set(id, send);
			if (send){ parsed.data.meta = { messageId: channel + ":" + id }; }
			if (seen.size > 5000){ seen.delete(seen.keys().next().value); }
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
		const input = document.querySelector("#chatInput, [role=\"combobox\"][aria-label=\"Chat message\"], textarea[aria-label=\"Chat message\"]");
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
		let hasRemovals = false;
		// On connect and reconnect Zylfr adds its welcome and history in one render.
		let history = false;
		records.forEach(function(record){
			if (record.target === chatObserverTarget){
				if (record.removedNodes.length){ hasRemovals = true; }
				record.addedNodes.forEach(function(node){
					if (node.nodeType !== 1){ return; }
					if (node.matches(".msg.system") && node.textContent.indexOf("Welcome to the chat") === 0){ history = true; }
					if (node.matches(".msg")){ changed.add(node); }
				});
			} else {
				const el = record.target.nodeType === 1 ? record.target : record.target.parentElement;
				if (el){ changed.add(el.closest(".msg")); }
			}
		});
		if (isExtensionOn && !history && hasRemovals){
			const remaining = chatObserverTarget.querySelectorAll(".msg");
			const removed = new Set();
			// Zylfr evicts the oldest row after appending its 201st message.
			// Walk backwards so a later deletion in this batch can't disguise that trim.
			let count = remaining.length;
			for (let i = records.length - 1; i >= 0; i--){
				const record = records[i];
				if (record.target !== chatObserverTarget){ continue; }
				const trimmed = count === 200 && !record.previousSibling?.matches?.(".msg");
				record.removedNodes.forEach(function(node){
					if (node.nodeType !== 1 || !node.matches(".msg")){ return; }
					if (!trimmed && node.dataset.mid){ removed.add(node.dataset.mid); }
					count++;
				});
				record.addedNodes.forEach(function(node){
					if (node.nodeType === 1 && node.matches(".msg")){ count--; }
				});
			}
			remaining.forEach(function(row){ removed.delete(row.dataset.mid); });
			removed.forEach(function(id){
				if (!seen.get(id)){ return; }
				seen.set(id, false);
				sendToApp({ delete: { type: CONFIG.SOURCE_TYPE, meta: { messageId: channel + ":" + id } } });
			});
		}
		changed.forEach(function(row){ processRow(row, history); });
	}

	function attachObserver(){
		const target = document.querySelector(CONFIG.LOG_SELECTOR);
		if (channel !== location.pathname){
			channel = location.pathname;
			seen.clear();
		} else if (target === chatObserverTarget){ return; }
		observer.disconnect();
		chatObserverTarget = target;
		if (!target){ return; }
		keepChatActive();
		target.querySelectorAll(":scope > .msg").forEach(function(row){ processRow(row, true); });
		observer.observe(target, { childList: true, subtree: true, characterData: true,
			attributes: true, attributeFilter: ["class", "src", "alt", "data-mid"] });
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
