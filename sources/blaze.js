(function () {
	 
	 
	var checking = false;
	
	function toDataURL(url, callback) {
	  var xhr = new XMLHttpRequest();
	  xhr.onload = function() {
		  
		var blob = xhr.response;
    
		if (blob.size > (55 * 1024)) {
		  callback(url); // Image size is larger than 25kb.
		  return;
		}

		var reader = new FileReader();
		
		
		reader.onloadend = function() {
		  callback(reader.result);
		}
		reader.readAsDataURL(xhr.response);
	  };
	  xhr.open('GET', url);
	  xhr.responseType = 'blob';
	  xhr.send();
	}

	function escapeHtml(unsafe){ // when goofs be trying to hack me
		return unsafe
			 .replace(/&/g, "&amp;")
			 .replace(/</g, "&lt;")
			 .replace(/>/g, "&gt;")
			 .replace(/"/g, "&quot;")
			 .replace(/'/g, "&#039;") || "";
	}

	function getAllContentNodes(element) { // takes an element.
		var resp = "";
		
		if (!element){return resp;}
		
		if (!element.childNodes || !element.childNodes.length){
			if (element.textContent){
				return escapeHtml(element.textContent) || "";
			} else {
				return "";
			}
		}
		
		element.childNodes.forEach(node=>{
			if (node.childNodes.length){
				resp += getAllContentNodes(node)
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)){
				resp += escapeHtml(node.textContent)+" ";
			} else if (node.nodeType === 1){
				// Capture contract: textonly=true means a literal chatmessage string, not HTML.
				// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
				// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode){
					if ((node.nodeName == "IMG") && node.src){
						node.src = node.src+"";
					}
					resp += node.outerHTML;
				}
			}
		});
		return resp;
	}
	
	var settings = {};
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents
	
	
	function getMessageIndex(ele) {
		if (!ele || !ele.dataset) {
			return NaN;
		}
		var rawIndex = ele.dataset.itemIndex || ele.dataset.index;
		if (typeof rawIndex === "undefined") {
			return NaN;
		}
		var parsed = parseInt(rawIndex, 10);
		return Number.isFinite(parsed) ? parsed : NaN;
	}
	
	var channelName = "";

	// Virtuoso destroys off-screen rows and recreates them on scroll-back, so
	// per-node markers alone re-emit history; this cross-node memory is the real
	// dedupe guard. Signatures include the row index, so identical repeat
	// messages (new index) still emit.
	var emittedSignatures = new Map();
	var EMITTED_SIGNATURE_LIMIT = 2000;
	var initialChatSyncComplete = false;
	var initialChatSyncTimer = null;
	var INITIAL_CHAT_SETTLE_MS = 400;
	var MAX_INITIAL_CHAT_SETTLE_MS = 2000;
	var initialChatSyncStartedAt = null;
	var initialChatRowsPresentAtAttach = false;
	var initialChatLoneRowMayBeLive = false;
	var hasObservedChatContainer = false;
	var sawMissingChatBeforeFirstContainer = false;

	function rememberSignature(signature) {
		emittedSignatures.set(signature, Date.now());
		if (emittedSignatures.size > EMITTED_SIGNATURE_LIMIT) {
			var excess = emittedSignatures.size - EMITTED_SIGNATURE_LIMIT;
			var keys = emittedSignatures.keys();
			for (var i = 0; i < excess; i++) {
				emittedSignatures.delete(keys.next().value);
			}
		}
	}

	function getNameElement(ele) {
		var nameElement = ele.querySelector("button[title='User actions'] span.truncate");
		if (nameElement) {
			return nameElement;
		}

		var actionButtons = ele.querySelectorAll("button[title='User actions']");
		for (var i = 0; i < actionButtons.length; i++) {
			if (actionButtons[i].textContent.trim()) {
				return actionButtons[i];
			}
		}

		return ele.querySelector("button[title].truncate.text-sm.font-semibold.text-white");
	}

	function getMessageName(ele) {
		var nameElement = getNameElement(ele);
		var name = nameElement ? nameElement.textContent.trim().replace(/:\s*$/, "") : "";
		if (name) {
			return name;
		}

		var avatarButton = ele.querySelector("button[aria-label$=' avatar']");
		if (avatarButton) {
			return avatarButton.getAttribute("aria-label").replace(/\s+avatar$/, "").trim();
		}
		return "";
	}

	function getMessageBodyElement(ele) {
		return ele.querySelector(".text-text.pl-1.font-normal, span.block.min-w-0.break-words");
	}

	function clearStartupBacklog(ele) {
		delete ele.dataset.ssnBlazeStartupBacklog;
		delete ele.dataset.ssnBlazeStartupIndex;
	}
	
	function processMessage(ele, seedOnly){
		//console.log(ele);
		if (!ele || !ele.isConnected){
		//	console.log("no connected");
			return;
		}
		
		if (ele.dataset.knownSize){
			if (!parseInt(ele.dataset.knownSize)){
		//		console.log("no knownSize");
				return;
			}
		}

		var startupBacklog = ele.dataset.ssnBlazeStartupBacklog === "true";
		if (startupBacklog && ele.dataset.ssnBlazeStartupIndex !== String(getMessageIndex(ele))) {
			clearStartupBacklog(ele);
			startupBacklog = false;
		}
		
		var chatimg = ""

		try {
			chatimg = ele.querySelector("button[aria-label$=' avatar'] img[src], img[src^='https://cdn.blaze.stream/uploads/avatar/']").src;
		} catch(e){
		}
		
		var name="";
		try {
			name = escapeHtml(getMessageName(ele));
		} catch(e){
		}
		
		var namecolor="";
		try {
			var nameElement = getNameElement(ele);
			namecolor = getComputedStyle(nameElement.closest("button") || nameElement).color;
		} catch(e){
		}
		
		var badges=[];
		var isBot = false;
		var isMod = false;
		var isVip = false;
		try {
			var nameSpan = getNameElement(ele);
			var badgeScope = (nameSpan && nameSpan.closest("span.inline-flex")) || ele;
			badgeScope.querySelectorAll("button[aria-label]").forEach(function(btn){
				var label = (btn.getAttribute("aria-label") || "").trim();
				if (!label || / avatar$/i.test(label)) { return; }
				if (/^Open user actions/i.test(label)) {
					if (/\(Bot\)/i.test(label)) { isBot = true; }
					return;
				}
				if (/^Moderator$/i.test(label)) { isMod = true; }
				else if (/^VIP$/i.test(label)) { isVip = true; }
				var badgeImg = btn.querySelector("img[src]");
				if (badgeImg) {
					badges.push(badgeImg.src);
					return;
				}
				var badgeSvg = btn.querySelector("svg");
				if (badgeSvg) {
					badges.push({ html: badgeSvg.outerHTML, type: "svg" });
				}
			});
		} catch(e){
		}

		var msg="";
		try {
			msg = getAllContentNodes(getMessageBodyElement(ele)).trim();
		} catch(e){
		}
		
		var dono="";
		try {
			dono = getAllContentNodes(ele.querySelector("div.flex.flex-none.items-center.gap-2>span.rounded-full")).trim();
		} catch(e){
		}
		
		
		
		if (!msg || !name){
	//		console.log("no name");
			return;
		}

		var messageIndex = getMessageIndex(ele);
		var signature = String(messageIndex) + "|" + name + "|" + msg + "|" + dono;
		if (ele.dataset.ssnBlazeMessageSignature === signature) {
			if (seedOnly || startupBacklog) {
				clearStartupBacklog(ele);
			}
			return;
		}
		ele.dataset.ssnBlazeMessageSignature = signature;
		if (emittedSignatures.has(signature)) {
			if (seedOnly || startupBacklog) {
				clearStartupBacklog(ele);
			}
			return;
		}
		rememberSignature(signature);
		if (seedOnly || startupBacklog) {
			clearStartupBacklog(ele);
			return;
		}
		
		var data = {};
		data.chatname = name;
		data.chatbadges = badges;
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = namecolor;
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = dono;
		data.membership = "";
		data.contentimg = "";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "blaze";
		if (isMod) { data.mod = true; }
		if (isVip) { data.vip = true; }
		if (isBot) { data.bot = true; }
		
		
		pushMessage(data);
	}

	function pushMessage(data){
		try{
			chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(e){});
		} catch(e){
		}
	}
	var isExtensionOn = true;
	
	function checkViewers(){
		if (isExtensionOn && (settings.showviewercount || settings.hypemode)){
			try {
				let viewerSpan = document.querySelector("svg > path[d^='M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0']").parentNode.nextSibling;
				if (viewerSpan && viewerSpan.textContent){
					let views = viewerSpan.textContent.toUpperCase();
					let multiplier = 1;
					if (views.includes("K")){
						multiplier = 1000;
						views = views.replace("K","");
					} else if (views.includes("M")){
						multiplier = 1000000;
						views = views.replace("M","");
					}
					views = views.split(" ")[0];
					if (views == parseFloat(views)){
						views = parseFloat(views) * multiplier;
						chrome.runtime.sendMessage(
							chrome.runtime.id,
							({message:{
									type: 'blaze',
									event: 'viewer_update',
									meta: views
								}
							}),
							function (e) {}
						);
					}
				}
			} catch (e) {
			}
		}
	}


	// OnlineViewers_root_orkvv
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if ("settings" in response){
			settings = response.settings;
		}
		if ("state" in response){
			isExtensionOn = response.state;
		}
		if (!checking){
			startCheck();
		}
	});

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				
				if (!checking){
					startCheck();
				}
				
				if ("getSource" == request){sendResponse("blaze");	return;	}
				if ("focusChat" == request){ // if (prev.querySelector('[id^="message-username-"]')){ //slateTextArea-
					document.querySelector('div[contenteditable="true"][data-placeholder].editable').focus();
					sendResponse(true);
					return;
				}
				if (typeof request === "object"){
					if ("state" in request) {
						isExtensionOn = request.state;
						
						if (!checking){
							startCheck();
						}
					
					}
					
					if ("settings" in request){
						settings = request.settings;
						sendResponse(true);
						return;
					}
				}
				
				
			} catch(e){}
			sendResponse(false);
		}
	);

	var lastURL =  "";
	var observer = null;
	var observerTarget = null;
	var autoScrollTimer = null;

	function keepBlazeChatAtBottom(target) {
		if (!window.ninjafy || !isExtensionOn || !target || !target.isConnected) {
			return;
		}
		var scroller = target.closest(".simplebar-content-wrapper");
		if (!scroller || !scroller.clientHeight) {
			return;
		}
		if (!scroller.ssnBlazeAutoScroll) {
			var state = { paused: false };
			scroller.ssnBlazeAutoScroll = state;
			scroller.addEventListener("wheel", function(event) {
				if (event.deltaY < 0) { state.paused = true; }
			}, { passive: true });
			scroller.addEventListener("touchmove", function() {
				state.paused = true;
			}, { passive: true });
			scroller.addEventListener("keydown", function(event) {
				if (event.key === "ArrowUp" || event.key === "PageUp" || event.key === "Home") {
					state.paused = true;
				}
			});
			var scrollArea = scroller.closest("[data-simplebar]") || scroller;
			scrollArea.addEventListener("pointerdown", function(event) {
				if (event.target === scroller || (event.target.closest && event.target.closest(".simplebar-track"))) {
					state.paused = true;
				}
			});
			scroller.addEventListener("scroll", function() {
				if (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 1) {
					state.paused = false;
				}
			});
		}
		// Hidden SSApp windows can leave Blaze's smooth scrolling short of the
		// bottom, which pauses its virtual chat list. Follow unless the user
		// deliberately scrolled back; reaching the bottom resumes following.
		if (!scroller.ssnBlazeAutoScroll.paused && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 1) {
			scroller.scrollTop = scroller.scrollHeight;
		}
	}

	function scheduleInitialChatSync(target) {
		if (initialChatSyncComplete || !target || !target.isConnected) {
			return;
		}
		keepBlazeChatAtBottom(target);
		if (initialChatSyncTimer) {
			clearTimeout(initialChatSyncTimer);
		}
		// Keep the history debounce, but do not let continuous row/layout updates
		// postpone capture forever. Start the limit only once chat content exists.
		var now = Date.now();
		if (initialChatSyncStartedAt === null && getMessageBodyElement(target) && getMessageName(target)) {
			initialChatSyncStartedAt = now;
		}
		var settleDelay = INITIAL_CHAT_SETTLE_MS;
		if (initialChatSyncStartedAt !== null) {
			settleDelay = Math.min(settleDelay, Math.max(0, MAX_INITIAL_CHAT_SETTLE_MS - (now - initialChatSyncStartedAt)));
		}
		initialChatSyncTimer = setTimeout(function() {
			initialChatSyncTimer = null;
			if (initialChatSyncComplete || observerTarget !== target || !target.isConnected) {
				return;
			}

			var rows = Array.prototype.slice.call(target.querySelectorAll("[data-item-index],[data-index]"));
			var messageRows = rows.filter(function(row) {
				return !!getMessageName(row) && !!getMessageBodyElement(row);
			});
			if (!messageRows.length) {
				initialChatSyncStartedAt = null;
				return;
			}

			// Blaze loads history as a group (or with an already-advanced index).
			// A lone index-zero row is live only when the page was already observed
			// without a chat container; otherwise it may be existing history.
			var firstIndex = getMessageIndex(messageRows[0]);
			var isInitialBacklog =
				(initialChatRowsPresentAtAttach && !initialChatLoneRowMayBeLive) ||
				rows.length > 1 ||
				(!isNaN(firstIndex) && firstIndex > 0);
			initialChatSyncComplete = true;

			rows.forEach(function(row) {
				if (isInitialBacklog) {
					row.dataset.ssnBlazeStartupBacklog = "true";
					row.dataset.ssnBlazeStartupIndex = String(getMessageIndex(row));
				}
				processMessage(row, isInitialBacklog);
			});
		}, settleDelay);
	}
	
	
	function onElementInserted(target, allowLoneExistingRow) {
		var scheduleProcess = function(node) {
			try {
				if (!node || node.nodeType !== 1) {
					return;
				}
				var item = node.matches && node.matches("[data-item-index],[data-index]") ? node :
					(node.closest ? node.closest("[data-item-index],[data-index]") : null);
				if (item) {
					setTimeout(function() {
						processMessage(item);
					}, 200);
				}
				if (node.querySelectorAll) {
					node.querySelectorAll("[data-item-index],[data-index]").forEach(function(item) {
						setTimeout(function() {
							processMessage(item);
						}, 200);
					});
				}
			} catch (e) {
				console.error("Error scheduling blaze node:", e);
			}
		};

		var onMutationsObserved = function(mutations) {
			if (!initialChatSyncComplete) {
				scheduleInitialChatSync(target);
				return;
			}
			mutations.forEach(function(mutation) {
				if (mutation.type === "attributes" || mutation.type === "characterData") {
					scheduleProcess(mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement);
					return;
				}
				scheduleProcess(mutation.target);
				if (mutation.addedNodes.length) {
					//console.log(mutation.addedNodes);
					for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
						try {
							const addedNode = mutation.addedNodes[i];
							scheduleProcess(addedNode);

						} catch(e){
							console.error("Error processing added node:", e);
						}
					}
				}
			});
		};
		
		var config = {
			childList: true,
			subtree: true,
			characterData: true,
			attributes: true,
			attributeFilter: ["data-index", "data-item-index", "data-known-size"]
		};
		if (!target){return;}
		if (observer && observerTarget === target && target.isConnected) {
			return;
		}
		if (observer){
			try {
				observer.disconnect();
			} catch(e){}
		}
		if (initialChatSyncTimer) {
			clearTimeout(initialChatSyncTimer);
			initialChatSyncTimer = null;
		}
		initialChatSyncComplete = false;
		initialChatSyncStartedAt = null;
		initialChatRowsPresentAtAttach = !!target.querySelector("[data-item-index],[data-index]");
		initialChatLoneRowMayBeLive = !!allowLoneExistingRow;
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		
		observer = new MutationObserver(onMutationsObserved);
		observer.observe(target, config);
		observerTarget = target;
		if (window.ninjafy && !autoScrollTimer) {
			autoScrollTimer = setInterval(function() {
				keepBlazeChatAtBottom(observerTarget);
			}, 250);
		}
		scheduleInitialChatSync(target);
	}
	
	console.log("Social Stream Ninja injected");


	function startCheck(){
		if (isExtensionOn && checking){return;}

		clearInterval(checking);
		checking = false;
		if (!isExtensionOn){
			return;
		}
		checking = setInterval(function(){
			try {
				var container = document.querySelector("[data-testid='virtuoso-item-list']");
				if (!container && !hasObservedChatContainer) {
					sawMissingChatBeforeFirstContainer = true;
				}
				if (container && (!container.marked || !observer || observerTarget !== container || !container.isConnected)){
					container.marked=true;

					console.log("CONNECTED chat detected");

					onElementInserted(
						container,
						!hasObservedChatContainer && sawMissingChatBeforeFirstContainer
					);
					hasObservedChatContainer = true;
				}
				checkViewers();
			} catch(e){}
		},2000);
	}
	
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
