(function () {
	if (window.__SSN_RETAKE_ACTIVE__) return;
	window.__SSN_RETAKE_ACTIVE__ = true;

	const cabal = location.hostname === "cabal.live";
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
				return settings.textonlymode ? element.textContent : (escapeHtml(element.textContent) || "");
			} else {
				return "";
			}
		}
		
		element.childNodes.forEach(node=>{
			if (node.childNodes.length){
				resp += getAllContentNodes(node)
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)){
				resp += (settings.textonlymode ? node.textContent : escapeHtml(node.textContent))+" ";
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
		// Preserve viewer-typed entity strings in literal text mode.
		return (settings.textonlymode ? resp : resp.replaceAll("&nbsp;"," ")).replaceAll("  "," ");
	}
	
	var settings = {};
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents
	
	
	var dataIndex = -5;
	
	var channelName = "";
	
	function processMessage(ele){
		//console.log(ele);
		if (!ele || !ele.isConnected){
		//	console.log("no connected");
			return;
		}
		
		if (ele.skip){
			return;
		}

		
		var chatimg = ""

		try {
			chatimg = ele.querySelector(".rounded-full img[src]").src;
		} catch(e){
			//console.error(e);
		}
		
		var name="";
		try {
			name = escapeHtml(ele.querySelector("p.text-xs.font-bold").textContent);
		} catch(e){
		//	console.error(e);
			return;
		}
		
		var namecolor="";
		try {
			//namecolor = ele.querySelector(".css-1jxf684").style.color;
		} catch(e){
		}
		
		var badges=[];
		/* try {
			ele.querySelectorAll("img[class^='ChatBadge_image_'][src]").forEach(badge=>{
				badges.push(badge.src);
			});
		} catch(e){
		} */
		var hasDonation = '';
		
		var msg="";
		
		
			
			
		try {
			msg = getAllContentNodes(ele.querySelector("p.break-words")).trim();
		} catch(e){
			
		}
		
		if (!msg){
			try {
				msg = getAllContentNodes(ele.querySelector("a p.text-xs.font-semibold")).trim();
				if (msg.startsWith("Tipped")){
					hasDonation = msg.split(" ")[1] + " " + msg.split(" ")[2];
				}
			} catch(e){
			//	console.error(e);
			}
		}
		
		if (!msg || !name){
			//console.log("no name", msg, name);
			return;
		}
		
		ele.skip = true;
		
		var data = {};
		data.chatname = name;
		data.chatbadges = badges;
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = namecolor;
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = hasDonation;
		data.membership = "";
		data.contentimg = "";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "retake";
		
		//console.log(data);
		pushMessage(data);
	}

	function sendToApp(request, callback){
		try{
			chrome.runtime.sendMessage(chrome.runtime.id, request, callback || function(){});
		} catch(e){
		}
	}
	function pushMessage(data, callback){
		sendToApp({ message: data }, callback);
	}
	var isExtensionOn = true;
	
	function checkViewers(){
		if (isExtensionOn && (settings.showviewercount || settings.hypemode)){
			try {
				let viewerSpan = document.querySelector("svg > path[d='M15 12a3 3 0 11-6 0 3 3 0 016 0z']").parentNode.nextElementSibling;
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
									type: 'retake',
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


	// Cabal displays Twitch chat in its own panel. Other columns also contain
	// scrolling lists, user names and buttons, including trading controls.
	function cabalPanel(){
		const toggle = document.querySelector('button[aria-label="Minimise chat"], button[aria-label="Open chat"]');
		return toggle && toggle.parentElement.nextElementSibling;
	}

	function chatInput(){
		let input;
		if (cabal){
			const panel = cabalPanel();
			const send = panel && panel.querySelector('form button[type="submit"][aria-label="Send"]');
			input = send && send.form && send.form.querySelector('input[placeholder^="Chat as "]');
		} else {
			input = document.querySelector('.comments-section textarea, .comments-section input[type="text"]');
		}
		if (!input || input.disabled || input.readOnly || input.getAttribute("aria-disabled") === "true" ||
			!input.getClientRects().length){ return null; }
		return input;
	}

	function watchCabal(){
		const seen = new WeakMap();
		let log;
		// Cabal keys each row by Twitch ID but does not expose that ID in the DOM.
		// Use the exact SSN receipt even if a removal beats the response.
		function removeMessage(receipt){
			receipt.removed = true;
			if (receipt.id && isExtensionOn && receipt.path === location.pathname){
				sendToApp({ delete: { type: "retake", id: receipt.id } });
			}
		}
		function readRow(row){
			if (!row || row.parentElement !== log || seen.has(row)){ return; }
			const author = row.querySelector(":scope > span.text-body-bold");
			const body = row.querySelector(":scope > span.text-dark-white");
			if (!author || !body){ return; }
			const name = author.textContent.trim();
			let message = "";
			body.childNodes.forEach(function(node){
				message += node.nodeName === "IMG" ? node.alt : node.textContent;
			});
			message = message.trim();
			if (!name || !message){ return; }
			if (!isExtensionOn){ seen.set(row, null); return; }
			const receipt = { path: location.pathname };
			seen.set(row, receipt);
			const badges = [];
			row.querySelectorAll(":scope > span.uppercase").forEach(function(badge){
				const text = badge.textContent.trim();
				if (text){ badges.push({ type: "text", text: escapeHtml(text), rawText: text }); }
			});
			pushMessage({
				type: "retake", chatname: name, nameColor: author.style.color || "",
				chatmessage: settings.textonlymode ? message : escapeHtml(message),
				textonly: !!settings.textonlymode, chatbadges: badges, chatimg: "",
				backgroundColor: "", textColor: "", hasDonation: "", membership: "", contentimg: ""
			}, function(response){
				if (!response || !response.id){ return; }
				receipt.id = response.id;
				if (receipt.removed){ removeMessage(receipt); }
			});
		}
		function findLog(){
			const panel = cabalPanel();
			log = panel && panel.querySelector(".h-full.overflow-y-auto.py-1");
			if (log){ Array.from(log.children).forEach(function(row){ seen.set(row, null); }); }
		}
		// A connection status line sits outside the site's 250-entry history.
		function isStatus(node){
			return node && node.nodeType === 1 && node.matches(".py-1.text-medium-gray");
		}
		findLog();
		// The log is mounted after navigation. Track each row, including two
		// identical messages from one sender, and retry partially rendered rows.
		const changes = new MutationObserver(function(records){
			if (!log || !log.isConnected){ findLog(); return; }
			const removed = [];
			let appended = false;
			records.forEach(function(record){
				if (record.target === log){
					record.addedNodes.forEach(function(node){
						if (node.nodeType === 1 && !isStatus(node)){ appended = true; readRow(node); }
					});
					record.removedNodes.forEach(function(node){
						if (node.nodeType === 1 && !node.isConnected && !isStatus(node)){
							removed.push({ row: node, previous: record.previousSibling });
						}
					});
				} else if (log.contains(record.target)){
					let row = record.target;
					while (row.parentNode !== log){ row = row.parentNode; }
					readRow(row);
				}
			});
			if (!isExtensionOn || !removed.length){ return; }
			// Only the leading rows can be trimmed at Cabal's 250-entry limit.
			// A moderator can remove another message in the same render.
			const count = log.childElementCount - (isStatus(log.firstElementChild) ? 1 : 0);
			const trimming = appended && count + removed.length > 250;
			removed.forEach(function(entry){
				if (trimming && (!entry.previous || !entry.previous.isConnected || isStatus(entry.previous))){ return; }
				const receipt = seen.get(entry.row);
				if (!receipt || receipt.removed){ return; }
				removeMessage(receipt);
			});
		});
		changes.observe(document, { childList: true, subtree: true, characterData: true });
	}
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response={}){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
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
				
				if ("getSource" == request){ sendResponse(chatInput() ? "retake" : false); return; }
				if ("focusChat" == request){
					const input = chatInput();
					if (input){ input.focus(); }
					sendResponse(!!input && document.activeElement === input);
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

	if (cabal){
		watchCabal();
		return;
	}

	var lastURL =  "";
	var observer = null;
	var observerTarget = null;
	
	
	function onElementInserted(target) {
		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				if (mutation.addedNodes.length) {
					console.log(mutation.addedNodes);
					for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
						try {
							const addedNode = mutation.addedNodes[i];
							if (addedNode.nodeType !== 1) continue; // Only process element nodes

							if (addedNode.skip){continue;}

							setTimeout(()=>{
									processMessage(addedNode);
							},300);

						} catch(e){
							console.error("Error processing added node:", e);
						}
					}
				}
			});
		};
		
		var config = { childList: true, subtree: true };
		if (!target){return;}
		if (observer && observerTarget === target && target.isConnected) {
			return;
		}
		if (observer){
			try {
				observer.disconnect();
			} catch(e){}
		}
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		
		observer = new MutationObserver(onMutationsObserved);
		observer.observe(target, config);
		observerTarget = target;
	}
	
	console.log("Social Stream Ninja injected");


	function startCheck(){
		if (cabal){ return; }
		if (isExtensionOn && checking){return;}

		clearInterval(checking);
		checking = false;
		if (!isExtensionOn){
			return;
		}
		checking = setInterval(function(){
			try {
				var container = document.querySelector(".comments-section");
				if (container && (!container.marked || !observer || observerTarget !== container || !container.isConnected)){
					container.marked=true;

					console.log("CONNECTED");

					onElementInserted(container);
				}
				// checkViewers();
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
