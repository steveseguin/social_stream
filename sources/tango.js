(function () {
	//////////////////////////////
	// 1) Site-level configuration
	// Status: TESTED in the standalone app (Dec 11 2026) on live streams;
	// chat and gift rows were captured. Verified against the live
	// tango.me DOM (Oct 14 2026).
	//
	// Row classification (ALL rows share `div[data-testid^='chat-event-']`;
	// the TYPE is the CSS modifier on the row — testid does NOT encode type):
	//   .I8PsW.cnf1w  -> real user message (but see SYSTEM_USERNAMES below)
	//   .I8PsW        -> VIP user message (bare; avatar carries avatar-vip-label)
	//   .I8PsW.LRNNr  -> "X started watching" join event  -> skipped
	//   .I8PsW.NzH2A  -> gift event                       -> captured as event
	// System announcements ("Battle Results:", "Top Gifter:") render as
	// .I8PsW.cnf1w — identical to real messages — so they are filtered by
	// username text. (Payload `type` enum: JOIN, MESSAGE, MESSAGE_NEWBIE,
	// GIFT, MULTI_BROADCAST, ... — available on the pullevents API path.)
	//////////////////////////////
	const CONFIG = {
		SOURCE_TYPE: "tango",
		ROW_SELECTOR: "div[data-testid^='chat-event-']",
		LIST_SELECTOR: ".VoShF .Wuuru, .iuPqY .VoShF",
		NAME_SELECTOR: ".Hhi6n, .P7wV2",
		MSG_SELECTOR: ".KR99L",
		AVATAR_SELECTOR: "div[data-testid^='avatar-']",
		AVATAR_ATTRS: ["data-lazybg", "data-src"],
		VIP_SELECTOR: "[data-testid='avatar-vip-label']",
		GIFT_SELECTOR: "[data-testid^='gift-event-']",
		GIFT_AMOUNT_SELECTOR: "[data-testid='gift-price-coins-number']",
		FOCUS_INPUT_SELECTOR: "textarea, input[type='text'], [contenteditable='true']",
		// System announcement usernames that render as message rows.
		SYSTEM_USERNAMES: ["Battle Results:", "Top Gifter:", "Tango Official"],
		// API redundancy path (HTTP polling — Tango chat is NOT websocket).
		// GET https://stream-pullevents.tango.me/stream/social/v1/web/<streamId>/richFragment?version=<n>
		// Returns {version, viewerCount, textEvents[], joinEvents[], ...}.
		// textEvents[].id (uuid) == DOM row data-testid "chat-event-<uuid>" suffix -> shared dedupe.
		// Manifest needs host_permissions: https://stream-pullevents.tango.me/*
		API_BASE: "https://stream-pullevents.tango.me/stream/social/v1/web",
		API_POLL_MS: 4000 // backoff when not on a stream page or extension off; live polls chain immediately
	};

	//////////////////////////////
	// 2) Runtime state
	//////////////////////////////
	let settings = {};
	let isExtensionOn = true;
	let chatObserver = null;
	let chatObserverTarget = null;
	const seenIds = new Set(); // shared DOM + API dedupe, keyed on event uuid
	let apiVersion = 0;
	let apiVersionStream = ""; // the stream that issued the apiVersion cursor
	let apiTimer = null;
	let apiFailCount = 0; // backoff when the API rejects us (e.g. bad version cursor)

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

	//////////////////////////////
	// 3) Helpers
	//////////////////////////////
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
		// fallback: background-image (inline or computed) — lazy avatars often live here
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

	//////////////////////////////
	// 4) Parsing logic
	//////////////////////////////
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

		const name = nameEle ? escapeHtml((nameEle.textContent || "").trim()) : "";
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
		const name = nameEle ? escapeHtml((nameEle.textContent || "").trim()) : "";

		let amount = "";
		const amtEle = firstMatch(row, CONFIG.GIFT_AMOUNT_SELECTOR);
		if (amtEle){ amount = escapeHtml((amtEle.textContent || "").replace(/\D/g, "")); }

		const data = baseData();
		data.chatname = name;
		data.chatmessage = amount ? ("sent a gift (" + amount + " coins)") : "sent a gift";
		data.chatimg = readAvatarUrl(row);
		data.event = "gift";
		data.hasDonation = amount;
		return data;
	}

	// seedOnly: mark the row as already captured, but send nothing. Used for
	// rows that are already in the log when the observer attaches.
	function processRow(row, seedOnly){
		if (!row || !row.matches){ return; }
		try { if (!row.matches(CONFIG.ROW_SELECTOR)){ return; } } catch(e){ return; }
		if (row.dataset.ssnDone){ return; }

		const uuid = uuidOfTestid(row.getAttribute("data-testid"));
		if (uuid && seenIds.has(uuid)){ return; } // already captured by either path

		const kind = classifyRow(row);
		if (kind === "join"){ return; } // "X started watching" — not chat

		const data = (kind === "gift") ? parseGiftRow(row) : parseMessageRow(row);
		if (!data){
			// Row has no text yet. Live rows stay unmarked for a later pass;
			// rows seeded from the log are history, so mark them done, and
			// reserve their shared ID so a later complete API copy cannot
			// send them either.
			if (seedOnly){
				row.dataset.ssnDone = "1";
				markSeen(uuid);
			}
			return;
		}

		// Mark the shared ID only after the parse succeeds, so a row that was
		// incomplete (and a later complete API copy) still reaches SSN once.
		if (markSeen(uuid)){ return; } // a second copy of an event we captured
		row.dataset.ssnDone = "1";
		if (!seedOnly){ pushMessage(data); }
	}

	//////////////////////////////
	// 4b) API polling path (redundant)
	//////////////////////////////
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
		data.chatname = escapeHtml(name);
		data.chatbadges = badges;
		data.chatmessage = escapeHtml(text);
		data.chatimg = actor.thumbnailUrl || "";
		data.membership = actor.vipStatus ? "vip" : "";
		pushMessage(data);
	}

	// The richFragment endpoint long-polls: the server holds the request open
	// until new events arrive (or a server-side timeout). So polling must be
	// CHAINED (one request at a time, re-poll immediately after each response),
	// never overlapping setInterval — overlapping hangs pile up and deliver late.
	function pollApiChained(){
		if (!isExtensionOn){
			apiTimer = setTimeout(pollApiChained, CONFIG.API_POLL_MS);
			return;
		}
		const streamId = streamIdFromUrl();
		if (!streamId){
			apiTimer = setTimeout(pollApiChained, CONFIG.API_POLL_MS);
			return;
		}
		// The version cursor belongs to one stream. Start at 0 on a new stream.
		if (streamId !== apiVersionStream){
			apiVersion = 0;
			apiVersionStream = streamId;
		}
		const url = CONFIG.API_BASE + "/" + encodeURIComponent(streamId) +
				"/richFragment?version=" + encodeURIComponent(String(apiVersion));
		const ctrl = new AbortController();
		const timeout = setTimeout(function(){ try { ctrl.abort(); } catch(e){} }, 45000);
		fetch(url, { credentials: "include", cache: "no-store", signal: ctrl.signal })
			.then(function(r){ return r.ok ? r.json() : null; })
			.then(function(d){
				clearTimeout(timeout);
				// Discard a late response for a stream the page has left.
				if (streamIdFromUrl() !== streamId){ return; }
				if (d && typeof d === "object" && d.code !== "FAILED_BAD_REQUEST"){
					apiFailCount = 0;
					if (d.version){ apiVersion = d.version; }
					const events = d.textEvents;
					if (Array.isArray(events)){ events.forEach(processApiTextEvent); }
					try {
						const vc = d.detail && d.detail.viewerCount;
						if (typeof vc === "number" && isFinite(vc) &&
							(settings.showviewercount || settings.hypemode)){
							pushMessage({ type: CONFIG.SOURCE_TYPE, event: "viewer_update", meta: vc });
						}
					} catch(e){}
				} else {
					apiFailCount++;
				}
			})
			.catch(function(){ clearTimeout(timeout); apiFailCount++; /* DOM path still covers */ })
			.finally(function(){
				// re-poll quickly on success (long-poll wake); back off on repeated
				// rejection (e.g. version cursor invalid — DOM remains primary)
				const delay = apiFailCount > 3 ? 30000 : 500;
				apiTimer = setTimeout(pollApiChained, delay);
			});
	}

	function startApiPolling(){
		if (apiTimer){ return; }
		pollApiChained();
	}

	//////////////////////////////
	// 5) Bridge + command handling
	//////////////////////////////
	function pushMessage(data){
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, { message: data }, function(){});
		} catch(e){}
	}

	function focusChatInput(){
		const input = document.querySelector(CONFIG.FOCUS_INPUT_SELECTOR);
		if (input && input.focus){
			input.focus();
			return true;
		}
		return false;
	}

	chrome.runtime.onMessage.addListener(function(request, sender, sendResponse){
		try {
			if (request === "getSource") { sendResponse(CONFIG.SOURCE_TYPE); return; }
			if (request === "focusChat") { sendResponse(focusChatInput()); return; }
			if (request && typeof request === "object" && ("settings" in request || "state" in request)){
				if ("settings" in request){ settings = request.settings || {}; }
				if ("state" in request){ isExtensionOn = !!request.state; }
				sendResponse(true);
				return;
			}
		} catch(e){}
		sendResponse(false);
	});

	chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, function(response){
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if (response.settings) { settings = response.settings; }
		if ("state" in response) { isExtensionOn = !!response.state; }
	});

	//////////////////////////////
	// 6) MutationObserver bootstrap (re-attach only; capture is event-driven)
	//////////////////////////////
	function processRowIfInLog(node){
		try {
			let el = node;
			if (el && el.nodeType !== 1){ el = el.parentElement; }
			const row = el && el.closest ? el.closest(CONFIG.ROW_SELECTOR) : null;
			if (row && !row.dataset.ssnDone){ processRow(row); }
		} catch(e){}
	}

	function onMutations(mutations){
		if (!isExtensionOn){ return; }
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
		// (row.parentElement alone is wrong — each row sits in its own wrapper,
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
		chatObserver.observe(target, { childList: true, subtree: true });
		chatObserverTarget = target;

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
	startApiPolling(); // redundant API path; DOM observer is primary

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
