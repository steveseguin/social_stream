(function () {
	//////////////////////////////
	// Xive — Social Stream Ninja chat adapter (v1.1, Dec 11 2026)
	//
	// Status: TESTED in the standalone app (Dec 11 2026) on a live
	// channel page. Each sent message showed once, and two messages with
	// the same text stayed two messages. Registered in the manifest
	// (Dec 11 2026). Selectors verified against the LIVE channel page (read-only,
	// signed in):
	//   https://thexive.com/channel/ohmcgawgaming
	//   ("Fresh Wipe — OhMcGawGaming live on Xive", 4 watching, Connected)
	// This is a CHANNEL-PAGE adapter. Xive popouts were NOT inspected:
	// William's own popouts are inaccessible until he is live, and
	// another channel's popout is inaccessible. Do NOT assume the
	// popout shares this DOM — re-check the popout when live.
	//
	// Verified channel-page chat structure (Oct 30 2026):
	// - Chat scroll container (unique on the page):
	//     div.overflow-y-auto.p-3.space-y-2.5
	//   inside the "Live Chat" section. Fallback: find the "Live Chat"
	//   heading, then the scroll container inside its section.
	// - Normal message row:
	//     div.group.flex.items-start.text-sm.gap-1
	//       > div.flex-1.min-w-0
	//           span.mr-1.align-middle > span.xive-chat-badge-mark.xive-badge
	//             [title="Xive Ambassador"|"Verified"|"Xive CEO"|"Creator"|…,
	//              data-badge-id, inner img.xive-chat-badge-img alt=title]
	//           span.font-semibold.cursor-pointer.hover:underline
	//             [style="color: #…", data-chat-user="<uuid>"] = username
	//           span = ": "
	//           span = message text
	//           img (optional, after the text span) = GIF attachment
	//             [class mt-1 max-w-[220px]…, src media.xivecdn.com/…/chat/….gif]
	//       > div.relative.shrink-0… > button (hover menu — ignored)
	// - Event rows are NOT messages — skip them:
	//     div.xive-chat-event.xive-chat-event--points
	//       ("Phillip Michael was 1st to the stream!", cost ◆ 1, etc.)
	// - Composer: input[aria-label="Chat message"],
	//   placeholder "Send a message..."
	// - NO avatar img for users on the channel page, and NO <time>
	//   element in a row. So chatimg is empty here.
	// - Dedupe (Dec 11 2026): the chat log RE-RENDERS the whole list
	//   on each new message. Every row is a NEW element and the old
	//   ones are removed (measured with a MutationObserver: one batch
	//   removed all 10 rows, then one batch added 11 new rows). So a
	//   per-row data-ssn-done mark does nothing here — it dies with
	//   the old element, and the whole log was sent again on every
	//   new message. Rows carry no message ID either.
	//   The adapter therefore diffs the ORDER of the rendered log: it
	//   finds the longest run from the end of the previous render that
	//   still appears in the current render, and sends only what comes
	//   after it. Real repeat messages (same user, same text) still
	//   arrive, and each message is sent once.
	// - Transport: NOT verified. DOM-only (MutationObserver), same as
	//   the Zylfr draft's primary path. Do not guess an API endpoint.
	//////////////////////////////
	const CONFIG = {
		SOURCE_TYPE: "xive",
		CONTAINER_SELECTOR: "div.overflow-y-auto.p-3.space-y-2\\.5",
		ROW_SELECTOR: "div.group.flex.items-start",
		EVENT_SELECTOR: "div.xive-chat-event",
		NAME_SELECTOR: "span.font-semibold.cursor-pointer",
		BADGE_SELECTOR: ".xive-chat-badge-mark",
		BADGE_IMG_SELECTOR: "img.xive-chat-badge-img",
		INPUT_SELECTOR: 'input[aria-label="Chat message"], textarea, input[type="text"], [contenteditable="true"]'
	};

	//////////////////////////////
	// Runtime state
	//////////////////////////////
	let settings = {};
	let isExtensionOn = true;
	let chatObserver = null;
	let chatObserverTarget = null;
	// Message keys in rendered order, from the previous render pass.
	let prevKeys = [];
	// While true, the next non-empty render is history: remember it,
	// do not send it. Set when rows already exist at attach, and when a
	// non-empty log goes empty. An empty log at attach starts with no
	// history to seed.
	let seedNext = true;
	let renderTimer = null;

	//////////////////////////////
	// Helpers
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
	// Parsing — from the verified channel-page structure above.
	// A row that is an event, or has no username / no message text,
	// is dropped.
	//////////////////////////////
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

		// Message text: spans inside .flex-1 that come AFTER the username
		// element, excluding the ": " separator. GIF attachments are an
		// <img> after the text span, captured as contentimg, not text.
		let message = "";
		let contentimg = "";
		try {
			const flex = row.querySelector("div.flex-1");
			if (flex){
				const spans = Array.from(flex.querySelectorAll("span"));
				const nameIdx = spans.indexOf(nameEl);
				const after = nameIdx >= 0 ? spans.slice(nameIdx + 1) : spans;
				message = after.map(function(s){ return (s.textContent || "").trim(); })
					.filter(function(t){ return t && t !== ":"; })
					.join(" ").replace(/\s+/g, " ").trim();
				const imgs = Array.from(flex.querySelectorAll("img"))
					.filter(function(img){ return !img.matches(CONFIG.BADGE_IMG_SELECTOR); });
				if (imgs.length){ contentimg = imgs[0].getAttribute("src") || imgs[0].currentSrc || ""; }
			}
		} catch(e){}
		if (!message){
			// Fallback: whole flex-1 text minus "username: " prefix.
			try {
				const flex = row.querySelector("div.flex-1");
				let t = flex ? (flex.textContent || "").trim() : "";
				if (t.indexOf(username) === 0){ t = t.slice(username.length).trim(); }
				if (t.indexOf(":") === 0){ t = t.slice(1).trim(); }
				message = t;
			} catch(e){}
		}
		if (!message){ return null; }

		const data = baseData();
		data.chatname = escapeHtml(username);
		data.nameColor = nameColor;
		data.chatmessage = escapeHtml(message);
		data.chatimg = ""; // No user avatar on the channel page (verified).
		// Text badges: plain strings are read as image URLs by the overlay.
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";
		if (badges.some(function(b){ return /vip/i.test(b); })){ data.membership = "vip"; }
		if (badges.some(function(b){ return /mod/i.test(b); })){ data.membership = "mod"; }

		// No message ID exists in the row. The key identifies the
		// message CONTENT only; repeats are told apart by their
		// position in the rendered log (see findAnchor / processRender).
		const uid = (nameEl.getAttribute("data-chat-user") || "").trim();
		const key = uid + "|" + username + "|" + badges.join(",") + "|" + message + "|" + contentimg;
		return { data: data, key: key };
	}

	// Read every message row now on the page, in rendered order.
	// A row that does not parse yet (for example, its text is not
	// filled in yet) is left out, so a later pass can pick it up
	// instead of losing it.
	function collectRows(){
		const target = chatObserverTarget || findContainer();
		const out = [];
		if (!target){ return out; }
		try {
			target.querySelectorAll(CONFIG.ROW_SELECTOR).forEach(function(row){
				let parsed = null;
				try { parsed = parseRow(row); } catch(e){}
				if (parsed){ out.push(parsed); }
			});
		} catch(e){}
		return out;
	}

	// The log re-renders as a whole, so a row element cannot identify a
	// message. Instead, find the longest run of messages from the END
	// of the previous render that still appears, in the same order, in
	// the current render. Everything after that run is new. Ties go to
	// the earliest position, so a repeated message cannot hide a real
	// new one.
	function findAnchor(prev, cur){
		const maxL = Math.min(prev.length, cur.length);
		for (let L = maxL; L > 0; L--){
			const needle = prev.slice(prev.length - L);
			for (let p = 0; p + L <= cur.length; p++){
				let ok = true;
				for (let i = 0; i < L; i++){
					if (needle[i] !== cur[p + i]){ ok = false; break; }
				}
				if (ok){ return { p: p, L: L }; }
			}
		}
		return { p: 0, L: 0 };
	}

	function processRender(){
		const rows = collectRows();
		const cur = rows.map(function(r){ return r.key; });
		if (!cur.length){
			// A log that had rows and is now empty was cleared: the next
			// full render is history. An empty log at attach has no
			// history to seed, so its first live message is sent.
			if (prevKeys.length){ seedNext = true; }
			prevKeys = [];
			return;
		}
		if (seedNext){
			prevKeys = cur;
			seedNext = false;
			return;
		}
		if (!prevKeys.length){
			// Attached to an empty log: everything now rendered is live.
			if (isExtensionOn){
				rows.forEach(function(r){ pushMessage(r.data); });
			}
			prevKeys = cur;
			return;
		}
		const anchor = findAnchor(prevKeys, cur);
		if (!anchor.L){
			// Nothing in common with the last render: the log was
			// replaced (channel change, reload). Treat it as history.
			prevKeys = cur;
			return;
		}
		const start = anchor.p + anchor.L;
		if (isExtensionOn){
			for (let i = start; i < cur.length; i++){
				pushMessage(rows[i].data);
			}
		}
		prevKeys = cur;
	}

	//////////////////////////////
	// Bridge + command handling (same contract as tango.js / zylfr.js)
	//////////////////////////////
	function pushMessage(data){
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, { message: data }, function(){});
		} catch(e){}
	}

	function focusChatInput(){
		const input = document.querySelector(CONFIG.INPUT_SELECTOR);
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
	// MutationObserver bootstrap
	//////////////////////////////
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

	// One render can arrive as several mutation batches (clear, then
	// add). Let them settle, then compare the whole log once.
	function scheduleRender(){
		if (renderTimer){ return; }
		renderTimer = setTimeout(function(){
			renderTimer = null;
			try { processRender(); } catch(e){}
		}, 50);
	}

	function onMutations(){
		scheduleRender();
	}

	function attachObserver(){
		const target = findContainer();
		if (!target || target === chatObserverTarget){ return; }

		if (chatObserver){ try { chatObserver.disconnect(); } catch(e){} }
		const MO = window.MutationObserver || window.WebKitMutationObserver;
		chatObserver = new MO(onMutations);
		chatObserver.observe(target, { childList: true, subtree: true });
		chatObserverTarget = target;

		// What is already rendered is history, not new chat.
		prevKeys = [];
		seedNext = true;
		try { processRender(); } catch(e){}
		// An empty log at attach has no history to seed.
		if (!prevKeys.length){ seedNext = false; }
	}

	setInterval(function(){
		try {
			if (!chatObserverTarget || !chatObserverTarget.isConnected){ attachObserver(); }
		} catch(e){}
	}, 1000);

	console.log(`social stream injected (${CONFIG.SOURCE_TYPE})`);
	attachObserver();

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
