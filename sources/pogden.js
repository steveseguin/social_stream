(function () {
	//////////////////////////////
	// Pogden — Social Stream Ninja chat adapter (v2.1, Dec 11 2026)
	//
	// Status: TESTED in the standalone app (Dec 11 2026) against live data.
	// Pogden does not let a user send the same message twice in a row, so
	// a same-text repeat could not be produced on this site. Registered
	// in the manifest (Dec 11 2026).
	//
	// Selectors verified Dec 9 2026 from the site's own code
	// (fetched directly, no auth): the SSR HTML of
	// www.pogden.com/en/popout/chat/urlocalguru plus its JS chunk
	// _next/static/chunks/23ocefcnc03y9.js — the chat-line
	// component. The browser a11y-tree inspection the same day
	// matches this structure.
	// Page: https://www.pogden.com/en/popout/chat/urlocalguru
	// (chat popout). Pogden is a candidate destination, NOT in
	// the 37-destination inventory.
	//
	// Verified structure (from the SSR HTML + bundle):
	// - List: <ol class="chat__log c2-log" aria-live="polite"
	//   aria-relevant="additions" aria-label="Chat messages"
	//   aria-describedby="..." tabindex="0">. SSR shell holds
	//   one <li class="c2-line c2-sys">Connecting to chat…</li>;
	//   live rows arrive client-side.
	// - Message row: <li class="c2-line c2-msg"> (modifiers:
	//   c2-msg--mention, --bot, --announce, --deleted, --held).
	//   Children, in order: <time class="c2-time"
	//   dateTime={ISO}> (only when timestamps are enabled),
	//   mod-view controls, <span class="c2-badges"> (one element
	//   per badge code — OWNER / MOD / ADMIN / BOT, labels from
	//   the badge-labels map), new-account / first-chat flags
	//   (<span class="c2-flag">, .c2-flag--first), the username
	//   button, then the body.
	// - Username: <button type="button" class="c2-name ... "
	//   title="@<loginId>" data-look?> — class variants
	//   c2-name--owner / --rainbow / --color / --raw, with CSS
	//   vars for the name color. Its text is the display name;
	//   title carries the @login. EVERY message row renders
	//   this button — the earlier a11y view that showed no
	//   username on other users' rows was a limitation of that
	//   view, not of the page. (The "React" button seen in the
	//   a11y tree is a row action; it is never message text and
	//   the adapter never reads it.)
	// - Body: <span class="c2-body..."> holding parts — text
	//   spans, emotes <img class="c2-emote c2-emote--big"
	//   src=... alt=":<code>:" title=":<code>:">, links
	//   <a class="c2-link">, mentions <button
	//   class="c2-mention">. Deleted rows render
	//   <span class="c2-deleted"> instead of .c2-body.
	// - Row actions: <span class="c2-acts" role="group"> with
	//   <button class="c2-act"> (reply, delete .c2-act--warn,
	//   timeout, permaban, mute, ...) — only when permitted,
	//   never message text.
	// - System lines: <li class="c2-line c2-sys"> ("Welcome to
	//   the chat!", "Connecting to chat…") — no .c2-body, so
	//   they are dropped.
	// - NO avatar img in any row, so chatimg is empty.
	// - Composer: <div class="c2-foot">, textbox aria-label
	//   "Chat message", placeholder "Send a message"; "Emotes"
	//   button; Send button "Chat" (disabled while empty).
	// - History: entries are present on page load; scrolling up
	//   added nothing. Scroll-paging for a longer history is
	//   UNVERIFIED.
	// - Transport: NOT verified. DOM-only (MutationObserver).
	//   No endpoint guessed.
	//
	// UNVERIFIED — confirm in the app test:
	// - A live message from another user parsing with the right
	//   name, badges, and text (the key check — v1 guessed the
	//   author from the React button; v2 reads .c2-name).
	// - Held / deleted rows (c2-msg--held / --deleted) and
	//   announce rows (c2-announce).
	// - Whether badge imgs carry alt text in the live DOM
	//   (the Badges component renders one element per code;
	//   the adapter reads alt, then title, then text).
	//////////////////////////////
	const CONFIG = {
		SOURCE_TYPE: "pogden",
		CONTAINER_SELECTOR: "ol.chat__log.c2-log, ol[aria-label='Chat messages'], [aria-label='Chat messages']",
		INPUT_SELECTOR: 'textarea[aria-label="Chat message"], input[aria-label="Chat message"], [aria-label="Chat message"]'
	};

	//////////////////////////////
	// Runtime state
	//////////////////////////////
	let settings = {};
	let isExtensionOn = true;
	let chatObserver = null;
	let chatObserverTarget = null;
	// History mode: while true, added nodes are SEEDED, not sent.
	// Starts true on every attach, ends when the log has been quiet
	// for 3s, or 20s after attach, whichever is first.
	let historyMode = true;
	let historyStart = Date.now();
	let lastAddTime = Date.now();
	let clearPending = false; // log cleared while capture was off; settle history after resume
	// Deliberately NO content-based dedupe set. A new DOM row is a
	// new message even if username, badges, and text repeat exactly
	// (Woupi v1.3 lesson). The only dedupe is the per-row
	// data-ssn-done mark, and the observer only fires on new nodes.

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
	// Parsing — by class, from the bundle-verified structure.
	// Message text comes from .c2-body ONLY, so the timestamp,
	// badges, flags, row actions and the React button can never
	// leak into it. A row with no username or no message text is
	// dropped (system lines and deleted rows have no .c2-body).
	//////////////////////////////
	function parseRow(row){
		if (!row || !row.querySelector){ return null; }

		const bodyEl = row.querySelector(".c2-body");
		if (!bodyEl){ return null; }

		// Username: button.c2-name — its text is the display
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
				const src = node.getAttribute("src") || node.currentSrc || "";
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
		if (!message){ return null; }

		const data = baseData();
		data.chatname = username;
		data.nameColor = nameColor;
		data.chatmessage = escapeHtml(message);
		data.chatimg = ""; // No user avatar img in a row (verified).
		// Text badges: plain strings are read as image URLs by the overlay.
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";
		if (login){ data.username = login; }
		return { data: data };
	}

	function isRowCandidate(node){
		if (!node || !node.querySelector){ return false; }
		try {
			return !!node.querySelector(".c2-body");
		} catch(e){ return false; }
	}

	function processRow(row, shouldPush){
		if (shouldPush === undefined){ shouldPush = true; }
		if (!row || !row.querySelector){ return false; }
		if (!isRowCandidate(row)){ return false; }
		if (row.dataset && row.dataset.ssnDone){ return false; }
		if (row.dataset){ row.dataset.ssnDone = "1"; }
		const parsed = parseRow(row);
		if (!parsed){ return false; }
		if (shouldPush){ pushMessage(parsed.data); }
		return true;
	}

	function processCandidate(node, shouldPush){
		if (!(node instanceof HTMLElement)){ return; }
		if (processRow(node, shouldPush)){ return; }
		if (node.querySelectorAll){
			try {
				const kids = node.querySelectorAll(":scope > *");
				kids.forEach(function(child){
					processRow(child, shouldPush);
				});
			} catch(e){}
		}
	}

	function seedCandidate(node){
		processCandidate(node, false);
	}

	//////////////////////////////
	// Bridge + command handling (same contract as tango.js / xive.js / altstream.js)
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

	// A log clear seen while capture was off stays pending until capture
	// resumes; then the history window restarts so fresh history rows are
	// seeded, not sent.
	function resumeHistoryIfPending(){
		if (isExtensionOn && clearPending){
			clearPending = false;
			historyMode = true;
			historyStart = Date.now();
			lastAddTime = Date.now();
		}
	}

	chrome.runtime.onMessage.addListener(function(request, sender, sendResponse){
		try {
			if (request === "getSource") { sendResponse(CONFIG.SOURCE_TYPE); return; }
			if (request === "focusChat") { sendResponse(focusChatInput()); return; }
			if (request && typeof request === "object" && ("settings" in request || "state" in request)){
				if ("settings" in request){ settings = request.settings || {}; }
				if ("state" in request){
					isExtensionOn = !!request.state;
					resumeHistoryIfPending();
				}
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
		if ("state" in response) { isExtensionOn = !!response.state; resumeHistoryIfPending(); }
	});

	//////////////////////////////
	// MutationObserver bootstrap
	//////////////////////////////
	function findContainer(){
		try {
			const cont = document.querySelector(CONFIG.CONTAINER_SELECTOR);
			if (cont){ return cont; }
		} catch(e){}
		try {
			// Fallback: the only list on the page holding a row.
			const lists = Array.from(document.querySelectorAll('[role="list"], ul, ol'));
			for (const l of lists){
				if (l.querySelector(".c2-body")){ return l; }
			}
		} catch(e){}
		return null;
	}

	function onMutations(mutations){
		mutations.forEach(function(m){
			// Record a cleared log even while capture is off, so rows rendered
			// after capture resumes are seeded, not sent.
			try {
				if (m.type === "childList" && m.removedNodes.length > 0 &&
					chatObserverTarget && chatObserverTarget.childNodes.length === 0){
					historyMode = true;
					historyStart = Date.now();
					lastAddTime = Date.now();
					if (!isExtensionOn){ clearPending = true; }
				}
			} catch(e){}
			m.addedNodes.forEach(function(node){
				if (!(node instanceof HTMLElement)){ return; }
				if (historyMode){
					lastAddTime = Date.now();
					seedCandidate(node);
				} else if (isExtensionOn){
					lastAddTime = Date.now();
					processCandidate(node, true);
				}
			});
		});
	}

	function attachObserver(){
		const target = findContainer();
		if (!target || target === chatObserverTarget){ return; }

		if (chatObserver){ try { chatObserver.disconnect(); } catch(e){} }
		const MO = window.MutationObserver || window.WebKitMutationObserver;
		chatObserver = new MO(onMutations);
		chatObserver.observe(target, { childList: true, subtree: true });
		chatObserverTarget = target;
		historyMode = true;
		historyStart = Date.now();
		lastAddTime = Date.now();

		try { Array.from(target.childNodes).forEach(seedCandidate); } catch(e){}
	}

	setInterval(function(){
		try {
			if (!chatObserverTarget || !chatObserverTarget.isConnected){ attachObserver(); }
			// Do not settle history while capture is off; rows that render
			// when capture resumes must still be seeded.
			if (!isExtensionOn){ return; }
			if (historyMode && (Date.now() - lastAddTime >= 3000 ||
				Date.now() - historyStart >= 20000)){
				historyMode = false;
				console.log("social stream (pogden): history settled, live mode on");
			}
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
