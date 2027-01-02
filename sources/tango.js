(function () {
	if (window.__SSN_TANGO_ACTIVE__) return;
	window.__SSN_TANGO_ACTIVE__ = true;

	const CONFIG = {
		SOURCE_TYPE: "tango",
		ROW_SELECTOR: "div[data-testid^='chat-event-']",
		LIST_SELECTOR: ".VoShF .Wuuru, .iuPqY .VoShF, .VoShF [data-testid=virtuoso-item-list]",
		NAME_SELECTOR: ".Hhi6n, .P7wV2",
		MSG_SELECTOR: ".KR99L",
		AVATAR_SELECTOR: "div[data-testid^='avatar-']",
		AVATAR_ATTRS: ["data-lazybg", "data-src"],
		VIP_SELECTOR: "[data-testid='avatar-vip-label']",
		GIFT_SELECTOR: "[data-testid^='gift-event-']",
		GIFT_AMOUNT_SELECTOR: "[data-testid='gift-price-coins-number']",
		// System announcement usernames that render as message rows.
		SYSTEM_USERNAMES: ["Battle Results:", "Top Gifter:", "Tango Official"],
		API_BASE: "https://stream-pullevents.tango.me/stream/social/v1/web/"
	};

	let settings = {};
	let isExtensionOn = true;
	const pendingGifts = new WeakSet();
	let chatObserver = null;
	let chatObserverTarget = null;
	const seenIds = new Set(); // shared DOM + API dedupe, keyed on event uuid
	const fragments = new Set();

	function markSeen(id){
		if (!id){ return false; }
		if (seenIds.has(id)){ return true; }
		seenIds.add(id);
		if (seenIds.size > 2000){
			const reduced = Array.from(seenIds).slice(-1000);
			seenIds.clear();
			reduced.forEach(function(k){ seenIds.add(k); });
		}
		return false;
	}

	// DOM rows: data-testid="chat-event-<uuid>" -> uuid. API: textEvents[].id -> uuid.

	function uuidOfTestid(testid){
		const m = /^chat-event-(.+)$/.exec(testid || "");
		return m ? m[1] : (testid || "");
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

	function firstMatch(row, selector){
		try { return row.querySelector(selector); } catch(e){ return null; }
	}

	function hasClass(row, cls){
		try { return row.classList && row.classList.contains(cls); } catch(e){ return false; }
	}

	// -> "message" | "gift" | "join" | "unknown"
	function classifyRow(row){
		if (hasClass(row, "LRNNr")){ return "join"; }
		if (hasClass(row, "NzH2A")){ return "gift"; }
		if (firstMatch(row, CONFIG.GIFT_SELECTOR)){ return "gift"; }
		return "message"; // cnf1w or bare I8PsW (VIP)
	}

	function isSystemUsername(name){
		if (!name){ return true; }
		const lower = name.toLowerCase();
		return CONFIG.SYSTEM_USERNAMES.some(function(s){ return lower === s.toLowerCase(); });
	}

	function readAvatarUrl(row){
		const av = firstMatch(row, CONFIG.AVATAR_SELECTOR);
		if (!av){ return ""; }
		for (const attr of CONFIG.AVATAR_ATTRS){
			const v = (av.getAttribute(attr) || "").trim();
			if (v){ return v; }
		}
		// fallback: background-image (inline or computed), lazy avatars often live here
		try {
			const inlines = av.style && av.style.backgroundImage;
			let m = inlines && inlines.match(/url\(["']?([^"')]+)["']?\)/);
			if (m && m[1]){ return m[1]; }
			const comp = window.getComputedStyle ? window.getComputedStyle(av).backgroundImage : "";
			m = comp && comp.match(/url\(["']?([^"')]+)["']?\)/);
			if (m && m[1]){ return m[1]; }
		} catch(e){}
		const img = av.querySelector("img[src]");
		if (img){ return img.src || ""; }
		return "";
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

	function parseMessageRow(row){
		const nameEle = firstMatch(row, CONFIG.NAME_SELECTOR);
		const msgEle = firstMatch(row, CONFIG.MSG_SELECTOR);

		const name = nameEle ? (nameEle.textContent || "").trim() : "";
		const msg = msgEle ? escapeHtml((msgEle.textContent || "").trim()) : "";

		if (!name || !msg){ return null; }
		if (isSystemUsername(name)){ return null; } // battle results etc.

		let nameColor = "";
		try { nameColor = (nameEle.style && nameEle.style.color) || ""; } catch(e){}

		let membership = "";
		if (firstMatch(row, CONFIG.VIP_SELECTOR)){ membership = "vip"; }

		const data = baseData();
		data.chatname = name;
		data.nameColor = nameColor;
		data.chatmessage = msg;
		data.chatimg = readAvatarUrl(row);
		data.membership = membership;
		return data;
	}

	function parseGiftRow(row){
		const nameEle = firstMatch(row, CONFIG.NAME_SELECTOR);
		const name = nameEle ? (nameEle.textContent || "").trim() : "";

		let amount = "";
		const amtEle = firstMatch(row, CONFIG.GIFT_AMOUNT_SELECTOR);
		if (amtEle){ amount = (amtEle.textContent || "").replace(/\D/g, ""); }

		const data = baseData();
		data.chatname = name;
		data.chatmessage = amount ? ("sent a gift (" + amount + " coins)") : "sent a gift";
		data.chatimg = readAvatarUrl(row);
		data.event = "gift";
		data.hasDonation = amount ? (amount + " coins") : "";
		return data;
	}

	function processRow(row, seedOnly, allowUnpriced){
		if (!row || !row.matches || !row.matches(CONFIG.ROW_SELECTOR)){ return; }
		const uuid = uuidOfTestid(row.getAttribute("data-testid"));
		if (!uuid || seenIds.has(uuid)){ return; }
		if (seedOnly || !isExtensionOn){
			markSeen(uuid);
			return;
		}

		const kind = classifyRow(row);
		if (kind === "join"){ return; }
		const data = kind === "gift" ? parseGiftRow(row) : parseMessageRow(row);
		if (!data || !data.chatname){ return; }

		// A gift and its price can render separately. Subsequent mutations
		// can deliver the priced gift immediately. Keep unpriced gifts too.
		if (kind === "gift" && !data.hasDonation && !allowUnpriced){
			if (!pendingGifts.has(row)){
				pendingGifts.add(row);
				const stream = streamIdFromUrl();
				setTimeout(function(){
					pendingGifts.delete(row);
					if (stream === streamIdFromUrl() && uuid === uuidOfTestid(row.getAttribute("data-testid"))){
						processRow(row, false, true);
					}
				}, 1500);
			}
			return;
		}
		if (!markSeen(uuid)){ pushMessage(data); }
	}

	function streamIdFromUrl(){
		try {
			const m = /^\/stream\/([A-Za-z0-9_-]+)/.exec(window.location.pathname || "");
			return m ? m[1] : "";
		} catch(e){ return ""; }
	}

	function processApiTextEvent(ev){
		if (!ev || !ev.id){ return; }

		const et = (ev.eventType || "").toUpperCase();
		if (et !== "MESSAGE" && et !== "MESSAGE_NEWBIE"){ return; }

		const actor = ev.actor || {};
		const name = [actor.firstName, actor.lastName].filter(Boolean).join(" ").trim();
		const text = (ev.text || "").trim();
		if (!name || !text){ return; }
		if (isSystemUsername(name)){ return; }

		// Mark the shared ID only after validation, matching the DOM path.
		if (markSeen(String(ev.id))){ return; }

		// Text badges: plain strings are read as image URLs by the overlay.
		const badges = [];
		if (actor.verified){ badges.push({ type: "text", text: "verified" }); }
		if (actor.vipStatus){ badges.push({ type: "text", text: "vip" }); }

		const data = baseData();
		data.chatname = name;
		data.chatbadges = badges;
		data.chatmessage = escapeHtml(text);
		data.chatimg = actor.thumbnailUrl || "";
		data.membership = actor.vipStatus ? "vip" : "";
		pushMessage(data);
	}

	// The page selects short-lived fragment versions using its own stream
	// window. Version zero is rejected, and a response repeats the requested
	// version. Read each advertised fragment once, including on silent DOMs.
	function watchFragment(entry, history){
		if (entry.name.indexOf("/richFragment?") < 0){ return; }
		const id = streamIdFromUrl();
		if (!id){ return; }
		const url = new URL(entry.name);
		const path = "/stream/social/v1/web/" + id + "/richFragment";
		if (url.origin === location.origin){
			if (url.pathname !== "/api/visitors" + path && url.pathname !== "/api" + path && url.pathname !== path){ return; }
		} else if (url.origin !== "https://stream-pullevents.tango.me" || url.pathname !== path){ return; }

		const version = url.searchParams.get("version");
		if (!/^\d+$/.test(version)){ return; }
		const key = id + ":" + version;
		if (fragments.has(key)){ return; }
		fragments.add(key);
		if (fragments.size > 1000){ fragments.delete(fragments.values().next().value); }
		if (history || !isExtensionOn){ return; }
		keepChatActive();

		// Use only the stream and version, never forward a page URL or headers.
		const request = CONFIG.API_BASE + id + "/richFragment?version=" + version;
		fetch(request, { credentials: "include", cache: "no-store" })
			.then(function(response){ return response.ok ? response.json() : null; })
			.then(function(data){
				if (!isExtensionOn || id !== streamIdFromUrl() || !data || (data.code && data.code !== "OK")){ return; }
				if (Array.isArray(data.textEvents)){ data.textEvents.forEach(processApiTextEvent); }
				const count = data.detail && data.detail.viewerCount;
				if (Number.isFinite(count) && (settings.showviewercount || settings.hypemode)){
					pushMessage({ type: CONFIG.SOURCE_TYPE, event: "viewer_update", meta: count });
				}
			}).catch(function(){});
	}

	function watchFragments(){
		if (typeof PerformanceObserver !== "function"){ return; }
		const observer = new PerformanceObserver(function(list){
			list.getEntries().forEach(function(entry){ watchFragment(entry, false); });
		});
		observer.observe({ entryTypes: ["resource"] });
		performance.getEntriesByType("resource").forEach(function(entry){ watchFragment(entry, true); });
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
		if (!(streamIdFromUrl() && chatObserverTarget && chatObserverTarget.isConnected)){ return null; }
		const input = document.querySelector("[data-testid=\"chat-input\"] textarea, [data-testid=\"chat-input\"] input, textarea[data-testid=\"chat-input\"], input[data-testid=\"chat-input\"], [contenteditable=\"true\"][data-testid=\"chat-input\"], textarea[aria-label=\"Chat message\"], input[aria-label=\"Chat message\"], textarea[placeholder=\"Send a message\"], input[placeholder=\"Send a message\"]");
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

	function processRowIfInLog(node){
		try {
			let el = node;
			if (el && el.nodeType !== 1){ el = el.parentElement; }
			const row = el && el.closest ? el.closest(CONFIG.ROW_SELECTOR) : null;
			if (row){ processRow(row); }
		} catch(e){}
	}

	function onMutations(mutations){

		mutations.forEach(function(m){
			// Text or a child inserted inside an existing row (e.g. message text
			// that loads after the row): retry the enclosing row.
			processRowIfInLog(m.target);
			m.addedNodes.forEach(function(node){
				if (!(node instanceof HTMLElement)){ return; }
				try {
					if (node.matches && node.matches(CONFIG.ROW_SELECTOR)){ processRow(node); return; }
				} catch(e){}
				if (node.querySelectorAll){
					try { node.querySelectorAll(CONFIG.ROW_SELECTOR).forEach(function(row){ processRow(row); }); } catch(e){}
				}
			});
		});
	}

	function findListContainer(){
		try {
			const known = document.querySelector(CONFIG.LIST_SELECTOR);
			if (known){ return known; }
		} catch(e){}
		// Walk up from a chat row to the ancestor holding several rows.
		// (row.parentElement alone is wrong, each row sits in its own wrapper,
		// so new messages arrive as siblings, never as children.)
		try {
			const rows = document.querySelectorAll(CONFIG.ROW_SELECTOR);
			if (!rows.length){ return null; }
			let el = rows[0].parentElement;
			while (el && el !== document.body){
				try {
					if (el.querySelectorAll(CONFIG.ROW_SELECTOR).length >= 3){ return el; }
				} catch(e){}
				el = el.parentElement;
			}
		} catch(e){}
		return null;
	}

	function attachObserver(){
		let target = findListContainer();
		if (!target || target === chatObserverTarget){ return; }

		if (chatObserver){ try { chatObserver.disconnect(); } catch(e){} }
		const MO = window.MutationObserver || window.WebKitMutationObserver;
		chatObserver = new MO(onMutations);
		chatObserver.observe(target, { childList: true, subtree: true, characterData: true,
			attributes: true, attributeFilter: ["data-testid", "class"] });
		chatObserverTarget = target;
		keepChatActive();

		// Rows already in the log are history: record their IDs, send nothing.
		try {
			target.querySelectorAll(CONFIG.ROW_SELECTOR).forEach(function(row){ processRow(row, true); });
		} catch(e){}
	}

	setInterval(function(){
		try {
			if (!chatObserverTarget || !chatObserverTarget.isConnected){ attachObserver(); }
		} catch(e){}
	}, 1000);

	console.log(`social stream injected (${CONFIG.SOURCE_TYPE})`);
	attachObserver();
	watchFragments();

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
