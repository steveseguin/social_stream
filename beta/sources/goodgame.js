(function () {
	var settings = {};
	var messageHistory = [];
	var maxMessageHistory = 5000;
	var started = false;
	var observedChat = null;
	var chatObserver = null;
	var chatPath = "";
	var isExtensionOn = true;
	var viewerRequest = null;

	function viewerChannel() {
		if (!/^(www\.)?goodgame\.ru$/.test(location.hostname)) { return ""; }
		var match = location.pathname.match(/^\/(?:channel\/)?([^/]+)\/chat\/?$/);
		return match ? match[1] : "";
	}

	function checkViewers() {
		var channel = viewerChannel();
		if (!channel || viewerRequest || !isExtensionOn || !(settings.showviewercount || settings.hypemode)) { return; }
		var xhr = new XMLHttpRequest();
		viewerRequest = xhr;
		xhr.open("GET", "/api/4/streams/" + channel);
		xhr.timeout = 10000;
		xhr.onload = function () {
			if (xhr.status !== 200 || channel !== viewerChannel() || !isExtensionOn || !(settings.showviewercount || settings.hypemode)) { return; }
			try {
				var stream = JSON.parse(xhr.responseText);
				var count = stream.viewers;
				if (typeof stream.key !== "string" || stream.key.toLowerCase() !== decodeURIComponent(channel).toLowerCase()) { return; }
				if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) { return; }
				pushMessage({ type: "goodgame", event: "viewer_update", meta: count });
			} catch (e) {}
		};
		xhr.onloadend = function () { if (viewerRequest === xhr) { viewerRequest = null; } };
		xhr.send();
	}

	function hasChromeRuntime() {
		return typeof chrome !== "undefined" && chrome && chrome.runtime && chrome.runtime.id;
	}

	function sendToApp(payload, callback) {
		try {
			if (hasChromeRuntime()) {
				chrome.runtime.sendMessage(chrome.runtime.id, payload, callback || function () {});
				return true;
			}
		} catch (e) {}

		try {
			if (window.ninjafy && typeof window.ninjafy.sendMessage === "function") {
				window.ninjafy.sendMessage(null, payload, null, typeof window.__SSAPP_TAB_ID__ !== "undefined" ? window.__SSAPP_TAB_ID__ : null);
				return true;
			}
		} catch (e) {}

		try {
			var forwarded = {};
			for (var key in payload) {
				if (Object.prototype.hasOwnProperty.call(payload, key)) {
					forwarded[key] = payload[key];
				}
			}
			if (typeof window.__SSAPP_TAB_ID__ !== "undefined") {
				forwarded.__tabID__ = window.__SSAPP_TAB_ID__;
			}
			window.postMessage(forwarded, "*");
			return true;
		} catch (e) {}

		return false;
	}

	function escapeHtml(unsafe) {
		try {
			// Capture contract: textonly=true means a literal chatmessage string, not HTML.
			// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
			// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
			// Plain capture returns literal characters for text rendering; HTML mode escapes text for markup construction. Do not HTML-sanitize the plain string.
			if (settings.textonlymode) {
				return unsafe || "";
			}
			return (unsafe || "")
				.replace(/&/g, "&amp;")
				.replace(/</g, "&lt;")
				.replace(/>/g, "&gt;")
				.replace(/"/g, "&quot;")
				.replace(/'/g, "&#039;");
		} catch (e) {
			return "";
		}
	}

	function getAllContentNodes(element) {
		var resp = "";

		if (!element) {
			return resp;
		}

		if (!element.childNodes || !element.childNodes.length) {
			if (element.textContent) {
				return escapeHtml(element.textContent) || "";
			}
			return "";
		}

		element.childNodes.forEach(function (node) {
			if (node.childNodes && node.childNodes.length) {
				resp += getAllContentNodes(node);
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)) {
				resp += escapeHtml(node.textContent);
			} else if (node.nodeType === 1) {
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode) {
					if ((node.nodeName === "IMG") && node.src) {
						node.src = node.src + "";
					}
					resp += node.outerHTML || "";
				}
			}
		});

		return resp;
	}

	function getName(element) {
		try {
			var nick = element.querySelector(".user .nick");
			if (!nick) {
				return "";
			}
			return escapeHtml((nick.textContent || "").trim());
		} catch (e) {
			return "";
		}
	}

	function getNameColor(element) {
		try {
			var nick = element.querySelector(".user .nick");
			if (!nick) {
				return "";
			}
			return (getComputedStyle(nick).color || "").trim();
		} catch (e) {
			return "";
		}
	}

	function getBadges(element) {
		var badges = [];
		try {
			element.querySelectorAll(".user .nick .icon[tooltip]").forEach(function (badge) {
				try {
					var text = (badge.getAttribute("tooltip") || "").replace(/\s+/g, " ").trim();
					if (!text) {
						return;
					}
					badges.push({
						type: "text",
						text: escapeHtml(text)
					});
				} catch (e) {}
			});
		} catch (e) {}
		return badges;
	}

	function getAvatar(element) {
		try {
			var avatar = element.querySelector("img.avatar[src], .user img[src], .avatar img[src]");
			if (avatar && avatar.src) {
				return avatar.src;
			}
		} catch (e) {}
		return "";
	}

	function buildMessageKey(element, name, msg, chatimg) {
		var id = element.getAttribute("data-ssn-goodgame-id");
		if (id) { return location.pathname + ":" + id; }
		var tooltip = "";
		try {
			tooltip = element.getAttribute("tooltip") || "";
		} catch (e) {}
		return [tooltip, name, msg, chatimg].join("::");
	}

	function hasSeenMessage(key) {
		return messageHistory.indexOf(key) !== -1;
	}

	function rememberMessage(key) {
		messageHistory.push(key);
		if (messageHistory.length > maxMessageHistory) {
			messageHistory = messageHistory.slice(messageHistory.length - maxMessageHistory);
		}
	}

	function pushMessage(data) {
		sendToApp({ "message": data });
	}

	function processMessage(element) {
		if (!viewerChannel() || !element || !element.isConnected || element.skip || element.classList.contains("deleted")) {
			return;
		}
		// The packaged page bridge supplies IDs for Angular rows. Wait for it before
		// using a text key, which cannot distinguish identical messages in one second.
		if (element.hasAttribute("ng-repeat") && !element.hasAttribute("data-ssn-goodgame-id") && !element.ssnIdWaited) {
			if (!element.ssnIdPending) {
				element.ssnIdPending = true;
				setTimeout(function () { element.ssnIdWaited = true; processMessage(element); }, 1000);
			}
			return;
		}

		var msg = "";
		try {
			msg = getAllContentNodes(element.querySelector(".message[parse-message], .message")).trim();
		} catch (e) {}

		var name = getName(element);
		var chatimg = getAvatar(element);

		if (!name || !msg) {
			return;
		}

		var key = buildMessageKey(element, name, msg, chatimg);
		if (hasSeenMessage(key)) {
			element.skip = true;
			return;
		}
		element.skip = true;
		rememberMessage(key);

		var data = {};
		data.chatname = name;
		data.chatbadges = getBadges(element);
		data.backgroundColor = "";
		data.textColor = "";
		data.nameColor = getNameColor(element);
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = "";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "goodgame";
		var nativeId = element.getAttribute("data-ssn-goodgame-id");
		if (nativeId) { data.meta = { messageId: nativeId }; }

		pushMessage(data);
	}

	function markExistingMessages(container) {
		try {
			container.querySelectorAll(".message-block").forEach(function (element) {
				element.skip = true;
				var name = getName(element);
				var msg = "";
				try {
					msg = getAllContentNodes(element.querySelector(".message[parse-message], .message")).trim();
				} catch (e) {}
				if (name && msg) {
					rememberMessage(buildMessageKey(element, name, msg, getAvatar(element)));
				}
			});
		} catch (e) {}
	}

	function onElementInserted(target) {
		if (!target) {
			return;
		}

		var onMutationsObserved = function (mutations) {
			mutations.forEach(function (mutation) {
				var parent = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
				var row = parent && parent.closest(".message-block");
				if (row) { processMessage(row); }
				if (!mutation.addedNodes.length) {
					return;
				}
				for (var i = 0; i < mutation.addedNodes.length; i++) {
					try {
						var node = mutation.addedNodes[i];
						if (!node || !node.classList) {
							continue;
						}

						if (node.classList.contains("message-block")) {
							if (node.skip) {
								continue;
							}
							processMessage(node);
							continue;
						}

						var nestedMessages = node.querySelectorAll ? node.querySelectorAll(".message-block") : [];
						nestedMessages.forEach(function (nested) {
							if (nested.skip) {
								return;
							}
							processMessage(nested);
						});
					} catch (e) {}
				}
			});
		};

		var observer = new (window.MutationObserver || window.WebKitMutationObserver)(onMutationsObserved);
		observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-ssn-goodgame-id"] });
		return observer;
	}

	function start() {
		if (chatPath !== location.pathname) {
			chatPath = location.pathname;
			started = false;
			messageHistory = [];
			if (chatObserver) { chatObserver.disconnect(); }
			chatObserver = null;
			observedChat = null;
		}
		var container = viewerChannel() ? document.querySelector(".chat-section") : null;
		if (container === observedChat) { return; }
		if (chatObserver) { chatObserver.disconnect(); }
		chatObserver = null;
		observedChat = container;
		if (!container) {
			return;
		}

		if (!started) {
			markExistingMessages(container);
		} else {
			container.querySelectorAll(".message-block").forEach(processMessage);
		}
		started = true;
		chatObserver = onElementInserted(container);
	}

	if (hasChromeRuntime()) {
		chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function (response) {
			if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) {
				return;
			}
			response = response || {};
			if ("settings" in response) {
				settings = response.settings;
			}
			if ("state" in response) { isExtensionOn = response.state; }
			checkViewers();
		});

		chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
			try {
				if ("getSource" === request) {
					sendResponse("goodgame");
					return;
				}
				if ("focusChat" === request) {
					var input = document.querySelector("textarea, [contenteditable='true'], input[type='text']");
					if (input && input.focus) {
						input.focus();
						sendResponse(true);
						return;
					}
				}
				if (typeof request === "object" && request) {
					if ("settings" in request) {
						settings = request.settings;
						if ("state" in request) { isExtensionOn = request.state; }
						checkViewers();
						sendResponse(true);
						return;
					}
					if ("state" in request) {
						isExtensionOn = request.state;
						checkViewers();
						sendResponse(true);
						return;
					}
				}
			} catch (e) {}
			sendResponse(false);
		});
	}

	console.log("Social Stream Ninja injected");

	setInterval(start, 2000);
	setInterval(checkViewers, 30000);
})();
