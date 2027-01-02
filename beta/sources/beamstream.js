(function () {
	
	
	var isExtensionOn = true;
	function resolveSourceImageUrl(src) {
		if (!src) {
			return "";
		}
		var str = (src + "").trim();
		if (!str) {
			return "";
		}
		if (/^[a-z][a-z0-9+.-]*:/i.test(str) || str.startsWith("//")) {
			return str;
		}
		var cleaned = str.replace(/^\.\/+/, "").replace(/^\/+/, "");
		var lowerCleaned = cleaned.toLowerCase();
		var prefix = "sources/images/";
		if (!lowerCleaned.startsWith(prefix)) {
			cleaned = prefix + cleaned;
		}
		return "./" + cleaned;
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
					if (node && node.nodeName && (node.nodeName == "IMG") && node.src){
						node.src = node.src+"";
					}
					resp += node.outerHTML;
				}
			}
		});
		return resp;
	}
	
	const getNextElement = node => {
		let sibling = node.nextSibling;
		while (sibling && sibling.nodeType !== 1) {
			sibling = sibling.nextSibling;
		}
		return sibling;
	}
	
	function processMessage(ele){
		console.log(ele);
		if (!ele){return;}
		if (!ele.isConnected){return;}
		if (!ele.querySelector){return;}
		
		try {
		var name="";
		var nameEle = ele.querySelector('[property="sender.name"]');
		var bodyEle = ele.querySelector('[property="body"]');
		var service = ele.querySelector('[property="service"]')?.getAttribute("value") || "";
		var header = null;

		// Beam removed its ChatMessage microdata in 2026. Current rows are direct
		// children of .scroll, with a data-ts value, a header, and a body span.
		if (!nameEle && ele.dataset?.ts && ele.parentElement?.classList.contains("scroll")){
			// Beam CSS-module classes identify unlinked names and headers after replies.
			// Keep a structural fallback for linked names when those classes change.
			header = ele.querySelector(':scope > ._PXuVA') || ele.firstElementChild;
			nameEle = header?.querySelector('._tHR7B') || Array.from(header?.querySelectorAll('a[target="_blank"][href]') || []).find(function(link){
				return !link.querySelector('img, [aria-hidden="true"]') && link.textContent.trim();
			}) || null;
			// Notices/events also have data-ts; only a message header may omit a name.
			if (!nameEle && !header?.classList.contains("_PXuVA")){return;}
			bodyEle = Array.from(ele.children).find(function(child){
				return child !== header && child.tagName === "SPAN";
			}) || null;
			try {
				var serviceHost = new URL(nameEle?.href || "").hostname.toLowerCase().replace(/^www\./, "");
				service = serviceHost === "beamstream.gg" || serviceHost.endsWith(".beamstream.gg") ? "" : serviceHost.split(".")[0] || "";
			} catch(e) {}
		}
		
		try {
			name = nameEle ? (nameEle.textContent || "").trim() : "";
			if (!nameEle && !header){return;}
		} catch(e){
			return;
		}
		
		var msg = getAllContentNodes(bodyEle) || "";
		console.log("..");
		var contentimg = "";
		try {
		if (!header) {
			let images1 = getNextElement(nameEle);
			//console.log(images1.nodeName, images1);
			if ((images1?.nodeName == "IMG") && images1.src){
				contentimg = images1.src;
				
			} else if ((images1?.nodeName == "VIDEO")){
				
				if (images1.querySelector("source[type='video/webm'][src]")?.src.endsWith(".webm")){
					contentimg = images1.querySelector("source[type='video/webm'][src]").src;
				} else {
					contentimg = images1.getAttribute("poster");
				}
			} else if (!msg){
				while (nameEle?.nextSibling){
					nameEle = nameEle.nextSibling;
					msg += getAllContentNodes(nameEle) + " ";
				}
			}
		}
		}catch(e){
		//	console.log(e);
			return;
		}
		
		//console.log(contentimg);
		
		msg = msg.trim();
		if (!msg && !contentimg){return;}
		
		
		var chatimg = '';
		var chatbadges = [];
		try {
			chatimg = ele.querySelector('[property="sender.avatar"][src]')?.src || "";
			if (header){
				chatimg = chatimg || header.querySelector('img._fzVmZ, :scope > a > img, :scope > img')?.src || "";
				var badges = header.querySelector('._p04YN');
				if (badges){
					badges.querySelectorAll('img, svg').forEach(function(badge){
						if (badge.tagName.toLowerCase() === "img"){
							if (badge.src){chatbadges.push(badge.src);}
						} else {
							var svg = badge.cloneNode(true);
							svg.setAttribute("style", "height: 1em; width: auto; vertical-align: middle; color: " + getComputedStyle(badge).color);
							chatbadges.push({type: "svg", html: svg.outerHTML});
						}
					});
				}
			}
			
		} catch(e){
			//console.log(e);
			chatimg = "";
		}
		
		var data = {};
		data.chatname = name;
		data.chatbadges = chatbadges.length ? chatbadges : "";
		data.backgroundColor = "";
		data.textColor = "";
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = contentimg;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "beamstream";
		
		
		if (service){
			if (settings.ignorealternatives){
				return;
			}
			var sourceImg = "./sources/images/"+service+".png";
			var normalizedSourceImg = resolveSourceImageUrl(sourceImg);
			var typeIconUrl = resolveSourceImageUrl("./sources/images/" + data.type + ".png");
			var finalSourceImg = normalizedSourceImg;
			if (finalSourceImg && typeIconUrl && finalSourceImg.toLowerCase() === typeIconUrl.toLowerCase()) {
				finalSourceImg = "";
			}
			if (finalSourceImg) {
				data.sourceImg = finalSourceImg;
			}
		}
		
		//console.log(data);
		
		pushMessage(data);
		} catch(e){
		//	console.error(e);
		}
	}

	function pushMessage(data){
		try{
			chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(e){});
		} catch(e){
			console.error(e);
		}
	}

	var lastViewerCount = null;
	function parseViewerCount(value){
		var match = (value || "").replace(/,/g, "").trim().match(/([0-9]+(?:\.[0-9]+)?)\s*([KMB])?/i);
		if (!match){return null;}
		var multiplier = {K: 1000, M: 1000000, B: 1000000000}[(match[2] || "").toUpperCase()] || 1;
		return Math.round(parseFloat(match[1]) * multiplier);
	}

	function checkViewers(){
		if (!isExtensionOn || !(settings.showviewercount || settings.hypemode)){return;}
		try {
			var viewerNode = document.querySelector('[property="viewers"], [property="viewerCount"], [data-viewer-count], [aria-label*="viewer" i]');
			if (!viewerNode){return;}
			var count = parseViewerCount(viewerNode.getAttribute("content") || viewerNode.getAttribute("value") || viewerNode.getAttribute("data-viewer-count") || viewerNode.getAttribute("aria-label") || viewerNode.textContent);
			if (count === null || count === lastViewerCount){return;}
			lastViewerCount = count;
			pushMessage({type: "beamstream", event: "viewer_update", meta: count});
		} catch(e){}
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
		if ("state" in response){
			isExtensionOn = response.state;
		}
	});

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				if ("getSource" == request){sendResponse("beamstream");	return;	}
				if ("focusChat" == request){
					var input = document.querySelector('[role="textbox"][enterkeyhint="send"][contenteditable]') ||
						document.querySelector('input[type="text"][placeholder][id]');
					if (input && !input.matches('[contenteditable="false"], [aria-readonly="true"], [aria-disabled="true"], :disabled, [readonly]')){
						input.focus();
						sendResponse(document.activeElement === input);
					} else {
						sendResponse(false);
					}
					return;
				}
				if (typeof request === "object"){
					var handled = false;
					if ("state" in request){
						isExtensionOn = request.state;
						handled = true;
					}
					if ("settings" in request){
						settings = request.settings;
						handled = true;
					}
					if (handled){
						checkViewers();
						sendResponse(true);
						return;
					}
				}
			} catch(e){}
			sendResponse(false);
		}
	);

	var mid  = 1;
	var previousNode = null;
	
	function onElementInserted(target) {
		var onMutationsObserved = function(mutations) {
			mutations.forEach(mutation=>{
				var nodes = mutation.addedNodes;
				for (var i=0;i<nodes.length;i++){
					try {
						if (nodes[i] && nodes[i].nodeName && nodes[i].nodeName == "DIV"){
							if (nodes[i].parentNode && nodes[i].parentNode.classList.contains("scroll")){
								if (nodes[i].dataset.mid){
									continue;
								}
								// do not reprocess flag + id, if needed.
								nodes[i].dataset.mid = mid++;
								
								console.log(nodes[i])
								
								setTimeout(function(ele){
									processMessage(ele);
								},400,nodes[i]);
								
							}
						}
					}catch(e){console.error(e)}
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

	setInterval(function(){
		var chatContainer = document.querySelector('body')
		if (chatContainer){
			if (!chatContainer.marked){
				
				//document.querySelector('[typeof="ChatMessage"]').parentNode.childNodes.forEach(processMessage);
				chatContainer.marked=true;
				setTimeout(()=>{
					onElementInserted(chatContainer);
				},3000);
			}
		}
	},1000);
	setInterval(checkViewers, 30000);
	setTimeout(checkViewers, 5000);

})();
