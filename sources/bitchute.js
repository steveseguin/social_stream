(function () {
	
	console.log("Social Stream Ninja injected");

	 
	function toDataURL(url, callback) {
	  var xhr = new XMLHttpRequest();
	  xhr.onload = function() {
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
	
	async function fetchWithTimeout(URL, timeout=2000){ // ref: https://dmitripavlutin.com/timeout-fetch-request/
		try {
			const controller = new AbortController();
			const timeout_id = setTimeout(() => controller.abort(), timeout);
			const response = await fetch(URL, {...{timeout:timeout}, signal: controller.signal});
			clearTimeout(timeout_id);
			return response;
		} catch(e){
			console.log(e);
			return await fetch(URL);
		}
	}
	
	const IframeManager = {
		disabledIframes: new Map(),
		
		init() {
			this.handleExistingIframes();
			this.startObserver();
		},

		handleExistingIframes() {
			document.querySelectorAll('iframe').forEach(iframe => this.disable(iframe));
		},

		startObserver() {
			const observer = new MutationObserver(mutations => {
				mutations.forEach(mutation => {
					mutation.addedNodes.forEach(node => {
						if (node.nodeName === 'IFRAME') {
							this.disable(node);
						}
						if (node.querySelectorAll) {
							node.querySelectorAll('iframe').forEach(iframe => this.disable(iframe));
						}
					});
				});
			});

			observer.observe(document.body, {
				childList: true,
				subtree: true
			});
		},

		disable(iframe) {
			if (!iframe) return;
			
			if (!iframe.src.startsWith("https://www.bitchute.com/api")){
				iframe.remove();
				delete iframe;
			} 
		},

	};

	var cachedUserProfiles = {};
	var lastImage = "";
	
	async function processMessage(ele){
	
		var namecolor = "";
		
		var namett="";
		try {
			var nameEle = ele.querySelector(".q-item__label .text-caption.text-weight-bold");
			if (!nameEle){
				nameEle = ele.querySelector(".q-item__label .text-body2.text-weight-bold");
			}
			if (!nameEle){
				nameEle = ele.querySelector(".q-item__label span.text-weight-bold");
			}
			namett = escapeHtml(nameEle.innerText.split(":")[0].trim());
		} catch(e){
			return;
		}

		var chatimg = "";
		try{
			chatimg = ele.querySelector(".q-avatar img[src]").src;
		} catch(e){
			
		}
		
		// console.log(ele);
		
		
		var contentImg = "";
		try{
			contentImg = ele.querySelector(".img.q-mb-none .q-img__container img.q-img__image[src], .img.q-mb-none img[src]").src; // too annoying to support
		} catch(e){
		}
		
		if (lastImage && (lastImage == contentImg)){
			lastImage = "";
			return;
			
		}
		lastImage = contentImg;

		var msg="";
		try {
			var msgEle = ele.querySelector(".q-item__label .text-caption.text-weight-regular");
			if (!msgEle){
				msgEle = ele.querySelector(".q-item__label .text-body2.text-weight-light");
			}
			if (!msgEle){
				msgEle = ele.querySelector(".q-item__section.text-body2.text-weight-light");
			}
			if (!msgEle){
				msgEle = ele.querySelector(".text-body2.text-weight-light");
			}
			msg = getAllContentNodes(msgEle).trim();
		} catch(e){
		}
		
		var chatbadges = [];
		

		if (!namett || (!contentImg && !msg)){
			if (namett){
				return true;
			}
			return;
		}
		
		var data = {};
		data.chatname = namett;
		data.chatbadges = chatbadges;
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = namecolor;
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = contentImg;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "bitchute";
		
		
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
	
	var isExtensionOn = true;
	
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if ("settings" in response){
			settings = response.settings;
		}
		if ("state" in response) {
			isExtensionOn = response.state;
		}
	});

	chrome.runtime.onMessage.addListener(
		function (request, sender, sendResponse) {
			try{
				if ("getSource" == request){sendResponse("bitchute");	return;	}
				if ("focusChat" == request){
					var chatInput = document.querySelector('textarea[tabindex="0"], textarea, input[placeholder*="message"]');
					if (chatInput){
						chatInput.focus();
						sendResponse(true);
					} else {
						sendResponse(false);
					}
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

	var observers = [];
	var observedTargets = new WeakSet();
	
	
	function onElementInserted(target) {
		if (!target){return;}
		if (observedTargets.has(target)){return;}
		observedTargets.add(target);
	
		var onMutationsObserved = function(mutations) {
			mutations.forEach(function(mutation) {
				if (mutation.addedNodes.length) {
					for (var i = 0, len = mutation.addedNodes.length; i < len; i++) {
						try {
							if (mutation.addedNodes[i].skip){continue;}
							mutation.addedNodes[i].skip = true;
							processMessage(mutation.addedNodes[i]);
						} catch(e){}
					}
				}
			})
		};
		
		var config = { childList: true, subtree: false };
		var MutationObserver = window.MutationObserver || window.WebKitMutationObserver;
		
		var observer = new MutationObserver(onMutationsObserved);
		observers.push(observer);
		observer.observe(target, config);
	}

	function getChatTargets(){
		var selectors = [];
		if (window.location.pathname.includes("popChat")){
			selectors = [
				'.q-list.q-px-sm[role="list"]',
				'.q-list[role="list"]'
			];
		} else {
			selectors = [
				'#right_column .q-list.q-px-sm[role="list"]',
				'.q-list.q-px-sm[role="list"]',
				'#right_column .q-list'
			];
		}
		var targets = [];
		selectors.forEach(function(selector){
			try {
				[...document.querySelectorAll(selector)].forEach(function(target){
					if (!targets.includes(target)){
						targets.push(target);
					}
				});
			} catch(e){}
		});
		return targets;
	}
	
	IframeManager.init();
	
	setInterval(function(){
		try {
			var targets = getChatTargets();
			if (targets.length){
				targets.forEach(function(target){
					if (!target.marked){
						target.marked=true;
					
						console.log("CONNECTED chat detected");

						setTimeout(function(target){
						
							[...target.childNodes].forEach(ele=>{
								try {
									if (ele.skip){return;}
									ele.skip = true;
								
									//processMessage(ele);
								} catch(e){}
							});
							onElementInserted(target);

						},2000,target);


					}
				});
			}
		} catch(e){
			//console.error(e);
		}
	},2000);
	
	
	

})();
