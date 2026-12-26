(function () {

	var isExtensionOn = true;
	var settings = {};
	var dupCheck = [];
	var counter = 0;
	var videosMuted = false;
	var PROFILE_IMAGE_CACHE_LIMIT = 20;
	var profileImageCache = {};
	var profileImageCacheOrder = [];
	var profileImageInflight = {};
	var liveObserver = null;

	function pushMessage(data, target) {
		try {
			var payload = { "message": data };
			if (target){ payload.target = target; }
			chrome.runtime.sendMessage(chrome.runtime.id, payload, function(e){});
		} catch(e){}
	}

	function touchProfileImageCache(url){
		var index = profileImageCacheOrder.indexOf(url);
		if (index !== -1){
			profileImageCacheOrder.splice(index, 1);
		}
		profileImageCacheOrder.push(url);
	}

	function getCachedProfileImage(url){
		if (!url || !Object.prototype.hasOwnProperty.call(profileImageCache, url)){ return ""; }
		touchProfileImageCache(url);
		return profileImageCache[url] || "";
	}

	function rememberProfileImage(url, dataUrl){
		if (!url || !dataUrl){ return; }
		profileImageCache[url] = dataUrl;
		touchProfileImageCache(url);
		while (profileImageCacheOrder.length > PROFILE_IMAGE_CACHE_LIMIT){
			var oldestKey = profileImageCacheOrder.shift();
			if (!oldestKey){ continue; }
			delete profileImageCache[oldestKey];
		}
	}

	function flushProfileImageInflight(url, value){
		var callbacks = profileImageInflight[url];
		delete profileImageInflight[url];
		if (!callbacks || !callbacks.length){ return; }
		for (var i = 0; i < callbacks.length; i++){
			try {
				callbacks[i](value);
			} catch(e){}
		}
	}

	function releaseCanvas(canvas, context){
		try {
			if (canvas && context && canvas.width && canvas.height){
				context.clearRect(0, 0, canvas.width, canvas.height);
			}
		} catch(e){}
		try {
			if (canvas){
				canvas.width = 0;
				canvas.height = 0;
			}
		} catch(e){}
	}

	function toDataURL(url, callback, maxSizeKB, useCache) {
		maxSizeKB = maxSizeKB || 6;
		if (!url){
			callback("");
			return;
		}
		if (useCache){
			var cached = getCachedProfileImage(url);
			if (cached){
				callback(cached);
				return;
			}
			if (profileImageInflight[url]){
				profileImageInflight[url].push(callback);
				return;
			}
			profileImageInflight[url] = [callback];
		}
		var finished = false;
		var finish = function(result){
			if (finished){ return; }
			finished = true;
			result = result || url;
			if (useCache){
				if (result && (result !== url)){
					rememberProfileImage(url, result);
				}
				flushProfileImageInflight(url, result);
			} else {
				callback(result);
			}
		};
		fetch(url)
			.then(function(response){ return response.blob(); })
			.then(function(blob){
				var img = new Image();
				var objectUrl = URL.createObjectURL(blob);
				var cleanupObjectUrl = function(){
					try { URL.revokeObjectURL(objectUrl); } catch(e){}
					img.onload = null;
					img.onerror = null;
					try { img.src = ""; } catch(e){}
				};
				img.onload = function(){
					var canvas = null;
					var context = null;
					try {
						canvas = document.createElement('canvas');
						var sourceWidth = img.naturalWidth || img.width || 1;
						var sourceHeight = img.naturalHeight || img.height || 1;
						var width = sourceWidth;
						var height = sourceHeight;
						var aspectRatio = sourceWidth / sourceHeight;
						var scaleFactor = 1;
						var dataUrl = url;
						context = canvas.getContext('2d');
						if (!context){ throw new Error("canvas context unavailable"); }
						do {
							width = Math.max(1, Math.round(sourceWidth * scaleFactor));
							height = Math.max(1, Math.round(width / aspectRatio));
							canvas.width = width;
							canvas.height = height;
							context.clearRect(0, 0, width, height);
							context.drawImage(img, 0, 0, width, height);
							dataUrl = canvas.toDataURL('image/jpeg', 0.7);
							scaleFactor *= 0.9;
						} while ((dataUrl.length > maxSizeKB * 1024) && (width > 1) && (height > 1));
						finish(dataUrl);
					} catch(e){
						finish(url);
					} finally {
						releaseCanvas(canvas, context);
						cleanupObjectUrl();
					}
				};
				img.onerror = function(){
					cleanupObjectUrl();
					finish(url);
				};
				img.src = objectUrl;
			})
			.catch(function(){
				finish(url);
			});
	}

	function escapeHtml(unsafe){
		try {
			// Capture contract: textonly=true means a literal chatmessage string, not HTML.
			// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
			// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
			// Plain capture returns literal characters for text rendering; HTML mode escapes text for markup construction. Do not HTML-sanitize the plain string.
			if (settings.textonlymode){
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

	function getAllContentNodes(element) {
		var resp = "";
		if (!element){ return resp; }
		if (!element.childNodes || !element.childNodes.length){
			return element.textContent ? (escapeHtml(element.textContent) || "") : "";
		}
		element.childNodes.forEach(node => {
			if (node.childNodes && node.childNodes.length){
				resp += getAllContentNodes(node);
			} else if ((node.nodeType === 3) && node.textContent && node.textContent.trim().length){
				resp += escapeHtml(node.textContent);
			} else if (node.nodeType === 1){
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode){
					if ((node.nodeName === "IMG") && node.src){
						node.src = node.src + "";
					}
					resp += node.outerHTML;
				}
			}
		});
		return resp;
	}

	function cleanString(input) {
		return input.replace(/#\w+\s*/g, '').replace(/\s+/g, ' ').trim();
	}

	function cleanString2(input) {
		return input.replace(/[#@]\w+\s*/g, '').trim();
	}

	function trimMessage(msg){
		if (!msg){ return ""; }
		if (msg.length > 50){ msg = cleanString(msg); }
		if (msg.length > 50){ msg = cleanString2(msg); }
		if (msg.length > 200){ msg = msg.split("\n")[0]; }
		if (msg.length > 200){ msg = msg.split("!")[0]; }
		if (msg.length > 200){ msg = msg.split(".")[0]; }
		return msg;
	}

	function hasProcessedRow(node){
		try {
			return !!(node && node.dataset && node.dataset.ssProcessed);
		} catch(e){}
		return false;
	}

	function allowLiveRowDuplicate(row){
		if (!row || !row.parentNode || !row.parentNode.children){ return false; }
		var siblings = Array.from(row.parentNode.children);
		var index = siblings.indexOf(row);
		if (index === -1){ return false; }
		var nearBottomThreshold = Math.max(3, Math.ceil(siblings.length * 0.2));
		var isNearBottom = index >= Math.max(0, siblings.length - nearBottomThreshold);
		var hasUnprocessedSiblingAfter = siblings.slice(index + 1).some(function(sibling){
			return !hasProcessedRow(sibling);
		});
		return isNearBottom || hasUnprocessedSiblingAfter;
	}

	function sendOut(data, sourceElement, target, dedupeKey){
		var key = dedupeKey || ((data.chatname || "") + "::" + (data.chatmessage || "") + "::" + (data.contentimg || ""));
		var allowDuplicate = (data.type === "instagramlive") && sourceElement && allowLiveRowDuplicate(sourceElement);
		if (dupCheck.includes(key) && !allowDuplicate){ return false; }
		dupCheck.push(key);
		if (dupCheck.length > 100){ dupCheck = dupCheck.slice(-100); }

		if (data.contentimg){
			toDataURL(data.contentimg, function(dataUrl){
				data.contentimg = dataUrl || data.contentimg;
				if (data.chatimg){
					toDataURL(data.chatimg, function(dataUrl2){
						data.chatimg = dataUrl2 || data.chatimg;
						pushMessage(data, target);
					}, 6, true);
				} else {
					pushMessage(data, target);
				}
			});
		} else if (data.chatimg){
			toDataURL(data.chatimg, function(dataUrl){
				data.chatimg = dataUrl || data.chatimg;
				pushMessage(data, target);
			}, 6, true);
		} else {
			pushMessage(data, target);
		}
		return true;
	}

	// ---------- Instagram Live REST capture ----------
	//
	// Primary capture path for live chat: Instagram's own web API.
	//   GET  /api/v1/live/{broadcast_id}/get_comment/?last_comment_ts={ts}
	//   POST /api/v1/live/{broadcast_id}/heartbeat_and_get_viewer_count/
	// Both work same-origin with the session cookie and return clean JSON
	// (username, avatar, unique comment pk, viewer count). When this path is
	// unavailable or failing, we fall back to the DOM parsing below.

	var liveRestState = {
		broadcastId: null,
		lastCommentTs: 0,
		lastViewerCount: null,
		commentTimer: null,
		viewerTimer: null,
		failures: 0,
		seenCommentIds: {},
		seenCommentOrder: [],
		pendingDomCommentFingerprints: []
	};

	function getLiveCommentFingerprintText(value){
		var text = String(value || "");
		try {
			var container = document.createElement("template").content.appendChild(document.createElement("div"));
			container.innerHTML = text;
			var images = container.querySelectorAll("img");
			for (var i = 0; i < images.length; i++){
				var replacement = document.createTextNode(images[i].getAttribute("alt") || "");
				images[i].parentNode.replaceChild(replacement, images[i]);
			}
			text = container.textContent || container.innerText || text;
		} catch(e){
			text = text.replace(/<[^>]*>/g, " ");
		}
		return normalizeLiveText(text);
	}

	function getLiveCommentFingerprint(chatname, chatmessage){
		var name = getLiveCommentFingerprintText(chatname).toLowerCase();
		var message = getLiveCommentFingerprintText(chatmessage);
		return name && message ? name + "::" + message : "";
	}

	function rememberLiveRestDomComment(chatname, chatmessage){
		var key = getLiveCommentFingerprint(chatname, chatmessage);
		if (!key){ return; }
		liveRestState.pendingDomCommentFingerprints.push(key);
		while (liveRestState.pendingDomCommentFingerprints.length > 300){
			liveRestState.pendingDomCommentFingerprints.shift();
		}
	}

	function consumeLiveRestDomComment(chatname, chatmessage){
		var key = getLiveCommentFingerprint(chatname, chatmessage);
		if (!key){ return false; }
		var index = liveRestState.pendingDomCommentFingerprints.indexOf(key);
		if (index === -1){ return false; }
		liveRestState.pendingDomCommentFingerprints.splice(index, 1);
		return true;
	}

	function getLiveBroadcastId(){
		try {
			var m = (window.location.search || "").match(/[?&]broadcast_id=(\d+)/);
			if (m){ return m[1]; }
			var scripts = document.querySelectorAll("script");
			for (var i = 0; i < scripts.length; i++){
				var text = scripts[i].textContent || "";
				if (text.length > 2000000){ continue; }
				var b = text.match(/"broadcast_id"\s*:\s*"?(\d{10,})"?/);
				if (b){ return b[1]; }
			}
		} catch(e){}
		return null;
	}

	function getIgCsrfToken(){
		try {
			var m = (document.cookie || "").match(/(?:^|;\s*)csrftoken=([^;]+)/);
			return m ? decodeURIComponent(m[1]) : "";
		} catch(e){}
		return "";
	}

	function getIgUserId(){
		try {
			var m = (document.cookie || "").match(/(?:^|;\s*)ds_user_id=(\d+)/);
			return m ? m[1] : "";
		} catch(e){}
		return "";
	}

	function igApiHeaders(){
		return {
			"X-IG-App-ID": "936619743392459",
			"X-CSRFToken": getIgCsrfToken(),
			"X-ASBD-ID": "359341",
			"X-Requested-With": "XMLHttpRequest",
			"Content-Type": "application/x-www-form-urlencoded"
		};
	}

	function liveRestIsActive(){
		return !!(liveRestState.broadcastId && liveRestState.commentTimer && liveRestState.failures < 3);
	}

	function markLiveRestFailure(){
		liveRestState.failures++;
		if (liveRestState.failures >= 3){ stopLiveRestPolling(); }
	}

	function stopLiveRestPolling(){
		if (liveRestState.commentTimer){ clearInterval(liveRestState.commentTimer); liveRestState.commentTimer = null; }
		if (liveRestState.viewerTimer){ clearInterval(liveRestState.viewerTimer); liveRestState.viewerTimer = null; }
	}

	function seenLiveRestComment(pk){
		if (!pk){ return true; }
		if (liveRestState.seenCommentIds[pk]){ return true; }
		liveRestState.seenCommentIds[pk] = true;
		liveRestState.seenCommentOrder.push(pk);
		while (liveRestState.seenCommentOrder.length > 300){
			var oldest = liveRestState.seenCommentOrder.shift();
			delete liveRestState.seenCommentIds[oldest];
		}
		return false;
	}

	function emitLiveRestComment(comment){
		try {
			if (!comment || !comment.user){ return; }
			var commentId = comment.pk || comment.strong_id__;
			if (seenLiveRestComment(commentId)){ return; }
			var chatname = ((comment.user.username || "") + "").trim();
			var chatmessage = ((comment.text || "") + "").trim();
			if (!chatname || !chatmessage){ return; }
			var data = {};
			data.chatname = escapeHtml(chatname);
			data.chatbadges = "";
			data.backgroundColor = "";
			data.textColor = "";
			data.chatmessage = escapeHtml(chatmessage);
			data.chatimg = comment.user.profile_pic_url || "";
			data.hasDonation = "";
			data.membership = "";
			data.contentimg = "";
			data.event = false;
			// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
			data.textonly = settings.textonlymode || false;
			data.type = "instagramlive";
			if (sendOut(data, null, null, "instagram-live-rest::" + commentId)){
				rememberLiveRestDomComment(data.chatname, data.chatmessage);
			}
		} catch(e){}
	}

	function pollLiveCommentsRest(){
		if (!isExtensionOn || !liveRestState.broadcastId){ return; }
		var url = "/api/v1/live/" + liveRestState.broadcastId + "/get_comment/";
		if (liveRestState.lastCommentTs){
			url += "?last_comment_ts=" + liveRestState.lastCommentTs;
		}
		fetch(url, { headers: igApiHeaders(), credentials: "same-origin" })
			.then(function(resp){
				if (!resp.ok){ throw new Error("status " + resp.status); }
				return resp.json();
			})
			.then(function(json){
				if (!json || json.status !== "ok"){ markLiveRestFailure(); return; }
				liveRestState.failures = 0;
				var comments = Array.isArray(json.comments) ? json.comments : [];
				var systems = Array.isArray(json.system_comments) ? json.system_comments : [];
				var all = comments.concat(systems);
				all.sort(function(a, b){ return ((a && a.created_at) || 0) - ((b && b.created_at) || 0); });
				all.forEach(emitLiveRestComment);
				all.forEach(function(c){
					if (c && c.created_at && c.created_at > liveRestState.lastCommentTs){
						liveRestState.lastCommentTs = c.created_at;
					}
				});
			})
			.catch(function(){ markLiveRestFailure(); });
	}

	function pollLiveViewersRest(){
		if (!isExtensionOn || !liveRestState.broadcastId){ return; }
		if (!(settings.showviewercount || settings.hypemode)){ return; }
		fetch("/api/v1/live/" + liveRestState.broadcastId + "/heartbeat_and_get_viewer_count/", {
			method: "POST",
			headers: igApiHeaders(),
			credentials: "same-origin"
		})
			.then(function(resp){
				if (!resp.ok){ throw new Error("status " + resp.status); }
				return resp.json();
			})
			.then(function(json){
				if (!json || json.status !== "ok"){ return; }
				if (typeof json.viewer_count === "number" && json.viewer_count !== liveRestState.lastViewerCount){
					liveRestState.lastViewerCount = json.viewer_count;
					pushMessage({ type: "instagramlive", event: "viewer_update", meta: json.viewer_count });
				}
				if (json.broadcast_status && json.broadcast_status !== "live"){
					pushMessage({ type: "instagramlive", event: "stream_offline" });
					stopLiveRestPolling();
				}
			})
			.catch(function(){});
	}

	function syncLiveRest(){
		if (!isLivePage()){
			if (liveRestState.broadcastId){
				stopLiveRestPolling();
				liveRestState.broadcastId = null;
			}
			return;
		}
		var id = getLiveBroadcastId();
		if (!id){ return; }
		if (liveRestState.broadcastId !== id){
			stopLiveRestPolling();
			liveRestState.broadcastId = id;
			liveRestState.lastCommentTs = Math.floor(Date.now() / 1000);
			liveRestState.lastViewerCount = null;
			liveRestState.failures = 0;
			liveRestState.pendingDomCommentFingerprints = [];
			liveRestState.commentTimer = setInterval(pollLiveCommentsRest, 2000);
			liveRestState.viewerTimer = setInterval(pollLiveViewersRest, 5000);
			pushMessage({ type: "instagramlive", event: "stream_online" });
			pollLiveCommentsRest();
			pollLiveViewersRest();
		}
	}

	// ---------- Instagram notifications (news inbox) capture ----------
	//
	// Polls POST /api/v1/news/inbox/ for the account's own activity feed:
	// follows, follow requests, likes, and comments on our posts. Stories are
	// deduped by tuuid. The background poller coordinator owns the seed/seen
	// state so a replacement tab can continue without replaying backlog or
	// dropping stories that arrived during the handoff.

	var notifInboxState = {
		started: false,
		polling: false,
		failures: 0,
		timer: null,
		retryTimer: null,
		seen: {},
		seenOrder: []
	};
	var notifInboxClaimantId = Date.now() + "-" + Math.random().toString(36).slice(2);

	function claimNotifInboxPolling(callback){
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, {
				cmd: "claimInstagramInboxPoller",
				claimantId: notifInboxClaimantId
			}, function(response){
				if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError){
					callback(false);
					return;
				}
				callback(!!(response && response.granted));
			});
		} catch(e){
			callback(false);
		}
	}

	function filterNotifInboxStories(stories){
		var storyKeys = [];
		stories.forEach(function(story){
			var args = story.args || {};
			var key = args.tuuid || story.pk || story.ndid;
			if (key){ storyKeys.push(String(key)); }
		});
		return new Promise(function(resolve){
			try {
				chrome.runtime.sendMessage(chrome.runtime.id, {
					cmd: "filterInstagramInboxStories",
					claimantId: notifInboxClaimantId,
					accountId: getIgUserId() || "default",
					storyKeys: storyKeys
				}, function(response){
					if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError){
						resolve(null);
						return;
					}
					if (!response || !response.granted || !Array.isArray(response.emitKeys)){
						resolve(null);
						return;
					}
					resolve(response.emitKeys.map(function(key){ return String(key); }));
				});
			} catch(e){
				resolve(null);
			}
		});
	}

	function seenNotifStory(key){
		if (!key){ return true; }
		if (notifInboxState.seen[key]){ return true; }
		notifInboxState.seen[key] = true;
		notifInboxState.seenOrder.push(key);
		while (notifInboxState.seenOrder.length > 400){
			var oldest = notifInboxState.seenOrder.shift();
			delete notifInboxState.seen[oldest];
		}
		return false;
	}

	function emitNotifStory(story){
		try {
			var args = story.args || {};
			var key = args.tuuid || story.pk || story.ndid;
			if (seenNotifStory(key)){ return; }
			var notifName = (story.notif_name || "") + "";
			var chatname = ((args.profile_name || "") + "").trim();
			if (!chatname && args.links && args.links.length && args.links[0].username){
				chatname = (args.links[0].username + "").trim();
			}
			var text = ((args.text || "") + "").trim();
			if (!chatname){ return; }
			var data = {};
			data.chatname = escapeHtml(chatname);
			data.chatbadges = "";
			data.backgroundColor = "";
			data.textColor = "";
			data.chatimg = args.profile_image || "";
			data.hasDonation = "";
			data.membership = "";
			data.contentimg = "";
			// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
			data.textonly = settings.textonlymode || false;
			data.type = "instagram";

			if (/follow_request/i.test(notifName)){
				data.event = "follow_request";
			} else if (/follow/i.test(notifName) || story.story_type === 12){
				data.event = "new_follower";
			} else if (/comment_like/i.test(notifName)){
				data.event = "liked";
			} else if (/like/i.test(notifName)){
				data.event = "liked";
			} else if (/comment/i.test(notifName)){
				data.event = false;
			} else {
				data.event = "notification";
				data.meta = { notifName: notifName, storyType: story.story_type };
			}
			if (data.event !== "liked") data.chatmessage = escapeHtml(text);
			if (settings.hideevents && data.event){ return; }
			if (!data.chatmessage && !data.event){ return; }
			sendOut(data, null, null, key ? "instagram-inbox::" + key : null);
		} catch(e){}
	}

	// Inbox events are about OUR account, so they are suppressed while watching
	// someone else's live (including lives inside the stories viewer); they
	// would look like the broadcaster's events. Allowed on our own live and on
	// all non-live pages. Ownership is resolved per profile and retried after
	// failures.
	var ownLiveStatus = null; // null = unknown/not in a live context, true = our live, false = someone else's
	var ownLiveCheckedUser = null;
	var ownLiveRetryAt = 0;
	var ownLiveLookupGeneration = 0;
	var ownLiveLookupPendingUser = null;

	function checkOwnLive(){
		var path = window.location.pathname || "";
		var m = path.match(/^\/([^\/]+)\/live\/?/) || path.match(/^\/stories\/([^\/]+)\//);
		if (!m){
			ownLiveLookupGeneration++;
			ownLiveLookupPendingUser = null;
			ownLiveStatus = null;
			ownLiveCheckedUser = null;
			ownLiveRetryAt = 0;
			return;
		}
		var user = m[1];
		if (ownLiveLookupPendingUser === user){ return; }
		if (ownLiveCheckedUser === user && ownLiveStatus !== null){
			if (!ownLiveRetryAt || Date.now() < ownLiveRetryAt){ return; }
		}
		ownLiveCheckedUser = user;
		ownLiveStatus = null;
		ownLiveRetryAt = 0;
		var lookupGeneration = ++ownLiveLookupGeneration;
		ownLiveLookupPendingUser = user;
		var myId = getIgUserId();
		if (!myId){ ownLiveLookupPendingUser = null; ownLiveStatus = false; return; }
		fetch("/api/v1/users/web_profile_info/?username=" + encodeURIComponent(user), { headers: igApiHeaders(), credentials: "same-origin" })
			.then(function(resp){
				if (!resp.ok){ throw new Error("status " + resp.status); }
				return resp.json();
			})
			.then(function(json){
				if (lookupGeneration !== ownLiveLookupGeneration || ownLiveCheckedUser !== user){ return; }
				var pk = json && json.data && json.data.user && (json.data.user.pk || json.data.user.id);
				if (!pk){ throw new Error("missing profile id"); }
				ownLiveLookupPendingUser = null;
				ownLiveStatus = !!(pk && String(pk) === String(myId));
				ownLiveRetryAt = 0;
				if (ownLiveStatus && notifInboxState.started){
					pollNotifInbox();
				}
			})
			.catch(function(){
				if (lookupGeneration !== ownLiveLookupGeneration || ownLiveCheckedUser !== user){ return; }
				ownLiveLookupPendingUser = null;
				ownLiveStatus = false;
				ownLiveRetryAt = Date.now() + 30000;
			});
	}

	function canPollNotifInbox(){
		var path = window.location.pathname || "";
		var m = path.match(/^\/([^\/]+)\/live\/?/) || path.match(/^\/stories\/([^\/]+)\//);
		if (!m){ return true; }
		return ownLiveCheckedUser === m[1] && ownLiveStatus === true;
	}

	function ensureNotifInboxInterval(){
		if (!notifInboxState.started || notifInboxState.timer || notifInboxState.retryTimer){ return; }
		notifInboxState.timer = setInterval(pollNotifInbox, 45000);
	}

	function handleNotifInboxFailure(){
		notifInboxState.failures++;
		if (notifInboxState.failures < 5){ return; }
		if (notifInboxState.timer){
			clearInterval(notifInboxState.timer);
			notifInboxState.timer = null;
		}
		if (notifInboxState.retryTimer){ return; }
		var retryExponent = Math.min(Math.max(notifInboxState.failures - 5, 0), 3);
		var retryDelay = Math.min(300000, 45000 * Math.pow(2, retryExponent));
		notifInboxState.retryTimer = setTimeout(function(){
			notifInboxState.retryTimer = null;
			ensureNotifInboxInterval();
			pollNotifInbox();
		}, retryDelay);
	}

	function pollNotifInbox(){
		if (!isExtensionOn){ return; }
		checkOwnLive();
		// Account inbox events must fail closed on live/story routes until ownership is confirmed.
		if (!canPollNotifInbox()){ return; }
		if (notifInboxState.polling){ return; }
		notifInboxState.polling = true;
		claimNotifInboxPolling(function(granted){
			if (!granted){
				notifInboxState.polling = false;
				return;
			}
			if (!canPollNotifInbox()){
				notifInboxState.polling = false;
				return;
			}
			fetch("/api/v1/news/inbox/", {
				method: "POST",
				headers: igApiHeaders(),
				credentials: "same-origin",
				body: ""
			})
				.then(function(resp){
					if (!resp.ok){ throw new Error("status " + resp.status); }
					return resp.json();
				})
				.then(function(json){
					if (!canPollNotifInbox()){ return; }
					if (!json || json.status !== "ok"){
						handleNotifInboxFailure();
						return;
					}
					notifInboxState.failures = 0;
					ensureNotifInboxInterval();
					var stories = (Array.isArray(json.new_stories) ? json.new_stories : [])
						.concat(Array.isArray(json.old_stories) ? json.old_stories : [])
						.concat(Array.isArray(json.priority_stories) ? json.priority_stories : []);
					return filterNotifInboxStories(stories).then(function(emitKeys){
						if (!emitKeys || !canPollNotifInbox()){ return; }
						var emitLookup = {};
						emitKeys.forEach(function(key){ emitLookup[key] = true; });
						stories.sort(function(a, b){
							return (((a.args || {}).timestamp) || 0) - (((b.args || {}).timestamp) || 0);
						});
						stories.forEach(function(story){
							var args = story.args || {};
							var key = args.tuuid || story.pk || story.ndid;
							if (key && emitLookup[String(key)]){
								emitNotifStory(story);
							} else {
								seenNotifStory(key);
							}
						});
					});
				})
				.catch(function(){
					handleNotifInboxFailure();
				})
				.then(function(){
					notifInboxState.polling = false;
				});
		});
	}

	function startNotifInboxPolling(){
		if (notifInboxState.started){ ensureNotifInboxInterval(); return; }
		if (!getIgUserId()){ return; }
		notifInboxState.started = true;
		pollNotifInbox();
		ensureNotifInboxInterval();
	}

	// ---------- Instagram Live ----------
	//
	// DOM fallback parsing strategy avoids Instagram's obfuscated class names (which rotate).
	// We find comment rows by looking for profile-picture <img> elements inside
	// a <section>, then walk up to the row container. The username comes from
	// the visible username text, and the message is whatever text follows it in
	// the row.

	var COMMENT_INPUT_SELECTOR = "textarea[aria-label^='Add a comment'], textarea[placeholder^='Add a comment'], [contenteditable='true'][aria-label^='Add a comment']";
	var LIVE_COMMENT_INPUT_SELECTOR = "footer textarea, footer input[type='text'], footer input:not([type]), footer [contenteditable='true'], " + COMMENT_INPUT_SELECTOR;
	var POST_COMMENT_INPUT_SELECTOR = "article form textarea, article form [contenteditable='true'], " + COMMENT_INPUT_SELECTOR;
	var PROFILE_IMG_SELECTOR = "img[alt*='profile picture'], img[alt*='profile photo']";
	var PROFILE_IMG_FALLBACK_SELECTOR = "img[src]";

	var COMMENT_PERMALINK_SELECTOR = "a[href*='/c/']";

	function isLivePage(){
		try {
			var path = window.location.pathname || "";
			if (path.includes("/live") || path.includes("%2Flive")){ return true; }
			if (findViewerCountIcon()){ return true; }
		} catch(e){}
		return false;
	}

	function hasViewerCountText(scope){
		if (!scope || !scope.querySelectorAll){ return false; }
		var spans = scope.querySelectorAll("span");
		for (var i = 0; i < spans.length; i++){
			var text = (spans[i].textContent || "").trim();
			if (/^\d[\d.,]*\s*[KM]?$/i.test(text)){ return true; }
		}
		return false;
	}

	function findViewerCountIcon(){
		var icon = document.querySelector("svg[aria-label='Viewer count icon']");
		if (icon){ return icon; }
		var svgs = document.querySelectorAll("header svg[role='img']");
		for (var i = 0; i < svgs.length; i++){
			var scope = svgs[i].parentElement;
			for (var depth = 0; scope && depth < 5; depth++){
				if (hasViewerCountText(scope)){ return svgs[i]; }
				scope = scope.parentElement;
			}
		}
		return null;
	}

	function isSsappContext(){
		try {
			if (window.ninjafy || window.electronApi || window.__ssapp){ return true; }
			if (typeof window.__SSAPP_TAB_ID__ !== "undefined"){ return true; }
			if (navigator.userAgent && navigator.userAgent.indexOf("Electron") !== -1){ return true; }
		} catch(e){}
		return false;
	}

	function nameFromAlt(img){
		if (!img || !img.alt){ return ""; }
		var alt = (img.alt + "").trim();
		var englishName = alt
			.replace(/['’]s profile picture.*$/i, "")
			.replace(/['’]s profile photo.*$/i, "")
			.trim();
		if (englishName && (englishName !== alt)){ return englishName; }

		var localizedName = alt
			.replace(/^.*\bperfil\b\s+(de|del|do|da)\s+/i, "")
			.replace(/^.*\bprofil\b\s+(de|du|von)\s+/i, "")
			.replace(/^.*\bprofile\b\s+(of)\s+/i, "")
			.trim();
		if (localizedName && (localizedName !== alt)){ return localizedName; }
		return alt;
	}

	function isLikelyProfileImage(img){
		if (!img || !img.src){ return false; }
		var alt = ((img.alt || "") + "").toLowerCase();
		if ((alt.indexOf("profile picture") !== -1) || (alt.indexOf("profile photo") !== -1)){ return true; }
		if ((alt.indexOf("perfil") !== -1) || (alt.indexOf("profil") !== -1)){ return true; }
		if (img.closest && img.closest("[role='link'], a[href]")){ return true; }
		return false;
	}

	function getProfileImgCandidates(scope){
		var candidates = [];
		if (!scope || !scope.querySelectorAll){ return candidates; }
		var imgs = scope.querySelectorAll(PROFILE_IMG_FALLBACK_SELECTOR);
		for (var i = 0; i < imgs.length; i++){
			if (isLikelyProfileImage(imgs[i])){ candidates.push(imgs[i]); }
		}
		return candidates;
	}

	function getProfileImgFromRow(row){
		if (!row || !row.querySelector){ return null; }
		var img = row.querySelector(PROFILE_IMG_SELECTOR);
		if (img){ return img; }
		var candidates = getProfileImgCandidates(row);
		if (candidates.length){ return candidates[0]; }
		return row.querySelector(PROFILE_IMG_FALLBACK_SELECTOR);
	}

	function findLiveUsername(row, profileImg){
		var altName = nameFromAlt(profileImg);
		var leaves = collectTextLeaves(row);
		for (var i = 0; i < leaves.length; i++){
			var text = normalizeLiveText(leaves[i].textContent || "");
			if (!text){ continue; }
			if (altName && (text.toLowerCase() === altName.toLowerCase())){ return text; }
			if (text.length > 80){ continue; }
			return text;
		}
		return altName;
	}

	// Walk up from an element until we find the comment row container.
	function rowFromImage(img){
		var section = img && img.closest ? img.closest("section") : null;
		if (section && looksLikeRow(section)){ return section; }

		var node = img;
		while (node && node.parentElement && node.parentElement.nodeName !== "SECTION"){
			node = node.parentElement;
			if (node === document.body){ return null; }
		}
		if (!node || !node.parentElement || node.parentElement.nodeName !== "SECTION"){ return null; }
		return node;
	}

	// Reject ancestors that wrap the whole live layout (video/header/footer) or
	// that contain more than one profile picture. A real comment row holds exactly
	// one avatar and has no structural landmarks inside it.
	function looksLikeRow(node){
		if (!node || !node.querySelector){ return false; }
		if (node.querySelector("header, video, footer")){ return false; }
		var pics = getProfileImgCandidates(node);
		if (pics.length !== 1){ return false; }
		return true;
	}

	function findLiveRows(){
		var rows = [];
		var seen = new Set();
		var imgs = document.querySelectorAll("section " + PROFILE_IMG_FALLBACK_SELECTOR);
		for (var i = 0; i < imgs.length; i++){
			var row = rowFromImage(imgs[i]);
			if (!row){ continue; }
			if (seen.has(row)){ continue; }
			seen.add(row);
			if (!looksLikeRow(row)){ continue; }
			rows.push(row);
		}
		return rows;
	}

	// Collect the text-leaf spans/divs in a row, skipping containers that hold
	// images. Used as a fallback when we can't split by username prefix.
	function collectTextLeaves(row){
		var leaves = [];
		var walker = row.querySelectorAll("span, div");
		for (var i = 0; i < walker.length; i++){
			var el = walker[i];
			if (el.querySelector("img")){ continue; }
			// skip if any child element has its own text (prefer the innermost)
			var childHasText = false;
			for (var c = 0; c < el.children.length; c++){
				if ((el.children[c].textContent || "").trim().length){ childHasText = true; break; }
			}
			if (childHasText){ continue; }
		var text = (el.textContent || "").trim();
		if (!text){ continue; }
		if (isLiveUIMarkerText(text)){ continue; }
		leaves.push(el);
		}
		return leaves;
	}

	function normalizeLiveText(text){
		return (text || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
	}

	function plainLiveText(text){
		return normalizeLiveText((text || "")
			.replace(/<[^>]*>/g, "")
			.replace(/&nbsp;/gi, " ")
			.replace(/&hellip;|&#8230;|&#x2026;/gi, "\u2026"));
	}

	function isLivePlaceholderText(text){
		var value = plainLiveText(text);
		return (value === "...") || (value === "\u2026") || (value === "\u22EF");
	}

	function isLiveUIMarkerText(text){
		var value = normalizeLiveText(text);
		if (!value){ return false; }
		if ((value === "\u22EF") || (value === "\u2026")){ return true; }
		if (/^\.{2,}$/.test(value)){ return true; }
		return false;
	}

	function splitLiveJoinedText(text){
		var value = normalizeLiveText(text);
		var match = value.match(/^(.+?)\s+joined$/i);
		if (!match || !match[1]){ return null; }
		return {
			chatname: match[1].trim(),
			chatmessage: "joined"
		};
	}

	function findLiveMessageLeaf(leaves, chatname){
		var placeholderLeaf = null;
		for (var i = leaves.length - 1; i >= 0; i--){
			var leaf = leaves[i];
			var text = normalizeLiveText(leaf.textContent || "");
			if (!text){ continue; }
			if (chatname && (text.toLowerCase() === chatname.toLowerCase())){ continue; }
			if (isLivePlaceholderText(text)){
				if (!placeholderLeaf){ placeholderLeaf = leaf; }
				continue;
			}
			return leaf;
		}
		return placeholderLeaf;
	}

	function shouldDelayLivePlaceholder(row, chatmessage){
		if (!isLivePlaceholderText(chatmessage)){
			try {
				if (row && row.dataset){ delete row.dataset.ssPlaceholderRetries; }
			} catch(e){}
			return false;
		}
		try {
			if (!row || !row.dataset){ return false; }
			var retries = parseInt(row.dataset.ssPlaceholderRetries || "0", 10) || 0;
        if (retries < 20){
				row.dataset.ssPlaceholderRetries = "" + (retries + 1);
				return true;
			}
		} catch(e){}
		return false;
	}

	function extractLiveBadges(row, profileImg, messageLeaf){
		var badges = [];
		var seen = {};
		try {
			row.querySelectorAll("img[src]").forEach(function(img){
				if (!img || !img.src){ return; }
				if (profileImg && (img === profileImg)){ return; }
				var alt = ((img.alt || "") + "").toLowerCase();
				if ((alt.indexOf("profile picture") !== -1) || (alt.indexOf("profile photo") !== -1)){ return; }
				if (messageLeaf){
					if ((img === messageLeaf) || (messageLeaf.contains && messageLeaf.contains(img))){ return; }
					if (img.compareDocumentPosition && window.Node){
						var position = img.compareDocumentPosition(messageLeaf);
						if (!(position & window.Node.DOCUMENT_POSITION_FOLLOWING)){ return; }
					}
				}
				var src = img.src + "";
				if (!src || seen[src]){ return; }
				seen[src] = true;
				badges.push(src);
			});
		} catch(e){}
		return badges;
	}

	function parseLiveRow(row){
		if (!row || !row.querySelector){ return null; }

		var profileImg = getProfileImgFromRow(row) || row.querySelector("img[src]");
		var chatimg = profileImg ? (profileImg.src + "") : "";
		var chatname = findLiveUsername(row, profileImg);
		var chatmessage = "";
		var streamEvent = false;
		var messageLeaf = null;

		// Primary: row text begins with "<username>" - everything after is the
		// message. Works regardless of how Instagram wraps the spans.
		var fullText = normalizeLiveText(row.textContent || "");
		if (chatname && fullText.toLowerCase().indexOf(chatname.toLowerCase()) === 0){
			var rest = fullText.slice(chatname.length).trim();
			if (rest){
				// Look for the message span so we can preserve inline HTML (emoji imgs).
				var leaves = collectTextLeaves(row);
				var msgLeaf = findLiveMessageLeaf(leaves, chatname);
				messageLeaf = msgLeaf;
				chatmessage = msgLeaf ? getAllContentNodes(msgLeaf) : escapeHtml(rest);
			}
		}

		// Fallback: no alt-based name, or name didn't prefix the text.
		if (!chatname || !chatmessage){
			var leavesFb = collectTextLeaves(row);
			if (leavesFb.length >= 2){
				if (!chatname){ chatname = leavesFb[0].textContent.trim(); }
				if (!chatmessage){
					messageLeaf = findLiveMessageLeaf(leavesFb, chatname) || leavesFb[leavesFb.length - 1];
					chatmessage = getAllContentNodes(messageLeaf);
				}
			} else if (leavesFb.length === 1){
				var text = leavesFb[0].textContent.trim();
				var joinedParts = splitLiveJoinedText(text);
				if (joinedParts){
					chatname = joinedParts.chatname;
					messageLeaf = leavesFb[0];
					chatmessage = escapeHtml(joinedParts.chatmessage);
					streamEvent = true;
				} else {
					var split = text.indexOf(" ");
					if (split > 0){
						if (!chatname){ chatname = text.slice(0, split).trim(); }
						if (!chatmessage){
							messageLeaf = leavesFb[0];
							chatmessage = escapeHtml(text.slice(split + 1).trim());
							streamEvent = true;
						}
					}
				}
			}
		}

		chatname = (chatname || "").replace(/[,:\s]+$/, "").trim();
		chatmessage = (chatmessage || "").trim();

		if (!chatname || !chatmessage){ return null; }
		if (chatname.toLowerCase() === chatmessage.toLowerCase()){ return null; }

		if (chatmessage.toLowerCase() === "joined"){
			streamEvent = "joined";
			if (!settings.capturejoinedevent){ return null; }
		}

		return {
			chatname: escapeHtml(chatname),
			chatmessage: trimMessage(chatmessage),
			chatimg: chatimg,
			badges: extractLiveBadges(row, profileImg, messageLeaf),
			streamEvent: streamEvent
		};
	}

	function processLiveRow(row){
		if (!isExtensionOn){ return false; }
		var parsed = parseLiveRow(row);
		if (!parsed){ return false; }
		if (shouldDelayLivePlaceholder(row, parsed.chatmessage)){ return false; }
		if (consumeLiveRestDomComment(parsed.chatname, parsed.chatmessage)){ return true; }

		var data = {};
		data.chatname = parsed.chatname;
		data.chatbadges = parsed.badges || "";
		data.backgroundColor = "";
		data.textColor = "";
		data.chatmessage = parsed.chatmessage;
		data.chatimg = parsed.chatimg;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = "";
		data.event = parsed.streamEvent;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "instagramlive";

		sendOut(data, row);
		return true;
	}

	function setupLiveObserver() {
		if (liveObserver) { return; }
		if (!isLivePage()) { return; }
		var sections = document.querySelectorAll("section");
		var targetSection = null;
		for (var i = 0; i < sections.length; i++) {
			var section = sections[i];
			if (getProfileImgCandidates(section).length > 0) {
				targetSection = section;
				break;
			}
		}
		if (!targetSection) { return; }
		liveObserver = new MutationObserver(function(mutations) {
			var rowsToReprocess = new Set();
			mutations.forEach(function(mutation) {
				if (mutation.type === "characterData") {
					var parent = mutation.target.parentNode;
					if (!parent) { return; }
					var row = parent.closest("[data-ss-processed='live']");
					if (row) { rowsToReprocess.add(row); }
				}
				if (mutation.type === "childList" && mutation.addedNodes.length) {
					for (var j = 0; j < mutation.addedNodes.length; j++) {
						var node = mutation.addedNodes[j];
						if (node.nodeType !== 1) { continue; }
						if (node.dataset && node.dataset.ssProcessed === "live") {
							rowsToReprocess.add(node);
						} else if (node.querySelectorAll) {
							var rows = node.querySelectorAll("[data-ss-processed='live']");
							for (var k = 0; k < rows.length; k++) { rowsToReprocess.add(rows[k]); }
						}
					}
				}
			});
			if (rowsToReprocess.size) {
				rowsToReprocess.forEach(function(row) {
					try { delete row.dataset.ssProcessed; } catch(e){}
				});
				processLiveComments();
			}
		});
		liveObserver.observe(targetSection, {
			childList: true,
			subtree: true,
			characterData: true,
			characterDataOldValue: true
		});
	}

	function processLiveComments(){
		if (!isExtensionOn){ return; }
		if (isLivePage() && !liveObserver) { setupLiveObserver(); }
		findLiveRows().forEach(function(row){
			if (row.dataset && row.dataset.ssProcessed){ return; }
			if (processLiveRow(row)){
				try { row.dataset.ssProcessed = "live"; } catch(e){}
			}
		});
		liveRestState.pendingDomCommentFingerprints = [];
	}

	function checkViewers(){
		if (!(settings.showviewercount || settings.hypemode)){ return; }
		try {
			var icon = findViewerCountIcon();
			if (!icon){ return; }
			// Walk upward and look for a nearby numeric span in the header.
			var scope = icon.closest("header") || icon.parentElement;
			for (var depth = 0; scope && depth < 6; depth++){
				var spans = scope.querySelectorAll("span");
				for (var i = 0; i < spans.length; i++){
					var text = (spans[i].textContent || "").trim();
					if (!text){ continue; }
					if (/^\d[\d.,]*\s*[KM]?$/i.test(text)){
						var upper = text.toUpperCase();
						var multiplier = 1;
						if (upper.includes("K")){ multiplier = 1000; upper = upper.replace("K",""); }
						else if (upper.includes("M")){ multiplier = 1000000; upper = upper.replace("M",""); }
						var views = parseFloat(upper);
						if (!isNaN(views)){
							chrome.runtime.sendMessage(chrome.runtime.id, {
								message: {
									type: 'instagramlive',
									event: 'viewer_update',
									meta: views * multiplier
								}
							}, function(){});
							return;
						}
					}
				}
				scope = scope.parentElement;
			}
		} catch(e){}
	}

	function syncVideos(){
		document.querySelectorAll("video").forEach(function(v){
			if (videosMuted){
				v.muted = true;
				try { v.pause(); } catch(e){}
				v.controls = false;
			} else {
				v.controls = true;
			}
		});
	}

	// ---------- Instagram feed (non-live) ----------

	function extractProfileImg(scope){
		if (!scope){ return ""; }
		var img = scope.querySelector("img[alt*='profile picture'], img[alt*='profile photo']");
		if (img && img.src){ return img.src; }
		img = scope.querySelector("a[role='link'] img[src], [role='link'] > img[src]");
		return img ? img.src : "";
	}

	function getPathFromHref(href){
		if (!href){ return ""; }
		try {
			return (new URL(href, window.location.origin)).pathname || "";
		} catch(e){}
		return "";
	}

	function isProfilePath(path){
		if (!path){ return false; }
		var parts = path.split("/").filter(Boolean);
		if (parts.length !== 1){ return false; }
		var reserved = {
			p: true,
			reel: true,
			reels: true,
			explore: true,
			accounts: true,
			direct: true,
			stories: true,
			tv: true,
			channels: true,
			about: true,
			legal: true,
			privacy: true,
			terms: true,
			static: true,
			web: true,
			api: true,
			challenge: true
		};
		return !reserved[parts[0].toLowerCase()];
	}

	var lastProfileLiveClickPath = "";
	var lastProfileLiveClickTime = 0;

	function isElementVisible(element){
		if (!element){ return false; }
		try {
			var rect = element.getBoundingClientRect();
			if (!rect || !rect.width || !rect.height){ return false; }
			var style = window.getComputedStyle ? window.getComputedStyle(element) : null;
			if (style && ((style.display === "none") || (style.visibility === "hidden") || (style.opacity === "0"))){ return false; }
		} catch(e){}
		return true;
	}

	function closestClickable(element){
		var node = element;
		while (node && node !== document.body){
			if (node.getAttribute){
				var role = node.getAttribute("role");
				if ((role === "button") || (role === "link")){ return node; }
			}
			if (node.nodeName === "BUTTON" || node.nodeName === "A"){ return node; }
			node = node.parentElement;
		}
		return null;
	}

	function clickElement(element){
		if (!element){ return false; }
		try { element.scrollIntoView({ block: "center", inline: "center" }); } catch(e){}
		try {
			element.dispatchEvent(new MouseEvent("mouseover", { view: window, bubbles: true, cancelable: true }));
			element.dispatchEvent(new MouseEvent("mousedown", { view: window, bubbles: true, cancelable: true }));
			element.dispatchEvent(new MouseEvent("mouseup", { view: window, bubbles: true, cancelable: true }));
			element.dispatchEvent(new MouseEvent("click", { view: window, bubbles: true, cancelable: true }));
			return true;
		} catch(e){}
		try {
			element.click();
			return true;
		} catch(e){}
		return false;
	}

	function findProfileLiveButton(){
		var nodes = document.querySelectorAll("header span, header div, header button, header a");
		for (var i = 0; i < nodes.length; i++){
			var node = nodes[i];
			if (((node.textContent || "").trim().toUpperCase()) !== "LIVE"){ continue; }
			if (!isElementVisible(node)){ continue; }
			var clickable = closestClickable(node);
			if (!clickable || !isElementVisible(clickable)){ continue; }
			if (!clickable.querySelector("canvas") && !getProfileImgCandidates(clickable).length){ continue; }
			return clickable;
		}
		return null;
	}

	function maybeAutoOpenProfileLive(){
		if (!isSsappContext()){ return false; }
		if (isLivePage()){ return false; }
		var path = window.location.pathname || "";
		if (!isProfilePath(path)){ return false; }
		var now = Date.now();
		if ((lastProfileLiveClickPath === path) && ((now - lastProfileLiveClickTime) < 15000)){ return false; }
		var button = findProfileLiveButton();
		if (!button){ return false; }
		lastProfileLiveClickPath = path;
		lastProfileLiveClickTime = now;
		return clickElement(button);
	}

	function isCommentPermalink(path){
		return /^\/p\/[^\/]+\/c\/[^\/]+\/?$/i.test(path || "");
	}

	function extractCommentAuthorLink(scope){
		if (!scope || !scope.querySelectorAll){ return null; }
		var links = scope.querySelectorAll("a[href]");
		for (var i = 0; i < links.length; i++){
			var link = links[i];
			var path = getPathFromHref(link.getAttribute("href") || link.href);
			if (!isProfilePath(path)){ continue; }
			if ((link.textContent || "").trim()){ return link; }
		}
		return null;
	}

	function isMetaCommentText(text, authorName){
		if (!text){ return true; }
		var normalized = (text + "").replace(/\s+/g, " ").trim();
		if (!normalized){ return true; }
		if (authorName && (normalized.toLowerCase() === (authorName + "").toLowerCase())){ return true; }
		if (/^\d+\s*[smhdwy]$/i.test(normalized)){ return true; }
		if (/^\d+\s+likes?$/i.test(normalized)){ return true; }
		if (/^reply$/i.test(normalized)){ return true; }
		if (/^following$/i.test(normalized)){ return true; }
		if (/^view all \d+ repl(?:y|ies)$/i.test(normalized)){ return true; }
		if (normalized === "\u2022"){ return true; }
		return false;
	}

	function extractCommentMessageNode(scope, authorName){
		if (!scope || !scope.querySelectorAll){ return null; }
		var spans = scope.querySelectorAll("span[dir='auto']");
		for (var i = 0; i < spans.length; i++){
			var span = spans[i];
			if (!span){ continue; }
			if (span.querySelector && span.querySelector("time")){ continue; }
			if (span.closest && span.closest(COMMENT_PERMALINK_SELECTOR)){ continue; }
			var text = (span.textContent || "").trim();
			if (isMetaCommentText(text, authorName)){ continue; }
			return span;
		}
		return null;
	}

	function extractCommentContentImg(scope){
		if (!scope || !scope.querySelectorAll){ return ""; }
		var imgs = scope.querySelectorAll("img[src]");
		for (var i = 0; i < imgs.length; i++){
			var img = imgs[i];
			if (!img || !img.src){ continue; }
			var alt = ((img.alt || "") + "").toLowerCase();
			if ((alt.indexOf("profile picture") !== -1) || (alt.indexOf("profile photo") !== -1)){ continue; }
			var anchor = img.closest ? img.closest("a[href]") : null;
			if (anchor){
				var anchorPath = getPathFromHref(anchor.getAttribute("href") || anchor.href);
				if (isProfilePath(anchorPath)){ continue; }
			}
			return img.src + "";
		}
		return "";
	}

	function findCommentRootFromPermalink(link){
		if (!link){ return null; }
		var best = null;
		var node = link;
		for (var depth = 0; node && (depth < 16); depth++){
			node = node.parentElement;
			if (!node || !node.querySelectorAll){ break; }
			var permalinks = node.querySelectorAll(COMMENT_PERMALINK_SELECTOR);
			if (permalinks.length > 1){ break; }
			var authorLink = extractCommentAuthorLink(node);
			var authorName = authorLink ? ((authorLink.textContent || "").trim()) : "";
			if (!authorName){
				var authorImg = node.querySelector(PROFILE_IMG_SELECTOR);
				authorName = nameFromAlt(authorImg);
			}
			if (!authorName){ continue; }
			if (extractCommentMessageNode(node, authorName) || extractCommentContentImg(node)){
				best = node;
			}
		}
		return best;
	}

	function findFeedCommentNodes(){
		var nodes = [];
		var seen = new Set();
		var links = document.querySelectorAll(COMMENT_PERMALINK_SELECTOR);
		for (var i = 0; i < links.length; i++){
			var link = links[i];
			var path = getPathFromHref(link.getAttribute("href") || link.href);
			if (!isCommentPermalink(path)){ continue; }
			var root = findCommentRootFromPermalink(link);
			if (!root || seen.has(root)){ continue; }
			seen.add(root);
			nodes.push(root);
		}
		return nodes;
	}

	function processPost(ele){
		if (!ele || ele === window || !ele.querySelector){ return; }
		if (!isExtensionOn){ return; }
		if (ele.dataset && ele.dataset.ssProcessed){ return; }

		var name = "";
		var nameNode = ele.querySelector("header a[href][role='link'], header a[href]")
			|| ele.querySelector("a[href][role='link']");
		if (nameNode){ name = escapeHtml((nameNode.textContent || "").trim()); }
		if (!name){
			var nameImg = ele.querySelector("header img[alt*='profile picture']");
			name = nameFromAlt(nameImg);
			if (name){ name = escapeHtml(name); }
		}
		if (!name){ return; }

		var msg = "";
		var caption = ele.querySelector("h1")
			|| ele.querySelector("[data-testid='post-comment-root']")
			|| ele.querySelector("span[dir='auto']");
		if (caption){ msg = escapeHtml((caption.textContent || "").trim()); }
		msg = trimMessage(msg);

		var img = extractProfileImg(ele);

		var contentimg = "";
		var media = ele.querySelector("article img[srcset], [role='button'] img[alt][src]:not([alt*='profile'])");
		if (media && media.src){ contentimg = media.src; }

		if (ele.dataset){ ele.dataset.ssProcessed = "post"; }

		var data = {};
		data.chatname = name;
		data.chatbadges = "";
		data.backgroundColor = "";
		data.textColor = "";
		data.chatmessage = msg;
		data.chatimg = img;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = contentimg;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "instagram";

		if (!data.chatmessage && !data.contentimg){ return; }
		sendOut(data);
	}

	function processComment(ele){
		if (!ele || ele === window || !ele.querySelector){ return; }
		if (!isExtensionOn){ return; }
		if (ele.dataset && ele.dataset.ssProcessed){ return; }

		var nameNode = extractCommentAuthorLink(ele) || ele.querySelector("h3, a[href][role='link']");
		var rawName = nameNode ? ((nameNode.textContent || "").trim()) : "";
		if (!rawName){
			var nameImg = ele.querySelector(PROFILE_IMG_SELECTOR);
			rawName = nameFromAlt(nameImg);
		}
		var name = rawName;
		if (!name){ return; }
		name = escapeHtml(name);

		var msgNode = extractCommentMessageNode(ele, rawName) || (nameNode && nameNode.nextElementSibling) || ele.querySelector("span[dir='auto']");
		var msg = msgNode ? escapeHtml((msgNode.textContent || "").trim()) : "";
		msg = trimMessage(msg);

		var img = extractProfileImg(ele);
		var contentimg = extractCommentContentImg(ele);
		if (!msg && !contentimg){ return; }

		if (ele.dataset){ ele.dataset.ssProcessed = "comment"; }

		var data = {};
		data.chatname = name;
		data.chatbadges = "";
		data.backgroundColor = "";
		data.textColor = "";
		data.chatmessage = msg;
		data.chatimg = img;
		data.hasDonation = "";
		data.membership = "";
		data.contentimg = contentimg || "";
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		data.type = "instagram";

		sendOut(data);
	}

	function processFeed(){
		if (!isExtensionOn){ return; }
		try {
			document.querySelectorAll("article").forEach(function(node){
				if (!node.dataset || !node.dataset.ssProcessed){
					setTimeout(processPost, 100, node);
				}
			});
		} catch(e){}
		try {
			findFeedCommentNodes().forEach(function(node){
				if (!node.dataset || !node.dataset.ssProcessed){ processComment(node); }
			});
		} catch(e){}
		try {
			document.querySelectorAll("article ul ul").forEach(function(node){
				if (!node.dataset || !node.dataset.ssProcessed){ processComment(node); }
			});
		} catch(e){}
	}

	// ---------- Settings / messaging ----------

	// Capture can discover Live from page content. For typing, require a Live or post URL.
	function replyInputSelector(){
		var path = location.pathname;
		var live = path.match(/^\/([^/]+)\/live(?:\/\d+)?\/?$/i);
		if (live && isProfilePath("/" + live[1])){ return LIVE_COMMENT_INPUT_SELECTOR; }
		// The non-live comment capture switch does not control outgoing replies.
		// A post opened from a profile keeps the profile name in front: /name/p/id/.
		var post = path.match(/^\/(?:([^/]+)\/)?(?:p|reel|reels|tv)\/[^/]+(?:\/c\/[^/]+)?\/?$/i);
		if (post && (!post[1] || isProfilePath("/" + post[1]))){
			return POST_COMMENT_INPUT_SELECTOR;
		}
		return "";
	}

	function updateReplyDestination(){
		if (isSsappContext()){ return; }
		chrome.runtime.sendMessage(chrome.runtime.id, {
			cmd: "setReplyDestination", url: location.href, active: !!replyInputSelector()
		}, function(){ void chrome.runtime.lastError; });
	}

	chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true, settingsOnly: true }, function(response){
		if (chrome.runtime.lastError || !response){ return; }
		if ("settings" in response){ settings = response.settings || {}; }
		if ("state" in response){ isExtensionOn = !!response.state; }
		updateReplyDestination();
	});

	function simulateFocus(element) {
		try {
			element.dispatchEvent(new FocusEvent('focusin', { view: window, bubbles: true, cancelable: true }));
			element.dispatchEvent(new FocusEvent('focus', { view: window, bubbles: false, cancelable: true }));
		} catch(e){}
	}

	chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
		try {
			if ("getSource" === request){ sendResponse("instagram"); return; }
			if ("checkReplyDestination" === request){
				updateReplyDestination();
				sendResponse(true);
				return;
			}
			if ("focusChat" === request){
				var selector = replyInputSelector();
				var chatInput = selector && document.querySelector(selector);
				if (!chatInput || chatInput.disabled || chatInput.readOnly || !isElementVisible(chatInput)
					|| chatInput.closest('[aria-disabled="true"], [aria-readonly="true"]')){
					sendResponse(false);
					return;
				}
				chatInput.focus();
				if (document.activeElement === chatInput){ simulateFocus(chatInput); }
				sendResponse(document.activeElement === chatInput);
				return;
			}
			if (typeof request === "object" && request){
				if ("state" in request){ isExtensionOn = !!request.state; }
				if ("settings" in request){
					settings = request.settings || {};
					updateReplyDestination();
					sendResponse(true);
					return;
				}
				if ("muteWindow" in request){
					videosMuted = !!request.muteWindow;
					document.querySelectorAll("video").forEach(function(v){
						if (videosMuted){ v.muted = true; try { v.pause(); } catch(e){} }
						else { v.muted = false; try { v.play(); } catch(e){} }
					});
					sendResponse(true);
					return;
				}
			}
		} catch(e){}
		sendResponse(false);
	});

	// ---------- Main loop ----------

	console.log("Loaded Social Stream Ninja extension");

		setTimeout(function(){
			startNotifInboxPolling();
			setInterval(function(){
				try {
				if (isExtensionOn){
					checkOwnLive();
					if (isLivePage()){
						syncLiveRest();
						if (liveRestIsActive()){
							if (liveObserver) {
								liveObserver.disconnect();
								liveObserver = null;
							}
						} else {
							processLiveComments();
						}
					} else {
						syncLiveRest();
						maybeAutoOpenProfileLive();
						processFeed();
						if (liveObserver) {
							liveObserver.disconnect();
							liveObserver = null;
						}
					}
				}
				} catch(e){}

				syncVideos();

			if (isExtensionOn && (counter % 20 === 0) && !liveRestIsActive()){
				checkViewers();
			}
				counter++;
			}, 500);
		}, 1500);

})();
