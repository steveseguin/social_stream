(function () {
	//////////////////////////////
	// S.V.E.R — Social Stream Ninja chat adapter (v2.1, Dec 11 2026)
	//
	// Status: TESTED in the standalone app (Dec 11 2026) on a live channel
	// page; messages were captured as they were sent. The live log adds
	// one row per message and removes none, so the per-row mark is correct
	// here. Registered in the manifest (Dec 11 2026).
	//
	// Selectors verified Dec 9 2026 from the site's own JS bundle
	// (fetched directly, no auth): sver.tv/_next/static/chunks/
	// 1zjfbfny0wf8z.js — the chat page component. The browser
	// a11y-tree inspection the same day matches this structure.
	// Page: https://sver.tv/UrLocalGuru/chat (bare chat page).
	// S.V.E.R is a candidate destination, NOT in the 37-destination
	// inventory.
	//
	// Verified structure (from the bundle):
	// - List: <ol class="chat-messages" role="log" aria-live=...>
	//   inside <section class="chat" aria-label="Chat">.
	// - Normal row: <li> (no class unless tribute/highlight)
	//   containing, in order: quick-mod span
	//   (.chat-quick-mod: delete/timeout/ban buttons, class
	//   .chat-quick, delete labelled "Delete message from
	//   <display_name>"), timestamp <span class="muted">
	//   ("8:14 PM"), author header fragment, message body,
	//   <details class="chat-message-actions"> (REPLY / PIN /
	//   Report link / DELETE — mod controls, NEVER message text).
	//   Bot rows are <li class="chat-bot">, linked-chat rows
	//   <li class="chat-outside">; both also render .chat-body.
	// - Author header fragment, in order: faction icon
	//   (component, renders the /factions/<name>.webp img),
	//   guild badge if any, then the username — either
	//   <button class="chip-button faction-name chat-name"
	//   title="<LOYALTY[level]> in this channel"><strong>
	//   <display_name></strong></button> (signed in) or
	//   <strong class="faction-name chat-name"
	//   data-faction data-style data-supporter>
	//   <display_name></strong> (signed out) — then badges:
	//   <a class="badge tier-badge"> (creator tier),
	//   supporter/founder badges, <span class="badge sub-badge">
	//   (e.g. "3 months" + sr-only " subscriber to <channel>"),
	//   <span class="badge magnet-badge">MAGNet</span>,
	//   <span class="badge">Broadcaster|Moderator|Staff</span>
	//   (role map W in the bundle; "Co-streamer" when the role
	//   is owner but the author is not the channel owner).
	// - Message body: <span class="chat-body"> holding parsed
	//   parts — text, mentions <mark class="chat-mention">,
	//   emotes <img class="chat-emote" src=... width=28>. The
	//   ":" between name and body is a SEPARATOR text node the
	//   row renders OUTSIDE .chat-body, so reading .chat-body
	//   alone never includes it — no stripping needed. A reply
	//   quote renders as a sibling <blockquote class="chat-quote">
	//   before .chat-body, also outside it.
	// - System lines (<p class="chat-system">, Shield mode /
	//   subscriber-only notices) are siblings BEFORE the <ol>,
	//   not rows. "No messages yet." is an <li> inside the <ol>
	//   with no .chat-body, so it is dropped.
	// - NO user avatar img in a row, so chatimg is empty.
	// - Composer: <form class="chat-form">, textbox aria-label
	//   "Message" (no placeholder), Send button. Pinned message
	//   aside: <aside class="chat-pin">.
	// - Transport: websocket with a 4s polling fallback (the
	//   bundle shows connecting/polling states and a 4000ms
	//   interval). DOM-only capture (MutationObserver); no
	//   endpoint guessed.
	//
	// UNVERIFIED — confirm in the app test:
	// - Rows from any user other than UrLocalGuru (all observed
	//   rows are his own). Viewer rows may add badges (tier /
	//   sub / supporter) — all read via .badge, so they land as
	//   badges, never as message text.
	// - Bot rows (li.chat-bot) and linked-chat rows
	//   (li.chat-outside): their name span carries no
	//   .chat-name class, so the adapter falls back to the
	//   delete-button label and otherwise drops the row.
	// - The guild badge element (class unknown) is ignored
	//   unless it carries .badge.
	//////////////////////////////
	const CONFIG = {
		SOURCE_TYPE: "sver",
		CONTAINER_SELECTOR: "ol.chat-messages, ol[role='log'], section[aria-label='Chat'] ol, [aria-label='Chat'] ol",
		INPUT_SELECTOR: 'form.chat-form textarea[aria-label="Message"], textarea[aria-label="Message"], [aria-label="Message"]'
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

	//////////////////////////////
	// Parsing — by class, from the bundle-verified structure.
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

		// Username: .chat-name — a button (signed in) or a strong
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

		// Message: .chat-body text only.
		let message = (bodyEl.textContent || "").trim();
		let contentimg = "";
		try {
			const emotes = bodyEl.querySelectorAll("img.chat-emote");
			if (emotes.length){
				contentimg = emotes[0].getAttribute("src") || emotes[0].currentSrc || "";
				if (!message){
					// Emote-only message: fall back to the alt text.
					message = (emotes[0].getAttribute("alt") || "").trim();
				}
			}
		} catch(e){}
		if (!message){ return null; }

		const data = baseData();
		data.chatname = escapeHtml(username);
		data.nameColor = nameColor;
		data.chatmessage = escapeHtml(message);
		data.chatimg = ""; // No user avatar img in a row (verified).
		// Text badges: plain strings are read as image URLs by the overlay.
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";
		if (badges.some(function(b){ return /broadcaster/i.test(b); })){ data.membership = "broadcaster"; }
		if (badges.some(function(b){ return /moderator/i.test(b); })){ data.membership = "mod"; }
		return { data: data };
	}

	function isRowCandidate(node){
		if (!node || !node.querySelector){ return false; }
		try {
			return !!node.querySelector(".chat-body");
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
			// Fallback: the only <ol> on the page holding a row.
			const lists = Array.from(document.querySelectorAll("ol"));
			for (const l of lists){
				if (l.querySelector(".chat-body")){ return l; }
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
			if (!isExtensionOn){ return; }
			m.addedNodes.forEach(function(node){
				if (!(node instanceof HTMLElement)){ return; }
				lastAddTime = Date.now();
				if (historyMode){
					seedCandidate(node);
				} else {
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
				console.log("social stream (sver): history settled, live mode on");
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
