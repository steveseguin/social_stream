(function () {
	 
	
	var isExtensionOn = true;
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

	function formatChatMessageText(unsafe){
		// Capture contract: textonly=true means a literal chatmessage string, not HTML.
		// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
		// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
		// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
		return settings.textonlymode ? (unsafe || "") : escapeHtml(unsafe);
	}

	function getAllContentNodes(element) { // takes an element.
		var resp = "";
		
		if (!element){return resp;}
		
		if (!element.childNodes || !element.childNodes.length){
			if (element.textContent){
				return formatChatMessageText(element.textContent) || "";
			} else {
				return "";
			}
		}
		
		
		
		element.childNodes.forEach(node=>{
			if (node.childNodes.length){
				resp += getAllContentNodes(node)
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)){
				resp += formatChatMessageText(node.textContent)+" ";
			} else if (node.nodeType === 1){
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
	
	function rankToColor(rank, maxRank = 400) {
	  // Start and end colors in RGB
	  const startColor = { r: 197, g: 204, b: 218 }; // #4F6692
	  const midColor = { r: 100, g: 115, b: 225 };    // #2026B0
	  const endColor = { r: 81, g: 85, b: 255 };      // #0000FF

	  // Determine color stops based on rank
	  const midRank = parseInt(maxRank/2);
	  let colorStop;
	  

	  if (rank <= midRank) {
		// Calculate how far the rank is between 1 and midRank
		const ratio = (rank - 1) / (midRank - 1);
		colorStop = {
		  r: startColor.r + ratio * (midColor.r - startColor.r),
		  g: startColor.g + ratio * (midColor.g - startColor.g),
		  b: startColor.b + ratio * (midColor.b - startColor.b),
		};
	  } else {
		// Calculate how far the rank is between midRank and maxRank
		const ratio = (rank - midRank) / (maxRank - midRank);
		colorStop = {
		  r: midColor.r + ratio * (endColor.r - midColor.r),
		  g: midColor.g + ratio * (endColor.g - midColor.g),
		  b: midColor.b + ratio * (endColor.b - midColor.b),
		};
	  }

	  // Convert the RGB color stop to a hex color code
	  const hexColor = `#${Math.round(colorStop.r).toString(16).padStart(2, '0')}` +
					   `${Math.round(colorStop.g).toString(16).padStart(2, '0')}` +
					   `${Math.round(colorStop.b).toString(16).padStart(2, '0')}`;
	  return hexColor;
	}
	var lut = [];
	for (var i =1;i<=400;i++){
		lut.push(rankToColor(i,400));
	}
	
	var eventTypes = [
		"is watching",
		"I became a fan!",
		"invited \\d+ fans to this broadcast."
	];
	
	function matchesEventType(msg) {
		return eventTypes.some(eventType => {
			// Create a RegExp object from the string, treating it as a regular expression
			const pattern = new RegExp("^" + eventType + "$");
			return pattern.test(msg);
		});
	}

	function processMessage(ele){
		
		//console.log(ele);

		var chatimg = ""

		try {
			chatimg = ele.querySelector("img.avatar[src]").src;
		} catch(e){
		}
		
		var name="";
		try {
			name = escapeHtml(ele.querySelector(".name-and-time-container h3").textContent.trim());
		} catch(e){
		}

		var msg="";
		try {
			msg = getAllContentNodes(ele.querySelector(".name-and-time-container").nextSibling).trim();
		} catch(e){
		}
		

		if (!msg && !chatimg){
			return;
		}
		
		var chatbadges = "";
		var nameColor = "";
		
		var data = {};
		data.chatname = name;
		data.chatbadges = chatbadges;
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = nameColor
		data.chatmessage = msg;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.chatimg = chatimg;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = "";
		data.type = "megaphonetv";
		
		pushMessage(data);
	}

	function pushMessage(data){
		try{
			chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(e){});
		} catch(e){
		}
	}
	
	var settings = {};
	var megaChatter = /(^|\.)mega\.page$/.test(location.hostname);
	var megaChatterActive = false;
	function setMegaChatterActive(active) {
		if (megaChatterActive === active) return;
		megaChatterActive = active;
		if (active) document.dispatchEvent(new Event("ssn-megachatter-read"));
	}
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents
	
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if ("settings" in response){
			settings = response.settings;
		}
		if (megaChatter) setMegaChatterActive(response.state !== false);
	});

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				if ("getSource" == request){sendResponse(megaChatter ? "megaphonetv" : "metaphonetv");	return;	}
				if ("focusChat" == request){ // if (prev.querySelector('[id^="message-username-"]')){ //slateTextArea-
					document.querySelector(megaChatter ? "message-input textarea" : "#chat-input").focus();
					sendResponse(true);
					return;
				}
				if (typeof request === "object"){
					if (megaChatter && typeof request.state === "boolean") {
						if (request.settings) settings = request.settings;
						setMegaChatterActive(request.state);
						sendResponse(true);
						return;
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

	if (megaChatter) {
		function viewerCountsEnabled() {
			return megaChatterActive && (settings.showviewercount || settings.hypemode);
		}
		document.addEventListener("ssn-megachatter-viewers", function (event) {
			if (viewerCountsEnabled() && Number.isSafeInteger(event.detail) && event.detail >= 0) {
				pushMessage({ type: "megaphonetv", event: "viewer_update", meta: event.detail });
			}
		});
		setInterval(function () {
			if (viewerCountsEnabled()) document.dispatchEvent(new Event("ssn-megachatter-read-viewers"));
		}, 10000);

		// An old message can return as featured. Remember its native ID for the
		// tab's lifetime, including reloads, without rewriting the entire history.
		var unsavedIds = new Set();
		function isNewMessage(id) {
			if (unsavedIds.has(id)) return false;
			try {
				var key = "ssn-megachatter:" + id;
				if (sessionStorage.getItem(key)) return false;
				sessionStorage.setItem(key, "1");
			} catch (e) {
				unsavedIds.add(id);
			}
			return true;
		}
		document.addEventListener("ssn-megachatter-messages", function (event) {
			if (!megaChatterActive || typeof event.detail !== "string") return;
			var messages;
			try { messages = JSON.parse(event.detail); } catch (e) { return; }
			if (!Array.isArray(messages)) return;
			messages.filter(function (message) {
				return message && typeof message.id === "string" && message.id &&
					typeof message.text === "string" && message.text.trim();
			}).reverse().sort(function (a, b) {
				return Date.parse(a.created) - Date.parse(b.created);
			}).forEach(function (message) {
				if (!isNewMessage(message.id)) return;
				var data = {
					type: "megaphonetv",
					chatname: typeof message.name === "string" ? message.name : "",
					chatmessage: formatChatMessageText(message.text),
					textonly: !!settings.textonlymode,
					chatimg: /^https?:\/\//i.test(message.avatar || "") ? message.avatar : "",
					meta: { messageId: message.id }
				};
				var timestamp = Date.parse(message.created);
				if (Number.isFinite(timestamp)) data.timestamp = timestamp;
				pushMessage(data);
			});
		});
		if (megaChatterActive) document.dispatchEvent(new Event("ssn-megachatter-read"));
		return;
	}

	var lastURL =  "";
	var observer = null;
	
	
	function onElementInserted(target) {
		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				if (mutation.addedNodes.length) {
					for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
						try {
							if (mutation.addedNodes[i].skip){continue;}
							if (!mutation.addedNodes[i].classList.contains("message")){
								var ele = mutation.addedNodes[i].querySelector('.message');
								if (ele.skip){continue;}
								ele.skip = true;
								processMessage(ele);
								continue;
							}
							mutation.addedNodes[i].skip = true;

							processMessage(mutation.addedNodes[i]); 
							
						} catch(e){}
					}
				}
			});
		};
		
		var config = { childList: true, subtree: true };
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		
		observer = new MutationObserver(onMutationsObserved);
		observer.observe(target, config);
	}
	
	console.log("Social Stream Ninja injected");

	setInterval(function(){
		try {
			if (document.querySelector('.message-list-container')){
				if (!document.querySelector('.message-list-container').marked){
					document.querySelector('.message-list-container').marked=true;

					console.log("CONNECTED chat detected");
					try {
					[...document.querySelectorAll('.message-list-container .message')].reverse().forEach(ele=>{
						processMessage(ele);
					});
					} catch(e){
						//
					}
					onElementInserted(document.querySelector('.message-list-container'));
				}
			};
		} catch(e){}
	},2000);

})();
