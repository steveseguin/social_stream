(function () {
	var settings = {};

	function hasChromeRuntime(){
		return typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.sendMessage;
	}

	function hasChromeRuntimeListener(){
		return typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage && chrome.runtime.onMessage.addListener;
	}

	function pushMessage(data){	  
		try {
			if (!hasChromeRuntime()){return;}
			chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(e){});
		} catch(e){}
	}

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
					resp += node.outerHTML;
				}
			}
		});
		return resp;
	}
	
	function sleep(ms = 0) {
		return new Promise(r => setTimeout(r, ms)); // LOLz!
	}

	async function processMessage(ele){
		try {
		  var chatdonation = false;
		  var chatmembership = false;
		  var chatsticker = false;
		  try {
		     var chatname = escapeHtml(ele.querySelector(".author-name").innerText);
		  } catch(e){
			  return;
		  }
		  var chatmessage = escapeHtml(ele.querySelector(".message").innerText);
		  
		  if (!chatmessage){
			   return;
		  }
		  var chatimg = "";
		  var chatbadges = "";
		  var hasDonation = '';
		  var backgroundColor = "";
		  var textColor = "";
		  var source = "";
		  
		  source = ele.querySelector(".chat-client>img");
		  if(source && source.src){
			  if (source.src.includes("twitch.png")){
				  source = "twitch";
			  } else if (source.src.includes("youtube.png")){
				  source = "youtube";
			  }  else if (source.src.includes("facebook.png")){
				  source = "facebook";
			  } else {
				  source = "livepush";
			  }
		  } else {
			source = "livepush";
		  }

		  var data = {};
		  data.chatname = chatname;
		  data.chatbadges = chatbadges;
		  data.backgroundColor = backgroundColor;
		  data.textColor = textColor;
		  data.chatmessage = chatmessage;
		  // Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		  data.textonly = settings.textonlymode || false;
		  data.chatimg = chatimg;
		  data.hasDonation = hasDonation;
		  data.membership = '';
		  data.type = source;
		  
		  pushMessage(data);
		} catch(e){
			//console.error(e);
		}
	}
	
	
	function onElementInserted(target, callback) {
		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				if (mutation.addedNodes.length) {
					for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
						if (!mutation.addedNodes[i].children || !mutation.addedNodes[i].children.length){continue;}
						
						if (!mutation.addedNodes[i].classList.contains("chat-item")){
							continue;
						}
						try {
						
							if (mutation.addedNodes[i].dataset.set123){continue;}
							mutation.addedNodes[i].dataset.set123 = "true";
							callback(mutation.addedNodes[i]);
							
						} catch(e){}
					}
				}
			});
		};
		if (!target){return;}
		var config = { childList: true, subtree: true };
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		var observer = new MutationObserver(onMutationsObserved);
		observer.observe(target, config);
	}
	
	console.log("Social Stream Ninja injected");

	if (hasChromeRuntime()){
		chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){
			if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError){return;}
			if (response && "settings" in response){
				settings = response.settings;
			}
		});
	}

	if (hasChromeRuntimeListener()){
		chrome.runtime.onMessage.addListener(function(request, sender, sendResponse){
			try {
				if ("getSource" == request){sendResponse("livepush"); return;}
				if (typeof request === "object" && "settings" in request){
					settings = request.settings;
					sendResponse(true);
					return;
				}
			} catch(e){}
			sendResponse(false);
		});
	}
	
	try {
		onElementInserted(document.getElementById("chatlist"), function(element){
			processMessage(element);
		});
	} catch(e){}
	

	
})();
