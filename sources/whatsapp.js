(function () {
	
	
	var isExtensionOn = true;
function toDataURL(url, callback) {
	  var completed = false;
	  function finish(value) {
		if (completed) return;
		completed = true;
		callback(value);
	  }
	  var xhr = new XMLHttpRequest();
	  xhr.onload = function() {
		  
		var blob = xhr.response;
    
		if (!blob || blob.size > (55 * 1024)) {
		  finish(url); // Image size is larger than 55kb or unavailable.
		  return;
		}

		var reader = new FileReader();
		reader.onload = function() {
		  finish(reader.result);
		};
		reader.onerror = function() { finish(url); };
		reader.onabort = function() { finish(url); };
		reader.readAsDataURL(xhr.response);
	  };
	  xhr.onerror = function() { finish(url); };
	  xhr.onabort = function() { finish(url); };
	  xhr.ontimeout = function() { finish(url); };
	  xhr.open('GET', url);
	  xhr.responseType = 'blob';
	  xhr.send();
	}
	
	function escapeHtml(unsafe){
		try {
			// Capture contract: textonly=true means a literal chatmessage string, not HTML.
			// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
			// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
			// Plain capture returns literal characters for text rendering; HTML mode escapes text for markup construction. Do not HTML-sanitize the plain string.
			if (settings.textonlymode){ // Literal text stays unencoded at capture; escape only when a renderer constructs HTML.
				return unsafe;
			}
			return unsafe
				 .replace(/&/g, "&amp;")
				 .replace(/</g, "&lt;")
				 .replace(/>/g, "&gt;")
				 .replace(/"/g, "&quot;")
				 .replace(/'/g, "&#039;") || "";
		} catch(e){
			return "";
		}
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
				resp += escapeHtml(node.textContent);
			} else if (node.nodeType === 1){
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode){
					if ((node.nodeName == "IMG") && node.src){
						node.src = node.src+"";
					}
					if (node.src.startsWith("data:")){
						resp += escapeHtml(node.alt || node.dataset.plainText || "");
					} else if (node.src.startsWith("http")){
						resp += node.outerHTML;
					}
				} else if (node.alt || node.dataset.plainText){
					resp += node.alt || node.dataset.plainText || "";
				}
			}
		});
		return resp;
	}
	
	var lastName = "";

	function isLikelyQuotedNode(node, root){
		var cursor = node;
		while (cursor && cursor !== root){
			if (cursor.dataset && cursor.dataset.testid){
				var testId = (cursor.dataset.testid + "").toLowerCase();
				if ((testId.indexOf("quoted") !== -1) || (testId.indexOf("reply") !== -1)){
					return true;
				}
			}
			if (cursor.getAttribute){
				var ariaLabel = cursor.getAttribute("aria-label");
				if (ariaLabel){
					ariaLabel = ariaLabel.toLowerCase();
					if ((ariaLabel.indexOf("quoted") !== -1) || (ariaLabel.indexOf("reply") !== -1)){
						return true;
					}
				}
			}
			if (cursor.nodeName === "BLOCKQUOTE"){
				return true;
			}
			cursor = cursor.parentElement;
		}
		return false;
	}

	function extractChatMessageText(ele){
		try {
			var nodes = ele.querySelectorAll(".selectable-text.copyable-text, [data-testid='selectable-text'].copyable-text");
			if (!nodes || !nodes.length){
				return "";
			}

			var parsed = [];
			nodes.forEach((node)=>{
				var text = getAllContentNodes(node);
				if (text && text.trim()){
					parsed.push({
						text,
						quoted: isLikelyQuotedNode(node, ele)
					});
				}
			});

			if (!parsed.length){
				return "";
			}

			var nonQuoted = parsed.filter((entry)=>!entry.quoted);
			if (nonQuoted.length){
				return nonQuoted[nonQuoted.length - 1].text;
			}

			return parsed[parsed.length - 1].text;
		} catch(e){
			return "";
		}
	}
	
	function processMessage(ele, skipProcessing=false){
	  
		//console.log(ele);
		var labels = ele.querySelectorAll("[aria-label]");
		
		if (ele.querySelectorAll('[data-icon="tail-in"]')){
			lastName = "";
		}
		
		var chatmessage = "";
		var chatname = escapeHtml(ele.querySelector("[role=''] [aria-label]")?.textContent) || "";
		var chatimg = "";
		
		if (labels[0] && labels[0].getAttribute("role") && (labels[0].getAttribute("role")=="button")){
			if (labels[1] && labels[0].querySelector("img[src]")){
				chatimg = labels[0].querySelector("img[src]").src;
				if (!chatname){
					chatname = escapeHtml(labels[1].textContent);
				}
			} else if (!chatname){
				chatname = escapeHtml(labels[0].textContent);
			}
			if (chatname){
				lastName = chatname
			}
			// console.log("9");
		} else if (lastName){
			chatname = lastName;
			// console.log("8");
		}

		if (!chatname){
			try{
				chatname = escapeHtml(ele.children[1].children[1].children[0].children[0].textContent);
				if (chatname.split("] ").length>1){
					chatname = chatname.split("] ")[1];
				}
				chatname = chatname.split(":")[0];
				chatname = chatname.trim();
				// console.log("7");
			} catch(e){
				chatname = "";
			}
		}
		
		if (!chatname){
			try{
				
				chatname = escapeHtml(ele.children[1].children[1].children[0].children[1].children[0].dataset.prePlainText);
				if (chatname.split("] ").length>1){
					chatname = chatname.split("] ")[1];
				}
				chatname = chatname.split(":")[0];
				chatname = chatname.trim();
				// console.log("5");
			} catch(e){
				chatname = "";
			}
		}
		
		if (!chatname){
			try{
				chatname = escapeHtml(ele.children[1].children[0].children[1].children[0].dataset.prePlainText);
				if (chatname.split("] ").length>1){
					chatname = chatname.split("] ")[1];
				}
				chatname = chatname.split(":")[0];
				chatname = chatname.trim();
				// console.log("4");
			} catch(e){
				chatname = "";
			}
		}
		if (!chatname){
			try{
				chatname = ele.children[1].children[0].children[0].children[0].dataset.prePlainText
				if (chatname.split("] ").length>1){
					chatname = chatname.split("] ")[1];
				}
				chatname = chatname.split(":")[0];
				chatname = chatname.trim();
				// console.log("3");
			} catch(e){
				chatname = "";
			}
		}
		
		if (!chatname){
			if (ele.querySelector('span[aria-label]')){
				chatname = escapeHtml(ele.querySelector('span[aria-label]').ariaLabel);
				chatname = chatname.split(":")[0];
				if (chatname){
					lastName = chatname;
				} else if (lastName){
					chatname = lastName;
				}
			} else {
				return;
				try{
					chatname = escapeHtml(document.querySelector('#main header [role="button"][data-tab] span').textContent);
				}catch(e){
					return;
				}

			}
			// console.log("1");
		}
		
		if (skipProcessing){
			return;
		}


		try{
			if (!chatname){
				chatname = escapeHtml(ele.children[1].children[1].children[0].children[0].textContent);
				if (chatname.split("] ").length>1){
					chatname = chatname.split("] ")[1];
				}
				chatname = chatname.split(":")[0];
				chatname = chatname.trim();
				// console.log("2");
			}

		} catch(e){
			chatname = "";
		}
		
		chatmessage = extractChatMessageText(ele);
		
		if (!chatmessage){
			
			//	console.error(e);
				return;
			
		}
	
		
		if (!chatmessage){return;}

		
		var data = {};
		data.chatname = chatname;
		data.chatbadges = "";
		data.backgroundColor = "";
		data.textColor = "";
		data.chatmessage = chatmessage;
		data.chatimg = chatimg;
		data.hasDonation = "";
		data.membership = "";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "whatsapp";
		
		
		// console.log(data);
		
		if (data.chatimg){
			toDataURL(data.chatimg, function(dataUrl) {
				data.chatimg = dataUrl;
				try {
					chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(){});
				} catch(e){}
			});
		} else {
			data.chatimg = "";
			try {
				chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(){});
			} catch(e){}
		}
	}

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				if ("getSource" == request){sendResponse("whatsapp");	return;	}
				if ("focusChat" == request){
					try{
						document.querySelector("footer").querySelector("div[contenteditable='true'][role='textbox']").focus();
					} catch(e){
						sendResponse(false);
						return
					}
					sendResponse(true);
					return;
				} 
				if (typeof request === "object"){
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
	
	var settings = {};
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents
	
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if ("settings" in response){
			settings = response.settings;
		}
	});

	function onElementInserted(target, callback) {
		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				if (mutation.addedNodes.length) {
					document.querySelector("#main").querySelectorAll("[data-id]:not([data-set123])").forEach((xx)=>{
						xx.dataset.set123 = true;
						// console.log(xx);
						setTimeout(function(ele){
							callback(ele);
						}, 300, xx); // give it time to load fully
					});
				}
			});
		};
		if (!target){return;}
		var config = { childList: true, subtree: true };
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		var observer = new MutationObserver(onMutationsObserved);
		observer.observe(target, config);
	}

    console.log("Social Stream Ninja inserted");
	
	
	setInterval(function(){
		var ele = document.querySelector("#main");
		if (ele && !ele.started){
			ele.started = true;
			
			setTimeout(function(ele){
				if (ele){
					document.querySelector("#main").querySelectorAll("[data-id]:not([data-set123])").forEach((xx)=>{
						xx.dataset.set123 = true;
						try {
							processMessage(xx, true);
						} catch(e){console.log(e);}
					});
					onElementInserted(ele, function(element){
						try {
							processMessage(element);
						} catch(e){console.log(e);}
					});
				}
			}, 2000, ele);
		}
		
	},1000);


	///////// the following is a loopback webrtc trick to get chrome to not throttle this twitch tab when not visible.
	try {
		var receiveChannelCallback = function(event){
			remoteConnection.datachannel = event.channel;
			remoteConnection.datachannel.onmessage = function(e){};;
			remoteConnection.datachannel.onopen = function(e){};;
			remoteConnection.datachannel.onclose = function(e){};;
			setInterval(function(){
				if (document.hidden){ // only poke ourselves if tab is hidden, to reduce cpu a tiny bit.
					remoteConnection.datachannel.send("KEEPALIVE")
				}
			}, 800);
		}
		var errorHandle = function(e){}
		var localConnection = new RTCPeerConnection();
		var remoteConnection = new RTCPeerConnection();
		localConnection.onicecandidate = (e) => !e.candidate ||	remoteConnection.addIceCandidate(e.candidate).catch(errorHandle);
		remoteConnection.onicecandidate = (e) => !e.candidate || localConnection.addIceCandidate(e.candidate).catch(errorHandle);
		remoteConnection.ondatachannel = receiveChannelCallback;
		localConnection.sendChannel = localConnection.createDataChannel("sendChannel");
		localConnection.sendChannel.onopen = function(e){localConnection.sendChannel.send("CONNECTED");};
		localConnection.sendChannel.onclose =  function(e){};
		localConnection.sendChannel.onmessage = function(e){};
		localConnection.createOffer()
			.then((offer) => localConnection.setLocalDescription(offer))
			.then(() => remoteConnection.setRemoteDescription(localConnection.localDescription))
			.then(() => remoteConnection.createAnswer())
			.then((answer) => remoteConnection.setLocalDescription(answer))
			.then(() =>	{
				localConnection.setRemoteDescription(remoteConnection.localDescription);
				console.log("KEEP ALIVE TRICk ENABLED");
			})
			.catch(errorHandle);
	} catch(e){
		console.log(e);
	}
	
})();
