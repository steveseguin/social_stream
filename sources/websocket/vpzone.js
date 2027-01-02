(function () {
	const HOST = "https://vpzone.tv";
	const SOURCE_NAME = "VPZone";
	const CONFIG_KEY = "vpzoneWsConfig";
	const TOKEN_KEY = "vpzoneWsTokens";
	const OAUTH_KEY = "vpzoneOAuthState";
	const DEFAULT_CLIENT_ID = "e63ceeb6-e9e6-4732-a7eb-a8f1613a2686";
	const DEFAULT_SCOPES = "profile:read chat:read chat:write channel:read channel:write chat:moderate";
	const DEFAULT_CONFIG = { channel: "", wsUrl: "wss://chat.vpzone.tv/ws", token: "", clientId: DEFAULT_CLIENT_ID, redirectUri: "", scopes: DEFAULT_SCOPES, hideMetrics: false };
	const LEGACY_WS_URL = /^wss:\/\/chat\.nexus-7\.vpzone\.tv\//i;
	const ADVANCED_CONTROLS_KEY = "vpzoneWsAdvancedControls";
	const RECONNECT_DELAY_MS = 4000;
	const MAX_SEEN_IDS = 1500;
	const REPLAY_KEY = "vpzoneWsReplay";
	const FETCH_BRIDGE_SOURCE = "ssn-vpzone";
	const FETCH_BRIDGE_REQUEST = "ssn-vpzone-fetch-json";
	const FETCH_BRIDGE_RESPONSE = "ssn-vpzone-fetch-json-response";
	const EXTENSION_MESSAGE = "ssn-vpzone-extension-message";
	const FETCH_BRIDGE_TIMEOUT_MS = 12000;
	const FETCH_BRIDGE_RETRY_MS = 200;
	const LOADED_ATTR = "data-ssn-vpzone-ws-loaded";
	const BRIDGE_ATTR = "data-ssn-vpzone-ws-bridge";
	const READY_STATE = { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 };

	try {
		if (window.__SSN_VPZONE_WS_LOADED__) {
			// SSApp injects the runtime bridge after the page has loaded this script.
			if (extAvailable()) installPageBridgeResponder();
			return;
		}
		window.__SSN_VPZONE_WS_LOADED__ = true;
	} catch (e) {}
	try {
		var root = typeof document !== "undefined" ? document.documentElement : null;
		if (root) {
			if (root.getAttribute(LOADED_ATTR) === "1") {
				if (extAvailable()) installPageBridgeResponder();
				return;
			}
			root.setAttribute(LOADED_ATTR, "1");
		}
	} catch (e) {}

	const els = {};
	const state = {
		cfg: Object.assign({}, DEFAULT_CONFIG),
		settings: {},
		isExtensionOn: true,
		active: false,
		manualDisconnect: false,
		sending: false,
		socket: null,
		reconnectTimer: null,
		tokenRefresh: null,
		socketAttempt: 0,
		currentChannel: "",
		lastViewerCount: null,
		lastStatus: "",
		lastMessage: "",
		tokens: null,
		meUsername: null,
		seenIds: new Set(),
		seenOrder: [],
		replayIds: new Set(),
		pendingEvents: new Set(),
		avatarCache: new Map(),
		avatarPending: new Map(),
		avatarNegativeUntil: new Map(),
		sourceName: SOURCE_NAME,
		sourceImg: "",
		sourceBrandChannel: "",
		sourceBrandLoaded: false,
		sourceBrandPromise: null
	};
	const wsProxy = {
		readyState: READY_STATE.CLOSED,
		close: function () { disconnect(true); },
		send: function (rawMessage) {
			sendChatMessage(outgoingText(rawMessage)).catch(function (error) {
				log("VPZone chat send failed: " + ((error && error.message) || error), "error");
			});
			return true;
		}
	};

	try { window.websocket = wsProxy; } catch (e) {}

	function extAvailable() {
		return typeof chrome !== "undefined" && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === "function";
	}

	function relay(payload) {
		if (!payload || typeof payload !== "object") return;
		try {
			if (extAvailable() && chrome.runtime.id) {
				chrome.runtime.sendMessage(chrome.runtime.id, payload, function () {});
				return;
			}
		} catch (e) {}
		try {
			if (window.ninjafy && typeof window.ninjafy.sendMessage === "function") {
				window.ninjafy.sendMessage(null, payload, null, typeof window.__SSAPP_TAB_ID__ !== "undefined" ? window.__SSAPP_TAB_ID__ : null);
				return;
			}
		} catch (e) {}
		try {
			var forwarded = Object.assign({}, payload);
			if (typeof window.__SSAPP_TAB_ID__ !== "undefined") forwarded.__tabID__ = window.__SSAPP_TAB_ID__;
			window.postMessage(forwarded, "*");
		} catch (e) {}
	}

	function pushMessage(data) {
		if (!state.isExtensionOn || !data || typeof data !== "object") return false;
		relay({ message: data });
		return true;
	}

	// Native IDs belong in meta.messageId; id is the dock's internal row ID.
	function pushDelete(payload) {
		if (vpzoneAutoBan && vpzoneAutoBan.forgetSplit) vpzoneAutoBan.forgetSplit(payload && payload.meta && payload.meta.messageId);
		if (!state.isExtensionOn) return;
		var deletion = Object.assign({ type: "vpzone" }, payload || {});
		deletion.meta = Object.assign({ streamUsername: state.currentChannel }, deletion.meta || {});
		relay({ "delete": deletion });
	}

	function pushStatus(status, message, meta) {
		var payload = { platform: "vpzone", status: String(status || ""), message: message || "" };
		if (meta && typeof meta === "object") {
			Object.keys(meta).forEach(function (key) {
				if (typeof meta[key] !== "undefined") payload[key] = meta[key];
			});
		}
		relay({ wssStatus: payload });
	}

	function esc(value) {
		return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
	}

	function stripHtml(value) {
		try {
			var div = document.createElement("template").content.appendChild(document.createElement("div"));
			div.innerHTML = String(value || "");
			return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
		} catch (e) {
			return String(value || "").replace(/\s+/g, " ").trim();
		}
	}

	function absUrl(value) {
		try { return value ? new URL(value, HOST).href : ""; } catch (e) { return value || ""; }
	}

	function nice(value) {
		return String(value || "").replace(/[_-]+/g, " ").replace(/\b\w/g, function (letter) { return letter.toUpperCase(); });
	}

	function mergeScopes(value) {
		var scopes = String((value || "") + " " + DEFAULT_SCOPES).split(/\s+/);
		var seen = {};
		var out = [];
		scopes.forEach(function (scope) {
			scope = String(scope || "").trim();
			if (!scope || seen[scope]) return;
			seen[scope] = true;
			out.push(scope);
		});
		return out.join(" ");
	}

	function base64Url(bytes) {
		var binary = "";
		var arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
		for (var i = 0; i < arr.length; i += 1) binary += String.fromCharCode(arr[i]);
		return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
	}

	function utf8Bytes(value) {
		var text = String(value || "");
		var encoded;
		var out;
		var i;
		if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text);
		encoded = unescape(encodeURIComponent(text));
		out = new Uint8Array(encoded.length);
		for (i = 0; i < encoded.length; i += 1) out[i] = encoded.charCodeAt(i);
		return out;
	}

	function decodeBase64Url(value) {
		var raw = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
		var binary;
		var encoded = "";
		var i;
		while (raw.length % 4) raw += "=";
		binary = atob(raw);
		for (i = 0; i < binary.length; i += 1) encoded += "%" + ("00" + binary.charCodeAt(i).toString(16)).slice(-2);
		try { return decodeURIComponent(encoded); } catch (e) { return binary; }
	}

	function encodeOAuthState(saved) {
		try { return "vpz_" + base64Url(utf8Bytes(JSON.stringify(saved || {}))); } catch (e) { return saved && saved.state ? saved.state : ""; }
	}

	function decodeOAuthState(value) {
		var text = String(value || "");
		if (text.indexOf("vpz_") !== 0) return null;
		try { return JSON.parse(decodeBase64Url(text.slice(4))); } catch (e) { return null; }
	}

	function randomVerifier() {
		var bytes = new Uint8Array(64);
		try { crypto.getRandomValues(bytes); } catch (e) {
			for (var i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
		}
		return base64Url(bytes);
	}

	function codeChallenge(verifier) {
		if (!window.crypto || !crypto.subtle || typeof TextEncoder === "undefined") {
			return Promise.reject(new Error("PKCE requires crypto.subtle support."));
		}
		return crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)).then(function (digest) {
			return base64Url(digest);
		});
	}

	function defaultRedirectUri() {
		var href = String(window.location.href || "").split("#")[0].split("?")[0];
		if (!href) return "";
		return normalizeHostedRedirectUri(href) || href;
	}

	function normalizeHostedRedirectUri(value) {
		var url;
		try {
			url = new URL(String(value || "").trim());
		} catch (e) {
			return "";
		}
		if (!/^https:\/\/(?:beta\.)?socialstream\.ninja$/i.test(url.origin)) return "";
		if (!/\/(?:beta\/)?sources\/websocket\/vpzone(?:\.html)?$/i.test(url.pathname)) return "";
		url.pathname = url.pathname.replace(/vpzone\.html$/i, "vpzone");
		url.search = "";
		url.hash = "";
		return url.toString();
	}

	function normalizeRedirectUri(value) {
		var raw = String(value || "").trim();
		if (!raw) return defaultRedirectUri();
		return normalizeHostedRedirectUri(raw) || raw;
	}

	function ssappOAuthHandler() {
		try {
			if (window.ninjafy && typeof window.ninjafy.startVpzoneOAuth === "function") return window.ninjafy.startVpzoneOAuth;
		} catch (e) {}
		try {
			if (window.__ssapp && typeof window.__ssapp.startVpzoneOAuth === "function") return window.__ssapp.startVpzoneOAuth;
		} catch (e) {}
		return null;
	}

	function shouldUseSsappOAuth() {
		try {
			if (ssappOAuthHandler()) return true;
			var query = new URLSearchParams(window.location.search || "");
			var hash = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
			return query.has("ssapp") || hash.has("ssapp") || window.location.protocol === "file:";
		} catch (e) {
			return window.location.protocol === "file:";
		}
	}

	function loadTokens() {
		try {
			var saved = JSON.parse(localStorage.getItem(TOKEN_KEY) || "null");
			state.tokens = saved && saved.access_token ? saved : null;
		} catch (e) {
			state.tokens = null;
		}
		if (state.tokens) {
			state.cfg.token = state.tokens.access_token;
			if (!state.tokens.loginId && state.tokens.refresh_token) {
				state.tokens.loginId = randomVerifier();
				saveTokens();
			}
		}
	}

	function saveTokens() {
		try {
			if (state.tokens && state.tokens.access_token) localStorage.setItem(TOKEN_KEY, JSON.stringify(state.tokens));
			else localStorage.removeItem(TOKEN_KEY);
		} catch (e) {}
	}

	function tokenExpiresAt(json) {
		var expiresIn = json && json.expires_in;
		var expiresAt = json && (json.expires_at || json.expiresAt);
		var seconds = null;
		var parsed;
		if (typeof expiresIn === "number" && isFinite(expiresIn) && expiresIn > 0) seconds = expiresIn;
		else if (typeof expiresIn === "string" && /^\d+(?:\.\d+)?$/.test(expiresIn)) seconds = Number(expiresIn);
		if (seconds) return Date.now() + (seconds * 1000);
		if (typeof expiresAt === "number" && isFinite(expiresAt) && expiresAt > 0) return expiresAt < 10000000000 ? expiresAt * 1000 : expiresAt;
		if (typeof expiresAt === "string" && /^\d+(?:\.\d+)?$/.test(expiresAt)) {
			parsed = Number(expiresAt);
			return parsed < 10000000000 ? parsed * 1000 : parsed;
		}
		parsed = Date.parse(String(expiresAt || ""));
		return isFinite(parsed) ? parsed : null;
	}

	function cleanupOAuthUrl() {
		try {
			var url = new URL(window.location.href);
			["code", "state", "error", "error_description"].forEach(function (key) { url.searchParams.delete(key); });
			history.replaceState({}, document.title, url.toString());
		} catch (e) {}
	}

	function jsonErrorMessage(json, fallback) {
		if (json && json.error_description) return String(json.error_description);
		if (json && typeof json.error === "string") return json.error;
		if (json && json.error && json.error.message) return String(json.error.message);
		if (json && json.message) return String(json.message);
		return fallback;
	}

	function jsonFetchError(message, status) {
		var error = new Error(message);
		if (status) error.status = status;
		return error;
	}

	function isInvalidGrant(error) {
		var message = String((error && error.message) || error || "");
		return /invalid_grant/i.test(message);
	}

	function buildFetchJsonRequest(url, options, headers) {
		return {
			cmd: "vpzoneFetchJson",
			url: url,
			method: options.method || "GET",
			body: options.body || "",
			contentType: headers["Content-Type"] || headers["content-type"] || "",
			authToken: options.authToken || ""
		};
	}

	function isTrustedFetchRequired(request) {
		var parsedUrl;
		var method = String((request && request.method) || "GET").toUpperCase();
		if (method === "GET") return false;
		try {
			parsedUrl = new URL(request.url);
		} catch (e) {
			return true;
		}
		return ["vpzone.tv", "www.vpzone.tv"].indexOf(parsedUrl.hostname) !== -1 && parsedUrl.pathname.indexOf("/api/") === 0;
	}

	function bridgeReady() {
		try {
			return !!(document.documentElement && document.documentElement.getAttribute(BRIDGE_ATTR) === "1");
		} catch (e) {
			return false;
		}
	}

	function trustedFetchUnavailableError() {
		return new Error("VPZone API request requires the Social Stream Ninja extension bridge or desktop app.");
	}

	function runtimeFetchJson(request) {
		return new Promise(function (resolve, reject) {
			try {
				chrome.runtime.sendMessage(chrome.runtime.id, {
					type: "toBackground",
					data: request
				}, function (response) {
					if (chrome.runtime.lastError) {
						reject(new Error(chrome.runtime.lastError.message || "VPZone background fetch failed"));
						return;
					}
					if (!response || !response.ok) {
						reject(jsonFetchError((response && response.error) || "VPZone background fetch failed", response && response.status));
						return;
					}
					resolve(response.data || {});
				});
			} catch (e) {
				reject(e);
			}
		});
	}

	function bridgedFetchJson(request) {
		return new Promise(function (resolve, reject) {
			var id = "vpzone_" + Date.now() + "_" + Math.random().toString(36).slice(2);
			var timer;
			var waitTimer;
			var startedAt = Date.now();
			var sent = false;
			function cleanup() {
				clearTimeout(timer);
				clearTimeout(waitTimer);
				window.removeEventListener("message", onMessage);
			}
			function sendRequest() {
				if (sent) return;
				sent = true;
				window.postMessage({ source: FETCH_BRIDGE_SOURCE, type: FETCH_BRIDGE_REQUEST, id: id, request: request }, "*");
			}
			function waitForBridge() {
				if (bridgeReady()) {
					sendRequest();
					return;
				}
				if (Date.now() - startedAt >= FETCH_BRIDGE_TIMEOUT_MS) {
					cleanup();
					reject(trustedFetchUnavailableError());
					return;
				}
				waitTimer = setTimeout(waitForBridge, FETCH_BRIDGE_RETRY_MS);
			}
			function onMessage(event) {
				var response = event && event.data;
				if (!response || response.source !== FETCH_BRIDGE_SOURCE || response.type !== FETCH_BRIDGE_RESPONSE || response.id !== id) return;
				cleanup();
				if (!response.ok) {
					reject(jsonFetchError(response.error || "VPZone extension fetch failed", response.status));
					return;
				}
				resolve(response.data || {});
			}
			timer = setTimeout(function () {
				cleanup();
				reject(new Error("VPZone extension fetch bridge timed out."));
			}, FETCH_BRIDGE_TIMEOUT_MS);
			window.addEventListener("message", onMessage);
			waitForBridge();
		});
	}

	function installFetchBridgeResponder() {
		if (!extAvailable()) return;
		var pendingRequests = {};
		try {
			if (typeof document !== "undefined" && document.documentElement) {
				if (document.documentElement.getAttribute(BRIDGE_ATTR) === "1") return;
				document.documentElement.setAttribute(BRIDGE_ATTR, "1");
			}
		} catch (e) {}
		window.addEventListener("message", function (event) {
			var message = event && event.data;
			if (!message || message.source !== FETCH_BRIDGE_SOURCE || message.type !== FETCH_BRIDGE_REQUEST || !message.id || !message.request) return;
			if (pendingRequests[message.id]) return;
			pendingRequests[message.id] = true;
			runtimeFetchJson(message.request).then(function (data) {
				delete pendingRequests[message.id];
				window.postMessage({ source: FETCH_BRIDGE_SOURCE, type: FETCH_BRIDGE_RESPONSE, id: message.id, ok: true, data: data }, "*");
			}).catch(function (error) {
				delete pendingRequests[message.id];
				window.postMessage({
					source: FETCH_BRIDGE_SOURCE,
					type: FETCH_BRIDGE_RESPONSE,
					id: message.id,
					ok: false,
					status: error && error.status,
					error: (error && error.message) || String(error || "VPZone extension fetch failed")
				}, "*");
			});
		});
	}

	function installPageBridgeResponder() {
		if (!extAvailable() || window.__SSN_VPZONE_WS_RUNTIME_LISTENER__) return;
		installFetchBridgeResponder();
		try {
			chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
				try {
					if (request?.type === "SSN_STREAM_INFO") return window.SSNStreamEditor.forward(request, sendResponse);
					if (window.SSNStreamEditor?.only) { sendResponse(false); return; }
					if (request === "getSource") { sendResponse("vpzone"); return; }
					if (request === "focusChat") { sendResponse(false); return; }
					if (request && typeof request === "object") {
						if (request.type === "SOURCE_CONTROL" && (request.control === "banCommand" || request.control === "moderateSender" || request.control === "timeoutUser")) {
							var requestId = "ban-" + Date.now() + "-" + Math.random().toString(36).slice(2);
							var finish = function (result) {
								clearTimeout(timer);
								window.removeEventListener("vpzoneBanResult", listener);
								sendResponse(result);
							};
							var listener = function (event) { if (event.detail && event.detail.requestId === requestId) finish(event.detail.result); };
							var timer = setTimeout(function () { finish({ ok: false, unconfirmed: true, message: "No ban confirmation received. Check VPZone before trying again." }); }, 30000);
							window.addEventListener("vpzoneBanResult", listener);
							window.postMessage({ source: FETCH_BRIDGE_SOURCE, type: EXTENSION_MESSAGE, request: Object.assign({}, request, { banRequestId: requestId }) }, "*");
							return true;
						}
						if ("settings" in request || "state" in request || request.type === "SEND_MESSAGE" || request.type === "SOURCE_CONTROL") {
							window.postMessage({ source: FETCH_BRIDGE_SOURCE, type: EXTENSION_MESSAGE, request: request }, "*");
							sendResponse(true);
							return;
						}
					}
				} catch (e) {}
				sendResponse(false);
			});
			window.__SSN_VPZONE_WS_RUNTIME_LISTENER__ = true;
		} catch (e) { return; }
		window.addEventListener("message", function (event) {
			var message = event && event.data;
			if (!message || typeof message !== "object" || message.source === FETCH_BRIDGE_SOURCE) return;
			if (!("message" in message) && !("wssStatus" in message) && !("delete" in message)) return;
			try {
				chrome.runtime.sendMessage(chrome.runtime.id, message, function () {});
			} catch (e) {}
		});
		try {
			chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, function (response) {
				if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) return;
				window.postMessage({ source: FETCH_BRIDGE_SOURCE, type: EXTENSION_MESSAGE, request: response || {} }, "*");
			});
		} catch (e) {}
	}

	function browserFetchJson(url, options, headers) {
		return fetch(url, {
			method: options.method || "GET",
			cache: "no-store",
			credentials: "omit",
			headers: headers,
			body: options.body
		}).then(function (response) {
			return response.text().then(function (text) {
				var json = {};
				try { json = text ? JSON.parse(text) : {}; } catch (e) { json = { error: text || "Invalid JSON response" }; }
				if (!response.ok) throw jsonFetchError(jsonErrorMessage(json, "HTTP " + response.status), response.status);
				return json;
			});
		});
	}

	function fetchJson(url, options) {
		options = options || {};
		var headers = options.headers || { Accept: "application/json" };
		var request = buildFetchJsonRequest(url, options, headers);
		var needsTrustedFetch = isTrustedFetchRequired(request);
		if (extAvailable()) return runtimeFetchJson(request);
		if (typeof window !== "undefined" && typeof window.postMessage === "function") {
			return bridgedFetchJson(request).catch(function (error) {
				if (needsTrustedFetch) throw error || trustedFetchUnavailableError();
				if (error && error.status) throw error;
				return browserFetchJson(url, options, headers).catch(function () {
					throw error;
				});
			});
		}
		if (needsTrustedFetch) return Promise.reject(trustedFetchUnavailableError());
		return browserFetchJson(url, options, headers);
	}

	function tokenRequest(params) {
		var body = new URLSearchParams();
		Object.keys(params || {}).forEach(function (key) {
			if (params[key] != null && params[key] !== "") body.set(key, params[key]);
		});
		return fetchJson(HOST + "/api/oauth/token", {
			method: "POST",
			headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
			body: body.toString()
		});
	}

	function storeTokenResponse(json, previous) {
		if (!json || !json.access_token) throw new Error("VPZone did not return an access token.");
		state.meUsername = null;
		state.tokens = {
			loginId: (previous && previous.loginId) || randomVerifier(),
			access_token: json.access_token,
			token_type: json.token_type || "Bearer",
			refresh_token: json.refresh_token || (previous && previous.refresh_token) || "",
			expires_at: tokenExpiresAt(json)
		};
		state.cfg.token = state.tokens.access_token;
		saveTokens();
		saveConfig();
		syncStateToUi();
		updateAuthChip();
	}

	function exchangeOAuthCode(code, saved) {
		if (!code) return Promise.reject(new Error("Missing sign-in code."));
		saved = saved || {};
		return tokenRequest({
			grant_type: "authorization_code",
			client_id: state.cfg.clientId || DEFAULT_CLIENT_ID,
			code: code,
			redirect_uri: saved.redirectUri || normalizeRedirectUri(state.cfg.redirectUri),
			code_verifier: saved.verifier || ""
		}).then(function (json) {
			storeTokenResponse(json);
			log("VPZone sign-in complete.", "success");
			return json;
		});
	}

	async function refreshOAuthToken() {
		var previous = state.tokens;
		if (!previous || !previous.refresh_token || previous.access_token !== state.cfg.token) {
			throw new Error("Check VPZone sign-in.");
		}
		if (state.tokenRefresh && state.tokenRefresh.previous === previous) return state.tokenRefresh.promise;
		// Another window can renew both tokens. Only follow the original login,
		// never an account switch or a manually entered token.
		function useSavedRenewal() {
			var saved = JSON.parse(localStorage.getItem(TOKEN_KEY) || "null");
			if (state.tokens === previous && state.cfg.token === previous.access_token && saved && saved.access_token) {
				if (saved.access_token === previous.access_token && saved.refresh_token === previous.refresh_token) return false;
				if (previous.loginId && saved.loginId === previous.loginId) {
					state.tokens = saved;
					state.cfg.token = saved.access_token;
					if (els.token) els.token.value = saved.access_token;
					updateAuthChip();
					return true;
				}
			}
			var changed = new Error("VPZone sign-in changed. Reload to continue.");
			changed.signInChanged = true;
			throw changed;
		}
		if (useSavedRenewal()) {
			previous = state.tokens;
			if (!previous.expires_at || previous.expires_at > Date.now()) return previous;
		}
		var request = tokenRequest({
			grant_type: "refresh_token",
			client_id: state.cfg.clientId || DEFAULT_CLIENT_ID,
			refresh_token: previous.refresh_token
		}).then(function (json) {
			if (useSavedRenewal()) return state.tokens;
			storeTokenResponse(json, previous);
			log("VPZone sign-in refreshed.", "success");
			return json;
		}, function (error) {
			if (useSavedRenewal()) return state.tokens;
			throw error;
		}).finally(function () {
			if (state.tokenRefresh && state.tokenRefresh.promise === request) state.tokenRefresh = null;
		});
		state.tokenRefresh = { previous: previous, promise: request };
		return request;
	}

	function startOAuth() {
		syncUiToState();
		var externalOAuth = ssappOAuthHandler();
		if (externalOAuth && shouldUseSsappOAuth()) return startExternalOAuth(externalOAuth);
		var verifier = randomVerifier();
		var stateValue = randomVerifier().slice(0, 32);
		var redirectUri = normalizeRedirectUri(state.cfg.redirectUri);
		var saved = {
			state: stateValue,
			verifier: verifier,
			redirectUri: redirectUri,
			channel: state.cfg.channel,
			wsUrl: state.cfg.wsUrl,
			scopes: state.cfg.scopes || DEFAULT_SCOPES,
			createdAt: Date.now()
		};
		return codeChallenge(verifier).then(function (challenge) {
			try { localStorage.setItem(OAUTH_KEY, JSON.stringify(saved)); } catch (e) {}
			var url = new URL(HOST + "/oauth/authorize");
			url.searchParams.set("response_type", "code");
			url.searchParams.set("client_id", state.cfg.clientId || DEFAULT_CLIENT_ID);
			url.searchParams.set("redirect_uri", redirectUri);
			url.searchParams.set("scope", state.cfg.scopes || DEFAULT_SCOPES);
			url.searchParams.set("state", stateValue);
			url.searchParams.set("code_challenge", challenge);
			url.searchParams.set("code_challenge_method", "S256");
			window.location.href = url.toString();
		});
	}

	function startExternalOAuth(handler) {
		handler = handler || ssappOAuthHandler();
		if (!handler) return Promise.reject(new Error("VPZone desktop sign-in is unavailable."));
		return handler({
			clientId: state.cfg.clientId || DEFAULT_CLIENT_ID,
			scopes: String(state.cfg.scopes || DEFAULT_SCOPES).split(/\s+/).filter(Boolean)
		}).then(function (result) {
			if (!result || !result.success) throw new Error((result && result.error) || "VPZone sign-in did not complete.");
			if (result.redirectUri) state.cfg.redirectUri = result.redirectUri;
			if (result.access_token) {
				storeTokenResponse(result);
				log("VPZone sign-in complete.", "success");
				return result;
			}
			if (result.code) {
				return exchangeOAuthCode(result.code, {
					verifier: result.codeVerifier || "",
					redirectUri: result.redirectUri || normalizeRedirectUri(state.cfg.redirectUri)
				});
			}
			throw new Error("VPZone sign-in did not return a token.");
		}).then(function (result) {
			connect();
			return result;
		});
	}

	function clearOAuth() {
		state.tokens = null;
		state.meUsername = null;
		state.cfg.token = "";
		saveTokens();
		saveConfig();
		syncStateToUi();
		updateAuthChip();
		log("VPZone sign-in cleared.", "warn");
	}

	function clearStaleOAuth() {
		state.tokens = null;
		state.meUsername = null;
		state.cfg.token = "";
		saveTokens();
		saveConfig();
		syncStateToUi();
		updateAuthChip();
		log("VPZone sign-in expired. Sign in again.", "warn");
	}

	function handleOAuthCallback() {
		var query = new URLSearchParams(window.location.search);
		var code = query.get("code");
		var returnedState = query.get("state");
		var error = query.get("error");
		var saved = {};
		var decodedState = decodeOAuthState(returnedState);
		var returnedStateValue = decodedState && decodedState.state ? decodedState.state : returnedState;
		if (!code && !error) return Promise.resolve(false);
		try { saved = JSON.parse(localStorage.getItem(OAUTH_KEY) || "{}") || {}; } catch (e) {}
		if (error) {
			cleanupOAuthUrl();
			return Promise.reject(new Error(query.get("error_description") || error));
		}
		if (!saved.state || !saved.verifier) return Promise.reject(new Error("Missing sign-in state. Please try again."));
		if (saved.state && returnedStateValue && saved.state !== returnedStateValue) return Promise.reject(new Error("Sign-in state mismatch."));
		if (saved.channel) state.cfg.channel = normalizeChannel(saved.channel);
		if (saved.wsUrl) state.cfg.wsUrl = normalizeWs(saved.wsUrl);
		if (saved.scopes) state.cfg.scopes = saved.scopes;
		state.cfg.redirectUri = saved.redirectUri || normalizeRedirectUri(state.cfg.redirectUri);
		return exchangeOAuthCode(code, saved).then(function () {
			try { localStorage.removeItem(OAUTH_KEY); } catch (e) {}
			cleanupOAuthUrl();
			return true;
		});
	}

	function addLine(parent, className, html) {
		if (!parent) return;
		var entry = document.createElement("div");
		entry.className = className;
		entry.innerHTML = html;
		parent.appendChild(entry);
		while (parent.children.length > 250) parent.removeChild(parent.firstChild);
		parent.scrollTop = parent.scrollHeight;
	}

	function log(message, level) {
		var color = "#8ab8ff";
		level = level || "info";
		if (level === "success") color = "#7ef0c4";
		else if (level === "warn") color = "#ffd98b";
		else if (level === "error") color = "#ff9eaa";
		addLine(els.log, "log-entry", '<div class="log-meta" style="color:' + color + ';">' + esc(new Date().toLocaleTimeString()) + " [" + esc(level.toUpperCase()) + ']</div><div>' + esc(message || "") + "</div>");
	}

	function chip(element, text, tone) {
		if (!element) return;
		element.className = "chip";
		if (tone) element.classList.add(tone);
		element.textContent = text;
	}

	function setStatus(status, message, meta) {
		if (vpzoneAutoBan) vpzoneAutoBan.refresh();
		if (state.lastStatus === status && state.lastMessage === message) return;
		state.lastStatus = status;
		state.lastMessage = message || "";
		chip(els.socketChip, "Connection: " + (status || "disconnected"), status === "connected" ? "good" : (status === "connecting" ? "warn" : (status === "error" ? "bad" : "bad")));
		if (els.statusText && message) els.statusText.textContent = message;
		pushStatus(status, message, meta || {});
	}

	function showBadOriginHelp(show) {
		if (!els.badOriginHelp) return;
		if (show) els.badOriginHelp.classList.remove("hidden");
		else els.badOriginHelp.classList.add("hidden");
	}

	function updateAuthChip() {
		if (vpzoneAutoBan) vpzoneAutoBan.refresh();
		if (!state.cfg.token) showChannelEditor(false);
		if (streamEditor?.only && els.authorize) {
			els.authorize.textContent = state.tokens?.access_token ? "Sign in again" : "Sign in to VPZone";
		}
		renderAuthStatus();
	}

	var authExpiryTimer;
	function renderAuthStatus() {
		var saved = state.tokens && state.tokens.access_token;
		var expires = saved && Number(state.tokens.expires_at);
		var now = Date.now();
		var expired = expires && expires <= now;
		clearTimeout(authExpiryTimer);
		if (expires > now) {
			authExpiryTimer = setTimeout(renderAuthStatus, Math.min(expires - now, 2147483647));
		}
		if (els.clearAuth) {
			els.clearAuth.hidden = !saved && !String(state.cfg.token || "").trim();
			els.clearAuth.textContent = !saved ? "Clear token" : expired ? "Clear saved sign-in" : "Sign out";
		}
		if (saved) {
			chip(els.authChip, expired ? "Sign-in expired" : "Signed in", expired ? "warn" : "good");
			return;
		}
		chip(els.authChip, state.cfg.token ? "Token set" : "Not signed in", state.cfg.token ? "good" : "");
	}

	function normalizeChannel(value) {
		var raw = String(value || "").trim();
		var match;
		if (!raw) return "";
		try {
			var parsedUrl = new URL(raw);
			raw = parsedUrl.searchParams.get("channel") || parsedUrl.searchParams.get("username") || parsedUrl.searchParams.get("streamUsername") || parsedUrl.pathname || raw;
		} catch (e) {
			if (raw.indexOf("://") === -1 && /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(raw)) {
				try {
					var inferredUrl = new URL("https://" + raw);
					raw = inferredUrl.searchParams.get("channel") || inferredUrl.searchParams.get("username") || inferredUrl.searchParams.get("streamUsername") || inferredUrl.pathname || raw;
				} catch (err) {}
			}
		}
		match = raw.match(/(?:^|\/)(?:watch|stream|chat-dock)\/([^/?#]+)/i);
		if (match && match[1]) raw = decodeURIComponent(match[1]);
		return raw.replace(/^[#/]+/, "").replace(/^@+/, "").replace(/^\/+/, "").replace(/[/?#].*$/, "").trim().toLowerCase();
	}

	function isGenericChannel(value) {
		var channel = String(value || "").trim().toLowerCase();
		return channel === "vpzone" || channel === "vpzone.tv" || channel === "www.vpzone.tv";
	}

	function normalizeWs(value) {
		var raw = String(value || "").trim();
		try {
			if (!raw) return DEFAULT_CONFIG.wsUrl;
			if (raw.indexOf("://") === -1) raw = (window.location.protocol === "https:" ? "wss://" : "ws://") + raw.replace(/^\/+/, "");
			raw = new URL(raw).toString();
			return /^wss?:\/\//i.test(raw) ? raw : DEFAULT_CONFIG.wsUrl;
		} catch (e) {
			return DEFAULT_CONFIG.wsUrl;
		}
	}

	// The documented contract authenticates via a `token` query param; a `since`
	// cursor (epoch ms) suppresses the server's history replay on reconnects so
	// the dock doesn't re-receive frames it already deduped.
	function buildSocketUrl(channel, isReconnect) {
		var url = new URL(normalizeWs(state.cfg.wsUrl));
		url.searchParams.set("channel", channel);
		if (state.cfg.token) url.searchParams.set("token", state.cfg.token);
		else url.searchParams.delete("token");
		if (isReconnect) url.searchParams.set("since", String(Date.now() - 30000));
		return url.toString();
	}

	function outgoingText(raw) {
		var text = "";
		var parsed;
		if (raw && typeof raw === "object") {
			text = raw.message || raw.chatmessage || raw.body || raw.text || raw.content || "";
		} else {
			text = String(raw == null ? "" : raw);
			if (/^\s*\{/.test(text)) {
				try {
					parsed = JSON.parse(text);
					if (parsed && typeof parsed === "object") text = parsed.message || parsed.chatmessage || parsed.body || parsed.text || parsed.content || text;
				} catch (e) {}
			}
			if (/^PRIVMSG\s+/i.test(text) && text.indexOf(" :") !== -1) text = text.slice(text.indexOf(" :") + 2);
		}
		return String(text || "").replace(/[\r\n]+$/g, "").trim();
	}

	function postChatMessage(channel, message, token) {
		return fetchJson(HOST + "/api/v1/channels/" + encodeURIComponent(channel) + "/chat", {
			method: "POST",
			headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Bearer " + token },
			body: JSON.stringify({ message: message }),
			authToken: token
		});
	}

	function sendChatMessage(rawMessage, didRefresh) {
		var message = String(rawMessage == null ? "" : rawMessage).replace(/[\r\n]+$/g, "").trim();
		var channel = normalizeChannel(state.currentChannel || state.cfg.channel);
		var token = String(state.cfg.token || "");
		if (!message) return Promise.reject(new Error("Message is empty."));
		if (!channel) return Promise.reject(new Error("Channel is required."));
		if (!token) return Promise.reject(new Error("Sign in to VPZone before sending chat."));
		return postChatMessage(channel, message, token).catch(function (error) {
			if (!didRefresh && error && error.status === 401 && state.tokens && state.tokens.refresh_token &&
				token === state.tokens.access_token && token === state.cfg.token) {
				log("VPZone sign-in expired. Refreshing.", "warn");
				return refreshOAuthToken().then(function () {
					return postChatMessage(channel, message, String(state.cfg.token || ""));
				});
			}
			throw error;
		}).then(function (json) {
			log("Sent chat message to @" + channel + ".", "success");
			return json;
		});
	}

	function finishManualSend() {
		state.sending = false;
		syncButtons();
		try { if (els.chatMessage) els.chatMessage.focus(); } catch (e) {}
	}

	function sendManualChat() {
		var text = String(els.chatMessage ? els.chatMessage.value : "");
		if (!text.trim() || state.sending) return;
		syncUiToState();
		state.sending = true;
		syncButtons();
		sendChatMessage(text).then(function () {
			if (els.chatMessage) els.chatMessage.value = "";
			finishManualSend();
		}).catch(function (error) {
			log("VPZone manual send failed: " + ((error && error.message) || error), "error");
			finishManualSend();
		});
	}

	function getAdvancedControlSettings() {
		try {
			var parsed = JSON.parse(localStorage.getItem(ADVANCED_CONTROLS_KEY) || "{}") || {};
			return { syncDeleteMessages: parsed.syncDeleteMessages !== false, syncBlockUsers: !!parsed.syncBlockUsers, syncTimeoutUsers: !!parsed.syncTimeoutUsers };
		} catch (e) {
			return { syncDeleteMessages: true, syncBlockUsers: false, syncTimeoutUsers: false };
		}
	}

	function saveAdvancedControlSettings(settings) {
		try { localStorage.setItem(ADVANCED_CONTROLS_KEY, JSON.stringify(settings || {})); } catch (e) {}
	}

	function apiDeleteMessage(channel, messageId, token) {
		return fetchJson(HOST + "/api/v1/channels/" + encodeURIComponent(channel) + "/chat/moderation?messageId=" + encodeURIComponent(messageId), {
			method: "DELETE",
			headers: { Accept: "application/json", Authorization: "Bearer " + token },
			authToken: token
		});
	}

	function apiBanUser(channel, username, token, duration) {
		return fetchJson(HOST + "/api/v1/channels/" + encodeURIComponent(channel) + "/chat/moderation/bans", {
			method: "POST",
			headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Bearer " + token },
			body: JSON.stringify({ target_username: username, duration_seconds: duration || undefined }),
			authToken: token
		});
	}

	function moderationErrorMessage(error) {
		if (error && error.status === 403) return "VPZone moderation is owner-only; sign in as the channel owner.";
		return (error && error.message) || String(error || "request failed");
	}

	// Dock delete/block sync — VPZone's v1 moderation endpoints target the
	// message id (query param) and the username (bans take target_username, so
	// no user-id resolution is needed). Both require chat:moderate and only
	// work for the channel owner's token.
	const vpzoneBanCommands = new Map();
	var vpzoneAutoBan;
	function setupVPZoneAutoBan() {
		vpzoneAutoBan = window.createSourceAutoBan('vpzone',
			function () { return state.active && state.cfg.token && normalizeChannel(state.currentChannel); }, log);
	}
	if (window.createSourceAutoBan) {
		setupVPZoneAutoBan();
	} else if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
		import(chrome.runtime.getURL('shared/utils/sourceAutoBan.js')).then(setupVPZoneAutoBan).catch(function (error) {
			console.warn('Could not load VPZone auto-ban settings', error);
		});
	}

	async function runVPZoneBanCommand(payload) {
		var entry = vpzoneBanCommands.get(String(payload.messageId || ""));
		var channel = normalizeChannel(state.currentChannel || state.cfg.channel);
		var token = String(state.cfg.token || "");
		var username = String(payload.username || "").toLowerCase();
		var parts = entry ? entry.text.split(/\s+/) : [];
		if (!entry || entry.used || !entry.allowed || entry.channel !== channel || !channel || !token ||
			Date.now() - entry.received > 120000 || Date.now() - entry.sent > 120000 ||
			!/^![a-zA-Z0-9_]+$/.test(payload.command || "") || parts.length !== 2 ||
			parts[0].toLowerCase() !== payload.command.toLowerCase() || parts[1].replace(/^@/, "").toLowerCase() !== username ||
			!/^[a-z0-9_-]{1,100}$/.test(username)) {
			return { ok: false, message: "Ban commands require a recent command from this VPZone channel's owner or moderators." };
		}
		if (username === channel || username === normalizeChannel(state.meUsername)) return { ok: false, message: "Cannot ban the owner or the signed-in account." };
		entry.used = true;
		try {
			await apiBanUser(channel, username, token);
			return { ok: true };
		} catch (error) {
			return { ok: false, message: moderationErrorMessage(error) + ". Check VPZone before sending another command." };
		}
	}

	function handleSourceControlRequest(request) {
		var payload = (request && request.payload) || {};
		var platform = String((request && request.platform) || payload.type || "").toLowerCase();
		if (platform !== "vpzone") return Promise.resolve(false);
		if (request.control === "moderateSender") return vpzoneAutoBan.moderate(payload);
		if (request.control === "banCommand" && !getAdvancedControlSettings().syncBlockUsers) return Promise.resolve({ ok: false, message: "VPZone ban sync is off." });
		if (request.control === "banCommand") return runVPZoneBanCommand(payload).then(function (result) {
			log(result.ok ? "Banned " + payload.username + " from Event Flow" : result.message, result.ok ? "success" : "warn");
			return result;
		});
		var channel = normalizeChannel(state.currentChannel || state.cfg.channel);
		var token = String(state.cfg.token || "");
		if (!channel || !token) return Promise.resolve(false);
		if (request.control === "timeoutUser") {
			var duration = Number(payload.duration);
			if (!getAdvancedControlSettings().syncTimeoutUsers) return Promise.resolve({ok: false, message: "VPZone mute sync is off."});
			if (!Number.isInteger(duration) || duration < 1 || duration > 1209600 ||
				!payload.streamUsername || normalizeChannel(payload.streamUsername) !== channel || !payload.username) {
				return Promise.resolve({ok: false, message: "Could not verify the VPZone channel, username, or duration."});
			}
			return apiBanUser(channel, payload.username, token, duration).then(function () { return {ok: true}; })
				.catch(function (error) { return {ok: false, message: moderationErrorMessage(error)}; });
		}
		if (request.control === "deleteMessage") {
			if (!getAdvancedControlSettings().syncDeleteMessages) return Promise.resolve(false);
			var messageId = payload.messageId || (payload.meta && payload.meta.messageId) || payload.id || "";
			if (!messageId) {
				log("Skipped dock delete: missing native VPZone message id.", "warn");
				return Promise.resolve(false);
			}
			return apiDeleteMessage(channel, String(messageId), token).then(function () {
				log("Synced dock delete to VPZone.", "success");
				return true;
			}).catch(function (error) {
				log("VPZone delete failed: " + moderationErrorMessage(error), "error");
				return false;
			});
		}
		if (request.control === "blockUser") {
			if (!getAdvancedControlSettings().syncBlockUsers) return Promise.resolve(false);
			var username = String(payload.username || payload.userid || stripHtml(payload.chatname || "") || "").trim();
			if (!username) {
				log("Skipped dock block: missing VPZone username.", "warn");
				return Promise.resolve(false);
			}
			return apiBanUser(channel, username, token).then(function () {
				log("Synced dock block to VPZone ban: " + username, "success");
				return true;
			}).catch(function (error) {
				log("VPZone ban failed: " + moderationErrorMessage(error), "error");
				return false;
			});
		}
		return Promise.resolve(false);
	}

	function apiGetJson(path, token) {
		return fetchJson(HOST + path, {
			headers: { Accept: "application/json", Authorization: "Bearer " + token },
			authToken: token
		});
	}

	function showChannelEditor(show) {
		if (!els.channelEditor) return;
		if (show) els.channelEditor.classList.remove("hidden");
		else els.channelEditor.classList.add("hidden");
	}

	// Stream title/category editor — same page-local pattern as the Twitch
	// source page's "update channel info" panel. Only revealed when the signed
	// in account owns the connected channel (PATCH is owner-only server-side).
	let editorToken;
	const streamEditor = window.SSNStreamEditor?.("vpzone", {
		valid: row => editorToken === state.cfg.token && !!editorToken &&
			row.id === "vpzone:" + normalizeChannel(state.currentChannel || state.cfg.channel) + ":",
		refresh: refreshChannelInfo,
		save: updateChannelInfo
	});

	function refreshChannelInfo() {
		var channel = normalizeChannel(state.currentChannel || state.cfg.channel);
		var token = String(state.cfg.token || "");
		if (!channel || !token) {
			showChannelEditor(false);
			return Promise.resolve(null);
		}
		var mePromise = state.meUsername != null
			? Promise.resolve(state.meUsername)
			: apiGetJson("/api/v1/me", token).then(function (json) {
				var profile = json && json.data && json.data.profile;
				state.meUsername = profile && profile.username ? String(profile.username).toLowerCase() : "";
				return state.meUsername;
			}).catch(function () {
				state.meUsername = "";
				return "";
			});
		return Promise.all([
			apiGetJson("/api/v1/channels/" + encodeURIComponent(channel), token),
			mePromise
		]).then(function (results) {
			var info = results[0] && results[0].data ? results[0].data : (results[0] || {});
			var owner = info.owner && info.owner.username ? String(info.owner.username).toLowerCase() : "";
			var isOwner = !!(owner && results[1] && owner === results[1]);
			if (token !== state.cfg.token || channel !== normalizeChannel(state.currentChannel || state.cfg.channel)) return null;
			showChannelEditor(isOwner);
			editorToken = isOwner ? token : null;
			if (isOwner && streamEditor) {
				streamEditor.loaded(channel, channel, { title: info.title || "", category: info.category || "" });
			} else if (isOwner) {
				if (els.streamTitle) els.streamTitle.value = info.title || "";
				if (els.streamCategory) els.streamCategory.value = info.category || "";
			}
			return info;
		}).catch(function (error) {
			if (error && (error.status === 401 || error.status === 403)) showChannelEditor(false);
			return null;
		});
	}

	function loadCategories() {
		var token = String(state.cfg.token || "");
		if (!token || !els.categoryList || els.categoryList.childElementCount) return;
		apiGetJson("/api/v1/categories", token).then(function (json) {
			var items = json && Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
			items.forEach(function (item) {
				var name = typeof item === "string" ? item : String((item && (item.name || item.title)) || "");
				if (!name) return;
				var option = document.createElement("option");
				option.value = name;
				els.categoryList.appendChild(option);
			});
		}).catch(function () {});
	}

	function updateChannelInfo(fields) {
		var channel = normalizeChannel(state.currentChannel || state.cfg.channel);
		var token = String(state.cfg.token || "");
		var body = {};
		var title = String(fields ? fields.title || "" : els.streamTitle?.value || "").trim();
		var category = String(fields ? fields.category || "" : els.streamCategory?.value || "").trim();
		if (title) body.title = title.slice(0, 140);
		if (category) body.category = category.slice(0, 80);
		if (!channel || !token || !Object.keys(body).length) return;
		return fetchJson(HOST + "/api/v1/channels/" + encodeURIComponent(channel), {
			method: "PATCH",
			headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Bearer " + token },
			body: JSON.stringify(body),
			authToken: token
		}).then(async function () {
			const info = await refreshChannelInfo();
			if (fields && (!info || !streamEditor.snapshot() ||
				(body.title && info.title !== body.title) ||
				(body.category && String(info.category || "").trim().toLowerCase() !== body.category.toLowerCase()))) {
				log("VPZone did not confirm the changes. Refresh to check.", "warn");
				return null;
			}
			log("Stream title/category updated on VPZone.", "success");
			return info;
		}).catch(function (error) {
			var message = (error && error.message) || String(error || "update failed");
			if (error && error.status === 422) log("VPZone rejected the update (blocked content): " + message, "error");
			else if (error && error.status === 403) log("Channel update needs the channel:write scope and channel ownership.", "error");
			else log("Channel update failed: " + message, "error");
			if (fields && error.status) throw new Error("VPZone rejected the update. Check channel:write access and the selected category.");
		});
	}

	function loadConfig() {
		var query;
		var hash;
		var saved = {};
		try { saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}") || {}; } catch (e) {}
		state.cfg.channel = normalizeChannel(saved.channel || "");
		state.cfg.wsUrl = normalizeWs(saved.wsUrl || DEFAULT_CONFIG.wsUrl);
		if (LEGACY_WS_URL.test(state.cfg.wsUrl)) state.cfg.wsUrl = DEFAULT_CONFIG.wsUrl;
		state.cfg.token = typeof saved.token === "string" ? saved.token : "";
		state.cfg.clientId = typeof saved.clientId === "string" && saved.clientId ? saved.clientId : DEFAULT_CLIENT_ID;
		state.cfg.redirectUri = normalizeRedirectUri(saved.redirectUri || "");
		state.cfg.scopes = DEFAULT_SCOPES;
		state.cfg.hideMetrics = !!saved.hideMetrics;
		query = new URLSearchParams(window.location.search);
		hash = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
		var requestedChannel = normalizeChannel(query.get("channel") || query.get("username") || query.get("streamUsername") || hash.get("channel") || hash.get("username"));
		if (requestedChannel && !isGenericChannel(requestedChannel)) state.cfg.channel = requestedChannel;
		if (query.get("ws") || query.get("endpoint") || hash.get("ws") || hash.get("endpoint")) state.cfg.wsUrl = normalizeWs(query.get("ws") || query.get("endpoint") || hash.get("ws") || hash.get("endpoint"));
		if (query.get("token") || query.get("auth") || hash.get("token") || hash.get("auth")) state.cfg.token = String(query.get("token") || query.get("auth") || hash.get("token") || hash.get("auth") || "");
		if (query.get("client_id") || hash.get("client_id")) state.cfg.clientId = String(query.get("client_id") || hash.get("client_id") || DEFAULT_CLIENT_ID);
		if (query.get("redirect_uri") || hash.get("redirect_uri")) state.cfg.redirectUri = normalizeRedirectUri(query.get("redirect_uri") || hash.get("redirect_uri"));
		if (query.get("scope") || hash.get("scope")) state.cfg.scopes = mergeScopes(query.get("scope") || hash.get("scope") || DEFAULT_SCOPES);
	}

	function saveConfig() {
		try { localStorage.setItem(CONFIG_KEY, JSON.stringify(state.cfg)); } catch (e) {}
	}

	function syncUiToState() {
		state.cfg.channel = normalizeChannel(els.channel ? els.channel.value : state.cfg.channel);
		state.cfg.wsUrl = normalizeWs(els.wsUrl ? els.wsUrl.value : state.cfg.wsUrl);
		state.cfg.token = String(els.token ? els.token.value : state.cfg.token || "");
		state.cfg.hideMetrics = !!(els.hideMetrics && els.hideMetrics.checked);
		applyMetricsVisibility();
		saveConfig();
		updateAuthChip();
		updateLink();
	}

	function syncStateToUi() {
		var advancedControls = getAdvancedControlSettings();
		if (els.channel) els.channel.value = state.cfg.channel || "";
		if (els.wsUrl) els.wsUrl.value = state.cfg.wsUrl || DEFAULT_CONFIG.wsUrl;
		if (els.token) els.token.value = state.cfg.token || "";
		if (els.hideMetrics) els.hideMetrics.checked = !!state.cfg.hideMetrics;
		if (els.syncDeleteMessages) els.syncDeleteMessages.checked = !!advancedControls.syncDeleteMessages;
		if (els.syncBlockUsers) els.syncBlockUsers.checked = !!advancedControls.syncBlockUsers;
		if (els.syncTimeoutUsers) els.syncTimeoutUsers.checked = !!advancedControls.syncTimeoutUsers;
		applyMetricsVisibility();
		updateAuthChip();
		updateLink();
	}

	function applyMetricsVisibility() {
		if (typeof document !== "undefined" && document.body) {
			document.body.classList.toggle("hide-metrics", !!state.cfg.hideMetrics);
		}
	}

	function syncButtons() {
		if (els.connect) els.connect.disabled = !!state.active;
		if (els.disconnect) els.disconnect.disabled = !state.active;
		if (els.sendMessage) els.sendMessage.disabled = !!state.sending;
	}

	function updateLink() {
		if (!els.channelLink) return;
		var channel = normalizeChannel(state.currentChannel || state.cfg.channel);
		if (!channel) {
			els.channelLink.href = HOST;
			els.channelLink.textContent = "vpzone.tv";
			return;
		}
		els.channelLink.href = HOST + "/chat-dock/" + encodeURIComponent(channel);
		els.channelLink.textContent = "Open VPZone chat";
	}

	function remember(id) {
		var key = String(id);
		if (state.seenIds.has(key)) return false;
		state.seenIds.add(key);
		state.seenOrder.push(key);
		while (state.seenOrder.length > MAX_SEEN_IDS) state.seenIds.delete(state.seenOrder.shift());
		return true;
	}

	function saveReplayHistory() {
		try {
			sessionStorage.setItem(REPLAY_KEY, JSON.stringify({
				channel: state.currentChannel,
				server: normalizeWs(state.cfg.wsUrl),
				ids: Array.from(state.replayIds)
			}));
		} catch (e) {}
	}

	function restoreReplayHistory() {
		state.seenIds.clear();
		state.seenOrder = [];
		state.replayIds.clear();
		try {
			var saved = JSON.parse(sessionStorage.getItem(REPLAY_KEY) || "null");
			if (!saved || saved.channel !== state.currentChannel || saved.server !== normalizeWs(state.cfg.wsUrl) || !Array.isArray(saved.ids)) return;
			saved.ids.slice(-MAX_SEEN_IDS).forEach(function (id) {
				if (typeof id !== "string") return;
				remember(id);
				state.replayIds.add(id);
			});
		} catch (e) {}
	}

	function rememberReplayId(id) {
		if (!id) return;
		state.replayIds.add(String(id));
		while (state.replayIds.size > MAX_SEEN_IDS) state.replayIds.delete(state.replayIds.values().next().value);
	}

	function safeEmoteUrl(value) {
		if (typeof value !== "string" || !value.trim()) return "";
		try {
			var url = new URL(value, HOST);
			return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
		} catch (e) {
			return "";
		}
	}

	function eventEmoteMap(ev) {
		var meta = ev && ev.metadata && typeof ev.metadata === "object" ? ev.metadata : {};
		return (ev && (ev.emoteMap || ev.emote_map)) || meta.emoteMap || meta.emote_map || {};
	}

	function renderMessage(text, emoteMap) {
		text = String(text == null ? "" : text);
		// Capture contract: textonly=true means a literal chatmessage string, not HTML.
		// Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal.
		// HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage.
		// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
		if (state.settings && state.settings.textonlymode) return text;
		if (!emoteMap || typeof emoteMap !== "object") return esc(text).replace(/\n/g, "<br>");
		return text.split(/(\s+)/).map(function (token) {
			var emoteUrl = safeEmoteUrl(emoteMap[token]);
			if (!emoteUrl) return esc(token);
			var label = token.replace(/^:|:$/g, "");
			return '<img src="' + esc(emoteUrl) + '" alt="' + esc(label) + '" title="' + esc(label) + '" class="regular-emote vpzone-emote"/>';
		}).join("").replace(/\n/g, "<br>");
	}

	function basePayload() {
		return { chatbadges: [], backgroundColor: "", textColor: "", chatimg: "", hasDonation: "", membership: "", contentimg: "", /* Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path. */ textonly: !!(state.settings && state.settings.textonlymode), type: "vpzone", sourceName: state.sourceName, sourceImg: state.sourceImg };
	}

	// VPZONE chat frames don't carry an avatar URL — fetch from the public
	// profile-card endpoint (no auth, ~5min CDN cache server-side) and remember
	// per username. Negative lookups are cached briefly to avoid hammering the
	// API when a chatter doesn't have a profile yet.
	function fetchAvatar(username) {
		if (!username) return Promise.resolve("");
		var key = String(username).toLowerCase();
		if (key === "system" || key === "anonymous") return Promise.resolve("");
		var cached = state.avatarCache.get(key);
		if (cached) return Promise.resolve(cached);
		var until = state.avatarNegativeUntil.get(key);
		if (until && until > Date.now()) return Promise.resolve("");
		var pending = state.avatarPending.get(key);
		if (pending) return pending;
		var promise = fetchJson(HOST + "/api/chat/profile-card/" + encodeURIComponent(username))
			.then(function (json) {
				var url = json && json.avatar_url ? absUrl(String(json.avatar_url)) : "";
				if (url) state.avatarCache.set(key, url);
				else state.avatarNegativeUntil.set(key, Date.now() + 5 * 60 * 1000);
				return url;
			})
			.catch(function () {
				state.avatarNegativeUntil.set(key, Date.now() + 60 * 1000);
				return "";
			})
			.then(function (url) {
				state.avatarPending.delete(key);
				return url;
			});
		state.avatarPending.set(key, promise);
		return promise;
	}

	function refreshSourceBranding(channel) {
		channel = normalizeChannel(channel || state.currentChannel || state.cfg.channel);
		if (!channel) {
			state.sourceName = SOURCE_NAME;
			state.sourceImg = "";
			state.sourceBrandChannel = "";
			state.sourceBrandLoaded = true;
			state.sourceBrandPromise = null;
			return Promise.resolve({ sourceName: state.sourceName, sourceImg: state.sourceImg });
		}
		if (state.sourceBrandChannel === channel && state.sourceBrandPromise) return state.sourceBrandPromise;
		if (state.sourceBrandChannel === channel && state.sourceBrandLoaded) {
			return Promise.resolve({ sourceName: state.sourceName, sourceImg: state.sourceImg });
		}

		state.sourceBrandChannel = channel;
		state.sourceBrandLoaded = false;
		state.sourceName = channel;
		state.sourceImg = "";
		state.sourceBrandPromise = fetchJson(HOST + "/api/chat/profile-card/" + encodeURIComponent(channel))
			.then(function (profile) {
				if (state.sourceBrandChannel !== channel) return { sourceName: state.sourceName, sourceImg: state.sourceImg };
				state.sourceName = profile && profile.display_name ? String(profile.display_name) : channel;
				state.sourceImg = profile && profile.avatar_url ? absUrl(String(profile.avatar_url)) : "";
				return { sourceName: state.sourceName, sourceImg: state.sourceImg };
			})
			.catch(function () {
				return { sourceName: state.sourceName, sourceImg: state.sourceImg };
			})
			.then(function (branding) {
				if (state.sourceBrandChannel === channel) {
					state.sourceBrandLoaded = true;
					state.sourceBrandPromise = null;
				}
				return branding;
			});
		return state.sourceBrandPromise;
	}

	function toTimestampMs(value) {
		if (typeof value !== "string" && typeof value !== "number") return null;
		if (typeof value === "string") {
			value = value.trim();
			if (!value) return null;
		}
		var numeric = typeof value === "number" || /^[+-]?\d+(?:\.\d+)?$/.test(value);
		var timestamp = numeric ? Number(value) : Date.parse(value);
		// Incoming epoch numbers may be seconds or milliseconds; never parse them as date text.
		if (numeric && Math.abs(timestamp) < 100000000000) timestamp *= 1000;
		return Number.isFinite(timestamp) && Math.abs(timestamp) <= 8640000000000000
			? Math.trunc(timestamp) : null;
	}

	function eventTime(ev) {
		return ev && (ev.createdAt || ev.timestamp || ev.sentAt || ev.ts) ? (ev.createdAt || ev.timestamp || ev.sentAt || ev.ts) : "";
	}

	function flagValue(value) {
		var text;
		if (value === true || value === 1) return true;
		if (value === false || value === 0 || value == null) return false;
		text = String(value).toLowerCase();
		return text === "true" || text === "1" || text === "yes";
	}

	function eventValue(ev, keys) {
		var meta = ev && ev.metadata && typeof ev.metadata === "object" ? ev.metadata : {};
		var i;
		if (!ev) return "";
		for (i = 0; i < keys.length; i += 1) {
			if (ev[keys[i]] != null && ev[keys[i]] !== "") return ev[keys[i]];
			if (meta[keys[i]] != null && meta[keys[i]] !== "") return meta[keys[i]];
		}
		return "";
	}

	function eventFlag(ev, keys) {
		var meta = ev && ev.metadata && typeof ev.metadata === "object" ? ev.metadata : {};
		var roles = [];
		var i;
		var j;
		for (i = 0; i < keys.length; i += 1) {
			if (flagValue(ev && ev[keys[i]])) return true;
			if (flagValue(meta && meta[keys[i]])) return true;
		}
		if (Array.isArray(ev && ev.roles)) roles = roles.concat(ev.roles);
		if (Array.isArray(meta.roles)) roles = roles.concat(meta.roles);
		for (j = 0; j < roles.length; j += 1) {
			var role = String(roles[j] || "").toLowerCase();
			for (i = 0; i < keys.length; i += 1) {
				if (role === String(keys[i]).toLowerCase().replace(/^is_?/, "")) return true;
			}
		}
		return false;
	}

	function eventMessageId(ev) {
		var value = eventValue(ev, ["messageId", "message_id", "chatMessageId", "chat_message_id", "id"]);
		return value != null && value !== "" ? String(value) : "";
	}

	function mapEventName(value) {
		value = String(value || "").toLowerCase();
		if (value === "msg" || value === "message" || value === "new_message" || value === "chat") return "chat_message";
		if (value === "viewer_join") return "joined";
		if (value === "viewer_quit") return "left";
		if (value === "follow") return "new_follower";
		if (value === "subscribe" || value === "subscription") return "new_subscriber";
		if (value === "gift" || value === "gift_subscription" || value === "gifted_subscription" || value === "subscription_gift" || value === "subgift") return "subscription_gift";
		if (value === "raid") return "raid";
		if (value === "clip") return "clip";
		if (value === "level_up") return "level_up";
		if (value === "stream_started") return "stream_online";
		if (value === "stream_ended") return "stream_offline";
		if (value === "channel_points_redeem") return "reward";
		return value;
	}

	function svgBadge(label, bg, width) {
		width = width || Math.max(20, Math.round(String(label || "").length * 6.5) + 14);
		return { html: '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="16" viewBox="0 0 ' + width + ' 16"><rect x="0.5" y="0.5" rx="3" ry="3" width="' + (width - 1) + '" height="15" fill="' + esc(bg || "#c084fc") + '"></rect><text x="' + (width / 2) + '" y="11" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" font-weight="700" fill="#ffffff">' + esc(label || "") + "</text></svg>", type: "svg" };
	}

	function buildBadges(ev) {
		var badges = [];
		var subMonths = Number(ev.sub_months || ev.subMonths || 0);
		var subLabel = subMonths >= 12 ? Math.floor(subMonths / 12) + "y" : (subMonths >= 1 ? subMonths + "m" : "SUB");
		if (Array.isArray(ev.chatbadges)) badges = badges.concat(ev.chatbadges);
		if (Array.isArray(ev.badges)) badges = badges.concat(ev.badges);
		if (ev.is_owner || ev.isOwner) badges.push(svgBadge("OP", "#c071f5", 20));
		if (eventFlag(ev, ["is_moderator", "isModerator", "moderator", "mod"])) badges.push(svgBadge("MOD", "#00a7ff", 28));
		if (eventFlag(ev, ["is_vip", "isVip", "vip"])) badges.push(svgBadge("VIP", "#ff68b3", 24));
		if (eventFlag(ev, ["is_subscriber", "isSubscriber", "subscriber", "member"])) badges.push(svgBadge(subLabel, ev.tier === "tier3" ? "#00E9E2" : (ev.tier === "tier2" ? "#FF6DE4" : "#f9376b")));
		if (ev.metadata && ev.metadata.source === "twitch") badges.push(svgBadge("TW", "#9146FF", 20));
		return badges;
	}

	function buildChat(ev) {
		var rawName = ev.actorDisplayName || ev.displayName || ev.actorUsername || ev.username || "";
		var messageId = eventMessageId(ev);
		var isSubscriber = eventFlag(ev, ["is_subscriber", "isSubscriber", "subscriber", "member"]);
		var isModerator = eventFlag(ev, ["is_moderator", "isModerator", "moderator", "mod"]);
		var isVip = eventFlag(ev, ["is_vip", "isVip", "vip"]);
		var isOwner = eventFlag(ev, ["is_owner", "isOwner", "owner", "broadcaster"]);
		if (!rawName || String(rawName).toLowerCase() === "system") return null;
		var data = basePayload();
		if (messageId) data.id = messageId;
		data.chatname = esc(rawName);
		data.username = ev.actorUsername || ev.username || "";
		data.chatmessage = renderMessage(ev.message || ev.text || ev.body || ev.content || "", eventEmoteMap(ev));
		data.chatimg = absUrl(ev.actorAvatarUrl || ev.avatarUrl || ev.actorAvatar || ev.avatar_url || ev.profileImage || "");
		data.contentimg = absUrl(ev.contentimg || ev.contentImage || ev.imageUrl || "");
		data.chatbadges = buildBadges(ev);
		data.membership = ev.metadata && ev.metadata.actorRank ? nice(ev.metadata.actorRank) : (isSubscriber ? "Subscriber" : "");
		data.nameColor = ev.actorNameColor || ev.nameColor || ev.color || "#c084fc";
		data.userid = ev.actorUsername || ev.username || (ev.actorUserId != null ? String(ev.actorUserId) : (ev.userId != null ? String(ev.userId) : ""));
		if (isModerator) data.mod = true;
		if (isVip) data.vip = true;
		if (isSubscriber) data.member = true;
		data.timestamp = toTimestampMs(eventTime(ev));
		data.meta = { streamUsername: ev.streamUsername || state.currentChannel || state.cfg.channel, createdAt: toTimestampMs(eventTime(ev)), actorUsername: ev.actorUsername || ev.username || "", actorRank: ev.metadata && ev.metadata.actorRank ? ev.metadata.actorRank : "", rawEventType: ev.eventType || ev.type || "chat_message", transport: "websocket", isSubscriber: isSubscriber, subMonths: Number(ev.sub_months || ev.subMonths || 0), isOwner: isOwner, isModerator: isModerator, isVip: isVip };
		if (messageId) data.meta.messageId = messageId;
		// Reply threading — VPZone denormalizes the target into
		// metadata.reply_to {message_id, username, excerpt}, so unlike Kick no
		// message cache is needed. Output shape mirrors Kick's reply rows:
		// `initial` label + quoted prefix on chatmessage + meta.reply.
		var replyTo = ev.metadata && typeof ev.metadata === "object" && ev.metadata.reply_to && typeof ev.metadata.reply_to === "object" ? ev.metadata.reply_to : null;
		if (replyTo && !(state.settings && state.settings.excludeReplyingTo) && data.chatmessage) {
			var replyAuthor = String(replyTo.username || "");
			var replyText = String(replyTo.excerpt || "");
			var replyLabel = replyAuthor && replyText ? replyAuthor + ": " + replyText : (replyAuthor || replyText);
			if (replyLabel) {
				data.initial = replyLabel;
				data.reply = data.chatmessage;
				// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
				if (state.settings && state.settings.textonlymode) data.chatmessage = replyLabel + ": " + data.chatmessage;
				else data.chatmessage = "<i><small>" + esc(replyLabel) + ":&nbsp;</small></i> " + data.chatmessage;
				data.meta.reply = { messageId: replyTo.message_id ? String(replyTo.message_id) : "", author: replyAuthor, text: replyText };
			}
		}
		var commandText = String(ev.message || ev.text || ev.body || ev.content || "").trim();
		if (messageId && commandText.charAt(0) === "!" && commandText.length <= 200) {
			var now = Date.now();
			vpzoneBanCommands.forEach(function (entry, id) { if (now - entry.received > 120000) vpzoneBanCommands.delete(id); });
			if (!vpzoneBanCommands.has(String(messageId))) vpzoneBanCommands.set(String(messageId), {
				text: commandText, allowed: isOwner || isModerator,
				channel: normalizeChannel(ev.streamUsername || state.currentChannel || state.cfg.channel), received: now,
				sent: toTimestampMs(eventTime(ev)) || now, used: false
			});
			while (vpzoneBanCommands.size > 100) vpzoneBanCommands.delete(vpzoneBanCommands.keys().next().value);
		}
		return data.chatname && data.chatmessage ? data : null;
	}

	function buildEvent(ev) {
		var mapped = mapEventName(ev.eventType || ev.type || "");
		var data;
		var messageId = eventMessageId(ev);
		var isSubscriber = eventFlag(ev, ["is_subscriber", "isSubscriber", "subscriber", "member"]);
		var isModerator = eventFlag(ev, ["is_moderator", "isModerator", "moderator", "mod"]);
		var isVip = eventFlag(ev, ["is_vip", "isVip", "vip"]);
		var isOwner = eventFlag(ev, ["is_owner", "isOwner", "owner", "broadcaster"]);
		if (!mapped || mapped === "presence" || mapped === "chat_message") return null;
		if (state.settings.hideevents) return null;
		if (mapped === "joined" && !state.settings.capturejoinedevent) return null;
		var rawName = ev.actorDisplayName || ev.displayName || ev.actorUsername || ev.username || "";
		if (!rawName || String(rawName).toLowerCase() === "system") return null;
		data = basePayload();
		if (messageId) data.id = messageId;
		data.event = mapped;
		data.chatname = esc(rawName);
		data.username = ev.actorUsername || ev.username || "";
		data.chatmessage = renderMessage(ev.body || ev.message || ev.text || mapped, eventEmoteMap(ev));
		data.chatimg = absUrl(ev.actorAvatarUrl || ev.avatarUrl || ev.actorAvatar || ev.avatar_url || ev.profileImage || "");
		data.chatbadges = buildBadges(ev);
		data.membership = ev.metadata && ev.metadata.actorRank ? nice(ev.metadata.actorRank) : (isSubscriber ? "Subscriber" : "");
		data.nameColor = ev.actorNameColor || ev.nameColor || ev.color || "#c084fc";
		data.userid = ev.actorUsername || ev.username || (ev.actorUserId != null ? String(ev.actorUserId) : (ev.userId != null ? String(ev.userId) : ""));
		if (isModerator) data.mod = true;
		if (isVip) data.vip = true;
		if (isSubscriber) data.member = true;
		data.timestamp = toTimestampMs(eventTime(ev));
		data.meta = { streamUsername: ev.streamUsername || state.currentChannel || state.cfg.channel, createdAt: toTimestampMs(eventTime(ev)), actorUsername: ev.actorUsername || ev.username || "", actorRank: ev.metadata && ev.metadata.actorRank ? ev.metadata.actorRank : "", rawEventType: ev.eventType || ev.type || "", transport: "websocket", isSubscriber: isSubscriber, isOwner: isOwner, isModerator: isModerator, isVip: isVip };
		if (messageId) data.meta.messageId = messageId;
		if (mapped === "new_follower") data.meta.followedOn = toTimestampMs(eventTime(ev));
		if (mapped === "new_subscriber") data.meta.subscribedOn = toTimestampMs(eventTime(ev));
		if (mapped === "subscription_gift") {
			var giftMeta = ev.metadata && typeof ev.metadata === "object" ? ev.metadata : {};
			if (giftMeta.gift_count && Number(giftMeta.gift_count) > 1) data.subtitle = "x" + giftMeta.gift_count;
			else if (giftMeta.gift_recipient) data.subtitle = "to " + esc(String(giftMeta.gift_recipient));
			if (giftMeta.tier) data.membership = "Gifted " + nice(giftMeta.tier);
		}
		if (mapped === "raid") {
			var raidMeta = ev.metadata && typeof ev.metadata === "object" ? ev.metadata : {};
			if (raidMeta.viewer_count != null) data.meta.viewers = Number(raidMeta.viewer_count) || 0;
		}
		if (mapped === "shoutout") {
			var target = ev.metadata && ev.metadata.target_user ? String(ev.metadata.target_user) : "";
			if (target) {
				data.chatmessage = renderMessage("gave a shoutout to @" + target, eventEmoteMap(ev));
				data.meta.targetUser = target;
			}
		}
		return data.chatname ? data : null;
	}

	function appendFeed(data) {
		var avatar = data.chatimg ? '<img class="avatar" src="' + esc(data.chatimg) + '" alt="" />' : '<span class="avatar placeholder"></span>';
		// textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode.
		var body = data.textonly ? esc(String(data.chatmessage || "")).replace(/\n/g, "<br>") : String(data.chatmessage || "");
		var label = data.event ? '<span class="event-pill">' + esc(data.chatmessage || data.event) + "</span>" : '<span class="feed-message">' + body + "</span>";
		addLine(els.feed, "feed-entry", '<div class="feed-top">' + avatar + '<div style="min-width:0;flex:1 1 auto;"><div class="feed-meta">' + esc(data.timestamp ? new Date(data.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString()) + "</div><div><span class=\"feed-name\">" + esc(stripHtml(data.chatname || "")) + "</span></div><div class=\"feed-message\">" + label + "</div></div></div>");
	}

	function viewerCount(obj) {
		var values = [];
		function push(value) { if (typeof value !== "undefined" && value !== null) values.push(value); }
		if (!obj || typeof obj !== "object") return null;
		push(obj.viewerCount); push(obj.viewer_count); push(obj.viewers); push(obj.count); push(obj.online);
		if (obj.meta && typeof obj.meta === "object") { push(obj.meta.viewerCount); push(obj.meta.viewer_count); push(obj.meta.viewers); push(obj.meta.count); }
		if (obj.presence && typeof obj.presence === "object") { push(obj.presence.viewerCount); push(obj.presence.viewer_count); push(obj.presence.viewers); push(obj.presence.count); }
		if (obj.payload && typeof obj.payload === "object") { push(obj.payload.viewerCount); push(obj.payload.viewer_count); push(obj.payload.viewers); push(obj.payload.count); }
		if (obj.data && typeof obj.data === "object") { push(obj.data.viewerCount); push(obj.data.viewer_count); push(obj.data.viewers); push(obj.data.count); }
		for (var i = 0; i < values.length; i += 1) {
			var num = Number(values[i]);
			if (isFinite(num)) return num;
		}
		return null;
	}

	function handlePresence(obj) {
		var count = viewerCount(obj);
		if (count === null) {
			log("Presence update received.", "info");
			return;
		}
		count = Math.max(0, Math.round(count));
		chip(els.viewerChip, "Viewers: " + String(count), count > 0 ? "good" : "");
		chip(els.lastEventChip, "Last event: Presence", count > 0 ? "good" : "");
		if (state.lastViewerCount === count) return;
		state.lastViewerCount = count;
		if (state.settings.showviewercount || state.settings.hypemode) {
			refreshSourceBranding().then(function () {
				pushMessage({ type: "vpzone", event: "viewer_update", meta: count, sourceName: state.sourceName, sourceImg: state.sourceImg });
			});
		}
	}

	// System frames whose body is just an announcement (e.g. join messages from
	// the server fallback path) carry no user identity worth surfacing. We drop
	// them so the dock doesn't render "system: alice just joined" rows.
	function isJoinAnnouncement(ev) {
		if (!ev) return false;
		var t = String(ev.eventType || ev.type || "").toLowerCase();
		if (t !== "system") return false;
		if (ev.metadata && ev.metadata.kind) return false;
		var body = String(ev.body || ev.message || ev.text || "");
		return /\bjust\s+joined\b/i.test(body);
	}

	// Some VPZONE system frames identify the real actor via `metadata.username`
	// (level_up, etc.) rather than the top-level `username` which is hard-coded
	// to "system". Lift it so downstream renderers attribute the row correctly.
	// `metadata.kind` is always promoted so kinds without a metadata actor
	// (pixels_cheer carries the sender in the top-level username field;
	// stream_started/ended carry no actor at all) still route by kind.
	function liftSystemActor(ev) {
		if (!ev || String(ev.eventType || ev.type || "").toLowerCase() !== "system") return;
		var meta = ev.metadata;
		if (!meta || typeof meta !== "object") return;
		var name = meta.username || meta.actorUsername || meta.user || "";
		if (name) {
			ev.actorUsername = name;
			ev.actorDisplayName = meta.display_name || meta.actorDisplayName || name;
		}
		if (meta.kind) ev.type = String(meta.kind);
	}

	function pixelsLabel(amount) {
		var n = parseInt(amount, 10);
		if (!isFinite(n) || n <= 0) return "";
		return n.toLocaleString() + " " + (n === 1 ? "Pixel" : "Pixels");
	}

	// Pixels cheers arrive as system frames with `metadata.kind:"pixels_cheer"`
	// (amount + optional message; the sender sits in the top-level username
	// field). Render them as a donation-bearing chat row — same shape Kick uses
	// for tips (`hasDonation` label, `event` left blank per the payload contract).
	function buildPixelsCheer(ev) {
		var meta = ev.metadata && typeof ev.metadata === "object" ? ev.metadata : {};
		var label = pixelsLabel(meta.amount);
		if (!label) return null;
		// Blank out the server-composed body ("X sent N Pixels!") — the donation
		// label carries that information; only the cheerer's own text remains.
		var data = buildChat(Object.assign({}, ev, { type: "msg", message: meta.message ? String(meta.message) : "", body: "", text: "", content: "" }));
		if (!data) {
			var rawName = ev.actorDisplayName || ev.displayName || ev.actorUsername || ev.username || "";
			if (!rawName || String(rawName).toLowerCase() === "system") return null;
			data = basePayload();
			data.chatname = esc(rawName);
			data.username = ev.actorUsername || ev.username || "";
			data.chatmessage = "";
			data.chatimg = absUrl(ev.actorAvatarUrl || ev.avatarUrl || ev.actorAvatar || ev.avatar_url || "");
			data.nameColor = ev.actorNameColor || ev.nameColor || ev.color || "#c084fc";
			data.userid = ev.actorUsername || ev.username || "";
			data.timestamp = toTimestampMs(eventTime(ev));
			data.meta = { streamUsername: state.currentChannel || state.cfg.channel, transport: "websocket" };
		}
		data.hasDonation = label;
		data.event = "";
		data.meta.rawEventType = "pixels_cheer";
		data.meta.pixels = parseInt(meta.amount, 10) || 0;
		return data;
	}

	function checkVPZoneAutoBan(ev, live) {
		var channel = live.channel, token = state.cfg.token;
		var sent = toTimestampMs(eventTime(ev));
		var sender = String(ev.actorUsername || ev.username || "").toLowerCase();
		if (state.socket !== live.socket || sent == null || sent < live.since || mapEventName(ev.eventType || ev.type) !== "chat_message" ||
			!/^[a-z0-9_-]{1,100}$/.test(sender) || sender === "system" || sender === channel ||
			(ev.streamUsername && normalizeChannel(ev.streamUsername) !== channel) ||
			(ev.metadata && ev.metadata.source && ev.metadata.source !== "vpzone")) return;
		if (eventFlag(ev, ["is_owner", "isOwner", "owner", "broadcaster", "is_moderator", "isModerator", "moderator", "mod", "admin"]) ||
			/^(mod|moderator|owner|broadcaster|admin)$/i.test(ev.metadata && ev.metadata.actorRank)) {
			if (vpzoneAutoBan.ignoreSplitSender) vpzoneAutoBan.ignoreSplitSender(sender);
			return;
		}
		vpzoneAutoBan.check(channel, eventMessageId(ev), sender, ev.message || ev.text || ev.body || ev.content, sent, async function (stillEnabled, duration) {
			if (!stillEnabled() || state.socket !== live.socket || state.cfg.token !== token || sender === normalizeChannel(state.meUsername)) return;
			if (!state.meUsername) return false;
			await apiBanUser(channel, sender, token, duration);
			return true;
		}, live.socket);
	}

	function handleEvent(ev, live) {
		var key;
		if (!ev || typeof ev !== "object") return;
		if (isJoinAnnouncement(ev)) return;
		if (live && vpzoneAutoBan && vpzoneAutoBan.enabled) checkVPZoneAutoBan(ev, live);
		liftSystemActor(ev);
		var mapped = mapEventName(ev.eventType || ev.type || "");
		var meta = ev.metadata && typeof ev.metadata === "object" ? ev.metadata : {};
		// Only incoming raids are events for the channel being watched; the
		// outgoing half of the pair belongs to the raiding channel's feed.
		if (mapped === "raid") {
			if (meta.kind === "outgoing") return;
			if (!(ev.actorUsername || ev.username) || String(ev.actorUsername || ev.username).toLowerCase() === "system") {
				ev.actorUsername = meta.source_slug || "";
				ev.actorDisplayName = meta.source_display || meta.source_slug || "";
			}
		}
		// stream_started/stream_ended frames carry no actor — attribute them to
		// the channel itself so buildEvent doesn't drop them.
		if ((mapped === "stream_online" || mapped === "stream_offline") && (!(ev.actorUsername || ev.username) || String(ev.actorUsername || ev.username).toLowerCase() === "system")) {
			ev.actorUsername = state.currentChannel || state.cfg.channel || "";
			ev.actorDisplayName = ev.actorUsername;
		}
		var nativeId = eventMessageId(ev);
		key = nativeId || [eventTime(ev), ev.actorUsername || ev.username || "", ev.eventType || ev.type || "", ev.message || ev.text || ev.body || ev.content || ""].join("::");
		if (!remember(key)) return;
		var pending = { id: nativeId, cancelled: false };
		state.pendingEvents.add(pending);
		var actor = ev.actorUsername || ev.username || "";
		var hasCarriedAvatar = !!(ev.actorAvatarUrl || ev.avatarUrl || ev.actorAvatar || ev.avatar_url || ev.profileImage);
		var enrich = hasCarriedAvatar ? Promise.resolve("") : fetchAvatar(actor);
		Promise.all([enrich, refreshSourceBranding()]).then(function (results) {
			state.pendingEvents.delete(pending);
			if (pending.cancelled) return;
			var avatarUrl = results[0];
			if (avatarUrl && !hasCarriedAvatar) ev.avatarUrl = avatarUrl;
			var data;
			if (mapped === "pixels_cheer") data = buildPixelsCheer(ev);
			else if (mapped === "mod_message") {
				// Highlighted moderator chat row — keep it a chat message rather
				// than inventing a new event name.
				data = buildChat(Object.assign({}, ev, { type: "msg" }));
				if (data) {
					data.mod = true;
					data.backgroundColor = "rgba(0, 167, 255, 0.15)";
					data.meta.rawEventType = "mod_message";
				}
			}
			else if (mapped === "chat_message") data = buildChat(ev);
			else data = buildEvent(ev);
			if (!data) return;
			if (pushMessage(data) && nativeId) {
				// Pending enrichment must not suppress replay after a reload.
				rememberReplayId(nativeId);
			}
			appendFeed(data);
			chip(els.lastEventChip, "Last event: " + nice(data.event || ev.eventType || ev.type || "message"), data.event ? "warn" : "good");
		});
	}

	function isVpzoneFrame(payload) {
		if (!payload || typeof payload !== "object") return false;
		if (payload.eventType || payload.actorUsername || payload.actorDisplayName || payload.message) return true;
		if (payload.username && (payload.body != null || payload.text != null || payload.content != null)) return true;
		if (mapEventName(payload.type) === "chat_message") return true;
		return false;
	}

	function routePayload(payload, live) {
		var type;
		var ev;
		if (Array.isArray(payload)) { payload.forEach(function (entry) { routePayload(entry, live); }); return; }
		if (!payload || typeof payload !== "object") return;
		if (Array.isArray(payload.events)) { payload.events.forEach(function (entry) { routePayload(entry, live); }); return; }
		type = String(payload.type || "").toLowerCase();
		if (type === "delete_message") {
			var deletedId = payload.metadata && (payload.metadata.messageId || payload.metadata.message_id);
			if (deletedId != null && deletedId !== "") {
				deletedId = String(deletedId);
				state.pendingEvents.forEach(function (pending) { if (pending.id === deletedId) pending.cancelled = true; });
				remember(deletedId);
				rememberReplayId(deletedId);
				pushDelete({ meta: { messageId: deletedId } });
			}
			return;
		}
		if (type === "clear_chat") {
			state.pendingEvents.forEach(function (pending) { pending.cancelled = true; rememberReplayId(pending.id); });
			pushDelete({});
			return;
		}
		if (type === "presence") { handlePresence(payload); return; }
		if (type === "stream_event" || type === "chat_event") {
			ev = payload.event && typeof payload.event === "object" ? payload.event : payload.data;
			if (ev && String(ev.eventType || ev.type || "").toLowerCase() === "presence") handlePresence(ev);
			else handleEvent(ev, live);
			return;
		}
		if (payload.error || type === "error") {
			setStatus("error", "VPZone error: " + String(payload.error || payload.message || "Unknown error"), { channel: state.currentChannel, wsUrl: state.cfg.wsUrl });
			log("VPZone reported an error: " + String(payload.error || payload.message || "Unknown error"), "error");
			return;
		}
		if (payload.event && typeof payload.event === "object") {
			if (String(payload.event.eventType || payload.event.type || "").toLowerCase() === "presence") handlePresence(payload.event);
			else handleEvent(payload.event, live);
			return;
		}
		if (isVpzoneFrame(payload)) {
			if (String(payload.eventType || payload.type || "").toLowerCase() === "presence") handlePresence(payload);
			else handleEvent(payload, live);
			return;
		}
		if (viewerCount(payload) !== null) handlePresence(payload);
	}

	function clearReconnect() {
		if (!state.reconnectTimer) return;
		clearTimeout(state.reconnectTimer);
		state.reconnectTimer = null;
	}

	function closeSocket() {
		if (vpzoneAutoBan && vpzoneAutoBan.forgetSplit) vpzoneAutoBan.forgetSplit();
		if (!state.socket) return;
		try {
			state.socket.onopen = null;
			state.socket.onmessage = null;
			state.socket.onerror = null;
			state.socket.onclose = null;
			state.socket.close();
		} catch (e) {}
		state.socket = null;
		wsProxy.readyState = READY_STATE.CLOSED;
	}

	function scheduleReconnect(reason) {
		if (!state.active || state.manualDisconnect || state.reconnectTimer) return;
		setStatus("connecting", "Connection closed. Reconnecting in 4s...", { channel: state.currentChannel, wsUrl: state.cfg.wsUrl });
		log(reason || "VPZone connection closed. Reconnecting soon.", "warn");
		state.reconnectTimer = setTimeout(function () {
			state.reconnectTimer = null;
			openSocket(true);
		}, RECONNECT_DELAY_MS);
	}

	function openSocket(isReconnect, renewed) {
		var channel = normalizeChannel(state.currentChannel || state.cfg.channel);
		var wsUrl;
		var displayUrl;
		var socket;
		if (!state.active) return;
		if (!channel) throw new Error("Channel is required.");
		var attempt = ++state.socketAttempt;
		// Only renew the saved OAuth login for VPZone's own chat endpoint.
		var tokens = state.tokens;
		if (!renewed && tokens && tokens.refresh_token && tokens.access_token === state.cfg.token &&
			tokens.expires_at && tokens.expires_at <= Date.now() && state.cfg.wsUrl === DEFAULT_CONFIG.wsUrl) {
			setStatus("connecting", "Refreshing VPZone sign-in...");
			return refreshOAuthToken().then(function () {
				if (state.active && attempt === state.socketAttempt) openSocket(isReconnect, true);
			}, function (error) {
				if (!state.active || attempt !== state.socketAttempt) return;
				// Another window's renewal can replace both expired tokens for this login.
				var current = state.tokens;
				if (current && (current === tokens || (tokens.loginId && current.loginId === tokens.loginId)) &&
					state.cfg.token === current.access_token &&
					!error.signInChanged && !isInvalidGrant(error) &&
					(!error.status || error.status === 408 || error.status === 429 || error.status >= 500)) {
					scheduleReconnect("VPZone sign-in unavailable. Retrying.");
					return;
				}
				state.active = false;
				setStatus("error", error.signInChanged ? error.message : "Check VPZone sign-in and reconnect.");
				syncButtons();
			});
		}
		wsUrl = buildSocketUrl(channel, !!isReconnect);
		displayUrl = normalizeWs(state.cfg.wsUrl);
		closeSocket();
		state.currentChannel = channel;
		updateLink();
		wsProxy.readyState = READY_STATE.CONNECTING;
		showBadOriginHelp(false);
		setStatus("connecting", (isReconnect ? "Reconnecting" : "Connecting") + " @" + channel + "...", { channel: channel, wsUrl: displayUrl });
		log((isReconnect ? "Reconnecting" : "Connecting") + " chat for @" + channel + ".", "info");
		try { socket = new WebSocket(wsUrl); } catch (error) {
			setStatus("error", "Connection failed: " + ((error && error.message) || error), { channel: channel, wsUrl: displayUrl });
			log("Connection failed: " + ((error && error.message) || error), "error");
			scheduleReconnect("Connection setup failed.");
			return;
		}
		state.socket = socket;
		var live = null;
		socket.onopen = function () {
			if (new URL(wsUrl).origin === new URL(DEFAULT_CONFIG.wsUrl).origin) {
				live = { channel: channel, socket: socket, since: Date.now() };
			}
			wsProxy.readyState = READY_STATE.OPEN;
			setStatus("connected", "Connected to @" + channel + ".", { channel: channel, wsUrl: displayUrl });
			log("Connected to @" + channel + (state.cfg.token ? " (authenticated)." : "."), "success");
			refreshChannelInfo();
			loadCategories();
		};
		socket.onmessage = function (event) {
			try {
				routePayload(JSON.parse(event.data), live);
			} catch (e) { log("Ignoring non-JSON socket payload.", "warn"); }
		};
		socket.onerror = function () { log("VPZone socket error.", "error"); };
		socket.onclose = function (event) {
			var reason = "VPZone connection closed";
			state.socket = null;
			wsProxy.readyState = READY_STATE.CLOSED;
			if (event && typeof event.code !== "undefined") reason += " (code " + event.code + (event.reason ? ", " + event.reason : "") + ")";
			// 1008 = policy violation. The VPZONE chat server uses it for
			// "bad channel", "banned", and other unrecoverable rejections —
			// reconnecting would just loop forever, so stop the worker and
			// surface a meaningful message based on the close reason.
			if (event && event.code === 1008) {
				state.active = false;
				var rejReason = String(event.reason || "");
				var isBadOrigin = /bad origin/i.test(rejReason);
				var msg = /bad channel/i.test(rejReason)
					? "VPZone rejected channel @" + channel + "."
					: /banned/i.test(rejReason)
						? "VPZone banned this account from @" + channel + "."
						: "VPZone rejected the connection: " + (rejReason || "policy violation");
				showBadOriginHelp(isBadOrigin);
				setStatus("error", msg, { channel: channel, wsUrl: displayUrl });
				log(reason + ". " + msg, "error");
				syncButtons();
				return;
			}
			if (!state.active || state.manualDisconnect) {
				setStatus("disconnected", "Disconnected.", { channel: channel, wsUrl: displayUrl });
				log(reason + ".", "warn");
				return;
			}
			scheduleReconnect(reason + ".");
		};
	}

	function connect() {
		if (streamEditor?.only) {
			syncUiToState();
			if (!state.cfg.token) return;
			return apiGetJson("/api/v1/me", state.cfg.token).then(function (json) {
				state.meUsername = normalizeChannel(json?.data?.profile?.username);
				if (!state.meUsername) throw new Error("Check VPZone sign-in.");
				state.currentChannel = state.meUsername;
				els.channel.value = state.currentChannel;
				loadCategories();
				return refreshChannelInfo();
			}).catch(error => log(error.message, "error"));
		}
		state.pendingEvents.forEach(function (pending) { pending.cancelled = true; });
		if (state.currentChannel) saveReplayHistory();
		syncUiToState();
		if (!state.cfg.channel) throw new Error("Channel is required.");
		state.active = true;
		state.manualDisconnect = false;
		state.currentChannel = state.cfg.channel;
		refreshSourceBranding(state.currentChannel);
		state.lastViewerCount = null;
		restoreReplayHistory();
		chip(els.viewerChip, "Viewers: -", "");
		chip(els.lastEventChip, "Last event: Waiting", "");
		syncButtons();
		clearReconnect();
		openSocket(false);
	}

	function disconnect(manual) {
		state.pendingEvents.forEach(function (pending) { pending.cancelled = true; });
		state.manualDisconnect = manual !== false;
		state.active = false;
		clearReconnect();
		closeSocket();
		showBadOriginHelp(false);
		setStatus("disconnected", manual ? "Disconnected." : "VPZone connection stopped.");
		syncButtons();
	}

	function bridge() {
		installFetchBridgeResponder();
		if (extAvailable() && !window.__SSN_VPZONE_WS_RUNTIME_LISTENER__) {
			try {
				chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
					try {
						if (request?.type === "SSN_STREAM_INFO") return window.SSNStreamEditor.forward(request, sendResponse);
					if (window.SSNStreamEditor?.only) { sendResponse(false); return; }
					if (request === "getSource") { sendResponse("vpzone"); return; }
						if (request === "focusChat") { sendResponse(false); return; }
						if (request && typeof request === "object") {
							if ("settings" in request) state.settings = request.settings || {};
							if ("state" in request) state.isExtensionOn = !!request.state;
							if ("settings" in request || "state" in request) { sendResponse(true); return; }
							if (request.type === "SEND_MESSAGE") {
								sendChatMessage(request.message).then(function () {
									sendResponse(true);
								}).catch(function (error) {
									log("VPZone SEND_MESSAGE failed: " + ((error && error.message) || error), "error");
									sendResponse(false);
								});
								return true;
							}
							if (request.type === "SOURCE_CONTROL") {
								handleSourceControlRequest(request).then(function (handled) {
									sendResponse((request.control === "banCommand" || request.control === "moderateSender" || request.control === "timeoutUser") ? handled : !!handled);
								}).catch(function () {
									sendResponse(false);
								});
								return true;
							}
						}
					} catch (error) {
						log("Extension bridge error: " + ((error && error.message) || error), "error");
					}
					sendResponse(false);
				});
				window.__SSN_VPZONE_WS_RUNTIME_LISTENER__ = true;
			} catch (e) {}
		}
		if (extAvailable()) {
			try {
				chrome.runtime.sendMessage(chrome.runtime.id, { getSettings: true }, function (response) {
					if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError) return;
					response = response || {};
					if ("settings" in response) state.settings = response.settings || {};
					if ("state" in response) state.isExtensionOn = !!response.state;
				});
			} catch (e) {}
		}
		window.addEventListener("message", function (event) {
			var request = event && event.data;
			if (!request || typeof request !== "object") return;
			if (request.source === FETCH_BRIDGE_SOURCE && request.type === EXTENSION_MESSAGE && request.request) request = request.request;
			if (request.__ssappSendToTab) request = request.__ssappSendToTab;
			if ("settings" in request) state.settings = request.settings || {};
			if ("state" in request) state.isExtensionOn = !!request.state;
			if ("settings" in request || "state" in request) return;
			if (request.type === "SEND_MESSAGE") {
				sendChatMessage(request.message).catch(function (error) {
					log("VPZone postMessage SEND_MESSAGE failed: " + ((error && error.message) || error), "error");
				});
				return;
			}
			if (request.type === "SOURCE_CONTROL") {
				handleSourceControlRequest(request).then(function (result) {
					if ((request.control === "banCommand" || request.control === "moderateSender" || request.control === "timeoutUser") && request.banRequestId) window.dispatchEvent(new CustomEvent("vpzoneBanResult", { detail: { requestId: request.banRequestId, result: result } }));
				}).catch(function () {});
			}
		});
	}

	function bindUi() {
		if (els.save) els.save.addEventListener("click", function () { syncUiToState(); syncStateToUi(); log("Advanced settings saved.", "success"); });
		if (els.authorize) els.authorize.addEventListener("click", function () { startOAuth().catch(function (error) { setStatus("error", "Sign-in failed: " + ((error && error.message) || error)); log("Sign-in failed: " + ((error && error.message) || error), "error"); }); });
		if (els.clearAuth) els.clearAuth.addEventListener("click", function () { clearOAuth(); });
		if (els.connect) els.connect.addEventListener("click", function () { try { connect(); } catch (error) { setStatus("error", "Connect failed: " + ((error && error.message) || error)); log("Connect failed: " + ((error && error.message) || error), "error"); syncButtons(); } });
		if (els.disconnect) els.disconnect.addEventListener("click", function () { disconnect(true); });
		if (els.chatForm) els.chatForm.addEventListener("submit", function (event) { event.preventDefault(); sendManualChat(); });
		if (els.channel) {
			els.channel.addEventListener("change", function () { state.cfg.channel = normalizeChannel(els.channel.value); updateLink(); });
			els.channel.addEventListener("keydown", function (event) { if (event.key === "Enter" && !state.active && els.connect) { event.preventDefault(); els.connect.click(); } });
		}
		if (els.wsUrl) els.wsUrl.addEventListener("change", function () { els.wsUrl.value = normalizeWs(els.wsUrl.value); });
		if (els.token) els.token.addEventListener("change", function () { state.cfg.token = String(els.token.value || ""); state.meUsername = null; updateAuthChip(); });
		if (els.hideMetrics) els.hideMetrics.addEventListener("change", function () { state.cfg.hideMetrics = !!els.hideMetrics.checked; applyMetricsVisibility(); saveConfig(); });
		if (els.updateChannel) els.updateChannel.addEventListener("click", function (event) {
			event.preventDefault();
			syncUiToState();
			if (streamEditor) streamEditor.saveLocal(updateChannelInfo).catch(error => log(error.message, "error"));
			else updateChannelInfo();
		});
		if (els.refreshChannel) els.refreshChannel.addEventListener("click", function (event) { event.preventDefault(); syncUiToState(); refreshChannelInfo(); });
		if (els.syncDeleteMessages) els.syncDeleteMessages.addEventListener("change", function () {
			var settings = getAdvancedControlSettings();
			settings.syncDeleteMessages = !!els.syncDeleteMessages.checked;
			saveAdvancedControlSettings(settings);
		});
		if (els.syncBlockUsers) els.syncBlockUsers.addEventListener("change", function () {
			var settings = getAdvancedControlSettings();
			settings.syncBlockUsers = !!els.syncBlockUsers.checked;
			saveAdvancedControlSettings(settings);
		});
		if (els.syncTimeoutUsers) els.syncTimeoutUsers.addEventListener("change", function () {
			var settings = getAdvancedControlSettings();
			settings.syncTimeoutUsers = !!els.syncTimeoutUsers.checked;
			saveAdvancedControlSettings(settings);
		});
		try { window.__SSAPP_START_VPZONE_AUTH__ = function () { return startExternalOAuth(); }; } catch (e) {}
	}

	function cacheElements() {
		els.channel = document.getElementById("channel-input");
		els.wsUrl = document.getElementById("ws-url");
		els.token = document.getElementById("auth-token");
		els.save = document.getElementById("save-config");
		els.authorize = document.getElementById("authorize-btn");
		els.clearAuth = document.getElementById("clear-auth-btn");
		els.connect = document.getElementById("connect-btn");
		els.disconnect = document.getElementById("disconnect-btn");
		els.chatForm = document.getElementById("chat-compose");
		els.chatMessage = document.getElementById("chat-message");
		els.sendMessage = document.getElementById("send-message-btn");
		els.hideMetrics = document.getElementById("hide-metrics");
		els.syncDeleteMessages = document.getElementById("sync-delete-messages");
		els.syncBlockUsers = document.getElementById("sync-block-users");
		els.syncTimeoutUsers = document.getElementById("sync-timeout-users");
		els.channelEditor = document.getElementById("channel-editor");
		els.streamTitle = document.getElementById("stream-title");
		els.streamCategory = document.getElementById("stream-category");
		els.categoryList = document.getElementById("category-list");
		els.updateChannel = document.getElementById("update-channel-btn");
		els.refreshChannel = document.getElementById("refresh-channel-btn");
		els.socketChip = document.getElementById("socket-chip");
		els.viewerChip = document.getElementById("viewer-chip");
		els.lastEventChip = document.getElementById("last-event-chip");
		els.authChip = document.getElementById("auth-chip");
		els.statusText = document.getElementById("status-text");
		els.badOriginHelp = document.getElementById("bad-origin-help");
		els.channelLink = document.getElementById("channel-link");
		els.feed = document.getElementById("feed");
		els.log = document.getElementById("log");
	}

	function boot() {
		cacheElements();
		loadConfig();
		loadTokens();
		syncStateToUi();
		chip(els.socketChip, "Connection: disconnected", "bad");
		chip(els.viewerChip, "Viewers: -", "");
		chip(els.lastEventChip, "Last event: Waiting", "");
		bindUi();
		bridge();
		syncButtons();
		log("VPZone chat source ready.", "success");
		handleOAuthCallback().then(function () {
			if (state.cfg.channel || streamEditor?.only) {
				try { connect(); } catch (error) {
					setStatus("error", "Auto-connect failed: " + ((error && error.message) || error));
					log("Auto-connect failed: " + ((error && error.message) || error), "error");
					syncButtons();
				}
			}
		}).catch(function (error) {
			setStatus("error", "Sign-in failed: " + ((error && error.message) || error));
			log("Sign-in failed: " + ((error && error.message) || error), "error");
		});
		window.addEventListener("beforeunload", function () { saveReplayHistory(); disconnect(false); });
	}

	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
	else boot();
})();
