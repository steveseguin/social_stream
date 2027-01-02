
// --- APPEND-ONLY: YouTube WSS status hooks (non-invasive) ---
(function(){
  try {
    if (window.__YT_WSS_STATUS_PATCH__) return; // idempotent
    window.__YT_WSS_STATUS_PATCH__ = true;

    var TAB_ID = (typeof window.__SSAPP_TAB_ID__ !== 'undefined') ? window.__SSAPP_TAB_ID__ : null;

    function __ssNotifyApp(status, message, meta){
      try {
        var payload = { wssStatus: { platform: 'youtube', status: status, message: message } };
        if (meta && typeof meta === 'object') {
          Object.keys(meta).forEach(function(key){
            if (typeof meta[key] !== 'undefined') payload.wssStatus[key] = meta[key];
          });
        }
        if (window.chrome && window.chrome.runtime && window.chrome.runtime.id) {
          window.chrome.runtime.sendMessage(window.chrome.runtime.id, payload, function(){});
        } else if (window.ninjafy && window.ninjafy.sendMessage) {
          window.ninjafy.sendMessage(null, payload, null, TAB_ID);
        } else {
          // Plain postMessage fallback
          var data = Object.assign({}, payload);
          if (TAB_ID !== null) data.__tabID__ = TAB_ID;
          window.postMessage(data, '*');
        }
      } catch(e) { /* noop */ }
    }

    // Optional: expose for upstream usage
    window.ssWssNotify = __ssNotifyApp;

    function hasPendingYouTubeAuthAttempt(){
      try {
        if (sessionStorage.getItem('youtubeOAuthState')) return true;
      } catch(_){}
      var storedState = '';
      try {
        storedState = localStorage.getItem('youtubeOAuthState') || '';
      } catch(_){
        return false;
      }
      if (!storedState) return false;
      try {
        var params = new URLSearchParams(location.search || '');
        var callbackState = params.get('state') || '';
        if (params.has('code') && callbackState && callbackState === storedState) return true;
      } catch(_){}
      try {
        localStorage.removeItem('youtubeOAuthState');
      } catch(_){}
      return false;
    }

    function hasRefreshableYouTubeAuth(){
      try {
        return !!localStorage.getItem('youtubeRefreshToken');
      } catch(_){
        return false;
      }
    }

    function shouldEmitYouTubeSigninRequired(){
      try {
        return !localStorage.getItem('youtubeOAuthToken') && !hasRefreshableYouTubeAuth() && !hasPendingYouTubeAuthAttempt();
      } catch(_){
        return false;
      }
    }

    function notifyYouTubeSigninRequired(){
      if (shouldEmitYouTubeSigninRequired()) {
        __ssNotifyApp('signin_required','Sign in with YouTube to continue');
      }
    }

    // 1) Initial sign-in check
    function initialCheck(){
      try {
        if (document.querySelector('.auth.resume-youtube')) {
          __ssNotifyApp('signin_required', 'Review the YouTube sign-in terms to continue');
        } else {
          notifyYouTubeSigninRequired();
        }
      } catch(_){}
    }

    // 2) Patch showAuthButton so signin_required only fires after refresh/auth attempts are exhausted.
    try {
      if (typeof showAuthButton === 'function') {
        var __ssOrigShowAuthButton = showAuthButton;
        showAuthButton = function(){
          var result = __ssOrigShowAuthButton.apply(this, arguments);
          try { notifyYouTubeSigninRequired(); } catch(_){}
          return result;
        };
      }
    } catch(_){}

    // 3) Watch for live chat connect/disconnect via global liveChatId
    function watchLiveChat(){
      try {
        var prev = null;
        setInterval(function(){
          try {
            var cur = (typeof window.liveChatId !== 'undefined') ? window.liveChatId : null;
            if (cur && !prev) __ssNotifyApp('connected','Connected to YouTube live chat');
            if (!cur && prev) __ssNotifyApp('disconnected','Disconnected from YouTube live chat');
            prev = cur;
          } catch(_){}
        }, 1500);
      } catch(_){}
    }

    // 4) Patch fetch for YouTube Data API errors and forward as error status
    function patchFetchErrors(){
      try {
        if (window.__ss_fetch_patched__) return; window.__ss_fetch_patched__ = true;
        var _orig = window.fetch;
        if (typeof _orig !== 'function') return;
        var lastAt = 0;
        var throttle = 3000; // 3s
        var ping = function(status, msg, meta){
          var now = Date.now();
          if (now - lastAt > throttle) { __ssNotifyApp('error', msg || ('YouTube API error: ' + status), meta); lastAt = now; }
        };
        window.fetch = async function(input, init){
          try {
            var res = await _orig(input, init);
            var url = (typeof input === 'string') ? input : (input && input.url) || '';
            if (url.indexOf('googleapis.com/youtube') !== -1 || url.indexOf('youtube.googleapis.com') !== -1){
              if (!res.ok){
                var msg = 'YouTube API ' + res.status;
                try {
                  var body = await res.clone().json().catch(function(){ return null; });
                  if (body && body.error) {
                    var emsg = body.error.message || '';
                    var reason = (body.error.errors && body.error.errors[0] && body.error.errors[0].reason) || '';
                    if (emsg) msg = emsg;
                    if (reason) msg += ' (' + reason + ')';
                  }
                } catch(e){}
                ping(res.status, msg);
              }
            }
            return res;
          } catch(e){
            var meta = null;
            if (e && e.name === 'AbortError') {
              meta = { recoverable: true, code: 'youtube_fetch_abort' };
            }
            ping('network_error', (e && e.message) ? e.message : 'Network error', meta);
            throw e;
          }
        };
      } catch(_){}
    }

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      setTimeout(initialCheck, 0);
    } else {
      document.addEventListener('DOMContentLoaded', function(){ setTimeout(initialCheck, 0); });
    }
    watchLiveChat();
    patchFetchErrors();
  } catch(e){}
})();
// --- END APPEND-ONLY BLOCK ---

function isTrustedTabBridgeEvent(event) {
	if (!event || event.source !== window) return false;
	if (event.origin && typeof window !== 'undefined' && window.location && event.origin !== window.location.origin) {
		return false;
	}
	return true;
}

var settings = {};

// Relay queue and throttling (avoid clobbering page globals)
var extensionRelayQueue = [];
const wordFilterPollMarker = Symbol('youtubeWordFilterPoll');
var isProcessingExtensionQueue = false;
var BATCH_SIZE = 5;
var BATCH_DELAY = 100; // ms between batches

var isExtensionOn = true;
var EMOTELIST = false;
var BTTV = false;
var SEVENTV = false;
var FFZ = false;
var currentVideoId = null;
var currentChannelId = null;

try {
	document.documentElement.setAttribute('data-ss-youtube-bridge', '1');
	document.documentElement.setAttribute('data-ss-youtube-word-poll', '1');
} catch (e) {}

function syncThirdPartyEmotesForContext() {
	if (!settings || typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
		return;
	}

	if (currentVideoId) {
		requestEmotesForVideo(currentVideoId, currentChannelId);
		return;
	}

	if (settings.bttv && !BTTV) {
		chrome.runtime.sendMessage(chrome.runtime.id, { getBTTV: true }, function (response) {
			if (chrome.runtime.lastError) {
				console.log('BTTV request error:', chrome.runtime.lastError.message);
			}
		});
	}
	if (settings.seventv && !SEVENTV) {
		chrome.runtime.sendMessage(chrome.runtime.id, { getSEVENTV: true }, function (response) {
			if (chrome.runtime.lastError) {
				console.log('7TV request error:', chrome.runtime.lastError.message);
			}
		});
	}
	if (settings.ffz && !FFZ) {
		chrome.runtime.sendMessage(chrome.runtime.id, { getFFZ: true }, function (response) {
			if (chrome.runtime.lastError) {
				console.log('FFZ request error:', chrome.runtime.lastError.message);
			}
		});
	}
}

function requestEmotesForVideo(videoId, channelId, options = {}) {
	if (!settings || typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) return;

	const normalizedVideoId = videoId ? String(videoId) : null;
	const normalizedChannelId = channelId ? String(channelId) : null;
	const contextChanged =
		normalizedVideoId !== currentVideoId ||
		normalizedChannelId !== currentChannelId;
	const force = !!options.force;
	const shouldReset = contextChanged || force;

	// Store current IDs
	currentVideoId = normalizedVideoId;
	currentChannelId = normalizedChannelId;

	if (shouldReset) {
		// Reset on context change (or forced refresh) even if all providers are currently disabled.
		EMOTELIST = false;
		BTTV = false;
		SEVENTV = false;
		FFZ = false;
	}

	const needsBttv = !!settings.bttv && (shouldReset || !BTTV);
	const needsSeventv = !!settings.seventv && (shouldReset || !SEVENTV);
	const needsFfz = !!settings.ffz && (shouldReset || !FFZ);

	if (!needsBttv && !needsSeventv && !needsFfz) {
		return;
	}

	if (needsBttv) {
		chrome.runtime.sendMessage(chrome.runtime.id, {
			getBTTV: true,
			url: "https://youtube.com/?v=" + normalizedVideoId,
			videoId: normalizedVideoId,
			channelId: normalizedChannelId
		}, function () {
			if (chrome.runtime.lastError) {
				console.log('BTTV request error:', chrome.runtime.lastError.message);
			}
		});
	}
	if (needsSeventv) {
		chrome.runtime.sendMessage(chrome.runtime.id, {
			getSEVENTV: true,
			videoId: normalizedVideoId,
			url: "https://youtube.com/?v=" + normalizedVideoId,
			channelId: normalizedChannelId
		}, function () {
			if (chrome.runtime.lastError) {
				console.log('7TV request error:', chrome.runtime.lastError.message);
			}
		});
	}
	if (needsFfz) {
		chrome.runtime.sendMessage(chrome.runtime.id, {
			getFFZ: true,
			videoId: normalizedVideoId,
			url: "https://youtube.com/?v=" + normalizedVideoId,
			channelId: normalizedChannelId
		}, function () {
			if (chrome.runtime.lastError) {
				console.log('FFZ request error:', chrome.runtime.lastError.message);
			}
		});
	}
}

function requestYouTubeEmoji(videoId, requestId = null) {
	if (!videoId) {
		return;
	}

	var payload = {
		getYouTubeEmoji: true,
		videoId: String(videoId)
	};
	if (requestId) {
		payload.requestId = String(requestId);
	}

	sendYouTubeBackgroundRequest(payload, 'YouTube emoji request');
}

function requestYouTubeRichChat(videoId, continuation = "", requestId = null, apiKey = "") {
	if (!videoId) {
		return;
	}

	var payload = {
		getYouTubeRichChat: true,
		videoId: String(videoId),
		continuation: continuation ? String(continuation) : "",
		apiKey: apiKey ? String(apiKey) : ""
	};
	if (requestId) {
		payload.requestId = String(requestId);
	}

	sendYouTubeBackgroundRequest(payload, 'YouTube rich chat request');
}

function sendYouTubeBackgroundRequest(payload, label) {
	try {
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
			chrome.runtime.sendMessage(chrome.runtime.id, payload, function () {
				if (chrome.runtime.lastError) {
					console.log(label + ' error:', chrome.runtime.lastError.message);
				}
			});
			return;
		}
		if (window.ninjafy && window.ninjafy.sendMessage) {
			var tabId = (typeof window.__SSAPP_TAB_ID__ !== "undefined") ? window.__SSAPP_TAB_ID__ : null;
			window.ninjafy.sendMessage(null, payload, null, tabId);
		}
	} catch (error) {
		console.log(label + ' error:', error && error.message ? error.message : error);
	}
}

function processExtensionQueue() {
	if (isProcessingExtensionQueue || extensionRelayQueue.length === 0) {
		return;
	}
	
	isProcessingExtensionQueue = true;
	
	// Keep a completed poll behind its chat rows, including when the queue stays busy.
	const poll = extensionRelayQueue[0][wordFilterPollMarker];
	let size = 1;
	while (!poll && size < BATCH_SIZE && size < extensionRelayQueue.length && !extensionRelayQueue[size][wordFilterPollMarker]) size++;
	var batch = extensionRelayQueue.splice(0, size);
	
	try {
		// Send batch or single message based on size
		var payload = batch.length === 1 ? { message: batch[0] } : { messages: batch };
		if (poll) payload = { cmd: 'youtubeWordFilterPoll', connection: poll.connection, through: poll.through };
			
		chrome.runtime.sendMessage(chrome.runtime.id, payload, function(response) {
			// Check for errors
			if (chrome.runtime.lastError) {
				console.warn('Runtime error:', chrome.runtime.lastError.message);
				// Log dropped messages but don't retry to avoid duplicates
				console.warn('Dropping messages due to error:', batch.length, 'messages');
			}
			
			isProcessingExtensionQueue = false;
			
			// Process next batch if there are more messages
			if (extensionRelayQueue.length > 0) {
				setTimeout(processExtensionQueue, BATCH_DELAY);
			}
		});
	} catch(e) {
		console.error('Error sending message batch to Social Stream Ninja:', e);
		// Log dropped messages but don't retry to avoid duplicates
		console.warn('Dropping messages due to exception:', batch.length, 'messages');
		isProcessingExtensionQueue = false;
		
		// Continue processing remaining messages
		if (extensionRelayQueue.length > 0) {
			setTimeout(processExtensionQueue, BATCH_DELAY);
		}
	}
}

window.addEventListener('youtubeWordFilterPoll', function(e) {
	if (!e.detail || typeof e.detail.connection !== 'string' || !Number.isFinite(e.detail.through)) return;
	extensionRelayQueue.push({ [wordFilterPollMarker]: e.detail });
	if (!isProcessingExtensionQueue) setTimeout(processExtensionQueue, 10);
});

window.addEventListener('youtubeMessage', function(e) {
	if (e.detail) {
		// Standard capture also has message IDs. Mark API rows here before batching
		// so the local history override never extends their retention.
		const row = e.detail;
		if ((row.type === 'youtube' || row.type === 'youtubeshorts') &&
			(row.chatname || row.chatmessage || row.hasDonation) && (row.meta == null || typeof row.meta === 'object')) {
			row.meta = { ...row.meta, youtubeApi: true };
		}
		// Add to queue instead of sending immediately
		extensionRelayQueue.push(e.detail);
		
		// Start processing if not already running
		if (!isProcessingExtensionQueue) {
			// Small delay to allow more messages to accumulate
			setTimeout(processExtensionQueue, 10);
		}
	}
});

window.addEventListener('youtubeDelete', function(e) {
	if (!e.detail) {
		return;
	}
	extensionRelayQueue = extensionRelayQueue.filter(function(message) {
		if (message[wordFilterPollMarker]) return true;
		if (e.detail.meta && e.detail.meta.messageId) return String(message.meta && message.meta.messageId) !== String(e.detail.meta.messageId);
		if (e.detail.userid) return message.userid !== e.detail.userid;
		return message.chatname !== e.detail.chatname;
	});
	try {
		chrome.runtime.sendMessage(chrome.runtime.id, { delete: e.detail }, function() {
			if (chrome.runtime.lastError) {
				console.warn('Runtime error forwarding delete to Social Stream Ninja:', chrome.runtime.lastError.message);
			}
		});
	} catch (err) {
		console.error('Error forwarding delete event:', err);
	}
});
window.addEventListener('youtubeVideoChanged', function(e) {
	if (e.detail && (e.detail.videoId || e.detail.channelId)) {
		console.log('Video changed:', e.detail);
		requestEmotesForVideo(e.detail.videoId, e.detail.channelId);
	}
});

window.addEventListener('youtubeCaptionResult', function(e) {
	if (!e.detail || typeof e.detail.requestId !== 'string') return;
	chrome.runtime.sendMessage(chrome.runtime.id, { youtubeCaptionResult: e.detail }, function() {
		chrome.runtime.lastError;
	});
});

window.addEventListener('youtubeEmojiRequest', function(e) {
	if (!e.detail || !e.detail.videoId) {
		return;
	}
	requestYouTubeEmoji(e.detail.videoId, e.detail.requestId || null);
});

window.addEventListener('youtubeRichChatRequest', function(e) {
	if (!e.detail || !e.detail.videoId) {
		return;
	}
	requestYouTubeRichChat(e.detail.videoId, e.detail.continuation || "", e.detail.requestId || null, e.detail.apiKey || "");
});

function deepMerge(target, source) {
  for (let key in source) {
	if (source.hasOwnProperty(key)) {
	  if (typeof source[key] === 'object' && source[key] !== null) {
		target[key] = target[key] || {};
		deepMerge(target[key], source[key]);
	  } else {
		target[key] = source[key];
	  }
	}
  }
  return target;
}


function mergeEmotes() { // BTTV takes priority over 7TV in this all.
	EMOTELIST = {};
	
	if (BTTV) {
		if (settings.bttv) {
			try {
				if (BTTV.channelEmotes) {
					EMOTELIST = BTTV.channelEmotes;
				}
				if (BTTV.sharedEmotes) {
					EMOTELIST = deepMerge(BTTV.sharedEmotes, EMOTELIST);
				}
				if (BTTV.globalEmotes) {
					EMOTELIST = deepMerge(BTTV.globalEmotes, EMOTELIST);
				}
			} catch (e) {console.warn(e);}
		}
	}
	if (SEVENTV) {
		if (settings.seventv) {
			try {
				if (SEVENTV.channelEmotes) {
					EMOTELIST = deepMerge(SEVENTV.channelEmotes, EMOTELIST);
				}
			} catch (e) {}
			try {
				if (SEVENTV.globalEmotes) {
					EMOTELIST = deepMerge(SEVENTV.globalEmotes, EMOTELIST);
				}
			} catch (e) {}
		}
	}
	if (FFZ) {
		if (settings.ffz) {
			try {
				if (FFZ.channelEmotes) {
					EMOTELIST = deepMerge(FFZ.channelEmotes, EMOTELIST);
				}
			} catch (e) {}
			try {
				if (FFZ.globalEmotes) {
					EMOTELIST = deepMerge(FFZ.globalEmotes, EMOTELIST);
				}
			} catch (e) {}
		}
	}
	if (EMOTELIST){
		window.dispatchEvent(new CustomEvent('settingsChanged', {
			detail: { EMOTELIST: EMOTELIST },
			bubbles: true
		}));
	}
}


chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
	try {
		if (request?.type === "SSN_STREAM_INFO") return window.SSNStreamEditor.forward(request, sendResponse);
		if (window.SSNStreamEditor?.only) { sendResponse(false); return; }
		if ("getSource" == request) {
			sendResponse("youtube");
			return;
		}
		if ("getYouTubeVideoId" == request) {
			sendResponse(document.documentElement.dataset.youtubeVideoId || "");
			return;
		}
		if ("focusChat" == request) {
			document.querySelector('#input-text').focus();
			sendResponse(true);
			return;
		}
		if (request && request.__ssappSendToTab) {
			request = request.__ssappSendToTab;
		}
		if (typeof request === "object") {
			if ("state" in request) {
				isExtensionOn = request.state;
			}
			if ("settings" in request) {
				settings = request.settings;
				
				// Send all settings to the page
				window.dispatchEvent(new CustomEvent('settingsChanged', {
					detail: { settings: settings },
					bubbles: true
				}));
				
				sendResponse(true);
				syncThirdPartyEmotesForContext();
				return;
			}
			if ("SEVENTV" in request) {
				SEVENTV = request.SEVENTV;
				sendResponse(true);
				mergeEmotes();
				return;
			}
			if ("BTTV" in request) {
				BTTV = request.BTTV;
				sendResponse(true);
				mergeEmotes();
				return;
			}
			if ("FFZ" in request) {
				FFZ = request.FFZ;
				sendResponse(true);
				mergeEmotes();
				return;
			}
			if ("youtubeEmoji" in request) {
				window.dispatchEvent(new CustomEvent('youtubeEmojiLoaded', {
					detail: {
						youtubeEmoji: request.youtubeEmoji,
						requestId: request.requestId || null,
						videoId: request.videoId || null
					},
					bubbles: true
				}));
				sendResponse(true);
				return;
			}
			if ("youtubeRichChat" in request) {
				window.dispatchEvent(new CustomEvent('youtubeRichChatLoaded', {
					detail: {
						youtubeRichChat: request.youtubeRichChat,
						requestId: request.requestId || null,
						videoId: request.videoId || null
					},
					bubbles: true
				}));
				sendResponse(true);
				return;
			}
			if (request.type === 'SOURCE_CONTROL') {
				if (request.control === 'banCommand' || request.control === 'moderateSender' || request.control === 'timeoutUser') {
					const requestId = 'ban-' + Date.now() + '-' + Math.random().toString(36).slice(2);
					const finish = result => {
						clearTimeout(timer);
						window.removeEventListener('sourceControlResult', listener);
						sendResponse(result);
					};
					const listener = e => {
						if (e.detail && e.detail.requestId === requestId) finish(e.detail.result);
					};
					const timer = setTimeout(() => finish({ ok: false, unconfirmed: true, message: 'No moderation confirmation received. Check YouTube before trying again.' }), 30000);
					window.addEventListener('sourceControlResult', listener);
					window.dispatchEvent(new CustomEvent('sourceControlMessage', { detail: Object.assign({}, request, { requestId }), bubbles: true }));
					return true;
				}
				window.dispatchEvent(new CustomEvent('sourceControlMessage', {
					detail: request,
					bubbles: true
				}));
				sendResponse(true);
				return;
			}
			if (request.type === 'SEND_MESSAGE' && typeof request.message === 'string') {
				window.dispatchEvent(new CustomEvent('sendExtensionMessage', {
					detail: { message: request.message, youtubeReplyVideoId: request.youtubeReplyVideoId, captionRequestId: request.captionRequestId },
					bubbles: true
				}));
				sendResponse(true);
				return;
			}
		}
	} catch(e) {
		console.error('Error handling Chrome message:', e);
	}
	sendResponse(false);
});

try {
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response) {
		console.log(response);
		if (chrome.runtime.lastError) {
			console.log('getSettings error:', chrome.runtime.lastError.message);
			return;
		}
		if (!response) return;
		
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if ("settings" in response) {
			settings = response.settings;
			
			// Send all settings to the page
			window.dispatchEvent(new CustomEvent('settingsChanged', {
				detail: { settings: settings },
				bubbles: true
			}));
			syncThirdPartyEmotesForContext();
		}
		if ("state" in response) {
			isExtensionOn = response.state;
		}
	});
} catch(e) {
	console.error('Error requesting settings from extension:', e);
}

console.log("INJECTED YOUTUBE INTEGRATION");

// Handle messages from preload-mock.js which uses window.postMessage instead of chrome.runtime
// This is needed when chrome.runtime is deleted for Kasada bypass
window.addEventListener('message', function(event) {
	if (!isTrustedTabBridgeEvent(event)) return;
	if (!event.data || typeof event.data !== 'object') return;
	if (!event.data.__ssappSendToTab) return;

	var request = event.data.__ssappSendToTab;
	if (request.type === 'SOURCE_CONTROL') {
		window.dispatchEvent(new CustomEvent('sourceControlMessage', {
			detail: request,
			bubbles: true
		}));
		return;
	}
	if (request.type === 'SEND_MESSAGE' && typeof request.message === 'string') {
		window.dispatchEvent(new CustomEvent('sendExtensionMessage', {
			detail: { message: request.message, youtubeReplyVideoId: request.youtubeReplyVideoId, captionRequestId: request.captionRequestId },
			bubbles: true
		}));
	}
});
