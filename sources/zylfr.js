(function () {
	//////////////////////////////
	// Zylfr — Social Stream Ninja chat adapter (v2.5, Dec 11 2026)
	//
	// Status: TESTED in the standalone app (Dec 11 2026) on a live channel
	// popout; messages were captured as they were sent. Selectors were
	// first verified against the Zylfr chat popout while all channels were
	// offline (Oct 29 2026):
	//   https://zylfr.online/c/<ChannelSlug>?popout=chat
	// Registered in the manifest (Dec 11 2026).
	//
	// EXACT row structure, verified Nov 4 2026 from real rows in the
	// UrLocalGuru channel log (read-only, CDP):
	//   <div class="msg" data-uid="..." data-mid="...">
	//     <span class="pic av" style="background:#...">U
	//       <img src="/api/avatars/<uid>-<hash>.jpg"></span>
	//     (viewer rows wrap the pic in <span class="pic-wrap fr-staff">)
	//     <div class="body">
	//       <time class="ts" datetime="...">Nov 2 12:23 AM</time>
	//       <span class="glv t2" title="Level 11 (earned by watching
	//         streams on Zylfr)" aria-label="level 11">11</span>
	//         ^ PLATFORM level (glv = global level), BEFORE username
	//       <span class="who namecol" style="--c:#E8A33A"
	//         tabindex="0">Sorch</span>  ^ username; name color is
	//         the --c CSS variable, NOT style.color
	//       <span class="lvl clv t1" title="Chat level 2 on this
	//         channel" aria-label="chat level 2">2</span>
	//         ^ CHANNEL level (clv), viewers only — absent on the
	//         broadcaster's own rows, which is why his rows looked
	//         clean while Sorch's did not
	//       <span class="lvl role staff">Staff</span>  ^ role
	//         (broadcaster rows: <span class="lvl role streamer">)
	//       interesting game   ^ message, as a bare TEXT NODE in
	//         .body, after the role span — not wrapped in a span
	//     </div>
	//     <div class="msg-tools"> Reply / Report / Delete buttons
	//       (svg only) — never clicked, never in message text
	//   </div>
	// Field order, as William stated it Nov 4: Profile Icon,
	// TimeStamp, Platform Level, UserName, Channel Level (viewers),
	// role, message.
	// System lines have no username/time/avatar and must be filtered:
	//   "Welcome to the chat. Be kind.", "Chat was cleared."
	//
	// Nov 4 bug (v2.3): Sorch rows captured uncleanly, UrLocalGuru
	// rows clean. Root cause: v2.3's leaf parser only knew two
	// post-username slots — badge-word/★, then message. A Sorch row
	// has TWO numeric/role leaves after the username (channel level
	// "2", then role "Staff"), neither of which matched the badge
	// test ("2" is not a badge word, "Staff" alone was not in
	// BADGE_WORDS), so the first one started the message and both
	// leaked into chatmessage: "2 Staff interesting game". Guru rows
	// have no channel level and role "streamer" IS a badge word, so
	// they parsed clean. v2.4 therefore parses by ROLE (glv / who /
	// clv / role / body text nodes), not by leaf guessing.
	//
	// Transport: NOT verified. The popout shows "Connecting to chat…"
	// then "Chat is reconnecting…" and presence counts update, which is
	// consistent with a persistent chat/presence connection plus a
	// history load, but no websocket/SSE/fetch endpoint was observed.
	// This draft is DOM-only (MutationObserver), same as the Tango
	// adapter's primary path. Do not guess an API endpoint.
	//////////////////////////////
	const CONFIG = {
		SOURCE_TYPE: "zylfr",
		// Interim anchors from the accessibility tree (role + aria-label).
		CHAT_CONTAINER_SELECTOR: 'aside[aria-label="Live chat"]',
		LOG_SELECTOR: '[role="log"][aria-label="Chat messages"]',
		INPUT_SELECTOR: '[role="combobox"][aria-label="Chat message"], textarea, input[type="text"], [contenteditable="true"]',
		SYSTEM_LINES: ["Welcome to the chat. Be kind.", "Chat was cleared."],
		// Badge words seen in the wild, plus the usual mod/VIP set.
		BADGE_WORDS: ["streamer", "mod", "moderator", "vip", "core staffer", "staffer"]
	};

	//////////////////////////////
	// Runtime state
	//////////////////////////////
	let settings = {};
	let isExtensionOn = true;
	let chatObserver = null;
	let chatObserverTarget = null;
	// History mode (v2.2): while true, added nodes are SEEDED, not sent.
	// Starts true on every attach (page load / reconnect), ends when the
	// log has been quiet for 3s, or 20s after attach, whichever is first.
	// This is what actually stops the initial-load spam: Zylfr history
	// arrives as mutations AFTER attach, so seeding only the DOM present
	// at attach time (v2.1) seeded an empty log and the history burst
	// then got pushed as new.
	let historyMode = true;
	let historyStart = Date.now();
	let lastAddTime = Date.now();
	let clearPending = false; // log cleared while capture was off; settle history after resume
	// NOTE (v2.3, same fix as Woupi v1.3): there is deliberately NO
	// content-based dedupe set here. The old seenKeys set keyed on
	// username|time|message treated a legitimate repeat message as a
	// duplicate forever. Repeat messages are normal chat. The only
	// dedupe is per-DOM-row: processRow marks the row data-ssn-done
	// and never processes that node again. A new DOM row is a new
	// message even if its text is identical.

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

	function isSystemLine(text){
		const t = (text || "").trim();
		return CONFIG.SYSTEM_LINES.some(function(s){ return t === s; });
	}

	function looksLikeBadge(text){
		const t = (text || "").trim().toLowerCase().replace(/[^a-z★ ]/g, "");
		if (!t){ return false; }
		if (t.indexOf("★") !== -1){ return true; }
		return CONFIG.BADGE_WORDS.some(function(w){ return t === w || t.indexOf(w) !== -1; });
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
	// Parsing — defensive, because the raw row markup is unverified.
	// Flatten the row to LEAF elements in document order (a wrapper div's
	// full textContent must never be taken as the username — that is how
	// a header wrapper becomes "04:07 PM 1 UrLocalGuru streamer").
	// Classification, in order:
	//   <img> -> avatar (relative srcs made absolute for SSN);
	//   <time> -> timestamp (dedupe only, not forwarded);
	//   pure-numeric leaf ("1", "5") -> level shield, SKIPPED entirely.
	//     It is never the username, never a badge, never message text;
	//   first clickable leaf (<a>, <button>, role=link/button) after
	//     avatar/time -> username. Fallback, if no clickable leaf exists:
	//     first non-numeric, non-badge leaf -> username;
	//   badge-word/★ leaves AFTER the username, before any message leaf
	//     -> badges. Once a non-badge leaf has started the message, the
	//     rest is message text (so a message containing "mod" etc. is
	//     not eaten as a badge).
	// A row with no username or no message text is dropped (this is also
	// what filters the system lines).
	//////////////////////////////
	function isClickableLeaf(node){
		try {
			const tag = (node.tagName || "").toUpperCase();
			if (tag === "A" || tag === "BUTTON"){ return true; }
			const role = (node.getAttribute("role") || "").toLowerCase();
			if (role === "link" || role === "button"){ return true; }
			if (node.getAttribute("href")){ return true; }
			if (node.style && node.style.cursor === "pointer"){ return true; }
		} catch(e){}
		return false;
	}

	function parseRow(row){
		// Exact-role parsing (v2.4). See header for the verified row
		// structure. A row is <div class="msg"> with a <div class="body">.
		// Everything is classified by its role class, in body order:
		//   time.ts -> timestamp (ignored, not forwarded)
		//   span.glv -> platform level -> badge "Level <n>"
		//   span.who -> username; color is the --c CSS variable
		//   span.clv -> channel level -> badge "Chat level <n>"
		//   span.lvl.role -> role -> badge (text as-is: Staff/streamer/...)
		//   anything else after the username (bare text nodes, spans,
		//     links, emotes) -> message text
		// A row with no username or no message text is dropped (this is
		// also what filters the system lines, which have no .body/.who).
		try {
			if (!row || !row.matches){ return null; }
		} catch(e){ return null; }
		const body = row.querySelector ? row.querySelector("div.body") : null;
		if (!body){ return null; }

		let avatar = "";
		try {
			const img = row.querySelector("img");
			if (img){
				let src = img.getAttribute("src") || img.currentSrc || "";
				if (src && src.charAt(0) === "/" && window.location && window.location.origin){
					src = window.location.origin + src;
				}
				avatar = src;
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
					const imgs = node.querySelectorAll ? node.querySelectorAll("img") : [];
					if (imgs.length && !contentimg){
						contentimg = imgs[0].getAttribute("src") || imgs[0].currentSrc || "";
					}
				} catch(e){}
				return;
			}
			if (node.nodeType === 3){
				const t = (node.textContent || "").trim();
				if (!t || isSystemLine(t)){ return; }
				if (!username){ return; }
				msgParts.push(t);
				return;
			}
		});

		const message = msgParts.join(" ").replace(/\s+/g, " ").trim();
		if (!username || !message){ return null; }

		const data = baseData();
		data.chatname = escapeHtml(username);
		data.nameColor = nameColor;
		data.chatmessage = escapeHtml(message);
		data.chatimg = avatar || "";
		// Text badges: plain strings are read as image URLs by the overlay.
		data.chatbadges = badges.map(function(label){ return { type: "text", text: escapeHtml(label), rawText: label }; });
		data.contentimg = contentimg || "";
		if (badges.some(function(b){ return /vip/i.test(b); })){ data.membership = "vip"; }
		if (badges.some(function(b){ return /mod/i.test(b); })){ data.membership = "mod"; }
		if (badges.some(function(b){ return /streamer|broadcaster/i.test(b); })){ data.membership = "broadcaster"; }

		return { data: data };
	}

	function processRow(row, shouldPush){
		if (shouldPush === undefined){ shouldPush = true; }
		if (!row || !row.matches){ return false; }
		if (row.dataset && row.dataset.ssnDone){ return false; }
		if (row.dataset){ row.dataset.ssnDone = "1"; }
		const parsed = parseRow(row);
		if (!parsed){ return false; }
		if (shouldPush){ pushMessage(parsed.data); }
		return true;
	}

	// A "row" is any direct child of the log that is not a system line.
	// Parse the node itself first; only if it does NOT parse as a message
	// do we try its direct children. Parsing both (v1) let a header
	// wrapper and its own children each push a shifted copy of the
	// same message — e.g. the wrapper's username-as-badge variant.
	function processCandidate(node){
		if (!(node instanceof HTMLElement)){ return; }
		if (processRow(node)){ return; }
		if (node.querySelectorAll){
			try {
				node.querySelectorAll(":scope > *").forEach(function(child){
					processRow(child);
				});
			} catch(e){}
		}
	}

	//////////////////////////////
	// Bridge + command handling (same contract as tango.js / razo.js)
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
	function findLog(){
		try {
			const log = document.querySelector(CONFIG.LOG_SELECTOR);
			if (log){ return log; }
		} catch(e){}
		try {
			const aside = document.querySelector(CONFIG.CHAT_CONTAINER_SELECTOR);
			if (aside){
				const log = aside.querySelector('[role="log"]');
				if (log){ return log; }
			}
		} catch(e){}
		return null;
	}

	function onMutations(mutations){
		mutations.forEach(function(m){
			// Log cleared / re-rendered (reconnect, "Chat was cleared"):
			// the next burst is history again, so re-enter history mode.
			// Record the clear even while capture is off, so rows rendered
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
					// History burst: seed, don't send.
					seedCandidate(node);
				} else {
					// A new message may arrive as a direct log child, or as a
					// subtree containing one. Process the node and its children.
					processCandidate(node);
				}
			});
		});
	}

	// Seed, don't send: on attach, every message already in the log is
	// history, not a new message. Parse it, mark it seen + ssnDone, but
	// do NOT push it — otherwise a page load replays the whole log into
	// SSN output as spam (Oct 30 test). Only messages added AFTER the
	// observer is attached go through processCandidate -> pushMessage.
	// Trade-off, accepted: a message that lands in the split second
	// between page load and observer attach is seeded and missed, rather
	// than the entire history being replayed on every load.
	function seedCandidate(node){
		if (!(node instanceof HTMLElement)){ return; }
		if (processRow(node, false)){ return; }
		if (node.querySelectorAll){
			try {
				node.querySelectorAll(":scope > *").forEach(function(child){
					processRow(child, false);
				});
			} catch(e){}
		}
	}

	function attachObserver(){
		const target = findLog();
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
			// End history mode: log quiet for 3s, or 20s max after attach.
			// After this point, added nodes are live messages and get sent.
			if (historyMode && (Date.now() - lastAddTime >= 3000 ||
				Date.now() - historyStart >= 20000)){
				historyMode = false;
				console.log("social stream (zylfr): history settled, live mode on");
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
