(function () {
	 
	
	var isExtensionOn = true;
function toDataURL(url, callback) {
	  var xhr = new XMLHttpRequest();
	  xhr.onload = function() {
		  
		var blob = xhr.response;
    
		if (blob.size > (25 * 1024)) {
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

	function escapeHtml(unsafe){ // success is when goofs be trying to hack me
		unsafe = (unsafe || "") + "";
		return unsafe
			 .replace(/&/g, "&amp;")
			 .replace(/</g, "&lt;")
			 .replace(/>/g, "&gt;")
			 .replace(/"/g, "&quot;")
			 .replace(/'/g, "&#039;") || "";
	}
	function getAllContentNodes(element) {
		var resp = "";
		if (!element){return resp;}
		
		if (!element.childNodes || !element.childNodes.length){
			if (element.nodeType===3){
				return escapeHtml(element.textContent) || "";
			}
			return escapeHtml(element.textContent) || "";
		}
		
		element.childNodes.forEach(node=>{
			if (node.childNodes.length){
				if (!node.classList || !node.classList.contains("comment-see-more")){
					resp += getAllContentNodes(node)
				}
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)){
				resp += escapeHtml(node.textContent);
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

	function getTextContent(element){
		if (!element || !element.textContent){return "";}
		return (element.textContent || "").replace(/\s+/g, " ").trim();
	}

	function getMessageText(ele){
		var parts = [];
		try {
			ele.querySelectorAll(".message-content .message-text").forEach(function(node){
				var text = getAllContentNodes(node).trim();
				if (text){
					parts.push(text);
				}
			});
		} catch(e){}
		return parts.join("\n").trim();
	}

	function getDonationText(ele){
		var wrapper = null;
		var amountEle = null;
		var amount = "";
		try {
			wrapper = ele.querySelector(".message-wrapper");
			if (!wrapper || !wrapper.classList || !wrapper.classList.contains("has-tip")){
				return "";
			}
			amountEle = ele.querySelector(".tip app-balance-display, .tip-body app-balance-display");
			amount = getTextContent(amountEle);
			if (!amount || (amount === "0")){
				return "";
			}
			amount = amount.replace(/^\$/, "").trim();
			if (ele.querySelector(".tip .fa-dollar-sign, .tip-body .fa-dollar-sign")){
				return "$" + amount;
			}
			return amount;
		} catch(e){}
		return "";
	}
	
	
	function processMessage(ele){
		if (!ele || (ele.nodeType !== 1) || !ele.querySelector){
			return;
		}
		if (ele.dataset && (ele.dataset.ssnProcessed === "1")){
			return;
		}
		
		//console.log(ele);
		var chatimg = "";
		var timestamp = "";
		
		var name="";
		var nameColor="";
		var nameEle = null;
		try {
			nameEle = ele.querySelector("[appaccountcard][style], [appaccountcard]");
			name = escapeHtml((nameEle?.textContent || "").trim());
			nameColor = nameEle?.style?.color || "";
		} catch(e){
			return;
		}
		
		
		var badges = [];
		try {
			if (ele.querySelector(".broadcaster-badge")){
				badges.push("http://socialstream.ninja/icons/host.png");
			}
		} catch(e){

		}
		
		if (!badges.length && ele.querySelector(".user-icon[style]")){
			var tmp = {};
			var color = ele.querySelector(".user-icon[style]").style?.color || "#AAA";
			tmp.html = '<svg height="511pt" viewBox="0 -10 511.98685 511" width="511pt" xmlns="http://www.w3.org/2000/svg" ><path d="m510.652344 185.902344c-3.351563-10.367188-12.546875-17.730469-23.425782-18.710938l-147.773437-13.417968-58.433594-136.769532c-4.308593-10.023437-14.121093-16.511718-25.023437-16.511718s-20.714844 6.488281-25.023438 16.535156l-58.433594 136.746094-147.796874 13.417968c-10.859376 1.003906-20.03125 8.34375-23.402344 18.710938-3.371094 10.367187-.257813 21.738281 7.957031 28.90625l111.699219 97.960937-32.9375 145.089844c-2.410156 10.667969 1.730468 21.695313 10.582031 28.09375 4.757813 3.4375 10.324219 5.1875 15.9375 5.1875 4.839844 0 9.640625-1.304687 13.949219-3.882813l127.46875-76.183593 127.421875 76.183593c9.324219 5.609376 21.078125 5.097657 29.910156-1.304687 8.855469-6.417969 12.992187-17.449219 10.582031-28.09375l-32.9375-145.089844 111.699219-97.941406c8.214844-7.1875 11.351563-18.539063 7.980469-28.925781zm0 0" fill="'+color+'"></path></svg>';
			tmp.type = "svg";
			badges.push(tmp);
		}
		
		var msg="";
		try {
			msg = getMessageText(ele);
		} catch(e){
			return;
		}

		try {
			timestamp = (ele.querySelector(".message-time")?.textContent || "").trim();
		} catch(e){}
		
		var donations = getDonationText(ele);
		
		if (!name && (msg || donations)){
			name = "Fansly User";
		}
		if (!name || (!msg && !donations)){return;}
		
		var signature = timestamp+"::"+name+"::"+msg+"::"+donations;
		if (ele.dataset && (ele.dataset.ssnMessageSignature === signature)){
			markProcessed(ele, signature);
			return;
		}
		
		var signature = timestamp+"::"+name+"::"+msg+"::"+donations;
		if (ele.dataset && (ele.dataset.ssnMessageSignature === signature)){
			markProcessed(ele, signature);
			return;
		}
		
		var data = {};
		data.chatname = name;
		data.chatbadges = badges;
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = nameColor;
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = donations;
		data.membership = "";;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "fansly";
		
		//console.log(data);
		
		markProcessed(ele, signature);
		pushMessage(data);
	}

	function pushMessage(data){
		try{
			chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(e){});
		} catch(e){
		}
	}
	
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

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				if ("getSource" == request){sendResponse("fansly");	return;	}
				if ("focusChat" == request){ // if (prev.querySelector('[id^="message-username-"]')){ //slateTextArea-
					document.querySelector('textarea').focus();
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

	var lastURL =  "";
	var observer = null;
	var observedTarget = null;
	var CHAT_CONTAINER_SELECTOR = ".chat-container";
	var CHAT_MESSAGE_SELECTOR = "app-chat-room-message.chat-message";

	function markProcessed(ele, signature){
		if (!ele || !ele.dataset){return;}
		ele.dataset.ssnProcessed = "1";
		if (signature){
			ele.dataset.ssnMessageSignature = signature;
		}
	}

	function disconnectObserver(){
		if (!observer){return;}
		try {
			observer.disconnect();
		} catch(e){}
		observer = null;
		observedTarget = null;
	}

	function getMessageNodeFromNode(node){
		var ele = null;
		if (!node){return null;}
		if (node.nodeType === 1){
			ele = node;
		} else if (node.parentElement){
			ele = node.parentElement;
		}
		if (!ele){return null;}
		if (ele.matches && ele.matches(CHAT_MESSAGE_SELECTOR)){
			return ele;
		}
		if (ele.closest){
			return ele.closest(CHAT_MESSAGE_SELECTOR);
		}
		return null;
	}

	function scheduleProcess(node){
		try {
			var messageNode = getMessageNodeFromNode(node);
			if (messageNode){
				if (messageNode.ssnProcessTimer){
					clearTimeout(messageNode.ssnProcessTimer);
				}
				messageNode.ssnProcessTimer = setTimeout(function(){
					messageNode.ssnProcessTimer = null;
					processMessage(messageNode);
				}, 100);
				return;
			}
			if (node && node.nodeType === 1 && node.querySelectorAll){
				node.querySelectorAll(CHAT_MESSAGE_SELECTOR).forEach(function(item){
					if (item.ssnProcessTimer){
						clearTimeout(item.ssnProcessTimer);
					}
					item.ssnProcessTimer = setTimeout(function(){
						item.ssnProcessTimer = null;
						processMessage(item);
					}, 100);
				});
			}
		} catch(e){}
	}
	
	
	function onElementInserted(target) {
		
		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				if (mutation.addedNodes.length) {
					for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
						try {
							scheduleProcess(mutation.addedNodes[i]);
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
		if (location.href !== lastURL){
			lastURL = location.href;
			disconnectObserver();
		}
		var container = document.querySelector(CHAT_CONTAINER_SELECTOR);
		if (container && container.children.length){
			if (container !== observedTarget){
				disconnectObserver();
				observedTarget = container;
				container.querySelectorAll(CHAT_MESSAGE_SELECTOR).forEach(function(ele){
					markProcessed(ele);
				});
				onElementInserted(container);
			}
		}} catch(e){}
	},2000);

})();
