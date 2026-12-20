(function() {
	function pushMessage(data) {
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, {
				"message": data
			}, function(e) {});
		} catch (e) {}
	}

	// Cache avatar classification results, but keep it bounded on long sessions.
	const imageCache = new Map();
	const MAX_IMAGE_CACHE_ENTRIES = 250;

	function setImageCacheEntry(url, value) {
		if (!url) return;
		if (imageCache.has(url)) {
			imageCache.delete(url);
		}
		imageCache.set(url, value);
		if (imageCache.size > MAX_IMAGE_CACHE_ENTRIES) {
			const oldestKey = imageCache.keys().next().value;
			if (oldestKey) {
				imageCache.delete(oldestKey);
			}
		}
	}

	function getImageInfo(imgOrUrl) {
		return new Promise((resolve, reject) => {
			let url;
			if (imgOrUrl instanceof SVGImageElement) {
				url = imgOrUrl.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
			} else if (typeof imgOrUrl === 'string') {
				url = imgOrUrl;
			} else {
				return reject(new Error('Invalid input'));
			}

			// Check if the image URL is already in the cache
			if (imageCache.has(url)) {
				const cachedValue = imageCache.get(url);
				imageCache.delete(url);
				imageCache.set(url, cachedValue);
				return resolve(cachedValue);
			}

			const checkImage = (blob, img) => {
				const isGeneric = img.naturalWidth === 32 && img.naturalHeight === 32 && blob.size >= 800 && blob.size <= 900;
				setImageCacheEntry(url, isGeneric);
				resolve(isGeneric);
			};

			const fetchImage = (url) => {
				fetch(url)
					.then(response => response.blob())
					.then(blob => {
						const img = new Image();
						const objectUrl = URL.createObjectURL(blob);
						const cleanupObjectUrl = () => {
							try {
								URL.revokeObjectURL(objectUrl);
							} catch (e) {}
							img.onload = null;
							img.onerror = null;
						};
						img.onload = () => {
							try {
								checkImage(blob, img);
							} finally {
								cleanupObjectUrl();
							}
						};
						img.onerror = () => {
							cleanupObjectUrl();
							setImageCacheEntry(url, false);
							reject(new Error('Failed to load image'));
						};
						img.src = objectUrl;
					})
					.catch(() => {
						setImageCacheEntry(url, false);
						reject(new Error('Failed to fetch image'));
					});
			};

			fetchImage(url);
		});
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


	function isEmoji(char) {
		const emojiRegex = /(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u;
		return emojiRegex.test(char);
	}
	
	// Local textonly suppresses captured element markup; settings.textonlymode also controls text escaping.
	// A helper override is not the outbound flag: only a literal chatmessage may be sent with data.textonly=true.
	function getAllContentNodes(element, textonly=false) { // takes an element.
		var resp = "";
		
		if (!element){return resp;}
		
		if (!element.childNodes || !element.childNodes.length){
			if (element.textContent){
				return escapeHtml(element.textContent) || "";
			} else {
				return "";
			}
		}
		
		if (element.ariaLabel){return "";} // this implies we're on the wrong path.
		
		if (element.skip){return "";}
		
		
		element.childNodes.forEach(node=>{
			if (node.childNodes.length){
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				resp += getAllContentNodes(node, textonly)
			} else if ((node.nodeType === 3) && node.textContent && (node.textContent.trim().length > 0)){
				resp += escapeHtml(node.textContent);
			} else if (node.nodeType === 1){
				node.skip = true; // facebook specific need
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (!settings.textonlymode && !textonly){
					if ((node.nodeName == "IMG") && node.src){
						node.src = node.src+"";
						node.removeAttribute("width");
						node.removeAttribute("height");
					}
					resp += node.outerHTML;
				} else if (node.nodeName == "IMG"){
					if (node.alt && isEmoji(node.alt)){
						resp += escapeHtml(node.alt);
					}
				}
			}
		});
		return resp;
	}

	function normalizeFacebookText(value) {
		return (value || "").replace(/\s+/g, " ").trim();
	}

	function urlParamEnabled(name) {
		try {
			var params = new URLSearchParams(window.location.search || "");
			if (!params.has(name)) {
				return false;
			}
			var value = (params.get(name) || "").toLowerCase();
			return value !== "0" && value !== "false" && value !== "off";
		} catch (e) {
			return false;
		}
	}

	var facebookLiveDiscovery = {
		status: "idle",
		attempts: 0,
		lastCheckedAt: 0,
		candidateUrl: "",
		candidateScore: 0
	};
	try {
		window.__ssnFacebookLiveDiscovery = facebookLiveDiscovery;
	} catch (e) {}

	var FACEBOOK_RECOVERY_SEEN_KEY = "ssnFacebookRecoverySeenV1";
	var FACEBOOK_RECOVERY_RELOAD_KEY = "ssnFacebookRecoveryReloadV1";
	var FACEBOOK_READER_CURSOR_KEY = "ssnFacebookReaderCursor";
	var FACEBOOK_STALE_REFRESH_MS = 120000;
	var facebookReader = null;
	var nextFacebookVideoCheck = 0;
	var canResumeFacebookReader = true;
	var FACEBOOK_RECOVERY_REPLAY_WINDOW_MS = 30000;
	var MAX_FACEBOOK_RECOVERY_KEYS = 500;
	// Facebook rebuilds the comment DOM after a recovery reload. sessionStorage survives
	// that reload in this tab, letting us recognize rows that were already sent without
	// leaking the history into unrelated tabs or future browser sessions.
	var facebookRecoverySeen = new Set();
	var facebookRecoveryStartedAt = Date.now();
	var facebookLastArticleChangeAt = Date.now();
	var facebookRecoveryReplay = urlParamEnabled("ssnfbrefresh");
	var facebookRecoveryState = {
		status: "idle",
		seen: 0,
		reloads: 0,
		lastArticleChangeAt: facebookLastArticleChangeAt,
		lastReloadAt: 0
	};
	try {
		var storedFacebookRecoveryKeys = JSON.parse(sessionStorage.getItem(FACEBOOK_RECOVERY_SEEN_KEY) || "[]");
		if (Array.isArray(storedFacebookRecoveryKeys)) {
			storedFacebookRecoveryKeys.slice(-MAX_FACEBOOK_RECOVERY_KEYS).forEach(function(key) {
				if (key) facebookRecoverySeen.add(String(key));
			});
		}
		var storedFacebookReload = JSON.parse(sessionStorage.getItem(FACEBOOK_RECOVERY_RELOAD_KEY) || "{}");
		facebookRecoveryState.reloads = parseInt(storedFacebookReload.count || 0, 10) || 0;
		facebookRecoveryState.lastReloadAt = parseInt(storedFacebookReload.at || 0, 10) || 0;
	} catch (e) {}
	facebookRecoveryState.seen = facebookRecoverySeen.size;
	try {
		window.__ssnFacebookRecovery = facebookRecoveryState;
	} catch (e) {}

	function getFacebookRecoveryRowKey(ele) {
		try {
			// On Facebook's live-video layout, the article or its parent normally carries
			// the stable comment ID. Prefer that identity: generated descendant IDs and
			// visible timestamps can change whenever Facebook rebuilds the same comment.
			var rowId = ele.id || (ele.parentNode && ele.parentNode.id) || "";
			if (!rowId) {
				var identified = ele.querySelector("[id]");
				rowId = identified ? identified.id : "";
			}
			if (rowId && !String(rowId).startsWith("client:")) {
				return "id:" + String(rowId);
			}
			// Text is only a last-resort key for Facebook layouts that expose no usable
			// row ID. Keep relative time out of it because that text changes after reload.
			var text = normalizeFacebookText(ele.innerText || ele.textContent || "")
				.replace(/\b\d+\s*(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?|[smhdw])\b/gi, "")
				.trim();
			return text ? "text:" + text.slice(0, 700) : "";
		} catch (e) {
			return "";
		}
	}

	function facebookVideoId() {
		if (!/^https:\/\/(?:(?:www|m|web)\.)?facebook\.com\//i.test(location.href)) return "";
		var path = location.pathname;
		var video = path.match(/^\/(?:[^/]+\/)?videos\/(?:[^/]+\/)?(\d+)\/?$/i);
		if (video) return video[1];
		var id = new URLSearchParams(location.search).get("v");
		return /^\/(?:watch(?:\/live)?\/?|video\.php)$/.test(path) && /^\d+$/.test(id) ? id : "";
	}

	function facebookCommentId(value, videoId) {
		if (!value || !videoId) return "";
		try {
			var match = atob(value).match(/^comment:(\d+)_(\d+)$/);
			return match && match[1] === videoId ? match[2] : "";
		} catch (e) { return ""; }
	}

	function facebookArticleId(article, videoId) {
		if (!videoId) return "";
		var id = facebookCommentId(article.id, videoId) || facebookCommentId(article.parentElement && article.parentElement.id, videoId);
		if (id) return id;
		var link = article.querySelector('a[href*="comment_id="]');
		if (!link) return "";
		var url = new URL(link.href);
		if (url.origin !== location.origin || (url.pathname !== location.pathname && !url.pathname.split("/").includes(videoId) &&
			url.searchParams.get("v") !== videoId)) return "";
		var params = url.searchParams;
		var comment = params.get("reply_comment_id") || params.get("comment_id");
		return /^\d+$/.test(comment) ? comment : "";
	}

	// Use the creation time and publication state Facebook supplies for this
	// broadcast. A pinned comment can reappear with a different HTML element ID.
	function readFacebookVideoMetadata(videoId) {
		var comments = new Map();
		var live = null;
		function visit(node) {
			if (!node || typeof node !== "object") return;
			// The comments panel can hide the live label. Ignore other videos on the page.
			if (node.id === videoId && node.broadcast_status) {
				if (node.broadcast_status === "LIVE" && node.is_live_streaming === true && live !== false) live = true;
				if (node.broadcast_status !== "LIVE" && node.is_live_streaming === false) live = false;
			}
			if (node.__typename === "Comment") {
				var id = facebookCommentId(node.id, videoId);
				if (id && node.created_time) {
					comments.set(id, { at: Number(node.created_time) * 1000, text: node.body && node.body.text,
						hidden: !!(node.is_hidden_by_viewer || node.is_deleted || node.is_removed) });
				}
			}
			for (var key in node) if (node[key] && typeof node[key] === "object") visit(node[key]);
		}
		document.querySelectorAll('script[type="application/json"]').forEach(function(script) {
			var text = script.textContent;
			if ((text.includes('"created_time"') && text.includes('"Comment"')) ||
				(text.includes('"broadcast_status"') && text.includes(videoId))) {
				try { visit(JSON.parse(text)); } catch (e) {}
			}
		});
		return { comments: comments, live: live };
	}

	async function readFacebookChatSnapshot(options) {
		if (facebookVideoId() !== options.videoId) return null;
		settings = options;
		var deadline = Date.now() + 6000;
		var result = new Map();
		do {
			var video = readFacebookVideoMetadata(options.videoId);
			var metadata = video.comments;
			var articles = document.querySelectorAll('[role="article"]');
			if (metadata.size && articles.length) {
				for (var article of articles) {
					var id = facebookArticleId(article, options.videoId);
					var comment = metadata.get(id);
					if (!comment || comment.hidden || comment.at < options.since || result.has(id)) continue;
					var data = await processMessage(article, true, comment.text);
					if (data && typeof data === "object") result.set(id, { id: id, at: comment.at, data: data });
				}
				var waiting = Array.from(metadata.entries()).some(function(entry) {
					return !entry[1].hidden && entry[1].at >= options.since && !result.has(entry[0]);
				});
				if (!waiting) break;
			}
			await sleep(450);
		} while (Date.now() < deadline && facebookVideoId() === options.videoId);
		if (facebookVideoId() !== options.videoId) return null;
		// An ended video can have no comments. Keep the desktop bridge's array format.
		var ended = video.live === false ? [{ ended: true, videoId: options.videoId }] : [];
		if (!metadata.size || !articles.length) return ended.length ? ended : null;
		var visible = new Set(Array.from(document.querySelectorAll('[role="article"]'), function(article) {
			return facebookArticleId(article, options.videoId);
		}));
		return ended.concat(Array.from(result.values()).filter(function(row) {
			return visible.has(row.id) && metadata.has(row.id) && !metadata.get(row.id).hidden;
		}).sort(function(a, b) { return a.at - b.at; }));
	}

	function rememberFacebookRecoveryRow(key) {
		if (!key || facebookRecoverySeen.has(key)) {
			return false;
		}
		facebookRecoverySeen.add(key);
		while (facebookRecoverySeen.size > MAX_FACEBOOK_RECOVERY_KEYS) {
			facebookRecoverySeen.delete(facebookRecoverySeen.values().next().value);
		}
		facebookRecoveryState.seen = facebookRecoverySeen.size;
		try {
			sessionStorage.setItem(FACEBOOK_RECOVERY_SEEN_KEY, JSON.stringify(Array.from(facebookRecoverySeen)));
		} catch (e) {}
		return true;
	}

	function shouldProcessFacebookArticle(ele, processedCount, replayExisting) {
		if (facebookReader && facebookReader.id === facebookVideoId()) {
			var id = facebookArticleId(ele, facebookReader.id);
			var comment = facebookReader.metadata.get(id);
			if (comment && comment.hidden) return false;
			if (!facebookReader.replay && id) {
				if (facebookRecoverySeen.has("comment:" + facebookReader.id + "_" + id) ||
					(comment && comment.at < facebookReader.since)) return false;
				if (comment) return true;
			}
		}
		var key = getFacebookRecoveryRowKey(ele);
		var wasSeen = key ? facebookRecoverySeen.has(key) : false;
		if (facebookRecoveryReplay && wasSeen) {
			return false;
		}
		var shouldProcess = processedCount > 3 || replayExisting || facebookRecoveryReplay;
		if (!shouldProcess) {
			rememberFacebookRecoveryRow(key);
		}
		return shouldProcess;
	}

	function markFacebookArticleProcessed(ele) {
		var key = getFacebookRecoveryRowKey(ele);
		var wasSeen = key ? facebookRecoverySeen.has(key) : false;
		rememberFacebookRecoveryRow(key);
		if (!wasSeen) {
			facebookLastArticleChangeAt = Date.now();
			facebookRecoveryState.lastArticleChangeAt = facebookLastArticleChangeAt;
		}
	}

	function queueFacebookArticle(ele, articleKey, processedCount, replayExisting) {
		if (!shouldProcessFacebookArticle(ele, processedCount, replayExisting)) {
			return;
		}
		Promise.resolve(processMessage(ele)).then(function(sent) {
			if (sent) {
				markFacebookArticleProcessed(ele);
				return;
			}
			try {
				delete ele.dataset.set123;
			} catch (e) {}
			if (articleKey) {
				var index = dupCheck.indexOf(articleKey);
				if (index > -1) {
					dupCheck.splice(index, 1);
				}
			}
		}).catch(function() {
			try {
				delete ele.dataset.set123;
			} catch (e) {}
			if (articleKey) {
				var index = dupCheck.indexOf(articleKey);
				if (index > -1) {
					dupCheck.splice(index, 1);
				}
			}
		});
	}

	function isElectronFacebookSource() {
		try {
			return window.__SSAPP_TAB_ID__ !== undefined || !!(window.ninjafy || window.__ssapp);
		} catch (e) {
			return false;
		}
	}

	function isFacebookProducerPage() {
		return location.href.includes("/live/producer/") ||
			(/(^|\.)facebook\.com$/i.test(location.hostname) && /\/live\/producer\/?$/i.test(location.pathname));
	}

	function isFacebookStudioPage() {
		return isFacebookProducerPage() || /(^|\.)business\.facebook\.com$/i.test(location.hostname) ||
			(/(^|\.)facebook\.com$/i.test(location.hostname) &&
			 /^\/(?:creatorstudio|creator_studio|live_producer|live\/(?:studio|create)|gaming\/streamer|professional_dashboard|business)(?:\/|$)/i.test(location.pathname));
	}

	function isFacebookVideoPage() {
		try {
			var href = window.location.href;
			// Keep legacy video links and recognize watch and video.php links with other parameters before v.
			return href.includes("/videos/") || href.includes("?v=") || href.includes("/watch/live/") || !!facebookVideoId();
		} catch (e) {
			return false;
		}
	}

	function claimFacebookComment(reader, id) {
		var key = "comment:" + reader.id + "_" + id;
		// Keep the whole overlap between snapshots, even when a burst exceeds the
		// bounded history saved across reloads. Separate IDs can have identical text.
		var now = Date.now();
		for (var entry of reader.recent) {
			if (entry[1] >= now - 180000) break;
			reader.recent.delete(entry[0]);
		}
		if (reader.recent.has(id) || (!reader.replay && facebookRecoverySeen.has(key))) return false;
		reader.recent.set(id, now);
		rememberFacebookRecoveryRow(key);
		return true;
	}

	function saveFacebookReaderCursor(reader) {
		try {
			sessionStorage.setItem(FACEBOOK_READER_CURSOR_KEY, JSON.stringify({
				id: reader.id, since: reader.since, recent: Array.from(reader.recent)
			}));
		} catch (e) {}
	}

	function maybeRefreshStalledFacebookChat(videoPage) {
		var reader = facebookReader && facebookReader.id === facebookVideoId() ? facebookReader : null;
		var eligible = isExtensionOn && isElectronFacebookSource() && videoPage && !isFacebookStudioPage();
		var liveLabel = eligible && hasFacebookCurrentLiveSignal();
		if (!eligible || (!liveLabel && !(reader && reader.live))) {
			facebookRecoveryState.status = "inactive";
			return false;
		}
		var now = Date.now();
		var lastActivityAt = Math.max(facebookLastArticleChangeAt, facebookRecoveryState.lastReloadAt || 0);
		if (reader) {
			if (!reader.pending && now >= reader.next && now - facebookLastArticleChangeAt >= 20000) {
				reader.pending = true;
				window.ninjafy.readFacebookLiveChat({
					videoId: reader.id, since: reader.since, textonlymode: !!settings.textonlymode, excludeReplyingTo: !!settings.excludeReplyingTo
				}).then(function(rows) {
					if (reader !== facebookReader || facebookVideoId() !== reader.id || !isExtensionOn) return;
					reader.working = Array.isArray(rows);
					if (!reader.working) return;
					if (rows[0] && rows[0].ended && rows[0].videoId === reader.id) {
						reader.live = false;
						if (!liveLabel) return;
					}
					var recovered = 0;
					for (var row of rows) {
						if (!/^\d+$/.test(row.id) || !(row.at >= reader.since) || !row.data || row.data.type !== "facebook") continue;
						if (claimFacebookComment(reader, row.id)) {
							pushMessage(row.data);
							recovered++;
						}
					}
					facebookRecoveryState.recovered = (facebookRecoveryState.recovered || 0) + recovered;
					reader.since = Math.max(reader.since, now - 60000);
					saveFacebookReaderCursor(reader);
					reader.delay = recovered ? 15000 : Math.min(60000, reader.delay + 10000);
				}).catch(function() { reader.working = false; }).finally(function() {
					reader.pending = false;
					reader.next = Date.now() + (reader.working ? reader.delay : 45000);
				});
			}
			// Never reload the source on the strength of its initial metadata alone.
			if (!liveLabel || reader.pending || reader.working) {
				facebookRecoveryState.status = reader.pending ? "checking" : "watching";
				return false;
			}
		}
		if (now - lastActivityAt < FACEBOOK_STALE_REFRESH_MS) {
			facebookRecoveryState.status = "watching";
			return false;
		}
		facebookRecoveryState.status = "reloading";
		facebookRecoveryState.reloads += 1;
		facebookRecoveryState.lastReloadAt = now;
		try {
			sessionStorage.setItem(FACEBOOK_RECOVERY_RELOAD_KEY, JSON.stringify({
				count: facebookRecoveryState.reloads,
				at: now
			}));
			var parsed = new URL(window.location.href);
			parsed.searchParams.set("ssnfbrefresh", "1");
			window.location.replace(parsed.toString());
			return true;
		} catch (e) {
			facebookRecoveryState.status = "reload-error";
			return false;
		}
	}

	function isFacebookLiveLandingPage() {
		try {
			var parsed = new URL(window.location.href);
			var pathname = parsed.pathname.replace(/\/+$/, "").toLowerCase();
			if (pathname.includes("/live/producer")) {
				return false;
			}
			return pathname.endsWith("/live") || pathname.endsWith("/videos");
		} catch (e) {
			return false;
		}
	}

	function normalizeFacebookVideoUrl(href) {
		try {
			var parsed = new URL(href, window.location.href);
			var hostname = parsed.hostname.toLowerCase();
			if (!(hostname === "facebook.com" || hostname.endsWith(".facebook.com"))) {
				return "";
			}
			var isVideoPath = /\/videos\/(?:[^/?#]+\/)?\d+(?:\/|$)/i.test(parsed.pathname);
			var isWatchVideo = /\/watch\/?$/i.test(parsed.pathname) && /^\d+$/.test(parsed.searchParams.get("v") || "");
			var isLiveWatch = parsed.pathname.toLowerCase().includes("/watch/live/");
			if (!isVideoPath && !isWatchVideo && !isLiveWatch) {
				return "";
			}
			["__cft__", "__tn__", "comment_id", "reply_comment_id", "ref", "refsrc", "mibextid", "sfnsn"].forEach(function(name) {
				parsed.searchParams.delete(name);
			});
			if (urlParamEnabled("ssnreplay")) {
				parsed.searchParams.set("ssnreplay", "1");
			}
			return parsed.toString();
		} catch (e) {
			return "";
		}
	}

	function hasFacebookCurrentLiveSignal() {
		try {
			var text = normalizeFacebookText(document.body ? document.body.innerText : "").slice(0, 12000);
			return /\b(?:is\s+live\s+now|live\s+now|watch\s+live)\b/i.test(text) || /\bLIVE\s+\d[\d,.]*\b/.test(text);
		} catch (e) {
			return false;
		}
	}

	function getFacebookLiveSignalScore(anchor) {
		var score = 0;
		var node = anchor;
		for (var depth = 0; node && depth < 6; depth += 1, node = node.parentElement) {
			var text = "";
			try {
				text = normalizeFacebookText([
					node.getAttribute && node.getAttribute("aria-label"),
					node.getAttribute && node.getAttribute("title"),
					node.innerText || node.textContent || ""
				].filter(Boolean).join(" "));
			} catch (e) {}
			if (!text || text.length > 1800) {
				continue;
			}
			if (/\b(?:is\s+live\s+now|live\s+now|watch\s+live)\b/i.test(text)) {
				score = Math.max(score, 140 - depth * 5);
			}
			if (/\b(?:was\s+live|past\s+live\s+videos?|live\s+ended)\b/i.test(text)) {
				score -= 120;
			}
			try {
				var labels = node.querySelectorAll("span, div");
				for (var i = 0; i < labels.length && i < 120; i += 1) {
					var label = normalizeFacebookText(labels[i].innerText || labels[i].textContent || "");
					if (label.toUpperCase() === "LIVE") {
						score = Math.max(score, 120 - depth * 5);
						break;
					}
				}
			} catch (e) {}
		}
		return score;
	}

	function findFacebookLiveVideoUrl() {
		var anchors = [];
		try {
			anchors = document.querySelectorAll('a[href*="/videos/"], a[href*="/watch/?v="], a[href*="/watch/live/"]');
		} catch (e) {}
		var best = { url: "", score: 0 };
		var urlCounts = {};
		for (var i = 0; i < anchors.length; i += 1) {
			var url = normalizeFacebookVideoUrl(anchors[i].href || anchors[i].getAttribute("href") || "");
			if (!url) {
				continue;
			}
			urlCounts[url] = (urlCounts[url] || 0) + 1;
			var score = getFacebookLiveSignalScore(anchors[i]);
			if (score > best.score) {
				best = { url: url, score: score };
			}
		}
		if (best.score >= 100) {
			return best;
		}
		if (hasFacebookCurrentLiveSignal()) {
			var repeatedUrl = Object.keys(urlCounts).sort(function(a, b) {
				return urlCounts[b] - urlCounts[a];
			})[0];
			if (repeatedUrl && urlCounts[repeatedUrl] >= 2) {
				return { url: repeatedUrl, score: 100 + urlCounts[repeatedUrl] };
			}
		}
		return null;
	}

	var configuredFacebookPage = "";
	var checkedFacebookPageScripts = new WeakSet();
	if (window.__SSAPP_TAB_ID__ !== undefined && window.ninjafy && window.ninjafy.getSourceWindowConfig) {
		window.ninjafy.getSourceWindowConfig().then(function(result) {
			var path = result && result.config && result.config.facebookPagePath;
			if (path) configuredFacebookPage = getFacebookPageKey(new URL(path, "https://www.facebook.com"));
		}).catch(function() {});
	}

	function getFacebookPageKey(url) {
		if (!/^(?:(?:www|web|m)\.)?facebook\.com$/i.test(url.hostname)) return "";
		if (["v", "story_fbid", "fbid", "sk", "ssnautolive"].some(function(key) { return url.searchParams.has(key); })) return "";
		var path = url.pathname.toLowerCase().replace(/\/+$/, "");
		if (path === "/profile.php") {
			var id = url.searchParams.get("id");
			return /^\d+$/.test(id) ? id : "";
		}
		var legacy = path.match(/^\/(?:people|pages)\/[^/]+\/(\d+)$/);
		if (legacy) return legacy[1];
		if (/^\/gaming\/(?:browse|streamer|video)$/.test(path)) return "";
		var match = path.match(/^\/gaming\/([\w.-]+)$/) || path.match(/^\/([\w.-]+)(?:\/live)?$/);
		if (!match || /^(?:gaming|live|watch|videos|play|games|following|groups|reels?|pages|people|business|creatorstudio|professional_dashboard|login|checkpoint|.*\.php)$/.test(match[1])) return "";
		return match[1];
	}

	function getOwnedFacebookVideo(profile, currentPage, gaming) {
		if (!profile || !/^\d+$/.test(profile.id)) return null;
		var owners = [String(profile.id)];
		if (profile.url) owners.push(getFacebookPageKey(new URL(profile.url, location.origin)));
		if (profile.delegate_page && profile.delegate_page.id) owners.push(String(profile.delegate_page.id));
		if (gaming) {
			// A Gaming Page ID can differ from its video owner's profile ID. Verify
			// the video permalink belongs to this Page before accepting that alias.
			for (var video of profile.gaming_hero_videos.nodes) {
				if (!video || video.is_live_streaming !== true || video.broadcast_status !== "LIVE") continue;
				var url = video.permalink_url && normalizeFacebookVideoUrl(video.permalink_url);
				var link = url && new URL(url).pathname.toLowerCase().match(/^\/([^/]+)\/videos\/(\d+)\/?$/);
				if (!link || link[2] !== String(video.id) || !owners.includes(link[1])) continue;
				var videoOwners = video.owner ? owners.concat(String(video.owner.id)) : owners;
				if (videoOwners.includes(currentPage) && videoOwners.includes(configuredFacebookPage)) {
					return { url: url, videoId: link[2] };
				}
			}
		} else {
			var live = profile.live_video_for_comet_live_ring;
			if (profile.is_live_for_comet_live_ring === true && live && /^\d+$/.test(live.id) &&
				owners.includes(currentPage) && owners.includes(configuredFacebookPage)) {
				return { url: normalizeFacebookVideoUrl("/" + profile.id + "/videos/" + live.id + "/"), videoId: String(live.id) };
			}
		}
		return null;
	}

	function findProfileLiveVideo(node, currentPage) {
		if (!node || typeof node !== "object") return null;
		var candidate;
		if (node.profile_header_renderer) {
			candidate = getOwnedFacebookVideo(node.profile_header_renderer.user, currentPage, false);
		} else if (node.gaming_hero_videos && Array.isArray(node.gaming_hero_videos.nodes)) {
			candidate = getOwnedFacebookVideo(node, currentPage, true);
		}
		if (candidate) return candidate;
		for (var key in node) {
			candidate = findProfileLiveVideo(node[key], currentPage);
			if (candidate) return candidate;
		}
		return null;
	}

	function findConfiguredFacebookLiveVideo(currentPage) {
		// Facebook puts the Page's own live video in its profile header data.
		// Recommended videos elsewhere on the page can belong to anyone.
		var scripts = document.querySelectorAll('script[type="application/json"][data-sjs]');
		for (var i = 0; i < scripts.length; i++) {
			var script = scripts[i];
			if (checkedFacebookPageScripts.has(script)) continue;
			var text = script.textContent;
			if (!text) continue;
			checkedFacebookPageScripts.add(script);
			if (!/"(?:live_video_for_comet_live_ring|gaming_hero_videos)"/.test(text)) continue;
			try {
				var candidate = findProfileLiveVideo(JSON.parse(text), currentPage);
				if (candidate) return candidate;
			} catch (e) {}
		}
		return null;
	}

	function getGamingCreatorProfile(currentPage) {
		// When a Gaming creator opens inside the directory, Facebook can render
		// the player without embedding the live video's ID in this document.
		if (currentPage !== configuredFacebookPage || !/^\/gaming\/[^/]+\/?$/i.test(location.pathname)) return null;
		var heading = document.querySelector('[role="main"] a[href] h1');
		if (!heading) return null;
		var main = heading.closest('[role="main"]');
		var profile = new URL(heading.closest("a").href);
		var profileKey = getFacebookPageKey(profile);
		if (!/^\/[\w.-]+\/?$/.test(profile.pathname) || !profileKey) return null;
		var player = main.querySelector("video");
		if (!player || !heading.textContent.trim()) return null;
		// The same creator can have a named profile link and a numeric author
		// link. Follow the heading only when the live player names that creator.
		for (var node = player.parentElement; node && node !== main; node = node.parentElement) {
			var author = node.querySelector('a[href*="/gaming/"]');
			if (!author) continue;
			var authorKey = getFacebookPageKey(new URL(author.href));
			if ((authorKey === currentPage || (profileKey === currentPage && /^\d+$/.test(authorKey))) &&
				author.textContent.trim() === heading.textContent.trim() &&
				/\bLIVE\s+\d/i.test(node.innerText)) {
				return { url: new URL(profile.pathname, location.origin).href };
			}
			break;
		}
		return null;
	}

	function maybeDiscoverFacebookLiveVideo() {
		if (isFacebookStudioPage()) {
			facebookLiveDiscovery.status = "inactive";
			return false;
		}
		var explicit = urlParamEnabled("ssnautolive");
		if (!explicit && !configuredFacebookPage) {
			facebookLiveDiscovery.status = "disabled";
			return false;
		}
		var landing = explicit ? isFacebookLiveLandingPage() : getFacebookPageKey(new URL(location.href));
		if (!landing) {
			facebookLiveDiscovery.status = "inactive";
			return false;
		}
		var now = Date.now();
		if (now - facebookLiveDiscovery.lastCheckedAt < 2500) {
			return false;
		}
		facebookLiveDiscovery.lastCheckedAt = now;
		facebookLiveDiscovery.attempts += 1;
		var candidate = explicit ? findFacebookLiveVideoUrl() : findConfiguredFacebookLiveVideo(landing) || getGamingCreatorProfile(landing);
		if (!candidate) {
			facebookLiveDiscovery.status = "waiting";
			facebookLiveDiscovery.candidateUrl = "";
			facebookLiveDiscovery.candidateScore = 0;
			return false;
		}
		if (!explicit) {
			// If Facebook returns to the Page, or the user goes back, don't reopen the same video.
			try {
				var key = "ssnFacebookAutoLive:" + configuredFacebookPage;
				var previous = sessionStorage.getItem(key);
				if (previous && (!candidate.videoId || previous === candidate.videoId)) return false;
				sessionStorage.setItem(key, candidate.videoId || "profile");
			} catch (e) { return false; }
		}
		facebookLiveDiscovery.status = "navigating";
		facebookLiveDiscovery.candidateUrl = candidate.url;
		facebookLiveDiscovery.candidateScore = candidate.score || 0;
		try {
			window.location.replace(candidate.url);
			return true;
		} catch (e) {
			facebookLiveDiscovery.status = "navigation-error";
			return false;
		}
	}

	function parseFacebookStars(ele) {
		var rawText = "";
		try {
			rawText = normalizeFacebookText(ele.innerText || ele.textContent || "");
		} catch (e) {}
		if (!rawText) {
			return null;
		}
		var match = rawText.match(/(?:^|\s)(\d[\d,.]*)\s+sent(?:\s|$)/i);
		if (!match) {
			return null;
		}
		var amount = parseInt(match[1].replace(/[^\d]/g, ""), 10);
		if (!amount) {
			return null;
		}
		return {
			amount: amount,
			text: amount + " Stars"
		};
	}

	function isFacebookHighlightedMessage(ele) {
		var nodes = [];
		try {
			nodes = ele.querySelectorAll("span, div");
		} catch (e) {}
		for (var i = 0; i < nodes.length; i++) {
			var text = "";
			try {
				text = normalizeFacebookText(nodes[i].innerText || nodes[i].textContent || "");
			} catch (e) {}
			if (text.toUpperCase() === "HIGHLIGHTED") {
				return true;
			}
		}
		return false;
	}

	function extractFacebookStarsMessage(ele, name, currentMsg) {
		var currentText = normalizeFacebookText(currentMsg ? currentMsg.replace(/<[^>]*>/g, " ") : "");
		var nameText = normalizeFacebookText(name);
		var noisePattern = /(\d[\d,.]*\s+sent)|(^\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)$)|(^\d+[smhd]$)|^(Like|React|Reply|See Thread|Hide or report this|HIGHLIGHTED)$|^Replying to |^Send \d[\d,.]* Stars?$/i;
		if (currentText && currentText !== nameText && !noisePattern.test(currentText)) {
			return currentMsg;
		}
		var nodes = [];
		try {
			nodes = ele.querySelectorAll('span[dir="auto"], div[dir="auto"]');
		} catch (e) {}
		var bestNode = null;
		var bestText = "";
		for (var i = 0; i < nodes.length; i++) {
			var text = "";
			try {
				text = normalizeFacebookText(nodes[i].innerText || nodes[i].textContent || "");
			} catch (e) {}
			if (!text || text === nameText || noisePattern.test(text)) {
				continue;
			}
			if (text.length > bestText.length) {
				bestText = text;
				bestNode = nodes[i];
			}
		}
		if (!bestNode) {
			return currentMsg || "";
		}
		var message = getAllContentNodes(bestNode);
		return message || escapeHtml(bestText);
	}
	
	var dupCheck2 = [];
	var isExtensionOn = true;
	
	function sleep(ms) {
	  return new Promise(resolve => setTimeout(resolve, ms));
	}

	async function processMessage(ele, snapshot, nativeText) {
		if (ele == window) {
			return true;
		}
		
		var chatimg = "";
		
		var test = ele.querySelectorAll("div[dir='auto'] > div[role='button'][tabindex='0']")
		if (!snapshot && test.length ===1){
			try {
				test[0].click();
				await sleep(100);
			}catch(e){}
		}
		if (!ele.isConnected){
			delete ele.dataset.set123;
			//console.log("1");
			return;}
		try {
			var imgele = ele.childNodes[0].querySelector("image");//.href.baseVal; // xlink:href
			imgele.skip = true;
			
			chatimg = imgele.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
			if (chatimg.includes("32x32")) {
				try {
					let isGeneric = await getImageInfo(chatimg);
					if (!ele.isConnected){
						delete ele.dataset.set123;
						//console.log("2");
						return;}
					if (isGeneric){
						await sleep(200);
						if (!ele.isConnected){
							//console.log("3");
							delete ele.dataset.set123;
							return;}
						await sleep(200);
						if (!ele.isConnected){
							//console.log("4");
							delete ele.dataset.set123;
							return;}
						var imgele = ele.childNodes[0].querySelector("image");
						chatimg = imgele.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
					}
				} catch(e){
					//console.log(e);
				}
			}
		} catch (e) {
		}
		var name = "";
		try {
			var nameElement = ele.childNodes[1].childNodes[0].querySelectorAll('span[dir="auto"]')[0];
			nameElement.skip = true;
			name = escapeHtml(nameElement.innerText);
			
		} catch (e) {
			try {
				name = escapeHtml(ele.childNodes[1].childNodes[0].querySelector('a[role="link"]').innerText);
			} catch (e) {
				return true;
			}
		}

		var starsInfo = parseFacebookStars(ele);
		var highlightedMessage = isFacebookHighlightedMessage(ele);

		var msg = "";
		
		var msgElement = "";
		var separateComment = false;
		
		try {
			var spans = ele.childNodes[1].childNodes[0].querySelectorAll('span[dir="auto"]');
			msgElement = spans[spans.length - 1];
			if (spans.length > 2 && normalizeFacebookText(msgElement.textContent) === "New subscriber") {
				msgElement = spans[spans.length - 2];
			}
			if (nativeText && spans.length > 2) {
				for (var i = 1; i < spans.length; i++) {
					if (normalizeFacebookText(spans[i].innerText) === normalizeFacebookText(nativeText)) {
						msgElement = spans[i];
						break;
					}
				}
			}
			msg = getAllContentNodes(msgElement);
			// Facebook renders the author's name and the comment in separate spans.
			separateComment = !!msg && !starsInfo && nameElement && !nameElement.contains(msgElement) &&
				!msgElement.contains(nameElement) && /(^|\.)facebook\.com$/i.test(location.hostname);
		} catch(e){}


		if (!msg){
			// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
			if (!settings.textonlymode){
				try {
					msgElement = ele.querySelector("ul > li").parentNode.parentNode;
					msgElement.skip = true;
					if (msgElement.nextSibling){msgElement.nextSibling.skip = true;}
					msg = getAllContentNodes(msgElement.parentNode);
				}catch(e){}
			}
		}
		
		if (msg) {
			msg = msg.trim();
			if (name && !separateComment && msg.startsWith(name)) {
				msg = msg.slice(name.length).trim();
			}
		}

		if (starsInfo) {
			msg = extractFacebookStarsMessage(ele, name, msg);
			if (msg) {
				msg = msg.trim();
			}
		}
		if (highlightedMessage && normalizeFacebookText(msg ? msg.replace(/<[^>]*>/g, " ") : "").toUpperCase() === "HIGHLIGHTED") {
			msg = "";
		}
		
		var dupMessage = msg; // I dont want to include original replies in the dup check; just the message.
		var originalMessage = "";
		var replyMessage = "";
		
		try {
			if (!settings.excludeReplyingTo && msg && ele.previousSibling) {
				replyMessage = getAllContentNodes(ele.previousSibling.querySelector("div>div>span>span"), true);
				if (replyMessage) {
					originalMessage = msg;
					// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
					if (settings.textonlymode) {
						msg = replyMessage + ": " + msg;
					} else {
						msg = "<i><small>" + replyMessage + ":&nbsp;</small></i> " + msg;
					}
				}
			}
		} catch (e) {}
		
		var contentimg = "";
		if (!msg && !starsInfo && !highlightedMessage){
			try {
				contentimg = ele.querySelector('div>div>div>div>div>div>div>img[draggable="false"][width][height][class][src]').src;
				//msg = "<img src='"+msg+"' />";
			} catch(e){
				//console.log("5");
				return true;
			}
		}
		
		if (!msg && !contentimg && !starsInfo && !highlightedMessage){return true;}

		var badges = [];	// we do badges last, as we have already marked images as used in the msg step, so less likely of confusing baddges with images
		try {
			ele.childNodes[1].childNodes[0].querySelectorAll('div[aria-label] img[src][alt]').forEach(img=>{
				if (img.skip){return;}
				if (msgElement.contains(img)){return;} // just in case skip fails
				if (!img.src.startsWith("data:image/svg+xml,")){
					badges.push(img.src);
					img.skip = true;
				}
			});
		} catch (e) {
		}

		var data = {};
		data.chatname = name;
		data.chatbadges = badges;
		data.backgroundColor = "";
		data.textColor = "";
		data.chatmessage = msg;
		data.chatimg = chatimg;
		data.hasDonation = starsInfo ? starsInfo.text : "";
		if (starsInfo) {
			data.donoValue = starsInfo.amount / 100;
		}
		data.membership = "";;
		data.contentimg = contentimg;
		// Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path.
		data.textonly = settings.textonlymode || false;
		if (highlightedMessage) {
			data.highlightColor = "#fff387";
		}
		
		if (replyMessage){
			data.initial = replyMessage;
		}
		if (originalMessage){
			data.reply = originalMessage;
		}
		if (window.location.href.includes("workplace.com")){
			data.type = "workplace";
		} else {
			data.type = "facebook";
		}
		
		
		var videoId = facebookVideoId();
		var commentId = facebookArticleId(ele, videoId);
		if (commentId) data.meta = { messageId: commentId };
		if (snapshot) return data;
		if (commentId && facebookReader && facebookReader.id === videoId) {
			if (!claimFacebookComment(facebookReader, commentId)) return true;
		}
		var facebookRowId = "";
		if (starsInfo) {
			try {
				facebookRowId = ele.id || (ele.parentNode && ele.parentNode.id) || "";
			} catch (e) {}
		}
		var entry = starsInfo && facebookRowId ? data.type + "+stars+" + facebookRowId : data.chatname + "+" + data.hasDonation + "+" + dupMessage;
		var entryString = commentId ? "comment:" + videoId + "_" + commentId : JSON.stringify(entry);
		var recoveryRowKey = getFacebookRecoveryRowKey(ele);
		var recoveryHasRowId = recoveryRowKey.indexOf("id:") === 0;
		var recoveryPayloadKey = "payload:" + normalizeFacebookText(data.chatname + "|" + data.hasDonation + "|" + dupMessage);
		// Row-ID replay filtering runs before processMessage. Use payload matching only
		// as a fallback when Facebook provides no row ID; otherwise a viewer posting the
		// same text again under a new comment ID would be incorrectly discarded.
		// Do not remove the row-ID guard or make payload matching the primary identity.
		if (facebookRecoveryReplay && !recoveryHasRowId && Date.now() - facebookRecoveryStartedAt < FACEBOOK_RECOVERY_REPLAY_WINDOW_MS && facebookRecoverySeen.has(recoveryPayloadKey)) {
			return true;
		}

		if (!dupCheck2.includes(entryString)) {
			dupCheck2.push(entryString);
			
			setTimeout(() => {
				const index = dupCheck2.indexOf(entryString);
				if (index > -1) {
					dupCheck2.splice(index, 1);
				}
			}, 15000);

			//console.log(data);
		} else {
			return true;
		}
	//	console.log([...dupCheck2]);
		
		//console.warn(data);
		rememberFacebookRecoveryRow(recoveryPayloadKey);
		pushMessage(data);
		return true;
	}
	
	var settings = {};
	if (typeof __SSAPP_FACEBOOK_SNAPSHOT__ !== "undefined") return readFacebookChatSnapshot(__SSAPP_FACEBOOK_SNAPSHOT__);
	// textonlymode capture contract: literal chatmessage string, no app-added markup; render as text, not HTML.
	// settings.captureevents
	
	chrome.runtime.sendMessage(chrome.runtime.id, { "getSettings": true }, function(response){  // {"state":isExtensionOn,"streamID":channel, "settings":settings}
		if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) { return; }
		response = response || {};
		if (typeof response.state === "boolean") isExtensionOn = response.state;
		if ("settings" in response){
			settings = response.settings;
		}
	});

	chrome.runtime.onMessage.addListener(
		function(request, sender, sendResponse) {
			try {
				if ("getSource" == request){sendResponse("facebook");	return;	}
				if ("focusChat" == request) {
					
					if (document.querySelectorAll('div[role="textbox"][contenteditable="true"] p').length){
						var eles = document.querySelectorAll('div[role="textbox"][contenteditable="true"] > p');
					} else {
						var eles = document.querySelectorAll('div[contenteditable="true"] div[data-editor]>div[data-offset-key]');
					}
					if (eles.length) {
						var i = eles.length-1;
						while (i>=0){
							try {
								eles[i].focus();
								eles[i].focus();
								eles[i].click();
								eles[i].focus();
								break;
							} catch (e) {}
							i--;
						}
					} else if (document.querySelector('div.notranslate[contenteditable="true"] > p')){
						document.querySelector('div.notranslate[contenteditable="true"] > p').focus();
						document.querySelector('div.notranslate[contenteditable="true"] > p').focus();
						document.querySelector('div.notranslate[contenteditable="true"] > p').click();
						document.querySelector('div.notranslate[contenteditable="true"] > p').focus();
					} else if (document.querySelector("div[data-editor]>[data-offset-key]")) {
						document.querySelector("div[data-editor]>[data-offset-key]").focus();
						document.querySelector("div[data-editor]>[data-offset-key]").focus();
						document.querySelector("div[data-editor]>[data-offset-key]").click();
						document.querySelector("div[data-editor]>[data-offset-key]").focus();
					} else {
						sendResponse(true);
						return;
					}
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
			} catch (e) {}

			sendResponse(false);
		}
	);

	var dupCheck = [];
	
	
	var lastURL = "";
	var processed = 0;
	var replayExistingMessages = urlParamEnabled("ssnreplay") || facebookRecoveryReplay;
	
	console.log("Loaded Social Stream Ninja extension");
	
	var eles = document.querySelectorAll('div[contenteditable="true"] div[data-editor]>div[data-offset-key]');
	if (eles.length) {
		var i = eles.length-1;
		while (i>=0){
			try {
				eles[i].focus();
			} catch (e) {}
			i--;
		}
	}
	
	function parseFacebookViewerCount(value) {
		var text = (value || "").trim();
		var compact = text.match(/^(\d+(?:[.,]\d+)?)\s*([km])$/i);
		var count;
		if (compact) {
			var multiplier = compact[2].toLowerCase() === "k" ? 1000 : 1000000;
			count = Math.round(parseFloat(compact[1].replace(",", ".")) * multiplier);
		} else if (/^(?:\d+|\d{1,3}(?:[.,\s]\d{3})+)$/.test(text)) {
			count = Number(text.replace(/[.,\s]/g, ""));
		} else {
			return null;
		}
		return Number.isSafeInteger(count) ? count : null;
	}

	var counter=0;
	
	var ttt = setInterval(function() {
		dupCheck = dupCheck.slice(-60); // facebook seems to keep around 40 messages, so this is overkill?
		if (lastURL && lastURL !== window.location.href) canResumeFacebookReader = false;
		var readerId = isExtensionOn && window.__SSAPP_TAB_ID__ !== undefined && window.ninjafy &&
			window.ninjafy.readFacebookLiveChat && !isFacebookStudioPage() && facebookVideoId();
		if (!readerId) facebookReader = null;
		else if (!facebookReader || facebookReader.id !== readerId) {
			facebookReader = null;
			var now = Date.now();
			var liveLabel = hasFacebookCurrentLiveSignal();
			var video = null;
			if (liveLabel || lastURL !== window.location.href || now >= nextFacebookVideoCheck) {
				video = readFacebookVideoMetadata(readerId);
				nextFacebookVideoCheck = now + 10000;
			}
			if (video && (liveLabel || video.live)) {
				var since = Math.floor(now / 1000) * 1000;
				var resumed = false;
				try {
					var navigation = performance.getEntriesByType("navigation")[0];
					var cursor = JSON.parse(sessionStorage.getItem(FACEBOOK_READER_CURSOR_KEY) || "null");
					if (cursor && cursor.id === readerId && Number.isFinite(cursor.since) &&
						canResumeFacebookReader && (facebookRecoveryReplay || (navigation && navigation.type === "reload"))) {
						since = cursor.since;
						resumed = true;
					}
				} catch (e) {}
				facebookReader = { id: readerId, since: since, next: now + 20000,
					recent: new Map(resumed && !urlParamEnabled("ssnreplay") && Array.isArray(cursor.recent) ?
						cursor.recent.filter(function(entry) { return Array.isArray(entry) && entry[1] >= now - 180000; }) : []),
					replay: urlParamEnabled("ssnreplay") || (facebookRecoveryReplay && !resumed),
					delay: 15000, working: false, pending: false, metadata: video.comments, live: video.live };
				if (!resumed && !facebookReader.replay) {
					facebookReader.metadata.forEach(function(comment, id) {
						if (comment.at === since) claimFacebookComment(facebookReader, id);
					});
				}
				canResumeFacebookReader = false;
				saveFacebookReaderCursor(facebookReader);
				facebookLastArticleChangeAt = now;
			}
		}
		
		if (lastURL !== window.location.href){
			lastURL = window.location.href;
			processed = 0;
			facebookRecoveryReplay = urlParamEnabled("ssnfbrefresh");
			replayExistingMessages = urlParamEnabled("ssnreplay") || facebookRecoveryReplay;
		}  else {
			processed += 1;
		}
		try {
			if (maybeDiscoverFacebookLiveVideo()) {
				return;
			}
			var videoPage = isFacebookVideoPage();
			if (videoPage || isFacebookProducerPage() || window.location.href.endsWith("/videos")) {
				var main = document.querySelectorAll("[role='article']");
				for (var j = 0; j < main.length; j++) {
					try {
						if (!main[j].dataset.set123) {
							main[j].dataset.set123 = "true";
							var articleId = main[j].id || (main[j].parentNode && main[j].parentNode.id) || "";
							if (!articleId) {
								var identified = main[j].querySelector("[id]");
								articleId = identified ? identified.id : "";
							}
							var articleKey = articleId && !String(articleId).startsWith("client:")
								? "id:" + articleId
								: getFacebookRecoveryRowKey(main[j]);
							if (articleKey && dupCheck.includes(articleKey)) {
								continue;
							}
							if (articleKey) {
								dupCheck.push(articleKey);
							}
							queueFacebookArticle(main[j], articleKey, processed, replayExistingMessages);
						}
					} catch (e) {}
				}
				if (maybeRefreshStalledFacebookChat(videoPage)) {
					return;
				}
			}
		} catch (e) {console.error(e);}
		
		if (isExtensionOn && (settings.showviewercount || settings.hypemode)){
			
			if (counter%10==0){
				try {
					
					var viewerCount = document.querySelector("[data-instancekey] [role='img'][aria-label]>span[dir='auto']:not([hidden]):not(:has([hidden])):not(:is([hidden] *))");
					
					if (!viewerCount){
						viewerCount = document.querySelector("svg [d='M4.5 6a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0z'").parentNode.parentNode.parentNode.parentNode.nextSibling.querySelector("div div span")
					}
					
					if (viewerCount && viewerCount.textContent.trim().length){
						var parsedViewerCount = parseFacebookViewerCount(viewerCount.textContent);
						if (parsedViewerCount !== null){
							
							chrome.runtime.sendMessage(
								chrome.runtime.id,
								({message:{
										type: 'facebook',
										event: 'viewer_update',
										meta: parsedViewerCount
									}
								}),
								function (e) {}
							);
						}
					}
				} catch(e){}
			}
			counter+=1;
		}

	}, 800);
	
	///////// the following is a loopback webrtc trick to get chrome to not throttle this twitch tab when not visible.
	var keepAliveInterval = null;
	var localConnection = null;
	var remoteConnection = null;
	try {
		var receiveChannelCallback = function(event) {
			remoteConnection.datachannel = event.channel;
			remoteConnection.datachannel.onmessage = function(e) {};;
			remoteConnection.datachannel.onopen = function(e) {};;
			remoteConnection.datachannel.onclose = function(e) {};;
			keepAliveInterval = setInterval(function() {
				if (document.hidden) { // only poke ourselves if tab is hidden, to reduce cpu a tiny bit.
					remoteConnection.datachannel.send("KEEPALIVE")
				}
			}, 800);
		}
		var errorHandle = function(e) {}
		localConnection = new RTCPeerConnection();
		remoteConnection = new RTCPeerConnection();
		localConnection.onicecandidate = (e) => !e.candidate || remoteConnection.addIceCandidate(e.candidate).catch(errorHandle);
		remoteConnection.onicecandidate = (e) => !e.candidate || localConnection.addIceCandidate(e.candidate).catch(errorHandle);
		remoteConnection.ondatachannel = receiveChannelCallback;
		localConnection.sendChannel = localConnection.createDataChannel("sendChannel");
		localConnection.sendChannel.onopen = function(e) {
			localConnection.sendChannel.send("CONNECTED");
		};
		localConnection.sendChannel.onclose = function(e) {};
		localConnection.sendChannel.onmessage = function(e) {};
		localConnection.createOffer()
			.then((offer) => localConnection.setLocalDescription(offer))
			.then(() => remoteConnection.setRemoteDescription(localConnection.localDescription))
			.then(() => remoteConnection.createAnswer())
			.then((answer) => remoteConnection.setLocalDescription(answer))
			.then(() => {
				localConnection.setRemoteDescription(remoteConnection.localDescription);
				console.log("KEEP ALIVE TRICk ENABLED");
			})
			.catch(errorHandle);
	} catch (e) {
		console.log(e);
	}

	function cleanupFacebookResources() {
		if (facebookReader) saveFacebookReaderCursor(facebookReader);
		if (ttt) {
			clearInterval(ttt);
			ttt = null;
		}
		if (keepAliveInterval) {
			clearInterval(keepAliveInterval);
			keepAliveInterval = null;
		}
		try {
			if (localConnection && localConnection.sendChannel) {
				localConnection.sendChannel.onopen = null;
				localConnection.sendChannel.onclose = null;
				localConnection.sendChannel.onmessage = null;
				localConnection.sendChannel.close();
			}
		} catch (e) {}
		try {
			if (remoteConnection && remoteConnection.datachannel) {
				remoteConnection.datachannel.onopen = null;
				remoteConnection.datachannel.onclose = null;
				remoteConnection.datachannel.onmessage = null;
				remoteConnection.datachannel.close();
			}
		} catch (e) {}
		try {
			if (localConnection) {
				localConnection.close();
			}
		} catch (e) {}
		try {
			if (remoteConnection) {
				remoteConnection.close();
			}
		} catch (e) {}
		localConnection = null;
		remoteConnection = null;
		imageCache.clear();
	}

	window.addEventListener('beforeunload', cleanupFacebookResources, { once: true });
	window.addEventListener('pagehide', cleanupFacebookResources, { once: true });


})();
