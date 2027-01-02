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
		
		if (!element || (element.nodeType === 1 && element.getAttribute("aria-hidden") === "true")){return resp;}
		
		if (!element.childNodes || !element.childNodes.length){
			if (element.textContent){
				return settings.textonlymode ? element.textContent : escapeHtml(element.textContent);
			} else {
				return "";
			}
		}
		
		element.childNodes.forEach(node=>{
			if (node.nodeType === 1 && node.getAttribute("aria-hidden") === "true"){
				return;
			} else if (node.childNodes.length){
				resp += getAllContentNodes(node)
			} else if (node.nodeType === 3 && node.textContent){
				resp += settings.textonlymode ? node.textContent : escapeHtml(node.textContent);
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
	
	
	var dataIndex = -5;
	
	var channelName = "";
	
	function processMessage(ele){
		//console.log(ele);
		if (!ele || !ele.isConnected){
		//	console.log("no connected");
			return;
		}
		
		var messageId = ele.getAttribute("data-message-id");
		if (!messageId || seenMessages.has(messageId)){
			return;
		}

		
		var chatimg = ""

		try {
			chatimg = ele.querySelector("img[src].rounded-full.object-cover");
			if (chatimg){
				chatimg.src = chatimg.src+"";
				chatimg = chatimg.src;
			}
		} catch(e){
			//console.error(e);
		}
		
		var name="";
		var namecolor="";
		try {
			var author = ele.querySelector('a[href^="/profile/"].font-semibold, a.font-semibold.text-xs');
			name = author.textContent.trim();
			namecolor = author.style.color;
		} catch(e){
		//	console.error(e);
		}
		
		if (!name && ele.querySelector("div.justify-end")){
			name = "User";
			namecolor = "#FF3535";
			chatimg = "https://pump.fun/livestreams/pepe-placeholder.png?img-width=70&img-dpr=2";
			
			if (settings && settings.hostnamesext && settings.hostnamesext.textsetting){
				name = settings.hostnamesext.textsetting.split(",")[0].trim();
			}
			if (settings && settings.mynameext && settings.mynameext.textparam1){
				name = settings.mynameext.textparam1.split(",")[0].trim();
			}
		}
		
		if (!name){return;}
		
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
			msg = getAllContentNodes(ele.querySelector("span.break-words.text-text-primary, p.break-words")).trim();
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
		
		seenMessages.add(messageId);
		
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
		data.type = "pumpfun";
		
		//console.log(data);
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
									type: 'pumpfun',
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
				
				if ("getSource" == request){sendResponse("pumpfun");	return;	}
				if ("focusChat" == request){
					document.querySelector('input[type="text"][placeholder]').focus();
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
	

	console.log("Social Stream Ninja injected");

	var firstRun = 0;
	var seenMessages = new Set();
	function startCheck(){
		if (isExtensionOn && checking){return;}

		clearInterval(checking);
		checking = false;
		if (!isExtensionOn){
			return;
		}
		
		checking = setInterval(function(){
			try {
				var channel = location.pathname.match(/^\/(?:coin|livechat)\/([^/]+)/);
				channel = channel ? channel[1] : location.pathname;
				if (channel !== channelName){
					channelName = channel;
					seenMessages.clear();
					firstRun = 0;
				}
				document.querySelectorAll("[data-message-id]").forEach(msg=>{
					
					if (firstRun>4){
						processMessage(msg);
					} else {
						seenMessages.add(msg.getAttribute("data-message-id"));
					}
				});
				
				
				firstRun += 1;
				
				// checkViewers();
			} catch(e){}
		},500);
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
