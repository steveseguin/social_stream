(function () {
	 
	function toDataURL(url, callback) {
		var completed = false;
		function finish(value) {
			if (completed) { return; }
			completed = true;
			callback(value || url);
		}
		function fallback() {
			finish(url);
		}
		try {
			var xhr = new XMLHttpRequest();
			xhr.onload = function() {
				var blob = xhr.response;
				// Keep failed downloads and oversized images as URLs; never block the chat message.
				if (xhr.status < 200 || xhr.status >= 300 || !blob || !blob.size || blob.size > (25 * 1024) ||
					(blob.type && blob.type.indexOf("image/") !== 0)) {
					fallback();
					return;
				}
				try {
					var reader = new FileReader();
					reader.onload = function() { finish(reader.result); };
					reader.onerror = fallback;
					reader.onabort = fallback;
					reader.readAsDataURL(blob);
				} catch(e) {
					fallback();
				}
			};
			xhr.onerror = fallback;
			xhr.onabort = fallback;
			xhr.ontimeout = fallback;
			xhr.open("GET", url);
			xhr.responseType = "blob";
			xhr.timeout = 5000;
			xhr.send();
		} catch(e) {
			fallback();
		}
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
			console.error(e);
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
				resp += getAllContentNodes(node);
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)){
				resp += escapeHtml(node.textContent);
			} else if (node.nodeType === 1){
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode){
					if ((node.nodeName == "IMG") && node.src){
						node.src = node.src+"";
						resp += node.outerHTML;
					} else {
						resp += node.textContent;
					}
				}
			}
		});
		return resp;
	}
	
	var sentChatIds = new Set();
	var waitingForText = new WeakSet();

	function processMessage(ele){
		
		var name="";
		if (ele.querySelector('.chat-history--username, [data-js="raid_owner_name"]')){
		  if (ele.parentNode.id !== "chat-history-list"){return;}
		  name = ele.querySelector('.chat-history--username, [data-js="raid_owner_name"]').innerText;
		  if (name){
			name = name.trim();
			name = escapeHtml(name);
		  }
		  
		} else if (ele.querySelector('.chat-history--rant-username')){
		  name = ele.querySelector('.chat-history--rant-username').innerText;
		  if (name){
			name = name.trim();
			name = escapeHtml(name);
		  }
		} else {
			return;
		}
		
		var nameColor = "";
		try {
			nameColor = ele.querySelector('.chat-history--username[style], .chat-history--username [style]').style.color || "";
		}catch(e){
			
		}
		
		var eventType = "";
		if (ele.classList.contains("chat-history__incoming-raid-container")){
			eventType = "raid";
		}
		
		
		var chatimg = "";
		if (ele.querySelector('img.chat-history--user-avatar[src], img.chat-history__incoming-raid-avatar[src]')){
			try {
				chatimg = ele.querySelector('img.chat-history--user-avatar[src], img.chat-history__incoming-raid-avatar[src]').src;
			} catch(e){
				chatimg = "";
			}
		}

		var msg = "";
		
		if (ele.querySelector('.chat-history--message, .chat-history__incoming-raid-content-message > span, .chat-history--rant-text')){
			try {
				msg = getAllContentNodes(ele.querySelector('.chat-history__incoming-raid-content-message > span, .chat-history--message, .chat-history--rant-text'));
			} catch(e){}
		} 
		
		var dono = "";
		try {
			if (ele.querySelector('.chat-history--rant-price')){
				dono = escapeHtml(ele.querySelector('.chat-history--rant-price').innerText);
			}
		} catch(e){
		}
		
		if (msg){
			msg = msg.trim();
		}
		
		if (!eventType && !dono && ele.parentNode && ele.parentNode.id === "chat-history-list" &&
			ele.querySelector(".chat-history--message")) {
			if (ele.classList.contains("chat-history--row--deleted")) return;
			if (!msg) {
				waitingForText.add(ele);
				return;
			}
			waitingForText.delete(ele);
			// Rebuilt rows can arrive while an earlier copy is still loading its avatar.
			var messageId = ele.dataset.messageId;
			if (messageId) {
				var key = (ele.dataset.videoFid || location.pathname) + ":" + messageId;
				if (sentChatIds.has(key)) return;
				sentChatIds.add(key);
				if (sentChatIds.size > 5000) sentChatIds.delete(sentChatIds.values().next().value);
			}
		}

		var contentimg = "";
		try {
			contentimg = ele.querySelector('img.chat-history__incoming-raid-bg-img[src]').src;
		} catch(e){}
		
		
		var brandedImg = document.querySelector(".media-by-wrap .user-image") || "";
		try {
			if (brandedImg){
				try {
					brandedImg = getComputedStyle(document.querySelector(".media-by-wrap .user-image")).backgroundImage
					brandedImg = "https://"+brandedImg.split("https://")[1];
					brandedImg = brandedImg.split('")')[0];
				} catch(e){
					console.error(e);
					brandedImg = "";
				}
			}
		} catch(e){
		}
		try {
			var badges = [];
			ele.querySelectorAll(".chat-history--user-badge[src]").forEach(badge=>{
				badges.push(badge.src);
			});
		} catch(e){
		}
		
		

		var data = {};
		data.chatname = name;
		data.chatbadges = badges;
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = nameColor;
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = dono;
		data.membership = "";
		data.contentimg = contentimg;
		data.event = eventType;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "rumble";
		
		if (brandedImg){
			data.sourceImg = brandedImg;
			try {
				toDataURL(data.sourceImg, function(dataUrl) {
					data.sourceImg = dataUrl;
					if (data.chatimg){
						toDataURL(data.chatimg, function(dataUrl) {
							data.chatimg = dataUrl;
							pushMessage(data);
						});
					} else {
						pushMessage(data);
					}
				});
			} catch(e){
				pushMessage(data);
			}
		} else {
			if (data.chatimg){
				try {
					toDataURL(data.chatimg, function(dataUrl) {
						data.chatimg = dataUrl;
						pushMessage(data);
					});
				} catch(e){
					pushMessage(data);
				}
				
			} else {
				pushMessage(data);
			}
		}
	}

	function pushMessage(data){
		try{
			chrome.runtime.sendMessage(chrome.runtime.id, { "message": data }, function(e){});
		} catch(e){
		}
	}
	var isExtensionOn = true;
	var settings = {};
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents
	
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
		if (response && "settings" in response){
			settings = response.settings;
		}
		if (response && "state" in response) {
			isExtensionOn = response.state;
		}
	});

	function normalizeSettingText(value){
		try {
			if (typeof value === "string"){
				return value.trim();
			}
			if (value == null){
				return "";
			}
			return String(value).trim();
		} catch(e){
			return "";
		}
	}

	function getRumbleApiUrlSetting(){
		try {
			if (settings && settings.rumble_api_url && settings.rumble_api_url.textsetting){
				return normalizeSettingText(settings.rumble_api_url.textsetting);
			}
		} catch(e){}
		return "";
	}

	function getRumbleStreamIdSetting(){
		try {
			if (settings && settings.rumble_stream_id && settings.rumble_stream_id.textsetting){
				return normalizeSettingText(settings.rumble_stream_id.textsetting);
			}
		} catch(e){}
		return "";
	}

	function isPopupPage(){
		try {
			return /\/chat\/popup\//.test(window.location.pathname);
		} catch(e){
			return window.location.href.indexOf("/chat/popup/") !== -1;
		}
	}

	function isVideoPage(){
		try {
			return /^\/v[0-9a-z]+/i.test(window.location.pathname || "");
		} catch(e){
			return false;
		}
	}

	function getCurrentVideoPageUrl(){
		try {
			if (!isVideoPage()){
				return "";
			}
			var parsed = new URL(window.location.href);
			parsed.hash = "";
			return parsed.toString();
		} catch(e){
			return isVideoPage() ? String(window.location.href || "").split("#")[0] : "";
		}
	}

	function decodeRumbleEmbedId(value){
		try {
			var normalized = normalizeSettingText(value).replace(/^v/i, "");
			var parsed = /^[a-z0-9]+$/i.test(normalized) ? parseInt(normalized, 36) : NaN;
			return isFinite(parsed) && parsed > 0 ? String(parsed) : "";
		} catch(e){
			return "";
		}
	}

	function buildRumblePopupUrl(chatId){
		chatId = normalizeSettingText(chatId);
		return chatId ? "https://rumble.com/chat/popup/" + encodeURIComponent(chatId) : "";
	}

	function isChannelPage(){
		try {
			return /^\/(c|user)\//i.test(window.location.pathname || "");
		} catch(e){
			return false;
		}
	}

	function isLivePage(){
		try {
			return /\/live(?:[\/?#]|$)/.test(window.location.pathname + window.location.search + window.location.hash);
		} catch(e){
			return window.location.href.endsWith("/live");
		}
	}

	function shouldAttemptPopupResolution(){
		return !isPopupPage() && (isLivePage() || isVideoPage() || isChannelPage());
	}

	var rumblePopupResolver = {
		pending: false,
		lastAttemptKey: "",
		lastAttemptAt: 0,
		lastErrorKey: ""
	};
	var rumbleOembedResolver = {
		pending: false,
		lastAttemptKey: "",
		lastAttemptAt: 0,
		lastFailureKey: "",
		lastFailureAt: 0
	};

	function tryResolvePopupViaOembed(){
		var videoUrl = getCurrentVideoPageUrl();
		var requestKey = videoUrl;
		var now = Date.now();
		var endpoint;
		if (!videoUrl || isPopupPage()){
			return false;
		}
		if (rumbleOembedResolver.pending){
			return true;
		}
		if ((rumbleOembedResolver.lastFailureKey === requestKey) && ((now - rumbleOembedResolver.lastFailureAt) < 30000)){
			return false;
		}
		if ((rumbleOembedResolver.lastAttemptKey === requestKey) && ((now - rumbleOembedResolver.lastAttemptAt) < 10000)){
			return true;
		}
		rumbleOembedResolver.pending = true;
		rumbleOembedResolver.lastAttemptKey = requestKey;
		rumbleOembedResolver.lastAttemptAt = now;
		try {
			endpoint = new URL("/api/Media/oembed.json", window.location.origin || "https://rumble.com").toString() + "?url=" + encodeURIComponent(videoUrl);
		} catch(e){
			endpoint = "https://rumble.com/api/Media/oembed.json?url=" + encodeURIComponent(videoUrl);
		}
		fetch(endpoint, {
			method: "GET",
			cache: "no-store",
			credentials: "omit",
			headers: {
				Accept: "application/json"
			}
		}).then(function(response){
			if (!response.ok){
				throw new Error("HTTP " + response.status);
			}
			return response.json();
		}).then(function(data){
			var match = String((data && data.html) || "").match(/\/embed\/(v[a-z0-9]+)\//i);
			var popupUrl = buildRumblePopupUrl(decodeRumbleEmbedId(match && match[1]));
			rumbleOembedResolver.pending = false;
			if (!popupUrl){
				throw new Error("No Rumble embed ID in oEmbed response");
			}
			if (window.location.href !== popupUrl){
				window.location.href = popupUrl;
			}
		}).catch(function(error){
			rumbleOembedResolver.pending = false;
			rumbleOembedResolver.lastFailureKey = requestKey;
			rumbleOembedResolver.lastFailureAt = Date.now();
			console.warn("Rumble oEmbed popup resolution failed", error && error.message ? error.message : error);
		});
		return true;
	}

	function tryResolvePopupViaBackground(){
		var apiUrl = getRumbleApiUrlSetting();
		var streamId = getRumbleStreamIdSetting();
		var popupUrl = "";
		var requestKey = apiUrl + "::" + streamId;
		var now = Date.now();
		if (!shouldAttemptPopupResolution()){
			return false;
		}
		if (streamId && /^\d+$/.test(streamId)){
			popupUrl = buildRumblePopupUrl(streamId);
			if (popupUrl && window.location.href !== popupUrl){
				window.location.href = popupUrl;
			}
			return true;
		}
		if (!apiUrl){
			return false;
		}
		if (rumblePopupResolver.pending){
			return true;
		}
		if ((rumblePopupResolver.lastAttemptKey === requestKey) && ((now - rumblePopupResolver.lastAttemptAt) < 10000)){
			return true;
		}
		rumblePopupResolver.pending = true;
		rumblePopupResolver.lastAttemptKey = requestKey;
		rumblePopupResolver.lastAttemptAt = now;
		if ((typeof chrome === "undefined") || !chrome.runtime || !chrome.runtime.id || !chrome.runtime.sendMessage){
			rumblePopupResolver.pending = false;
			return false;
		}
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, {
				cmd: "resolveRumblePopupUrl",
				apiUrl: apiUrl,
				streamId: streamId
			}, function(response){
				rumblePopupResolver.pending = false;
				if (response && response.ok && response.popupUrl){
					if (window.location.href !== response.popupUrl){
						window.location.href = response.popupUrl;
					}
					return;
				}
				var errorKey = requestKey + "::" + ((response && response.error) || "unknown");
				if (rumblePopupResolver.lastErrorKey !== errorKey){
					rumblePopupResolver.lastErrorKey = errorKey;
					console.warn("Rumble popup resolution failed", response && response.error ? response.error : response);
				}
				if (shouldAttemptPopupResolution()){
					tryResolvePopupViaDom();
				}
			});
		} catch(e){
			rumblePopupResolver.pending = false;
			return false;
		}
		return true;
	}

	function tryResolvePopupViaDom(){
		if (!document.querySelector('img[src="/img/astronaut-404.png"]') && shouldAttemptPopupResolution() && document.querySelector('[data-video-id]')){
			window.location.href = "https://rumble.com/chat/popup/"+document.querySelector('[data-video-id]').dataset.videoId;
			return true;
		}
		return false;
	}

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				if ("getSource" == request){
					sendResponse("rumble");
					return;
				}
				if ("focusChat" == request && isExtensionOn){ // if (prev.querySelector('[id^="message-username-"]')){ //slateTextArea-
					document.querySelector('#chat-message-text-input').focus();
					sendResponse(true);
					return;
				}
				if (typeof request === "object"){
					if ("state" in request) {
						isExtensionOn = request.state;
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

	var rumbleChatObserver = null;
	var rumbleChatObserverTarget = null;

	function onElementInserted(target) {
		function processInsertedNode(node){
			try {
				if (node.skip){return;}
				node.skip = true;
				if (node && node.className && node.className.includes("chat-history--rant-sticky")){return;}
				if (node.querySelector && node.querySelector(".chat-history--message")){
					setTimeout(function(){
						processMessage(node);
					}, 300);
				} else {
					processMessage(node);
				}
			} catch(e){}
		}
		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				var targetNode = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
				var row = targetNode && targetNode.closest(".chat-history--row");
				if (row && waitingForText.has(row) && row.isConnected) {
					processMessage(row);
				}
				if (mutation.addedNodes.length) {
					for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
						processInsertedNode(mutation.addedNodes[i]);
					}
				}
			});
		};
		if (!target){return;}
		if (rumbleChatObserver && rumbleChatObserverTarget === target && target.isConnected) {
			return;
		}
		if (rumbleChatObserver) {
			try {
				rumbleChatObserver.disconnect();
			} catch(e) {}
		}
		var config = { childList: true, subtree: true, characterData: true };
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		rumbleChatObserver = new MutationObserver(onMutationsObserved);
		rumbleChatObserver.observe(target, config);
		rumbleChatObserverTarget = target;
	}
	
	console.log("Social Stream Ninja injected");
	
	

	

	var count = -1;

	
	function checkViewers(){ 
		if (isExtensionOn && (settings.showviewercount || settings.hypemode)){
			
			try {
				var video_id = parseInt(document.querySelector("[data-video-fid]").dataset.videoFid);
			} catch(e){
				return;
			}
			
			var URL = "https://wn0.rumble.com/service.php?video_id="+video_id+"&name=video.watching-now&included_js_libs=main%2Cweb_services%2Cevents%2Cerror%2Cfacebook_events%2Chtmx.org%2Cnavigation-state%2Cmodal-base%2Cdarkmode%2Crandom%2Clocal_storage%2Cnotify%2Cpopout%2Ctooltip%2Ccontext-menus%2Cprovider%2Cswipe-slider%2Cui%2Cads%2Csearch-bar%2Cui_header%2Cmain-menu-item-hover%2Cpremium-popup&included_css_libs=global";
			
			
			fetch(URL, {
			  method: 'GET',
			  credentials: 'include', // This sends all cookies automatically
			  headers: {
				'Content-Type': 'application/x-www-form-urlencoded'
			  }
			})
			.then(response => response.json())
			.then(data => {
				
			  try {
				//console.log(data);
				let viewr = data.viewer_count || data.num_watching_now || data?.data.viewer_count || data?.data.num_watching_now;
				viewr = parseInt(viewr);
				if (isNaN(viewr)){return;}
				chrome.runtime.sendMessage(
					chrome.runtime.id,
					({message:{
					  type: 'rumble',
					  event: 'viewer_update', 
					  meta: viewr
					}}),
					function (e) {}
				);
				
			  } catch (e) {
				//console.log(e);
			  }       
			});
		}
	}
	
	setInterval(function(){
		checkViewers();
	},10000);

	setInterval(function(){
		var chatContainer = document.querySelector('.chat--height');
		if (chatContainer){
			if (!chatContainer.marked || !rumbleChatObserver || rumbleChatObserverTarget !== chatContainer || !chatContainer.isConnected){
				chatContainer.marked=true;

				onElementInserted(chatContainer);
				checkViewers();
				//document.querySelectorAll(".chat-history--row").forEach(ele=>{
				//	processMessage(ele);
				//});
			} 
			if (!isPopupPage() && !tryResolvePopupViaOembed() && !tryResolvePopupViaBackground()){
				tryResolvePopupViaDom();
			}
			
		} else {
			if (!tryResolvePopupViaOembed() && !tryResolvePopupViaBackground()){
				if (isLivePage() && document.querySelector('img[src="/img/astronaut-404.png"]')){
					if (window.location.href.includes("/user/")){
						window.location.href = window.location.href.replace("/user/","/");
					} else if (window.location.href.includes("/c/")){
						window.location.href = window.location.href.replace("/c/","/user/");
					}
					
				} else {
					tryResolvePopupViaDom();
				}
			}
		}
		
		
		if (isPopupPage() && document.querySelector('video') && !document.querySelector('video').p && document.querySelector('video').played){
			document.querySelector('video').p = "true";
			document.querySelector('video').pause();
		}
	},1000);

})();
